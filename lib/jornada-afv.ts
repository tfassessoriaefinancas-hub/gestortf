// Jornada AFV — Plano prático em 3 fases (Formação AFV do Zero, Valéria Fernandes).
// Conteúdo transcrito da planilha "Checklist_jornada_afv_v2" (Painel, Fase 1, Fase 2 e Fase 3).

export type JornadaStatus = 'A Fazer' | 'Em Andamento' | 'Concluída';
export const JORNADA_STATUSES: JornadaStatus[] = ['A Fazer', 'Em Andamento', 'Concluída'];

export type JornadaTask = { id: string; n: number; title: string; details: string; day: number; blank?: boolean };
export type JornadaSection = { title: string; tasks: JornadaTask[] };
export type JornadaPhase = { id: 'f1' | 'f2' | 'f3'; short: string; name: string; title: string; month: string; sections: JornadaSection[] };

const t = (phase: string, n: number, title: string, details: string, day: number, blank = false): JornadaTask => ({ id: `${phase}-${n}`, n, title, details, day, ...(blank ? { blank } : {}) });

export const JORNADA_PHASES: JornadaPhase[] = [
  {
    id: 'f1', short: 'Fase 1', name: 'Fundação', title: 'FASE 1 — FUNDAÇÃO E ESTRUTURAÇÃO', month: '1º MÊS',
    sections: [
      { title: 'Virada de chave', tasks: [
        // Na planilha original estas três linhas estão em branco; preenchidas com as 3 aulas do Módulo 1 (mentalidade).
        t('f1', 1, 'De empregada a empresária', 'Módulo 1 · Aula 1.1: identificar seus bloqueios (vender tempo, pedir permissão, cobrar barato, atender todo mundo) e trocar pela postura de empresária', 0),
        t('f1', 2, 'Vencer a síndrome da impostora', 'Módulo 1 · Aula 1.2: fazer o autodiagnóstico de conhecimento e habilidade e definir o que estudar primeiro', 0),
        t('f1', 3, 'Precificar sem medo', 'Módulo 1 · Aula 1.3: definir o preço inicial, medir o tempo de cada cliente e montar a escada de preço de 3 em 3 clientes', 0),
      ] },
      { title: 'Estruturação do negócio — Apresentação', tasks: [
        t('f1', 4, 'Definir Cliente Ideal', 'Descrever perfil do cliente ideal (nicho, faturamento, dores) usando Canvas de Negócios', 1),
        t('f1', 5, 'Criar Pitch de Vendas (30 segundos)', 'Escrever e decorar: quem sou + o que resolvo + para quem + benefício + CTA', 2),
        t('f1', 6, 'Montar Apresentação em PDF', 'Documento profissional de 1 página no Canva com serviços, benefícios e contato', 4),
        t('f1', 7, 'Preparar Checklist de Reunião', 'Roteiro completo: quebra-gelo → perguntas → impacto → proposta → fechamento', 6),
      ] },
      { title: 'Estruturação do negócio — Organização e Rotinas', tasks: [
        t('f1', 8, 'Configurar gestor de tarefas', 'Trello, Notion ou Google Agenda configurado com quadros/calendário por cliente', 8),
        t('f1', 9, 'Criar Checklist de Reunião de Implantação', 'Documento com tudo que precisa coletar e configurar nos primeiros 15 dias', 9),
        t('f1', 10, 'Criar Modelo de Rotina do Cliente', 'Template semanal padrão: operacional → análise → relatório → comunicação (2h30)', 10),
        t('f1', 11, 'Criar Modelo de Proposta Comercial', 'Template com Problema > Impacto > Solução > Resultado > Investimento (3 pacotes)', 11),
        t('f1', 12, 'Definir 3 Pacotes de Preço', 'Básico / Profissional / Premium com valores e escopos claros', 12),
      ] },
      { title: 'Treino prático', tasks: [
        t('f1', 13, 'Organizar financeiro pessoal', 'Usar ferramenta de gestão financeira (MDW, PlayBPO ou planilha) para suas próprias finanças', 15),
        t('f1', 14, 'Criar lista de potenciais clientes (CRM)', 'Planilha com 50+ nomes: nome, contato, perfil, pontuação de prioridade, status', 17),
        t('f1', 15, 'Preparar scripts de abordagem', 'Escrever mensagens para WhatsApp, respostas para objeções e scripts para julgamentos da família', 20),
      ] },
    ],
  },
  {
    id: 'f2', short: 'Fase 2', name: 'Prospecção', title: 'FASE 2 — PROSPECÇÃO E DOMÍNIO TÉCNICO', month: '2º MÊS',
    sections: [
      { title: 'Prospecção — WhatsApp', tasks: [
        t('f2', 1, 'Enviar mensagens diárias (mínimo 10/dia)', 'Abordar contatos pessoais, conhecidos e membros de grupos usando scripts testados', 1),
        t('f2', 2, 'Follow-up sistemático (7 toques)', 'Aplicar régua de follow-up: reativação → valor → case → oferta → urgência → presente → despedida', 7),
      ] },
      { title: 'Prospecção — Eventos Presenciais', tasks: [
        t('f2', 3, 'Pesquisar eventos no Sympla, Sebrae e CDL', 'Encontrar 2+ eventos nos próximos 30 dias, comprar ingressos', 2),
        t('f2', 4, 'Participar de 1+ evento de networking/mês', 'Ir preparada: pitch decorado, 30 cartões, meta de 10-15 conversas, formulário de captura', 8),
        t('f2', 5, 'Follow-up pós-evento em 24h', 'Mensagem personalizada para cada contato feito + agendar reuniões', 9),
      ] },
      { title: 'Prospecção — Instagram', tasks: [
        t('f2', 6, 'Organizar perfil comercial', 'Foto profissional + bio com fórmula (quem sou / o que faço / para quem / benefício / CTA)', 3),
        t('f2', 7, 'Criar os 5 destaques obrigatórios', 'Quem Sou / Depoimentos / Como Funciona / Dúvidas / Resultados', 5),
        t('f2', 8, 'Produzir conteúdo para feed (3 posts fixados)', 'Apresentação profissional + melhor depoimento + como funciona', 10),
        t('f2', 9, 'Interação nos stories (1× por semana)', 'Sequência: pergunta gancho → enquete → resultado → solução → CTA', 10),
      ] },
      { title: 'Plano de contas e ferramentas', tasks: [
        t('f2', 10, 'Estudar e montar Plano de Contas', 'Criar modelo padrão universal + adaptações por nicho (médico, loja, serviços)', 11),
        t('f2', 11, 'Organizar Plano de Contas no sistema', 'Configurar MDW ou PlayBPO com plano de contas completo + categorias', 13),
        t('f2', 12, 'Dominar Contas a Pagar (sistema D.A.T.A.)', 'Planilha com fórmulas automáticas + alertas + formatação condicional', 15),
        t('f2', 13, 'Dominar Contas a Receber', 'Controle completo + régua de cobrança elegante (5 níveis)', 18),
        t('f2', 14, 'Praticar conciliação bancária', 'Resolver caso fictício completo: extrato × controle, achar divergências', 20),
        t('f2', 15, 'Criar fluxo de caixa projetado', 'Fluxo semanal com projeção 90 dias para empresa modelo', 22),
        t('f2', 16, 'Dominar emissão de NFS-e', 'Pesquisar sistema da sua cidade + simular emissão de nota fiscal', 24),
      ] },
      { title: 'Roda Financeira', tasks: [
        t('f2', 17, 'Aplicar diagnóstico Roda Financeira', 'Usar ferramenta de diagnóstico para avaliar a saúde financeira dos prospectos/clientes', 12),
      ] },
    ],
  },
  {
    id: 'f3', short: 'Fase 3', name: 'Operação', title: 'FASE 3 — OPERAÇÃO E ESCALA', month: '3º MÊS',
    sections: [
      { title: 'Dia a dia — Prospecção Contínua', tasks: [
        t('f3', 1, 'Manter prospecção diária (mínimo 5 contatos/dia)', 'Continuar abordagens via WhatsApp, grupos, Instagram e follow-ups ativos', 1),
        t('f3', 2, 'Realizar diagnósticos e reuniões de fechamento', 'Executar reuniões com roteiro completo: perguntas → impacto → proposta → fechamento', 3),
        t('f3', 3, 'Coletar e publicar depoimentos', 'Usar 3 perguntas douradas + print de WhatsApp + publicar no Instagram e proposta', 10),
      ] },
      { title: 'Dia a dia — Atendimento ao Cliente', tasks: [
        t('f3', 4, 'Executar onboarding (primeiros 15 dias)', 'Boas-vindas + formulário + diagnóstico + quick wins + sistema implantado', 2),
        t('f3', 5, 'Implementar rotina ROI semanal', 'Dia/horário fixo por cliente + blocos de 2h30: operacional → análise → relatório', 8),
        t('f3', 6, 'Criar e enviar relatórios semanais', 'Template padrão: resumo executivo + destaques + alertas + próxima semana', 8),
        t('f3', 7, 'Realizar primeira reunião mensal de resultados', 'Apresentação de 8 slides: números + conquistas + alertas + plano + vendinha sutil', 15),
      ] },
      { title: 'Dia a dia — Operacional da Empresa', tasks: [
        t('f3', 8, 'Abrir MEI e formalizar CNPJ', 'Portal do Empreendedor → Formalize-se → CNPJ + Certificado + Carnê DAS', 5),
        t('f3', 9, 'Criar contrato padrão de serviços', 'Documento com 6 cláusulas: identificação, objeto, valor, prazo, responsabilidades, sigilo', 7),
        t('f3', 10, 'Organizar gestão multicliente', 'Código de cores por cliente + planilha mestre + ritual de troca entre clientes', 12),
        t('f3', 11, 'Definir estratégia de crescimento', 'Escolher caminho (mais clientes / melhores / mais serviços) + metas de 90 dias', 18),
        t('f3', 12, 'Criar plano de escala para 5-8 clientes', 'Rotina semanal estruturada + ferramentas de produtividade + limites de atendimento', 21),
      ] },
    ],
  },
];

