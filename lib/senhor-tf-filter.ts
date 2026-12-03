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

export type FilterRequest = { count: number; category: CarteiraCategory | null; days: number; greeting: 'bomdia' | 'boatarde' | null };

/** Reconhece pedidos de filtro: "filtre 5 clientes do INSS para mandar bom dia". */
export function parseFilter(text: string): FilterRequest | null {
  const t = normalizeText(text);
  if (!/(FILTR|SEPAR|SELECION|LISTA|TRAG|TRAZ|BUSCA|PEGA|ESCOLH|ME DA|ME DE|QUERO|MOSTR)/.test(t) || !/CLIENTE/.test(t)) return null;
  if (/\b(MOVE|MOVA|MOVER|CRIA|CRIE|CADASTR|EXCLU|APAG)\w*/.test(t)) return null;
  const near = t.match(/\b(\d{1,3})\s*(CLIENTE|PESSOA|CONTATO)/);
  const word = Object.keys(NUMBERS).find(w => new RegExp(`\\b${w.toUpperCase()}\\b`).test(t));
  const loose = t.match(/\b(\d{1,3})\b(?!\s*DIA)/);
  const count = Math.max(1, Math.min(30, near ? Number(near[1]) : word ? NUMBERS[word] : loose ? Number(loose[1]) : 5));
  const category = CATEGORY_WORDS.find(([re]) => re.test(t))?.[1] || null;
  const daysMatch = t.match(/(\d{1,3})\s*DIAS/);
  const days = daysMatch ? Math.min(365, Number(daysMatch[1])) : 30;
  const greeting = /BOM DIA/.test(t) ? 'bomdia' : /BOA TARDE|BOA NOITE/.test(t) ? 'boatarde' : null;
  return { count, category, days, greeting };
}

