"use client";
import { useEffect, useRef, useState } from "react";
import type React from "react";
import "./senhor-tf.css";

// Senhor TF: assistente interno. Fala ou escreve um comando e ele executa no próprio sistema.
type FoundClient = { id: number; name: string; phone: string; category: string; lastOperation: string; bank: string; template: string; message: string };
type Msg = { from: "eu" | "tf"; text: string; clients?: FoundClient[] };
type Recognition = { lang: string; interimResults: boolean; continuous: boolean; start: () => void; stop: () => void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };

const HELLO = "Olá, Thiago! Sou o Senhor TF. Me peça por voz ou por escrito, por exemplo: \"filtre 5 clientes do INSS para mandar bom dia\" ou \"mova o Diego para em fechamento\".";
const EXAMPLES = ["Filtre 5 clientes do INSS para mandar bom dia", "Separe 10 clientes do FGTS sem contato há 60 dias", "Quem está em análise no Kanban?"];
const fmtDate = (d: string) => d ? d.split("-").reverse().join("/") : "";

function speak(text: string) {
  try {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/\n+/g, ". "));
    u.lang = "pt-BR"; u.rate = 1.05;
    window.speechSynthesis.speak(u);
  } catch { /* voz é opcional */ }
}

export default function SenhorTF() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([{ from: "tf", text: HELLO }]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [voice, setVoice] = useState(true);
  const [done, setDone] = useState<Record<number, boolean>>({});
  const recRef = useRef<Recognition | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const canListen = typeof window !== "undefined" && ("webkitSpeechRecognition" in window || "SpeechRecognition" in window);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, busy]);

  const send = async (raw: string) => {
    const t = raw.trim(); if (!t || busy) return;
    setText(""); setMsgs(m => [...m, { from: "eu", text: t }]); setBusy(true);
    try {
      const r = await fetch("/api/senhor-tf", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: t }) });
      const data = await r.json().catch(() => ({}));
      const reply = String(data.reply || data.error || "Não consegui responder agora. Tente de novo.");
      setMsgs(m => [...m, { from: "tf", text: reply, clients: data.clients }]);
      if (voice) speak(reply);
      if (data.changed) window.dispatchEvent(new Event("focus"));
    } catch {
      setMsgs(m => [...m, { from: "tf", text: "Sem conexão com o sistema. Tente de novo." }]);
    } finally { setBusy(false); }
  };

  const listen = () => {
    if (listening) { recRef.current?.stop(); return; }
    const Ctor = (window as unknown as Record<string, new () => Recognition>).SpeechRecognition || (window as unknown as Record<string, new () => Recognition>).webkitSpeechRecognition;
    if (!Ctor) return;
    const rec = new Ctor(); rec.lang = "pt-BR"; rec.interimResults = false; rec.continuous = false;
    rec.onresult = e => { const said = Array.from(e.results).map(r => r[0].transcript).join(" "); setText(said); void send(said); };
    rec.onend = () => setListening(false); rec.onerror = () => setListening(false);
    recRef.current = rec; setListening(true); window.speechSynthesis?.cancel(); rec.start();
  };

  // Boneco arrastável: a posição fica guardada neste navegador.
  const fabRef = useRef<HTMLButtonElement | null>(null);
  const dragged = useRef(false);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    let saved: { x?: unknown; y?: unknown } | null = null;
    try { saved = JSON.parse(localStorage.getItem("stf_pos") || "null"); } catch {}
    if (!saved || typeof saved.x !== "number" || typeof saved.y !== "number") return;
    const restored = { x: Math.min(saved.x, window.innerWidth - 80), y: Math.min(saved.y, window.innerHeight - 110) };
    const id = window.requestAnimationFrame(() => setPos(restored));
    return () => window.cancelAnimationFrame(id);
  }, []);
  const startDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
    const el = fabRef.current; if (!el) return;
    const r = el.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top, sx = e.clientX, sy = e.clientY;
    let moved = false, last = { x: r.left, y: r.top };
    const move = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
      moved = true; dragged.current = true;
      last = { x: Math.max(0, Math.min(window.innerWidth - r.width, ev.clientX - dx)), y: Math.max(0, Math.min(window.innerHeight - r.height, ev.clientY - dy)) };
      setPos(last);
    };
    const up = () => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up);
      if (moved) { try { localStorage.setItem("stf_pos", JSON.stringify(last)); } catch {} }
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };

  const markContact = async (c: FoundClient) => {
    const r = await fetch("/api/carteira", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ clientId: c.id, ok: true }) }).catch(() => null);
    if (r?.ok) setDone(d => ({ ...d, [c.id]: true }));
  };

  return <>
    <button type="button" ref={fabRef} className={`stf-fab${open ? " is-open" : ""}${pos ? " is-placed" : ""}`} style={pos ? { left: pos.x, top: pos.y, right: "auto", bottom: "auto" } : undefined}
      onPointerDown={startDrag} onClick={() => { if (dragged.current) { dragged.current = false; return; } setOpen(o => !o); }}
      aria-label={open ? "Fechar o Senhor TF" : "Falar com o Senhor TF (arraste para mudar de lugar)"} title="Arraste para mudar de lugar">
      <img src="/senhor-tf.png?v=2" alt="" draggable={false} />
    </button>
    {open && <section className="stf-panel" role="dialog" aria-label="Senhor TF">
      <header>
        <img src="/senhor-tf.png?v=2" alt="Senhor TF" />
        <div><b>Senhor TF</b><small>Assistente do Gestão TF</small></div>
        <label className="stf-voice"><input type="checkbox" checked={voice} onChange={e => { setVoice(e.target.checked); if (!e.target.checked) window.speechSynthesis?.cancel(); }} /> Voz</label>
        <button type="button" onClick={() => setOpen(false)} aria-label="Fechar">×</button>
      </header>
      <div className="stf-body">
        {msgs.map((m, i) => <div key={i} className={`stf-msg stf-${m.from}`}>
          <p>{m.text}</p>
          {m.clients?.map(c => <article key={c.id} className={`stf-client${done[c.id] ? " is-done" : ""}`}>
            <div className="stf-client-head"><b>{c.name}</b><span>{c.category}</span></div>
            <small>{c.phone.replace(/^(\d{2})(\d{5})(\d{4})$/, "($1) $2-$3")}{c.lastOperation ? ` · última operação ${fmtDate(c.lastOperation)}` : ""}{c.bank ? ` · ${c.bank}` : ""}</small>
            <details><summary>Ver mensagem ({c.template})</summary><pre>{c.message}</pre></details>
            <div className="stf-actions">
              <a href={`https://wa.me/55${c.phone}?text=${encodeURIComponent(c.message)}`} target="_blank" rel="noreferrer">Abrir WhatsApp</a>
              <button type="button" disabled={done[c.id]} onClick={() => void markContact(c)}>{done[c.id] ? "Contato efetuado ✓" : "Marcar contato"}</button>
            </div>
          </article>)}
        </div>)}
        {msgs.length === 1 && <div className="stf-examples">{EXAMPLES.map(e => <button type="button" key={e} onClick={() => void send(e)}>{e}</button>)}</div>}
        {busy && <div className="stf-msg stf-tf"><p className="stf-typing">Senhor TF está pensando…</p></div>}
        <div ref={endRef} />
      </div>
      <form className="stf-input" onSubmit={e => { e.preventDefault(); void send(text); }}>
        {canListen && <button type="button" className={`stf-mic${listening ? " is-on" : ""}`} onClick={listen} aria-label={listening ? "Parar de ouvir" : "Falar um comando"}>{listening ? "■" : "🎤"}</button>}
        <input value={text} onChange={e => setText(e.target.value)} placeholder={listening ? "Ouvindo…" : "Fale ou escreva um comando"} aria-label="Comando para o Senhor TF" />
        <button type="submit" disabled={busy || !text.trim()}>Enviar</button>
      </form>
    </section>}
  </>;
}
