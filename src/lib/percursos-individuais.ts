import { dataLisboa, somarDias } from "./core-rank";
import { diaValidoCore } from "./core-rank-acompanhamento";
import { uuidOnboarding } from "./onboarding-tp";
import type { SeccaoNovaArea } from "./consultor-navegacao";

export type PercursoIndividual = "onboarding" | "core";
export const CAMPOS_ATIVIDADE = {
  contactos: "Contactos realizados", convites: "Convites para conhecer o negócio", followups: "Follow-ups",
  qualificados: "Potenciais clientes qualificados", propostas: "Propostas trabalhadas", propostasEnviadas: "Propostas enviadas",
  orcamentos: "Pedidos de orçamento", sessoes: "Sessões assistidas", convidadosPresentes: "Convidados que assistiram à apresentação",
} as const;
export type CampoAtividade = keyof typeof CAMPOS_ATIVIDADE;
export type NumerosAtividade = Record<CampoAtividade, number | null>;
export interface ReferenciaAtividade { tipo: "reserva" | "adesao"; referencia: string; valor: number | null; cancelada: boolean }
export interface DiaAtividadeIndividual {
  dia: string; revisao: number; numeros: NumerosAtividade; stories: boolean | null;
  resultadosInformados: boolean;
  referencias: ReferenciaAtividade[]; tarefas: Record<string, "done" | "no" | "na">;
  formacoes: { id: string; estado: "inscricao" | "participacao" }[];
  bloqueio: boolean; urgente: boolean; problema: string; apoio: string; proximoPasso: string;
}
export interface ConfiguracaoPercursos {
  mentor: string | null; inicioMissao: string | null; diasMissao: number; diasTrabalho: number[];
  frequencia: 0 | 1 | 2; limiarExecucao: number; diasIntervencao: number;
  pushResumo: boolean;
  metas: Record<"contactos" | "convites" | "followups" | "qualificados" | "propostas" | "stories", number>;
  sugestaoAjustada: "" | "onboarding" | "core" | "ambos";
}
export function configuracaoInicialPercursos(): ConfiguracaoPercursos {
  return { mentor: null, inicioMissao: null, diasMissao: 60, diasTrabalho: [1, 2, 3, 4, 5], frequencia: 0,
    limiarExecucao: 70, diasIntervencao: 7, pushResumo: false, metas: { contactos: 16, convites: 6, followups: 5, qualificados: 2, propostas: 1, stories: 1 }, sugestaoAjustada: "" };
}
export interface EntradaPercursos { experiencia: string; disponibilidade: number; objetivo: string; dificuldades: string; construirEquipa: boolean;
  motivacao?: string; blocos?: string; receios?: string; apoio?: string; percurso?: "vendas" | "equipa" | "ambos" }
export interface TarefaIndividual {
  id: string; percurso: PercursoIndividual; titulo: string; instrucao: string; de: number; ate: number;
  prazo: string | null; destino: SeccaoNovaArea | null; cancelada: boolean;
}
const tarefa = (id: string, titulo: string, instrucao: string, de: number, ate: number, destino: SeccaoNovaArea | null = null): TarefaIndividual =>
  ({ id, percurso: "onboarding", titulo, instrucao, de, ate, destino, prazo: null, cancelada: false });
