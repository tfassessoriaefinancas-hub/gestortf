import { randomBytes } from 'node:crypto';
import { sameOrigin } from '@/lib/request-origin';
import { mesmoNumero } from '@/lib/robo-texto';
import { REGRAS_PADRAO } from '@/lib/robo-base';
import { avisarCelular, chavePublica, lerAssinatura } from '@/lib/robo-aviso';
import { enviarCampanha, pedirAprovacao, repetirFalhas, situacaoDaCampanha, sugerirClientes } from '@/lib/robo-campanha';
import { apagarConversas, gravar, guardarAparelho, lerConversa, lerFichaDe, semFicha, listarContatos, mudarContato } from '@/lib/robo-banco';
import { apontarNumero, baixarMidia, CHAVES, diagnostico, enviarTexto, lerConfig, MODELOS, regras, salvarConfig, situacaoDoGasto, testarIA, testarWhatsapp, type Config } from '@/lib/robo';
import { montarFicha } from '@/lib/robo-ficha';
import { getTfOwner } from '../../../chatgpt-auth';

export const maxDuration = 90;
type Ctx = { params: Promise<{ acao: string }> };
const json = (d: unknown, status = 200) => Response.json(d, { status, headers: { 'cache-control': 'no-store' } });
const erro = (e: unknown) => e instanceof Error ? e.message : 'Falha desconhecida';

async function situacao(c: Config) {
  const testar = async (tem: boolean, f: () => Promise<string>) => { if (!tem) return { ok: false, texto: 'falta a chave' }; try { return { ok: true, texto: await f() }; } catch (e) { return { ok: false, texto: erro(e) }; } };
  const [ia, whatsapp] = await Promise.all([
    testar(Boolean(c.ANTHROPIC_API_KEY), async () => { await testarIA(c); return 'funcionando'; }),
    testar(Boolean(c.WHATSAPP_TOKEN), async () => { const d = await testarWhatsapp(c); return `funcionando (${d.display_phone_number || '9459'})`; }),
  ]);
  return { ligado: c.LIGADO === '1', ia, whatsapp, modelo: c.MODELO || MODELOS[0], video: c.VIDEO_DESBLOQUEIO || '', anuencia: c.VIDEO_ANUENCIA || '', meuNumero: c.MEU_NUMERO || '', chat: c.TELEGRAM_CHAT_ID || '', gasto: await situacaoDoGasto(c),
    salvas: Object.fromEntries(CHAVES.map(k => [k, Boolean(c[k])])) };
}

export async function GET(request: Request, { params }: Ctx) {
  if (!await getTfOwner()) return json({ erro: 'Entre no Gestão TF.' }, 401);
  const { acao } = await params, q = new URL(request.url).searchParams;
  if (acao === 'contatos') return json({ contatos: await listarContatos() });
  if (acao === 'conversa') {
    const contato = (q.get('contato') || '').replace(/\D/g, ''), [mensagens, ficha] = await Promise.all([lerConversa(contato), lerFichaDe(contato)]);
    return json({ mensagens, ficha, contato_pedido: contato });
  }
  if (acao === 'pendentes') {
    const c = await lerConfig();
    return json({ contatos: (await semFicha()).filter(n => !mesmoNumero(c.MEU_NUMERO, n)) });
  }
  if (acao === 'midia') {
    const id = q.get('id') || '';
    if (!/^\d{5,30}$/.test(id)) return json({ erro: 'Arquivo inválido.' }, 400);
    try {
      const { dados, mime } = await baixarMidia(await lerConfig(), id);
      // Arquivo vem do cliente: só imagem, áudio, vídeo e PDF abrem no navegador; o resto baixa.
      const seguro = /^(image\/(jpeg|png|webp|gif)|audio\/|video\/|application\/pdf$)/.test(mime);
      return new Response(new Uint8Array(dados), { headers: { 'content-type': seguro ? mime : 'application/octet-stream', 'x-content-type-options': 'nosniff', 'cache-control': 'private, max-age=3600', ...(seguro ? {} : { 'content-disposition': 'attachment' }) } });
    } catch { return json({ erro: 'Arquivo não encontrado.' }, 404); }
  }
  if (acao === 'config') return json(await situacao(await lerConfig()));
  if (acao === 'diagnostico') return json(await diagnostico(await lerConfig()));
  if (acao === 'campanha') try { return json(await situacaoDaCampanha(await lerConfig())); } catch (e) { return json({ erro: erro(e) }, 502); }
  if (acao === 'sugestao') try { return json({ clientes: await sugerirClientes(await lerConfig()) }); } catch (e) { return json({ erro: erro(e) }, 502); }
  if (acao === 'aviso') return json({ chave: await chavePublica() });
  if (acao === 'regras') return json({ texto: regras(await lerConfig()) });
  return json({ erro: 'Não encontrado.' }, 404);
}

