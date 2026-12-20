'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Download, RefreshCw, Send, Sparkles } from 'lucide-react';
import { FIN_BANKS, FIN_BANK_KEYS, emptySnapshot, type FinBankKey, type FinSnapshot, type FinTx } from '../lib/financeiro-ia';
import { formatMoney } from '../lib/money';
import './financeiro-ia.css';

type Period = 'hoje' | '7d' | 'mes' | 'mespassado';
const PERIODS: [Period, string][] = [['hoje', 'Hoje'], ['7d', '7 dias'], ['mes', 'Este mês'], ['mespassado', 'Mês passado']];
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const money = (centavos: number) => formatMoney(centavos / 100);
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const ddmm = (value: string) => `${value.slice(8, 10)}/${value.slice(5, 7)}`;
const addDays = (value: string, days: number) => { const [y, m, d] = value.split('-').map(Number); return iso(new Date(y, m - 1, d + days)); };
const sum = (rows: FinTx[]) => rows.reduce((total, row) => total + row.v, 0);

function rangeOf(period: Period, end: string): [string, string] {
  const [y, m] = end.split('-').map(Number);
  if (period === 'hoje') return [end, end];
  if (period === '7d') return [addDays(end, -6), end];
  if (period === 'mes') return [`${end.slice(0, 7)}-01`, end];
  const first = new Date(y, m - 2, 1), last = new Date(y, m - 1, 0);
  return [iso(first), iso(last)];
}

function BankTile({ bank, size = 44 }: { bank: FinBankKey; size?: number }) {
  const info = FIN_BANKS[bank];
  return (
    <span className="fia-tile" style={{ background: info.tile, width: size, height: size }}>
      {info.logo ? <img src={info.logo} alt={info.name} className={info.wide ? 'is-wide' : undefined} /> : <span className="fia-xp" style={{ fontSize: size * 0.34 }}>XP</span>}
    </span>
  );
}

function answer(question: string, rows: FinTx[], all: FinTx[], snap: FinSnapshot, label: string): string {
  const q = question.toLowerCase();
  const ext = rows.filter(r => !r.i);
  const ins = rows.filter(r => r.t === 'in'), outs = rows.filter(r => r.t === 'out');
  if (/saldo|tenho|dispon/.test(q)) {
    const total = snap.accounts.reduce((t, a) => t + a.balance, 0);
    const top = [...snap.accounts].sort((a, b) => b.balance - a.balance)[0];
    return `O saldo somado das ${snap.accounts.length} contas é ${money(total)}.${top ? ` A maior parte está no ${FIN_BANKS[top.bank].name} (${money(top.balance)}).` : ''}`;
  }
  if (/retir|pr[óo].?labore|para mim|pessoal/.test(q)) {
    const own = outs.filter(r => r.i);
    if (!own.length) return `Não encontrei transferências para as suas próprias contas em ${label}.`;
    return `Em ${label} saíram ${money(sum(own))} para as suas próprias contas, em ${own.length} transferências. Isso é ${Math.round(sum(own) / Math.max(sum(outs), 1) * 100)}% de todas as saídas.`;
  }
  if (/gast|sa[íi]d|saiu|despes|paguei/.test(q)) {
    const list = [...ext.filter(r => r.t === 'out')].sort((a, b) => b.v - a.v).slice(0, 3);
    if (!list.length) return `Não houve saídas para terceiros em ${label}.`;
    return `Os maiores gastos em ${label} foram: ${list.map(r => `${r.n} (${money(r.v)}, ${ddmm(r.d)})`).join('; ')}. No total, saíram ${money(sum(ext.filter(r => r.t === 'out')))} para terceiros.`;
  }
  if (/compar|passado|anterior/.test(q)) {
    const end = snap.periodEnd || iso(new Date());
    const day = Number(end.slice(8, 10));
    const [ps, pe] = rangeOf('mespassado', end);
    const peCut = `${ps.slice(0, 8)}${String(Math.min(day, Number(pe.slice(8, 10)))).padStart(2, '0')}`;
    const cur = all.filter(r => !r.i && r.d >= `${end.slice(0, 7)}-01` && r.d <= end);
    const prev = all.filter(r => !r.i && r.d >= ps && r.d <= peCut);
    const ci = sum(cur.filter(r => r.t === 'in')), pi = sum(prev.filter(r => r.t === 'in'));
    const co = sum(cur.filter(r => r.t === 'out')), po = sum(prev.filter(r => r.t === 'out'));
    const pct = (a: number, b: number) => b ? `${a >= b ? '+' : ''}${Math.round((a - b) / b * 100)}%` : 'sem base';
    return `Até o dia ${day}, este mês entraram ${money(ci)} (${pct(ci, pi)} em relação ao mesmo período do mês passado) e saíram ${money(co)} (${pct(co, po)}).`;
  }
  if (/entr|receb|ganh|fatur/.test(q)) {
    const list = [...ins].sort((a, b) => b.v - a.v).slice(0, 2);
    return `Em ${label} entraram ${money(sum(ins))}, em ${ins.length} recebimentos.${list.length ? ` Os maiores vieram de ${list.map(r => r.n).join(' e ')}.` : ''}`;
  }
  const res = sum(ext.filter(r => r.t === 'in')) - sum(ext.filter(r => r.t === 'out'));
  return `Resumo de ${label}: entraram ${money(sum(ins))} e saíram ${money(sum(outs))}. Sem contar transferências entre as suas contas, o resultado foi ${res < 0 ? '−' : ''}${money(Math.abs(res))}.`;
}

