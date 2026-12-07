import { env } from '@/lib/runtime';
import { carteiraCategory, CARTEIRA_SHORT, DEFAULT_CARTEIRA_TEMPLATES, fillTemplate, normalizeText, parsePhones, type CarteiraCategory, type CarteiraTemplate } from '@/lib/carteira';
import { executeCommand, interpretCommand } from '@/lib/gestor-tf';
import { CONTRACT_LABEL, parseFilter, type ContractKind, type FilterRequest } from '@/lib/senhor-tf-filter';
import { getTfAccess, hasTfPermission } from '../../chatgpt-auth';

// Senhor TF: assistente interno do Gestão TF. Recebe um comando escrito ou falado no
// próprio sistema (sem WhatsApp) e responde: filtra clientes da Carteira com a mensagem
// pronta, ou executa comandos do Kanban (criar, mover, anotar, consultar).
export const maxDuration = 60;
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
const CONTACT_PREFIX = 'carteira_contato:';
const TEMPLATES_KEY = 'carteira_mensagens';
const parse = <T,>(value: string | null | undefined, fallback: T): T => { try { return value ? JSON.parse(value) as T : fallback; } catch { return fallback; } };

function pickTemplate(templates: CarteiraTemplate[], req: FilterRequest, cat: CarteiraCategory | null) {
  if (req.greeting === 'bomdia') return templates.find(t => t.id === 'g-bomdia') || templates[0];
  if (req.greeting === 'boatarde') return templates.find(t => t.id === 'g-boatarde') || templates[0];
  const wanted = cat ? normalizeText(cat) : '';
  return (wanted && templates.find(t => t.cat && normalizeText(t.cat) === wanted))
    || templates.find(t => t.id === (new Date().getHours() < 12 ? 'g-bomdia' : 'g-boatarde')) || templates[0];
}

function contractMatches(text: string, kind: ContractKind) {
  if (kind === 'portabilidade') return /PORTABILIDADE|\bPORT\b/.test(text);
  if (kind === 'refin') return /REFIN/.test(text);
  if (kind === 'cartao') return /CARTAO|\bRMC\b|\bRCC\b/.test(text);
  return /\bNOVO\b|NOVA MARGEM|MARGEM LIVRE/.test(text) && !/REFIN|PORTABILIDADE|CARTAO/.test(text);
}

async function filterClients(user: { ownerKeys: string[] }, req: FilterRequest) {
  const [o1, o2] = user.ownerKeys;
  const clients = (await env.DB.prepare("SELECT id,name,phone,notes FROM clients WHERE owner_id IN (?,?) AND deleted_at IS NULL AND phone IS NOT NULL").bind(o1, o2).all<{ id: number; name: string; phone: string; notes: string | null }>()).results;
  const ops = (await env.DB.prepare('SELECT client_id,original_product,category,bank,operation_date,notes FROM operations WHERE owner_id IN (?,?) AND deleted_at IS NULL').bind(o1, o2).all<{ client_id: number; original_product: string | null; category: string | null; bank: string | null; operation_date: string | null; notes: string | null }>()).results;
  const contacts = (await env.DB.prepare('SELECT key,value FROM app_settings WHERE key LIKE ?').bind(`${CONTACT_PREFIX}%`).all<{ key: string; value: string }>()).results;
  const deals = (await env.DB.prepare("SELECT client_id FROM deals WHERE owner_id IN (?,?) AND client_id IS NOT NULL AND stage NOT IN ('cancelado','finalizado') AND status NOT IN ('excluido','concluido')").bind(o1, o2).all<{ client_id: number }>()).results;
  const templates = parse<CarteiraTemplate[] | null>((await env.DB.prepare('SELECT value FROM app_settings WHERE key=?').bind(TEMPLATES_KEY).first<{ value: string }>())?.value, null) || DEFAULT_CARTEIRA_TEMPLATES;

  const lastContact = new Map<number, number>();
  for (const row of contacts) { const c = parse<{ at?: number | null }>(row.value, {}); if (c.at) lastContact.set(Number(row.key.slice(CONTACT_PREFIX.length)), c.at); }
  const inKanban = new Set(deals.map(d => Number(d.client_id)));
  const info = new Map<number, { cats: Set<CarteiraCategory>; last: string; bank: string }>();
  // Operações que batem com o pedido (serviço + tipo de contrato + mês/ano), por cliente.
  const opMatch = new Map<number, { date: string; bank: string }>();
  const wantsOps = Boolean(req.contract || req.month || req.year);
  for (const o of ops) {
    const cat = carteiraCategory(String(o.original_product || ''), String(o.category || ''), String(o.bank || ''));
    if (wantsOps) {
      const date = String(o.operation_date || '').slice(0, 10);
      const extra = parse<{ contractType?: string; operationType?: string }>(o.notes, {});
      const kindText = normalizeText(`${o.original_product || ''} ${o.category || ''} ${extra.contractType || ''} ${extra.operationType || ''}`);
      const okCat = !req.category || cat === req.category;
      const okKind = !req.contract || contractMatches(kindText, req.contract);
      const okDate = req.month ? date.startsWith(req.month) : req.year ? date.startsWith(req.year) : true;
      if (okCat && okKind && okDate) { const prev = opMatch.get(o.client_id); if (!prev || date > prev.date) opMatch.set(o.client_id, { date, bank: String(o.bank || '') }); }
    }
    const item = info.get(o.client_id) || { cats: new Set<CarteiraCategory>(), last: '', bank: '' };
    item.cats.add(cat);
    const date = String(o.operation_date || '').slice(0, 10);
    if (date > item.last) { item.last = date; item.bank = String(o.bank || ''); }
    info.set(o.client_id, item);
  }
  const limit = Date.now() - req.days * 86_400_000;
  // Pedido por período/contrato: não esconde quem teve contato recente, a menos que peça "sem contato há X dias".
  const checkContact = !wantsOps || req.daysAsked;
  const eligible = clients.filter(c => {
    if (inKanban.has(c.id) || (checkContact && (lastContact.get(c.id) || 0) > limit)) return false;
    if (!parsePhones(c.phone).length) return false;
    if (wantsOps) return opMatch.has(c.id);
    return !req.category || info.get(c.id)?.cats.has(req.category);
  });
  // Ordem do dia: muda a cada dia, para não repetir sempre os mesmos clientes.
  const seed = Number(new Date().toISOString().slice(0, 10).replace(/-/g, ''));
  const score = (id: number) => Math.sin(id * 12.9898 + seed) * 43758.5453 % 1;
  eligible.sort((a, b) => score(a.id) - score(b.id));
  const chosen = eligible.slice(0, req.count).map(c => {
    const data = info.get(c.id), cat = req.category || [...(data?.cats || [])][0] || null;
    const template = pickTemplate(templates, req, cat);
    return {
      id: c.id, name: c.name, phone: parsePhones(c.phone)[0], category: cat ? CARTEIRA_SHORT[cat] : 'Sem operação',
      lastOperation: opMatch.get(c.id)?.date || data?.last || '', bank: opMatch.get(c.id)?.bank || data?.bank || '', template: template?.nome || '',
      message: fillTemplate(template?.txt || 'Olá, {nome}!', { nome: c.name, banco: data?.bank || '' }),
    };
  });
  return { chosen, total: eligible.length };
}

