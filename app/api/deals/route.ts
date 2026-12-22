import { env } from '@/lib/runtime';
import { readOperations } from '@/lib/operations';
import { atualizarAtendimento, criarAtendimento, history, json, ownedDeal, parse } from '@/lib/atendimentos';
import { getTfAccess, hasTfPermission } from '../../chatgpt-auth';

export async function GET(){
 const user=await getTfAccess();if(!user||!hasTfPermission(user,'atendimento'))return json({error:'Não autorizado'},401);
 const employeeClause=user.role==='employee'?' AND d.assigned_user_id=?':'';
 const statement=env.DB.prepare(`SELECT d.id,d.title,d.payload_json,d.stage,d.status,d.needs_completion,d.created_at,d.updated_at,d.client_id,d.operation_id,d.source,d.assigned_user_id,a.name assigned_name FROM deals d LEFT JOIN access_users a ON a.id=d.assigned_user_id WHERE d.owner_id IN (?,?) AND d.stage!='cancelado' AND d.status NOT IN ('excluido','concluido')${employeeClause} ORDER BY d.updated_at DESC`);
 const rows=await (user.role==='employee'?statement.bind(user.ownerKeys[0],user.ownerKeys[1],user.memberId):statement.bind(user.ownerKeys[0],user.ownerKeys[1])).all();
 const operationIds=Array.from(new Set(rows.results.map(row=>Number(row.operation_id)).filter(Boolean)));
 const operations=new Map((await readOperations(env.DB,user,{ids:operationIds,includeIncomplete:true})).map(operation=>[operation.dbId,operation]));
 return json({deals:rows.results.map((r:any)=>{
  const base=parse(r.payload_json||r.title),operation=operations.get(Number(r.operation_id));
  const canonical=operation?{name:operation.clientName,cpf:operation.clientCpf,birthDate:operation.clientBirthDate,phone:operation.clientPhone,benefit:operation.clientBenefit,
   product:operation.product,bank:operation.bank,producer:operation.producer,origin:operation.origin,promoter:operation.promoter,operationType:operation.operationType,
   agreement:operation.agreement,guaranteeType:operation.guaranteeType,contractType:operation.contractType,dueDay:operation.dueDay,productionIndicator:operation.productionIndicator,
   value:operation.value,installment:operation.installment,term:String(operation.term||''),commissionRate:String(operation.commissionRate),commissionCustomRate:'',commissionAmount:operation.commissionAmount == null ? '' : String(operation.commissionAmount),commissionPaid:operation.commissionPaid?'Sim':'Não',commissionInstallments:String(operation.commissionInstallments),commissionDueDate:operation.revenueDueDate,
   adhesionFee:operation.adhesionFee,advisoryFee:operation.advisoryFee,bonus:operation.bonus,quotaQuantity:String(operation.quotaQuantity||1),quotaUnitValue:operation.quotaUnitValue,fipeValue:operation.fipeValue,postSale:operation.postSale,postSaleNotes:operation.postSaleNotes,
   vehiclePlate:operation.vehiclePlate,vehicleValue:operation.vehicleValue,downPayment:operation.downPayment,financedValue:operation.financedValue,desiredCredit:operation.desiredCredit,loanValue:operation.value,
   ...(operation.completedAt?{operationDate:operation.date,paidDate:operation.paidDate,contractStatus:operation.status}:{})}:{};
  return {...base,...canonical,id:r.id,stage:r.stage,status:r.status,needsCompletion:Boolean(r.needs_completion),createdAt:r.created_at||r.updated_at,updatedAt:r.updated_at,clientId:r.client_id,operationId:r.operation_id,source:r.source,assignedUserId:r.assigned_user_id,assignedName:r.assigned_name};
 })});
}

export async function POST(request:Request){
 const user=await getTfAccess();if(!user||!hasTfPermission(user,'atendimento'))return json({error:'Não autorizado'},401);
 return criarAtendimento(user,await request.json() as Record<string,string>);
}

export async function PATCH(request:Request){
 const user=await getTfAccess();if(!user||!hasTfPermission(user,'atendimento'))return json({error:'Não autorizado'},401);
 return atualizarAtendimento(user,await request.json() as Record<string,unknown>);
}

export async function DELETE(request:Request){
 const user=await getTfAccess();if(!user||!hasTfPermission(user,'atendimento'))return json({error:'Não autorizado'},401);
 const id=Number(new URL(request.url).searchParams.get('id'));if(!id)return json({error:'Atendimento inválido.'},400);
 const current=await ownedDeal(user,id);if(!current)return json({error:'Atendimento não encontrado.'},404);
 const now=Date.now();await env.DB.prepare("UPDATE deals SET stage='cancelado',status='excluido',updated_at=? WHERE id=?").bind(now,id).run();
 if(current.operation_id)await env.DB.prepare("UPDATE operations SET status='cancelado',deleted_at=?,updated_at=? WHERE id=?").bind(now,now,current.operation_id).run();
 await history(user.ownerKey,id,current.operation_id,'exclusao','Atendimento excluído no Gestão TF.',current,{stage:'cancelado',status:'excluido'});
 return json({ok:true});
}
