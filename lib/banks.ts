export type BankCatalogEntry = {
  code: string;
  name: string;
  color: string;
  phone?: string;
  service?: string;
  officialUrl?: string;
};

// Codes are the official Brazilian COMPE bank codes. Contact details are kept
// only when the institution publishes them on its own support channels.
export const bankCatalog: BankCatalogEntry[] = [
  { code: '001', name: 'Banco do Brasil', color: '#2457a6', officialUrl: 'https://www.bb.com.br/site/atendimento/' },
  { code: '003', name: 'Banco da Amazônia', color: '#187a46', officialUrl: 'https://www.bancoamazonia.com.br/atendimento' },
  { code: '004', name: 'Banco do Nordeste', color: '#16764a', officialUrl: 'https://www.bnb.gov.br/atendimento' },
  { code: '033', name: 'Santander', color: '#e22b2b', officialUrl: 'https://www.santander.com.br/atendimento' },
  { code: '041', name: 'Banrisul', color: '#2b65a7', officialUrl: 'https://www.banrisul.com.br/atendimento' },
  { code: '070', name: 'BRB', color: '#1b6e9d', officialUrl: 'https://novo.brb.com.br/atendimento/' },
  { code: '077', name: 'Banco Inter', color: '#f26c21', officialUrl: 'https://www.bancointer.com.br/atendimento/' },
  { code: '104', name: 'Caixa Econômica Federal', color: '#1664a5', officialUrl: 'https://www.caixa.gov.br/atendimento' },
  { code: '237', name: 'Bradesco', color: '#b41d3a', phone: '4002 0022 · 0800 570 0022', service: 'Fone Fácil', officialUrl: 'https://banco.bradesco/html/prime/atendimento/fale-conosco/telefones-uteis.shtm' },
  { code: '260', name: 'Nubank', color: '#820ad1', officialUrl: 'https://nubank.com.br/ajuda/' },
  { code: '290', name: 'PagBank', color: '#00a868', officialUrl: 'https://pagseguro.uol.com.br/atendimento' },
  { code: '318', name: 'Banco BMG', color: '#df1683', officialUrl: 'https://www.bancobmg.com.br/atendimento/' },
  { code: '336', name: 'C6 Bank', color: '#111111', phone: '3003 6116 · 0800 660 6116', service: 'Central de Atendimento', officialUrl: 'https://www.c6bank.com.br/central-de-atendimento/' },
  { code: '341', name: 'Itaú', color: '#ec7000', phone: '4004 4828 · 0800 970 4828', service: 'Central de Atendimento', officialUrl: 'https://www.itau.com.br/atendimento-itau/para-voce/telefones' },
  { code: '389', name: 'Banco Mercantil', color: '#123f8c', officialUrl: 'https://www.mercantil.com.br/atendimento/' },
  { code: '422', name: 'Banco Safra', color: '#a50000', officialUrl: 'https://www.safra.com.br/atendimento.htm' },
  { code: '623', name: 'Banco PAN', color: '#00a6df', officialUrl: 'https://www.bancopan.com.br/atendimento' },
  { code: '655', name: 'Banco BV', color: '#1677d2', phone: '3003 1616 · 0800 701 8600', service: 'Atendimento BV', officialUrl: 'https://www.bv.com.br/atendimento/telefone-bv' },
  { code: '707', name: 'Banco Daycoval', color: '#1e5ca8', officialUrl: 'https://www.daycoval.com.br/atendimento' },
  { code: '748', name: 'Sicredi', color: '#168344', officialUrl: 'https://www.sicredi.com.br/site/atendimento/' },
  { code: '756', name: 'Sicoob', color: '#008c45', officialUrl: 'https://www.sicoob.com.br/web/sicoob/atendimento' },
  { code: '012', name: 'Banco Inbursa', color: '#1d3c78' },
  { code: '021', name: 'Banestes', color: '#0a5aa8' },
  { code: '025', name: 'Banco Alfa', color: '#1a4f8b' },
  { code: '029', name: 'Itaú Consignado', color: '#ec7000' },
  { code: '037', name: 'Banpará', color: '#0b5ea8' },
  { code: '047', name: 'Banese', color: '#0e5d9e' },
  { code: '063', name: 'Bradescard', color: '#b41d3a' },
  { code: '065', name: 'Banco AndBank', color: '#1b3f6b' },
  { code: '069', name: 'Crefisa', color: '#1d58a5' },
  { code: '074', name: 'Banco J. Safra', color: '#a50000' },
  { code: '079', name: 'PicPay Bank', color: '#11c76f' },
  { code: '082', name: 'Banco Topázio', color: '#1d4e89' },
  { code: '105', name: 'Lecca Financeira', color: '#2a5c8a' },
  { code: '107', name: 'Banco Bocom BBM', color: '#1a3d6d' },
  { code: '108', name: 'Portocred', color: '#0b4f9c' },
  { code: '121', name: 'Agibank', color: '#00a3e0' },
  { code: '149', name: 'Facta Financeira', color: '#0b5ea8' },
  { code: '189', name: 'HS Financeira', color: '#1e5ca8' },
  { code: '208', name: 'BTG Pactual', color: '#0d2240' },
  { code: '212', name: 'Banco Original', color: '#00a651' },
  { code: '213', name: 'Banco Arbi', color: '#1d4e89' },
  { code: '217', name: 'Banco John Deere', color: '#367c2b' },
  { code: '218', name: 'Banco BS2', color: '#1d1d1b' },
  { code: '224', name: 'Banco Fibra', color: '#1d4e89' },
  { code: '246', name: 'Banco ABC Brasil', color: '#0d3b66' },
  { code: '250', name: 'BMG Consignado', color: '#df1683' },
  { code: '254', name: 'Paraná Banco', color: '#0b5ea8' },
  { code: '269', name: 'Banco HSBC', color: '#db0011' },
  { code: '276', name: 'Banco Senff', color: '#1d58a5' },
  { code: '323', name: 'Mercado Pago', color: '#00b1ea' },
  { code: '329', name: 'QI Sociedade de Crédito', color: '#2d2d2d' },
  { code: '330', name: 'Banco Bari', color: '#e3530f' },
  { code: '335', name: 'Banco Digio', color: '#1d58a5' },
  { code: '342', name: 'Creditas', color: '#00b37e' },
  { code: '358', name: 'Midway Financeira', color: '#e30613' },
  { code: '359', name: 'Zema Financeira', color: '#e30613' },
  { code: '374', name: 'Realize Financeira', color: '#1d58a5' },
  { code: '380', name: 'PicPay', color: '#11c76f' },
  { code: '381', name: 'Banco Mercedes-Benz', color: '#2d2d2d' },
  { code: '387', name: 'Banco Toyota', color: '#eb0a1e' },
  { code: '390', name: 'Banco GM', color: '#1d58a5' },
  { code: '393', name: 'Banco Volkswagen', color: '#001e50' },
  { code: '394', name: 'Bradesco Financiamentos', color: '#b41d3a' },
  { code: '399', name: 'Kirton Bank', color: '#b41d3a' },
  { code: '426', name: 'Neon Financeira', color: '#00a6ff' },
  { code: '428', name: 'Credsystem', color: '#1d58a5' },
  { code: '429', name: 'Crediare', color: '#e30613' },
  { code: '457', name: 'UY3 Sociedade de Crédito', color: '#2d2d2d' },
  { code: '465', name: 'Capital Consig', color: '#0b5ea8' },
  { code: '475', name: 'Banco Yamaha Motor', color: '#1d1d8f' },
  { code: '479', name: 'Banco ItauBank', color: '#ec7000' },
  { code: '600', name: 'Banco Luso Brasileiro', color: '#1d4e89' },
  { code: '604', name: 'Banco Industrial do Brasil', color: '#1d4e89' },
  { code: '611', name: 'Banco Paulista', color: '#1d4e89' },
  { code: '612', name: 'Banco Guanabara', color: '#1d4e89' },
  { code: '613', name: 'Omni Banco', color: '#e30613' },
  { code: '626', name: 'C6 Consignado', color: '#111111' },
  { code: '633', name: 'Banco Rendimento', color: '#1d4e89' },
  { code: '634', name: 'Tribanco', color: '#e30613' },
  { code: '637', name: 'Banco Sofisa', color: '#1d4e89' },
  { code: '643', name: 'Banco Pine', color: '#0b5ea8' },
  { code: '654', name: 'Banco Digimais', color: '#1d58a5' },
  { code: '739', name: 'Banco Cetelem', color: '#00915a' },
  { code: '741', name: 'Banco Ribeirão Preto', color: '#1d4e89' },
  { code: '743', name: 'Banco Semear', color: '#00915a' },
  { code: '746', name: 'Banco Modal', color: '#1d1d1b' },
  { code: '747', name: 'Rabobank', color: '#ff6600' },
  { code: '795', name: 'Banco Traton (Volkswagen Caminhões)', color: '#001e50' },
  { code: '085', name: 'Ailos', color: '#00915a' },
  { code: '133', name: 'Cresol', color: '#00915a' },
  { code: '136', name: 'Unicred', color: '#00915a' },
].sort((a, b) => Number(a.code) - Number(b.code));

