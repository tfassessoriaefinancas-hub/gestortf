import assert from 'node:assert/strict';
import test from 'node:test';
import { receivingAccountOf } from '../lib/receiving-account.ts';
import { importedPartnerFinance } from '../lib/operation-finance.ts';

test('conta de recebimento segue o banco e respeita a escolha feita', () => {
  for (const bank of ['341 — Itaú', 'Itaú', '336 — C6 Bank', 'C6 Bank', '655 — Banco BV', 'Banco BV']) assert.equal(receivingAccountOf({ bank }), 'C6 Bank');
  assert.equal(receivingAccountOf({ bank: '033 — Santander' }), 'Santander');
  assert.equal(receivingAccountOf({ bank: '237 — Bradesco' }), '');
  assert.equal(receivingAccountOf({ bank: 'Itaú', receivingAccount: 'Santander' }), 'Santander');
});
test('comissão líquida digitada só desconta a nota', () => {
  const finance = importedPartnerFinance(1432.38, 0, 2.01, 50, 1500, 1400, 700);
  assert.equal(finance.afterIla, 1432.38);
  assert.equal(Math.round(finance.net * 100) / 100, 1403.59);
});
