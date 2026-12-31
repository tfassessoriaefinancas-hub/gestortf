import { partnerSettlementFinance } from './operation-finance.ts';

export type AnnualRow = { id: number; clientName: string; cpf: string; bank: string; account?: string; product: string; date: string; paidDate: string; value: number; gross: number; net: number; thiago: number; partner: number; group: 'tf' | 'gg' };
export type AnnualSettlement = { period: string; bonus?: number; bonusDescription?: string; deduction?: number; deductionDescription?: string; consultancy?: number; consultancyDescription?: string; sharedExpense?: number; sharedExpenseDescription?: string };
export type AnnualMonth = { period: string; rows: AnnualRow[]; contracts: number; production: number; gross: number; net: number; thiago: number; partner: number };

const money = (value: number) => Math.round(value * 100) / 100;
const sum = (rows: AnnualRow[], key: 'value' | 'gross' | 'net' | 'thiago' | 'partner') => money(rows.reduce((total, row) => total + (Number(row[key]) || 0), 0));

/** Anos com contrato ou acerto registrado, do mais novo para o mais antigo. */
export function annualYears(rows: Pick<AnnualRow, 'date'>[], settlements: Pick<AnnualSettlement, 'period'>[] = []) {
  return [...new Set([...rows.map(row => row.date.slice(0, 4)), ...settlements.map(item => item.period.slice(0, 4))].filter(year => /^20\d{2}$/.test(year)))].sort((a, b) => b.localeCompare(a));
}

/** Soma os meses com a mesma regra do acerto mensal: cada mês fecha com os próprios adicionais, deduções, despesas e consultoria. */
export function annualReport(allRows: AnnualRow[], year: string, settlements: AnnualSettlement[] = []) {
  const rows = allRows.filter(row => row.date.startsWith(`${year}-`));
  const inYear = settlements.filter(item => item.period.startsWith(`${year}-`));
  const periods = [...new Set([...rows.map(row => row.date.slice(0, 7)), ...inYear.filter(item => item.bonus || item.deduction || item.consultancy || item.sharedExpense).map(item => item.period)])].sort();
  const months: AnnualMonth[] = periods.map(period => {
    const monthRows = rows.filter(row => row.date.startsWith(period)).sort((a, b) => (a.paidDate || a.date).localeCompare(b.paidDate || b.date) || a.clientName.localeCompare(b.clientName, 'pt-BR'));
    const extra = inYear.find(item => item.period === period);
    const base = { net: sum(monthRows, 'net'), thiago: sum(monthRows, 'thiago'), partner: sum(monthRows, 'partner') };
    const closed = extra ? partnerSettlementFinance(base.net, base.thiago, base.partner, extra.bonus, extra.deduction, extra.consultancy, extra.sharedExpense) : null;
    return { period, rows: monthRows, contracts: monthRows.filter(row => row.id > 0).length, production: sum(monthRows, 'value'), gross: sum(monthRows, 'gross'), net: closed ? closed.creditNet : base.net, thiago: closed ? closed.thiagoShare : base.thiago, partner: closed ? closed.partnerShare : base.partner };
  });
  const add = (key: 'contracts' | 'production' | 'gross' | 'net' | 'thiago' | 'partner') => money(months.reduce((total, month) => total + month[key], 0));
  return { months, contracts: add('contracts'), production: add('production'), gross: add('gross'), net: add('net'), thiago: add('thiago'), partner: add('partner') };
}
