"use client";
import { useEffect, useRef, useState } from "react";

/** Conversas do Robô TF como aba do sistema: mesma página de /robo, ocupando a área do módulo. */
export default function RoboAba({ abrirKanban, atualizar }: { abrirKanban: () => void; atualizar: () => void }) {
  const caixa = useRef<HTMLDivElement>(null), [altura, setAltura] = useState(640);
  const acoes = useRef({ abrirKanban, atualizar });
  useEffect(() => { acoes.current = { abrirKanban, atualizar }; });
  useEffect(() => {
    const medir = () => { if (caixa.current) setAltura(Math.max(420, Math.round(window.innerHeight - (caixa.current.getBoundingClientRect().top + window.scrollY) - 14))); };
    const ouvir = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      if (e.data?.tf === "abrir-kanban") acoes.current.abrirKanban();
      if (e.data?.tf === "kanban-criado") acoes.current.atualizar();
    };
    medir();
    window.addEventListener("resize", medir); window.addEventListener("message", ouvir);
    return () => { window.removeEventListener("resize", medir); window.removeEventListener("message", ouvir); };
  }, []);
  return <div ref={caixa} style={{ height: altura, borderRadius: 18, overflow: "hidden", border: "1px solid #e1e5e8", background: "#fff" }}>
    <iframe src="/robo" title="Atendimento Robô TF" allow="microphone; clipboard-write" style={{ width: "100%", height: "100%", border: 0, display: "block" }} />
  </div>;
}
