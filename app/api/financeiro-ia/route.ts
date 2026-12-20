import { createHash, timingSafeEqual } from 'node:crypto';
import { env } from '@/lib/runtime';
import { getTfOwner } from '../../chatgpt-auth';
import { emptySnapshot, sanitizeSnapshot } from '@/lib/financeiro-ia';

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
const KEY = 'financeiro_ia:snapshot';
// Hash SHA-256 da chave de sincronização usada pelo Claude (a chave em si nunca fica no repositório).
// Pode ser trocada pela variável privada FINANCEIRO_IA_SYNC_SHA256.
const SYNC_HASH = 'ca7d5b01403342cfa210c688d07a71c046c32490fa9e8573aaaf47d7e465e167';

function validSyncToken(request: Request) {
  const token = request.headers.get('x-sync-token') || '';
  if (token.length < 32) return false;
  const expected = Buffer.from((process.env.FINANCEIRO_IA_SYNC_SHA256 || SYNC_HASH).toLowerCase(), 'hex');
  const got = createHash('sha256').update(token).digest();
  return expected.length === got.length && timingSafeEqual(expected, got);
}

export async function GET() {
  const owner = await getTfOwner();
  if (!owner) return json({ error: 'Não autorizado.' }, 401);
  const row = await env.DB.prepare('SELECT value FROM app_settings WHERE key=? LIMIT 1').bind(KEY).first<{ value: string }>();
  if (!row?.value) return json(emptySnapshot());
  try { return json(sanitizeSnapshot(JSON.parse(row.value))); }
  catch { return json(emptySnapshot()); }
}

export async function POST(request: Request) {
  if (!validSyncToken(request)) return json({ error: 'Não autorizado.' }, 401);
  const raw = await request.text();
  if (raw.length > 3_000_000) return json({ error: 'Conteúdo grande demais.' }, 413);
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return json({ error: 'Formato inválido.' }, 400); }
  const snapshot = { ...sanitizeSnapshot(body), updatedAt: new Date().toISOString() };
  await env.DB.prepare('INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(KEY, JSON.stringify(snapshot)).run();
  return json({ ok: true, accounts: snapshot.accounts.length, transactions: snapshot.transactions.length, updatedAt: snapshot.updatedAt });
}
