import { createHash, timingSafeEqual } from 'node:crypto';
import { env } from '@/lib/runtime';
import { hashPassword, verifyPassword } from '@/lib/password';
import { FEIRAO_SEED } from '@/lib/feirao-seed';

// Feirão GG Veículos: estoque e vendas da GG. Desde 14/12/2026 (pedido do Thiago) todo o sistema fica travado por senha:
// só entra quem tiver a senha de acesso (passada pelo Thiago ao Germano). Consulta, cadastro, vendas e relatório exigem o token.
// Os dados ficam em app_settings com chaves "feirao:*" (um veículo por chave), sem tabela nova.
export const dynamic = 'force-dynamic';

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
const K = { acesso: 'feirao:acesso', seed: 'feirao:seeded', vendedores: 'feirao:vendedores', veiculo: (id: string) => `feirao:v:${id}` };
const upsert = (key: string, value: string) => env.DB.prepare('INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(key, value).run();
const read = async (key: string) => (await env.DB.prepare('SELECT value FROM app_settings WHERE key=?').bind(key).first<{ value: string }>())?.value || '';
const parse = <T>(s: string, d: T): T => { try { return JSON.parse(s) as T; } catch { return d; } };
const tokenFor = (stored: string) => createHash('sha256').update(`gg-feirao-token:${stored}`).digest('hex');
const sameToken = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const espera = () => new Promise(r => setTimeout(r, 700));
// Senha de acesso inicial definida pelo Thiago; pode ser trocada de dentro do feirão (fica só o hash no banco).
const ACESSO_INICIAL = 'scrypt:988006682908317ce3bacef2fba3cc67:56808acffd7c326673da8c213f3ff783d9d2e6550e50ee37a4628aef3e7ca907d8775e85666241d1d9bb203740f2160cebdd403f59cf29158d08740814000872';
const hashAcesso = async () => (await read(K.acesso)) || ACESSO_INICIAL;
const tokenDe = (request: Request, body?: Record<string, unknown>) => String(request.headers.get('x-feirao-token') || body?.token || '');
const liberado = async (token: string) => Boolean(token) && sameToken(token, tokenFor(await hashAcesso()));
// 18/12/2026: a conta da Vercel foi pausada por excesso de tráfego (Fast Origin Transfer). A causa era o feirão
// mandar o estoque inteiro, com todas as fotos em base64, a cada 15 s para cada celular aberto. Agora a lista vai sem
// as fotos (só um endereço por foto, que o navegador e a CDN guardam) e, se nada mudou, a resposta volta vazia.
const FOTO_URL = '/api/feirao/foto';
const fotoHash = (foto: string) => createHash('sha256').update(foto).digest('hex').slice(0, 20);
const semFoto = (v: Record<string, unknown>) => {
  const foto = typeof v.foto === 'string' ? v.foto : '';
  return { ...v, foto: foto.startsWith('data:image/') ? `${FOTO_URL}?id=${encodeURIComponent(String(v.id))}&h=${fotoHash(foto)}` : '' };
};
const bloqueado = () => json({ error: 'Sistema travado. Digite a senha de acesso.', bloqueado: true }, 401);

const str = (v: unknown, max = 200) => String(v ?? '').trim().slice(0, max);
const CATS = ['carro', 'moto', 'eletrico'];
const CORPOS = ['hatch', 'sedan', 'suv', 'picape', 'picapep', 'van', 'moto', 'trail', 'scooter', 'patinete', 'bike', 'outro'];
const FORMAS = ['financiamento', 'consignado', 'avista', 'troca', 'consorcio'];
const inteiro = (v: unknown, max: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 && n <= max ? n : 0; };
const money = (v: unknown) => { const n = Math.round(Number(v) * 100) / 100; return Number.isFinite(n) && n >= 0 && n < 100_000_000 ? n : 0; };

function limpaVeiculo(v: Record<string, unknown>) {
  const id = str(v.id, 24);
  if (!/^[a-z0-9]{1,24}$/.test(id)) throw new Error('Identificador inválido.');
  const nome = str(v.nome, 120);
  if (!nome) throw new Error('Informe o nome do veículo.');
  const preco = money(v.preco);
  if (!preco && v.vendido !== true) throw new Error('Informe o preço de venda.');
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
    const fin = s.forma === 'financiamento' || s.forma === 'consorcio' || s.forma === 'consignado';
    // venda financiada pode ficar com valor do veículo zerado até o Germano informar o valor da venda (pedido do Thiago, 14/12/2026)
    const valor = fin ? money(s.valor) : (money(s.valor) || preco);
    const financiado = fin ? (valor ? Math.min(money(s.financiado), valor) : money(s.financiado)) : 0;
    out.venda = {
      vendedor: str(s.vendedor, 60), forma: FORMAS.includes(String(s.forma)) ? s.forma : 'avista',
      banco: fin ? str(s.banco, 60) : '', valor, financiado,
      // entrada = o que ficou para o cliente pagar além do banco (mantido para as vendas antigas)
      entrada: fin ? (valor ? Math.max(0, Math.round((valor - financiado) * 100) / 100) : 0) : money(s.entrada),
      pix: money(s.pix), cartao: money(s.cartao), troca: money(s.troca), trocaDesc: str(s.trocaDesc, 120),
      boleto: money(s.boleto), boletoParc: inteiro(s.boletoParc, 120), repasse: money(s.repasse), repasseDesc: str(s.repasseDesc, 120),
      tfOp: inteiro(s.tfOp, 2_000_000_000) || null, tf: s.tf === true || Boolean(inteiro(s.tfOp, 2_000_000_000)),
      data: /^\d{4}-\d{2}-\d{2}$/.test(String(s.data)) ? s.data : '', cliente: str(s.cliente, 80), obs: str(s.obs, 1500),
      // dados do cliente financiado e das parcelas (controle do Germano; sem comissão)
      cpf: str(s.cpf, 20), tel: str(s.tel, 30), nasc: /^\d{4}-\d{2}-\d{2}$/.test(String(s.nasc)) ? s.nasc : '',
      parcelas: fin ? inteiro(s.parcelas, 240) : 0, parcela: fin ? money(s.parcela) : 0, conta: str(s.conta, 60), pago: s.pago === true, dataPag: /^\d{4}-\d{2}-\d{2}$/.test(String(s.dataPag)) ? s.dataPag : '',
      ts: Number(s.ts) || Date.now(),
    };  }
  return out;
}

