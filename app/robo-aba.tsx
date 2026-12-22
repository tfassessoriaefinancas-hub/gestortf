"use client";
import { useEffect, useRef, useState } from "react";

/** Conversas do Robô TF como aba do sistema: mesma página de /robo, ocupando a área do módulo. */
export default function RoboAba({ abrirKanban, atualizar, contato = "" }: { abrirKanban: () => void; atualizar: () => void; contato?: string }) {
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
    const vigia = new ResizeObserver(medir); if (caixa.current?.parentElement) vigia.observe(caixa.current.parentElement);
    window.addEventListener("resize", medir); window.addEventListener("message", ouvir);
    return () => { vigia.disconnect(); window.removeEventListener("resize", medir); window.removeEventListener("message", ouvir); };
  }, []);
  return <><AvisoNoCelular /><div ref={caixa} className="tf-robo-aba" style={{ height: altura, borderRadius: 18, overflow: "hidden", border: "1px solid #e1e5e8", background: "#fff" }}>
    <iframe key={contato} src={contato ? `/robo#${contato}` : "/robo"} title="Atendimento Robô TF" allow="microphone; clipboard-write" style={{ width: "100%", height: "100%", border: 0, display: "block" }} />
  </div></>;
}

const chaveEmBytes = (t: string) => Uint8Array.from(atob((t + "=".repeat((4 - t.length % 4) % 4)).replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
async function guardar(aparelho: PushSubscription, teste: boolean) {
  const r = await fetch("/api/robo/aviso", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ aparelho: aparelho.toJSON(), teste }) });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).erro || "Não consegui ligar os avisos.");
}

/** Faixa que liga o aviso na tela do celular. Some quando este aparelho já recebe. */
function AvisoNoCelular() {
  const [estado, setEstado] = useState<"" | "ligar" | "instalar" | "bloqueado" | "pronto">(""), [ocupado, setOcupado] = useState(false), [falha, setFalha] = useState("");
  useEffect(() => {
    (async () => {
      if (!("serviceWorker" in navigator)) return;
      if (!("PushManager" in window) || !("Notification" in window)) { if (/iPhone|iPad/.test(navigator.userAgent)) setEstado("instalar"); return; }
      if (Notification.permission === "denied") return setEstado("bloqueado");
      const atual = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      if (atual && Notification.permission === "granted") await guardar(atual, false).catch(() => {}); else setEstado("ligar");
    })().catch(() => {});
  }, []);
  const ligar = async () => {
    setOcupado(true); setFalha("");
    try {
      if (await Notification.requestPermission() !== "granted") { setEstado(Notification.permission === "denied" ? "bloqueado" : "ligar"); return; }
      const { chave } = await (await fetch("/api/robo/aviso")).json();
      await guardar(await (await navigator.serviceWorker.ready).pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveEmBytes(chave) }), true);
      setEstado("pronto");
    } catch (e) { setFalha(e instanceof Error ? e.message : "Não consegui ligar os avisos."); }
    finally { setOcupado(false); }
  };
  if (!estado) return null;
  const texto = { ligar: "Receba um aviso na tela quando um cliente mandar mensagem, mesmo com o celular bloqueado.", instalar: "Para receber avisos no iPhone, toque em Compartilhar, depois em Adicionar à Tela de Início, e abra o sistema por lá.", bloqueado: "Os avisos estão bloqueados neste aparelho. Libere as notificações do Gestão TF nas configurações do celular.", pronto: "Avisos ligados neste aparelho. Mandei um de teste agora." }[estado];
  return <div role="status" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12, margin: "0 0 12px", padding: "12px 16px", borderRadius: 16, background: "#e7f3ec", color: "#1f2a35", fontSize: 14, lineHeight: 1.4 }}>
    <span style={{ flex: "1 1 200px" }}>{falha || texto}</span>
    {estado === "ligar" && <button type="button" disabled={ocupado} onClick={() => void ligar()} style={{ minHeight: 44, padding: "0 18px", border: 0, borderRadius: 12, background: "#2b8a5c", color: "#fff", fontWeight: 600, fontSize: 15, cursor: "pointer" }}>{ocupado ? "Ligando…" : "Ligar avisos"}</button>}
  </div>;
}
