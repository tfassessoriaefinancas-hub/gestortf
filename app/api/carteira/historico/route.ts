import { env } from '@/lib/runtime';
import { parsePhones, formatPhone } from '@/lib/carteira';
import { getTfAccess, hasTfPermission } from '../../../chatgpt-auth';

// Base histórica (planilhas antigas de pós-venda e produção).
// As operações entram como histórico e ficam fora de Produção, Comissões e Relatórios (report_excluded=1).
export const maxDuration = 60;

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store, no-cache, must-revalidate' } });
const STATUS_KEY = 'carteira_historico';
const BATCH = 'carteira-historico-2026-12';
const ORIGIN = 'Base histórica';
const norm = (v: string) => v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const cents = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : 0; };
const isoDate = (v: unknown) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : null;
type HistOp = { cat?: string; tipo?: string; op?: string; banco?: string; valor?: number | null; parcela?: number | null; prazo?: number | null; data?: string; sit?: string; cor?: string; promotora?: string; origem?: string };
type HistClient = { nome?: string; cpf?: string; nasc?: string; tels?: string[]; ops?: HistOp[] };

/** Operações históricas para a Carteira (paginado). */
export async function GET(request: Request) {
  const user = await getTfAccess();
  if (!user || !(hasTfPermission(user, 'clientes') || hasTfPermission(user, 'carteira'))) return json({ error: 'Não autorizado.' }, 401);
  const params = new URL(request.url).searchParams;
  const status = (await env.DB.prepare('SELECT value FROM app_settings WHERE key=?').bind(STATUS_KEY).first<{ value: string }>())?.value;
  // Funcionário só recebe a base histórica com a permissão Carteira geral.
  if (user.role === 'employee' && !hasTfPermission(user, 'carteira')) return json({ status: status ? JSON.parse(status) : null, operations: [], phones: {}, nextOffset: null });
  // Versão da base: muda quando entra, sai ou muda alguma operação histórica. O navegador guarda
  // a base e só baixa de novo quando a versão mudar (a Carteira abre na hora).
  const versionRow = await env.DB.prepare(`SELECT COUNT(*) AS n, COALESCE(MAX(o.id),0) AS m, COALESCE(MAX(o.updated_at),0) AS u
    FROM operations o JOIN clients c ON c.id=o.client_id
    WHERE o.owner_id IN (?,?) AND o.deleted_at IS NULL AND c.deleted_at IS NULL AND o.report_excluded=1`).bind(user.ownerKeys[0], user.ownerKeys[1]).first<{ n: number; m: number; u: number }>();
  const version = `${versionRow?.n || 0}-${versionRow?.m || 0}-${versionRow?.u || 0}-${status ? JSON.parse(status).importedAt || 0 : 0}`;
  if (params.get('version') === '1') return json({ version });
  const limit = Math.max(1, Math.min(10000, Math.floor(Number(params.get('limit')) || 3000)));
  const offset = Math.max(0, Math.floor(Number(params.get('offset')) || 0));
  const rows = await env.DB.prepare(`SELECT o.id,o.client_id,o.original_product,o.category,o.bank,o.value_cents,o.installment_cents,o.term,o.operation_date,o.status,o.producer,o.promoter,o.origin
    FROM operations o JOIN clients c ON c.id=o.client_id
    WHERE o.owner_id IN (?,?) AND o.deleted_at IS NULL AND c.deleted_at IS NULL AND o.report_excluded=1
    ORDER BY o.id LIMIT ${limit} OFFSET ${offset}`).bind(user.ownerKeys[0], user.ownerKeys[1]).all<Record<string, unknown>>();
  const phones: Record<string, string[]> = {};
  if (offset === 0) {
    const extra = await env.DB.prepare("SELECT id,notes FROM clients WHERE owner_id IN (?,?) AND deleted_at IS NULL AND notes LIKE 'Outros telefones:%'").bind(user.ownerKeys[0], user.ownerKeys[1]).all<{ id: number; notes: string }>();
    for (const row of extra.results) phones[String(row.id)] = parsePhones(row.notes.split('\n')[0].replace('Outros telefones:', ''));
  }
  return json({
    status: status ? JSON.parse(status) : null,
    operations: rows.results.map(r => ({
      dbId: Number(r.id), clientId: 10_000_000 + Number(r.client_id), product: String(r.original_product || 'Operação'), operationType: String(r.category || ''), bank: String(r.bank || ''),
      value: Number(r.value_cents || 0) / 100, installment: Number(r.installment_cents || 0) / 100, term: Number(r.term || 0), date: String(r.operation_date || ''),
      status: String(r.status || ''), producer: String(r.producer || ''), promoter: String(r.promoter || ''), origin: String(r.origin || ''),
    })),
    phones,
    version,
    nextOffset: rows.results.length === limit ? offset + limit : null,
  });
}

