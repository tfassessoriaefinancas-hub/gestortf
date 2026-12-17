import { hashPassword } from '@/lib/password';
import type { DatabaseClient, DatabaseStatement } from '@/lib/database-types';
import { env } from '@/lib/runtime';
import { getTfOwner, sellerPermissions, TF_PERMISSIONS, type TfPermission } from '../../chatgpt-auth';
import { loginIdentifier } from '@/lib/login-identifier';

const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}});
type MemberRow={id:number|string;name?:string|null;email?:string|null;login?:string|null;permissions_json?:string|null;active?:number|boolean|null;partner_id?:number|string|null;partner_name?:string|null};
const normalizePermissions=(value:unknown):TfPermission[]=>{
  const source=Array.isArray(value)?value.map(String):[];
  const permissions=TF_PERMISSIONS.filter((permission)=>source.includes(permission));
  // Vendedor do simulador fica só com o simulador (e a calculadora, se marcada).
  if(permissions.includes('simulador'))return sellerPermissions(permissions);
  if(!permissions.includes('inicio'))permissions.unshift('inicio');
  // Carteira geral precisa da área Clientes para abrir a Carteira.
  if(permissions.includes('carteira')&&!permissions.includes('clientes'))permissions.push('clientes');
  return permissions;
};
const mapMember=(row:MemberRow)=>({
  id:Number(row.id),name:String(row.name||''),email:String(row.email||''),login:String(row.login||''),
  active:Boolean(row.active),partnerId:row.partner_id?Number(row.partner_id):null,partnerName:String(row.partner_name||''),permissions:normalizePermissions((()=>{try{return JSON.parse(row.permissions_json||'[]')}catch{return []}})()),
});

export async function GET(){
  const owner=await getTfOwner();if(!owner)return json({error:'Não autorizado'},401);
  const rows=await env.DB.prepare('SELECT au.id,au.name,au.email,au.login,au.permissions_json,au.active,au.partner_id,p.name partner_name FROM access_users au LEFT JOIN partners p ON p.id=au.partner_id WHERE au.owner_id=? ORDER BY au.active DESC,lower(au.name)').bind(owner.ownerKey).all<MemberRow>();
  return json({members:rows.results.map(mapMember),permissionOptions:TF_PERMISSIONS});
}

export async function POST(request:Request){
  const owner=await getTfOwner();if(!owner)return json({error:'Não autorizado'},401);
  const body=await request.json() as Record<string,unknown>;
  const name=String(body.name||'').trim(),email=String(body.email||'').trim().toLowerCase(),login=String(body.login||'').trim();
  if(!name||!/^\S+@\S+\.\S+$/.test(email))return json({error:'Informe nome e e-mail válidos.'},400);
  if(email===owner.email.toLowerCase())return json({error:'O administrador não pode ser alterado como subacesso.'},400);
  if(login && loginIdentifier(login)?.kind!=='login')return json({error:'Use somente letras, números, espaço ou sublinhado no login.'},400);
  const password=String(body.password||''),partnerId=body.partnerId?Number(body.partnerId):null,minPasswordLength=partnerId?6:8;
  if(password.length<minPasswordLength||password.length>256)return json({error:`Defina uma senha entre ${minPasswordLength} e 256 caracteres.`},400);
  const permissions=partnerId?normalizePermissions(['inicio','parceiros','relatorios']):normalizePermissions(body.permissions),now=Date.now();
  try{
    const row=await persistMember(env.DB.prepare("INSERT INTO access_users (owner_id,name,email,login,permissions_json,partner_id,active,created_at,updated_at) VALUES (?,?,?,?,?,?,1,?,?) ON CONFLICT(owner_id,email) DO UPDATE SET name=excluded.name,login=excluded.login,permissions_json=excluded.permissions_json,partner_id=excluded.partner_id,active=1,updated_at=excluded.updated_at RETURNING id,name,email,login,permissions_json,partner_id,active").bind(owner.ownerKey,name,email,login||null,JSON.stringify(permissions),partnerId,now,now),password);
    return json({member:mapMember(row)},201);
  }catch{return json({error:'Não foi possível salvar este acesso.'},500)}
}