export const TAREFAS_MISSAO: TarefaIndividual[] = [
  tarefa("missao-app", "Instalar a app", "Abre a plataforma no telemóvel e instala a app pelo menu do navegador.", 1, 7),
  tarefa("missao-notificacoes", "Ativar notificações", "Ativa as notificações nas definições da plataforma, se o dispositivo suportar.", 1, 7),
  tarefa("missao-myoffice", "Aceder ao MyOffice", "Confirma o teu acesso individual e localiza o teu negócio.", 1, 7),
  tarefa("missao-academia", "Localizar Academia e eventos", "Encontra as gravações e consulta as próximas sessões no calendário.", 1, 7, "formacoes-gravadas"),
  tarefa("missao-pesquisa", "Pesquisar e comparar operadores", "Escolhe um destino, compara opções e confirma as condições dos operadores.", 1, 7, "operadores"),
  tarefa("missao-proposta", "Elaborar uma proposta", "Prepara uma proposta real ou de exercício, sem registar dados de clientes neste acompanhamento.", 1, 7, "propostas"),
  tarefa("missao-orcamento", "Responder a um pedido de orçamento", "Revê as necessidades da viagem e prepara as opções adequadas.", 8, 15, "orcamentos"),
  tarefa("missao-apresentar", "Apresentar a proposta", "Apresenta as opções e esclarece as condições. Um exercício acompanhado também conta como aprendizagem.", 8, 15, "propostas"),
  tarefa("missao-followup", "Praticar follow-up", "Combina o próximo contacto e regista a ação concreta a realizar.", 8, 15),
  tarefa("missao-preparar-reserva", "Preparar a primeira reserva", "Revê o procedimento com o mentor antes de confirmar a reserva.", 8, 15),
  tarefa("missao-autonomia", "Executar uma reserva com autonomia progressiva", "O TP executa e o mentor orienta, sem fazer o trabalho pelo TP.", 16, 30),
  tarefa("missao-documentos", "Rever documentação e condições", "Confirma o procedimento, os prazos e as condições aplicáveis.", 16, 30, "documentos"),
  tarefa("missao-posvenda", "Praticar atendimento e pós-venda", "Revê a comunicação de acompanhamento e os próximos passos após a reserva.", 16, 30),
  tarefa("missao-novos-pedidos", "Trabalhar novos pedidos e propostas", "Repete a pesquisa, a proposta e os contactos de acompanhamento.", 31, 45, "orcamentos"),
  tarefa("missao-conversao", "Rever a conversão com o mentor", "Identifica o que avançou e uma melhoria concreta no processo de reserva.", 31, 45),
  tarefa("missao-fechar", "Rever propostas em aberto", "Faz os follow-ups combinados e atualiza o próximo passo de cada proposta nas ferramentas existentes.", 46, 60, "propostas"),
  tarefa("missao-consolidar", "Consolidar os procedimentos", "Explica ao mentor como fazes uma reserva e o acompanhamento posterior.", 46, 60),
  tarefa("missao-rever-meta", "Avaliar a Missão 15K", "Revê a faturação própria importada e combina os próximos objetivos com o mentor.", 46, 60, "negocio"),
];
export const MARCOS_CORE_INDIVIDUAL = [{ dia: 15, vendas: 1000, tps: 0 }, { dia: 30, vendas: 2500, tps: 1 }, { dia: 45, vendas: 4000, tps: 1 }, { dia: 60, vendas: 5000, tps: 2 }];
export const REUNIOES_SUGERIDAS = [1, 2, 7, 15, 30, 45, 60];
export interface NotaMentorIndividual { dia: string; tarefaId: string | null; decisao: "nota" | "validada" | "correcao"; nota: string; acao: string; prazo: string | null; proximaReuniao: string | null }
export type PedidoIndividual =
  | { acao: "entrada"; idPedido: string; revisao: number; entrada: EntradaPercursos }
  | { acao: "configurar"; idPedido: string; revisao: number; configuracao: ConfiguracaoPercursos }
  | { acao: "iniciar-missao"; idPedido: string; revisao: number }
  | { acao: "atividade"; idPedido: string; dias: DiaAtividadeIndividual[] }
  | { acao: "atribuir-tarefa"; idPedido: string; revisao: number; tarefa: TarefaIndividual }
  | { acao: "nota-mentor"; idPedido: string; registoId: string; revisao: number; nota: NotaMentorIndividual };
