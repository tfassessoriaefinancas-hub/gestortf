import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFilter } from '../lib/senhor-tf-filter.ts';

test('Senhor TF entende pedidos de filtro', () => {
  assert.deepEqual(parseFilter('filtre 5 clientes do INSS para mandar bom dia'), { count: 5, category: 'INSS', days: 30, greeting: 'bomdia' });
  assert.deepEqual(parseFilter('separe dez clientes do FGTS sem contato há 60 dias'), { count: 10, category: 'FGTS', days: 60, greeting: null });
  assert.equal(parseFilter('me traga 3 clientes de refinanciamento de veículo boa tarde')?.category, 'Crédito com Garantia');
  assert.equal(parseFilter('mova o cliente Diego para em fechamento'), null);
  assert.equal(parseFilter('quem está em análise?'), null);
});
