import { formatMoney as brl } from '../../lib/money';

type Finance={additional:number;appliedDeduction:number;consultancy:number;sharedExpense:number;sharedExpensePartnerShare:number;sharedExpenseThiagoShare:number};
type Props={production:number;contracts:number;gross:number;ilaValue:number;afterIla:number;invoiceFee:number;net:number;partnerShare:number;thiago:number;finance:Finance;bonusDescription?:string;deductionDescription?:string;partnerLabel?:string};

/* Caminho do dinheiro do mês + os dois repasses. Usado no portal do parceiro e no painel de Parceiros do Thiago, para os dois verem igual. */
export default function PartnerFlow({production,contracts,gross,ilaValue,afterIla,invoiceFee,net,partnerShare,thiago,finance,bonusDescription,deductionDescription,partnerLabel='GG Veículos'}:Props){
  return <div className="tf-gg-flow">
    <div className="tf-gg-steps">
      <div className="step"><small>Valor financiado</small><strong>{brl(production)}</strong><em>{contracts} {contracts===1?'contrato':'contratos'} no mês</em></div>
      <div className="step gross"><small>Comissão bruta</small><strong>{brl(gross)}</strong><em>{production?`${(gross/production*100).toLocaleString('pt-BR',{maximumFractionDigits:2})}% do financiado`:'—'}</em></div>
      <div className="step minus"><small>ILA descontado</small><strong>− {brl(ilaValue)}</strong><em>Após ILA: {brl(afterIla)}</em></div>
      <div className="step minus"><small>Taxa da nota</small><strong>− {brl(invoiceFee)}</strong><em>Nota fiscal</em></div>
      {finance.additional>0&&<div className="step plus"><small>Valor adicional</small><strong>+ {brl(finance.additional)}</strong><em>{bonusDescription||'Bônus / campanha'}</em></div>}
      {finance.appliedDeduction>0&&<div className="step minus"><small>Valor deduzido</small><strong>− {brl(finance.appliedDeduction)}</strong><em>{deductionDescription||'Débito / antecipação'}</em></div>}
      <div className="step total"><small>Crédito líquido</small><strong>{brl(net)}</strong><em>Valor a dividir</em></div>
    </div>
    <div className="tf-gg-split">
      <article className="gg"><span className="logo"><img src="/gg-veiculos-logo-384.png" srcSet="/gg-veiculos-logo-192.png 192w, /gg-veiculos-logo-384.png 384w, /gg-veiculos-logo-hd.png 1096w" sizes="110px" alt="GG Veículos" width={384} height={319} decoding="async"/></span><div><small>Repasse {partnerLabel}</small><strong>{brl(partnerShare)}</strong>{finance.sharedExpense>0&&<p><em>− {brl(finance.sharedExpensePartnerShare)} despesa dividida</em></p>}</div></article>
      <article className="tf"><span className="logo"><img src="/tf-emblem-384.png" srcSet="/tf-emblem-192.png 187w, /tf-emblem-384.png 374w, /tf-emblem.png 418w" sizes="84px" alt="TF Assessoria e Finanças" width={374} height={384} decoding="async"/></span><div><small>Repasse Thiago</small><strong>{brl(thiago)}</strong>{(finance.consultancy>0||finance.sharedExpense>0)&&<p>{finance.consultancy>0&&<em>+ {brl(finance.consultancy)} consultoria</em>}{finance.sharedExpense>0&&<em>− {brl(finance.sharedExpenseThiagoShare)} despesa dividida</em>}</p>}</div></article>
    </div>
  </div>;
}
