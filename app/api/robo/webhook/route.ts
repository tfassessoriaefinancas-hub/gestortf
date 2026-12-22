import { after } from 'next/server';
import { anotarChegada, anotarEntrega } from '@/lib/robo-banco';
import { assinaturaValida, lerConfig, NUMERO_ID, receber } from '@/lib/robo';

export const maxDuration = 180;

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams, c = await lerConfig();
  if (q.get('hub.mode') === 'subscribe' && c.VERIFY_TOKEN && q.get('hub.verify_token') === c.VERIFY_TOKEN) return new Response(q.get('hub.challenge') || '');
  return new Response('Verificação recusada.', { status: 403 });
}

export async function POST(request: Request) {
  const bruto = await request.text(), c = await lerConfig();
  if (!assinaturaValida(bruto, request.headers.get('x-hub-signature-256'), c.META_APP_SECRET)) {
    if (request.headers.get('x-hub-signature-256')) await anotarChegada('assinatura recusada').catch(() => {});
    return new Response('Assinatura inválida.', { status: 401 });
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let corpo: any;
  try { corpo = JSON.parse(bruto); } catch { return new Response('Formato inválido.', { status: 400 }); }
  for (const entrada of corpo?.entry || []) for (const mudanca of entrada?.changes || []) {
    const v = mudanca?.value;
    if (String(v?.metadata?.phone_number_id || '') !== NUMERO_ID) { await anotarChegada('outro número').catch(() => {}); continue; }
    await anotarChegada(v.messages ? 'mensagem' : v.statuses ? 'situação de envio' : 'outro aviso').catch(() => {});
    for (const s of v.statuses || []) if (s?.id && ['sent', 'delivered', 'read', 'failed'].includes(s.status)) await anotarEntrega(String(s.id), s.status, String(s.errors?.[0]?.error_data?.details || s.errors?.[0]?.title || '').slice(0, 300)).catch(() => {});
    for (const msg of v.messages || []) {
      const nome = String(v.contacts?.find((p: { wa_id?: string }) => p.wa_id === msg.from)?.profile?.name || '');
      const trabalho = await receber(c, msg, nome);
      if (trabalho) after(trabalho);
    }
  }
  return new Response('ok');
}
