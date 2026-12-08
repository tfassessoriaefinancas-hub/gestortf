// Regras da Carteira: categorias, tipos de operação, situação e telefones.
// Funções puras, usadas pela tela e pelos testes.

export const CARTEIRA_CATEGORIES = [
  'INSS', 'FGTS', 'Consórcio', 'Financiamento', 'Crédito com Garantia', 'Proteção Veicular',
  'Consignado Público', 'Bolsa Família / Auxílio', 'Crédito Pessoal / Outros',
] as const;
export type CarteiraCategory = typeof CARTEIRA_CATEGORIES[number];
export const CARTEIRA_SHORT: Record<CarteiraCategory, string> = {
  'INSS': 'INSS', 'FGTS': 'FGTS', 'Consórcio': 'Consórcio', 'Financiamento': 'Financiamento',
  'Crédito com Garantia': 'Crédito com garantia', 'Proteção Veicular': 'Proteção veicular', 'Consignado Público': 'Servidor público',
  'Bolsa Família / Auxílio': 'Bolsa Família', 'Crédito Pessoal / Outros': 'Crédito pessoal',
};
export const INSS_TYPES = [
  'Contrato novo', 'Margem / Aumento', 'Portabilidade', 'Portabilidade + Refin', 'Refinanciamento',
  'Refin Agregação/Junção', 'Redução de parcela', 'Cartão benefício/consignado', 'Saque cartão / complementar',
] as const;

export const normalizeText = (value: unknown) => String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();

/** Category from the product, the stored category and the bank. */
export function carteiraCategory(product: string, operationType = '', bank = ''): CarteiraCategory {
  const o = normalizeText(`${product} ${operationType}`);
  const b = normalizeText(bank);
  const p = normalizeText(product), t = normalizeText(operationType);
  // Refinanciamento lançado como financiamento ou de veículo é crédito com garantia.
  if (/REFIN|REFINAC/.test(p) && /(?<!RE)FINANCIAMENTO|VEIC|VEIV|GARANTIA/.test(`${p} ${t}`)) return 'Crédito com Garantia';
  // A categoria já definida nas planilhas (base histórica) prevalece.
  const exact = CARTEIRA_CATEGORIES.find(cat => normalizeText(cat) === t);
  if (exact) return exact;
  if (/PROTECAO|EVOGARD|\bAGV\b/.test(o) || /EVOGARD/.test(b)) return 'Proteção Veicular';
  if (/CONSORC/.test(o)) return 'Consórcio';
  if (/REFIN\w* (DE )?VEIC|GARANTIA|\bCGI\b|REFIN.*AUTO|HOME EQUITY/.test(o)) return 'Crédito com Garantia';
  if (/IMOV|IMOBILIARI/.test(o)) return 'Financiamento';
  if (/(?<!RE)FINANC|\bCDC\b|FINAN SAUDE/.test(o)) return 'Financiamento';
  if (/FG+TS|FEGTS|ANIVER/.test(o)) return 'FGTS';
  if (/BOLSA|AUXILIO|AUX BRASIL/.test(o)) return 'Bolsa Família / Auxílio';
  if (/SIAPE|FEDERAL|PREFEITURA|MARINHA|EXERCITO|SEGURIDADE|GOVERNO|SERVIDOR|ESTADUAL|MUNICIPAL|\bPMA\b/.test(o)) return 'Consignado Público';
  if (/ENEL|ENERGIA|COSERN|PESSOAL|MICROCRED|CREDITO DO TRABALHADOR|\bCLT\b|CONTA|SAUDE|TROCA CREDITO|SEGURO|ASSESSORIA|DEMANDA/.test(o)) return 'Crédito Pessoal / Outros';
  if (/INSS|NSS|LOAS|NOVO|NOO|MOVO|REFIN|RFIN|REIN|PORT|MARG|CART|SAQ|AGREG|JUN|REDU|AUMENTO|PENS|APOSEN|RENOV|5%|BENEF|CONSIGNADO/.test(o)) return 'INSS';
  return 'Crédito Pessoal / Outros';
}

