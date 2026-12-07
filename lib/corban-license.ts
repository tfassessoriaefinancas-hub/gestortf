import { createPrivateKey, generateKeyPairSync, randomUUID, sign } from 'node:crypto';
import { env } from '@/lib/runtime';

// Gerador de códigos do TF Corban. A chave privada fica só no banco do Gestão TF (app_settings);
// a chave pública é publicada para o TF Corban conferir os códigos.
const PRIVATE_KEY = 'corban_license_private_key', PUBLIC_KEY = 'corban_license_public_key';
export const CORBAN_TEST_URL = 'https://tf-corban.vercel.app';
const DAY = 24 * 60 * 60 * 1000;

const read = async (key: string) => (await env.DB.prepare('SELECT value FROM app_settings WHERE key=?').bind(key).first<{ value: string }>())?.value || '';

export async function corbanKeys() {
  let privateKey = await read(PRIVATE_KEY), publicKey = await read(PUBLIC_KEY);
  if (!privateKey || !publicKey) {
    const pair = generateKeyPairSync('ed25519');
    const priv = pair.privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64');
    const pub = pair.publicKey.export({ format: 'der', type: 'spki' }).toString('base64');
    await env.DB.prepare('INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(PRIVATE_KEY, priv).run();
    await env.DB.prepare('INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(PUBLIC_KEY, pub).run();
    privateKey = await read(PRIVATE_KEY); publicKey = await read(PUBLIC_KEY);
  }
  return { privateKey, publicKey };
}

export type CorbanCodeKind = 'teste' | 'mensal' | 'anual' | 'vitalicio';
export const CORBAN_KINDS: Record<CorbanCodeKind, string> = { teste: 'Teste grátis de 3 dias', mensal: 'Licença de 1 mês', anual: 'Licença de 12 meses', vitalicio: 'Licença sem vencimento' };

const b64url = (buffer: Buffer) => buffer.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export async function createCorbanCode(kind: CorbanCodeKind, email: string, now = Date.now()) {
  const { privateKey } = await corbanKeys();
  const until = kind === 'teste' ? now + 3 * DAY : kind === 'mensal' ? now + 31 * DAY : kind === 'anual' ? now + 366 * DAY : 0;
  // Teste: o código vale para ativar nos mesmos 3 dias. Licenças: 7 dias para ativar.
  const payload = { e: email || '*', a: kind === 'teste' ? until : now + 7 * DAY, x: until, n: randomUUID() };
  const body = Buffer.from(JSON.stringify(payload), 'utf8');
  const key = createPrivateKey({ key: Buffer.from(privateKey, 'base64'), format: 'der', type: 'pkcs8' });
  const signature = sign(null, body, key);
  return { code: `TFC-${b64url(body)}.${b64url(signature)}`, until, useBy: payload.a, email: payload.e };
}
