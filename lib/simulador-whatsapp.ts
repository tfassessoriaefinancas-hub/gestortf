// Aviso de proposta concluída para o WhatsApp do Thiago, por link wa.me (sem API paga):
// o vendedor toca no botão, o WhatsApp abre com a mensagem pronta e ele só aperta enviar.
import { formatMoney } from './money.ts';
import type { Modalidade } from './simulador.ts';

export const WHATSAPP_TF = '5588997110800';

// Valores em centavos; a parcela em reais.
export type ResumoEnvio = {
  modalidade: Modalidade; cliente: string; veiculo: string; ano: string; placa: string;
  valorVeiculo: number; entrada: number; credito: number; financiado: number; prazo: number; parcela: number;
};

const moeda = (reais: number) => formatMoney(reais).replace(/\u00a0/g, ' ');

export function textoWhatsApp(id: number, r: ResumoEnvio, vendedor: string, origem: string) {
  const refin = r.modalidade === 'refinanciamento';
  return [
    `*Nova proposta de ${refin ? 'refinanciamento' : 'financiamento'} concluída*`,
    `Cliente: ${r.cliente}`,
    `Veículo: ${[r.veiculo || 'não informado', r.ano].filter(Boolean).join(' ')}${r.placa ? ` (placa ${r.placa})` : ''}`,
    `Valor do veículo: ${moeda(r.valorVeiculo / 100)}`,
    ...(refin ? [`Crédito pedido: ${moeda(r.credito / 100)}`] : [`Entrada: ${moeda(r.entrada / 100)}`, `Valor financiado: ${moeda(r.financiado / 100)}`]),
    `Prazo: ${r.prazo}x${r.parcela > 0 ? ` de ${moeda(r.parcela)} (estimada)` : ''}`,
    ...(vendedor ? [`Vendedor: ${vendedor}`] : []),
    `Ver no Gestão TF: ${origem.replace(/\/$/, '')}/?proposta=${id}`,
  ].join('\n');
}

export const mensagemWhatsApp = (id: number, r: ResumoEnvio, vendedor: string, origem: string) =>
  `https://wa.me/${WHATSAPP_TF}?text=${encodeURIComponent(textoWhatsApp(id, r, vendedor, origem))}`;
