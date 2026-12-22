import 'server-only';
import { APP_ID, CONTA_ID, NUMERO_ID, type Config } from './robo';
import * as banco from './robo-banco';
import { cartoes, dono } from './robo-assistente';
import { readOperations } from './operations';
import { chaveFone, escolherClientes, type OperacaoBase } from './robo-selecao';
import { env } from './runtime';

/* Mensagem que a TF manda primeiro (campanha). O WhatsApp só deixa puxar conversa com modelo aprovado pelo Meta. */
const GRAPH = 'https://graph.facebook.com/v23.0';
export const MODELO_NOME = 'nova_margem_aumento_salarial_4';
export const ARTE = '/campanhas/nova-margem.jpg';
export const CORPO = `Olá, {{1}}, tudo bem?
Aqui é a Ana Paula, assistente do Thiago, da TF Assessoria & Finanças. Estamos entrando em contato para informar:

*Nova margem do aumento salarial!*
Em janeiro o salário mínimo passa para R$ 1.743,00, com nova margem de R$ 42,70 e valor liberado em torno de R$ 1.866,53 para quem recebe um salário mínimo.

Como você já é nosso cliente, já estamos digitando as propostas.

Gostaria de solicitar o seu empréstimo hoje?`;
export const RODAPE = 'Valor sujeito à análise de crédito!';
export const BOTOES = ['SOLICITAR AGORA'];
/** Vale para todas as versões do texto: quem já recebeu uma não recebe outra. */
const CAMPANHA = 'nova_margem_2027';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function meta(c: Config, caminho: string, corpo?: unknown): Promise<any> {
  const r = await fetch(`${GRAPH}/${caminho}`, { method: corpo ? 'POST' : 'GET', signal: AbortSignal.timeout(30_000), headers: { authorization: `Bearer ${c.WHATSAPP_TOKEN || ''}`, ...(corpo ? { 'content-type': 'application/json' } : {}) }, ...(corpo ? { body: JSON.stringify(corpo) } : {}) });
  const d = await r.json().catch(() => ({})) as { error?: { message?: string; error_user_msg?: string; code?: number } };
  if (!r.ok) throw new Error(`${d.error?.error_user_msg || d.error?.message || `Meta respondeu ${r.status}`}${d.error?.code ? ` (código ${d.error.code})` : ''}`.slice(0, 400));
  return d;
}

const FALTA_PAGAMENTO = /currency|payment|billing|eligib/i;
const motivoEmPortugues = (e: string) => !e ? '' : FALTA_PAGAMENTO.test(e) ? 'Falta cadastrar a moeda e a forma de pagamento da conta do WhatsApp no Meta.' : /undeliverable/i.test(e) ? 'O WhatsApp não conseguiu entregar. O número pode não ter WhatsApp.' : /healthy ecosystem|engagement/i.test(e) ? 'O WhatsApp limitou mensagens de propaganda para esta pessoa.' : e.replace(/https?:\S+/g, '').trim();
/** Situação do modelo no Meta e quantas pessoas o número pode chamar por dia. */
export async function situacaoDaCampanha(c: Config) {
  const [lista, numero] = await Promise.all([
    meta(c, `${CONTA_ID}/message_templates?name=${MODELO_NOME}&fields=name,status,category,rejected_reason,quality_score`),
    meta(c, `${NUMERO_ID}?fields=quality_rating,whatsapp_business_manager_messaging_limit`).catch(() => ({})),
  ]);
  const m = (lista.data || []).find((t: { name: string }) => t.name === MODELO_NOME);
  return { status: String(m?.status || 'NAO_ENVIADO'), motivo: m?.rejected_reason && m.rejected_reason !== 'NONE' ? String(m.rejected_reason) : '', limite: String(numero.whatsapp_business_manager_messaging_limit || ''), qualidade: String(numero.quality_rating || ''), corpo: CORPO, rodape: RODAPE, botoes: BOTOES, arte: ARTE, envios: (await banco.enviosDaCampanha(CAMPANHA)).map(e => ({ nome: e.nome, situacao: e.situacao, contato: e.contato.slice(-4), erro: motivoEmPortugues(e.erro), repetir: e.situacao === 'failed' && FALTA_PAGAMENTO.test(e.erro) })) };
}

