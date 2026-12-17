"use client";
// Simulador multibanco de financiamento de veículo (Gestão TF).
// Vendedor: Simular, Proposta completa e Minhas propostas (com o andamento do Kanban).
// Administrador: o mesmo painel + Taxas dos bancos (propostas reais que formam as médias) e o retorno de 6%.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { bankDisplay } from "@/lib/banks";
import { formatMoney } from "@/lib/money";
import { BANCOS_FINANCIAMENTO, ETAPAS, PRAZOS, RETORNO_PERCENT, etapaDaProposta, retornoPrevisto, simular, taxaDaProposta, type MediaBanco, type TaxaReal } from "@/lib/simulador";

type Proposta = { id: number; stage: string; status: string; criado: number; atualizado: number; cliente: string; cpf: string; telefone: string; banco: string; veiculo: string; ano: string; valorVeiculo: number; entrada: number; financiado: number; prazo: number; parcela: number; vendedor: string; retorno?: number };
type Sugestao = { opId: number; banco: string; financiado: number; parcela: number; prazo: number; taxa: number; data: string; cliente: string };
type Dados = { vendedor: string; admin?: boolean; medias: MediaBanco[]; propostas: Proposta[]; taxas?: TaxaReal[]; sugestoes?: Sugestao[] };
type Aba = "simular" | "proposta" | "propostas" | "taxas";

