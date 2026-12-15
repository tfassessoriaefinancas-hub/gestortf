"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Columns3, Pencil, Database, Download, Headphones, MessageCircle, Mic, Phone, Search, SlidersHorizontal, Square, Trash2, Upload, X } from "lucide-react";
import {
  CARTEIRA_CATEGORIES, CARTEIRA_SHORT, INSS_TYPES, DEFAULT_CARTEIRA_TEMPLATES, carteiraCategory, inssType, situation, parsePhones,
  formatPhone, isMobile, whatsappLink, fillTemplate, titleName, initials, normalizeText, type CarteiraTemplate, type Situation,
} from "../lib/carteira";
import { formatMoney } from "../lib/money";
import { cachedHistory, fetchHistory, patchCachedOperation, refreshHistory, type HistoryOperation, type HistoryPayload } from "@/lib/carteira-history-cache";
import "./carteira.css";
import "./carteira-history.css";
import "./carteira-pro.css";
import { bankInfo, normBank } from "../lib/banks";

// Banco com a logomarca ao lado do nome (mesmo padrão do resto do sistema).
const CW_LOGOS = new Set(["001","003","004","033","041","069","070","077","104","237","260","290","318","336","341","389","422","623","655","707","748","756"]);
const CW_WHITE = new Set(["077","237","290","318","336","341","422","707"]);
// Só a logomarca do banco (sem caixinha); banco sem logomarca aparece só com o nome.
function CarteiraBankMark({ value }: { value: string }) {
  const info = bankInfo(value);
  const name = info && (/^\d{3}\b/.test(value.trim()) || normBank(value) === normBank(info.name)) ? info.name : value.replace(/^\d+\s*[—-]\s*/, "");
  if (/evogard/i.test(value) && !info) return <img className="cw-bank-mark" src="/bank-logos/evogard.png" alt="Evogard" title="Evogard" width={30} height={30} decoding="async" />;
  if (info && CW_LOGOS.has(info.code)) {
    const white = CW_WHITE.has(info.code);
    return <img className={`cw-bank-mark${white ? " on-brand" : ""}`} src={`/bank-logos/${info.code}.svg`} alt={info.name} title={info.name} width={30} height={30} decoding="async" style={white ? { background: info.color } : undefined} />;
  }
  return <span className="cw-bank-mark-name" title={value}>{name}</span>;
}
function CarteiraBank({ value }: { value: string }) {
  if (/evogard/i.test(value) && !bankInfo(value)) return <span className="cw-bank cw-bank-logo has-logo" title={value}><img src="/bank-logos/evogard.png" alt="" width={24} height={24} decoding="async" /><span>Evogard</span></span>;
  const info = bankInfo(value);
  const name = info && (/^\d{3}\b/.test(value.trim()) || normBank(value) === normBank(info.name)) ? info.name : value.replace(/^\d+\s*—\s*/, "");
  const logo = info && CW_LOGOS.has(info.code);
  // Logo em SVG (nítido em qualquer tela) fora da caixinha, ao lado do nome do banco.
  return <span className={`cw-bank cw-bank-logo${logo ? " has-logo" : ""}`} title={value}>{logo && <img src={`/bank-logos/${info.code}.svg`} alt="" width={24} height={24} decoding="async" className={CW_WHITE.has(info.code) ? "on-brand" : ""} style={CW_WHITE.has(info.code) ? { background: info.color } : undefined} />}<span>{name}</span></span>;
}

// Uma cor para cada serviço (abas da Carteira).
const CAT_COLORS = ["#2f6fb2", "#1b8a7c", "#c27c0e", "#6d5bd0", "#a5281b", "#2e8b4e", "#0e7490", "#b4537a", "#5a6b7d", "#8a5a00", "#3f51b5", "#00897b"];

type ClientLike = { id: number; dbId?: number; name: string; cpf: string; birth: string; phone: string; benefit?: string };
type OperationLike = { dbId?: number; clientId: number; product: string; operationType: string; bank: string; value: number; installment: number; term: number; date: string; status: string; producer: string; promoter: string; origin: string };
type Contact = { ok: boolean; at: number | null; res: string; note: string; by?: string; updatedAt?: number };
type AudioItem = { id: string; nome: string; cat: string; type: string; size: number; createdAt: number };
type Op = { dbId: number; editable: boolean; cat: string; tipo: string; product: string; bank: string; value: number; installment: number; term: number; date: string; status: string; sit: Situation; producer: string; promoter: string; origin: string };
type Row = { client: ClientLike; key: string; dbId: number; nome: string; cpf: string; nasc: string; tels: string[]; ops: Op[]; cats: Set<string>; tipos: Set<string>; bancos: Set<string>; cors: Set<string>; ult: string; busca: string };
type Filters = { cat: string; tipos: Set<string>; banco: string; cor: string; a1: string; a2: string; sit: string; ct: string; cel: boolean; niver: boolean };

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const RESULT_LABEL: Record<string, string> = { interessado: "Interessado", fechou: "Fechou", naoquer: "Não quer" };
const fmtCpf = (c: string) => (c && c.replace(/\D/g, "").length === 11 ? c.replace(/\D/g, "").replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4") : c || "");
const fmtDate = (d: string) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : "");
const brl = (v: number) => (v ? formatMoney(v) : "");
// Nome do produto em letra normal ("Financiamento de veiculos"), mantendo siglas (FGTS, INSS, CDC...).
const SIGLAS = new Set(["FGTS", "INSS", "CDC", "CLT", "LOAS", "SIAPE", "CGI", "BV", "PAN", "BMG", "C6", "PMA", "AGV", "CPF", "MS", "TF", "GG"]);
const prettyName = (text: string) => text && text === text.toUpperCase() ? text.toLowerCase().split(" ").map((word, index) => SIGLAS.has(word.toUpperCase()) ? word.toUpperCase() : index === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word).join(" ") : text;
const catColor = (cat: string) => { const index = (CARTEIRA_CATEGORIES as readonly string[]).indexOf(cat); return CAT_COLORS[(index < 0 ? CARTEIRA_CATEGORIES.length : index) % CAT_COLORS.length]; };
const groupByYear = (ops: Op[]) => { const groups = new Map<string, Op[]>(); for (const op of ops) { const year = op.date ? op.date.slice(0, 4) : "Sem data"; const list = groups.get(year); if (list) list.push(op); else groups.set(year, [op]); } return [...groups]; };
// Situação curta e legível: "Pago em 11/11/2021" no lugar de "CONTRATO PAGO DIA 11/11/2021".
const situationLabel = (op: Op) => {
  const when = op.status.match(/\d{2}\/\d{2}\/\d{2,4}/)?.[0] || "";
  if (op.sit === "pago") return when ? `Pago em ${when}` : "Pago";
  if (op.sit === "nao") return "Não fechou";
  if (op.sit === "andamento") return op.status ? op.status.charAt(0).toUpperCase() + op.status.slice(1).toLowerCase() : "Em andamento";
  return "Sem situação";
};
const age = (d: string) => { if (!d) return ""; const b = new Date(`${d}T12:00:00`), n = new Date(); let a = n.getFullYear() - b.getFullYear(); if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) a--; return a > 0 && a < 120 ? `${a} anos` : ""; };
const emptyFilters = (): Filters => ({ cat: "", tipos: new Set(), banco: "", cor: "", a1: "", a2: "", sit: "", ct: "", cel: false, niver: false });

function useCarteiraData() {
  const [contacts, setContacts] = useState<Record<string, Contact>>({});
  const [templates, setTemplates] = useState<CarteiraTemplate[]>(DEFAULT_CARTEIRA_TEMPLATES);
  const [audios, setAudios] = useState<AudioItem[]>([]);
  const [inKanban, setInKanban] = useState<Record<string, string>>({});
  const [canAttend, setCanAttend] = useState(false);
  const [extraCats, setExtraCats] = useState<{ nome: string; palavras: string }[]>([]);
  const [error, setError] = useState("");
  const load = useCallback(() => fetch("/api/carteira", { cache: "no-store" })
    .then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error || "Não foi possível carregar a Carteira."); return data; })
    .then(data => { setContacts(data.contacts || {}); setTemplates(data.templates || DEFAULT_CARTEIRA_TEMPLATES); setAudios(data.audios || []); setInKanban(data.inKanban || {}); setCanAttend(Boolean(data.canAttend)); setExtraCats(Array.isArray(data.extraCats) ? data.extraCats : []); setError(""); })
    .catch(e => setError(e instanceof Error ? e.message : "Não foi possível carregar a Carteira.")), []);
  useEffect(() => { void load(); }, [load]);
  return { contacts, setContacts, templates, setTemplates, audios, setAudios, inKanban, setInKanban, canAttend, extraCats, setExtraCats, error, reload: load };
}

