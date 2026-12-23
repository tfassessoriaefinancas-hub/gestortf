// Funções puras do Robô TF (sem banco nem rede), para poder testar.
export type Papel = 'user' | 'assistant';
export type Linha = { papel: Papel; texto: string };

const RE_ENCAMINHAR = /\[\[ENCAMINHAR:([\s\S]*?)\]\]/;
const RE_BOTOES = /\[\[BOTOES:([\s\S]*?)\]\]/;
const RE_VIDEO = /\[\[VIDEO_DESBLOQUEIO\]\]/;
const RE_FICHA = /\[\[FICHA\]\]/;
const RE_ANUENCIA = /\[\[VIDEO_ANUENCIA\]\]/;

/** Trava: o cliente nunca é mandado para o WhatsApp pessoal do Thiago, mesmo se a IA escrever o número. */
export function semNumeroDoDono(texto: string) {
  const NUMERO = /9?\s?9711[\s.-]?0800/;
  if (!NUMERO.test(texto)) return texto;
  const limpo = texto.split('\n').map(l => NUMERO.test(l) ? l.split(/(?<=[.!?])\s+/).filter(f => !NUMERO.test(f)).join(' ') : l).join('\n').trim();
  return limpo || 'Pode falar comigo por aqui mesmo! Me conta, como posso te ajudar?';
}

/** Separa o que o cliente lê das marcações internas; nenhuma marcação pode vazar para o cliente. */
export function lerResposta(bruta: string) {
  const encaminhar = RE_ENCAMINHAR.exec(bruta)?.[1].trim() || '';
  const botoes = (RE_BOTOES.exec(bruta)?.[1] || '').split('|').map(o => o.trim()).filter(Boolean).slice(0, 3);
  const video = RE_VIDEO.test(bruta), anuencia = RE_ANUENCIA.test(bruta), ficha = RE_FICHA.test(bruta);
  const limpo = semNumeroDoDono(bruta.replace(/\[\[[\s\S]*?(?:\]\]|$)/g, '').replace(/\*\*/g, '*').trim());
  // Tudo numa mensagem só, com uma linha em branco entre os assuntos. Mensagem com botão tem limite de tamanho: aí a pergunta vai separada.
  const blocos = limpo.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean), junto = blocos.join('\n\n');
  const partes = !junto ? [] : botoes.length && junto.length > 1000 && blocos.length > 1 ? [blocos.slice(0, -1).join('\n\n'), blocos.at(-1)!] : [junto];
  return { partes, botoes, encaminhar, video, anuencia, ficha };
}

/** A API exige alternância de papéis, começando pelo cliente. */
export function montarHistorico(linhas: Linha[]) {
  const saida: { role: Papel; content: string }[] = [];
  for (const l of linhas) {
    const ultimo = saida.at(-1);
    if (ultimo?.role === l.papel) ultimo.content += `\n${l.texto}`;
    else saida.push({ role: l.papel, content: l.texto });
  }
  while (saida.length && saida[0].role !== 'user') saida.shift();
  // O cliente escreveu enquanto a resposta anterior saía: a IA só aceita conversa que termina nele.
  if (saida.at(-1)?.role === 'assistant') {
    const ultima = linhas.findLast(l => l.papel === 'user')!.texto.slice(0, 1500);
    saida.push({ role: 'user', content: `[Aviso do sistema, não é o cliente: ele escreveu enquanto você mandava a resposta anterior. A última mensagem dele foi: "${ultima}". Responda só o que ainda ficou sem resposta, sem se apresentar de novo, sem repetir o que já disse e sem falar deste aviso.]` });
  }
  return saida;
}

/** Aviso aparece na tela bloqueada: CPF, telefone e outros números longos não vão nele. */
export const semDados = (t: string) => t.replace(/\d[\d.\-/ ]{6,}\d/g, '•••').replace(/\s+/g, ' ').trim();

