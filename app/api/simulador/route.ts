import { randomBytes } from 'node:crypto';
import { env } from '@/lib/runtime';
import { toCents } from '@/lib/money';
import { cnpjValido, cpfValido, mediasPorBanco, modalidadeDe, nomeModalidade, retornoPrevisto, RETORNO_PERCENT, taxaDaProposta, taxaMedia, type Modalidade, type TaxaReal } from '@/lib/simulador';
import { pricePayment } from '@/lib/financial-calculator';
import { getSimuladorAccess, getTfAccess, hasTfPermission, type TfAccess } from '../../chatgpt-auth';

// Simulador de financiamento e refinanciamento de veículo.
// Taxas: propostas reais cadastradas pelo Thiago em app_settings ("simulador:taxa:*"), por banco e modalidade, sem tabela nova.
// O vendedor nunca recebe nome de banco: só a taxa média geral de cada modalidade, para simular, e as propostas dele.
// Propostas dos vendedores: entram como atendimento na coluna Atendimento do Kanban (etapa "financiamentos") (origem "Simulador").
// O retorno (6%) só é calculado e mostrado para o administrador.
export const dynamic = 'force-dynamic';

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'private, no-store' } });
const KEY = (id: string) => `simulador:taxa:${id}`;
const str = (v: unknown, max = 200) => String(v ?? '').trim().slice(0, max);
const num = (v: unknown) => { const n = Number(String(v ?? '').replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const money = (v: unknown) => typeof v === 'number' ? Math.round(v * 100) / 100 : toCents(v) / 100;
const cleanCpf = (v: unknown) => String(v || '').replace(/\D/g, '');
const norm = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const isoDate = (v: unknown) => { const s = String(v || '').trim(), m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/); return m ? `${m[3]}-${m[2]}-${m[1]}` : /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; };
const phoneBr = (v: unknown) => { let d = String(v || '').replace(/\D/g, ''); if (d.startsWith('55') && d.length > 11) d = d.slice(2); d = d.slice(0, 11); if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`; if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`; return ''; };
const parse = <T,>(s: unknown, d: T): T => { try { return JSON.parse(String(s || '')) as T; } catch { return d; } };

const podeSimular = (user: TfAccess) => user.role === 'admin' || hasTfPermission(user, 'simulador');

async function lerTaxas(): Promise<TaxaReal[]> {
  const rows = await env.DB.prepare("SELECT key,value FROM app_settings WHERE key LIKE 'simulador:taxa:%'").all<{ key: string; value: string }>();
  return rows.results.map(row => parse<TaxaReal | null>(row.value, null)).filter((item): item is TaxaReal => Boolean(item && item.banco && item.taxa > 0))
    .sort((a, b) => (b.data || '').localeCompare(a.data || '') || b.criado - a.criado);
}

async function lerPropostas(user: TfAccess) {
  const doVendedor = user.role !== 'admin';
  const sql = `SELECT d.id,d.payload_json,d.stage,d.status,d.created_at,d.updated_at,d.assigned_user_id,a.name assigned_name FROM deals d LEFT JOIN access_users a ON a.id=d.assigned_user_id
    WHERE d.owner_id IN (?,?) AND d.source='Simulador' AND d.status<>'excluido'${doVendedor ? ' AND d.assigned_user_id=?' : ''} ORDER BY d.created_at DESC LIMIT 300`;
  const statement = env.DB.prepare(sql);
  const rows = await (doVendedor ? statement.bind(user.ownerKeys[0], user.ownerKeys[1], user.memberId) : statement.bind(user.ownerKeys[0], user.ownerKeys[1])).all<Record<string, unknown>>();
  return rows.results.map(row => {
    const p = parse<Record<string, unknown>>(row.payload_json, {});
    const sim = (p.simulacao || {}) as Record<string, unknown>;
    return {
      id: Number(row.id), stage: String(row.stage || ''), status: String(row.status || ''),
      criado: Number(row.created_at) || 0, atualizado: Number(row.updated_at) || 0,
      modalidade: modalidadeDe(p.modalidade),
      cliente: str(p.name, 120), cpf: str(p.cpf, 20), telefone: str(p.phone, 30),
      veiculo: str(p.vehicleName, 120), ano: str(p.vehicleYear, 12),
      valorVeiculo: Number(p.vehicleValue) || 0, entrada: Number(p.downPayment) || 0, financiado: Number(p.financedValue) || 0,
      prazo: Number(sim.prazo) || 0, parcela: Number(sim.parcela) || 0,
      vendedor: str(p.vendedor || row.assigned_name, 80),
      // Banco e retorno só para o administrador: o vendedor não vê banco.
      ...(doVendedor ? {} : { banco: str(p.bank, 80), retorno: Number(sim.retornoValor) || retornoPrevisto(Number(p.financedValue) || 0) }),
    };
  });
}

// Refinanciamento de veículo é lançado como crédito com garantia (ou "refin" de veículo); imóvel fica de fora.
const ehRefin = (row: Record<string, unknown>) => {
  const texto = norm(`${row.category || ''} ${row.original_product || ''}`);
  return !/imov|home equity/.test(texto) && (/garantia/.test(texto) || /refin/.test(texto));
};

async function sugestoesDasOperacoes(user: TfAccess, taxas: TaxaReal[]) {
  try {
    const usados = new Set(taxas.map(item => Number(item.opId) || 0).filter(Boolean));
    const rows = await env.DB.prepare(`SELECT o.id,o.bank,o.category,o.original_product,o.financed_value_cents,o.value_cents,o.installment_cents,o.term,o.operation_date,c.name cliente
      FROM operations o LEFT JOIN clients c ON c.id=o.client_id
      WHERE o.owner_id IN (?,?) AND o.deleted_at IS NULL AND coalesce(o.bank,'')<>'' AND coalesce(o.installment_cents,0)>0 AND coalesce(o.term,0)>0
        AND coalesce(o.origin,'')<>'Simulador'
        AND (lower(coalesce(o.category,'')) LIKE '%financ%' OR lower(coalesce(o.original_product,'')) LIKE '%financ%' OR lower(coalesce(o.category,'')) LIKE '%garantia%' OR lower(coalesce(o.original_product,'')) LIKE '%refin%')
      ORDER BY o.operation_date DESC, o.id DESC LIMIT 200`).bind(user.ownerKeys[0], user.ownerKeys[1]).all<Record<string, unknown>>();
    return rows.results.filter(row => !usados.has(Number(row.id))).filter(row => !/imov|home equity/.test(norm(`${row.category || ''} ${row.original_product || ''}`))).map(row => {
      const financiado = (Number(row.financed_value_cents) || Number(row.value_cents) || 0) / 100;
      const parcela = (Number(row.installment_cents) || 0) / 100, prazo = Number(row.term) || 0;
      const taxa = taxaDaProposta(financiado, parcela, prazo);
      return taxa ? { opId: Number(row.id), modalidade: (ehRefin(row) ? 'refinanciamento' : 'financiamento') as Modalidade, banco: str(row.bank, 80).replace(/^\d{3}\s*[—-]\s*/, ''), financiado, parcela, prazo, taxa, data: str(row.operation_date, 10), cliente: str(row.cliente, 80).split(/\s+/)[0] || '' } : null;
    }).filter(Boolean).slice(0, 60);
  } catch (error) {
    console.error('Simulador: falha ao ler operações para sugestão de taxas.', error);
    return [];
  }
}

export async function GET(request: Request) {
  const user = await getSimuladorAccess(request);
  if (!user || !podeSimular(user)) return json({ error: 'Não autorizado.' }, 401);
  const taxas = await lerTaxas();
  const taxasMedias = { financiamento: taxaMedia(taxas, 'financiamento'), refinanciamento: taxaMedia(taxas, 'refinanciamento') };
  const propostas = await lerPropostas(user);
  // Vendedor: só a taxa média de cada modalidade, sem nome de banco.
  if (user.role !== 'admin') return json({ vendedor: user.displayName, taxasMedias, propostas });
  const medias = { financiamento: mediasPorBanco(taxas, 'financiamento'), refinanciamento: mediasPorBanco(taxas, 'refinanciamento') };
  return json({ vendedor: user.displayName, admin: true, retornoPercent: RETORNO_PERCENT, taxasMedias, medias, taxas, propostas, sugestoes: await sugestoesDasOperacoes(user, taxas) });
}

function limpaTaxa(body: Record<string, unknown>): TaxaReal {
  const banco = str(body.banco, 80);
  if (!banco) throw new Error('Escolha o banco.');
  const prazo = Math.round(num(body.prazo));
  const financiado = money(body.financiado), parcela = money(body.parcela);
  let taxa = Math.round(num(body.taxa) * 10000) / 10000;
  if (!(taxa > 0) && financiado > 0 && parcela > 0 && prazo > 0) taxa = taxaDaProposta(financiado, parcela, prazo) || 0;
  if (!(taxa > 0) || taxa > 15) throw new Error('Informe a taxa ao mês ou o valor financiado, a parcela e o prazo.');
  const id = /^[a-z0-9]{6,24}$/.test(String(body.id || '')) ? String(body.id) : randomBytes(6).toString('hex');
  return {
    id, banco, taxa, prazo: prazo > 0 && prazo <= 120 ? prazo : 0, financiado: financiado > 0 ? financiado : 0, parcela: parcela > 0 ? parcela : 0,
    data: isoDate(body.data) || new Date().toISOString().slice(0, 10), obs: str(body.obs, 240), opId: Number(body.opId) || null, criado: Number(body.criado) || Date.now(),
    modalidade: modalidadeDe(body.modalidade),
  };
}

export async function POST(request: Request) {
  const user = await getSimuladorAccess(request);
  if (!user || !podeSimular(user)) return json({ error: 'Não autorizado.' }, 401);
  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; } catch { return json({ error: 'Pedido inválido.' }, 400); }
  const acao = String(body.acao || '');

  if (acao === 'salvarTaxa' || acao === 'excluirTaxa') {
    if (user.role !== 'admin') return json({ error: 'Só o administrador cadastra as taxas.' }, 403);
    try {
      if (acao === 'excluirTaxa') {
        const id = String(body.id || '');
        if (!/^[a-z0-9]{6,24}$/.test(id)) return json({ error: 'Registro inválido.' }, 400);
        await env.DB.prepare('DELETE FROM app_settings WHERE key=?').bind(KEY(id)).run();
        return json({ ok: true });
      }
      const taxa = limpaTaxa((body.taxa || {}) as Record<string, unknown>);
      await env.DB.prepare('INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(KEY(taxa.id), JSON.stringify(taxa)).run();
      return json({ taxa });
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : 'Não foi possível salvar.' }, 400);
    }
  }

  if (acao === 'proposta') {
    const d = (body.proposta || {}) as Record<string, unknown>;
    const name = str(d.nome, 120).toLocaleUpperCase('pt-BR'), cpf = cleanCpf(d.cpf), phone = phoneBr(d.telefone), birthDate = isoDate(d.nascimento);
    const pj = d.tipoPessoa === 'pj';
    if (name.length < 3) return json({ error: pj ? 'Informe a razão social.' : 'Informe o nome completo do cliente.' }, 400);
    if (pj ? !cnpjValido(cpf) : !cpfValido(cpf)) return json({ error: pj ? 'Confira o CNPJ do cliente.' : 'Confira o CPF do cliente.' }, 400);
    if (!phone) return json({ error: 'Informe o telefone com DDD.' }, 400);
    const modalidade = modalidadeDe(d.modalidade), refin = modalidade === 'refinanciamento';
    const valorVeiculo = money(d.valorVeiculo), prazo = Math.round(num(d.prazo));
    // Financiamento: valor do veículo menos a entrada. Refinanciamento: o crédito pedido sobre o veículo do cliente.
    const entrada = refin ? 0 : money(d.entrada), credito = refin ? money(d.credito) : 0;
    const financiado = refin ? credito : Math.max(0, Math.round((valorVeiculo - entrada) * 100) / 100);
    if (!(valorVeiculo > 0) || !(financiado > 0)) return json({ error: refin ? 'Informe o valor do veículo e o crédito desejado.' : 'Informe o valor do veículo e a entrada.' }, 400);
    if (refin && financiado > valorVeiculo) return json({ error: 'O crédito desejado não pode passar do valor do veículo.' }, 400);
    if (!(prazo >= 6 && prazo <= 72)) return json({ error: 'Escolha o prazo.' }, 400);
    const taxa = taxaMedia(await lerTaxas(), modalidade);
    const parcela = taxa ? pricePayment(financiado, taxa, prazo) : 0;
    const vendedor = user.role === 'admin' ? 'Thiago' : user.displayName;
    const simulacao = {
      modalidade, prazo, parcela, taxa: taxa || 0, retornoPercent: RETORNO_PERCENT, retornoValor: retornoPrevisto(financiado), em: Date.now(),
    };
    const produto = refin ? 'Crédito com garantia' : 'Financiamento', tipo = refin ? 'Refinanciamento de veículo' : 'Financiamento';
    const sim = (v: unknown) => v === true || v === 'sim';
    const extras = {
      email: str(d.email, 120), renda: money(d.renda), outrasRendas: money(d.outrasRendas), profissao: str(d.profissao, 80), ocupacao: str(d.ocupacao, 60),
      empresa: str(d.empresa, 120), admissao: str(d.admissao, 7), pep: sim(d.pep), cnh: sim(d.cnh), tipoPessoa: pj ? 'PJ' : 'PF',
      sexo: str(d.sexo, 20), rg: str(d.rg, 20), rgOrgao: str(d.rgOrgao, 12), motherName: str(d.mae, 120), estadoCivil: str(d.estadoCivil, 30), escolaridade: str(d.escolaridade, 40),
      naturalidade: [str(d.naturalidadeCidade, 80), str(d.naturalidadeUf, 2)].filter(Boolean).join('/'), responsavelNome: str(d.responsavelNome, 120), responsavelCpf: cleanCpf(d.responsavelCpf).slice(0, 11),
      referencia: { nome: str(d.refNome, 120), telefone: phoneBr(d.refTelefone) },
      endereco: { cep: cleanCpf(d.cep).slice(0, 8), logradouro: str(d.logradouro, 120), numero: str(d.numero, 10), complemento: str(d.complemento, 60), bairro: str(d.bairro, 80), cidade: str(d.cidade, 80), uf: str(d.uf, 2).toUpperCase() },
      tipoResidencia: str(d.tipoResidencia, 40), tempoResidencia: str(d.tempoResidencia, 30), cidade: str(d.cidade, 80),
      vehicleName: str(d.veiculo, 120), vehicleYear: str(d.ano, 12), vehiclePlate: str(d.placa, 10).toUpperCase().replace(/[^A-Z0-9]/g, ''),
      vehicleCondition: d.zeroKm === true ? '0 km' : 'Seminovo',
      veiculoDetalhes: {
        tipo: d.tipoVeiculo === 'moto' ? 'Moto' : 'Carro', marca: str(d.marca, 60), modelo: str(d.modelo, 60), versao: str(d.versao, 120), carroceria: str(d.carroceria, 30),
        anoModelo: str(d.anoModelo, 4), anoFabricacao: str(d.anoFabricacao, 4), combustivel: str(d.combustivel, 40), cambio: str(d.cambio, 30), ufLicenciamento: str(d.ufLicenciamento, 2).toUpperCase(),
        fipeCodigo: str(d.fipeCodigo, 20), fipeValor: money(d.fipeValor),
      },
      obs: str(d.obs, 1200),
    };
    const assignedUserId = user.role === 'admin' ? null : user.memberId;
    const now = Date.now(), today = new Date().toISOString().slice(0, 10);
    try {
      const deal = await env.DB.transaction(async client => {
        // Cliente existe uma vez só (CPF): a proposta entra no cadastro já existente e completa o que faltar.
        const existing = (await client.query("SELECT id FROM clients WHERE owner_id IN ($1,$2) AND deleted_at IS NULL AND cpf IN ($3,$4) ORDER BY id ASC LIMIT 1", [user.ownerKeys[0], user.ownerKeys[1], cpf, cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')])).rows[0];
        const customer = existing
          ? (await client.query("UPDATE clients SET birth_date=CASE WHEN birth_date IS NULL OR birth_date='' OR birth_date LIKE '1900-%' THEN COALESCE($1,birth_date) ELSE birth_date END,phone=COALESCE($2,phone),email=CASE WHEN email IS NULL OR email='' THEN COALESCE($3,email) ELSE email END,updated_at=$4 WHERE id=$5 RETURNING id,name,cpf,birth_date,phone", [birthDate || null, phone || null, extras.email || null, now, existing.id])).rows[0]
          : (await client.query("INSERT INTO clients (owner_id,name,normalized_name,cpf,birth_date,phone,email,city,notes,source_row,created_at,updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'Simulador',$10,$10) RETURNING id,name,cpf,birth_date,phone", [user.ownerKey, name, norm(name), cpf, birthDate || null, phone || null, extras.email || null, extras.cidade || null, `Proposta do simulador enviada por ${vendedor}`, now])).rows[0];
        const notes = JSON.stringify({ agreement: 'Veículo', simulador: true, modalidade });
        const operation = (await client.query("INSERT INTO operations (owner_id,assigned_user_id,client_id,bank,original_product,category,producer,origin,value_cents,installment_cents,term,operation_date,status,vehicle_plate,vehicle_value_cents,financed_value_cents,down_payment_cents,notes,created_at,updated_at) VALUES ($1,$2,$3,NULL,$4,$4,$5,'Simulador',$6,$7,$8,$9,'financiamentos',$10,$11,$6,$12,$13,$14,$14) RETURNING id",
          [user.ownerKey, assignedUserId, customer.id, produto, vendedor, Math.round(financiado * 100), Math.round(parcela * 100), prazo, today, extras.vehiclePlate || null, Math.round(valorVeiculo * 100), Math.round(entrada * 100), notes, now])).rows[0];
        const payload = {
          bank: '', name: customer.name, cpf: customer.cpf || cpf, birthDate: customer.birth_date || birthDate, phone: customer.phone || phone,
          product: produto, operationType: tipo, guaranteeType: refin ? 'Veículo' : '', modalidade,
          vehicleValue: valorVeiculo, downPayment: entrada, financedValue: financiado, desiredCredit: credito, loanValue: 0, value: financiado,
          returnAt: '', returnReason: '', returnNotes: '', returnStatus: '', lastConversation: extras.obs, history: [],
          vendedor, simulacao, ...extras,
        };
        const row = (await client.query("INSERT INTO deals (owner_id,assigned_user_id,client_id,operation_id,title,payload_json,stage,status,updated_at,created_at,needs_completion,source,probability) VALUES ($1,$2,$3,$4,$5,$5,'financiamentos','aberto',$6,$6,0,'Simulador',0) RETURNING id",
          [user.ownerKey, assignedUserId, customer.id, operation.id, JSON.stringify(payload), now])).rows[0];
        await client.query("INSERT INTO deal_history (owner_id,deal_id,operation_id,event_type,description,after_json,source,created_at) VALUES ($1,$2,$3,'criacao',$4,$5,'Simulador',$6)",
          [user.ownerKey, row.id, operation.id, `Proposta de ${nomeModalidade(modalidade).toLowerCase()} enviada pelo simulador (${vendedor}).`, JSON.stringify({ stage: 'financiamentos', modalidade, prazo }), now]);
        return { id: Number(row.id) };
      });
      return json({ ok: true, id: deal.id }, 201);
    } catch (error) {
      console.error('Simulador: falha ao enviar proposta.', error);
      return json({ error: 'Não foi possível enviar a proposta agora. Tente novamente em instantes.' }, 500);
    }
  }
  return json({ error: 'Ação desconhecida.' }, 400);
}
