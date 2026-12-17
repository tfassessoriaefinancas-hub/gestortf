import test from 'node:test';
import assert from 'node:assert/strict';
import { cnpjValido, cpfValido, etapaDaProposta, mediasPorBanco, retornoPrevisto, simular, simularPrazos, taxaDaProposta, taxaMedia, type TaxaReal } from '../lib/simulador.ts';
import { lerRespostaPlaca } from '../lib/consultas-veiculo.ts';

const taxa = (banco: string, valor: number): TaxaReal => ({ id: `${banco}${valor}`, banco, taxa: valor, prazo: 48, financiado: 0, parcela: 0, data: '2026-12-17', obs: '', criado: 1 });

test('Simulador usa a média das propostas reais de cada banco', () => {
  const medias = mediasPorBanco([taxa('C6 Bank', 1.8), taxa('C6 Bank', 2.0), taxa('Itaú', 1.7)]);
  assert.deepEqual(medias.map(m => [m.banco, m.taxa, m.propostas]), [['Itaú', 1.7, 1], ['C6 Bank', 1.9, 2]]);
  const resultado = simular(medias, 40000, 48);
  assert.equal(resultado[0].banco, 'Itaú');
  assert.ok(resultado[0].parcela < resultado[1].parcela);
});

test('Taxa tirada da parcela e retorno fixo de 6%', () => {
  const t = taxaDaProposta(40000, 1277.68, 48);
  assert.ok(t && Math.abs(t - 1.9) < 0.01, String(t));
  assert.equal(retornoPrevisto(40000), 2400);
});

test('Vendedor acompanha a etapa do Kanban', () => {
  assert.equal(etapaDaProposta('financiamentos', 'aberto').label, 'Pré-análise');
  assert.equal(etapaDaProposta('assinatura', 'aberto').label, 'Em assinatura');
  assert.equal(etapaDaProposta('finalizado', 'concluido').label, 'Paga');
  assert.equal(etapaDaProposta('cancelado', 'cancelado').encerrada, true);
});

test('Vendedor simula pela média geral da modalidade, sem banco', () => {
  const refin = { ...taxa('Omni Banco', 2.6), modalidade: 'refinanciamento' as const };
  const lista = [taxa('C6 Bank', 1.8), taxa('Itaú', 2.0), refin];
  assert.equal(taxaMedia(lista, 'financiamento'), 1.9);
  assert.equal(taxaMedia(lista, 'refinanciamento'), 2.6);
  assert.deepEqual(mediasPorBanco(lista, 'refinanciamento').map(m => m.banco), ['Omni Banco']);
  assert.equal(mediasPorBanco(lista, 'financiamento').length, 2);
  const linhas = simularPrazos(1.9, 40000, [48]);
  assert.equal(linhas[0].parcela, 1277.68);
  assert.deepEqual(simularPrazos(null, 40000), []);
});

test('Proposta completa valida CPF e CNPJ pelos dígitos', () => {
  assert.equal(cpfValido('529.982.247-25'), true);
  assert.equal(cpfValido('529.982.247-24'), false);
  assert.equal(cpfValido('111.111.111-11'), false);
  assert.equal(cnpjValido('28.905.395/0001-90'), true);
  assert.equal(cnpjValido('28.905.395/0001-91'), false);
});

test('Consulta de placa entende respostas de serviços diferentes', () => {
  const a = lerRespostaPlaca('NUT0099', { brand: 'VW', model: 'VW/GOLF SPORTLINE', year: '2010/2011', fuel: 'Flex', state: 'ce', fipePrices: [{ codeFipe: '005295-1', model: 'Golf Sportline 1.6', price: 'R$ 49.954,00' }] });
  assert.equal(a?.anoFabricacao, '2010'); assert.equal(a?.anoModelo, '2011'); assert.equal(a?.uf, 'CE'); assert.equal(a?.fipeValor, 49954); assert.equal(a?.fipeCodigo, '005295-1');
  const b = lerRespostaPlaca('ABC1D23', { dados: { marca: 'Fiat', modelo: 'Strada', anoModelo: 2023, anoFabricacao: 2022, valor_fipe: 98500.5 } });
  assert.equal(b?.marca, 'FIAT'); assert.equal(b?.anoModelo, '2023'); assert.equal(b?.fipeValor, 98500.5);
  assert.equal(lerRespostaPlaca('ABC1D23', { erro: true }), null);
});