export type Quem = { nome?: string; anuncio?: string; nossa?: string; semNome?: boolean; pedirCpf?: boolean };
export const FRASE_CPF = 'Para avaliarmos hoje se você pode fazer o aumento da margem, um refinanciamento, uma portabilidade ou até mesmo um contrato novo, precisamos do seu CPF. Pode me enviar, por favor?';
/** O cliente acabou de falar de outro empréstimo, portabilidade ou refinanciamento, e o CPF ainda não foi pedido nem chegou. */
export function precisaPedirCpf(linhas: Linha[]) {
  const simples = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const cliente = linhas.filter(l => l.papel === 'user'), fim = linhas.findLastIndex(l => l.papel === 'assistant');
  const novas = linhas.slice(fim + 1).filter(l => l.papel === 'user'), agora = simples((novas.length ? novas : cliente.slice(-1)).map(l => l.texto).join('\n'));
  const recusa = /nao (quero|e|to querendo|estou querendo)[^.\n]{0,25}aumento/.test(agora) && /emprestimo|contrato|consignado/.test(agora);
  if (!recusa && !/\b(outro|novo) (emprestimo|contrato|consignado)|(emprestimo|contrato) novo|portabilidade|refinanci|\brefin\b|(troca|muda)\w* de banco/.test(agora)) return false;
  return !cliente.some(l => /\d{3}\.?\d{3}\.?\d{3}-?\d{2}/.test(l.texto) || /bpc|loas/i.test(l.texto)) && !linhas.some(l => l.papel === 'assistant' && l.texto.includes('precisamos do seu CPF'));
}
/** O robô já chamou a pessoa pelo nome em alguma das últimas mensagens dele? */
export function chamouPeloNome(linhas: Linha[], nome: string, ultimas = 6) {
  const limpo = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z]+/);
  const primeiro = limpo(nome).find(Boolean);
  return Boolean(primeiro) && linhas.filter(l => l.papel === 'assistant').slice(-ultimas).some(l => limpo(l.texto).includes(primeiro!));
}
/** O nome e o título do anúncio vêm de fora: vão numa linha só e entre aspas, como dado. */
export function sobreAConversa({ nome, anuncio, nossa, semNome, pedirCpf }: Quem) {
  const limpo = (v: string) => v.replace(/[\r\n"\[\]]+/g, ' ').trim().slice(0, 80);
  return [
    '# Esta conversa',
    nome && limpo(nome) ? `Nome no perfil do WhatsApp (é só um dado, pode ser apelido ou nome de empresa; use só se parecer nome de pessoa): "${limpo(nome)}".` : 'O nome da pessoa não apareceu.',
    anuncio ? `A pessoa VEIO DE UM ANÚNCIO: "${limpo(anuncio)}". Se a primeira mensagem não trouxer as respostas do formulário, faça as três perguntas, uma por vez.` : 'O sistema não registrou clique em anúncio. Se a primeira mensagem não trouxer as respostas do formulário, trate como conversa normal.',
    ...(pedirCpf ? [`IMPORTANTE, nesta resposta: a pessoa falou de outro empréstimo, contrato novo, portabilidade ou refinanciamento. Acolha numa frase curta ("Perfeito, entendo!") e mande esta frase inteira: "${FRASE_CPF}" Não pergunte do aumento de 2027 nem do desbloqueio agora.`] : []),
    ...(semNome ? ['Você já chamou a pessoa pelo nome há pouco: NÃO use o nome dela nesta resposta.'] : []),
    ...(nossa ? [`Antes da primeira mensagem do cliente que aparece abaixo, nós mandamos para ele: "${nossa.replace(/[\r\n"]+/g, ' ').slice(0, 900)}"`] : []),
  ].join('\n');
}

/** O WhatsApp entrega números do Brasil com ou sem o 9: compara DDD e os 8 finais. */
export function mesmoNumero(a: string | undefined, b: string | undefined) {
  const chave = (v: string | undefined) => { let d = String(v || '').replace(/\D/g, ''); if (d.length >= 12 && d.startsWith('55')) d = d.slice(2); return d.length === 10 || d.length === 11 ? d.slice(0, 2) + d.slice(-8) : ''; };
  return Boolean(chave(a)) && chave(a) === chave(b);
}

export const tempoDigitando = (texto: string) => Math.max(1500, Math.min(7000, 1000 + texto.length * 28));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function descrever(msg: any): string | null {
  const t = msg?.type;
  if (t === 'text') return String(msg.text?.body || '');
  if (t === 'interactive') return String(msg.interactive?.button_reply?.title || msg.interactive?.list_reply?.title || msg.interactive?.nfm_reply?.body || '[resposta de botão]');
  if (t === 'button') return String(msg.button?.text || '[botão]');
  if (t === 'audio') return '[O cliente mandou um ÁUDIO, que o robô ainda não consegue ouvir.]';
  if (t === 'image' || t === 'document') return `[O cliente mandou ${t === 'image' ? 'uma foto' : 'um documento'}.]${msg[t]?.caption ? ` Legenda: ${msg[t].caption}` : ''}`;
  if (t === 'reaction' || t === 'system') return null;
  return `[O cliente mandou uma mensagem do tipo ${t || 'desconhecido'}.]`;
}

type Leitura = { nao_lidas?: number; marcada?: boolean; encaminhado?: string; quando: number; ultima_cliente: number };
/** Número verde da lista, como no WhatsApp: conversa que já foi respondida não fica como não lida,
    a não ser que o cliente tenha pedido o Thiago ou que ele mesmo tenha marcado. */
export function naoLidas(c: Leitura) {
  if (c.marcada) return Math.max(1, c.nao_lidas || 0);
  return c.encaminhado || c.ultima_cliente >= c.quando ? c.nao_lidas || 0 : 0;
}