export interface EventoIndividual { id: string; ordem: number; em: string; autor: { email: string; nome: string; papel: "tp" | "mentor" | "admin" }; pedido: PedidoIndividual }
export class ErroIndividual extends Error { constructor(message: string, public status = 400) { super(message); } }
const objeto = (v: unknown): Record<string, unknown> => { if (!v || typeof v !== "object" || Array.isArray(v)) throw new ErroIndividual("Pedido inválido."); return v as Record<string, unknown>; };
const texto = (v: unknown, max: number) => { if (typeof v !== "string" || v.length > max) throw new ErroIndividual(`Texto inválido; máximo de ${max} caracteres.`); return v.trim(); };
const numero = (v: unknown, min: number, max: number) => { if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) throw new ErroIndividual("Indica uma quantidade válida."); return v; };
const booleano = (v: unknown) => { if (typeof v !== "boolean") throw new ErroIndividual("Escolhe sim ou não."); return v; };
const dia = (v: unknown, nulo = false): string | null => { if (nulo && v === null) return null; if (!diaValidoCore(v)) throw new ErroIndividual("Data inválida."); return v; };
const identificador = (v: unknown) => { if (typeof v !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(v)) throw new ErroIndividual("Identificador inválido."); return v; };
export const DESTINOS_TAREFA: SeccaoNovaArea[] = ["formacoes-gravadas", "proximas-formacoes", "calendario", "operadores", "propostas", "orcamentos", "documentos", "negocio", "reservas"];
export function diaAtividadeVazio(data = dataLisboa()): DiaAtividadeIndividual {
  return { dia: data, revisao: 0, numeros: Object.fromEntries(Object.keys(CAMPOS_ATIVIDADE).map(k => [k, null])) as NumerosAtividade,
    stories: null, resultadosInformados: false, referencias: [], tarefas: {}, formacoes: [], bloqueio: false, urgente: false, problema: "", apoio: "", proximoPasso: "" };
}
export function validarPedidoIndividual(valor: unknown, hoje = dataLisboa()): PedidoIndividual {
  const v = objeto(valor); if (!uuidOnboarding(v.idPedido)) throw new ErroIndividual("Atualiza a página antes de guardar.");
  if (["autor", "papel", "vendasValidadas", "tpsValidados", "cliente", "clientes", "documentosClientes"].some(k => k in v)) throw new ErroIndividual("Usa apenas atividade e referências internas, sem dados de clientes ou resultados validados.");
  const idPedido = v.idPedido;
  if (v.acao === "atividade") {
    if (!Array.isArray(v.dias) || v.dias.length < 1 || v.dias.length > 2) throw new ErroIndividual("Atualiza um ou dois dias de cada vez.");
    const dias = v.dias.map(valor => {
      const d = objeto(valor), data = dia(d.dia)!; if (data > hoje) throw new ErroIndividual("Não podes registar atividade futura.");
      const n = objeto(d.numeros), numeros = diaAtividadeVazio().numeros;
      for (const k of Object.keys(CAMPOS_ATIVIDADE) as CampoAtividade[]) numeros[k] = n[k] === null ? null : numero(n[k], 0, 1000000);
      if (Object.keys(n).some(k => !(k in CAMPOS_ATIVIDADE))) throw new ErroIndividual("As vendas e adesões são calculadas pelas referências, sem totais acumulados.");
      if (!Array.isArray(d.referencias) || d.referencias.length > 100 || !Array.isArray(d.formacoes) || d.formacoes.length > 50) throw new ErroIndividual("Lista de referências ou formações inválida.");
      const referencias = d.referencias.map(valor => { const r = objeto(valor), referencia = texto(r.referencia, 64).toUpperCase();
        if (!["reserva", "adesao"].includes(String(r.tipo)) || !/^[A-Z0-9][A-Z0-9._/-]{1,63}$/.test(referencia)) throw new ErroIndividual("Usa uma referência interna única, sem nomes, email ou documentos de clientes.");
        if (r.tipo === "reserva" && (typeof r.valor !== "number" || !Number.isFinite(r.valor) || r.valor < 0 || r.valor > 100000000 || Math.abs(r.valor * 100 - Math.round(r.valor * 100)) > .00001)) throw new ErroIndividual("Valor da reserva inválido.");
        if (Object.keys(r).some(k => !["tipo", "referencia", "valor", "cancelada"].includes(k))) throw new ErroIndividual("Não recolhemos dados de clientes.");
        return { tipo: r.tipo as ReferenciaAtividade["tipo"], referencia, valor: r.tipo === "reserva" ? r.valor as number : null, cancelada: booleano(r.cancelada) };
      });
      if (new Set(referencias.map(r => `${r.tipo}:${r.referencia}`)).size !== referencias.length) throw new ErroIndividual("Uma referência só pode aparecer uma vez.");
      const resultadosInformados = booleano(d.resultadosInformados);
      if (!resultadosInformados && referencias.length) throw new ErroIndividual("Confirma que estás a declarar as novas reservas e adesões deste dia.");
      const tarefas = objeto(d.tarefas) as DiaAtividadeIndividual["tarefas"]; for (const [id, estado] of Object.entries(tarefas)) { identificador(id); if (!["done", "no", "na"].includes(estado)) throw new ErroIndividual("Estado de tarefa inválido."); }
      const formacoes = d.formacoes.map(valor => { const f = objeto(valor); if (typeof f.id !== "string" || f.id.length > 200 || !["inscricao", "participacao"].includes(String(f.estado))) throw new ErroIndividual("Formação inválida."); return { id: f.id, estado: f.estado as "inscricao" | "participacao" }; });
      if (new Set(formacoes.map(f => f.id)).size !== formacoes.length) throw new ErroIndividual("Seleciona cada formação uma vez por dia.");
      const bloqueio = booleano(d.bloqueio), urgente = booleano(d.urgente), problema = texto(d.problema, 1000), apoio = texto(d.apoio, 1000);
      if (bloqueio && (!problema || !apoio)) throw new ErroIndividual("Descreve o bloqueio e o apoio necessário.");
      if (urgente && !bloqueio) throw new ErroIndividual("Assinala o bloqueio antes de o marcar urgente.");
      const proximoPasso = texto(d.proximoPasso, 1000); if (!proximoPasso) throw new ErroIndividual("Indica a próxima ação concreta.");
      return { dia: data, revisao: numero(d.revisao, 0, 1000000), numeros, stories: d.stories === null ? null : booleano(d.stories), resultadosInformados, referencias, tarefas, formacoes, bloqueio, urgente, problema, apoio, proximoPasso };
    });
    if (new Set(dias.map(d => d.dia)).size !== dias.length) throw new ErroIndividual("Escolhe dois dias diferentes.");
    return { acao: "atividade", idPedido, dias: dias.sort((a, b) => a.dia.localeCompare(b.dia)) };
  }
  const revisao = numero(v.revisao, 0, 1000000);
  if (v.acao === "entrada") {
    const e = objeto(v.entrada), experiencia = texto(e.experiencia, 1000), objetivo = texto(e.objetivo, 1000);
    if (!experiencia || !objetivo) throw new ErroIndividual("Indica a experiência e o objetivo de entrada.");
    const complemento = Object.fromEntries(["motivacao", "blocos", "receios", "apoio"].filter(k => k in e).map(k => [k, texto(e[k], 1000)]));
    if (e.percurso !== undefined && !["vendas", "equipa", "ambos"].includes(String(e.percurso))) throw new ErroIndividual("Escolhe um percurso válido.");
    if (e.percurso !== undefined && booleano(e.construirEquipa) !== (e.percurso !== "vendas")) throw new ErroIndividual("A opção de construção de equipa deve corresponder ao percurso escolhido.");
    return { acao: "entrada", idPedido, revisao, entrada: { experiencia, disponibilidade: numero(e.disponibilidade, 0, 100), objetivo, dificuldades: texto(e.dificuldades, 1000), construirEquipa: booleano(e.construirEquipa), ...complemento,
      ...(e.percurso ? { percurso: e.percurso as EntradaPercursos["percurso"] } : {}) } };
  }
  if (v.acao === "configurar") {
    const c = objeto(v.configuracao), metas = objeto(c.metas), mentor = c.mentor === null ? null : texto(c.mentor, 254).toLowerCase();
    if (mentor !== null && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mentor)) throw new ErroIndividual("Email do mentor inválido.");
    if (!Array.isArray(c.diasTrabalho) || !c.diasTrabalho.length || c.diasTrabalho.length > 7 || new Set(c.diasTrabalho).size !== c.diasTrabalho.length) throw new ErroIndividual("Escolhe os dias de trabalho.");
    if (![0, 1, 2].includes(Number(c.frequencia)) || !["", "onboarding", "core", "ambos"].includes(String(c.sugestaoAjustada))) throw new ErroIndividual("Configuração inválida.");
    const m = configuracaoInicialPercursos().metas; for (const k of Object.keys(m) as (keyof typeof m)[]) m[k] = numero(metas[k], 1, k === "stories" ? 1 : 10000);
    if (c.frequencia !== 0) throw new ErroIndividual("Os registos mantêm-se livres, quando o TP quiser.");
    return { acao: "configurar", idPedido, revisao, configuracao: { mentor, inicioMissao: dia(c.inicioMissao, true), diasMissao: numero(c.diasMissao, 1, 60), diasTrabalho: c.diasTrabalho.map(d => numero(d, 0, 6)).sort(), frequencia: 0, pushResumo: c.pushResumo === undefined ? false : booleano(c.pushResumo), limiarExecucao: numero(c.limiarExecucao, 1, 100), diasIntervencao: numero(c.diasIntervencao, 2, 60), metas: m, sugestaoAjustada: c.sugestaoAjustada as ConfiguracaoPercursos["sugestaoAjustada"] } };
  }
  if (v.acao === "iniciar-missao") return { acao: v.acao, idPedido, revisao };
  if (v.acao === "atribuir-tarefa") {
    const t = objeto(v.tarefa); if (!["onboarding", "core"].includes(String(t.percurso)) || (t.destino !== null && !DESTINOS_TAREFA.includes(t.destino as SeccaoNovaArea))) throw new ErroIndividual("Percurso ou ligação inválidos.");
    const de = numero(t.de, 1, 60), ate = numero(t.ate, de, 60), titulo = texto(t.titulo, 200), instrucao = texto(t.instrucao, 2000); if (!titulo || !instrucao) throw new ErroIndividual("Preenche a tarefa e a instrução.");
    return { acao: v.acao, idPedido, revisao, tarefa: { id: identificador(t.id), percurso: t.percurso as PercursoIndividual, titulo, instrucao, de, ate, prazo: dia(t.prazo, true), destino: t.destino as SeccaoNovaArea | null, cancelada: booleano(t.cancelada) } };
  }
  if (v.acao === "nota-mentor") {
    const n = objeto(v.nota); if (!uuidOnboarding(v.registoId) || !["nota", "validada", "correcao"].includes(String(n.decisao))) throw new ErroIndividual("Nota inválida.");
    const data = dia(n.dia)!; if (data > hoje) throw new ErroIndividual("A nota da reunião não pode ser futura.");
    const nota = texto(n.nota, 2000), acao = texto(n.acao, 1000); if (!nota || !acao) throw new ErroIndividual("Regista a orientação e a ação acordada.");
    return { acao: v.acao, idPedido, registoId: v.registoId, revisao, nota: { dia: data, tarefaId: n.tarefaId === null ? null : identificador(n.tarefaId), decisao: n.decisao as NotaMentorIndividual["decisao"], nota, acao, prazo: dia(n.prazo, true), proximaReuniao: dia(n.proximaReuniao, true) } };
  }
  throw new ErroIndividual("Ação inválida.");
}
export function estadoIndividual(eventos: EventoIndividual[]) {
  const ordem = [...eventos].sort((a, b) => a.ordem - b.ordem), dias = new Map<string, DiaAtividadeIndividual>(), tarefas = new Map(TAREFAS_MISSAO.map(t => [t.id, { tarefa: t, revisao: 0 }]));
  let configuracao = configuracaoInicialPercursos(), revisaoConfig = 0, entrada: EntradaPercursos | null = null, revisaoEntrada = 0, inicio: string | null = null;
  const notas = new Map<string, EventoIndividual>();
  for (const e of ordem) {
    const p = e.pedido;
    if (p.acao === "configurar") { configuracao = { ...configuracaoInicialPercursos(), ...p.configuracao }; revisaoConfig = p.revisao + 1; }
    if (p.acao === "entrada") { entrada = p.entrada; revisaoEntrada = p.revisao + 1; }
    if (p.acao === "iniciar-missao") inicio = configuracao.inicioMissao;
    if (p.acao === "atividade") for (const d of p.dias) dias.set(d.dia, { ...d, revisao: d.revisao + 1 });
    if (p.acao === "atribuir-tarefa") tarefas.set(p.tarefa.id, { tarefa: p.tarefa, revisao: p.revisao + 1 });
    if (p.acao === "nota-mentor") notas.set(p.registoId, e);
  }
  return { configuracao, revisaoConfig, entrada, revisaoEntrada, inicio, dias: [...dias.values()].sort((a, b) => b.dia.localeCompare(a.dia)), tarefas: [...tarefas.values()], notas: [...notas.values()].sort((a, b) => b.ordem - a.ordem) };
}
export type EstadoIndividual = ReturnType<typeof estadoIndividual>;
export function totaisDeclarados(dias: DiaAtividadeIndividual[]) {
  const ativos = dias.flatMap(d => d.referencias.filter(r => !r.cancelada));
  return { vendas: Math.round(ativos.filter(r => r.tipo === "reserva").reduce((n, r) => n + r.valor!, 0) * 100) / 100, reservas: ativos.filter(r => r.tipo === "reserva").length, tps: ativos.filter(r => r.tipo === "adesao").length,
    informado: dias.some(d => d.resultadosInformados), diasSemResultados: dias.filter(d => !d.resultadosInformados).length };
}
export function diaPercurso(inicio: string, hoje: string) { return Math.floor((Date.parse(hoje) - Date.parse(inicio)) / 86400000) + 1; }
export function tarefasDoPercurso(estado: EstadoIndividual, percurso: PercursoIndividual, inicio: string | null, hoje = dataLisboa()) {
  const marcas = new Map<string, string>(); for (const d of [...estado.dias].reverse()) for (const [id, s] of Object.entries(d.tarefas)) marcas.set(id, s);
  return estado.tarefas.filter(({ tarefa: t }) => t.percurso === percurso && !t.cancelada).map(({ tarefa: t, revisao }) => {
    const nota = estado.notas.find(e => e.pedido.acao === "nota-mentor" && e.pedido.nota.tarefaId === t.id);
    const pedidoCorrecao = nota?.pedido.acao === "nota-mentor" && nota.pedido.nota.decisao === "correcao";
    return { ...t, revisao, prazoEfetivo: t.prazo ?? (inicio ? somarDias(inicio, t.ate - 1) : null), estado: marcas.get(t.id) ?? "",
      revisaoMentor: nota?.pedido.acao === "nota-mentor" ? nota.pedido.nota.decisao : null, pedidoCorrecao: !!pedidoCorrecao,
      disponivel: !!inicio && diaPercurso(inicio, hoje) >= t.de };
  });
}
export type CorEstadoIndividual = "verde" | "amarelo" | "laranja" | "vermelho" | "rosa";
export function indicadoresDiaIndividual(dia: DiaAtividadeIndividual | undefined, config: ConfiguracaoPercursos) {
  return Object.entries(config.metas).map(([id, meta]) => {
    const valor = !dia ? null : id === "stories" ? dia.stories === null ? null : Number(dia.stories) : dia.numeros[id as CampoAtividade];
    return { id, titulo: id === "stories" ? "Dia com stories" : CAMPOS_ATIVIDADE[id as CampoAtividade], valor, meta, concluido: valor === null ? null : valor >= meta };
  });
}
export function avaliarAcompanhamento({ config, dias, inicio, duracao = 60, concluido, vendas, tps, core, hoje = dataLisboa() }: {
  config: ConfiguracaoPercursos; dias: DiaAtividadeIndividual[]; inicio: string | null; duracao?: number; concluido: boolean;
  vendas: number | null; tps?: number | null; core: boolean; hoje?: string;
}): { cor: CorEstadoIndividual; estado: string; motivo: string; prioridade: number; falhas: number; avisarMentor: boolean; execucao: number | null } {
  const base = { falhas: 0, avisarMentor: false, execucao: null as number | null };
  if (concluido) return { ...base, cor: "rosa", estado: "Concluído", motivo: "Objetivo confirmado pelo MyOffice.", prioridade: 4 };
  if (!inicio || inicio > hoje) return { ...base, cor: "verde", estado: "Por iniciar", motivo: "Aguardamos o início do percurso.", prioridade: 5 };
  const relevantes = dias.filter(d => d.dia >= inicio && d.dia <= hoje), ultimo = relevantes[0], decorrido = diaPercurso(inicio, hoje);
  const bloqueio = ultimo?.bloqueio;
  if (bloqueio && ultimo.urgente) return { ...base, cor: "vermelho", estado: "Intervenção", motivo: ultimo.problema, prioridade: 0, avisarMentor: true };
  if (decorrido >= duracao) return { ...base, cor: "vermelho", estado: "Rever prazo", motivo: decorrido === duracao ? "Último dia do percurso; rever as metas ainda por confirmar e o apoio necessário." : "Prazo do percurso ultrapassado; rever objetivos e apoio.", prioridade: 0, avisarMentor: true };
  let falhas = 0;
  if (config.frequencia) {
    const referencia = ultimo?.dia ?? inicio, semRegisto = Math.floor((Date.parse(hoje) - Date.parse(referencia)) / 86400000);
    let diasTrabalho = 0; for (let d = somarDias(referencia, 1); d <= hoje; d = somarDias(d, 1)) if (config.diasTrabalho.includes(new Date(`${d}T12:00:00Z`).getUTCDay())) diasTrabalho++;
    falhas = Math.floor(diasTrabalho / config.frequencia);
    if (semRegisto >= config.diasIntervencao && falhas > 0) return { ...base, falhas, cor: "vermelho", estado: "Intervenção", motivo: `${semRegisto} dias sem registo na frequência acordada.`, prioridade: 0, avisarMentor: true };
    if (falhas > 0) return { ...base, falhas, cor: "laranja", estado: "Atrasado", motivo: "Prazo de atualização acordado ultrapassado.", prioridade: 1, avisarMentor: falhas >= 2 };
  }
  let execucao: number | null = null;
  if (core && ultimo && config.diasTrabalho.includes(new Date(`${ultimo.dia}T12:00:00Z`).getUTCDay())) {
    const valores = indicadoresDiaIndividual(ultimo, config).flatMap(i => i.valor === null ? [] : [Math.min(1, i.valor / i.meta)]);
    if (valores.length) execucao = Math.round(valores.reduce((a, b) => a + b, 0) / valores.length * 100);
  }
  const marco = core ? MARCOS_CORE_INDIVIDUAL.filter(m => m.dia <= decorrido).at(-1) : null;
  if (bloqueio || (execucao !== null && execucao < config.limiarExecucao) || (marco && ((vendas !== null && vendas < marco.vendas) || (tps !== null && tps !== undefined && tps < marco.tps)))) return { ...base, falhas, execucao, cor: "amarelo", estado: "Atenção", motivo: bloqueio ? ultimo!.problema : "Rever a execução ou o marco intermédio de orientação.", prioridade: 2, avisarMentor: true };
  return { ...base, falhas, execucao, cor: "verde", estado: "Em dia", motivo: config.frequencia ? "Sem alertas na frequência acordada." : "Registo livre, sem atrasos por ausência de check-in.", prioridade: 3 };
}
export function sugestaoPercurso(entrada: EntradaPercursos | null, ajuste: ConfiguracaoPercursos["sugestaoAjustada"]) { return ajuste || (entrada ? entrada.construirEquipa ? "ambos" : "onboarding" : null); }