export const bankNames = bankCatalog.map((bank) => bank.name);

export const normBank = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/^\d{3}\s*[—-]\s*/, '').replace(/\bs\.?\s?a\.?$/, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\bbanco\b/g, ' ').replace(/\s+/g, ' ').trim();

const bankAliases: Record<string, string> = { c6: '336', 'c6 consignado': '336', 'c6 consig': '336', caixa: '104', cef: '104', 'caixa economica': '104', bb: '001', itau: '341', 'itau unibanco': '341', inter: '077', nubank: '260', pan: '623', bmg: '318', safra: '422', mercantil: '389', daycoval: '707', santander: '033', bradesco: '237' };

export function bankInfo(value?: string | null) {
  const raw = String(value || '').trim();
  const code = raw.match(/^(\d{3})\b/)?.[1];
  if (code) { const byCode = bankCatalog.find((bank) => bank.code === code); if (byCode) return byCode; }
  const name = normBank(raw);
  if (!name) return undefined;
  // Nomes curtos que o pessoal digita no dia a dia ("C6", "Caixa", "Itaú"...)
  const alias = bankAliases[name];
  if (alias) { const byAlias = bankCatalog.find((bank) => bank.code === alias); if (byAlias) return byAlias; }
  const exact = bankCatalog.find((bank) => normBank(bank.name) === name);
  if (exact) return exact;
  // nome do catálogo aparecendo como palavra inteira no texto (o mais longo primeiro)
  return [...bankCatalog].sort((a, b) => normBank(b.name).length - normBank(a.name).length)
    .find((bank) => { const n = normBank(bank.name); return n.length > 1 && new RegExp(`(^| )${n}( |$)`).test(name); });
}

