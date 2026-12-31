import { bankInfo } from './banks.ts';
import { formatMoney as brl } from './money.ts';

export type MonthPdfRow = { name: string; cpf: string; bank: string; account: string; paidDate: string; value: number; commission: number; invoiceRate: number; invoiceFee: number; net: number; thiago: number; partner: number };
export type MonthPdf = {
  partnerName: string; month: string; status?: { paid: boolean; label: string }; groups: { key: string; label: string; rows: MonthPdfRow[] }[];
  production: number; contracts: number; commission: number; invoiceFee: number; net: number; thiago: number; partner: number;
  adjustments: { label: string; text: string; value: string; thiago: string; partner: string; debit: boolean }[];
  previous: { month: string; production: number; contracts: number }; analysis: string;
};

const INK = '#1f2a35', MUTED = '#5f6b76', LINE = '#e3e8ee', GREEN = '#1f6e48', RED = '#9b2c3a', DEBIT = '#b4433b', GOLD = '#85591a';
const day = (value: string) => /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10).split('-').reverse().join('/') : '-';
const cpf = (value: string) => value.replace(/\D/g, '').replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
export const bankLabel = (value: string) => value ? (/^\d{3}\b/.test(value.trim()) && bankInfo(value)?.name) || value.replace(/^\d+\s*[—-]\s*/, '') : '-';
const clean = (value: string) => value.replace(/[−—–]/g, '-').replace(/\u00a0/g, ' ');
const image = (src: string) => new Promise<HTMLImageElement | null>(resolve => { const item = new Image(); item.onload = () => resolve(item); item.onerror = () => resolve(null); item.src = src; });

