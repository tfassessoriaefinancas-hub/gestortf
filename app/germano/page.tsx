'use client';
import { formatMoney as brl } from '../../lib/money';
import { partnerSettlementFinance } from '../../lib/operation-finance';
import { CRM_CHANGED } from '../../lib/crm-events';
import { startActiveRefresh } from '../../lib/active-refresh';

import { Fragment, useEffect, useMemo, useState } from 'react';
import PartnerPrintReport from './print-report';
import ProductionChart from './production-chart';
import './germano-clean.css';
import { printPartnerPdf } from '../../lib/print-partner-pdf';
import { bankInfo, normBank } from '../../lib/banks';

type Operation={id:number;clientName:string;cpf:string;bank:string;vehicleName?:string;observations?:string;product:string;date:string;paidDate:string;value:number;producer:string;origin:string;gross:number;ilaRate:number;ilaValue:number;afterIla:number;invoiceRate:number;invoiceFee:number;net:number;thiagoShare:number;partnerShare:number};
type PartnerSettlement={period:string;bonus:number;bonusDescription:string;deduction:number;deductionDescription:string;consultancy?:number;consultancyDescription?:string;sharedExpense?:number;sharedExpenseDescription?:string};
type PortalData={partner:{id:number;name:string};periods:string[];operations:Operation[];settlements:PartnerSettlement[]};
type Point={x:number;y:number};


const monthName=(period:string)=>{const label=new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(`${period}-01T00:00:00Z`));return label.charAt(0).toUpperCase()+label.slice(1)};
const previousPeriod=(period:string)=>{const [year,month]=period.split('-').map(Number),date=new Date(Date.UTC(year,month-2,1));return `${date.getUTCFullYear()}-${String(date.getUTCMonth()+1).padStart(2,'0')}`};
const formatCpf=(value:string)=>value.replace(/\D/g,'').replace(/(\d{3})(\d{3})(\d{3})(\d{2})/,'$1.$2.$3-$4');
const formatDate=(value:string)=>/^\d{4}-\d{2}-\d{2}$/.test(value)?new Intl.DateTimeFormat('pt-BR',{timeZone:'UTC'}).format(new Date(`${value}T00:00:00Z`)):'—';
const sourceGroup=(row:Operation)=>/^TF$/i.test(row.producer)||/^TF Assessoria/i.test(row.origin)?'tf':'gg';
const byPaidDate=(a:Operation,b:Operation)=>(a.paidDate||a.date||'9999-12-31').localeCompare(b.paidDate||b.date||'9999-12-31')||a.date.localeCompare(b.date)||a.clientName.localeCompare(b.clientName,'pt-BR',{sensitivity:'base'});

const BANK_LOGO_CODES=new Set(["001","003","004","033","041","070","077","104","237","260","290","318","336","341","389","422","623","655","707","748","756"]);
const WHITE_LOGO_CODES=new Set(["077","237","290","318","336","341","422","707"]);
function BankName({value}:{value:string}){
  const info=bankInfo(value),same=info&&(/^\d{3}\b/.test(value.trim())||normBank(value)===normBank(info.name)),label=same&&info?info.name:value.replace(/^\d+\s*[—-]\s*/,'');
  return <span className="tf-germano-bank" title={value}>{info&&BANK_LOGO_CODES.has(info.code)?<img src={`/bank-logos/${info.code}.svg`} alt="" aria-hidden="true" width={20} height={20} className={WHITE_LOGO_CODES.has(info.code)?'on-brand':''} style={WHITE_LOGO_CODES.has(info.code)?{background:info.color}:undefined}/>:null}<span>{label||'—'}</span></span>;
}

function PartnershipBrand({compact=false}:{compact?:boolean}){
  return <div className={`tf-germano-brand${compact?' compact':''}`}>
    <img className="tf-germano-tf-logo" src="/tf-logo-no-bg.png" alt="TF Assessoria e Finanças"/>
    <img className="tf-germano-gg-brand" src="/gg-veiculos-logo.png" alt="GG Veículos"/>
  </div>;
}