/** Importa um lote da base histórica. Pode ser repetido: o que já entrou não é duplicado. */
export async function POST(request: Request) {
  const user = await getTfAccess();
  if (!user || user.role !== 'admin') return json({ error: 'Somente o administrador importa a base histórica.' }, 401);
  const body = await request.json().catch(() => ({})) as { clients?: HistClient[]; finished?: boolean; total?: { clients: number; operations: number } };
  if (body.finished) {
    const summary = await env.DB.prepare("SELECT COUNT(*) AS operations,COUNT(DISTINCT client_id) AS clients FROM operations WHERE owner_id IN (?,?) AND deleted_at IS NULL AND dedupe_fingerprint LIKE ?").bind(user.ownerKeys[0], user.ownerKeys[1], `${BATCH}:%`).first<{ operations: number; clients: number }>();
    const value = { importedAt: Date.now(), by: user.displayName || user.email, clients: Number(summary?.clients || 0), operations: Number(summary?.operations || 0) };
    await env.DB.prepare('INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(STATUS_KEY, JSON.stringify(value)).run();
    return json({ status: value });
  }
  const clients = Array.isArray(body.clients) ? body.clients : [];
  if (!clients.length || clients.length > 50) return json({ error: 'Envie entre 1 e 50 clientes por lote.' }, 400);
  const now = Date.now();
  // Cada cliente grava na própria transação curta: um lote grande numa transação só
  // passava do tempo limite do banco e da Vercel, e nada era gravado.
  let newClients = 0, updatedClients = 0, newOps = 0, skippedOps = 0, processed = 0;
  const deadline = now + 40_000;
  for (const c of clients) {
    // Perto do limite de tempo, devolve o que já foi feito; a tela continua do próximo cliente.
    if (processed > 0 && Date.now() > deadline) break;
    processed++;
    const name = String(c.nome || '').trim().toLocaleUpperCase('pt-BR').slice(0, 200);
    if (name.length < 3) continue;
    await env.DB.transaction(async (db) => {
      const cpf = /^\d{11}$/.test(String(c.cpf || '')) ? String(c.cpf) : '';
      const phones = (c.tels || []).flatMap(t => parsePhones(t));
      const birth = isoDate(c.nasc);
      const found = cpf
        ? (await db.query('SELECT id,phone,birth_date,notes FROM clients WHERE owner_id IN ($1,$2) AND cpf=$3 AND deleted_at IS NULL ORDER BY id LIMIT 1', [user.ownerKeys[0], user.ownerKeys[1], cpf])).rows[0]
        : (await db.query("SELECT id,phone,birth_date,notes FROM clients WHERE owner_id IN ($1,$2) AND normalized_name=$3 AND (cpf IS NULL OR cpf='') AND deleted_at IS NULL ORDER BY id LIMIT 1", [user.ownerKeys[0], user.ownerKeys[1], norm(name)])).rows[0];
      let clientId: number, isNew = false;
      const seen = new Set<string>();
      if (found) {
        clientId = Number(found.id);
        const current = parsePhones(found.phone);
        const missing = phones.filter(p => !current.includes(p));
        const sets: string[] = [], values: unknown[] = [];
        if (!current.length && missing.length) { sets.push(`phone=$${values.push(formatPhone(missing.shift()!))}`); }
        if (missing.length && !String(found.notes || '').trim()) sets.push(`notes=$${values.push(`Outros telefones: ${missing.join(' / ')}`)}`);
        if (!found.birth_date && birth) sets.push(`birth_date=$${values.push(birth)}`);
        if (sets.length) { await db.query(`UPDATE clients SET ${sets.join(',')},updated_at=$${values.push(now)} WHERE id=$${values.push(clientId)}`, values); updatedClients++; }
      } else {
        const row = (await db.query('INSERT INTO clients (owner_id,name,normalized_name,cpf,birth_date,phone,notes,source_row,created_at,updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$9) RETURNING id',
          [user.ownerKey, name, norm(name), cpf || null, birth, phones[0] ? formatPhone(phones[0]) : null, phones.length > 1 ? `Outros telefones: ${phones.slice(1).join(' / ')}` : null, ORIGIN, now])).rows[0];
        clientId = Number(row.id); newClients++; isNew = true;
      }
      for (const o of (c.ops || []).slice(0, 200)) {
        const date = isoDate(o.data), value = cents(o.valor), product = String(o.op || o.tipo || 'Operação').slice(0, 200);
        const fingerprint = `${BATCH}:${cpf || norm(name)}:${date || '-'}:${norm(product)}:${norm(String(o.banco || ''))}:${value}:${norm(String(o.sit || ''))}`.slice(0, 400);
        // Cliente recém-criado não tem operações no banco: basta não repetir dentro do próprio arquivo.
        if (seen.has(fingerprint)) { skippedOps++; continue; }
        seen.add(fingerprint);
        const exists = !isNew && ((await db.query('SELECT id FROM operations WHERE owner_id IN ($1,$2) AND deleted_at IS NULL AND dedupe_fingerprint=$3 LIMIT 1', [user.ownerKeys[0], user.ownerKeys[1], fingerprint])).rows[0]
          || (date ? (await db.query('SELECT id FROM operations WHERE client_id=$1 AND deleted_at IS NULL AND report_excluded=0 AND operation_date=$2 AND value_cents>=$3 AND value_cents<=$4 LIMIT 1', [clientId, date, value - 100, value + 100])).rows[0] : null));
        if (exists) { skippedOps++; continue; }
        await db.query(`INSERT INTO operations (owner_id,client_id,bank,promoter,original_product,category,producer,origin,value_cents,installment_cents,term,operation_date,status,notes,source_row,dedupe_fingerprint,is_historical,report_excluded,created_at,updated_at)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,1,1,$17,$17)`,
          [user.ownerKey, clientId, String(o.banco || '').slice(0, 120) || null, String(o.promotora || '').slice(0, 120) || null, product, String(o.cat || '').slice(0, 80) || null,
            String(o.cor || '').slice(0, 120) || null, ORIGIN, value, cents(o.parcela), Number(o.prazo) > 0 ? Math.round(Number(o.prazo)) : null, date,
            String(o.sit || '').slice(0, 200) || 'Registro histórico', JSON.stringify({ importBatch: BATCH, source: String(o.origem || '').slice(0, 200) }), String(o.origem || ORIGIN).slice(0, 200), fingerprint, now]);
        newOps++;
      }
    });
  }
  return json({ newClients, updatedClients, newOps, skippedOps, processed });
}

/** Edita uma operação da base histórica (só o administrador). Atualiza a mesma operação e mantém os outros campos. */
export async function PATCH(request: Request) {
  const user = await getTfAccess();
  if (!user || user.role !== 'admin') return json({ error: 'Somente o administrador edita o histórico.' }, 401);
  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const id = Math.floor(Number(body.id));
  if (!Number.isFinite(id) || id <= 0) return json({ error: 'Operação inválida.' }, 400);
  const text = (key: string, max = 120) => String(body[key] ?? '').trim().slice(0, max);
  const product = text('product'), category = text('category', 60), bank = text('bank'), status = text('status', 200), producer = text('producer'), promoter = text('promoter');
  const date = String(body.date || '').trim();
  if (date && !isoDate(date)) return json({ error: 'Data inválida.' }, 400);
  const term = Math.max(0, Math.min(600, Math.floor(Number(body.term) || 0)));
  if (!product) return json({ error: 'Informe o produto da operação.' }, 400);
  const row = await env.DB.prepare(`UPDATE operations SET original_product=?,category=?,bank=?,value_cents=?,installment_cents=?,term=?,operation_date=?,status=?,producer=?,promoter=?,updated_at=?
    WHERE id=? AND owner_id IN (?,?) AND deleted_at IS NULL AND report_excluded=1 RETURNING id`)
    .bind(product, category, bank, cents(body.value), cents(body.installment), term, date || null, status, producer, promoter, Date.now(), id, user.ownerKeys[0], user.ownerKeys[1]).first<{ id: number }>();
  if (!row) return json({ error: 'Operação não encontrada no histórico.' }, 404);
  return json({ ok: true, id: row.id });
}
