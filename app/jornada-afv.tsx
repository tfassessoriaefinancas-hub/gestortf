'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CalendarDays, Check, CheckCircle2, ChevronRight, CircleDashed, Clock3, Flag, ListChecks, NotebookPen, Sparkles, Target, TriangleAlert } from 'lucide-react';
import { JORNADA_PHASES, JORNADA_STATUSES, emptyJornada, type JornadaPhase, type JornadaState, type JornadaStatus, type JornadaTask, type JornadaTaskState } from '../lib/jornada-afv';
import './jornada-afv.css';

type Tab = 'painel' | JornadaPhase['id'];
type SaveState = 'idle' | 'saving' | 'saved' | 'error';

const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const addDays = (iso: string, days: number) => { const [y, m, d] = iso.split('-').map(Number); const date = new Date(Date.UTC(y, m - 1, d + days)); return date.toISOString().slice(0, 10); };
const br = (iso?: string) => { if (!iso) return ''; const [y, m, d] = iso.split('-'); return `${d}/${m}/${y}`; };
const pct = (done: number, total: number) => total ? Math.round((done / total) * 100) : 0;
const phaseTasks = (phase: JornadaPhase) => phase.sections.flatMap(section => section.tasks);
const phaseStatus = (done: number, total: number) => total && done === total ? 'Completo' : done > 0 ? 'Em Progresso' : 'Não Iniciado';

function dueOf(task: JornadaTask, start?: string) { return start && !task.blank && task.day > 0 ? addDays(start, task.day) : ''; }
function deadline(status: JornadaStatus, due: string): 'concluida' | 'atrasada' | 'noprazo' | '' {
  if (status === 'Concluída') return 'concluida';
  if (!due) return '';
  return todayIso() > due ? 'atrasada' : 'noprazo';
}

