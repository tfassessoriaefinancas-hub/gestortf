'use client';
import { ArrowUpRight, type LucideIcon } from 'lucide-react';
import { formatMoney } from '../lib/money';
import './clean-home.css';

type Module = { id: string; label: string; icon: LucideIcon };
type Props = {
  name: string; modules: Module[]; go: (id: string) => void;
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
};
const groups: { title: string; ids: string[] }[] = [
  { title: 'Atendimento e relacionamento', ids: ['atendimento', 'carteira', 'clientes', 'posvenda', 'compromissos'] },
  { title: 'Resultados', ids: ['numeros', 'producao', 'financeiro', 'relatorios', 'parceiros'] },
  { title: 'Ferramentas do escritório', ids: ['bancos', 'calculadora', 'notas', 'servicos', 'usuarios'] },
];
const portraits: Record<string, string> = {
  atendimento: 'atendimento-mulher', carteira: 'atendimento', clientes: 'clientes', posvenda: 'posvenda', compromissos: 'compromissos',
  numeros: 'relatorios', producao: 'producao', financeiro: 'financeiro', relatorios: 'relatorios', parceiros: 'parceiros',
  bancos: 'bancos', calculadora: 'calculadora', notas: 'notas', servicos: 'servicos', usuarios: 'usuarios',
};
const labels: Record<string, string> = { numeros: 'Painel de Gestão', compromissos: 'Agenda', financeiro: 'Financeiro', bancos: 'Bancos', calculadora: 'Calculadora' };

export default function CleanHome({ name, modules, go, stats }: Props) {
  const first = (name || '').trim().split(/\s+/)[0] || '';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const today = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const byId = new Map(modules.map(m => [m.id, m]));
  const placed = new Set(groups.flatMap(g => g.ids));
  const rest = modules.filter(m => !placed.has(m.id) && m.id !== 'inicio');
  const sections = [...groups.map(g => ({ title: g.title, items: g.ids.map(id => byId.get(id)).filter(Boolean) as Module[] })), ...(rest.length ? [{ title: 'Outros', items: rest }] : [])].filter(s => s.items.length);
  const kpis = [
    { label: 'Clientes na base', badge: '', highlight: false, value: stats.clients.toLocaleString('pt-BR'), go: 'clientes' },
    { label: 'Em atendimento no Kanban', badge: '', highlight: false, value: stats.active.toLocaleString('pt-BR'), go: 'atendimento' },
    { label: 'Compromissos para hoje ou atrasados', badge: '', highlight: false, value: stats.agenda.toLocaleString('pt-BR'), go: 'compromissos' },
    { label: 'Produção do mês', badge: `${stats.monthCount.toLocaleString('pt-BR')} ${stats.monthCount === 1 ? 'operação' : 'operações'}`, value: formatMoney(stats.monthValue), go: 'producao', highlight: true },
  ].filter(k => byId.has(k.go));
  return <section className="tf-clean-home" aria-label="Início">
    <header className="tf-clean-hello">
      <div><p className="tf-clean-date">{today.charAt(0).toUpperCase() + today.slice(1)}</p><h1>{greeting}, {first}.</h1><p>O que vamos fazer hoje na TF Assessoria &amp; Finanças?</p></div>
    </header>
    {kpis.length > 0 && <div className="tf-clean-kpis">{kpis.map(k => <button key={k.label} type="button" className={k.highlight ? 'is-money' : undefined} onClick={() => go(k.go)}><strong>{k.value}</strong><span>{k.label}</span>{k.badge && <em className="tf-clean-kpi-badge">{k.badge}</em>}</button>)}</div>}
    {sections.map(section => <section key={section.title} className="tf-clean-group">
      <h2>{section.title}</h2>
      <div className="tf-clean-grid">{section.items.map(({ id, label, icon: Icon }) => <button key={id} type="button" className={`tf-clean-card${portraits[id] ? ' has-portrait' : ''}`} onClick={() => go(id)} aria-label={`Abrir ${label}`}>
        <i aria-hidden="true"><Icon strokeWidth={1.7} /></i>
        <span><b>{labels[id] || label}</b><small>{descriptions[id] || ''}</small></span>
        <ArrowUpRight className="tf-clean-arrow" aria-hidden="true" />
        {portraits[id] && <img className="tf-clean-portrait" src={`/module-portraits/${portraits[id]}.webp`} alt="" aria-hidden="true" loading="lazy" />}
      </button>)}</div>
    </section>)}
    <footer className="tf-clean-footer">TF Assessoria &amp; Finanças<span>melhor que banco</span></footer>
  </section>;
}
