import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatMoney, parseMoney, toCents } from '../lib/money.ts';
import { importedPartnerFinance, operationFinance, partnerAdditionalFinance, partnerFinance, partnerSettlementFinance, revenueAmounts, type CommissionRow } from '../lib/operation-finance.ts';

test('reais keep cents in Brazilian and numeric input', () => {
  for (const [input, expected] of [['R$ 469,38', 469.38], ['1.261,59', 1261.59], ['17.900,00', 17900], ['42650.00', 42650]] as const) {
    assert.equal(parseMoney(input), expected);
    assert.equal(toCents(input), Math.round(expected * 100));
    assert.match(formatMoney(expected), /^R\$\s[\d.]+,\d{2}$/);
  }
});

test('the current rate overrides imported partner totals without including advisory fees', () => {
  const rows: CommissionRow[] = [
    { id: 1, rate_bps: 600, value_cents: 255900, status: 'recebida', notes: 'Comissão' },
    { id: 2, rate_bps: null, value_cents: 100000, status: 'recebida', notes: 'Taxa de assessoria' },
    { id: 3, rate_bps: null, value_cents: 189000, status: 'recebida', notes: 'Base após ILA parceiro GG' },
  ];
  const current = operationFinance(4265000, { commissionRate: 4, advisoryFeeCents: 100000, sourceCommissionCents: 255900 }, rows, 26.06);
  assert.equal(current.grossCents, 170600);
  assert.equal(current.totalCents, 270600);
  const partner = partnerFinance(current.grossCents / 100, 26.06, 2, 50);
  assert.equal(formatMoney(partner.afterIla).replace(/\s/g, ''), 'R$1.261,42');
  assert.equal(formatMoney(partner.partnerShare).replace(/\s/g, ''), 'R$618,09');
  assert.equal(operationFinance(4265000, { commissionRate: 0 }, rows).grossCents, 0);
});

test('partial receipts and imported amounts survive without a new distribution rule', () => {
  const rows: CommissionRow[] = [
    { id: 1, rate_bps: 400, value_cents: 20000, status: 'recebida', notes: 'Comissão · Parcela 1/2' },
    { id: 2, rate_bps: 400, value_cents: 20000, status: 'prevista', notes: 'Comissão · Parcela 2/2' },
  ];
  const partial = operationFinance(1000000, { commissionRate: 4, commissionPaid: true }, rows);
  assert.equal(partial.receivedCents, 20000);
  assert.equal(partial.pendingCents, 20000);
  assert.equal(partial.commissionPaid, false);
  const corrected = operationFinance(1000000, { commissionRate: 6 }, rows);
  assert.deepEqual([...revenueAmounts(corrected, rows)], [[1, 30000], [2, 30000]]);
  const legacy = operationFinance(1000000, {}, [{ id: 3, rate_bps: null, value_cents: 46938, status: 'historica', notes: 'Comissão importada' }]);
  assert.equal(legacy.grossCents, 46938);
  assert.equal(legacy.receivedCents, 46938);
  const partnerLegacy = operationFinance(1000000, {}, [{ id: 4, rate_bps: null, value_cents: 73400, status: 'recebida', notes: 'Base após ILA parceiro GG' }], 26.6);
  assert.equal(partnerLegacy.grossCents, 100000);
  assert.equal(partnerLegacy.receivedCents, 100000);
});

test('partner campaign additions use the existing share rule', () => {
  assert.deepEqual(partnerAdditionalFinance(100, 50), { net: 100, tfShare: 50, thiagoShare: 50, partnerShare: 50 });
  assert.deepEqual(partnerAdditionalFinance(125.5, 40), { net: 125.5, tfShare: 40, thiagoShare: 50.2, partnerShare: 75.3 });
  assert.deepEqual(partnerAdditionalFinance(1583.7, 0), { net: 1583.7, tfShare: 0, thiagoShare: 0, partnerShare: 1583.7 });
});

test('monthly additions are split equally and deductions come from Thiago', () => {
  const september = partnerSettlementFinance(11708.41, 5854.21, 5854.21, 0, 1000);
  assert.equal(september.creditNet, 10708.41);
  assert.equal(september.partnerShare, 5854.21);
  assert.equal(september.thiagoShare, 4854.21);
  assert.deepEqual(partnerSettlementFinance(2000, 1000, 1000, 500, 300), {
    baseNet: 2000, baseThiagoShare: 1000, basePartnerShare: 1000, additional: 500, additionalThiagoShare: 250, additionalPartnerShare: 250, deduction: 300,
    appliedDeduction: 300, creditNet: 2200, consultancy: 0, sharedExpense: 0, sharedExpenseThiagoShare: 0, sharedExpensePartnerShare: 0, thiagoShare: 950, partnerShare: 1250,
  });
  assert.deepEqual(partnerSettlementFinance(2000, 1000, 1000, 0, 1400), {
    baseNet: 2000, baseThiagoShare: 1000, basePartnerShare: 1000, additional: 0, additionalThiagoShare: 0, additionalPartnerShare: 0, deduction: 1400,
    appliedDeduction: 1000, creditNet: 1000, consultancy: 0, sharedExpense: 0, sharedExpenseThiagoShare: 0, sharedExpensePartnerShare: 0, thiagoShare: 0, partnerShare: 1000,
  });
});