export async function POST(request: Request, { params }: Ctx) {
  if (!await getTfOwner()) return json({ erro: 'Entre no Gestão TF.' }, 401);
  if (!sameOrigin(request)) return json({ erro: 'Origem não permitida.' }, 403);
  const { acao } = await params;
  const b = await request.json().catch(() => ({})) as Record<string, unknown>;
  const contato = String(b.contato || '').replace(/\D/g, '');
  if (acao === 'enviar') {
    const texto = String(b.texto || '').trim();
    if (!contato || !texto) return json({ ok: false, erro: 'Mensagem vazia.' }, 400);
    // Pausa antes de enviar: o robô não atravessa a resposta de quem assumiu a conversa.
    await mudarContato(contato, { pausado: true });
    try { await enviarTexto(await lerConfig(), contato, texto); }
    catch (e) { return json({ ok: false, erro: `O WhatsApp recusou o envio: ${erro(e)}. Se o cliente não escreve há mais de 24 horas, só dá para responder depois que ele mandar mensagem.` }, 502); }
    await gravar(contato, 'assistant', texto, 'humano');
    return json({ ok: true });
  }
  if (acao === 'robo') {
    await mudarContato(contato, b.ligar ? { pausado: false, encaminhado: '' } : { pausado: true });
    return json({ ok: true });
  }
  if (acao === 'apagar') return await apagarConversas((Array.isArray(b.contatos) ? b.contatos : []).map(n => String(n).replace(/\D/g, '')).filter(Boolean).slice(0, 500)) ? json({ ok: true }) : json({ erro: 'Conversa não encontrada.' }, 404);
  if (acao === 'ficha') try { return json({ ficha: await montarFicha(await lerConfig(), contato) }); } catch (e) { return json({ erro: erro(e) }, 502); }
  if (acao === 'marcar') {
    await mudarContato(contato, { marcada: b.naoLida === true, ...(b.naoLida === true ? {} : { nao_lidas: 0 }) });
    return json({ ok: true });
  }
  if (acao === 'campanha') {
    try {
      const c = await lerConfig(), origem = new URL(request.url).origin;
      if (b.aprovar === true) await pedirAprovacao(c, origem);
      else if (b.repetir === true) await repetirFalhas(c, origem);
      else if (b.teste === true || b.cliente === true) {
        const para = String(b.para || '').replace(/\D/g, '').replace(/^(?=\d{10,11}$)/, '55');
        if (!/^55\d{10,11}$/.test(para)) return json({ erro: 'confira o número: DDD e telefone.' }, 400);
        await enviarCampanha(c, origem, para, String(b.nome || '').trim().slice(0, 40) || 'cliente', b.cliente === true);
        return json({ ok: true, ...(b.teste === true ? await situacaoDaCampanha(c) : {}) });
      } else return json({ erro: 'Pedido inválido.' }, 400);
      return json(await situacaoDaCampanha(c));
    } catch (e) { return json({ erro: erro(e) }, 502); }
  }
  if (acao === 'aviso') {
    const aparelho = lerAssinatura(b.aparelho);
    if (!aparelho) return json({ erro: 'Este aparelho não aceitou os avisos.' }, 400);
    await guardarAparelho(aparelho);
    if (b.teste && !await avisarCelular(await lerConfig(), { titulo: 'Atendimento TF', texto: 'Avisos ligados. Quando chegar mensagem de cliente, aparece aqui.' }, aparelho.endpoint)) return json({ erro: 'O aviso de teste não saiu.' }, 502);
    return json({ ok: true });
  }
  if (acao === 'kanban') { // o cartão é criado por /api/deals; aqui só fica a marca na conversa
    const id = Number(b.id);
    if (!contato || !Number.isSafeInteger(id) || id < 1) return json({ erro: 'Cartão inválido.' }, 400);
    await mudarContato(contato, { kanban: id });
    return json({ ok: true });
  }
  if (acao === 'regras') {
    if (b.original) { await salvarConfig({ REGRAS: REGRAS_PADRAO }); return json({ texto: REGRAS_PADRAO }); }
    const texto = String(b.texto || '').replace(/\r\n/g, '\n').trim();
    if (texto.length < 200) return json({ erro: 'o texto ficou curto demais.' }, 400);
    await salvarConfig({ REGRAS: texto });
    return json({ texto });
  }
  if (acao === 'config') {
    try {
      if (b.salvar && typeof b.salvar === 'object') {
        const v = b.salvar as Record<string, unknown>, novos: Config = {};
        for (const k of ['ANTHROPIC_API_KEY', 'WHATSAPP_TOKEN', 'META_APP_SECRET', 'GROQ_API_KEY', 'TELEGRAM_BOT_TOKEN'] as const) if (String(v[k] || '').trim()) novos[k] = String(v[k]).trim();
        novos.VIDEO_DESBLOQUEIO = String(v.VIDEO_DESBLOQUEIO || '').trim(); novos.VIDEO_ANUENCIA = String(v.VIDEO_ANUENCIA || '').trim(); novos.TELEGRAM_CHAT_ID = String(v.TELEGRAM_CHAT_ID || '').trim();
        if ([novos.VIDEO_DESBLOQUEIO, novos.VIDEO_ANUENCIA].some(l => l && !/^https:\/\//.test(l))) return json({ erro: 'o link do vídeo precisa começar com https://' }, 400);
        novos.MEU_NUMERO = String(v.MEU_NUMERO || '').replace(/\D/g, '');
        if (novos.MEU_NUMERO && !/^(55)?\d{10,11}$/.test(novos.MEU_NUMERO)) return json({ erro: 'confira o seu número: DDD e telefone.' }, 400);
        if (mesmoNumero(novos.MEU_NUMERO, '88981399459')) return json({ erro: 'o número do assistente é o do seu celular, não o do robô.' }, 400);
        const limite = Number(String(v.LIMITE_REAIS || '').replace(',', '.'));
        if (!(limite >= 1 && limite <= 1000)) return json({ erro: 'o limite do mês precisa ser um valor de R$ 1 a R$ 1.000.' }, 400);
        novos.LIMITE_REAIS = String(limite);
        if (MODELOS.includes(String(v.MODELO))) novos.MODELO = String(v.MODELO);
        await salvarConfig(novos);
      } else if (typeof b.ligar === 'boolean') {
        let c = await lerConfig();
        if (b.ligar) {
          const s = await situacao(c);
          if (!s.ia.ok) return json({ erro: `Inteligência: ${s.ia.texto}` }, 400);
          if (!s.whatsapp.ok) return json({ erro: `WhatsApp: ${s.whatsapp.texto}` }, 400);
          if (!c.META_APP_SECRET) return json({ erro: 'falta a chave secreta do app do Meta.' }, 400);
          if (!c.VERIFY_TOKEN) { await salvarConfig({ VERIFY_TOKEN: randomBytes(24).toString('hex') }); c = await lerConfig(); }
          await apontarNumero(c, `https://${request.headers.get('host')}`);
        }
        await salvarConfig({ LIGADO: b.ligar ? '1' : '0' });
      }
      return json(await situacao(await lerConfig()));
    } catch (e) { return json({ erro: erro(e) }, 502); }
  }
  return json({ erro: 'Não encontrado.' }, 404);
}
