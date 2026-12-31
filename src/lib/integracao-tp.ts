import { ACOES_GUIOES, aplicarGuiao, type RegistoReuniao } from "./guioes-reunioes";
import { dataLisboa, somarDias } from "./core-rank";
import { uuidOnboarding } from "./onboarding-tp";
import { ACOES_ORIENTADAS, aplicarOrientacao, tarefaOrientada, type OrientacaoIntegracao } from "./integracao-orientada";
import { equivalentesJornada, reporteJornada, tarefaJornadaValida } from "./jornada-15k";

export type ResponsavelIntegracao = "mentor" | "tp" | "ambos";
export type EstadoTarefaIntegracao = "por-fazer" | "em-curso" | "reportada" | "validada" | "a-corrigir" | "na";
export const ESTADOS_TAREFA_INTEGRACAO: Record<EstadoTarefaIntegracao, string> = {
  "por-fazer": "Por fazer", "em-curso": "Em curso", reportada: "Reportada pelo TP", validada: "Validada", "a-corrigir": "A corrigir", na: "Não aplicável",
};
const t = (id: string, titulo: string, responsavel: ResponsavelIntegracao, antigas: string[] = []) => ({ id, titulo, responsavel, antigas });
/** Modelo imutável transcrito de Ordens_Tenho_um_Novo_TP_Dashboard.docx. Cada ficha guarda a sua versão. */
export const MODELO_INTEGRACAO = [
  { id: "preparacao", titulo: "Preparação e boas-vindas", dia: 2, minutos: 0, guiao: ["Primeiras 24–48 horas. O mentor propõe dois horários e prepara as demonstrações. Os grupos são voluntários."], tarefas: [
    t("boas-vindas", "Enviar boas-vindas personalizadas e propor dois horários para reunir.", "mentor", ["mensagem-boas-vindas"]),
    t("email", "Confirmar receção do e-mail de onboarding.", "ambos", ["email-onboarding"]),
    t("dashboard", "Confirmar acesso ao dashboard.", "ambos", ["acesso-dashboard"]),
    t("app", "Confirmar instalação da app e notificações no dispositivo.", "ambos", ["instalar-app", "ativar-notificacoes"]),
    t("myoffice", "Confirmar acesso ao MyOffice e localizar o site pessoal.", "tp"),
    t("questionario", "Responder ao questionário inicial, se possível antes da reunião.", "tp"),
    t("agenda", "Marcar a reunião do dia 1 ou 2 e preparar dashboard, app, calendário, eventos, Academia e MyOffice.", "mentor"),
  ] },
  { id: "reuniao-1", titulo: "Reunião 1 — Acolher e orientar", dia: 2, minutos: 60, guiao: [
    "0–10 min · Motivação, objetivos, experiência, tempo disponível, receios e prioridade; rever o questionário.",
    "10–20 min · Negócio próprio, compromisso e apoio. Vendas primeiro; equipa por opção. Usar regras oficiais vigentes, sem prometer ganhos.",
    "20–30 min · Dashboard, app, comunicados e notificações. O TP abre a app e localiza um aviso.",
    "30–40 min · Calendário, formações, eventos e grupos. O TP encontra a próxima formação e evento e escolhe as formações prioritárias.",
    "40–50 min · Academia, MyOffice e site pessoal. O TP repete uma pesquisa básica sem efetuar reserva.",
    "50–60 min · Objetivo Missão 15K, agenda e três compromissos com prazo; marcar a reunião do dia 7.",
  ], tarefas: [
    t("objetivos", "Rever motivação, objetivos, disponibilidade, experiência, receios e questionário.", "ambos"),
    t("negocio", "Explicar compromisso, apoio e regras oficiais do negócio, sem prometer ganhos.", "mentor"),
    t("aviso", "O TP abre a app e encontra uma informação ou aviso.", "tp"),
    t("formacao-evento", "O TP encontra a próxima formação e um evento presencial; escolher formação prioritária.", "tp"),
    t("pesquisa-base", "O TP localiza Academia e MyOffice e repete uma pesquisa sem reservar.", "tp"),
    t("compromissos", "Definir três tarefas com prazo: dashboard/formação, Academia e pesquisa; marcar dia 7.", "ambos"),
  ] },
  { id: "checkin-3", titulo: "Check-in do dia 3", dia: 3, minutos: 0, guiao: ["Check-in curto, em data ajustável. Perguntar o que fez, o que falta e onde precisa de ajuda. O registo fica no dashboard."], tarefas: [
    t("acessos", "Rever acessos, app e notificações.", "ambos"),
    t("primeira-pesquisa", "Rever a formação inicial e a primeira pesquisa.", "ambos"),
    t("dificuldade", "Registar dificuldade, ação acordada e data de revisão.", "mentor"),
  ] },
  { id: "reuniao-2", titulo: "Reunião 2 — Pesquisa e primeira proposta", dia: 7, minutos: 45, guiao: [
    "0–10 min · Rever os três compromissos, formações e dúvidas; confirmar próximo evento/formação.",
    "10–20 min · O TP partilha ecrã, abre MyOffice e mostra onde pesquisar. Demonstrar apenas o passo que falta.",
    "20–40 min · Clarificar pedido e comparar duas ou três opções, serviços, localização, preço total, condições, disponibilidade e validade.",
    "40–45 min · O TP recomenda a opção, explica-a como ao cliente e repete um passo sem ajuda. Guardar feedback, tarefa e próxima reunião.",
    "Até ao dia 15 · Concluir formação escolhida; explorar site profissional e apresentação; organizar contactos e blocos de trabalho; preparar proposta, apresentar e combinar follow-up. Registar atividade e dúvidas.",
  ], tarefas: [
    t("revisao", "Rever compromissos, dúvidas, formação e acessos.", "ambos"),
    t("demonstracao", "O TP mostra no MyOffice onde pesquisar.", "tp"),
    t("comparar", "Clarificar pedido e comparar duas ou três opções e condições oficiais.", "tp"),
    t("recomendar", "Recomendar, justificar e apresentar a opção; repetir um passo sem ajuda.", "tp"),
    t("feedback", "Guardar feedback, compromisso com prazo e próxima reunião; reforçar competências que ainda precisam de ajuda.", "mentor"),
    t("plano-15", "Combinar formação, contactos, blocos de trabalho, proposta e follow-up até ao dia 15.", "ambos"),
  ] },
  { id: "reuniao-3", titulo: "Reunião 3 — Proposta e reserva", dia: 15, minutos: 30, guiao: [
    "0–10 min · Rever pedidos, propostas, follow-ups, formação e bloqueios. Sem pedidos reais, usar uma simulação.",
    "10–25 min · Roleplay de briefing, proposta e objeções; necessidades, opções, preço, condições e follow-up. Demonstrar reserva quando adequado, sem reservas fictícias reais.",
    "25–30 min · Feedback específico, exercício de reforço, tarefa de reserva/pós-venda e prazo; agendar dia 21.",
    "Perguntar: o que o cliente valorizava? Porquê estas opções? O que está incluído? O que falta confirmar? Quando voltas a contactar?",
  ], tarefas: [
    t("atividade", "Rever atividade, formação e bloqueios; usar simulação se necessário.", "ambos"),
    t("roleplay", "Demonstrar briefing, proposta, objeções, condições, follow-up e processo de reserva adequado.", "tp"),
    t("reforco", "Guardar feedback específico, exercício, tarefa de reserva/pós-venda, prazo e dia 21.", "mentor"),
  ] },
  { id: "checkin-21", titulo: "Check-in do dia 21", dia: 21, minutos: 0, guiao: ["Rever a atividade e dúvidas; identificar bloqueio principal e ação até ao dia 30. Urgências de clientes seguem os canais oficiais."], tarefas: [
    t("bloqueio", "Rever atividade e acordar uma ação para o bloqueio principal.", "ambos"),
    t("regras", "O TP encontra as regras atuais de documentação, pagamento, reserva, alterações, cancelamentos e pós-venda.", "tp"),
    t("suporte", "Praticar pedido de apoio com contexto, referência interna, verificação prévia e pergunta concreta.", "tp"),
  ] },
  { id: "reuniao-4", titulo: "Reunião 4 — Autonomia", dia: 30, minutos: 30, guiao: [
    "0–10 min · Rever objetivos, formação, contactos, pedidos, propostas, reservas, faturação e dificuldades.",
    "10–20 min · O TP encontra formação/evento, pesquisa ou apresenta proposta, verifica condições e sabe pedir apoio. Atualizar competências.",
    "20–30 min · Prioridade até ao dia 60, ação com prazo e próxima revisão. Core Rank apenas por adesão voluntária.",
    "Escolher Domina a base, Precisa de reforço ou Disponibilidade mudou. A integração não exige uma primeira venda.",
    "Dias 45 e 60 · Rever percursos ainda ativos, resultados válidos, tarefas e bloqueios. Não prolongar o prazo original do Core Rank.",
  ], tarefas: [
    t("rever", "Rever objetivos, formação, atividade, resultados disponíveis e dificuldades.", "ambos"),
    t("autonomia", "Observar a execução e atualizar a grelha de competências.", "mentor"),
    t("plano-60", "Registar decisão, prioridade até ao dia 60, ação, prazo e próxima revisão.", "ambos"),
  ] },
] as const;
export const COMPETENCIAS_INTEGRACAO = [
  ["app", "App e notificações"], ["informacao", "Encontrar informação, formação e eventos"], ["myoffice", "MyOffice e site pessoal"],
  ["briefing", "Briefing do cliente"], ["pesquisa", "Pesquisa e comparação"], ["proposta", "Apresentação da proposta"],
  ["followup", "Follow-up e objeções"], ["condicoes", "Verificar condições"], ["reserva", "Reserva e pós-venda"],
  ["apoio", "Pedir apoio oficial"], ["rotina", "Rotina e registo de atividade"], ["oportunidade", "Apresentar a oportunidade, se aplicável"],
] as const;
export const EXERCICIO_INTEGRACAO = "Dois adultos querem um city break de três noites, com saída do Porto, datas flexíveis, hotel bem localizado e orçamento moderado. Clarificar destino, datas, orçamento concreto, preferências e serviços; comparar duas ou três opções e condições em fonte oficial; recomendar e justificar. Não efetuar reservas fictícias reais.";
export const REGRA_INTEGRACAO = "Eu mostro. Fazemos em conjunto. Tu fazes. Eu observo e dou feedback. O objetivo é que consigas repetir sem mim.";
export type PapelIntegracao = "tp" | "mentor" | "admin";
export interface AutorIntegracao { email: string; nome: string; papel: PapelIntegracao }
export interface TarefaIntegracao { id: string; etapa: string; titulo: string; instrucao: string; responsavel: ResponsavelIntegracao; prazo: string; formacaoId: string | null; estado: EstadoTarefaIntegracao; motivo: string; em: string | null; autor: string | null; personalizada: boolean; versao?: number }
export interface ReuniaoIntegracao { etapa: string; prevista: string; realizada: string | null; estado: "marcada" | "realizada" | "reagendada" | "faltou"; resumo: string; feedback: string; bloqueios: string; acao: string; prazo: string; revisaoEm: string; observada: boolean; decisao: "" | "domina" | "reforco" | "disponibilidade"; mentor: string; revisadaEm?: string | null; revisaoNota?: string }
export interface CompetenciaIntegracao { id: string; nivel: "por-aprender" | "com-ajuda" | "autonomo" | "na"; evidencia: string; reforco: string; em: string; autor: string }
export interface BloqueioIntegracao { id: string; texto: string; urgente: boolean; resolvido: boolean; acao: string; revisaoEm: string; autor: string; em: string }
export interface EstadoIntegracao {
  orientacao?: OrientacaoIntegracao;
  /** Marcas do percurso Missão 15K, independentes do arranque da integração pelo mentor. */
  jornada?: Record<string, { em: string; autor: string }>;
  /** Cinco reuniões do mentor (1–5), independentes das etapas do modelo anterior. */
  guioes15k?: Record<string, RegistoReuniao>;
  modelo: 1; revisao: number; inicio: string | null; concluidaEm: string | null; pausada: { motivo: string; revisaoEm: string } | null;
  mentorAtribuido: string | null; alertas: boolean; tarefas: TarefaIntegracao[]; etapas: Record<string, { concluidaEm: string | null; autor: string | null }>;
  reunioes: Record<string, ReuniaoIntegracao>; competencias: Record<string, CompetenciaIntegracao>; bloqueios: BloqueioIntegracao[];
  notas: { id: string; texto: string; privada: boolean; autor: string; em: string }[]; atualizadoEm: string | null;
}
export interface PedidoIntegracao { idPedido: string; revisao: number; acao: string; dados: Record<string, unknown> }
export interface EventoIntegracao { id: string; em: string; autor: AutorIntegracao; pedido: PedidoIntegracao; antes: unknown; depois: unknown; privada: boolean }
export class ErroIntegracao extends Error { constructor(message: string, public status = 400) { super(message); } }
export const diaIntegracaoValido = (v: unknown): v is string => typeof v === "string" && /^20\d\d-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(`${v}T12:00:00Z`)) && new Date(`${v}T12:00:00Z`).toISOString().slice(0, 10) === v;
export function estadoInicialIntegracao(): EstadoIntegracao {
  return { modelo: 1, revisao: 0, inicio: null, concluidaEm: null, pausada: null, mentorAtribuido: null, alertas: false, tarefas: [], etapas: {}, reunioes: {}, competencias: {}, bloqueios: [], notas: [], atualizadoEm: null };
}
export function validarPedidoIntegracao(v: unknown): PedidoIntegracao {
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new ErroIntegracao("Pedido inválido.");
  const p = v as PedidoIntegracao;
  if (!uuidOnboarding(p.idPedido) || !Number.isSafeInteger(p.revisao) || p.revisao < 0 || !p.dados || typeof p.dados !== "object" || Array.isArray(p.dados)
    || ![...ACOES_ORIENTADAS, ...ACOES_GUIOES, "iniciar", "tarefa", "adicionar-tarefa", "reuniao", "rever-acao", "concluir-etapa", "reabrir-etapa", "competencia", "bloqueio", "nota", "pausar", "retomar", "concluir", "reativar", "configurar", "jornada"].includes(p.acao)) throw new ErroIntegracao("Atualiza a ficha e escolhe uma ação válida.");
  if (Object.keys(p).some(k => !["idPedido", "revisao", "acao", "dados"].includes(k))) throw new ErroIntegracao("Campos de pedido inválidos.");
  if (JSON.stringify(p).length > 18000) throw new ErroIntegracao("O registo é demasiado longo.");
  return p;
}
const texto = (d: Record<string, unknown>, k: string, obrigatorio = true, max = 2000) => {
  if (typeof d[k] !== "string" || String(d[k]).length > max || (obrigatorio && !String(d[k]).trim())) throw new ErroIntegracao(`Preenche ${k}, até ${max} caracteres.`);
  return String(d[k]).trim();
};
const dia = (d: Record<string, unknown>, k: string) => { if (!diaIntegracaoValido(d[k])) throw new ErroIntegracao(`Escolhe uma data válida para ${k}.`); return d[k]; };
const escolha = <T extends string>(v: unknown, valores: readonly T[]): T => { if (!valores.includes(v as T)) throw new ErroIntegracao("Escolhe uma opção válida."); return v as T; };
export function aplicarPedidoIntegracao(anterior: EstadoIntegracao, p: PedidoIntegracao, autor: AutorIntegracao, agora = new Date(), contexto?: Parameters<typeof aplicarOrientacao>[3]) {
  validarPedidoIntegracao(p);
  if (p.revisao !== anterior.revisao) throw new ErroIntegracao("A ficha foi atualizada por outra pessoa. Atualiza antes de guardar.", 409);
  const s = structuredClone(anterior), d = p.dados, em = agora.toISOString(), hoje = dataLisboa(agora), gestor = autor.papel !== "tp";
  if (ACOES_ORIENTADAS.includes(p.acao)) {
    const alteracao = aplicarOrientacao(s, p, autor, contexto ?? { tp: autor.email, mentor: gestor ? autor.email : null }, agora);
    s.revisao++; s.atualizadoEm = em;
    return { estado: s, evento: { id: p.idPedido, em, autor, pedido: p, ...alteracao } satisfies EventoIntegracao };
  }
  if (ACOES_GUIOES.includes(p.acao)) {
    const alteracao = aplicarGuiao(s, p, autor, agora);
    s.revisao++; s.atualizadoEm = em;
    return { estado: s, evento: { id: p.idPedido, em, autor, pedido: p, ...alteracao } satisfies EventoIntegracao };
  }
  const tarefaOpcional = p.acao === "tarefa" && s.tarefas.some(t => t.id === d.id && ["lideranca", "continuidade"].includes(t.etapa));
  // A Missão continua antes do arranque e depois da conclusão da integração; pedir ajuda também.
  const semFase = ["jornada", "bloqueio", "nota"].includes(p.acao);
  if (!gestor && !["jornada", "tarefa", "bloqueio", "nota"].includes(p.acao)) throw new ErroIntegracao("Esta ação é do mentor ou da administração.", 403);
  if (!s.inicio && !semFase && !tarefaOpcional && !["iniciar", "configurar"].includes(p.acao)) throw new ErroIntegracao("Inicia ou reativa a integração antes de registar ações.");
  if (s.concluidaEm && !semFase && !tarefaOpcional && !["reabrir-etapa", "reativar", "nota", "configurar", "rever-acao"].includes(p.acao)) throw new ErroIntegracao("Reabre a integração, com motivo, antes de alterar o plano.");
  if (s.pausada && !semFase && !tarefaOpcional && !["retomar", "reativar", "nota", "configurar"].includes(p.acao)) throw new ErroIntegracao("Retoma o plano antes de alterar as tarefas.");
  let antes: unknown = null, depois: unknown = null, privada = false;
  const etapa = () => { const id = texto(d, "etapa", true, 80); if (!MODELO_INTEGRACAO.some(e => e.id === id)) throw new ErroIntegracao("Etapa inválida."); return id; };
  const aberta = (id: string) => { if (s.etapas[id]?.concluidaEm) throw new ErroIntegracao("Reabre esta etapa, com motivo, antes de a alterar."); };
  switch (p.acao) {
    case "iniciar": {
      if (s.inicio) throw new ErroIntegracao("Esta integração já foi iniciada.", 409);
      s.inicio = dia(d, "inicio"); if (s.inicio > hoje) throw new ErroIntegracao("O início não pode ser no futuro.");
      if (d.historico === true) texto(d, "motivo");
      s.tarefas = MODELO_INTEGRACAO.flatMap(e => e.tarefas.map(tarefa => ({ id: `${e.id}:${tarefa.id}`, etapa: e.id, titulo: tarefa.titulo, instrucao: tarefa.titulo, responsavel: tarefa.responsavel,
        prazo: somarDias(s.inicio!, e.dia - 1), formacaoId: null, estado: "por-fazer" as const, motivo: "", em: null, autor: null, personalizada: false })));
      s.etapas = Object.fromEntries(MODELO_INTEGRACAO.map(e => [e.id, { concluidaEm: null, autor: null }])); depois = { inicio: s.inicio, motivo: d.motivo ?? "" }; break;
    }
    case "tarefa": {
      const tarefa = s.tarefas.find(t => t.id === d.id); if (!tarefa) throw new ErroIntegracao("Tarefa não encontrada."); aberta(tarefa.etapa);
      const estado = escolha(d.estado, Object.keys(ESTADOS_TAREFA_INTEGRACAO) as EstadoTarefaIntegracao[]);
      const orientada = tarefaOrientada(s, tarefa, contexto?.opcao ?? s.orientacao?.escolha?.opcao ?? "vendas");
      if (!orientada.disponivel && !["por-fazer", "a-corrigir"].includes(estado)) throw new ErroIntegracao(orientada.foraCaminho ? "Esta tarefa está fora do percurso escolhido." : `Conclui as dependências ou pede uma exceção justificada: ${orientada.motivoBloqueio}`);
      if (!gestor && tarefa.id.startsWith("social-") && estado === "na") texto(d, "motivo");
      if (!gestor && (tarefa.responsavel === "mentor" || !["reportada", "em-curso", ...(tarefa.id.startsWith("social-") ? ["na"] : [])].includes(estado))) throw new ErroIntegracao("O TP reporta as suas tarefas; o mentor valida.", 403);
      const anteriorTarefa = structuredClone(tarefa); antes = anteriorTarefa; tarefa.estado = estado;
      tarefa.motivo = texto(d, "motivo", estado === "na" || estado === "a-corrigir");
      if (gestor) { if (d.prazo !== undefined) tarefa.prazo = dia(d, "prazo"); if (d.formacaoId !== undefined) tarefa.formacaoId = d.formacaoId === null ? null : texto(d, "formacaoId", true, 300); }
      if (anteriorTarefa.estado !== tarefa.estado || anteriorTarefa.motivo !== tarefa.motivo || anteriorTarefa.prazo !== tarefa.prazo || anteriorTarefa.formacaoId !== tarefa.formacaoId || anteriorTarefa.autor !== autor.email) { tarefa.em = em; tarefa.autor = autor.email; tarefa.versao = (anteriorTarefa.versao ?? 0) + 1; }
      depois = tarefa; break;
    }
    case "jornada": {
      const id = d.tarefa; if (!tarefaJornadaValida(id) || typeof d.concluido !== "boolean") throw new ErroIntegracao("Escolhe uma tarefa válida da Missão 15K.");
      s.jornada ??= {}; antes = s.jornada[id] ?? null;
      if (!d.concluido) delete s.jornada[id];
      else {
        s.jornada[id] = { em, autor: autor.email };
        // Voltar a assinalar depois de um pedido de correção devolve a tarefa ao mentor.
        for (const t of s.tarefas) if (equivalentesJornada(id).includes(t.id) && t.estado === "a-corrigir" && !s.etapas[t.etapa]?.concluidaEm) {
          t.estado = "reportada"; t.motivo = "Correção assinalada na Missão 15K."; t.em = em; t.autor = "automatico"; t.versao = (t.versao ?? 0) + 1;
        }
      }
      depois = { tarefa: id, concluido: d.concluido }; break;
    }
    case "adicionar-tarefa": {
      const id = texto(d, "id", true, 100); if (!uuidOnboarding(id) || s.tarefas.some(t => t.id === id)) throw new ErroIntegracao("Identificador de tarefa inválido ou já utilizado.");
      const idEtapa = etapa(); aberta(idEtapa);
      const tarefa: TarefaIntegracao = { id, etapa: idEtapa, titulo: texto(d, "titulo", true, 200), instrucao: texto(d, "instrucao"), responsavel: escolha(d.responsavel, ["mentor", "tp", "ambos"]), prazo: dia(d, "prazo"), formacaoId: d.formacaoId ? texto(d, "formacaoId", true, 300) : null,
        estado: "por-fazer", motivo: "", em, autor: autor.email, personalizada: true };
      s.tarefas.push(tarefa); depois = tarefa; break;
    }
    case "reuniao": {
      const id = etapa(); aberta(id); const estado = escolha(d.estado, ["marcada", "realizada", "reagendada", "faltou"]);
      const realizada = d.realizada ? dia(d, "realizada") : null;
      if (realizada && realizada > hoje) throw new ErroIntegracao("A data realizada não pode ser no futuro.");
      if (estado === "realizada" && !realizada) throw new ErroIntegracao("Indica a data em que a reunião ou check-in foi realizado.");
      const obrigatorio = estado === "realizada";
      const reuniao: ReuniaoIntegracao = { etapa: id, prevista: texto(d, "prevista", true, 32), realizada, estado,
        resumo: texto(d, "resumo", obrigatorio), feedback: texto(d, "feedback", obrigatorio), bloqueios: texto(d, "bloqueios", false), acao: texto(d, "acao", obrigatorio), prazo: dia(d, "prazo"), revisaoEm: dia(d, "revisaoEm"),
        observada: d.observada === true, decisao: escolha(d.decisao ?? "", ["", "domina", "reforco", "disponibilidade"]), mentor: autor.email };
      if (!/^20\d\d-\d\d-\d\dT\d\d:\d\d$/.test(reuniao.prevista) || !diaIntegracaoValido(reuniao.prevista.slice(0, 10)) || Number(reuniao.prevista.slice(11, 13)) > 23 || Number(reuniao.prevista.slice(14)) > 59) throw new ErroIntegracao("Indica a data e hora previstas em Lisboa.");
      if (reuniao.prazo < (realizada ?? reuniao.prevista.slice(0, 10)) || reuniao.revisaoEm < (realizada ?? reuniao.prevista.slice(0, 10))) throw new ErroIntegracao("O prazo e a próxima revisão não podem ser anteriores à reunião.");
      antes = s.reunioes[id] ?? null; s.reunioes[id] = reuniao; depois = reuniao; break;
    }
    case "concluir-etapa": {
      const id = etapa(); aberta(id);
      if (s.tarefas.some(t => t.etapa === id && !tarefaOrientada(s, t, contexto?.opcao).foraCaminho && (!["validada", "na"].includes(t.estado) || tarefaOrientada(s, t, contexto?.opcao).revisaoNecessaria))) throw new ErroIntegracao("Valida as ações aplicáveis e revê as dependências; uma tarefa não aplicável exige motivo.");
      if (id !== "preparacao") {
        const r = s.reunioes[id];
        if (!r || r.estado !== "realizada" || !r.realizada || !r.resumo || !r.feedback || !r.acao || !r.prazo || !r.revisaoEm) throw new ErroIntegracao("Guarda a reunião ou check-in realizado, feedback, ação, prazo e próxima revisão.");
        if (id.startsWith("reuniao-") && !r.observada) throw new ErroIntegracao("Confirma a execução observada antes de concluir a reunião.");
        if (id === "reuniao-4" && !r.decisao) throw new ErroIntegracao("Regista a decisão da avaliação final.");
      }
      antes = s.etapas[id]; s.etapas[id] = { concluidaEm: em, autor: autor.email }; depois = s.etapas[id]; break;
    }
    case "rever-acao": {
      const id = etapa(), r = s.reunioes[id];
      if (!r || r.estado !== "realizada") throw new ErroIntegracao("Escolhe uma reunião realizada com uma ação acordada.");
      antes = structuredClone(r); r.revisadaEm = em; r.revisaoNota = texto(d, "nota"); depois = r; break;
    }
    case "reabrir-etapa": {
      const id = etapa(); texto(d, "motivo"); if (!s.etapas[id]?.concluidaEm) throw new ErroIntegracao("Esta etapa já está aberta.");
      antes = s.etapas[id]; s.etapas[id] = { concluidaEm: null, autor: null }; s.concluidaEm = null; depois = { etapa: id, motivo: d.motivo }; break;
    }
    case "competencia": {
      const id = escolha(d.id, COMPETENCIAS_INTEGRACAO.map(c => c[0]));
      const nivel = escolha(d.nivel, ["por-aprender", "com-ajuda", "autonomo", "na"]);
      if (nivel === "na" && id !== "oportunidade") throw new ErroIntegracao("Os fundamentos de reservas aplicam-se a todos os TPs.");
      const competencia: CompetenciaIntegracao = { id, nivel, evidencia: texto(d, "evidencia", nivel === "autonomo" || nivel === "na"), reforco: texto(d, "reforco", nivel === "com-ajuda"), em, autor: autor.email };
      antes = s.competencias[id] ?? null; s.competencias[id] = competencia; depois = competencia; break;
    }
    case "bloqueio": {
      const id = texto(d, "id", true, 100); if (!uuidOnboarding(id)) throw new ErroIntegracao("Identificador de bloqueio inválido.");
      const atual = s.bloqueios.find(b => b.id === id);
      if (!gestor && (d.resolvido === true || (atual && atual.autor !== autor.email))) throw new ErroIntegracao("O mentor revê e resolve o bloqueio.", 403);
      const b: BloqueioIntegracao = { id, texto: texto(d, "texto"), urgente: d.urgente === true, resolvido: d.resolvido === true, acao: texto(d, "acao", d.resolvido === true), revisaoEm: dia(d, "revisaoEm"), autor: atual?.autor ?? autor.email, em };
      antes = atual ?? null; s.bloqueios = [...s.bloqueios.filter(b => b.id !== id), b]; depois = b; break;
    }
    case "nota": {
      privada = d.privada === true; if (!gestor && privada) throw new ErroIntegracao("As notas de gestão são reservadas ao mentor e à administração.", 403);
      const nota = { id: p.idPedido, texto: texto(d, "texto"), privada, autor: autor.email, em }; s.notas.push(nota); depois = nota; break;
    }
    case "pausar": s.pausada = { motivo: texto(d, "motivo"), revisaoEm: dia(d, "revisaoEm") }; depois = s.pausada; break;
    case "retomar": antes = s.pausada; if (!s.pausada) throw new ErroIntegracao("O plano não está pausado."); texto(d, "motivo"); s.pausada = null; depois = { motivo: d.motivo }; break;
    case "concluir": {
      if (MODELO_INTEGRACAO.some(e => !s.etapas[e.id]?.concluidaEm) || s.bloqueios.some(b => !b.resolvido)) throw new ErroIntegracao("Conclui as etapas e resolve os bloqueios de integração.");
      if (s.reunioes["reuniao-4"]?.decisao !== "domina" || COMPETENCIAS_INTEGRACAO.some(([id]) => !["autonomo", ...(id === "oportunidade" ? ["na"] : [])].includes(s.competencias[id]?.nivel ?? ""))) throw new ErroIntegracao("A conclusão exige autonomia de base demonstrada e a decisão «Domina a base».");
      s.concluidaEm = em; depois = { concluidaEm: em }; break;
    }
    case "reativar": {
      if (!s.inicio) throw new ErroIntegracao("Inicia o modelo com data e motivo para reativar um histórico antigo.");
      antes = { concluidaEm: s.concluidaEm, pausada: s.pausada }; texto(d, "motivo"); const revisaoEm = dia(d, "revisaoEm"); s.concluidaEm = null; s.pausada = null;
      s.etapas["reuniao-4"] = { concluidaEm: null, autor: null }; depois = { motivo: d.motivo, revisaoEm }; break;
    }
    case "configurar": {
      if (autor.papel !== "admin") throw new ErroIntegracao("Só a administração atribui mentores e configura alertas.", 403);
      antes = { mentorAtribuido: s.mentorAtribuido, alertas: s.alertas };
      s.mentorAtribuido = d.mentor === null ? null : texto(d, "mentor", true, 254).toLowerCase();
      if (typeof d.alertas !== "boolean") throw new ErroIntegracao("Configuração de alertas inválida.");
      s.alertas = d.alertas; depois = { mentorAtribuido: s.mentorAtribuido, alertas: s.alertas }; break;
    }
  }
  s.revisao++; s.atualizadoEm = em;
  return { estado: s, evento: { id: p.idPedido, em, autor, pedido: p, antes: structuredClone(antes), depois: structuredClone(depois), privada } satisfies EventoIntegracao };
}
export function resumoIntegracao(s: EstadoIntegracao, hoje: string, historico = false) {
  const concluidas = MODELO_INTEGRACAO.filter(e => s.etapas[e.id]?.concluidaEm).length;
  const seguinte = MODELO_INTEGRACAO.find(e => !s.etapas[e.id]?.concluidaEm);
  const tarefas = s.tarefas.filter(t => !s.etapas[t.etapa]?.concluidaEm && !["validada", "na"].includes(t.estado));
  const atrasadas = tarefas.filter(t => t.prazo < hoje), reunioes = Object.values(s.reunioes).filter(r => r.estado !== "realizada").sort((a, b) => a.prevista.localeCompare(b.prevista));
  const bloqueios = s.bloqueios.filter(b => !b.resolvido), reuniaoAtrasada = reunioes.find(r => r.prevista.slice(0, 10) < hoje || r.estado === "faltou");
  const cor = s.pausada ? "pausado" : bloqueios.length ? "ajuda" : s.concluidaEm ? "concluido" : atrasadas.length || reuniaoAtrasada ? "atrasado" : s.inicio ? "ativo" : historico ? "historico" : "novo";
  const nomes = { pausado: "Pausado", concluido: "Integração concluída", ajuda: "Precisa de ajuda", atrasado: "Atrasado", ativo: "Em acompanhamento", historico: "Histórico anterior", novo: "Por começar" };
  const motivo = s.pausada ? s.pausada.motivo : bloqueios[0]?.texto ?? (s.concluidaEm ? "Autonomia e etapas validadas" : reuniaoAtrasada ? "Reunião ou check-in planeado por rever pelo mentor" : atrasadas.length ? `${atrasadas.length} tarefa(s) fora do prazo acordado; confirmar o estado com o responsável` : seguinte?.titulo ?? "Rever conclusão");
  return { cor, estado: nomes[cor], motivo, concluidas, total: 7, seguinte: seguinte?.id ?? null, prazo: [...tarefas.map(t => t.prazo), reunioes[0]?.prevista.slice(0, 10)].filter((d): d is string => !!d).sort()[0] ?? null,
    dia: s.inicio ? Math.max(1, Math.floor((Date.parse(hoje) - Date.parse(s.inicio)) / 86400000) + 1) : null, proximaReuniao: reunioes[0] ?? null,
    urgentes: bloqueios.filter(b => b.urgente).length, tarefasAtrasadasMentor: atrasadas.filter(t => t.estado === "reportada" || t.responsavel !== "tp").length, tarefasAtrasadasTP: atrasadas.filter(t => t.estado !== "reportada" && t.responsavel !== "mentor").length,
    acoesSemRevisao: Object.values(s.reunioes).filter(r => r.estado === "realizada" && !r.revisadaEm && r.revisaoEm < hoje).length,
    prioridade: bloqueios.some(b => b.urgente) ? 0 : bloqueios.length ? 1 : reuniaoAtrasada || atrasadas.length ? 2 : 3 };
}