type HistStatus = { importedAt: number; by: string; clients: number; operations: number } | null;
function useHistory(cacheKey: string) {
  const [ops, setOps] = useState<OperationLike[]>([]);
  const [phones, setPhones] = useState<Record<string, string[]>>({});
  const [status, setStatus] = useState<HistStatus>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const apply = useCallback((payload: HistoryPayload) => { setOps(payload.ops); setPhones(payload.phones); setStatus(payload.status); setFailed(false); setLoaded(true); }, []);
  // Abre na hora com a base guardada no navegador e confere por trás se mudou.
  // Só na primeira vez (navegador sem a base) aparece o aviso de carregamento.
  useEffect(() => {
    let alive = true;
    void (async () => {
      const cached = await cachedHistory(cacheKey);
      if (!alive) return;
      if (cached) apply(cached);
      try { const fresh = await refreshHistory(cacheKey, cached); if (alive && fresh) apply(fresh); }
      catch { if (alive && !cached) { setFailed(true); setLoaded(true); } }
    })();
    return () => { alive = false; };
  }, [cacheKey, apply]);
  const reload = useCallback(async () => {
    setLoaded(false); setFailed(false);
    try { apply(await fetchHistory(cacheKey)); } catch { setFailed(true); setLoaded(true); }
  }, [cacheKey, apply]);
  const patchOp = useCallback((dbId: number, change: Partial<HistoryOperation>) => {
    const next = patchCachedOperation(cacheKey, dbId, change);
    if (next) apply(next); else setOps(list => list.map(op => op.dbId === dbId ? { ...op, ...change } : op));
  }, [cacheKey, apply]);
  return { ops, phones, status, loaded, failed, reload, patchOp };
}

