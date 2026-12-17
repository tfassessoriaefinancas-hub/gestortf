import type { Metadata } from 'next';
import { getSellerAccess, hasTfPermission } from '../chatgpt-auth';
import LoginForm from '../signin-with-chatgpt/login-form';
import SimuladorPanel from '../simulador';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Simulador de financiamento · TF', description: 'Simule, envie a proposta e acompanhe o andamento.' };

// Link do vendedor: sessão própria, separada da do administrador. Mesmo num aparelho
// onde o administrador está logado, aqui só entra o vendedor e só aparece o simulador dele.
export default async function VendedorPage() {
  const access = await getSellerAccess();
  if (!access) return <LoginForm returnTo="/vendedor" sellerAccess />;
  return <main className="sm-page">
    <header className="sm-topbar">
      <a href="/vendedor" className="sm-brand"><img src="/tf-logo-no-bg.png" alt="TF Assessoria e Finanças" /></a>
      <div className="sm-topbar-user">
        <span><b>{access.displayName}</b><small>Vendedor parceiro</small></span>
        <a href="/signout-with-chatgpt?scope=vendedor&return_to=%2Fvendedor" className="sm-soft">Sair</a>
      </div>
    </header>
    <SimuladorPanel linkVendedor nome={access.displayName} calculadora={hasTfPermission(access, 'calculadora')} />
    <footer className="sm-foot">TF Assessoria & Finanças · simulações estimadas, sujeitas à análise de crédito dos bancos.</footer>
  </main>;
}
