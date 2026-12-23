import 'server-only';
import type { Db } from 'mongodb';
import { env } from './runtime';
import { mesAtual } from './robo-custo';
import type { Ficha } from './robo-ficha-campos';
import { naoLidas, type Linha } from './robo-texto';

/* Coleções só do Robô TF (robo_*), na mesma base do Gestão TF. Ficam fora do contrato de estrutura
   (db/mongodb-schema.json) de propósito: este arquivo não lê nem grava nenhuma coleção do sistema. */

type Mensagem = { _id: number; contato: string; papel: Linha['papel']; texto: string; origem: string; midia: string; lendo: boolean; criado: number; anexado?: boolean };
type Contato = { _id: string; nome: string; pausado: boolean; encaminhado: string; nao_lidas: number; ocupado_ate: number; ultima: string; quando: number; ultimo_id: number; ultima_cliente: number; kanban?: number; anuncio?: string; campanha?: string; campanha_wamid?: string; entrega?: string; entrega_erro?: string; marcada?: boolean; apagada_ate?: number; ficha?: Ficha };
const NOVO = { nome: '', pausado: false, encaminhado: '', nao_lidas: 0, ocupado_ate: 0, ultima: '', quando: 0, ultimo_id: 0, ultima_cliente: 0 };

let pronto: Promise<Db> | undefined;
function banco() {
  return pronto ??= (async () => {
    const base = env.DB as unknown as { connection?: () => Promise<Db> };
    if (typeof base.connection !== 'function') throw new Error('O Robô TF precisa do MongoDB do Gestão TF.');
    const db = await base.connection();
    await db.collection('robo_mensagens').createIndex({ contato: 1, _id: -1 }, { name: 'robo_contato' });
    return db;
  })().catch(e => { pronto = undefined; throw e; });
}
const mensagens = async () => (await banco()).collection<Mensagem>('robo_mensagens');
const contatos = async () => (await banco()).collection<Contato>('robo_contatos');
const semId = <T extends { _id: unknown }>(d: T) => { const { _id, ...resto } = d; void _id; return resto; };
const duplicada = (e: unknown) => (e as { code?: number })?.code === 11000;

// ---------------------------------------------------------------- configuração (valores já chegam cifrados)
export async function lerValores() {
  return (await (await banco()).collection<{ _id: string; valor: string }>('robo_config').find().toArray()).map(d => [d._id, d.valor] as const);
}
export async function salvarValores(itens: [string, string][]) {
  const c = (await banco()).collection<{ _id: string; valor: string; atualizado: number }>('robo_config');
  for (const [chave, valor] of itens) await c.updateOne({ _id: chave }, { $set: { valor, atualizado: Date.now() } }, { upsert: true });
}

// ---------------------------------------------------------------- mensagens
async function inserir(m: Omit<Mensagem, '_id' | 'criado'>, nome = '') {
  const db = await banco(), criado = Date.now();
  const contador = await db.collection<{ _id: string; valor: number }>('robo_contador').findOneAndUpdate({ _id: 'mensagens' }, { $inc: { valor: 1 } }, { upsert: true, returnDocument: 'after' });
  const id = Number(contador!.valor), cliente = m.papel === 'user';
  await (await mensagens()).insertOne({ _id: id, ...m, criado });
  const set: Partial<Contato> = { ultima: m.texto.slice(0, 300), quando: criado, ultimo_id: id, ...(cliente ? { ultima_cliente: criado } : {}), ...(nome ? { nome } : {}) };
  const novo = Object.fromEntries(Object.entries(NOVO).filter(([k]) => !(k in set) && !(cliente && k === 'nao_lidas')));
  await (await contatos()).updateOne({ _id: m.contato }, { $set: set, $setOnInsert: novo, ...(cliente ? { $inc: { nao_lidas: 1 } } : {}) }, { upsert: true });
  return id;
}
export const gravar = (contato: string, papel: Linha['papel'], texto: string, origem: string) => inserir({ contato, papel, texto, origem, midia: '', lendo: false });
/** Devolve null quando o Meta repete uma mensagem que já foi guardada. */
export async function guardarRecebida(wamid: string, contato: string, nome: string, texto: string, midia: string, lendo: boolean) {
  const vistos = (await banco()).collection<{ _id: string; criado: number }>('robo_vistos');
  try { await vistos.insertOne({ _id: wamid, criado: Date.now() }); } catch (e) { if (duplicada(e)) return null; throw e; }
  try { return await inserir({ contato, papel: 'user', texto, origem: 'cliente', midia, lendo }, nome); }
  catch (e) { await vistos.deleteOne({ _id: wamid }).catch(() => {}); throw e; } // o Meta tenta de novo
}
export async function terminarLeitura(id: number, texto: string) { await (await mensagens()).updateOne({ _id: id }, { $set: { texto, lendo: false } }); }
export const lendoAinda = async (contato: string) => Boolean(await (await mensagens()).findOne({ contato, lendo: true, criado: { $gt: Date.now() - 100_000 } }));
export const ultimaDoCliente = async (contato: string) => Number((await (await mensagens()).find({ contato, papel: 'user' }).sort({ _id: -1 }).limit(1).toArray())[0]?._id || 0);
export const historico = async (contato: string, limite = 40): Promise<Linha[]> => (await (await mensagens()).find({ contato }).sort({ _id: -1 }).limit(limite).toArray()).reverse().map(({ papel, texto }) => ({ papel, texto }));

