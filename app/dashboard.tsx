"use client";
import PartnerFlow from './germano/partner-flow';
import ProductionChart from './germano/production-chart';
import AnnualReport from './annual-report';
import { receivingAccounts, receivingAccountOf } from '../lib/receiving-account';
import './germano/germano-clean.css';
import './germano/partner-report-clean.css';
import { ActivitiesNotice, ReceivablesNotice } from './due-notices';
import { Fragment, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { productionSources, hasGgCode, isTfClient } from "../lib/production-source";
import { parseMoney as parseMoneyBr, formatMoney as brl, formatMoneyInput, moneyToStorage } from "../lib/money";
import { importedPartnerFinance, partnerFinance, partnerSettlementFinance } from "../lib/operation-finance";
import { bankCatalog, bankInfo, normBank } from "../lib/banks";
import { BANK_CONTACTS } from "../lib/bank-contacts";
import { CRM_CHANGED, CRM_STORAGE_KEY, notifyCrmChanged } from "../lib/crm-events";
import { startActiveRefresh } from "../lib/active-refresh";
import { resourcesForView, type CrmResource, type CrmRevisions } from "../lib/crm-resources";
import { createResourceSync } from "../lib/resource-sync";
import { readApiPayload } from "../lib/api-response";
import { comValorDeProducao, type CanonicalOperation } from "../lib/operations";
import FinancialCalculator from "./financial-calculator";
import CleanHome from "./clean-home";
import DealProgress from "./deal-progress";
import { kanbanImagery, kanbanPhotoAssignments } from "../lib/kanban-imagery";
import { moduleBackgrounds } from "./module-appearance";
import Carteira from "./carteira";
import SimuladorPanel from "./simulador";
import JornadaAfv from "./jornada-afv";
import RoboAba from "./robo-aba";
import FinanceiroIa from "./financeiro-ia";
import { prefetchHistory } from "@/lib/carteira-history-cache";
import {
  House,
  UsersRound,
  Columns3,
  FileChartColumn,
  Handshake,
  BriefcaseBusiness,
  BadgeDollarSign,
  ChartNoAxesCombined,
  ReceiptText,
  Landmark,
  ChartSpline,
  Settings as SettingsIcon,
  Search,
  Bell,
  LogOut,
  UserRoundCog,
  ExternalLink,
  Plus,
  ArrowUpRight,
  Menu,
  X,
  FileUp,
  FileText,
  Phone,
  MessageCircle,
  CalendarDays,
  CalendarClock,
  History,
  CheckCircle2,
  Clock3,
  ChevronRight,
  Copy,
  Send,
  ShieldCheck,
  Banknote,
  CarFront,
  WalletCards,
  Umbrella,
  Briefcase,
  KeyRound,
  Paperclip,
  ScanText,
  Star,
  Calculator,
  ContactRound,
  Pencil,
  Ellipsis,
  Route,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

type View =
  | "inicio"
  | "numeros"
  | "compromissos"
  | "clientes"
  | "atendimento"
  | "producao"
  | "parceiros"
  | "servicos"
  | "comissoes"
  | "financeiro"
  | "notas"
  | "bancos"
  | "relatorios"
  | "posvenda"
  | "carteira"
  | "calculadora"
  | "simulador"
  | "jornada"
  | "robo"
  | "financeiroia"
  | "usuarios";
type Client = {
  id: number;
  dbId?: number;
  name: string;
  cpf: string;
  benefit: string;
  birth: string;
  phone: string;
  city: string;
  partner: string;
};
type Operation = CanonicalOperation;
type PartnerSettlementRecord={period:string;status:string;paidAt?:string;grossCommission?:number;feeRate?:number;tfShare?:number;bonus?:number;bonusDescription?:string;deduction?:number;deductionDescription?:string;consultancy?:number;consultancyDescription?:string;sharedExpense?:number;sharedExpenseDescription?:string};
type PartnerOperationAdjustment={operationId:number;ilaRate:number;invoiceRate:number;tfShare:number};
type PartnerBonusRecord={period:string;value:number;description?:string;source?:'legacy'|'manual'};
type PartnerRecord = { id: number; name: string; taxRate?:number; invoiceRate?:number; tfShare?:number; settlements?:PartnerSettlementRecord[]; adjustments?:PartnerOperationAdjustment[]; bonuses?:PartnerBonusRecord[] };
type Deal = {
  id: number;
  name: string;
  cpf: string;
  birthDate: string;
  product: string;
  stage: string;
  status?: string;
  needsCompletion?: boolean;
  createdAt?: number;
  updatedAt?: number;
  clientId?: number;
  operationId?: number;
  source?: string;
  origin?: string;
  bank?: string;
  promoter?: string;
  producer?: string;
  productionIndicator?: string;
  operationType?: string;
  agreement?: string;
  contractType?: string;
  dueDay?: string;
  installment?: string | number;
  value?: string | number;
  quotaQuantity?: string;
  quotaUnitValue?: string | number;
  fipeValue?: string | number;
  term?: string;
  contractStatus?: string;
  paidDate?: string;
  operationDate?: string;
  adhesionFee?: string | number;
  advisoryFee?: string | number;
  bonus?: string | number;
  commissionRate?: string;
  commissionCustomRate?: string;
  commissionAmount?: string | number;
  commissionInstallments?: string;
  commissionPaid?: string;
  commissionDueDate?: string;
  invoiceRequired?: string;
  invoiceNumber?: string;
  invoiceValue?: string | number;
  invoiceIssuedAt?: string;
  invoicePaid?: string;
  postSale?: string;
  postSaleNotes?: string;
  detailsJson?: string;
  phone?: string;
  returnAt?: string;
  returnReason?: string;
  returnNotes?: string;
  returnStatus?: string;
  lastConversation?: string;
  history?: Array<{at:number;type:string;conversation?:string;returnAt?:string;reason?:string}>;
  vehiclePlate?: string;
  vehicleValue?: string | number;
  downPayment?: string | number;
  guaranteeType?: string;
  financedValue?: string | number;
  desiredCredit?: string | number;
  loanValue?: string | number;
  assignedUserId?: number | null;
  assignedName?: string;
};
type TeamMember={password?:string;id:number;name:string;email:string;login?:string;active:boolean;permissions:View[];partnerId:number|null;partnerName?:string};
type Receivable={id:number;operationId:number;name:string;value:number;dueDate:string;status:string;type:string;product:string};
type InvoiceRecord={id:number;number:string;clientName:string;partnerName?:string;value:number;issuedAt:string;paidAt?:string;status:string;fileName?:string};
type DashboardUser={name:string;email:string;role:"admin"|"employee";memberId:number|null;partnerId:number|null;permissions:string[];serverAuthenticated?:boolean};
type CatalogOption={id:number;kind:"indicator"|"promoter"|"production";label:string};
type PostSaleTask={id:number;operationId:number;clientId:number;status:"pendente"|"concluido";completedAt:number|null;clientName:string;phone:string;product:string;bank:string;value:number;installment:number;term:number;completionDate:string;partner:string;postSaleNotes?:string;postSale?:string};
type ActivityItem={id:number;type:"agendamento"|"compromisso"|"tarefa"|"lembrete";title:string;clientName:string;notes:string;dueAt:number|null;completedAt:number|null};
function CloseButton({label="Fechar",className="",...props}:{label?:string}&React.ButtonHTMLAttributes<HTMLButtonElement>){
  return <button {...props} type="button" className={`tf-close-control${className?` ${className}`:""}`} aria-label={label}><X aria-hidden="true"/></button>;
}
const localDateKey=(value:number|Date)=>{
  const date=value instanceof Date?value:new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
};
const cpfKey = (cpf?: string) => String(cpf || "").replace(/\D/g, "");
const formatCpf = (cpf?: string) => {
  const d = cpfKey(cpf);
  return d.length === 11
    ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4")
    : cpf || "CPF não informado";
};
const maskCpf = (cpf: string) =>
  cpfKey(cpf)
    .slice(0, 11)
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
const phoneKey = (phone?: string) => {
  const digits = String(phone || "").replace(/\D/g, "");
  return digits.startsWith("55") && digits.length > 11 ? digits.slice(2) : digits;
};
const maskPhone = (phone: string) => {
  const d = phoneKey(phone).slice(0, 11);
  if (!d) return "";
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10)
    return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};
const formatPhone = (phone?: string) =>
  phoneKey(phone) ? maskPhone(String(phone)) : "Não informado";
const maskDate = (value: string) => {
  const d = value.replace(/\D/g, "").slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
};
const dateToIso = (value?: string) => {
  const v = String(value || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const match = v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : v;
};
const formatDateBr = (value?: string) => {
  const v = String(value || "").trim();
  if (!v || v === "1900-01-01") return "—";
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(v)) return v;
  const iso = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  const parsed = new Date(v);
  return Number.isNaN(parsed.getTime()) ? v : parsed.toLocaleDateString("pt-BR");
};
// Logomarcas brancas: aparecem sobre a cor do banco (como ícone de aplicativo), senão somem no fundo branco.
const WHITE_LOGO_CODES = new Set(["077","237","290","318","336","341","422","707"]);
const BANK_LOGO_CODES = new Set(["001","003","004","033","041","069","070","077","104","237","260","290","318","336","341","389","422","623","655","707","748","756"]);
// Logomarcas que não são de banco (ex.: Evogard, associação da proteção auto).
const EXTRA_LOGOS:[RegExp,string,string][]=[[/evogard/i,"/bank-logos/evogard.png","Evogard"]];
const extraLogo=(value?:string|null)=>{const v=String(value||"");const hit=EXTRA_LOGOS.find(([re])=>re.test(v));return hit?{src:hit[1],name:hit[2]}:null;};
function BankIdentity({ value, compact = false }: { value?: string | null; compact?: boolean }) {
  const info = bankInfo(value);
  return <span className={`tf-bank-identity${compact ? " compact" : ""}`}>{info && BANK_LOGO_CODES.has(info.code) && <img className="tf-bank-mini-logo" src={`/bank-logos/${info.code}.svg`} alt="" aria-hidden="true" width={22} height={22} />}{info && <i style={{ background: info.color }}>{info.code}</i>}<span>{value || "Não informado"}</span></span>;
}
function cardBankLabel(value: string) {
  const info = bankInfo(value);
  return (info && (/^\d{3}\b/.test(value.trim()) || normBank(value) === normBank(info.name)) ? info.name : value.replace(/^\d+\s*—\s*/, ""));
}
// Card do Kanban: o nome do banco fica embaixo do serviço, com a logomarca pequenininha ao lado.
// Banco vazio ou "Não informado" não aparece no card: só mostra quando um banco foi escolhido.
const hasCardBank=(value?:string|null)=>{const v=String(value||"").trim();return Boolean(v)&&!/^n[aã]o\s+informad[oa]$/i.test(v)&&v!=="—";};
// Logomarca do banco pequenininha ao lado do nome do cliente no card.
function CardBankLogo({ value }: { value: string }) {
  const info = bankInfo(value);
  const extra = !(info && BANK_LOGO_CODES.has(info.code)) ? extraLogo(value) : null;
  if (extra) return <img className="tf-card-name-logo" src={extra.src} alt={extra.name} title={extra.name} width={20} height={20} decoding="async" />;
  if (!info || !BANK_LOGO_CODES.has(info.code)) return null;
  const white = WHITE_LOGO_CODES.has(info.code);
  return <img className={`tf-card-name-logo${white ? " on-brand" : ""}`} src={`/bank-logos/${info.code}.svg`} alt={info.name} title={info.name} width={20} height={20} decoding="async" style={white ? { background: info.color } : undefined} />;
}
function CardBankChip({ value, withLogo = true }: { value: string; withLogo?: boolean }) {
  const info = bankInfo(value);
  const logo = withLogo && info && BANK_LOGO_CODES.has(info.code);
  const extra = withLogo && !logo ? extraLogo(value) : null;
  return <span className="tf-card-bank-name" title={value}>{extra && <img className="tf-card-bank-logo" src={extra.src} alt="" aria-hidden="true" width={16} height={16} decoding="async" />}{logo && <img className={`tf-card-bank-logo${WHITE_LOGO_CODES.has(info!.code) ? " on-brand" : ""}`} src={`/bank-logos/${info!.code}.svg`} alt="" aria-hidden="true" width={16} height={16} decoding="async" style={WHITE_LOGO_CODES.has(info!.code) ? { background: info!.color } : undefined} />}<span>{cardBankLabel(value)}</span></span>;
}
const operationStatusTone=(status?:string)=>/desist|cancel|recus|negad|reprov|perdid/i.test(status||"")?"bad":/finalizado|pago|conclu|averbad|ativo|liberad/i.test(status||"")?"good":"wait";
function OperationBank({ value }: { value: string }) {
  const info = bankInfo(value);
  const sameBank = info && (/^\d{3}\b/.test(value.trim()) || normBank(value) === normBank(info.name));
  const pretty = sameBank && info ? info.name : value.toLocaleLowerCase("pt-BR").replace(/(^|\s)\S/g, (c) => c.toLocaleUpperCase("pt-BR")).replace(/\bS\.?\s?A\.?$/i, "S.A.");
  const extra = extraLogo(value);
  if (extra && !(info && BANK_LOGO_CODES.has(info.code))) return <span className="tf-op-bank" title={value}><img src={extra.src} alt="" aria-hidden="true" width={20} height={20}/><span>{extra.name}</span></span>;
  return <span className="tf-op-bank" title={value}>{info && BANK_LOGO_CODES.has(info.code) ? <img src={`/bank-logos/${info.code}.svg`} alt="" aria-hidden="true" width={20} height={20} className={WHITE_LOGO_CODES.has(info.code)?"on-brand":""} style={WHITE_LOGO_CODES.has(info.code)?{background:info.color}:undefined}/> : null}<span>{pretty}</span></span>;
}
function PostSaleBank({ value }: { value?: string }) {
  const info = bankInfo(value);
  const extra = extraLogo(value);
  if (extra && !(info && BANK_LOGO_CODES.has(info.code))) return <span className="tf-post-sale-bank" title={value}><img src={extra.src} alt={extra.name} width={26} height={26}/></span>;
  if (info && BANK_LOGO_CODES.has(info.code)) return <span className="tf-post-sale-bank" title={value || info.name}><img src={`/bank-logos/${info.code}.svg`} alt={info.name} width={26} height={26} className={WHITE_LOGO_CODES.has(info.code)?"on-brand":""} style={WHITE_LOGO_CODES.has(info.code)?{background:info.color}:undefined}/></span>;
  return <b>{info ? info.name : value || "Não informado"}</b>;
}
function CurrencyInput({ value, defaultValue, onChange, onCommit, ...props }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "defaultValue" | "onChange"> & { value?: string | number; defaultValue?: string | number; onChange?: (value: string) => void; onCommit?: () => void }) {
  const [draft, setDraft] = useState(() => formatMoneyInput(defaultValue));
  const current = value === undefined ? draft : formatMoneyInput(value);
  const change = (next: string) => { setDraft(next); onChange?.(next); };
  return <input {...props}
    type="text"
    inputMode="decimal"
    value={current}
    onChange={event => {
      const digits = event.target.value.replace(/\D/g, "");
      change(digits ? formatMoneyInput(Number(digits) / 100) : "");
    }}
    onPaste={event => {
      event.preventDefault();
      const pasted = event.clipboardData.getData("text");
      if (/\d/.test(pasted)) change(formatMoneyInput(pasted));
    }}
    onBlur={() => { if (onCommit) onCommit(); else change(formatMoneyInput(current)); }}
    placeholder={props.placeholder || "R$ 0,00"}
  />;
}
const productionCategory = (product: string) => {
  const p = product.toLowerCase();
  if (p.includes("financiamento")) return "Crédito";
  if (p.includes("inss") || p.includes("consign")) return "Consignado";
  if (p.includes("proteção") || p.includes("evogard") || p.includes("seguro"))
    return "Proteção";
  if (p.includes("consórcio")) return "Planejamento";
  return "Outros";
};
const serviceOrder=[
  "CLT",
  "FGTS",
  "INSS",
  "Seguros",
  "Consórcio",
  "Consignado",
  "Proteção Auto",
  "Financiamento",
  "Crédito com garantia",
  "Crédito Pessoal",
  "Assessoria Financeira",
];
const productionProducts = [
  {
    name: "Assessoria Financeira",
    tone: "teal",
    match: (p: string) => {
      const value = p.toLowerCase();
      return value.includes("assessoria") || value.includes("educação financeira") || value.includes("consultoria financeira");
    },
  },
  {
    name: "CLT",
    tone: "violet",
    match: (p: string) => p.toLowerCase().includes("clt"),
  },
  {
    name: "Consignado",
    tone: "rose",
    match: (p: string) => p.toLowerCase().includes("consign"),
  },
  {
    name: "Crédito com garantia",
    tone: "blue",
    match: (p: string) => {
      const value = p.toLowerCase();
      return value.includes("garantia") || value.includes("home equity") || value.includes("veículo em garantia");
    },
  },
  {
    name: "Crédito Pessoal",
    tone: "gold",
    match: (p: string) => {
      const value = p.toLowerCase();
      return value.includes("crédito pessoal") || value.includes("credito pessoal") || value.includes("baixa renda");
    },
  },
  {
    name: "Consórcio",
    tone: "green",
    match: (p: string) => p.toLowerCase().includes("consórcio"),
  },
  {
    name: "FGTS",
    tone: "orange",
    match: (p: string) => p.toLowerCase().includes("fgts"),
  },
  {
    name: "INSS",
    tone: "violet",
    match: (p: string) => p.toLowerCase().includes("inss"),
  },
  {
    name: "Financiamento",
    tone: "gold",
    match: (p: string) => p.toLowerCase().includes("financiamento") && !p.toLowerCase().includes("garantia"),
  },
  {
    name: "Proteção Auto",
    tone: "blue",
    match: (p: string) => {
      const value = p.toLowerCase();
      return value.includes("proteção auto") || value.includes("proteção veicular") || value.includes("seguro auto") || value.includes("evogard") || value.includes("rastreamento");
    },
  },
  {
    name: "Seguros",
    tone: "cyan",
    match: (p: string) => {
      const value = p.toLowerCase();
      return value.includes("seguro") && !value.includes("auto");
    },
  },
].sort((a,b)=>serviceOrder.indexOf(a.name)-serviceOrder.indexOf(b.name));
const serviceCatalog: Array<{name:string;icon:LucideIcon;tone:string;subtopics:string[]}> = [
  {name:"Assessoria Financeira",icon:ChartSpline,tone:"teal",subtopics:["Diagnóstico financeiro","Educação financeira","Organização de dívidas","Planejamento financeiro"]},
  {name:"CLT",icon:Briefcase,tone:"violet",subtopics:["Crédito do Trabalhador","Consignado privado","Contrato novo","Refinanciamento"]},
  {name:"Consignado",icon:Banknote,tone:"rose",subtopics:["Aumento de margem","Benefício INSS","Contrato novo","Portabilidade","Refinanciamento","Servidor público"]},
  {name:"Consórcio",icon:WalletCards,tone:"green",subtopics:["Eletroeletrônicos","Imóveis","Motocicletas","Serviços","Veículos leves","Veículos pesados"]},
  {name:"Crédito com garantia",icon:Landmark,tone:"blue",subtopics:["Garantia de imóvel","Garantia de veículo","Home equity","Refinanciamento de veículo"]},
  {name:"Crédito Pessoal",icon:Banknote,tone:"gold",subtopics:["Crédito pessoal","Crédito pessoal baixa renda","Fintech do corban"]},
  {name:"FGTS",icon:BadgeDollarSign,tone:"orange",subtopics:["Antecipação do saque-aniversário","Consulta de saldo","Quitação antecipada"]},
  {name:"INSS",icon:Banknote,tone:"violet",subtopics:["Aumento de margem","Benefício novo","Cartão consignado","Contrato novo","Portabilidade","Refinanciamento"]},
  {name:"Financiamento",icon:CarFront,tone:"gold",subtopics:["Financiamento de imóvel","Financiamento de motocicleta","Financiamento de veículo","Refinanciamento"]},
  {name:"Proteção Auto",icon:ShieldCheck,tone:"cyan",subtopics:["Assistência 24 horas","Proteção veicular","Rastreamento","Roubo, furto e colisão"]},
  {name:"Seguros",icon:Umbrella,tone:"teal",subtopics:["Seguro auto","Seguro empresarial","Seguro residencial","Seguro de vida","Seguro garantia","Seguro prestamista"]},
].sort((a,b)=>serviceOrder.indexOf(a.name)-serviceOrder.indexOf(b.name));
// Cores vivas e profissionais para o gráfico de pizza do Painel de Gestão.
const distributionColors: Record<string, string> = {
  rose: "#e5484d",
  gold: "#f5a524",
  blue: "#1a73e8",
  violet: "#7c5cff",
  cyan: "#12b5cb",
  green: "#2e9e5b",
  orange: "#fb8c00",
  teal: "#0e9f8f",
};
const donutSlicePath = (start: number, end: number) => {
  const cx = 160,
    cy = 135,
    outerRadius = 110,
    innerRadius = 59,
    effectiveEnd = start + Math.min(end - start, 359.999),
    toPoint = (angle: number, x: number, y: number) => {
      const rad = (angle * Math.PI) / 180;
      return [cx + x * Math.cos(rad), cy + y * Math.sin(rad)];
    },
    outerStart = toPoint(start, outerRadius, outerRadius),
    outerEnd = toPoint(effectiveEnd, outerRadius, outerRadius),
    innerEnd = toPoint(effectiveEnd, innerRadius, innerRadius),
    innerStart = toPoint(start, innerRadius, innerRadius),
    large = effectiveEnd - start > 180 ? 1 : 0;
  return `M ${outerStart[0]} ${outerStart[1]} A ${outerRadius} ${outerRadius} 0 ${large} 1 ${outerEnd[0]} ${outerEnd[1]} L ${innerEnd[0]} ${innerEnd[1]} A ${innerRadius} ${innerRadius} 0 ${large} 0 ${innerStart[0]} ${innerStart[1]} Z`;
};
const sliceLabelPoint = (start: number, end: number, radius = 84) => {
  const angle = ((start + end) / 2) * Math.PI / 180;
  return { x: 160 + radius * Math.cos(angle), y: 135 + radius * Math.sin(angle) };
};
const fmt = (v: string) => formatDateBr(v);
const productLabel = (product: string) => product === "FGTS" ? "Fgts" : product;
const productOptions = [
  "Consignado INSS",
  "Consignado Federal (SIAPE)",
  "Consignado Estadual",
  "Consignado Municipal",
  "Consignado CLT",
  "Consórcio",
  "Demanda jurídica",
  "Financiamento",
  "Crédito com garantia",
  "Crédito pessoal",
  "Crédito pessoal baixa renda",
  "FGTS",
  "Proteção Auto",
  "Seguros",
  "Assessoria Financeira",
].sort((a, b) => productLabel(a).length - productLabel(b).length || productLabel(a).localeCompare(productLabel(b), "pt-BR"));
const agreementOptions=["INSS","CLT / Crédito do Trabalhador","Federal (SIAPE)","Estadual","Municipal","Veículo","Consórcio","FGTS","EVOGARD","Seguros","Crédito pessoal","Assessoria Financeira"];
const contractTypeOptionsFor=(agreement:string)=>{
  const value=agreement.toLocaleLowerCase("pt-BR");
  if(value.includes("inss"))return ["Consignado INSS","Cartão consignado (RMC)","Cartão benefício (RCC)"];
  if(value.includes("clt")||value.includes("trabalhador"))return ["Consignado CLT / Crédito do Trabalhador"];
  if(value.includes("federal")||value.includes("siape"))return ["Consignado Federal (SIAPE)"];
  if(value.includes("estadual"))return ["Consignado Estadual"];
  if(value.includes("municipal"))return ["Consignado Municipal"];
  if(value.includes("consórcio"))return ["Consórcio"];
  if(value.includes("veículo"))return ["Financiamento","Crédito com garantia"];
  if(value.includes("fgts"))return ["FGTS"];
  if(value.includes("evogard"))return ["Proteção Auto"];
  if(value.includes("seguro"))return ["Seguros"];
  if(value.includes("pessoal")||value.includes("baixa renda"))return ["Crédito pessoal","Crédito pessoal baixa renda"];
  if(value.includes("assessoria"))return ["Assessoria Financeira"];
  return productOptions;
};
const finalOperationOptions = ["Adesão","Aumento de margem","Contrato novo","Financiamento","Margem livre","Portabilidade","Refinanciamento","Transferência de cota"];
const consignadoOperationOptions=["Contrato novo","Refinanciamento","Portabilidade","Refinanciamento da portabilidade","Saque-cartão","Cartão consignado (RMC)","Cartão benefício (RCC)","Saque complementar","Margem livre","Aumento de margem"];
const operationOptionsByProduct: Record<string,string[]> = {
  "Assessoria Financeira":["Diagnóstico financeiro","Educação financeira","Organização de dívidas","Planejamento financeiro"],
  "CLT":["Contrato novo","Refinanciamento","Portabilidade","Renegociação por portabilidade"],
  "Consignado":["Aumento de margem","Contrato novo","Margem livre","Novo INSS","Portabilidade","Refinanciamento","Servidor público"],
  "Consórcio":["Consórcio imobiliário","Consórcio de automóvel","Consórcio de motocicleta","Consórcio de embarcação","Consórcio de aeronave","Consórcio de máquinas e equipamentos","Consórcio de veículos pesados","Consórcio de outros bens móveis","Consórcio de serviços"],
  "Crédito com garantia":["Garantia de imóvel","Garantia de veículo","Home equity","Refinanciamento de veículo"],
  "Crédito pessoal":["Contrato novo","Refinanciamento"],
  "Crédito pessoal baixa renda":["Contrato novo","Refinanciamento"],
  "Demanda jurídica":["Demanda jurídica"],
  "FGTS":["Antecipação do saque-aniversário","Consulta de saldo","Quitação antecipada"],
  "INSS":["Aumento de margem","Benefício novo","Cartão consignado","Contrato novo","Margem livre","Portabilidade","Refinanciamento"],
  "Financiamento":["Financiamento","Crédito com garantia"],
  "Proteção Auto":["Proteção Auto"],
  "Seguros":["Seguro auto","Seguro empresarial","Seguro garantia","Seguro prestamista","Seguro residencial","Seguro de vida"],
};
const operationOptionsFor=(product:string)=>/^Consignado\b/i.test(product)||/cartão consignado|cartão benefício/i.test(product)?consignadoOperationOptions:operationOptionsByProduct[product]||finalOperationOptions;
const agreementForProduct=(product:string)=>/inss/i.test(product)?"INSS":/clt|trabalhador/i.test(product)?"CLT / Crédito do Trabalhador":/federal|siape/i.test(product)?"Federal (SIAPE)":/estadual/i.test(product)?"Estadual":/municipal/i.test(product)?"Municipal":/consórcio/i.test(product)?"Consórcio":/financiamento|garantia/i.test(product)?"Veículo":/fgts/i.test(product)?"FGTS":/proteção/i.test(product)?"EVOGARD":/seguro/i.test(product)?"Seguros":/assessoria/i.test(product)?"Assessoria Financeira":"";
/* Convênio e tipo de contrato se completam sem apagar o que já foi escolhido. */
const withContractType=(current:Record<string,string>,value:string)=>{
  const sameProduct=(current.contractType||current.product||"")===value;
  return {...current,contractType:value,product:value,operationType:sameProduct?current.operationType||"":"",agreement:agreementForProduct(value)||current.agreement||""};
};
const withAgreement=(current:Record<string,string>,value:string)=>{
  const contract=current.contractType||"";
  if(!contract||contractTypeOptionsFor(value).includes(contract)||agreementForProduct(contract)===value)return {...current,agreement:value};
  return {...current,agreement:value,contractType:"",product:"",operationType:""};
};
const isLegalDemand=(product:string)=>/^demanda jur[ií]dica$/i.test(product.trim());
const resolvedProduct=(details:Record<string,string>)=>details.contractType||(details.product==="__other"?details.productOther||"":details.product||"");
const operationValueForDetails=(details:Record<string,string>)=>{
  const product=resolvedProduct(details);
  if(isLegalDemand(product))return 0;
  if(/consórcio/i.test(product))return parseMoneyBr(details.value)||parseMoneyBr(details.quotaUnitValue)*Math.max(1,Number(details.quotaQuantity||1));
  return parseMoneyBr(details.value);
};
const commissionValueForDetails=(details:Record<string,string>)=>details.commissionAmount?.trim() ? parseMoneyBr(details.commissionAmount) : operationValueForDetails(details)*(Number(String(details.commissionCustomRate||details.commissionRate||0).replace(",","."))/100);
const additionalBankNames = [
  // Financeiras de montadoras sem número de banco (COMPE) próprio
  "Banco Honda","Banco RCI Brasil (Renault/Nissan)","Banco Stellantis (Fiat/Jeep/Peugeot/Citroën)","Banco CNH Industrial","Banco Volvo","Banco Hyundai Capital","Banco Caterpillar","BMW Financeira",
  // Seguradoras e associações de proteção veicular (não têm número de banco)
  "Allianz","Azul Seguros","Bradesco Seguros","HDI Seguros","Itaú Seguros","MAPFRE","Mitsui Sumitomo","Porto Seguro","Sompo Seguros","Suhai Seguradora","Tokio Marine","Zurich","Evogard","Youse","Liberty Seguros","Yelum Seguros","Sabemi",
  // Administradoras de consórcio (não têm número de banco)
  "Ademicon","Âncora Consórcios","Banrisul Consórcios","BB Consórcios","Bradesco Consórcios","Caixa Consórcio","Canopus","Consórcio Chevrolet","Consórcio Nacional Fiat","Consórcio Toyota","Disal Consórcio","Embracon","Groscon","Honda Consórcios","HS Consórcios","Itaú Consórcios","Magalu Consórcios","MAPFRE Consórcios","Mycon","Nacional Gazin","Porto Seguro Consórcio","Primo Rossi","Racon Consórcios","Rodobens","Santander Consórcio","Servopa","Sicoob Consórcios","Sicredi Consórcios","Unifisa","Volkswagen Consórcio","Yamaha Consórcio",
  // Plataformas e fintechs de crédito que operam por instituições parceiras (sem número de banco próprio)
  "iCred",
  // Fintechs do corban (crédito pessoal)
  "Crefaz","Quero Mais",
  // Outras
  "Lotus",
];
const numberedBankOptions=[...bankCatalog].map(bank=>bank.name).sort((a,b)=>a.localeCompare(b,'pt-BR',{sensitivity:'base'}));
// Banco gravado com código ("336 — C6 Bank") passa a aparecer só com o nome do catálogo.
const bankOptionValue=(value?:string|null)=>{const raw=String(value||'').trim();if(!raw)return '';const info=bankInfo(raw);return info&&(/^\d{3}\b/.test(raw)||normBank(raw)===normBank(info.name))?info.name:raw;};
const finalBankOptions=[...numberedBankOptions,...additionalBankNames.filter(name=>!bankCatalog.some(bank=>bank.name.localeCompare(name,'pt-BR',{sensitivity:'base'})===0)).sort((a,b)=>a.localeCompare(b,'pt-BR',{sensitivity:'base'}))];
const finalPromoterOptions = ["BEVI", "Solution"];
const menu: [View, LucideIcon, string][] = [
  ["inicio", House, "Início"],
  ["compromissos", CalendarClock, "Compromissos e negócios"],
  ["atendimento", Columns3, "Atendimento"],
  ["bancos", Landmark, "Bancos e financiamentos"],
  ["simulador", CarFront, "Simulador de financiamento"],
  ["calculadora", Calculator, "Calculadora financeira"],
  ["clientes", UsersRound, "Clientes"],
  ["carteira", ContactRound, "Carteira"],
  ["financeiro", ChartNoAxesCombined, "Financeiro / Comissões"],
  ["financeiroia", Sparkles, "Financeiro com IA"],
  ["notas", ReceiptText, "Notas fiscais"],
  ["parceiros", Handshake, "Parceiros"],
  ["producao", FileChartColumn, "Produção"],
  ["relatorios", ChartSpline, "Relatórios"],
  ["servicos", BriefcaseBusiness, "Serviços"],
  ["posvenda", MessageCircle, "Pós-venda"],
  ["jornada", Route, "Jornada AFV"],
];

export default function Dashboard({
  user,
  abrirProposta = 0,
}: {
  user: DashboardUser;
  abrirProposta?: number;
}) {
  const [view, setView] = useState<View>(abrirProposta > 0 ? "atendimento" : "inicio"),
    [query, setQuery] = useState(""),
    [mobileMenu, setMobileMenu] = useState(false),
    [settingsOpen, setSettingsOpen] = useState(false),
    [selected, setSelected] = useState<Client | null>(null),
    [notice, setNotice] = useState(""),
    [deals, setDeals] = useState<Deal[]>([]),
    [liveClients, setLiveClients] = useState<Client[]>([]),
    [liveOps, setLiveOps] = useState<Operation[]>([]),
    [teamMembers,setTeamMembers]=useState<TeamMember[]>([]),
    [catalogOptions,setCatalogOptions]=useState<CatalogOption[]>([]),
    [postSales,setPostSales]=useState<PostSaleTask[]>([]),
    [activities,setActivities]=useState<ActivityItem[]>([]),
    [googleReviewUrl,setGoogleReviewUrl]=useState(""),
    [postSaleMessageTemplate,setPostSaleMessageTemplate]=useState(""),
    [receivables,setReceivables]=useState<Receivable[]>([]),
    [invoices,setInvoices]=useState<InvoiceRecord[]>([]),
    [partners,setPartners]=useState<PartnerRecord[]>([{id:0,name:"GG Veículos"}]),
    [productionPeriod,setProductionPeriod]=useState<string | undefined>(undefined),
    [showReceivables,setShowReceivables]=useState(false),
    [showActivityReminder,setShowActivityReminder]=useState(false),
    [dueReminderRequired,setDueReminderRequired]=useState(false),
    [newDealRequest,setNewDealRequest]=useState(0),
    [locked, setLocked] = useState(true),
    [gateReady, setGateReady] = useState(false);
  const dealsMutationVersion = useRef(0);
  const resourceSync = useRef<ReturnType<typeof createResourceSync> | null>(null);
  const updateDeals = useCallback<React.Dispatch<React.SetStateAction<Deal[]>>>((update) => {
    dealsMutationVersion.current += 1;
    setDeals(update);
  }, []);
  const refreshData = useCallback(() => { dealsMutationVersion.current += 1; notifyCrmChanged(); }, []);
  useEffect(() => {
    const onClick = (e: Event) => {
      const t = e.target as HTMLElement;
      if (t.closest(".tf-mobile-logo")) setView("inicio");
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileMenu(false);
        setSettingsOpen(false);
        setSelected(null);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    setGateReady(true);
    setLocked(!user.serverAuthenticated && localStorage.getItem("tf_access_unlocked") !== "1");
    localStorage.setItem("tf_visual_theme", "classic");
    const refreshApp=()=>navigator.serviceWorker?.getRegistration().then(async(registration)=>{
      await registration?.update();
      registration?.waiting?.postMessage({type:"SKIP_WAITING"});
    }).catch(()=>{});
    const reloadForUpdate=()=>window.location.reload();
    if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js?v=173",{updateViaCache:"none"}).then(async(registration)=>{
        await registration.update();
        registration.waiting?.postMessage({type:"SKIP_WAITING"});
      }).catch(() => {});
      document.addEventListener("visibilitychange",refreshApp);
      navigator.serviceWorker.addEventListener("controllerchange",reloadForUpdate);
    }
    return () => {
      document.removeEventListener("visibilitychange",refreshApp);
      navigator.serviceWorker?.removeEventListener("controllerchange",reloadForUpdate);
    };
  }, [user.serverAuthenticated]);
  useEffect(() => {
    let disposed=false;
    const controller=new AbortController();
    const readJson = async (url:string):Promise<any> => {
      const response = await fetch(url, {
        cache: "no-store",
        signal: controller.signal,
        headers: { "cache-control": "no-cache" },
      });
      if (response.status === 401) {
        window.location.assign(`/signin-with-chatgpt?return_to=${encodeURIComponent(window.location.pathname + window.location.search)}`);
        throw new Error("Sessão encerrada.");
      }
      if (!response.ok) throw new Error("Não foi possível atualizar os dados. Tente novamente.");
      return response.json();
    };
    const readCrm = async () => {
      const data:{clients:Client[];operations:Operation[];receivables:Receivable[]}={clients:[],operations:[],receivables:[]};
      let offset:number|null=0;
      do {
        const page=await readJson(`/api/crm/data?limit=1000&offset=${offset}`);
        if(!page)return null;
        data.clients.push(...page.clients);data.operations.push(...page.operations);data.receivables.push(...page.receivables);
        offset=page.nextOffset??null;
      } while(offset!==null);
      return data;
    };
    const endpoints: Record<Exclude<CrmResource,'crm'>,string> = {deals:'/api/deals',team:'/api/access-users',partners:'/api/partners',invoices:'/api/invoices',catalog:'/api/catalog-options',postSales:'/api/post-sales',activities:'/api/activities'};
    const load = async (resource:CrmResource) => {
      const dealsVersionAtStart=dealsMutationVersion.current;
      const data=resource==='crm'?await readCrm():await readJson(endpoints[resource]);
      if(disposed||!data)return false;
      if(resource==='deals') {
        if(dealsVersionAtStart!==dealsMutationVersion.current)return false;
        setDeals(data.deals);
      }
      if(resource==='crm') {
        setLiveClients(data.clients.map((client:Client)=>({...client,cpf:formatCpf(client.cpf),phone:formatPhone(client.phone)})));
        setLiveOps(data.operations);
        setReceivables(data.receivables);
      }
      if(resource==='team')setTeamMembers(data.members);
      if(resource==='partners'){const loaded=data.partners as PartnerRecord[];setPartners(loaded.some(partner=>partner.name.localeCompare("GG Veículos","pt-BR",{sensitivity:"base"})===0)?loaded:[{id:0,name:"GG Veículos",taxRate:0,invoiceRate:0,tfShare:50},...loaded]);}
      if(resource==='invoices')setInvoices(data.invoices);
      if(resource==='catalog')setCatalogOptions(data.options);
      if(resource==='postSales'){setPostSales(data.tasks);setGoogleReviewUrl(data.googleReviewUrl||'');setPostSaleMessageTemplate(data.postSaleMessageTemplate||'');}
      if(resource==='activities')setActivities(data.activities);
      return true;
    };
    const sync=createResourceSync({revisions:()=>readJson('/api/crm/changes') as Promise<CrmRevisions>,load,scopeChanged:()=>window.location.reload(),error:()=>{if(!disposed)setNotice('Falha ao atualizar os dados. Verifique sua conexão.');}});
    resourceSync.current=sync;
    const refresh=()=>{if(document.visibilityState!=='hidden'&&navigator.onLine!==false)void sync.refresh();};
    const storage=(event:StorageEvent)=>{if(event.key===CRM_STORAGE_KEY)refresh();};
    const stopRefresh = startActiveRefresh(()=>sync.refresh());
    window.addEventListener(CRM_CHANGED,refresh);
    window.addEventListener('storage',storage);
    return () => {
      disposed=true;
      sync.dispose();
      resourceSync.current=null;
      controller.abort();
      stopRefresh();
      window.removeEventListener(CRM_CHANGED,refresh);
      window.removeEventListener('storage',storage);
    };
  }, [user.role,user.permissions,user.serverAuthenticated]);
  // Deixa a base histórica da Carteira pronta logo que o sistema abre (alguns segundos depois do login).
  useEffect(()=>{if(!(user.role==="admin"||user.permissions.includes("carteira")))return;const timer=window.setTimeout(()=>prefetchHistory(user.email||"tf"),1500);return()=>window.clearTimeout(timer);},[user.role,user.permissions,user.email]);
  useEffect(()=>{void resourceSync.current?.setResources(resourcesForView(view==="numeros"?"inicio":view,user.role,user.permissions));},[view,user.role,user.permissions,user.serverAuthenticated]);
  useEffect(()=>{if(view!=="producao")setProductionPeriod(undefined);},[view]);
  const allClients = liveClients;
  const allOps = useMemo(() => liveOps.map(comValorDeProducao), [liveOps]);
  const currentPeriod=(()=>{const date=new Date();return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,7)})();
  const currentMonthOps = allOps.filter((o) => o.date.startsWith(currentPeriod));
  const total = currentMonthOps.reduce((s, o) => s + o.value, 0),
    commission = currentMonthOps.reduce((s, o) => s + o.commission, 0);
  const todayDate=(()=>{const date=new Date();return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,10)})();
  const todayEnd=(()=>{const date=new Date();date.setHours(23,59,59,999);return date.getTime()})();
  const todayActivities=useMemo(()=>activities.filter(item=>!item.completedAt&&item.dueAt&&localDateKey(item.dueAt)===todayDate),[activities,todayDate]);
  const dueActivities=useMemo(()=>activities.filter(item=>!item.completedAt&&item.dueAt&&item.dueAt<=todayEnd),[activities,todayEnd]);
  const dueActivitySignature=useMemo(()=>dueActivities.map(item=>item.id).sort((a,b)=>a-b).join(","),[dueActivities]);
  const dueReceivables=useMemo(()=>receivables.filter(item=>item.dueDate&&item.dueDate<=todayDate),[receivables,todayDate]);
  const displayedReceivables=dueReminderRequired?dueReceivables:receivables;
  useEffect(()=>{if(!locked&&dueReceivables.length&&localStorage.getItem(`tf_receivables_seen_${todayDate}`)!=="1"){setDueReminderRequired(true);setShowReceivables(true)}},[locked,dueReceivables.length,todayDate]);
  useEffect(()=>{if(dueReminderRequired&&!dueReceivables.length){setDueReminderRequired(false);setShowReceivables(false)}},[dueReminderRequired,dueReceivables.length]);
  useEffect(()=>{if(locked||!dueActivities.length||localStorage.getItem(`tf_activities_seen_${todayDate}`)===dueActivitySignature)return;const timer=window.setTimeout(()=>setShowActivityReminder(true),0);return()=>window.clearTimeout(timer)},[locked,dueActivities.length,dueActivitySignature,todayDate]);
  const found = useMemo(
    () =>
      allClients.filter(
        (c) =>
          !query ||
          `${c.name} ${c.cpf} ${c.benefit} ${c.phone}`
            .toLowerCase()
            .includes(query.toLowerCase()),
      ),
    [query, allClients],
  );
  const flash = (s: string) => {
    setNotice(s);
    setTimeout(() => setNotice(""), 2200);
  };
  const markCommissionReceived=async(id:number)=>{const response=await fetch('/api/records',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({entity:'commission',id,details:{status:'recebida'}})});if(response.ok){setReceivables(current=>current.filter(item=>item.id!==id));refreshData();flash('Crédito marcado como recebido')}else{const data=await response.json().catch(()=>({}));alert(data.error||'Não foi possível atualizar o crédito.')}};
  const can=(section:View)=>section==="carteira"?user.role==="admin"||user.permissions.includes("clientes")||user.permissions.includes("carteira"):(section==="compromissos"||section==="numeros")?user.role==="admin"||user.permissions.includes("inicio"):user.role==="admin"||user.permissions.includes(section);
  const [contatoRobo,setContatoRobo]=useState("");
  useEffect(()=>{ // aviso do celular tocado: abre a conversa do cliente
    const abrir=(contato:string)=>{setContatoRobo(contato.replace(/\D/g,""));setView("robo");};
    const q=new URLSearchParams(window.location.search);
    if(q.get("abrir")==="robo"){abrir(q.get("contato")||"");window.history.replaceState(null,"","/");}
    const ouvir=(e:MessageEvent)=>{if(e.data?.tf==="abrir-conversa")abrir(String(e.data.contato||""));};
    navigator.serviceWorker?.addEventListener("message",ouvir);
    return ()=>navigator.serviceWorker?.removeEventListener("message",ouvir);
  },[]);
  useEffect(()=>{if(!can(view))setView('inicio')},[view,user.permissions]);
  // Propostas do simulador: aviso quando chega uma nova.
  const finDeals=deals.filter(deal=>deal.stage==="financiamentos");
  const [finToast,setFinToast]=useState<Deal|null>(null);
  const latestFinId=finDeals.reduce((max,deal)=>Math.max(max,deal.id),0);
  useEffect(()=>{if(!latestFinId)return;let seen=0;try{seen=Number(localStorage.getItem("tf_fin_seen")||0)}catch{}if(!seen){try{localStorage.setItem("tf_fin_seen",String(latestFinId))}catch{}return}if(latestFinId>seen){setFinToast(finDeals.find(deal=>deal.id===latestFinId)||null);try{localStorage.setItem("tf_fin_seen",String(latestFinId))}catch{}}},[latestFinId]);
  useEffect(()=>{if(!finToast)return;const timer=window.setTimeout(()=>setFinToast(null),12000);return()=>window.clearTimeout(timer)},[finToast]);
  if (!gateReady) return <main className="tf-gate-loading" />;
  if (locked)
    return (
      <AccessGate
        unlock={() => {
          localStorage.setItem("tf_access_unlocked", "1");
          setLocked(false);
        }}
      />
    );
  return (
    <main
      className={`tf-app light theme-classic tf-clean tf-ui-refined${view==="inicio"?" is-clean-home":""}`}
      data-workspace-view={view}
      style={{"--workspace-background":`url('/module-backgrounds/${view==="inicio"?"technology":moduleBackgrounds[view]||"office"}.webp')`} as React.CSSProperties}
    >
      <section className="tf-main">
        <header className="tf-top">
          <button type="button" className="tf-launcher-home" aria-label="Voltar à central de módulos" onClick={()=>{setView("inicio");setMobileMenu(false)}}><i className="tf-header-logo"><img src="/tf-emblem.png" alt="" width={418} height={429}/></i><span className="tf-brand-name"><b>Gestão TF</b><small>Assessoria &amp; Finanças</small></span></button>
          <nav className="tf-vx-nav" aria-label="Módulos principais">{([["inicio","Início"],["atendimento","Atendimento"],["robo","Robô TF"],["carteira","Carteira"],["clientes","Clientes"],["producao","Produção"],["financeiro","Financeiro"],["financeiroia","Financeiro com IA"],["compromissos","Agenda"],["jornada","Jornada AFV"]] as [View,string][]).filter(([id])=>id==="inicio"||(id==="jornada"||id==="robo"||id==="financeiroia"?user.role==="admin":can(id))).map(([id,label])=><button key={id} type="button" className={view===id?"is-active":undefined} aria-current={view===id?"page":undefined} onClick={()=>{setView(id);setMobileMenu(false);window.scrollTo(0,0)}}>{label}</button>)}</nav>
          <label>
            <Search />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nome ou CPF"
            />
          </label>
          <div>
            {receivables.length>0&&<button className="tf-receivable-trigger" aria-label={`${receivables.length} comissões e taxas a receber`} title="Comissões a receber" onClick={()=>{setDueReminderRequired(false);setShowReceivables(true)}}><BadgeDollarSign/><span>Comissões a receber</span><b>{receivables.length}</b></button>}
            <button className={`tf-notifications-trigger${dueActivities.length?" has-activities":""}`} aria-label={dueActivities.length?`${dueActivities.length} atividades para hoje ou atrasadas`:"Nenhuma atividade pendente para hoje"} title="Compromissos e negócios" onClick={()=>setView("compromissos")}>
              <Bell />
              {dueActivities.length>0&&<b>{dueActivities.length}</b>}
            </button>
            {user.role==="admin"&&<button className={`tf-top-settings${settingsOpen ? " active" : ""}`} aria-label="Configurações" title="Configurações" onClick={()=>setSettingsOpen(true)}><SettingsIcon/></button>}
            <button className="tf-logout" aria-label="Sair e bloquear o sistema" title="Sair" onClick={()=>{localStorage.removeItem("tf_access_unlocked");if(user.serverAuthenticated)window.location.assign("/signout-with-chatgpt");else setLocked(true)}}><LogOut/></button>
            <button
              className="tf-primary tf-main-action"
              onClick={() => {setView("atendimento");setNewDealRequest(value=>value+1)}}
            >
              <Plus /> Novo cliente
            </button>
          </div>
        </header>
        <div className="tf-mobile-heading">
          <strong>Gestão TF</strong>
          <button type="button" onClick={() => {setView("atendimento");setNewDealRequest(value=>value+1)}}>
            <Plus aria-hidden="true" /> Novo cliente
          </button>
        </div>
        <div className="tf-content">
          {view === "inicio" && <CleanHome name={user.name} operations={allOps} stats={{clients:allClients.length,active:deals.filter(deal=>deal.stage!=="finalizado").length,agenda:dueActivities.length,monthValue:total,monthCount:currentMonthOps.length}} modules={[
            ...(can("inicio")?[{id:"numeros",icon:ChartNoAxesCombined,label:"Painel de Gestão"}]:[]),
            ...menu.filter(([id])=>id!=="inicio"&&can(id)).map(([id,icon,label])=>({id,icon,label})),
            ...(user.role==="admin"?[{id:"robo",icon:MessageCircle,label:"Atendimento Robô TF"},{id:"usuarios",icon:UserRoundCog,label:"Usuários e acessos"}]:[])
          ]} go={(id)=>{setView(id as View);setMobileMenu(false);window.scrollTo(0,0)}} />}
          {view === "numeros" && dueActivities.length > 0 && <button type="button" className="tf-home-activity-alert tf-priority-agenda" onClick={() => setView("compromissos")} aria-label={`Abrir agenda: ${dueActivities.length} compromissos para hoje ou atrasados`}><i><CalendarClock/><span/></i><span><small>SUA AGENDA PRECISA DE ATENÇÃO</small><strong>{dueActivities.length} {dueActivities.length === 1 ? "compromisso para acompanhar" : "compromissos para acompanhar"}</strong><em>{todayActivities.length} hoje · {dueActivities.length - todayActivities.length} {dueActivities.length - todayActivities.length === 1 ? "atrasado" : "atrasados"}</em></span><ChevronRight/></button>}
          <div id="tf-module-workspace" className="tf-module-workspace" tabIndex={-1}>
          {(view === "numeros") && (
            <Home
              numbersOnly={view==="numeros"}
              go={setView}
              openMonth={(period)=>{setProductionPeriod(period);setView("producao")}}
              clientCount={allClients.length}
              operationCount={allOps.length}
              allRows={allOps}
              monthPeriod={currentPeriod}
              activeDeals={deals.filter(deal=>deal.stage!=="finalizado")}
              activityCount={dueActivities.length}
            />
          )}{" "}
          {view === "clientes" && (
            <ClientsFiltered data={found} operations={allOps} open={setSelected} onCreate={()=>{setView("atendimento");setNewDealRequest(value=>value+1)}} />
          )}{" "}
          {view === "carteira" && <Carteira clients={allClients} operations={allOps} isAdmin={user.role==="admin"} cacheKey={user.email||"tf"} openKanban={()=>{setView("atendimento");window.scrollTo(0,0)}} openClient={(client)=>setSelected(allClients.find(item=>item.id===client.id)||null)} onDataChanged={refreshData} />}{" "}
          {view === "compromissos" && <Commitments activities={activities} setActivities={setActivities} clients={allClients} />}{" "}
          {view === "calculadora" && <section className="sm-calc sm-calc-painel"><FinancialCalculator tema="simulador" /></section>}{" "}
          {view === "jornada" && user.role==="admin" && <JornadaAfv />}{" "}
          {view === "robo" && user.role==="admin" && <RoboAba contato={contatoRobo} abrirKanban={()=>{setView("atendimento");window.scrollTo(0,0)}} atualizar={refreshData} />}{" "}
          {view === "financeiroia" && user.role==="admin" && <FinanceiroIa />}{" "}
          {finToast&&<div className="tf-fin-toast" role="status"><img src="/tf-emblem.png" alt=""/><span><b>{(finToast as Deal&{modalidade?:string}).modalidade==="refinanciamento"?"Nova proposta de refinanciamento":"Nova proposta de financiamento"}</b><small>{finToast.name}{(finToast as Deal&{vendedor?:string}).vendedor?` · ${(finToast as Deal&{vendedor?:string}).vendedor}`:""}</small></span><button type="button" onClick={()=>{setFinToast(null);setView("atendimento");window.scrollTo(0,0)}}>Ver</button><button type="button" aria-label="Fechar aviso" onClick={()=>setFinToast(null)}>×</button></div>}
          {view === "simulador" && <SimuladorPanel admin={user.role==="admin"} nome={user.name||""} />}{" "}
          {view === "atendimento" && (
            <Kanban deals={deals} setDeals={updateDeals} user={user} members={teamMembers} partnerNames={partners.map(partner=>partner.name)} receivables={receivables} catalogOptions={catalogOptions} onCatalogChange={(option)=>setCatalogOptions(current=>option.label?[option,...current.filter(item=>item.id!==option.id)]:current.filter(item=>item.id!==option.id))} newDealRequest={newDealRequest} focusDealId={abrirProposta} onMarkReceived={markCommissionReceived} onReceivableCreated={(item)=>setReceivables(items=>[item,...items.filter(existing=>existing.id!==item.id)])} onDataChanged={refreshData} />
          )}{" "}
          {view === "producao" && (
            <Production rows={allOps} clientsData={allClients} initialPeriod={productionPeriod} openClient={setSelected} />
          )}{" "}
          {view === "parceiros" && <Partners rows={allOps} clientsData={allClients} partners={partners} onPartnerCreated={(partner)=>setPartners(current=>current.some(item=>item.name.localeCompare(partner.name,"pt-BR",{sensitivity:"base"})===0)?current:[...current,partner].sort((a,b)=>a.name.localeCompare(b.name,"pt-BR",{sensitivity:"base"})))} onPartnerUpdated={(partner)=>{setPartners(current=>{const withoutPlaceholder=current.filter(item=>!(item.id===0&&item.name.localeCompare(partner.name,"pt-BR",{sensitivity:"base"})===0));return withoutPlaceholder.some(item=>item.id===partner.id)?withoutPlaceholder.map(item=>item.id===partner.id?partner:item):[...withoutPlaceholder,partner]});refreshData()}} />} {" "}
          {view === "servicos" && <Services rows={allOps} />}{" "}
          {view === "comissoes" && (
            <Commissions total={commission} rows={currentMonthOps} clientsData={allClients} />
          )}{" "}
          {view === "financeiro" && (
            <Finance rows={allOps} />
          )}{" "}
          {view === "notas" && <Invoices invoices={invoices} setInvoices={setInvoices} clients={allClients} />} {view === "bancos" && <Banks />}{" "}
          {view === "relatorios" && (
            <ReportsFiltered rows={allOps} clientsData={allClients} />
          )}{" "}
          {view === "posvenda" && <PostSales tasks={postSales} setTasks={setPostSales} googleReviewUrl={googleReviewUrl} messageTemplate={postSaleMessageTemplate} onTemplateSaved={setPostSaleMessageTemplate} />}
          {view==="usuarios"&&user.role==="admin"&&<AccessManagement members={teamMembers} setMembers={setTeamMembers} partners={partners}/>} {" "}
          </div>
        </div>
      </section>
      {settingsOpen && <SettingsPanel close={() => setSettingsOpen(false)} serverAuthenticated={user.serverAuthenticated} />}{" "}
      {showReceivables&&<div className={`tf-modal-back${dueReminderRequired?" tf-receivable-blocking":""}`}><ReceivablesNotice items={displayedReceivables} today={todayDate} money={brl} onReceived={markCommissionReceived} onClose={dueReminderRequired?undefined:()=>setShowReceivables(false)} onAcknowledge={dueReminderRequired?()=>{localStorage.setItem(`tf_receivables_seen_${todayDate}`,"1");setDueReminderRequired(false);setShowReceivables(false)}:undefined}/></div>}{" "}
      {showActivityReminder&&!showReceivables&&dueActivities.length>0&&<div className="tf-modal-back tf-activity-reminder-back"><ActivitiesNotice items={dueActivities} today={todayDate} onAcknowledge={()=>{localStorage.setItem(`tf_activities_seen_${todayDate}`,dueActivitySignature);setShowActivityReminder(false)}} onOpen={()=>{localStorage.setItem(`tf_activities_seen_${todayDate}`,dueActivitySignature);setShowActivityReminder(false);setView('compromissos')}}/></div>}{" "}
      {selected && <ClientSheet
        client={allClients.find(client=>client.id===selected.id)||selected}
        operations={allOps}
        close={() => setSelected(null)}
        onDataChanged={refreshData}
        onOperationUpdated={(operation)=>{setLiveOps(rows=>rows.map(row=>row.dbId===operation.dbId?operation:row));setLiveClients(rows=>rows.map(row=>row.id===operation.clientId?{...row,name:operation.clientName||row.name,cpf:operation.clientCpf||row.cpf,benefit:operation.clientBenefit||row.benefit,birth:operation.clientBirthDate||row.birth,phone:operation.clientPhone||row.phone}:row));}}
        onOperationDeleted={(operationId)=>{setLiveOps(rows=>rows.filter(row=>row.dbId!==operationId));setReceivables(rows=>rows.filter(row=>row.operationId!==operationId));}}
        onClientDeleted={(clientId)=>{setLiveClients(rows=>rows.filter(row=>row.dbId!==clientId));setLiveOps(rows=>rows.filter(row=>row.clientDbId!==clientId));setSelected(null);}}
      />}{" "}
      {notice && <div className="tf-toast">✓ {notice}</div>}
    </main>
  );
}

function AccessGate({ unlock }: { unlock: () => void }) {
  const [cpf, setCpf] = useState(""),
    [password, setPassword] = useState(""),
    [hasAccess, setHasAccess] = useState(false),
    [error, setError] = useState("");
  useEffect(
    () =>
      setHasAccess(
        Boolean(
          localStorage.getItem("tf_access_password") &&
            localStorage.getItem("tf_access_cpf"),
        ),
      ),
    [],
  );
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = cpf.replace(/\D/g, ""),
      savedCpf = localStorage.getItem("tf_access_cpf"),
      savedPassword = localStorage.getItem("tf_access_password");
    if (clean.length !== 11) {
      setError("Digite um CPF com 11 números.");
      return;
    }
    if (password.length < 4) {
      setError("Digite sua senha com pelo menos 4 caracteres.");
      return;
    }
    if (!hasAccess) {
      localStorage.setItem("tf_access_cpf", clean);
      localStorage.setItem("tf_access_password", password);
      unlock();
      return;
    }
    if (clean === savedCpf && password === savedPassword) unlock();
    else setError("CPF ou senha incorretos.");
  };
  const forgot = () => {
    if (window.confirm("Deseja redefinir o acesso deste computador?")) {
      localStorage.removeItem("tf_access_cpf");
      localStorage.removeItem("tf_access_password");
      setCpf("");
      setPassword("");
      setHasAccess(false);
      setError("Digite seu CPF e crie uma nova senha.");
    }
  };
  return (
    <main className="tf-gate">
      <div className="tf-gate-card">
        <div className="tf-gate-brand" aria-label="TF Assessoria e Finanças">
          <img src="/tf-emblem.png" alt="TF" />
          <strong>Assessoria &amp; Finanças</strong>
        </div>
        <small>ASSESSORIA E FINANÇAS</small>
        <h1>Gestão</h1>
        <p>
          {hasAccess
            ? "Informe seus dados para acessar o sistema."
            : "Cadastre seu CPF e uma senha para este acesso."}
        </p>
        <form onSubmit={submit}>
          <label>
            CPF
            <input
              autoFocus
              inputMode="numeric"
              autoComplete="username"
              value={cpf}
              onChange={(e) => setCpf(maskCpf(e.target.value))}
              placeholder="000.000.000-00"
            />
          </label>
          <label>
            Senha
            <input
              type="password"
              autoComplete={hasAccess ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Digite sua senha"
            />
          </label>
          {error && <em>{error}</em>}
          <button type="submit" className="tf-primary">
            Entrar
          </button>
          {hasAccess && (
            <button type="button" className="tf-forgot" onClick={forgot}>
              Esqueci minha senha
            </button>
          )}
        </form>
      </div>
    </main>
  );
}
function Title({
  over,
  title,
  text,
  action,
  onAction,
  extra,
}: {
  over: string;
  title: string;
  text: string;
  action?: string;
  onAction?: () => void;
  extra?: ReactNode;
}) {
  return (
    <div className="tf-title">
      <div>
        <small>{over}</small>
        <h1>{title}</h1>
        <p>{text}</p>
      </div>
      {extra ? <div className="tf-title-actions">
        {extra}
        {action && (
          <button className="tf-primary" onClick={onAction}>
            <Plus aria-hidden="true"/> {action}
          </button>
        )}
      </div> : action && (
        <button className="tf-primary" onClick={onAction}>
          <Plus aria-hidden="true"/> {action}
        </button>
      )}
    </div>
  );
}
function Metric({
  icon,
  label,
  value,
  note,
}: {
  icon: string;
  label: string;
  value: string;
  note: string;
}) {
  return (
    <article className="tf-metric" data-metric={label}>
      <i>{icon}</i>
      <span>
        <small>{label}</small>
        <strong>{value}</strong>
        <em>{note}</em>
      </span>
    </article>
  );
}
function PanelTitle({
  over,
  title,
  action,
  onAction,
}: {
  over: string;
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <header className="tf-panel-title">
      <div>
        <small>{over}</small>
        <h2>{title}</h2>
      </div>
      {action && (
        <button type="button" onClick={onAction}>
          {action} →
        </button>
      )}
    </header>
  );
}
function ClientsFiltered({
  data,
  operations,
  open,
  onCreate,
}: {
  data: Client[];
  operations: Operation[];
  open: (c: Client) => void;
  onCreate: () => void;
}) {
  const [filter, setFilter] = useState<"all" | "month" | "active" | "inactive">("all");
  const rows = (
    filter === "all"
      ? data
      : filter === "month"
        ? data.filter((c) => operations.some((o) => o.clientId === c.id && o.date.startsWith("2026-09")))
      : filter === "active"
        ? data.filter((c) => operations.some((o) => o.clientId === c.id))
        : data.filter((c) => !operations.some((o) => o.clientId === c.id))
  ).slice().sort((a,b)=>a.name.localeCompare(b.name,"pt-BR",{sensitivity:"base"}));
  return (
    <>
      <Title
        over="BASE ÚNICA DE CLIENTES"
        title="Clientes"
        text="Um cadastro por pessoa, com todo o histórico preservado."
        action="Cadastrar cliente"
        onAction={onCreate}
      />
      <div className="tf-filters">
        <button
          className={filter === "all" ? "active" : ""}
          onClick={() => setFilter("all")}
        >
          Todos <b>{data.length}</b>
        </button>
        <button
          className={filter === "month" ? "active" : ""}
          onClick={() => setFilter("month")}
        >
          Clientes de setembro
        </button>
        <button
          className={filter === "active" ? "active" : ""}
          onClick={() => setFilter("active")}
        >
          Com operação ativa
        </button>
        <button
          className={filter === "inactive" ? "active" : ""}
          onClick={() => setFilter("inactive")}
        >
          Sem movimentação
        </button>
        <span />
        <button onClick={() => setFilter("all")}>⚙ Filtros</button>
        <button
          onClick={() =>
            alert("Use o atendimento para cadastrar uma nova operação.")
          }
        >
          ⇧ Importar planilhas
        </button>
      </div>
      <div className="tf-clients-workspace">
      <div className="tf-client-list">
        <div className="tf-list-head">
          <span>CLIENTE</span>
          <span>CONTATO</span>
          <span>BENEFÍCIO</span>
          <span>PARCEIRO</span>
          <span>OPERAÇÕES</span>
          <span>ÚLTIMA OPERAÇÃO</span>
          <span />
        </div>
        {rows.map((c) => {
          const co = operations.filter((o) => o.clientId === c.id);
          return (
            <button
              className="tf-client-row"
              key={c.id}
              onClick={() => open(c)}
            >
              <span className="tf-client-name">
                <i>
                  {c.name
                    .split(" ")
                    .slice(0, 2)
                    .map((n) => n[0])
                    .join("")}
                </i>
                <b>
                  {c.name}
                  <small>{formatCpf(c.cpf)}</small>
                </b>
              </span>
              <span>
                {formatPhone(c.phone)}
                <small>{c.city}</small>
              </span>
              <span>{c.benefit}</span>
              <span>{Array.from(new Set(co.map(operation=>operation.origin).filter(origin=>origin&&origin!=="Balcão"))).join(", ")||"Sem parceiro"}</span>
              <strong>{co.length}</strong>
              <span>
                {co[0] ? fmt(co[0].date) : "—"}
                <small>{co[0]?.product}</small>
              </span>
              <em>›</em>
            </button>
          );
        })}
      </div>
      <aside className="tf-client-scene" aria-label="Resumo da base de clientes">
        <div className="tf-client-scene-orbit" aria-hidden="true" />
        <img src="/tf-client-consultant.webp" alt="" aria-hidden="true" width={1024} height={1536}/>
        <div className="tf-client-scene-stat stat-clients"><UsersRound aria-hidden="true"/><span><small>Clientes na base</small><strong>{data.length.toLocaleString('pt-BR')}</strong></span></div>
        <div className="tf-client-scene-stat stat-operations"><FileChartColumn aria-hidden="true"/><span><small>Operações registradas</small><strong>{operations.length.toLocaleString('pt-BR')}</strong></span></div>
      </aside>
      </div>
    </>
  );
}

function Commitments({activities,setActivities,clients}:{activities:ActivityItem[];setActivities:React.Dispatch<React.SetStateAction<ActivityItem[]>>;clients:Client[]}){
  const blank={id:0,type:'agendamento' as ActivityItem['type'],title:'',clientName:'',notes:'',dueAt:'',completedAt:null as number|null};
  const [form,setForm]=useState<typeof blank|null>(null),[filter,setFilter]=useState<'pending'|'today'|'completed'>('pending'),[saving,setSaving]=useState(false),[message,setMessage]=useState('');
  const localInput=(value:number|null)=>{if(!value)return '';const date=new Date(value),local=new Date(value-date.getTimezoneOffset()*60000);return local.toISOString().slice(0,16)};
  const startNew=()=>{const date=new Date();date.setMinutes(0,0,0);date.setHours(date.getHours()+1);setMessage('');setForm({...blank,dueAt:localInput(date.getTime())})};
  const edit=(item:ActivityItem)=>{setMessage('');setForm({...item,dueAt:localInput(item.dueAt)})};
  const submit=async(event:React.FormEvent)=>{event.preventDefault();if(!form)return;setSaving(true);setMessage('');const body={...form,dueAt:new Date(form.dueAt).getTime()},response=await fetch('/api/activities',{method:form.id?'PATCH':'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}),data=await response.json();setSaving(false);if(!response.ok){setMessage(data.error||'Não foi possível salvar.');return}setActivities(rows=>form.id?rows.map(item=>item.id===data.activity.id?data.activity:item):[data.activity,...rows]);setForm(null)};
  const completingActivities=useRef(new Set<number>());
  const [completionMessage,setCompletionMessage]=useState('');
  const complete=async(item:ActivityItem)=>{
    if(item.completedAt||completingActivities.current.has(item.id))return;
    completingActivities.current.add(item.id);
    setCompletionMessage('');
    setActivities(rows=>rows.map(row=>row.id===item.id?{...row,completedAt:Date.now()}:row));
    try{
      const response=await fetch('/api/activities',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({id:item.id,action:'complete',completed:true})});
      const data=await response.json();
      if(!response.ok||!data.activity?.completedAt)throw new Error(data.error||'Não foi possível concluir a atividade.');
      setActivities(rows=>rows.map(row=>row.id===item.id?data.activity:row));
      setCompletionMessage('Atividade concluída.');
    }catch(error){
      setActivities(rows=>rows.map(row=>row.id===item.id?{...row,completedAt:item.completedAt}:row));
      setCompletionMessage(error instanceof Error?error.message:'Não foi possível concluir. Tente novamente.');
    }finally{completingActivities.current.delete(item.id);}
  };
  const remove=async(item:ActivityItem)=>{if(!window.confirm(`Excluir “${item.title}”?`))return;const response=await fetch(`/api/activities?id=${item.id}`,{method:'DELETE'}),data=await response.json();if(response.ok)setActivities(rows=>rows.filter(row=>row.id!==item.id));else alert(data.error||'Não foi possível excluir a atividade.')};
  const now=Date.now(),today=new Date(),sameDay=(value:number|null|undefined)=>typeof value==='number'&&new Date(value).toDateString()===today.toDateString();
  const rows=activities.filter(item=>filter==='completed'?Boolean(item.completedAt):!item.completedAt&&(filter==='pending'||sameDay(item.dueAt))).sort((a,b)=>filter==='completed'?Number(b.completedAt)-Number(a.completedAt):Number(a.dueAt)-Number(b.dueAt));
  const typeLabel:Record<ActivityItem['type'],string>={agendamento:'Agendamento de cliente',compromisso:'Compromisso',tarefa:'Tarefa',lembrete:'Lembrete'};
  return <>
    <Title over="ORGANIZAÇÃO DO ESCRITÓRIO" title="Compromissos e negócios" text="Agendamentos, tarefas e lembretes do trabalho reunidos em uma agenda." action="Nova atividade" onAction={startNew}/>
    <section id="tf-activity-summary" className="tf-activity-summary"><article><CalendarClock/><span><small>PARA HOJE</small><b>{activities.filter(item=>!item.completedAt&&sameDay(item.dueAt)).length}</b></span></article>{(()=>{const late=activities.filter(item=>!item.completedAt&&item.dueAt&&item.dueAt<now&&!sameDay(item.dueAt)).length;return <article className={late?'has-items':''}><Clock3/><span><small>ATRASADAS</small><b>{late}</b></span></article>})()}<article><CheckCircle2/><span><small>CONCLUÍDAS</small><b>{activities.filter(item=>item.completedAt).length}</b></span></article></section>
    <div id="tf-activity-filters" className="tf-activity-filters"><button className={filter==='pending'?'active':''} onClick={()=>setFilter('pending')}>Pendentes</button><button className={filter==='today'?'active':''} onClick={()=>setFilter('today')}>Hoje</button><button className={filter==='completed'?'active':''} onClick={()=>setFilter('completed')}>Concluídas</button></div>
    {completionMessage&&<p role="status" aria-live="polite">{completionMessage}</p>}
    <section id="tf-activity-list" className="tf-activity-list">{rows.map(item=>{const overdue=!item.completedAt&&item.dueAt&&item.dueAt<now;return <article key={item.id} className={`type-${item.type} ${overdue?'overdue ':''}${item.completedAt?'completed':''}`}><i>{item.type==='agendamento'?<UsersRound/>:item.type==='tarefa'?<CheckCircle2/>:item.type==='compromisso'?<Briefcase/>:<Bell/>}</i><div><small>{typeLabel[item.type]}</small><h3>{item.title}</h3>{item.clientName&&<b>Cliente: {item.clientName}</b>}{item.notes&&<p>{item.notes}</p>}</div><time><b>{item.dueAt?new Date(item.dueAt).toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'short'}):'Sem data'}</b><span>{item.dueAt?new Date(item.dueAt).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):''}</span>{overdue&&<em>ATRASADO</em>}</time><footer>{item.completedAt?<span className="done">Concluída</span>:<button type="button" onClick={()=>void complete(item)}>Concluir</button>}<button onClick={()=>edit(item)}>Editar</button><button className="danger" onClick={()=>remove(item)}>Excluir</button></footer></article>})}{!rows.length&&<div className="tf-activity-empty"><CalendarClock/><b>Nenhuma atividade nesta lista</b><small>Cadastre um compromisso, tarefa, lembrete ou agendamento.</small><button className="tf-primary" onClick={startNew}>＋ Nova atividade</button></div>}</section>
    {form&&<div className="tf-modal-back"><form className="tf-modal tf-activity-form" onSubmit={submit}><button type="button" className="tf-modal-close" onClick={()=>setForm(null)}>×</button><small>{form.id?'EDITAR ATIVIDADE':'NOVA ATIVIDADE'}</small><h2>{form.id?'Atualizar compromisso':'Cadastrar compromisso ou tarefa'}</h2><p>Defina a data e o horário para receber o aviso no sistema.</p><label>Tipo<select value={form.type} onChange={event=>setForm(current=>current&&({...current,type:event.target.value as ActivityItem['type']}))}><option value="agendamento">Agendamento de cliente</option><option value="compromisso">Compromisso</option><option value="tarefa">Tarefa</option><option value="lembrete">Lembrete</option></select></label><label>Título<input required maxLength={160} value={form.title} onChange={event=>setForm(current=>current&&({...current,title:event.target.value}))} placeholder="Ex.: Ligar para o cliente"/></label><label>Cliente (opcional)<input list="tf-activity-clients" maxLength={160} value={form.clientName} onChange={event=>setForm(current=>current&&({...current,clientName:event.target.value}))} placeholder="Digite ou selecione o cliente"/><datalist id="tf-activity-clients">{clients.map(client=><option key={client.id} value={client.name}/>)}</datalist></label><label>Data e horário<input required type="datetime-local" value={form.dueAt} onChange={event=>setForm(current=>current&&({...current,dueAt:event.target.value}))}/></label><label className="tf-form-full">Observações<textarea maxLength={1200} value={form.notes} onChange={event=>setForm(current=>current&&({...current,notes:event.target.value}))} placeholder="Detalhes, endereço, materiais ou informações importantes"/></label>{message&&<em className="tf-form-error">{message}</em>}<div className="tf-modal-actions"><button type="button" className="tf-secondary" onClick={()=>setForm(null)}>Cancelar</button><button className="tf-primary" disabled={saving}>{saving?'Salvando…':'Salvar atividade'}</button></div></form></div>}
  </>;
}
function Home({
  numbersOnly = false,
  go,
  openMonth,
  clientCount,
  operationCount,
  allRows,
  monthPeriod,
  activeDeals,
  activityCount,
}: {
  numbersOnly?: boolean;
  go: (v: View) => void;
  openMonth: (period:string) => void;
  clientCount: number;
  operationCount: number;
  allRows: Operation[];
  monthPeriod: string;
  activeDeals: Deal[];
  activityCount: number;
}) {
  const [selectedKpi, setSelectedKpi] = useState<string | null>(null);
  const [selectedDistribution, setSelectedDistribution] = useState<string | null>(null);
  const [hoveredDistribution, setHoveredDistribution] = useState<string | null>(null);
  const [hoveredComparisonIndex, setHoveredComparisonIndex] = useState<number | null>(null);
  const [previousPeriod, setPreviousPeriod] = useState(()=>{const date=new Date(`${monthPeriod}-01T00:00:00Z`);date.setUTCMonth(date.getUTCMonth()-1);return date.toISOString().slice(0,7)});
  const [currentPeriod, setCurrentPeriod] = useState(monthPeriod);
  const comparisonMonths = [
    ["01", "Janeiro"], ["02", "Fevereiro"], ["03", "Março"], ["04", "Abril"],
    ["05", "Maio"], ["06", "Junho"], ["07", "Julho"], ["08", "Agosto"],
    ["09", "Setembro"], ["10", "Outubro"], ["11", "Novembro"], ["12", "Dezembro"],
  ];
  const comparisonYears = Array.from({ length: 8 }, (_, index) => String(2023 + index));
  const currentMonthRows = allRows.filter((o) => o.date.startsWith(currentPeriod));
  const activeDealCount=activeDeals.filter(deal=>{if(!deal.createdAt)return false;const date=new Date(deal.createdAt),local=new Date(date.getTime()-date.getTimezoneOffset()*60000);return local.toISOString().slice(0,7)===currentPeriod}).length;
  const groups = serviceCatalog.map(service=>{const matched=currentMonthRows.filter(operation=>productionProducts.find(product=>product.name===service.name)?.match(operation.product)),used=Array.from(new Set(matched.map(operation=>operation.operationType||operation.product))).slice(0,2);return {name:service.name,tone:service.tone,items:(used.length?used:service.subtopics.slice(0,2)).map(topic=>[topic,used.length?`${matched.filter(operation=>(operation.operationType||operation.product)===topic).length} registrada(s)`:"Sem movimentação"] as [string,string])}}),
    monthTotal = currentMonthRows.reduce((s, o) => s + o.value, 0),
    monthCommission = currentMonthRows.reduce((s, o) => s + o.commission, 0),
    monthCommissionPaid = currentMonthRows.reduce((s,o)=>s+o.commissionReceived,0),
    monthCommissionPending = currentMonthRows.reduce((s,o)=>s+o.commissionPending,0),
    monthClients = new Set(currentMonthRows.map((o) => o.clientId)).size,
    groupTotals = groups.map((g) => ({
      name: g.name,
      value: currentMonthRows
        .filter((o) => productionProducts.find(product=>product.name===g.name)?.match(o.product))
        .reduce((s, o) => s + o.value, 0),
      commission: currentMonthRows
        .filter((o) => productionProducts.find(product=>product.name===g.name)?.match(o.product))
        .reduce((s, o) => s + o.commission, 0),
    })),
    groupSum = Math.max(
      groupTotals.reduce((s, g) => s + g.value, 0),
      1,
    ),
    productTotals = productionProducts.map((g) => ({
      name: g.name,
      tone: g.tone,
      value: currentMonthRows
        .filter((o) => g.match(o.product))
        .reduce((s, o) => s + o.value, 0),
      count: currentMonthRows.filter((o) => g.match(o.product)).length,
    })),
    productSum = Math.max(
      productTotals.reduce((s, g) => s + g.value, 0),
      1,
    ),
    distribution = productTotals.map((g, i) => ({
      name: g.name,
      tone: g.tone,
      value: g.value,
      count: g.count,
      percent:
        i === productTotals.length - 1
          ? Math.max(
              0,
              100 -
                productTotals
                  .slice(0, i)
                  .reduce(
                    (s, x) => s + Math.round((x.value / productSum) * 100),
                    0,
                  ),
            )
        : Math.round((g.value / productSum) * 100),
    }));
  const selectedSlice = selectedDistribution
    ? distribution.find((item) => item.name === selectedDistribution) || null
    : null;
  const activeSlice = hoveredDistribution
    ? distribution.find((item) => item.name === hoveredDistribution) || selectedSlice
    : selectedSlice;
  const monthReference = new Date(`${currentPeriod}-01T00:00:00Z`);
  monthReference.setUTCMonth(monthReference.getUTCMonth() - 1);
  const priorMonthPeriod = monthReference.toISOString().slice(0, 7);
  const priorMonthTotal = allRows.filter((operation) => operation.date.startsWith(priorMonthPeriod)).reduce((sum, operation) => sum + operation.value, 0);
  const monthDelta = priorMonthTotal > 0 ? ((monthTotal - priorMonthTotal) / priorMonthTotal) * 100 : null;
  const previousMonthRows = allRows.filter((o) => o.date.startsWith(previousPeriod));
  const periodLabel = (period: string) => {
    if (!period) return "Período";
    const label = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${period}-01T00:00:00Z`));
    return label.charAt(0).toUpperCase() + label.slice(1);
  };
  const monthLabel = (period: string) => comparisonMonths.find(([value]) => value === period.slice(5))?.[1] || "Período";
  const comparisonProducts = productionProducts
    .map((product) => ({
      ...product,
      current: currentMonthRows.filter((o) => product.match(o.product)).reduce((sum, o) => sum + o.value, 0),
      previous: previousMonthRows.filter((o) => product.match(o.product)).reduce((sum, o) => sum + o.value, 0),
    }))
    .filter((product) => product.current > 0 || product.previous > 0);
  const currentProduction = currentMonthRows.reduce((sum, o) => sum + o.value, 0);
  const previousProduction = previousMonthRows.reduce((sum, o) => sum + o.value, 0);
  const chartMax = Math.max(1, ...comparisonProducts.flatMap((product) => [product.current, product.previous]));
  const comparisonPoint = (value: number, index: number) => {
    const x = comparisonProducts.length === 1 ? 50 : (index / Math.max(1, comparisonProducts.length - 1)) * 100;
    const y = 86 - (value / chartMax) * 68;
    return { x, y };
  };
  const currentPoints = comparisonProducts.map((product, index) => comparisonPoint(product.current, index));
  const previousPoints = comparisonProducts.map((product, index) => comparisonPoint(product.previous, index));
  const linePath = (points: { x: number; y: number }[]) => points.map((point, index) => `${index ? "L" : "M"} ${point.x} ${point.y}`).join(" ");
  const areaPath = (points: { x: number; y: number }[]) => points.length ? `${linePath(points)} L ${points.at(-1)!.x} 90 L ${points[0].x} 90 Z` : "";
  return (
    <>
      <section className="tf-command-hero">
        <div className="tf-command-copy">
          <small>PAINEL EXECUTIVO · {periodLabel(currentPeriod).toUpperCase()}</small>
          <h1>{numbersOnly ? "Painel de Gestão" : "Gestão TF"}</h1>
          <p>
            Atendimentos, produção e resultados organizados em uma única visão.
          </p>
        </div>
      </section>
      <section className="tf-kpi-strip" aria-label="Indicadores do mês">
        {[
          { id: "clientes", label: "CLIENTES DO MÊS", value: monthClients, note: `Base histórica: ${clientCount.toLocaleString("pt-BR")}`, action: "Ver clientes do mês →", open: () => openMonth(currentPeriod) },
          { id: "producao", label: "PRODUÇÃO", value: brl(monthTotal), note: `${currentMonthRows.length} operações em ${periodLabel(currentPeriod)}` },
          { id: "comissoes", label: "COMISSÕES", value: brl(monthCommission), note: `Pagas ${brl(monthCommissionPaid)} · A receber ${brl(monthCommissionPending)}` },
          { id: "andamento", label: "EM ANDAMENTO", value: activeDealCount, note: "Novos atendimentos" },
          { id: "agenda", label: "COMPROMISSOS E NEGÓCIOS", value: activityCount, note: activityCount ? `${activityCount} para hoje ou atrasado${activityCount === 1 ? "" : "s"}` : "Agenda do escritório em dia", action: "Ver atividades →", open: () => go("compromissos") },
        ].map(item => <article key={item.id} className={`tf-kpi-navigate${selectedKpi === item.id ? " is-selected" : ""}${item.id === "agenda" ? ` tf-activity-kpi${activityCount ? " due" : ""}` : ""}`}>
          <button type="button" aria-pressed={item.open ? undefined : selectedKpi === item.id} onClick={() => { setSelectedKpi(item.id); item.open?.(); }}>
            <small>{item.label}</small><strong>{item.value}</strong><span>{item.note}</span>{item.action && <em>{item.action}</em>}
          </button>
        </article>)}
      </section>
      <section className="tf-executive-chart tf-month-comparison">
        <header className="tf-comparison-header">
          <div>
            <small>PRODUÇÃO COMPARATIVA</small>
            <h2>{monthLabel(previousPeriod)} <span className="tf-versus">/</span> {monthLabel(currentPeriod)}</h2>
            <p>Compare a produção dos períodos escolhidos por produto.</p>
          </div>
          <div className="tf-comparison-total">
            <span className="period-one"><div className="tf-period-picker"><CalendarDays aria-hidden="true"/><div className="tf-period-selectors"><select aria-label="Mês do primeiro período" value={previousPeriod.slice(5)} onChange={(e)=>setPreviousPeriod(`${previousPeriod.slice(0,4)}-${e.target.value}`)}>{comparisonMonths.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select><select aria-label="Ano do primeiro período" value={previousPeriod.slice(0,4)} onChange={(e)=>setPreviousPeriod(`${e.target.value}-${previousPeriod.slice(5)}`)}>{comparisonYears.map((year)=><option key={year}>{year}</option>)}</select></div></div><strong>{brl(previousProduction)}</strong></span>
            <span className="period-two"><div className="tf-period-picker"><CalendarDays aria-hidden="true"/><div className="tf-period-selectors"><select aria-label="Mês do segundo período" value={currentPeriod.slice(5)} onChange={(e)=>setCurrentPeriod(`${currentPeriod.slice(0,4)}-${e.target.value}`)}>{comparisonMonths.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select><select aria-label="Ano do segundo período" value={currentPeriod.slice(0,4)} onChange={(e)=>setCurrentPeriod(`${e.target.value}-${currentPeriod.slice(5)}`)}>{comparisonYears.map((year)=><option key={year}>{year}</option>)}</select></div></div><strong>{brl(currentProduction)}</strong></span>
          </div>
        </header>
        <div className="tf-comparison-legend">
          <span><i className="previous" /> {monthLabel(previousPeriod)}</span>
          <span><i className="current" /> {monthLabel(currentPeriod)}</span>
        </div>
        <div className="tf-comparison-chart">
          {comparisonProducts.length ? <>
            <svg className="tf-comparison-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-label={`Comparativo da produção de ${periodLabel(previousPeriod)} e ${periodLabel(currentPeriod)} por produto`}>
              <defs>
                <linearGradient id="tf-current-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e7bd68" stopOpacity=".46"/><stop offset="1" stopColor="#e7bd68" stopOpacity="0"/></linearGradient>
                <linearGradient id="tf-previous-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#55d6a2" stopOpacity=".34"/><stop offset="1" stopColor="#55d6a2" stopOpacity="0"/></linearGradient>
                <filter id="tf-line-glow"><feGaussianBlur stdDeviation="1.25" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
              </defs>
              <path className="tf-comparison-area previous" d={areaPath(previousPoints)} />
              <path className="tf-comparison-area current" d={areaPath(currentPoints)} />
              <path className="tf-comparison-line previous" d={linePath(previousPoints)} />
              <path className="tf-comparison-line current" d={linePath(currentPoints)} />
              {comparisonProducts.map((product, index) => <g key={product.name}>
                <circle className="tf-comparison-dot previous" cx={previousPoints[index].x} cy={previousPoints[index].y} r={hoveredComparisonIndex === index ? 2.1 : 1.35}/>
                <circle className="tf-comparison-dot current" cx={currentPoints[index].x} cy={currentPoints[index].y} r={hoveredComparisonIndex === index ? 2.1 : 1.35}/>
              </g>)}
            </svg>
            <div className="tf-comparison-hit-grid">
              {comparisonProducts.map((product, index) => <button key={product.name} type="button" onMouseEnter={() => setHoveredComparisonIndex(index)} onMouseLeave={() => setHoveredComparisonIndex(null)} onFocus={() => setHoveredComparisonIndex(index)} onBlur={() => setHoveredComparisonIndex(null)} aria-label={`${product.name}: ${periodLabel(previousPeriod)} ${brl(product.previous)}, ${periodLabel(currentPeriod)} ${brl(product.current)}`}>
                {hoveredComparisonIndex === index && <span className="tf-comparison-tooltip"><b>{product.name}</b><em>{monthLabel(previousPeriod)} <strong>{brl(product.previous)}</strong></em><em>{monthLabel(currentPeriod)} <strong>{brl(product.current)}</strong></em></span>}
                <span>{product.name}</span>
              </button>)}
            </div>
          </> : <div className="tf-comparison-empty">Cadastre operações para visualizar o comparativo.</div>}
        </div>
      </section>
      <div className="tf-overview-layout">
        <section className="tf-operation-board">
          <header>
            <div>
              <small>OPERAÇÕES E SERVIÇOS</small>
              <h2>Visão por categoria</h2>
            </div>
            <button onClick={() => go("producao")}>
              Ver produção completa →
            </button>
          </header>
          <div className="tf-board-labels">
            <span>Categoria</span>
            <span>Serviço</span>
            <span>Produção</span>
            <span>Comissão</span>
          </div>
          {groups.map((group) => (
            <article
              className={`tf-service-band ${group.tone}`}
              key={group.name}
            >
              <strong>{group.name}</strong>
              <div>
                {group.items.map((item) => (
                  <span key={item[0]}>
                    <b>{item[0]}</b>
                    <small>{item[1]}</small>
                  </span>
                ))}
              </div>
              <div className="tf-band-values">
                <span>
                  <b>
                    {brl(
                      groupTotals.find((g) => g.name === group.name)?.value ||
                        0,
                    )}
                  </b>
                  <small>Produzido</small>
                </span>
                <span>
                  <b>
                    {brl(
                      groupTotals.find((g) => g.name === group.name)
                        ?.commission || 0,
                    )}
                  </b>
                  <small>Comissão</small>
                </span>
              </div>
            </article>
          ))}
          <footer>
            <span>
              <b>{operationCount.toLocaleString("pt-BR")}</b>
              <small>operações no histórico</small>
            </span>
            <button onClick={() => go("clientes")}>
              Pesquisar base de clientes
            </button>
          </footer>
        </section>
        <aside className="tf-insight-column">
          <section className="tf-result-card">
            <header>
              <div>
                <small>RESULTADO DO MÊS</small>
                <h2>Distribuição da produção</h2>
              </div>
              <button onClick={() => go("relatorios")}>Relatório</button>
            </header>
            <div
              className="tf-premium-donut"
              role="img"
              aria-label="Distribuição percentual da produção"
            >
              <svg className="tf-pie-svg" viewBox="0 0 320 290" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
                <defs>
                  {Object.entries(distributionColors).map(([tone, color]) => (
                    <linearGradient key={tone} id={`tf-gradient-${tone}`} x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0" stopColor={color} stopOpacity="0.82" />
                      <stop offset="0.55" stopColor={color} />
                      <stop offset="1" stopColor={color} />
                    </linearGradient>
                  ))}
                  <radialGradient id="tf-chart-core" cx="38%" cy="28%" r="78%">
                    <stop offset="0" stopColor="#ffffff" />
                    <stop offset="0.7" stopColor="#ffffff" />
                    <stop offset="1" stopColor="#f1f4f8" />
                  </radialGradient>
                </defs>
                <ellipse className="tf-pie-shadow" cx="160" cy="260" rx="104" ry="13" />
                <g className="tf-pie-depth">
                  {distribution.map((item, index) => {
                    const start = -90 + distribution.slice(0, index).reduce((sum, x) => sum + x.percent * 3.6, 0);
                    const end = start + item.percent * 3.6;
                    return item.percent > 0 ? (
                      <path key={`depth-${item.name}`} d={donutSlicePath(start, end)} fill={distributionColors[item.tone] || "#c9a35e"} />
                    ) : null;
                  })}
                </g>
                {distribution.map((item, index) => {
                  const start = -90 + distribution.slice(0, index).reduce((sum, x) => sum + x.percent * 3.6, 0);
                  const end = start + item.percent * 3.6;
                  return item.percent > 0 ? (
                    <path
                      key={item.name}
                      d={donutSlicePath(start, end)}
                      fill={`url(#tf-gradient-${item.tone})`}
                      className={activeSlice?.name === item.name ? "active" : ""}
                      onMouseEnter={() => setHoveredDistribution(item.name)}
                      onMouseLeave={() => setHoveredDistribution(null)}
                      onClick={() => setSelectedDistribution(selectedDistribution === item.name ? null : item.name)}
                    />
                  ) : null;
                })}
                <circle className="tf-pie-core" cx="160" cy="135" r="53" fill="url(#tf-chart-core)" />
                {distribution.map((item, index) => {
                  if (item.percent < 4) return null;
                  const start = -90 + distribution.slice(0, index).reduce((sum, x) => sum + x.percent * 3.6, 0);
                  const end = start + item.percent * 3.6;
                  const point = sliceLabelPoint(start, end);
                  return <text key={`label-${item.name}`} className="tf-pie-percent" x={point.x} y={point.y}>{item.percent}%</text>;
                })}
              </svg>
              <div className="tf-pie-center">
                <small>{activeSlice ? activeSlice.name : "PRODUÇÃO TOTAL"}</small>
                <strong>{activeSlice ? brl(activeSlice.value) : brl(monthTotal)}</strong>
                <b>{activeSlice ? `${activeSlice.percent}% do total` : monthDelta === null ? `${currentMonthRows.length} operações` : `${monthDelta >= 0 ? "▲" : "▼"} ${Math.abs(monthDelta).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`}</b>
                <span>{activeSlice ? `${activeSlice.count} contrato${activeSlice.count === 1 ? "" : "s"}` : "VS. MÊS ANTERIOR"}</span>
              </div>
            </div>
            <ul>
              {distribution.map((item) => (
                <li key={item.name} className={selectedDistribution === item.name ? "selected" : ""}>
                  <i className={item.tone} />
                  <button
                    type="button"
                    onClick={() => setSelectedDistribution(selectedDistribution === item.name ? null : item.name)}
                    aria-pressed={selectedDistribution === item.name}
                  >
                    <span>{item.name}<small>{brl(item.value)} · {item.count} contrato{item.count === 1 ? "" : "s"}</small><i className="tf-pie-bar"><i style={{ width: `${item.percent}%`, background: distributionColors[item.tone] || "#1a73e8" }} /></i></span>
                    <b style={{ color: distributionColors[item.tone] || "#1a73e8" }}>{item.percent}%</b>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
      <section className="tf-quick-panel tf-quick-panel-horizontal">
        <header>
          <small>ACESSO RÁPIDO</small>
          <h2>O que deseja fazer?</h2>
        </header>
        <div>
          <button onClick={() => go("bancos")}>
            ◇
            <span>
              <b>Acessar bancos</b>
              <small>Central de links</small>
            </span>
          </button>
          <button onClick={() => go("clientes")}>
            ⌕
            <span>
              <b>Buscar cliente</b>
              <small>Consultar histórico</small>
            </span>
          </button>
          <button onClick={() => go("relatorios")}>
            ↗
            <span>
              <b>Gerar relatório</b>
              <small>Produção e comissão</small>
            </span>
          </button>
          <button onClick={() => go("atendimento")}>
            ＋
            <span>
              <b>Novo atendimento</b>
              <small>Iniciar atendimento</small>
            </span>
          </button>
        </div>
      </section>
    </>
  );
}
function Clients({
  data,
  open,
}: {
  data: Client[];
  open: (c: Client) => void;
}) {
  return (
    <>
      <Title
        over="BASE ÚNICA DE CLIENTES"
        title="Clientes"
        text="Um cadastro por pessoa, com todo o histórico preservado."
        action="Cadastrar cliente"
      />
      <div className="tf-filters">
        <button className="active">
          Todos <b>{data.length}</b>
        </button>
        <button>Com operação ativa</button>
        <button>Sem movimentação</button>
        <span />
        <button>⚙ Filtros</button>
        <button>⇧ Importar planilhas</button>
      </div>
      <div className="tf-client-list">
        <div className="tf-list-head">
          <span>CLIENTE</span>
          <span>CONTATO</span>
          <span>BENEFÍCIO</span>
          <span>PARCEIRO</span>
          <span>OPERAÇÕES</span>
          <span>ÚLTIMA OPERAÇÃO</span>
          <span />
        </div>
        {[...data].sort((a,b)=>a.name.localeCompare(b.name,"pt-BR",{sensitivity:"base"})).map((c) => {
          const co:Operation[] = [];
          return (
            <button
              className="tf-client-row"
              key={c.id}
              onClick={() => open(c)}
            >
              <span className="tf-client-name">
                <i>
                  {c.name
                    .split(" ")
                    .slice(0, 2)
                    .map((n) => n[0])
                    .join("")}
                </i>
                <b>
                  {c.name}
                  <small>{formatCpf(c.cpf)}</small>
                </b>
              </span>
              <span>
                {formatPhone(c.phone)}
                <small>{c.city}</small>
              </span>
              <span>{c.benefit}</span>
              <span>{c.partner}</span>
              <strong>{co.length}</strong>
              <span>
                {co[0] ? fmt(co[0].date) : "—"}
                <small>{co[0]?.product}</small>
              </span>
              <em>›</em>
            </button>
          );
        })}
      </div>
    </>
  );
}
function OpTable({ rows, clientsData, openClient }: { rows: Operation[]; clientsData: Client[]; openClient?:(client:Client)=>void }) {
  return (
    <div className="tf-op-table">
      {rows.map((o) => {const client=clientsData.find((c) => c.id === o.clientId);return (
        <button type="button" className="tf-op-row" key={o.id} onClick={()=>client&&openClient?.(client)} disabled={!openClient}>
          <span>
            <b>{client?.name}</b>
            <small>{o.product}</small>
          </span>
          <span>
            {o.bank?<OperationBank value={o.bank}/>:<b>Banco não informado</b>}
            <small>{fmt(o.date)}</small>
          </span>
          <strong className="tf-op-value">{brl(o.value)}</strong>
          <em className={`tf-op-status ${operationStatusTone(o.status)}`}>
            {/finalizado|pago|conclu/i.test(o.status||"") ? "Finalizado" : o.status||"Sem situação"}
          </em>
          {openClient&&<i>›</i>}
        </button>
      )})}
    </div>
  );
}
function currentCrmDate() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (type: string) => parts.find(item => item.type === type)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
function currentCrmMonth() { return currentCrmDate().slice(0, 7); }

function Production({ rows, clientsData, initialPeriod=currentCrmMonth(), openClient }: { rows: Operation[]; clientsData: Client[]; initialPeriod?:string; openClient:(client:Client)=>void }) {
  const [statusFilter,setStatusFilter]=useState("all"),[search,setSearch]=useState(""),[periodMode,setPeriodMode]=useState("month"),[periodValue,setPeriodValue]=useState(initialPeriod);
  const comparisonMonth = periodMode==="month" && periodValue ? periodValue : currentCrmMonth();
  const [comparisonYear, comparisonNumber] = comparisonMonth.split("-").map(Number);
  const previousComparisonMonth = new Date(Date.UTC(comparisonYear, comparisonNumber - 2, 1)).toISOString().slice(0,7);
  const comparisonLabel = (period: string) => new Intl.DateTimeFormat("pt-BR", {month:"long", year:"numeric", timeZone:"UTC"}).format(new Date(`${period}-01T00:00:00Z`));
  const currentRows=rows.filter(o=>o.date.startsWith(comparisonMonth));
  const previousRows=rows.filter(o=>o.date.startsWith(previousComparisonMonth));
  const registeredProducts=Array.from(new Set(rows.map(operation=>operation.product).filter(Boolean))).sort((a,b)=>a.localeCompare(b,"pt-BR",{sensitivity:"base"}));
  const filtered=rows.filter(o=>{
    const customer=clientsData.find(c=>c.id===o.clientId)?.name||"";
    const statusOk=statusFilter==="all"||(statusFilter==="paid"?/pago|finalizado|conclu/i.test(o.status):statusFilter==="approved"?/aprov|pago|finalizado|conclu/i.test(o.status):/análise|analise/i.test(o.status));
    const searchOk=periodMode==="product"?(!search||o.product===search):(!search||`${customer} ${o.product} ${o.bank} ${o.id}`.toLowerCase().includes(search.toLowerCase()));
    const periodOk=!periodValue||(periodMode==="day"?o.date===periodValue:periodMode==="year"?o.date.startsWith(periodValue):periodMode==="month"?o.date.startsWith(periodValue):true);
    return statusOk&&searchOk&&periodOk;
  });
  const total = filtered.reduce((s, o) => s + o.value, 0),
    paid = filtered.filter((o) => /pago|finalizado|conclu/i.test(o.status)).length,
    approved = filtered.filter((o) =>
      /aprov|pago|finalizado|conclu/i.test(o.status),
    ).length;
  const periodClients=Array.from(new Set(filtered.map(operation=>operation.clientId))).map(id=>clientsData.find(client=>client.id===id)).filter(Boolean) as Client[];
  const rawPeriodLabel=periodMode==="month"&&periodValue?new Intl.DateTimeFormat("pt-BR",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(`${periodValue}-01T00:00:00Z`)):periodMode==="product"&&search?`produto ${search}`:"período selecionado";
  const selectedPeriodLabel=rawPeriodLabel.charAt(0).toUpperCase()+rawPeriodLabel.slice(1);
  const modalityOrder=["Financiamento","Consignado INSS","Consignado Federal (SIAPE)","Consignado Estadual","Consignado Municipal","Consignado","Proteção Auto","Consórcio","CLT","Crédito com garantia","FGTS","Seguros","Assessoria Financeira"];
  const productionGroupFor=(operation:Operation)=>{
    const contract=operation.contractType||operation.product||"";
    const label=[operation.product,contract,operation.agreement].filter(Boolean).join(" ").toLocaleLowerCase("pt-BR");
    if(/consign|inss|rmc|rcc|cartão benefício/.test(label)){
      if(/estadual|estado/.test(label))return {name:"Consignado Estadual",tone:"rose"};
      if(/federal|siape/.test(label))return {name:"Consignado Federal (SIAPE)",tone:"rose"};
      if(/municipal|município|prefeitura/.test(label))return {name:"Consignado Municipal",tone:"rose"};
      if(/clt|trabalhador|privado/.test(label))return {name:"CLT",tone:"violet"};
      if(/inss/.test(label))return {name:"Consignado INSS",tone:"rose"};
      return {name:"Consignado",tone:"rose"};
    }
    const product=productionProducts.find(product=>product.match(operation.product));
    return product?{name:product.name,tone:product.tone}:{name:"Outros",tone:"blue"};
  };
  // Assign each operation to exactly one group, preserving the registered agreement.
  const groupedOperations=new Map<string,{name:string;tone:string;rows:Operation[]}>();
  for(const operation of filtered){
    const category=productionGroupFor(operation);
    const group=groupedOperations.get(category.name);
    if(group)group.rows.push(operation);
    else groupedOperations.set(category.name,{...category,rows:[operation]});
  }
  const productionGroups=Array.from(groupedOperations.values()).sort((a,b)=>{
    const rank=(name:string)=>{const index=modalityOrder.indexOf(name);return index<0?modalityOrder.length:index;};
    return rank(a.name)-rank(b.name);
  });
  return (
    <>
      <Title
        over={`OPERAÇÃO COMERCIAL · ${selectedPeriodLabel.toUpperCase()}`}
        title="Produção"
        text={`Operações de ${selectedPeriodLabel}, organizadas por produto e cliente.`}
        action="Nova produção"
      />
      <section className="tf-metrics compact">
        <Metric icon="○" label="Em atendimento" value="0" note="Setembro" />
        <Metric
          icon="◌"
          label="Em análise"
          value={brl(
            filtered
              .filter((o) => /análise|analise/i.test(o.status))
              .reduce((s, o) => s + o.value, 0),
          )}
          note={`${filtered.filter((o) => /análise|analise/i.test(o.status)).length} operações`}
        />
        <Metric
          icon="✓"
          label="Aprovadas"
          value={String(approved)}
          note={brl(total)}
        />
        <Metric
          icon="R$"
          label="Finalizados"
          value={String(paid)}
          note={brl(
            filtered
              .filter((o) => /pago|finalizado|conclu/i.test(o.status))
              .reduce((s, o) => s + o.value, 0),
          )}
        />
      </section>
      <section className="tf-production-compare tf-panel"><PanelTitle over="COMPARATIVO MENSAL" title="Mês anterior e mês atual"/><div>{(()=>{const prevTotal=previousRows.reduce((s,o)=>s+o.value,0),curTotal=currentRows.reduce((s,o)=>s+o.value,0),variation=prevTotal>0?((curTotal-prevTotal)/prevTotal)*100:null;return [{key:"prev",tag:"MÊS ANTERIOR",label:comparisonLabel(previousComparisonMonth),rows:previousRows},{key:"cur",tag:"MÊS ATUAL",label:comparisonLabel(comparisonMonth),rows:currentRows}].map(period=><article key={period.key} className={`tf-compare-${period.key}`}><span><small className="tf-compare-tag">{period.tag}</small><b>{period.label.replace(/ de (\d{4})$/," $1")}</b><small>{period.rows.length} {period.rows.length===1?"operação":"operações"}</small></span><strong>{brl(period.rows.reduce((s,o)=>s+o.value,0))}</strong>{period.key==="cur"&&variation!==null&&<i className={`tf-compare-variation ${variation>=0?"up":"down"}`}>{variation>=0?"▲":"▼"} {Math.abs(variation).toLocaleString("pt-BR",{maximumFractionDigits:1})}% em relação ao mês anterior</i>}<em><small>COMISSÕES</small><b>{brl(period.rows.reduce((s,o)=>s+o.commission,0))}</b></em></article>);})()}</div></section>
      <section className="tf-panel">
        <div className="tf-production-controls">
          <label>Consultar por<select value={periodMode} onChange={e=>{const mode=e.target.value;setPeriodMode(mode);setSearch("");setPeriodValue(mode==="year"?currentCrmDate().slice(0,4):mode==="day"?currentCrmDate():mode==="month"?currentCrmMonth():"")}}><option value="month">Mês</option><option value="day">Dia</option><option value="year">Ano</option><option value="proposal">Proposta</option><option value="client">Cliente</option><option value="product">Produto</option></select></label>
          {["month","day","year"].includes(periodMode)&&<label>Período<input type={periodMode==="month"?"month":periodMode==="day"?"date":"number"} value={periodValue} onChange={e=>setPeriodValue(e.target.value)} /></label>}
          {periodMode==="product"?<label>Produto / serviço<select value={search} onChange={e=>setSearch(e.target.value)}><option value="">Todos os produtos</option>{registeredProducts.map(product=><option key={product} value={product}>{product}</option>)}</select></label>:<label>{periodMode==="proposal"?"Número da proposta":periodMode==="client"?"Nome do cliente":"Pesquisar"}<input value={search} onChange={e=>setSearch(e.target.value)} placeholder={periodMode==="client"?"Digite o nome":"Cliente, produto, banco ou proposta"}/></label>}
        </div>
        <div className="tf-filters">
          <button className={statusFilter==="all"?"active":""} onClick={()=>setStatusFilter("all")}>Todas · {filtered.length}</button>
          <button className={statusFilter==="analysis"?"active":""} onClick={()=>setStatusFilter("analysis")}>Em análise</button>
          <button className={statusFilter==="approved"?"active":""} onClick={()=>setStatusFilter("approved")}>Aprovadas</button>
          <button className={statusFilter==="paid"?"active":""} onClick={()=>setStatusFilter("paid")}>Pagas · {paid}</button>
        </div>
        <section hidden className="tf-production-clients tf-production-clients-grouped">
          <header><span><small>ACESSO RÁPIDO</small><h3>Clientes de {selectedPeriodLabel}</h3></span><b>{periodClients.length} {periodClients.length===1?"cliente":"clientes"}</b></header>
          <div className="tf-production-modalities">{productionGroups.map(group=>{const groupClients=Array.from(new Set(group.rows.map(operation=>operation.clientId))).map(id=>clientsData.find(client=>client.id===id)).filter(Boolean) as Client[];return <section className={`tf-production-modality tone-${group.tone}`} key={group.name}><header><h4>{group.name}</h4><span>{groupClients.length} {groupClients.length===1?"cliente":"clientes"} · {group.rows.length} {group.rows.length===1?"operação":"operações"}</span></header><div className="tf-production-modality-clients">{groupClients.map(client=>{const clientRows=group.rows.filter(operation=>operation.clientId===client.id);return <button type="button" key={client.id} onClick={()=>openClient(client)}><span><strong>{client.name}</strong><small>{clientRows.length} {clientRows.length===1?"operação":"operações"}</small></span><b>{brl(clientRows.reduce((sum,operation)=>sum+operation.value,0))}</b><i>›</i></button>})}</div></section>})}</div>
        </section>
        {filtered.length ? (
          <div className="tf-production-operation-groups">{productionGroups.map(group=><section className={`tf-production-operation-group tone-${group.tone}`} data-product={group.name} key={group.name}><header><h3>{group.name}</h3><span>{group.rows.length} {group.rows.length===1?"operação":"operações"} · {brl(group.rows.reduce((sum,operation)=>sum+operation.value,0))}</span></header><OpTable rows={group.rows} clientsData={clientsData} openClient={openClient}/></section>)}</div>
        ) : (
          <div className="tf-table-empty">
            <i>▤</i>
            <h2>Nenhuma produção no período</h2>
            <p>
              Cadastre a primeira operação do mês para acompanhar seu andamento.
            </p>
            <button className="tf-primary">＋ Nova produção</button>
          </div>
        )}
      </section>
    </>
  );
}

function SmartChoice({label,value,onChange,options,required=true,helper,catalogKind,catalogOptions,onCatalogChange,sortByLength=false}: {label:string;value:string;onChange:(value:string)=>void;options:string[];required?:boolean;helper?:string;sortByLength?:boolean;catalogKind?:CatalogOption["kind"];catalogOptions?:CatalogOption[];onCatalogChange?:(option:CatalogOption)=>void}){
  const [open,setOpen]=useState(false);
  const normalized=value.trim().toLocaleLowerCase("pt-BR");
  const filtered=options.filter(option=>!normalized||option.toLocaleLowerCase("pt-BR").includes(normalized)).sort((a,b)=>(sortByLength ? productLabel(a).length - productLabel(b).length : 0)||a.localeCompare(b,"pt-BR",{sensitivity:"base"}));
  const catalog= catalogOptions?.filter(option=>option.kind===catalogKind && option.label.toLocaleLowerCase("pt-BR").includes(normalized)) || [];
  const saveOption=async()=>{
    if(!catalogKind||!value.trim()||filtered.some(option=>option.toLocaleLowerCase("pt-BR")===normalized))return;
    const response=await fetch('/api/catalog-options',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({kind:catalogKind,label:value.trim()})});
    const data=await response.json();
    if(response.ok&&data.option){onCatalogChange?.(data.option);onChange(data.option.label);setOpen(false);}else alert(data.error||'Não foi possível cadastrar esta opção.');
  };
  const removeOption=async(option:CatalogOption)=>{
    const response=await fetch(`/api/catalog-options?id=${option.id}`,{method:'DELETE'});
    if(response.ok){onCatalogChange?.({...option,label:''});if(option.label===value)onChange('');}else{const data=await response.json().catch(()=>({}));alert(data.error||'Não foi possível remover esta opção.');}
  };
  return <label className="tf-smart-choice">{label}<span><input required={required} value={value} onFocus={()=>setOpen(true)} onBlur={()=>window.setTimeout(()=>setOpen(false),160)} onChange={event=>{onChange(event.target.value);setOpen(true)}} onKeyDown={event=>{if(event.key==="Escape")setOpen(false);if(event.key==="Enter"&&catalogKind){event.preventDefault();void saveOption();}}} placeholder="Digite ou selecione" autoComplete="off"/><i className="tf-smart-create-cue" aria-hidden="true"><Plus/></i>{open&&<div className="tf-smart-options" role="listbox">{filtered.length?filtered.map(option=>{const custom=catalog.find(item=>item.label===option);return <span className="tf-smart-option" key={option}><button type="button" role="option" aria-selected={option===value} onMouseDown={event=>event.preventDefault()} onClick={()=>{onChange(option);setOpen(false)}}>{option}</button>{custom&&<button type="button" className="tf-smart-option-remove" aria-label={`Excluir ${option}`} onMouseDown={event=>event.preventDefault()} onClick={event=>{event.stopPropagation();void removeOption(custom)}}>×</button>}</span>}):<small>Nenhum nome encontrado.</small>}{catalogKind&&value.trim()&&!filtered.some(option=>option.toLocaleLowerCase("pt-BR")===normalized)&&<button type="button" className="tf-smart-add" onMouseDown={event=>event.preventDefault()} onClick={()=>void saveOption()}>＋ Cadastrar “{value.trim()}”</button>}</div>}</span>{helper&&<small>{helper}</small>}</label>;
}

function FinalChoice({label,field,details,setDetails,options,required=true,sortByLength=false}:{label:string;field:string;details:Record<string,string>;setDetails:React.Dispatch<React.SetStateAction<Record<string,string>>>;options:string[];required?:boolean;sortByLength?:boolean}){
  const value=details[field]||"";
  if(["bank","product","operationType"].includes(field)){
    const visible=value==="__other"?details[`${field}Other`]||"":value;
    return <SmartChoice sortByLength={sortByLength} label={label} required={required} value={visible} options={options} onChange={next=>setDetails(current=>field==="product"?{...current,[field]:next,[`${field}Other`]:"",operationType:"",operationTypeOther:""}:{...current,[field]:next,[`${field}Other`]:""})} helper={field==="bank"?"Pesquise pelo nome ou digite uma nova instituição.":"Selecione uma opção ou digite um novo nome."}/>;
  }
  return <label className="tf-final-choice">{label}<select required={required} value={value} onChange={e=>setDetails(x=>({...x,[field]:e.target.value}))}><option value="">{required?"Selecione":"Não se aplica"}</option>{options.map(option=><option key={option}>{option}</option>)}<option value="__other">Cadastrar outro</option></select>{value==="__other"&&<input autoFocus required value={details[`${field}Other`]||""} onChange={e=>setDetails(x=>({...x,[`${field}Other`]:e.target.value}))} placeholder={`Informe ${label.toLowerCase()}`}/>}</label>;
}

function Kanban({
  deals,
  setDeals,
  user,
  members,
  partnerNames,
  receivables,
  catalogOptions,
  onCatalogChange,
  newDealRequest,
  focusDealId = 0,
  onMarkReceived,
  onReceivableCreated,
  onDataChanged,
}: {
  deals: Deal[];
  setDeals: React.Dispatch<React.SetStateAction<Deal[]>>;
  user:DashboardUser;
  members:TeamMember[];
  partnerNames:string[];
  receivables:Receivable[];
  catalogOptions:CatalogOption[];
  onCatalogChange:(option:CatalogOption)=>void;
  newDealRequest:number;
  focusDealId?:number;
  onMarkReceived:(id:number)=>void;
  onReceivableCreated:(item:Receivable)=>void;
  onDataChanged:()=>void;
}) {
  const boardRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const cards = Array.from(board.querySelectorAll<HTMLElement>(".tf-deal-card"));
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const height = Math.ceil(Math.max(0, ...cards.map(card => {
          const body = card.querySelector<HTMLElement>(".tf-card-body");
          const footer = card.querySelector<HTMLElement>(".tf-card-footer");
          const style = getComputedStyle(card);
          return (body?.getBoundingClientRect().height || 0) + (footer?.getBoundingClientRect().height || 0)
            + parseFloat(style.paddingTop) + parseFloat(style.paddingBottom)
            + parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
        })));
        if (height) board.style.setProperty("--tf-card-height", height + "px");
      });
    };
    const observer = new ResizeObserver(measure);
    cards.forEach(card => {
      card.querySelectorAll(".tf-card-body,.tf-card-footer").forEach(element => observer.observe(element));
    });
    measure();
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  });
  const baseColumns = [
    ["atendimento", "Atendimento", "Entrada"],
    ["analise", "Em análise", "Proposta"],
    ["indecisao", "Indecisão", "Acompanhamento"],
    ["assinatura", "Em assinatura", "Formalização"],
    ["pagamento", "Aguardando pagamento", "Banco / averbação"],
    ["finalizado", "Finalizado", "Concluído"],
  ];
  const [columnLabels,setColumnLabels]=useState<Record<string,string>>(()=>{try{return typeof window==="undefined"?{}:JSON.parse(localStorage.getItem("tf_kanban_columns")||"{}")}catch{return {}}});
  // Aumento da margem: clientes do INSS, antes do Atendimento e separados por uma divisória.
  // As propostas do simulador (etapa "financiamentos") aparecem no Atendimento.
  const columns=[["margem","Aumento da margem","INSS"],...baseColumns].map(([stage,name,sub])=>[stage,columnLabels[stage]||name,sub]);
  const managedOptions=(kind:CatalogOption["kind"],base:string[])=>Array.from(new Set([...base,...catalogOptions.filter(option=>option.kind===kind).map(option=>option.label)].filter(option=>option&&option.toLocaleLowerCase("pt-BR")!=="teste 3"))).sort((a,b)=>a.localeCompare(b,"pt-BR",{sensitivity:"base"}));
  const [form, setForm] = useState(false),
    [formStep, setFormStep] = useState<1 | 2>(1),
    [selectedProduct, setSelectedProduct] = useState("Financiamento"),
    [active, setActive] = useState<Deal | null>(null),
    [documentsDeal, setDocumentsDeal] = useState<Deal | null>(null),
    [details, setDetails] = useState<Record<string, string>>({}),
    [additionalOperations,setAdditionalOperations]=useState<Record<string,string>[]>([]),
    [menuId, setMenuId] = useState<number | null>(null),
    [returnDeal, setReturnDeal] = useState<Deal | null>(null),
    [returnForm, setReturnForm] = useState({returnAt:"",returnReason:"",returnNotes:"",phone:""}),
    [historyDeal, setHistoryDeal] = useState<Deal | null>(null),
    [editDeal, setEditDeal] = useState<Deal | null>(null),
    [editForm, setEditForm] = useState<Record<string,string>>({}),
    [showReturns, setShowReturns] = useState(false),
    [resumeStages,setResumeStages]=useState<Record<number,string>>({}),
    [clock,setClock]=useState(()=>Date.now()),
    [finalizing,setFinalizing]=useState(false),
    [kanbanOwner,setKanbanOwner]=useState<string>(user.role==="employee"?String(user.memberId):"all"),
    [dealOrder,setDealOrder]=useState<number[]>([]),
    [confirmAction, setConfirmAction] = useState<{
      deal: Deal;
      permanent: boolean;
    } | null>(null);
  const emptyCreateForm={bank:"",name:"",cpf:"",birthDate:"",phone:"",operationType:"",guaranteeType:"Veículo",vehicleValue:"",downPayment:"",financedValue:"",desiredCredit:""};
  const [createForm,setCreateForm]=useState(emptyCreateForm);
  const [createAssignee,setCreateAssignee]=useState(user.role==="employee"?String(user.memberId):"owner");
  const [closingDeal,setClosingDeal]=useState<Deal|null>(null),[closureReason,setClosureReason]=useState("Operação reprovada"),[closureNotes,setClosureNotes]=useState(""),[closing,setClosing]=useState(false),[closureError,setClosureError]=useState("");
  const closeAttendance=async(e:React.FormEvent)=>{e.preventDefault();if(!closingDeal||closing)return;setClosing(true);setClosureError("");try{const response=await fetch("/api/deals",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({id:closingDeal.id,action:"close",reason:closureReason,observations:closureNotes})});const result=await readApiPayload(response);if(!response.ok)throw new Error(result.error||"Não foi possível encerrar.");setDeals(rows=>rows.filter(row=>row.id!==closingDeal.id));setClosingDeal(null);onDataChanged();}catch(error){setClosureError(error instanceof Error?error.message:"Não foi possível encerrar.");}finally{setClosing(false);}};
  const [creating,setCreating]=useState(false),[editing,setEditing]=useState(false);
  const creatingRef=useRef(false),editingRef=useRef(false),movingRef=useRef(new Set<number>());
  const [movingIds,setMovingIds]=useState(new Set<number>());
  const [kanbanError,setKanbanError]=useState(""),[createError,setCreateError]=useState(""),[editError,setEditError]=useState("");
  const [createStage,setCreateStage]=useState("atendimento");
  const openCreate=(stage="atendimento")=>{setCreateStage(stage);setCreateAssignee(kanbanOwner==="all"?"owner":kanbanOwner);setCreateForm({...emptyCreateForm});setCreateError("");setFormStep(1);setSelectedProduct(stage==="margem"?"Consignado INSS":"Financiamento");setForm(true)};
  useEffect(()=>{if(newDealRequest>0)openCreate()},[newDealRequest]);
  // Link do aviso de WhatsApp (/?proposta=ID): abre o Kanban já no card da proposta.
  const focado=useRef(false);
  useEffect(()=>{
    if(!focusDealId||focado.current||!deals.some(d=>d.id===focusDealId))return;
    focado.current=true;
    window.setTimeout(()=>{const card=document.querySelector<HTMLElement>(`[data-deal-id="${focusDealId}"]`);if(!card)return;card.scrollIntoView({behavior:"smooth",block:"center",inline:"center"});card.classList.add("is-focus");window.setTimeout(()=>card.classList.remove("is-focus"),6000);},300);
  },[deals,focusDealId]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setForm(false);
        setFormStep(1);
        setSelectedProduct("Financiamento");
        setActive(null);
        setAdditionalOperations([]);
        setDocumentsDeal(null);
        setMenuId(null);
        setReturnDeal(null);
        setHistoryDeal(null);
        setEditDeal(null);
        setShowReturns(false);
        setConfirmAction(null);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  useEffect(()=>{const timer=window.setInterval(()=>setClock(Date.now()),30000);return()=>window.clearInterval(timer)},[]);
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if(formStep===1){setFormStep(2);return;}
    if(creatingRef.current)return;
    creatingRef.current=true;setCreating(true);setCreateError("");
    try {
      const financing=selectedProduct==="Financiamento",secured=selectedProduct==="Crédito com garantia";
      const body={stage:createStage,name:createForm.name.trim().toLocaleUpperCase("pt-BR"),cpf:cpfKey(createForm.cpf),birthDate:dateToIso(createForm.birthDate),phone:maskPhone(createForm.phone),product:selectedProduct,
        operationType:secured?(createForm.guaranteeType==="Imobiliário"?"Garantia de imóvel":"Garantia de veículo"):createForm.operationType||operationOptionsFor(selectedProduct)[0],
        ...(secured?{guaranteeType:createForm.guaranteeType}:{}),
        ...(isLegalDemand(selectedProduct)?{}:financing?{vehicleValue:moneyToStorage(createForm.vehicleValue),downPayment:moneyToStorage(createForm.downPayment),financedValue:moneyToStorage(createForm.financedValue)}:{desiredCredit:moneyToStorage(createForm.desiredCredit)}),
        bank:createForm.bank,assignedUserId:createAssignee==="owner"?null:Number(createAssignee)};
      const r=await fetch("/api/deals",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});
      const x=await readApiPayload<{deal?:Deal}>(r);
      if(!r.ok||!x.deal)throw new Error(x.error||"Não foi possível iniciar o atendimento.");
      const savedDeal={...x.deal,assignedName:members.find(member=>member.id===x.deal?.assignedUserId)?.name||x.deal.assignedName};
      if(user.role==="admin"&&kanbanOwner!=="all"&&kanbanOwner!==createAssignee)setKanbanOwner("all");
      setDeals(rows=>[savedDeal,...rows.filter(row=>row.id!==savedDeal.id)]);
      setForm(false);setFormStep(1);setCreateForm({...emptyCreateForm});setSelectedProduct("Financiamento");onDataChanged();
    }catch(error){setCreateError(error instanceof Error?error.message:"Não foi possível salvar. Tente novamente.");}
    finally{creatingRef.current=false;setCreating(false);}
  };
  const nowDate=new Date(clock);
  const nowIso = new Date(clock-nowDate.getTimezoneOffset()*60000).toISOString().slice(0,16);
  const visibleDeals=deals.filter(d=>user.role==="employee"?d.assignedUserId===user.memberId:kanbanOwner==="all"|| (kanbanOwner==="owner"?!d.assignedUserId:d.assignedUserId===Number(kanbanOwner)));
  const cardPhotos = kanbanPhotoAssignments(visibleDeals);
  useEffect(()=>{const ids=visibleDeals.map(deal=>deal.id);let stored:number[]=[];try{stored=JSON.parse(localStorage.getItem(`tf_kanban_order_${kanbanOwner}`)||"[]")}catch{}setDealOrder([...stored.filter(id=>ids.includes(id)),...ids.filter(id=>!stored.includes(id))])},[kanbanOwner,deals]);
  const reorderDeals=(sourceId:number,targetId:number)=>{setDealOrder(current=>{const next=current.filter(id=>id!==sourceId),targetIndex=next.indexOf(targetId);next.splice(targetIndex<0?next.length:targetIndex,0,sourceId);localStorage.setItem(`tf_kanban_order_${kanbanOwner}`,JSON.stringify(next));return next})};
  const pendingReturns = visibleDeals.filter((d)=>d.returnAt&&d.returnStatus!=="concluido");
  const returnWindowStart = (()=>{const day=new Date(`${nowIso.slice(0,10)}T12:00:00`);day.setDate(day.getDate()-2);return `${day.getFullYear()}-${String(day.getMonth()+1).padStart(2,'0')}-${String(day.getDate()).padStart(2,'0')}`;})();
  const todayReturns = pendingReturns.filter((d)=>d.returnAt!<=nowIso&&d.returnAt!.slice(0,10)>=returnWindowStart);
  const pendingReturnCount=todayReturns.length;
  useEffect(()=>{
    if(!pendingReturnCount)return;
    try{const key='tf-returns-alert-shown';if(sessionStorage.getItem(key))return;sessionStorage.setItem(key,'1');}catch{}
    setShowReturns(true);
  },[pendingReturnCount]);
  const futureDeals=pendingReturns.filter(d=>d.returnAt!>nowIso).sort((a,b)=>a.returnAt!.localeCompare(b.returnAt!));
  const scheduledReceivables=[...receivables].filter(item=>item.dueDate).sort((a,b)=>a.dueDate.localeCompare(b.dueDate));
  const pipelineDeals=[...visibleDeals].sort((a,b)=>{const first=dealOrder.indexOf(a.id),second=dealOrder.indexOf(b.id);return (first<0?Number.MAX_SAFE_INTEGER:first)-(second<0?Number.MAX_SAFE_INTEGER:second)});
  const openReturn = (d:Deal) => {
    setReturnDeal(d);
    setReturnForm({returnAt:d.returnAt||"",returnReason:d.returnReason||"",returnNotes:d.returnNotes||"",phone:formatPhone(d.phone)==="Não informado"?"":formatPhone(d.phone)});
    setMenuId(null);
  };
  const saveReturn = async (e:React.FormEvent) => {
    e.preventDefault(); if(!returnDeal)return;
    if(!returnForm.returnAt||!returnForm.returnReason.trim()){alert('Informe data, horário e motivo do retorno.');return;}
    const target=returnDeal,form={...returnForm},previous={returnAt:target.returnAt,returnReason:target.returnReason,returnNotes:target.returnNotes,returnStatus:target.returnStatus};
    // Fecha na hora e mostra o retorno já agendado; o servidor confirma em segundo plano.
    setDeals(xs=>xs.map(d=>d.id===target.id?{...d,returnAt:form.returnAt,returnReason:form.returnReason,returnNotes:form.returnNotes,returnStatus:'pendente'}:d));
    setReturnDeal(null);
    try{
      const r=await fetch('/api/deals',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({id:target.id,action:'schedule_return',...form})});
      const x=await r.json();
      if(!r.ok)throw new Error(x.error||'Não foi possível agendar o retorno.');
      setDeals(xs=>xs.map(d=>d.id===target.id?{...d,...x.deal}:d));onDataChanged();
    }catch(error){
      setDeals(xs=>xs.map(d=>d.id===target.id?{...d,...previous}:d));
      alert(error instanceof Error?error.message:'Não foi possível agendar o retorno.');
    }
  };
  const completeReturn = async (d:Deal) => {
    const r=await fetch('/api/deals',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({id:d.id,action:'complete_return'})});
    const x=await r.json(); if(r.ok){setDeals(xs=>xs.map(v=>v.id===d.id?{...v,...x.deal}:v));onDataChanged();}
  };
  const resumeFlow=async(d:Deal)=>{
    const resumeStage=resumeStages[d.id]||'atendimento';
    const r=await fetch('/api/deals',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({id:d.id,action:'resume_flow',resumeStage})});
    const x=await r.json();
    if(r.ok){setDeals(xs=>xs.map(v=>v.id===d.id?{...v,...x.deal}:v));setResumeStages(s=>{const next={...s};delete next[d.id];return next});if(todayReturns.length===1)setShowReturns(false);onDataChanged()}else alert(x.error||'Não foi possível reiniciar o fluxo.');
  };
  const openEdit = (d:Deal) => {
    setEditDeal(d);setEditError("");
    setEditForm({
      bank:bankOptionValue(d.bank),name:d.name||"",cpf:formatCpf(d.cpf),birthDate:formatDateBr(d.birthDate),phone:formatPhone(d.phone)==="Não informado"?"":formatPhone(d.phone),
      product:d.product||"",operationType:d.operationType||"",vehiclePlate:d.vehiclePlate||"",vehicleValue:formatMoneyInput(d.vehicleValue),
      financedValue:formatMoneyInput(d.financedValue),downPayment:formatMoneyInput(d.downPayment),desiredCredit:formatMoneyInput(d.desiredCredit||d.loanValue||d.value),guaranteeType:d.guaranteeType||(/imóvel|imobili|home equity/i.test(d.operationType||d.agreement||"")?"Imobiliário":"Veículo"),
    });
    setMenuId(null);
  };
  const saveEdit = async (e:React.FormEvent) => {
    e.preventDefault();if(!editDeal||editingRef.current)return;
    const id=editDeal.id;
    editingRef.current=true;setEditing(true);setEditError("");
    try {
      const normalizedEdit={bank:editForm.bank||"",name:editForm.name.toLocaleUpperCase("pt-BR"),cpf:cpfKey(editForm.cpf),birthDate:dateToIso(editForm.birthDate),phone:maskPhone(editForm.phone||""),product:editForm.product,
        ...(editForm.product==="Crédito com garantia"?{guaranteeType:editForm.guaranteeType,vehicleValue:moneyToStorage(editForm.vehicleValue)}:{}),
        ...(isLegalDemand(editForm.product)?{operationType:editForm.operationType}:editForm.product==="Financiamento"?{vehicleValue:moneyToStorage(editForm.vehicleValue),downPayment:moneyToStorage(editForm.downPayment),financedValue:moneyToStorage(editForm.financedValue)}:{desiredCredit:moneyToStorage(editForm.desiredCredit)})};
      const r=await fetch('/api/deals',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({id,action:'edit',details:normalizedEdit})});
      const x=await readApiPayload<{deal?:Deal}>(r);
      if(!r.ok||!x.deal)throw new Error(x.error||'Não foi possível editar o atendimento.');
      const savedDeal=x.deal;
      setDeals(rows=>rows.map(row=>row.id===id?{...row,...savedDeal}:row));setEditDeal(null);onDataChanged();
    }catch(error){setEditError(error instanceof Error?error.message:'Não foi possível salvar. Tente novamente.');}
    finally{editingRef.current=false;setEditing(false);}
  };
  const digits=(v='')=>v.replace(/\D/g,'');
  const calendarUrl=(d:Deal)=>{
    const start=(d.returnAt||'').replace(/[-:]/g,'').replace('T','T')+'00';
    const end=new Date(new Date(d.returnAt||'1970-01-01T00:00').getTime()+30*60000).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent('Retorno - '+d.name)}&dates=${start}/${end}&details=${encodeURIComponent((d.returnReason||'')+'\n'+(d.returnNotes||''))}`;
  };
  const move = async (d: Deal, stage: string) => {
    if (stage === "finalizado" && d.stage === "finalizado") {
      setActive(d);
      setAdditionalOperations([]);
      setDetails({
        name: d.name,
        documentType:"CPF",
        cpf: formatCpf(d.cpf),
        benefit:"",
        birthDate: formatDateBr(d.birthDate),
        phone: formatPhone(d.phone) === "Não informado" ? "" : formatPhone(d.phone),
        bank:d.bank?(finalBankOptions.includes(bankOptionValue(d.bank))?bankOptionValue(d.bank):"__other"):"",
        bankOther:d.bank&&!finalBankOptions.includes(bankOptionValue(d.bank))?d.bank:"",
        agreement:"",
        contractType:isLegalDemand(d.product)?d.product:"",
        product:isLegalDemand(d.product)?d.product:"",
        productOther:"",
        operationType:d.operationType||"",
        operationTypeOther:"",
        quotaQuantity:d.quotaQuantity||"1",
        quotaUnitValue:formatMoneyInput(d.quotaUnitValue),
        fipeValue:formatMoneyInput(d.fipeValue),
        promoter:"",
        promoterOther:"",
        producer:"",
        producerOther:"",
        origin:"",
        originOther:"",
        contractStatus:"",
        paidDate:"",
        operationDate:"",
        productionIndicator:"",
        installment:formatMoneyInput(d.installment),
        value:formatMoneyInput(d.value),
        term:d.term||"",
        dueDay:d.dueDay||"",
        adhesionFee:formatMoneyInput(d.adhesionFee),
        advisoryFee:formatMoneyInput(d.advisoryFee),
        bonus:formatMoneyInput(d.bonus),
        commissionRate:"",
        commissionCustomRate:d.commissionCustomRate||"",
        commissionAmount:formatMoneyInput(d.commissionAmount),
        commissionInstallments:d.commissionInstallments||(/consórcio/i.test(d.product)?"4":"1"),
        commissionPaid:"",
        commissionDueDate:"",
        invoiceRequired:"",
        invoiceNumber:d.invoiceNumber||"",
        invoiceValue:formatMoneyInput(d.invoiceValue),
        invoiceIssuedAt:"",
        invoicePaid:"",
        postSale:"",
        postSaleNotes:d.postSaleNotes||"",
      });
      return;
    }
    if(movingRef.current.has(d.id))return;
    movingRef.current.add(d.id);setMovingIds(new Set(movingRef.current));setKanbanError("");
    // Move immediately; persistence runs in the background with rollback on failure.
    setDeals(rows=>rows.map(row=>row.id===d.id?{...row,stage}:row));
    try {
      const r=await fetch("/api/deals",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({id:d.id,stage})});
      const result=await r.json();
      if(!r.ok)throw new Error(result.error||"Não foi possível mudar a etapa.");
      setDeals(rows=>result.status==='concluido'?rows.filter(row=>row.id!==d.id):rows.map(row=>row.id===d.id?{...row,stage:result.stage,status:result.status,needsCompletion:result.needsCompletion,updatedAt:result.updatedAt}:row));
      onDataChanged();
    }catch(error){
      setDeals(rows=>rows.map(row=>row.id===d.id?{...row,stage:d.stage}:row));
      setKanbanError(error instanceof Error?error.message:"Não foi possível salvar a etapa. Tente novamente.");
    }
    finally{movingRef.current.delete(d.id);setMovingIds(new Set(movingRef.current));}
  };
  const remove = async (d: Deal, permanent = false) => {
    const r = permanent
      ? await fetch(`/api/deals?id=${d.id}`, { method: "DELETE" })
      : await fetch("/api/deals", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ id: d.id, stage: "cancelado" }),
        });
    if (r.ok) {
      setDeals((xs) => xs.filter((x) => x.id !== d.id));
      setMenuId(null);
      setConfirmAction(null);onDataChanged();
    } else {
      const x = await r.json();
      alert(x.error || "Não foi possível concluir a ação.");
    }
  };
  const finalize = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || finalizing) return;
    setFinalizing(true);
    try {
      if (details.negotiationWithdrawn === "Sim") {
        const editResponse = await fetch("/api/deals", {method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({id:active.id,action:"edit",details:{name:details.name||active.name,cpf:cpfKey(details.cpf||""),birthDate:dateToIso(details.birthDate||""),phone:details.phone||active.phone||""}})});
        const edited = await readApiPayload(editResponse);
        if (!editResponse.ok) { alert(edited.error || "Confira os dados do cliente."); return; }
        const response = await fetch("/api/deals", {method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({id:active.id,action:"close",reason:"Cliente desistiu",observations:"Cliente desistiu da negociação."})});
        const result = await readApiPayload(response);
        if (!response.ok) { alert(result.error || "Não foi possível registrar a desistência."); return; }
        setDeals(rows=>rows.filter(row=>row.id!==active.id));
        setActive(null);
        setAdditionalOperations([]);
        onDataChanged();
        return;
      }
      const normalizeOperation=(source:Record<string,string>)=>({
        ...source,
        name:(source.name||details.name||'').toLocaleUpperCase('pt-BR'),
        bank:source.bank==="__other"?source.bankOther:source.bank,
        product:source.contractType||(source.product==="__other"?source.productOther:source.product),
        contractType:source.contractType||(source.product==="__other"?source.productOther:source.product),
        operationType:source.operationType==="__other"?source.operationTypeOther:source.operationType,
        promoter:source.promoter==="__other"?source.promoterOther:source.promoter,
        producer:source.producer==="__other"?source.producerOther:source.producer,
        origin:source.origin==="__other"?source.originOther:source.origin,
        cpf:cpfKey(source.cpf||details.cpf),birthDate:dateToIso(source.birthDate||details.birthDate),phone:maskPhone(source.phone||details.phone||''),
        commissionAmount:moneyToStorage(source.commissionAmount),value:moneyToStorage(operationValueForDetails(source)),quotaQuantity:source.quotaQuantity||"1",quotaUnitValue:moneyToStorage(source.quotaUnitValue),fipeValue:moneyToStorage(source.fipeValue),installment:moneyToStorage(source.installment),adhesionFee:moneyToStorage(source.adhesionFee),advisoryFee:moneyToStorage(source.advisoryFee),bonus:moneyToStorage(source.bonus),operationDate:dateToIso(source.operationDate),paidDate:dateToIso(source.paidDate),
      });
      const hasCurrent=Boolean(resolvedProduct(details)||details.bank||parseMoneyBr(details.value)||parseMoneyBr(details.installment));
      const operations=[...additionalOperations,...(hasCurrent||!additionalOperations.length?[details]:[])];
      const normalizedDetails=normalizeOperation(operations[0]);
      const r = await fetch("/api/deals", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: active.id, stage: "finalizado", details: normalizedDetails }),
      });
      const x = await r.json();
      if (r.ok) {
        const failures:string[]=[];
        for(const extra of operations.slice(1)){
          const response=await fetch('/api/deals',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({id:active.id,action:'additional_operation',details:normalizeOperation(extra)})});
          const result=await response.json();
          if(response.ok&&Array.isArray(result.receivables))result.receivables.forEach((item:Receivable)=>onReceivableCreated(item));
          else failures.push(result.error||`Não foi possível cadastrar ${resolvedProduct(extra)||'uma operação adicional'}.`);
        }
        setDeals((xs) => xs.filter((d) => d.id !== active.id));
        if(Array.isArray(x.receivables))x.receivables.forEach((item:Receivable)=>onReceivableCreated(item));
        else if(x.receivable)onReceivableCreated(x.receivable);
        onDataChanged();
        setActive(null);
        setAdditionalOperations([]);
        if(failures.length)alert(`O cadastro principal foi salvo, mas houve falha em ${failures.length} operação(ões) adicional(is):\n${failures.join('\n')}`);
      } else alert(x.error || "Revise os campos.");
    } catch {
      alert("Não foi possível salvar o cadastro. Tente novamente.");
    } finally {
      setFinalizing(false);
    }
  };
  const queueAdditionalOperation=()=>{
    const product=resolvedProduct(details);
    if(!product)return alert('Selecione o tipo de contrato desta operação antes de adicionar outra.');
    setAdditionalOperations(current=>[...current,{...details}]);
    setDetails(current=>({...current,bank:'',bankOther:'',agreement:'',contractType:'',product:'',productOther:'',operationType:'',operationTypeOther:'',quotaQuantity:'1',quotaUnitValue:'',fipeValue:'',promoter:'',promoterOther:'',producer:'',producerOther:'',origin:'',originOther:'',contractStatus:'',paidDate:'',operationDate:'',productionIndicator:'',installment:'',value:'',term:'',dueDay:'',adhesionFee:'',advisoryFee:'',bonus:'',commissionRate:'',commissionCustomRate:'',commissionAmount:'',commissionInstallments:'1',commissionPaid:'',commissionDueDate:'',invoiceRequired:'',postSale:'',postSaleNotes:''}));
  };
  return (
    <>
      <Title
        over="PIPELINE COMERCIAL"
        title="Atendimento"
        text="Acompanhe cada cliente da entrada até a contratação."
        action="Novo atendimento"
        onAction={openCreate}
      />
      {todayReturns.length>0&&<button className="tf-return-alert" onClick={()=>setShowReturns(true)}><Clock3/><span><b>{todayReturns.length===1?'Há 1 cliente para atender hoje':`Há ${todayReturns.length} clientes para atender hoje`}</b><small>Abra a lista e escolha em qual etapa cada atendimento deve recomeçar.</small></span></button>}
      {kanbanError&&<p className="tf-kanban-error" role="alert">{kanbanError}</p>}
      <section className="tf-kanban has-margem" ref={boardRef}>
        {columns.map(([stage, name, sub], position) => {
          const rows = pipelineDeals.filter((d) => d.stage === stage || (stage === "atendimento" && d.stage === "financiamentos"));
          const isMargem = stage === "margem", i = Math.max(0, position - 1);
          return (
            <Fragment key={stage}>
            <article
              data-stage={stage}
              className={isMargem ? "is-margem stage-0" : `stage-${i}`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const id = Number(e.dataTransfer.getData("text/plain")),
                  deal = pipelineDeals.find((x) => x.id === id);
                if (deal && deal.stage !== stage) move(deal, stage);
              }}
            >
              <header>
                <span>
                  <i className={`dot d${i % 5}`} />
                  <b>{name}</b>
                  <small>{sub}</small>
                </span>
                <em>{rows.length}</em>
                <button aria-label={`Editar nome de ${name}`} title="Renomear etapa" onClick={()=>{const next=window.prompt("Novo nome da etapa",name);if(next?.trim()){const labels={...columnLabels,[stage]:next.trim()};setColumnLabels(labels);localStorage.setItem("tf_kanban_columns",JSON.stringify(labels))}}}>•••</button>
              </header>
              <div className="tf-stage-total">
                <span>Total da etapa</span>
                <b>{rows.length}</b>
              </div>
              <div className="tf-deal-stack">
                {rows.map((d) => (
                  <div
                    key={d.id}
                    data-deal-id={d.id}
                    data-card-image={kanbanImagery(d)}
                    style={cardPhotos.has(d.id) ? {"--card-photo": `url("${cardPhotos.get(d.id)}")`} as React.CSSProperties : undefined}
                    aria-busy={movingIds.has(d.id)}
                    draggable={!movingIds.has(d.id)}
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", String(d.id));
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    onDoubleClick={(e)=>{if((e.target as HTMLElement).closest("button,a,input,select,textarea"))return;setMenuId(null);openEdit(d);}}
                    onDragOver={(e)=>e.preventDefault()}
                    onDrop={(e)=>{
                      e.preventDefault();e.stopPropagation();
                      const sourceId=Number(e.dataTransfer.getData("text/plain")),source=pipelineDeals.find(item=>item.id===sourceId);
                      if(!source||source.id===d.id)return;
                      reorderDeals(source.id,d.id);
                      if(source.stage!==stage)void move(source,stage);
                    }}
                    className={`tf-deal-card deal-stage-${i} ${stage === "finalizado" && (d.needsCompletion || d.status !== "concluido") ? "needs-completion" : ""}`}
                  >
                    <div className="tf-card-body">
                    <div className="tf-deal-ribbon"><span>{name}</span></div>
                    <div className="tf-card-heading">
                      <DealProgress step={i} total={columns.length - 1} stage={name} ringOnly/>
                      <div className="tf-card-identity"><strong>{d.name}{hasCardBank(d.bank)&&<CardBankLogo value={d.bank!}/>}</strong></div>
                    </div>
                    <div className="tf-card-facts tf-card-facts-2">
                      <small className="tf-card-detail"><b>CPF</b><span>{digits(d.cpf)?formatCpf(d.cpf):'—'}</span></small>
                      <span className="tf-card-phone tf-card-detail"><b>Telefone</b><span>{formatPhone(d.phone)||'—'}</span></span>
                    </div>
                    <div className="tf-card-product-row"><span className="tf-card-product"><BriefcaseBusiness aria-hidden="true"/>{productLabel(d.product||"Serviço não informado")}</span>{hasCardBank(d.bank)&&<CardBankChip value={d.bank!} withLogo={false}/>}</div>
                    {isLegalDemand(d.product)&&d.operationType&&d.operationType!==d.product&&<small className="tf-card-detail"><b>Processo:</b> {d.operationType}</small>}
                    {d.product==="Crédito com garantia"&&d.guaranteeType&&<small className="tf-card-detail"><b>Garantia:</b> {d.guaranteeType}</small>}
                    {d.source==="Simulador"&&<span className="tf-fin-origin"><CarFront aria-hidden="true"/>{(d as Deal&{modalidade?:string}).modalidade==="refinanciamento"?"Refin":"Financiamento"}{(d as Deal&{vendedor?:string}).vendedor?` · ${(d as Deal&{vendedor?:string}).vendedor}`:""}</span>}
                    {movingIds.has(d.id)&&<span role="status">Salvando etapa…</span>}
                    {d.createdAt&&Number.isFinite(new Date(d.createdAt).getTime())&&<small className="tf-card-included">Incluído em {new Date(d.createdAt).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'America/Fortaleza'})}</small>}
                    {d.returnAt&&d.returnStatus!=="concluido"&&<span className="tf-card-return"><Clock3/> Retorno · {new Date(d.returnAt).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'})}</span>}
                    </div>
                    <div className="tf-card-footer">
                    <div className="tf-card-actions">
                      <button type="button" className="tf-card-whatsapp" title="WhatsApp" disabled={!digits(d.phone)} onClick={()=>window.open(`https://wa.me/55${digits(d.phone)}`,'_blank')}><MessageCircle/><span>WhatsApp</span></button>
                      <button type="button" title="Agendar retorno" onClick={()=>openReturn(d)}><CalendarDays/></button>
                      <button type="button" title="Histórico" onClick={()=>setHistoryDeal(d)}><History/></button>
                      <button type="button" title="Documentos" onClick={()=>setDocumentsDeal(d)}><Paperclip/></button>
                      <button type="button" className="tf-card-edit" title="Editar cadastro" aria-label={`Editar cadastro de ${d.name}`} draggable={false} onPointerDown={event=>event.stopPropagation()} onClick={event=>{event.stopPropagation();setMenuId(null);openEdit(d);}}><Pencil/></button>
                      <button type="button" className="tf-card-more" title="Mais opções" aria-label={`Mais opções de ${d.name}`} aria-expanded={menuId===d.id} aria-controls={`tf-deal-menu-${d.id}`} draggable={false} onPointerDown={event=>event.stopPropagation()} onClick={event=>{event.stopPropagation();setMenuId(current=>current===d.id?null:d.id);}}><Ellipsis/></button>
                      {(stage === "atendimento" || isMargem) && <button type="button" className="tf-card-delete" aria-label={`Excluir atendimento de ${d.name}`} title="Excluir atendimento" draggable={false} disabled={movingIds.has(d.id)} onPointerDown={event=>event.stopPropagation()} onClick={event=>{event.stopPropagation();setMenuId(null);setConfirmAction({deal:d,permanent:true});}}><X aria-hidden="true"/></button>}

                    </div>
                    {menuId === d.id && (
                      <div className="tf-deal-menu" id={`tf-deal-menu-${d.id}`}>
                        {stage === "finalizado" && <button type="button" onClick={()=>{setMenuId(null);void move(d,"finalizado")}}>
                          Abrir finalização
                        </button>}
                        <button type="button" onClick={() => openEdit(d)}>
                          Editar cadastro
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuId(null);
                            setClosingDeal(d);setClosureReason("Operação reprovada");setClosureNotes("");setClosureError("");
                          }}
                        >
                          Encerrar atendimento
                        </button>
                        <button
                          type="button"
                          className="danger"
                          onClick={() => {
                            setMenuId(null);
                            setConfirmAction({ deal: d, permanent: true });
                          }}
                        >
                          Excluir definitivamente
                        </button>
                      </div>
                    )}
                    {stage === "finalizado" && (
                      <button
                        className="tf-card-finalize"
                        onClick={() => move(d, "finalizado")}
                      >
                        {d.needsCompletion || d.status !== "concluido"
                          ? "Finalizar cadastro"
                          : "Ver cadastro completo"}
                      </button>
                    )}
                    </div>
                  </div>
                ))}
                {!rows.length && (
                  <div className="tf-kanban-empty">
                    <button
                      type="button"
                      aria-label="Adicionar negócio"
                      onClick={()=>openCreate(stage)}
                    >
                      <Plus />
                    </button>
                    <span>{isMargem?"Nenhum cliente":"Nenhum atendimento"}</span>
                  </div>
                )}
              </div>
              <footer>
                <button onClick={()=>openCreate(stage)}>
                  <Plus />{" "}
                  {isMargem ? "Adicionar cliente" : stage === "atendimento"
                    ? "Novo atendimento"
                    : "Adicionar negócio"}
                </button>
              </footer>
            </article>
            {isMargem&&<div className="tf-kanban-divider" aria-hidden="true"><span>Funil</span></div>}
            </Fragment>
          );
        })}
      </section>
      <section className="tf-scheduled-board tf-scheduled-bottom">
        <header><div><small>AGENDA DE ATENDIMENTOS E COBRANÇAS</small><h2>Próximos contatos</h2><p>Retornos de clientes e receitas a cobrar ficam reunidos aqui pela data marcada.</p></div><b>{futureDeals.length+scheduledReceivables.length}</b></header>
        <div>{scheduledReceivables.map(item=>{const late=item.dueDate<new Date().toISOString().slice(0,10);const due=new Date(`${item.dueDate}T12:00:00`);return <article className={`tf-gcal-event tf-gcal-revenue${late?' is-late':''}`} key={`revenue-${item.id}`}><span className="tf-gcal-when"><BadgeDollarSign/>{due.toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'short'}).replace(/\./g,'')} · {late?'Atrasado':'A receber'}</span><div><b>{item.name}</b><span className="tf-gcal-service">{productLabel(item.product||"Serviço")} · {item.type}</span><p>Receita prevista de <strong>{brl(item.value)}</strong></p></div><footer><button onClick={()=>onMarkReceived(item.id)}><CheckCircle2/> Marcar recebido</button></footer></article>})}{futureDeals.map(d=><article key={d.id} className={`tf-gcal-event tf-gcal-stage-${Math.max(0,columns.findIndex(([stage])=>stage===d.stage)-1)}`}><span className="tf-gcal-when"><CalendarDays/>{new Date(d.returnAt!).toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'short'}).replace(/\./g,'')} · {new Date(d.returnAt!).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</span><div><b>{d.name}</b><span className="tf-gcal-service">{productLabel(d.product||"Serviço não informado")}</span><p>{d.returnReason}</p></div><footer><a href={calendarUrl(d)} target="_blank" rel="noreferrer"><CalendarDays/> Google Agenda <ExternalLink/></a><button onClick={()=>openReturn(d)}><Clock3/> Reagendar</button></footer></article>)}{!futureDeals.length&&!scheduledReceivables.length&&<div className="tf-scheduled-empty"><CalendarDays/><span><b>Nenhum contato futuro</b><small>Retornos e cobranças agendadas aparecerão aqui.</small></span></div>}</div>
      </section>
      {documentsDeal && <DealDocuments deal={documentsDeal} close={() => setDocumentsDeal(null)} />}
      {form && (
        <div className="tf-modal-back">
          <form className="tf-modal tf-create-deal-modal" onSubmit={create} autoComplete="off">
            <button type="button" className="tf-modal-close" disabled={creating} onClick={()=>{setForm(false);setFormStep(1)}}>×</button>
            <small>{formStep===1?"INÍCIO DO ATENDIMENTO":"DADOS DO ATENDIMENTO"}</small>
            <h2>{formStep===1?"Novo atendimento":"Especificações da operação"}</h2>
            <p>{formStep===1?"Escolha o serviço do cliente.":"Todos os campos são opcionais e podem ser preenchidos depois."}</p>
            <label>Serviço<select name="product" value={selectedProduct} disabled={creating} onChange={e=>{setSelectedProduct(e.target.value);setCreateForm(current=>({...current,operationType:""}))}}>{productOptions.map(option=><option key={option} value={option}>{productLabel(option)}</option>)}</select></label>
            {formStep===2&&(user.role==="admin"?<label>Responsável pelo atendimento<select name="assignedUserId" value={createAssignee} disabled={creating} onChange={event=>setCreateAssignee(event.target.value)}><option value="owner">Gestor TF</option>{members.filter(member=>member.active&&(member.partnerId||member.permissions.includes("atendimento"))).map(member=><option key={member.id} value={member.id}>{ /^(enilvia|enilva)\b/i.test(member.name.trim())?"Enilvia Pereira":/^(gg|ggv)\s*ve[ií]culos$/i.test((member.partnerName||member.name).trim())?"GG Veículos":member.partnerName||member.name}</option>)}</select><small>O responsável verá este atendimento. Você acompanha todos os cards e movimentações.</small></label>:<p>Responsável: {user.name}. Este atendimento também será acompanhado pelo gestor.</p>)}
            {formStep===1?<button className="tf-primary">Continuar</button>:<>
              <label>Nome completo<input name="name" autoFocus placeholder="Opcional" value={createForm.name} onChange={e=>setCreateForm(current=>({...current,name:e.target.value.toLocaleUpperCase("pt-BR")}))}/></label>
              {isLegalDemand(selectedProduct)?<label>Tipo de processo<input name="operationType" value={createForm.operationType} onChange={e=>setCreateForm(current=>({...current,operationType:e.target.value}))} placeholder="Ex.: Execução extrajudicial"/></label>:selectedProduct==="Crédito com garantia"?<label>Tipo de garantia<select name="guaranteeType" value={createForm.guaranteeType} onChange={e=>setCreateForm(current=>({...current,guaranteeType:e.target.value}))}><option>Veículo</option><option>Imobiliário</option></select></label>:<label>Tipo de operação<select name="operationType" value={createForm.operationType||operationOptionsFor(selectedProduct)[0]} onChange={e=>setCreateForm(current=>({...current,operationType:e.target.value}))}>{operationOptionsFor(selectedProduct).map(option=><option key={option}>{option}</option>)}</select></label>}
              <label>{/proteção auto/i.test(selectedProduct)?"Associação":"Banco / instituição"}<select name="bank" value={createForm.bank} onChange={e=>setCreateForm(current=>({...current,bank:e.target.value}))}><option value="">Ainda não definido</option>{finalBankOptions.map(option=><option key={option} value={option}>{option}</option>)}</select></label>
              <label>CPF<input name="cpf" inputMode="numeric" maxLength={14} placeholder="Opcional" value={createForm.cpf} onChange={e=>setCreateForm(current=>({...current,cpf:maskCpf(e.target.value)}))}/></label>
              <label>Telefone / WhatsApp<input name="phone" inputMode="tel" maxLength={15} placeholder="Opcional" value={createForm.phone} onChange={e=>setCreateForm(current=>({...current,phone:maskPhone(e.target.value)}))}/></label>
              <div className="tf-form-divider">Valores da operação · opcionais</div>
              {isLegalDemand(selectedProduct)?null:selectedProduct==="Financiamento"?<>
                <label>Valor total do veículo<CurrencyInput name="vehicleValue" value={createForm.vehicleValue} onChange={value=>setCreateForm(current=>({...current,vehicleValue:value,financedValue:formatMoneyInput(Math.max(0,parseMoneyBr(value)-parseMoneyBr(current.downPayment)))}))}/></label>
                <label>Entrada<CurrencyInput name="downPayment" value={createForm.downPayment} onChange={value=>setCreateForm(current=>({...current,downPayment:value,financedValue:formatMoneyInput(Math.max(0,parseMoneyBr(current.vehicleValue)-parseMoneyBr(value)))}))}/><output>O valor financiado é calculado pelo valor do veículo menos a entrada.</output></label>
                <label>Valor financiado<CurrencyInput name="financedValue" value={createForm.financedValue} readOnly aria-readonly="true"/></label>
              </>:selectedProduct==="Crédito com garantia"&&createForm.guaranteeType==="Veículo"?<>
                <label>Valor do veículo<CurrencyInput name="vehicleValue" value={createForm.vehicleValue} onChange={value=>setCreateForm(current=>({...current,vehicleValue:value}))}/></label>
                <label>Valor que deseja levantar<CurrencyInput name="desiredCredit" value={createForm.desiredCredit} onChange={value=>setCreateForm(current=>({...current,desiredCredit:value}))}/></label>
              </>:<label>Valor desejado<CurrencyInput name="desiredCredit" value={createForm.desiredCredit} onChange={value=>setCreateForm(current=>({...current,desiredCredit:value}))}/></label>}
              {createError&&<p className="tf-kanban-error" role="alert">{createError}</p>}
              <div className="tf-modal-actions"><button type="button" className="tf-secondary" disabled={creating} onClick={()=>setFormStep(1)}>Voltar</button><button className="tf-primary" disabled={creating}>{creating?"Salvando…":"Iniciar atendimento"}</button></div>
            </>}
          </form>
        </div>
      )}
      {editDeal && (
        <div className="tf-modal-back">
          <form key={editDeal.id} className="tf-modal tf-edit-deal-modal" onSubmit={saveEdit} autoComplete="off">
            <button type="button" className="tf-modal-close" disabled={editing} onClick={()=>setEditDeal(null)}>×</button>
            <small>EDITAR ATENDIMENTO</small><h2>Dados do cliente</h2><p>Os dados complementares são opcionais.</p>
            <div className="tf-form-grid">
              <label>Nome completo<input required autoFocus value={editForm.name||""} onChange={e=>setEditForm(x=>({...x,name:e.target.value.toLocaleUpperCase("pt-BR")}))}/></label>
              
              <label>CPF<input inputMode="numeric" maxLength={14} value={editForm.cpf||""} onChange={e=>setEditForm(x=>({...x,cpf:maskCpf(e.target.value)}))}/></label>
              <label>Data de nascimento<input inputMode="numeric" maxLength={10} placeholder="DD/MM/AAAA" value={editForm.birthDate||""} onChange={e=>setEditForm(x=>({...x,birthDate:maskDate(e.target.value)}))}/></label>
              <label>Telefone / WhatsApp<input inputMode="tel" maxLength={15} value={editForm.phone||""} onChange={e=>setEditForm(x=>({...x,phone:maskPhone(e.target.value)}))}/></label>
              <label>Serviço<select value={editForm.product||"Financiamento"} onChange={e=>setEditForm(x=>({...x,product:e.target.value}))}>{productOptions.map(option=><option key={option} value={option}>{productLabel(option)}</option>)}</select></label>
              {editForm.product==="Crédito com garantia"&&<label>Tipo de garantia<select value={editForm.guaranteeType||"Veículo"} onChange={e=>setEditForm(x=>({...x,guaranteeType:e.target.value}))}><option>Veículo</option><option>Imobiliário</option></select></label>}
              <label>{/proteção auto/i.test(editForm.product||"")?"Associação":"Banco / instituição"}<select value={editForm.bank||""} onChange={e=>setEditForm(x=>({...x,bank:e.target.value}))}><option value="">Ainda não definido</option>{editForm.bank&&!finalBankOptions.includes(editForm.bank)&&<option value={editForm.bank}>{editForm.bank}</option>}{finalBankOptions.map(option=><option key={option} value={option}>{option}</option>)}</select></label>
              {isLegalDemand(editForm.product)?<label>Tipo de processo<input value={editForm.operationType||""} onChange={e=>setEditForm(x=>({...x,operationType:e.target.value}))} placeholder="Ex.: Execução extrajudicial"/></label>:editForm.product==="Financiamento"?<>
                <label>Valor total do veículo<CurrencyInput value={editForm.vehicleValue||""} onChange={value=>setEditForm(x=>({...x,vehicleValue:value,financedValue:formatMoneyInput(Math.max(0,parseMoneyBr(value)-parseMoneyBr(x.downPayment)))}))}/></label>
                <label>Entrada<CurrencyInput value={editForm.downPayment||""} onChange={value=>setEditForm(x=>({...x,downPayment:value,financedValue:formatMoneyInput(Math.max(0,parseMoneyBr(x.vehicleValue)-parseMoneyBr(value)))}))}/><output>O valor financiado é calculado pelo valor do veículo menos a entrada.</output></label>
                <label>Valor financiado<CurrencyInput value={editForm.financedValue||""} readOnly aria-readonly="true"/></label>
              </>:editForm.product==="Crédito com garantia"&&(editForm.guaranteeType||"Veículo")==="Veículo"?<>
                <label>Valor do veículo<CurrencyInput value={editForm.vehicleValue||""} onChange={value=>setEditForm(x=>({...x,vehicleValue:value}))}/></label>
                <label>Valor que deseja levantar<CurrencyInput value={editForm.desiredCredit||""} onChange={value=>setEditForm(x=>({...x,desiredCredit:value}))}/></label>
              </>:<label>Valor desejado<CurrencyInput value={editForm.desiredCredit||""} onChange={value=>setEditForm(x=>({...x,desiredCredit:value}))}/></label>}
            </div>
            {editError&&<p className="tf-kanban-error" role="alert">{editError}</p>}
            <div className="tf-modal-actions"><button type="button" className="tf-secondary" disabled={editing} onClick={()=>setEditDeal(null)}>Cancelar</button><button className="tf-primary" disabled={editing}>{editing?"Salvando…":"Salvar alterações"}</button></div>
          </form>
        </div>
      )}
      {active && (
        <div className="tf-modal-back">
          <form id="tf-finalize-form" className="tf-modal tf-modal-wide" onSubmit={finalize}>
            <button
              type="button"
              className="tf-modal-close"
              onClick={() => setActive(null)}
            >
              ×
            </button>
            <h2 className="tf-finalize-title">FINALIZAÇÃO DO CADASTRO</h2>
            <h3>Informe nome e CPF</h3>
            <p>
              Os demais dados são opcionais e podem ser preenchidos ou atualizados depois.
            </p>
            {false && <div className="tf-form-grid">
              <label>Nome completo<input required value={details.name||""} onChange={e=>setDetails(x=>({...x,name:e.target.value}))}/></label>
              <label>Data do cadastro<input required type="date" value={details.operationDate||""} onChange={e=>setDetails(x=>({...x,operationDate:e.target.value}))}/></label>
              <label className="tf-document-field">CPF ou benefício<span><select value={details.documentType||"CPF"} onChange={e=>setDetails(x=>({...x,documentType:e.target.value}))}><option>CPF</option><option>Benefício</option></select>{details.documentType==="Benefício"?<input required inputMode="numeric" value={details.benefit||""} onChange={e=>setDetails(x=>({...x,benefit:e.target.value.replace(/[^\d.-]/g,"")}))} placeholder="Número do benefício"/>:<input required inputMode="numeric" maxLength={14} value={details.cpf||""} onChange={e=>setDetails(x=>({...x,cpf:maskCpf(e.target.value)}))} placeholder="000.000.000-00"/>}</span></label>
              <label>Data de nascimento<input required inputMode="numeric" maxLength={10} value={details.birthDate||""} onChange={e=>setDetails(x=>({...x,birthDate:maskDate(e.target.value)}))} placeholder="DD/MM/AAAA"/></label>
              <FinalChoice label="Banco / instituição" field="bank" details={details} setDetails={setDetails} options={finalBankOptions}/>
              <SmartChoice label="Convênio" required={false} value={details.agreement||""} options={agreementOptions} onChange={value=>setDetails(current=>withAgreement(current,value))} helper="Selecione o convênio ou cadastre um novo."/>
              <SmartChoice label="Tipo de contrato" value={details.contractType||resolvedProduct(details)} options={contractTypeOptionsFor(details.agreement||"")} onChange={value=>setDetails(current=>withContractType(current,value))} helper="As opções acompanham o convênio selecionado."/>
              <FinalChoice label="Tipo de operação" field="operationType" details={details} setDetails={setDetails} options={operationOptionsFor(details.contractType||resolvedProduct(details))}/>
              <label>Valor da parcela<CurrencyInput required={/proteção auto/i.test(resolvedProduct(details))} inputMode="decimal" value={details.installment||""} onChange={nextValue=>setDetails(x=>({...x,installment:nextValue}))}  placeholder="R$ 0,00 (se aplicável)"/></label>
              {/consórcio/i.test(resolvedProduct(details))?<><label>Quantidade de cotas<input required type="number" min="1" max="999" value={details.quotaQuantity||"1"} onChange={e=>setDetails(x=>({...x,quotaQuantity:e.target.value}))}/></label><label>Valor por cota<CurrencyInput required inputMode="decimal" value={details.quotaUnitValue||""} onChange={nextValue=>setDetails(x=>({...x,quotaUnitValue:nextValue}))}  placeholder="R$ 0,00"/><output>Valor total: {brl(operationValueForDetails(details))}</output></label></>:/proteção auto/i.test(resolvedProduct(details))?<label>Valor FIPE<CurrencyInput inputMode="decimal" value={details.fipeValue||""} onChange={nextValue=>setDetails(x=>({...x,fipeValue:nextValue}))}  placeholder="R$ 0,00"/><output>Produção do mês: {brl(operationValueForDetails(details))}</output></label>:<label>Valor da operação<CurrencyInput required inputMode="decimal" value={details.value||""} onChange={nextValue=>setDetails(x=>({...x,value:nextValue}))}  placeholder="R$ 0,00"/></label>}
              <label>Prazo da operação<input type="number" min="1" value={details.term||""} onChange={e=>setDetails(x=>({...x,term:e.target.value}))} placeholder="Ex.: 84 (se aplicável)"/></label>
              <label>Dia do vencimento<input inputMode="numeric" maxLength={2} value={details.dueDay||""} onChange={e=>setDetails(x=>({...x,dueDay:e.target.value.replace(/\D/g,"").slice(0,2)}))} placeholder="Ex.: 10 (se aplicável)"/></label>
              <label>Situação do contrato<select required value={details.contractStatus||"Finalizado"} onChange={e=>setDetails(x=>({...x,contractStatus:e.target.value}))}><option>Finalizado</option><option>Pendência</option></select></label>
              {["Finalizado","Concluído"].includes(details.contractStatus||"Finalizado")&&<label>Data da conclusão<input required type="date" value={details.paidDate||""} onChange={e=>setDetails(x=>({...x,paidDate:e.target.value}))}/></label>}
              <FinalChoice label="Promotora" field="promoter" details={details} setDetails={setDetails} options={finalPromoterOptions} required={false}/>
              <FinalChoice label="Produção" field="producer" details={details} setDetails={setDetails} options={["Balcão","TF","CDF","Parceiro GG Veículos",...Array.from(new Set([user.name,...members.map(member=>member.name)])).filter(name=>!["Balcão","TF","CDF","Parceiro GG Veículos"].includes(name)).sort((a,b)=>a.localeCompare(b,"pt-BR",{sensitivity:"base"}))]}/>
              <SmartChoice label="Quem indicou a produção" required={false} value={details.productionIndicator||""} options={["Balcão","Indicação direta","Parceiro","Prospecção","WhatsApp",...members.map(member=>member.name)]} onChange={value=>setDetails(current=>({...current,productionIndicator:value}))} helper="Digite o nome do indicador quando houver."/>
              <FinalChoice label="Parceiro / origem" field="origin" details={details} setDetails={setDetails} options={Array.from(new Set(["TF","GG Veículos",...partnerNames]))}/>
              <label>Taxa de adesão<CurrencyInput inputMode="decimal" value={details.adhesionFee||""} onChange={nextValue=>setDetails(x=>({...x,adhesionFee:nextValue}))}  placeholder="R$ 0,00 (seguros)"/></label>
              <label>Taxa de assessoria<CurrencyInput value={details.advisoryFee||""} onChange={value=>setDetails(x=>({...x,advisoryFee:value}))}/></label>
              <label>Comissão percentual<input inputMode="decimal" value={details.commissionRate||""} onChange={e=>setDetails(x=>({...x,commissionRate:e.target.value.replace(/[^\d,.]/g,"")}))} placeholder="Ex.: 3%"/><output>Comissão calculada: {brl(operationValueForDetails(details)*(Number(String(details.commissionRate||"0").replace(",","."))/100))}</output></label>
              <label>Comissão / adesão / assessoria recebidas?<select value={details.commissionPaid||"Não"} onChange={e=>setDetails(x=>({...x,commissionPaid:e.target.value}))}><option>Não</option><option>Sim</option></select></label>
              {/consórcio/i.test(resolvedProduct(details))&&<label>Parcelas da comissão<input type="number" min="1" max="120" value={details.commissionInstallments||"1"} onChange={e=>setDetails(x=>({...x,commissionInstallments:e.target.value}))}/><output>Valor por parcela: {brl((operationValueForDetails(details)*(Number(String(details.commissionRate||"0").replace(",","."))/100))/Math.max(1,Number(details.commissionInstallments||1)))}</output></label>}
              <label>{details.commissionPaid==="Sim"?"Data do recebimento":"Primeiro vencimento das receitas"}<input required={Boolean(details.commissionRate||details.adhesionFee||details.advisoryFee)} type="date" value={details.commissionDueDate||""} onChange={e=>setDetails(x=>({...x,commissionDueDate:e.target.value}))}/></label>
              <label>Possui nota fiscal?<select value={details.invoiceRequired||"Não"} onChange={e=>setDetails(x=>({...x,invoiceRequired:e.target.value}))}><option>Não</option><option>Sim</option></select></label>
              {details.invoiceRequired==="Sim"&&<><label>Número da nota fiscal<input required value={details.invoiceNumber||""} onChange={e=>setDetails(x=>({...x,invoiceNumber:e.target.value}))} placeholder="Ex.: 000123"/></label><label>Valor da nota fiscal<CurrencyInput required inputMode="decimal" value={details.invoiceValue||""} onChange={nextValue=>setDetails(x=>({...x,invoiceValue:nextValue}))}  placeholder="R$ 0,00"/></label><label>Data de emissão<input required type="date" value={details.invoiceIssuedAt||""} onChange={e=>setDetails(x=>({...x,invoiceIssuedAt:e.target.value}))}/></label><label>Nota fiscal paga?<select value={details.invoicePaid||"Não"} onChange={e=>setDetails(x=>({...x,invoicePaid:e.target.value}))}><option>Não</option><option>Sim</option></select></label></>}
              <label>Telefone<input required inputMode="tel" maxLength={15} value={details.phone||""} onChange={e=>setDetails(x=>({...x,phone:maskPhone(e.target.value)}))} placeholder="(88) 99999-9999"/></label>
              <label>Pós-venda<select required value={details.postSale||"Pendente"} onChange={e=>setDetails(x=>({...x,postSale:e.target.value}))}><option>Pendente</option><option>Agendado</option><option>Concluído</option><option>Não se aplica</option></select></label>
              <label className="tf-form-full">Observações do pós-venda<textarea value={details.postSaleNotes||""} onChange={e=>setDetails(x=>({...x,postSaleNotes:e.target.value}))} placeholder="Registre orientações, retorno ou acompanhamento necessário."/></label>
            </div>}
            <div className="tf-final-sections">
              <section className="tf-final-tone-1 tf-final-section">
                <header><small>01</small><h3>Dados do cliente</h3></header>
                <div className="tf-form-grid">
                  <label>Nome<input required value={details.name||""} onChange={e=>setDetails(x=>({...x,name:e.target.value.toLocaleUpperCase("pt-BR")}))}/></label>
                  <label>Data do cadastro<input type="date" value={details.operationDate||""} onChange={e=>setDetails(x=>({...x,operationDate:e.target.value}))}/></label>
                  <label>CPF<input required inputMode="numeric" maxLength={14} value={details.cpf||""} onChange={e=>setDetails(x=>({...x,cpf:maskCpf(e.target.value)}))} placeholder="000.000.000-00"/></label>
                  <label>Número do benefício<input inputMode="numeric" value={details.benefit||""} onChange={e=>setDetails(x=>({...x,benefit:e.target.value.replace(/[^\d.-]/g,"")}))} placeholder="Opcional"/></label>
                  <label>Data de nascimento<input inputMode="numeric" maxLength={10} value={details.birthDate||""} onChange={e=>setDetails(x=>({...x,birthDate:maskDate(e.target.value)}))} placeholder="DD/MM/AAAA"/></label>
                </div>
              </section>
              <section className="tf-final-tone-2 tf-final-section">
                <header><small>02</small><h3>Dados da operação</h3></header>
                <div className="tf-form-grid">
                  <SmartChoice sortByLength label="Tipo de contrato" required={false} value={details.contractType||""} options={Array.from(new Set([...contractTypeOptionsFor(details.agreement||""),...productOptions]))} onChange={value=>setDetails(current=>withContractType(current,value))} helper="O convênio é preenchido automaticamente."/>
                  {/proteção auto/i.test(resolvedProduct(details))&&<label>Valor da tabela FIPE<CurrencyInput inputMode="decimal" value={details.fipeValue||""} onChange={nextValue=>setDetails(x=>({...x,fipeValue:nextValue}))}  placeholder="R$ 0,00"/></label>}
                  {isLegalDemand(resolvedProduct(details))?<label>Tipo de processo<input value={details.operationType||""} onChange={e=>setDetails(x=>({...x,operationType:e.target.value}))} placeholder="Ex.: Execução extrajudicial"/></label>:<FinalChoice sortByLength label="Tipo de operação" field="operationType" details={details} setDetails={setDetails} options={operationOptionsFor(details.contractType||resolvedProduct(details))} required={false}/>}
                  <SmartChoice sortByLength label="Convênio" required={false} value={details.agreement||""} options={agreementOptions} onChange={value=>setDetails(current=>withAgreement(current,value))} helper="Selecione o convênio ou cadastre um novo."/>
                  <FinalChoice sortByLength label={/proteção auto/i.test(resolvedProduct(details))?"Associação":"Banco / instituição"} field="bank" details={details} setDetails={setDetails} options={finalBankOptions} required={false}/>
                  {!isLegalDemand(resolvedProduct(details))&&<label>Valor do contrato<CurrencyInput inputMode="decimal" value={details.value||""} onChange={nextValue=>setDetails(x=>({...x,value:nextValue}))}  placeholder="R$ 0,00"/></label>}
                  {!isLegalDemand(resolvedProduct(details))&&<label>Valor da parcela<CurrencyInput inputMode="decimal" value={details.installment||""} onChange={nextValue=>setDetails(x=>({...x,installment:nextValue}))}  placeholder="R$ 0,00"/></label>}
                  {/consórcio/i.test(resolvedProduct(details))&&<><label>Quantidade de cotas<input type="number" min="1" max="999" value={details.quotaQuantity||"1"} onChange={e=>setDetails(x=>({...x,quotaQuantity:e.target.value}))}/></label><label>Valor por cota<CurrencyInput inputMode="decimal" value={details.quotaUnitValue||""} onChange={nextValue=>setDetails(x=>({...x,quotaUnitValue:nextValue}))}  placeholder="R$ 0,00"/><output>Total das cotas: {brl(parseMoneyBr(details.quotaUnitValue)*Math.max(1,Number(details.quotaQuantity||1)))}</output></label></>}
                  {!isLegalDemand(resolvedProduct(details))&&<label>Prazo do contrato<input type="number" min="1" value={details.term||""} onChange={e=>setDetails(x=>({...x,term:e.target.value}))} placeholder="Ex.: 84"/></label>}
                  {!isLegalDemand(resolvedProduct(details))&&<label>Dia do vencimento<input inputMode="numeric" maxLength={2} value={details.dueDay||""} onChange={e=>setDetails(x=>({...x,dueDay:e.target.value.replace(/\D/g,"").slice(0,2)}))} placeholder="Ex.: 10"/></label>}
                  <SmartChoice sortByLength label="Indicador / parceiro" required={false} value={details.productionIndicator||""} options={managedOptions("indicator",["Balcão TF","Indicação direta","Parceiro","Prospecção","WhatsApp",...members.map(member=>member.name)])} catalogKind="indicator" catalogOptions={catalogOptions} onCatalogChange={onCatalogChange} onChange={value=>setDetails(current=>({...current,productionIndicator:value}))} helper="Digite um nome e pressione Enter para cadastrar."/>
                  <SmartChoice sortByLength label="Promotora" required={false} value={details.promoter==="__other"?details.promoterOther||"":details.promoter||""} options={managedOptions("promoter",finalPromoterOptions)} catalogKind="promoter" catalogOptions={catalogOptions} onCatalogChange={onCatalogChange} onChange={value=>setDetails(current=>({...current,promoter:value,promoterOther:""}))} helper="Digite um nome e pressione Enter para cadastrar."/>
                  <SmartChoice sortByLength label="Produção / origem / digitação" required={false} value={details.producer||""} options={managedOptions("production",[...productionSources,user.name,...members.map(member=>member.name)])} catalogKind="production" catalogOptions={catalogOptions} onCatalogChange={onCatalogChange} onChange={value=>setDetails(current=>({...current,producer:value,origin:hasGgCode(value)?"GG Veículos":current.origin||""}))} helper="Código GG mantém o espelhamento do parceiro."/>
                  <SmartChoice sortByLength label="Parceiro / origem" required={false} value={details.origin||""} options={managedOptions("production",["TF","GG Veículos",...partnerNames])} catalogKind="production" catalogOptions={catalogOptions} onCatalogChange={onCatalogChange} onChange={value=>setDetails(current=>({...current,origin:value}))} helper="Não se aplica quando não houver parceiro."/>
                </div>
              </section>
              <section className="tf-final-tone-3 tf-final-section">
                <header><small>03</small><h3>Financeiro</h3></header>
                <div className="tf-form-grid">
                  <label>Percentual da comissão (%)<select disabled={Boolean(details.commissionAmount)} value={details.commissionRate||""} onChange={e=>setDetails(x=>({...x,commissionRate:e.target.value}))}><option value="">Selecionar percentual</option>{[0,1,2,3,4,5,6].map(rate=><option key={rate} value={String(rate)}>R{rate} · {rate}%</option>)}</select><output>Comissão calculada: {brl(commissionValueForDetails(details))}</output></label>
                  <label>Percentual manual (%)<input disabled={Boolean(details.commissionAmount)} inputMode="decimal" value={details.commissionCustomRate||""} onChange={e=>setDetails(x=>({...x,commissionCustomRate:e.target.value.replace(/[^\d,.]/g,"")}))} placeholder="Ex.: 2,75"/><output>{details.commissionCustomRate?`Percentual considerado: ${details.commissionCustomRate}%`:"Se preenchido, substitui a opção R."}</output></label>
                  <label>Comissão por valor (R$)<CurrencyInput value={details.commissionAmount||""} onChange={value=>setDetails(x=>({...x,commissionAmount:value}))} placeholder="Ex.: R$ 469,38"/><output>Informe o valor líquido. Se preenchido, substitui os percentuais. Apague para voltar ao percentual.</output></label>
                  <label>Taxa de adesão<CurrencyInput inputMode="decimal" value={details.adhesionFee||""} onChange={nextValue=>setDetails(x=>({...x,adhesionFee:nextValue}))}  placeholder="R$ 0,00"/></label>
                  <label>Taxa de assessoria<CurrencyInput value={details.advisoryFee||""} onChange={value=>setDetails(x=>({...x,advisoryFee:value}))}/></label>
                  <label>Bonificação<CurrencyInput inputMode="decimal" value={details.bonus||""} onChange={nextValue=>setDetails(x=>({...x,bonus:nextValue}))}  placeholder="R$ 0,00"/></label>
                  <label>Comissão e demais receitas recebidas?<select value={details.commissionPaid||""} onChange={e=>setDetails(x=>({...x,commissionPaid:e.target.value}))}><option value="">Selecionar</option><option>Não</option><option>Sim</option></select></label>
                  <label>{details.commissionPaid==="Sim"?"Data do recebimento":"Agendar recebimento para cobrança"}<input type="date" value={details.commissionDueDate||""} onChange={e=>setDetails(x=>({...x,commissionDueDate:e.target.value}))}/>{details.commissionPaid!=="Sim"&&<small className="tf-field-note">O sistema exibirá um lembrete no dia agendado.</small>}</label>
                  {/consórcio/i.test(resolvedProduct(details))&&<label>Parcelas da comissão<input type="number" min="1" max="120" value={details.commissionInstallments||"1"} onChange={e=>setDetails(x=>({...x,commissionInstallments:e.target.value}))}/><output>Valor por parcela: {brl((commissionValueForDetails(details))/Math.max(1,Number(details.commissionInstallments||1)))}</output></label>}
                  <label>POSSUI NOTA FISCAL?<select value={details.invoiceRequired||""} onChange={e=>setDetails(x=>({...x,invoiceRequired:e.target.value}))}><option value="">Selecionar</option><option>Sim</option><option>Não</option></select><small className="tf-field-note">A nota será anexada posteriormente no módulo de Notas fiscais.</small></label>
                </div>
              </section>
              <section className="tf-final-tone-4 tf-final-section tf-final-status">
                <header><small>04</small><h3>Conclusão</h3></header>
                <div className="tf-form-grid">
                  <label>Situação do contrato<select value={details.contractStatus||""} onChange={e=>setDetails(x=>({...x,contractStatus:e.target.value}))}><option value="">Selecionar</option><option>Finalizado</option>{details.contractStatus==="Concluído"&&<option>Concluído</option>}<option>Pendência</option></select></label>
                  <label>Data da conclusão<input disabled={!(["Finalizado","Concluído"].includes(details.contractStatus||""))} type="date" value={details.paidDate||""} onChange={e=>setDetails(x=>({...x,paidDate:e.target.value}))}/></label>
                </div>
              </section>
            </div>
            {additionalOperations.length>0&&<section className="tf-additional-operations"><header><span><small>OPERAÇÕES DO MESMO CLIENTE</small><b>{additionalOperations.length} operação(ões) pronta(s) para salvar</b></span><small>Elas serão vinculadas ao cadastro principal.</small></header>{additionalOperations.map((operation,index)=><article key={`${resolvedProduct(operation)}-${index}`}><span><b>{resolvedProduct(operation)||'Operação'}</b><small>{[operation.bank,operation.operationType].filter(Boolean).join(' · ')||'Dados complementares em branco'}</small></span><strong>{brl(operationValueForDetails(operation))}</strong><button type="button" onClick={()=>setAdditionalOperations(current=>current.filter((_,itemIndex)=>itemIndex!==index))}>Remover</button></article>)}</section>}
            <div className="tf-withdrawal-choice">
              <label><input type="checkbox" checked={details.negotiationWithdrawn === "Sim"} onChange={event=>setDetails(current=>({...current,negotiationWithdrawn:event.target.checked?"Sim":"Não"}))}/><span>Cliente desistiu da negociação</span></label>
              {details.negotiationWithdrawn === "Sim" && <p>Ao confirmar, o atendimento sai do Kanban e o cliente permanece cadastrado com seu histórico. Esta negociação não será contabilizada como venda concluída.</p>}
            </div>
            <div className="tf-final-actions"><button type="button" className="tf-secondary tf-final-docs" onClick={()=>setDocumentsDeal(active)}><Paperclip/> Anexar documentos do cliente</button><button type="button" className="tf-secondary" onClick={queueAdditionalOperation} disabled={finalizing || details.negotiationWithdrawn === "Sim"}><Plus/> Salvar esta e adicionar outra operação</button><button className="tf-primary" formNoValidate={details.negotiationWithdrawn === "Sim"} disabled={finalizing}>{finalizing ? "Salvando cadastro…" : details.negotiationWithdrawn === "Sim" ? "Salvar cliente e registrar desistência" : additionalOperations.length?"Finalizar todas as operações":"Concluir cadastro e finalizar"}</button></div>
          </form>
        </div>
      )}
      {closingDeal&&<div className="tf-modal-back"><form className="tf-modal tf-return-modal" onSubmit={closeAttendance}>
        <button type="button" className="tf-modal-close" disabled={closing} onClick={()=>setClosingDeal(null)}>×</button>
        <small>ENCERRAR ATENDIMENTO</small><h2>{closingDeal.name}</h2><p>O cartão sairá do Kanban. O cliente e o histórico continuarão cadastrados.</p>
        <label>Motivo<select required value={closureReason} onChange={e=>setClosureReason(e.target.value)}>{['Operação reprovada','Financiamento reprovado','Cliente desistiu','Processo não prosseguiu','Não prosseguiu','Outro motivo'].map(reason=><option key={reason}>{reason}</option>)}</select></label>
        <label>Observações (opcional)<textarea maxLength={1200} value={closureNotes} onChange={e=>setClosureNotes(e.target.value)} placeholder="Conte o que aconteceu neste atendimento"/></label>
        {closureError&&<p className="tf-form-error" role="alert">{closureError}</p>}
        <div className="tf-modal-actions"><button type="button" className="tf-secondary" disabled={closing} onClick={()=>setClosingDeal(null)}>Voltar</button><button className="tf-primary" disabled={closing}>{closing?'Salvando…':'Encerrar e guardar histórico'}</button></div>
      </form></div>}
      {returnDeal&&<div className="tf-modal-back tf-modal-on-top"><form className="tf-modal tf-return-modal" onSubmit={saveReturn}>
        <button type="button" className="tf-modal-close" onClick={()=>setReturnDeal(null)}>×</button>
        <small>ACOMPANHAMENTO DO CLIENTE</small><h2>Agendar retorno</h2><p>{returnDeal.name} · {returnDeal.product}</p>
        <label>Telefone / WhatsApp<input inputMode="tel" maxLength={15} value={returnForm.phone} onChange={e=>setReturnForm(x=>({...x,phone:maskPhone(e.target.value)}))} required/></label>
        <label>Data e horário<input type="datetime-local" value={returnForm.returnAt} onChange={e=>setReturnForm(x=>({...x,returnAt:e.target.value}))} required/></label>
        <label>Motivo do retorno<input value={returnForm.returnReason} onChange={e=>setReturnForm(x=>({...x,returnReason:e.target.value}))} placeholder="Ex.: confirmar documentação" required/></label>
        <label>O que foi conversado<textarea value={returnForm.returnNotes} onChange={e=>setReturnForm(x=>({...x,returnNotes:e.target.value}))} placeholder="Registre as observações da conversa" required/></label>
        <button className="tf-primary">Salvar retorno</button>
      </form></div>}
      {historyDeal&&<div className="tf-modal-back tf-modal-on-top"><div className="tf-modal tf-history-modal">
        <button type="button" className="tf-modal-close" onClick={()=>setHistoryDeal(null)}>×</button>
        <small>HISTÓRICO DO CLIENTE</small><h2>{historyDeal.name}</h2><p>CPF {formatCpf(historyDeal.cpf)} · {historyDeal.product}</p>
        <div className="tf-history-list">{(historyDeal.history||[]).slice().reverse().map((h,i)=><article key={i}><i><History/></i><div><b>{h.type==='retorno_concluido'?'Retorno concluído':'Retorno agendado'}</b><small>{new Date(h.at).toLocaleString('pt-BR')}</small><p>{h.conversation||h.reason||'Sem observações'}</p>{h.returnAt&&<em>Próximo contato: {new Date(h.returnAt).toLocaleString('pt-BR')}</em>}</div></article>)}{!(historyDeal.history||[]).length&&<p className="tf-no-history">Nenhum registro de conversa ainda.</p>}</div>
      </div></div>}
      {showReturns&&<div className="tf-modal-back"><div className="tf-modal tf-modal-wide tf-returns-modal">
        <button type="button" className="tf-modal-close" onClick={()=>setShowReturns(false)}>×</button>
        <small>RETORNOS DO DIA E ATRASADOS</small><h2>Clientes para atender</h2>
        <div className="tf-returns-list">{todayReturns.map(d=><article key={d.id} className={d.returnAt!<nowIso?'overdue':''}><header><div><b>{d.name}</b><small>{formatPhone(d.phone)} · CPF {formatCpf(d.cpf)} · {d.product}</small></div><em>{d.returnAt!<nowIso?'ATRASADO':'HOJE'} · {new Date(d.returnAt!).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})}</em></header><p><b>Última conversa:</b> {d.lastConversation||d.returnNotes||'Sem observações'}</p><p><b>Motivo:</b> {d.returnReason}</p><div className="tf-resume-flow"><label>Reiniciar o atendimento em<select value={resumeStages[d.id]||'atendimento'} onChange={e=>setResumeStages(s=>({...s,[d.id]:e.target.value}))}>{columns.filter(([stage])=>stage!=='finalizado').map(([stage,name])=><option key={stage} value={stage}>{name}</option>)}</select></label><button className="tf-primary" onClick={()=>resumeFlow(d)}>Reiniciar fluxo</button></div><footer><button disabled={!digits(d.phone)} onClick={()=>window.open(`https://wa.me/55${digits(d.phone)}`,'_blank')}><MessageCircle/> WhatsApp</button><button disabled={!digits(d.phone)} onClick={()=>{window.location.href=`tel:${digits(d.phone)}`}}><Phone/> Ligar</button><button onClick={()=>setHistoryDeal(d)}><History/> Histórico</button><a href={calendarUrl(d)} target="_blank" rel="noreferrer"><CalendarDays/> Google Agenda</a><button onClick={()=>completeReturn(d)}><CheckCircle2/> Concluir sem retornar</button><button onClick={()=>openReturn(d)}><Clock3/> Reagendar</button></footer></article>)}</div>
      </div></div>}
      {confirmAction && (
        <div
          className="tf-modal-back tf-action-confirm-back"
          role="presentation"
          onMouseDown={(e) => {
            if (e.currentTarget === e.target) setConfirmAction(null);
          }}
        >
          <div className="tf-action-confirm" role="dialog" aria-modal="true">
            <button
              type="button"
              className="tf-modal-close"
              aria-label="Fechar confirmação"
              onClick={() => setConfirmAction(null)}
            >
              ×
            </button>
            <span className={confirmAction.permanent ? "tf-confirm-icon danger" : "tf-confirm-icon"}>
              {confirmAction.permanent ? "!" : "i"}
            </span>
            <small>{confirmAction.permanent ? "EXCLUSÃO DEFINITIVA" : "CANCELAMENTO"}</small>
            <h2>
              {confirmAction.permanent
                ? "Excluir este atendimento?"
                : "Cancelar este atendimento?"}
            </h2>
            <p>
              {confirmAction.permanent
                ? <>O atendimento de <b>{confirmAction.deal.name}</b> será removido do Atendimento e não poderá ser recuperado.</>
                : <>O atendimento de <b>{confirmAction.deal.name}</b> será cancelado e retirado do Atendimento ativo.</>}
            </p>
            <div className="tf-action-confirm-buttons">
              <button type="button" className="tf-secondary" onClick={() => setConfirmAction(null)}>
                Manter atendimento
              </button>
              <button
                type="button"
                className={confirmAction.permanent ? "tf-danger" : "tf-primary"}
                onClick={() => remove(confirmAction.deal, confirmAction.permanent)}
              >
                {confirmAction.permanent ? "Excluir definitivamente" : "Confirmar cancelamento"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
const operationDatabaseId=(row:Operation)=>row.dbId||((row.id>=20_000_000)?row.id-20_000_000:0);
const partnerSourceGroup=(row:Operation)=>isTfClient(row.producer)||/^TF Assessoria/i.test(row.origin)?'tf':'gg';
const byPartnerPaidDate=(a:Operation,b:Operation)=>(a.paidDate||a.date||'9999-12-31').localeCompare(b.paidDate||b.date||'9999-12-31')||a.date.localeCompare(b.date)||(a.clientName||'').localeCompare(b.clientName||'','pt-BR',{sensitivity:'base'});
const partnerSourceGroups=(rows:Operation[])=>[
  {key:'tf',label:'TF Assessoria e Finanças',rows:rows.filter(row=>partnerSourceGroup(row)==='tf').sort(byPartnerPaidDate)},
  {key:'gg',label:'GG Veículos',rows:rows.filter(row=>partnerSourceGroup(row)==='gg').sort(byPartnerPaidDate)},
];
function partnerOperationCalculation(row:Operation,partner:PartnerRecord){
  const operationId=operationDatabaseId(row),adjustment=partner.adjustments?.find(item=>item.operationId===operationId);
  return {operationId,...importedPartnerFinance(row.grossCommission,adjustment?.ilaRate??row.ilaRate,adjustment?.invoiceRate??row.invoiceRate,adjustment?.tfShare??row.tfShare,row.importedAfterIla,row.importedNet,row.importedRepasse)};
}
function pdfEsc(value:string){
  const normalized=value.replace(/[–—−]/g,"-").replace(/…/g,"...").replace(/[“”]/g,'"').replace(/[‘’]/g,"'");
  let result="";
  for(const char of normalized){
    const code=char.charCodeAt(0);
    if(char==="("||char===")"||char==="\\")result+=`\\${char}`;
    else if(code>=32&&code<=126)result+=char;
    else if(code<=255)result+=`\\${code.toString(8).padStart(3,"0")}`;
    else result+="?";
  }
  return result;
}
function pdfFit(value:string,max:number){
  return value.length<=max?value:`${value.slice(0,Math.max(1,max-3))}...`;
}
function downloadPartnerReportPdf({partnerName,monthLabel,status,production,calculatedGross,creditNet,tfValue,partnerValue,previousMonthLabel,previousProduction,previousCount,currentCount,previousTicket,currentTicket,variationLabel,analysis,rows,clientsData,partner,bonus,bonusDescription,deduction,deductionDescription,consultancy=0,consultancyDescription='',sharedExpense=0,sharedExpenseDescription=''}:{partnerName:string;monthLabel:string;status:string;production:number;calculatedGross:number;creditNet:number;tfValue:number;partnerValue:number;previousMonthLabel:string;previousProduction:number;previousCount:number;currentCount:number;previousTicket:number;currentTicket:number;variationLabel:string;analysis:string;rows:Operation[];clientsData:Client[];partner:PartnerRecord;bonus:number;bonusDescription:string;deduction:number;deductionDescription:string;consultancy?:number;consultancyDescription?:string;sharedExpense?:number;sharedExpenseDescription?:string}){
  const W=842,H=595,cmd:string[]=[],gold=[.66,.45,.19],dark=[.08,.10,.08],muted=[.36,.38,.35],green=[.12,.48,.25];
  const color=(rgb:number[])=>`${rgb.join(" ")} rg`,stroke=(rgb:number[])=>`${rgb.join(" ")} RG`;
  const text=(x:number,top:number,size:number,value:string,bold=false,rgb=dark)=>cmd.push(`BT /${bold?"F2":"F1"} ${size} Tf ${color(rgb)} ${x.toFixed(2)} ${(H-top).toFixed(2)} Td (${pdfEsc(value)}) Tj ET`);
  const rect=(x:number,top:number,w:number,h:number,fill:number[],border?:number[])=>{cmd.push(`${color(fill)} ${x} ${(H-top-h).toFixed(2)} ${w} ${h} re f`);if(border)cmd.push(`${stroke(border)} .6 w ${x} ${(H-top-h).toFixed(2)} ${w} ${h} re S`)};
  const line=(x1:number,y1:number,x2:number,y2:number,rgb=gold,width=1)=>cmd.push(`${stroke(rgb)} ${width} w ${x1.toFixed(2)} ${(H-y1).toFixed(2)} m ${x2.toFixed(2)} ${(H-y2).toFixed(2)} l S`);
  rect(0,0,W,H,[1,1,1]);
  text(26,26,8,"TF ASSESSORIA E FINANCAS",true,gold);text(26,44,17,"Relatorio de parceiro",true,dark);text(26,60,9,partnerName,true,dark);text(26,75,7.5,monthLabel,false,muted);line(26,86,816,86,gold,1.4);
  rect(686,24,130,31,status==="pago"?[.88,.96,.90]:[.98,.94,.84],status==="pago"?[.35,.65,.43]:gold);text(704,44,7,status==="pago"?"RELATORIO PAGO":"EM ABERTO",true,status==="pago"?green:gold);
  const cards=[['CREDITO LIQUIDO',brl(creditNet)],['REPASSE GG VEICULOS',brl(partnerValue)],['REPASSE THIAGO',brl(tfValue)],['VALOR FINANCIADO',brl(production)]];
  cards.forEach(([label,value],index)=>{const x=26+index*198,isThiago=index===2;rect(x,98,190,43,isThiago?[.91,.96,.92]:[.96,.95,.92],isThiago?[.35,.65,.43]:[.84,.80,.70]);text(x+9,112,6,label,true,muted);text(x+9,132,11,value,true,isThiago?green:gold)});
  text(26,160,7,"COMPARATIVO MENSAL",true,gold);text(26,176,12,"Producao total",true,dark);text(740,174,11,variationLabel,true,variationLabel.startsWith("+")?green:[.68,.20,.18]);
  const comparison=[{x:26,title:previousMonthLabel,value:previousProduction,count:previousCount,ticket:previousTicket},{x:294,title:monthLabel,value:production,count:currentCount,ticket:currentTicket}];
  comparison.forEach((item,index)=>{rect(item.x,187,258,53,index?[.98,.95,.88]:[.95,.95,.94],index?gold:[.75,.76,.73]);text(item.x+10,201,6,pdfFit(item.title,36),true,muted);text(item.x+10,219,11,brl(item.value),true,index?gold:dark);text(item.x+10,233,6,`${item.count} contratos  |  Ticket medio ${brl(item.ticket)}`,false,muted)});
  rect(562,187,254,53,[.97,.95,.89],gold);text(574,201,6,variationLabel.startsWith("+")?"CRESCIMENTO":"REDUCAO",true,gold);text(574,220,14,variationLabel,true,dark);text(648,220,6.2,`${brl(Math.abs(production-previousProduction))} de diferenca`,false,muted);
  rect(26,251,790,60,[.985,.98,.96],[.84,.82,.77]);text(36,265,6,"EVOLUCAO DO PERIODO",true,muted);
  const graphLeft=48,graphTop=278,graphW=746,graphH=20,points=[previousProduction,production],max=Math.max(1,...points),p1={x:graphLeft,y:graphTop+graphH-(previousProduction/max)*graphH},p2={x:graphLeft+graphW,y:graphTop+graphH-(production/max)*graphH};
  line(graphLeft,graphTop+graphH,graphLeft+graphW,graphTop+graphH,[.82,.82,.80],.5);line(p1.x,p1.y,p2.x,p2.y,gold,2.2);cmd.push(`${color(gold)} ${p1.x-2} ${(H-p1.y-2).toFixed(2)} 4 4 re f`);cmd.push(`${color(gold)} ${p2.x-2} ${(H-p2.y-2).toFixed(2)} 4 4 re f`);text(graphLeft,307,5.5,pdfFit(previousMonthLabel,22),false,muted);text(graphLeft+graphW-70,307,5.5,pdfFit(monthLabel,22),false,muted);
  rect(26,322,790,34,[.97,.96,.93],[.84,.82,.77]);text(36,335,6,"ANALISE DO PERIODO",true,gold);text(150,343,6,pdfFit(analysis,185),false,dark);
  const headers=['Cliente','CPF','Banco','Conta','Produto','Valor','Comissao liquida','Nota','Credito liquido','Repasse TF'],widths=[140,72,72,70,78,74,80,72,68,64],tableTop=369,available=190,totalRows=Math.max(1,rows.length+(bonus>0?1:0)+(deduction>0?1:0)),rowH=Math.max(6,Math.min(14,(available-18)/totalRows)),fontSize=Math.max(3.7,Math.min(6,rowH*.43));
  let x=26;headers.forEach((header,index)=>{rect(x,tableTop,widths[index],18,[.12,.13,.12]);text(x+3,tableTop+12,5.2,header,true,[1,1,1]);x+=widths[index]});
  const tableRows=rows.map(row=>{const client=clientsData.find(item=>item.id===row.clientId),calculation=partnerOperationCalculation(row,partner);return [client?.name||'Cliente',formatCpf(client?.cpf||''),row.bank,receivingAccountOf(row)||'-',row.product,brl(row.value),brl(calculation.afterIla),`${calculation.invoiceRate.toLocaleString('pt-BR')}% ${brl(calculation.invoiceFee)}`,brl(calculation.net),brl(calculation.thiagoShare)]});
  if(bonus>0)tableRows.push(['Ajuste do parceiro','-','Adicional','-',bonusDescription||'Bonus / campanha','-','-','-',brl(bonus),brl(partnerSettlementFinance(0,0,0,bonus).additionalThiagoShare)]);
  if(deduction>0)tableRows.push(['Ajuste Thiago','-','Deducao','-',deductionDescription||'Debito / antecipacao','-','-','-',`- ${brl(deduction)}`,`- ${brl(deduction)}`]);
  if(sharedExpense>0)tableRows.push(['Despesa dividida','-','Despesa','-',sharedExpenseDescription||'Pagamento dividido','-','-','-',`- ${brl(sharedExpense)}`,`- ${brl(partnerSettlementFinance(0,0,0,0,0,0,sharedExpense).sharedExpenseThiagoShare)}`]);
  if(consultancy>0)tableRows.push(['Consultoria Thiago','-','Consultoria','-',consultancyDescription||'Consultoria Thiago','-','-','-','-',`+ ${brl(consultancy)}`]);
  if(!tableRows.length)tableRows.push(['Nenhuma operacao no periodo.','','','','','','','','','']);
  const zeroRows=new Set(rows.flatMap((row,index)=>partnerOperationCalculation(row,partner).afterIla===0?[index]:[]));
  tableRows.forEach((cells,rowIndex)=>{const top=tableTop+18+rowIndex*rowH;x=26;cells.forEach((cell,index)=>{rect(x,top,widths[index],rowH,zeroRows.has(rowIndex)?[.99,.90,.90]:rowIndex%2?[.975,.975,.968]:[1,1,1],[.88,.88,.86]);const maxChars=Math.max(4,Math.floor(widths[index]/(fontSize*.52)));text(x+2,top+rowH*.68,fontSize,pdfFit(String(cell),maxChars),index===0,dark);x+=widths[index]})});
  text(26,584,5.5,`Gerado em ${new Date().toLocaleDateString('pt-BR')} - Gestao TF`,false,muted);text(756,584,5.5,"Pagina 1 de 1",false,muted);
  const content=cmd.join("\n"),objects=["",`<< /Type /Catalog /Pages 2 0 R >>`,`<< /Type /Pages /Kids [3 0 R] /Count 1 >>`,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>`,`<< /Length ${content.length} >>\nstream\n${content}\nendstream`,`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>`,`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>`];
  let pdf="%PDF-1.4\n",offsets=[0];for(let index=1;index<objects.length;index++){offsets[index]=pdf.length;pdf+=`${index} 0 obj\n${objects[index]}\nendobj\n`}const xref=pdf.length;pdf+=`xref\n0 ${objects.length}\n0000000000 65535 f \n`;for(let index=1;index<objects.length;index++)pdf+=`${String(offsets[index]).padStart(10,"0")} 00000 n \n`;pdf+=`trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  const blob=new Blob([pdf],{type:'application/pdf'}),url=URL.createObjectURL(blob),link=document.createElement('a'),safeName=partnerName.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-|-$/g,'').toLowerCase();link.href=url;link.download=`relatorio-${safeName||'parceiro'}-${monthLabel.replace(/\s+/g,'-').toLowerCase()}.pdf`;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
function PartnerOperationRow({row,client,partner,onUpdated}:{row:Operation;client?:Client;partner:PartnerRecord;onUpdated:(partner:PartnerRecord)=>void}){
  const initial=partnerOperationCalculation(row,partner),initialNet=Math.round(initial.afterIla*100)/100;
  const [netCommission,setNetCommission]=useState(formatMoneyInput(initialNet)),[account,setAccount]=useState(receivingAccountOf(row)),[invoiceRate,setInvoiceRate]=useState(String(initial.invoiceRate).replace('.',','));
  const [vehicleName,setVehicleName]=useState(row.vehicleName||'');
  const [observation,setObservation]=useState(row.observations||''),[saving,setSaving]=useState(false),[saved,setSaved]=useState(false),[error,setError]=useState('');
  const queue=useRef(Promise.resolve()), latest=useRef(partner), savedValues=useRef({commission:initialNet,account:receivingAccountOf(row),ila:initial.ilaRate,invoice:initial.invoiceRate,observation:row.observations||'',vehicleName:row.vehicleName||''});
  latest.current=partner;
  const parseRate=(value:string)=>Math.max(0,Math.min(100,Number(value.replace(',','.'))||0));
  // Comissão líquida é o que caiu do banco: ao digitar, vira a comissão da operação, sem ILA, e só a nota é descontada.
  const commission=Math.max(0,parseMoneyBr(netCommission)),invoice=parseRate(invoiceRate),typed=commission!==initialNet,calculation=typed?partnerFinance(commission,0,invoice,initial.tfShare):invoice!==initial.invoiceRate?partnerFinance(row.grossCommission,initial.ilaRate,invoice,initial.tfShare):initial;
  const save=(nextAccount=account)=>{
    const values={commission,account:nextAccount,invoice,observation,vehicleName};
    queue.current=queue.current.then(async()=>{
      const stored=savedValues.current,commissionChanged=values.commission!==stored.commission,ila=commissionChanged?0:stored.ila;
      if(!commissionChanged&&values.account===stored.account&&values.invoice===stored.invoice&&values.observation===stored.observation&&values.vehicleName===stored.vehicleName)return;
      if(!initial.operationId){setError('Registro histórico sem operação vinculada.');return;}
      setSaving(true);setSaved(false);setError('');
      try{
        let current=latest.current,id=current.id;
        if(!id){
          const response=await fetch('/api/partners',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:current.name})}),data=await response.json();
          if(!response.ok)throw new Error(data.error||'Não foi possível preparar o parceiro.');
          id=data.partner.id;
        }
        if(commissionChanged){
          const response=await fetch('/api/records',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({entity:'operation',id:initial.operationId,details:{commissionAmount:values.commission}})}),data=await response.json();
          if(!response.ok)throw new Error(data.error||'Não foi possível salvar a comissão líquida.');
        }
        if(ila!==savedValues.current.ila||values.invoice!==savedValues.current.invoice){
          const response=await fetch('/api/partners',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({id,operationId:initial.operationId,ilaRate:ila,invoiceRate:values.invoice,tfShare:initial.tfShare})}),data=await response.json();
          if(!response.ok)throw new Error(data.error||'Não foi possível salvar as taxas.');
          current={...latest.current,id,adjustments:[data.adjustment,...(latest.current.adjustments||[]).filter(item=>item.operationId!==initial.operationId)]};
          latest.current=current;
          savedValues.current={...savedValues.current,ila,invoice:values.invoice};
        }
        if(commissionChanged)savedValues.current={...savedValues.current,commission:values.commission};
        if(values.observation!==savedValues.current.observation||values.vehicleName!==savedValues.current.vehicleName||values.account!==savedValues.current.account){
          const response=await fetch('/api/records',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({entity:'operation',id:initial.operationId,details:{observations:values.observation,vehicleName:values.vehicleName,...(values.account!==savedValues.current.account?{receivingAccount:values.account}:{})}})}),data=await response.json();
          if(!response.ok)throw new Error(data.error||'Não foi possível salvar os dados do contrato.');
          savedValues.current={...savedValues.current,observation:values.observation,vehicleName:values.vehicleName,account:values.account};
        }
        onUpdated(current);setSaved(true);if(commissionChanged)notifyCrmChanged();
      }catch(cause){setError(cause instanceof Error?cause.message:'Falha ao salvar. Saia do campo para tentar novamente.');}
      finally{setSaving(false);}
    });
  };
  return <div className={`tf-partner-operation-row${commission===0?" is-zero":""}`}><div className="tf-partner-cell" data-label="Cliente / CPF"><span title={client?.name||'Cliente'}>{client?.name||'Cliente'}</span><small>{formatCpf(client?.cpf||'')}</small></div><div className="tf-partner-cell" data-label="Banco / produto"><span title={row.bank}>{row.bank?<OperationBank value={row.bank}/>:"—"}</span><small title={row.product}>{row.product}</small></div><label className="tf-partner-account" data-label="Conta de recebimento"><span>{account?<OperationBank value={account}/>:<em>Escolher conta</em>}<ChevronRight aria-hidden="true"/></span><select aria-label={`Conta de recebimento de ${client?.name||'cliente'}`} value={account} onChange={event=>{setAccount(event.target.value);setSaved(false);save(event.target.value)}}>{!account&&<option value="">Escolher conta</option>}{[...new Set([...receivingAccounts,account].filter(Boolean))].map(item=><option key={item}>{item}</option>)}</select></label><div className="tf-partner-cell tf-partner-financed" data-label="Financiado / pagamento"><b>{brl(row.value)}</b><small>{row.paidDate?fmt(row.paidDate):'—'}</small></div><label className="tf-partner-net" data-label="Comissão líquida"><CurrencyInput aria-label={`Comissão líquida de ${client?.name||'cliente'}`} value={netCommission} onChange={value=>{setNetCommission(value);setSaved(false)}} onCommit={()=>save()}/>{commission===0&&<small>Retorno zero</small>}</label><label data-label="Nota % / desconto"><input aria-label={`Taxa da nota de ${client?.name||'cliente'}`} inputMode="decimal" value={invoiceRate} onBlur={()=>save()} onChange={event=>{setInvoiceRate(event.target.value.replace(/[^\d,.]/g,''));setSaved(false)}}/><small>{brl(calculation.invoiceFee)}</small></label><b data-label="Crédito líquido">{brl(calculation.net)}</b><div className="tf-partner-notes"><label data-label="Veículo"><input type="text" title={vehicleName} aria-label={`Veículo de ${client?.name||'cliente'}`} placeholder="Nome do veículo" value={vehicleName} onChange={event=>{setVehicleName(event.target.value);setSaved(false)}} onBlur={()=>save()}/></label><label data-label="Observação" className="tf-partner-observation"><input type="text" title={observation} aria-label={`Observação de ${client?.name||'cliente'}`} placeholder="Observação" value={observation} onChange={event=>{setObservation(event.target.value);setSaved(false)}} onBlur={()=>save()}/></label><small role="status">{error|| (saving?'Salvando…':saved?'Salvo ✓':'')}</small></div></div>;
}
function PartnerSettlement({partner,gross,period,rows,previousRows,clientsData,onUpdated}:{partner:PartnerRecord;gross:number;period:string;rows:Operation[];previousRows:Operation[];clientsData:Client[];onUpdated:(partner:PartnerRecord)=>void}){
  const saved=partner.settlements?.find(item=>item.period===period),status=saved?.status||'em_aberto';
  const [saving,setSaving]=useState(false),[bonusSaving,setBonusSaving]=useState(false),[deductionSaving,setDeductionSaving]=useState(false),[reportOpen,setReportOpen]=useState(false),[bonusDraft,setBonusDraft]=useState(formatMoneyInput(saved?.bonus??0)),[bonusDescription,setBonusDescription]=useState(saved?.bonusDescription||''),[deductionDraft,setDeductionDraft]=useState(formatMoneyInput(saved?.deduction??0)),[deductionDescription,setDeductionDescription]=useState(saved?.deductionDescription||''),[consultancySaving,setConsultancySaving]=useState(false),[consultancyDraft,setConsultancyDraft]=useState(formatMoneyInput(saved?.consultancy??0)),[consultancyDescription,setConsultancyDescription]=useState(saved?.consultancyDescription||''),[sharedExpenseSaving,setSharedExpenseSaving]=useState(false),[sharedExpenseDraft,setSharedExpenseDraft]=useState(formatMoneyInput(saved?.sharedExpense??0)),[sharedExpenseDescription,setSharedExpenseDescription]=useState(saved?.sharedExpenseDescription||'');
  const draftBonusValue=Math.max(0,parseMoneyBr(bonusDraft)),draftDeductionValue=Math.max(0,parseMoneyBr(deductionDraft)),draftConsultancyValue=Math.max(0,parseMoneyBr(consultancyDraft)),draftSharedExpenseValue=Math.max(0,parseMoneyBr(sharedExpenseDraft));
  const calculations=rows.map(row=>partnerOperationCalculation(row,partner)),calculatedGross=calculations.reduce((sum,item)=>sum+item.gross,0),afterIlaTotal=calculations.reduce((sum,item)=>sum+item.afterIla,0),invoiceFeeTotal=calculations.reduce((sum,item)=>sum+item.invoiceFee,0),baseNet=calculations.reduce((sum,item)=>sum+item.net,0),baseThiagoValue=calculations.reduce((sum,item)=>sum+item.thiagoShare,0),basePartnerValue=calculations.reduce((sum,item)=>sum+item.partnerShare,0),bonus=draftBonusValue,deduction=draftDeductionValue,consultancy=draftConsultancyValue,sharedExpense=draftSharedExpenseValue,settlementFinance=partnerSettlementFinance(baseNet,baseThiagoValue,basePartnerValue,bonus,deduction,consultancy,sharedExpense),creditNet=settlementFinance.creditNet,tfValue=settlementFinance.thiagoShare,partnerValue=settlementFinance.partnerShare,production=rows.reduce((sum,row)=>sum+row.value,0),previousProduction=previousRows.reduce((sum,row)=>sum+row.value,0),difference=production-previousProduction,variation=previousProduction?difference/previousProduction*100:production?100:0;
  useEffect(()=>{setBonusDraft(formatMoneyInput(saved?.bonus??0));setBonusDescription(saved?.bonusDescription||'');setDeductionDraft(formatMoneyInput(saved?.deduction??0));setDeductionDescription(saved?.deductionDescription||'');setConsultancyDraft(formatMoneyInput(saved?.consultancy??0));setConsultancyDescription(saved?.consultancyDescription||'');setSharedExpenseDraft(formatMoneyInput(saved?.sharedExpense??0));setSharedExpenseDescription(saved?.sharedExpenseDescription||'');},[partner.id,period,saved?.bonus,saved?.bonusDescription,saved?.deduction,saved?.deductionDescription,saved?.consultancy,saved?.consultancyDescription,saved?.sharedExpense,saved?.sharedExpenseDescription]);
  const formatPartnerMonth=(value:string)=>{const label=new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(`${value}-01T00:00:00Z`));return label.charAt(0).toUpperCase()+label.slice(1)},monthLabel=formatPartnerMonth(period),[reportYear,reportMonth]=period.split('-').map(Number),previousDate=new Date(Date.UTC(reportYear,reportMonth-2,1)),previousPeriod=`${previousDate.getUTCFullYear()}-${String(previousDate.getUTCMonth()+1).padStart(2,'0')}`,previousMonthLabel=formatPartnerMonth(previousPeriod),combinedProduction=production+previousProduction,previousShare=combinedProduction?Math.round(previousProduction/combinedProduction*100):0,currentShare=Math.max(0,100-previousShare),variationLabel=`${variation>=0?'+':'−'}${Math.abs(variation).toLocaleString('pt-BR',{maximumFractionDigits:1})}%`,analysis=difference>=0?`A produção aumentou ${brl(Math.abs(difference))} (${Math.abs(variation).toLocaleString('pt-BR',{maximumFractionDigits:1})}%) em relação ao mês anterior. Mantenha o ritmo e priorize os produtos com melhor conversão.`:`A produção caiu ${brl(Math.abs(difference))} (${Math.abs(variation).toLocaleString('pt-BR',{maximumFractionDigits:1})}%) em relação ao mês anterior. Reforce a oferta de financiamento e acompanhe os clientes em negociação.`;
  const trendDays=[1,5,10,15,20,25,31],cumulativeAt=(items:Operation[],day:number)=>items.filter(item=>Number(item.date.slice(8,10))<=day).reduce((sum,item)=>sum+item.value,0),previousTrend=trendDays.map(day=>cumulativeAt(previousRows,day)),currentTrend=trendDays.map(day=>cumulativeAt(rows,day)),trendMax=Math.max(1,...previousTrend,...currentTrend),trendPoint=(value:number,index:number)=>({x:48+index*(624/(trendDays.length-1)),y:222-(value/trendMax)*172}),previousTrendPoints=previousTrend.map(trendPoint),currentTrendPoints=currentTrend.map(trendPoint),trendLine=(points:{x:number;y:number}[])=>points.map((point,index)=>`${index?'L':'M'} ${point.x} ${point.y}`).join(' '),trendArea=(points:{x:number;y:number}[])=>`${trendLine(points)} L ${points.at(-1)!.x} 224 L ${points[0].x} 224 Z`,currentTicket=rows.length?production/rows.length:0,previousTicket=previousRows.length?previousProduction/previousRows.length:0;
  const updateStatus=async(nextStatus:string)=>{setSaving(true);let id=partner.id;if(!id){const created=await fetch('/api/partners',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:partner.name})}),createdData=await created.json();if(!created.ok){setSaving(false);return alert(createdData.error||'Não foi possível preparar o parceiro.')}id=createdData.partner.id;}const response=await fetch('/api/partners',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({id,period,status:nextStatus,grossCommission:calculatedGross})}),data=await response.json();setSaving(false);if(response.ok)onUpdated({...partner,id,settlements:[{...data.settlement,bonus:draftBonusValue,bonusDescription:bonusDescription.trim(),deduction:draftDeductionValue,deductionDescription:deductionDescription.trim(),consultancy:draftConsultancyValue,consultancyDescription:consultancyDescription.trim(),sharedExpense:draftSharedExpenseValue,sharedExpenseDescription:sharedExpenseDescription.trim()},...(partner.settlements||[]).filter(item=>item.period!==period)]});else alert(data.error||'Não foi possível atualizar o relatório.');};
  const persistBonus=async(value:number,description:string)=>{setBonusSaving(true);let id=partner.id;if(!id){const created=await fetch('/api/partners',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:partner.name})}),createdData=await created.json();if(!created.ok){setBonusSaving(false);alert(createdData.error||'Não foi possível preparar o parceiro.');return false}id=createdData.partner.id;}const response=await fetch('/api/partners',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({id,period,bonus:Math.max(0,value),bonusDescription:description,grossCommission:calculatedGross})}),data=await response.json();setBonusSaving(false);if(!response.ok){alert(data.error||'Não foi possível salvar o adicional.');return false}const manualBonus=value>0?{period,value,description:description||'Bônus / campanha adicional',source:'manual' as const}:null;onUpdated({...partner,id,settlements:[data.settlement,...(partner.settlements||[]).filter(item=>item.period!==period)],bonuses:[...(manualBonus?[manualBonus]:[]),...(partner.bonuses||[]).filter(item=>!(item.source==='manual'&&item.period===period))]});setBonusDraft(formatMoneyInput(value));setBonusDescription(description);notifyCrmChanged();return true;};
  const saveBonus=async()=>{const description=bonusDescription.trim(),changed=draftBonusValue!==(saved?.bonus??0)||description!==(saved?.bonusDescription||'');if(status==='pago'&&changed&&!window.confirm('Este acerto já está pago. Salvar a alteração do valor adicional e recalcular o saldo?'))return;await persistBonus(draftBonusValue,description)};
  const removeBonus=async()=>{if(status==='pago'&&!window.confirm('Este acerto já está pago. Remover o valor adicional e recalcular o rateio?'))return;setBonusDraft('');setBonusDescription('');await persistBonus(0,'');};
  const persistDeduction=async(value:number,description:string)=>{setDeductionSaving(true);let id=partner.id;if(!id){const created=await fetch('/api/partners',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:partner.name})}),createdData=await created.json();if(!created.ok){setDeductionSaving(false);alert(createdData.error||'Não foi possível preparar o parceiro.');return false}id=createdData.partner.id;}const response=await fetch('/api/partners',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({id,period,deduction:Math.max(0,value),deductionDescription:description,grossCommission:calculatedGross})}),data=await response.json();setDeductionSaving(false);if(!response.ok){alert(data.error||'Não foi possível salvar o valor deduzido.');return false}onUpdated({...partner,id,settlements:[data.settlement,...(partner.settlements||[]).filter(item=>item.period!==period)]});setDeductionDraft(formatMoneyInput(value));setDeductionDescription(description);notifyCrmChanged();return true;};
  const saveDeduction=async()=>{const description=deductionDescription.trim(),changed=draftDeductionValue!==(saved?.deduction??0)||description!==(saved?.deductionDescription||'');if(status==='pago'&&changed&&!window.confirm('Este acerto já está pago. Salvar a alteração do valor deduzido e recalcular o saldo?'))return;await persistDeduction(draftDeductionValue,description)};
  const removeDeduction=async()=>{if(status==='pago'&&!window.confirm('Este acerto já está pago. Remover o valor deduzido e recalcular o saldo?'))return;setDeductionDraft('');setDeductionDescription('');await persistDeduction(0,'');};
  const persistConsultancy=async(value:number,description:string)=>{setConsultancySaving(true);let id=partner.id;if(!id){const created=await fetch('/api/partners',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:partner.name})}),createdData=await created.json();if(!created.ok){setConsultancySaving(false);alert(createdData.error||'Não foi possível preparar o parceiro.');return false}id=createdData.partner.id;}const response=await fetch('/api/partners',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({id,period,consultancy:Math.max(0,value),consultancyDescription:description,grossCommission:calculatedGross})}),data=await response.json();setConsultancySaving(false);if(!response.ok){alert(data.error||'Não foi possível salvar o valor da consultoria.');return false}onUpdated({...partner,id,settlements:[data.settlement,...(partner.settlements||[]).filter(item=>item.period!==period)]});setConsultancyDraft(formatMoneyInput(value));setConsultancyDescription(description);notifyCrmChanged();return true;};
  const saveConsultancy=async()=>{const description=consultancyDescription.trim(),changed=draftConsultancyValue!==(saved?.consultancy??0)||description!==(saved?.consultancyDescription||'');if(status==='pago'&&changed&&!window.confirm('Este acerto já está pago. Salvar a alteração do valor da consultoria e recalcular o saldo?'))return;await persistConsultancy(draftConsultancyValue,description)};
  const removeConsultancy=async()=>{if(status==='pago'&&!window.confirm('Este acerto já está pago. Remover o valor da consultoria e recalcular o saldo?'))return;setConsultancyDraft('');setConsultancyDescription('');await persistConsultancy(0,'');};
  const persistSharedExpense=async(value:number,description:string)=>{setSharedExpenseSaving(true);let id=partner.id;if(!id){const created=await fetch('/api/partners',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:partner.name})}),createdData=await created.json();if(!created.ok){setSharedExpenseSaving(false);alert(createdData.error||'Não foi possível preparar o parceiro.');return false}id=createdData.partner.id;}const response=await fetch('/api/partners',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({id,period,sharedExpense:Math.max(0,value),sharedExpenseDescription:description,grossCommission:calculatedGross})}),data=await response.json();setSharedExpenseSaving(false);if(!response.ok){alert(data.error||'Não foi possível salvar o valor da despesa dividida.');return false}onUpdated({...partner,id,settlements:[data.settlement,...(partner.settlements||[]).filter(item=>item.period!==period)]});setSharedExpenseDraft(formatMoneyInput(value));setSharedExpenseDescription(description);notifyCrmChanged();return true;};
  const saveSharedExpense=async()=>{const description=sharedExpenseDescription.trim(),changed=draftSharedExpenseValue!==(saved?.sharedExpense??0)||description!==(saved?.sharedExpenseDescription||'');if(status==='pago'&&changed&&!window.confirm('Este acerto já está pago. Salvar a alteração do valor da despesa dividida e recalcular o saldo?'))return;await persistSharedExpense(draftSharedExpenseValue,description)};
  const removeSharedExpense=async()=>{if(status==='pago'&&!window.confirm('Este acerto já está pago. Remover o valor da despesa dividida e recalcular o saldo?'))return;setSharedExpenseDraft('');setSharedExpenseDescription('');await persistSharedExpense(0,'');};
  const exportReport=()=>setReportOpen(true);
  return <><section className="tf-partner-settlement"><header><span><small>ACERTO DA PARCERIA · {period}</small><h3>Crédito líquido e repasses</h3></span><strong>{brl(tfValue)}<small> repasse Thiago</small></strong></header><div className="tf-partner-adjustments"><section className="tf-partner-additional"><header><span><small>ADICIONAL DO PERÍODO</small><h4>Valor adicional / bonificação</h4></span><small>Dividido igualmente: 50% para Thiago e 50% para o parceiro.</small></header><div><label>Valor adicional<CurrencyInput aria-label="Valor adicional de bônus ou campanha" value={bonusDraft} onChange={setBonusDraft}/></label><label>Descrição<input value={bonusDescription} onChange={event=>setBonusDescription(event.target.value)} maxLength={160} placeholder="Ex.: Campanha de seguro"/></label><button type="button" className="tf-primary" onClick={saveBonus} disabled={bonusSaving}>{bonusSaving?'Salvando…':'Salvar adicional'}</button>{draftBonusValue>0&&<button type="button" className="tf-remove-additional" onClick={removeBonus} disabled={bonusSaving}>Remover</button>}</div></section><section className="tf-partner-additional tf-partner-deduction"><header><span><small>DEDUÇÃO DO PERÍODO</small><h4>Débito / desconto de Thiago</h4></span><small>Reduz o crédito líquido e o repasse Thiago.</small></header><div><label>Valor deduzido<CurrencyInput aria-label="Valor deduzido do repasse Thiago" value={deductionDraft} onChange={setDeductionDraft}/></label><label>Motivo da dedução<input value={deductionDescription} onChange={event=>setDeductionDescription(event.target.value)} maxLength={160} placeholder="Ex.: Antecipação ou débito"/></label><button type="button" className="tf-primary" onClick={saveDeduction} disabled={deductionSaving}>{deductionSaving?'Salvando…':'Salvar dedução'}</button>{draftDeductionValue>0&&<button type="button" className="tf-remove-additional" onClick={removeDeduction} disabled={deductionSaving}>Remover</button>}</div></section><section className="tf-partner-additional tf-partner-shared-expense"><header><span><small>DESPESA DIVIDIDA</small><h4>Pagamento dividido entre os 2</h4></span><small>Valor total pago: 50% sai do repasse Thiago e 50% do parceiro.</small></header><div><label>Valor total pago<CurrencyInput aria-label="Valor total pago dividido entre Thiago e o parceiro" value={sharedExpenseDraft} onChange={setSharedExpenseDraft}/></label><label>Descrição<input value={sharedExpenseDescription} onChange={event=>setSharedExpenseDescription(event.target.value)} maxLength={160} placeholder="Ex.: Boleto do sistema"/></label><button type="button" className="tf-primary" onClick={saveSharedExpense} disabled={sharedExpenseSaving}>{sharedExpenseSaving?'Salvando…':'Salvar despesa'}</button>{draftSharedExpenseValue>0&&<button type="button" className="tf-remove-additional" onClick={removeSharedExpense} disabled={sharedExpenseSaving}>Remover</button>}</div></section><section className="tf-partner-additional tf-partner-consultancy"><header><span><small>CONSULTORIA THIAGO</small><h4>Valor da consultoria Thiago</h4></span><small>Soma só no repasse Thiago. Não divide com o parceiro.</small></header><div><label>Valor da consultoria<CurrencyInput aria-label="Valor da consultoria Thiago" value={consultancyDraft} onChange={setConsultancyDraft}/></label><label>Descrição<input value={consultancyDescription} onChange={event=>setConsultancyDescription(event.target.value)} maxLength={160} placeholder="Ex.: Maria, Bradesco, outra consultoria"/></label><button type="button" className="tf-primary" onClick={saveConsultancy} disabled={consultancySaving}>{consultancySaving?'Salvando…':'Salvar consultoria'}</button>{draftConsultancyValue>0&&<button type="button" className="tf-remove-additional" onClick={removeConsultancy} disabled={consultancySaving}>Remover</button>}</div></section></div><PartnerFlow production={production} contracts={rows.length} afterIla={afterIlaTotal} invoiceFee={invoiceFeeTotal} net={creditNet} partnerShare={partnerValue} thiago={tfValue} finance={settlementFinance} bonusDescription={bonusDescription} deductionDescription={deductionDescription}/><footer><em className={status==='pago'?'done':'pending'}>{status==='pago'?'Relatório pago':'Em aberto'}</em><button type="button" className="tf-partner-export" onClick={exportReport}>Abrir relatório</button><button type="button" className="tf-primary" onClick={()=>updateStatus(status==='pago'?'em_aberto':'pago')} disabled={saving}>{saving?'Salvando…':status==='pago'?'Reabrir mês':'Marcar mês como pago'}</button></footer></section>{reportOpen&&createPortal(<div className="tf-partner-report-overlay" onMouseDown={()=>setReportOpen(false)}><section className="tf-partner-report" onMouseDown={event=>event.stopPropagation()}><header><div><small>Relatório de parceiro</small><h2>{partner.name}</h2><p>{monthLabel}</p></div><span className={status==='pago'?'done':'pending'}>{status==='pago'?'Relatório pago':'Em aberto'}</span><button type="button" aria-label="Fechar relatório" onClick={()=>setReportOpen(false)}><X/></button></header><PartnerFlow production={production} contracts={rows.length} afterIla={afterIlaTotal} invoiceFee={invoiceFeeTotal} net={creditNet} partnerShare={partnerValue} thiago={tfValue} finance={settlementFinance} bonusDescription={bonusDescription} deductionDescription={deductionDescription}/><section className="tf-partner-report-comparison tf-partner-trend-comparison"><header><div><small>Comparativo mensal</small><h3>Produção total</h3></div><b className={difference>=0?"up":"down"}>{variationLabel}</b></header><div className="tf-partner-trend-cards"><article><small>{previousMonthLabel}</small><strong>{brl(previousProduction)}</strong><span><b>{previousRows.length}</b> contratos</span><span><b>{brl(previousTicket)}</b> ticket médio</span></article><article className="current"><small>{monthLabel}</small><strong>{brl(production)}</strong><span><b>{rows.length}</b> contratos</span><span><b>{brl(currentTicket)}</b> ticket médio</span></article><aside className={difference>=0?"rise":"fall"}><small>{difference>=0?"Crescimento":"Redução"}</small><strong>{variationLabel}</strong><span>{difference>=0?"+":"−"} {brl(Math.abs(difference))} de diferença</span></aside></div><ProductionChart period={period} prior={previousPeriod} currentLabel={monthLabel} previousLabel={previousMonthLabel} current={rows} previous={previousRows} currentTotal={production} previousTotal={previousProduction}/></section><article className="tf-partner-report-analysis"><b>Análise do período</b><p>{analysis}</p></article><div className="tf-partner-report-table"><table><thead><tr><th>Cliente</th><th>CPF</th><th>Banco</th><th>Conta</th><th>Produto</th><th>Valor financiado</th><th>Comissão líquida</th><th>Taxa da nota</th><th>Crédito líquido</th><th>Repasse Thiago</th></tr></thead><tbody>{rows.map((row,index)=>{const client=clientsData.find(item=>item.id===row.clientId),calculation=partnerOperationCalculation(row,partner);return <tr className={`tone-${index%5}${calculation.afterIla===0?" is-zero":""}`} key={row.id}><td>{client?.name||'Cliente'}</td><td>{formatCpf(client?.cpf||'')}</td><td>{row.bank?<OperationBank value={row.bank}/>:'—'}</td><td>{receivingAccountOf(row)?<OperationBank value={receivingAccountOf(row)}/>:'—'}</td><td>{row.product}</td><td className="money">{brl(row.value)}</td><td className="money">{brl(calculation.afterIla)}</td><td>{calculation.invoiceRate.toLocaleString('pt-BR')}% · {brl(calculation.invoiceFee)}</td><td className="money">{brl(calculation.net)}</td><td className="pay"><b>{brl(calculation.thiagoShare)}</b></td></tr>})}{bonus>0&&<tr className="tone-4"><td>Ajuste do parceiro</td><td>—</td><td>Adicional</td><td>—</td><td>{bonusDescription||'Bônus / campanha'}</td><td>—</td><td>—</td><td>—</td><td className="money">+ {brl(bonus)}</td><td className="pay"><b>{brl(settlementFinance.additionalThiagoShare)}</b></td></tr>}{deduction>0&&<tr className="tone-3 is-debit"><td>Ajuste Thiago</td><td>—</td><td>Dedução</td><td>—</td><td>{deductionDescription||'Débito / antecipação'}</td><td>—</td><td>—</td><td>—</td><td className="money">− {brl(settlementFinance.appliedDeduction)}</td><td className="pay"><b>− {brl(settlementFinance.appliedDeduction)}</b></td></tr>}{sharedExpense>0&&<tr className="tone-3 is-debit"><td>Despesa dividida</td><td>—</td><td>Despesa</td><td>—</td><td>{sharedExpenseDescription||'Pagamento dividido'}</td><td>—</td><td>—</td><td>—</td><td className="money">− {brl(settlementFinance.sharedExpense)}</td><td className="pay"><b>− {brl(settlementFinance.sharedExpenseThiagoShare)}</b></td></tr>}{consultancy>0&&<tr className="tone-2"><td>Consultoria Thiago</td><td>—</td><td>Consultoria</td><td>—</td><td>{consultancyDescription||'Consultoria Thiago'}</td><td>—</td><td>—</td><td>—</td><td>—</td><td className="pay"><b>+ {brl(settlementFinance.consultancy)}</b></td></tr>}{!rows.length&&<tr><td colSpan={10}>Nenhuma operação no período.</td></tr>}</tbody></table></div><footer><button type="button" onClick={()=>setReportOpen(false)}>Fechar</button><button type="button" className="tf-primary" onClick={()=>downloadPartnerReportPdf({partnerName:partner.name,monthLabel,status,production,calculatedGross,creditNet,tfValue,partnerValue,previousMonthLabel,previousProduction,previousCount:previousRows.length,currentCount:rows.length,previousTicket,currentTicket,variationLabel,analysis,rows,clientsData,partner,bonus,bonusDescription,deduction:settlementFinance.appliedDeduction,deductionDescription,consultancy:settlementFinance.consultancy,consultancyDescription,sharedExpense:settlementFinance.sharedExpense,sharedExpenseDescription})}>Gerar PDF</button></footer></section></div>,document.body)}</>;
}

function Partners({rows,clientsData,partners,onPartnerCreated,onPartnerUpdated}:{rows:Operation[];clientsData:Client[];partners:PartnerRecord[];onPartnerCreated:(partner:PartnerRecord)=>void;onPartnerUpdated:(partner:PartnerRecord)=>void}) {
  const [adding,setAdding]=useState(false),[partnerName,setPartnerName]=useState(""),[expandedPartner,setExpandedPartner]=useState<number|null>(null),[selectedMonth,setSelectedMonth]=useState(currentCrmMonth),[annualPartner,setAnnualPartner]=useState('');
  const partnerAccessLink=(id:number)=>typeof window==='undefined'?`/germano?partner=${id}`:`${window.location.origin}/germano?partner=${id}`;
  const copyPartnerLink=async(id:number)=>{const link=partnerAccessLink(id);try{await navigator.clipboard.writeText(link);alert('Link do parceiro copiado.')}catch{alert(link)}};
  const savePartner=async(event:React.FormEvent)=>{event.preventDefault();const response=await fetch('/api/partners',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:partnerName})}),data=await response.json();if(response.ok){onPartnerCreated(data.partner);notifyCrmChanged();setPartnerName("");setAdding(false)}else alert(data.error||'Não foi possível cadastrar o parceiro.');};
  const storedPeriods=partners.flatMap(partner=>[...(partner.settlements||[]).map(item=>item.period),...(partner.bonuses||[]).map(item=>item.period)]),monthOptions=Array.from(new Set([...rows.map(row=>row.date.slice(0,7)).filter(value=>/^\d{4}-\d{2}$/.test(value)),...storedPeriods,currentCrmMonth(),selectedMonth])).sort((a,b)=>b.localeCompare(a)),monthLabel=(period:string)=>{const label=new Intl.DateTimeFormat("pt-BR",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(`${period}-01T00:00:00Z`));return label.charAt(0).toUpperCase()+label.slice(1)},previousMonth=(()=>{const [year,month]=selectedMonth.split('-').map(Number),date=new Date(Date.UTC(year,month-2,1));return `${date.getUTCFullYear()}-${String(date.getUTCMonth()+1).padStart(2,'0')}`})();
  return <>
    <div className="tf-partner-sticky"><Title over="REDE COMERCIAL" title="Parceiros" text="Produção, clientes e comissões de cada parceiro." action="Novo parceiro" onAction={()=>setAdding(true)} extra={<label className="tf-partner-month-inline">MÊS DO RELATÓRIO<select value={selectedMonth} onChange={event=>setSelectedMonth(event.target.value)}>{monthOptions.map(period=><option key={period} value={period}>{monthLabel(period)}</option>)}</select></label>}/></div>
    
    <div className="tf-partner-list">{partners.map(partner=>{
      const name=partner.name,partnerRows=rows.filter(row=>row.partnerId===partner.id||row.origin?.localeCompare(name,"pt-BR",{sensitivity:"base"})===0),currentRows=partnerSourceGroups(partnerRows.filter(row=>row.date.startsWith(selectedMonth))).flatMap(group=>group.rows),previousRows=partnerRows.filter(row=>row.date.startsWith(previousMonth)).sort(byPartnerPaidDate),groups=partnerSourceGroups(currentRows);
      const clientIds=Array.from(new Set(currentRows.map(row=>row.clientId))),partnerClients=clientIds.map(id=>clientsData.find(client=>client.id===id)).filter(Boolean) as Client[],currentValue=currentRows.reduce((sum,row)=>sum+row.value,0),currentCommission=currentRows.reduce((sum,row)=>sum+row.grossCommission,0),initials=name.split(/\s+/).slice(0,2).map(word=>word[0]).join("").toUpperCase(),expanded=expandedPartner===partner.id;
      return <article className={`tf-partner-executive${expanded?' expanded':''}`} key={name}>
        <header><span><i className={/GG Veículos/i.test(name)?"tf-partner-logo":""}>{/GG Veículos/i.test(name)?<img src="/gg-veiculos-logo-256.png" srcSet="/gg-veiculos-logo-128.png 128w, /gg-veiculos-logo-256.png 256w" sizes="64px" alt="GG Veículos" width={256} height={213}/>:initials}</i><span><h2>{name}</h2><small>Parceiro comercial · {monthLabel(selectedMonth)}</small></span></span><button type="button" className="tf-partner-expand" aria-expanded={expanded} onClick={()=>setExpandedPartner(expanded?null:partner.id)}><span>{partnerClients.length} clientes · {brl(currentValue)}</span><ChevronRight/></button><div className="tf-partner-access-actions"><button type="button" onClick={()=>setAnnualPartner(name)}><FileText/> Relatório do ano</button>{partner.id>0?<><button type="button" onClick={()=>copyPartnerLink(partner.id)}><Copy/> Copiar link do parceiro</button><a href={partnerAccessLink(partner.id)} target="_blank" rel="noreferrer"><ExternalLink/> Abrir portal</a></>:<small>Link disponível após o cadastro</small>}</div></header>
        {annualPartner===name&&<AnnualReport title={name} partnership partnerLabel={name} rows={partnerRows.map(row=>{const client=clientsData.find(item=>item.id===row.clientId),calculation=partnerOperationCalculation(row,partner);return {id:row.id,clientName:client?.name||row.clientName||'Cliente',cpf:client?.cpf||'',bank:row.bank,product:row.product,date:row.date,paidDate:row.paidDate||'',value:row.value,account:receivingAccountOf(row),gross:calculation.afterIla,net:calculation.net,thiago:calculation.thiagoShare,partner:calculation.partnerShare,group:partnerSourceGroup(row)}})} settlements={partner.settlements} renderBank={value=><OperationBank value={value}/>} onClose={()=>setAnnualPartner('')}/>}
        {expanded&&<><div className="tf-partner-body"><section className="tf-partner-metrics"><div><small>CLIENTES NO MÊS</small><strong>{partnerClients.length}</strong></div><div><small>VALOR FINANCIADO</small><strong>{brl(currentValue)}</strong></div><div><small>COMISSÃO LÍQUIDA</small><strong>{brl(currentRows.reduce((sum,row)=>sum+partnerOperationCalculation(row,partner).afterIla,0))}</strong></div><div className="tf-partner-detail-table"><header><span>Cliente / CPF</span><span>Banco / produto</span><span>Conta de recebimento</span><span>Financiado<small>Pagamento</small></span><span>Comissão líquida</span><span>Nota %</span><span>Crédito líquido</span><span className="tf-partner-notes-heading"><span>Veículo</span><span>Observação</span></span></header>{groups.map(group=><Fragment key={group.key}><div className={`tf-partner-source-group ${group.key}`}><b>{group.label}</b><small>{group.rows.length} {group.rows.length===1?'cliente':'clientes'}</small></div>{group.rows.map(row=><PartnerOperationRow key={row.id} row={row} client={clientsData.find(item=>item.id===row.clientId)} partner={partner} onUpdated={onPartnerUpdated}/>) }{!group.rows.length&&<p className="tf-partner-source-empty">Nenhum cliente neste bloco.</p>}</Fragment>)}</div></section></div><PartnerSettlement partner={partner} gross={currentCommission} period={selectedMonth} rows={currentRows} previousRows={previousRows} clientsData={clientsData} onUpdated={onPartnerUpdated}/></>}
      </article>;
    })}</div>
    {adding&&<div className="tf-modal-back"><form className="tf-modal tf-partner-modal" onSubmit={savePartner}><button type="button" className="tf-modal-close" onClick={()=>setAdding(false)}>×</button><small>NOVO PARCEIRO</small><h2>Cadastrar parceiro</h2><p>Informe o nome que deverá aparecer nos relatórios e nas operações.</p><label>Nome do parceiro<input autoFocus required value={partnerName} onChange={event=>setPartnerName(event.target.value)} placeholder="Ex.: Nome da empresa"/></label><div className="tf-modal-actions"><button type="button" className="tf-secondary" onClick={()=>setAdding(false)}>Cancelar</button><button className="tf-primary">Cadastrar parceiro</button></div></form></div>}
  </>;
}
function Services({rows}:{rows:Operation[]}) {
  return (
    <>
      <Title
        over="PORTFÓLIO TF"
        title="Serviços"
        text="Produtos, taxas e instituições disponíveis."
      />
      <div className="tf-service-grid tf-market-services">
        {serviceCatalog.map((service) => {const Icon=service.icon,serviceRows=rows.filter(row=>productionProducts.find(product=>product.name===service.name)?.match(row.product)),production=serviceRows.reduce((sum,row)=>sum+row.value,0),commission=serviceRows.reduce((sum,row)=>sum+row.commission,0);return (
          <article key={service.name} className={`tone-${service.tone}`}>
            <header><i><Icon/></i><em>{serviceRows.length} {serviceRows.length===1?'operação':'operações'}</em></header>
            <h2>{service.name}</h2>

            <ul>{service.subtopics.map(topic=><li key={topic}>{topic}</li>)}</ul>
            <div className="tf-service-live-total"><div><span>Produção registrada</span><strong>{brl(production)}</strong></div><div><span>Comissão</span><strong>{brl(commission)}</strong></div></div>
          </article>
        )})}
      </div>
    </>
  );
}
function Commissions({
  total,
  rows,
  clientsData,
}: {
  total: number;
  rows: Operation[];
  clientsData: Client[];
}) {
  return (
    <>
      <Title
        over="GESTÃO DE RECEITAS"
        title="Comissões"
        text="Valores previstos, recebidos e divergentes."
      />
      <section className="tf-metrics compact">
        <Metric
          icon="◷"
          label="Previstas"
          value={brl(total)}
          note={`${rows.length} ${rows.length===1?'operação':'operações'}`}
        />
        <Metric
          icon="✓"
          label="Recebidas no mês"
          value={brl(rows.reduce((sum,row)=>sum+row.commissionReceived,0))}
          note="Valores recebidos"
        />
        <Metric
          icon="!"
          label="A receber"
          value={brl(rows.reduce((sum,row)=>sum+row.commissionPending,0))}
          note="Valores pendentes"
        />
      </section>
      <section className="tf-panel">
        <PanelTitle over="LANÇAMENTOS" title="Comissões recentes" />
        <div className="tf-commission">
          {rows.map((o) => (
            <div key={o.id}>
              <span>
                <b>{clientsData.find((c) => c.id === o.clientId)?.name}</b>
                <small className="tf-bank-line">
                  {o.bank?<OperationBank value={o.bank}/>:"Banco não informado"}<span>· {o.product}</span>
                </small>
              </span>
              <span>
                <small>Operação</small>
                {brl(o.value)}
              </span>
              <span>
                <small>Comissão</small>
                <strong>{brl(o.commission)}</strong>
              </span>
              <em className={`tf-op-status ${o.commissionPaid ? "good" : "wait"}`}>
                {o.commissionPaid ? "Recebida" : "A receber"}
              </em>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
function Finance({ rows }: { rows:Operation[] }) {
  const [selectedMonth,setSelectedMonth]=useState("2026-09");
  const monthOptions=Array.from(new Set([...rows.map(o=>o.date.slice(0,7)).filter(value=>/^\d{4}-\d{2}$/.test(value)),"2026-09"])).sort((a,b)=>b.localeCompare(a));
  const monthName=(period:string)=>{const label=new Intl.DateTimeFormat("pt-BR",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(`${period}-01T00:00:00Z`));return label.charAt(0).toUpperCase()+label.slice(1)};
  const previousMonth=(()=>{const [year,month]=selectedMonth.split("-").map(Number),date=new Date(Date.UTC(year,month-2,1));return `${date.getUTCFullYear()}-${String(date.getUTCMonth()+1).padStart(2,"0")}`})();
  const selectedRows=rows.filter(o=>o.date.startsWith(selectedMonth)),previousRows=rows.filter(o=>o.date.startsWith(previousMonth));
  const selectedTotal=selectedRows.reduce((s,o)=>s+o.value,0),selectedCommission=selectedRows.reduce((s,o)=>s+o.commission,0),paidCommission=selectedRows.reduce((s,o)=>s+o.commissionReceived,0),pendingCommission=selectedRows.reduce((s,o)=>s+o.commissionPending,0);
  const periods=[{period:previousMonth,label:monthName(previousMonth),rows:previousRows},{period:selectedMonth,label:monthName(selectedMonth),rows:selectedRows}].map(item=>({...item,value:item.rows.reduce((s,o)=>s+o.value,0),commission:item.rows.reduce((s,o)=>s+o.commission,0)})),max=Math.max(1,...periods.flatMap(x=>[x.value,x.commission]));
  return (
    <>
      <Title
        over="VISÃO FINANCEIRA"
        title="Financeiro / Comissões"
        text={`Produção e comissões de ${monthName(selectedMonth)}.`}
        action="Novo lançamento"
      />
      <section className="tf-finance-month-picker"><label>MÊS DE REFERÊNCIA<select value={selectedMonth} onChange={event=>setSelectedMonth(event.target.value)}>{monthOptions.map(period=><option key={period} value={period}>{monthName(period)}</option>)}</select></label></section>
      <section className="tf-metrics compact">
        <Metric
          icon="↗"
          label="Comissões registradas"
          value={brl(selectedCommission)}
          note={monthName(selectedMonth)}
        />
        <Metric
          icon="✓"
          label="Comissões pagas"
          value={brl(paidCommission)}
          note="Valores já recebidos"
        />
        <Metric
          icon="◷"
          label="A receber"
          value={brl(pendingCommission)}
          note="Comissões pendentes"
        />
        <Metric
          icon="◇"
          label="Volume produzido"
          value={brl(selectedTotal)}
          note="Operações vinculadas"
        />
      </section>
      <section className="tf-panel tf-finance-comparison">
        <PanelTitle
          over="COMPARATIVO"
          title="Produção e comissões por mês"
        />
        <div className="tf-finance-performance">{periods.map((period,index)=>{
          const productionWidth=period.value>0?Math.max(4,period.value/max*100):0,commissionWidth=period.commission>0?Math.max(4,period.commission/max*100):0,rate=period.value>0?period.commission/period.value*100:0;
          return <article className={index===periods.length-1?"current":""} key={period.label}>
            <header><span><small>{index===periods.length-1?"MÊS ATUAL":"MÊS ANTERIOR"}</small><b>{period.label}</b></span><em>{index===periods.length-1?"Atual":"Comparativo"}</em></header>
            <div className="tf-finance-track production"><div><span><i/>Produção</span><strong>{brl(period.value)}</strong></div><span className="tf-finance-rail"><i style={{width:`${productionWidth}%`}}/></span></div>
            <div className="tf-finance-track commission"><div><span><i/>Comissões</span><strong>{brl(period.commission)}</strong></div><span className="tf-finance-rail"><i style={{width:`${commissionWidth}%`}}/></span></div>
            <footer><span>Comissão sobre a produção</span><b>{rate.toLocaleString("pt-BR",{minimumFractionDigits:1,maximumFractionDigits:1})}%</b></footer>
          </article>;
        })}</div>
      </section>
      <section className="tf-panel"><PanelTitle over={monthName(selectedMonth).toUpperCase()} title="Comissões registradas"/><div className="tf-commission">{selectedRows.map(o=><div key={o.id}><span><b>{o.product}</b><small className="tf-bank-line">{o.bank?<OperationBank value={o.bank}/>:"Banco não informado"}<span>· {fmt(o.date)}</span></small></span><span><small>Operação</small>{brl(o.value)}</span><span><small>Comissão</small><strong>{brl(o.commission)}</strong></span><em className={`tf-op-status ${o.commissionPaid?"good":"wait"}`}>{o.commissionPaid?"Paga":"A receber"}</em></div>)}{!selectedRows.length&&<div className="tf-table-empty"><h2>Nenhum lançamento em {monthName(selectedMonth)}</h2><p>Os novos registros aparecerão aqui automaticamente.</p></div>}</div>
      </section>
    </>
  );
}
function Invoices({invoices,setInvoices,clients}:{invoices:InvoiceRecord[];setInvoices:React.Dispatch<React.SetStateAction<InvoiceRecord[]>>;clients:Client[]}) {
  const today=new Date().toISOString().slice(0,10),periods=Array.from(new Set([...invoices.map(invoice=>invoice.issuedAt.slice(0,7)).filter(period=>/^\d{4}-\d{2}$/.test(period)),today.slice(0,7)])).sort((a,b)=>b.localeCompare(a)),[period,setPeriod]=useState(periods[0]||today.slice(0,7)),[formOpen,setFormOpen]=useState(false),[saving,setSaving]=useState(false),[form,setForm]=useState({clientId:'',number:'',value:'',issuedAt:today,status:'pendente'}),[file,setFile]=useState<File|null>(null),[message,setMessage]=useState(''),rows=invoices.filter(invoice=>invoice.issuedAt.startsWith(period)),paid=rows.filter(invoice=>/paga/i.test(invoice.status)),pending=rows.filter(invoice=>!/paga/i.test(invoice.status)),periodName=new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(`${period}-01T00:00:00Z`));
  const submit=async(event:React.FormEvent)=>{event.preventDefault();if(!file)return setMessage('Selecione o arquivo da nota fiscal.');setSaving(true);setMessage('');const data=new FormData();Object.entries(form).forEach(([key,value])=>data.append(key,key==='value'?String(moneyToStorage(value)):value));data.append('file',file);const response=await fetch('/api/invoices',{method:'POST',body:data}),result=await response.json();setSaving(false);if(!response.ok)return setMessage(result.error||'Não foi possível anexar a nota.');setInvoices(current=>[result.invoice,...current]);setPeriod(result.invoice.issuedAt.slice(0,7));setFormOpen(false);setFile(null);setForm({clientId:'',number:'',value:'',issuedAt:today,status:'pendente'});notifyCrmChanged()};
  return (
    <>
      <Title
        over="DOCUMENTOS FISCAIS"
        title="Notas fiscais"
        text="Selecione o cliente, informe os valores e mantenha o arquivo fiscal anexado."
        action="Anexar nota fiscal"
        onAction={()=>{setMessage('');setFormOpen(true)}}
      />
      <section className="tf-panel">
        <div className="tf-filters">
          <button className="active">{periodName} · {rows.length}</button>
          <button>Pagas · {paid.length}</button>
          <button>Pendentes · {pending.length}</button>
          <span />
          <label className="tf-invoice-period">MÊS E ANO<select value={period} onChange={event=>setPeriod(event.target.value)}>{periods.map(item=><option key={item} value={item}>{new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(`${item}-01T00:00:00Z`))}</option>)}</select></label>
        </div>
        {rows.length?<div className="tf-invoices">{rows.map(invoice=><div key={invoice.id}><b>NF {invoice.number}</b><span><strong>{invoice.clientName}</strong><small>{invoice.fileName||invoice.partnerName||'TF Assessoria e Finanças'}</small></span><b>{brl(invoice.value)}</b><em className={`tf-op-status ${/paga/i.test(invoice.status)?'good':'wait'}`}>{/paga/i.test(invoice.status)?'Paga':'Pendente'}</em><span>{invoice.issuedAt?fmt(invoice.issuedAt):'Sem data'}</span>{invoice.fileName&&<a href={`/api/invoices?id=${invoice.id}`} target="_blank" rel="noreferrer"><FileText/> Abrir arquivo</a>}</div>)}</div>:<div className="tf-table-empty"><ReceiptText/><h2>Nenhuma nota fiscal em {periodName}</h2><p>Anexe a primeira nota e vincule diretamente ao cliente.</p></div>}
      </section>
      {formOpen&&<div className="tf-modal-back"><form className="tf-modal tf-invoice-form" onSubmit={submit}><button type="button" className="tf-modal-close" onClick={()=>setFormOpen(false)}>×</button><small>NOVA NOTA FISCAL</small><h2>Anexar nota ao cliente</h2><p>O arquivo ficará disponível no histórico fiscal.</p><label>Cliente<select required value={form.clientId} onChange={event=>setForm(current=>({...current,clientId:event.target.value}))}><option value="">Selecione o cliente</option>{[...clients].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR',{sensitivity:'base'})).map(client=><option key={client.id} value={client.dbId||client.id}>{client.name} · {formatCpf(client.cpf)}</option>)}</select></label><div className="tf-form-grid"><label>Número da nota<input value={form.number} onChange={event=>setForm(current=>({...current,number:event.target.value}))} placeholder="Opcional"/></label><label>Valor<CurrencyInput value={form.value} onChange={value=>setForm(current=>({...current,value}))}/></label><label>Data de emissão<input type="date" value={form.issuedAt} onChange={event=>setForm(current=>({...current,issuedAt:event.target.value}))}/></label><label>Situação<select value={form.status} onChange={event=>setForm(current=>({...current,status:event.target.value}))}><option value="pendente">Pendente</option><option value="paga">Paga</option></select></label></div><label className="tf-invoice-file"><FileUp/><span><b>{file?.name||'Selecionar PDF, XML ou imagem'}</b><small>Arquivo de até 8 MB</small></span><input required type="file" accept=".pdf,.xml,image/*" onChange={event=>setFile(event.target.files?.[0]||null)}/></label>{message&&<em className="tf-form-error">{message}</em>}<div className="tf-modal-actions"><button type="button" className="tf-secondary" onClick={()=>setFormOpen(false)}>Cancelar</button><button className="tf-primary" disabled={saving}>{saving?'Anexando…':'Salvar nota fiscal'}</button></div></form></div>}
    </>
  );
}
function Banks() {
  const [openBank,setOpenBank]=useState<string|null>(null);
  const [search,setSearch]=useState(''),searchRef=useRef<HTMLInputElement>(null),normalizedSearch=search.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),sortedBanks=[...bankCatalog].sort((a,b)=>Number(a.code)-Number(b.code)),visibleBanks=sortedBanks.filter(bank=>`${bank.code} ${bank.name} ${bank.service||''}`.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().includes(normalizedSearch));
  return (
    <>
      <Title
        over="CENTRAL DE ACESSOS"
        title="Bancos e financiamentos"
        text="Bancos, promotoras e plataformas de trabalho."
        action="Pesquisar banco"
        onAction={()=>searchRef.current?.focus()}
      />
      <section className="tf-bank-toolbar"><span><Landmark/><b>{sortedBanks.length} instituições organizadas por código</b></span><label><Search/><input ref={searchRef} value={search} onChange={event=>setSearch(event.target.value)} placeholder="Pesquisar código, banco ou serviço"/></label></section>
      <div className="tf-bank-grid">
        <section className="tf-panel">
          <PanelTitle over="GRUPOS DE TRABALHO" title="Abrir vários acessos" />
          {[
            "Consignado INSS · 4 bancos",
            "Financiamento de veículos · 5 bancos",
            "Seguros · 3 plataformas",
          ].map((x) => (
            <button className="tf-group" key={x}>
              <span>
                <b>{x.split(" · ")[0]}</b>
                <small>{x.split(" · ")[1]}</small>
              </span>
              <i>↗</i>
            </button>
          ))}
        </section>
        <section className="tf-banks">
          <header className="tf-bank-catalog-heading"><span><small>INSTITUIÇÕES</small><b>Bancos e plataformas</b></span><small>Centrais mantidas em fonte oficial</small></header>
          {visibleBanks.map((bank) => (
            <article key={bank.code} data-bank={bank.code} role="button" tabIndex={0} className="tf-bank-clickable" onClick={()=>setOpenBank(bank.code)} onKeyDown={event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();setOpenBank(bank.code)}}}>
              <i className="tf-bank-logo">{BANK_LOGO_CODES.has(bank.code)?<img src={`/bank-logos/${bank.code}.svg`} alt={`Logomarca ${bank.name}`} width={50} height={46} loading="lazy" className={WHITE_LOGO_CODES.has(bank.code)?"on-brand":""} style={WHITE_LOGO_CODES.has(bank.code)?{background:bank.color}:undefined}/>:<b style={{color:bank.color}}>{bank.code}</b>}</i>
              <span>
                <b>{bank.name}</b>
                <small>Código {bank.code}{BANK_CONTACTS[bank.code]?" · SAC, Ouvidoria e centrais":""}</small>
              </span>
              <i className="tf-bank-open">›</i>
            </article>
          ))}
          {openBank&&(()=>{const bank=bankCatalog.find(item=>item.code===openBank);if(!bank)return null;const card=BANK_CONTACTS[bank.code],site=card?.site||bank.officialUrl;return <div className="tf-modal-back" onMouseDown={event=>{if(event.currentTarget===event.target)setOpenBank(null)}}><section className="tf-modal tf-bank-detail" role="dialog" aria-label={`Contatos de ${bank.name}`}><button type="button" className="tf-modal-close" onClick={()=>setOpenBank(null)}>×</button><header><i className="tf-bank-logo">{BANK_LOGO_CODES.has(bank.code)?<img src={`/bank-logos/${bank.code}.svg`} alt="" width={56} height={48} className={WHITE_LOGO_CODES.has(bank.code)?"on-brand":""} style={WHITE_LOGO_CODES.has(bank.code)?{background:bank.color}:undefined}/>:<b style={{color:bank.color}}>{bank.code}</b>}</i><span><small>CÓDIGO {bank.code}</small><h2>{bank.name}</h2></span></header>{site&&<a className="tf-bank-site" href={site} target="_blank" rel="noreferrer"><ExternalLink/> Abrir site oficial</a>}{card?<><div className="tf-bank-contacts">{card.contacts.map(contact=><a key={contact.label+contact.phone} href={`tel:${contact.phone.replace(/\D/g,"")}`}><span><b>{contact.label}</b>{contact.hours&&<small>{contact.hours}</small>}</span><strong>{contact.phone}</strong></a>)}</div><p className="tf-bank-note">Números conferidos em {card.checkedAt}. Toque num número para ligar.</p></>:<p className="tf-bank-note">Ainda não cadastramos os telefones deste banco. Use o site oficial para ver os canais de atendimento.</p>}</section></div>})()}
          {!visibleBanks.length&&<div className="tf-table-empty"><Search/><h2>Nenhum banco encontrado</h2><p>Tente pesquisar por outro nome, código ou serviço.</p></div>}
        </section>
      </div>
    </>
  );
}

const defaultPostSaleTemplate="Olá, {nome}! Aqui é o Thiago, da TF Assessoria & Finanças.\n\nSua operação foi concluída com sucesso. 🎉\n\n{detalhes}\n\n{orientacao}\n\n{central}\n\nCaso precise, continuo à disposição.{avaliacao}\n\nMuito obrigado pela confiança!\nThiago Oliveira\nTF Assessoria & Finanças";
function postSaleMessage(task: PostSaleTask, googleReviewUrl: string, template=defaultPostSaleTemplate) {
  const name = task.clientName.split(/\s+/)[0] || task.clientName;
  const bank = bankInfo(task.bank);
  const central = bank?.phone ? `Central oficial ${task.bank}: ${bank.phone}` : `Canal oficial ${task.bank}: ${bank?.officialUrl || "consulte o site oficial da instituição"}`;
  const details = `${task.product} · ${task.bank}\nValor: ${brl(task.value)}${task.installment > 0 ? `\nParcela: ${brl(task.installment)}` : ""}${task.term > 0 ? `\nPrazo: ${task.term} meses` : ""}`;
  let guidance = "Se precisar de alguma orientação sobre a operação, continuo à disposição.";
  if (/financiamento/i.test(task.product)) guidance = "Parabéns pela conquista do seu veículo ou bem! Guarde o contrato e acompanhe as parcelas pelos canais oficiais.";
  else if (/garantia/i.test(task.product)) guidance = "Guarde o contrato e acompanhe as condições da operação pelos canais oficiais da instituição.";
  else if (/consignado|inss|clt/i.test(task.product)) guidance = "Acompanhe o desconto no contracheque ou benefício e procure a central oficial em caso de dúvida.";
  else if (/consórcio/i.test(task.product)) guidance = "Acompanhe sua cota e as assembleias pelos canais oficiais da administradora.";
  else if (/juríd/i.test(task.product)) guidance = task.postSaleNotes || "O escritório responsável poderá orientar você sobre os próximos passos.";
  else if (task.postSaleNotes) guidance = task.postSaleNotes;
  const replacements:Record<string,string>={nome:name,cliente:task.clientName,produto:task.product,banco:task.bank,valor:brl(task.value),parcela:task.installment>0?brl(task.installment):"",prazo:task.term>0?`${task.term} meses`:"",detalhes:details,orientacao:guidance,central,avaliacao:googleReviewUrl?`\n\nSe puder, avalie também como foi o meu atendimento:\n${googleReviewUrl}`:""};
  return (template.trim()||defaultPostSaleTemplate).replace(/\{([a-z]+)\}/gi,(_,key:string)=>replacements[key.toLocaleLowerCase("pt-BR")]??`{${key}}`);
}

function PostSales({ tasks, setTasks, googleReviewUrl, messageTemplate, onTemplateSaved }: { tasks: PostSaleTask[]; setTasks: React.Dispatch<React.SetStateAction<PostSaleTask[]>>; googleReviewUrl: string;messageTemplate:string;onTemplateSaved:(value:string)=>void }) {
  const [filter, setFilter] = useState<"pendente" | "todos">("pendente"),[template,setTemplate]=useState(messageTemplate||defaultPostSaleTemplate),[templateOpen,setTemplateOpen]=useState(false),[templateSaving,setTemplateSaving]=useState(false),[templateNotice,setTemplateNotice]=useState("");
  useEffect(()=>setTemplate(messageTemplate||defaultPostSaleTemplate),[messageTemplate]);
  const [search,setSearch]=useState(""),[productFilter,setProductFilter]=useState("");
  const pending = tasks.filter((task) => task.status === "pendente");
  const productsList=[...new Set(tasks.map(task=>task.product).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"pt-BR"));
  const searchKey=search.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim(),searchDigits=search.replace(/\D/g,"");
  const visible = (filter === "pendente" ? pending : tasks).filter(task=>(!productFilter||task.product===productFilter)&&(!searchKey||`${task.clientName} ${task.bank} ${task.product}`.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().includes(searchKey)||(searchDigits.length>=4&&phoneKey(task.phone).includes(searchDigits))));
  const daysSince=(date?:string)=>{if(!date)return null;const d=new Date(`${String(date).slice(0,10)}T12:00:00`);if(Number.isNaN(d.getTime()))return null;return Math.max(0,Math.round((Date.now()-d.getTime())/86_400_000));};
  const complete = async (task: PostSaleTask) => {
    const response = await fetch('/api/post-sales', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: task.id, status: 'concluido' }) });
    const data = await response.json();
    if (response.ok) setTasks((current) => current.map((item) => item.id === task.id ? { ...item, status: 'concluido', completedAt: data.task?.completedAt || Date.now() } : item));
    else alert(data.error || 'Não foi possível concluir o pós-venda.');
  };
  const saveTemplate=async()=>{setTemplateSaving(true);setTemplateNotice("");const response=await fetch('/api/settings',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({postSaleMessageTemplate:template})}),data=await response.json();setTemplateSaving(false);if(response.ok){onTemplateSaved(data.postSaleMessageTemplate||template);setTemplateNotice('Mensagem padrão salva.')}else setTemplateNotice(data.error||'Não foi possível salvar a mensagem.')};
  return <>
    <Title over="RELACIONAMENTO APÓS A VENDA" title="Pós-venda" text="Acompanhe os contatos que precisam ser feitos depois da conclusão." />
    <section className="tf-post-sale-summary"><article><small>PENDÊNCIAS</small><strong>{pending.length}</strong><span>contatos aguardando</span></article><article><small>HISTÓRICO</small><strong>{tasks.length}</strong><span>operações acompanhadas</span></article><div className="tf-post-sale-actions"><button className={filter === "pendente" ? "active" : ""} onClick={() => setFilter("pendente")}><Clock3/> Pendentes · {pending.length}</button><button className={filter === "todos" ? "active" : ""} onClick={() => setFilter("todos")}><History/> Histórico · {tasks.length}</button><button className={templateOpen ? "template-active" : ""} onClick={()=>setTemplateOpen(value=>!value)}><FileText/> Mensagem padrão</button></div></section>
    <section className="tf-post-sale-toolbar"><label><Search/><input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Buscar por nome, telefone ou banco"/></label><select value={productFilter} onChange={event=>setProductFilter(event.target.value)} aria-label="Filtrar por produto"><option value="">Todos os produtos</option>{productsList.map(product=><option key={product} value={product}>{product}</option>)}</select><small>{visible.length} {visible.length===1?"cliente":"clientes"}</small></section>
    {templateOpen&&<section className="tf-post-sale-template"><header><span><small>COMUNICAÇÃO COM O CLIENTE</small><h3>Mensagem padrão do pós-venda</h3></span><button type="button" onClick={()=>setTemplate(defaultPostSaleTemplate)}>Restaurar padrão</button></header><p>Use os campos entre chaves para personalizar automaticamente cada cliente antes do envio pelo WhatsApp.</p><textarea value={template} onChange={event=>setTemplate(event.target.value)} maxLength={4000}/><div className="tf-post-sale-variables">{['{nome}','{produto}','{banco}','{valor}','{parcela}','{prazo}','{detalhes}','{orientacao}','{central}','{avaliacao}'].map(item=><button type="button" key={item} onClick={()=>setTemplate(current=>`${current}${current.endsWith(' ')?'':' '}${item}`)}>{item}</button>)}</div><footer>{templateNotice&&<span>{templateNotice}</span>}<button type="button" className="tf-primary" disabled={templateSaving} onClick={saveTemplate}>{templateSaving?'Salvando…':'Salvar mensagem padrão'}</button></footer></section>}
    <section className="tf-post-sale-list">{visible.map((task) => <article key={task.id} className={task.status === "concluido" ? "completed" : "pending"}>
      <header><span><div><b>{task.clientName}</b><small>{formatPhone(task.phone)}{task.partner?` · ${task.partner}`:""}</small></div></span><span className="tf-post-sale-head-tags">{(()=>{const days=daysSince(task.completionDate);return days===null?null:<em className="tf-post-sale-age">{days===0?"Hoje":days===1?"Há 1 dia":`Há ${days} dias`}</em>;})()}<em className={task.status === "pendente" ? "tf-post-sale-status wait" : "tf-post-sale-status done"}>{task.status === "pendente" ? "Aguardando contato" : "Concluído"}</em></span></header>
      <div className="tf-post-sale-details"><span><small>PRODUTO</small><b>{task.product}</b></span><span><small>BANCO / INSTITUIÇÃO</small><PostSaleBank value={task.bank}/></span><span><small>VALOR</small><b>{brl(task.value)}</b></span><span><small>PARCELA</small><b>{task.installment > 0 ? brl(task.installment) : "—"}</b></span><span><small>PRAZO</small><b>{task.term > 0 ? `${task.term} meses` : "—"}</b></span><span><small>DATA DA OPERAÇÃO</small><b>{formatDateBr(task.completionDate)}</b></span></div>
      {task.postSaleNotes && <p className="tf-post-sale-note">{task.postSaleNotes}</p>}
      <footer><a className="tf-post-sale-whatsapp" href={task.phone ? `https://wa.me/55${phoneKey(task.phone)}?text=${encodeURIComponent(postSaleMessage(task, googleReviewUrl,template))}` : undefined} target="_blank" rel="noreferrer" aria-disabled={!task.phone}><MessageCircle /> Enviar mensagem no WhatsApp</a>{task.phone&&<a className="tf-post-sale-call" href={`tel:${phoneKey(task.phone)}`}><Phone/> Ligar</a>}{task.status === "pendente" ? <button className="tf-post-sale-complete-action" onClick={() => complete(task)}><CheckCircle2 /><span><b>Finalizar pós-venda</b><small>Registrar este acompanhamento como concluído</small></span></button> : <span className="tf-post-sale-completed"><CheckCircle2 /> Concluído em {task.completedAt ? new Date(task.completedAt).toLocaleString("pt-BR") : "—"}</span>}</footer>
    </article>)}{!visible.length && <div className="tf-table-empty"><CheckCircle2 /><h2>{filter === "pendente" ? "Nenhum pós-venda pendente" : "Nenhum pós-venda registrado"}</h2><p>Quando uma operação for concluída, ela aparecerá nesta fila.</p></div>}</section>
  </>;
}
function ReportsFiltered({
  rows: operations,
  clientsData,
}: {
  rows: Operation[];
  clientsData: Client[];
}) {
  const [client, setClient] = useState("all"),
    [product, setProduct] = useState("all"),
    [from, setFrom] = useState("2026-09-01"),
    [to, setTo] = useState("2026-09-30"),
    [reportKind,setReportKind]=useState("production"),
    [groupBy,setGroupBy]=useState("product"),[annualOpen,setAnnualOpen]=useState(false);
  const rows = operations.filter(
    (o) =>
      (client === "all" || String(o.clientId) === client) &&
      (product === "all" || o.product === product) &&
      (!from || o.date >= from) &&
      (!to || o.date <= to),
  );
  const total = rows.reduce((s, o) => s + o.value, 0),
    comm = rows.reduce((s, o) => s + o.commission, 0);
  const clientTotal=new Set(rows.map(o=>o.clientId)).size;
  const groupLabel=(o:Operation)=>groupBy==="day"?fmt(o.date):groupBy==="month"?o.date.slice(0,7):groupBy==="year"?o.date.slice(0,4):groupBy==="client"?(clientsData.find(c=>c.id===o.clientId)?.name||"Cliente"):o.product;
  const grouped=[...rows.reduce((map,o)=>{const label=groupLabel(o),current=map.get(label)||{label,count:0,value:0,commission:0};current.count++;current.value+=o.value;current.commission+=o.commission;map.set(label,current);return map},new Map<string,{label:string;count:number;value:number;commission:number}>()).values()].sort((a,b)=>a.label.localeCompare(b.label,"pt-BR",{sensitivity:"base"}));
  const exportCsv = () => {
    const csv = [
      "Cliente,CPF,Produto,Banco,Data,Valor,Comissão",
      ...rows.map((o) => {
        const c = clientsData.find((x) => x.id === o.clientId);
        return [
          c?.name,
          c?.cpf,
          o.product,
          o.bank,
          fmt(o.date),
          brl(o.value),
          brl(o.commission),
        ]
          .map((v) => `"${String(v || "").replaceAll('"', '""')}"`)
          .join(",");
      }),
    ].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "relatorio-tf.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <section className="tf-reports-workspace">
      {annualOpen&&<AnnualReport title="TF Assessoria e Finanças" rows={operations.map(row=>{const owner=clientsData.find(item=>item.id===row.clientId);return {id:row.id,clientName:owner?.name||row.clientName||'Cliente',cpf:owner?.cpf||'',bank:row.bank,product:row.product,date:row.date,paidDate:row.paidDate||'',value:row.value,gross:row.commission,net:0,thiago:0,partner:0,group:'tf' as const}})} renderBank={value=><OperationBank value={value}/>} onClose={()=>setAnnualOpen(false)}/>}
      <Title
        over="INTELIGÊNCIA COMERCIAL"
        title="Relatórios"
        text="Consulte clientes, operações e comissões por período."
      />
      <section className="tf-report-filters tf-panel">
        <label>
          Tipo de relatório
          <select value={reportKind} onChange={e=>setReportKind(e.target.value)}><option value="production">Produção completa</option><option value="clients">Quantidade de clientes</option><option value="commission">Comissões</option><option value="service">Serviços e produtos</option></select>
        </label>
        <label>
          Agrupar por
          <select value={groupBy} onChange={e=>setGroupBy(e.target.value)}><option value="client">Cliente</option><option value="day">Dia</option><option value="month">Mês</option><option value="product">Produto / serviço</option><option value="year">Ano</option></select>
        </label>
        <label>
          Cliente
          <select value={client} onChange={(e) => setClient(e.target.value)}>
            <option value="all">Todos os clientes</option>
            {[...clientsData].sort((a,b)=>a.name.localeCompare(b.name,"pt-BR",{sensitivity:"base"})).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tipo de operação
          <select value={product} onChange={(e) => setProduct(e.target.value)}>
            <option value="all">Todos os produtos</option>
            {[...new Set(operations.map((o) => o.product))].sort((a,b)=>a.localeCompare(b,"pt-BR",{sensitivity:"base"})).map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <label>
          De
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label>
          Até
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
        <button className="tf-primary" onClick={exportCsv}>
          ⇩ Exportar relatório
        </button>
        <button type="button" className="tf-primary" onClick={()=>setAnnualOpen(true)}>Relatório do ano</button>
      </section>
      <section className="tf-report-summary">
        <div><small>CLIENTES NO RESULTADO</small><b>{clientTotal}</b></div>
        <div>
          <small>OPERAÇÕES ENCONTRADAS</small>
          <b>{rows.length}</b>
        </div>
        <div>
          <small>VALOR PRODUZIDO</small>
          <b>{brl(total)}</b>
        </div>
        <div>
          <small>COMISSÕES</small>
          <b>{brl(comm)}</b>
        </div>
      </section>
      <section className="tf-panel tf-report-groups"><PanelTitle over="VISÃO AGRUPADA" title={`Resumo por ${groupBy==="product"?"produto":groupBy}`}/><div>{grouped.map(item=><article key={item.label}><span><b>{item.label}</b><small>{item.count} {item.count===1?"operação":"operações"}</small></span><strong>{reportKind==="commission"?brl(item.commission):reportKind==="clients"?String(new Set(rows.filter(o=>groupLabel(o)===item.label).map(o=>o.clientId)).size):brl(item.value)}</strong></article>)}</div></section>
      <section className="tf-panel">
        <PanelTitle over="RESULTADO" title="Detalhamento" />
        <div className="tf-op-table">
          {rows.map((o) => (
            <div key={o.id}>
              <span>
                <b>
                  {clientsData.find((c) => c.id === o.clientId)?.name || "Cliente"}
                </b>
                <small className="tf-bank-line">
                  <span>{o.product} ·</span>{o.bank?<OperationBank value={o.bank}/>:"Banco não informado"}
                </small>
              </span>
              <span>
                <b>{fmt(o.date)}</b>
                <small>Comissão {brl(o.commission)}</small>
              </span>
              <strong>{brl(o.value)}</strong>
              <em className={`tf-op-status ${operationStatusTone(o.status)}`}>{/finalizado|pago|conclu/i.test(o.status||"")?"Finalizado":o.status||"Sem situação"}</em>
            </div>
          ))}
          {!rows.length && (
            <div className="tf-table-empty">
              <h2>Nenhum registro encontrado</h2>
              <p>Ajuste os filtros para gerar outro relatório.</p>
            </div>
          )}
        </div>
      </section>
    </section>
  );
}
const permissionLabels:Record<string,string>={inicio:'Início',clientes:'Clientes',atendimento:'Atendimento',producao:'Produção',parceiros:'Parceiros',servicos:'Serviços',financeiro:'Financeiro / Comissões',notas:'Notas fiscais',bancos:'Bancos e financiamentos',calculadora:'Calculadora financeira',simulador:'Simulador de financiamento',relatorios:'Relatórios',posvenda:'Pós-venda',carteira:'Carteira geral'};
function CorbanCodes(){
 const testUrl="https://tf-corban.vercel.app";
 type CorbanCode={code:string;kind:string;label:string;until:number;useBy:number;at:number};
 const [kind,setKind]=useState("teste"),[busy,setBusy]=useState(false),[error,setError]=useState(""),[codes,setCodes]=useState<CorbanCode[]>([]),[copied,setCopied]=useState("");
 const copy=async(text:string,what:string)=>{try{await navigator.clipboard.writeText(text);setCopied(what);setTimeout(()=>setCopied(""),2200)}catch{setError("Não foi possível copiar. Selecione o texto e copie manualmente.")}};
 // Cada clique gera um código novo: cada código cria um sistema vazio, só da pessoa que ativar.
 const generate=async(event:React.FormEvent)=>{event.preventDefault();setBusy(true);setError("");try{const r=await fetch("/api/corban-codes",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({kind})});const data=await r.json().catch(()=>({}));if(!r.ok)setError(data.error||"Não foi possível gerar o código.");else setCodes(list=>[{...data,at:Date.now()},...list].slice(0,12))}catch{setError("Sem conexão. Tente de novo.")}finally{setBusy(false)}};
 const date=(ms:number)=>ms?new Date(ms).toLocaleDateString("pt-BR"):"sem vencimento";
 const messageFor=(item:CorbanCode)=>item.kind==="teste"
  ?`Olá! Segue seu acesso de teste ao TF Corban (${item.label.toLowerCase()}).\n\n1. Abra o link: ${testUrl}\n2. Preencha seu nome, o nome da empresa, o seu e-mail e crie uma senha.\n3. Cole este código de ativação:\n\n${item.code}\n\nO código é só seu, funciona uma vez e cria o seu sistema, vazio, só para você. Vale para ativar até ${date(item.useBy)}.`
  :`Olá! Segue a liberação do seu TF Corban (${item.label.toLowerCase()}).\n\nSe você já está usando o sistema: entre nele, abra Minha empresa > Licença e cole o código abaixo. Seus clientes e cadastros continuam do mesmo jeito.\nSe ainda não tem o sistema: abra ${testUrl}, preencha seus dados e cole o código para ativar.\n\n${item.code}\n\nO código funciona uma vez e vale para usar até ${date(item.useBy)}.`;
 const [latest,...previous]=codes;
 return <section className="tf-corban-codes">
  <div className="tf-corban-side">
   <article className="tf-corban-link"><small>LINK DO TF CORBAN</small><h2>Link para enviar</h2><p>É o mesmo link para todo mundo. Quem abre vê a tela de ativação, limpa, e cria o próprio sistema com o código que você mandar.</p><div className="tf-corban-url"><code>{testUrl}</code><button type="button" onClick={()=>copy(testUrl,"link")}><Copy/>{copied==="link"?"Copiado":"Copiar link"}</button></div></article>
   <form className="tf-corban-form" onSubmit={generate}><small>GERAR CÓDIGO</small><h2>Novo código de acesso</h2><p>Cada clique gera um código diferente. Cada código serve uma vez só e cria um sistema novo e vazio para quem ativar.</p><label>Tipo de acesso<select value={kind} onChange={e=>setKind(e.target.value)}><option value="teste">Teste grátis de 3 dias</option><option value="mensal">Licença de 1 mês</option><option value="anual">Licença de 12 meses</option><option value="vitalicio">Licença definitiva (sem vencimento)</option></select></label>{kind!=="teste"&&<div className="tf-corban-tip"><ShieldCheck/><span>Para quem já está testando: a pessoa cola este código em <b>Minha empresa › Licença</b> e o sistema dela vira definitivo, sem perder nada.</span></div>}{error&&<em>{error}</em>}<footer><button className="tf-primary" disabled={busy}>{busy?"Gerando...":"Gerar código"}</button></footer></form>
  </div>
  <div className="tf-corban-main">
   {latest?<article className="tf-corban-result"><header><small>CÓDIGO GERADO</small><h2>{latest.label}</h2><span><i className={`tf-corban-kind ${latest.kind}`}>{latest.kind==="teste"?"Teste":"Licença"}</i>Ativar até {date(latest.useBy)} · Acesso até {date(latest.until)}</span></header><code>{latest.code}</code><div><button type="button" onClick={()=>copy(messageFor(latest),`msg-${latest.at}`)} className="tf-corban-main-action"><Copy/>{copied===`msg-${latest.at}`?"Mensagem copiada":"Copiar mensagem completa"}</button><button type="button" onClick={()=>copy(latest.code,`code-${latest.at}`)}><Copy/>{copied===`code-${latest.at}`?"Código copiado":"Copiar só o código"}</button><a href={`https://wa.me/?text=${encodeURIComponent(messageFor(latest))}`} target="_blank" rel="noreferrer"><Send/>Enviar no WhatsApp</a></div></article>
   :<article className="tf-corban-empty"><KeyRound/><b>Nenhum código gerado ainda</b><small>Escolha o tipo de acesso e clique em Gerar código. Gere um para cada pessoa.</small></article>}
   {previous.length>0&&<article className="tf-corban-history"><small>GERADOS AGORA HÁ POUCO</small><ul>{previous.map(item=><li key={item.at}><span><b>{item.label}</b><small>{new Date(item.at).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})} · ativar até {date(item.useBy)}</small></span><button type="button" onClick={()=>copy(messageFor(item),`msg-${item.at}`)}><Copy/>{copied===`msg-${item.at}`?"Copiada":"Copiar mensagem"}</button><a href={`https://wa.me/?text=${encodeURIComponent(messageFor(item))}`} target="_blank" rel="noreferrer" aria-label="Enviar no WhatsApp"><Send/></a></li>)}</ul></article>}
  </div>
 </section>;
}
function AccessManagement({members,setMembers,partners}:{members:TeamMember[];setMembers:React.Dispatch<React.SetStateAction<TeamMember[]>>;partners:PartnerRecord[]}){
 const empty={id:0,name:'',email:'',login:'',password:'',active:true,permissions:['inicio','atendimento'] as View[],partnerId:null as number|null};
 const [accessTab,setAccessTab]=useState<'equipe'|'corban'>('equipe');
 const [form,setForm]=useState<TeamMember>(empty),[saving,setSaving]=useState(false),[message,setMessage]=useState(''),[copied,setCopied]=useState(false),[lastInvite,setLastInvite]=useState<TeamMember|null>(null);
 const linkPartnerId=form.partnerId,accessPath=linkPartnerId?`/germano?partner=${linkPartnerId}`:form.permissions.includes('simulador' as View)?'/vendedor':'/signin-with-chatgpt',accessUrl=typeof window==='undefined'?accessPath:`${window.location.origin}${accessPath}`;
 const save=async(e:React.FormEvent)=>{e.preventDefault();setSaving(true);setMessage('');const editing=Boolean(form.id);const r=await fetch('/api/access-users',{method:editing?'PATCH':'POST',headers:{'content-type':'application/json'},body:JSON.stringify(form)});const x=await r.json();setSaving(false);if(!r.ok){setMessage(x.error||'Não foi possível salvar.');return}setMembers(xs=>editing?xs.map(m=>m.id===x.member.id?x.member:m):[x.member,...xs]);setLastInvite(x.member);setForm({...x.member,password:''});setMessage('Acesso salvo. Compartilhe o link e a senha com o usuário.')};
 const toggleActive=async(member:TeamMember)=>{const r=await fetch('/api/access-users',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({...member,active:!member.active})});const x=await r.json();if(r.ok)setMembers(xs=>xs.map(m=>m.id===x.member.id?x.member:m))};
 const deleteMember=async(member:TeamMember)=>{if(!window.confirm(`Excluir o acesso de ${member.name}? O histórico será preservado e o login será revogado.`))return;const r=await fetch(`/api/access-users?id=${member.id}`,{method:'DELETE'}),x=await r.json();if(r.ok)setMembers(xs=>xs.map(m=>m.id===x.member.id?x.member:m));else setMessage(x.error||'Não foi possível excluir o usuário.')};
 const copyAccessLink=async()=>{try{await navigator.clipboard.writeText(accessUrl);setCopied(true);setTimeout(()=>setCopied(false),2200)}catch{setMessage(`Link de acesso: ${accessUrl}`)}};
 const visiblePermissions=(member:TeamMember)=>member.permissions.filter(p=>p!=='inicio').map(p=>permissionLabels[p]).filter(Boolean).sort((a,b)=>a.localeCompare(b,'pt-BR',{sensitivity:'base'}));
 return <div className="tf-access-page" id="tf-access-page"><Title over="EQUIPE E SEGURANÇA" title="Usuários e acessos" text="Cadastre funcionários ou parceiros e envie o link do sistema." action={accessTab==="equipe"?"Novo acesso":undefined} onAction={()=>{setAccessTab("equipe");setForm(empty);setMessage("");requestAnimationFrame(()=>{const novo=document.getElementById("tf-access-form");novo?.scrollIntoView({behavior:"smooth",block:"start"});novo?.querySelector<HTMLInputElement>("input")?.focus({preventScroll:true})})}}/><nav className="tf-access-tabs" role="tablist"><button type="button" role="tab" aria-selected={accessTab==="equipe"} className={accessTab==="equipe"?"active":""} onClick={()=>setAccessTab("equipe")}>EQUIPE E PARCEIROS</button><button type="button" role="tab" aria-selected={accessTab==="corban"} className={accessTab==="corban"?"active":""} onClick={()=>setAccessTab("corban")}>TF CORBAN · CÓDIGOS</button></nav>{accessTab==="corban"?<CorbanCodes/>:<section className="tf-access-layout"><div className="tf-access-list"><header><div><small>USUÁRIOS CADASTRADOS</small><h2>Equipe e parceiros</h2></div><b>{members.filter(m=>m.active).length} ativos</b></header>{[...members].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR',{sensitivity:'base'})).map((member,index)=>{const permissions=visiblePermissions(member),partnerName=partners.find(partner=>partner.id===member.partnerId)?.name||member.partnerName;return <article key={member.id} className={`${!member.active?'inactive ':''}member-tone-${index%6}`}><i>{member.name.split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase()}</i><div><b>{member.name}</b><small>{member.login||member.email}</small><p>{partnerName?`Parceiro · ${partnerName}`:permissions.length?permissions.join(' · '):'Somente acesso básico'}</p></div><em className={`tf-op-status ${member.active?'good':'wait'}`}>{member.active?'Ativo':'Pausado'}</em><button onClick={()=>{setForm({...member,password:''});requestAnimationFrame(()=>document.getElementById('tf-access-form')?.scrollIntoView({behavior:'smooth',block:'start'}))}}>Editar</button><button onClick={()=>toggleActive(member)}>{member.active?'Pausar':'Reativar'}</button><button className="danger" onClick={()=>deleteMember(member)}>Excluir usuário</button></article>})}{!members.length&&<div className="tf-access-empty"><UserRoundCog/><b>Nenhum subacesso criado</b><small>Cadastre o primeiro acesso ao lado.</small></div>}</div><form className="tf-access-form" id="tf-access-form" onSubmit={save}><small>{form.id?'EDITAR ACESSO':'NOVO ACESSO'}</small><h2>{form.id?form.name:'Cadastrar usuário'}</h2><p>Use qualquer e-mail válido. Selecione um parceiro para limitar o acesso somente à produção dele.</p><div className="tf-access-share"><span><b>Link para entrar no Gestão TF</b><small>Depois de salvar, envie o convite diretamente por e-mail ou copie o link.</small></span><code>{accessUrl}</code><button type="button" onClick={copyAccessLink}><Copy/>{copied?'Link copiado':'Copiar link'}</button>{lastInvite&&<a href={`mailto:${lastInvite.email}?subject=${encodeURIComponent('Seu acesso ao Gestão TF')}&body=${encodeURIComponent(`Olá, ${lastInvite.name}! Seu acesso ao Gestão TF está pronto. Entre por este link: ${accessUrl}`)}`}><Send/>Enviar por e-mail</a>}</div><label>Nome<input required value={form.name} onChange={e=>setForm(x=>({...x,name:e.target.value}))} placeholder="Nome do usuário"/></label><label>Login de acesso<input required={Boolean(form.partnerId)} value={form.login||''} onChange={e=>setForm(x=>({...x,login:e.target.value}))} placeholder="Ex.: ggveiculos" autoCapitalize="none" spellCheck={false}/></label><label>E-mail de acesso<input required type="email" value={form.email} onChange={e=>setForm(x=>({...x,email:e.target.value}))} placeholder="nome@empresa.com"/></label><label>{form.id?"Nova senha (opcional)":"Senha de acesso"}<input type="password" autoComplete="new-password" minLength={form.partnerId?6:8} maxLength={256} required={!form.id} value={form.password||''} onChange={e=>setForm(x=>({...x,password:e.target.value}))}/></label><label>Vincular a parceiro<select value={form.partnerId||''} onChange={event=>setForm(current=>({...current,partnerId:event.target.value?Number(event.target.value):null}))}><option value="">Equipe TF · acesso interno</option>{partners.filter(partner=>partner.id>0).map(partner=><option key={partner.id} value={partner.id}>{partner.name}</option>)}</select></label>{form.partnerId?<div className="tf-partner-access-note"><ShieldCheck/><span><b>Acesso restrito ao parceiro</b><small>Este usuário verá somente clientes, produção, relatórios e acertos desse parceiro.</small></span></div>:<fieldset><legend>Áreas autorizadas</legend>{Object.entries(permissionLabels).filter(([id])=>id!=='inicio').sort(([,a],[,b])=>a.localeCompare(b,'pt-BR',{sensitivity:'base'})).map(([id,label])=><label key={id} className={form.permissions.includes('simulador' as View)&&id!=='simulador'&&id!=='calculadora'?'is-locked':undefined}><input type="checkbox" checked={form.permissions.includes(id as View)} disabled={form.permissions.includes('simulador' as View)&&id!=='simulador'&&id!=='calculadora'} onChange={e=>setForm(x=>({...x,permissions:id==='simulador'&&e.target.checked?['simulador' as View,...(x.permissions.includes('calculadora' as View)?['calculadora' as View]:[])]:e.target.checked?[...new Set([...x.permissions,id as View,...(id==='carteira'?['clientes' as View]:[])])]:x.permissions.filter(p=>p!==id&&!(id==='clientes'&&p==='carteira'))}))}/><span><b>{label}</b>{id==='atendimento'&&<small>Atendimento individual, sem visualizar o seu.</small>}{id==='carteira'&&<small>Carteira com todos os clientes e todo o histórico de operações.</small>}{id==='simulador'&&<small>Acesso de vendedor: entra direto no simulador, envia propostas e vê só as dele. Junto, só a Calculadora pode ser liberada.</small>}</span></label>)}</fieldset>}{message&&<em>{message}</em>}<footer>{form.id?<button type="button" onClick={()=>setForm(empty)}>Cancelar</button>:null}<button className="tf-primary" disabled={saving}>{saving?'Salvando...':'Salvar acesso'}</button></footer></form></section>}</div>;
}

function SettingsPanel({ close, serverAuthenticated }: { close: () => void; serverAuthenticated?: boolean }) {
  const [newTab, setNewTab] = useState(true);
  const [currentPassword,setCurrentPassword]=useState(""),[newPassword,setNewPassword]=useState(""),[passwordMessage,setPasswordMessage]=useState("");
  const [wa, setWa] = useState<any>(null),
    [adminPhone, setAdminPhone] = useState(""),
    [phoneNumberId, setPhoneNumberId] = useState(""),
    [displayPhone, setDisplayPhone] = useState(""),
    [waBusy, setWaBusy] = useState(false),
    [waMessage, setWaMessage] = useState(""),
    [googleReviewUrl, setGoogleReviewUrl] = useState(""),
    [googleMessage, setGoogleMessage] = useState("");
  useEffect(() => {
    setNewTab(localStorage.getItem("tf_open_new_tab") !== "0");
    fetch("/api/whatsapp/settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((x) => {
        if (!x) return;
        setWa(x);
        setAdminPhone(x.integration?.adminPhone || "");
        setPhoneNumberId(x.integration?.phoneNumberId || "");
        setDisplayPhone(x.integration?.displayPhone || "");
      })
      .catch(() => {});
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((x) => { if (x) setGoogleReviewUrl(x.googleReviewUrl || ""); })
      .catch(() => {});
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [close]);
  const changeNewTab = () => {
    const next = !newTab;
    setNewTab(next);
    localStorage.setItem("tf_open_new_tab", next ? "1" : "0");
  };
  const changePassword=async(e:React.FormEvent)=>{
    e.preventDefault();setPasswordMessage("");
    if(serverAuthenticated){
      try{
        const response=await fetch('/api/auth/password',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({currentPassword,newPassword})});
        const result=await response.json();
        if(!response.ok){setPasswordMessage(result.error||"Não foi possível alterar a senha.");return}
      }catch{setPasswordMessage("Falha de conexão. Tente novamente.");return}
    }else{
      if(currentPassword!==(localStorage.getItem("tf_access_password")||"")){setPasswordMessage("A senha atual não confere.");return}
      if(newPassword.length<8){setPasswordMessage("A nova senha deve ter pelo menos 8 caracteres.");return}
      localStorage.setItem("tf_access_password",newPassword);
    }
    setCurrentPassword("");setNewPassword("");setPasswordMessage("Senha alterada com sucesso.");
  };
  const saveWhatsapp = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setWaBusy(true);
    setWaMessage("");
    const r = await fetch("/api/whatsapp/settings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ adminPhone, phoneNumberId, displayPhone }),
    });
    const x = await r.json();
    setWaBusy(false);
    if (r.ok) {
      setWa((old: any) => ({ ...old, integration: { ...x, enabled: 1 } }));
      setWaMessage("Número administrador salvo com segurança.");
    } else setWaMessage(x.error || "Não foi possível salvar.");
  };
  const saveGoogleReview = async (e: React.FormEvent) => {
    e.preventDefault();
    const response = await fetch('/api/settings', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ googleReviewUrl }) });
    const data = await response.json();
    setGoogleMessage(response.ok ? 'Link de avaliação salvo.' : (data.error || 'Não foi possível salvar o link.'));
  };
  const dismiss = (e: React.SyntheticEvent) => {
    e.preventDefault();
    e.stopPropagation();
    close();
  };
  const content = (
    <div
      className="tf-settings-popover light"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tf-settings-title"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) dismiss(e);
      }}
    >
      <section className="tf-settings-card">
        <button
          type="button"
          className="tf-settings-close"
          aria-label="Fechar configurações"
          onPointerUp={dismiss}
          onClick={dismiss}
        >
          ×
        </button>
        <header className="tf-settings-heading">
          <small>PREFERÊNCIAS</small>
          <h2 id="tf-settings-title">Configurações</h2>
        </header>
        <form className="tf-google-review-settings" onSubmit={saveGoogleReview}>
          <header><span><b>Link de avaliação Google</b><small>Será incluído automaticamente nas mensagens de pós-venda.</small></span><Star /></header>
          <input type="url" value={googleReviewUrl} onChange={(event) => setGoogleReviewUrl(event.target.value)} placeholder="https://g.page/r/.../review" />
          {googleMessage && <p>{googleMessage}</p>}
          <button className="tf-primary">Salvar link</button>
        </form>
        <form className="tf-password-settings" onSubmit={changePassword}>
          <header><KeyRound/><span><b>Alterar senha de acesso</b><small>Atualiza a senha usada nesta tela de entrada.</small></span></header>
          <div><label>Senha atual<input type="password" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)} required/></label><label>Nova senha<input type="password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} minLength={8} required/></label></div>
          {passwordMessage&&<p>{passwordMessage}</p>}<button className="tf-primary">Alterar senha</button>
        </form>
        <div className="tf-settings-row">
          <span>
            <b>Abrir links em nova aba</b>
            <small>Mantém o Gestão TF aberto</small>
          </span>
          <button
            type="button"
            className={`tf-switch${newTab ? " active" : ""}`}
            role="switch"
            aria-checked={newTab}
            aria-label="Abrir links em nova aba"
            onClick={changeNewTab}
          >
            <i />
          </button>
        </div>
        <form className="tf-whatsapp-settings" onSubmit={saveWhatsapp}>
          <header>
            <span className="tf-wa-mark">◉</span>
            <div>
              <small>INTEGRAÇÃO OFICIAL</small>
              <h3>Gestor TF no WhatsApp</h3>
              <p>Comandos de texto e voz conectados ao mesmo painel de Atendimento.</p>
            </div>
          </header>
          <div className="tf-wa-status">
            <span className={wa?.services?.whatsapp ? "ready" : "pending"}>
              {wa?.services?.whatsapp ? "WhatsApp conectado" : "Credenciais da Meta pendentes"}
            </span>
            <span className={wa?.services?.ai ? "ready" : "pending"}>
              {wa?.services?.ai ? "Voz e IA ativas" : "Chave da IA pendente"}
            </span>
          </div>
          <label>
            Seu WhatsApp administrador
            <input
              inputMode="tel"
              value={adminPhone}
              onChange={(e) => setAdminPhone(e.target.value)}
              placeholder="5588999999999"
              required
            />
            <small>Use DDI + DDD + número. Somente ele poderá alterar o CRM.</small>
          </label>
          <label>
            ID do número na Meta
            <input
              inputMode="numeric"
              value={phoneNumberId}
              onChange={(e) => setPhoneNumberId(e.target.value)}
              placeholder="Phone Number ID"
              required
            />
          </label>
          <label>
            Número exibido no WhatsApp
            <input
              inputMode="tel"
              value={displayPhone}
              onChange={(e) => setDisplayPhone(e.target.value)}
              placeholder="(88) 99999-9999"
            />
          </label>
          {wa?.webhookUrl && (
            <div className="tf-webhook-box">
              <small>ENDEREÇO DO WEBHOOK</small>
              <code>{wa.webhookUrl}</code>
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(wa.webhookUrl)}
              >
                Copiar
              </button>
            </div>
          )}
          {waMessage && <p className="tf-wa-message">{waMessage}</p>}
          <button className="tf-primary" disabled={waBusy}>
            {waBusy ? "Salvando…" : "Salvar integração"}
          </button>
        </form>
        <button
          type="button"
          className="tf-primary tf-settings-done"
          onPointerUp={dismiss}
          onClick={dismiss}
        >
          Concluir
        </button>
      </section>
    </div>
  );
  return createPortal(content, document.body);
}
function ClientSheet({client,operations,close,onDataChanged,onOperationUpdated,onOperationDeleted,onClientDeleted}:{
  client:Client;
  operations:Operation[];
  close:()=>void;
  onDataChanged:()=>void;
  onOperationUpdated:(operation:Operation)=>void;
  onOperationDeleted:(operationId:number)=>void;
  onClientDeleted:(clientId:number)=>void;
}) {
  const co = operations.filter((o) => o.clientId === client.id),
    sum = co.reduce((s, o) => s + o.value, 0);
  const [clientForm,setClientForm]=useState<Record<string,string>|null>(null),[operationForm,setOperationForm]=useState<{operation:Operation;details:Record<string,string>}|null>(null),[saving,setSaving]=useState(false);
  const [closedHistory,setClosedHistory]=useState<{id:number;description:string;createdAt:number}[]>([]);
  const [historyError,setHistoryError]=useState(false);
  useEffect(()=>{const controller=new AbortController();setClosedHistory([]);setHistoryError(false);if(client.dbId)void fetch(`/api/deals/history?clientId=${client.dbId}`,{signal:controller.signal}).then(async response=>{if(!response.ok)throw new Error('Histórico indisponível');return response.json()}).then(data=>setClosedHistory(data.history||[])).catch(()=>{if(!controller.signal.aborted)setHistoryError(true)});return()=>controller.abort();},[client.dbId]);
  const saveClient=async(event:React.FormEvent)=>{event.preventDefault();if(!client.dbId||!clientForm)return;setSaving(true);const response=await fetch('/api/records',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({entity:'client',id:client.dbId,details:{...clientForm,birthDate:dateToIso(clientForm.birthDate),phone:maskPhone(clientForm.phone)}})}),data=await response.json();setSaving(false);if(response.ok){setClientForm(null);close();onDataChanged();}else alert(data.error||'Não foi possível salvar o cliente.');};
  const saveOperation=async(event:React.FormEvent)=>{event.preventDefault();if(!operationForm?.operation.dbId)return;setSaving(true);const d=operationForm.details,total=parseMoneyBr(d.value)||(/consórcio/i.test(d.product||'')?parseMoneyBr(d.quotaUnitValue)*Math.max(1,Number(d.quotaQuantity||1)):0),response=await fetch('/api/records',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({entity:'operation',id:operationForm.operation.dbId,details:{...d,commissionAmount:moneyToStorage(d.commissionAmount),value:total,installment:parseMoneyBr(d.installment),adhesionFee:parseMoneyBr(d.adhesionFee),advisoryFee:parseMoneyBr(d.advisoryFee),bonus:parseMoneyBr(d.bonus),quotaUnitValue:parseMoneyBr(d.quotaUnitValue),fipeValue:parseMoneyBr(d.fipeValue),operationDate:dateToIso(d.operationDate),paidAt:dateToIso(d.paidAt),birthDate:dateToIso(d.birthDate),phone:maskPhone(d.phone),vehicleValue:parseMoneyBr(d.vehicleValue),financedValue:parseMoneyBr(d.financedValue),desiredCredit:parseMoneyBr(d.desiredCredit),downPayment:parseMoneyBr(d.downPayment)}})}),data=await response.json();setSaving(false);if(response.ok&&data.operation){onOperationUpdated(data.operation);setOperationForm(null);onDataChanged();}else alert(data.error||'Não foi possível salvar a operação.');};
  const deleteRecord=async(entity:'client'|'operation',id:number)=>{if(!confirm(entity==='client'?'Excluir este cliente definitivamente? Todos os atendimentos, operações, comissões, notas e documentos vinculados também serão removidos.':'Excluir esta operação dos resultados? Ela será retirada da ficha, dos relatórios e das comissões; o cliente e o histórico serão preservados.'))return;const response=await fetch(`/api/records?entity=${entity}&id=${id}`,{method:'DELETE'}),data=await response.json();if(!response.ok){alert(data.error||'Não foi possível excluir.');return}if(entity==='operation'){onOperationDeleted(id);setOperationForm(null);}else{onClientDeleted(id);close();}onDataChanged();};
  const openOperation=(operation:Operation)=>setOperationForm({operation,details:{name:operation.clientName||client.name,document:operation.clientCpf||operation.clientBenefit||client.cpf||client.benefit,birthDate:operation.clientBirthDate?formatDateBr(operation.clientBirthDate):client.birth&&!client.birth.startsWith("1900-")?formatDateBr(client.birth):"",phone:operation.clientPhone||client.phone,promoter:operation.promoter,contractNumber:operation.contractNumber,groupQuota:operation.groupQuota,observations:operation.observations,vehiclePlate:operation.vehiclePlate,vehicleName:operation.vehicleName,vehicleModel:operation.vehicleModel,vehicleYear:String(operation.vehicleYear||""),vehicleValue:formatMoneyInput(operation.vehicleValue),financedValue:formatMoneyInput(operation.financedValue),desiredCredit:formatMoneyInput(operation.desiredCredit),downPayment:formatMoneyInput(operation.downPayment),bank:operation.bank,agreement:operation.agreement||agreementForProduct(operation.product),contractType:operation.contractType||operation.product,product:operation.product,operationType:operation.operationType||'',installment:formatMoneyInput(operation.installment),value:formatMoneyInput(operation.value),quotaQuantity:String(operation.quotaQuantity||1),quotaUnitValue:formatMoneyInput(operation.quotaUnitValue||operation.value),fipeValue:formatMoneyInput(operation.fipeValue),term:String(operation.term||''),dueDay:operation.dueDay||'',status:/finalizado|pago|conclu/i.test(operation.status)?'Finalizado':operation.status,producer:operation.producer,productionIndicator:operation.productionIndicator||'',origin:operation.origin||'TF',operationDate:operation.date,paidAt:operation.paidDate||'',adhesionFee:formatMoneyInput(operation.adhesionFee),advisoryFee:formatMoneyInput(operation.advisoryFee),bonus:formatMoneyInput(operation.bonus),commissionAmount:formatMoneyInput(operation.commissionAmount),commissionRate:String(operation.commissionRate||''),commissionInstallments:String(operation.commissionInstallments||1),commissionPaid:operation.commissionPaid?'Sim':'Não',revenueDueDate:operation.revenueDueDate||'',postSale:operation.postSale||'',postSaleNotes:operation.postSaleNotes||''}});
  return (
    <div className="tf-sheet-back" onMouseDown={close}>
      <aside id="tf-client-sheet" className="tf-sheet" onMouseDown={(e) => e.stopPropagation()}>
        <header>
          <div>
            <small>FICHA ÚNICA DO CLIENTE</small>
            <h2>{client.name}</h2>
            <span>Relacionamento completo com a TF</span>
          </div>
          <div className="tf-client-sheet-actions">{client.dbId&&<><button onClick={()=>setClientForm({name:client.name,document:client.cpf||client.benefit||'',birthDate:formatDateBr(client.birth),phone:formatPhone(client.phone)})}>Editar cliente</button><button className="danger" onClick={()=>deleteRecord('client',client.dbId!)}>Excluir cliente</button></>}<button className="tf-sheet-close" aria-label="Fechar ficha" onClick={close}>×</button></div>
        </header>
        <section className="tf-identity">
          {[
            ["CPF", formatCpf(client.cpf)],
            ["Nº DO BENEFÍCIO", client.benefit&&client.benefit!=="—"?client.benefit:"Não informado"],
            ["NASCIMENTO", client.birth&&!client.birth.startsWith("1900-")?fmt(client.birth):"Não informado"],
            ["TELEFONE", client.phone&&client.phone!=="Não informado"?formatPhone(client.phone):"Não informado"],
          ].map((x) => (
            <div key={x[0]}>
              <small>{x[0]}</small>
              <b>{x[1]}</b>
            </div>
          ))}
        </section>
        <section className="tf-summary">
          <article>
            <small>OPERAÇÕES</small>
            <strong>{co.length}</strong>
          </article>
          <article>
            <small>VALOR HISTÓRICO</small>
            <strong>{brl(sum)}</strong>
          </article>
          <article>
            <small>BANCOS</small>
            <strong>{new Set(co.map((o) => o.bank)).size}</strong>
          </article>
        </section>
        {client.dbId&&!clientForm&&!operationForm&&<ClientDocuments clientId={client.dbId}/>}
        {closedHistory.length>0&&<section className="tf-history-list"><h3>Atendimentos encerrados</h3>{closedHistory.map(entry=><article key={entry.id}><i><History/></i><div><small>{new Date(entry.createdAt).toLocaleString('pt-BR')}</small><p>{entry.description}</p></div></article>)}</section>}
        {historyError&&<p role="status">Não foi possível carregar os atendimentos encerrados. Reabra a ficha para tentar novamente.</p>}
        <div className="tf-timeline-title">
          <div>
            <small>RELACIONAMENTO TF</small>
            <h3>Histórico completo de operações</h3>
          </div>
          <button>＋ Operação</button>
        </div>
        <div id="tf-client-operations" className="tf-timeline tf-client-operations">
          {co.map((o) => (
            <article key={o.id} className="tf-operation-card">
              <div>
                <header className="tf-operation-card-head">
                  <span>
                    <b>{o.product}</b>
                    <small>{o.operationType||"Operação cadastrada"}</small>
                  </span>
                  <span className="tf-operation-card-state"><time>{o.date&&!o.date.startsWith("1900-")?fmt(o.date):"Data não informada"}</time><em className={`tf-op-status ${operationStatusTone(o.status)}`}>{/finalizado|pago|conclu/i.test(o.status||"")?"Finalizado":o.status||"Sem situação"}</em></span>
                </header>
                <dl>
                  <div>
                    <dt>Banco / instituição</dt>
                    <dd>{o.bank?<OperationBank value={o.bank}/>:"Não informado"}</dd>
                  </div>
                  <div><dt>Convênio</dt><dd>{o.agreement||"Não informado"}</dd></div><div><dt>Tipo de contrato</dt><dd>{o.contractType||"Não informado"}</dd></div>
                  <div>
                    <dt>Valor da operação</dt>
                    <dd>{o.value>0?brl(o.value):"Não informado"}</dd>
                  </div>
                  {/consórcio/i.test(o.product)&&<div><dt>Cotas do consórcio</dt><dd>{o.quotaQuantity?`${o.quotaQuantity} × ${brl(o.quotaUnitValue||o.value/o.quotaQuantity)}`:"Não informado"}</dd></div>}
                  {/proteção auto/i.test(o.product)&&<div><dt>Valor FIPE</dt><dd>{o.fipeValue?brl(o.fipeValue):"Não informado"}</dd></div>}
                  <div>
                    <dt>Parcela</dt>
                    <dd>{o.installment>0?brl(o.installment):"Não informada"}{o.dueDay?` · vence dia ${o.dueDay}`:""}</dd>
                  </div>
                  <div>
                    <dt>Prazo</dt>
                    <dd>{o.term>0?`${o.term} meses`:"Não informado"}</dd>
                  </div>
                  <div>
                    <dt>Produção</dt>
                    <dd>{[o.producer,o.origin].filter((value,index,list)=>value&&list.indexOf(value)===index).join(" · ")||"Não informada"}</dd>
                  </div>
                  <div>
                    <dt>Comissão</dt>
                    <dd className="tf-money-value">{o.commission>0?`${brl(o.commission)} · ${o.commissionPaid?"Paga":"A receber"}`:"Não informada"}</dd>
                  </div>
                  <div>
                    <dt>Situação do contrato</dt>
                    <dd>{/finalizado|pago|conclu/i.test(o.status)?"Finalizado":o.status||"Não informada"}</dd>
                  </div>
                </dl>
                {o.dbId&&<div className="tf-operation-actions"><button onClick={()=>openOperation(o)}>Editar informações</button><button className="danger" onClick={()=>deleteRecord('operation',o.dbId!)}>Excluir operação</button></div>}
              </div>
            </article>
          ))}
        </div>
      </aside>
      {clientForm&&<div className="tf-modal-back" onMouseDown={event=>event.stopPropagation()}><form className="tf-modal" onSubmit={saveClient}><button type="button" className="tf-modal-close" onClick={()=>setClientForm(null)}>×</button><small>EDITAR CLIENTE</small><h2>Dados cadastrais</h2><label>Nome completo<input required value={clientForm.name} onChange={event=>setClientForm({...clientForm,name:event.target.value.toLocaleUpperCase("pt-BR")})}/></label><label>CPF ou benefício<input required value={clientForm.document} onChange={event=>setClientForm({...clientForm,document:event.target.value})}/></label><label>Data de nascimento<input value={clientForm.birthDate} onChange={event=>setClientForm({...clientForm,birthDate:maskDate(event.target.value)})} placeholder="DD/MM/AAAA"/></label><label>Telefone<input value={clientForm.phone} onChange={event=>setClientForm({...clientForm,phone:maskPhone(event.target.value)})}/></label><button className="tf-primary" disabled={saving}>{saving?'Salvando…':'Salvar cliente'}</button></form></div>}
      {operationForm&&<div className="tf-modal-back" onMouseDown={event=>event.stopPropagation()}><form className="tf-modal tf-modal-wide tf-operation-editor" onSubmit={saveOperation}><button type="button" className="tf-modal-close" onClick={()=>setOperationForm(null)}>×</button><small>EDITAR OPERAÇÃO</small><h2>{client.name}</h2><p>Complete ou corrija qualquer informação desta produção.</p><div className="tf-form-grid">
        <label>Nome do cliente<input required value={operationForm.details.name||''} onChange={event=>setOperationForm({...operationForm,details:{...operationForm.details,name:event.target.value.toLocaleUpperCase("pt-BR")}})}/></label>
        <label>CPF ou benefício<input required value={operationForm.details.document||''} onChange={event=>setOperationForm({...operationForm,details:{...operationForm.details,document:event.target.value}})}/></label>
        <label>Data de nascimento<input value={operationForm.details.birthDate||''} onChange={event=>setOperationForm({...operationForm,details:{...operationForm.details,birthDate:maskDate(event.target.value)}})} placeholder="DD/MM/AAAA"/></label>
        <label>Telefone / WhatsApp<input inputMode="tel" value={operationForm.details.phone||''} onChange={event=>setOperationForm({...operationForm,details:{...operationForm.details,phone:maskPhone(event.target.value)}})}/></label>
        <label>Número do contrato<input value={operationForm.details.contractNumber||''} onChange={event=>setOperationForm({...operationForm,details:{...operationForm.details,contractNumber:event.target.value}})}/></label>
        <label>Promotora<input value={operationForm.details.promoter||''} onChange={event=>setOperationForm({...operationForm,details:{...operationForm.details,promoter:event.target.value}})}/></label>
<SmartChoice label="Banco / instituição" value={operationForm.details.bank||''} options={finalBankOptions} onChange={value=>setOperationForm({...operationForm,details:{...operationForm.details,bank:value}})} helper="Pesquise ou cadastre outra instituição."/><SmartChoice label="Convênio" value={operationForm.details.agreement||''} options={agreementOptions} onChange={value=>setOperationForm({...operationForm,details:{...operationForm.details,agreement:value,contractType:'',product:'',operationType:''}})} helper="Selecione ou cadastre o convênio."/><SmartChoice label="Tipo de contrato" value={operationForm.details.contractType||operationForm.details.product||''} options={contractTypeOptionsFor(operationForm.details.agreement||'')} onChange={value=>setOperationForm({...operationForm,details:{...operationForm.details,contractType:value,product:value,operationType:''}})} helper="As opções acompanham o convênio."/>{isLegalDemand(operationForm.details.product||'')?<label>Tipo de processo<input value={operationForm.details.operationType||''} onChange={event=>setOperationForm({...operationForm,details:{...operationForm.details,operationType:event.target.value}})} placeholder="Ex.: Execução extrajudicial"/></label>:<SmartChoice label="Tipo de operação" value={operationForm.details.operationType||''} options={operationOptionsFor(operationForm.details.contractType||operationForm.details.product||'')} onChange={value=>setOperationForm({...operationForm,details:{...operationForm.details,operationType:value}})} helper="As opções acompanham o tipo de contrato."/>}{[
        ['Indicador de produção','productionIndicator']
      ].map(([label,field])=><label key={field}>{label}<input value={operationForm.details[field]||''} onChange={event=>setOperationForm({...operationForm,details:{...operationForm.details,[field]:event.target.value}})}/></label>)}
      <label>Produção<select value={operationForm.details.producer||"Balcão TF"} onChange={event=>setOperationForm({...operationForm,details:{...operationForm.details,producer:event.target.value,origin:hasGgCode(event.target.value)?"GG Veículos":"TF"}})}>{[...new Set([...productionSources,operationForm.details.producer].filter(Boolean))].map(source=><option key={source}>{source}</option>)}</select></label>
      <SmartChoice label="Parceiro / origem" value={operationForm.details.origin||'TF'} options={["TF","GG Veículos"]} onChange={value=>setOperationForm({...operationForm,details:{...operationForm.details,origin:value}})} helper="TF e GG Veículos já estão cadastrados; para outro parceiro, digite o novo nome."/>
      <label>Dia do vencimento<input inputMode="numeric" maxLength={2} value={operationForm.details.dueDay||''} onChange={event=>setOperationForm({...operationForm,details:{...operationForm.details,dueDay:event.target.value.replace(/\D/g,'').slice(0,2)}})} placeholder="Ex.: 10"/></label>
      <label>Data do cadastro<input type="date" value={operationForm.details.operationDate||''} onChange={event=>setOperationForm({...operationForm,details:{...operationForm.details,operationDate:event.target.value}})}/></label><label>Parcela<CurrencyInput required={/proteção auto/i.test(operationForm.details.product||'')} value={operationForm.details.installment||''} onChange={nextValue=>setOperationForm({...operationForm,details:{...operationForm.details,installment:nextValue}})}/></label>{/consórcio/i.test(operationForm.details.product||'')?<><label>Quantidade de cotas<input type="number" min="1" value={operationForm.details.quotaQuantity||'1'} onChange={event=>setOperationForm({...operationForm,details:{...operationForm.details,quotaQuantity:event.target.value}})}/></label><label>Valor por cota<CurrencyInput value={operationForm.details.quotaUnitValue||''} onChange={nextValue=>setOperationForm({...operationForm,details:{...operationForm.details,quotaUnitValue:nextValue}})}/><output>Valor total: {brl(parseMoneyBr(operationForm.details.quotaUnitValue)*Math.max(1,Number(operationForm.details.quotaQuantity||1)))}</output></label></>:/proteção auto/i.test(operationForm.details.product||'')?<label>Valor FIPE<CurrencyInput value={operationForm.details.fipeValue||''} onChange={nextValue=>setOperationForm({...operationForm,details:{...operationForm.details,fipeValue:nextValue}})}/><output>Produção do mês: {brl(parseMoneyBr(operationForm.details.installment))}</output></label>:isLegalDemand(operationForm.details.product||'')?null:<label>Valor pago / liberado<CurrencyInput required value={operationForm.details.value||''} onChange={nextValue=>setOperationForm({...operationForm,details:{...operationForm.details,value:nextValue}})}/></label>}<label>Prazo<input type="number" value={operationForm.details.term||''} onChange={event=>setOperationForm({...operationForm,details:{...operationForm.details,term:event.target.value}})}/></label><label>Situação do contrato<select value={operationForm.details.status||'Finalizado'} onChange={event=>setOperationForm({...operationForm,details:{...operationForm.details,status:event.target.value}})}><option>Concluído</option><option>Finalizado</option><option>Pendência</option></select></label><label>Data da conclusão<input type="date" value={operationForm.details.paidAt||''} onChange={event=>setOperationForm({...operationForm,details:{...operationForm.details,paidAt:event.target.value}})}/></label><label>Taxa de adesão<CurrencyInput value={operationForm.details.adhesionFee||''} onChange={nextValue=>setOperationForm({...operationForm,details:{...operationForm.details,adhesionFee:nextValue}})}/></label><label>Taxa de assessoria<CurrencyInput value={operationForm.details.advisoryFee||''} onChange={value=>setOperationForm({...operationForm,details:{...operationForm.details,advisoryFee:value}})}/></label><label>Comissão por valor (R$)<CurrencyInput value={operationForm.details.commissionAmount||''} onChange={value=>setOperationForm({...operationForm,details:{...operationForm.details,commissionAmount:value}})}/><output>Valor líquido; substitui o percentual. Apague para voltar ao percentual.</output></label><label>Comissão (%)<input disabled={Boolean(operationForm.details.commissionAmount)} inputMode="decimal" value={operationForm.details.commissionRate||''} onChange={event=>setOperationForm({...operationForm,details:{...operationForm.details,commissionRate:event.target.value.replace(/[^\d,.]/g,'')}})}/><output>Comissão considerada: {brl(operationForm.details.commissionAmount ? parseMoneyBr(operationForm.details.commissionAmount) : (/consórcio/i.test(operationForm.details.product||'')?parseMoneyBr(operationForm.details.quotaUnitValue)*Math.max(1,Number(operationForm.details.quotaQuantity||1)):/proteção auto/i.test(operationForm.details.product||'')?parseMoneyBr(operationForm.details.installment):parseMoneyBr(operationForm.details.value))*(Number(String(operationForm.details.commissionRate||'0').replace(',','.'))/100))}</output></label>{/consórcio/i.test(operationForm.details.product||'')&&<label>Parcelas da comissão<input type="number" min="1" max="120" value={operationForm.details.commissionInstallments||'1'} onChange={event=>setOperationForm({...operationForm,details:{...operationForm.details,commissionInstallments:event.target.value}})}/></label>}<label>Comissão / adesão / assessoria recebidas?<select value={operationForm.details.commissionPaid||'Não'} onChange={event=>setOperationForm({...operationForm,details:{...operationForm.details,commissionPaid:event.target.value}})}><option>Não</option><option>Sim</option></select></label><label>{operationForm.details.commissionPaid==='Sim'?'Data do recebimento':'Vencimento da receita'}<input required={Boolean(operationForm.details.commissionAmount||operationForm.details.commissionRate||operationForm.details.adhesionFee||operationForm.details.advisoryFee)} type="date" value={operationForm.details.revenueDueDate||''} onChange={event=>setOperationForm({...operationForm,details:{...operationForm.details,revenueDueDate:event.target.value}})}/></label><label>Bonificação<CurrencyInput value={operationForm.details.bonus||''} onChange={value=>setOperationForm({...operationForm,details:{...operationForm.details,bonus:value}})}/></label>
      <label className="tf-form-full">Observações da operação<textarea value={operationForm.details.observations||''} onChange={event=>setOperationForm({...operationForm,details:{...operationForm.details,observations:event.target.value}})}/></label>
      <label>Grupo / cota<input value={operationForm.details.groupQuota||''} onChange={event=>setOperationForm({...operationForm,details:{...operationForm.details,groupQuota:event.target.value}})}/></label>
      {(/financiamento|garantia|proteção auto/i.test(operationForm.details.product||''))&&<>
        <label>Placa do veículo<input value={operationForm.details.vehiclePlate||''} onChange={event=>setOperationForm({...operationForm,details:{...operationForm.details,vehiclePlate:event.target.value}})}/></label>
        <label>Veículo<input value={operationForm.details.vehicleName||''} onChange={event=>setOperationForm({...operationForm,details:{...operationForm.details,vehicleName:event.target.value}})}/></label>
        <label>Modelo<input value={operationForm.details.vehicleModel||''} onChange={event=>setOperationForm({...operationForm,details:{...operationForm.details,vehicleModel:event.target.value}})}/></label>
        <label>Ano<input inputMode="numeric" value={operationForm.details.vehicleYear||''} onChange={event=>setOperationForm({...operationForm,details:{...operationForm.details,vehicleYear:event.target.value}})}/></label>
        <label>Valor do veículo<CurrencyInput value={operationForm.details.vehicleValue||''} onChange={value=>setOperationForm({...operationForm,details:{...operationForm.details,vehicleValue:value}})}/></label>
        <label>Valor financiado<CurrencyInput value={operationForm.details.financedValue||''} onChange={value=>setOperationForm({...operationForm,details:{...operationForm.details,financedValue:value}})}/></label>
        <label>Entrada<CurrencyInput value={operationForm.details.downPayment||''} onChange={value=>setOperationForm({...operationForm,details:{...operationForm.details,downPayment:value}})}/></label>
      </>}
      <label>Crédito desejado<CurrencyInput value={operationForm.details.desiredCredit||''} onChange={value=>setOperationForm({...operationForm,details:{...operationForm.details,desiredCredit:value}})}/></label>
      <label>Pós-venda<select value={operationForm.details.postSale||''} onChange={event=>setOperationForm({...operationForm,details:{...operationForm.details,postSale:event.target.value}})}><option value="">Não informado</option><option>Pendente</option><option>Agendado</option><option>Concluído</option><option>Não se aplica</option></select></label><label className="tf-form-full">Observações<textarea value={operationForm.details.postSaleNotes||''} onChange={event=>setOperationForm({...operationForm,details:{...operationForm.details,postSaleNotes:event.target.value}})}/></label></div><button className="tf-primary" disabled={saving}>{saving?'Salvando…':'Salvar alterações'}</button></form></div>}
    </div>
  );
}

type ClientDocument = {
  id: number;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  documentType: string;
  createdAt: number;
};
function ClientDocuments({ clientId }: { clientId: number }) {
  const [docs, setDocs] = useState<ClientDocument[]>([]),
    [busy, setBusy] = useState(false),
    [type, setType] = useState("identidade");
  useEffect(() => {
    fetch(`/api/client-documents?clientId=${clientId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((x) => x?.documents && setDocs(x.documents))
      .catch(() => {});
  }, [clientId]);
  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    const f = new FormData();
    f.append("clientId", String(clientId));
    f.append("documentType", type);
    f.append("file", file);
    const r = await fetch("/api/client-documents", { method: "POST", body: f });
    const x = await r.json();
    if (r.ok && x.document) setDocs((d) => [x.document, ...d]);
    else alert(x.error || "Não foi possível anexar o documento.");
    setBusy(false);
    e.target.value = "";
  };
  return (
    <section className="tf-documents">
      <header>
        <div>
          <small>DOCUMENTAÇÃO DO CLIENTE</small>
          <h3>
            <FileText /> Documentos anexados
          </h3>
        </div>
        <label className="tf-upload-button">
          <FileUp /> {busy ? "Enviando…" : "Anexar documento"}
          <input
            type="file"
            accept="image/*,.pdf"
            onChange={upload}
            disabled={busy}
          />
        </label>
      </header>
      <div className="tf-doc-upload-row">
        <select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="cnh">CNH</option>
          <option value="comprovante">Comprovante</option>
          <option value="contrato">Contrato</option>
          <option value="cpf">CPF</option>
          <option value="outro">Outro documento</option>
          <option value="identidade">RG / Identidade</option>
        </select>
        <span>PDF, JPG ou PNG · até 4 MB</span>
      </div>
      {docs.length ? (
        <ul>
          {docs.map((d) => (
            <li key={d.id}>
              <FileText />
              <span>
                <a href={`/api/client-documents?id=${d.id}`} target="_blank" rel="noreferrer"><b>{d.fileName}</b></a>
                <small>
                  {d.documentType} · {Math.ceil(d.sizeBytes / 1024)} KB
                </small>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="tf-doc-empty">Nenhum documento anexado ainda.</p>
      )}
    </section>
  );
}

function QuickDocumentUpload() {
  const [open, setOpen] = useState(false),
    [name, setName] = useState(""),
    [cpf, setCpf] = useState(""),
    [birthDate, setBirthDate] = useState(""),
    [product, setProduct] = useState("Financiamento"),
    [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const r = await fetch("/api/deals", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, cpf: cpfKey(cpf), birthDate: dateToIso(birthDate), product }),
    });
    const x = await r.json();
    setBusy(false);
    if (r.ok) {
      setOpen(false);
      setName("");
      setCpf("");
      setBirthDate("");
      alert("Documento lido. Atendimento iniciado na primeira etapa.");
    } else alert(x.error || "Confira os dados extraídos.");
  };
  return (
    <>
      {
        <button
          type="button"
          className="tf-upload-kanban"
          onClick={() => setOpen(true)}
        >
          <FileUp /> Upload de documento <small>CNH ou identidade</small>
        </button>
      }
      {open && (
        <div className="tf-modal-back">
          <form className="tf-modal" onSubmit={submit}>
            <button
              type="button"
              className="tf-modal-close"
              onClick={() => setOpen(false)}
            >
              ×
            </button>
            <small>INÍCIO RÁPIDO · DOCUMENTO</small>
            <h2>Upload de documento</h2>
            <p>
              Envie a CNH ou identidade e confirme somente os dados necessários
              para iniciar o atendimento.
            </p>
            <label>
              Documento
              <input type="file" accept="image/*,.pdf" required />
            </label>
            <label>
              Primeiro e segundo nome
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="Nome do cliente"
              />
            </label>
            <label>
              CPF
              <input
                value={cpf}
                onChange={(e) => setCpf(maskCpf(e.target.value))}
                inputMode="numeric"
                maxLength={14}
                required
                placeholder="000.000.000-00"
              />
            </label>
            <label>
              Data de nascimento
              <input
                inputMode="numeric"
                maxLength={10}
                value={birthDate}
                onChange={(e) => setBirthDate(maskDate(e.target.value))}
                placeholder="DD/MM/AAAA"
                required
              />
            </label>
            <label>
              Produto
              <select
                value={product}
                onChange={(e) => setProduct(e.target.value)}
              >
                {productOptions.map((option)=><option key={option} value={option}>{productLabel(option)}</option>)}
              </select>
            </label>
            <button className="tf-primary" disabled={busy}>
              {busy ? "Iniciando…" : "Confirmar e iniciar atendimento"}
            </button>
          </form>
        </div>
      )}
    </>
  );
}

function QuickDocumentUploadInStage({open,onClose}:{open:boolean;onClose:()=>void}) {
  const [name, setName] = useState(""),
    [cpf, setCpf] = useState(""),
    [birthDate, setBirthDate] = useState(""),
    [product, setProduct] = useState("Financiamento"),
    [file, setFile] = useState<File | null>(null),
    [reading, setReading] = useState(false),
    [readMessage, setReadMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const readDocument = async (selected:File|null) => {
    setFile(selected);setReadMessage("");
    if(!selected)return;
    setReading(true);
    const f=new FormData();f.append("file",selected);
    try{
      const r=await fetch("/api/documents/extract",{method:"POST",body:f}),x=await r.json();
      if(r.ok&&x.fields){
        setName(x.fields.name||"");setCpf(maskCpf(x.fields.cpf||""));setBirthDate(x.fields.birthDate||"");
        setReadMessage(x.fields.name&&x.fields.cpf&&x.fields.birthDate?"Dados identificados. Confira antes de continuar.":"Leitura parcial. Complete os campos que faltam.");
      }else setReadMessage(x.error||"Não foi possível ler o documento.");
    }catch{setReadMessage("Falha na leitura. Tente novamente.")}
    setReading(false);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  useEffect(()=>{if(open){setName("");setCpf("");setBirthDate("");setProduct("Financiamento");setFile(null);setReadMessage("")}},[open]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const r = await fetch("/api/deals", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, cpf: cpfKey(cpf), birthDate: dateToIso(birthDate), product }),
    });
    const x = await r.json();
    if (r.ok && x.deal && file) {
      const f = new FormData();
      f.append("dealId", String(x.deal.id));
      f.append("documentType", "identidade");
      f.append("file", file);
      await fetch("/api/deal-documents", { method: "POST", body: f });
    }
    setBusy(false);
    if (r.ok) {
      onClose();
      window.location.reload();
    } else alert(x.error || "Confira os dados extraídos.");
  };
  return open ? (
        <div className="tf-modal-back">
          <form className="tf-modal" onSubmit={submit}>
            <button
              type="button"
              className="tf-modal-close"
              onClick={onClose}
            >
              ×
            </button>
            <small>INÍCIO RÁPIDO · DOCUMENTO</small>
            <h2>Upload de CNH ou identidade</h2>
            <p>
              Envie o documento e confirme os quatro dados usados para iniciar o
              atendimento.
            </p>
            <label>
              CNH ou identidade
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => readDocument(e.target.files?.[0] || null)}
                required
              />
            </label>
            {reading && <div className="tf-reading-document"><ScanText /> Lendo nome, CPF e nascimento…</div>}
            {!reading&&readMessage&&<div className="tf-reading-result">{readMessage}</div>}
            <label>
              Primeiro e segundo nome
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </label>
            <label>
              CPF
              <input
                value={cpf}
                onChange={(e) => setCpf(maskCpf(e.target.value))}
                inputMode="numeric"
                maxLength={14}
                placeholder="000.000.000-00"
              />
            </label>
            <label>
              Data de nascimento
              <input
                inputMode="numeric"
                maxLength={10}
                value={birthDate}
                onChange={(e) => setBirthDate(maskDate(e.target.value))}
                placeholder="DD/MM/AAAA"
              />
            </label>
            <label>
              Produto
              <select
                value={product}
                onChange={(e) => setProduct(e.target.value)}
              >
                {productOptions.map((option)=><option key={option} value={option}>{productLabel(option)}</option>)}
              </select>
            </label>
            <button className="tf-primary" disabled={busy||reading}>
              {busy ? "Salvando…" : "Confirmar e iniciar atendimento"}
            </button>
          </form>
        </div>
  ) : null;
}

function DealDocuments({deal,close}:{deal:Deal;close:()=>void}){
  const [docs,setDocs]=useState<ClientDocument[]>([]),[busy,setBusy]=useState(false),[type,setType]=useState("identidade");
  const load=()=>fetch(`/api/deal-documents?dealId=${deal.id}`).then(r=>r.ok?r.json():null).then(x=>x?.documents&&setDocs(x.documents)).catch(()=>{});
  useEffect(()=>{load()},[deal.id]);
  const upload=async(e:React.ChangeEvent<HTMLInputElement>)=>{const file=e.target.files?.[0];if(!file)return;setBusy(true);const f=new FormData();f.append("dealId",String(deal.id));f.append("documentType",type);f.append("file",file);const r=await fetch("/api/deal-documents",{method:"POST",body:f}),x=await r.json();if(r.ok&&x.document)setDocs(d=>[x.document,...d]);else alert(x.error||"Não foi possível anexar o documento.");setBusy(false);e.target.value=""};
  return <div className="tf-modal-back" onMouseDown={close}><section className="tf-modal tf-deal-doc-modal" onMouseDown={e=>e.stopPropagation()}>
    <button type="button" className="tf-modal-close" onClick={close}>×</button>
    <small>DOCUMENTOS DO ATENDIMENTO</small><h2>{deal.name}</h2><p>Os arquivos ficam no histórico deste atendimento e também na ficha do cliente.</p>
    <div className="tf-doc-upload-row"><select value={type} onChange={e=>setType(e.target.value)}><option value="identidade">RG / Identidade</option><option value="cnh">CNH</option><option value="cpf">CPF</option><option value="comprovante">Comprovante</option><option value="contrato">Contrato</option><option value="outro">Outro documento</option></select><label className="tf-upload-button"><FileUp /> {busy?"Enviando…":"Anexar arquivo"}<input type="file" accept="image/*,.pdf" onChange={upload} disabled={busy}/></label></div>
    {docs.length?<ul className="tf-deal-doc-list">{docs.map(d=><li key={d.id}><FileText/><span><a href={`/api/deal-documents?id=${d.id}`} target="_blank" rel="noreferrer"><b>{d.fileName}</b></a><small>{d.documentType} · {Math.ceil(d.sizeBytes/1024)} KB</small></span></li>)}</ul>:<p className="tf-doc-empty">Nenhum documento anexado neste atendimento.</p>}
  </section></div>
}

