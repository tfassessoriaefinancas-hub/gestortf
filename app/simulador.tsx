"use client";
// Simulador de financiamento e refinanciamento de veículo (Gestão TF).
// Vendedor: Simular, Proposta completa e Minhas propostas (com o andamento do Kanban). Nunca vê banco nem retorno.
// Administrador: o mesmo painel + Taxas dos bancos (propostas reais por banco e modalidade que formam as médias) e o retorno de 6%.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PropostaWizard from "./simulador-proposta";
import { mensagemWhatsApp } from "@/lib/simulador-whatsapp";
import FinancialCalculator from "./financial-calculator";
import { definirEscopoSimulador, simFetch } from "./simulador-fetch";
import { bankDisplay } from "@/lib/banks";
import { formatMoney } from "@/lib/money";
import { BANCOS_FINANCIAMENTO, ETAPAS, MODALIDADES, PRAZOS, RETORNO_PERCENT, etapaDaProposta, modalidadeDe, nomeModalidade, retornoPrevisto, simular, simularPrazos, taxaDaProposta, type MediaBanco, type Modalidade, type TaxaReal } from "@/lib/simulador";

type Proposta = { id: number; modalidade: Modalidade; stage: string; status: string; criado: number; atualizado: number; cliente: string; cpf: string; telefone: string; banco?: string; veiculo: string; ano: string; valorVeiculo: number; entrada: number; financiado: number; prazo: number; parcela: number; vendedor: string; retorno?: number };
type Sugestao = { opId: number; modalidade: Modalidade; banco: string; financiado: number; parcela: number; prazo: number; taxa: number; data: string; cliente: string };
type PorModalidade<T> = Record<Modalidade, T>;
type Dados = { vendedor: string; admin?: boolean; taxasMedias: PorModalidade<number | null>; medias?: PorModalidade<MediaBanco[]>; propostas: Proposta[]; taxas?: TaxaReal[]; sugestoes?: Sugestao[] };
type Valores = { modalidade: Modalidade; valorVeiculo: number; entrada: number; credito: number; prazo: number }; // valores em centavos
type Aba = "simular" | "proposta" | "propostas" | "taxas" | "calculadora";

const digits = (v: string) => v.replace(/\D/g, "");
const centsToMoney = (cents: number) => formatMoney(cents / 100);
const moneyFromInput = (v: string) => Number(digits(v) || 0) / 100;
const maskMoney = (v: string) => (digits(v) ? centsToMoney(Number(digits(v).slice(0, 12))) : "");
const pct = (v: number, casas = 2) => `${v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas })}%`;
const dataBr = (v: string | number) => { const d = typeof v === "number" ? new Date(v) : new Date(`${v}T12:00:00`); return Number.isFinite(d.getTime()) ? d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric", timeZone: "America/Fortaleza" }).replace(".", "") : "—"; };
const primeiroNome = (v: string) => (v.trim().split(/\s+/)[0] || "").toLocaleLowerCase("pt-BR").replace(/^./, c => c.toLocaleUpperCase("pt-BR"));

function useCountUp(value: number, ms = 520) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now(), origin = from.current;
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / ms), eased = 1 - Math.pow(1 - t, 3);
      const next = origin + (value - origin) * eased;
      setShown(next); from.current = next;
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, ms]);
  return shown;
}

function BankMark({ banco, size = 38 }: { banco: string; size?: number }) {
  const info = bankDisplay(banco);
  const nome = info?.name || banco;
  if (info?.logo) return <i className={`sm-bank-mark${info.background ? " on-brand" : ""}`} style={{ width: size, height: size, background: info.background || undefined }}><img src={info.logo} alt="" /></i>;
  return <i className="sm-bank-mark is-letter" style={{ width: size, height: size }}>{nome.replace(/^banco\s+/i, "").slice(0, 2).toUpperCase()}</i>;
}
const bankName = (banco: string) => bankDisplay(banco)?.name || banco;

function Money({ value, className }: { value: number; className?: string }) {
  const shown = useCountUp(value);
  return <span className={className}>{formatMoney(shown)}</span>;
}

function Tracker({ stage, status }: { stage: string; status: string }) {
  const etapa = etapaDaProposta(stage, status);
  return <div className={`sm-tracker${etapa.encerrada ? " is-closed" : ""}`} aria-label={`Situação: ${etapa.label}`}>
    {ETAPAS.map((item, i) => <span key={item.id} className={i < etapa.indice ? "done" : i === etapa.indice ? "now" : ""} title={item.label}><i /></span>)}
  </div>;
}

