// Financeiro com IA — retrato das contas bancárias do administrador (Open Finance).
// Os dados chegam por sincronização (POST autenticado por chave) e ficam em app_settings.
// Valores sempre em centavos inteiros.

export type FinBankKey = 'inter' | 'santander' | 'xp' | 'pan' | 'pagbank' | 'c6';

export const FIN_BANKS: Record<FinBankKey, { name: string; logo: string | null; tile: string; wide?: boolean }> = {
  inter: { name: 'Inter', logo: '/bank-logos/077.svg', tile: '#ff7a00' },
  santander: { name: 'Santander', logo: '/bank-logos/033.svg', tile: '#ffffff' },
  xp: { name: 'XP', logo: null, tile: '#000000' },
  pan: { name: 'PAN', logo: '/bank-logos/623.svg', tile: '#0b1f3a' },
  pagbank: { name: 'PagBank', logo: '/bank-logos/290.svg', tile: '#1b1b1b', wide: true },
  c6: { name: 'C6 Bank', logo: '/bank-logos/336.svg', tile: '#121212' },
};
export const FIN_BANK_KEYS = Object.keys(FIN_BANKS) as FinBankKey[];

export type FinCard = { last4: string; used: number; limit: number };
export type FinAccount = { bank: FinBankKey; kind: 'PJ' | 'PF'; label: string; balance: number; card?: FinCard | null; syncedAt?: string };
/** d: data ISO; t: entrada/saída; v: centavos; n: nome; k: tipo (Pix enviado, Cartão...); c: categoria; i: entre as próprias contas */
export type FinTx = { id: string; d: string; b: FinBankKey; t: 'in' | 'out'; v: number; n: string; k: string; c: string; i?: boolean };
export type FinSnapshot = { updatedAt: string; periodStart: string; periodEnd: string; accounts: FinAccount[]; transactions: FinTx[] };

export const emptySnapshot = (): FinSnapshot => ({ updatedAt: '', periodStart: '', periodEnd: '', accounts: [], transactions: [] });

const str = (value: unknown, max = 120) => typeof value === 'string' ? value.slice(0, max) : '';
const cents = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : 0;
const isDate = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
const isBank = (value: unknown): value is FinBankKey => typeof value === 'string' && value in FIN_BANKS;

export function sanitizeSnapshot(input: unknown): FinSnapshot {
  const src = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const accounts: FinAccount[] = (Array.isArray(src.accounts) ? src.accounts : []).slice(0, 40).flatMap((raw) => {
    const a = (raw || {}) as Record<string, unknown>;
    if (!isBank(a.bank)) return [];
    const c = a.card && typeof a.card === 'object' ? a.card as Record<string, unknown> : null;
    return [{
      bank: a.bank, kind: a.kind === 'PJ' ? 'PJ' : 'PF', label: str(a.label, 60), balance: cents(a.balance),
      card: c ? { last4: str(c.last4, 4).replace(/\D/g, ''), used: cents(c.used), limit: cents(c.limit) } : null,
      syncedAt: str(a.syncedAt, 40),
    }];
  });
  const seen = new Set<string>();
  const transactions: FinTx[] = (Array.isArray(src.transactions) ? src.transactions : []).slice(0, 5000).flatMap((raw) => {
    const t = (raw || {}) as Record<string, unknown>;
    const id = str(t.id, 40);
    if (!id || seen.has(id) || !isDate(t.d) || !isBank(t.b) || (t.t !== 'in' && t.t !== 'out')) return [];
    seen.add(id);
    return [{ id, d: t.d, b: t.b, t: t.t, v: Math.abs(cents(t.v)), n: str(t.n, 80), k: str(t.k, 40), c: str(t.c, 40), ...(t.i ? { i: true } : {}) }];
  });
  transactions.sort((a, b) => b.d.localeCompare(a.d));
  return {
    updatedAt: str(src.updatedAt, 40), periodStart: isDate(src.periodStart) ? src.periodStart : '', periodEnd: isDate(src.periodEnd) ? src.periodEnd : '',
    accounts, transactions,
  };
}