export default function Carteira({ clients, operations, isAdmin, cacheKey, openKanban, openClient, onDataChanged }: {
  clients: ClientLike[]; operations: OperationLike[]; isAdmin: boolean; cacheKey: string;
  openKanban: () => void; openClient: (client: ClientLike) => void; onDataChanged: () => void;
}) {
  const data = useCarteiraData();
  const hist = useHistory(cacheKey);
  const [editingOp, setEditingOp] = useState<Op | null>(null);
  const { contacts } = data;
  const [query, setQuery] = useState("");
  const [f, setF] = useState<Filters>(emptyFilters);
  const [popover, setPopover] = useState(false);
  const [newCat, setNewCat] = useState<{ nome: string; palavras: string } | null>(null);
  const saveExtraCats = async (next: { nome: string; palavras: string }[]) => {
    const response = await fetch("/api/carteira", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ extraCats: next }) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { alert(result.error || "Não foi possível salvar o serviço."); return false; }
    data.setExtraCats(result.extraCats || next); return true;
  };
  const [order, setOrder] = useState("nome");
  const [paging, setPaging] = useState({ sig: "", n: 120 });
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [manager, setManager] = useState(false);
  const [toast, setToast] = useState("");
  const toastTimer = useRef<number | undefined>(undefined);
  const flash = (text: string) => { setToast(text); window.clearTimeout(toastTimer.current); toastTimer.current = window.setTimeout(() => setToast(""), 2600); };

  const rows = useMemo<Row[]>(() => {
    const byClient = new Map<number, Op[]>();
    const historic = new Set(hist.ops);
    for (const o of [...operations, ...hist.ops]) {
      const opText = normalizeText(`${o.product} ${o.operationType || ""}`);
      const extra = data.extraCats.find(c => (c.palavras || c.nome).split(",").map(w => normalizeText(w)).filter(Boolean).some(w => opText.includes(w)));
      const cat = extra ? extra.nome : carteiraCategory(o.product, o.operationType, o.bank);
      const date = o.date && !o.date.startsWith("1900") ? o.date.slice(0, 10) : "";
      const op: Op = { dbId: Number(o.dbId) || 0, editable: historic.has(o) && Boolean(o.dbId), cat, tipo: cat === "INSS" ? inssType(o.product) : o.product, product: o.product, bank: o.bank === "Não informado" ? "" : o.bank, value: o.value, installment: o.installment, term: o.term, date, status: o.status, sit: situation(o.status), producer: o.producer === "TF" ? "" : o.producer, promoter: o.promoter, origin: o.origin };
      const list = byClient.get(o.clientId); if (list) list.push(op); else byClient.set(o.clientId, [op]);
    }
    return clients.map(client => {
      const ops = (byClient.get(client.id) || []).sort((a, b) => b.date.localeCompare(a.date));
      const tels = [...new Set([...parsePhones(client.phone), ...(hist.phones[String(client.dbId || client.id)] || [])])];
      const datas = ops.map(o => o.date).filter(Boolean).sort();
      const dbId = client.dbId || client.id;
      return {
        client, key: String(dbId), dbId, nome: client.name, cpf: client.cpf, nasc: client.birth || "", tels, ops,
        cats: new Set(ops.map(o => o.cat)), tipos: new Set(ops.filter(o => o.cat === "INSS").map(o => o.tipo)),
        bancos: new Set(ops.map(o => o.bank).filter(Boolean)), cors: new Set(ops.map(o => o.producer).filter(Boolean)),
        ult: datas[datas.length - 1] || "",
        busca: `${normalizeText(client.name)} ${client.cpf.replace(/\D/g, "")} ${tels.join(" ")} ${String(client.benefit || "").replace(/\D/g, "")}`,
      };
    });
  }, [clients, operations, hist.ops, hist.phones, data.extraCats]);

  const counts = useMemo(() => {
    const m = (fn: (r: Row) => Iterable<string>) => { const map = new Map<string, number>(); rows.forEach(r => { for (const v of fn(r)) map.set(v, (map.get(v) || 0) + 1); }); return map; };
    return { cats: m(r => r.cats), bancos: m(r => r.bancos), cors: m(r => r.cors), anos: [...new Set(rows.flatMap(r => r.ops.map(o => o.date.slice(0, 4)).filter(Boolean)))].sort() };
  }, [rows]);

  const opMatches = useCallback((o: Op) => {
    if (f.cat && o.cat !== f.cat) return false;
    if (f.tipos.size && !f.tipos.has(o.tipo)) return false;
    if (f.banco && o.bank !== f.banco) return false;
    if (f.cor && o.producer !== f.cor) return false;
    const y = o.date ? o.date.slice(0, 4) : "";
    if ((f.a1 || f.a2) && !y) return false;
    if (f.a1 && y < f.a1) return false;
    if (f.a2 && y > f.a2) return false;
    if (f.sit && o.sit !== f.sit) return false;
    return true;
  }, [f]);
  const opFilterActive = Boolean(f.cat || f.tipos.size || f.banco || f.cor || f.a1 || f.a2 || f.sit);
  const month = String(new Date().getMonth() + 1).padStart(2, "0");

  const list = useMemo(() => {
    const q = normalizeText(query), qd = q.replace(/\D/g, ""), onlyDigits = qd.length >= 3 && qd.length === q.replace(/[\s.\-()/]/g, "").length, parts = q.split(" ").filter(Boolean);
    const out = rows.filter(r => {
      if (q && (onlyDigits ? !r.busca.includes(qd) : !parts.every(p => r.busca.includes(p)))) return false;
      if (f.cel && !r.tels.some(isMobile)) return false;
      if (f.niver && r.nasc.slice(5, 7) !== month) return false;
      const c = contacts[r.key];
      if (f.ct === "sem" && c?.ok) return false;
      if (f.ct === "ok" && !c?.ok) return false;
      if (RESULT_LABEL[f.ct] && c?.res !== f.ct) return false;
      if (opFilterActive && !r.ops.some(opMatches)) return false;
      return true;
    });
    if (order === "nome") out.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    if (order === "rec") out.sort((a, b) => b.ult.localeCompare(a.ult));
    if (order === "ops") out.sort((a, b) => b.ops.length - a.ops.length);
    if (order === "ct") out.sort((a, b) => Number(Boolean(contacts[a.key]?.ok)) - Number(Boolean(contacts[b.key]?.ok)) || b.ult.localeCompare(a.ult));
    return out;
  }, [rows, query, f, order, contacts, opMatches, opFilterActive, month]);
  const pageSig = `${query}|${order}|${f.cat}|${[...f.tipos].join(",")}|${f.banco}|${f.cor}|${f.a1}|${f.a2}|${f.sit}|${f.ct}|${f.cel}|${f.niver}`;
  const shown = paging.sig === pageSig ? paging.n : 120;
  const showMore = () => setPaging({ sig: pageSig, n: shown + 120 });
  const selected = rows.find(r => r.key === selectedKey) || null;

  const patchContact = async (row: Row, change: Partial<Contact>) => {
    const previous = contacts[row.key];
    const base: Contact = previous || { ok: false, at: null, res: "", note: "" };
    const optimistic: Contact = { ...base, ...change };
    if (change.ok === true && !previous?.ok) optimistic.at = Date.now();
    if (change.ok === false) { optimistic.at = null; optimistic.res = ""; }
    if (change.res && !optimistic.ok) { optimistic.ok = true; optimistic.at = Date.now(); }
    data.setContacts(cur => ({ ...cur, [row.key]: optimistic }));
    const response = await fetch("/api/carteira", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ clientId: row.dbId, ...change }) });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) { data.setContacts(cur => ({ ...cur, [row.key]: previous as Contact })); flash(body.error || "Não foi possível salvar."); return false; }
    data.setContacts(cur => ({ ...cur, [row.key]: body.contact }));
    return true;
  };

  const sendToKanban = async (row: Row) => {
    const response = await fetch("/api/carteira", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ clientId: row.dbId, category: f.cat || row.ops[0]?.cat || "", note: contacts[row.key]?.note || "" }) });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) { flash(body.error || "Não foi possível levar o cliente para o Atendimento."); return; }
    data.setInKanban(cur => ({ ...cur, [row.key]: body.deal?.stage || "atendimento" }));
    onDataChanged();
    flash(body.existing ? "Este cliente já está no Kanban de Atendimento." : "Cliente levado para o Kanban de Atendimento.");
  };

  const exportCsv = () => {
    const header = ["Nome", "CPF", "Telefone 1", "Telefone 2", "Telefone 3", "Outros telefones", "Categorias", "Qtd operacoes", "Ultima operacao", "Bancos", "Corretores", "Contato efetuado", "Resultado", "Anotacoes"];
    const lines = [header, ...list.map(r => { const c = contacts[r.key]; return [r.nome, r.cpf.replace(/\D/g, ""), r.tels[0] || "", r.tels[1] || "", r.tels[2] || "", r.tels.slice(3).join(" "), [...r.cats].join(", "), String(r.ops.length), fmtDate(r.ult), [...r.bancos].join(", "), [...r.cors].join(", "), c?.ok ? `Sim ${c.at ? new Date(c.at).toLocaleDateString("pt-BR") : ""}` : "Não", RESULT_LABEL[c?.res || ""] || "", c?.note || ""]; })];
    const csv = "﻿" + lines.map(l => l.map(v => /[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v).join(";")).join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })); a.download = "Carteira TF - clientes filtrados.csv"; a.click();
    flash(`${list.length.toLocaleString("pt-BR")} clientes exportados.`);
  };

  const pills: [string, () => void][] = [];
  f.tipos.forEach(t => pills.push([t, () => setF(p => { const s = new Set(p.tipos); s.delete(t); return { ...p, tipos: s }; })]));
  if (f.banco) pills.push([`Banco: ${f.banco}`, () => setF(p => ({ ...p, banco: "" }))]);
  if (f.cor) pills.push([`Corretor: ${f.cor}`, () => setF(p => ({ ...p, cor: "" }))]);
  if (f.a1 || f.a2) pills.push([`Ano: ${f.a1 || "…"} a ${f.a2 || "…"}`, () => setF(p => ({ ...p, a1: "", a2: "" }))]);
  if (f.sit) pills.push([{ pago: "Contratos pagos", nao: "Não fechou", andamento: "Em andamento" }[f.sit] || f.sit, () => setF(p => ({ ...p, sit: "" }))]);
  if (f.ct) pills.push([{ sem: "Contato não efetuado", ok: "Contato efetuado", ...RESULT_LABEL }[f.ct] || f.ct, () => setF(p => ({ ...p, ct: "" }))]);
  if (f.cel) pills.push(["Só com celular", () => setF(p => ({ ...p, cel: false }))]);
  if (f.niver) pills.push(["Aniversariantes do mês", () => setF(p => ({ ...p, niver: false }))]);
  const contactedCount = Object.values(contacts).filter(c => c?.ok).length;

  return <section className="tf-carteira" id="tf-carteira" aria-label="Carteira de clientes">
    <div className="tf-title">
      <div><small>CARTEIRA DE CLIENTES</small><h1>Carteira</h1><p>Retome cada cliente pelo WhatsApp e leve para o Kanban com um clique. {contactedCount ? `${contactedCount.toLocaleString("pt-BR")} com contato efetuado.` : ""}</p></div>
      <div className="cw-title-actions">
        {isAdmin && <button type="button" onClick={() => setManager(true)}><MessageCircle aria-hidden="true" /> Mensagens e áudios</button>}
        <button type="button" onClick={exportCsv}><Download aria-hidden="true" /> Exportar lista</button>
      </div>
    </div>

    {newCat && <div className="tf-modal-back" onMouseDown={e => { if (e.currentTarget === e.target) setNewCat(null); }}><form className="tf-modal cw-newcat" onSubmit={async e => { e.preventDefault(); const nome = newCat.nome.trim(); if (!nome) return; if (await saveExtraCats([...data.extraCats.filter(c => c.nome.toLowerCase() !== nome.toLowerCase()), { nome, palavras: newCat.palavras.trim() || nome }])) { setNewCat(null); setF(p => ({ ...p, cat: nome })); } }}>
      <button type="button" className="tf-modal-close" onClick={() => setNewCat(null)}>×</button>
      <small>CARTEIRA</small><h2>Incluir serviço</h2>
      <p>O novo serviço vira uma aba da Carteira. Os clientes entram nela quando o produto da operação tiver uma das palavras abaixo.</p>
      <label>Nome do serviço<input autoFocus value={newCat.nome} onChange={e => setNewCat(c => c && ({ ...c, nome: e.target.value }))} placeholder="Ex.: Empréstimo CLT" /></label>
      <label>Palavras que identificam o serviço (separe por vírgula)<input value={newCat.palavras} onChange={e => setNewCat(c => c && ({ ...c, palavras: e.target.value }))} placeholder="Ex.: CLT, crédito do trabalhador" /></label>
      {data.extraCats.length > 0 && <div className="cw-newcat-list"><small>SERVIÇOS INCLUÍDOS</small>{data.extraCats.map(c => <span key={c.nome}><b>{c.nome.toLocaleUpperCase("pt-BR")}</b><em>{c.palavras}</em><button type="button" onClick={() => { if (window.confirm(`Remover o serviço ${c.nome}?`)) void saveExtraCats(data.extraCats.filter(x => x.nome !== c.nome)); }}>Remover</button></span>)}</div>}
      <div className="tf-modal-actions"><button type="button" className="tf-secondary" onClick={() => setNewCat(null)}>Cancelar</button><button className="tf-primary" disabled={!newCat.nome.trim()}>Incluir serviço</button></div>
    </form></div>}
    <div className="tf-filters cw-bar">
      <div className="cw-cats" role="tablist" aria-label="Categorias">
        <button type="button" role="tab" aria-selected={!f.cat} className={`cw-cat-tab ${!f.cat ? "active" : ""}`} style={{ "--cw-cat": "#3d4a57" } as React.CSSProperties} onClick={() => setF(p => ({ ...p, cat: "" }))}>TODOS</button>
        {[...CARTEIRA_CATEGORIES, ...data.extraCats.map(c => c.nome)].map((cat, index) => <button key={cat} type="button" role="tab" aria-selected={f.cat === cat} className={`cw-cat-tab ${f.cat === cat ? "active" : ""}`} style={{ "--cw-cat": CAT_COLORS[index % CAT_COLORS.length] } as React.CSSProperties} onClick={() => setF(p => ({ ...p, cat, tipos: cat === "INSS" || !cat ? p.tipos : new Set() }))}>{(CARTEIRA_SHORT[cat as keyof typeof CARTEIRA_SHORT] || cat).toLocaleUpperCase("pt-BR")}{hist.loaded && <small className="cw-cat-count">{(counts.cats.get(cat) || 0).toLocaleString("pt-BR")}</small>}</button>)}
        {isAdmin && <button type="button" className="cw-cat-add" onClick={() => setNewCat({ nome: "", palavras: "" })} title="Incluir um serviço / tipo de operação">＋ INCLUIR SERVIÇO</button>}
      </div>
      <div className="cw-pop-wrap">
        <button type="button" className="cw-filter-btn" aria-expanded={popover} onClick={() => setPopover(v => !v)}><SlidersHorizontal aria-hidden="true" /> Filtros{pills.length ? <b>{pills.length}</b> : null}</button>
        {popover && <div className="cw-pop" role="dialog" aria-label="Filtros">
          <label className="cw-field-title">Tipo de operação no INSS</label>
          <div className="cw-chips">{INSS_TYPES.map(t => <button key={t} type="button" className={f.tipos.has(t) ? "active" : ""} onClick={() => setF(p => { const s = new Set(p.tipos); if (s.has(t)) s.delete(t); else s.add(t); return { ...p, tipos: s }; })}>{t}</button>)}</div>
          <div className="cw-grid">
            <label>Banco<select value={f.banco} onChange={e => setF(p => ({ ...p, banco: e.target.value }))}><option value="">Todos os bancos</option>{[...counts.bancos].sort((a, b) => b[1] - a[1]).map(([k, n]) => <option key={k} value={k}>{k} ({n})</option>)}</select></label>
            <label>Corretor<select value={f.cor} onChange={e => setF(p => ({ ...p, cor: e.target.value }))}><option value="">Todos os corretores</option>{[...counts.cors].sort((a, b) => b[1] - a[1]).map(([k, n]) => <option key={k} value={k}>{k} ({n})</option>)}</select></label>
            <label>Ano da operação<span className="cw-two"><select aria-label="Ano inicial" value={f.a1} onChange={e => setF(p => ({ ...p, a1: e.target.value }))}><option value="">De</option>{counts.anos.map(a => <option key={a}>{a}</option>)}</select><select aria-label="Ano final" value={f.a2} onChange={e => setF(p => ({ ...p, a2: e.target.value }))}><option value="">Até</option>{counts.anos.map(a => <option key={a}>{a}</option>)}</select></span></label>
            <label>Situação do contrato<select value={f.sit} onChange={e => setF(p => ({ ...p, sit: e.target.value }))}><option value="">Todas</option><option value="pago">Pago / finalizado</option><option value="nao">Não fechou</option><option value="andamento">Em andamento</option></select></label>
            <label>Contato<select value={f.ct} onChange={e => setF(p => ({ ...p, ct: e.target.value }))}><option value="">Todos</option><option value="sem">Contato ainda não efetuado</option><option value="ok">Contato efetuado</option><option value="interessado">Interessado</option><option value="fechou">Fechou</option><option value="naoquer">Não quer</option></select></label>
            <div className="cw-checks"><label><input type="checkbox" checked={f.cel} onChange={e => setF(p => ({ ...p, cel: e.target.checked }))} /> Só quem tem celular</label><label><input type="checkbox" checked={f.niver} onChange={e => setF(p => ({ ...p, niver: e.target.checked }))} /> Aniversariantes do mês</label></div>
          </div>
          <footer><button type="button" onClick={() => setF(p => ({ ...emptyFilters(), cat: p.cat }))}>Limpar filtros</button><button type="button" className="tf-primary" onClick={() => setPopover(false)}>Ver clientes</button></footer>
        </div>}
      </div>
    </div>
    {pills.length > 0 && <div className="cw-pills">{pills.map(([label, remove]) => <span key={label}>{label}<button type="button" aria-label={`Remover filtro ${label}`} onClick={remove}><X aria-hidden="true" /></button></span>)}</div>}
    {data.error && <p className="cw-error" role="alert">{data.error}</p>}
    {!hist.loaded && <p className="cw-hist-loading" role="status"><span aria-hidden="true" />Carregando o histórico de operações pela primeira vez neste aparelho… Das próximas vezes a Carteira abre na hora.</p>}
    {hist.loaded && hist.failed && <p className="cw-error" role="alert">Não deu para carregar todo o histórico de operações, por isso as categorias podem aparecer com menos clientes. <button type="button" onClick={() => void hist.reload()}>Tentar de novo</button></p>}
    {isAdmin && hist.loaded && !hist.failed && !hist.status && <HistoryImport onDone={() => { void hist.reload(); onDataChanged(); }} flash={flash} />}

    {editingOp && <OperationEditor op={editingOp} categories={[...CARTEIRA_CATEGORIES, ...data.extraCats.map(c => c.nome)]} onClose={() => setEditingOp(null)} onSaved={change => { hist.patchOp(editingOp.dbId, change); setEditingOp(null); flash("Operação atualizada."); }} />}
    <div className={`cw-layout${selected ? " has-selection" : ""}`}>
      <div className="tf-panel cw-list">
        <div className="cw-search"><Search aria-hidden="true" /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar por nome, CPF ou telefone" aria-label="Buscar cliente" /></div>
        <div className="cw-list-head"><span><b>{list.length.toLocaleString("pt-BR")}</b> {list.length === 1 ? "cliente" : "clientes"}{f.cat ? ` em ${CARTEIRA_SHORT[f.cat as keyof typeof CARTEIRA_SHORT]}` : ""}</span>
          <select aria-label="Ordenar" value={order} onChange={e => setOrder(e.target.value)}><option value="nome">Ordem alfabética</option><option value="rec">Operação mais recente</option><option value="ops">Mais operações</option><option value="ct">Sem contato primeiro</option></select></div>
        <div className="cw-items" onScroll={e => { const el = e.currentTarget; if (el.scrollTop + el.clientHeight > el.scrollHeight - 300 && shown < list.length) showMore(); }}>
          {list.slice(0, shown).map(r => { const c = contacts[r.key]; return <button type="button" key={r.key} className={`cw-item${c?.ok ? " is-contacted" : ""}${selectedKey === r.key ? " is-selected" : ""}`} onClick={() => setSelectedKey(r.key)}>
            <i className="cw-avatar" aria-hidden="true">{c?.ok ? <CheckCircle2 /> : initials(r.nome)}</i>
            <span className="cw-item-main"><strong>{titleName(r.nome)}</strong><small>{r.tels[0] ? formatPhone(r.tels[0]) : "Sem telefone"}{r.cpf ? ` · ${fmtCpf(r.cpf)}` : ""}</small>
              <span className="cw-tags">{[...r.cats].map(cat => <em key={cat} style={{ "--tag": catColor(cat) } as React.CSSProperties}>{CARTEIRA_SHORT[cat as keyof typeof CARTEIRA_SHORT] || cat}</em>)}{data.inKanban[r.key] && <em className="cw-tag-kanban">No Kanban</em>}</span></span>
            <span className="cw-item-side">{r.ult ? `${MESES[Number(r.ult.slice(5, 7)) - 1]}/${r.ult.slice(2, 4)}` : ""}{c?.ok ? <b className="cw-ok-label">Contato efetuado</b> : <small>{r.ops.length} {r.ops.length === 1 ? "operação" : "operações"}</small>}</span>
          </button>; })}
          {!list.length && <p className="cw-empty-list">Nenhum cliente com esses filtros. Limpe um filtro ou mude a busca.</p>}
          {shown < list.length && <div className="cw-more"><button type="button" onClick={() => showMore()}>Mostrar mais {(list.length - shown).toLocaleString("pt-BR")}</button></div>}
        </div>
      </div>
      <div className="cw-detail">
        {selected ? <ClientDetail key={selected.key} row={selected} contact={contacts[selected.key]} templates={data.templates} audios={data.audios} inKanban={data.inKanban[selected.key]} canAttend={data.canAttend}
          opMatches={opFilterActive ? opMatches : null} onPatch={change => patchContact(selected, change)} onKanban={() => sendToKanban(selected)} openKanban={openKanban} openClient={() => openClient(selected.client)}
          onBack={() => setSelectedKey(null)} flash={flash} canEdit={isAdmin} onEditOp={setEditingOp} />
          : <div className="tf-panel cw-empty"><Columns3 aria-hidden="true" /><h2>Escolha um cliente</h2><p>A ficha mostra o histórico de operações, os telefones e as mensagens prontas para o WhatsApp.</p></div>}
      </div>
    </div>
    {manager && <MessagesManager templates={data.templates} setTemplates={data.setTemplates} audios={data.audios} setAudios={data.setAudios} close={() => setManager(false)} flash={flash} />}
    {toast && <div className="tf-toast" role="status">✓ {toast}</div>}
  </section>;
}