const valorDaOperacao = (v: Valores) => (v.modalidade === "refinanciamento" ? v.credito : Math.max(0, v.valorVeiculo - v.entrada)) / 100;
const fill = (v: number, min: number, max: number) => `${Math.max(0, Math.min(100, ((v - min) / (max - min)) * 100))}%`;

function ModoSwitch({ value, onChange, compact = false }: { value: Modalidade; onChange: (m: Modalidade) => void; compact?: boolean }) {
  return <div className={`sm-mode${compact ? " compact" : ""}`} role="radiogroup" aria-label="Modalidade">
    {MODALIDADES.map(m => <button key={m.id} type="button" role="radio" aria-checked={value === m.id} className={value === m.id ? "is-on" : ""} onClick={() => onChange(m.id)}>
      <b>{m.label}</b>
    </button>)}
  </div>;
}

export default function SimuladorPanel({ admin = false, nome = "", calculadora = false, linkVendedor = false }: { admin?: boolean; nome?: string; calculadora?: boolean; linkVendedor?: boolean }) {
  definirEscopoSimulador(linkVendedor ? "vendedor" : "");
  const [aba, setAba] = useState<Aba>("simular");
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState("");
  const [v, setV] = useState<Valores>({ modalidade: "financiamento", valorVeiculo: 6500000, entrada: 1950000, credito: 2500000, prazo: 48 });
  const [envio, setEnvio] = useState<{ id: number; cliente: string; modalidade: Modalidade; whatsapp?: string } | null>(null);
  const [verBancos, setVerBancos] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const response = await simFetch("/api/simulador", { cache: "no-store" });
      if (response.status === 401) { window.location.assign(`/signin-with-chatgpt?return_to=${encodeURIComponent(window.location.pathname)}`); return; }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível carregar.");
      setDados(data); setErro("");
    } catch (error) { setErro(error instanceof Error ? error.message : "Não foi possível carregar."); }
  }, []);
  useEffect(() => { void carregar(); }, [carregar]);
  // Andamento das propostas atualiza sozinho enquanto a tela está aberta.
  useEffect(() => { const timer = window.setInterval(() => { if (document.visibilityState === "visible") void carregar(); }, 60000); return () => window.clearInterval(timer); }, [carregar]);

  const isAdmin = !linkVendedor && (admin || Boolean(dados?.admin));
  const refin = v.modalidade === "refinanciamento";
  const valor = valorDaOperacao(v);
  const taxa = dados?.taxasMedias?.[v.modalidade] ?? null;
  const linhas = useMemo(() => simularPrazos(taxa, valor), [taxa, valor]);
  const atual = linhas.find(l => l.prazo === v.prazo);
  const porBanco = useMemo(() => isAdmin ? simular(dados?.medias?.[v.modalidade] || [], valor, v.prazo) : [], [isAdmin, dados?.medias, v.modalidade, valor, v.prazo]);
  const abertas = (dados?.propostas || []).filter(p => !etapaDaProposta(p.stage, p.status).encerrada && p.status !== "concluido").length;
  const parcelaAnimada = useCountUp(atual?.parcela || 0);
  const setModalidade = (modalidade: Modalidade) => setV(x => ({ ...x, modalidade, credito: Math.min(x.credito || Math.round(x.valorVeiculo * 0.4), x.valorVeiculo) }));
  const resultadoRef = useRef<HTMLDivElement>(null);
  const [destaque, setDestaque] = useState(false);
  // Simular: leva o vendedor até a parcela (no celular ela fica abaixo dos campos) e destaca o resultado.
  const simularAgora = () => { resultadoRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); setDestaque(true); window.setTimeout(() => setDestaque(false), 900); };
  const irParaProposta = () => { setEnvio(null); setAba("proposta"); window.scrollTo({ top: 0, behavior: "smooth" }); };

  const abas: [Aba, string, string][] = [
    ["simular", "Simular", "Financiamento ou refin"],
    ["proposta", "Proposta completa", "Dados do cliente"],
    ["propostas", isAdmin ? "Propostas recebidas" : "Minhas propostas", abertas ? `${abertas} em andamento` : "Acompanhe o status"],
    ...(isAdmin ? [["taxas", "Taxas dos bancos", `${dados?.taxas?.length || 0} propostas reais`] as [Aba, string, string]] : []),
    ...(calculadora && !isAdmin ? [["calculadora", "Calculadora", "Antecipação e juros"] as [Aba, string, string]] : []),
  ];
  const liberadas = MODALIDADES.filter(m => dados?.taxasMedias?.[m.id]).length;

  return <div className="sm-root">
    <header className="sm-hero">
      <div>
        <small>{isAdmin ? "FINANCIAMENTO E REFINANCIAMENTO DE VEÍCULOS" : `OLÁ, ${(primeiroNome(nome || dados?.vendedor || "")).toLocaleUpperCase("pt-BR")}`}</small>
        <h1>Simulador de Financiamento</h1>
        <p>Simule Financiamento ou Refinanciamento em segundos, envie a proposta completa e acompanhe cada etapa até o pagamento.</p>
      </div>
      <div className="sm-hero-stats">
        <span className="tile-green"><b>{dados ? liberadas : "—"}</b><small>{liberadas === 1 ? "modalidade" : "modalidades"}</small></span>
        <span className="tile-blue"><b>{dados?.propostas.length ?? "—"}</b><small>propostas</small></span>
        <span className="tile-sand"><b>{abertas}</b><small>em andamento</small></span>
      </div>
    </header>

    <nav className="sm-tabs" role="tablist" aria-label="Simulador">
      {abas.map(([id, label, sub], i) => <button key={id} type="button" role="tab" aria-selected={aba === id} className={aba === id ? "is-active" : ""} onClick={() => { setAba(id); if (id === "proposta") setEnvio(null); }}>
        <em>{i + 1}</em><span><b>{label}</b><small>{sub}</small></span>
      </button>)}
    </nav>

    {erro && <p className="sm-alert" role="alert">{erro} <button type="button" onClick={() => void carregar()}>Tentar de novo</button></p>}
    {!dados && !erro && <div className="sm-loading"><i /><i /><i /></div>}

    {dados && aba === "simular" && <>
      <ModoSwitch value={v.modalidade} onChange={setModalidade} />
      <section className="sm-grid sm-sim">
        <div className="sm-card sm-inputs">
          <h2>{refin ? "Dados do refinanciamento" : "Dados do financiamento"}</h2>
          <label className="sm-field">{refin ? "Valor do veículo do cliente" : "Valor do veículo"}
            <input inputMode="numeric" value={centsToMoney(v.valorVeiculo)} onChange={e => { const n = Number(digits(e.target.value).slice(0, 11)); setV(x => ({ ...x, valorVeiculo: n, entrada: Math.min(x.entrada, n), credito: Math.min(x.credito, n) })); }} />
            <input type="range" min={1000000} max={30000000} step={50000} value={Math.min(Math.max(v.valorVeiculo, 1000000), 30000000)} onChange={e => { const n = Number(e.target.value); setV(x => ({ ...x, valorVeiculo: n, entrada: Math.min(x.entrada, n), credito: Math.min(x.credito, n) })); }} style={{ "--fill": fill(v.valorVeiculo, 1000000, 30000000) } as React.CSSProperties} />
          </label>
          {refin ? <>
            <label className="sm-field">Crédito desejado <em>{v.valorVeiculo ? pct((v.credito / v.valorVeiculo) * 100, 0) : "0%"} do veículo</em>
              <input inputMode="numeric" value={centsToMoney(v.credito)} onChange={e => setV(x => ({ ...x, credito: Math.min(Number(digits(e.target.value).slice(0, 11)), x.valorVeiculo) }))} />
              <input type="range" min={0} max={100} step={1} value={v.valorVeiculo ? Math.round((v.credito / v.valorVeiculo) * 100) : 0} onChange={e => setV(x => ({ ...x, credito: Math.round(x.valorVeiculo * Number(e.target.value) / 100) }))} style={{ "--fill": `${v.valorVeiculo ? (v.credito / v.valorVeiculo) * 100 : 0}%` } as React.CSSProperties} />
            </label>
            <div className="sm-chips" aria-label="Crédito rápido">{[30, 40, 50, 60, 70, 80].map(p => <button key={p} type="button" className={v.valorVeiculo && Math.round((v.credito / v.valorVeiculo) * 100) === p ? "is-on" : ""} onClick={() => setV(x => ({ ...x, credito: Math.round(x.valorVeiculo * p / 100) }))}>{p}%</button>)}</div>
          </> : <>
            <label className="sm-field">Entrada <em>{v.valorVeiculo ? pct((v.entrada / v.valorVeiculo) * 100, 0) : "0%"}</em>
              <input inputMode="numeric" value={centsToMoney(v.entrada)} onChange={e => setV(x => ({ ...x, entrada: Math.min(Number(digits(e.target.value).slice(0, 11)), x.valorVeiculo) }))} />
              <input type="range" min={0} max={90} step={1} value={v.valorVeiculo ? Math.round((v.entrada / v.valorVeiculo) * 100) : 0} onChange={e => setV(x => ({ ...x, entrada: Math.round(x.valorVeiculo * Number(e.target.value) / 100) }))} style={{ "--fill": `${v.valorVeiculo ? (v.entrada / v.valorVeiculo) * 100 / 0.9 : 0}%` } as React.CSSProperties} />
            </label>
            <div className="sm-field sm-financiado">Valor financiado<output aria-live="polite">{formatMoney(Math.max(0, v.valorVeiculo - v.entrada) / 100)}</output><small>Valor do veículo menos a entrada</small></div>
            <div className="sm-chips" aria-label="Entrada rápida">{[0, 10, 20, 30, 40, 50].map(p => <button key={p} type="button" className={v.valorVeiculo && Math.round((v.entrada / v.valorVeiculo) * 100) === p ? "is-on" : ""} onClick={() => setV(x => ({ ...x, entrada: Math.round(x.valorVeiculo * p / 100) }))}>{p}%</button>)}</div>
          </>}
          <div className="sm-field">Prazo
            <div className="sm-prazos">{PRAZOS.map(p => <button key={p} type="button" className={v.prazo === p ? "is-on" : ""} onClick={() => setV(x => ({ ...x, prazo: p }))}><b>{p}</b><small>meses</small></button>)}</div>
          </div>
          <button type="button" className="sm-primary sm-simular" onClick={simularAgora}>Simular</button>
        </div>

        <div className={`sm-results${destaque ? " is-flash" : ""}`} ref={resultadoRef}>
          {!linhas.length ? <div className={`sm-empty${!isAdmin && valor > 0 ? " sm-empty-marca" : ""}`}>
            {!isAdmin && valor > 0 ? <>
              <img src="/tf-logo-no-bg.png" alt="TF Assessoria & Finanças" className="sm-marca" />
              <em className="sm-marca-frase">TF Assessoria & Finanças, melhor que banco</em>
              <b>Você já pode enviar a proposta completa</b>
              <small>A TF calcula a parcela na análise.</small>
            </> : <>
              <img src="/tf-emblem.png" alt="" />
              <b>{!(valor > 0) ? (refin ? "Informe o crédito desejado" : "Informe o valor financiado") : `Simulação de ${nomeModalidade(v.modalidade).toLowerCase()} ainda não liberada`}</b>
              <small>{valor > 0 ? `Cadastre propostas reais de ${nomeModalidade(v.modalidade).toLowerCase()} em Taxas dos bancos para liberar a simulação.` : "Ajuste os valores ao lado."}</small>
            </>}
            {isAdmin && valor > 0 ? <button type="button" className="sm-primary" onClick={() => setAba("taxas")}>Cadastrar taxas</button> : valor > 0 && <button type="button" className="sm-primary" onClick={irParaProposta}>Enviar proposta completa</button>}
          </div> : <>
            <div className="sm-card sm-hero-result">
              <small>{refin ? "REFINANCIAMENTO" : "FINANCIAMENTO"} · PARCELA ESTIMADA</small>
              <div className="sm-hero-pay"><span>{v.prazo}x de</span><strong>{formatMoney(parcelaAnimada)}</strong></div>
              <dl>
                <div><dt>{refin ? "Crédito liberado" : "Valor financiado"}</dt><dd>{formatMoney(valor)}</dd></div>
                <div><dt>{refin ? "Veículo em garantia" : "Entrada"}</dt><dd>{refin ? centsToMoney(v.valorVeiculo) : centsToMoney(v.entrada)}</dd></div>
              </dl>
              {isAdmin && <p className="sm-admin-line"><span>Taxa média {taxa ? pct(taxa) : "—"} a.m.</span><span className="sm-retorno">Retorno {RETORNO_PERCENT}% · {formatMoney(retornoPrevisto(valor))}</span></p>}
              <button type="button" className="sm-primary sm-send sm-send-hot" onClick={irParaProposta}>Enviar proposta completa →</button>
            </div>
            <div className="sm-card sm-terms">
              <h2>Compare os prazos</h2>
              <ol>{linhas.map(l => <li key={l.prazo}><button type="button" className={l.prazo === v.prazo ? "is-on" : ""} onClick={() => setV(x => ({ ...x, prazo: l.prazo }))} aria-pressed={l.prazo === v.prazo}>
                <b>{l.prazo}x</b><span>{formatMoney(l.parcela)}</span>
              </button></li>)}</ol>
            </div>
            {isAdmin && porBanco.length > 0 && <div className="sm-card sm-admin-banks">
              <button type="button" className="sm-admin-toggle" onClick={() => setVerBancos(x => !x)} aria-expanded={verBancos}><b>Por banco</b><small>só você vê · {porBanco.length} {porBanco.length === 1 ? "banco forma" : "bancos formam"} a média</small><em>{verBancos ? "Ocultar" : "Ver"}</em></button>
              {verBancos && <ol className="sm-bank-list">{porBanco.map(r => <li key={r.banco} className="sm-bank-row compact">
                <BankMark banco={r.banco} size={34} /><div className="sm-bank-name"><b>{bankName(r.banco)}</b><small>{pct(r.taxa)} a.m. · {r.propostas} {r.propostas === 1 ? "proposta" : "propostas"}</small></div>
                <div className="sm-bank-pay"><small>{v.prazo}x de</small><span className="sm-pay">{formatMoney(r.parcela)}</span></div>
              </li>)}</ol>}
            </div>}
          </>}
        </div>
      </section>
    </>}

    {dados && aba === "proposta" && (envio
      ? <Sucesso envio={envio} onNova={() => { setEnvio(null); setAba("simular"); }} onVer={() => setAba("propostas")} />
      : <PropostaWizard taxasMedias={dados.taxasMedias} valores={v} onValores={setV} admin={isAdmin} propostas={dados.propostas}
        onEnviado={(id, cliente, resumo) => { setEnvio({ id, cliente, modalidade: v.modalidade, whatsapp: isAdmin ? undefined : mensagemWhatsApp(id, resumo, dados?.vendedor || nome, window.location.origin) }); void carregar(); }} onCancelar={() => setAba("simular")} onVerPropostas={() => setAba("propostas")} />)}

    {dados && aba === "propostas" && <Propostas propostas={dados.propostas} admin={isAdmin} onNova={() => setAba("simular")} />}

    {dados && aba === "taxas" && isAdmin && <Taxas dados={dados} onChange={carregar} />}

    {aba === "calculadora" && calculadora && !isAdmin && <section className="sm-calc"><FinancialCalculator tema="simulador" /></section>}
  </div>;
}

