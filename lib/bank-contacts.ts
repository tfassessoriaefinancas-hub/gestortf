// Contatos oficiais dos bancos para passar aos clientes (site, central, SAC, Ouvidoria e,
// quando existe, a central de consignado / financiamento). Conferidos em dez/2026 nos
// sites e documentos oficiais de cada instituição. Ao mudar um número, confira na fonte oficial.
export type BankContact = { label: string; phone: string; hours?: string };
export type BankContactCard = { site: string; contacts: BankContact[]; checkedAt: string };

export const BANK_CONTACTS: Record<string, BankContactCard> = {
  '001': { site: 'https://www.bb.com.br', checkedAt: 'dez/2026', contacts: [
    { label: 'Central de atendimento (capitais)', phone: '4004 0001' },
    { label: 'Central de atendimento (demais localidades)', phone: '0800 729 0001' },
    { label: 'SAC', phone: '0800 729 0722', hours: '24h' },
    { label: 'Ouvidoria', phone: '0800 729 5678', hours: 'dias úteis' },
  ] },
  '104': { site: 'https://www.caixa.gov.br/atendimento', checkedAt: 'dez/2026', contacts: [
    { label: 'Alô CAIXA (capitais)', phone: '4004 0104' },
    { label: 'Alô CAIXA (demais regiões)', phone: '0800 104 0104' },
    { label: 'SAC', phone: '0800 726 0101' },
    { label: 'Ouvidoria', phone: '0800 725 7474', hours: 'dias úteis, 9h às 18h' },
  ] },
  '341': { site: 'https://www.itau.com.br', checkedAt: 'dez/2026', contacts: [
    { label: 'SAC', phone: '0800 728 0728', hours: '24h' },
    { label: 'Ouvidoria', phone: '0800 570 0011', hours: 'dias úteis, 9h às 18h' },
  ] },
  '029': { site: 'https://www.itau.com.br/emprestimos-financiamentos/atendimento-consignado', checkedAt: 'dez/2026', contacts: [
    { label: 'Central do consignado', phone: '0800 724 2101', hours: '24h' },
    { label: 'Ouvidoria Itaú Consignado', phone: '0800 570 0011', hours: 'seg. a sex., 9h às 18h' },
  ] },
  '237': { site: 'https://banco.bradesco/html/classic/atendimento/fale-conosco/centrais-de-atendimento.shtm', checkedAt: 'dez/2026', contacts: [
    { label: 'Fone Fácil (capitais)', phone: '4002 0022' },
    { label: 'Fone Fácil (demais localidades)', phone: '0800 570 0022' },
    { label: 'SAC (Alô Bradesco)', phone: '0800 704 8383', hours: '24h' },
    { label: 'Bradesco Financiamentos – Consignado', phone: '0800 727 9977' },
    { label: 'Ouvidoria', phone: '0800 727 9933', hours: 'dias úteis' },
  ] },
  '394': { site: 'https://banco.bradesco/html/classic/atendimento/fale-conosco/centrais-de-atendimento.shtm', checkedAt: 'dez/2026', contacts: [
    { label: 'Bradesco Financiamentos – Consignado', phone: '0800 727 9977' },
    { label: 'SAC (Alô Bradesco)', phone: '0800 704 8383', hours: '24h' },
    { label: 'Ouvidoria', phone: '0800 727 9933', hours: 'dias úteis' },
  ] },
  '033': { site: 'https://www.santander.com.br/ajuda/telefones', checkedAt: 'dez/2026', contacts: [
    { label: 'Central de atendimento (capitais)', phone: '4004 3535' },
    { label: 'Central de atendimento (demais localidades)', phone: '0800 702 3535' },
    { label: 'Cartão consignado (capitais)', phone: '4001 4451' },
    { label: 'Cartão consignado (demais localidades)', phone: '0800 728 4451' },
    { label: 'SAC', phone: '0800 762 7777', hours: '24h' },
    { label: 'Ouvidoria', phone: '0800 726 0322', hours: 'seg. a sex., 9h às 18h' },
  ] },
  '336': { site: 'https://www.c6bank.com.br/central-de-atendimento', checkedAt: 'dez/2026', contacts: [
    { label: 'Central (capitais)', phone: '3003 6116' },
    { label: 'Central (demais localidades)', phone: '0800 660 6116' },
    { label: 'SAC', phone: '0800 660 0060', hours: '24h' },
    { label: 'Ouvidoria', phone: '0800 660 6060', hours: 'seg. a sex., 9h às 18h' },
  ] },
  '626': { site: 'https://www.c6bank.com.br/central-de-atendimento', checkedAt: 'dez/2026', contacts: [
    { label: 'C6 Consig – Central (capitais)', phone: '3003 6206' },
    { label: 'C6 Consig – Central (demais localidades)', phone: '0800 770 6206' },
    { label: 'SAC C6 Consig', phone: '0800 770 6211', hours: '24h' },
    { label: 'Ouvidoria', phone: '0800 660 6060', hours: 'seg. a sex., 9h às 18h' },
  ] },
  '655': { site: 'https://www.bv.com.br', checkedAt: 'dez/2026', contacts: [
    { label: 'Central (capitais)', phone: '3003 1616' },
    { label: 'Central (demais localidades)', phone: '0800 701 8600' },
    { label: 'SAC (empréstimos e financiamentos)', phone: '0800 770 3335', hours: '24h' },
    { label: 'Ouvidoria', phone: '0800 707 0083', hours: 'seg. a sex., 9h às 18h' },
  ] },
  '623': { site: 'https://www.bancopan.com.br', checkedAt: 'dez/2026', contacts: [
    { label: 'Financiamento e consignado (capitais)', phone: '4002 1687' },
    { label: 'Financiamento e consignado (demais localidades)', phone: '0800 775 8686' },
    { label: 'SAC', phone: '0800 776 8000', hours: '24h' },
    { label: 'Ouvidoria', phone: '0800 776 9595', hours: 'seg. a sex., 9h às 18h' },
  ] },
  '318': { site: 'https://www.bancobmg.com.br/atendimento/telefones', checkedAt: 'dez/2026', contacts: [
    { label: 'Central de relacionamento', phone: '0800 770 1790', hours: '24h' },
    { label: 'Consignado – Central de negócios (celular)', phone: '3004 9024' },
    { label: 'Consignado – Central de negócios (fixo)', phone: '0800 724 3100' },
    { label: 'SAC', phone: '0800 979 9099' },
    { label: 'Ouvidoria', phone: '0800 723 2044', hours: 'seg. a sex., 9h às 18h' },
  ] },
  '389': { site: 'https://bancomercantil.com.br/atendimento', checkedAt: 'dez/2026', contacts: [
    { label: 'WhatsApp e ligação (Mel)', phone: '0800 70 70 398' },
    { label: 'SAC', phone: '0800 89 46 527', hours: '24h' },
    { label: 'Ouvidoria', phone: '0800 70 70 384', hours: 'dias úteis, 8h às 18h' },
  ] },
  '707': { site: 'https://www.daycoval.com.br', checkedAt: 'dez/2026', contacts: [
    { label: 'Central de atendimento', phone: '0300 111 0500' },
    { label: 'SAC', phone: '0800 775 0500' },
    { label: 'Ouvidoria', phone: '0800 777 0900', hours: 'dias úteis, 9h às 18h' },
  ] },
  '121': { site: 'https://www.agibank.com.br', checkedAt: 'dez/2026', contacts: [
    { label: 'Central (capitais)', phone: '3004 2221' },
    { label: 'Central (demais localidades)', phone: '0800 602 0022' },
    { label: 'SAC', phone: '0800 730 0999', hours: '24h' },
    { label: 'Ouvidoria', phone: '0800 601 2202', hours: 'dias úteis, 9h às 18h' },
  ] },
  '070': { site: 'https://novo.brb.com.br', checkedAt: 'dez/2026', contacts: [
    { label: 'SAC', phone: '0800 648 6161', hours: '24h' },
    { label: 'Ouvidoria', phone: '0800 642 1105', hours: 'dias úteis, 8h às 18h' },
  ] },
  '422': { site: 'https://www.safra.com.br', checkedAt: 'dez/2026', contacts: [
    { label: 'SAC', phone: '0800 772 5755', hours: '24h' },
    { label: 'Ouvidoria', phone: '0800 770 1236', hours: 'seg. a sex., 9h às 18h' },
  ] },
  '077': { site: 'https://inter.co', checkedAt: 'dez/2026', contacts: [
    { label: 'Central (capitais)', phone: '3003 4070', hours: '24h' },
    { label: 'Central (demais localidades)', phone: '0800 940 0007', hours: '24h' },
    { label: 'SAC', phone: '0800 940 9999', hours: '24h' },
    { label: 'Ouvidoria', phone: '0800 940 7772', hours: 'seg. a sex., 9h às 18h' },
  ] },
  '260': { site: 'https://nubank.com.br/contatos', checkedAt: 'dez/2026', contacts: [
    { label: 'Central (capitais)', phone: '4020 0185' },
    { label: 'Central (demais localidades)', phone: '0800 591 2117' },
    { label: 'Ouvidoria', phone: '0800 887 0463', hours: 'dias úteis, 8h às 18h' },
  ] },
  '748': { site: 'https://www.sicredi.com.br/site/atendimento/telefones/', checkedAt: 'dez/2026', contacts: [
    { label: 'Central (todas as regiões)', phone: '0800 724 4770' },
    { label: 'SAC', phone: '0800 724 7220' },
    { label: 'Ouvidoria', phone: '0800 646 2519' },
  ] },
  '756': { site: 'https://www.sicoob.com.br', checkedAt: 'dez/2026', contacts: [
    { label: 'Central (capitais)', phone: '4000 1111' },
    { label: 'Central (demais localidades)', phone: '0800 642 0000' },
    { label: 'SAC', phone: '0800 724 4420', hours: '24h' },
  ] },
  '643': { site: 'https://www.pine.com', checkedAt: 'dez/2026', contacts: [
    { label: 'SAC consignado (empréstimo e saque-aniversário)', phone: '0800 772 5283' },
    { label: 'SAC cartão consignado / benefício', phone: '0800 772 5271' },
    { label: 'Ouvidoria', phone: '0800 725 7463', hours: 'seg. a sex., 9h às 18h' },
  ] },
  '041': { site: 'https://www.banrisul.com.br', checkedAt: 'dez/2026', contacts: [
    { label: 'SAC', phone: '0800 646 1515', hours: '24h' },
    { label: 'Ouvidoria', phone: '0800 644 2200', hours: 'dias úteis, 9h às 17h' },
  ] },
  '004': { site: 'https://www.bnb.gov.br', checkedAt: 'dez/2026', contacts: [
    { label: 'Central de atendimento (capitais)', phone: '4020 0004' },
    { label: 'Central de atendimento (demais localidades)', phone: '0800 033 0004' },
    { label: 'SAC', phone: '0800 728 3030' },
    { label: 'Ouvidoria', phone: '0800 033 3033' },
  ] },
  '069': { site: 'https://www.crefisa.com.br', checkedAt: 'dez/2026', contacts: [
    { label: 'SAC', phone: '0800 727 4884', hours: '24h' },
    { label: 'Ouvidoria', phone: '0800 703 8891', hours: 'dias úteis, 9h às 18h' },
  ] },
  '254': { site: 'https://www.paranabanco.com.br', checkedAt: 'dez/2026', contacts: [
    { label: 'SAC', phone: '0800 645 6090', hours: '24h' },
    { label: 'Ouvidoria', phone: '0800 645 6094' },
  ] },
  '390': { site: 'https://www.chevroletsf.com.br', checkedAt: 'dez/2026', contacts: [
    { label: 'Central de relacionamento (Chevrolet Serviços Financeiros)', phone: '0800 728 0613', hours: '24h' },
    { label: 'SAC', phone: '0800 721 5394' },
    { label: 'Ouvidoria', phone: '0800 722 6022' },
  ] },
  '613': { site: 'https://www.omni.com.br', checkedAt: 'dez/2026', contacts: [
    { label: 'Central de atendimento (capitais)', phone: '4004 3500', hours: 'seg. a sáb., 8h às 20h' },
    { label: 'Central de atendimento (demais regiões)', phone: '0800 701 3500', hours: 'seg. a sáb., 8h às 20h' },
    { label: 'Cobrança e negociação', phone: '0800 701 0471', hours: 'seg. a sáb., 8h às 20h' },
    { label: 'SAC', phone: '0800 727 0885', hours: 'todos os dias, 8h às 20h' },
    { label: 'Ouvidoria', phone: '0800 701 0412', hours: 'seg. a sex., 9h às 18h' },
  ] },
  '290': { site: 'https://pagbank.com.br', checkedAt: 'dez/2026', contacts: [
    { label: 'Atendimento (capitais)', phone: '4003 1775' },
    { label: 'Atendimento (demais localidades)', phone: '0800 728 2174' },
    { label: 'SAC', phone: '0800 728 2027', hours: '24h' },
    { label: 'Ouvidoria', phone: '0800 728 2167', hours: 'seg. a sex., 9h às 18h' },
  ] },
  '393': { site: 'https://www.vwfs.com.br', checkedAt: 'dez/2026', contacts: [
    { label: 'Serviços a clientes (capitais)', phone: '4003 6636' },
    { label: 'Serviços a clientes (demais regiões)', phone: '0800 770 1936' },
    { label: 'SAC', phone: '0800 770 1926', hours: 'seg. a sex., 8h às 20h; sáb., 8h às 14h' },
    { label: 'Ouvidoria', phone: '0800 701 2834', hours: 'seg. a sex., 8h às 17h' },
  ] },
  '323': { site: 'https://www.mercadopago.com.br', checkedAt: 'dez/2026', contacts: [
    { label: 'SAC (gere o código de atendimento no app antes)', phone: '0800 637 7246' },
  ] },
  '208': { site: 'https://www.btgpactual.com', checkedAt: 'dez/2026', contacts: [
    { label: 'SAC', phone: '0800 772 2827' },
    { label: 'Ouvidoria', phone: '0800 722 0048' },
  ] },
  '380': { site: 'https://picpay.com', checkedAt: 'dez/2026', contacts: [
    { label: 'Atendimento', phone: '0800 025 8000' },
    { label: 'Ouvidoria', phone: '0800 025 2000', hours: 'dias úteis, 9h às 18h' },
  ] },
};
