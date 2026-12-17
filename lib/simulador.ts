// Simulador multibanco de financiamento de veículo (pedido do Thiago, 17/12/2026).
// Sem tabela fixa de taxas: cada banco usa a média das taxas tiradas de propostas reais que o Thiago cadastra.
// O retorno da TF é sempre 6% e nunca aparece para o vendedor que simula.
import { implicitMonthlyRate, pricePayment } from './financial-calculator.ts';

export const RETORNO_PERCENT = 6;
export const PRAZOS = [12, 18, 24, 36, 48, 60] as const;

// Bancos sugeridos para cadastrar as taxas (os mais usados em financiamento de veículo).
export const BANCOS_FINANCIAMENTO = ['C6 Bank', 'Itaú', 'Banco BV', 'Bradesco', 'Santander', 'Banco PAN', 'Banco Safra', 'Banco do Brasil', 'Caixa Econômica Federal', 'Omni Banco', 'Banco Daycoval', 'Banco Mercantil'];

export type TaxaReal = {
  id: string;
  banco: string;
  taxa: number; // % ao mês
  prazo: number;
  financiado: number;
  parcela: number;
  data: string; // AAAA-MM-DD
  obs: string;
  opId?: number | null;
  criado: number;
};

export type MediaBanco = { banco: string; taxa: number; propostas: number; menor: number; maior: number; ultima: string };

export type ResultadoBanco = MediaBanco & { parcela: number; total: number; juros: number };

export type EtapaProposta = { id: string; label: string; tone: string };

// Etapas que o vendedor acompanha, na mesma ordem do Kanban.
export const ETAPAS: EtapaProposta[] = [
  { id: 'financiamentos', label: 'Pré-análise', tone: 'mint' },
  { id: 'atendimento', label: 'Em atendimento', tone: 'sky' },
  { id: 'analise', label: 'Em análise', tone: 'lilac' },
  { id: 'indecisao', label: 'Em decisão', tone: 'sand' },
  { id: 'assinatura', label: 'Em assinatura', tone: 'peach' },
  { id: 'pagamento', label: 'Aguardando pagamento', tone: 'mint' },
  { id: 'finalizado', label: 'Paga', tone: 'green' },
];

export function etapaDaProposta(stage: string, status: string) {
  if (status === 'concluido') return { indice: ETAPAS.length - 1, label: 'Paga', encerrada: false, tone: 'green' };
  if (stage === 'cancelado' || status === 'cancelado' || status === 'excluido' || status === 'encerrado') return { indice: -1, label: 'Encerrada', encerrada: true, tone: 'rose' };
  const indice = ETAPAS.findIndex(etapa => etapa.id === stage);
  if (indice < 0) return { indice: 0, label: 'Pré-análise', encerrada: false, tone: 'mint' };
  return { indice, label: ETAPAS[indice].label, encerrada: false, tone: ETAPAS[indice].tone };
}

const arred = (valor: number, casas = 2) => Math.round(valor * 10 ** casas) / 10 ** casas;

export function taxaDaProposta(financiado: number, parcela: number, prazo: number) {
  const taxa = implicitMonthlyRate(financiado, parcela, prazo);
  return taxa == null || !Number.isFinite(taxa) || taxa <= 0 || taxa > 15 ? null : arred(taxa, 4);
}

export function mediasPorBanco(taxas: TaxaReal[]): MediaBanco[] {
  const grupos = new Map<string, TaxaReal[]>();
  for (const item of taxas) {
    if (!(item.taxa > 0)) continue;
    const chave = item.banco.trim();
    grupos.set(chave, [...(grupos.get(chave) || []), item]);
  }
  return [...grupos.entries()].map(([banco, lista]) => {
    const valores = lista.map(item => item.taxa);
    return {
      banco,
      taxa: arred(valores.reduce((soma, valor) => soma + valor, 0) / valores.length, 4),
      propostas: lista.length,
      menor: Math.min(...valores),
      maior: Math.max(...valores),
      ultima: lista.map(item => item.data).sort().at(-1) || '',
    };
  }).sort((a, b) => a.taxa - b.taxa);
}

export function simular(medias: Pick<MediaBanco, 'banco' | 'taxa' | 'propostas' | 'menor' | 'maior' | 'ultima'>[], financiado: number, prazo: number): ResultadoBanco[] {
  if (!(financiado > 0) || !(prazo > 0)) return [];
  return medias.map(media => {
    const parcela = pricePayment(financiado, media.taxa, prazo);
    const total = arred(parcela * prazo);
    return { ...media, parcela, total, juros: arred(total - financiado) };
  }).filter(item => item.parcela > 0).sort((a, b) => a.parcela - b.parcela);
}

export const retornoPrevisto = (financiado: number) => arred(financiado * RETORNO_PERCENT / 100);