/** Editar uma operação do histórico: mesmos campos do cartão, salva na mesma operação. */
function OperationEditor({ op, categories, onClose, onSaved }: { op: Op; categories: string[]; onClose: () => void; onSaved: (change: Partial<HistoryOperation>) => void }) {
  // Já abre com valor e parcela na ordem certa (planilhas antigas às vezes trocaram os dois): salvar corrige.
  const [opValue, opInstallment] = op.value && op.installment > op.value ? [op.installment, op.value] : [op.value, op.installment];
  const decimal = (n: number) => n ? n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "";
  const [form, setForm] = useState({ product: op.product === "Operação" ? "" : op.product, category: op.cat, bank: op.bank, value: decimal(opValue), installment: decimal(opInstallment), term: op.term ? String(op.term) : "", date: op.date, status: op.status, producer: op.producer, promoter: op.promoter });
  const [saving, setSaving] = useState(false), [error, setError] = useState("");
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm(current => ({ ...current, [key]: event.target.value }));
  const money = (text: string) => Number(text.replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")) || 0;
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); setSaving(true); setError("");
    const payload = { id: op.dbId, product: form.product.trim(), category: form.category, bank: form.bank.trim(), value: money(form.value), installment: money(form.installment), term: Number(form.term) || 0, date: form.date, status: form.status.trim(), producer: form.producer.trim(), promoter: form.promoter.trim() };
    try {
      const response = await fetch("/api/carteira/historico", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { setError(data.error || "Não foi possível salvar."); return; }
      onSaved({ product: payload.product, operationType: payload.category, bank: payload.bank, value: payload.value, installment: payload.installment, term: payload.term, date: payload.date, status: payload.status, producer: payload.producer, promoter: payload.promoter });
    } catch { setError("Sem conexão. Tente de novo."); } finally { setSaving(false); }
  };
  return <div className="tf-modal-back cw-op-editor-back" onMouseDown={event => { if (event.currentTarget === event.target) onClose(); }}>
    <form className="tf-modal cw-op-editor" onSubmit={save}>
      <button type="button" className="tf-modal-close" onClick={onClose} aria-label="Fechar">×</button>
      <small>HISTÓRICO DO CLIENTE</small><h2>Editar operação</h2>
      <p>As mudanças valem para esta operação na Carteira e na ficha do cliente.</p>
      <div className="cw-op-editor-grid">
        <label className="is-wide">Produto<input required value={form.product} onChange={set("product")} placeholder="Ex.: Novo INSS, Saque FGTS" /></label>
        <label>Categoria<select value={form.category} onChange={set("category")}>{[...new Set([form.category, ...categories])].filter(Boolean).map(cat => <option key={cat} value={cat}>{cat}</option>)}</select></label>
        <label>Banco<input value={form.bank} onChange={set("bank")} placeholder="Ex.: Banco PAN" /></label>
        <label>Valor do contrato<input inputMode="decimal" value={form.value} onChange={set("value")} placeholder="0,00" /></label>
        <label>Parcela<input inputMode="decimal" value={form.installment} onChange={set("installment")} placeholder="0,00" /></label>
        <label>Prazo (meses)<input inputMode="numeric" value={form.term} onChange={set("term")} placeholder="84" /></label>
        <label>Data da operação<input type="date" value={form.date} onChange={set("date")} /></label>
        <label>Corretor<input value={form.producer} onChange={set("producer")} /></label>
        <label>Promotora<input value={form.promoter} onChange={set("promoter")} /></label>
        <label className="is-wide">Situação<input value={form.status} onChange={set("status")} list="cw-op-situacoes" placeholder="Ex.: Contrato pago dia 11/11/2021" /></label>
        <datalist id="cw-op-situacoes"><option value="CONTRATO PAGO" /><option value="EM ANDAMENTO" /><option value="AGUARDANDO AVERBAÇÃO" /><option value="NÃO FECHOU" /><option value="CANCELADO" /></datalist>
      </div>
      {error && <em className="cw-op-editor-error">{error}</em>}
      <div className="tf-modal-actions"><button type="button" className="tf-secondary" onClick={onClose}>Cancelar</button><button className="tf-primary" disabled={saving}>{saving ? "Salvando…" : "Salvar alterações"}</button></div>
    </form>
  </div>;
}