export async function PATCH(request:Request){
  const owner=await getTfOwner();if(!owner)return json({error:'Não autorizado'},401);
  const body=await request.json() as Record<string,unknown>,id=Number(body.id);
  if(!id)return json({error:'Usuário inválido.'},400);
  const current=await env.DB.prepare('SELECT * FROM access_users WHERE id=? AND owner_id=?').bind(id,owner.ownerKey).first<MemberRow>();
  if(!current)return json({error:'Usuário não encontrado.'},404);
  const name=String(body.name??current.name).trim(),email=String(body.email??current.email).trim().toLowerCase(),login=String(body.login??current.login??'').trim();
  const permissions=body.permissions===undefined?normalizePermissions(JSON.parse(current.permissions_json||'[]')):normalizePermissions(body.permissions);
  const active=body.active===undefined?Boolean(current.active):Boolean(body.active);
  const partnerId=body.partnerId===undefined?(current.partner_id||null):(body.partnerId?Number(body.partnerId):null);
  if(!name||!/^\S+@\S+\.\S+$/.test(email))return json({error:'Informe nome e e-mail válidos.'},400);
  if(email===owner.email.toLowerCase())return json({error:'O administrador não pode ser alterado como subacesso.'},400);
  if(login && loginIdentifier(login)?.kind!=='login')return json({error:'Use somente letras, números, espaço ou sublinhado no login.'},400);
  const password=String(body.password||''),minPasswordLength=partnerId?6:8;
  if(password&&(password.length<minPasswordLength||password.length>256))return json({error:`Use uma senha entre ${minPasswordLength} e 256 caracteres.`},400);
  const account=await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(`member:${id}`).first();
  if(active&&!account&&!password)return json({error:'Defina uma senha para ativar o acesso deste usuário.'},400);
  try{
    const row=await persistMember(env.DB.prepare('UPDATE access_users SET name=?,email=?,login=?,permissions_json=?,partner_id=?,active=?,updated_at=? WHERE id=? AND owner_id=? RETURNING id,name,email,login,permissions_json,partner_id,active').bind(name,email,login||null,JSON.stringify(partnerId?normalizePermissions(['inicio','parceiros','relatorios']):permissions),partnerId,active?1:0,Date.now(),id,owner.ownerKey),password);
    return json({member:mapMember(row)});
  }catch{return json({error:'Não foi possível atualizar este acesso.'},500)}
}

export async function DELETE(request:Request){
  const owner=await getTfOwner();if(!owner)return json({error:'Não autorizado.'},401);
  const id=Number(new URL(request.url).searchParams.get('id'));if(!id)return json({error:'Usuário inválido.'},400);
  const current=await env.DB.prepare('SELECT id,name,email,login,permissions_json,partner_id,active FROM access_users WHERE id=? AND owner_id=?').bind(id,owner.ownerKey).first<MemberRow>();
  if(!current)return json({error:'Usuário não encontrado.'},404);
  const row=await persistMember(env.DB.prepare('UPDATE access_users SET active=0,updated_at=? WHERE id=? AND owner_id=? RETURNING id,name,email,login,permissions_json,partner_id,active').bind(Date.now(),id,owner.ownerKey), '');
  return json({member:mapMember(row)});
}

async function persistMember(statement: DatabaseStatement, password: string) {
  return env.DB.transaction(async client => {
    const row=(await statement.execute<MemberRow>(client)).results[0];
    await syncMemberAccount(client,mapMember(row),password);
    return row;
  });
}

async function syncMemberAccount(client: DatabaseClient, member: ReturnType<typeof mapMember>, password: string) {
  const id = `member:${member.id}`, now = Date.now();
  const statements = [env.DB.prepare(`INSERT INTO users (id,email,login,name,role,active,created_at,updated_at)
    VALUES (?,?,?,?,'employee',?,?,?) ON CONFLICT(id) DO UPDATE SET email=excluded.email,login=excluded.login,name=excluded.name,active=excluded.active,updated_at=excluded.updated_at`)
    .bind(id, member.email, member.login || null, member.name, member.active ? 1 : 0, now, now)];
  if(password) statements.push(env.DB.prepare(`INSERT INTO auth_credentials (user_id,password_hash,updated_at) VALUES (?,?,?)
    ON CONFLICT(user_id) DO UPDATE SET password_hash=excluded.password_hash,updated_at=excluded.updated_at`).bind(id, await hashPassword(password), now));
  if(password || !member.active) statements.push(env.DB.prepare('DELETE FROM auth_sessions WHERE user_id=?').bind(id));
  for(const statement of statements)await statement.execute(client);
}
