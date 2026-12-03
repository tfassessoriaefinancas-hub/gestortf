import { env } from '@/lib/runtime';
import { getTfAccess, hasTfPermission } from '../../../chatgpt-auth';

// Áudios prontos da Carteira: arquivo em stored_files, lista em app_settings.
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
const AUDIOS_KEY = 'carteira_audios';
const MAX_BYTES = 4 * 1024 * 1024;
type AudioItem = { id: string; nome: string; cat: string; type: string; size: number; createdAt: number };
async function list(): Promise<AudioItem[]> {
  const row = await env.DB.prepare('SELECT value FROM app_settings WHERE key=?').bind(AUDIOS_KEY).first<{ value: string }>();
  try { return row ? JSON.parse(row.value) as AudioItem[] : []; } catch { return []; }
}
const save = (items: AudioItem[]) => env.DB.prepare('INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(AUDIOS_KEY, JSON.stringify(items)).run();
const fileKey = (id: string) => `carteira/audios/${id}`;

export async function GET(request: Request) {
  const user = await getTfAccess();
  if (!user || !hasTfPermission(user, 'clientes')) return json({ error: 'Não autorizado.' }, 401);
  const id = new URL(request.url).searchParams.get('id') || '';
  const item = (await list()).find(audio => audio.id === id);
  if (!item) return json({ error: 'Áudio não encontrado.' }, 404);
  const file = await env.FILES.get(fileKey(item.id));
  if (!file) return json({ error: 'Arquivo não encontrado.' }, 404);
  return new Response(file.body, { headers: { 'content-type': item.type || 'audio/ogg', 'cache-control': 'private, max-age=3600' } });
}

export async function POST(request: Request) {
  const user = await getTfAccess();
  if (!user || user.role !== 'admin') return json({ error: 'Somente o administrador cadastra áudios.' }, 401);
  const form = await request.formData();
  const file = form.get('file');
  if (!(file instanceof File) || !file.size) return json({ error: 'Selecione ou grave um áudio.' }, 400);
  if (file.size > MAX_BYTES) return json({ error: 'O áudio deve ter no máximo 4 MB (cerca de 4 minutos).' }, 400);
  if (file.type && !file.type.startsWith('audio/') && file.type !== 'video/webm') return json({ error: 'Envie um arquivo de áudio.' }, 400);
  const item: AudioItem = {
    id: `a${Date.now()}`, nome: String(form.get('nome') || 'Áudio').trim().slice(0, 120) || 'Áudio',
    cat: String(form.get('cat') || '').slice(0, 60), type: file.type || 'audio/ogg', size: file.size, createdAt: Date.now(),
  };
  await env.FILES.put(fileKey(item.id), await file.arrayBuffer(), { httpMetadata: { contentType: item.type } });
  const items = await list();
  await save([item, ...items]);
  return json({ audio: item }, 201);
}

export async function PATCH(request: Request) {
  const user = await getTfAccess();
  if (!user || user.role !== 'admin') return json({ error: 'Somente o administrador altera os áudios.' }, 401);
  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const items = await list();
  const item = items.find(audio => audio.id === String(body.id));
  if (!item) return json({ error: 'Áudio não encontrado.' }, 404);
  if (body.nome !== undefined) item.nome = String(body.nome).trim().slice(0, 120) || item.nome;
  if (body.cat !== undefined) item.cat = String(body.cat).slice(0, 60);
  await save(items);
  return json({ audio: item });
}

export async function DELETE(request: Request) {
  const user = await getTfAccess();
  if (!user || user.role !== 'admin') return json({ error: 'Somente o administrador exclui áudios.' }, 401);
  const id = new URL(request.url).searchParams.get('id') || '';
  const items = await list();
  if (!items.some(audio => audio.id === id)) return json({ error: 'Áudio não encontrado.' }, 404);
  await save(items.filter(audio => audio.id !== id));
  await env.FILES.delete(fileKey(id));
  return json({ ok: true });
}