function ClientDetail({ row, contact, templates, audios, inKanban, canAttend, opMatches, onPatch, onKanban, openKanban, openClient, onBack, flash, canEdit, onEditOp }: {
  row: Row; contact?: Contact; templates: CarteiraTemplate[]; audios: AudioItem[]; inKanban?: string; canAttend: boolean; opMatches: ((o: Op) => boolean) | null;
  onPatch: (change: Partial<Contact>) => Promise<boolean>; onKanban: () => Promise<void>; openKanban: () => void; openClient: () => void; onBack: () => void; flash: (text: string) => void; canEdit: boolean; onEditOp: (op: Op) => void;
}) {
  const ok = Boolean(contact?.ok);
  const mobiles = row.tels.filter(isMobile);
  const mainCat = row.ops[0]?.cat || "";
  const [tab, setTab] = useState<"msg" | "audio">("msg");
  const [hcat, setHcat] = useState("");
  const [sending, setSending] = useState(false);
  const grouped = useMemo(() => {
    const order = [mainCat, ...CARTEIRA_CATEGORIES.filter(k => k !== mainCat && row.cats.has(k))];
    const groups: { label: string; items: CarteiraTemplate[] }[] = [];
    order.forEach(k => { const items = templates.filter(t => t.cat === k); if (items.length) groups.push({ label: k, items }); });
    const general = templates.filter(t => !t.cat); if (general.length) groups.push({ label: "Gerais", items: general });
    const rest = templates.filter(t => t.cat && !order.includes(t.cat)); if (rest.length) groups.push({ label: "Outras categorias", items: rest });
    return groups;
  }, [templates, mainCat, row.cats]);
  const [templateId, setTemplateId] = useState(() => grouped[0]?.items[0]?.id || "");
  const bank = row.ops.find(o => o.bank)?.bank || "", corretor = row.ops.find(o => o.producer)?.producer || "";
  const [message, setMessage] = useState(() => { const t = templates.find(x => x.id === templateId); return t ? fillTemplate(t.txt, { nome: row.nome, banco: bank, corretor }) : ""; });
  const chooseTemplate = (id: string) => { setTemplateId(id); const t = templates.find(x => x.id === id); setMessage(t ? fillTemplate(t.txt, { nome: row.nome, banco: bank, corretor }) : ""); };
  const [note, setNote] = useState(contact?.note || "");
  const cats = [...CARTEIRA_CATEGORIES.filter(k => row.cats.has(k)), ...[...row.cats].filter(k => !(CARTEIRA_CATEGORIES as readonly string[]).includes(k))];
  const ops = row.ops.filter(o => !hcat || o.cat === hcat);
  const paid = row.ops.filter(o => o.sit === "pago").length;
  const copy = async (text: string, label: string) => { try { await navigator.clipboard.writeText(text); flash(label); } catch { flash("Não foi possível copiar. Selecione e copie manualmente."); } };

  return <article className={`tf-panel cw-sheet${ok ? " is-contacted" : ""}`}>
    <button type="button" className="cw-back" onClick={onBack}>Voltar para a lista</button>
    <header className="cw-hero">
      <i className="cw-hero-avatar" aria-hidden="true">{ok ? <CheckCircle2 /> : initials(row.nome)}</i>
      <div className="cw-hero-id">
        <h2>{titleName(row.nome)}</h2>
        <p>{row.cpf ? <>CPF <b>{fmtCpf(row.cpf)}</b> <button type="button" className="cw-link" onClick={() => copy(row.cpf.replace(/\D/g, ""), "CPF copiado.")}>copiar</button></> : "CPF não informado"}
          {row.nasc && <> · Nascimento <b>{fmtDate(row.nasc)}</b> ({age(row.nasc)})</>}
          {corretor && <> · Corretor <b>{corretor}</b></>}</p>
        <div className="cw-hero-actions">
          {canAttend && (inKanban
            ? <button type="button" onClick={openKanban}><Columns3 aria-hidden="true" /> Já está no Kanban, abrir</button>
            : <button type="button" className="tf-primary" disabled={sending} onClick={async () => { setSending(true); await onKanban(); setSending(false); }}><Columns3 aria-hidden="true" /> {sending ? "Levando…" : "Atender no Kanban"}</button>)}
          <button type="button" onClick={openClient}>Abrir cadastro completo</button>
        </div>
      </div>
      <div className="cw-contact-box">
        <button type="button" className={`cw-contact-toggle${ok ? " is-on" : ""}`} aria-pressed={ok} onClick={() => onPatch({ ok: !ok })}><span aria-hidden="true" />Contato efetuado</button>
        {ok ? <>
          <small className="cw-contact-date">Marcado em {contact?.at ? new Date(contact.at).toLocaleDateString("pt-BR") : ""}{contact?.by ? ` por ${contact.by.split(" ")[0]}` : ""}</small>
          <div className="cw-results">{Object.entries(RESULT_LABEL).map(([k, label]) => <button key={k} type="button" className={`res-${k}${contact?.res === k ? " active" : ""}`} onClick={() => onPatch({ res: contact?.res === k ? "" : k })}>{label}</button>)}</div>
        </> : <small>Marque depois de falar com o cliente.</small>}
      </div>
    </header>

    <div className="cw-cols">
      <section className="cw-box" id="cw-talk">
        <header><h3>Falar com o cliente</h3><div className="cw-tabs" role="tablist"><button type="button" role="tab" aria-selected={tab === "msg"} className={tab === "msg" ? "active" : ""} onClick={() => setTab("msg")}><MessageCircle aria-hidden="true" /> Mensagem</button><button type="button" role="tab" aria-selected={tab === "audio"} className={tab === "audio" ? "active" : ""} onClick={() => setTab("audio")}><Headphones aria-hidden="true" /> Áudio</button></div></header>
        {tab === "msg" ? <>
          <div className="cw-row"><select aria-label="Mensagem pronta" value={templateId} onChange={e => chooseTemplate(e.target.value)}>{grouped.map(g => <optgroup key={g.label} label={g.label}>{g.items.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}</optgroup>)}</select><button type="button" onClick={() => copy(message, "Texto copiado.")}>Copiar texto</button></div>
          <textarea className="cw-message" value={message} onChange={e => setMessage(e.target.value)} aria-label="Texto da mensagem" />
          {mobiles.length ? <a className="cw-wa" href={whatsappLink(mobiles[0], message)} target="_blank" rel="noreferrer"><MessageCircle aria-hidden="true" /> Enviar no WhatsApp para {formatPhone(mobiles[0])}</a> : <p className="cw-hint">Sem celular para WhatsApp.</p>}
          <p className="cw-hint">O WhatsApp abre com o texto já escrito. Confira e envie.</p>
        </> : <AudioSender audios={audios} mainCat={mainCat} phone={mobiles[0]} flash={flash} />}
        <div className="cw-phones">{row.tels.length ? row.tels.map(t => <div key={t} className="cw-phone"><span><b>{formatPhone(t)}</b><small>{isMobile(t) ? "Celular" : "Fixo"} · {t}</small></span>
          {isMobile(t) ? <a className="cw-wa cw-wa-sm" href={whatsappLink(t, tab === "msg" ? message : "")} target="_blank" rel="noreferrer"><MessageCircle aria-hidden="true" /> Abrir conversa</a> : <a className="cw-call" href={`tel:+55${t}`}><Phone aria-hidden="true" /> Ligar</a>}
          <button type="button" onClick={() => copy(t, "Número copiado.")}>Copiar</button></div>) : <p className="cw-hint">Cliente sem telefone no cadastro. Inclua pelo cadastro completo.</p>}</div>
      </section>
      <div className="cw-side">
        <section className="cw-box"><header><h3>Resumo</h3></header>
          <div className="cw-kpis"><div><b>{row.ops.length}</b><small>{row.ops.length === 1 ? "operação registrada" : "operações registradas"}</small></div><div><b>{paid}</b><small>{paid === 1 ? "contrato pago" : "contratos pagos"}</small></div></div>
          <dl className="cw-facts"><dt>Última operação</dt><dd>{row.ult ? fmtDate(row.ult) : "sem data"}</dd><dt>Categorias</dt><dd>{cats.map(k => CARTEIRA_SHORT[k as keyof typeof CARTEIRA_SHORT] || k).join(", ") || "sem operações"}</dd><dt>Bancos</dt><dd className="cw-facts-banks">{row.bancos.size ? [...new Map([...row.bancos].map(b => [bankInfo(b)?.code || normBank(b), b])).entries()].map(([k, b]) => <CarteiraBankMark key={k} value={b} />) : "—"}</dd></dl>
        </section>
        <section className="cw-box"><header><h3>Anotações</h3></header>
          <textarea className="cw-note" value={note} placeholder="Ex.: ligar dia 10, quer simular portabilidade" onChange={e => setNote(e.target.value)} onBlur={() => { if (note !== (contact?.note || "")) void onPatch({ note }).then(saved => saved && flash("Anotação salva.")); }} />
          <p className="cw-hint">Salva ao sair do campo. Fica no sistema para toda a equipe.</p>
        </section>
      </div>
    </div>

    <section className="cw-box cw-history" id="cw-history">
      <header><div><small>HISTÓRICO</small><h3>Operações do cliente</h3></div><span className="cw-hist-total">{row.ops.length} {row.ops.length === 1 ? "operação" : "operações"}</span></header>
      {cats.length > 1 && <div className="cw-hist-filter">{[["", "Todas", row.ops.length] as const, ...cats.map(k => [k, CARTEIRA_SHORT[k as keyof typeof CARTEIRA_SHORT] || k, row.ops.filter(o => o.cat === k).length] as const)].map(([k, label, n]) => <button key={k || "todas"} type="button" className={hcat === k ? "active" : ""} onClick={() => setHcat(k)}>{label}<b>{n}</b></button>)}</div>}
      {!ops.length && <p className="cw-hist-empty">Nenhuma operação registrada para este cliente.</p>}
      {groupByYear(ops).map(([year, items]) => <div key={year} className="cw-hist-year">
        <h4><span>{year}</span><small>{items.length} {items.length === 1 ? "operação" : "operações"}</small></h4>
        <ol>{items.map((o, i) => {
          const original = o.product && normalizeText(o.product) !== normalizeText(o.tipo) ? o.product : "";
          // Planilhas antigas às vezes trocaram valor e parcela: a parcela nunca é maior que o valor do contrato.
          const [value, installment] = o.value && o.installment > o.value ? [o.installment, o.value] : [o.value, o.installment];
          // Linha da planilha sem produto, valor nem data (ex.: senha anotada): mostra como anotação.
          const isNote = (!o.product.trim() || o.product === "Operação") && !value && !o.date;
          return <li key={`${year}-${i}`} className={`sit-${o.sit}${isNote ? " is-note" : ""}${opMatches && opMatches(o) ? " is-match" : ""}`} style={{ "--op-cat": catColor(o.cat) } as React.CSSProperties}>
            <time dateTime={o.date || undefined}>{o.date ? <><b>{o.date.slice(8, 10)}</b><span>{MESES[Number(o.date.slice(5, 7)) - 1]}</span></> : <span>sem data</span>}</time>
            <div className="cw-hist-main">
              <p className="cw-hist-title"><strong>{isNote ? "Anotação da planilha" : prettyName(o.tipo) || "Registro sem produto"}</strong><em className="cw-hist-cat">{CARTEIRA_SHORT[o.cat as keyof typeof CARTEIRA_SHORT] || o.cat}</em></p>
              {original && <p className="cw-hist-original">Lançado como “{original}”</p>}
            </div>
            <div className="cw-hist-side">
              <span className="cw-hist-value-label">Valor do contrato</span>
              {value ? <b>{brl(value)}</b> : <b className="is-empty">—</b>}
              <span className={`cw-hist-sit sit-${o.sit}`} title={o.status || undefined}>{situationLabel(o)}</span>
              {canEdit && (o.editable
                ? <button type="button" className="cw-hist-edit" onClick={() => onEditOp(o)}><Pencil aria-hidden="true" /> Editar</button>
                : <button type="button" className="cw-hist-edit" onClick={openClient} title="Operação do sistema: edite pelo cadastro completo do cliente"><Pencil aria-hidden="true" /> Editar no cadastro</button>)}
            </div>
            {/* Ficha da operação: rótulo em destaque, informação abaixo, cada uma no seu campo. */}
            <dl className="cw-hist-grid">
              <div className="is-bank"><dt>Banco</dt><dd>{o.bank ? <CarteiraBank value={o.bank} /> : "Não informado"}</dd></div>
              <div><dt>Corretor</dt><dd>{o.producer ? titleName(o.producer) : "—"}</dd></div>
              <div><dt>Promotora</dt><dd>{o.promoter ? (o.promoter.includes("@") ? o.promoter.toLowerCase() : o.promoter.length <= 3 ? o.promoter.toUpperCase() : titleName(o.promoter)) : "—"}</dd></div>
              <div><dt>Parcela</dt><dd>{installment ? brl(installment) : "—"}</dd></div>
              <div><dt>Prazo</dt><dd>{o.term ? `${o.term} meses` : "—"}</dd></div>
            </dl>
          </li>;
        })}</ol>
      </div>)}
    </section>
  </article>;
}