export function bankLabel(value?: string | null) {
  const bank = bankInfo(value);
  return bank ? `${bank.code} — ${bank.name}` : String(value || 'Não informado');
}

// Logomarcas disponíveis em /public/bank-logos (as brancas aparecem sobre a cor do banco).
export const bankLogoCodes = new Set(['001','003','004','033','041','069','070','077','104','237','260','290','318','336','341','389','422','623','655','707','748','756']);
export const whiteBankLogoCodes = new Set(['077','237','290','318','336','341','422','707']);
// Instituições que não são bancos mas têm logomarca própria (ex.: Evogard, da proteção auto).
export const extraInstitutionLogos: { match: RegExp; src: string; name: string }[] = [{ match: /evogard/i, src: '/bank-logos/evogard.png', name: 'Evogard' }];

/** Nome limpo para exibir (sem o código), a logomarca e a cor de fundo quando a logo é branca. */
export function bankDisplay(value?: string | null) {
  const raw = String(value || '').trim();
  if (!raw || /^n[aã]o\s+informad[oa]$/i.test(raw) || raw === '—') return null;
  const extra = extraInstitutionLogos.find(item => item.match.test(raw));
  const info = bankInfo(raw);
  if (info && (/^\d{3}\b/.test(raw) || normBank(raw) === normBank(info.name))) {
    const logo = bankLogoCodes.has(info.code) ? `/bank-logos/${info.code}.svg` : null;
    return { name: info.name, logo, background: logo && whiteBankLogoCodes.has(info.code) ? info.color : null };
  }
  if (extra) return { name: extra.name, logo: extra.src, background: null };
  const name = raw.replace(/^\d{3}\s*[—-]\s*/, '');
  const logo = info && bankLogoCodes.has(info.code) ? `/bank-logos/${info.code}.svg` : null;
  return { name, logo, background: logo && info && whiteBankLogoCodes.has(info.code) ? info.color : null };
}
