import { createHash } from 'node:crypto';
import { env } from '@/lib/runtime';

// Foto de um veículo do feirão. O endereço leva o resumo (hash) da foto: quando a foto muda, o endereço muda.
// Por isso a resposta pode ficar guardada por um ano no celular e na CDN da Vercel, sem gastar tráfego de novo.
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const id = String(url.searchParams.get('id') || '');
  const h = String(url.searchParams.get('h') || '');
  if (!/^[a-z0-9]{1,24}$/.test(id) || !/^[a-f0-9]{20}$/.test(h)) return new Response('Foto não encontrada', { status: 404 });
  const row = await env.DB.prepare('SELECT value FROM app_settings WHERE key=?').bind(`feirao:v:${id}`).first<{ value: string }>();
  let foto = '';
  try { foto = String((JSON.parse(row?.value || '{}') as { foto?: unknown }).foto || ''); } catch { foto = ''; }
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(foto);
  if (!m || createHash('sha256').update(foto).digest('hex').slice(0, 20) !== h) return new Response('Foto não encontrada', { status: 404, headers: { 'cache-control': 'no-store' } });
  return new Response(Buffer.from(m[2], 'base64'), { headers: { 'content-type': m[1], 'cache-control': 'public, max-age=31536000, immutable' } });
}
