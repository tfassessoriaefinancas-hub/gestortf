"use client";
// Proposta completa do simulador, em 4 etapas no padrão das propostas de financiamento dos bancos:
// 1 Veículo (placa digitada; marca, modelo e ano escolhidos na tabela FIPE, que traz o valor FIPE), 2 Cliente, 3 Endereço (pelo CEP) e renda,
// 4 Documentos e revisão. Nenhum banco aparece para o vendedor; o retorno só aparece para o administrador.
import { useEffect, useMemo, useRef, useState } from "react";
import { simFetch } from "./simulador-fetch";
import { ArrowLeft, Check, LoaderCircle, Search, TriangleAlert, Upload, X } from "lucide-react";
import { formatMoney } from "@/lib/money";
import type { ResumoEnvio } from "@/lib/simulador-whatsapp";
import { MODALIDADES, PRAZOS, RETORNO_PERCENT, cnpjValido, cpfValido, etapaDaProposta, nomeModalidade, retornoPrevisto, simularPrazos, type Modalidade } from "@/lib/simulador";

type Valores = { modalidade: Modalidade; valorVeiculo: number; entrada: number; credito: number; prazo: number };
type PropostaResumo = { id: number; cpf: string; cliente: string; stage: string; status: string };
type Item = { codigo: string; nome: string };
type Props = {
  taxasMedias: Record<Modalidade, number | null>; valores: Valores; onValores: (v: Valores) => void; admin: boolean;
  propostas: PropostaResumo[]; onEnviado: (id: number, cliente: string, resumo: ResumoEnvio) => void; onCancelar: () => void; onVerPropostas: () => void;
};

