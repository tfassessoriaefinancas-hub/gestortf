import { getTfOwner } from '../../chatgpt-auth';
import { PAINEL } from '@/lib/robo-painel';
import { CAMPANHA, CONFIGURAR, REGRAS } from '@/lib/robo-paginas';

export async function GET(request: Request, { params }: { params: Promise<{ pagina?: string[] }> }) {
  if (!await getTfOwner()) return Response.redirect(new URL('/', request.url), 302);
  const nome = (await params).pagina?.join('/') || '';
  const html = ({ '': PAINEL, configurar: CONFIGURAR, regras: REGRAS, campanha: CAMPANHA } as Record<string, string>)[nome];
  if (!html) return new Response('Página não encontrada.', { status: 404 });
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, no-store', 'x-frame-options': 'SAMEORIGIN', 'content-security-policy': "frame-ancestors 'self'", 'x-robots-tag': 'noindex' } });
}