function Sucesso({ envio, onNova, onVer }: { envio: { id: number; cliente: string; modalidade: Modalidade; whatsapp?: string }; onNova: () => void; onVer: () => void }) {
  return <section className="sm-card sm-success">
    <div className="sm-check"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24" /><path d="M15 27l7 7 15-16" /></svg></div>
    <h2>Proposta concluída!</h2>
    <p>A proposta de {nomeModalidade(envio.modalidade).toLowerCase()} de <b>{envio.cliente}</b> chegou para a TF em <b>Pré-análise</b>. Você acompanha cada etapa em Minhas propostas.</p>
    {envio.whatsapp && <div className="sm-whats">
      <b>Último passo: avise a TF no WhatsApp</b>
      <small>A mensagem já vai pronta. É só tocar no botão e apertar enviar.</small>
      <a className="sm-whats-btn" href={envio.whatsapp} target="_blank" rel="noopener noreferrer">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" /></svg>
        Enviar aviso no WhatsApp
      </a>
    </div>}
    <div className="sm-actions"><button type="button" className="sm-primary" onClick={onVer}>Acompanhar proposta</button><button type="button" className="sm-soft" onClick={onNova}>Nova simulação</button></div>
  </section>;
}

function Propostas({ propostas, admin, onNova }: { propostas: Proposta[]; admin: boolean; onNova: () => void }) {
  const [filtro, setFiltro] = useState<"todas" | "andamento" | "pagas" | "encerradas">("todas");
  const [busca, setBusca] = useState("");
  const lista = propostas.filter(p => {
    const e = etapaDaProposta(p.stage, p.status);
    if (filtro === "andamento" && (e.encerrada || p.status === "concluido")) return false;
    if (filtro === "pagas" && p.status !== "concluido") return false;
    if (filtro === "encerradas" && !e.encerrada) return false;
    const q = busca.trim().toLowerCase();
    return !q || `${p.cliente} ${p.cpf} ${p.veiculo} ${p.vendedor}`.toLowerCase().includes(q) || digits(p.cpf).includes(digits(q) || "§");
  });
  const contagem = { todas: propostas.length, andamento: propostas.filter(p => { const e = etapaDaProposta(p.stage, p.status); return !e.encerrada && p.status !== "concluido"; }).length, pagas: propostas.filter(p => p.status === "concluido").length, encerradas: propostas.filter(p => etapaDaProposta(p.stage, p.status).encerrada).length };
  return <section className="sm-proposals">
    <div className="sm-toolbar">
      <div className="sm-chips">{(["todas", "andamento", "pagas", "encerradas"] as const).map(id => <button key={id} type="button" className={filtro === id ? "is-on" : ""} onClick={() => setFiltro(id)}>{{ todas: "Todas", andamento: "Em andamento", pagas: "Pagas", encerradas: "Encerradas" }[id]} <em>{contagem[id]}</em></button>)}</div>
      <input className="sm-search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar cliente, CPF ou veículo" />
    </div>
    {!lista.length && <div className="sm-empty sm-card"><img src="/tf-emblem.png" alt="" /><b>{propostas.length ? "Nenhuma proposta neste filtro" : "Nenhuma proposta enviada ainda"}</b><small>Simule e envie a proposta completa do cliente.</small><button type="button" className="sm-primary" onClick={onNova}>Fazer uma simulação</button></div>}
    <div className="sm-proposal-grid">
      {lista.map((p, i) => { const e = etapaDaProposta(p.stage, p.status); return <article key={p.id} className={`sm-card sm-proposal tone-${e.tone}`} style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}>
        <header><span className="sm-initials">{p.cliente.split(/\s+/).slice(0, 2).map(n => n[0]).join("")}</span><div><b>{p.cliente}</b><small><i className={`sm-mod-tag ${modalidadeDe(p.modalidade)}`}>{modalidadeDe(p.modalidade) === "refinanciamento" ? "Refin" : "Financiamento"}</i>{p.veiculo || "Veículo a informar"}{p.ano ? ` · ${p.ano}` : ""}</small></div><em className={`sm-status tone-${e.tone}`}>{e.label}</em></header>
        <Tracker stage={p.stage} status={p.status} />
        <dl>
          <div><dt>{modalidadeDe(p.modalidade) === "refinanciamento" ? "Crédito" : "Financiado"}</dt><dd>{formatMoney(p.financiado)}</dd></div>
          <div><dt>Parcela</dt><dd>{p.parcela ? `${p.prazo}x ${formatMoney(p.parcela)}` : p.prazo ? `${p.prazo}x` : "—"}</dd></div>
          {admin && <div><dt>Banco</dt><dd className="sm-dd-bank">{p.banco ? <><BankMark banco={p.banco} size={18} />{bankName(p.banco)}</> : "A definir"}</dd></div>}
          {admin ? <div><dt>Vendedor</dt><dd>{p.vendedor || "—"}</dd></div> : <div><dt>Enviada em</dt><dd>{dataBr(p.criado)}</dd></div>}
          {admin && <div className="is-retorno"><dt>Retorno {RETORNO_PERCENT}%</dt><dd>{formatMoney(p.retorno || 0)}</dd></div>}
        </dl>
        <footer><small>Atualizada em {dataBr(p.atualizado || p.criado)}</small></footer>
      </article>; })}
    </div>
  </section>;
}

