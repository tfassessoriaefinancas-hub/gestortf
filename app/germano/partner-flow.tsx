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
      <article className="gg"><img src="/gg-veiculos-logo.png" alt=""/><div><small>Repasse {partnerLabel}</small><strong>{brl(partnerShare)}</strong>{finance.sharedExpense>0&&<em>Já descontado {brl(finance.sharedExpensePartnerShare)} da despesa dividida</em>}</div></article>
      <article className="tf"><img src="/tf-logo-no-bg.png" alt=""/><div><small>Repasse Thiago</small><strong>{brl(thiago)}</strong>{(finance.consultancy>0||finance.sharedExpense>0)&&<em>{[finance.consultancy>0?`Inclui ${brl(finance.consultancy)} de consultoria`:'',finance.sharedExpense>0?`já descontado ${brl(finance.sharedExpenseThiagoShare)} da despesa dividida`:''].filter(Boolean).join(' · ')}</em>}</div></article>
    </div>
  </div>;
}