/** Sincroniza só equivalências explícitas; um check do TP é reporte, nunca avaliação de autonomia. */
export function sincronizarTarefasIntegracao(estado: EstadoIntegracao, antigo: { feitos: string[]; feitosMentor: string[]; atualizadoEm: string | null; progressoTP: { atualizadoEm: string | null } }) {
  const s = structuredClone(estado);
  for (const e of MODELO_INTEGRACAO) for (const modelo of e.tarefas) {
    if (!modelo.antigas.length || s.etapas[e.id]?.concluidaEm) continue;
    const tarefa = s.tarefas.find(t => t.id === `${e.id}:${modelo.id}`);
    if (!tarefa || (tarefa.autor && tarefa.autor !== "automatico") || !["por-fazer", "reportada"].includes(tarefa.estado)) continue;
    const coincide = modelo.antigas.every(id => antigo.feitos.includes(id));
    if (coincide) {
      tarefa.estado = modelo.antigas.every(id => antigo.feitosMentor.includes(id)) ? "validada" : "reportada";
      tarefa.autor = "automatico"; tarefa.em = antigo.progressoTP.atualizadoEm ?? antigo.atualizadoEm;
      tarefa.motivo = "Equivalência com os registos existentes. A etapa e a competência exigem validação do mentor.";
    } else if (tarefa.autor === "automatico") { tarefa.estado = "por-fazer"; tarefa.autor = null; tarefa.em = null; tarefa.motivo = ""; }
  }
  return sincronizarJornada(s);
}
/** As marcas da Missão 15K chegam ao mentor como reporte; nunca como validação. */
export function sincronizarJornada(estado: EstadoIntegracao) {
  const s = structuredClone(estado);
  for (const t of s.tarefas) {
    if (s.etapas[t.etapa]?.concluidaEm || !["por-fazer", "reportada"].includes(t.estado)) continue;
    if (t.autor && t.autor !== "automatico" && !(t.id.startsWith("social-") && t.estado === "por-fazer")) continue;
    const em = reporteJornada(s, t.id);
    if (em && t.estado === "por-fazer") { t.estado = "reportada"; t.autor = "automatico"; t.em = em; t.motivo = "Assinalada pelo TP na Missão 15K."; }
    else if (!em && t.autor === "automatico" && !MODELO_INTEGRACAO.some(e => e.tarefas.some(m => `${e.id}:${m.id}` === t.id && m.antigas.length))) { t.estado = "por-fazer"; t.autor = null; t.em = null; t.motivo = ""; }
  }
  return s;
}
