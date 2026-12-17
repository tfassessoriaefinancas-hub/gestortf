import test from 'node:test';
import assert from 'node:assert/strict';
import { mensagemWhatsApp, textoWhatsApp, type ResumoEnvio } from '../lib/simulador-whatsapp.ts';

const base: ResumoEnvio = { modalidade: 'financiamento', cliente: 'MARIA DA SILVA', veiculo: 'Fiat Argo Drive 1.0', ano: '2021/2022', placa: 'ABC1D23', valorVeiculo: 5000000, entrada: 1000000, credito: 0, financiado: 4000000, prazo: 48, parcela: 0 };

test('aviso de WhatsApp traz cliente, veículo, valores, prazo e o link do card', () => {
  const texto = textoWhatsApp(77, base, 'João', 'https://gestortf.vercel.app/');
  assert.match(texto, /Cliente: MARIA DA SILVA/);
  assert.match(texto, /Veículo: Fiat Argo Drive 1\.0 2021\/2022 \(placa ABC1D23\)/);
  assert.match(texto, /Valor do veículo: R\$ 50\.000,00/);
  assert.match(texto, /Entrada: R\$ 10\.000,00/);
  assert.match(texto, /Valor financiado: R\$ 40\.000,00/);
  assert.match(texto, /Prazo: 48x$/m);
  assert.match(texto, /Vendedor: João/);
  assert.match(texto, /Ver no Gestão TF: https:\/\/gestortf\.vercel\.app\/\?proposta=77$/);
});

test('refinanciamento mostra o crédito pedido e o link vai para o WhatsApp da TF', () => {
  const r = { ...base, modalidade: 'refinanciamento' as const, entrada: 0, credito: 2000000, financiado: 2000000, parcela: 812.5 };
  const texto = textoWhatsApp(5, r, '', 'https://gestortf.vercel.app');
  assert.match(texto, /Crédito pedido: R\$ 20\.000,00/);
  assert.doesNotMatch(texto, /Entrada:/);
  assert.match(texto, /Prazo: 48x de R\$ 812,50 \(estimada\)/);
  const link = mensagemWhatsApp(5, r, '', 'https://gestortf.vercel.app');
  assert.ok(link.startsWith('https://wa.me/5588997110800?text='));
  assert.equal(decodeURIComponent(link.split('?text=')[1]), texto);
});