export function inssType(product: string) {
  const o = normalizeText(product);
  const port = /PORT/.test(o), refin = /REFIN|RFIN|REIN\b|RENOV/.test(o);
  if (port && refin) return 'Portabilidade + Refin';
  if (port) return 'Portabilidade';
  if (/AGREG|JUN/.test(o)) return 'Refin Agregação/Junção';
  if (refin) return 'Refinanciamento';
  if (/REDU/.test(o)) return 'Redução de parcela';
  if (/SAQ/.test(o)) return 'Saque cartão / complementar';
  if (/CART/.test(o)) return 'Cartão benefício/consignado';
  if (/AUMENTO|MARG|5%/.test(o)) return 'Margem / Aumento';
  return 'Contrato novo';
}

export type Situation = 'pago' | 'nao' | 'andamento' | 'sem';
export function situation(status: string): Situation {
  const s = normalizeText(status);
  if (!s || s === 'REGISTRO HISTORICO') return 'sem';
  if (/PAGO|FINALIZ|CREDITO ENVIADO|APROVADO|ATIVO|ALOC|CONCLUID/.test(s)) return 'pago';
  if (/DESIST|RECUS|REPROV|CANCEL|SEM MARGEM|INAPTO|NAO ELEG|NEGAD|EXCEDID|EXPIRAD|NAO ACEITO|SEM INTERESSE|FRAUDE|EXCLUID/.test(s)) return 'nao';
  return 'andamento';
}

const DDDS = new Set([11,12,13,14,15,16,17,18,19,21,22,24,27,28,31,32,33,34,35,37,38,41,42,43,44,45,46,47,48,49,51,53,54,55,61,62,63,64,65,66,67,68,69,71,73,74,75,77,79,81,82,83,84,85,86,87,88,89,91,92,93,94,95,96,97,98,99]);
const TF_PHONE = '88997110800';

/** Telefones só com números (DDD + número). Celular antigo ganha o 9; número sem DDD usa o DDD de outro número do mesmo campo, ou 88. */
export function parsePhones(raw: unknown, defaultDdd = '88') {
  if (raw == null) return [];
  const text = String(raw).toUpperCase();
  if (/E\+/.test(text)) return [];
  const tokens: string[] = [];
  for (const part of text.split(/\/|\bOU\b|\bE\b|,|;|\||[A-Z]{2,}/)) {
    const d = part.replace(/\D/g, '');
    if (d.length === 22) tokens.push(d.slice(0, 11), d.slice(11));
    else if (d) tokens.push(d);
  }
  const good: string[] = [], pending: string[] = [];
  let ddd = '';
  for (let d of tokens) {
    d = d.replace(/^0+/, '');
    if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2);
    const area = Number(d.slice(0, 2));
    if (d.length === 11 && DDDS.has(area) && d[2] === '9') { good.push(d); ddd ||= d.slice(0, 2); }
    else if (d.length === 10 && DDDS.has(area)) { good.push('6789'.includes(d[2]) ? `${d.slice(0, 2)}9${d.slice(2)}` : d); ddd ||= d.slice(0, 2); }
    else if (d.length === 9 && d[0] === '9') pending.push(d);
    else if (d.length === 8) pending.push('6789'.includes(d[0]) ? `9${d}` : d);
  }
  for (const d of pending) good.push(`${ddd || defaultDdd}${d}`);
  return [...new Set(good)].filter(phone => phone !== TF_PHONE);
}
export const isMobile = (phone: string) => phone.length === 11;
export const formatPhone = (phone: string) => phone.length === 11 ? `(${phone.slice(0, 2)}) ${phone.slice(2, 7)}-${phone.slice(7)}` : phone.length === 10 ? `(${phone.slice(0, 2)}) ${phone.slice(2, 6)}-${phone.slice(6)}` : phone;
export const whatsappLink = (phone: string, text = '') => `https://wa.me/55${phone}${text ? `?text=${encodeURIComponent(text)}` : ''}`;

export const firstName = (name: string) => { const p = (name || '').trim().split(/\s+/)[0] || ''; return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase(); };
export const titleName = (name: string) => (name || '').toLowerCase().replace(/(^|\s)(\S)/g, (_m, a: string, b: string) => a + b.toUpperCase()).replace(/\b(Da|De|Do|Das|Dos|E)\b/g, m => m.toLowerCase());
export const initials = (name: string) => { const p = (name || '').split(/\s+/).filter(w => w.length > 2); return (((p[0] || '?')[0] || '') + ((p[p.length - 1] || '')[0] || '')).toUpperCase(); };

