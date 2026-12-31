import assert from 'node:assert/strict';
import test from 'node:test';
import { annualReport, annualYears, type AnnualRow } from '../lib/annual-report.ts';
import { partnerFinance, partnerSettlementFinance } from '../lib/operation-finance.ts';

const row = (id: number, date: string, gross: number, group: 'tf' | 'gg' = 'gg'): AnnualRow => {
  const f = partnerFinance(gross, 26.09, 2.01, 50);
  return { id, clientName: `Cliente ${id}`, cpf: '', bank: '', product: '', date, paidDate: date, value: gross * 10, gross, net: f.net, thiago: f.thiagoShare, partner: f.partnerShare, group };
};
test('relatório do ano soma os meses com o acerto de cada mês', () => {
  const rows = [row(1, '2026-11-05', 1938), row(2, '2026-12-10', 1800, 'tf'), row(3, '2026-12-01', 1275), row(4, '2025-12-01', 999)];
  const report = annualReport(rows, '2026', [{ period: '2026-11', consultancy: 300, sharedExpense: 839.2 }, { period: '2025-12', bonus: 50 }]);
  assert.deepEqual(report.months.map(m => m.period), ['2026-11', '2026-12']);
  assert.equal(report.contracts, 3);
  const nov = partnerSettlementFinance(rows[0].net, rows[0].thiago, rows[0].partner, 0, 0, 300, 839.2);
  assert.equal(report.months[0].thiago, nov.thiagoShare);
  assert.equal(report.months[0].partner, nov.partnerShare);
  assert.equal(report.thiago, Math.round((nov.thiagoShare + rows[1].thiago + rows[2].thiago) * 100) / 100);
  assert.deepEqual(report.months[1].rows.map(r => r.id), [3, 2]);
  assert.deepEqual(annualYears(rows), ['2026', '2025']);
});
