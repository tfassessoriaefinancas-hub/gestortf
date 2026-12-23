import 'server-only';
import { baixarMidia, chamarClaude, textoDe, type Config } from './robo';
import * as banco from './robo-banco';
import { lerFicha, PEDIDO, type Ficha } from './robo-ficha-campos';

const TIPOS = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'];
/** Lê os documentos do cliente e deixa os dados fixados no alto da conversa. Fica só no painel: nada disso vai para o cliente. */
export async function montarFicha(c: Config, contato: string): Promise<Ficha> {
  const arquivos = await banco.documentosDe(contato), blocos: unknown[] = [];
  let total = 0;
  for (const m of arquivos) {
    try {
      const { dados, mime } = await baixarMidia(c, String(JSON.parse(m.midia).id));
      if (!TIPOS.includes(mime) || dados.length > 4.5e6 || total + dados.length > 18e6) continue;
      total += dados.length;
      blocos.push({ type: mime === 'application/pdf' ? 'document' : 'image', source: { type: 'base64', media_type: mime, data: dados.toString('base64') } });
    } catch (e) { console.error('Robô TF: documento não baixado:', e instanceof Error ? e.message : e); }
  }
  const conversa = (await banco.historico(contato, 80)).map(l => `${l.papel === 'user' ? 'Cliente' : 'TF'}: ${l.texto}`).join('\n').slice(-24_000);
  const pedido = [...blocos, { type: 'text', text: `<conversa>\n${conversa}\n</conversa>\n\n${PEDIDO}` }];
  const ficha = lerFicha(textoDe(await chamarClaude(c, null, [{ role: 'user', content: pedido }], 4000)), contato, Number(arquivos.at(-1)?._id || 0));
  if (!ficha) throw new Error('Ainda não há dados do cliente nesta conversa.');
  await banco.guardarFicha(contato, ficha);
  return ficha;
}