function AudioSender({ audios, mainCat, phone, flash }: { audios: AudioItem[]; mainCat: string; phone?: string; flash: (text: string) => void }) {
  const list = useMemo(() => [...audios].sort((a, b) => Number(b.cat === mainCat) - Number(a.cat === mainCat)), [audios, mainCat]);
  const [id, setId] = useState(list[0]?.id || "");
  const current = list.find(a => a.id === id);
  if (!list.length) return <p className="cw-hint cw-audio-empty">Ainda não há áudios prontos. O administrador grava ou envia em <b>Mensagens e áudios</b>, no topo da Carteira.</p>;
  const file = async () => { const response = await fetch(`/api/carteira/audio?id=${encodeURIComponent(current!.id)}`); if (!response.ok) throw new Error(); const blob = await response.blob(); const ext = (current!.type.split("/")[1] || "ogg").split(";")[0].replace("mpeg", "mp3"); return new File([blob], `TF - ${current!.nome}.${ext}`, { type: current!.type }); };
  const share = async () => { try { const f = await file(); if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f], title: "TF Assessoria & Finanças" }); else flash("Este navegador não compartilha arquivos. Use Baixar áudio."); } catch { /* cancelado */ } };
  const download = async () => { try { const f = await file(); const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); if (phone) window.setTimeout(() => window.open(whatsappLink(phone), "_blank"), 400); flash("Áudio baixado. Arraste o arquivo para a conversa."); } catch { flash("Não foi possível baixar o áudio."); } };
  return <div className="cw-audio">
    <div className="cw-row"><select aria-label="Áudio pronto" value={id} onChange={e => setId(e.target.value)}>{list.map(a => <option key={a.id} value={a.id}>{a.nome}{a.cat ? ` (${CARTEIRA_SHORT[a.cat as keyof typeof CARTEIRA_SHORT] || a.cat})` : ""}</option>)}</select></div>
    {current && <audio controls preload="none" src={`/api/carteira/audio?id=${encodeURIComponent(current.id)}`} />}
    <div className="cw-row">{typeof navigator !== "undefined" && "canShare" in navigator && <button type="button" className="cw-wa-btn" onClick={share}><MessageCircle aria-hidden="true" /> Compartilhar no WhatsApp</button>}<button type="button" onClick={download}><Download aria-hidden="true" /> Baixar áudio{phone ? " e abrir conversa" : ""}</button></div>
    <p className="cw-hint">O WhatsApp não anexa áudio por link. Use Compartilhar e escolha o WhatsApp, ou baixe o áudio e arraste o arquivo para a conversa.</p>
  </div>;
}

