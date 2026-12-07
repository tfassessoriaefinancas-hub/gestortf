import { corbanKeys } from '@/lib/corban-license';

// Chave pública (não é segredo): o TF Corban usa para conferir os códigos gerados aqui.
export async function GET() {
  try {
    const { publicKey } = await corbanKeys();
    return Response.json({ publicKey }, { headers: { 'cache-control': 'no-store' } });
  } catch {
    return Response.json({ error: 'Indisponível' }, { status: 503 });
  }
}