/** Arquivos que o dono mandou há pouco e que ainda não foram guardados em nenhum cliente. */
export const arquivosRecentes = async (contato: string) => (await (await mensagens()).find({ contato, papel: 'user', midia: { $ne: '' }, criado: { $gt: Date.now() - 60 * 60_000 } }).sort({ _id: 1 }).limit(20).toArray()).filter(m => !m.anexado);
export async function marcarAnexado(id: number) { await (await mensagens()).updateOne({ _id: id }, { $set: { anexado: true } }); }

// ---------------------------------------------------------------- aparelhos que recebem aviso
export type Assinatura = { endpoint: string; keys: { p256dh: string; auth: string } };
const aparelhos = async () => (await banco()).collection<{ _id: string; keys: Assinatura['keys']; criado: number }>('robo_aparelhos');
export const lerAparelhos = async (): Promise<Assinatura[]> => (await (await aparelhos()).find().toArray()).map(d => ({ endpoint: d._id, keys: d.keys }));
export async function guardarAparelho(a: Assinatura) { await (await aparelhos()).updateOne({ _id: a.endpoint }, { $set: { keys: a.keys, criado: Date.now() } }, { upsert: true }); }
export async function tirarAparelho(endpoint: string) { await (await aparelhos()).deleteOne({ _id: endpoint }); }

// ---------------------------------------------------------------- contatos
/** Nome no WhatsApp e, se a pessoa clicou num anúncio, qual foi. */
export const quemE = async (contato: string) => { const d = await (await contatos()).findOne({ _id: contato }); return { nome: d?.nome || '', anuncio: d?.anuncio || '' }; };
/** Situação que o WhatsApp informa depois do envio: enviada, entregue, lida ou falhou. */
export async function anotarEntrega(wamid: string, situacao: string, erro: string) {
  const c = await contatos(), quem = await c.findOne({ campanha_wamid: wamid });
  if (!quem) return;
  await c.updateOne({ _id: quem._id }, { $set: { entrega: situacao, ...(erro ? { entrega_erro: erro } : {}) } });
  // O que não chegou sai da conversa: o cliente nunca viu, e a resposta dele não pode contar com isso.
  if (situacao === 'failed') await (await mensagens()).deleteOne({ contato: quem._id, origem: 'campanha' });
}
export const enviosDaCampanha = async (campanha: string) => (await (await contatos()).find({ campanha }).toArray()).map(c => ({ nome: c.nome, contato: c._id, situacao: c.entrega || 'enviando', erro: c.entrega_erro || '' }));
export const todosOsContatos = async () => (await (await contatos()).find().toArray()).map(c => c._id);
/** O WhatsApp devolve o número com ou sem o 9: confere as duas formas. */
export async function jaRecebeu(numero: string, campanha: string) {
  const n = numero.replace(/^(55\d{2})9(\d{8})$/, '$1$2'), outro = n.replace(/^(55\d{2})(\d{8})$/, (_, a, b) => `${a}9${b}`);
  const c = await contatos();
  return [await c.findOne({ _id: n, campanha }), await c.findOne({ _id: outro, campanha })].some(k => k && k.entrega !== 'failed');
}
/** Depois que o robô volta a responder, o aviso de falha sai da conversa. */
export async function limparFalha(contato: string) { await (await contatos()).updateOne({ _id: contato, encaminhado: /^⚠️ O robô não conseguiu/ }, { $set: { encaminhado: '' } }); }
export const estaPausado = async (contato: string) => Boolean((await (await contatos()).findOne({ _id: contato }))?.pausado);
export async function mudarContato(contato: string, campos: Partial<Pick<Contato, 'pausado' | 'encaminhado' | 'ocupado_ate' | 'nao_lidas' | 'kanban' | 'anuncio' | 'campanha' | 'nome' | 'campanha_wamid' | 'entrega' | 'entrega_erro' | 'marcada'>>) { await (await contatos()).updateOne({ _id: contato }, { $set: campos }); }
/** Só uma execução responde cada contato por vez. */
export const pegarVez = async (contato: string) => (await (await contatos()).updateOne({ _id: contato, ocupado_ate: { $lt: Date.now() } }, { $set: { ocupado_ate: Date.now() + 150_000 } })).modifiedCount === 1;

