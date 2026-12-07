import { normalizeText, type CarteiraCategory } from './carteira.ts';

// Senhor TF: reconhece pedidos de filtro de clientes escritos ou falados.
const NUMBERS: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, quinze: 15, vinte: 20, trinta: 30 };
const CATEGORY_WORDS: [RegExp, CarteiraCategory][] = [
  [/\bINSS\b|APOSENTAD|PENSIONIST/, 'INSS'],
  [/\bFGTS\b|SAQUE ANIVERSARIO/, 'FGTS'],
  [/CONSORCIO/, 'Consórcio'],
  [/GARANTIA|REFIN\w* DE VEICULO/, 'Crédito com Garantia'],
  [/FINANCIAMENTO/, 'Financiamento'],
  [/PROTECAO|SEGURO AUTO/, 'Proteção Veicular'],
  [/SERVIDOR|PUBLICO|SIAPE|FEDERAL|PREFEITURA/, 'Consignado Público'],
  [/BOLSA|AUXILIO/, 'Bolsa Família / Auxílio'],
  [/PESSOAL|\bCLT\b|TRABALHADOR/, 'Crédito Pessoal / Outros'],
];

export type ContractKind = 'novo' | 'refin' | 'portabilidade' | 'cartao';
export type FilterRequest = { count: number; category: CarteiraCategory | null; days: number; greeting: 'bomdia' | 'boatarde' | null; contract: ContractKind | null; month: string | null; year: string | null; daysAsked: boolean };
const MONTHS: Record<string, string> = { JANEIRO: '01', FEVEREIRO: '02', MARCO: '03', ABRIL: '04', MAIO: '05', JUNHO: '06', JULHO: '07', AGOSTO: '08', SETEMBRO: '09', OUTUBRO: '10', NOVEMBRO: '11', DEZEMBRO: '12' };
export const CONTRACT_LABEL: Record<ContractKind, string> = { novo: 'contrato novo', refin: 'refinanciamento', portabilidade: 'portabilidade', cartao: 'cartão consignado' };

/** Reconhece pedidos de filtro: "filtre 5 clientes do INSS para mandar bom dia". */
export function parseFilter(text: string): FilterRequest | null {
  const t = normalizeText(text);
  if (!/(FILTR|SEPAR|SELECION|LISTA|TRAG|TRAZ|BUSCA|PEGA|ESCOLH|ME DA|ME DE|QUERO|MOSTR)/.test(t) || !/CLIENTE/.test(t)) return null;
  if (/\b(MOVE|MOVA|MOVER|CRIA|CRIE|CADASTR|EXCLU|APAG)\w*/.test(t)) return null;
  const near = t.match(/\b(\d{1,3})\s*(CLIENTE|PESSOA|CONTATO)/);
  const word = Object.keys(NUMBERS).find(w => new RegExp(`\\b${w.toUpperCase()}\\b`).test(t));
  const loose = t.replace(/\b20\d{2}\b/g, ' ').replace(/\b\d{1,2}\s*\/\s*20\d{2}\b/g, ' ').match(/\b(\d{1,3})\b(?!\s*DIA)/);
  const count = Math.max(1, Math.min(30, near ? Number(near[1]) : word ? NUMBERS[word] : loose ? Number(loose[1]) : 5));
  const category = CATEGORY_WORDS.find(([re]) => re.test(t))?.[1] || null;
  const daysMatch = t.match(/(\d{1,3})\s*DIAS/);
  const days = daysMatch ? Math.min(365, Number(daysMatch[1])) : 30;
  const greeting = /BOM DIA/.test(t) ? 'bomdia' : /BOA TARDE|BOA NOITE/.test(t) ? 'boatarde' : null;
  const contract: ContractKind | null = /PORTABILIDADE|\bPORT\b/.test(t) ? 'portabilidade' : /REFIN/.test(t) ? 'refin' : /CARTAO|\bRMC\b|\bRCC\b/.test(t) ? 'cartao' : /\bNOVO\b|\bNOVOS\b|MARGEM LIVRE/.test(t) ? 'novo' : null;
  const year = t.match(/\b(20\d{2})\b/)?.[1] || null;
  const monthWord = Object.keys(MONTHS).find(m => new RegExp(`\\b${m}\\b`).test(t));
  const monthNum = t.match(/\b(0?[1-9]|1[0-2])\s*\/\s*(20\d{2})\b/);
  const month = monthNum ? `${monthNum[2]}-${monthNum[1].padStart(2, '0')}` : monthWord && year ? `${year}-${MONTHS[monthWord]}` : null;
  return { count, category, days, greeting, contract, month, year: month ? null : year, daysAsked: Boolean(daysMatch) };
}

