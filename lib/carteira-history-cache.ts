// Base histórica da Carteira guardada no navegador (IndexedDB), para a Carteira abrir na hora.
// A primeira vez baixa tudo; depois mostra o que está guardado e só confere, por trás,
// se a base mudou (uma consulta pequena). Mudou: baixa de novo e atualiza a tela sozinha.
export type HistoryOperation = { dbId?: number; clientId: number; product: string; operationType: string; bank: string; value: number; installment: number; term: number; date: string; status: string; producer: string; promoter: string; origin: string };
export type HistoryStatus = { importedAt: number; by: string; clients: number; operations: number } | null;
export type HistoryPayload = { ops: HistoryOperation[]; phones: Record<string, string[]>; status: HistoryStatus; version: string };

const DB_NAME = "gestortf-carteira", STORE = "historico", PAGE = 10000;
const memory = new Map<string, HistoryPayload>();
const inflight = new Map<string, Promise<HistoryPayload>>();

function openDb(): Promise<IDBDatabase | null> {
  return new Promise(resolve => {
    try {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE); };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}
async function idbGet(key: string): Promise<HistoryPayload | null> {
  const db = await openDb(); if (!db) return null;
  return new Promise(resolve => {
    try { const request = db.transaction(STORE).objectStore(STORE).get(key); request.onsuccess = () => resolve((request.result as HistoryPayload) || null); request.onerror = () => resolve(null); }
    catch { resolve(null); }
  });
}
async function idbSet(key: string, value: HistoryPayload) {
  const db = await openDb(); if (!db) return;
  try { db.transaction(STORE, "readwrite").objectStore(STORE).put(value, key); } catch { /* sem espaço: segue só na memória */ }
}

async function getJson<T>(url: string): Promise<T | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await new Promise(resolve => setTimeout(resolve, 1200 * attempt));
    const response = await fetch(url, { cache: "no-store" }).catch(() => null);
    if (response?.ok) { const data = await response.json().catch(() => null); if (data) return data as T; }
  }
  return null;
}

async function download(): Promise<HistoryPayload> {
  type Page = { operations?: HistoryOperation[]; phones?: Record<string, string[]>; status?: HistoryStatus; version?: string; nextOffset?: number | null };
  const ops: HistoryOperation[] = []; let offset: number | null = 0, phones: Record<string, string[]> = {}, status: HistoryStatus = null, version = "";
  while (offset !== null) {
    const page: Page | null = await getJson<Page>(`/api/carteira/historico?offset=${offset}&limit=${PAGE}`);
    if (!page) throw new Error("historico");
    ops.push(...(page.operations || []));
    if (offset === 0) { phones = page.phones || {}; status = page.status || null; version = page.version || ""; }
    offset = page.nextOffset ?? null;
  }
  return { ops, phones, status, version };
}

/** Baixa tudo do servidor (uma vez por vez) e guarda. */
export function fetchHistory(key: string): Promise<HistoryPayload> {
  const running = inflight.get(key); if (running) return running;
  const job = download().then(payload => { memory.set(key, payload); if (payload.version) void idbSet(key, payload); return payload; }).finally(() => inflight.delete(key));
  inflight.set(key, job);
  return job;
}

/** O que já está guardado (memória ou navegador), sem esperar a rede. */
export async function cachedHistory(key: string): Promise<HistoryPayload | null> {
  const inMemory = memory.get(key); if (inMemory) return inMemory;
  const stored = await idbGet(key); if (stored) memory.set(key, stored);
  return stored;
}

/** Confere se a base mudou; se mudou, baixa de novo. Retorna null quando não mudou. */
export async function refreshHistory(key: string, current: HistoryPayload | null): Promise<HistoryPayload | null> {
  if (current?.version) {
    const remote = await getJson<{ version?: string }>("/api/carteira/historico?version=1");
    if (remote?.version && remote.version === current.version) return null;
  }
  return fetchHistory(key);
}

/** Chamado ao abrir o Gestão TF: deixa a base pronta antes de a pessoa clicar em Carteira. */
export function prefetchHistory(key: string) {
  void cachedHistory(key).then(current => refreshHistory(key, current)).catch(() => undefined);
}

/** Troca uma operação editada na base guardada (memória e navegador), sem baixar tudo de novo. */
export function patchCachedOperation(key: string, dbId: number, change: Partial<HistoryOperation>) {
  const current = memory.get(key); if (!current) return null;
  const next: HistoryPayload = { ...current, version: "", ops: current.ops.map(op => op.dbId === dbId ? { ...op, ...change } : op) };
  memory.set(key, next); void idbSet(key, next);
  return next;
}