// ---------------------------------------------------------------- painel
export async function listarContatos() {
  const visiveis = { $expr: { $gt: ['$ultimo_id', { $ifNull: ['$apagada_ate', 0] }] } };
  return (await (await contatos()).find(visiveis).sort({ ultimo_id: -1 }).limit(500).toArray()).map(d => ({ contato: d._id, ...semId(d), nao_lidas: naoLidas(d), ficha: undefined, tem_ficha: Boolean(d.ficha), quando: d.quando / 1000, ultima_cliente: d.ultima_cliente / 1000, robo_pausado: d.pausado, entrega: d.campanha ? d.entrega || 'enviando' : '' }));
}
export async function lerConversa(contato: string) {
  const ate = (await (await contatos()).findOne({ _id: contato }))?.apagada_ate || 0;
  const linhas = (await (await mensagens()).find({ contato, _id: { $gt: ate } }).sort({ _id: -1 }).limit(400).toArray()).reverse();
  if (linhas.length) await mudarContato(contato, { nao_lidas: 0, marcada: false });
  return linhas.map(d => ({ id: d._id, papel: d.papel, texto: d.texto, origem: d.origem, midia: d.midia, criado: d.criado / 1000 }));
}

/** Apagar tira a conversa do painel, como no WhatsApp: ela volta só com as mensagens novas se o cliente escrever.
    O registro continua no banco, para o robô não pedir de novo o que o cliente já mandou. */
export async function apagarConversas(ids: string[]) {
  return (await (await contatos()).updateMany({ _id: { $in: ids } }, [{ $set: { apagada_ate: '$ultimo_id', nao_lidas: 0, marcada: false } }, { $unset: 'ficha' }])).matchedCount;
}

/** Fotos e PDFs que o cliente mandou (o WhatsApp guarda por 30 dias), do mais antigo para o mais novo. */
export const documentosDe = async (contato: string) => (await (await mensagens()).find({ contato, papel: 'user', midia: /"tipo":"(image|document)"/, criado: { $gt: Date.now() - 29 * 86_400_000 } }).sort({ _id: -1 }).limit(12).toArray()).reverse();
/** Já tem dados fixados e chegou documento depois deles: precisa montar de novo. */
export async function fichaDesatualizada(contato: string) {
  const f = await lerFichaDe(contato);
  return Boolean(f && Number((await documentosDe(contato)).at(-1)?._id || 0) > f.ate);
}
/** Quem já mandou documento de identidade e ainda está sem os dados montados. */
export async function semFicha() {
  const com = new Set((await (await contatos()).find({ $or: [{ ficha: { $exists: true } }, { apagada_ate: { $exists: true } }] }, { projection: { _id: 1 } }).toArray()).map(c => c._id));
  const ids: string[] = await (await mensagens()).distinct('contato', { papel: 'user', midia: /"tipo":"(image|document)"/, texto: /\b(RG|CNH|identidade)\b/i, criado: { $gt: Date.now() - 29 * 86_400_000 } });
  return ids.filter(i => !com.has(i));
}
export const lerFichaDe = async (contato: string) => (await (await contatos()).findOne({ _id: contato }))?.ficha || null;
export async function guardarFicha(contato: string, ficha: Ficha) { await (await contatos()).updateOne({ _id: contato }, { $set: { ficha } }); }

// ---------------------------------------------------------------- última chegada do Meta (para diagnóstico)
export async function anotarChegada(tipo: string) { await (await banco()).collection<{ _id: string; quando: number; total: number }>('robo_chegadas').updateOne({ _id: tipo }, { $set: { quando: Date.now() }, $inc: { total: 1 } }, { upsert: true }); }
export const lerChegadas = async () => (await (await banco()).collection<{ _id: string; quando: number; total: number }>('robo_chegadas').find().toArray()).map(d => ({ tipo: d._id, total: d.total, ultima: new Date(d.quando).toLocaleString('pt-BR', { timeZone: 'America/Fortaleza' }) }));

// ---------------------------------------------------------------- gasto do mês
const gastos = async () => (await banco()).collection<{ _id: string; reais: number; chamadas: number; avisado?: boolean }>('robo_gasto');
export const gastoDoMes = async () => Number((await (await gastos()).findOne({ _id: mesAtual() }))?.reais || 0);
export async function somarGasto(reais: number) { await (await gastos()).updateOne({ _id: mesAtual() }, { $inc: { reais, chamadas: 1 } }, { upsert: true }); }
/** Verdadeiro só na primeira vez do mês, para avisar uma vez. */
export const marcarAvisoDeLimite = async () => (await (await gastos()).updateOne({ _id: mesAtual(), avisado: { $ne: true } }, { $set: { avisado: true } })).modifiedCount === 1;
