import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { chatGPTSignOutPath, getTfAccess, hasTfPermission, requireChatGPTUser } from '../chatgpt-auth';
import SimuladorPanel from '../simulador';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Simulador de financiamento · TF', description: 'Compare bancos, envie a proposta e acompanhe o andamento.' };

// Painel do vendedor: só simulação, proposta completa e o andamento das próprias propostas.
export default async function SimuladorPage() {
  const user = await requireChatGPTUser('/simulador');
  const access = await getTfAccess(user);
  if (!access) redirect('/');
  if (access.role !== 'admin' && !hasTfPermission(access, 'simulador')) redirect('/');
  const admin = access.role === 'admin';
  return <main className="sm-page">
    <header className="sm-topbar">
      <a href={admin ? '/' : '/simulador'} className="sm-brand"><img src="/tf-logo-no-bg.png" alt="TF Assessoria e Finanças" /></a>
      <div className="sm-topbar-user">
        <span><b>{access.displayName}</b><small>{admin ? 'Administrador' : 'Vendedor parceiro'}</small></span>
        {admin && <a href="/" className="sm-soft">Voltar ao Gestão TF</a>}
        <a href={chatGPTSignOutPath('/')} className="sm-soft">Sair</a>
      </div>
    </header>
    <SimuladorPanel admin={admin} nome={access.displayName} calculadora={!admin && hasTfPermission(access, 'calculadora')} />
    <footer className="sm-foot">TF Assessoria & Finanças · simulações estimadas, sujeitas à análise de crédito dos bancos.</footer>
  </main>;
}
