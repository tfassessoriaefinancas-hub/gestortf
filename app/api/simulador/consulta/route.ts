import { consultarCep, consultarPlaca, fipeAnos, fipeMarcas, fipeModelos, fipePreco } from '@/lib/consultas-veiculo';
import { getTfAccess, hasTfPermission } from '../../../chatgpt-auth';

// Consultas da proposta completa (CEP, placa e FIPE), feitas pelo servidor para o vendedor nunca sair do Gestão TF.
export const dynamic = 'force-dynamic';
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'private, no-store' } });

export async function GET(request: Request) {
  const user = await getTfAccess();
  if (!user || !(user.role === 'admin' || hasTfPermission(user, 'simulador'))) return json({ error: 'Não autorizado.' }, 401);
  const url = new URL(request.url), q = (k: string) => url.searchParams.get(k) || '';
  if (q('cep')) {
    const endereco = await consultarCep(q('cep'));
    return endereco ? json({ endereco }) : json({ error: 'CEP não encontrado. Preencha o endereço.' }, 404);
  }
  if (q('placa')) {
    const veiculo = await consultarPlaca(q('placa'));
    return veiculo ? json({ veiculo }) : json({ error: 'Não achei essa placa. Escolha marca, modelo e ano pela FIPE.' }, 404);
  }
  const tipo = q('tipo') === 'moto' ? 'moto' : 'carro';
  switch (q('fipe')) {
    case 'marcas': return json({ itens: await fipeMarcas(tipo) });
    case 'modelos': return json({ itens: await fipeModelos(tipo, q('marca')) });
    case 'anos': return json({ itens: await fipeAnos(tipo, q('marca'), q('modelo')) });
    case 'preco': { const preco = await fipePreco(tipo, q('marca'), q('modelo'), q('ano')); return preco ? json({ preco }) : json({ error: 'Valor FIPE indisponível agora.' }, 404); }
  }
  return json({ error: 'Consulta inválida.' }, 400);
}