/** PDF do mês da parceria, em A4 deitado: resumo, repasses, contratos com data de pagamento, ajustes e comparativo. */
export async function savePartnerMonthPdf(report: MonthPdf) {
  const [{ jsPDF }, tfLogo, ggLogo, tfMark] = await Promise.all([import('jspdf'), image('/tf-logo-no-bg.png'), image('/gg-veiculos-logo-384.png'), image('/tf-emblem-384.png')]);
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4', compress: true });
  const L = 30, R = 812, W = R - L, BOTTOM = 564, isGg = /gg ve[ií]culos/i.test(report.partnerName);
  const font = (size: number, bold: boolean) => { pdf.setFont('helvetica', bold ? 'bold' : 'normal'); pdf.setFontSize(size); };
  const text = (value: string, x: number, y: number, size = 9, bold = false, color = INK, align: 'left' | 'right' | 'center' = 'left') => { font(size, bold); pdf.setTextColor(color); pdf.text(clean(value), x, y, { align }); };
  const lines = (value: string, width: number, size: number, bold: boolean, max: number) => { font(size, bold); const all = pdf.splitTextToSize(clean(value), width) as string[]; if (all.length <= max) return all; const cut = all.slice(0, max); cut[max - 1] = `${cut[max - 1].slice(0, -3)}...`; return cut; };
  const box = (x: number, y: number, w: number, h: number, fill: string, border = '', radius = 8) => { pdf.setFillColor(fill); if (border) { pdf.setDrawColor(border); pdf.setLineWidth(.8); } pdf.roundedRect(x, y, w, h, radius, radius, border ? 'FD' : 'F'); };
  const picture = (item: HTMLImageElement | null, x: number, y: number, w: number, h: number) => { if (!item) return; const scale = Math.min(w / item.naturalWidth, h / item.naturalHeight), iw = item.naturalWidth * scale, ih = item.naturalHeight * scale; pdf.addImage(item, 'PNG', x + (w - iw) / 2, y + (h - ih) / 2, iw, ih, undefined, 'FAST'); };

  // Topo
  picture(tfLogo, L, 22, 92, 46);
  if (isGg) picture(ggLogo, L + 104, 20, 58, 50);
  const titleX = isGg ? L + 180 : L + 112;
  text('Relatório da parceria', titleX, 42, 20, true);
  text(`TF Assessoria e Finanças + ${report.partnerName}`, titleX, 59, 10, false, MUTED);
  text(report.month, R, 42, 16, true, INK, 'right');
  if (report.status) text(report.status.label, R, 59, 10, true, report.status.paid ? GREEN : GOLD, 'right');
  pdf.setDrawColor('#c49a55'); pdf.setLineWidth(1.2); pdf.line(L, 78, R, 78);

  // Resumo
  const cards: [string, string, string, string][] = [
    ['Valor financiado', brl(report.production), `${report.contracts} ${report.contracts === 1 ? 'contrato' : 'contratos'}`, INK],
    ['Comissão líquida', brl(report.commission), 'O que caiu do banco', INK],
    ['Taxa da nota', `- ${brl(report.invoiceFee)}`, 'Nota fiscal', DEBIT],
    ['Crédito líquido', brl(report.net), 'Valor a dividir', GREEN],
  ];
  const cardW = (W - 30) / 4;
  cards.forEach(([label, value, note, color], index) => { const x = L + index * (cardW + 10); box(x, 90, cardW, 58, index === 3 ? '#e7f3ec' : '#f6f8fa'); text(label, x + 12, 106, 9, false, MUTED); text(value, x + 12, 125, 15, true, color); text(note, x + 12, 140, 8.5, false, MUTED); });
  const halfW = (W - 10) / 2;
  ([['Repasse ' + report.partnerName, report.partner, '#8f2437', isGg ? ggLogo : null], ['Repasse Thiago', report.thiago, '#1c814b', tfMark]] as const).forEach(([label, value, fill, mark], index) => {
    const x = L + index * (halfW + 10), offset = mark ? 72 : 16; box(x, 158, halfW, 54, fill); picture(mark, x + 14, 164, 46, 42); text(label, x + offset, 178, 10, false, '#ffffff'); text(brl(value), x + offset, 200, 19, true, '#ffffff');
  });

  // Contratos
  const columns = [{ label: 'Cliente / CPF', w: 160 }, { label: 'Banco', w: 72 }, { label: 'Conta', w: 72 }, { label: 'Pagamento', w: 60 }, { label: 'Financiado', w: 78, right: true }, { label: 'Comissão', w: 68, right: true }, { label: 'Nota', w: 56, right: true }, { label: 'Crédito', w: 68, right: true }, { label: 'Thiago', w: 74, right: true }, { label: isGg ? 'GG Veículos' : 'Parceiro', w: 74, right: true }];
  const at = columns.map((_, index) => L + columns.slice(0, index).reduce((sum, column) => sum + column.w, 0));
  const cell = (index: number, value: string, y: number, size = 9, bold = false, color = INK) => text(value, columns[index].right ? at[index] + columns[index].w - 6 : at[index] + 8, y, size, bold, color, columns[index].right ? 'right' : 'left');
  let y = 224;
  const head = () => { box(L, y, W, 20, '#eceff3', '', 5); columns.forEach((column, index) => cell(index, column.label, y + 13.5, 8.5, true, '#46525d')); y += 24; };
  const room = (height: number, table = true) => { if (y + height <= BOTTOM) return; pdf.addPage(); y = 34; if (table) head(); };
  head();
  for (const group of report.groups) {
    room(50);
    box(L, y, W, 19, group.key === 'tf' ? '#b8863b' : '#a5281b', '', 5);
    text(group.label, L + 8, y + 13, 9.5, true, '#ffffff'); text(`${group.rows.length} ${group.rows.length === 1 ? 'cliente' : 'clientes'}`, R - 8, y + 13, 9, true, '#ffffff', 'right'); y += 22;
    if (!group.rows.length) { text('Nenhum cliente neste bloco.', L + 8, y + 12, 9, false, MUTED); y += 20; }
    for (const row of group.rows) {
      const name = lines(row.name, columns[0].w - 12, 9, true, 3), bank = lines(bankLabel(row.bank), columns[1].w - 10, 9, false, 2), account = lines(row.account || '-', columns[2].w - 10, 9, false, 2), height = 17 + Math.max(name.length + 1, bank.length, account.length) * 10.5 - 10.5 + 1, zero = Math.round(row.commission * 100) === 0;
      room(height);
      if (zero) { pdf.setFillColor('#fff2f2'); pdf.rect(L, y, W, height, 'F'); }
      name.forEach((line, index) => cell(0, line, y + 12 + index * 10.5, 9, true)); cell(0, cpf(row.cpf) || '-', y + 12 + name.length * 10.5, 8, false, MUTED);
      bank.forEach((line, index) => cell(1, line, y + 12 + index * 10.5)); account.forEach((line, index) => cell(2, line, y + 12 + index * 10.5));
      cell(3, day(row.paidDate), y + 12); cell(4, brl(row.value), y + 12);
      cell(5, brl(row.commission), y + 12, 9, true, zero ? DEBIT : GREEN); if (zero) cell(5, 'Retorno zero', y + 22, 7.5, false, DEBIT);
      cell(6, brl(row.invoiceFee), y + 12); cell(6, `${row.invoiceRate.toLocaleString('pt-BR')}%`, y + 22, 8, false, MUTED);
      cell(7, brl(row.net), y + 12, 9, true); cell(8, brl(row.thiago), y + 12, 9, true, GREEN); cell(9, brl(row.partner), y + 12, 9, true, RED);
      y += height; pdf.setDrawColor(LINE); pdf.setLineWidth(.6); pdf.line(L, y, R, y);
    }
    y += 4;
  }
  for (const item of report.adjustments) { room(20); pdf.setFillColor('#f8f9fc'); pdf.rect(L, y, W, 18, 'F'); const color = item.debit ? DEBIT : GREEN; text(item.label, L + 8, y + 12, 9, true, color); text(lines(item.text, 300, 9, false, 1)[0] || '', L + 120, y + 12, 9, false, MUTED); cell(7, item.value, y + 12, 9, true, color); cell(8, item.thiago, y + 12, 9, true, color); cell(9, item.partner, y + 12, 9, true, color); y += 20; }
  room(26);
  box(L, y, W, 23, '#e7f3ec', '', 5); text('Total do mês', L + 8, y + 15, 10, true);
  ([[4, report.production, INK], [5, report.commission, GREEN], [6, report.invoiceFee, INK], [7, report.net, INK], [8, report.thiago, GREEN], [9, report.partner, RED]] as const).forEach(([index, value, color]) => cell(index, brl(value), y + 15, 9.5, true, color));
  y += 33;

  // Comparativo
  const note = lines(report.analysis, W - 376, 8.5, false, 7), noteH = Math.max(72, 30 + note.length * 10.5);
  room(noteH, false);
  box(L, y, W, noteH, '#ffffff', LINE);
  text('Comparativo com o mês anterior', L + 14, y + 17, 10, true);
  const max = Math.max(report.previous.production, report.production, 1);
  [[report.previous.month, report.previous.production, '#b9c5d1'], [report.month, report.production, '#c49a55']].forEach(([label, value, fill], index) => { const top = y + 28 + index * 19; text(String(label), L + 14, top + 9, 8.5, false, MUTED); pdf.setFillColor('#f1f3f6'); pdf.roundedRect(L + 108, top + 1, 130, 10, 3, 3, 'F'); if (Number(value) > 0) { pdf.setFillColor(String(fill)); pdf.roundedRect(L + 108, top + 1, Math.max(6, 130 * Number(value) / max), 10, 3, 3, 'F'); } text(brl(Number(value)), L + 338, top + 9.5, 9, true, INK, 'right'); });
  text('Análise do período', L + 362, y + 17, 10, true); note.forEach((line, index) => text(line, L + 362, y + 31 + index * 10.5, 8.5, false, '#46525d'));

  const pages = pdf.getNumberOfPages(), today = new Date().toLocaleDateString('pt-BR');
  for (let page = 1; page <= pages; page++) { pdf.setPage(page); text(`TF Assessoria e Finanças · gerado em ${today}`, L, 580, 8, false, MUTED); text(`Página ${page} de ${pages}`, R, 580, 8, false, MUTED, 'right'); }
  const slug = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
  pdf.setProperties({ title: `Relatório ${report.partnerName} - ${report.month}`, author: 'TF Assessoria e Finanças' });
  pdf.save(`relatorio-${slug(report.partnerName) || 'parceiro'}-${slug(report.month)}.pdf`);
}

