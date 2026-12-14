import { env } from '@/lib/runtime';
import { getTfAccess } from '../../../chatgpt-auth';

// Unificação de clientes repetidos (mesmo CPF). Fica um cadastro só, o mais antigo, com todas as
// operações, atendimentos, documentos e pós-vendas dentro dele. Campos vazios do cadastro mantido são
// completados com os dados mais recentes. Os repetidos não são apagados: ficam marcados como
// unificados (deleted_at) com a anotação do cliente que ficou.
// GET = prévia (não altera nada). POST = executa. Só o administrador.
export const maxDuration = 60;

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
const digits = (v: unknown) => String(v || '').replace(/\D/g, '');
const filled = (v: unknown) => { const s = String(v ?? '').trim(); return s && s !== '—' && !/^n[aã]o informad/i.test(s) && !s.startsWith('1900-') ? s : ''; };
const LINKED = ['operations', 'deals', 'client_documents', 'post_sale_tasks', 'invoices', 'gestor_tf_audit'];

type ClientRow = { id: number; owner_id: string; name: string; cpf: string | null; benefit_number: string | null; birth_date: string | null; phone: string | null; city: string | null; email: string | null; address: string | null; notes: string | null; updated_at: number };

async function duplicateGroups(ownerKeys: string[]) {
  const rows = (await env.DB.prepare('SELECT id,owner_id,name,cpf,benefit_number,birth_date,phone,city,email,address,notes,updated_at FROM clients WHERE owner_id IN (?,?) AND deleted_at IS NULL AND cpf IS NOT NULL')
    .bind(ownerKeys[0], ownerKeys[1]).all<ClientRow>()).results;
  const byCpf = new Map<string, ClientRow[]>();
  for (const row of rows) {
    const cpf = digits(row.cpf);
    if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) continue;
    const list = byCpf.get(cpf); if (list) list.push(row); else byCpf.set(cpf, [row]);
  }
  return [...byCpf.entries()].filter(([, list]) => list.length > 1).map(([cpf, list]) => {
    const sorted = [...list].sort((a, b) => Number(a.id) - Number(b.id));
    return { cpf, keep: sorted[0], duplicates: sorted.slice(1) };
  });
}

export async function GET() {
  const user = await getTfAccess();
  if (!user || user.role === 'employee') return json({ error: 'Só o administrador pode unificar clientes.' }, 401);
  const groups = await duplicateGroups(user.ownerKeys);
  return json({ total: groups.length, groups: groups.map(g => ({ cpf: g.cpf, keep: { id: g.keep.id, name: g.keep.name }, duplicates: g.duplicates.map(d => ({ id: d.id, name: d.name })) })) });
}

export async function POST() {
  const user = await getTfAccess();
  if (!user || user.role === 'employee') return json({ error: 'Só o administrador pode unificar clientes.' }, 401);
  const groups = await duplicateGroups(user.ownerKeys);
  const now = Date.now();
  const done: { cpf: string; keepId: number; name: string; merged: number[] }[] = [];
  for (const g of groups) {
    // Mais recentes primeiro: o cadastro feito agora completa o que faltava no antigo.
    const newest = [...g.duplicates, g.keep].sort((a, b) => Number(b.updated_at) - Number(a.updated_at));
    const pick = (field: keyof ClientRow) => filled(g.keep[field]) || newest.map(r => filled(r[field])).find(Boolean) || null;
    const newestPhone = newest.map(r => filled(r.phone)).find(Boolean) || null;
    const oldPhones = [...new Set([g.keep, ...g.duplicates].map(r => filled(r.phone)).filter(p => p && digits(p) !== digits(newestPhone)))];
    const notes = [filled(g.keep.notes), ...g.duplicates.map(d => filled(d.notes))].filter(Boolean);
    if (oldPhones.length) notes.push(`Outros telefones: ${oldPhones.join(' / ')}`);
    notes.push(`Unificado com os cadastros #${g.duplicates.map(d => d.id).join(', #')} em ${new Date(now).toLocaleDateString('pt-BR')}`);
    await env.DB.transaction(async client => {
      for (const dup of g.duplicates) {
        for (const table of LINKED) await client.query(`UPDATE ${table} SET client_id=$1 WHERE client_id=$2`, [g.keep.id, dup.id]);
        await client.query('UPDATE clients SET deleted_at=$1,updated_at=$1,notes=$2 WHERE id=$3', [now, [filled(dup.notes), `Unificado no cliente #${g.keep.id}`].filter(Boolean).join(' | '), dup.id]);
      }
      await client.query('UPDATE clients SET benefit_number=$1,birth_date=$2,phone=$3,city=$4,email=$5,address=$6,notes=$7,updated_at=$8 WHERE id=$9',
        [pick('benefit_number'), pick('birth_date'), newestPhone || filled(g.keep.phone) || null, pick('city'), pick('email'), pick('address'), notes.join(' | ').slice(0, 4000), now, g.keep.id]);
    });
    done.push({ cpf: g.cpf, keepId: Number(g.keep.id), name: g.keep.name, merged: g.duplicates.map(d => Number(d.id)) });
  }
  return json({ ok: true, unified: done.length, clients: done });
}