async function garanteEstoqueInicial() {
  if (await read(K.seed)) return;
  const existentes = await env.DB.prepare("SELECT key FROM app_settings WHERE key LIKE 'feirao:v:%'").all<{ key: string }>();
  if (!existentes.results.length) for (const v of FEIRAO_SEED) await upsert(K.veiculo(v.id), JSON.stringify(v));
  await upsert(K.seed, new Date().toISOString());
}

// Financiamentos feitos pela TF para clientes da GG (parceiro GG Veículos no Gestão TF), para o Germano lançar as vendas.
// Só os financiamentos do período do feirão (a partir do dia em que o estoque do feirão entrou no sistema), não o histórico todo da GG.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
async function financiamentosTf() {
  try {
    const inicio = ((await read(K.seed)) || '2026-12-11').slice(0, 10);
    const rows = await env.DB.prepare(`SELECT o.id, o.bank, o.value_cents, o.financed_value_cents, o.vehicle_value_cents, o.installment_cents, o.term,
        o.operation_date, o.vehicle_name, o.vehicle_plate, o.status, c.name AS cliente
      FROM operations o JOIN clients c ON c.id=o.client_id JOIN partners p ON p.id=o.partner_id
      WHERE o.deleted_at IS NULL AND lower(p.name)=lower(?) AND coalesce(o.operation_date,'')>=? AND (lower(coalesce(o.category,'')) LIKE '%financ%' OR lower(coalesce(o.original_product,'')) LIKE '%financ%')
      ORDER BY o.operation_date DESC, o.id DESC LIMIT 400`).bind('GG Veículos', inicio).all<Record<string, unknown>>();
    const c = (v: unknown) => Math.round(Number(v) || 0) / 100;
    return rows.results.map(r => ({
      id: Number(r.id), cliente: str(r.cliente, 120), banco: str(r.bank, 60),
      financiado: c(r.financed_value_cents) || c(r.value_cents), valorBanco: c(r.vehicle_value_cents),
      parcela: c(r.installment_cents), prazo: Number(r.term) || 0, data: str(r.operation_date, 10),
      veiculo: str(r.vehicle_name, 120), placa: str(r.vehicle_plate, 10), status: str(r.status, 40),
    }));
  } catch { return []; }
}

