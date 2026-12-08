'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { formatMoney as brl } from '../../lib/money';

type ChartOperation={date:string;value:number};
type Props={period:string;prior:string;currentLabel:string;previousLabel:string;current:ChartOperation[];previous:ChartOperation[];currentTotal:number;previousTotal:number};

const H=320,R=26,T=22,B=42,PH=H-T-B;
const daysIn=(period:string)=>{const [y,m]=period.split('-').map(Number);return new Date(Date.UTC(y,m,0)).getUTCDate()};
const todayIn=()=>{const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());return {period:parts.slice(0,7),day:Number(parts.slice(8,10))}};
const compact=(reais:number)=>{if(reais>=1_000_000)return `R$ ${(reais/1_000_000).toLocaleString('pt-BR',{maximumFractionDigits:1})} mi`;if(reais>=1000)return `R$ ${(reais/1000).toLocaleString('pt-BR',{maximumFractionDigits:1})} mil`;return `R$ ${reais.toLocaleString('pt-BR',{maximumFractionDigits:0})}`};
const niceMax=(value:number)=>{if(value<=0)return 100000;const raw=value/4,exp=10**Math.floor(Math.log10(raw)),f=raw/exp,step=(f<=1?1:f<=1.5?1.5:f<=2?2:f<=2.5?2.5:f<=3?3:f<=4?4:f<=5?5:f<=6?6:f<=7.5?7.5:10)*exp;return step*4};