/** Envia a arte e o texto para o Meta analisar. Não manda nada para cliente. */
export async function pedirAprovacao(c: Config, origem: string) {
  if ((await situacaoDaCampanha(c)).status !== 'NAO_ENVIADO') throw new Error('Esse texto já foi enviado para o Meta.');
  const arte = await fetch(`${origem}${ARTE}`, { signal: AbortSignal.timeout(20_000) });
  if (!arte.ok) throw new Error('Não achei a arte no sistema.');
  const dados = new Uint8Array(await arte.arrayBuffer());
  const sessao = await meta(c, `${APP_ID}/uploads?file_name=nova-margem.jpg&file_length=${dados.length}&file_type=image/jpeg`, {});
  const r = await fetch(`${GRAPH}/${sessao.id}`, { method: 'POST', headers: { authorization: `OAuth ${c.WHATSAPP_TOKEN}`, file_offset: '0' }, body: dados, signal: AbortSignal.timeout(60_000) });
  const { h } = await r.json().catch(() => ({})) as { h?: string };
  if (!r.ok || !h) throw new Error('O Meta não recebeu a arte.');
  return meta(c, `${CONTA_ID}/message_templates`, { name: MODELO_NOME, language: 'pt_BR', category: 'MARKETING', components: [
    { type: 'HEADER', format: 'IMAGE', example: { header_handle: [h] } },
    { type: 'BODY', text: CORPO, example: { body_text: [['Maria']] } },
    { type: 'FOOTER', text: RODAPE },
    { type: 'BUTTONS', buttons: BOTOES.map(text => ({ type: 'QUICK_REPLY', text })) },
  ] });
}

/** Dez clientes do INSS com contrato antigo, fora de quem já conversa com a TF por aqui ou está em atendimento no Kanban. Só leitura. */
export async function sugerirClientes(c: Config) {
  const user = await dono(), [k0, k1] = user.ownerKeys;
  const [novas, abertos, contatos, antigas, clientes] = await Promise.all([readOperations(env.DB, user), cartoes(user), banco.todosOsContatos(),
    // Contratos antigos ficam na Carteira (base histórica), fora da Produção.
    env.DB.prepare('SELECT o.id,o.client_id,o.original_product,o.category,o.bank,o.operation_date,o.status FROM operations o JOIN clients c ON c.id=o.client_id WHERE o.owner_id IN (?,?) AND o.deleted_at IS NULL AND c.deleted_at IS NULL AND o.report_excluded=1 ORDER BY o.id LIMIT 20000 OFFSET 0').bind(k0, k1).all<Record<string, unknown>>(),
    env.DB.prepare('SELECT id,name,cpf,birth_date,phone,notes FROM clients WHERE owner_id IN (?,?) AND deleted_at IS NULL ORDER BY id LIMIT 20000').bind(k0, k1).all<Record<string, unknown>>()]);
  const texto = (v: unknown) => String(v ?? ''), porId = new Map(clientes.results.map(r => [Number(r.id), r]));
  const ops: OperacaoBase[] = [...novas];
  for (const o of antigas.results) {
    const p = porId.get(Number(o.client_id)); if (!p) continue;
    ops.push({ clientDbId: Number(o.client_id), clientName: texto(p.name), clientPhone: texto(p.phone), clientBirthDate: texto(p.birth_date), clientCpf: texto(p.cpf), product: texto(o.original_product), agreement: texto(o.category), contractType: '', date: texto(o.operation_date), status: texto(o.status), observations: texto(p.notes), postSaleNotes: '' });
  }
  const fora = new Set([...contatos, c.MEU_NUMERO || '', '88993203059', '88981399459'].map(chaveFone).filter(Boolean));
  const emAtendimento = new Set(abertos.filter(d => d.situacao !== 'concluido' && d.cliente_id).map(d => d.cliente_id as number));
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Fortaleza' });
  return escolherClientes(ops, hoje, fora, emAtendimento, 10);
}

/** Reenvia só para quem não recebeu por falta de pagamento. */
export async function repetirFalhas(c: Config, origem: string) {
  let enviadas = 0;
  for (const e of (await banco.enviosDaCampanha(CAMPANHA)).filter(e => e.situacao === 'failed' && FALTA_PAGAMENTO.test(e.erro)).slice(0, 20)) { await enviarCampanha(c, origem, e.contato, e.nome.split(/\s+/)[0] || 'cliente'); enviadas++; }
  return enviadas;
}

/** Manda a mensagem aprovada para uma pessoa e guarda na conversa, para a resposta dela ser entendida. */
export async function enviarCampanha(c: Config, origem: string, para: string, nome: string, umaVezSo = true) {
  if (umaVezSo && await banco.jaRecebeu(para, CAMPANHA)) throw new Error('já recebeu esta mensagem.');
  const d = await meta(c, `${NUMERO_ID}/messages`, { messaging_product: 'whatsapp', to: para, type: 'template', template: { name: MODELO_NOME, language: { code: 'pt_BR' }, components: [
    { type: 'header', parameters: [{ type: 'image', image: { link: `${origem}${ARTE}` } }] },
    { type: 'body', parameters: [{ type: 'text', text: nome }] },
  ] } });
  const contato = String(d.contacts?.[0]?.wa_id || para);
  await banco.gravar(contato, 'assistant', `${CORPO.replace('{{1}}', nome)}\n[botões: ${BOTOES.join(' / ')}]`, 'campanha');
  await banco.mudarContato(contato, { campanha: CAMPANHA, campanha_wamid: String(d.messages?.[0]?.id || ''), entrega: 'enviando', entrega_erro: '', ...(await banco.quemE(contato)).nome ? {} : { nome } });
}