export default function JornadaAfv() {
  const [state, setState] = useState<JornadaState>(emptyJornada);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState<Tab>('painel');
  const [save, setSave] = useState<SaveState>('idle');
  const [openNotes, setOpenNotes] = useState<Record<string, boolean>>({});
  const [filter, setFilter] = useState<'todas' | 'pendentes' | 'concluidas'>('todas');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(state);

  useEffect(() => {
    let alive = true;
    fetch('/api/jornada-afv', { cache: 'no-store' }).then(r => r.ok ? r.json() : Promise.reject(r.status)).then((data: JornadaState) => { if (alive) { setState({ starts: data.starts || {}, tasks: data.tasks || {} }); setLoaded(true); } }).catch(() => { if (alive) { setLoaded(true); setSave('error'); } });
    return () => { alive = false; };
  }, []);

  const persist = useCallback(() => {
    setSave('saving');
    fetch('/api/jornada-afv', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(latest.current) })
      .then(r => { setSave(r.ok ? 'saved' : 'error'); })
      .catch(() => setSave('error'));
  }, []);

  const update = useCallback((fn: (current: JornadaState) => JornadaState) => {
    setState(current => { const next = fn(current); latest.current = next; return next; });
    if (timer.current) clearTimeout(timer.current);
    setSave('saving');
    timer.current = setTimeout(persist, 700);
  }, [persist]);

  useEffect(() => () => { if (timer.current) { clearTimeout(timer.current); persist(); } }, [persist]);

  const setTask = (id: string, patch: Partial<JornadaTaskState>) => update(current => {
    const prev = current.tasks[id] || {};
    const next: JornadaTaskState = { ...prev, ...patch };
    if (patch.status) next.doneAt = patch.status === 'Concluída' ? (prev.doneAt || todayIso()) : undefined;
    return { ...current, tasks: { ...current.tasks, [id]: next } };
  });
  const setStart = (id: JornadaPhase['id'], value: string) => update(current => ({ ...current, starts: { ...current.starts, [id]: value || undefined } }));

  const summary = useMemo(() => JORNADA_PHASES.map(phase => {
    const tasks = phaseTasks(phase);
    const statusOf = (task: JornadaTask) => state.tasks[task.id]?.status || 'A Fazer';
    const done = tasks.filter(task => statusOf(task) === 'Concluída').length;
    const doing = tasks.filter(task => statusOf(task) === 'Em Andamento').length;
    const late = tasks.filter(task => deadline(statusOf(task), dueOf(task, state.starts[phase.id])) === 'atrasada').length;
    return { phase, total: tasks.length, done, doing, late };
  }), [state]);
  const total = summary.reduce((s, x) => s + x.total, 0), done = summary.reduce((s, x) => s + x.done, 0), doing = summary.reduce((s, x) => s + x.doing, 0), late = summary.reduce((s, x) => s + x.late, 0);
  const overall = pct(done, total);

  // Próxima tarefa: a primeira não concluída, na ordem das fases.
  const next = (() => {
    for (const phase of JORNADA_PHASES) for (const task of phaseTasks(phase)) {
      const st = state.tasks[task.id]?.status || 'A Fazer';
      if (st !== 'Concluída' && (!task.blank || state.tasks[task.id]?.title)) return { phase, task, status: st, due: dueOf(task, state.starts[phase.id]) };
    }
    return null;
  })();
  const go = (id: Tab) => { setTab(id); window.scrollTo(0, 0); };
  const titleOf = (task: JornadaTask) => task.blank ? (state.tasks[task.id]?.title || `Tarefa ${task.n} (a definir)`) : task.title;

  return <section className="tf-jornada" aria-busy={!loaded}>
    <header className="tf-jornada-hero">
      <div className="tf-jornada-hero-text">
        <span className="tf-jornada-kicker"><Sparkles aria-hidden="true" />Formação AFV do Zero · Valéria Fernandes</span>
        <h1>Jornada AFV</h1>
        <p>Plano prático em 3 fases.</p>
        <div className="tf-jornada-hero-stats">
          <span><b>{done}</b> de {total} concluídas</span>
          <span><Clock3 aria-hidden="true" /><b>{doing}</b> em andamento</span>
          <span className={late ? 'is-late' : undefined}><TriangleAlert aria-hidden="true" /><b>{late}</b> {late === 1 ? 'atrasada' : 'atrasadas'}</span>
        </div>
      </div>
      <div className="tf-jornada-ring" style={{ ['--p' as string]: `${overall}%` }}><b>{overall}<small>%</small></b><span>da jornada</span></div>
      <img className="tf-jornada-figure" src="/module-figures/jornada.webp" alt="" aria-hidden="true" decoding="async" />
      <span className={`tf-jornada-save is-${save}`} role="status">{save === 'saving' ? 'Salvando…' : save === 'saved' ? <><Check aria-hidden="true" />Salvo</> : save === 'error' ? 'Não foi possível salvar' : loaded ? 'Pronto' : 'Carregando…'}</span>
    </header>

    <nav className="tf-jornada-tabs" role="tablist" aria-label="Painel e fases">
      <button type="button" role="tab" aria-selected={tab === 'painel'} className={tab === 'painel' ? 'is-active' : undefined} onClick={() => go('painel')}><Target aria-hidden="true" /><span>Painel</span></button>
      {summary.map(({ phase, done: d, total: t }, index) => <button key={phase.id} type="button" role="tab" aria-selected={tab === phase.id} className={`${tab === phase.id ? 'is-active ' : ''}tone-${index}`} onClick={() => go(phase.id)}><i>{index + 1}</i><span>{phase.name}</span><small>{d}/{t}</small></button>)}
    </nav>

    {tab === 'painel' && <div className="tf-jornada-panel">
      {next && <button type="button" className="tf-jornada-next" onClick={() => go(next.phase.id)}>
        <span className="tf-jornada-next-icon"><ListChecks aria-hidden="true" /></span>
        <span className="tf-jornada-next-text"><small>PRÓXIMO PASSO · {next.phase.short.toUpperCase()}</small><b>{titleOf(next.task)}</b><em>{next.due ? `Previsto para ${br(next.due)}` : 'Defina a data de início da fase para ver o prazo'}{next.status === 'Em Andamento' ? ' · em andamento' : ''}</em></span>
        <ArrowRight aria-hidden="true" />
      </button>}

      <ol className="tf-jornada-steps">
        {summary.map(({ phase, total: t, done: d, late: l, doing: g }, index) => {
          const p = pct(d, t), status = phaseStatus(d, t);
          const tone = status === 'Completo' ? 'done' : status === 'Em Progresso' ? 'doing' : 'todo';
          return <li key={phase.id} className={`tf-jornada-step tone-${index} st-${tone}`}>
            <div className="tf-jornada-step-top">
              <i>{status === 'Completo' ? <Check aria-hidden="true" /> : index + 1}</i>
              <div><small>{phase.short} · {phase.month}</small><h3>{phase.name}</h3></div>
              <em>{status === 'Completo' ? 'Completo' : status === 'Em Progresso' ? 'Em progresso' : 'Não iniciado'}</em>
            </div>
            <p>{phase.title.replace(/^FASE \d — /, '').toLowerCase().replace(/^./, c => c.toUpperCase())}</p>
            <div className="tf-jornada-step-progress"><div className="tf-jornada-bar"><i style={{ width: `${p}%` }} /></div><b>{p}%</b></div>
            <ul className="tf-jornada-step-meta">
              <li><b>{d}/{t}</b> concluídas</li>
              {g > 0 && <li>{g} em andamento</li>}
              {l > 0 && <li className="is-late">{l} atrasada{l === 1 ? '' : 's'}</li>}
            </ul>
            <label className="tf-jornada-date"><CalendarDays aria-hidden="true" /><span>Início</span><input type="date" value={state.starts[phase.id] || ''} onChange={e => setStart(phase.id, e.target.value)} /></label>
            <button type="button" className="tf-jornada-open" onClick={() => go(phase.id)}>Abrir {phase.short.toLowerCase()}<ChevronRight aria-hidden="true" /></button>
          </li>;
        })}
      </ol>

      <div className="tf-jornada-help">
        <article>
          <h3><NotebookPen aria-hidden="true" />Como usar</h3>
          <ol>
            <li><span>1</span>Preencha a <b>data de início</b> de cada fase.</li>
            <li><span>2</span>As datas de cada tarefa são calculadas automaticamente.</li>
            <li><span>3</span>Atualize o <b>status</b>: A Fazer → Em Andamento → Concluída.</li>
            <li><span>4</span>O <b>prazo</b> mostra se está dentro ou fora do previsto.</li>
            <li><span>5</span>Volte a este Painel para ver seu progresso geral.</li>
          </ol>
        </article>
        <article>
          <h3><Flag aria-hidden="true" />Legenda</h3>
          <dl>
            <div><dt><span className="tf-jornada-pill st-todo">A Fazer</span></dt><dd>Tarefa ainda não iniciada</dd></div>
            <div><dt><span className="tf-jornada-pill st-doing">Em Andamento</span></dt><dd>Tarefa em progresso</dd></div>
            <div><dt><span className="tf-jornada-pill st-done">Concluída</span></dt><dd>Tarefa finalizada</dd></div>
            <div><dt><span className="tf-jornada-due is-ok">✔ No prazo</span></dt><dd>Dentro do prazo previsto</dd></div>
            <div><dt><span className="tf-jornada-due is-late">⚠ Atrasada</span></dt><dd>Passou da data prevista</dd></div>
          </dl>
        </article>
      </div>
    </div>}

    {JORNADA_PHASES.filter(phase => phase.id === tab).map(phase => {
      const info = summary.find(item => item.phase.id === phase.id)!;
      const index = JORNADA_PHASES.indexOf(phase);
      const start = state.starts[phase.id];
      const p = pct(info.done, info.total);
      const nextPhase = JORNADA_PHASES[index + 1];
      return <div key={phase.id} className={`tf-jornada-phase-view tone-${index}`}>
        <article className="tf-jornada-phase-top">
          <div className="tf-jornada-phase-title"><i>{index + 1}</i><div><small>{phase.short} · {phase.month}</small><h2>{phase.name}</h2><p>{phase.title.replace(/^FASE \d — /, '').toLowerCase().replace(/^./, c => c.toUpperCase())}</p></div></div>
          <div className="tf-jornada-phase-side">
            <label className="tf-jornada-date"><CalendarDays aria-hidden="true" /><span>Início da fase</span><input type="date" value={start || ''} onChange={e => setStart(phase.id, e.target.value)} /></label>
            <div className="tf-jornada-phase-progress"><span><b>{info.done}</b>/{info.total} concluídas</span><b>{p}%</b><div className="tf-jornada-bar"><i style={{ width: `${p}%` }} /></div></div>
          </div>
        </article>
        {!start && <p className="tf-jornada-hint"><CalendarDays aria-hidden="true" />Preencha o início da fase para o sistema calcular a data prevista e o prazo de cada tarefa.</p>}

        <div className="tf-jornada-filter" role="group" aria-label="Filtrar tarefas">
          {([['todas', 'Todas'], ['pendentes', 'Pendentes'], ['concluidas', 'Concluídas']] as const).map(([id, label]) => <button key={id} type="button" aria-pressed={filter === id} className={filter === id ? 'is-active' : undefined} onClick={() => setFilter(id)}>{label}</button>)}
        </div>

        {phase.sections.map(section => {
          const visible = section.tasks.filter(task => { const st = state.tasks[task.id]?.status || 'A Fazer'; return filter === 'todas' || (filter === 'concluidas' ? st === 'Concluída' : st !== 'Concluída'); });
          if (!visible.length) return null;
          const sDone = section.tasks.filter(task => state.tasks[task.id]?.status === 'Concluída').length;
          return <section key={section.title} className="tf-jornada-section">
            <header><h3>{section.title}</h3><span>{sDone}/{section.tasks.length}</span></header>
            {visible.map(task => {
              const saved = state.tasks[task.id] || {};
              const status = saved.status || 'A Fazer';
              const due = dueOf(task, start);
              const dl = deadline(status, due);
              const notesOpen = openNotes[task.id] ?? false;
              const st = status === 'Concluída' ? 'done' : status === 'Em Andamento' ? 'doing' : 'todo';
              return <article key={task.id} className={`tf-jornada-task st-${st}`}>
                <button type="button" className="tf-jornada-check" aria-label={status === 'Concluída' ? 'Marcar como a fazer' : 'Marcar como concluída'} aria-pressed={status === 'Concluída'} onClick={() => setTask(task.id, { status: status === 'Concluída' ? 'A Fazer' : 'Concluída' })}>{status === 'Concluída' ? <Check aria-hidden="true" /> : status === 'Em Andamento' ? <CircleDashed aria-hidden="true" /> : null}</button>
                <div className="tf-jornada-body">
                  <div className="tf-jornada-title-row">
                    <span className="tf-jornada-n">{String(task.n).padStart(2, '0')}</span>
                    {task.blank
                      ? <input className="tf-jornada-title-input" value={saved.title || ''} placeholder="Escreva a tarefa (linha em branco na planilha)" maxLength={200} onChange={e => setTask(task.id, { title: e.target.value })} />
                      : <b>{task.title}</b>}
                  </div>
                  {task.blank
                    ? <input className="tf-jornada-details-input" value={saved.details || ''} placeholder="Detalhes (opcional)" maxLength={600} onChange={e => setTask(task.id, { details: e.target.value })} />
                    : <p>{task.details}</p>}
                  <div className="tf-jornada-meta">
                    {!task.blank && task.day > 0 && <span className="tf-jornada-chip">Dia {task.day}</span>}
                    {due ? <span className="tf-jornada-chip"><CalendarDays aria-hidden="true" />{br(due)}</span> : task.day > 0 ? <span className="tf-jornada-chip"><CalendarDays aria-hidden="true" />Sem data</span> : <span className="tf-jornada-chip">Mentalidade</span>}
                    {dl === 'concluida' ? <span className="tf-jornada-due is-done"><CheckCircle2 aria-hidden="true" />Concluída{saved.doneAt ? ` em ${br(saved.doneAt)}` : ''}</span> : dl === 'atrasada' ? <span className="tf-jornada-due is-late">⚠ Atrasada</span> : dl === 'noprazo' ? <span className="tf-jornada-due is-ok">✔ No prazo</span> : null}
                    <button type="button" className={`tf-jornada-notes-toggle${saved.note ? ' has-note' : ''}`} aria-expanded={notesOpen} onClick={() => setOpenNotes(current => ({ ...current, [task.id]: !notesOpen }))}><NotebookPen aria-hidden="true" />{saved.note ? 'Ver anotação' : 'Anotar'}</button>
                  </div>
                  {notesOpen && <textarea className="tf-jornada-notes" autoFocus={!saved.note} value={saved.note || ''} placeholder="O que você fez, links, ideias, próximos passos…" maxLength={4000} rows={3} onChange={e => setTask(task.id, { note: e.target.value })} />}
                  {!notesOpen && saved.note && <p className="tf-jornada-note-preview">{saved.note}</p>}
                </div>
                <div className="tf-jornada-seg" role="group" aria-label="Status da tarefa">
                  {JORNADA_STATUSES.map(option => <button key={option} type="button" aria-pressed={status === option} className={status === option ? `is-active st-${option === 'Concluída' ? 'done' : option === 'Em Andamento' ? 'doing' : 'todo'}` : undefined} onClick={() => setTask(task.id, { status: option })}>{option === 'Em Andamento' ? 'Andamento' : option}</button>)}
                </div>
              </article>;
            })}
          </section>;
        })}
        {nextPhase && <button type="button" className="tf-jornada-next tf-jornada-next-phase" onClick={() => go(nextPhase.id)}><span className="tf-jornada-next-text"><small>A SEGUIR</small><b>{nextPhase.short} · {nextPhase.name}</b></span><ArrowRight aria-hidden="true" /></button>}
      </div>;
    })}
  </section>;
}
