'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Check, CheckCircle2, ChevronRight, CircleDashed, Clock3, Flag, NotebookPen, Route, TriangleAlert } from 'lucide-react';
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

function dueOf(task: JornadaTask, start?: string) { return start && !task.blank ? addDays(start, task.day) : ''; }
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

  return <section className="tf-jornada" aria-busy={!loaded}>
    <header className="tf-jornada-head">
      <div>
        <small>FORMAÇÃO AFV DO ZERO · VALÉRIA FERNANDES</small>
        <h1>Jornada AFV — Plano prático</h1>
        <p>Checklist de acompanhamento em 3 fases. Defina a data de início, marque o status de cada tarefa e anote o que fez.</p>
      </div>
      <span className={`tf-jornada-save is-${save}`} role="status">{save === 'saving' ? 'Salvando…' : save === 'saved' ? 'Tudo salvo' : save === 'error' ? 'Não foi possível salvar' : loaded ? 'Pronto' : 'Carregando…'}</span>
    </header>

    <nav className="tf-jornada-tabs" role="tablist" aria-label="Painel e fases">
      {([['painel', 'Painel'], ...JORNADA_PHASES.map(phase => [phase.id, `${phase.short} · ${phase.name}`])] as [Tab, string][]).map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'is-active' : undefined} onClick={() => { setTab(id); window.scrollTo(0, 0); }}>{label}</button>)}
    </nav>

    {tab === 'painel' && <div className="tf-jornada-panel">
      <article className="tf-jornada-overall">
        <div className="tf-jornada-ring" style={{ ['--p' as string]: `${overall}%` }}><b>{overall}%</b><small>concluído</small></div>
        <div className="tf-jornada-overall-text">
          <small>TOTAL GERAL</small>
          <h2>{done} de {total} tarefas concluídas</h2>
          <ul>
            <li><Clock3 aria-hidden="true" />{doing} em andamento</li>
            <li className={late ? 'is-late' : undefined}><TriangleAlert aria-hidden="true" />{late} {late === 1 ? 'atrasada' : 'atrasadas'}</li>
          </ul>
        </div>
      </article>

      <div className="tf-jornada-phases">
        {summary.map(({ phase, total: t, done: d, late: l }, index) => {
          const p = pct(d, t), status = phaseStatus(d, t);
          return <article key={phase.id} className={`tf-jornada-phase tone-${index}`}>
            <header><span>{phase.short}</span><em className={`st-${status === 'Completo' ? 'done' : status === 'Em Progresso' ? 'doing' : 'todo'}`}>{status === 'Completo' ? '✅ Completo' : status === 'Em Progresso' ? '🔄 Em Progresso' : '⬜ Não Iniciado'}</em></header>
            <h3>{phase.name}</h3>
            <small>{phase.title.replace(/^FASE \d — /, '')} · {phase.month}</small>
            <label className="tf-jornada-date"><CalendarDays aria-hidden="true" /><span>Data de início</span><input type="date" value={state.starts[phase.id] || ''} onChange={e => setStart(phase.id, e.target.value)} /></label>
            <div className="tf-jornada-bar" aria-label={`${p}% concluído`}><i style={{ width: `${p}%` }} /></div>
            <footer><b>{d}/{t}</b><span>concluídas · {p}%</span>{l > 0 && <em className="is-late">{l} atrasada{l === 1 ? '' : 's'}</em>}<button type="button" onClick={() => { setTab(phase.id); window.scrollTo(0, 0); }}>Abrir fase<ChevronRight aria-hidden="true" /></button></footer>
          </article>;
        })}
      </div>

      <div className="tf-jornada-help">
        <article>
          <h3><NotebookPen aria-hidden="true" />Como usar</h3>
          <ol>
            <li>Preencha a <b>data de início</b> de cada fase nos cartões acima.</li>
            <li>As datas de cada tarefa são calculadas automaticamente em cada fase.</li>
            <li>Em cada fase, atualize o <b>status</b>: A Fazer → Em Andamento → Concluída.</li>
            <li>O <b>prazo</b> mostra automaticamente se está dentro ou fora do previsto.</li>
            <li>Volte a este Painel para ver seu progresso geral a qualquer momento.</li>
          </ol>
        </article>
        <article>
          <h3><Flag aria-hidden="true" />Legenda de status</h3>
          <dl>
            <div><dt><span className="tf-jornada-pill st-todo">A Fazer</span></dt><dd>Tarefa ainda não iniciada</dd></div>
            <div><dt><span className="tf-jornada-pill st-doing">Em Andamento</span></dt><dd>Tarefa em progresso</dd></div>
            <div><dt><span className="tf-jornada-pill st-done">Concluída</span></dt><dd>Tarefa finalizada</dd></div>
            <div><dt><span className="tf-jornada-due is-ok">✔ No Prazo</span></dt><dd>Dentro do prazo previsto</dd></div>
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
      return <div key={phase.id} className={`tf-jornada-phase-view tone-${index}`}>
        <article className="tf-jornada-phase-top">
          <div><small>{phase.month}</small><h2>{phase.title}</h2><p>Atualize o status conforme avança. A coluna prazo é automática.</p></div>
          <label className="tf-jornada-date"><CalendarDays aria-hidden="true" /><span>Data de início desta fase</span><input type="date" value={start || ''} onChange={e => setStart(phase.id, e.target.value)} /></label>
          <div className="tf-jornada-phase-progress"><b>{info.done}/{info.total}</b><span>concluídas · {p}%</span><div className="tf-jornada-bar"><i style={{ width: `${p}%` }} /></div></div>
        </article>
        {!start && <p className="tf-jornada-hint"><Route aria-hidden="true" />Preencha a data de início para o sistema calcular a data prevista e o prazo de cada tarefa.</p>}

        {phase.sections.map(section => <section key={section.title} className="tf-jornada-section">
          <h3>{section.title}</h3>
          <div className="tf-jornada-cols" aria-hidden="true"><span>#</span><span>Tarefa</span><span>Dia</span><span>Data prevista</span><span>Status</span><span>Prazo</span></div>
          {section.tasks.map(task => {
            const saved = state.tasks[task.id] || {};
            const status = saved.status || 'A Fazer';
            const due = dueOf(task, start);
            const dl = deadline(status, due);
            const notesOpen = openNotes[task.id] ?? Boolean(saved.note);
            return <article key={task.id} className={`tf-jornada-task st-${status === 'Concluída' ? 'done' : status === 'Em Andamento' ? 'doing' : 'todo'}`}>
              <button type="button" className="tf-jornada-check" aria-label={status === 'Concluída' ? 'Marcar como a fazer' : 'Marcar como concluída'} aria-pressed={status === 'Concluída'} onClick={() => setTask(task.id, { status: status === 'Concluída' ? 'A Fazer' : 'Concluída' })}>{status === 'Concluída' ? <Check aria-hidden="true" /> : status === 'Em Andamento' ? <CircleDashed aria-hidden="true" /> : null}</button>
              <span className="tf-jornada-n">{task.n}</span>
              <div className="tf-jornada-body">
                {task.blank
                  ? <><input className="tf-jornada-title-input" value={saved.title || ''} placeholder="Escreva aqui a tarefa (linha em branco na planilha)" maxLength={200} onChange={e => setTask(task.id, { title: e.target.value })} /><input className="tf-jornada-details-input" value={saved.details || ''} placeholder="Detalhes (opcional)" maxLength={600} onChange={e => setTask(task.id, { details: e.target.value })} /></>
                  : <><b>{task.title}</b><p>{task.details}</p></>}
                <button type="button" className="tf-jornada-notes-toggle" onClick={() => setOpenNotes(current => ({ ...current, [task.id]: !notesOpen }))}><NotebookPen aria-hidden="true" />{saved.note ? 'Anotações' : 'Escrever anotação'}</button>
                {notesOpen && <textarea className="tf-jornada-notes" value={saved.note || ''} placeholder="O que você fez, links, ideias, próximos passos…" maxLength={4000} rows={3} onChange={e => setTask(task.id, { note: e.target.value })} />}
              </div>
              <span className="tf-jornada-cell c-dia"><small>Dia</small>{task.blank ? '—' : task.day}</span>
              <span className="tf-jornada-cell c-data"><small>Data prevista</small>{due ? br(due) : '—'}</span>
              <label className="tf-jornada-cell c-status tf-jornada-status"><small>Status</small><select value={status} onChange={e => setTask(task.id, { status: e.target.value as JornadaStatus })}>{JORNADA_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}</select></label>
              <span className="tf-jornada-cell c-prazo"><small>Prazo</small>{dl === 'concluida' ? <span className="tf-jornada-due is-done"><CheckCircle2 aria-hidden="true" />Concluída{saved.doneAt ? ` em ${br(saved.doneAt)}` : ''}</span> : dl === 'atrasada' ? <span className="tf-jornada-due is-late">⚠ Atrasada</span> : dl === 'noprazo' ? <span className="tf-jornada-due is-ok">✔ No Prazo</span> : <span className="tf-jornada-due">—</span>}</span>
            </article>;
          })}
        </section>)}
      </div>;
    })}
  </section>;
}
