"use client";
import { ArrowRight, Check, X } from "lucide-react";
import type { ReactNode } from "react";

/* Avisos que abrem ao entrar no sistema: comissões a receber e compromissos do dia. Os dois usam o mesmo modelo. */
type Receivable = { id: number; name: string; value: number; dueDate: string; type: string; product: string };
type Activity = { id: number; type: string; title: string; clientName: string; dueAt: number | null };

const keyToDate = (key: string) => new Date(`${key}T12:00:00`);
const localKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const dueLabel = (key: string, today: string) => {
  if (!key) return "Sem data";
  const days = Math.round((keyToDate(today).getTime() - keyToDate(key).getTime()) / 86400000);
  if (days === 0) return "Hoje";
    if (days > 0) return `Atrasado há ${days} ${days === 1 ? "dia" : "dias"}`;
  return days === -1 ? "Amanhã" : `Em ${-days} dias`;
};

function DateTile({ dateKey }: { dateKey: string }) {
  if (!dateKey) return <span className="tf-notice-date"><b>–</b><small>data</small></span>;
  const date = keyToDate(dateKey);
  return <time className="tf-notice-date" dateTime={dateKey}><b>{String(date.getDate()).padStart(2, "0")}</b><small>{date.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}</small></time>;
}

function Notice({ tone, title, figure, summary, detail, close, children, footer }: { tone: "money" | "agenda"; title: string; figure: string; summary: string; detail: string; close?: () => void; children: ReactNode; footer?: ReactNode }) {
  return <section className={`tf-notice is-${tone}`} role="dialog" aria-modal="true" aria-label={title}>
    <header className="tf-notice-hero">
      <div><h2>{title}</h2><strong>{summary}</strong><p>{detail}</p></div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <span className="tf-notice-figure" aria-hidden="true"><img src={figure} alt="" /></span>
      {close && <button type="button" className="tf-notice-close" aria-label="Fechar" onClick={close}><X /></button>}
    </header>
    <div className="tf-notice-list">{children}</div>
    {footer && <footer className="tf-notice-footer">{footer}</footer>}
  </section>;
}

export function ReceivablesNotice({ items, today, money, onReceived, onAcknowledge, onClose }: { items: Receivable[]; today: string; money: (value: number) => string; onReceived: (id: number) => void; onAcknowledge?: () => void; onClose?: () => void }) {
  const late = items.filter(item => item.dueDate && item.dueDate < today).length;
  const count = `${items.length} ${items.length === 1 ? "comissão" : "comissões"}`;
  return <Notice tone="money" title="Comissões a receber" figure="/senhor-tf.png" summary={money(items.reduce((sum, item) => sum + item.value, 0))} detail={late ? `${count}, ${late} em atraso` : count} close={onClose}
    footer={onAcknowledge && <button type="button" className="tf-notice-main" onClick={onAcknowledge}>Visualizei os recebimentos</button>}>
    {items.map(item => <article key={item.id}>
      <DateTile dateKey={item.dueDate} />
      <div className="tf-notice-info"><b>{item.name}</b><small>{item.product} · {item.type}</small><em className={item.dueDate && item.dueDate < today ? "is-late" : ""}>{dueLabel(item.dueDate, today)}</em></div>
      <div className="tf-notice-side"><strong>{money(item.value)}</strong><button type="button" aria-label={`Marcar comissão de ${item.name} como recebida`} onClick={() => onReceived(item.id)}><Check /> Recebi</button></div>
    </article>)}
    {!items.length && <p className="tf-notice-empty">Nenhuma comissão a receber.</p>}
  </Notice>;
}

export function ActivitiesNotice({ items, today, onAcknowledge, onOpen }: { items: Activity[]; today: string; onAcknowledge: () => void; onOpen: () => void }) {
  const keyed = items.map(item => ({ ...item, key: item.dueAt ? localKey(new Date(item.dueAt)) : "" }));
  const late = keyed.filter(item => item.key && item.key < today).length;
  const todayCount = keyed.length - late;
  return <Notice tone="agenda" title="Seus compromissos" figure="/module-figures/compromissos.webp" summary={`${items.length} ${items.length === 1 ? "atividade" : "atividades"}`} detail={[todayCount ? `${todayCount} para hoje` : "", late ? `${late} em atraso` : ""].filter(Boolean).join(", ")}
    footer={<><button type="button" className="tf-notice-quiet" onClick={onAcknowledge}>Visualizei</button><button type="button" className="tf-notice-main" onClick={onOpen}>Abrir atividades <ArrowRight /></button></>}>
    {keyed.map(item => <article key={item.id}>
      <DateTile dateKey={item.key} />
      <div className="tf-notice-info"><b>{item.title}</b><small>{item.clientName || item.type}{item.dueAt ? ` · ${new Date(item.dueAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : ""}</small><em className={item.key && item.key < today ? "is-late" : ""}>{dueLabel(item.key, today)}</em></div>
    </article>)}
  </Notice>;
}
