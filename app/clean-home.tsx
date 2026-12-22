'use client';
import { ArrowUpRight, CalendarClock, KanbanSquare, TrendingDown, TrendingUp, UsersRound, Wallet, type LucideIcon } from 'lucide-react';
import { formatMoney } from '../lib/money';
import { bankDisplay } from '../lib/banks';
import './clean-home.css';

type Module = { id: string; label: string; icon: LucideIcon };
type HomeOperation = { id: number; clientName: string; product: string; bank: string; value: number; commission: number; date: string };
type Props = {
  name: string; modules: Module[]; go: (id: string) => void;
  operations?: HomeOperation[];
  stats: { clients: number; active: number; agenda: number; monthValue: number; monthCount: number };
};
const descriptions: Record<string, string> = {
  numeros: 'Indicadores do mês e a evolução da produção.',
  atendimento: 'Kanban com cada cliente da entrada até a contratação.',
  carteira: 'Clientes por categoria, WhatsApp e mensagens prontas.',
  clientes: 'Cadastro único, documentos e histórico de cada cliente.',
  posvenda: 'Acompanhamento depois do contrato pago.',
  compromissos: 'Retornos, reuniões e lembretes do dia.',
  producao: 'Operações do período por produto e cliente.',
  financeiro: 'Comissões, recebimentos e previsões.',
  relatorios: 'Relatórios por período, produto e parceiro.',
  parceiros: 'Rede de parceiros e acertos de cada um.',
  servicos: 'Portfólio de serviços e produção por serviço.',
  notas: 'Notas fiscais emitidas e arquivos.',
  bancos: 'Bancos, financeiras e acessos às plataformas.',
  calculadora: 'Simulação de parcelas, prazos e taxas.',
  usuarios: 'Equipe, parceiros e permissões de acesso.',
  jornada: 'Plano prático em 3 fases.',
  robo: 'Conversas do WhatsApp 9459 com o robô, 24 horas.',
  financeiroia: 'Saldos e movimentações dos bancos via Open Finance.',
};
const groups: { title: string; ids: string[] }[] = [
  { title: 'Atendimento e relacionamento', ids: ['atendimento', 'robo', 'carteira', 'clientes', 'posvenda', 'compromissos'] },
  { title: 'Resultados', ids: ['numeros', 'producao', 'financeiro', 'financeiroia', 'relatorios', 'parceiros'] },
  { title: 'Ferramentas do escritório', ids: ['bancos', 'calculadora', 'notas', 'servicos', 'usuarios'] },
  { title: 'Desenvolvimento', ids: ['jornada'] },
];
const portraitIds = new Set(['atendimento','carteira','clientes','posvenda','compromissos','numeros','producao','financeiro','relatorios','parceiros','bancos','calculadora','notas','servicos','usuarios','jornada','robo']);
const labels: Record<string, string> = { numeros: 'Painel de Gestão', compromissos: 'Agenda', financeiro: 'Financeiro', bancos: 'Bancos', calculadora: 'Calculadora' };
const monthNames = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];

const localPeriod = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
const shortDate = (value: string) => { const [y, m, d] = value.slice(0, 10).split('-'); return y && m && d ? `${d}/${m}/${y.slice(2)}` : ''; };
const compact = (value: number) => value >= 1_000_000 ? `${(value / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi` : value >= 1000 ? `${Math.round(value / 1000).toLocaleString('pt-BR')} mil` : Math.round(value).toLocaleString('pt-BR');

function BankMark({ value }: { value: string }) {
  const bank = bankDisplay(value);
  if (!bank) return null;
  return <span className="tf-vx-bank" title={bank.name}>{bank.logo && <img src={bank.logo} alt="" aria-hidden="true" width={20} height={20} decoding="async" className={bank.background ? 'on-brand' : undefined} style={bank.background ? { background: bank.background } : undefined} />}<span>{bank.name}</span></span>;
}

