import { env } from '@/lib/runtime';
import { DEFAULT_CARTEIRA_TEMPLATES, kanbanProductFor, type CarteiraTemplate } from '@/lib/carteira';
import { getTfAccess, hasTfPermission } from '../../chatgpt-auth';

// Carteira: marcações de contato, mensagens prontas e envio do cliente para o Kanban.
// As marcações ficam em app_settings (sem migração de esquema): uma chave por cliente.
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store, no-cache, must-revalidate' } });
const CONTACT_PREFIX = 'carteira_contato:';
const TEMPLATES_KEY = 'carteira_mensagens';
const AUDIOS_KEY = 'carteira_audios';
const EXTRA_CATS_KEY = 'carteira_categorias_extras';
export type ExtraCategory = { nome: string; palavras: string };
const RESULTS = ['', 'interessado', 'fechou', 'naoquer'];
export type CarteiraContact = { ok: boolean; at: number | null; res: string; note: string; by: string; updatedAt: number };
const parse = <T,>(value: string | null | undefined, fallback: T): T => { try { return value ? JSON.parse(value) as T : fallback; } catch { return fallback; } };
const upsert = (key: string, value: string) => env.DB.prepare('INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(key, value).run();

async function ownedClient(user: { ownerKeys: string[] }, clientId: number) {
  return env.DB.prepare('SELECT id,name,cpf,birth_date,phone FROM clients WHERE id=? AND owner_id IN (?,?) AND deleted_at IS NULL LIMIT 1')
    .bind(clientId, user.ownerKeys[0], user.ownerKeys[1]).first<{ id: number; name: string; cpf: string | null; birth_date: string | null; phone: string | null }>();
}

export async function GET() {
  const user = await getTfAccess();
  if (!user || !hasTfPermission(user, 'clientes')) return json({ error: 'Não autorizado.' }, 401);
  const rows = await env.DB.prepare('SELECT key,value FROM app_settings WHERE key LIKE ?').bind(`${CONTACT_PREFIX}%`).all<{ key: string; value: string }>();
  const contacts: Record<string, CarteiraContact> = {};
  for (const row of rows.results) contacts[row.key.slice(CONTACT_PREFIX.length)] = parse(row.value, {} as CarteiraContact);
  const settings = await env.DB.prepare('SELECT key,value FROM app_settings WHERE key IN (?,?,?)').bind(TEMPLATES_KEY, AUDIOS_KEY, EXTRA_CATS_KEY).all<{ key: string; value: string }>();
  const setting = Object.fromEntries(settings.results.map(row => [row.key, row.value]));
  const openDeals = hasTfPermission(user, 'atendimento')
    ? (await env.DB.prepare("SELECT client_id,stage FROM deals WHERE owner_id IN (?,?) AND client_id IS NOT NULL AND stage NOT IN ('cancelado','finalizado') AND status NOT IN ('excluido','concluido')").bind(user.ownerKeys[0], user.ownerKeys[1]).all<{ client_id: number; stage: string }>()).results
    : [];
  return json({
    contacts,
    templates: parse<CarteiraTemplate[] | null>(setting[TEMPLATES_KEY], null) || DEFAULT_CARTEIRA_TEMPLATES,
    audios: parse(setting[AUDIOS_KEY], [] as unknown[]),
    extraCats: parse<ExtraCategory[]>(setting[EXTRA_CATS_KEY], []),
    inKanban: Object.fromEntries(openDeals.map(row => [String(row.client_id), row.stage])),
    canAttend: hasTfPermission(user, 'atendimento'),
  });
}

/** Marca contato efetuado, resultado e anotação de um cliente. */
export async function PATCH(request: Request) {
  const user = await getTfAccess();
  if (!user || !hasTfPermission(user, 'clientes')) return json({ error: 'Não autorizado.' }, 401);
  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const clientId = Number(body.clientId);
  if (!clientId) return json({ error: 'Cliente inválido.' }, 400);
  if (!await ownedClient(user, clientId)) return json({ error: 'Cliente não encontrado.' }, 404);
  const key = `${CONTACT_PREFIX}${clientId}`;
  const current = parse<CarteiraContact>((await env.DB.prepare('SELECT value FROM app_settings WHERE key=?').bind(key).first<{ value: string }>())?.value, { ok: false, at: null, res: '', note: '', by: '', updatedAt: 0 });
  const next: CarteiraContact = { ...current, updatedAt: Date.now(), by: user.displayName || user.email };
  if (body.ok !== undefined) { next.ok = Boolean(body.ok); next.at = next.ok ? Date.now() : null; if (!next.ok) next.res = ''; }
  if (body.res !== undefined) {
    const res = String(body.res || '');
    if (!RESULTS.includes(res)) return json({ error: 'Resultado inválido.' }, 400);
    next.res = res;
    if (res && !next.ok) { next.ok = true; next.at = Date.now(); }
  }
  if (body.note !== undefined) {
    const note = String(body.note || '');
    if (note.length > 2000) return json({ error: 'A anotação deve ter no máximo 2.000 caracteres.' }, 400);
    next.note = note;
  }
  await upsert(key, JSON.stringify(next));
  return json({ clientId, contact: next });
}

/** Salva as mensagens prontas (texto) da Carteira. */
export async function PUT(request: Request) {
  const user = await getTfAccess();
  if (!user || user.role !== 'admin') return json({ error: 'Somente o administrador altera as mensagens.' }, 401);
  const body = await request.json().catch(() => ({})) as { templates?: unknown; reset?: boolean; extraCats?: unknown };
  if (body.extraCats !== undefined) {
    if (!Array.isArray(body.extraCats) || body.extraCats.length > 40) return json({ error: 'Lista de serviços inválida.' }, 400);
    const seen = new Set<string>();
    const extraCats: ExtraCategory[] = body.extraCats.map(item => item as Record<string, unknown>)
      .map(t => ({ nome: String(t.nome || '').trim().slice(0, 40), palavras: String(t.palavras || '').trim().slice(0, 300) }))
      .filter(t => t.nome && !seen.has(t.nome.toLowerCase()) && seen.add(t.nome.toLowerCase()));
    await upsert(EXTRA_CATS_KEY, JSON.stringify(extraCats));
    return json({ extraCats });
  }
  if (body.reset) {
    await env.DB.prepare('DELETE FROM app_settings WHERE key=?').bind(TEMPLATES_KEY).run();
    return json({ templates: DEFAULT_CARTEIRA_TEMPLATES });
  }
  if (!Array.isArray(body.templates) || body.templates.length > 80) return json({ error: 'Lista de mensagens inválida.' }, 400);
  const templates: CarteiraTemplate[] = body.templates.map((item, index) => {
    const t = item as Record<string, unknown>;
    return { id: String(t.id || `t${Date.now()}${index}`).slice(0, 40), cat: String(t.cat || '').slice(0, 60), nome: String(t.nome || 'Mensagem').slice(0, 120), txt: String(t.txt || '').slice(0, 3000) };
  });
  await upsert(TEMPLATES_KEY, JSON.stringify(templates));
  return json({ templates });
}

/** Leva um cliente da carteira para o Kanban de Atendimento, sem criar outro cadastro. */
export async function POST(request: Request) {
  const user = await getTfAccess();
  if (!user || !hasTfPermission(user, 'atendimento')) return json({ error: 'Você não tem acesso ao Atendimento.' }, 401);
  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const clientId = Number(body.clientId);
  if (!clientId) return json({ error: 'Cliente inválido.' }, 400);
  const client = await ownedClient(user, clientId);
  if (!client) return json({ error: 'Cliente não encontrado.' }, 404);
  const existing = await env.DB.prepare("SELECT id,stage FROM deals WHERE owner_id IN (?,?) AND client_id=? AND stage NOT IN ('cancelado','finalizado') AND status NOT IN ('excluido','concluido') LIMIT 1")
    .bind(user.ownerKeys[0], user.ownerKeys[1], clientId).first<{ id: number; stage: string }>();
  if (existing) return json({ deal: { id: Number(existing.id), stage: existing.stage }, existing: true });
  const category = String(body.category || '');
  const product = kanbanProductFor(category);
  const note = String(body.note || '').slice(0, 500);
  const assignedUserId = user.role === 'employee' ? user.memberId : null;
  const now = Date.now();
  const deal = await env.DB.transaction(async (db) => {
    const operation = (await db.query("INSERT INTO operations (owner_id,assigned_user_id,client_id,original_product,category,producer,origin,value_cents,operation_date,status,notes,created_at,updated_at) VALUES ($1,$2,$3,$4,$5,$6,'Carteira',0,$7,'atendimento',$8,$9,$9) RETURNING id",
      [user.ownerKey, assignedUserId, client.id, product, product, user.role === 'employee' ? user.displayName : 'Thiago', new Date().toISOString().slice(0, 10), JSON.stringify({ observations: note }), now])).rows[0] as { id: number };
    const payload = { name: client.name, cpf: client.cpf || '', birthDate: client.birth_date || '', phone: client.phone || '', product, operationType: product, guaranteeType: '', vehiclePlate: '', vehicleValue: 0, downPayment: 0, financedValue: 0, desiredCredit: 0, loanValue: 0, value: 0, returnAt: '', returnReason: '', returnNotes: '', returnStatus: '', lastConversation: note, history: [] };
    const row = (await db.query("INSERT INTO deals (owner_id,assigned_user_id,client_id,operation_id,title,payload_json,stage,status,updated_at,created_at,needs_completion,source,probability) VALUES ($1,$2,$3,$4,$5,$5,'atendimento','aberto',$6,$6,0,'Carteira',0) RETURNING id,stage",
      [user.ownerKey, assignedUserId, client.id, operation.id, JSON.stringify(payload), now])).rows[0] as { id: number; stage: string };
    await db.query("INSERT INTO deal_history (owner_id,deal_id,operation_id,event_type,description,after_json,source,created_at) VALUES ($1,$2,$3,'criacao','Atendimento iniciado pela Carteira.',$4,'Gestão TF',$5)",
      [user.ownerKey, row.id, operation.id, JSON.stringify({ stage: 'atendimento', status: 'aberto' }), now]);
    return { id: Number(row.id), stage: row.stage };
  });
  return json({ deal, existing: false }, 201);
}