export type JornadaTaskState = { status?: JornadaStatus; note?: string; title?: string; details?: string; doneAt?: string };
export type JornadaState = { starts: Partial<Record<'f1' | 'f2' | 'f3', string>>; tasks: Record<string, JornadaTaskState>; updatedAt?: string };

export const emptyJornada = (): JornadaState => ({ starts: {}, tasks: {} });

const taskIds = new Set(JORNADA_PHASES.flatMap(phase => phase.sections.flatMap(section => section.tasks.map(task => task.id))));
const isDate = (value: unknown) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
const text = (value: unknown, max: number) => typeof value === 'string' ? value.slice(0, max) : undefined;

/** Aceita somente os campos conhecidos, para guardar um JSON pequeno e previsível. */
export function sanitizeJornada(input: unknown): JornadaState {
  const source = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const startsIn = (source.starts && typeof source.starts === 'object' ? source.starts : {}) as Record<string, unknown>;
  const starts: JornadaState['starts'] = {};
  for (const id of ['f1', 'f2', 'f3'] as const) if (isDate(startsIn[id])) starts[id] = startsIn[id] as string;
  const tasksIn = (source.tasks && typeof source.tasks === 'object' ? source.tasks : {}) as Record<string, unknown>;
  const tasks: JornadaState['tasks'] = {};
  for (const [id, raw] of Object.entries(tasksIn)) {
    if (!taskIds.has(id) || !raw || typeof raw !== 'object') continue;
    const value = raw as Record<string, unknown>;
    const entry: JornadaTaskState = {};
    if (JORNADA_STATUSES.includes(value.status as JornadaStatus)) entry.status = value.status as JornadaStatus;
    const note = text(value.note, 4000); if (note) entry.note = note;
    const title = text(value.title, 200); if (title) entry.title = title;
    const details = text(value.details, 600); if (details) entry.details = details;
    if (isDate(value.doneAt)) entry.doneAt = value.doneAt as string;
    if (Object.keys(entry).length) tasks[id] = entry;
  }
  return { starts, tasks };
}