type Finance = { additional: number; additionalThiagoShare: number; additionalPartnerShare: number; appliedDeduction: number; sharedExpense: number; sharedExpenseThiagoShare: number; sharedExpensePartnerShare: number; consultancy: number };
type Descriptions = { bonusDescription?: string; deductionDescription?: string; sharedExpenseDescription?: string; consultancyDescription?: string };
export const monthPdfAdjustments = (finance: Finance, text: Descriptions = {}): MonthPdf['adjustments'] => [
  finance.additional > 0 ? { label: 'Valor adicional', text: text.bonusDescription || 'Bônus / campanha', value: `+ ${brl(finance.additional)}`, thiago: `+ ${brl(finance.additionalThiagoShare)}`, partner: `+ ${brl(finance.additionalPartnerShare)}`, debit: false } : null,
  finance.appliedDeduction > 0 ? { label: 'Dedução Thiago', text: text.deductionDescription || 'Débito / antecipação', value: `- ${brl(finance.appliedDeduction)}`, thiago: `- ${brl(finance.appliedDeduction)}`, partner: '-', debit: true } : null,
  finance.sharedExpense > 0 ? { label: 'Despesa dividida', text: text.sharedExpenseDescription || 'Pagamento dividido', value: `- ${brl(finance.sharedExpense)}`, thiago: `- ${brl(finance.sharedExpenseThiagoShare)}`, partner: `- ${brl(finance.sharedExpensePartnerShare)}`, debit: true } : null,
  finance.consultancy > 0 ? { label: 'Consultoria Thiago', text: text.consultancyDescription || 'Só no repasse Thiago', value: '-', thiago: `+ ${brl(finance.consultancy)}`, partner: '-', debit: false } : null,
].filter(item => item !== null);