export default function CleanHome({ name, modules, go, stats, operations = [] }: Props) {
  const first = (name || '').trim().split(/\s+/)[0] || '';
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const today = now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const byId = new Map(modules.map(m => [m.id, m]));
  const can = (id: string) => byId.has(id);
  const placed = new Set(groups.flatMap(g => g.ids));
  const rest = modules.filter(m => !placed.has(m.id) && m.id !== 'inicio');
  const sections = [...groups.map(g => ({ title: g.title, items: g.ids.map(id => byId.get(id)).filter(Boolean) as Module[] })), ...(rest.length ? [{ title: 'Outros', items: rest }] : [])].filter(s => s.items.length);

  // Últimos 6 meses de produção (o mês atual fica em destaque).
  const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1); return { period: localPeriod(d), label: monthNames[d.getMonth()], value: 0, count: 0 }; });
  const monthIndex = new Map(months.map((m, i) => [m.period, i]));
  let monthCommission = 0;
  for (const op of operations) {
    const i = monthIndex.get(op.date.slice(0, 7));
    if (i == null) continue;
    months[i].value += op.value; months[i].count += 1;
    if (i === months.length - 1) monthCommission += op.commission;
  }
  const previous = months[months.length - 2].value;
  const variation = previous > 0 ? ((stats.monthValue - previous) / previous) * 100 : null;
  const peak = Math.max(...months.map(m => m.value), 1);
  const recent = [...operations].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id).slice(0, 6);
  const showProduction = can('producao');

  const tiles = [
    { id: 'clientes', label: 'Clientes na base', value: stats.clients.toLocaleString('pt-BR'), icon: UsersRound, tone: 'beige' },
    { id: 'atendimento', label: 'Em atendimento', value: stats.active.toLocaleString('pt-BR'), icon: KanbanSquare, tone: 'blue' },
    { id: 'compromissos', label: 'Agenda de hoje', value: stats.agenda.toLocaleString('pt-BR'), icon: CalendarClock, tone: 'lilac' },
    { id: 'financeiro', label: 'Comissão do mês', value: formatMoney(monthCommission), icon: Wallet, tone: 'green' },
  ].filter(t => can(t.id));

  return <section className="tf-clean-home tf-vx" aria-label="Início">
    <header className="tf-vx-hello">
      <p className="tf-vx-date">{today.charAt(0).toUpperCase() + today.slice(1)}</p>
      <h1>{greeting}{first ? `, ${first}` : ""}</h1>
      <p>Acompanhe clientes, produção e compromissos da TF Assessoria &amp; Finanças.</p>
    </header>

    {can('robo') && <button type="button" className="tf-robo-atalho" onClick={() => go('robo')}>
      <img src="/module-figures/robo.webp" alt="" width={52} height={52} />
      <span><b>Atendimento TF</b><small>Conversas do WhatsApp 9459</small></span>
      <ArrowUpRight aria-hidden="true" />
    </button>}

    <div className={`tf-vx-bento${showProduction ? '' : ' no-production'}`}>
      {showProduction && <article className="tf-vx-hero">
        <span className="tf-vx-chip">Produção do mês</span>
        <strong>{formatMoney(stats.monthValue)}</strong>
        <p>
          {stats.monthCount.toLocaleString('pt-BR')} {stats.monthCount === 1 ? 'operação' : 'operações'}
          {variation != null && <em className={variation >= 0 ? 'is-up' : 'is-down'}>{variation >= 0 ? <TrendingUp aria-hidden="true" /> : <TrendingDown aria-hidden="true" />}{variation >= 0 ? '+' : ''}{variation.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}% sobre o mês passado</em>}
        </p>
        <button type="button" onClick={() => go('producao')}>Ver produção <ArrowUpRight aria-hidden="true" /></button>
      </article>}

      {tiles.length > 0 && <div className="tf-vx-tiles">{tiles.map(({ id, label, value, icon: Icon, tone }) =>
        <button key={id} type="button" className={`tf-vx-tile is-${tone}`} onClick={() => go(id)}>
          <span><small>{label}</small><i aria-hidden="true"><Icon strokeWidth={1.8} /></i></span>
          <strong>{value}</strong>
        </button>)}</div>}

      {showProduction && <article className="tf-vx-chart">
        <header><div><h2>Produção por mês</h2><p>Últimos 6 meses</p></div></header>
        <div className="tf-vx-bars" role="img" aria-label={`Produção dos últimos 6 meses: ${months.map(m => `${m.label} ${formatMoney(m.value)}`).join(', ')}`}>
          {months.map((m, i) => <div key={m.period} className={i === months.length - 1 ? 'is-current' : undefined}>
            <b>{m.value > 0 ? compact(m.value) : ''}</b>
            <span style={{ height: `${Math.max(4, (m.value / peak) * 100)}%` }} title={`${m.label}: ${formatMoney(m.value)} · ${m.count} operações`} />
            <small>{m.label}</small>
          </div>)}
        </div>
      </article>}
    </div>

    {showProduction && recent.length > 0 && <article className="tf-vx-recent">
      <header><h2>Atividades recentes</h2><button type="button" onClick={() => go('producao')}>Ver tudo <ArrowUpRight aria-hidden="true" /></button></header>
      <div className="tf-vx-table">
        <div className="tf-vx-row is-head"><span>Cliente</span><span>Produto</span><span>Banco</span><span>Valor</span><span>Data</span></div>
        {recent.map(op => <div key={op.id} className="tf-vx-row">
          <span className="tf-vx-client"><i aria-hidden="true">{(op.clientName || '?').trim().charAt(0).toUpperCase()}</i>{op.clientName || 'Cliente'}</span>
          <span>{op.product}</span>
          <span><BankMark value={op.bank} /></span>
          <span className="tf-vx-money">{formatMoney(op.value)}</span>
          <span className="tf-vx-muted">{shortDate(op.date)}</span>
        </div>)}
      </div>
    </article>}

    {sections.map(section => <section key={section.title} className="tf-clean-group">
      <h2>{section.title}</h2>
      <div className="tf-clean-grid">{section.items.map(({ id, label, icon: Icon }) => <button key={id} type="button" className={`tf-clean-card${portraitIds.has(id) ? ' has-portrait' : ''}`} onClick={() => go(id)} aria-label={`Abrir ${label}`}>
        <i aria-hidden="true"><Icon strokeWidth={1.7} /></i>
        <span><b>{labels[id] || label}</b><small>{descriptions[id] || ''}</small></span>
        <ArrowUpRight className="tf-clean-arrow" aria-hidden="true" />
        {portraitIds.has(id) && <img className="tf-clean-portrait" src={`/module-figures/${id}.webp`} alt="" aria-hidden="true" decoding="async" />}
      </button>)}</div>
    </section>)}
    <footer className="tf-clean-footer"><img src="/tf-logo-no-bg.png" alt="TF Assessoria &amp; Finanças" width="1238" height="594" /><span>Melhor que banco</span></footer>
  </section>;
}