export default function FinanceiroIa() {
  const [snap, setSnap] = useState<FinSnapshot>(emptySnapshot);
  const [status, setStatus] = useState<'loading' | 'ok' | 'error'>('loading');
  const [bank, setBank] = useState<'all' | FinBankKey>('all');
  const [period, setPeriod] = useState<Period>('mes');
  const [question, setQuestion] = useState('');
  const [reply, setReply] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [hint, setHint] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    fetch('/api/financeiro-ia', { cache: 'no-store' })
      .then(r => r.ok ? r.json() : Promise.reject(new Error(String(r.status))))
      .then((data: FinSnapshot) => { if (alive) { setSnap(data); setStatus('ok'); } })
      .catch(() => { if (alive) setStatus('error'); });
    return () => { alive = false; };
  }, []);

  const end = snap.periodEnd || iso(new Date());
  const [from, to] = rangeOf(period, end);
  const periodLabel = period === 'hoje' ? 'hoje' : period === '7d' ? 'nos últimos 7 dias' : period === 'mes' ? MONTHS[Number(end.slice(5, 7)) - 1] : MONTHS[Number(from.slice(5, 7)) - 1];
  const bankLabel = bank === 'all' ? 'todas as contas' : FIN_BANKS[bank].name;
  const connected = FIN_BANK_KEYS.filter(key => snap.accounts.some(a => a.bank === key));

  const rows = useMemo(() => snap.transactions.filter(r => r.d >= from && r.d <= to && (bank === 'all' || r.b === bank)).sort((a, b) => b.d.localeCompare(a.d) || b.v - a.v), [snap, from, to, bank]);
  // Em "todas as contas", transferências entre as próprias contas não contam como entrada nem saída.
  const counted = useMemo(() => bank === 'all' ? rows.filter(r => !r.i) : rows, [rows, bank]);
  const ins = counted.filter(r => r.t === 'in'), outs = counted.filter(r => r.t === 'out');
  const totalIn = sum(ins), totalOut = sum(outs), result = totalIn - totalOut;
  const ownOut = rows.filter(r => r.t === 'out' && r.i);
  const internal = bank === 'all' ? sum(ownOut) : 0;

  const accounts = snap.accounts;
  const balance = accounts.reduce((t, a) => t + a.balance, 0);
  const cards = accounts.filter(a => a.card && a.card.used > 0);
  const cardDebt = cards.reduce((t, a) => t + (a.card?.used || 0), 0);
  const monthStart = `${end.slice(0, 7)}-01`;
  const monthRows = snap.transactions.filter(r => r.d >= monthStart && r.d <= end && !r.i);
  const monthResult = sum(monthRows.filter(r => r.t === 'in')) - sum(monthRows.filter(r => r.t === 'out'));

  const days = useMemo(() => { const list: string[] = []; for (let d = from; d <= to && list.length < 62; d = addDays(d, 1)) list.push(d); return list; }, [from, to]);
  const daily = days.map(d => ({ d, i: sum(ins.filter(r => r.d === d)), o: sum(outs.filter(r => r.d === d)) }));
  const peak = Math.max(1, ...daily.map(x => Math.max(x.i, x.o)));
  const step = [1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000, 1000000, 2000000, 5000000].find(s => peak / s <= 4) || 10000000;
  const lines = Math.max(1, Math.ceil(peak / step));
  const top = lines * step;
  const topIns = [...ins].sort((a, b) => b.v - a.v).slice(0, 5);
  const groups = Object.entries(outs.reduce<Record<string, number>>((acc, r) => { const key = r.i ? 'Para as suas contas' : r.c || 'Outros'; acc[key] = (acc[key] || 0) + r.v; return acc; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const recent = showAll ? rows : rows.slice(0, 10);
  const ownShare = bank !== 'all' && totalOut ? Math.round(sum(ownOut) / totalOut * 100) : 0;
  const synced = snap.updatedAt ? new Date(snap.updatedAt) : null;
  const syncedLabel = synced ? `${synced.toLocaleDateString('pt-BR')} às ${synced.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : '';

  const ask = (text: string) => { setQuestion(text); setReply(answer(text, counted.length || bank !== 'all' ? rows : rows, snap.transactions, snap, `${periodLabel} (${bankLabel})`)); };

  async function exportPdf() {
    if (!rootRef.current || pdfBusy) return;
    setPdfBusy(true);
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
      const canvas = await html2canvas(rootRef.current, { scale: 2, backgroundColor: '#f2f4f6', useCORS: true, ignoreElements: el => el.classList?.contains('fia-noprint') });
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const w = 210, h = 297, imgH = canvas.height * w / canvas.width;
      const img = canvas.toDataURL('image/jpeg', 0.92);
      for (let y = 0; y < imgH; y += h) { if (y) pdf.addPage(); pdf.addImage(img, 'JPEG', 0, -y, w, imgH); }
      pdf.save(`Relatorio-financeiro-TF-${end}.pdf`);
    } finally { setPdfBusy(false); }
  }

  if (status === 'loading') return <section className="fia"><p className="fia-empty">Carregando o financeiro…</p></section>;
  if (status === 'error') return <section className="fia"><p className="fia-empty">Não foi possível carregar o financeiro agora. Tente de novo em instantes.</p></section>;
  if (!accounts.length && !snap.transactions.length) return <section className="fia"><div className="fia-head"><div><p className="fia-eyebrow">Open Finance</p><h1>Financeiro com IA</h1></div></div><p className="fia-empty">Ainda não há dados sincronizados. Peça ao Claude para atualizar o Financeiro com IA.</p></section>;

  return (
    <section className="fia" ref={rootRef}>
      <div className="fia-head">
        <div>
          <p className="fia-eyebrow">Open Finance</p>
          <h1>Financeiro com IA</h1>
          <p className="fia-sub"><span className="fia-live">{connected.length} {connected.length === 1 ? 'conta conectada' : 'contas conectadas'}</span>{syncedLabel && <span>· Atualizado em {syncedLabel}</span>}</p>
        </div>
        <div className="fia-actions fia-noprint">
          <button type="button" className="fia-btn is-soft" onClick={() => setHint(v => !v)}><RefreshCw size={15} />Atualizar</button>
          <button type="button" className="fia-btn" onClick={exportPdf} disabled={pdfBusy}><Download size={15} />{pdfBusy ? 'Gerando…' : 'Relatório PDF'}</button>
        </div>
      </div>
      {hint && <p className="fia-hint fia-noprint">Os dados vêm do Open Finance pelo Claude. Para atualizar, é só pedir no chat: “atualiza o Financeiro com IA”.</p>}

      <div className="fia-hero">
        <div className="is-main"><small>Saldo consolidado</small><strong>{money(balance)}</strong><span>Soma das {accounts.length > 0 ? connected.length : 0} contas, disponível agora</span></div>
        <div><small>Faturas de cartão em aberto</small><strong className="fia-neg">{cardDebt ? `− ${money(cardDebt)}` : money(0)}</strong><span>{cards.length ? cards.map(a => FIN_BANKS[a.bank].name).join(' e ') : 'Nenhuma fatura em aberto'}</span></div>
        <div><small>Resultado de {MONTHS[Number(end.slice(5, 7)) - 1]}</small><strong className={monthResult < 0 ? 'fia-neg' : undefined}>{monthResult < 0 ? '− ' : ''}{money(Math.abs(monthResult))}</strong><span>Todas as contas · entradas − saídas</span></div>
      </div>

      <div className="fia-sec"><h2>Suas contas</h2></div>
      <div className="fia-accs">
        {connected.map(key => {
          const list = accounts.filter(a => a.bank === key);
          const bal = list.reduce((t, a) => t + a.balance, 0);
          const card = list.find(a => a.card && a.card.limit > 0)?.card;
          const pct = card ? Math.min(100, Math.round(card.used / Math.max(card.limit, 1) * 100)) : 0;
          return (
            <article key={key} className={`fia-acc${bank === key ? ' is-active' : ''}`} onClick={() => setBank(bank === key ? 'all' : key)}>
              <BankTile bank={key} />
              <div><b>{FIN_BANKS[key].name}</b><small>Conta {list[0].kind}{list.length > 1 ? ` · ${list.length} contas` : ''}</small></div>
              <div className="fia-acc-v"><small>Saldo disponível</small><strong>{money(bal)}</strong></div>
              {card ? (
                <div className="fia-cc"><div><span>Fatura ••{card.last4}</span><span className="fia-neg">{money(card.used)}</span></div><i className="fia-track is-sm"><em style={{ width: `${pct}%`, background: pct > 70 ? '#d64541' : '#6f8dab' }} /></i><small>{pct}% do limite de {money(card.limit)}</small></div>
              ) : <div className="fia-cc is-muted"><small>Sem fatura em aberto</small></div>}
            </article>
          );
        })}
      </div>

      <div className="fia-sec"><h2>Movimentações</h2></div>
      <div className="fia-toolbar">
        <div className="fia-chips">
          <button type="button" className={`fia-chip${bank === 'all' ? ' is-on' : ''}`} onClick={() => setBank('all')}>Todas as contas</button>
          {connected.map(key => <button key={key} type="button" className={`fia-chip${bank === key ? ' is-on' : ''}`} onClick={() => setBank(key)}><BankTile bank={key} size={22} />{FIN_BANKS[key].name}</button>)}
        </div>
        <div className="fia-period">{PERIODS.map(([id, label]) => <button key={id} type="button" className={period === id ? 'is-on' : undefined} onClick={() => setPeriod(id)}>{label}</button>)}</div>
      </div>

      <div className="fia-kpis">
        <div className="fia-kpi" style={{ ['--c' as string]: '#2b8a5c' }}><small>Entradas</small><b className="fia-pos">+ {money(totalIn)}</b><span>{ins.length} recebimentos</span></div>
        <div className="fia-kpi" style={{ ['--c' as string]: '#d64541' }}><small>Saídas</small><b className="fia-neg">− {money(totalOut)}</b><span>{outs.length} pagamentos</span></div>
        <div className="fia-kpi" style={{ ['--c' as string]: '#6f8dab' }}><small>Resultado</small><b className={result < 0 ? 'fia-neg' : undefined}>{result < 0 ? '− ' : ''}{money(Math.abs(result))}</b><span>entradas − saídas</span></div>
        {bank === 'all'
          ? <div className="fia-kpi" style={{ ['--c' as string]: '#c9a06a' }}><small>Entre as suas contas</small><b>{money(internal)}</b><span>fora das entradas e saídas</span></div>
          : <div className="fia-kpi" style={{ ['--c' as string]: '#c9a06a' }}><small>Para as suas contas</small><b className="fia-neg">− {money(sum(ownOut))}</b><span>{ownShare}% das saídas</span></div>}
      </div>

      <div className="fia-grid">
        <div className="fia-card">
          <h3>Fluxo de caixa diário</h3><p className="fia-note">{bankLabel[0].toUpperCase() + bankLabel.slice(1)} · {ddmm(from)} a {ddmm(to)}</p>
          <div className="fia-legend"><span><i style={{ background: '#2b8a5c' }} />Entradas</span><span><i style={{ background: '#d64541' }} />Saídas</span></div>
          <svg className="fia-chart" viewBox="0 0 660 196" role="img" aria-label="Entradas e saídas por dia">
            {Array.from({ length: lines + 1 }, (_, n) => n).map(n => { const v = step * n, y = 170 - v / top * 150; return <g key={n}><line x1={66} x2={660} y1={y} y2={y} stroke="#eef0f3" />{n > 0 && <text x={58} y={y + 4} textAnchor="end">{v >= 100000 ? `${(v / 100000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : `R$ ${Math.round(v / 100)}`}</text>}</g>; })}
            {daily.map((x, idx) => { const bw = 594 / daily.length, left = 66 + idx * bw, hi = x.i / top * 150, ho = x.o / top * 150; const every = Math.max(1, Math.ceil(daily.length / 7)); return <g key={x.d}>
              {hi > 0 && <rect x={left + bw * 0.16} y={170 - hi} width={bw * 0.32} height={hi} rx={3} fill="#2b8a5c"><title>{ddmm(x.d)} entradas {money(x.i)}</title></rect>}
              {ho > 0 && <rect x={left + bw * 0.52} y={170 - ho} width={bw * 0.32} height={ho} rx={3} fill="#d64541"><title>{ddmm(x.d)} saídas {money(x.o)}</title></rect>}
              {idx % every === 0 && <text x={left + bw / 2} y={188} textAnchor="middle">{ddmm(x.d)}</text>}
            </g>; })}
          </svg>
        </div>
        <div className="fia-card">
          <h3>Maiores entradas</h3><p className="fia-note">Top 5 do período</p>
          {topIns.length ? <ul className="fia-list">{topIns.map(r => <li key={r.id}><span className="fia-av">{r.n.slice(0, 1)}</span><div><b>{r.n}</b><small>{ddmm(r.d)} · {r.k} · {FIN_BANKS[r.b].name}</small></div><em className="fia-pos">+ {money(r.v)}</em></li>)}</ul> : <p className="fia-empty-sm">Sem entradas no período.</p>}
        </div>
      </div>

      <div className="fia-card">
        <div className="fia-sec is-in"><h3>Movimentações do período</h3><span className="fia-note">{rows.length} lançamentos</span></div>
        {rows.length ? <>
          <table className="fia-table"><thead><tr><th className="fia-hide-m">Data</th><th>Descrição</th><th className="fia-hide-m">Categoria</th><th>Valor</th></tr></thead>
            <tbody>{recent.map(r => <tr key={r.id}>
              <td className="fia-dt fia-hide-m">{ddmm(r.d)}</td>
              <td><div className="fia-who"><BankTile bank={r.b} size={28} /><div><b>{r.n}</b><small><span className="fia-show-m">{ddmm(r.d)} · </span>{r.k}</small></div></div></td>
              <td className="fia-hide-m"><span className={`fia-tag ${r.i ? 'is-own' : r.t === 'in' ? 'is-in' : 'is-out'}`}>{r.i ? 'Entre suas contas' : r.c}</span></td>
              <td className={`fia-val ${r.t === 'in' ? 'fia-pos' : 'fia-neg'}`}>{r.t === 'in' ? '+' : '−'} {money(r.v)}</td>
            </tr>)}</tbody></table>
          {rows.length > 10 && <button type="button" className="fia-more fia-noprint" onClick={() => setShowAll(v => !v)}>{showAll ? 'Mostrar menos' : `Ver todas as ${rows.length}`}</button>}
        </> : <p className="fia-empty-sm">Nenhuma movimentação no período.</p>}
      </div>

      <div className="fia-grid">
        <div className="fia-card fia-noprint">
          <div className="fia-ai-h"><img src="/senhor-tf-rosto.png" alt="" /><div><h3>Pergunte ao Sr. TF</h3><p className="fia-note">Responde com base nos filtros escolhidos acima</p></div></div>
          <form className="fia-ask" onSubmit={e => { e.preventDefault(); if (question.trim()) ask(question.trim()); }}>
            <input value={question} onChange={e => setQuestion(e.target.value)} placeholder="Ex.: quanto entrou esse mês?" />
            <button type="submit" className="fia-btn"><Send size={15} />Perguntar</button>
          </form>
          <div className="fia-sugs">{['Resumo do período', 'Quanto entrou?', 'Maiores gastos', 'Quanto retirei para mim?', 'Comparar com o mês passado', 'Saldo das contas'].map(s => <button key={s} type="button" onClick={() => ask(s)}>{s}</button>)}</div>
          {reply && <div className="fia-answer"><Sparkles size={16} /><p>{reply}</p></div>}
        </div>
        <div className="fia-card">
          <h3>Para onde foi o dinheiro</h3><p className="fia-note">Saídas agrupadas por tipo</p>
          {groups.length ? <ul className="fia-bars">{groups.map(([name, v], idx) => <li key={name}><div><b>{name}</b><span className="fia-neg">− {money(v)}</span></div><i className="fia-track"><em style={{ width: `${Math.max(2, v / Math.max(groups[0]?.[1] || 1, 1) * 100)}%`, background: idx === 0 ? '#d64541' : '#ec9a95' }} /></i></li>)}</ul> : <p className="fia-empty-sm">Sem saídas no período.</p>}
          {ownShare >= 50 && <p className="fia-alert"><AlertTriangle size={16} />{ownShare}% das saídas do {FIN_BANKS[bank as FinBankKey].name} foram para as suas próprias contas. Um pró-labore fixo deixa o caixa da empresa mais organizado.</p>}
        </div>
      </div>
      <p className="fia-foot">Dados do Open Finance via Belvo · Visível só para o administrador</p>
    </section>
  );
}
