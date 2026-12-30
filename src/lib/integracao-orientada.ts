import type { AutorIntegracao, EstadoIntegracao, PedidoIntegracao, TarefaIntegracao } from "./integracao-tp";
import { dataLisboa, somarDias } from "./core-rank";

export type OpcaoPlano = "vendas" | "ambos";
export interface RegraTarefa { depende: string[]; caminho: "todos" | "equipa"; recurso: string; excecao?: { motivo: string; autor: string; em: string } }
export interface CompromissoTP { porque: string; objetivo: string; prazo: string; horas: number; dias: string; blocos: string; desafio: string; apoio: string; em: string; autor: string; confirmado: boolean }
export interface AgendaAcompanhamento {
  id: string; etapa: string; opcoes: string[]; fuso: string; proposta: string | null; inicioConfirmado: string | null;
  minutos: number; local: string; tipo: string; participantes: string[]; mentor: string | null;
  aceitaPor: "tp" | "mentor" | null; estado: "disponibilidade" | "proposta" | "confirmada" | "cancelada" | "faltou";
  lembreteMinutos: number; em: string; autor: string; motivo: string;
}
export interface AcaoIntervencao { id: string; tipo: "boas-vindas" | "validacoes" | "bloqueios" | "reunioes" | "reconhecimento" | "duplicacao" | "questionario"; titulo: string; motivo: string; tarefaId: string | null; prazo: string; urgente: boolean; responsabilidade: "mentor" | "tp"; responsavelEmail?: string | null; estado: "pendente" | "em-curso" | "resolvida" | "adiada" | "dispensada"; resolucao: string; em: string; autor: string }
export interface ModeloMensagem { id: string; titulo: string; texto: string; recurso: string; publicado: boolean; versao: number; em: string; autor: string }
export interface GuiaoInterativo { etapa: string; preparacao: string; blocos: Record<string, string>; checks: string[]; resumo: string; feedback: string; bloqueio: string; acao: string; responsavel: "tp" | "mentor" | "ambos"; prazo: string; proximoEncontro: string; decisao?: "" | "domina" | "reforco" | "disponibilidade"; concluidoEm: string | null; em: string; autor: string }
export interface OrientacaoIntegracao {
  modelo: 1; dependenciasAtivas: boolean; revistasEm: string | null; regras: Record<string, RegraTarefa>;
  escolha: { opcao: OpcaoPlano; estado: "ativo" | "pausado" | "desistiu"; motivo: string; em: string; autor: string } | null;
  compromisso: CompromissoTP | null; propostaCompromisso: CompromissoTP | null;
  agenda: Record<string, AgendaAcompanhamento>; guioes: Record<string, GuiaoInterativo>;
  intervencoes: Record<string, AcaoIntervencao>; mensagens: ModeloMensagem[]; versoesMensagens: ModeloMensagem[];
  cicloCoreAutorizado?: string;
  duplicacao: { tp: string; confirmadoPor: string; em: string; competencias: Record<string, "por-aprender" | "com-ajuda" | "autonomo">; evidencias: Record<string, string>; integracoesObservadas: number; minimoObservacoes: number; liderancaValidadaEm: string | null } | null;
}
export const MENSAGENS_INICIAIS: ModeloMensagem[] = [
  ["boas-vindas", "Boas-vindas", "Olá, [nome]! Parabéns pelo teu início. Indica a tua disponibilidade no onboarding para marcarmos a primeira reunião."],
  ["abordagem", "Primeira abordagem comercial", "Olá! Já posso ajudar-te a pesquisar a tua próxima viagem. Quando quiseres, combinamos uma conversa para perceber o que procuras."],
  ["followup", "Follow-up", "Olá! Conseguiste rever as opções? Posso esclarecer alguma dúvida antes do próximo passo?"],
  ["convite", "Convite", "Gostava de te convidar para conheceres a nossa atividade. Queres combinar um momento para conversar?"],
  ["confirmacao", "Confirmar apresentação / reunião", "Olá, [nome]! Confirmamos a nossa reunião para [horario]? A tarefa que vamos trabalhar é: [tarefa]."],
  ["reconhecimento", "Reconhecer o progresso", "Parabéns, [nome], pelo progresso em [tarefa]! Vamos rever juntos o próximo passo."],
  ["recuperacao", "Retomar o plano", "Olá, [nome]! Como estás? Vamos rever a tua disponibilidade e escolher uma próxima ação ajustada ao teu momento?"],
  ["duplicacao", "Preparar a primeira integração", "Olá, [nome]! Vamos preparar a tua primeira integração acompanhada. Revê o guião e indica dois horários para a preparação."],
].map(([id, titulo, texto]) => ({ id: id!, titulo: titulo!, texto: texto!, recurso: "", publicado: true, versao: 1, em: "2026-12-30T00:00:00Z", autor: "modelo-complementar" }));
export function orientacaoInicial(): OrientacaoIntegracao {
  return { modelo: 1, dependenciasAtivas: false, revistasEm: null, regras: {}, escolha: null, compromisso: null, propostaCompromisso: null, agenda: {}, guioes: {}, intervencoes: {}, mensagens: structuredClone(MENSAGENS_INICIAIS), versoesMensagens: [], duplicacao: null };
}
export function orientacaoDoEstado(s: EstadoIntegracao) { return s.orientacao ?? orientacaoInicial(); }
const concluida = (t?: TarefaIntegracao) => !!t && ["validada", "na"].includes(t.estado);
export function tarefaOrientada(s: EstadoIntegracao, t: TarefaIntegracao, opcaoQuestionario: OpcaoPlano = "vendas") {
  const o = orientacaoDoEstado(s), regra = o.regras[t.id], opcao = o.escolha?.opcao ?? opcaoQuestionario;
  const foraCaminho = regra?.caminho === "equipa" && (opcao !== "ambos" || o.escolha?.estado !== undefined && o.escolha.estado !== "ativo");
  const faltam = o.dependenciasAtivas && !regra?.excecao ? (regra?.depende ?? []).filter(id => !concluida(s.tarefas.find(t => t.id === id))) : [];
  return { ...t, dependencias: faltam, disponivel: !foraCaminho && !faltam.length, foraCaminho, revisaoNecessaria: concluida(t) && !!faltam.length,
    estadoVisivel: faltam.length && !concluida(t) ? "bloqueada" : t.estado === "por-fazer" ? "disponível" : t.estado,
    motivoBloqueio: faltam.map(id => s.tarefas.find(t => t.id === id)?.titulo ?? id).join("; "), recurso: regra?.recurso ?? "" };
}
export function proximasAcoesIntegracao(s: EstadoIntegracao, papel: AutorIntegracao["papel"], opcao: OpcaoPlano = "vendas") {
  const tarefas = s.tarefas.map(t => tarefaOrientada(s, t, opcao)).filter(t => !t.foraCaminho && (!s.etapas[t.etapa]?.concluidaEm || t.revisaoNecessaria)
    && (papel !== "tp" || t.responsavel !== "mentor") && (!concluida(t) || t.revisaoNecessaria));
  return tarefas.sort((a, b) => Number(b.revisaoNecessaria) - Number(a.revisaoNecessaria) || (papel === "tp" ? Number(a.estado === "reportada") - Number(b.estado === "reportada") : 0) || Number(b.disponivel) - Number(a.disponivel) || a.prazo.localeCompare(b.prazo)).slice(0, 4);
}
const DEPENDENCIAS: Record<string, string[]> = {
  "reuniao-1:pesquisa-base": ["preparacao:myoffice"], "reuniao-2:demonstracao": ["reuniao-1:pesquisa-base"],
  "reuniao-2:comparar": ["reuniao-2:demonstracao"], "reuniao-2:recomendar": ["reuniao-2:comparar"],
  "reuniao-3:roleplay": ["reuniao-2:recomendar"], "reuniao-4:autonomia": ["reuniao-3:roleplay"],
};
export const TAREFAS_SOCIAIS = [
  { id: "social-perfil", titulo: "Rever perfil e biografia profissional", instrucao: "Revê fotografia, biografia e contacto profissional nas tuas redes. Usa os materiais existentes em Promoções e Marketing. Não precisas de criar uma conta nova.", etapa: "preparacao", dia: 3 },
  { id: "social-apresentacao", titulo: "Preparar apresentação e primeiros stories", instrucao: "Prepara uma apresentação dos teus serviços e da tua motivação. Reutiliza os guiões e o calendário criativo; os stories ficam no registo diário existente.", etapa: "reuniao-2", dia: 7 },
  { id: "social-plano", titulo: "Combinar um plano semanal realista", instrucao: "Escolhe uma frequência adequada à tua disponibilidade e revê dúvidas com o mentor. Os prazos são sugestões e não bloqueiam vendas.", etapa: "reuniao-3", dia: 14 },
];
export const TAREFAS_DUPLICACAO = [
  ["boas-vindas", "Preparar boas-vindas"], ["agenda", "Agendar a primeira reunião"], ["guiao", "Estudar o guião com o mentor"],
  ["acompanhada", "Conduzir uma integração acompanhada"], ["feedback", "Registar feedback"], ["autonomia", "Validar autonomia de mentoria"], ["revisoes", "Acompanhar as revisões"],
];
export const TAREFAS_LIDERANCA = [
  ["acompanhamento", "Conduzir o acompanhamento", "Preparar uma sessão, orientar a execução e rever os compromissos sem fazer o trabalho pelo TP."],
  ["indicadores", "Ler os indicadores da equipa atribuída", "Distinguir atividade declarada, resultados MyOffice e necessidades de apoio; não aceder a outras fichas sem atribuição."],
  ["mentores", "Ajudar a formar um novo mentor", "Preparar e observar uma integração acompanhada, respeitando as atribuições e a privacidade."],
  ["feedback", "Dar feedback que ajude a melhorar", "Descrever o que foi observado, o reforço concreto e o próximo passo acordado."],
  ["organizacao", "Organizar acompanhamento e revisões", "Planear responsáveis, datas de revisão e prioridades com uma frequência realista."],
] as const;
export function regrasIniciais(s: EstadoIntegracao) {
  const destinos: Record<string, string> = { "preparacao:dashboard": "inicio", "reuniao-1:aviso": "comunicados", "reuniao-1:formacao-evento": "calendario", "reuniao-1:pesquisa-base": "formacoes-gravadas", "checkin-3:primeira-pesquisa": "formacoes-gravadas", "reuniao-2:demonstracao": "operadores", "reuniao-2:comparar": "operadores", "reuniao-2:recomendar": "propostas", "reuniao-3:roleplay": "propostas", "checkin-21:regras": "documentos" };
  return Object.fromEntries(s.tarefas.map(t => [t.id, { depende: DEPENDENCIAS[t.id] ?? [], caminho: "todos", recurso: destinos[t.id] ? `/consultor/nova-area?seccao=${destinos[t.id]}` : "" } satisfies RegraTarefa]));
}
export function acoesIntervencao(s: EstadoIntegracao, hoje = dataLisboa(), extra?: { questionarioRevisao?: number; missaoConcluida?: boolean; primeiroTP?: string | null; novo?: boolean }): AcaoIntervencao[] {
  const o = orientacaoDoEstado(s), acoes: AcaoIntervencao[] = [];
  const criar = (id: string, tipo: AcaoIntervencao["tipo"], titulo: string, motivo: string, prazo: string, tarefaId: string | null = null, urgente = false, responsabilidade: "mentor" | "tp" = "mentor") => {
    const anterior = o.intervencoes[id];
    acoes.push(anterior ? { ...anterior, titulo, motivo, tarefaId, urgente, responsabilidade, prazo: anterior.estado === "adiada" ? anterior.prazo : prazo } : { id, tipo, titulo, motivo, prazo, tarefaId, urgente, responsabilidade, estado: "pendente", resolucao: "", em: s.inicio ? `${s.inicio}T00:00:00Z` : s.atualizadoEm ?? "", autor: "regra" });
  };
  if ((s.inicio || extra?.novo) && !concluida(s.tarefas.find(t => t.id === "preparacao:boas-vindas")) && !s.concluidaEm) criar("boas-vindas", "boas-vindas", "Dar boas-vindas", "Confirmar acessos e disponibilidade", s.inicio ?? hoje);
  if (extra?.questionarioRevisao) criar(`questionario:${extra.questionarioRevisao}`, "questionario", "Rever questionário e objetivos", "Preparar a sessão sem pedir novo questionário", s.inicio ? somarDias(s.inicio, 1) : hoje);
  for (const t of s.tarefas) if (!s.etapas[t.etapa]?.concluidaEm) {
    if (t.estado === "reportada") criar(`validacao:${t.id}:${t.versao === undefined ? t.em ?? "inicial" : `v${t.versao}`}`, "validacoes", `Validar: ${t.titulo}`, "Execução reportada; validar ou pedir correção", t.prazo, t.id);
    else if (!concluida(t) && t.prazo < hoje) criar(`prazo:${t.id}:${t.prazo}`, "validacoes", `Rever prazo: ${t.titulo}`, "Confirmar o estado com o responsável", t.prazo, t.id, false, t.responsavel === "tp" ? "tp" : "mentor");
  }
  for (const b of s.bloqueios.filter(b => !b.resolvido)) criar(`bloqueio:${b.id}`, "bloqueios", "Resolver pedido de apoio", b.texto, b.revisaoEm, null, b.urgente);
  for (const a of Object.values(o.agenda)) if (["disponibilidade", "proposta", "faltou"].includes(a.estado)) criar(`agenda:${a.id}:${a.em}`, "reunioes", a.estado === "faltou" ? "Combinar nova reunião" : a.estado === "disponibilidade" ? "Escolher horário" : "Confirmar horário proposto", a.tipo, a.proposta?.slice(0, 10) ?? a.opcoes[0]?.slice(0, 10) ?? hoje, null, false, a.aceitaPor === "mentor" ? "tp" : "mentor");
  for (const r of Object.values(s.reunioes)) {
    if (!o.agenda[r.etapa] && r.estado !== "realizada") criar(`reuniao:${r.etapa}:${r.prevista}`, "reunioes", "Rever reunião registada", r.acao || r.etapa, r.prevista.slice(0, 10));
    if (r.estado === "realizada" && !r.revisadaEm && r.revisaoEm < hoje) criar(`revisao:${r.etapa}:${r.revisaoEm}`, "validacoes", "Rever ação acordada", r.acao, r.revisaoEm);
  }
  if (extra?.missaoConcluida) criar("reconhecimento:missao", "reconhecimento", "Reconhecer a Missão 15K", "Resultado confirmado pelo MyOffice; rever o plano", hoje);
  if (extra?.primeiroTP) criar(`duplicacao:${extra.primeiroTP}`, "duplicacao", "Preparar a primeira integração acompanhada", "A liderança confirma atribuição e supervisão sem alargar acessos", hoje);
  for (const a of Object.values(o.intervencoes)) if (!acoes.some(v => v.id === a.id)) acoes.push(["resolvida", "dispensada"].includes(a.estado) ? a : { ...a, estado: "resolvida", resolucao: "A condição foi resolvida na fonte original; consultar o histórico da ficha." });
  return acoes.sort((a, b) => Number(b.urgente) - Number(a.urgente) || Number(a.prazo >= hoje) - Number(b.prazo >= hoje) || a.prazo.localeCompare(b.prazo) || a.em.localeCompare(b.em));
}

