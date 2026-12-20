import { env } from '@/lib/runtime';
import { getTfOwner } from '../../chatgpt-auth';
import { emptyJornada, sanitizeJornada } from '@/lib/jornada-afv';

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
const keyFor = (ownerKey: string) => `jornada_afv:${ownerKey}`;

export async function GET() {
  const owner = await getTfOwner();
  if (!owner) return json({ error: 'Não autorizado.' }, 401);
  const row = await env.DB.prepare('SELECT value FROM app_settings WHERE key=? LIMIT 1').bind(keyFor(owner.ownerKey)).first<{ value: string }>();
  if (!row?.value) return json(emptyJornada());
  try { return json({ ...sanitizeJornada(JSON.parse(row.value)), updatedAt: (JSON.parse(row.value) as { updatedAt?: string }).updatedAt }); }
  catch { return json(emptyJornada()); }
}

export async function PUT(request: Request) {
  const owner = await getTfOwner();
  if (!owner) return json({ error: 'Não autorizado.' }, 401);
  const raw = await request.text();
  if (raw.length > 200_000) return json({ error: 'Conteúdo grande demais.' }, 413);
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return json({ error: 'Formato inválido.' }, 400); }
  const state = { ...sanitizeJornada(body), updatedAt: new Date().toISOString() };
  await env.DB.prepare('INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(keyFor(owner.ownerKey), JSON.stringify(state)).run();
  return json(state);
}
