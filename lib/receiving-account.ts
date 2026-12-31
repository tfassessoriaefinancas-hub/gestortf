/** Conta onde cada financiamento e a comissão caem. */
export const receivingAccounts = ['C6 Bank', 'Santander', 'Itaú', 'Bradesco', 'Banco Inter', 'Caixa Econômica Federal', 'Banco do Brasil'];
/** Regra padrão: Itaú, C6 e BV caem no C6 Bank; Santander cai no Santander. Os outros ficam para escolher. */
export const defaultReceivingAccount = (bank: string) => /santander/i.test(bank) ? 'Santander' : /ita[uú]|\bc6\b|\bbv\b/i.test(bank) ? 'C6 Bank' : '';
export const receivingAccountOf = (row: { bank: string; receivingAccount?: string }) => row.receivingAccount || defaultReceivingAccount(row.bank || '');