const digits = (v: string) => v.replace(/\D/g, "");
const centsToMoney = (c: number) => formatMoney(c / 100);
const moneyCents = (v: string) => Number(digits(v).slice(0, 11) || 0);
const maskMoney = (v: string) => (digits(v) ? centsToMoney(moneyCents(v)) : "");
const maskCpf = (v: string) => digits(v).slice(0, 11).replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
const maskCnpj = (v: string) => digits(v).slice(0, 14).replace(/^(\d{2})(\d)/, "$1.$2").replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d)/, ".$1/$2").replace(/(\d{4})(\d)/, "$1-$2");
const maskCep = (v: string) => digits(v).slice(0, 8).replace(/(\d{5})(\d)/, "$1-$2");
const maskPhone = (v: string) => { const d = digits(v).slice(0, 11); if (d.length <= 2) return d; if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`; if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`; return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`; };
// Placa no padrão antigo (ABC-1234) ou Mercosul (ABC1D23).
const maskPlaca = (v: string) => {
  let o = "";
  for (const c of v.toUpperCase().replace(/[^A-Z0-9]/g, "")) {
    const i = o.length;
    if (i < 3 ? /[A-Z]/.test(c) : i === 4 ? true : /\d/.test(c)) o += c;
    if (o.length === 7) break;
  }
  return /^[A-Z]{3}\d{2}/.test(o) ? `${o.slice(0, 3)}-${o.slice(3)}` : o;
};
const placaLimpa = (v: string) => v.replace(/[^A-Z0-9]/g, "");

const idade = (iso: string) => { const d = new Date(`${iso}T12:00:00`); if (!Number.isFinite(d.getTime())) return -1; const h = new Date(); let a = h.getFullYear() - d.getFullYear(); if (h < new Date(h.getFullYear(), d.getMonth(), d.getDate())) a--; return a; };
const primeiroNome = (v: string) => (v.trim().split(/\s+/)[0] || "").toLocaleLowerCase("pt-BR").replace(/^./, c => c.toLocaleUpperCase("pt-BR"));

const UFS = ["AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"];
const ESTADO_CIVIL = ["Solteiro(a)", "Casado(a)", "União estável", "Divorciado(a)", "Separado(a)", "Viúvo(a)"];
const ESCOLARIDADE = ["Fundamental incompleto", "Fundamental completo", "Médio incompleto", "Médio completo", "Superior incompleto", "Superior completo", "Pós-graduação"];
const RESIDENCIA = ["Própria quitada", "Própria financiada", "Alugada", "Com pais ou familiares", "Cedida", "Funcional"];
const TEMPO = ["Menos de 1 ano", "1 a 2 anos", "2 a 5 anos", "5 a 10 anos", "Mais de 10 anos"];
const OCUPACAO = ["Assalariado (CLT)", "Funcionário público", "Autônomo", "Empresário", "Profissional liberal", "Aposentado ou pensionista"];
const PROFISSOES = ["Administrador", "Advogado", "Agricultor", "Analista", "Assistente administrativo", "Atendente", "Auxiliar de produção", "Autônomo", "Balconista", "Cabeleireiro", "Caixa", "Comerciante", "Contador", "Cozinheiro", "Eletricista", "Empresário", "Enfermeiro", "Engenheiro", "Estudante", "Farmacêutico", "Gerente", "Mecânico", "Médico", "Militar", "Motorista", "Motorista de aplicativo", "Operador de máquinas", "Pedreiro", "Pescador", "Policial", "Professor", "Representante comercial", "Servidor público", "Técnico", "Vendedor", "Vigilante"];
const CARROCERIA = { carro: ["Hatchback", "Sedã", "SUV", "Picape", "Minivan", "Perua", "Cupê", "Furgão"], moto: ["Street", "Trail", "Scooter", "Esportiva", "Custom", "Naked"] };
const COMBUSTIVEL = ["Flex (Etanol/Gasolina)", "Gasolina", "Etanol", "Diesel", "Híbrido", "Elétrico", "GNV"];
const CAMBIO = ["Manual", "Automático", "CVT", "Automatizado"];
const DOCUMENTOS = [
  { id: "identidade", nome: "RG ou CNH do cliente" },
  { id: "comprovante_residencia", nome: "Comprovante de residência" },
  { id: "comprovante_renda", nome: "Comprovante de renda" },
  { id: "crlv", nome: "Documento do veículo (CRLV)" },
];
const ETAPAS_FORM = ["Dados do veículo", "Dados do cliente", "Endereço e renda", "Documentos e revisão"];
const OBRIGATORIO = "Campo obrigatório!";

const VAZIO = {
  tipoVeiculo: "carro", placa: "", marca: "", modelo: "", carroceria: "", anoModelo: "", anoFabricacao: "", versao: "", combustivel: "", cambio: "", ufLicenciamento: "", zeroKm: "nao", fipeCodigo: "", fipeValor: "",
  tipoPessoa: "pf", documento: "", nome: "", email: "", telefone: "", nascimento: "", sexo: "", mae: "", rg: "", rgOrgao: "", estadoCivil: "", escolaridade: "", naturalidadeUf: "", naturalidadeCidade: "", cnh: "sim",
  responsavelNome: "", responsavelCpf: "", refNome: "", refTelefone: "",
  cep: "", logradouro: "", numero: "", complemento: "", bairro: "", cidade: "", uf: "", tipoResidencia: "", tempoResidencia: "",
  ocupacao: "", profissao: "", empresa: "", admissao: "", renda: "", outrasRendas: "", pep: "nao", obs: "",
};
type Form = typeof VAZIO;
type Chave = keyof Form;

function Campo({ id, rotulo, erro, wide, children, limpar }: { id: string; rotulo: string; erro?: string; wide?: boolean; children: React.ReactNode; limpar?: (() => void) | false }) {
  return <div className={`pf${wide ? " wide" : ""}${erro ? " is-err" : ""}`}>
    <label htmlFor={id}>{rotulo}</label>
    {children}
    {limpar && <button type="button" className="pf-clear" onClick={limpar} aria-label={`Limpar ${rotulo}`}><X size={15} /></button>}
    {erro && <em className="pf-tip" role="alert">{erro}</em>}
  </div>;
}

function Opcoes({ lista, vazio = "Selecione" }: { lista: string[]; vazio?: string }) {
  return <><option value="">{vazio}</option>{lista.map(item => <option key={item} value={item}>{item}</option>)}</>;
}

async function consulta<T>(query: string): Promise<T | null> {
  try { const r = await simFetch(`/api/simulador/consulta?${query}`); return r.ok ? await r.json() as T : null; } catch { return null; }
}

export default function PropostaWizard({ taxasMedias, valores, onValores, admin, propostas, onEnviado, onCancelar, onVerPropostas }: Props) {
  const [f, setF] = useState<Form>(VAZIO);
  const [passo, setPasso] = useState(0);
  const [tentou, setTentou] = useState<boolean[]>([false, false, false, false]);
  const [cepInfo, setCepInfo] = useState<{ estado: "" | "buscando" | "ok" | "erro"; texto: string }>({ estado: "", texto: "" });
  const [fipe, setFipe] = useState<{ marcas: Item[]; modelos: Item[]; anos: Item[]; marca: string; modelo: string; ano: string; carregando: boolean; falhou: boolean }>({ marcas: [], modelos: [], anos: [], marca: "", modelo: "", ano: "", carregando: false, falhou: false });
  const [manual, setManual] = useState(false);
  const [docs, setDocs] = useState<Record<string, File[]>>({});
  const [enviando, setEnviando] = useState(false), [erroEnvio, setErroEnvio] = useState("");
  const topo = useRef<HTMLDivElement>(null);
  const ultimoCep = useRef("");

  const { modalidade, valorVeiculo, entrada, credito, prazo } = valores;
  const refin = modalidade === "refinanciamento", pj = f.tipoPessoa === "pj";
  const valor = (refin ? credito : Math.max(0, valorVeiculo - entrada)) / 100;
  const parcela = simularPrazos(taxasMedias?.[modalidade] ?? null, valor, [prazo])[0]?.parcela || 0;
  const muda = (patch: Partial<Valores>) => onValores({ ...valores, ...patch });
  const set = (k: Chave, v: string) => setF(x => ({ ...x, [k]: v }));
  const on = (k: Chave) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => set(k, e.target.value);

  // CEP: com 8 dígitos, preenche rua, bairro, cidade e estado. Número e complemento ficam com o vendedor.
  useEffect(() => {
    const cep = digits(f.cep);
    if (cep.length !== 8 || cep === ultimoCep.current) return;
    ultimoCep.current = cep;
    setCepInfo({ estado: "buscando", texto: "Buscando o endereço…" });
    consulta<{ endereco: { logradouro: string; bairro: string; cidade: string; uf: string } }>(`cep=${cep}`).then(r => {
      if (ultimoCep.current !== cep) return;
      if (!r?.endereco) { setCepInfo({ estado: "erro", texto: "CEP não encontrado. Preencha o endereço." }); return; }
      setF(x => ({ ...x, logradouro: r.endereco.logradouro || x.logradouro, bairro: r.endereco.bairro || x.bairro, cidade: r.endereco.cidade, uf: r.endereco.uf }));
      setCepInfo({ estado: "ok", texto: "Endereço preenchido pelo CEP. Falta o número." });
    });
  }, [f.cep]);

  // Tabela FIPE: marca, depois modelo e versão, depois ano. O valor FIPE vem junto.
  const limpaVeiculo = () => setF(x => ({ ...x, marca: "", modelo: "", versao: "", anoModelo: "", combustivel: "", fipeCodigo: "", fipeValor: "" }));
  useEffect(() => {
    let vivo = true;
    setFipe(x => ({ ...x, marcas: [], modelos: [], anos: [], marca: "", modelo: "", ano: "", carregando: true, falhou: false }));
    consulta<{ itens: Item[] }>(`fipe=marcas&tipo=${f.tipoVeiculo}`).then(r => {
      if (!vivo) return;
      const marcas = r?.itens || [];
      setFipe(x => ({ ...x, marcas, carregando: false, falhou: !marcas.length }));
      if (!marcas.length) setManual(true);
    });
    return () => { vivo = false; };
  }, [f.tipoVeiculo]);
  const escolheMarca = async (marca: string) => {
    limpaVeiculo();
    setFipe(x => ({ ...x, marca, modelo: "", ano: "", modelos: [], anos: [], carregando: Boolean(marca) }));
    const r = marca ? await consulta<{ itens: Item[] }>(`fipe=modelos&tipo=${f.tipoVeiculo}&marca=${marca}`) : null;
    setFipe(x => ({ ...x, modelos: r?.itens || [], carregando: false }));
  };
  const escolheModelo = async (modelo: string) => {
    limpaVeiculo();
    setFipe(x => ({ ...x, modelo, ano: "", anos: [], carregando: Boolean(modelo) }));
    const r = modelo ? await consulta<{ itens: Item[] }>(`fipe=anos&tipo=${f.tipoVeiculo}&marca=${fipe.marca}&modelo=${modelo}`) : null;
    setFipe(x => ({ ...x, anos: r?.itens || [], carregando: false }));
  };
  const escolheAno = async (ano: string) => {
    limpaVeiculo();
    setFipe(x => ({ ...x, ano, carregando: Boolean(ano) }));
    const r = ano ? await consulta<{ preco: { codigo: string; modelo: string; marca: string; anoModelo: string; combustivel: string; valor: number } }>(`fipe=preco&tipo=${f.tipoVeiculo}&marca=${fipe.marca}&modelo=${fipe.modelo}&ano=${ano}`) : null;
    setFipe(x => ({ ...x, carregando: false }));
    if (!r?.preco) return;
    const p = r.preco, [modelo, ...resto] = p.modelo.split(/\s+/);
    setF(x => ({ ...x, marca: p.marca.toUpperCase(), modelo: (modelo || "").toUpperCase(), versao: resto.join(" ").toUpperCase(), anoModelo: p.anoModelo, anoFabricacao: x.anoFabricacao || p.anoModelo, combustivel: COMBUSTIVEL.find(c => c.toLowerCase().startsWith(p.combustivel.toLowerCase().slice(0, 4))) || p.combustivel, fipeCodigo: p.codigo, fipeValor: String(p.valor) }));
    const cents = Math.round(p.valor * 100);
    if (cents > 0 && !valorVeiculo) muda({ valorVeiculo: cents, entrada: Math.min(entrada, cents), credito: Math.min(credito || Math.round(cents * 0.4), cents) });
  };

  const repetidas = useMemo(() => {
    const doc = digits(f.documento);
    if (doc.length < 11) return [];
    return propostas.filter(p => digits(p.cpf) === doc && !etapaDaProposta(p.stage, p.status).encerrada);
  }, [f.documento, propostas]);

  // Erros de cada etapa. Só aparecem depois que o vendedor tenta continuar.
  const erros = useMemo(() => {
    const e: Partial<Record<Chave | "valorVeiculo" | "valor" | "prazo", string>>[] = [{}, {}, {}, {}];
    const req = (i: number, k: Chave) => { if (!String(f[k]).trim()) e[i][k] = OBRIGATORIO; };
    const zero = !refin && f.zeroKm === "sim";
    if (!zero || refin) { if (!f.placa) e[0].placa = OBRIGATORIO; else if (!/^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(placaLimpa(f.placa))) e[0].placa = "Placa inválida"; }
    (["marca", "modelo", "anoModelo", "anoFabricacao", "ufLicenciamento"] as Chave[]).forEach(k => req(0, k));
    if (!(valorVeiculo > 0)) e[0].valorVeiculo = OBRIGATORIO;
    if (!(valor > 0)) e[0].valor = refin ? "Informe o crédito desejado" : "A entrada não pode ser o valor todo";
    if (pj) {
      if (!cnpjValido(f.documento)) e[1].documento = f.documento ? "CNPJ inválido" : OBRIGATORIO;
      if (f.nome.trim().length < 3) e[1].nome = OBRIGATORIO;
      if (!cpfValido(f.responsavelCpf)) e[1].responsavelCpf = f.responsavelCpf ? "CPF inválido" : OBRIGATORIO;
      req(1, "responsavelNome"); req(1, "nascimento");
    } else {
      if (!cpfValido(f.documento)) e[1].documento = f.documento ? "CPF inválido" : OBRIGATORIO;
      if (f.nome.trim().split(/\s+/).length < 2) e[1].nome = f.nome ? "Nome e sobrenome" : OBRIGATORIO;
      if (!f.nascimento) e[1].nascimento = OBRIGATORIO; else if (idade(f.nascimento) < 18 || idade(f.nascimento) > 90) e[1].nascimento = "Data inválida";
      (["sexo", "mae", "rg", "estadoCivil", "naturalidadeUf", "naturalidadeCidade"] as Chave[]).forEach(k => req(1, k));
    }
    if (digits(f.telefone).length < 10) e[1].telefone = f.telefone ? "Telefone com DDD" : OBRIGATORIO;
    if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) e[1].email = "E-mail inválido";
    if (f.refNome.trim().split(/\s+/).length < 2) e[1].refNome = OBRIGATORIO;
    if (digits(f.refTelefone).length < 10) e[1].refTelefone = OBRIGATORIO;
    if (digits(f.cep).length !== 8) e[2].cep = OBRIGATORIO;
    (["logradouro", "numero", "bairro", "cidade", "uf"] as Chave[]).forEach(k => req(2, k));
    if (!pj) {
      (["tipoResidencia", "tempoResidencia", "ocupacao", "profissao"] as Chave[]).forEach(k => req(2, k));
      if (["Assalariado (CLT)", "Funcionário público"].includes(f.ocupacao)) { req(2, "empresa"); req(2, "admissao"); }
    }
    if (!(moneyCents(f.renda) > 0)) e[2].renda = OBRIGATORIO;
    return e;
  }, [f, valorVeiculo, valor, refin, pj]);
  const erro = (i: number, k: string) => (tentou[i] ? (erros[i] as Record<string, string>)[k] : undefined);
  const etapaOk = (i: number) => Object.keys(erros[i]).length === 0;

  const irPara = (n: number) => { setPasso(n); requestAnimationFrame(() => topo.current?.scrollIntoView({ behavior: "smooth", block: "start" })); };
  const continuar = () => {
    setTentou(t => t.map((v, i) => (i === passo ? true : v)));
    if (!etapaOk(passo)) { requestAnimationFrame(() => document.querySelector(".pw .pf.is-err input, .pw .pf.is-err select")?.scrollIntoView({ behavior: "smooth", block: "center" })); return; }
    if (passo < 3) irPara(passo + 1);
  };
  const voltar = () => (passo ? irPara(passo - 1) : onCancelar());

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passo < 3) { continuar(); return; }
    const pendente = [0, 1, 2].find(i => !etapaOk(i));
    if (pendente !== undefined) { setTentou([true, true, true, true]); irPara(pendente); return; }
    if (enviando) return;
    setErroEnvio(""); setEnviando(true);
    try {
      const veiculo = [f.marca, f.modelo, f.versao].filter(Boolean).join(" ");
      const proposta = {
        ...f, placa: placaLimpa(f.placa), modalidade, prazo, cpf: f.documento, veiculo, ano: [f.anoFabricacao, f.anoModelo].filter(Boolean).join("/"), zeroKm: !refin && f.zeroKm === "sim",
        renda: moneyCents(f.renda) / 100, outrasRendas: moneyCents(f.outrasRendas) / 100, fipeValor: Number(f.fipeValor) || 0, cnh: f.cnh === "sim", pep: f.pep === "sim",
        valorVeiculo: valorVeiculo / 100, entrada: refin ? 0 : entrada / 100, credito: refin ? credito / 100 : 0,
      };
      const r = await simFetch("/api/simulador", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ acao: "proposta", proposta }) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error || "Não foi possível enviar.");
      for (const [tipo, arquivos] of Object.entries(docs)) for (const arquivo of arquivos) {
        const form = new FormData(); form.append("dealId", String(data.id)); form.append("documentType", tipo); form.append("file", arquivo);
        await simFetch("/api/simulador/documento", { method: "POST", body: form }).catch(() => null);
      }
      onEnviado(data.id, primeiroNome(pj ? f.responsavelNome || f.nome : f.nome), {
        modalidade, cliente: f.nome.trim(), veiculo, ano: [f.anoFabricacao, f.anoModelo].filter(Boolean).join("/"), placa: placaLimpa(f.placa),
        valorVeiculo, entrada: refin ? 0 : entrada, credito: refin ? credito : 0, financiado: Math.round(valor * 100), prazo, parcela,
      });
    } catch (error) { setErroEnvio(error instanceof Error ? error.message : "Não foi possível enviar."); }
    finally { setEnviando(false); }
  };

  const select = (i: number, k: Chave, rotulo: string, lista: string[], wide = false, limpar = false) => <Campo id={`pw-${k}`} rotulo={rotulo} erro={erro(i, k)} wide={wide} limpar={limpar && Boolean(f[k]) && (() => set(k, ""))}>
    <select id={`pw-${k}`} value={f[k]} onChange={on(k)} className={f[k] ? "" : "is-empty"}><Opcoes lista={f[k] && !lista.includes(f[k]) ? [f[k], ...lista] : lista} /></select>
  </Campo>;
  const texto = (i: number, k: Chave, rotulo: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}, wide = false, limpar = false, mascara?: (v: string) => string) => <Campo id={`pw-${k}`} rotulo={rotulo} erro={erro(i, k)} wide={wide} limpar={limpar && Boolean(f[k]) && (() => set(k, ""))}>
    <input id={`pw-${k}`} value={f[k]} onChange={e => set(k, mascara ? mascara(e.target.value) : e.target.value)} autoComplete="off" {...extra} />
  </Campo>;
  const dinheiro = (i: number, rotulo: string, cents: number, onCents: (n: number) => void, chaveErro: string, wide = false) => <Campo id={`pw-${chaveErro}`} rotulo={rotulo} erro={erro(i, chaveErro)} wide={wide}>
    <input id={`pw-${chaveErro}`} inputMode="numeric" value={cents ? centsToMoney(cents) : ""} placeholder="R$ 0,00" onChange={e => onCents(moneyCents(e.target.value))} />
  </Campo>;
  const info = (x: { estado: string; texto: string }) => x.texto ? <p className={`pw-info is-${x.estado}`} role="status">{x.estado === "buscando" ? <LoaderCircle size={15} className="pw-spin" /> : x.estado === "ok" ? <Check size={15} /> : <TriangleAlert size={15} />}{x.texto}</p> : null;
  const linhas = (lista: [string, string | number | false | undefined][]) => <dl>{lista.filter(([, v]) => v !== false && v !== undefined && String(v).trim()).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
  const fipeValor = Number(f.fipeValor) || 0;

  return <form className="sm-card pw" onSubmit={enviar} noValidate>
    <div className="pw-top" ref={topo}>
      <div className="pw-titlebar"><h2>Proposta completa</h2><span className="pw-mod">{nomeModalidade(modalidade)}</span><button type="button" className="pw-x" onClick={onCancelar} aria-label="Fechar proposta"><X size={20} /></button></div>
      <div className="pw-progress">
        <button type="button" className="pw-back" onClick={voltar} aria-label={passo ? "Voltar uma etapa" : "Voltar para a simulação"}><ArrowLeft size={20} /></button>
        <div className="pw-bar" aria-hidden="true">{ETAPAS_FORM.map((_, i) => <i key={i} className={i < passo ? "done" : i === passo ? "now" : ""} />)}</div>
        <b aria-label={`Etapa ${passo + 1} de 4`}>{passo + 1}/4</b>
      </div>
    </div>

    {passo === 0 && <div className="pw-step" key="veiculo">
      <div className="pw-mode" role="radiogroup" aria-label="Modalidade">{MODALIDADES.map(m => <button key={m.id} type="button" role="radio" aria-checked={modalidade === m.id} className={modalidade === m.id ? "is-on" : ""} onClick={() => muda({ modalidade: m.id, credito: Math.min(credito || Math.round(valorVeiculo * 0.4), valorVeiculo) })}>{m.label}</button>)}</div>
      <h3>Dados do veículo</h3>
      <div className="pw-grid">
        <Campo id="pw-tipoVeiculo" rotulo="Tipo de veículo" wide><select id="pw-tipoVeiculo" value={f.tipoVeiculo} onChange={e => { set("tipoVeiculo", e.target.value); set("carroceria", ""); }}><option value="carro">Carro</option><option value="moto">Moto</option></select></Campo>
        {!refin && <div className="pf-toggle wide" role="radiogroup" aria-label="Condição do veículo"><button type="button" className={f.zeroKm === "nao" ? "is-on" : ""} onClick={() => set("zeroKm", "nao")}>Seminovo ou usado</button><button type="button" className={f.zeroKm === "sim" ? "is-on" : ""} onClick={() => set("zeroKm", "sim")}>0 km</button></div>}
      </div>
      <h3>{refin ? "Veículo em garantia" : "Placa e modelo"}</h3>
      <div className="pw-grid">
        {texto(0, "placa", refin || f.zeroKm !== "sim" ? "Placa" : "Placa (se já tiver)", { placeholder: "ABC1D23 ou ABC-1234", autoCapitalize: "characters", maxLength: 8 }, false, true, maskPlaca)}
        {select(0, "ufLicenciamento", "Estado do licenciamento", UFS, false, true)}
      </div>
      {!manual
        ? <div className="pw-fipe">
          <div className="pw-fipe-head"><b>Tabela FIPE</b>{fipe.carregando && <LoaderCircle size={15} className="pw-spin" />}</div>
          <div className="pw-grid">
            <Campo id="pw-fipe-marca" rotulo="Marca" erro={erro(0, "marca")}><select id="pw-fipe-marca" value={fipe.marca} disabled={!fipe.marcas.length} onChange={e => escolheMarca(e.target.value)}><option value="">{fipe.marcas.length ? "Selecione" : "Carregando…"}</option>{fipe.marcas.map(m => <option key={m.codigo} value={m.codigo}>{m.nome}</option>)}</select></Campo>
            <Campo id="pw-fipe-modelo" rotulo="Modelo e versão" erro={fipe.marca ? erro(0, "modelo") : undefined}><select id="pw-fipe-modelo" value={fipe.modelo} disabled={!fipe.modelos.length} onChange={e => escolheModelo(e.target.value)}><option value="">{fipe.marca && !fipe.modelos.length ? "Carregando…" : "Selecione"}</option>{fipe.modelos.map(m => <option key={m.codigo} value={m.codigo}>{m.nome}</option>)}</select></Campo>
            <Campo id="pw-fipe-ano" rotulo="Ano modelo e combustível" wide erro={fipe.modelo ? erro(0, "anoModelo") : undefined}><select id="pw-fipe-ano" value={fipe.ano} disabled={!fipe.anos.length} onChange={e => escolheAno(e.target.value)}><option value="">{fipe.modelo && !fipe.anos.length ? "Carregando…" : "Selecione"}</option>{fipe.anos.map(m => <option key={m.codigo} value={m.codigo}>{m.nome}</option>)}</select></Campo>
          </div>
          <button type="button" className="pw-link" onClick={() => setManual(true)}>Não achou o veículo? Preencher à mão</button>
        </div>
        : <>
          {fipe.falhou && info({ estado: "erro", texto: "A tabela FIPE não abriu agora. Preencha o veículo à mão." })}
          <div className="pw-grid">
            {texto(0, "marca", "Marca", {}, false, true, v => v.toUpperCase())}
            {texto(0, "modelo", "Modelo", {}, false, true, v => v.toUpperCase())}
            {texto(0, "versao", "Versão", {}, false, true, v => v.toUpperCase())}
            {texto(0, "anoModelo", "Ano modelo", { inputMode: "numeric", placeholder: "2023" }, false, true, v => digits(v).slice(0, 4))}
          </div>
          {!fipe.falhou && <button type="button" className="pw-link" onClick={() => { setManual(false); limpaVeiculo(); setFipe(x => ({ ...x, marca: "", modelo: "", ano: "", modelos: [], anos: [] })); }}><Search size={15} />Voltar para a tabela FIPE</button>}
        </>}
      {!manual && f.marca && <p className="pw-info is-ok" role="status"><Check size={15} />{[f.marca, f.modelo, f.versao].filter(Boolean).join(" ")} {f.anoModelo}</p>}
      <div className="pw-grid">
        {texto(0, "anoFabricacao", "Ano de fabricação", { inputMode: "numeric", placeholder: "2022" }, false, true, v => digits(v).slice(0, 4))}
        {select(0, "combustivel", "Combustível", COMBUSTIVEL, false, true)}
        {select(0, "cambio", "Transmissão", CAMBIO, false, true)}
        {select(0, "carroceria", "Carroceria", CARROCERIA[f.tipoVeiculo === "moto" ? "moto" : "carro"], false, true)}
      </div>

      <h3>{refin ? "Refinanciamento" : "Financiamento"}</h3>
      <div className="pw-grid">
        {dinheiro(0, "Valor do veículo", valorVeiculo, n => muda({ valorVeiculo: n, entrada: Math.min(entrada, n), credito: Math.min(credito, n) }), "valorVeiculo")}
        {refin
          ? dinheiro(0, "Valor do empréstimo", credito, n => muda({ credito: Math.min(n, valorVeiculo) }), "valor")
          : dinheiro(0, "Entrada", entrada, n => muda({ entrada: Math.min(n, valorVeiculo) }), "valor")}
      </div>
      <p className="pw-fipe-line">{fipeValor > 0 ? <>Valor Fipe: <b>{formatMoney(fipeValor)}</b></> : "Valor Fipe: aparece quando você escolhe marca, modelo e ano na tabela FIPE."}</p>
      <div className="pf-prazos" role="radiogroup" aria-label="Prazo">{PRAZOS.map(p => <button key={p} type="button" role="radio" aria-checked={prazo === p} className={prazo === p ? "is-on" : ""} onClick={() => muda({ prazo: p })}>{p}x</button>)}</div>
      <div className="pw-estimate"><span>{refin ? "Crédito" : "Financiado"} <b>{formatMoney(valor)}</b></span><span>Parcela estimada <b>{parcela ? `${prazo}x ${formatMoney(parcela)}` : "na análise"}</b></span></div>
    </div>}

    {passo === 1 && <div className="pw-step" key="cliente">
      {repetidas.length > 0 && <div className="pw-alert" role="alert">
        <TriangleAlert size={22} />
        <div><b>Existem propostas com o mesmo {pj ? "CNPJ" : "CPF"}!</b><p>{repetidas.length === 1 ? "Este cliente já tem uma proposta em andamento" : `Este cliente já tem ${repetidas.length} propostas em andamento`}. Confira antes de criar uma nova.</p><button type="button" onClick={onVerPropostas}>Visualizar propostas</button></div>
      </div>}
      <h3>Dados do cliente</h3>
      <div className="pf-radios" role="radiogroup" aria-label="Tipo de cliente">
        {[["pf", "Pessoa física"], ["pj", "Pessoa jurídica"]].map(([id, nome]) => <button key={id} type="button" role="radio" aria-checked={f.tipoPessoa === id} className={f.tipoPessoa === id ? "is-on" : ""} onClick={() => setF(x => ({ ...x, tipoPessoa: id, documento: "" }))}><i />{nome}</button>)}
      </div>
      <div className="pw-grid">
        {texto(1, "documento", pj ? "CNPJ" : "CPF", { inputMode: "numeric", placeholder: pj ? "00.000.000/0000-00" : "000.000.000-00" }, false, false, pj ? maskCnpj : maskCpf)}
        {texto(1, "nome", pj ? "Razão social" : "Nome completo", { placeholder: pj ? "Como está no CNPJ" : "Como está no documento" })}
        {texto(1, "email", "E-mail", { type: "email", inputMode: "email", placeholder: "opcional" })}
        {texto(1, "telefone", "Telefone", { inputMode: "tel", placeholder: "(88) 90000-0000" }, false, false, maskPhone)}
        {pj ? <>
          {texto(1, "nascimento", "Data de abertura", { type: "date" })}
          {texto(1, "responsavelNome", "Sócio responsável", { placeholder: "Nome completo" })}
          {texto(1, "responsavelCpf", "CPF do responsável", { inputMode: "numeric", placeholder: "000.000.000-00" }, false, false, maskCpf)}
        </> : <>
          {texto(1, "nascimento", "Nascimento", { type: "date" })}
          {select(1, "sexo", "Sexo", ["Masculino", "Feminino"])}
          {texto(1, "mae", "Nome da mãe", {}, false, false)}
          {texto(1, "rg", "RG", { inputMode: "numeric" }, false, false, v => v.toUpperCase().replace(/[^0-9X.-]/g, "").slice(0, 16))}
          {texto(1, "rgOrgao", "Órgão emissor", { placeholder: "SSP/CE" }, false, false, v => v.toUpperCase().slice(0, 10))}
          {select(1, "estadoCivil", "Estado civil", ESTADO_CIVIL)}
          {select(1, "escolaridade", "Escolaridade", ESCOLARIDADE)}
          {select(1, "naturalidadeUf", "Naturalidade (UF)", UFS)}
          {texto(1, "naturalidadeCidade", "Naturalidade (cidade)")}
          <Campo id="pw-cnh" rotulo="Possui CNH?"><select id="pw-cnh" value={f.cnh} onChange={on("cnh")}><option value="sim">Sim</option><option value="nao">Não</option></select></Campo>
        </>}
      </div>
      <h3>Referência pessoal</h3>
      <div className="pw-grid">
        {texto(1, "refNome", "Nome completo")}
        {texto(1, "refTelefone", "Telefone principal", { inputMode: "tel", placeholder: "(88) 90000-0000" }, false, false, maskPhone)}
      </div>
    </div>}

    {passo === 2 && <div className="pw-step" key="endereco">
      <h3>{pj ? "Endereço da empresa" : "Endereço"}</h3>
      <div className="pw-grid">
        {texto(2, "cep", "CEP", { inputMode: "numeric", placeholder: "00000-000" }, false, false, maskCep)}
        {texto(2, "numero", "Número", { inputMode: "numeric" }, false, false, v => v.slice(0, 10))}
        {texto(2, "logradouro", "Rua", {}, true)}
        {texto(2, "complemento", "Complemento", { placeholder: "opcional" })}
        {texto(2, "bairro", "Bairro")}
        {texto(2, "cidade", "Cidade")}
        {select(2, "uf", "Estado", UFS)}
        {!pj && select(2, "tipoResidencia", "Tipo de residência", RESIDENCIA)}
        {!pj && select(2, "tempoResidencia", "Tempo na residência", TEMPO)}
      </div>
      {info(cepInfo)}
      <h3>{pj ? "Faturamento" : "Profissão e renda"}</h3>
      <div className="pw-grid">
        {!pj && select(2, "ocupacao", "Classe profissional", OCUPACAO)}
        {!pj && <Campo id="pw-profissao" rotulo="Profissão" erro={erro(2, "profissao")}><input id="pw-profissao" list="pw-profissoes" value={f.profissao} onChange={on("profissao")} autoComplete="off" placeholder="Digite ou escolha" /><datalist id="pw-profissoes">{PROFISSOES.map(p => <option key={p} value={p} />)}</datalist></Campo>}
        {!pj && !["Aposentado ou pensionista"].includes(f.ocupacao) && texto(2, "empresa", f.ocupacao === "Autônomo" || f.ocupacao === "Profissional liberal" ? "Onde trabalha (opcional)" : "Empresa onde trabalha")}
        {!pj && ["Assalariado (CLT)", "Funcionário público"].includes(f.ocupacao) && texto(2, "admissao", "Data de admissão", { type: "month" })}
        <Campo id="pw-renda" rotulo={pj ? "Faturamento mensal" : "Renda mensal"} erro={erro(2, "renda")}><input id="pw-renda" inputMode="numeric" value={f.renda} placeholder="R$ 0,00" onChange={e => set("renda", maskMoney(e.target.value))} /></Campo>
        {!pj && <Campo id="pw-outrasRendas" rotulo="Outras rendas"><input id="pw-outrasRendas" inputMode="numeric" value={f.outrasRendas} placeholder="opcional" onChange={e => set("outrasRendas", maskMoney(e.target.value))} /></Campo>}
      </div>
      {!pj && <div className="pf-question"><span>Pessoa politicamente exposta (PEP)?</span><div className="pf-toggle" role="radiogroup" aria-label="Pessoa politicamente exposta"><button type="button" className={f.pep === "nao" ? "is-on" : ""} onClick={() => set("pep", "nao")}>Não</button><button type="button" className={f.pep === "sim" ? "is-on" : ""} onClick={() => set("pep", "sim")}>Sim</button></div></div>}
    </div>}

    {passo === 3 && <div className="pw-step" key="revisao">
      <h3>Documentos</h3>
      <p className="pw-sub">Fotos nítidas ou PDF, até 4 MB cada. Se não tiver agora, dá para mandar depois.</p>
      <div className="pw-docs">{DOCUMENTOS.filter(d => d.id !== "crlv" || refin || f.zeroKm !== "sim").map(d => {
        const lista = docs[d.id] || [];
        return <label key={d.id} className={`pw-doc${lista.length ? " has" : ""}`}>
          <span className="pw-doc-ico">{lista.length ? <Check size={18} /> : <Upload size={18} />}</span>
          <span><b>{d.nome}</b><small>{lista.length ? lista.map(a => a.name).join(", ") : "Toque para anexar"}</small></span>
          <input type="file" accept="image/*,application/pdf" multiple onChange={e => { const files = Array.from(e.target.files || []).filter(a => a.size <= 4 * 1024 * 1024); setDocs(x => ({ ...x, [d.id]: files })); }} />
        </label>;
      })}</div>
      <h3>Revise a proposta</h3>
      <div className="pw-review">
        <section><header><b>Veículo</b><button type="button" onClick={() => irPara(0)}>Editar</button></header>{linhas([
          ["Modalidade", nomeModalidade(modalidade)], ["Veículo", [f.marca, f.modelo, f.versao].filter(Boolean).join(" ")], ["Ano", [f.anoFabricacao, f.anoModelo].filter(Boolean).join("/")],
          ["Placa", f.placa], ["Licenciamento", f.ufLicenciamento], ["Valor do veículo", centsToMoney(valorVeiculo)], ["Valor Fipe", fipeValor > 0 && formatMoney(fipeValor)],
          [refin ? "Valor do empréstimo" : "Entrada", centsToMoney(refin ? credito : entrada)], ["Parcela estimada", parcela ? `${prazo}x ${formatMoney(parcela)}` : `${prazo}x, na análise`],
          ...(admin ? [[`Retorno ${RETORNO_PERCENT}%`, formatMoney(retornoPrevisto(valor))] as [string, string]] : []),
        ])}</section>
        <section><header><b>Cliente</b><button type="button" onClick={() => irPara(1)}>Editar</button></header>{linhas([
          [pj ? "Razão social" : "Nome", f.nome], [pj ? "CNPJ" : "CPF", f.documento], ["Telefone", f.telefone], ["E-mail", f.email], [pj ? "Abertura" : "Nascimento", f.nascimento && new Date(`${f.nascimento}T12:00:00`).toLocaleDateString("pt-BR")],
          ["Responsável", pj && `${f.responsavelNome} · ${f.responsavelCpf}`], ["Mãe", !pj && f.mae], ["RG", !pj && [f.rg, f.rgOrgao].filter(Boolean).join(" ")], ["Estado civil", !pj && f.estadoCivil],
          ["Referência", `${f.refNome} · ${f.refTelefone}`],
        ])}</section>
        <section><header><b>Endereço e renda</b><button type="button" onClick={() => irPara(2)}>Editar</button></header>{linhas([
          ["Endereço", [`${f.logradouro}, ${f.numero}`, f.complemento, f.bairro, `${f.cidade}/${f.uf}`, maskCep(f.cep)].filter(Boolean).join(" · ")], ["Residência", !pj && [f.tipoResidencia, f.tempoResidencia].filter(Boolean).join(", ")],
          ["Ocupação", !pj && [f.ocupacao, f.profissao].filter(Boolean).join(" · ")], ["Empresa", !pj && f.empresa], [pj ? "Faturamento" : "Renda", f.renda], ["Outras rendas", !pj && f.outrasRendas], ["PEP", !pj && (f.pep === "sim" ? "Sim" : "Não")],
        ])}</section>
      </div>
      <Campo id="pw-obs" rotulo="Observações" wide><textarea id="pw-obs" rows={3} value={f.obs} onChange={on("obs")} placeholder={refin ? "Ex.: veículo quitado, quer usar o crédito para quitar dívidas..." : "Ex.: prefere parcela até R$ 1.200, tem troca na entrada..."} /></Campo>
      {erroEnvio && <p className="sm-alert" role="alert">{erroEnvio}</p>}
    </div>}

    <div className="pw-foot">
      <button type="button" className="pw-cancel" onClick={onCancelar}>Cancelar</button>
      <button type="submit" className={`sm-primary pw-next${passo === 3 ? " sm-send-hot" : ""}`} disabled={enviando}>{passo < 3 ? "Continuar" : enviando ? "Concluindo…" : "Concluir e enviar para a TF"}</button>
    </div>
  </form>;
}
