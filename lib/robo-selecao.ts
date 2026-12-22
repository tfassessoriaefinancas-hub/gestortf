// Escolha de clientes para a mensagem da nova margem (função pura, sem banco nem rede).
export type OperacaoBase = { clientDbId: number; clientName: string; clientPhone: string; clientBirthDate: string; clientCpf: string; product: string; agreement: string; contractType: string; date: string; status: string; observations: string; postSaleNotes: string };
export type Escolhido = { nome: string; telefone: string; idade: number; contratos: number; aumentos: number; ultimo: string };

export const chaveFone = (v: string) => { let d = String(v || '').replace(/\D/g, ''); if (d.length >= 12 && d.startsWith('55')) d = d.slice(2); return d.length === 10 || d.length === 11 ? d.slice(0, 2) + d.slice(-8) : ''; };
/** Só celular: 11 dígitos com 9, ou 10 dígitos começando de 6 a 9 (cadastro antigo, sem o 9). */
const celular = (v: string) => { let d = String(v || '').replace(/\D/g, ''); if (d.length >= 12 && d.startsWith('55')) d = d.slice(2); if (/^[1-9]\d[6-9]\d{7}$/.test(d)) d = `${d.slice(0, 2)}9${d.slice(2)}`; return /^[1-9]\d9\d{8}$/.test(d) && !/(\d)\1{7}$/.test(d) ? d : ''; };
export function idadeEm(nascimento: string, hoje: string) {
  if (!/^\d{4}-\d{2}-\d{2}/.test(nascimento) || nascimento.startsWith('1900')) return 0;
  return Number(hoje.slice(0, 4)) - Number(nascimento.slice(0, 4)) - (hoje.slice(5, 10) < nascimento.slice(5, 10) ? 1 : 0);
}
const pontos = (c: Escolhido) => Math.min(c.aumentos, 2) * 4 + Math.min(c.contratos, 6) + (Number(c.ultimo.slice(0, 4)) - 2018);
/** INSS, até 70 anos, último contrato com mais de um ano. Na frente vem quem já fez aumento de margem antes, tem mais contratos e fez o último há menos tempo. */
export function escolherClientes(ops: OperacaoBase[], hoje: string, fora: Set<string>, foraIds: Set<number>, quantos = 10): Escolhido[] {
  const umAno = `${Number(hoje.slice(0, 4)) - 1}${hoje.slice(4, 10)}`, porCliente = new Map<number, OperacaoBase[]>(), donos = new Map<string, Set<number>>();
  for (const o of ops) {
    porCliente.set(o.clientDbId, [...(porCliente.get(o.clientDbId) || []), o]);
    const f = chaveFone(o.clientPhone); if (f) donos.set(f, (donos.get(f) || new Set()).add(o.clientDbId));
  }
  const bons: Escolhido[] = [], usados = new Set<string>();
  for (const [id, todas] of porCliente) {
    const inss = todas.filter(o => /inss/i.test(`${o.product} ${o.agreement} ${o.contractType}`) && !/cancel|reprov|recus|desist|negad|devolv|n[ãa]o (pago|aprov)|pendente/i.test(o.status) && !!o.date);
    if (!inss.length || foraIds.has(id)) continue;
    const c = todas[0], telefone = celular(c.clientPhone), chave = chaveFone(telefone), idade = idadeEm(c.clientBirthDate, hoje);
    const ultimo = inss.map(o => o.date).sort().at(-1)!;
    if (!telefone || fora.has(chave) || (donos.get(chave)?.size || 0) > 1) continue; // telefone de mais de um cliente pode ser de outra pessoa
    if (idade < 21 || idade > 70 || ultimo > umAno || ultimo.startsWith('1900')) continue;
    if (todas.some(o => /bpc|loas|[óo]bito|falec|n[ãa]o (quer|perturb|enviar|receber)/i.test(`${o.observations} ${o.postSaleNotes} ${o.agreement} ${o.contractType} ${o.product}`))) continue;
    bons.push({ nome: c.clientName, telefone, idade, contratos: inss.length, aumentos: inss.filter(o => /aumento|margem aumento/i.test(o.product)).length, ultimo });
  }
  return bons.sort((a, b) => pontos(b) - pontos(a) || b.ultimo.localeCompare(a.ultimo)).filter(b => !usados.has(b.telefone) && usados.add(b.telefone)).slice(0, quantos);
}