export async function POST(request: Request) {
  const user = await getTfAccess();
  if (!user || !hasTfPermission(user, 'clientes')) return json({ error: 'Não autorizado.' }, 401);
  const body = await request.json().catch(() => ({})) as { text?: string };
  const text = String(body.text || '').trim().slice(0, 1000);
  if (!text) return json({ reply: 'Escreva o que você precisa. Exemplo: "separe 10 clientes de INSS com contrato novo feito em janeiro de 2024".' });

  const filter = parseFilter(text);
  if (filter) {
    const { chosen, total } = await filterClients(user, filter);
    const monthName = (m: string) => new Date(`${m}-15T12:00:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    const what = `${filter.category ? ` de ${CARTEIRA_SHORT[filter.category]}` : ''}${filter.contract ? ` com ${CONTRACT_LABEL[filter.contract]}` : ''}${filter.month ? ` feito em ${monthName(filter.month)}` : filter.year ? ` feito em ${filter.year}` : ''}`;
    if (filter.contract || filter.month || filter.year) {
      if (!chosen.length) return json({ reply: `Não achei clientes${what} com WhatsApp (e fora do Kanban).`, clients: [] });
      return json({ reply: `Separei ${chosen.length} cliente${chosen.length > 1 ? 's' : ''}${what} (de ${total.toLocaleString('pt-BR')} encontrados). Abra o WhatsApp de cada um, confira a mensagem e envie. Depois marque o contato.`, clients: chosen });
    }
    if (!chosen.length) return json({ reply: `Não achei clientes${what} com WhatsApp e sem contato nos últimos ${filter.days} dias.`, clients: [] });
    return json({
      reply: `Separei ${chosen.length} cliente${chosen.length > 1 ? 's' : ''}${what} sem contato há ${filter.days} dias ou mais (de ${total.toLocaleString('pt-BR')} disponíveis). A mensagem já está pronta: abra o WhatsApp, confira e envie. Depois marque o contato.`,
      clients: chosen,
    });
  }

  if (user.role !== 'admin') return json({ reply: 'Por enquanto eu filtro clientes para você. Os comandos do Kanban ficam com o administrador.' });
  if (!env.OPENAI_API_KEY) return json({ reply: 'Eu já filtro clientes (ex.: "filtre 5 clientes do FGTS para mandar boa tarde"). Para comandos do Kanban, falta configurar a chave da OpenAI no sistema.' });
  const command = await interpretCommand(text);
  if (command.action === 'unknown') return json({ reply: 'Não entendi. Tente: "filtre 5 clientes do INSS", "mova o Diego para em fechamento" ou "quem está em análise?".' });
  const reply = await executeCommand({ ownerId: user.ownerKey, fromPhone: `painel:${user.email}`, messageId: `painel-${Date.now()}`, commandText: text }, command);
  return json({ reply, changed: !['query_client', 'list_stage'].includes(command.action) });
}
