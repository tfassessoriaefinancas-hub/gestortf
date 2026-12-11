import { createHash, timingSafeEqual } from 'node:crypto';
import { env } from '@/lib/runtime';
import { hashPassword, verifyPassword } from '@/lib/password';
import { FEIRAO_SEED } from '@/lib/feirao-seed';
import { getTfOwner } from '../../chatgpt-auth';

// Feirão GG Veículos: consulta pública do estoque; cadastro, edição e vendas só com a senha do dono.
// Os dados ficam em app_settings com chaves "feirao:*" (um veículo por chave), sem tabela nova.
export const dynamic = 'force-dynamic';

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
const K = { senha: 'feirao:senha', seed: 'feirao:seeded', vendedores: 'feirao:vendedores', veiculo: (id: string) => `feirao:v:${id}` };
const upsert = (key: string, value: string) => env.DB.prepare('INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(key, value).run();
const read = async (key: string) => (await env.DB.prepare('SELECT value FROM app_settings WHERE key=?').bind(key).first<{ value: string }>())?.value || '';
const parse = <T>(s: string, d: T): T => { try { return JSON.parse(s) as T; } catch { return d; } };
const tokenFor = (stored: string) => createHash('sha256').update(`gg-feirao-token:${stored}`).digest('hex');
const sameToken = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const espera = () => new Promise(r => setTimeout(r, 700));

const str = (v: unknown, max = 200) => String(v ?? '').trim().slice(0, max);
const CATS = ['carro', 'moto', 'eletrico'];
const CORPOS = ['hatch', 'sedan', 'suv', 'picape', 'picapep', 'van', 'moto', 'trail', 'scooter', 'patinete', 'bike', 'outro'];
const FORMAS = ['financiamento', 'avista', 'troca', 'consorcio'];
const money = (v: unknown) => { const n = Math.round(Number(v) * 100) / 100; return Number.isFinite(n) && n >= 0 && n < 100_000_000 ? n : 0; };

function limpaVeiculo(v: Record<string, unknown>) {
  const id = str(v.id, 24);
  if (!/^[a-z0-9]{1,24}$/.test(id)) throw new Error('Identificador inválido.');
  const nome = str(v.nome, 120);
  if (!nome) throw new Error('Informe o nome do veículo.');
  const preco = money(v.preco);
  if (!preco) throw new Error('Informe o preço de venda.');
  const foto = typeof v.foto === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v.foto) && v.foto.length < 700_000 ? v.foto : '';
  const out: Record<string, unknown> = {
    id, nome, preco,
    cat: CATS.includes(String(v.cat)) ? v.cat : 'carro',
    corpo: CORPOS.includes(String(v.corpo)) ? v.corpo : 'hatch',
    ano: str(v.ano, 20), placa: str(v.placa, 10).toUpperCase().replace(/[^A-Z0-9]/g, ''),
    km: str(v.km, 20), cor: str(v.cor, 40), comb: str(v.comb, 60), obs: str(v.obs, 1500), por: str(v.por, 60),
    foto, vendido: v.vendido === true, criado: Number(v.criado) || Date.now(),
  };
  if (out.vendido && v.venda && typeof v.venda === 'object') {
    const s = v.venda as Record<string, unknown>;
    out.venda = {
      vendedor: str(s.vendedor, 60), forma: FORMAS.includes(String(s.forma)) ? s.forma : 'avista',
      banco: str(s.banco, 60), entrada: money(s.entrada), valor: money(s.valor) || preco,
      data: /^\d{4}-\d{2}-\d{2}$/.test(String(s.data)) ? s.data : '', cliente: str(s.cliente, 80), obs: str(s.obs, 1500),
      ts: Number(s.ts) || Date.now(),
    };
  }
  return out;
}

async function garanteEstoqueInicial() {
  if (await read(K.seed)) return;
  const existentes = await env.DB.prepare("SELECT key FROM app_settings WHERE key LIKE 'feirao:v:%'").all<{ key: string }>();
  if (!existentes.results.length) for (const v of FEIRAO_SEED) await upsert(K.veiculo(v.id), JSON.stringify(v));
  await upsert(K.seed, new Date().toISOString());
}

export async function GET() {
  await garanteEstoqueInicial();
  const rows = await env.DB.prepare("SELECT key,value FROM app_settings WHERE key LIKE 'feirao:%'").all<{ key: string; value: string }>();
  const veiculos: unknown[] = [];
  let vendedores: string[] = [], temSenha = false;
  for (const r of rows.results) {
    if (r.key.startsWith('feirao:v:')) { const v = parse<Record<string, unknown> | null>(r.value, null); if (v) veiculos.push(v); }
    else if (r.key === K.vendedores) vendedores = parse<string[]>(r.value, []);
    else if (r.key === K.senha) temSenha = Boolean(r.value);
  }
  const dono = Boolean(await getTfOwner().catch(() => null));
  return json({ veiculos, vendedores, temSenha, dono });
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; } catch { return json({ error: 'Pedido inválido.' }, 400); }
  const acao = String(body.acao || '');
  const stored = await read(K.senha);

  if (acao === 'entrar') {
    if (!stored) return json({ error: 'A senha do dono ainda não foi criada.' }, 400);
    if (!(await verifyPassword(String(body.senha || ''), stored))) { await espera(); return json({ error: 'Senha incorreta.' }, 401); }
    return json({ token: tokenFor(stored) });
  }

  if (acao === 'definirSenha') {
    const nova = String(body.nova || '');
    if (nova.length < 4 || nova.length > 64) return json({ error: 'Use de 4 a 64 caracteres.' }, 400);
    const dono = await getTfOwner().catch(() => null);
    const autorizado = Boolean(dono) || (stored && typeof body.token === 'string' && sameToken(body.token, tokenFor(stored)));
    if (!autorizado) return json({ error: stored ? 'Para trocar a senha, desbloqueie com a senha atual.' : 'A primeira senha é criada pelo dono, entrando no Gestão TF neste aparelho.' }, 403);
    const hash = await hashPassword(nova);
    await upsert(K.senha, hash);
    return json({ token: tokenFor(hash) });
  }

  if (!stored || typeof body.token !== 'string' || !sameToken(body.token, tokenFor(stored))) return json({ error: 'Área do dono bloqueada. Digite a senha novamente.' }, 401);

  try {
    if (acao === 'salvar') {
      const v = limpaVeiculo((body.veiculo || {}) as Record<string, unknown>);
      await upsert(K.veiculo(String(v.id)), JSON.stringify(v));
      return json({ veiculo: v });
    }
    if (acao === 'excluir') {
      const id = str(body.id, 24);
      if (!/^[a-z0-9]{1,24}$/.test(id)) return json({ error: 'Identificador inválido.' }, 400);
      await env.DB.prepare('DELETE FROM app_settings WHERE key=?').bind(K.veiculo(id)).run();
      return json({ ok: true });
    }
    if (acao === 'vendedor') {
      const nome = str(body.nome, 60);
      const lista = parse<string[]>(await read(K.vendedores), []);
      if (nome && !lista.some(n => n.toLowerCase() === nome.toLowerCase())) { lista.push(nome); await upsert(K.vendedores, JSON.stringify(lista.slice(-200))); }
      return json({ vendedores: lista });
    }
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Erro ao salvar.' }, 400);
  }
  return json({ error: 'Ação desconhecida.' }, 400);
}
