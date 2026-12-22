import { randomBytes } from 'node:crypto';
import { env } from '@/lib/runtime';
import { sameOrigin } from '@/lib/request-origin';
import { REGRAS_PADRAO } from '@/lib/robo-base';
import { apontarNumero, baixarMidia, CHAVES, enviarTexto, gravar, lerConfig, MODELOS, prepararBanco, regras, salvarConfig, testarIA, testarWhatsapp, type Config } from '@/lib/robo';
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
  return { ligado: c.LIGADO === '1', ia, whatsapp, modelo: c.MODELO || MODELOS[0], video: c.VIDEO_DESBLOQUEIO || '', chat: c.TELEGRAM_CHAT_ID || '',
    salvas: Object.fromEntries(CHAVES.map(k => [k, Boolean(c[k])])) };
}

export async function GET(request: Request, { params }: Ctx) {
  if (!await getTfOwner()) return json({ erro: 'Entre no Gestão TF.' }, 401);
  const { acao } = await params, q = new URL(request.url).searchParams;
  await prepararBanco();
  if (acao === 'contatos') {
    const { results } = await env.DB.prepare(`SELECT ct.contato, ct.nome, ct.pausado, ct.encaminhado, m.texto as ultima, m.criado as quando, m.id as ultimo_id,
      (SELECT MAX(criado) FROM robo_mensagens WHERE contato=ct.contato AND papel='user') as ultima_cliente,
      (SELECT COUNT(*) FROM robo_mensagens WHERE contato=ct.contato AND papel='user' AND id>ct.lido_ate) as nao_lidas
      FROM robo_contatos ct JOIN robo_mensagens m ON m.id=(SELECT MAX(id) FROM robo_mensagens WHERE contato=ct.contato) ORDER BY m.id DESC LIMIT 500`).all();
    return json({ contatos: results.map(r => ({ ...r, quando: Number(r.quando) / 1000, ultima_cliente: Number(r.ultima_cliente || 0) / 1000, nao_lidas: Number(r.nao_lidas), robo_pausado: Boolean(r.pausado) })) });
  }
  if (acao === 'conversa') {
    const contato = q.get('contato') || '';
    const { results } = await env.DB.prepare('SELECT * FROM (SELECT id,papel,texto,criado,origem,midia FROM robo_mensagens WHERE contato=? ORDER BY id DESC LIMIT 400) t ORDER BY id').bind(contato).all();
    if (results.length) await env.DB.prepare('UPDATE robo_contatos SET lido_ate=? WHERE contato=? AND lido_ate<?').bind(results.at(-1)!.id, contato, results.at(-1)!.id).run();
    return json({ mensagens: results.map(r => ({ ...r, criado: Number(r.criado) / 1000 })) });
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
  if (acao === 'regras') return json({ texto: regras(await lerConfig()) });
  return json({ erro: 'Não encontrado.' }, 404);
}

export async function POST(request: Request, { params }: Ctx) {
  if (!await getTfOwner()) return json({ erro: 'Entre no Gestão TF.' }, 401);
  if (!sameOrigin(request)) return json({ erro: 'Origem não permitida.' }, 403);
  const { acao } = await params;
  const b = await request.json().catch(() => ({})) as Record<string, unknown>;
  const contato = String(b.contato || '').replace(/\D/g, '');
  await prepararBanco();
  if (acao === 'enviar') {
    const texto = String(b.texto || '').trim();
    if (!contato || !texto) return json({ ok: false, erro: 'Mensagem vazia.' }, 400);
    // Pausa antes de enviar: o robô não atravessa a resposta de quem assumiu a conversa.
    await env.DB.prepare('UPDATE robo_contatos SET pausado=1 WHERE contato=?').bind(contato).run();
    try { await enviarTexto(await lerConfig(), contato, texto); }
    catch (e) { return json({ ok: false, erro: `O WhatsApp recusou o envio: ${erro(e)}. Se o cliente não escreve há mais de 24 horas, só dá para responder depois que ele mandar mensagem.` }, 502); }
    await gravar(contato, 'assistant', texto, 'humano');
    return json({ ok: true });
  }
  if (acao === 'robo') {
    if (b.ligar) await env.DB.prepare("UPDATE robo_contatos SET pausado=0,encaminhado='' WHERE contato=?").bind(contato).run();
    else await env.DB.prepare('UPDATE robo_contatos SET pausado=1 WHERE contato=?').bind(contato).run();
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
        novos.VIDEO_DESBLOQUEIO = String(v.VIDEO_DESBLOQUEIO || '').trim(); novos.TELEGRAM_CHAT_ID = String(v.TELEGRAM_CHAT_ID || '').trim();
        if (novos.VIDEO_DESBLOQUEIO && !/^https:\/\//.test(novos.VIDEO_DESBLOQUEIO)) return json({ erro: 'o link do vídeo precisa começar com https://' }, 400);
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