const digits = (v: string) => v.replace(/\D/g, "");
const centsToMoney = (cents: number) => formatMoney(cents / 100);
const moneyFromInput = (v: string) => Number(digits(v) || 0) / 100;
const maskMoney = (v: string) => (digits(v) ? centsToMoney(Number(digits(v).slice(0, 12))) : "");
const maskCpf = (v: string) => digits(v).slice(0, 11).replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
const maskPhone = (v: string) => { const d = digits(v).slice(0, 11); if (d.length <= 2) return d; if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`; if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`; return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`; };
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

export default function SimuladorPanel({ admin = false, nome = "" }: { admin?: boolean; nome?: string }) {
  const [aba, setAba] = useState<Aba>("simular");
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState("");
  const [valorVeiculo, setValorVeiculo] = useState(6500000);
  const [entrada, setEntrada] = useState(1950000);
  const [prazo, setPrazo] = useState<number>(48);
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [envio, setEnvio] = useState<{ id: number; cliente: string } | null>(null);

  const carregar = useCallback(async () => {
    try {
      const response = await fetch("/api/simulador", { cache: "no-store" });
      if (response.status === 401) { window.location.assign(`/signin-with-chatgpt?return_to=${encodeURIComponent(window.location.pathname)}`); return; }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível carregar.");
      setDados(data); setErro("");
    } catch (error) { setErro(error instanceof Error ? error.message : "Não foi possível carregar."); }
  }, []);
  useEffect(() => { void carregar(); }, [carregar]);
  // Andamento das propostas atualiza sozinho enquanto a tela está aberta.
  useEffect(() => { const timer = window.setInterval(() => { if (document.visibilityState === "visible") void carregar(); }, 60000); return () => window.clearInterval(timer); }, [carregar]);

  const financiado = Math.max(0, valorVeiculo - entrada) / 100;
  const resultados = useMemo(() => simular(dados?.medias || [], financiado, prazo), [dados?.medias, financiado, prazo]);
  const isAdmin = admin || Boolean(dados?.admin);
  const abertas = (dados?.propostas || []).filter(p => !etapaDaProposta(p.stage, p.status).encerrada && p.status !== "concluido").length;

  const irParaProposta = (bancos: string[]) => { setSelecionados(bancos); setEnvio(null); setAba("proposta"); window.scrollTo({ top: 0, behavior: "smooth" }); };

  const abas: [Aba, string, string][] = [
    ["simular", "Simular", "Compare os bancos"],
    ["proposta", "Proposta completa", "Dados do cliente"],
    ["propostas", isAdmin ? "Propostas recebidas" : "Minhas propostas", abertas ? `${abertas} em andamento` : "Acompanhe o status"],
    ...(isAdmin ? [["taxas", "Taxas dos bancos", `${dados?.taxas?.length || 0} propostas reais`] as [Aba, string, string]] : []),
  ];

  return <div className="sm-root">
    <header className="sm-hero">
      <div>
        <small>{isAdmin ? "FINANCIAMENTO DE VEÍCULOS · MULTIBANCO" : `OLÁ, ${(primeiroNome(nome || dados?.vendedor || "")).toLocaleUpperCase("pt-BR")}`}</small>
        <h1>Simulador de financiamento</h1>
        <p>Compare {dados?.medias.length || "os"} bancos em segundos, envie a proposta completa e acompanhe cada etapa até o pagamento.</p>
      </div>
      <div className="sm-hero-stats">
        <span className="tile-green"><b>{dados?.medias.length ?? "—"}</b><small>bancos ativos</small></span>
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

    {dados && aba === "simular" && <section className="sm-grid sm-sim">
      <div className="sm-card sm-inputs">
        <h2>Dados da simulação</h2>
        <label className="sm-field">Valor do veículo
          <input inputMode="numeric" value={centsToMoney(valorVeiculo)} onChange={e => { const v = Number(digits(e.target.value).slice(0, 11)); setValorVeiculo(v); if (entrada > v) setEntrada(v); }} />
          <input type="range" min={1000000} max={30000000} step={50000} value={Math.min(Math.max(valorVeiculo, 1000000), 30000000)} onChange={e => { const v = Number(e.target.value); setValorVeiculo(v); if (entrada > v) setEntrada(Math.round(v * 0.3)); }} style={{ "--fill": `${((Math.min(Math.max(valorVeiculo, 1000000), 30000000) - 1000000) / 29000000) * 100}%` } as React.CSSProperties} />
        </label>
        <label className="sm-field">Entrada <em>{valorVeiculo ? pct((entrada / valorVeiculo) * 100, 0) : "0%"}</em>
          <input inputMode="numeric" value={centsToMoney(entrada)} onChange={e => setEntrada(Math.min(Number(digits(e.target.value).slice(0, 11)), valorVeiculo))} />
          <input type="range" min={0} max={90} step={1} value={valorVeiculo ? Math.round((entrada / valorVeiculo) * 100) : 0} onChange={e => setEntrada(Math.round(valorVeiculo * Number(e.target.value) / 100))} style={{ "--fill": `${valorVeiculo ? (entrada / valorVeiculo) * 100 / 0.9 : 0}%` } as React.CSSProperties} />
        </label>
        <div className="sm-chips" aria-label="Entrada rápida">{[0, 10, 20, 30, 40, 50].map(p => <button key={p} type="button" className={valorVeiculo && Math.round((entrada / valorVeiculo) * 100) === p ? "is-on" : ""} onClick={() => setEntrada(Math.round(valorVeiculo * p / 100))}>{p}%</button>)}</div>
        <div className="sm-field">Prazo
          <div className="sm-prazos">{PRAZOS.map(p => <button key={p} type="button" className={prazo === p ? "is-on" : ""} onClick={() => setPrazo(p)}><b>{p}</b><small>meses</small></button>)}</div>
        </div>
        <div className="sm-financed tile-green">
          <small>Valor financiado</small>
          <Money value={financiado} className="sm-big" />
          <span>{prazo}x · entrada de {centsToMoney(entrada)}</span>
        </div>
      </div>

      <div className="sm-results">
        <header><div><h2>Bancos para este cliente</h2><p>Parcelas estimadas pela média das taxas das propostas reais. Sujeito à análise de crédito.</p></div>
          {resultados.length > 1 && <button type="button" className="sm-ghost" onClick={() => irParaProposta(resultados.map(r => r.banco))}>Enviar para todos</button>}</header>
        {!resultados.length && <div className="sm-empty">
          <img src="/tf-emblem.png" alt="" />
          <b>{(dados.medias.length ? "Informe o valor financiado" : "Nenhum banco com taxa cadastrada ainda")}</b>
          <small>{isAdmin ? "Cadastre as propostas reais em Taxas dos bancos para liberar a comparação." : "Assim que a TF liberar as taxas, os bancos aparecem aqui."}</small>
          {isAdmin && !dados.medias.length && <button type="button" className="sm-primary" onClick={() => setAba("taxas")}>Cadastrar taxas</button>}
        </div>}
        <ol className="sm-bank-list">
          {resultados.map((r, i) => <li key={r.banco} className={`sm-bank-row${i === 0 ? " is-best" : ""}`} style={{ animationDelay: `${i * 60}ms` }}>
            <BankMark banco={r.banco} size={44} />
            <div className="sm-bank-name"><b>{bankName(r.banco)}</b><small>{pct(r.taxa)} a.m. · total {formatMoney(r.total)}</small>{i === 0 && <em className="sm-badge">Menor parcela</em>}</div>
            <div className="sm-bank-pay"><small>{prazo}x de</small><Money value={r.parcela} className="sm-pay" />{isAdmin && <span className="sm-retorno" title="Só você vê">Retorno {RETORNO_PERCENT}% · {formatMoney(retornoPrevisto(financiado))}</span>}</div>
            <button type="button" className={i === 0 ? "sm-primary" : "sm-soft"} onClick={() => irParaProposta([r.banco, ...resultados.filter(x => x.banco !== r.banco).map(x => x.banco)].slice(0, 1))}>Enviar proposta</button>
          </li>)}
        </ol>
      </div>
    </section>}

    {dados && aba === "proposta" && (envio
      ? <Sucesso envio={envio} onNova={() => { setEnvio(null); setAba("simular"); }} onVer={() => setAba("propostas")} />
      : <PropostaForm medias={dados.medias} valorVeiculo={valorVeiculo} entrada={entrada} prazo={prazo} selecionados={selecionados}
        onValores={(v, e, p) => { setValorVeiculo(v); setEntrada(e); setPrazo(p); }} onEnviado={(id, cliente) => { setEnvio({ id, cliente }); void carregar(); }} admin={isAdmin} />)}

    {dados && aba === "propostas" && <Propostas propostas={dados.propostas} admin={isAdmin} onNova={() => setAba("simular")} />}

    {dados && aba === "taxas" && isAdmin && <Taxas dados={dados} onChange={carregar} />}
  </div>;
}

function Sucesso({ envio, onNova, onVer }: { envio: { id: number; cliente: string }; onNova: () => void; onVer: () => void }) {
  return <section className="sm-card sm-success">
    <div className="sm-check"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24" /><path d="M15 27l7 7 15-16" /></svg></div>
    <h2>Proposta enviada!</h2>
    <p>A proposta de <b>{envio.cliente}</b> chegou para a TF em <b>Pré-análise</b>. Você acompanha cada etapa em Minhas propostas.</p>
    <div className="sm-actions"><button type="button" className="sm-primary" onClick={onVer}>Acompanhar proposta</button><button type="button" className="sm-soft" onClick={onNova}>Nova simulação</button></div>
  </section>;
}

function PropostaForm({ medias, valorVeiculo, entrada, prazo, selecionados, onValores, onEnviado, admin }: { medias: MediaBanco[]; valorVeiculo: number; entrada: number; prazo: number; selecionados: string[]; onValores: (v: number, e: number, p: number) => void; onEnviado: (id: number, cliente: string) => void; admin: boolean }) {
  const [f, setF] = useState({ nome: "", cpf: "", nascimento: "", telefone: "", email: "", renda: "", profissao: "", cidade: "", cnh: true, veiculo: "", ano: "", placa: "", zeroKm: false, obs: "" });
  const [bancos, setBancos] = useState<string[]>(selecionados.length ? selecionados : medias.slice(0, 1).map(m => m.banco));
  const [enviando, setEnviando] = useState(false), [erro, setErro] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF(x => ({ ...x, [k]: e.target.value }));
  const financiado = Math.max(0, valorVeiculo - entrada) / 100;
  const estimativas = simular(medias.filter(m => bancos.includes(m.banco)), financiado, prazo);
  const principal = estimativas.find(e => e.banco === bancos[0]) || estimativas[0];
  const toggleBanco = (b: string) => setBancos(list => list.includes(b) ? list.filter(x => x !== b) : [...list, b]);
  const passos = [f.nome.trim().split(/\s+/).length >= 2 && digits(f.cpf).length === 11 && digits(f.telefone).length >= 10, Boolean(f.veiculo.trim()), financiado > 0];

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault(); if (enviando) return;
    setErro(""); setEnviando(true);
    try {
      const response = await fetch("/api/simulador", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ acao: "proposta", proposta: { ...f, renda: moneyFromInput(f.renda), valorVeiculo: valorVeiculo / 100, entrada: entrada / 100, prazo, bancos } }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Não foi possível enviar.");
      onEnviado(data.id, primeiroNome(f.nome));
    } catch (error) { setErro(error instanceof Error ? error.message : "Não foi possível enviar."); }
    finally { setEnviando(false); }
  };

  return <form className="sm-grid sm-form" onSubmit={enviar}>
    <div className="sm-form-main">
      <fieldset className="sm-card tile-edge-blue">
        <legend><em className={passos[0] ? "ok" : ""}>1</em>Cliente</legend>
        <div className="sm-row">
          <label className="sm-field wide">Nome completo<input required value={f.nome} onChange={set("nome")} placeholder="Como está no documento" autoComplete="off" /></label>
          <label className="sm-field">CPF<input required inputMode="numeric" value={f.cpf} onChange={e => setF(x => ({ ...x, cpf: maskCpf(e.target.value) }))} placeholder="000.000.000-00" /></label>
          <label className="sm-field">Nascimento<input type="date" value={f.nascimento} onChange={set("nascimento")} /></label>
          <label className="sm-field">Telefone / WhatsApp<input required inputMode="tel" value={f.telefone} onChange={e => setF(x => ({ ...x, telefone: maskPhone(e.target.value) }))} placeholder="(88) 90000-0000" /></label>
          <label className="sm-field">E-mail<input type="email" value={f.email} onChange={set("email")} placeholder="opcional" /></label>
          <label className="sm-field">Renda mensal<input inputMode="numeric" value={f.renda} onChange={e => setF(x => ({ ...x, renda: maskMoney(e.target.value) }))} placeholder="R$ 0,00" /></label>
          <label className="sm-field">Profissão<input value={f.profissao} onChange={set("profissao")} /></label>
          <label className="sm-field">Cidade<input value={f.cidade} onChange={set("cidade")} /></label>
          <div className="sm-field">Possui CNH?<div className="sm-toggle"><button type="button" className={f.cnh ? "is-on" : ""} onClick={() => setF(x => ({ ...x, cnh: true }))}>Sim</button><button type="button" className={!f.cnh ? "is-on" : ""} onClick={() => setF(x => ({ ...x, cnh: false }))}>Não</button></div></div>
        </div>
      </fieldset>
      <fieldset className="sm-card tile-edge-lilac">
        <legend><em className={passos[1] ? "ok" : ""}>2</em>Veículo</legend>
        <div className="sm-row">
          <label className="sm-field wide">Marca e modelo<input required value={f.veiculo} onChange={set("veiculo")} placeholder="Ex.: Fiat Strada Freedom 1.3" /></label>
          <label className="sm-field">Ano<input inputMode="numeric" value={f.ano} onChange={e => setF(x => ({ ...x, ano: e.target.value.replace(/[^\d/]/g, "").slice(0, 9) }))} placeholder="2022/2023" /></label>
          <label className="sm-field">Placa<input value={f.placa} onChange={e => setF(x => ({ ...x, placa: e.target.value.toUpperCase().slice(0, 8) }))} placeholder="opcional" /></label>
          <div className="sm-field">Condição<div className="sm-toggle"><button type="button" className={!f.zeroKm ? "is-on" : ""} onClick={() => setF(x => ({ ...x, zeroKm: false }))}>Seminovo</button><button type="button" className={f.zeroKm ? "is-on" : ""} onClick={() => setF(x => ({ ...x, zeroKm: true }))}>0 km</button></div></div>
        </div>
      </fieldset>
      <fieldset className="sm-card tile-edge-green">
        <legend><em className={passos[2] ? "ok" : ""}>3</em>Financiamento</legend>
        <div className="sm-row">
          <label className="sm-field">Valor do veículo<input required inputMode="numeric" value={centsToMoney(valorVeiculo)} onChange={e => { const v = Number(digits(e.target.value).slice(0, 11)); onValores(v, Math.min(entrada, v), prazo); }} /></label>
          <label className="sm-field">Entrada<input inputMode="numeric" value={centsToMoney(entrada)} onChange={e => onValores(valorVeiculo, Math.min(Number(digits(e.target.value).slice(0, 11)), valorVeiculo), prazo)} /></label>
          <div className="sm-field wide">Prazo<div className="sm-prazos compact">{PRAZOS.map(p => <button key={p} type="button" className={prazo === p ? "is-on" : ""} onClick={() => onValores(valorVeiculo, entrada, p)}><b>{p}x</b></button>)}</div></div>
        </div>
        <div className="sm-field">Bancos para enviar <small className="sm-hint">o primeiro marcado é o preferido</small>
          <div className="sm-bank-picks">{medias.map(m => { const on = bancos.includes(m.banco); return <button key={m.banco} type="button" className={on ? "is-on" : ""} onClick={() => toggleBanco(m.banco)} aria-pressed={on}><BankMark banco={m.banco} size={26} /><span>{bankName(m.banco)}</span>{on && <em>{bancos.indexOf(m.banco) + 1}</em>}</button>; })}
            {!medias.length && <small className="sm-hint">Nenhum banco com taxa cadastrada. A TF escolhe o melhor banco na análise.</small>}</div>
        </div>
        <label className="sm-field">Observações<textarea rows={3} value={f.obs} onChange={set("obs")} placeholder="Ex.: cliente tem restrição antiga, prefere parcela até R$ 1.200, troca na entrada..." /></label>
      </fieldset>
    </div>
    <aside className="sm-card sm-summary">
      <small>RESUMO DA PROPOSTA</small>
      <div className="sm-summary-bank">{principal ? <><BankMark banco={principal.banco} size={48} /><span><b>{bankName(principal.banco)}</b><small>{pct(principal.taxa)} a.m. estimada</small></span></> : <span><b>Melhor banco</b><small>a TF escolhe na análise</small></span>}</div>
      <dl>
        <div><dt>Veículo</dt><dd>{centsToMoney(valorVeiculo)}</dd></div>
        <div><dt>Entrada</dt><dd>{centsToMoney(entrada)}</dd></div>
        <div><dt>Financiado</dt><dd>{formatMoney(financiado)}</dd></div>
        <div className="is-strong"><dt>Parcela estimada</dt><dd>{principal ? <>{prazo}x <Money value={principal.parcela} /></> : `${prazo}x`}</dd></div>
        {admin && <div className="is-retorno"><dt>Retorno {RETORNO_PERCENT}%</dt><dd>{formatMoney(retornoPrevisto(financiado))}</dd></div>}
      </dl>
      <ol className="sm-steps">{["Cliente", "Veículo", "Financiamento"].map((s, i) => <li key={s} className={passos[i] ? "ok" : ""}><i />{s}</li>)}</ol>
      {erro && <p className="sm-alert" role="alert">{erro}</p>}
      <button className="sm-primary sm-send" disabled={enviando}>{enviando ? "Enviando…" : "Enviar proposta para a TF"}</button>
      <small className="sm-hint">Valores estimados. A aprovação, a taxa final e a parcela dependem da análise do banco.</small>
    </aside>
  </form>;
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
    {!lista.length && <div className="sm-empty sm-card"><img src="/tf-emblem.png" alt="" /><b>{propostas.length ? "Nenhuma proposta neste filtro" : "Nenhuma proposta enviada ainda"}</b><small>Simule, escolha o banco e envie a proposta completa do cliente.</small><button type="button" className="sm-primary" onClick={onNova}>Fazer uma simulação</button></div>}
    <div className="sm-proposal-grid">
      {lista.map((p, i) => { const e = etapaDaProposta(p.stage, p.status); return <article key={p.id} className={`sm-card sm-proposal tone-${e.tone}`} style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}>
        <header><span className="sm-initials">{p.cliente.split(/\s+/).slice(0, 2).map(n => n[0]).join("")}</span><div><b>{p.cliente}</b><small>{p.veiculo || "Veículo a informar"}{p.ano ? ` · ${p.ano}` : ""}</small></div><em className={`sm-status tone-${e.tone}`}>{e.label}</em></header>
        <Tracker stage={p.stage} status={p.status} />
        <dl>
          <div><dt>Financiado</dt><dd>{formatMoney(p.financiado)}</dd></div>
          <div><dt>Parcela</dt><dd>{p.parcela ? `${p.prazo}x ${formatMoney(p.parcela)}` : p.prazo ? `${p.prazo}x` : "—"}</dd></div>
          <div><dt>Banco</dt><dd className="sm-dd-bank">{p.banco ? <><BankMark banco={p.banco} size={18} />{bankName(p.banco)}</> : "A definir"}</dd></div>
          {admin ? <div><dt>Vendedor</dt><dd>{p.vendedor || "—"}</dd></div> : <div><dt>Enviada em</dt><dd>{dataBr(p.criado)}</dd></div>}
          {admin && <div className="is-retorno"><dt>Retorno {RETORNO_PERCENT}%</dt><dd>{formatMoney(p.retorno || 0)}</dd></div>}
        </dl>
        <footer><small>Atualizada em {dataBr(p.atualizado || p.criado)}</small></footer>
      </article>; })}
    </div>
  </section>;
}

function Taxas({ dados, onChange }: { dados: Dados; onChange: () => Promise<void> }) {
  const vazio = { id: "", banco: BANCOS_FINANCIAMENTO[0], modo: "parcela" as "parcela" | "taxa", taxa: "", financiado: "", parcela: "", prazo: "48", data: new Date().toISOString().slice(0, 10), obs: "", opId: 0 };
  const [f, setF] = useState(vazio);
  const [salvando, setSalvando] = useState(false), [erro, setErro] = useState(""), [aberto, setAberto] = useState<string | null>(null);
  const taxas = dados.taxas || [];
  const calculada = f.modo === "taxa" ? Number(f.taxa.replace(",", ".")) || 0 : taxaDaProposta(moneyFromInput(f.financiado), moneyFromInput(f.parcela), Number(f.prazo)) || 0;
  const opcoes = Array.from(new Set([...BANCOS_FINANCIAMENTO, ...taxas.map(t => t.banco)]));
  const enviar = async (taxa: Record<string, unknown>) => {
    const response = await fetch("/api/simulador", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ acao: "salvarTaxa", taxa }) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Não foi possível salvar.");
  };
  const salvar = async (e: React.FormEvent) => {
    e.preventDefault(); if (salvando) return; setErro(""); setSalvando(true);
    try {
      await enviar({ id: f.id || undefined, banco: f.banco, taxa: f.modo === "taxa" ? f.taxa : "", financiado: moneyFromInput(f.financiado), parcela: moneyFromInput(f.parcela), prazo: f.prazo, data: f.data, obs: f.obs, opId: f.opId || null });
      setF({ ...vazio, banco: f.banco }); await onChange();
    } catch (error) { setErro(error instanceof Error ? error.message : "Não foi possível salvar."); }
    finally { setSalvando(false); }
  };
  const excluir = async (t: TaxaReal) => {
    if (!window.confirm(`Excluir a proposta de ${pct(t.taxa)} do ${bankName(t.banco)}? A média do banco é recalculada.`)) return;
    await fetch("/api/simulador", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ acao: "excluirTaxa", id: t.id }) });
    await onChange();
  };
  const usarSugestao = async (s: Sugestao) => { try { await enviar({ banco: s.banco, financiado: s.financiado, parcela: s.parcela, prazo: s.prazo, data: s.data, obs: `Operação real${s.cliente ? ` · ${s.cliente}` : ""}`, opId: s.opId }); await onChange(); } catch (error) { alert(error instanceof Error ? error.message : "Não foi possível adicionar."); } };

  return <section className="sm-grid sm-rates">
    <form className="sm-card sm-rate-form" onSubmit={salvar}>
      <h2>{f.id ? "Editar proposta real" : "Cadastrar proposta real"}</h2>
      <p>Cada proposta aprovada entra na média do banco. O vendedor vê só a parcela, nunca o retorno.</p>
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
      <h2>Média por banco</h2>
      {!dados.medias.length && <div className="sm-empty sm-card"><b>Nenhuma taxa cadastrada</b><small>Cadastre ao lado ou use as sugestões das suas operações abaixo.</small></div>}
      <div className="sm-avg-grid">{dados.medias.map((m, i) => { const itens = taxas.filter(t => t.banco === m.banco); const open = aberto === m.banco; return <article key={m.banco} className={`sm-card sm-avg tile-${["green", "blue", "lilac", "sand"][i % 4]}${open ? " is-open" : ""}`}>
        <button type="button" className="sm-avg-head" onClick={() => setAberto(open ? null : m.banco)} aria-expanded={open}>
          <BankMark banco={m.banco} size={40} />
          <span><b>{bankName(m.banco)}</b><small>{m.propostas} {m.propostas === 1 ? "proposta" : "propostas"} · de {pct(m.menor)} a {pct(m.maior)}</small></span>
          <strong>{pct(m.taxa)}<small>a.m.</small></strong>
        </button>
        {open && <ul className="sm-avg-items">{itens.map(t => <li key={t.id}><span><b>{pct(t.taxa)}</b><small>{dataBr(t.data)}{t.prazo ? ` · ${t.prazo}x` : ""}{t.parcela ? ` · ${formatMoney(t.parcela)}` : ""}{t.obs ? ` · ${t.obs}` : ""}</small></span>
          <button type="button" onClick={() => setF({ id: t.id, banco: t.banco, modo: t.parcela && t.financiado ? "parcela" : "taxa", taxa: String(t.taxa).replace(".", ","), financiado: t.financiado ? formatMoney(t.financiado) : "", parcela: t.parcela ? formatMoney(t.parcela) : "", prazo: String(t.prazo || 48), data: t.data, obs: t.obs, opId: t.opId || 0 })}>Editar</button>
          <button type="button" className="danger" onClick={() => void excluir(t)}>Excluir</button></li>)}</ul>}
      </article>; })}</div>

      {Boolean(dados.sugestoes?.length) && <div className="sm-suggest">
        <h3>Sugestões das suas operações</h3>
        <p>Financiamentos já cadastrados no Gestão TF. A taxa sai da parcela, do prazo e do valor financiado.</p>
        <ul>{dados.sugestoes!.slice(0, 12).map(s => <li key={s.opId}><BankMark banco={s.banco} size={28} /><span><b>{bankName(s.banco)} · {pct(s.taxa)} a.m.</b><small>{s.cliente} · {formatMoney(s.financiado)} em {s.prazo}x de {formatMoney(s.parcela)} · {dataBr(s.data)}</small></span><button type="button" className="sm-soft" onClick={() => void usarSugestao(s)}>Usar</button></li>)}</ul>
      </div>}
    </div>
  </section>;
}
