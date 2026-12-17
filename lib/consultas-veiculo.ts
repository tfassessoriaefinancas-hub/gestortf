// Consultas usadas pela proposta completa do simulador, sempre pelo servidor (o vendedor nunca sai do Gestão TF):
// - CEP: ViaCEP e, se falhar, BrasilAPI (gratuitos, sem conta).
// - FIPE: marcas, modelos, anos e valor pela API FIPE da Parallelum (gratuita; FIPE_API_TOKEN opcional aumenta o limite).
// A placa o vendedor digita; o veículo vem da escolha de marca, modelo e ano na FIPE.

export type Endereco = { cep: string; logradouro: string; bairro: string; cidade: string; uf: string };
export type ItemFipe = { codigo: string; nome: string };

const FIPE = 'https://fipe.parallelum.com.br/api/v2';
const txt = (v: unknown, max = 120) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, max) : '');
export const somenteDigitos = (v: unknown) => String(v ?? '').replace(/\D/g, '');
export const valorDeTexto = (v: unknown) => {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) / 100 : 0;
  const s = String(v ?? '').replace(/[^\d,.-]/g, '');
  const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
};

async function pegar(url: string, headers: Record<string, string> = {}, ms = 6000): Promise<unknown> {
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), ms);
  try {
    const resposta = await fetch(url, { headers: { accept: 'application/json', ...headers }, signal: controle.signal, cache: 'no-store' });
    if (!resposta.ok) return null;
    return await resposta.json();
  } catch { return null; } finally { clearTimeout(timer); }
}

export async function consultarCep(valor: unknown): Promise<Endereco | null> {
  const cep = somenteDigitos(valor);
  if (cep.length !== 8) return null;
  const via = await pegar(`https://viacep.com.br/ws/${cep}/json/`) as Record<string, unknown> | null;
  if (via && !via.erro && txt(via.localidade)) return { cep, logradouro: txt(via.logradouro), bairro: txt(via.bairro), cidade: txt(via.localidade), uf: txt(via.uf, 2).toUpperCase() };
  const brasil = await pegar(`https://brasilapi.com.br/api/cep/v2/${cep}`) as Record<string, unknown> | null;
  if (brasil && txt(brasil.city)) return { cep, logradouro: txt(brasil.street), bairro: txt(brasil.neighborhood), cidade: txt(brasil.city), uf: txt(brasil.state, 2).toUpperCase() };
  return null;
}

const tokenFipe = (): Record<string, string> => (process.env.FIPE_API_TOKEN ? { 'X-Subscription-Token': process.env.FIPE_API_TOKEN } : {});
const tipoFipe = (tipo: unknown) => (tipo === 'moto' ? 'motorcycles' : 'cars');
const itens = (dados: unknown): ItemFipe[] => Array.isArray(dados) ? dados.map(item => ({ codigo: txt((item as Record<string, unknown>)?.code, 20), nome: txt((item as Record<string, unknown>)?.name) })).filter(item => item.codigo && item.nome) : [];

export async function fipeMarcas(tipo: unknown) { return itens(await pegar(`${FIPE}/${tipoFipe(tipo)}/brands`, tokenFipe())); }
export async function fipeModelos(tipo: unknown, marca: string) { return /^\d+$/.test(marca) ? itens(await pegar(`${FIPE}/${tipoFipe(tipo)}/brands/${marca}/models`, tokenFipe())) : []; }
export async function fipeAnos(tipo: unknown, marca: string, modelo: string) { return /^\d+$/.test(marca) && /^\d+$/.test(modelo) ? itens(await pegar(`${FIPE}/${tipoFipe(tipo)}/brands/${marca}/models/${modelo}/years`, tokenFipe())) : []; }
export async function fipePreco(tipo: unknown, marca: string, modelo: string, ano: string) {
  if (!/^\d+$/.test(marca) || !/^\d+$/.test(modelo) || !/^[\d-]+$/.test(ano)) return null;
  const dados = await pegar(`${FIPE}/${tipoFipe(tipo)}/brands/${marca}/models/${modelo}/years/${ano}`, tokenFipe()) as Record<string, unknown> | null;
  if (!dados) return null;
  return { codigo: txt(dados.codeFipe, 20), modelo: txt(dados.model), marca: txt(dados.brand), anoModelo: Number(dados.modelYear) >= 3000 ? String(new Date().getFullYear()) : txt(dados.modelYear, 4), combustivel: txt(dados.fuel, 40), valor: valorDeTexto(dados.price), referencia: txt(dados.referenceMonth, 40) };
}