export type CarteiraTemplate = { id: string; cat: string; nome: string; txt: string };
export const CARTEIRA_SIGNATURE = '\n\nThiago Oliveira\nTF Assessoria & Finanças, melhor que banco!';
export function fillTemplate(text: string, values: { nome: string; banco?: string; corretor?: string }) {
  return (text + CARTEIRA_SIGNATURE).replace(/\{nome\}/gi, firstName(values.nome)).replace(/\{banco\}/gi, values.banco || '').replace(/\{corretor\}/gi, firstName(values.corretor || ''));
}
export const DEFAULT_CARTEIRA_TEMPLATES: CarteiraTemplate[] = [
  { id: 'g-bomdia', cat: '', nome: 'Bom dia, à disposição', txt: 'Bom dia, {nome}! Tudo bem? Aqui é o Thiago, da TF Assessoria & Finanças.\n\nPassando só para me colocar à sua disposição. Se precisar de qualquer orientação ou quiser que eu veja alguma coisa para você, é só me chamar aqui, viu?' },
  { id: 'g-boatarde', cat: '', nome: 'Boa tarde, à disposição', txt: 'Boa tarde, {nome}! Tudo certo por aí? Aqui é o Thiago, da TF.\n\nEstou passando para lembrar que pode contar comigo para o que precisar: empréstimo, cartão, FGTS, financiamento ou só uma orientação mesmo. Fico à disposição!' },
  { id: 'g-posvenda', cat: '', nome: 'Pós-venda: está tudo certo?', txt: 'Oi, {nome}! Aqui é o Thiago, da TF Assessoria & Finanças.\n\nQueria saber se ficou tudo certo com o seu último contrato e se você está precisando de mais alguma coisa. Qualquer dúvida, me chama.' },
  { id: 'g-niver', cat: '', nome: 'Aniversário', txt: 'Parabéns, {nome}! Aqui é o Thiago, da TF Assessoria & Finanças.\n\nQue Deus abençoe o seu novo ano com muita saúde, paz e conquistas. Obrigado pela confiança de sempre!' },
  { id: 'g-diag', cat: '', nome: 'Diagnóstico de CPF', txt: 'Olá, {nome}! Aqui é o Thiago, da TF Assessoria & Finanças.\n\nSe você está com dificuldade de conseguir crédito ou com o nome travado, eu faço um diagnóstico completo do seu CPF e monto um plano para destravar. Quer que eu te explique como funciona?' },
  { id: 'inss-margem', cat: 'INSS', nome: 'INSS: aumento de margem liberado', txt: 'Oi, {nome}! Tudo bem? Aqui é o Thiago, da TF Assessoria & Finanças.\n\nPassando para te avisar que o aumento da margem do INSS já está disponível para digitação. Gostaria de verificar se você tem margem nova, alguma oportunidade ou um refinanciamento liberado. Posso consultar para você? É sem compromisso.' },
  { id: 'inss-oport', cat: 'INSS', nome: 'INSS: verificar oportunidades', txt: 'Olá, {nome}! Aqui é o Thiago, da TF.\n\nEstou revisando os benefícios dos meus clientes e queria ver o seu: se tem margem nova, se dá para refinanciar e liberar um troco, ou se dá para fazer portabilidade e baixar a parcela. Posso fazer essa consulta para você?' },
  { id: 'inss-port', cat: 'INSS', nome: 'INSS: portabilidade para baixar parcela', txt: 'Oi, {nome}! Aqui é o Thiago, da TF Assessoria & Finanças.\n\nVi aqui que dá para analisar os seus contratos do consignado e trazer para uma taxa menor. Muitas vezes a parcela cai ou ainda sobra um troco. Quer que eu faça essa análise para você?' },
  { id: 'inss-cartao', cat: 'INSS', nome: 'INSS: cartão benefício e saque', txt: 'Oi, {nome}! Aqui é o Thiago, da TF.\n\nVocê pode ter limite disponível no cartão consignado ou no cartão benefício, com saque descontado direto no benefício. Quer que eu veja quanto está liberado para você?' },
  { id: 'fgts-1', cat: 'FGTS', nome: 'FGTS: saldo novo para antecipar', txt: 'Oi, {nome}! Tudo bem? Aqui é o Thiago, da TF Assessoria & Finanças.\n\nVocê já antecipou o FGTS com a gente. Como entra depósito todo mês, pode ter saldo novo para antecipar de novo, sem parcela no salário. Quer que eu consulte para você?' },
  { id: 'fgts-2', cat: 'FGTS', nome: 'FGTS: lembrete do saque-aniversário', txt: 'Olá, {nome}! Aqui é o Thiago, da TF.\n\nPassando para lembrar que, se você precisar de um dinheiro agora, dá para antecipar os próximos saques-aniversário do FGTS. Me manda um oi que eu faço a simulação.' },
  { id: 'cons-1', cat: 'Consórcio', nome: 'Consórcio: acompanhamento', txt: 'Oi, {nome}! Aqui é o Thiago, da TF Assessoria & Finanças.\n\nPassando para saber como está o seu consórcio e se ficou alguma dúvida sobre assembleia, lance ou contemplação. Estou à disposição para te ajudar no que precisar.' },
  { id: 'cons-2', cat: 'Consórcio', nome: 'Consórcio: indicação', txt: 'Olá, {nome}! Aqui é o Thiago, da TF.\n\nSe algum familiar ou amigo seu estiver pensando em casa ou carro, eu ajudo a montar um plano de consórcio que caiba no bolso. Pode passar o meu contato. Obrigado pela confiança!' },
  { id: 'fin-1', cat: 'Financiamento', nome: 'Financiamento: acompanhamento', txt: 'Oi, {nome}! Aqui é o Thiago, da TF Assessoria & Finanças.\n\nPassando para saber se está tudo certo com o seu financiamento. Se estiver pensando em trocar de veículo ou quiser ver se dá para melhorar a parcela, é só me chamar que eu analiso em vários bancos.' },
  { id: 'gar-1', cat: 'Crédito com Garantia', nome: 'Crédito com garantia', txt: 'Oi, {nome}! Aqui é o Thiago, da TF.\n\nUsando o seu veículo ou imóvel como garantia, dá para conseguir crédito com taxa bem menor e prazo maior que o empréstimo pessoal. Quer que eu faça uma simulação para você?' },
  { id: 'prot-1', cat: 'Proteção Veicular', nome: 'Proteção veicular: acompanhamento', txt: 'Olá, {nome}! Aqui é o Thiago, da TF Assessoria & Finanças.\n\nPassando para saber se está tudo certo com a proteção do seu veículo. Se quiser revisar a cobertura ou incluir outro carro ou moto, me chama que eu faço a cotação.' },
  { id: 'pub-1', cat: 'Consignado Público', nome: 'Servidor público: margem e portabilidade', txt: 'Oi, {nome}! Aqui é o Thiago, da TF.\n\nPara servidor, estamos com boas condições de consignado e de portabilidade. Quer que eu veja se você tem margem nova ou se dá para reduzir a sua parcela atual?' },
  { id: 'bf-1', cat: 'Bolsa Família / Auxílio', nome: 'Bolsa Família: à disposição', txt: 'Oi, {nome}! Tudo bem? Aqui é o Thiago, da TF Assessoria & Finanças.\n\nPassando para me colocar à disposição. Se você precisar de orientação sobre crédito, conta ou organizar as finanças da casa, pode me chamar que eu te ajudo.' },
  { id: 'cp-1', cat: 'Crédito Pessoal / Outros', nome: 'Crédito pessoal', txt: 'Olá, {nome}! Aqui é o Thiago, da TF Assessoria & Finanças.\n\nEstou com opções de crédito pessoal, inclusive com parcela na conta de energia. Quer que eu veja quanto você consegue liberar?' },
];

/** Product used for the Kanban card when the client is taken to Atendimento. */
export function kanbanProductFor(category: string) {
  return ({
    'INSS': 'Consignado INSS', 'FGTS': 'FGTS', 'Consórcio': 'Consórcio', 'Financiamento': 'Financiamento',
    'Crédito com Garantia': 'Crédito com garantia', 'Proteção Veicular': 'Proteção Auto',
    'Consignado Público': 'Consignado Federal (SIAPE)', 'Bolsa Família / Auxílio': 'Assessoria Financeira', 'Crédito Pessoal / Outros': 'Assessoria Financeira',
  } as Record<string, string>)[category] || 'Assessoria Financeira';
}
