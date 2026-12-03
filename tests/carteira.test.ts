import test from 'node:test';
import assert from 'node:assert/strict';
import { carteiraCategory, inssType, parsePhones, situation, fillTemplate } from '../lib/carteira.ts';

test('categoria da carteira', () => {
  assert.equal(carteiraCategory('Novo Inss', 'Empréstimo consignado INSS'), 'INSS');
  assert.equal(carteiraCategory('Saque Aniversario'), 'FGTS');
  assert.equal(carteiraCategory('Refinanciamento De Veiculo'), 'Crédito com Garantia');
  assert.equal(carteiraCategory('Financiamento De Veiculos'), 'Financiamento');
  assert.equal(carteiraCategory('Refinanciamento'), 'INSS');
  assert.equal(carteiraCategory('Consorcio'), 'Consórcio');
  assert.equal(carteiraCategory('Proteção Auto'), 'Proteção Veicular');
  assert.equal(carteiraCategory('Portabilidade Siape'), 'Consignado Público');
  assert.equal(carteiraCategory('Enel'), 'Crédito Pessoal / Outros');
  // Categoria das planilhas prevalece; refin lançado como financiamento é garantia.
  assert.equal(carteiraCategory('REFINANCIAMENTO', 'Financiamento'), 'Crédito com Garantia');
  assert.equal(carteiraCategory('REFINANCIAMENTO DE VEIVULO', 'Financiamento'), 'Crédito com Garantia');
  assert.equal(carteiraCategory('REFINANCIAMENTO', 'Refinanciamento'), 'INSS');
  assert.equal(carteiraCategory('REFIN FEDERAL', 'Consignado Público'), 'Consignado Público');
  assert.equal(carteiraCategory('BOLSA FAMILIA / REFINANCIAMENTO', 'Bolsa Família / Auxílio'), 'Bolsa Família / Auxílio');
  assert.equal(carteiraCategory('MARGEM 5%', 'INSS'), 'INSS');
});

test('tipo de operação do INSS', () => {
  assert.equal(inssType('PORT E REFIN DA PORT'), 'Portabilidade + Refin');
  assert.equal(inssType('MARGEM AUMENTO'), 'Margem / Aumento');
  assert.equal(inssType('SAQUE CARTAO'), 'Saque cartão / complementar');
  assert.equal(inssType('NOVO INSS'), 'Contrato novo');
});

test('telefones só com números e DDD', () => {
  assert.deepEqual(parsePhones('88 - 9 8842-5993'), ['88988425993']);
  assert.deepEqual(parsePhones('8888790383'), ['88988790383']);
  assert.deepEqual(parsePhones('88996282515/996282515'), ['88996282515']);
  assert.deepEqual(parsePhones('8834131260/88996083958'), ['8834131260', '88996083958']);
  assert.deepEqual(parsePhones('88993095166OU88998132346'), ['88993095166', '88998132346']);
  assert.deepEqual(parsePhones('88 99711-0800'), []);
  assert.deepEqual(parsePhones(null), []);
});

test('situação e mensagem', () => {
  assert.equal(situation('Contrato Pago Dia 28/01/2021'), 'pago');
  assert.equal(situation('Cliente Desistiu'), 'nao');
  assert.equal(situation('Em Andamento'), 'andamento');
  assert.equal(situation('Registro histórico'), 'sem');
  assert.match(fillTemplate('Oi, {nome}!', { nome: 'MARIA ELIANA' }), /^Oi, Maria!/);
});
