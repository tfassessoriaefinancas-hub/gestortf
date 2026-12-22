// Conta do gasto do Robô TF com a Anthropic (sem banco nem rede), para poder testar.
export const MODELOS = ['claude-haiku-5-5', 'claude-sonnet-5-6'];
/** Dólares por milhão de tokens. */
const PRECOS: Record<string, { entrada: number; saida: number }> = { 'claude-haiku-5-5': { entrada: 0.1, saida: 0.5 }, 'claude-sonnet-5-6': { entrada: 2, saida: 10 } };
/** Câmbio propositalmente alto, para cobrir IOF e variação: a trava do robô fecha antes, nunca depois. */
const REAIS_POR_DOLAR = 6;
export const LIMITE_PADRAO = 50;
/** Folga guardada para respostas que já estavam em andamento quando o limite chegou. */
const FOLGA = 0.5;

export type Uso = { input_tokens?: number; output_tokens?: number; cache_creation_input_tokens?: number; cache_read_input_tokens?: number };
export function custoEmReais(modelo: string, uso: Uso | undefined) {
  const p = PRECOS[modelo] || PRECOS['claude-sonnet-5-6'], n = (v?: number) => Number(v) || 0;
  const entrada = n(uso?.input_tokens) + n(uso?.cache_creation_input_tokens) * 1.25 + n(uso?.cache_read_input_tokens) * 0.1;
  return (entrada * p.entrada + n(uso?.output_tokens) * p.saida) / 1e6 * REAIS_POR_DOLAR;
}
export function limiteEmReais(valor: string | undefined) {
  const n = Number(String(valor || '').replace(',', '.'));
  return Number.isFinite(n) && n >= 1 ? n : LIMITE_PADRAO;
}
export const passouDoLimite = (gasto: number, limite: number) => gasto + FOLGA >= limite;
/** Mês de Aracati (UTC-3, sem horário de verão). */
export const mesAtual = (agora = Date.now()) => new Date(agora - 3 * 3600_000).toISOString().slice(0, 7);