export const ACOES_ORIENTADAS = ["rever-dependencias", "regra-tarefa", "excecao-tarefa", "escolher-percurso", "compromisso", "disponibilidade", "agenda-propor", "agenda-confirmar", "agenda-cancelar", "agenda-faltou", "guiao-rascunho", "guiao-concluir", "reabrir-guiao", "intervencao", "modelo-mensagem", "atribuir-duplicacao", "avaliar-duplicacao", "validar-lideranca", "autorizar-ciclo-core", "planear-lideranca"];
export class ErroOrientacao extends Error { constructor(message: string, public status = 400) { super(message); } }
function erro(m: string, status = 400): never { throw new ErroOrientacao(m, status); }
const str = (v: unknown, max = 2000, obrigatorio = true) => typeof v === "string" && v.length <= max && (!obrigatorio || !!v.trim()) ? v.trim() : erro("Preenche o texto pedido, dentro do limite indicado.");
const data = (v: unknown, obrigatorio = true) => !obrigatorio && v === "" ? "" : typeof v === "string" && /^20\d\d-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(`${v}T12:00:00Z`)) && new Date(`${v}T12:00:00Z`).toISOString().slice(0, 10) === v ? v as string : erro("Indica uma data válida.");
const inteiro = (v: unknown, min: number, max: number) => Number.isInteger(Number(v)) && Number(v) >= min && Number(v) <= max ? Number(v) : erro("Indica uma quantidade válida.");
const obj = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : erro("Dados incompletos.");
const opcao = <T extends string>(v: unknown, vals: readonly T[]): T => vals.includes(v as T) ? v as T : erro("Escolhe uma opção válida.");
const instante = (v: unknown) => typeof v === "string" && /^20\d\d-\d\d-\d\dT\d\d:\d\d.*(?:Z|[+-]\d\d:\d\d)$/.test(v) && Number.isFinite(Date.parse(v)) ? new Date(v).toISOString() : erro("Indica data/hora com o fuso local.");
const recurso = (v: unknown) => { const t = str(v ?? "", 500, false); if (t && (!t.startsWith("/consultor/") || t.startsWith("//") || /[<>\\]/.test(t))) erro("Usa uma ligação interna às ferramentas existentes."); return t; };
function semCiclos(regras: Record<string, RegraTarefa>, ids: Set<string>) {
  const visitar = (id: string, caminho: Set<string>) => { if (caminho.has(id)) erro("As dependências não podem formar um ciclo."); const proximo = new Set(caminho).add(id); for (const dep of regras[id]?.depende ?? []) { if (!ids.has(dep)) erro("A dependência não existe nesta ficha."); visitar(dep, proximo); } };
  for (const id of ids) visitar(id, new Set());
}
export function aplicarOrientacao(s: EstadoIntegracao, p: PedidoIntegracao, autor: AutorIntegracao, contexto: { tp: string; mentor: string | null; acoes?: AcaoIntervencao[]; primeiroTP?: string | null; opcao?: OpcaoPlano }, agora = new Date()) {
  const o = s.orientacao ??= orientacaoInicial(), d = p.dados, em = agora.toISOString(), gestor = autor.papel !== "tp", admin = autor.papel === "admin", hoje = dataLisboa(agora);
  const campo: keyof OrientacaoIntegracao = p.acao === "autorizar-ciclo-core" ? "cicloCoreAutorizado" : p.acao.includes("dependencias") || p.acao.includes("tarefa") ? "regras" : p.acao === "escolher-percurso" ? "escolha" : p.acao === "compromisso" ? gestor ? "propostaCompromisso" : "compromisso" : p.acao.includes("guiao") ? "guioes" : p.acao === "intervencao" ? "intervencoes" : p.acao === "modelo-mensagem" ? "mensagens" : p.acao.includes("duplicacao") || p.acao === "validar-lideranca" ? "duplicacao" : "agenda";
  const antes = structuredClone(campo === "guioes" ? o.guioes[String(d.etapa)] ?? null : o[campo]);
  if (["cliente", "clientes", "leads", "contactos", "telefone", "emailCliente", "nomeCliente"].some(k => k in d)) erro("Não recolhemos dados de clientes ou contactos.");
  const exigirGestor = () => { if (!gestor) erro("Esta ação exige o mentor responsável.", 403); };
  const etapa = () => { const id = str(d.etapa, 80); if (!["preparacao", "reuniao-1", "checkin-3", "reuniao-2", "reuniao-3", "checkin-21", "reuniao-4", "revisao-45", "revisao-60"].includes(id)) erro("Escolhe uma etapa existente."); return id; };
  let privada = false;
  switch (p.acao) {
    case "autorizar-ciclo-core": { if (!admin) erro("A liderança autoriza os novos ciclos.", 403); str(d.motivo); o.cicloCoreAutorizado = str(d.anteriorId, 100); break; }
    case "rever-dependencias": {
      exigirGestor(); if (!s.inicio) erro("Inicia a integração pelo fluxo existente antes de rever o plano.");
      if (s.concluidaEm) erro("Reabre a integração, com motivo, antes de ativar novas dependências.");
      str(d.motivo); o.regras = { ...regrasIniciais(s), ...o.regras }; o.dependenciasAtivas = true; o.revistasEm = em;
      for (const t of TAREFAS_SOCIAIS) if (!s.tarefas.some(v => v.id === t.id)) {
        const etapaAberta = !s.etapas[t.etapa]?.concluidaEm ? t.etapa : Object.entries(s.etapas).find(([, e]) => !e.concluidaEm)?.[0] ?? t.etapa;
        s.tarefas.push({ id: t.id, etapa: etapaAberta, titulo: t.titulo, instrucao: t.instrucao, responsavel: "tp", prazo: somarDias(s.inicio, t.dia - 1), formacaoId: null, estado: "por-fazer", motivo: "Prazo sugerido; ajustável", em, autor: autor.email, personalizada: true });
        o.regras[t.id] = { depende: [], caminho: "todos", recurso: "/consultor/nova-area?seccao=marketing" };
      }
      break;
    }
    case "regra-tarefa": {
      exigirGestor(); const id = str(d.id, 100); if (!s.tarefas.some(t => t.id === id)) erro("Tarefa não encontrada.");
      if (!Array.isArray(d.depende) || d.depende.length > 20) erro("Seleciona até vinte dependências.");
      o.regras[id] = { depende: [...new Set((d.depende as unknown[]).map(v => str(v, 100)))], caminho: opcao(d.caminho, ["todos", "equipa"]), recurso: recurso(d.recurso) };
      semCiclos(o.regras, new Set(s.tarefas.map(t => t.id))); break;
    }
    case "excecao-tarefa": { exigirGestor(); const id = str(d.id, 100); if (!s.tarefas.some(t => t.id === id)) erro("Tarefa não encontrada."); o.regras[id] ??= { depende: [], caminho: "todos", recurso: "" }; o.regras[id]!.excecao = { motivo: str(d.motivo), autor: autor.email, em }; break; }
    case "escolher-percurso": {
      if (gestor) erro("A escolha e a confirmação pertencem ao TP.", 403);
      o.escolha = { opcao: opcao(d.opcao, ["vendas", "ambos"]), estado: opcao(d.estado, ["ativo", "pausado", "desistiu"]), motivo: str(d.motivo, 1000), em, autor: autor.email }; break;
    }
    case "compromisso": {
      const ficha: CompromissoTP = { porque: str(d.porque, 1000, false), objetivo: str(d.objetivo, 1000), prazo: data(d.prazo), horas: inteiro(d.horas, 0, 100), dias: str(d.dias, 300, false), blocos: str(d.blocos, 1000, false), desafio: str(d.desafio, 1000, false), apoio: str(d.apoio, 1000, false), em, autor: autor.email, confirmado: !gestor };
      if (gestor) o.propostaCompromisso = ficha; else { o.compromisso = ficha; o.propostaCompromisso = null; } break;
    }
    case "disponibilidade": {
      if (contexto.mentor === contexto.tp) erro("A reunião precisa de um mentor diferente do próprio TP.");
      const id = etapa(); if (!Array.isArray(d.opcoes) || d.opcoes.length < 2 || d.opcoes.length > 8) erro("Indica entre duas e oito opções de horário.");
      const opcoes = [...new Set((d.opcoes as unknown[]).map(instante))].sort(); if (opcoes.length < 2 || opcoes.some(v => Date.parse(v) <= agora.getTime())) erro("Indica pelo menos duas opções futuras diferentes.");
      const fuso = str(d.fuso, 100); try { new Intl.DateTimeFormat("pt-PT", { timeZone: fuso }); } catch { erro("Fuso horário inválido."); }
      const a = o.agenda[id];
      o.agenda[id] = { id: a?.id ?? p.idPedido, etapa: id, opcoes, fuso, proposta: null, inicioConfirmado: a?.inicioConfirmado ?? null, minutos: inteiro(d.minutos, 10, 180), local: str(d.local ?? "A combinar", 500), tipo: str(d.tipo ?? "Acompanhamento", 100), participantes: [contexto.tp, ...(contexto.mentor ? [contexto.mentor] : [])], mentor: contexto.mentor, aceitaPor: null, estado: "disponibilidade", lembreteMinutos: inteiro(d.lembreteMinutos ?? 0, 0, 1440), em, autor: autor.email, motivo: str(d.motivo ?? "", 1000, false) }; break;
    }
    case "agenda-propor": {
      const a = o.agenda[etapa()]; if (!a) erro("Indica a disponibilidade primeiro.");
      a.proposta = instante(d.proposta); if (Date.parse(a.proposta) <= agora.getTime()) erro("Escolhe um horário futuro.");
      a.local = str(d.local ?? a.local, 500); a.minutos = inteiro(d.minutos ?? a.minutos, 10, 180); a.aceitaPor = gestor ? "mentor" : "tp"; a.estado = "proposta"; a.em = em; a.autor = autor.email; a.motivo = str(d.motivo, 1000); a.mentor = contexto.mentor; a.participantes = [contexto.tp, ...(contexto.mentor ? [contexto.mentor] : [])]; break;
    }
    case "agenda-confirmar": {
      const a = o.agenda[etapa()]; if (!a || a.estado !== "proposta" || !a.proposta || !contexto.mentor || a.mentor !== contexto.mentor) erro("Confirma uma proposta atual com mentor atribuído.");
      if (a.aceitaPor === (gestor ? "mentor" : "tp")) erro("A outra parte precisa de concordar; não podes confirmar pelos dois.");
      if (d.proposta !== a.proposta) erro("O horário mudou. Atualiza antes de confirmar.", 409);
      if (Date.parse(a.proposta) <= agora.getTime()) erro("O horário proposto já passou.");
      a.inicioConfirmado = a.proposta; a.estado = "confirmada"; a.em = em; a.autor = autor.email; break;
    }
    case "agenda-cancelar": case "agenda-faltou": {
      const a = o.agenda[etapa()]; if (!a) erro("Reunião não encontrada."); if (p.acao === "agenda-faltou") exigirGestor();
      a.estado = p.acao === "agenda-cancelar" ? "cancelada" : "faltou"; a.motivo = str(d.motivo, 1000); a.inicioConfirmado = null; a.em = em; a.autor = autor.email; break;
    }
    case "reabrir-guiao": {
      exigirGestor(); const id = etapa(), g = o.guioes[id]; if (!g?.concluidoEm) erro("Este guião não está encerrado.");
      if (g.autor !== autor.email && !admin) erro("O guião é privado do seu autor.", 403); str(d.motivo);
      g.concluidoEm = null; g.em = em; g.autor = autor.email; privada = true;
      if (s.etapas[id]) s.etapas[id] = { concluidaEm: null, autor: null }; s.concluidaEm = null; break;
    }
    case "guiao-rascunho": case "guiao-concluir": {
      exigirGestor(); const id = etapa(), antigo = o.guioes[id]; if (antigo && antigo.autor !== autor.email && !admin) erro("O rascunho é privado do seu autor.", 403);
      if (antigo?.concluidoEm) erro("Reabre o guião com motivo antes de alterar um registo encerrado.");
      if (p.acao === "guiao-concluir" && s.etapas[id]?.concluidaEm) erro("Reabre a etapa, com motivo, antes de substituir o seu encerramento.");
      const blocos = obj(d.blocos ?? {}); if (Object.keys(blocos).length > 20 || !Array.isArray(d.checks) || d.checks.length > 30) erro("Guião inválido.");
      const concluir = p.acao === "guiao-concluir";
      const g: GuiaoInterativo = { etapa: id, preparacao: str(d.preparacao, 2000, false), blocos: Object.fromEntries(Object.entries(blocos).map(([k, v]) => [str(k, 80), str(v, 2000, false)])), checks: (d.checks as unknown[]).map(v => str(v, 100)), resumo: str(d.resumo, 2000, concluir), feedback: str(d.feedback, 2000, concluir), bloqueio: str(d.bloqueio, 1000, false), acao: str(d.acao, 1000, concluir), responsavel: opcao(d.responsavel, ["tp", "mentor", "ambos"]), prazo: data(d.prazo, concluir), proximoEncontro: data(d.proximoEncontro, false), concluidoEm: concluir ? em : null, em, autor: autor.email };
      g.decisao = opcao(d.decisao ?? "", ["", "domina", "reforco", "disponibilidade"] as const);
      if (concluir && id === "reuniao-4" && !g.decisao) erro("Regista a decisão sobre a autonomia.");
      if (concluir && (g.prazo < hoje || !g.proximoEncontro)) erro("A ação acordada precisa de prazo atual ou futuro e uma próxima revisão.");
      o.guioes[id] = g; privada = true;
      if (concluir) {
        const inicio = o.agenda[id]?.inicioConfirmado;
        const prevista = inicio ? new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(inicio)).replace(" ", "T") : s.reunioes[id]?.prevista;
        if (!prevista) erro("Confirma a reunião ou identifica-a no registo existente antes de encerrar o guião.");
        if (prevista.slice(0, 10) > hoje || inicio && Date.parse(inicio) > agora.getTime()) erro("A reunião ainda não aconteceu. Guarda o rascunho e encerra depois.");
        for (const t of s.tarefas.filter(t => t.etapa === id && g.checks.includes(t.id))) { if (!tarefaOrientada(s, t, contexto.opcao).disponivel) erro("Revê as dependências ou regista uma exceção justificada antes de validar a execução."); t.estado = "validada"; t.em = em; t.autor = autor.email; t.motivo = "Execução observada no guião da reunião."; }
        s.reunioes[id] = { etapa: id, prevista, realizada: hoje, estado: "realizada", resumo: g.resumo, feedback: g.feedback, bloqueios: g.bloqueio, acao: g.acao, prazo: g.prazo, revisaoEm: g.proximoEncontro, observada: !!g.checks.length, decisao: g.decisao || s.reunioes[id]?.decisao || "", mentor: autor.email };
      }
      if (concluir && !s.tarefas.some(t => t.id === `guiao:${id}:${p.idPedido}`)) {
        const fluxo = ["preparacao", "reuniao-1", "checkin-3", "reuniao-2", "reuniao-3", "checkin-21", "reuniao-4"], posicao = fluxo.indexOf(id);
        const seguinte = posicao >= 0 ? fluxo[posicao + 1] : null;
        s.tarefas.push({ id: `guiao:${id}:${p.idPedido}`, etapa: seguinte && !s.etapas[seguinte]?.concluidaEm ? seguinte : "continuidade", titulo: g.acao, instrucao: g.acao, responsavel: g.responsavel, prazo: g.prazo, formacaoId: null, estado: "por-fazer", motivo: "Ação acordada na reunião", em, autor: autor.email, personalizada: true });
        const aplicaveis = s.tarefas.filter(t => t.etapa === id && !tarefaOrientada(s, t, contexto.opcao).foraCaminho);
        if (s.etapas[id] && aplicaveis.length && aplicaveis.every(concluida) && (!id.startsWith("reuniao-") || s.reunioes[id]?.observada)) s.etapas[id] = { concluidaEm: em, autor: autor.email };
      }
      break;
    }
    case "intervencao": {
      exigirGestor(); const id = str(d.id, 400), a = (contexto.acoes ?? acoesIntervencao(s, hoje)).find(v => v.id === id); if (!a) erro("Esta intervenção já não está disponível.", 409);
      const estado = opcao(d.estado, ["pendente", "em-curso", "resolvida", "adiada", "dispensada"]);
      o.intervencoes[id] = { ...a, estado, prazo: estado === "adiada" ? data(d.prazo) : a.prazo, resolucao: str(d.resolucao, 2000, ["resolvida", "adiada", "dispensada"].includes(estado)), responsavelEmail: a.responsabilidade === "tp" ? contexto.tp : contexto.mentor, em, autor: autor.email };
      if (estado === "adiada" && o.intervencoes[id]!.prazo <= hoje) erro("Adiar exige uma nova data futura.");
      if (estado === "resolvida" && a.tipo === "reunioes") erro("Confirma, reagenda ou cancela a reunião na agenda bilateral; a intervenção acompanha esse resultado.");
      if (estado === "resolvida" && a.tarefaId && s.tarefas.find(t => t.id === a.tarefaId)?.estado === "reportada") erro("Valida a tarefa ou pede correção no registo original.");
      if (estado === "resolvida" && a.tipo === "bloqueios") { const b = s.bloqueios.find(b => `bloqueio:${b.id}` === a.id); if (b) { b.resolvido = true; b.acao = o.intervencoes[id]!.resolucao; b.em = em; b.autor = autor.email; } }
      break;
    }
    case "modelo-mensagem": {
      if (!admin) erro("Só a administração publica modelos.", 403); const id = str(d.id, 80); if (!/^[a-z0-9-]+$/.test(id)) erro("Identificador inválido.");
      const anterior = o.mensagens.find(m => m.id === id); if (inteiro(d.versao ?? 0, 0, 100000) !== (anterior?.versao ?? 0)) erro("O modelo foi atualizado. Recarrega antes de guardar.", 409);
      if (anterior) o.versoesMensagens.push(structuredClone(anterior));
      const modelo: ModeloMensagem = { id, titulo: str(d.titulo, 200), texto: str(d.texto, 3000), recurso: recurso(d.recurso), publicado: d.publicado === true, versao: (anterior?.versao ?? 0) + 1, em, autor: autor.email };
      o.mensagens = [...o.mensagens.filter(m => m.id !== id), modelo]; break;
    }
    case "atribuir-duplicacao": {
      if (!admin) erro("A liderança confirma a atribuição antes de iniciar a duplicação.", 403);
      if (!contexto.primeiroTP || contexto.primeiroTP !== d.tp) erro("Seleciona um TP direto real; não criar fichas fictícias.");
      o.duplicacao = { tp: contexto.primeiroTP, confirmadoPor: autor.email, em, competencias: {}, evidencias: {}, integracoesObservadas: 0, minimoObservacoes: inteiro(d.minimoObservacoes ?? 1, 1, 20), liderancaValidadaEm: null }; break;
    }
    case "avaliar-duplicacao": {
      exigirGestor(); if (!o.duplicacao) erro("A liderança precisa de confirmar a atribuição.");
      const id = opcao(d.id, TAREFAS_DUPLICACAO.map(t => t[0]!)); const nivel = opcao(d.nivel, ["por-aprender", "com-ajuda", "autonomo"]);
      o.duplicacao.competencias[id] = nivel; o.duplicacao.evidencias[id] = str(d.evidencia, 1000, nivel !== "por-aprender");
      o.duplicacao.integracoesObservadas = inteiro(d.integracoesObservadas ?? o.duplicacao.integracoesObservadas, 0, 1000); break;
    }
    case "validar-lideranca": {
      if (!admin || !o.duplicacao) erro("A liderança valida esta etapa.", 403);
      if (o.duplicacao.integracoesObservadas < o.duplicacao.minimoObservacoes || TAREFAS_DUPLICACAO.some(([id]) => o.duplicacao!.competencias[id!] !== "autonomo")) erro("É necessário observar a integração e validar as competências de mentoria.");
      if (TAREFAS_LIDERANCA.some(([id]) => !concluida(s.tarefas.find(t => t.id === `lideranca-${id}`)))) erro("Valida também as ações de desenvolvimento de liderança.");
      str(d.evidencia); o.duplicacao.liderancaValidadaEm = em; break;
    }
    case "planear-lideranca": {
      exigirGestor(); if (!o.duplicacao || o.duplicacao.integracoesObservadas < o.duplicacao.minimoObservacoes || TAREFAS_DUPLICACAO.some(([id]) => o.duplicacao!.competencias[id!] !== "autonomo")) erro("Valida primeiro a autonomia de mentoria e a integração acompanhada.");
      const id = opcao(d.id, TAREFAS_LIDERANCA.map(t => t[0])), modelo = TAREFAS_LIDERANCA.find(t => t[0] === id)!;
      const prazo = data(d.prazo); if (prazo < hoje) erro("Combina uma data atual ou futura para rever a ação.");
      const atual = s.tarefas.find(t => t.id === `lideranca-${id}`);
      const antesAtual = atual ? structuredClone(atual) : null;
      if (atual) atual.prazo = prazo;
      else s.tarefas.push({ id: `lideranca-${id}`, etapa: "lideranca", titulo: modelo[1], instrucao: modelo[2], responsavel: "tp", prazo, formacaoId: null, estado: "por-fazer", motivo: "Revisão de desenvolvimento de liderança", em, autor: autor.email, personalizada: true });
      o.regras[`lideranca-${id}`] ??= { depende: [], caminho: "equipa", recurso: "/consultor/nova-area?seccao=formacoes-gravadas" };
      return { privada: false, antes: antesAtual, depois: structuredClone(s.tarefas.find(t => t.id === `lideranca-${id}`)) };
    }
    default: erro("Ação não reconhecida.");
  }
  return { privada, antes, depois: structuredClone(campo === "guioes" ? o.guioes[String(d.etapa)] ?? null : o[campo]) };
}