function MessagesManager({ templates, setTemplates, audios, setAudios, close, flash }: {
  templates: CarteiraTemplate[]; setTemplates: (t: CarteiraTemplate[]) => void; audios: AudioItem[]; setAudios: (a: AudioItem[]) => void; close: () => void; flash: (text: string) => void;
}) {
  const [tab, setTab] = useState<"txt" | "aud">("txt");
  const [draft, setDraft] = useState<CarteiraTemplate[]>(templates);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const order = ["", ...CARTEIRA_CATEGORIES] as string[];
  const sorted = draft.map((t, i) => ({ t, i })).sort((a, b) => order.indexOf(a.t.cat) - order.indexOf(b.t.cat) || a.i - b.i);
  const save = async (reset = false) => {
    setSaving(true); setError("");
    const response = await fetch("/api/carteira", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(reset ? { reset: true } : { templates: draft }) });
    const body = await response.json().catch(() => ({}));
    setSaving(false);
    if (!response.ok) { setError(body.error || "Não foi possível salvar as mensagens."); return; }
    setTemplates(body.templates); setDraft(body.templates); flash(reset ? "Mensagens padrão restauradas." : "Mensagens salvas.");
  };
  const update = (i: number, change: Partial<CarteiraTemplate>) => setDraft(d => d.map((t, j) => j === i ? { ...t, ...change } : t));
  return <div className="tf-modal-back" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) close(); }}>
    <section className="tf-modal cw-manager" role="dialog" aria-modal="true" aria-label="Mensagens e áudios">
      <button type="button" className="tf-modal-close" aria-label="Fechar" onClick={close}>×</button>
      <small>CARTEIRA</small><h2>Mensagens e áudios</h2>
      <p>Use {"{nome}"} para o primeiro nome do cliente, {"{banco}"} para o último banco e {"{corretor}"} para o corretor. A assinatura “Thiago Oliveira, TF Assessoria & Finanças, melhor que banco!” entra no final de toda mensagem.</p>
      <div className="cw-tabs" role="tablist"><button type="button" role="tab" aria-selected={tab === "txt"} className={tab === "txt" ? "active" : ""} onClick={() => setTab("txt")}>Mensagens de texto</button><button type="button" role="tab" aria-selected={tab === "aud"} className={tab === "aud" ? "active" : ""} onClick={() => setTab("aud")}>Áudios</button></div>
      {tab === "txt" ? <>
        <div className="cw-manager-list">{sorted.map(({ t, i }, n) => { const head = n === 0 || t.cat !== sorted[n - 1].t.cat; return <div key={t.id}>
          {head && <h4>{t.cat || "Gerais, para qualquer cliente"}</h4>}
          <div className="cw-tpl"><div className="cw-row"><input value={t.nome} aria-label="Nome da mensagem" onChange={e => update(i, { nome: e.target.value })} /><select aria-label="Categoria" value={t.cat} onChange={e => update(i, { cat: e.target.value })}><option value="">Para qualquer cliente</option>{CARTEIRA_CATEGORIES.map(k => <option key={k} value={k}>{k}</option>)}</select><button type="button" aria-label={`Excluir ${t.nome}`} onClick={() => setDraft(d => d.filter((_, j) => j !== i))}><Trash2 aria-hidden="true" /></button></div>
            <textarea value={t.txt} aria-label="Texto" onChange={e => update(i, { txt: e.target.value })} /></div></div>; })}</div>
        {error && <p className="cw-error" role="alert">{error}</p>}
        <footer className="cw-manager-foot"><button type="button" onClick={() => setDraft(d => [{ id: `t${Date.now()}`, cat: "", nome: "Nova mensagem", txt: "Olá, {nome}! Aqui é o Thiago, da TF Assessoria & Finanças.\n\n" }, ...d])}>Nova mensagem</button><button type="button" onClick={() => { if (window.confirm("Restaurar as mensagens padrão? As alterações nos textos serão apagadas.")) void save(true); }}>Restaurar padrão</button><button type="button" className="tf-primary" disabled={saving} onClick={() => save()}>{saving ? "Salvando…" : "Salvar mensagens"}</button></footer>
      </> : <AudioManager audios={audios} setAudios={setAudios} flash={flash} />}
    </section>
  </div>;
}