export async function GET(request: Request) {
  if (!(await liberado(tokenDe(request)))) { return bloqueado(); }
  await garanteEstoqueInicial();
  const rows = await env.DB.prepare("SELECT key,value FROM app_settings WHERE key LIKE 'feirao:%'").all<{ key: string; value: string }>();
  const veiculos: unknown[] = [];
  let vendedores: string[] = [];
  for (const r of rows.results) {
    if (r.key.startsWith('feirao:v:')) { const v = parse<Record<string, unknown> | null>(r.value, null); if (v) veiculos.push(semFoto(v)); }
    else if (r.key === K.vendedores) vendedores = parse<string[]>(r.value, []);
  }
  // 14/12/2026: Thiago pediu para o feirão não mostrar clientes de fora (financiamentos TF de outros clientes da GG).
  const payload = { veiculos, vendedores, tf: [] };
  const versao = createHash('sha256').update(JSON.stringify(payload)).digest('hex').slice(0, 24);
  if (request.headers.get('x-feirao-versao') === versao) return json({ igual: true, versao });
  return json({ ...payload, versao });
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; } catch { return json({ error: 'Pedido inválido.' }, 400); }
  const acao = String(body.acao || '');

  if (acao === 'entrar') {
    const senha = String(body.senha || '');
    const hash = await hashAcesso();
    if (!senha || !(await verifyPassword(senha, hash))) { await espera(); return json({ error: 'Senha incorreta.' }, 401); }
    return json({ token: tokenFor(hash) });
  }

  if (!(await liberado(tokenDe(request, body)))) return bloqueado();

  if (acao === 'trocarSenha') {
    const nova = String(body.nova || '');
    if (nova.length < 4 || nova.length > 64) return json({ error: 'Use de 4 a 64 caracteres.' }, 400);
    const hash = await hashPassword(nova);
    await upsert(K.acesso, hash);
    return json({ token: tokenFor(hash) });
  }

  try {
    if (acao === 'salvar') {
      const entrada = { ...((body.veiculo || {}) as Record<string, unknown>) };
      // A tela só conhece o endereço da foto: se ela não foi trocada, mantém a foto que já está salva.
      if (typeof entrada.foto === 'string' && entrada.foto.startsWith(FOTO_URL)) {
        const atual = parse<Record<string, unknown> | null>(await read(K.veiculo(str(entrada.id, 24))), null);
        entrada.foto = typeof atual?.foto === 'string' ? atual.foto : '';
      }
      const v = limpaVeiculo(entrada);
      await upsert(K.veiculo(String(v.id)), JSON.stringify(v));
      return json({ veiculo: semFoto(v) });
    }
    if (acao === 'excluir') {
      const id = str(body.id, 24);
      if (!/^[a-z0-9]{1,24}$/.test(id)) return json({ error: 'Identificador inválido.' }, 400);
      await env.DB.prepare('DELETE FROM app_settings WHERE key=?').bind(K.veiculo(id)).run();
      return json({ ok: true });
    }
    // Traz para o feirão os financiamentos da TF (parceiro GG Veículos) que ainda não estão lançados. simular=true só lista.
    if (acao === 'importarTf') {
      const ops = await financiamentosTf();
      const rows = await env.DB.prepare("SELECT value FROM app_settings WHERE key LIKE 'feirao:v:%'").all<{ value: string }>();
      const atuais = rows.results.map(r => parse<Record<string, unknown> | null>(r.value, null)).filter(Boolean) as Record<string, unknown>[];
      const usados = new Set(atuais.map(v => Number((v.venda as Record<string, unknown> | undefined)?.tfOp) || 0).filter(Boolean));
      const placas = new Set(atuais.filter(v => v.vendido).map(v => String(v.placa || '')).filter(Boolean));
      const primeiro = (n: string) => { const p = n.trim().split(/\s+/)[0] || ''; return p ? p[0].toUpperCase() + p.slice(1).toLowerCase() : ''; };
      const lista = ops.map(o => {
        const placa = o.placa.toUpperCase().replace(/[^A-Z0-9]/g, '');
        const motivo = usados.has(o.id) ? 'já lançado' : placa && placas.has(placa) ? 'placa já lançada' : '';
        return { ...o, placa, motivo };
      });
      if (body.simular) return json({ lista });
      const novos = [];
      for (const o of lista.filter(x => !x.motivo)) {
        const valor = o.valorBanco || o.financiado;
        const v = limpaVeiculo({ id: `tf${o.id}`, nome: o.veiculo || 'Veículo a informar', preco: valor, placa: o.placa, cat: 'carro', corpo: 'hatch', vendido: true, criado: Date.now(),
          venda: { forma: 'financiamento', banco: o.banco.replace(/^\d{3}\s*[—-]\s*/, ''), valor, financiado: o.financiado, cliente: primeiro(o.cliente), data: o.data, tfOp: o.id, tf: true,
            pago: !/aguard/i.test(o.status), conta: /santander/i.test(o.banco) ? 'Santander' : 'C6 Bank', ts: Date.now() } });
        await upsert(K.veiculo(String(v.id)), JSON.stringify(v));
        novos.push(v);
      }
      return json({ importados: novos.length });
    }
    // Consulta (só leitura) as datas de pagamento no Gestão TF pelos clientes das vendas financiadas do feirão.
    if (acao === 'datasPagamento') {
      const nomes = (Array.isArray(body.nomes) ? body.nomes : []).map(n => str(n, 40)).filter(Boolean).slice(0, 40);
      const out: Record<string, unknown>[] = [];
      for (const n of nomes) {
        const rows = await env.DB.prepare(`SELECT o.id, o.bank, o.value_cents, o.financed_value_cents, o.operation_date, o.paid_at, o.completed_at, o.status, c.name AS cliente
          FROM operations o JOIN clients c ON c.id=o.client_id WHERE o.deleted_at IS NULL AND lower(c.name) LIKE ?
          AND (lower(coalesce(o.category,'')) LIKE '%financ%' OR lower(coalesce(o.original_product,'')) LIKE '%financ%' OR lower(coalesce(o.category,'')) LIKE '%consig%')
          ORDER BY o.id DESC LIMIT 5`).bind(`${n.toLowerCase()}%`).all<Record<string, unknown>>();
        out.push({ nome: n, ops: rows.results.map(r => ({ id: r.id, cliente: r.cliente, banco: r.bank, data: r.operation_date, pago: r.paid_at, concluido: r.completed_at, status: r.status, fin: Number(r.financed_value_cents || r.value_cents || 0) / 100 })) });
      }
      return json({ resultado: out });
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
