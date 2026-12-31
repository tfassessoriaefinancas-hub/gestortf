'use client';
import { Fragment, type ReactNode, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { formatMoney as brl } from '../lib/money';
import { bankInfo } from '../lib/banks';
import { annualReport, annualYears, type AnnualRow, type AnnualSettlement } from '../lib/annual-report';

type Props = { title: string; rows: AnnualRow[]; settlements?: AnnualSettlement[]; /** Relatório da parceria (repasses) ou da produção própria. */ partnership?: boolean; partnerLabel?: string; renderBank: (value: string) => ReactNode; onClose: () => void };
const monthName = (period: string) => { const label = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' }).format(new Date(`${period}-01T00:00:00Z`)); return label.charAt(0).toUpperCase() + label.slice(1); };
const day = (value: string) => /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10).split('-').reverse().join('/') : '—';
const cpf = (value: string) => value.replace(/\D/g, '').replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
const bankText = (value: string) => value ? (/^\d{3}\b/.test(value.trim()) && bankInfo(value)?.name) || value.replace(/^\d+\s*[—-]\s*/, '') : '-';
const isZero = (row: AnnualRow) => row.id > 0 && Math.round(row.gross * 100) === 0;
const plural = (count: number) => `${count} ${count === 1 ? 'contrato' : 'contratos'}`;
const adjustments = (item?: AnnualSettlement) => item ? [
  item.bonus ? { label: 'Valor adicional', text: item.bonusDescription || 'Bônus / campanha', value: `+ ${brl(item.bonus)}`, debit: false } : null,
  item.deduction ? { label: 'Dedução Thiago', text: item.deductionDescription || 'Débito / antecipação', value: `− ${brl(item.deduction)}`, debit: true } : null,
  item.sharedExpense ? { label: 'Despesa dividida', text: item.sharedExpenseDescription || 'Pagamento dividido', value: `− ${brl(item.sharedExpense)}`, debit: true } : null,
  item.consultancy ? { label: 'Consultoria Thiago', text: item.consultancyDescription || 'Só no repasse Thiago', value: `+ ${brl(item.consultancy)}`, debit: false } : null,
].filter(entry => entry !== null) : [];

/** Relatório do ano: resumo por mês e a lista de todos os clientes. Usado em Parceiros, no portal do parceiro e em Relatórios. */
export default function AnnualReport({ title, rows, settlements = [], partnership = false, partnerLabel = 'GG Veículos', renderBank, onClose }: Props) {
  const years = useMemo(() => { const found = annualYears(rows, settlements); return found.length ? found : [String(new Date().getFullYear())]; }, [rows, settlements]);
  const [chosen, setChosen] = useState(''), [group, setGroup] = useState<'all' | 'tf' | 'gg'>('all'), [working, setWorking] = useState(false);
  const year = years.includes(chosen) ? chosen : years[0], extras = partnership && group === 'all' ? settlements : [];
  const report = useMemo(() => annualReport(group === 'all' ? rows : rows.filter(row => row.group === group), year, partnership && group === 'all' ? settlements : []), [rows, settlements, partnership, year, group]);
  useEffect(() => { const close = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); }; window.addEventListener('keydown', close); return () => window.removeEventListener('keydown', close); }, [onClose]);
  const groupLabel = group === 'tf' ? 'TF Assessoria e Finanças' : group === 'gg' ? partnerLabel : '';
  const columns = partnership ? 9 : 6;

  const savePdf = async () => {
    if (working) return;
    setWorking(true);
    try { await annualPdf(); } catch { window.alert('Não foi possível gerar o PDF. Tente de novo.'); } finally { setWorking(false); }
  };
  const annualPdf = async () => {
    const { jsPDF } = await import('jspdf');
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' }), left = 32, right = 810, bottom = 560;
    const clean = (value: string) => value.replace(/−/g, '-').replace(/—/g, '-').replace(/\u00a0/g, ' ');
    const text = (value: string, x: number, y: number, size = 8, bold = false, color = '#25333f', align: 'left' | 'right' = 'left') => { pdf.setFont('helvetica', bold ? 'bold' : 'normal'); pdf.setFontSize(size); pdf.setTextColor(color); pdf.text(clean(value), x, y, { align }); };
    const fit = (value: string, width: number, size = 8, bold = false) => { pdf.setFont('helvetica', bold ? 'bold' : 'normal'); pdf.setFontSize(size); let out = clean(value); while (out.length > 2 && pdf.getTextWidth(out) > width) out = out.replace(/(\.\.\.)?.$/, '...').replace(/.\.\.\.$/, '...'); return out; };
    const logo = await new Promise<HTMLImageElement | null>(resolve => { const image = new Image(); image.onload = () => resolve(image); image.onerror = () => resolve(null); image.src = '/tf-logo-no-bg.png'; });
    if (logo) { const height = 40; pdf.addImage(logo, 'PNG', left, 24, logo.naturalWidth / logo.naturalHeight * height, height); }
    text(`Relatório do ano ${year}`, right, 42, 17, true, '#25333f', 'right');
    text([title, groupLabel].filter(Boolean).join(' · '), right, 58, 9.5, false, '#5f6b76', 'right');
    pdf.setDrawColor('#b8893f'); pdf.setLineWidth(1); pdf.line(left, 74, right, 74);
    const cards = partnership ? [['Contratos', String(report.contracts)], ['Valor financiado', brl(report.production)], ['Comissão líquida', brl(report.gross)], ['Crédito líquido', brl(report.net)], [`Repasse ${partnerLabel}`, brl(report.partner)], ['Repasse Thiago', brl(report.thiago)]] : [['Contratos', String(report.contracts)], ['Produção', brl(report.production)], ['Comissão', brl(report.gross)]];
    const width = (right - left - (cards.length - 1) * 8) / cards.length;
    cards.forEach(([label, value], index) => { const x = left + index * (width + 8); pdf.setFillColor('#f4f6f8'); pdf.roundedRect(x, 86, width, 40, 6, 6, 'F'); text(label, x + 10, 101, 7.5, false, '#5f6b76'); text(value, x + 10, 117, 11, true, index === cards.length - 1 ? '#1f6e48' : '#25333f'); });
    let y = 148;
    type Cell = { x: number; width: number; align?: 'right' };
    const monthCols: Cell[] = partnership ? [{ x: left, width: 110 }, { x: 230, width: 70, align: 'right' }, { x: 345, width: 105, align: 'right' }, { x: 460, width: 105, align: 'right' }, { x: 575, width: 105, align: 'right' }, { x: 695, width: 110, align: 'right' }, { x: right, width: 105, align: 'right' }] : [{ x: left, width: 160 }, { x: 330, width: 90, align: 'right' }, { x: 560, width: 160, align: 'right' }, { x: right, width: 160, align: 'right' }];
    const clientCols: Cell[] = partnership ? [{ x: left, width: 184 }, { x: 222, width: 74 }, { x: 300, width: 74 }, { x: 378, width: 62 }, { x: 444, width: 50 }, { x: 568, width: 70, align: 'right' }, { x: 636, width: 64, align: 'right' }, { x: 726, width: 86, align: 'right' }, { x: right, width: 80, align: 'right' }] : [{ x: left, width: 240 }, { x: 282, width: 84 }, { x: 372, width: 130 }, { x: 508, width: 110 }, { x: 710, width: 80, align: 'right' }, { x: right, width: 90, align: 'right' }];
    const put = (cells: string[], cols: Cell[], bold = false, colors: Record<number, string> = {}, size = 8) => cells.forEach((cell, index) => text(fit(cell, cols[index].width, size, bold), cols[index].x + (cols[index].align ? -4 : 4), y, size, bold, colors[index], cols[index].align || 'left'));
    const bar = (fill: string) => { pdf.setFillColor(fill); pdf.rect(left, y - 11, right - left, 16, 'F'); };
    const monthHead = partnership ? ['Mês', 'Contratos', 'Valor financiado', 'Comissão líquida', 'Crédito líquido', `Repasse ${partnerLabel}`, 'Repasse Thiago'] : ['Mês', 'Contratos', 'Produção', 'Comissão'];
    const monthCells = (label: string, item: { contracts: number; production: number; gross: number; net: number; partner: number; thiago: number }) => partnership ? [label, String(item.contracts), brl(item.production), brl(item.gross), brl(item.net), brl(item.partner), brl(item.thiago)] : [label, String(item.contracts), brl(item.production), brl(item.gross)];
    const tint: Record<number, string> = partnership ? { 5: '#9b2c3a', 6: '#1f6e48' } : { 3: '#1f6e48' };
    bar('#e9edf1'); put(monthHead, monthCols, true); y += 16;
    for (const month of report.months) { put(monthCells(monthName(month.period), month), monthCols, false, tint); y += 14; }
    bar('#e7f3ec'); put(monthCells(`Total de ${year}`, report), monthCols, true, tint); y += 30;
    const clientHead = partnership ? ['Cliente', 'CPF', 'Banco', 'Conta', 'Pagamento', 'Financiado', 'Comissão', `Repasse ${partnerLabel}`, 'Repasse Thiago'] : ['Cliente', 'CPF', 'Banco', 'Produto', 'Valor', 'Comissão'];
    const head = () => { bar('#e9edf1'); put(clientHead, clientCols, true, {}, 7.5); y += 16; };
    const room = (needed: number) => { if (y + needed > bottom) { pdf.addPage(); y = 44; head(); } };
    if (y > bottom - 60) { pdf.addPage(); y = 44; }
    head();
    for (const month of report.months) {
      room(32); bar('#fffaf0'); text(`${monthName(month.period)} · ${plural(month.contracts)}`, left + 4, y, 8.5, true, '#85591a'); y += 16;
      for (const row of month.rows) { room(14); if (isZero(row)) { pdf.setFillColor('#fde8e8'); pdf.rect(left, y - 9, right - left, 13, 'F'); } put(partnership ? [row.clientName, cpf(row.cpf), bankText(row.bank), row.account || '-', day(row.paidDate || row.date), brl(row.value), brl(row.gross), brl(row.partner), brl(row.thiago)] : [row.clientName, cpf(row.cpf), bankText(row.bank), row.product, brl(row.value), brl(row.gross)], clientCols, false, partnership ? { 7: '#9b2c3a', 8: '#1f6e48' } : { 5: '#1f6e48' }, 7.5); pdf.setDrawColor('#edf0f3'); pdf.setLineWidth(.5); pdf.line(left, y + 4, right, y + 4); y += 13; }
      for (const item of adjustments(extras.find(entry => entry.period === month.period))) { room(14); text(fit(`${item.label}: ${item.text}`, 560, 7.5), left + 4, y, 7.5, true); text(item.value, right - 4, y, 7.5, true, item.debit ? '#b4433b' : '#1f6e48', 'right'); y += 13; }
      y += 4;
    }
    const pages = pdf.getNumberOfPages();
    for (let page = 1; page <= pages; page++) { pdf.setPage(page); text(`TF Assessoria e Finanças · gerado em ${new Date().toLocaleDateString('pt-BR')}`, left, 582, 7, false, '#6b7681'); text(`Página ${page} de ${pages}`, right, 582, 7, false, '#6b7681', 'right'); }
    const slug = [title, group === 'all' ? '' : groupLabel].filter(Boolean).join('-').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase();
    pdf.save(`relatorio-ano-${year}-${slug}.pdf`);
  };

  return createPortal(<div className="tf-partner-report-overlay" onMouseDown={onClose}><section className="tf-partner-report tf-annual" role="dialog" aria-modal="true" aria-label={`Relatório do ano ${year}`} onMouseDown={event => event.stopPropagation()}>
    <header><div><small>Relatório do ano</small><h2>{title}</h2><p>Todos os clientes de {year}{groupLabel && ` · ${groupLabel}`}</p></div><label className="tf-annual-year">Ano<select value={year} onChange={event => setChosen(event.target.value)}>{years.map(item => <option key={item}>{item}</option>)}</select></label><button type="button" aria-label="Fechar relatório" onClick={onClose}><X /></button></header>
    {partnership && <div className="tf-annual-tabs" role="group" aria-label="Clientes do relatório">{([['all', 'Todos'], ['tf', 'TF Assessoria e Finanças'], ['gg', partnerLabel]] as const).map(([key, label]) => <button key={key} type="button" aria-pressed={group === key} onClick={() => setGroup(key)}>{label}</button>)}</div>}
    <div className="tf-annual-kpis"><div><small>Contratos</small><strong>{report.contracts}</strong></div><div><small>{partnership ? 'Valor financiado' : 'Produção'}</small><strong>{brl(report.production)}</strong></div><div className={partnership ? '' : 'plus'}><small>{partnership ? 'Comissão líquida' : 'Comissão'}</small><strong>{brl(report.gross)}</strong></div>{partnership && <><div><small>Crédito líquido</small><strong>{brl(report.net)}</strong></div><div className="gg"><small>Repasse {partnerLabel}</small><strong>{brl(report.partner)}</strong></div><div className="tf"><small>Repasse Thiago</small><strong>{brl(report.thiago)}</strong></div></>}</div>
    {partnership && group !== 'all' && settlements.some(item => item.period.startsWith(year) && adjustments(item).length > 0) && <p className="tf-annual-note">Adicionais, deduções, despesas divididas e consultoria do mês entram só em “Todos”.</p>}
    <h3>Mês a mês</h3>
    <div className="tf-partner-report-table"><table className="tf-annual-months"><thead><tr><th>Mês</th><th>Contratos</th><th>{partnership ? 'Valor financiado' : 'Produção'}</th><th>{partnership ? 'Comissão líquida' : 'Comissão'}</th>{partnership && <><th>Crédito líquido</th><th>Repasse {partnerLabel}</th><th>Repasse Thiago</th></>}</tr></thead><tbody>{report.months.map(month => <tr key={month.period}><td>{monthName(month.period)}</td><td>{month.contracts}</td><td>{brl(month.production)}</td><td className="money">{brl(month.gross)}</td>{partnership && <><td className="money">{brl(month.net)}</td><td className="debit">{brl(month.partner)}</td><td className="money">{brl(month.thiago)}</td></>}</tr>)}<tr className="total"><td>Total de {year}</td><td>{report.contracts}</td><td>{brl(report.production)}</td><td className="money">{brl(report.gross)}</td>{partnership && <><td className="money">{brl(report.net)}</td><td className="debit">{brl(report.partner)}</td><td className="money">{brl(report.thiago)}</td></>}</tr></tbody></table></div>
    <h3>Clientes do ano</h3>
    <div className="tf-partner-report-table"><table className={`tf-annual-clients${partnership ? ' with-account' : ''}`}><thead><tr><th>Cliente</th><th>CPF</th><th>Banco</th>{partnership && <th>Conta</th>}<th>{partnership ? 'Pagamento' : 'Produto'}</th><th>{partnership ? 'Financiado' : 'Valor'}</th><th>Comissão</th>{partnership && <><th>Repasse {partnerLabel}</th><th>Repasse Thiago</th></>}</tr></thead><tbody>{report.months.map(month => <Fragment key={month.period}><tr className="month"><td colSpan={columns}>{monthName(month.period)}<small>{plural(month.contracts)}</small></td></tr>{month.rows.map(row => <tr key={row.id} className={isZero(row) ? 'is-zero' : undefined}><td>{row.clientName}</td><td>{cpf(row.cpf) || '—'}</td><td>{row.bank ? renderBank(row.bank) : '—'}</td>{partnership && <td>{row.account ? renderBank(row.account) : '—'}</td>}<td>{partnership ? day(row.paidDate || row.date) : row.product}</td><td>{brl(row.value)}</td><td className="money">{brl(row.gross)}</td>{partnership && <><td className="debit">{brl(row.partner)}</td><td className="money">{brl(row.thiago)}</td></>}</tr>)}{adjustments(extras.find(item => item.period === month.period)).map(item => <tr key={item.label} className="extra"><td>{item.label}</td><td colSpan={columns - 2}>{item.text}</td><td className={item.debit ? 'debit' : 'money'}>{item.value}</td></tr>)}</Fragment>)}{!report.months.length && <tr><td colSpan={columns}>Nenhum contrato em {year}.</td></tr>}</tbody></table></div>
    <footer><button type="button" onClick={onClose}>Fechar</button><button type="button" className="tf-primary" disabled={working} onClick={savePdf}>{working ? 'Gerando PDF…' : 'Gerar PDF do ano'}</button></footer>
  </section></div>, document.body);
}