function AudioManager({ audios, setAudios, flash }: { audios: AudioItem[]; setAudios: (a: AudioItem[]) => void; flash: (text: string) => void }) {
  const [nome, setNome] = useState(""), [cat, setCat] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [recording, setRecording] = useState(false), [seconds, setSeconds] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null), timer = useRef<number | undefined>(undefined);
  const upload = async (file: Blob, name: string) => {
    setBusy(true); setError("");
    const form = new FormData(); form.append("file", file, name); form.append("nome", nome.trim() || name.replace(/\.[^.]+$/, "")); form.append("cat", cat);
    const response = await fetch("/api/carteira/audio", { method: "POST", body: form });
    const body = await response.json().catch(() => ({}));
    setBusy(false);
    if (!response.ok) { setError(body.error || "Não foi possível salvar o áudio."); return; }
    setAudios([body.audio, ...audios]); setNome(""); flash("Áudio salvo.");
  };
  const record = async () => {
    if (recording) { recorder.current?.stop(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = ["audio/ogg;codecs=opus", "audio/webm;codecs=opus", "audio/webm"].find(t => window.MediaRecorder?.isTypeSupported(t));
      const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined); const chunks: Blob[] = [];
      rec.ondataavailable = e => chunks.push(e.data);
      rec.onstop = () => { stream.getTracks().forEach(t => t.stop()); window.clearInterval(timer.current); setRecording(false); const mime = rec.mimeType || "audio/webm"; void upload(new Blob(chunks, { type: mime }), `gravacao.${mime.includes("ogg") ? "ogg" : "webm"}`); };
      recorder.current = rec; rec.start(); setRecording(true); setSeconds(0); const start = Date.now(); timer.current = window.setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 300);
    } catch { setError("O navegador não liberou o microfone. Permita o acesso e tente de novo."); }
  };
  const remove = async (a: AudioItem) => { if (!window.confirm(`Excluir o áudio "${a.nome}"?`)) return; const response = await fetch(`/api/carteira/audio?id=${encodeURIComponent(a.id)}`, { method: "DELETE" }); if (response.ok) { setAudios(audios.filter(x => x.id !== a.id)); flash("Áudio excluído."); } };
  const rename = async (a: AudioItem, change: Partial<AudioItem>) => { setAudios(audios.map(x => x.id === a.id ? { ...x, ...change } : x)); await fetch("/api/carteira/audio", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: a.id, ...change }) }); };
  return <div className="cw-audio-manager">
    <div className="cw-tpl"><div className="cw-row"><input value={nome} onChange={e => setNome(e.target.value)} placeholder="Nome do áudio (ex.: Oferta INSS margem nova)" aria-label="Nome do áudio" /><select aria-label="Categoria do áudio" value={cat} onChange={e => setCat(e.target.value)}><option value="">Para qualquer cliente</option>{CARTEIRA_CATEGORIES.map(k => <option key={k} value={k}>{k}</option>)}</select></div>
      <div className="cw-row">
        <button type="button" className="tf-primary" disabled={busy} onClick={record}>{recording ? <><Square aria-hidden="true" /> Parar e salvar ({Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")})</> : <><Mic aria-hidden="true" /> Gravar áudio</>}</button>
        <label className="cw-upload"><Upload aria-hidden="true" /> Enviar arquivo de áudio<input type="file" accept="audio/*" hidden onChange={e => { const file = e.target.files?.[0]; if (file) void upload(file, file.name); e.target.value = ""; }} /></label>
        {busy && <span className="cw-hint">Salvando…</span>}
      </div>
      <p className="cw-hint">Grave pelo microfone do computador ou envie um áudio pronto (mp3, ogg, m4a, opus), até 4 MB. O áudio fica salvo no sistema e aparece para toda a equipe.</p>
      {error && <p className="cw-error" role="alert">{error}</p>}
    </div>
    {audios.length ? audios.map(a => <div className="cw-tpl" key={a.id}><div className="cw-row"><input defaultValue={a.nome} aria-label="Nome do áudio" onBlur={e => { if (e.target.value.trim() && e.target.value !== a.nome) void rename(a, { nome: e.target.value.trim() }); }} /><select aria-label="Categoria" value={a.cat} onChange={e => void rename(a, { cat: e.target.value })}><option value="">Para qualquer cliente</option>{CARTEIRA_CATEGORIES.map(k => <option key={k} value={k}>{k}</option>)}</select><button type="button" aria-label={`Excluir ${a.nome}`} onClick={() => remove(a)}><Trash2 aria-hidden="true" /></button></div><audio controls preload="none" src={`/api/carteira/audio?id=${encodeURIComponent(a.id)}`} /></div>)
      : <p className="cw-hint">Nenhum áudio salvo ainda. Dica: use os textos das mensagens como roteiro e grave com a sua voz, de forma natural.</p>}
  </div>;
}

function HistoryImport({ onDone, flash }: { onDone: () => void; flash: (text: string) => void }) {
  const [progress, setProgress] = useState<{ done: number; total: number; newClients: number; newOps: number; skipped: number } | null>(null);
  const [error, setError] = useState("");
  const run = async (file: File) => {
    setError("");
    let list: unknown;
    try { list = JSON.parse(await file.text()); } catch { setError("Arquivo inválido. Envie o arquivo “Base historica TF.json”."); return; }
    if (!Array.isArray(list) || !list.length || !list.every(item => item && typeof item === "object" && "nome" in item)) { setError("Este arquivo não é a base histórica da TF."); return; }
    const total = list.length, acc = { done: 0, total, newClients: 0, newOps: 0, skipped: 0 };
    setProgress({ ...acc });
    // Lotes pequenos: cada cliente é gravado numa transação curta no servidor.
    for (let i = 0; i < total;) {
      const batch = list.slice(i, i + 25);
      let body: Record<string, number> = {};
      for (let attempt = 0; ; attempt++) {
        const response = await fetch("/api/carteira/historico", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ clients: batch }) }).catch(() => null);
        body = response ? await response.json().catch(() => ({})) : {};
        if (response?.ok) break;
        if (attempt === 4) { setError(`A importação parou no cliente ${i + 1} de ${total}. Envie o arquivo de novo: o que já entrou não é duplicado.`); return; }
        await new Promise(resolve => setTimeout(resolve, 2000 * (attempt + 1)));
      }
      const processed = Math.max(1, Math.min(batch.length, Number(body.processed) || batch.length));
      i += processed;
      acc.done = Math.min(total, i); acc.newClients += body.newClients || 0; acc.newOps += body.newOps || 0; acc.skipped += body.skippedOps || 0;
      setProgress({ ...acc });
    }
    await fetch("/api/carteira/historico", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ finished: true }) });
    flash(`Base histórica importada: ${acc.newClients} clientes novos e ${acc.newOps} operações.`);
    onDone();
  };
  const running = progress && progress.done < progress.total && !error;
  return <div className="tf-panel cw-import">
    <Database aria-hidden="true" />
    <div><h3>Base histórica ainda não está no sistema</h3>
      <p>Envie o arquivo “Base historica TF.json” para trazer os clientes e as operações das planilhas antigas. As operações entram como histórico: não mudam Produção, Comissões nem Relatórios, e clientes com o mesmo CPF não são duplicados.</p>
      {progress && <p className="cw-import-progress">{running ? "Importando" : "Concluído"}: {progress.done.toLocaleString("pt-BR")} de {progress.total.toLocaleString("pt-BR")} clientes · {progress.newClients.toLocaleString("pt-BR")} novos · {progress.newOps.toLocaleString("pt-BR")} operações{progress.skipped ? ` · ${progress.skipped.toLocaleString("pt-BR")} já existiam` : ""}</p>}
      {error && <p className="cw-error" role="alert">{error}</p>}
    </div>
    <label className={`cw-upload cw-import-btn${running ? " is-busy" : ""}`}><Upload aria-hidden="true" /> {running ? "Importando…" : "Enviar arquivo"}<input type="file" accept="application/json,.json" hidden disabled={Boolean(running)} onChange={e => { const f = e.target.files?.[0]; if (f) void run(f); e.target.value = ""; }} /></label>
  </div>;
}
