import { env } from '@/lib/runtime';
import { readOperations, completedOperationFilter, operationSelect } from '@/lib/operations';
import { operationFinance, operationNotes, revenueAmounts } from '@/lib/operation-finance';
import { getTfAccess, hasTfPermission } from '../../../chatgpt-auth';

const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store, no-cache, must-revalidate','pragma':'no-cache'}});

export async function GET(request:Request){
  try{return await loadCrmData(request);}catch(error){console.error('crm/data',error);return json({error:'Falha ao carregar os dados.',detail:error instanceof Error?error.message.slice(0,300):String(error).slice(0,300)},500);}
}

async function loadCrmData(request:Request){
  const params=new URL(request.url).searchParams;
  const offset=Math.max(0,Math.floor(Number(params.get('offset'))||0));
  const limit=Math.max(1,Math.min(1000,Math.floor(Number(params.get('limit'))||1000)));
  if(!Number.isSafeInteger(offset)||offset>10000000)return json({error:'Página inválida.'},400);
  const user=await getTfAccess();if(!user)return json({error:'Não autorizado'},401);
  const canClients=hasTfPermission(user,'clientes'),canProduction=hasTfPermission(user,'producao')||hasTfPermission(user,'relatorios')||hasTfPermission(user,'comissoes')||hasTfPermission(user,'financeiro')||hasTfPermission(user,'parceiros');
  if(!canClients&&!canProduction)return json({clients:[],operations:[],receivables:[],nextOffset:null});
  const memberScopeField=user.partnerId?'partner_id':'assigned_user_id',memberScopeId=user.partnerId||user.memberId;
  const clientSql=user.role==='employee'
    ? `SELECT c.id,c.name,c.cpf,c.benefit_number,c.birth_date,c.phone,c.city FROM clients c WHERE c.owner_id IN (?,?) AND c.deleted_at IS NULL AND EXISTS (SELECT 1 FROM operations o WHERE o.client_id=c.id AND o.owner_id IN (?,?) AND o.deleted_at IS NULL AND (o.completed_at IS NOT NULL OR o.is_historical=1 OR o.status='cancelado') AND o.${memberScopeField}=?) ORDER BY c.updated_at DESC,c.id DESC LIMIT ${limit} OFFSET ${offset}`
    : `SELECT c.id,c.name,c.cpf,c.benefit_number,c.birth_date,c.phone,c.city FROM clients c WHERE c.deleted_at IS NULL AND c.owner_id IN (?,?) ORDER BY c.updated_at DESC,c.id DESC LIMIT ${limit} OFFSET ${offset}`;
  const [clientRows,operationRows,receivableRows]=await Promise.all([
    (canClients||canProduction)?(user.role==='employee'?env.DB.prepare(clientSql).bind(user.ownerKeys[0],user.ownerKeys[1],user.ownerKeys[0],user.ownerKeys[1],memberScopeId).all<any>():env.DB.prepare(clientSql).bind(user.ownerKeys[0],user.ownerKeys[1]).all<any>()):Promise.resolve({results:[]}),
    canProduction?readOperations(env.DB,user,{limit,offset}):Promise.resolve([]),
    canProduction?readReceivables(user,memberScopeField,memberScopeId,limit,offset):Promise.resolve({results:[]})
  ]);
  return json({
    nextOffset:[clientRows.results.length,operationRows.length,receivableRows.results.length].some(count=>count===limit)?offset+limit:null,
    clients:clientRows.results.map((c:any)=>({id:10_000_000+c.id,dbId:c.id,name:c.name,cpf:c.cpf||'',benefit:c.benefit_number||'—',birth:c.birth_date||'1900-01-01',phone:c.phone||'Não informado',city:c.city||'',partner:'WhatsApp / Gestor TF'})),
    operations:operationRows,
    receivables:receivableRows.results.map((item:any)=>{
      const op=item.operation,rows=op.commissions||[],finance=operationFinance(Number(op.value_cents||0),operationNotes(op.notes),rows,Number(op.stored_ila_rate_bps||0)/100);
      return {id:item.id,operationId:item.operation_id,name:op.client_name,value:(revenueAmounts(finance,rows).get(item.id)??0)/100,dueDate:item.expected_at||'',status:item.status||'prevista',type:item.notes||'Comissão',product:op.original_product||'Operação'};
    })
  });
}


// Comissões a receber: antes era um JOIN com a consulta completa de operações para cada comissão, o que no MongoDB
// passou do limite de 30 s e derrubava a carga do CRM inteiro (14/12/2026). Agora busca as comissões pendentes,
// depois só as operações delas (pelo id), e aplica os mesmos filtros e a mesma ordem.
async function readReceivables(user:{ownerKeys:string[];role:string},memberScopeField:string,memberScopeId:unknown,limit:number,offset:number){
  const [k0,k1]=user.ownerKeys,employee=user.role==='employee';
  const pending=(await env.DB.prepare(`SELECT cm.id,cm.operation_id,cm.value_cents,cm.expected_at,cm.status,cm.notes FROM commissions cm WHERE cm.deleted_at IS NULL AND cm.owner_id IN (?,?) AND cm.status NOT IN ('recebida','paga','cancelada','historica') AND lower(COALESCE(cm.notes,'')) NOT LIKE 'base após ila parceiro gg%' AND lower(COALESCE(cm.notes,'')) NOT LIKE 'bonificação parceiro gg%' ORDER BY cm.expected_at ASC,cm.id ASC`).bind(k0,k1).all<any>()).results;
  const ids=[...new Set(pending.map((row:any)=>Number(row.operation_id)))].filter(id=>Number.isSafeInteger(id)&&id>0);
  const operations=new Map<number,any>();
  for(let i=0;i<ids.length;i+=400){
    const chunk=ids.slice(i,i+400);
    const rows=await env.DB.prepare(`${operationSelect} WHERE o.id IN (${chunk.map(()=>'?').join(',')}) AND o.owner_id IN (?,?) AND o.deleted_at IS NULL AND c.deleted_at IS NULL${completedOperationFilter}${employee?` AND o.${memberScopeField}=?`:''}`)
      .bind(...chunk,k0,k1,...(employee?[memberScopeId]:[])).all<any>();
    for(const row of rows.results)operations.set(Number(row.id),row);
  }
  const matched=pending.filter((row:any)=>operations.has(Number(row.operation_id))).map((row:any)=>({...row,operation:operations.get(Number(row.operation_id))}));
  return {results:matched.slice(offset,offset+limit)};
}
