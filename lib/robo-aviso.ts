import 'server-only';
import webpush from 'web-push';
import { lerConfig, salvarConfig, type Config } from './robo';
import * as banco from './robo-banco';
import { semDados } from './robo-texto';

/* Avisos na tela do celular (mesmo bloqueado) quando chega mensagem no 9459.
   As chaves de envio são geradas uma vez e ficam cifradas no banco, como as outras. */

type Chaves = { publicKey: string; privateKey: string };
const lerChaves = (c: Config): Chaves | null => { try { const k = JSON.parse(c.AVISO_CHAVES || ''); return k.publicKey && k.privateKey ? k : null; } catch { return null; } };
export async function chavePublica() {
  const atual = lerChaves(await lerConfig());
  if (atual) return atual.publicKey;
  const novas = webpush.generateVAPIDKeys();
  await salvarConfig({ AVISO_CHAVES: JSON.stringify(novas) });
  return novas.publicKey;
}

/** Só os serviços de aviso do Google, Apple, Microsoft e Mozilla: o servidor não chama endereço qualquer. */
const PERMITIDOS = /^(fcm\.googleapis\.com|android\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com)$/;
export function lerAssinatura(v: unknown): banco.Assinatura | null {
  const a = v as Partial<banco.Assinatura> | null;
  try {
    const u = new URL(String(a?.endpoint || ''));
    if (u.protocol !== 'https:' || u.port || !PERMITIDOS.test(u.hostname) || !a?.keys?.p256dh || !a.keys.auth) return null;
    return { endpoint: u.href, keys: { p256dh: String(a.keys.p256dh), auth: String(a.keys.auth) } };
  } catch { return null; }
}

export type Aviso = { titulo: string; texto: string; contato?: string };
export async function avisarCelular(c: Config, aviso: Aviso, so?: string) {
  const chaves = lerChaves(c);
  if (!chaves) return 0;
  const corpo = JSON.stringify({ ...aviso, titulo: aviso.titulo.slice(0, 80), texto: semDados(aviso.texto).slice(0, 140) });
  const enviados = await Promise.all((await banco.lerAparelhos()).filter(a => !so || a.endpoint === so).map(async a => {
    try {
      const d = webpush.generateRequestDetails(a, corpo, { vapidDetails: { subject: 'https://gestortf.vercel.app', ...chaves }, TTL: 6 * 3600, urgency: 'high' });
      delete (d.headers as Record<string, unknown>)['Content-Length']; // o próprio envio calcula
      const r = await fetch(d.endpoint, { method: d.method, headers: d.headers as Record<string, string>, body: new Uint8Array(d.body), signal: AbortSignal.timeout(10_000) });
      if (r.status === 404 || r.status === 410) await banco.tirarAparelho(a.endpoint); // o aparelho desligou os avisos
      return r.ok;
    } catch (e) { console.error('Aviso no celular não saiu:', e instanceof Error ? e.message : e); return false; }
  }));
  return enviados.filter(Boolean).length;
}