/* Curva suave sem "passar do ponto" (monotone cubic), para a linha acumulada não descer nunca. */
function smooth(points:{x:number;y:number}[]){
  if(points.length<2)return points.length?`M ${points[0].x} ${points[0].y}`:'';
  const n=points.length,d:number[]=[],m:number[]=[];
  for(let i=0;i<n-1;i++)d.push((points[i+1].y-points[i].y)/(points[i+1].x-points[i].x));
  m.push(d[0]);for(let i=1;i<n-1;i++)m.push(d[i-1]*d[i]<=0?0:(d[i-1]+d[i])/2);m.push(d[n-2]);
  for(let i=0;i<n-1;i++){if(d[i]===0){m[i]=0;m[i+1]=0;continue}const a=m[i]/d[i],b=m[i+1]/d[i],s=a*a+b*b;if(s>9){const t=3/Math.sqrt(s);m[i]=t*a*d[i];m[i+1]=t*b*d[i]}}
  let path=`M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for(let i=0;i<n-1;i++){const p=points[i],q=points[i+1],h=(q.x-p.x)/3;path+=` C ${(p.x+h).toFixed(1)} ${(p.y+m[i]*h).toFixed(1)} ${(q.x-h).toFixed(1)} ${(q.y-m[i+1]*h).toFixed(1)} ${q.x.toFixed(1)} ${q.y.toFixed(1)}`}
  return path;
}

export default function ProductionChart({period,prior,currentLabel,previousLabel,current,previous,currentTotal,previousTotal}:Props){
  const [hover,setHover]=useState<number|null>(null);
  const [W,setW]=useState(900);
  const box=useRef<HTMLDivElement>(null);
  useEffect(()=>{const el=box.current;if(!el)return;const measure=()=>setW(Math.max(320,Math.round(el.clientWidth-36)));measure();const observer=new ResizeObserver(measure);observer.observe(el);return ()=>observer.disconnect()},[]);
  const L=W<520?66:86,PW=W-L-R;
  const chart=useMemo(()=>{
    const today=todayIn(),span=Math.max(daysIn(period),daysIn(prior));
    const currentEnd=today.period===period?Math.min(today.day,daysIn(period)):daysIn(period),previousEnd=daysIn(prior);
    const cumulative=(items:ChartOperation[],end:number)=>{const perDay=new Array(end+1).fill(0);for(const item of items){const day=Number(item.date.slice(8,10));if(day>=1&&day<=end)perDay[day]+=Number(item.value)||0}const out:number[]=[];let total=0;for(let day=1;day<=end;day++){total+=perDay[day];out.push(total)}return out};
    const cur=cumulative(current,currentEnd),prev=cumulative(previous,previousEnd);
    const max=niceMax(Math.max(...cur,...prev,0)*1.04);
    const x=(day:number)=>L+(span===1?0:(day-1)/(span-1))*PW,y=(value:number)=>T+PH-(value/max)*PH;
    const toPoints=(values:number[])=>values.map((value,index)=>({x:x(index+1),y:y(value)}));
    const curPts=toPoints(cur),prevPts=toPoints(prev);
    const area=(pts:{x:number;y:number}[])=>pts.length?`${smooth(pts)} L ${pts.at(-1)!.x.toFixed(1)} ${T+PH} L ${pts[0].x.toFixed(1)} ${T+PH} Z`:'';
    const ticks=[0,.25,.5,.75,1].map(f=>({value:max*f,y:y(max*f)}));
    const xTicks=[...new Set([1,5,10,15,20,25,span])].filter(day=>day<=span&&(day===span||span-day>=3));
    return {span,cur,prev,curPts,prevPts,curLine:smooth(curPts),prevLine:smooth(prevPts),curArea:area(curPts),ticks,xTicks,x};
  },[period,prior,current,previous,L,PW]);

  const pick=(event:React.PointerEvent<SVGRectElement>)=>{const box=event.currentTarget.ownerSVGElement!.getBoundingClientRect(),vx=(event.clientX-box.left)/box.width*W,day=Math.round((vx-L)/PW*(chart.span-1))+1;setHover(Math.min(chart.span,Math.max(1,day)))};
  const hx=hover?chart.x(hover):0,curVal=hover&&hover<=chart.cur.length?chart.cur[hover-1]:null,prevVal=hover&&hover<=chart.prev.length?chart.prev[hover-1]:null;
  const lastCur=chart.curPts.at(-1),lastPrev=chart.prevPts.at(-1);

  return <div className="tf-germano-chart tf-gg-chart" ref={box}>
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={`Produção acumulada: ${currentLabel} ${brl(currentTotal)}; ${previousLabel} ${brl(previousTotal)}`} onPointerLeave={()=>setHover(null)}>
      <defs><linearGradient id="gg-chart-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c99a45" stopOpacity=".26"/><stop offset="1" stopColor="#c99a45" stopOpacity="0"/></linearGradient></defs>
      {chart.ticks.map(tick=><g key={tick.value}><line className="gg-grid" x1={L} x2={W-R} y1={tick.y} y2={tick.y}/><text className="gg-y" x={L-12} y={tick.y+4}>{compact(tick.value)}</text></g>)}
      {chart.xTicks.map(day=><text key={day} className="gg-x" x={chart.x(day)} y={H-14}>{String(day).padStart(2,'0')}</text>)}
      <path className="gg-area" d={chart.curArea}/>
      <path className="gg-line previous" d={chart.prevLine}/>
      <path className="gg-line current" d={chart.curLine}/>
      {lastPrev&&<circle className="gg-end previous" cx={lastPrev.x} cy={lastPrev.y} r="4"/>}
      {lastCur&&<circle className="gg-end current" cx={lastCur.x} cy={lastCur.y} r="5"/>}
      {hover&&<g className="tf-germano-chart-point gg-hover"><line x1={hx} x2={hx} y1={T} y2={T+PH}/>{prevVal!==null&&<circle className="previous" cx={hx} cy={chart.prevPts[hover-1].y} r="4.5"/>}{curVal!==null&&<circle className="current" cx={hx} cy={chart.curPts[hover-1].y} r="5.5"/>}</g>}
      <rect className="gg-hit" x={L} y={T} width={PW} height={PH+B-10} onPointerMove={pick} onPointerDown={pick}/>
    </svg>
    {hover&&<div className="tf-germano-chart-point gg-tip" style={{left:`${hx/W*100}%`}} data-side={hx>W*.7?'left':'right'}><small>Dia {String(hover).padStart(2,'0')} · acumulado</small><p><i className="current"/>{currentLabel.split(' ')[0]}<b>{curVal===null?'—':brl(curVal)}</b></p><p><i className="previous"/>{previousLabel.split(' ')[0]}<b>{prevVal===null?'—':brl(prevVal)}</b></p></div>}
    <div><span><i className="current"/>{currentLabel} <b>{brl(currentTotal)}</b></span><span><i className="previous"/>{previousLabel} <b>{brl(previousTotal)}</b></span></div>
  </div>;
}
