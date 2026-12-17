// Consultas usadas pela proposta completa do simulador, sempre pelo servidor (o vendedor nunca sai do Gestão TF):
// - CEP: ViaCEP e, se falhar, BrasilAPI (gratuitos, sem conta).
// - FIPE: marcas, modelos, anos e valor pela API FIPE da Parallelum (gratuita; FIPE_API_TOKEN opcional aumenta o limite).
// - Placa: o serviço configurado em PLACA_API_URL (com {placa} no endereço e PLACA_API_TOKEN opcional) ou, sem ele,
//   a consulta por placa da mesma API FIPE (cota pequena). Sem resposta, o vendedor escolhe marca, modelo e ano pela FIPE.

export type Endereco = { cep: string; logradouro: string; bairro: string; cidade: string; uf: string };
export type DadosPlaca = {
  placa: string; marca: string; modelo: string; versao: string; anoModelo: string; anoFabricacao: string; combustivel: string;
  cambio: string; carroceria: string; uf: string; cor: string; fipeCodigo: string; fipeValor: number; tipo: 'carro' | 'moto';
};
export type ItemFipe = { codigo: string; nome: string };

const FIPE = 'https://fipe.parallelum.com.br/api/v2';
const txt = (v: unknown, max = 120) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, max) : '');
export const somenteDigitos = (v: unknown) => String(v ?? '').replace(/\D/g, '');
export const placaLimpa = (v: unknown) => String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const placaValida = (v: string) => /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(v);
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
  return { codigo: txt(dados.codeFipe, 20), modelo: txt(dados.model), marca: txt(dados.brand), anoModelo: txt(dados.modelYear, 4), combustivel: txt(dados.fuel, 40), valor: valorDeTexto(dados.price), referencia: txt(dados.referenceMonth, 40) };
}

// Lê respostas de serviços de placa diferentes procurando os nomes de campo mais comuns.
function campo(origem: Record<string, unknown>, nomes: string[]) {
  for (const nome of nomes) {
    const valor = origem[nome] ?? origem[nome.toLowerCase()] ?? origem[nome.toUpperCase()];
    if (valor !== undefined && valor !== null && txt(valor)) return txt(valor);
  }
  return '';
}

export function lerRespostaPlaca(placa: string, resposta: unknown): DadosPlaca | null {
  if (!resposta || typeof resposta !== 'object') return null;
  let base = resposta as Record<string, unknown>;
  for (const chave of ['data', 'dados', 'resultado', 'result', 'veiculo', 'vehicle']) {
    const dentro = base[chave];
    if (dentro && typeof dentro === 'object' && !Array.isArray(dentro)) { base = { ...base, ...(dentro as Record<string, unknown>) }; }
  }
  const fipes = (Array.isArray(base.fipePrices) ? base.fipePrices : Array.isArray(base.fipe) ? base.fipe : []) as Record<string, unknown>[];
  const fipe = fipes[0] || {};
  const marca = campo(base, ['marca', 'brand', 'MARCA']);
  const modeloCompleto = campo(base, ['modelo', 'model', 'MODELO']);
  if (!marca && !modeloCompleto) return null;
  const versao = campo(base, ['versao', 'version', 'submodelo']) || campo(fipe, ['model', 'modelo', 'texto_modelo']);
  const anos = campo(base, ['ano', 'year', 'anoModelo', 'ano_modelo']);
  const [anoA, anoB] = anos.split(/[/\-\s]+/).filter(Boolean);
  const anoModelo = campo(base, ['anoModelo', 'ano_modelo']) || (anoB && anoB.length === 4 ? anoB : anoA) || '';
  const anoFabricacao = campo(base, ['anoFabricacao', 'ano_fabricacao', 'manufactureYear']) || anoA || '';
  const segmento = `${campo(base, ['segment', 'segmento', 'tipo', 'tipo_veiculo'])} ${campo(base, ['especie'])}`.toLowerCase();
  return {
    placa, marca: marca.toUpperCase(), modelo: modeloCompleto.replace(new RegExp(`^${marca}\\s*/?\\s*`, 'i'), '').split(/\s+/)[0]?.toUpperCase() || modeloCompleto.toUpperCase(),
    versao: versao.toUpperCase(), anoModelo: anoModelo.slice(0, 4), anoFabricacao: anoFabricacao.slice(0, 4),
    combustivel: campo(base, ['combustivel', 'fuel']), cambio: campo(base, ['cambio', 'transmissao', 'transmission']),
    carroceria: campo(base, ['carroceria', 'body', 'tipo_carroceria']), uf: campo(base, ['uf', 'state', 'estado']).slice(0, 2).toUpperCase(),
    cor: campo(base, ['cor', 'color']), fipeCodigo: campo(fipe, ['codeFipe', 'codigo', 'codigo_fipe']) || campo(base, ['codigoFipe', 'codigo_fipe']),
    fipeValor: valorDeTexto(fipe.price ?? fipe.valor ?? base.valorFipe ?? base.valor_fipe ?? 0),
    tipo: /moto|ciclo/.test(segmento) ? 'moto' : 'carro',
  };
}

export async function consultarPlaca(valor: unknown): Promise<DadosPlaca | null> {
  const placa = placaLimpa(valor);
  if (!placaValida(placa)) return null;
  const servico = process.env.PLACA_API_URL;
  if (servico && servico.includes('{placa}')) {
    const token = process.env.PLACA_API_TOKEN;
    const resposta = await pegar(servico.replace('{placa}', placa), token ? { authorization: token.startsWith('Bearer ') ? token : `Bearer ${token}` } : {});
    const dados = lerRespostaPlaca(placa, resposta);
    if (dados) return dados;
  }
  return lerRespostaPlaca(placa, await pegar(`${FIPE}/plates/${placa}`, tokenFipe()));
}