export default function GermanoPortal(){
  const [data,setData]=useState<PortalData|null>(null);
  const [period,setPeriod]=useState('');
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(false);
  const [printing,setPrinting]=useState(false);
  const printReport=async()=>{
    if(printing)return;
    setPrinting(true);
    try {await printPartnerPdf();}
    catch {window.alert('Não foi possível preparar o PDF. Tente imprimir novamente.');}
    finally {setPrinting(false);}
  };
  const partnerId=typeof window==='undefined'?0:Number(new URLSearchParams(window.location.search).get('partner')||0);

  const enter=async()=>{
    setLoading(true);setError('');
    try {
      const response=await fetch('/api/germano-report',{method:'POST',cache:'no-store',headers:{'content-type':'application/json'},body:JSON.stringify({partnerId})});
      const payload=await response.json();
      if(!response.ok){setError(payload.error||'Não foi possível entrar.');return}
      setData(payload);setPeriod(payload.periods[0]||new Date().toISOString().slice(0,7));
    } catch {setError('Não foi possível carregar o relatório. Tente novamente.');}
    finally {setLoading(false);}
  };
  useEffect(()=>{void enter()},[partnerId]);
  const authenticated = Boolean(data);
  useEffect(() => {
    if (!authenticated) return;
    let disposed = false;
    let refreshing = false;
    const refresh = async () => {
      if (disposed || refreshing || document.visibilityState === 'hidden' || navigator.onLine === false) return;
      refreshing = true;
      try {
        const response = await fetch('/api/germano-report', { method: 'POST', cache: 'no-store', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ partnerId }) });
        if (response.ok) {
          const current = await response.json();
          if (!disposed) setData(current);
        }
      } catch { /* Preserve the visible report while the connection is unavailable. */ }
      finally { refreshing = false; }
    };
    const stopRefresh = startActiveRefresh(refresh);
    window.addEventListener(CRM_CHANGED, refresh);
    return () => { disposed = true; stopRefresh(); window.removeEventListener(CRM_CHANGED, refresh); };
  }, [authenticated, partnerId]);

  const report=useMemo(()=>{
    if(!data||!period)return null;
    const rows=data.operations.filter(item=>item.date.startsWith(period)),contracts=rows.filter(item=>item.id>0);
    const prior=previousPeriod(period),previous=data.operations.filter(item=>item.date.startsWith(prior)),previousContracts=previous.filter(item=>item.id>0);
    const sum=(items:Operation[],key:keyof Pick<Operation,'value'|'gross'|'ilaValue'|'afterIla'|'invoiceFee'|'net'|'thiagoShare'|'partnerShare'>)=>items.reduce((total,item)=>total+Number(item[key]),0);
    const production=sum(rows,'value'),previousProduction=sum(previous,'value'),gross=sum(rows,'gross'),ilaValue=sum(rows,'ilaValue'),afterIla=sum(rows,'afterIla'),invoiceFee=sum(rows,'invoiceFee'),baseNet=sum(rows,'net'),baseThiagoShare=sum(rows,'thiagoShare'),basePartnerShare=sum(rows,'partnerShare'),settlement=data.settlements?.find(item=>item.period===period),settlementFinance=partnerSettlementFinance(baseNet,baseThiagoShare,basePartnerShare,settlement?.bonus,settlement?.deduction,settlement?.consultancy,settlement?.sharedExpense),net=settlementFinance.creditNet,thiago=settlementFinance.thiagoShare,partnerShare=settlementFinance.partnerShare;
    const difference=production-previousProduction,variation=previousProduction?difference/previousProduction*100:production?100:0;
    const days=[1,5,10,15,20,25,31],cumulative=(items:Operation[],day:number)=>items.filter(item=>Number(item.date.slice(8,10))<=day).reduce((total,item)=>total+item.value,0),currentTrend=days.map(day=>cumulative(rows,day)),previousTrend=days.map(day=>cumulative(previous,day));
    const max=Math.max(1,...currentTrend,...previousTrend),point=(value:number,index:number)=>({x:48+index*(624/(days.length-1)),y:222-(value/max)*172}),currentPoints=currentTrend.map(point),previousPoints=previousTrend.map(point),line=(points:Point[])=>points.map((item,index)=>`${index?'L':'M'} ${item.x} ${item.y}`).join(' '),area=(points:Point[])=>`${line(points)} L ${points.at(-1)!.x} 224 L ${points[0].x} 224 Z`;
    const variationText=Math.abs(variation).toLocaleString('pt-BR',{maximumFractionDigits:1});
    const result=contracts.length===0?'SEM MOVIMENTAÇÃO':variation>=25?'CRESCIMENTO EXPRESSIVO':variation>=0?'RESULTADO POSITIVO':variation>-15?'PONTO DE ATENÇÃO':'MÊS DE RECUPERAÇÃO';
    const opening=contracts.length===0?`Germano, a GG Veículos não teve produção registrada em ${monthName(period)}.`:variation>=25?`Germano, a GG Veículos teve um crescimento expressivo de ${variationText}% em ${monthName(period)}.`:variation>=0?`Germano, a GG Veículos fechou ${monthName(period)} com resultado positivo e crescimento de ${variationText}%.`:`Germano, a GG Veículos fechou ${monthName(period)} com redução de ${variationText}% em relação a ${monthName(prior)}.`;
    const adjustmentText=settlementFinance.additional||settlementFinance.appliedDeduction?` Após ${settlementFinance.additional?`adicional de ${brl(settlementFinance.additional)}`:''}${settlementFinance.additional&&settlementFinance.appliedDeduction?' e ':''}${settlementFinance.appliedDeduction?`dedução de ${brl(settlementFinance.appliedDeduction)}`:''}, o crédito líquido ficou em ${brl(net)}.`:'';
    const sharedExpenseText=settlementFinance.sharedExpense?` Houve uma despesa dividida de ${brl(settlementFinance.sharedExpense)} (${settlement?.sharedExpenseDescription||'pagamento'}), com ${brl(settlementFinance.sharedExpensePartnerShare)} descontados da GG Veículos e ${brl(settlementFinance.sharedExpenseThiagoShare)} de Thiago.`:'';
    const consultancyText=settlementFinance.consultancy?` Inclui ${brl(settlementFinance.consultancy)} de consultoria Thiago, que entra só no repasse Thiago.`:'';
    const analysis=`${opening} ${contracts.length===1?'Foi 1 contrato':`Foram ${contracts.length} contratos`} e ${brl(production)} em produção. A comissão bruta foi de ${brl(gross)}, com ${brl(ilaValue)} de ILA e ${brl(invoiceFee)} de taxa da nota.${adjustmentText}${sharedExpenseText}${consultancyText} O repasse da GG Veículos é ${brl(partnerShare)} e o repasse Thiago é ${brl(thiago)}.`;
    return {rows,contracts,previous,previousContracts,prior,production,previousProduction,gross,ilaValue,afterIla,invoiceFee,net,thiago,partnerShare,settlement,settlementFinance,difference,variation,days,currentTrend,previousTrend,currentPoints,previousPoints,line,area,result,analysis};
  },[data,period]);

  if(!data)return <main className="tf-germano-gate"><section><small>ACESSO DO PARCEIRO</small><h1>Relatórios GG Veículos</h1><p>Parceria TF Assessoria &amp; Finanças + GG Veículos</p>{loading?<b>Carregando relatório…</b>:<><em>{error||'Entre com o usuário e a senha da GG Veículos para acessar.'}</em><a href={`/signin-with-chatgpt?return_to=${encodeURIComponent(`/germano${partnerId?`?partner=${partnerId}`:''}`)}`}>Entrar no sistema</a></>}<PartnershipBrand/></section></main>;
  if(!report)return null;

  const variationLabel=`${report.variation>=0?'+':'−'}${Math.abs(report.variation).toLocaleString('pt-BR',{maximumFractionDigits:1})}%`;
  const groupedRows=[{key:'tf',label:'TF Assessoria e Finanças',rows:report.rows.filter(row=>sourceGroup(row)==='tf').sort(byPaidDate)},{key:'gg',label:'GG Veículos',rows:report.rows.filter(row=>sourceGroup(row)==='gg').sort(byPaidDate)}];
  const exportCsv=()=>{const cells=(values:unknown[])=>values.map(value=>`"${String(value??'').replaceAll('"','""')}"`).join(';'),lines=[cells(['Origem','Cliente','CPF','Banco','Produto','Data da operação','Data do pagamento','Valor financiado','Comissão bruta','Crédito líquido','Repasse Thiago','Repasse GG Veículos'])];for(const group of groupedRows)for(const row of group.rows)lines.push(cells([group.label,row.clientName,formatCpf(row.cpf),row.bank,row.product,formatDate(row.date),formatDate(row.paidDate),brl(row.value),brl(row.gross),brl(row.net),brl(row.thiagoShare),brl(row.partnerShare)]));if(report.settlementFinance.additional)lines.push(cells(['Ajuste do parceiro','Valor adicional','','Adicional',report.settlement?.bonusDescription||'Bônus / campanha','','','','',brl(report.settlementFinance.additional),brl(report.settlementFinance.additionalThiagoShare),brl(report.settlementFinance.additionalPartnerShare)]));if(report.settlementFinance.appliedDeduction)lines.push(cells(['Ajuste Thiago','Valor deduzido','','Dedução',report.settlement?.deductionDescription||'Débito / antecipação','','','','',`- ${brl(report.settlementFinance.appliedDeduction)}`,`- ${brl(report.settlementFinance.appliedDeduction)}`,brl(0)]));if(report.settlementFinance.sharedExpense)lines.push(cells(['Despesa dividida','Valor total pago','','Despesa',report.settlement?.sharedExpenseDescription||'Pagamento dividido','','','','',`- ${brl(report.settlementFinance.sharedExpense)}`,`- ${brl(report.settlementFinance.sharedExpenseThiagoShare)}`,`- ${brl(report.settlementFinance.sharedExpensePartnerShare)}`]));if(report.settlementFinance.consultancy)lines.push(cells(['Consultoria Thiago','Valor da consultoria','','Consultoria',report.settlement?.consultancyDescription||'Consultoria Thiago','','','','','',`+ ${brl(report.settlementFinance.consultancy)}`,brl(0)]));lines.push(cells(['TOTAL DO PERÍODO','','','','','','',brl(report.production),brl(report.gross),brl(report.net),brl(report.thiago),brl(report.partnerShare)]));const blob=new Blob([`\uFEFF${lines.join('\r\n')}`],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=`relatorio-gg-veiculos-${period}.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};

  return <main className="tf-germano-portal">
    <header className="tf-germano-top"><PartnershipBrand compact/><span><small>PORTAL DO PARCEIRO · PARCERIA TF + GG</small><h1>{data.partner.name}</h1><p>Consulta completa de produção e comissões</p><a href="/?atendimento=1">Abrir meus atendimentos</a></span><label>MÊS DO RELATÓRIO<select value={period} onChange={event=>setPeriod(event.target.value)}>{data.periods.map(item=><option key={item} value={item}>{monthName(item)}</option>)}</select></label><button type="button" onClick={()=>{const partner=data.partner.id||partnerId;window.location.href=`/signout-with-chatgpt?scope=partner&return_to=${encodeURIComponent(`/germano${partner?`?partner=${partner}`:''}`)}`}}>Sair</button></header>
    <PartnerPrintReport partnerName={data.partner.name} period={monthName(period)} previousPeriod={monthName(report.prior)} report={report} groups={groupedRows} />
    <section className="tf-germano-report">
      <div className="tf-germano-report-heading"><div className="tf-germano-print-logos" aria-hidden="true"><img src="/tf-logo-no-bg.png" alt=""/><span>+</span><img src="/gg-veiculos-logo.png" alt=""/></div><span><small>RELATÓRIO DA PARCERIA TF + GG</small><h2>{data.partner.name}</h2><p>{monthName(period)} · Relatório de produção e repasses</p></span><div><button type="button" onClick={exportCsv}>Exportar dados</button><button type="button" disabled={printing} onClick={printReport}>{printing?'Preparando PDF…':'Imprimir relatório'}</button></div></div>
      <section className="tf-germano-clients"><header className="tf-germano-section-title"><span><small>01 · CLIENTES</small><h3>Clientes e operações do período</h3></span><b>{report.contracts.length} {report.contracts.length===1?'cliente':'clientes'}</b></header>
        <div className="tf-germano-metrics"><div><small>CLIENTES NO MÊS</small><strong>{report.contracts.length}</strong></div><div><small>VALOR FINANCIADO</small><strong>{brl(report.production)}</strong></div><div className="gross"><small>COMISSÃO BRUTA</small><strong>{brl(report.gross)}</strong></div></div>
        <div className="tf-germano-table tf-germano-table-new"><table><thead><tr><th>Cliente / CPF</th><th>Banco / produto</th><th>Financiado / pagamento</th><th>Comissão bruta</th><th>ILA %</th><th>Após ILA</th><th>Nota %</th><th>Crédito líquido</th><th>Repasse Thiago</th><th>Repasse GG Veículos</th><th>Veículo</th><th>Observação</th></tr></thead><tbody>{groupedRows.map(group=>{const clientCount=group.rows.filter(row=>row.id>0).length;return <Fragment key={group.key}><tr className={`tf-germano-source ${group.key}`}><th colSpan={12}>{group.label}<small>{clientCount} {clientCount===1?'cliente':'clientes'}</small></th></tr>{group.rows.map(row=><tr key={row.id}><td className="client"><b>{row.clientName}</b><small>{formatCpf(row.cpf)||'—'}</small></td><td><BankName value={row.bank}/><small>{row.product}</small></td><td className="money"><b>{brl(row.value)}</b><small>{formatDate(row.paidDate)}</small></td><td className="money"><b>{brl(row.gross)}</b></td><td className="rate"><em>{row.ilaRate.toLocaleString('pt-BR')}%</em><small>{brl(row.ilaValue)}</small></td><td className="money"><b>{brl(row.afterIla)}</b></td><td className="rate"><em>{row.invoiceRate.toLocaleString('pt-BR')}%</em><small>{brl(row.invoiceFee)}</small></td><td className="money strong"><b>{brl(row.net)}</b></td><td className="thiago-value"><b>{brl(row.thiagoShare)}</b></td><td className="partner-value"><b>{brl(row.partnerShare)}</b></td><td className="note"><span>{row.vehicleName||'—'}</span></td><td className="note"><span title={row.observations||''}>{row.observations||'—'}</span></td></tr>)}{!group.rows.length&&<tr className="tf-germano-source-empty"><td colSpan={12}>Nenhum cliente neste bloco.</td></tr>}</Fragment>})}{report.settlementFinance.additional>0&&<tr className="tf-germano-adjustment positive"><td className="client"><b>Ajuste do parceiro</b><small>Adicional</small></td><td colSpan={6} className="adj-desc"><span>{report.settlement?.bonusDescription||'Bônus / campanha'}</span></td><td className="money"><b>+ {brl(report.settlementFinance.additional)}</b></td><td className="thiago-value"><b>+ {brl(report.settlementFinance.additionalThiagoShare)}</b></td><td className="partner-value"><b>+ {brl(report.settlementFinance.additionalPartnerShare)}</b></td><td colSpan={2}></td></tr>}{report.settlementFinance.appliedDeduction>0&&<tr className="tf-germano-adjustment negative"><td className="client"><b>Ajuste Thiago</b><small>Dedução</small></td><td colSpan={6} className="adj-desc"><span>{report.settlement?.deductionDescription||'Débito / antecipação'}</span></td><td className="money"><b>− {brl(report.settlementFinance.appliedDeduction)}</b></td><td className="thiago-value"><b>− {brl(report.settlementFinance.appliedDeduction)}</b></td><td className="partner-value"><b>{brl(0)}</b></td><td colSpan={2}></td></tr>}{report.settlementFinance.sharedExpense>0&&<tr className="tf-germano-adjustment negative"><td className="client"><b>Despesa dividida</b><small>Pagamento dividido</small></td><td colSpan={6} className="adj-desc"><span>{report.settlement?.sharedExpenseDescription||'Pagamento dividido'}</span></td><td className="money"><b>− {brl(report.settlementFinance.sharedExpense)}</b></td><td className="thiago-value"><b>− {brl(report.settlementFinance.sharedExpenseThiagoShare)}</b></td><td className="partner-value"><b>− {brl(report.settlementFinance.sharedExpensePartnerShare)}</b></td><td colSpan={2}></td></tr>}{report.settlementFinance.consultancy>0&&<tr className="tf-germano-adjustment consultancy"><td className="client"><b>Consultoria Thiago</b><small>Consultoria</small></td><td colSpan={6} className="adj-desc"><span>{report.settlement?.consultancyDescription||'Consultoria Thiago'}</span></td><td className="money"><b>—</b></td><td className="thiago-value"><b>+ {brl(report.settlementFinance.consultancy)}</b></td><td className="partner-value"><b>{brl(0)}</b></td><td colSpan={2}></td></tr>}</tbody></table></div>
        <div className="tf-germano-client-totals"><span><small>CRÉDITOS FINANCIADOS</small><strong>{brl(report.production)}</strong></span><span><small>CRÉDITO LÍQUIDO TOTAL</small><strong>{brl(report.net)}</strong></span><span className="gg"><small>REPASSE GG VEÍCULOS</small><strong>{brl(report.partnerShare)}</strong></span><span className="partner"><small>REPASSE THIAGO</small><strong>{brl(report.thiago)}</strong></span></div>
      </section>
      <section className="tf-germano-comparison"><header><span><small>02 · GRÁFICO COMPARATIVO</small><h3>Produção total</h3></span><b className={report.difference>=0?'up':'down'}>{variationLabel}</b></header>
        <div className="tf-germano-months"><article><small>{monthName(report.prior)}</small><strong>{brl(report.previousProduction)}</strong><span>{report.previousContracts.length} {report.previousContracts.length===1?'contrato':'contratos'}</span></article><article className="current"><small>{monthName(period)}</small><strong>{brl(report.production)}</strong><span>{report.contracts.length} {report.contracts.length===1?'contrato':'contratos'}</span></article><aside><small>{report.difference>=0?'CRESCIMENTO':'REDUÇÃO'}</small><strong>{variationLabel}</strong><span>{report.difference>=0?'+':'−'} {brl(Math.abs(report.difference))}</span></aside></div>
        <ProductionChart period={period} prior={report.prior} currentLabel={monthName(period)} previousLabel={monthName(report.prior)} current={report.rows} previous={report.previous} currentTotal={report.production} previousTotal={report.previousProduction}/>
      </section>
      <section className="tf-germano-financial"><header className="tf-germano-section-title"><span><small>03 · FECHAMENTO</small><h3>Resumo financeiro e repasses</h3></span><b>{monthName(period)}</b></header>
        <div className="tf-gg-flow">
          <div className="tf-gg-steps">
            <div className="step"><small>Valor financiado</small><strong>{brl(report.production)}</strong><em>{report.contracts.length} {report.contracts.length===1?'contrato':'contratos'} no mês</em></div>
            <div className="step gross"><small>Comissão bruta</small><strong>{brl(report.gross)}</strong><em>{report.production?`${(report.gross/report.production*100).toLocaleString('pt-BR',{maximumFractionDigits:2})}% do financiado`:'—'}</em></div>
            <div className="step minus"><small>ILA descontado</small><strong>− {brl(report.ilaValue)}</strong><em>Após ILA: {brl(report.afterIla)}</em></div>
            <div className="step minus"><small>Taxa da nota</small><strong>− {brl(report.invoiceFee)}</strong><em>Nota fiscal</em></div>
            {report.settlementFinance.additional>0&&<div className="step plus"><small>Valor adicional</small><strong>+ {brl(report.settlementFinance.additional)}</strong><em>{report.settlement?.bonusDescription||'Bônus / campanha'}</em></div>}
            {report.settlementFinance.appliedDeduction>0&&<div className="step minus"><small>Valor deduzido</small><strong>− {brl(report.settlementFinance.appliedDeduction)}</strong><em>{report.settlement?.deductionDescription||'Débito / antecipação'}</em></div>}
            <div className="step total"><small>Crédito líquido</small><strong>{brl(report.net)}</strong><em>Valor a dividir</em></div>
          </div>
          <div className="tf-gg-split">
            <article className="gg"><img src="/gg-veiculos-logo.png" alt=""/><div><small>Repasse GG Veículos</small><strong>{brl(report.partnerShare)}</strong>{report.settlementFinance.sharedExpense>0&&<em>Já descontado {brl(report.settlementFinance.sharedExpensePartnerShare)} da despesa dividida</em>}</div></article>
            <article className="tf"><img src="/tf-logo-no-bg.png" alt=""/><div><small>Repasse Thiago</small><strong>{brl(report.thiago)}</strong>{(report.settlementFinance.consultancy>0||report.settlementFinance.sharedExpense>0)&&<em>{[report.settlementFinance.consultancy>0?`Inclui ${brl(report.settlementFinance.consultancy)} de consultoria`:'',report.settlementFinance.sharedExpense>0?`já descontado ${brl(report.settlementFinance.sharedExpenseThiagoShare)} da despesa dividida`:''].filter(Boolean).join(' · ')}</em>}</div></article>
          </div>
        </div>
        <div className="tf-germano-cards"><article><small>VALOR FINANCIADO</small><strong>{brl(report.production)}</strong></article><article className="gross"><small>COMISSÃO BRUTA</small><strong>{brl(report.gross)}</strong></article><article className="ila"><small>ILA DESCONTADO</small><strong>{brl(report.ilaValue)}</strong></article><article><small>APÓS ILA</small><strong>{brl(report.afterIla)}</strong></article><article><small>TAXA DA NOTA</small><strong>{brl(report.invoiceFee)}</strong></article>{report.settlementFinance.additional>0&&<article><small>VALOR ADICIONAL</small><strong>+ {brl(report.settlementFinance.additional)}</strong></article>}{report.settlementFinance.appliedDeduction>0&&<article className="ila"><small>VALOR DEDUZIDO</small><strong>− {brl(report.settlementFinance.appliedDeduction)}</strong></article>}<article><small>CRÉDITO LÍQUIDO</small><strong>{brl(report.net)}</strong></article>{report.settlementFinance.sharedExpense>0&&<article className="ila"><small>DESPESA DIVIDIDA</small><strong>− {brl(report.settlementFinance.sharedExpense)}</strong></article>}{report.settlementFinance.consultancy>0&&<article className="consultancy"><small>CONSULTORIA THIAGO</small><strong>+ {brl(report.settlementFinance.consultancy)}</strong></article>}<article className="gg"><small>REPASSE GG VEÍCULOS</small><strong>{brl(report.partnerShare)}</strong></article><article className="partner"><small>REPASSE THIAGO</small><strong>{brl(report.thiago)}</strong></article></div>
        <article className="tf-germano-analysis"><span className={report.variation>=0?'positive':'attention'}>{report.result}</span><div><b>Fechamento do mês</b><p>{report.analysis}</p></div></article>
      </section>
      <footer><span>Visualização somente para consulta · nenhuma alteração é permitida</span><button type="button" disabled={printing} onClick={printReport}>{printing?'Preparando PDF…':'Imprimir relatório'}</button></footer>
    </section>
  </main>;
}
