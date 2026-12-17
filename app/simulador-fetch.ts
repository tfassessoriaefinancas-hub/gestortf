"use client";
// No link do vendedor (/vendedor) as chamadas levam o escopo "vendedor": o servidor usa só a sessão do vendedor.
let escopo = "";
export const definirEscopoSimulador = (valor: "" | "vendedor") => { escopo = valor; };
export const simFetch = (url: string, init: RequestInit = {}) =>
  fetch(url, escopo ? { ...init, headers: { ...(init.headers as Record<string, string> | undefined), "x-tf-escopo": escopo } } : init);