function Taxas({ dados, onChange }: { dados: Dados; onChange: () => Promise<void> }) {
  const [mod, setMod] = useState<Modalidade>("financiamento");
  const vazio = { id: "", modalidade: mod, banco: mod === "refinanciamento" ? "Omni Banco" : BANCOS_FINANCIAMENTO[0], modo: "parcela" as "parcela" | "taxa", taxa: "", financiado: "", parcela: "", prazo: "48", data: new Date().toISOString().slice(0, 10), obs: "", opId: 0 };
  const [f, setF] = useState(vazio);
  const [salvando, setSalvando] = useState(false), [erro, setErro] = useState(""), [aberto, setAberto] = useState<string | null>(null);
  const todas = dados.taxas || [];
  const taxas = todas.filter(t => modalidadeDe(t.modalidade) === mod);
  const medias = dados.medias?.[mod] || [];
  const geral = dados.taxasMedias?.[mod] ?? null;
  const sugestoes = (dados.sugestoes || []).filter(s => modalidadeDe(s.modalidade) === mod);
  const trocar = (m: Modalidade) => { setMod(m); setAberto(null); setF(x => ({ ...x, id: "", modalidade: m, banco: m === "refinanciamento" ? "Omni Banco" : BANCOS_FINANCIAMENTO[0] })); };
  const calculada = f.modo === "taxa" ? Number(f.taxa.replace(",", ".")) || 0 : taxaDaProposta(moneyFromInput(f.financiado), moneyFromInput(f.parcela), Number(f.prazo)) || 0;
  const opcoes = Array.from(new Set([...BANCOS_FINANCIAMENTO, ...todas.map(t => t.banco)]));
  const enviar = async (taxa: Record<string, unknown>) => {
    const response = await simFetch("/api/simulador", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ acao: "salvarTaxa", taxa }) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Não foi possível salvar.");
  };
  const salvar = async (e: React.FormEvent) => {
    e.preventDefault(); if (salvando) return; setErro(""); setSalvando(true);
    try {
      await enviar({ id: f.id || undefined, modalidade: f.modalidade, banco: f.banco, taxa: f.modo === "taxa" ? f.taxa : "", financiado: moneyFromInput(f.financiado), parcela: moneyFromInput(f.parcela), prazo: f.prazo, data: f.data, obs: f.obs, opId: f.opId || null });
      setF({ ...vazio, modalidade: f.modalidade, banco: f.banco }); await onChange();
    } catch (error) { setErro(error instanceof Error ? error.message : "Não foi possível salvar."); }
    finally { setSalvando(false); }
  };
  const excluir = async (t: TaxaReal) => {
    if (!window.confirm(`Excluir a proposta de ${pct(t.taxa)} do ${bankName(t.banco)}? A média do banco é recalculada.`)) return;
    await simFetch("/api/simulador", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ acao: "excluirTaxa", id: t.id }) });
    await onChange();
  };
  const usarSugestao = async (s: Sugestao) => { try { await enviar({ modalidade: s.modalidade, banco: s.banco, financiado: s.financiado, parcela: s.parcela, prazo: s.prazo, data: s.data, obs: `Operação real${s.cliente ? ` · ${s.cliente}` : ""}`, opId: s.opId }); await onChange(); } catch (error) { alert(error instanceof Error ? error.message : "Não foi possível adicionar."); } };

  return <>
  <ModoSwitch value={mod} onChange={trocar} />
  <section className="sm-grid sm-rates">
    <form className="sm-card sm-rate-form" onSubmit={salvar}>
      <h2>{f.id ? "Editar proposta real" : `Cadastrar proposta de ${nomeModalidade(f.modalidade).toLowerCase()}`}</h2>
      <p>Cada proposta real entra na média. O vendedor vê só a parcela simulada: nunca o banco nem o retorno.</p>
      <label className="sm-field">Banco<select value={f.banco} onChange={e => setF(x => ({ ...x, banco: e.target.value }))}>{opcoes.map(b => <option key={b} value={b}>{bankName(b)}</option>)}</select></label>
      <div className="sm-toggle wide"><button type="button" className={f.modo === "parcela" ? "is-on" : ""} onClick={() => setF(x => ({ ...x, modo: "parcela" }))}>Calcular pela parcela</button><button type="button" className={f.modo === "taxa" ? "is-on" : ""} onClick={() => setF(x => ({ ...x, modo: "taxa" }))}>Já sei a taxa</button></div>
      {f.modo === "parcela" ? <div className="sm-row">
        <label className="sm-field">Valor financiado<input required inputMode="numeric" value={f.financiado} onChange={e => setF(x => ({ ...x, financiado: maskMoney(e.target.value) }))} placeholder="R$ 0,00" /></label>
        <label className="sm-field">Parcela<input required inputMode="numeric" value={f.parcela} onChange={e => setF(x => ({ ...x, parcela: maskMoney(e.target.value) }))} placeholder="R$ 0,00" /></label>
      </div> : <label className="sm-field">Taxa ao mês (%)<input required inputMode="decimal" value={f.taxa} onChange={e => setF(x => ({ ...x, taxa: e.target.value.replace(/[^\d,.]/g, "").slice(0, 7) }))} placeholder="Ex.: 1,89" /></label>}
      <div className="sm-row">
        <label className="sm-field">Prazo<select value={f.prazo} onChange={e => setF(x => ({ ...x, prazo: e.target.value }))}>{[12, 18, 24, 30, 36, 42, 48, 54, 60, 72].map(p => <option key={p} value={p}>{p} meses</option>)}</select></label>
        <label className="sm-field">Data<input type="date" value={f.data} onChange={e => setF(x => ({ ...x, data: e.target.value }))} /></label>
      </div>
      <label className="sm-field">Observação<input value={f.obs} onChange={e => setF(x => ({ ...x, obs: e.target.value }))} placeholder="Ex.: Onix 2020, cliente score 700" /></label>
      <div className="sm-rate-preview tile-green"><small>Taxa desta proposta</small><b>{calculada ? `${pct(calculada)} a.m.` : "—"}</b></div>
      {erro && <p className="sm-alert" role="alert">{erro}</p>}
      <div className="sm-actions">{f.id && <button type="button" className="sm-soft" onClick={() => setF(vazio)}>Cancelar</button>}<button className="sm-primary" disabled={salvando}>{salvando ? "Salvando…" : f.id ? "Salvar alteração" : "Adicionar à média"}</button></div>
    </form>

    <div className="sm-rate-side">
      <div className="sm-card sm-geral tile-green"><span><small>TAXA QUE O VENDEDOR USA · {nomeModalidade(mod).toUpperCase()}</small><b>{geral ? `${pct(geral)} a.m.` : "Ainda sem taxa"}</b></span><small>Média das {taxas.length} {taxas.length === 1 ? "proposta real" : "propostas reais"} de {medias.length} {medias.length === 1 ? "banco" : "bancos"}. O vendedor não vê de qual banco vem.</small></div>
      <h2>Média por banco</h2>
      {!medias.length && <div className="sm-empty sm-card"><b>Nenhuma taxa de {nomeModalidade(mod).toLowerCase()} cadastrada</b><small>Cadastre ao lado ou use as sugestões das suas operações abaixo.</small></div>}
      <div className="sm-avg-grid">{medias.map((m, i) => { const itens = taxas.filter(t => t.banco === m.banco); const open = aberto === m.banco; return <article key={m.banco} className={`sm-card sm-avg tile-${["green", "blue", "lilac", "sand"][i % 4]}${open ? " is-open" : ""}`}>
        <button type="button" className="sm-avg-head" onClick={() => setAberto(open ? null : m.banco)} aria-expanded={open}>
          <BankMark banco={m.banco} size={40} />
          <span><b>{bankName(m.banco)}</b><small>{m.propostas} {m.propostas === 1 ? "proposta" : "propostas"} · de {pct(m.menor)} a {pct(m.maior)}</small></span>
          <strong>{pct(m.taxa)}<small>a.m.</small></strong>
        </button>
        {open && <ul className="sm-avg-items">{itens.map(t => <li key={t.id}><span><b>{pct(t.taxa)}</b><small>{dataBr(t.data)}{t.prazo ? ` · ${t.prazo}x` : ""}{t.parcela ? ` · ${formatMoney(t.parcela)}` : ""}{t.obs ? ` · ${t.obs}` : ""}</small></span>
          <button type="button" onClick={() => setF({ id: t.id, modalidade: modalidadeDe(t.modalidade), banco: t.banco, modo: t.parcela && t.financiado ? "parcela" : "taxa", taxa: String(t.taxa).replace(".", ","), financiado: t.financiado ? formatMoney(t.financiado) : "", parcela: t.parcela ? formatMoney(t.parcela) : "", prazo: String(t.prazo || 48), data: t.data, obs: t.obs, opId: t.opId || 0 })}>Editar</button>
          <button type="button" className="danger" onClick={() => void excluir(t)}>Excluir</button></li>)}</ul>}
      </article>; })}</div>

      {Boolean(sugestoes.length) && <div className="sm-suggest">
        <h3>Sugestões das suas operações</h3>
        <p>{mod === "refinanciamento" ? "Refinanciamentos de veículo (crédito com garantia)" : "Financiamentos"} já cadastrados no Gestão TF. A taxa sai da parcela, do prazo e do valor.</p>
        <ul>{sugestoes.slice(0, 12).map(s => <li key={s.opId}><BankMark banco={s.banco} size={28} /><span><b>{bankName(s.banco)} · {pct(s.taxa)} a.m.</b><small>{s.cliente} · {formatMoney(s.financiado)} em {s.prazo}x de {formatMoney(s.parcela)} · {dataBr(s.data)}</small></span><button type="button" className="sm-soft" onClick={() => void usarSugestao(s)}>Usar</button></li>)}</ul>
      </div>}
    </div>
  </section>
  </>;
}
