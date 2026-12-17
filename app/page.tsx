import { chatGPTSignOutPath, getTfAccess, isSimuladorSeller, requireChatGPTUser } from './chatgpt-auth';
import Dashboard from './dashboard';
import SenhorTF from './senhor-tf';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function Home({searchParams}:{searchParams:Promise<{atendimento?:string;proposta?:string}>}) {
  const query=await searchParams;
  const user = await requireChatGPTUser('/');
  const access = await getTfAccess(user);
  if (!access)
    return (
      <main className="tf-access-denied">
        <section>
          <img src="/tf-logo-no-bg.png" alt="TF Assessoria e Finanças" />
          <small>ACESSO NÃO AUTORIZADO</small>
          <h1>Seu usuário ainda não foi liberado</h1>
          <p>Peça ao administrador para cadastrar o e-mail <b>{user.email}</b> em Usuários e acessos.</p>
          <a href={chatGPTSignOutPath('/')}>Entrar com outra conta</a>
        </section>
      </main>
    );
  // Vendedor do simulador vai direto para o painel dele (só simulação e propostas).
  if (isSimuladorSeller(access)) redirect('/simulador');
  if (access.partnerId && query.atendimento!=="1") redirect(`/germano?partner=${access.partnerId}`);
  return <><Dashboard abrirProposta={Math.max(0,Number(query.proposta)||0)} user={{ name: access.displayName, email: access.email, role: access.role, memberId: access.memberId, partnerId:access.partnerId, permissions: access.permissions, serverAuthenticated: access.serverAuthenticated }} />{access.permissions.includes('clientes') && <SenhorTF />}</>;
}
