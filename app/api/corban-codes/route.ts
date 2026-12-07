import { getTfOwner } from '../../chatgpt-auth';
import { CORBAN_KINDS, CORBAN_TEST_URL, createCorbanCode, type CorbanCodeKind } from '@/lib/corban-license';

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });

// Só o administrador do Gestão TF gera códigos do TF Corban.
export async function POST(request: Request) {
  const owner = await getTfOwner();
  if (!owner) return json({ error: 'Só o administrador pode gerar códigos.' }, 401);
  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const kind = String(body.kind || 'teste') as CorbanCodeKind;
  if (!(kind in CORBAN_KINDS)) return json({ error: 'Escolha o tipo do código.' }, 400);
  const email = String(body.email || '').trim().toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Informe um e-mail válido ou deixe em branco.' }, 400);
  try {
    const result = await createCorbanCode(kind, email);
    return json({ ...result, kind, label: CORBAN_KINDS[kind], url: CORBAN_TEST_URL });
  } catch (error) {
    console.error('Falha ao gerar código TF Corban:', error);
    return json({ error: 'Não foi possível gerar o código agora.' }, 503);
  }
}
