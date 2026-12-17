import { env } from '@/lib/runtime';
import { getSimuladorAccess, hasTfPermission } from '../../../chatgpt-auth';

// Documentos anexados na proposta completa do simulador. Só entram em propostas do próprio vendedor (ou do administrador).
export const dynamic = 'force-dynamic';
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'private, no-store' } });
const safe = (v: string) => v.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
const TIPOS = ['identidade', 'comprovante_residencia', 'comprovante_renda', 'crlv', 'outro'];
const ACEITOS = /^(image\/(jpeg|png|webp|heic|heif)|application\/pdf)$/;

export async function POST(request: Request) {
  const user = await getSimuladorAccess(request);
  if (!user || !(user.role === 'admin' || hasTfPermission(user, 'simulador'))) return json({ error: 'Não autorizado.' }, 401);
  let form: FormData;
  try { form = await request.formData(); } catch { return json({ error: 'Documento inválido.' }, 400); }
  const dealId = Number(form.get('dealId')), file = form.get('file'), tipo = String(form.get('documentType') || 'outro');
  if (!dealId || !(file instanceof File)) return json({ error: 'Documento inválido.' }, 400);
  if (file.size > 4 * 1024 * 1024) return json({ error: 'O arquivo deve ter no máximo 4 MB.' }, 400);
  if (file.type && !ACEITOS.test(file.type)) return json({ error: 'Envie foto (JPG, PNG) ou PDF.' }, 400);
  const deal = await env.DB.prepare("SELECT id,owner_id,client_id,operation_id,assigned_user_id FROM deals WHERE id=? AND owner_id IN (?,?) AND source='Simulador'")
    .bind(dealId, user.ownerKeys[0], user.ownerKeys[1]).first<{ id: number; owner_id: string; client_id: number | null; operation_id: number | null; assigned_user_id: number | null }>();
  if (!deal || (user.role !== 'admin' && Number(deal.assigned_user_id) !== Number(user.memberId))) return json({ error: 'Proposta não encontrada.' }, 404);
  const documentType = TIPOS.includes(tipo) ? tipo : 'outro', now = Date.now();
  const key = `deals/${deal.owner_id}/${dealId}/${now}-${safe(file.name)}`, mime = file.type || 'application/octet-stream';
  await env.FILES.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: mime } });
  const row = await env.DB.prepare('INSERT INTO deal_documents (owner_id,deal_id,file_key,file_name,mime_type,size_bytes,document_type,created_at) VALUES (?,?,?,?,?,?,?,?) RETURNING id')
    .bind(deal.owner_id, dealId, key, file.name, mime, file.size, documentType, now).first<{ id: number }>();
  if (deal.client_id) await env.DB.prepare('INSERT INTO client_documents (owner_id,client_id,file_key,file_name,mime_type,size_bytes,document_type,created_at) VALUES (?,?,?,?,?,?,?,?)')
    .bind(deal.owner_id, deal.client_id, key, file.name, mime, file.size, documentType, now).run();
  await env.DB.prepare("INSERT INTO deal_history (owner_id,deal_id,operation_id,event_type,description,after_json,source,created_at) VALUES (?,?,?,'documento_anexado',?,?,'Simulador',?)")
    .bind(deal.owner_id, dealId, deal.operation_id || null, `Documento anexado pelo simulador: ${file.name}`, JSON.stringify({ documentId: row?.id, documentType }), now).run();
  return json({ ok: true, id: row?.id }, 201);
}