test('consultoria Thiago soma só no repasse Thiago', () => {
  const result = partnerSettlementFinance(2000, 1000, 1000, 0, 0, 300);
  assert.equal(result.consultancy, 300);
  assert.equal(result.thiagoShare, 1300);
  assert.equal(result.partnerShare, 1000);
  assert.equal(result.creditNet, 2000);
  const withDeduction = partnerSettlementFinance(2000, 1000, 1000, 0, 1400, 300);
  assert.equal(withDeduction.thiagoShare, 300);
});

test('despesa dividida sai metade de cada repasse e reduz o crédito líquido', () => {
  const result = partnerSettlementFinance(2000, 1000, 1000, 0, 0, 0, 839);
  assert.equal(result.sharedExpenseThiagoShare, 419.5);
  assert.equal(result.sharedExpensePartnerShare, 419.5);
  assert.equal(result.thiagoShare, 580.5);
  assert.equal(result.partnerShare, 580.5);
  assert.equal(result.creditNet, 1161);
  const odd = partnerSettlementFinance(2000, 1000, 1000, 0, 0, 0, 839.01);
  assert.equal(odd.sharedExpenseThiagoShare + odd.sharedExpensePartnerShare, 839.01);
});

test('imported partner statements preserve exact cents', () => {
  const imported = importedPartnerFinance(1706.23, 26.06, 2.01, 50, 1261.59, 1236.23, 618.12);
  assert.equal(imported.afterIla, 1261.59);
  assert.equal(imported.ilaValue, 444.64);
  assert.equal(imported.invoiceFee, 25.36);
  assert.equal(imported.net, 1236.23);
  assert.equal(imported.thiagoShare, 618.12);
  assert.equal(imported.partnerShare, 618.11);
});


test('fixed commission keeps exact cents and overrides every percentage', () => {
  const rows: CommissionRow[] = [{id:1,rate_bps:375,value_cents:159937,status:'prevista',notes:'Comissão'}];
  const result=operationFinance(4265000,{commissionRate:3.6,commissionAmountCents:46938,advisoryFeeCents:10000},rows);
  assert.equal(result.commissionAmount,469.38);
  assert.equal(result.hasCommissionRate,false);
  assert.equal(result.grossCents,46938);
  assert.equal(result.totalCents,56938);
  assert.equal(result.pendingCents,56938);
  assert.equal(revenueAmounts(result,rows).get(1),46938);
  assert.equal(operationFinance(5000000,{commissionRate:6,commissionAmountCents:0},rows).grossCents,0);
  assert.equal(operationFinance(5000000,{commissionRate:6,commissionAmountCents:null},rows).grossCents,300000);
});

test('fixed commission retains partial payment history and cent totals', () => {
  const rows: CommissionRow[] = [
    {id:1,rate_bps:null,value_cents:23469,status:'recebida',notes:'Comissão · Parcela 1/2'},
    {id:2,rate_bps:null,value_cents:23469,status:'prevista',notes:'Comissão · Parcela 2/2'},
  ];
  const result=operationFinance(1234567,{commissionAmountCents:46938},rows);
  assert.equal(result.receivedCents,23469);
  assert.equal(result.pendingCents,23469);
  assert.deepEqual([...revenueAmounts(result,rows)],[[1,23469],[2,23469]]);
});

test('monthly additional 340 adds 170 to each share and removal restores base amounts', () => {
  const result = partnerSettlementFinance(2000, 800, 1200, 340);
  assert.equal(result.creditNet, 2340);
  assert.equal(result.thiagoShare, 970);
  assert.equal(result.partnerShare, 1370);
  assert.equal(result.additionalThiagoShare, 170);
  assert.equal(result.additionalPartnerShare, 170);
  const removed = partnerSettlementFinance(2000, 800, 1200, 0);
  assert.equal(removed.creditNet, 2000);
  assert.equal(removed.thiagoShare, 800);
  assert.equal(removed.partnerShare, 1200);
  const cents = partnerSettlementFinance(0, 0, 0, 340.01);
  assert.equal(cents.thiagoShare, 170.01);
  assert.equal(cents.partnerShare, 170);
  assert.equal(Math.round((cents.thiagoShare + cents.partnerShare) * 100), 34001);
});
