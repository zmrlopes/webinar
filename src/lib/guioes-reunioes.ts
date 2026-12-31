import type { AutorIntegracao, EstadoIntegracao, PedidoIntegracao } from "./integracao-tp";
import { ErroOrientacao } from "./integracao-orientada";
import { dataLisboa } from "./core-rank";
import { META_MISSAO_15K } from "./jornada-15k";

/** Texto integral de docs/Ordens_Onboarding_Tropa_de_Elite_2027.docx. Os identificadores são estáveis: não reutilizar nem renumerar. */
type Ponto = readonly [id: string, texto: string];
interface Seccao { titulo: string; tarefas?: boolean; pontos: readonly Ponto[] }
export interface GuiaoReuniao { numero: number; titulo: string; objetivo: string; duracao: string; seccoes: readonly Seccao[] }
const TAREFAS = "Tarefas até à próxima reunião";
export const GUIOES_REUNIOES: readonly GuiaoReuniao[] = [
  { numero: 1, titulo: "Decisão, expectativas e arranque", objetivo: "Conhecer o TP, validar a decisão, alinhar expectativas e iniciar a atividade.", duracao: "45–60 minutos sugeridos", seccoes: [
    { titulo: "Conhecer a pessoa", pontos: [["decisao", "Validar a decisão de ter iniciado o negócio."], ["porque", "Porque decidiste começar?"], ["sonho", "Qual é o teu sonho?"], ["alcancar", "O que gostarias que este negócio te permitisse alcançar?"], ["receios", "Quais são os teus maiores receios?"], ["tempo", "Quanto tempo estás disponível para dedicar ao negócio?"], ["caminho", "Pretendes vender viagens, construir equipa ou ambos?"]] },
    { titulo: "Alinhar expectativas", pontos: [["papeis", "Explicar o papel do mentor e a responsabilidade do TP."], ["execucao", "Explicar que os resultados dependem da execução."], ["meta", "Definir a primeira meta: Missão 15K."], ["comissoes", "Explicar o funcionamento das comissões em vigor."], ["horarios", "Definir os horários de trabalho no calendário."]] },
    { titulo: "Preparar o arranque", pontos: [["acessos", "Validar os acessos ao MyOffice e ao site pessoal."], ["dashboard", "Instalar o dashboard e ativar notificações."], ["academia", "Apresentar a Academia iCliGo."], ["comunidades", "Apresentar as comunidades e o calendário de formações."], ["eventos", "Explicar a importância dos eventos."], ["basico", "Apresentar o Básico."]] },
    { titulo: "Colocar em ação", pontos: [["iniciar-lista", "Iniciar a lista de contactos durante a reunião."], ["abordar", "Ensinar como abordar potenciais clientes."], ["primeiros-contactos", "Realizar os primeiros contactos em conjunto."]] },
    { titulo: TAREFAS, tarefas: true, pontos: [["ler-basico", "Ler o Básico três vezes."], ["completar-lista", "Completar a lista de contactos."], ["comunicar-inicio", "Comunicar o início da atividade."], ["contactos-acordados", "Realizar os contactos acordados."], ["iniciar-formacao", "Iniciar a formação na Academia."], ["agendar", "Agendar a próxima reunião."]] },
  ] },
  { numero: 2, titulo: "Comunicação e primeiros clientes", objetivo: "Ajudar o TP a comunicar a sua história, apresentar o seu serviço e gerar pedidos de orçamento.", duracao: "30–45 minutos sugeridos", seccoes: [
    { titulo: "Validar a execução", pontos: [["tarefas-anteriores", "Confirmar as tarefas da reunião anterior."], ["analisar-contactos", "Analisar os contactos realizados e as respostas."], ["medos", "Identificar medos e dificuldades."]] },
    { titulo: "Trabalhar a história pessoal", pontos: [["quem-era", "Quem era antes de iniciar o negócio?"], ["mudar", "O que queria mudar?"], ["porque-comecou", "Porque decidiu começar?"], ["futuro", "Como imagina o futuro?"], ["treinar-historia", "Treinar a apresentação da história pessoal."]] },
    { titulo: "Angariação de clientes", pontos: [["comunicar-servico", "Ensinar a comunicar o serviço de consultoria de viagens."], ["treinar-abordagens", "Treinar abordagens a potenciais clientes."], ["necessidades", "Ensinar a identificar necessidades de viagem."], ["recolher-informacao", "Ensinar a recolher informação para um orçamento."], ["followup", "Explicar como fazer follow-up."]] },
    { titulo: TAREFAS, tarefas: true, pontos: [["partilhar-historia", "Partilhar a história pessoal."], ["continuar-contactos", "Continuar a contactar potenciais clientes."], ["pedidos", "Angariar pedidos reais de orçamento."], ["formacoes-reservas", "Participar nas formações de reservas."]] },
  ] },
  { numero: 3, titulo: "Da pesquisa à proposta", objetivo: "Ensinar a preparar propostas adequadas ao cliente e começar a transferir a execução para o TP.", duracao: "30–45 minutos sugeridos", seccoes: [
    { titulo: "Validar a execução", pontos: [["analisar-pedidos", "Analisar os contactos e pedidos de orçamento."], ["dificuldades", "Identificar dificuldades e oportunidades."]] },
    { titulo: "Treino prático", pontos: [["escolher-pedido", "Escolher um pedido real de orçamento."], ["pesquisar", "Ensinar a pesquisar nos motores e operadores."], ["comparar", "Comparar opções adequadas ao cliente."], ["preparar", "Preparar uma proposta."], ["apresentar", "Ensinar a apresentar a proposta ao cliente."], ["objecoes", "Treinar a resposta às objeções."]] },
    { titulo: "Transferir autonomia", pontos: [["repetir", "Pedir ao TP que repita o processo."], ["feedback", "Dar feedback sobre o que fez bem."], ["melhorar", "Identificar um ponto a melhorar."], ["proxima-acao", "Definir a próxima ação."]] },
    { titulo: TAREFAS, tarefas: true, pontos: [["propostas-autonomas", "Preparar propostas autonomamente."], ["enviar-propostas", "Enviar propostas aos clientes."], ["followups", "Realizar follow-ups."], ["trabalhar-reserva", "Trabalhar para concretizar a primeira reserva."]] },
  ] },
  { numero: 4, titulo: "Fecho e primeira reserva", objetivo: "Ajudar o TP a fechar uma venda e executar o processo de reserva com rigor e segurança.", duracao: "30–45 minutos sugeridos", seccoes: [
    { titulo: "Analisar oportunidades", pontos: [["rever-propostas", "Rever as propostas pendentes."], ["motivos", "Identificar os motivos pelos quais os clientes ainda não decidiram."], ["treinar-fecho", "Treinar o fecho sem pressão."]] },
    { titulo: "Realizar a reserva", pontos: [["processo", "Ensinar o processo de reserva."], ["validar-dados", "Validar os dados e condições."], ["pagamentos", "Explicar pagamentos e documentação."], ["acompanhamento", "Explicar o acompanhamento antes, durante e após a viagem."], ["backoffice", "Explicar como recorrer ao backoffice."]] },
    { titulo: "Transferir autonomia", pontos: [["conduzir", "Deixar o TP conduzir o processo."], ["intervir", "Intervir apenas quando necessário."], ["feedback-imediato", "Dar feedback imediato."]] },
    { titulo: TAREFAS, tarefas: true, pontos: [["acompanhar-clientes", "Acompanhar os clientes."], ["recomendacoes", "Pedir recomendações."], ["novos-pedidos", "Continuar a angariar novos pedidos."], ["repetir-venda", "Repetir o processo de venda."]] },
  ] },
  { numero: 5, titulo: "Autonomia e Missão 15K", objetivo: "Avaliar o progresso, consolidar hábitos e estabelecer o plano de continuidade até aos 15.000 €.", duracao: "30 minutos sugeridos", seccoes: [
    { titulo: "Avaliar resultados", pontos: [["faturacao", "Analisar a faturação acumulada."], ["analisar-atividade", "Analisar contactos, pedidos, propostas e reservas."], ["perder", "Identificar onde está a perder oportunidades."], ["avaliar-autonomia", "Avaliar a autonomia nas ferramentas e nas vendas."]] },
    { titulo: "Consolidar hábitos", pontos: [["calendario-semanal", "Rever o calendário semanal."], ["objetivos", "Definir objetivos de atividade e faturação."], ["bloqueios", "Trabalhar os bloqueios existentes."], ["formacoes", "Confirmar a participação nas formações."]] },
    { titulo: "Definir a próxima etapa", pontos: [["plano-15k", "Definir o plano para alcançar os 15.000 €."], ["interesse-equipa", "Avaliar o interesse na construção de equipa."], ["core-rank", "Encaminhar para o Core Rank, se aplicável."], ["proximo-acompanhamento", "Agendar o próximo acompanhamento."]] },
  ] },
];
export const METODO_MENTOR = ["Eu faço, tu observas", "Fazemos em conjunto", "Tu fazes, eu observo", "Tu fazes sozinho"] as const;
export const CAMPOS_FEEDBACK = [["bem", "Uma coisa bem feita"], ["melhorar", "Uma coisa a melhorar"], ["acao", "Uma próxima ação clara"]] as const;
export const pontosGuiao = (g: GuiaoReuniao) => g.seccoes.flatMap(s => s.pontos);

interface CamposReuniao { bem: string; melhorar: string; acao: string; observacoes: string; realizada: string | null; proxima: string | null }
export type CampoReuniao = keyof CamposReuniao;
export interface RegistoReuniao extends CamposReuniao {
  itens: Record<string, { feito: boolean; em: string; autor: string }>;
  /** Última vez que a próxima reunião foi decidida; a decisão mais recente é a que vale. */
  proximaEm: string | null; concluidaEm: string | null; em: string; autor: string;
  /** Fechos anteriores, preservados quando a reunião é reaberta ou repetida. */
  anteriores: (CamposReuniao & { concluidaEm: string; autor: string })[];
}
export const reuniaoVazia = (): RegistoReuniao => ({ itens: {}, bem: "", melhorar: "", acao: "", observacoes: "", realizada: null, proxima: null, proximaEm: null, concluidaEm: null, em: "", autor: "", anteriores: [] });
export const estadoReuniao = (r?: RegistoReuniao) => !r ? "por-realizar" as const : r.concluidaEm ? "concluida" as const : "em-curso" as const;
export const progressoReuniao = (g: GuiaoReuniao, r?: RegistoReuniao) => ({ feitos: pontosGuiao(g).filter(([id]) => r?.itens[id]?.feito).length, total: pontosGuiao(g).length });

export const ACOES_GUIOES = ["reuniao-ponto", "reuniao-campos", "reuniao-concluir", "reuniao-reabrir"];
const erro = (m: string, status = 400): never => { throw new ErroOrientacao(m, status); };
const diaValido = (v: string) => /^20\d\d-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(`${v}T12:00:00Z`)) && new Date(`${v}T12:00:00Z`).toISOString().slice(0, 10) === v;
function lerCampos(valor: unknown, hoje: string): Partial<CamposReuniao> {
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) return erro("Campos da reunião inválidos.");
  const campos: Partial<CamposReuniao> = {};
  for (const [nome, v] of Object.entries(valor)) {
    if (["bem", "melhorar", "acao", "observacoes"].includes(nome)) {
      if (typeof v !== "string" || v.length > 2000) return erro("Escreve um texto até 2000 caracteres.");
      campos[nome as "bem"] = v.trim();
    } else if (nome === "realizada") {
      if (v !== null && v !== "" && (typeof v !== "string" || !diaValido(v))) return erro("Indica uma data válida para a reunião realizada.");
      if (v && String(v) > hoje) return erro("A data da reunião realizada não pode ser no futuro.");
      campos.realizada = v ? String(v) : null;
    } else if (nome === "proxima") {
      if (v !== null && v !== "" && (typeof v !== "string" || !/^.{10}T([01]\d|2[0-3]):[0-5]\d$/.test(v) || !diaValido(v.slice(0, 10)))) return erro("Indica o dia e a hora da próxima reunião.");
      campos.proxima = v ? String(v) : null;
    } else return erro("Campo da reunião desconhecido.");
  }
  return campos;
}
/** Só o mentor responsável ou a administração chegam aqui. Pontos não realizados nunca impedem o fecho nem são marcados. */
export function aplicarGuiao(s: EstadoIntegracao, p: PedidoIntegracao, autor: AutorIntegracao, agora = new Date()) {
  if (autor.papel === "tp") erro("Os guiões das reuniões são do mentor.", 403);
  const d = p.dados, em = agora.toISOString(), hoje = dataLisboa(agora), guiao = GUIOES_REUNIOES.find(g => g.numero === d.reuniao);
  if (!guiao) return erro("Escolhe uma das cinco reuniões.");
  const chave = String(guiao.numero), r = structuredClone(s.guioes15k?.[chave] ?? reuniaoVazia());
  let antes: unknown = null, depois: unknown = null;
  const aplicarCampos = (campos: Partial<CamposReuniao>) => {
    if ("proxima" in campos && campos.proxima !== r.proxima) r.proximaEm = em;
    Object.assign(r, campos);
  };
  const exigirFecho = () => {
    if (!r.realizada) erro("Indica a data em que a reunião foi realizada.");
    for (const [campo, titulo] of CAMPOS_FEEDBACK) if (!r[campo]) erro(`Preenche «${titulo}».`);
    if (r.proxima && r.proxima.slice(0, 10) < r.realizada!) erro("A próxima reunião não pode ser anterior à reunião realizada.");
  };
  switch (p.acao) {
    case "reuniao-ponto": {
      const id = d.ponto; if (typeof id !== "string" || !pontosGuiao(guiao).some(([v]) => v === id) || typeof d.feito !== "boolean") return erro("Escolhe um ponto deste guião.");
      antes = r.itens[id] ?? null; r.itens[id] = { feito: d.feito, em, autor: autor.email }; depois = { reuniao: guiao.numero, ponto: id, feito: d.feito }; break;
    }
    case "reuniao-campos": {
      const campos = lerCampos(d.campos, hoje); if (!Object.keys(campos).length) return erro("Sem alterações para guardar.");
      antes = Object.fromEntries(Object.keys(campos).map(k => [k, r[k as CampoReuniao]])); aplicarCampos(campos);
      if (r.concluidaEm) exigirFecho();
      depois = { reuniao: guiao.numero, ...campos }; break;
    }
    case "reuniao-concluir": {
      if (r.concluidaEm) erro("Esta reunião já está concluída.", 409);
      aplicarCampos(lerCampos(d.campos ?? {}, hoje)); exigirFecho();
      // Fechar sem data nova quer dizer "Por agendar", mesmo que uma reunião anterior indicasse outra.
      r.concluidaEm = em; r.proximaEm = em;
      depois = { reuniao: guiao.numero, estado: "concluída", realizada: r.realizada, bem: r.bem, melhorar: r.melhorar, acao: r.acao, observacoes: r.observacoes, proxima: r.proxima, ...progressoReuniao(guiao, r) }; break;
    }
    case "reuniao-reabrir": {
      if (!r.concluidaEm) return erro("Esta reunião já está aberta.", 409);
      const { bem, melhorar, acao, observacoes, realizada, proxima, concluidaEm } = r;
      r.anteriores.push({ bem, melhorar, acao, observacoes, realizada, proxima, concluidaEm, autor: r.autor });
      antes = { concluidaEm }; r.concluidaEm = null; depois = { reuniao: guiao.numero, estado: "reaberta" }; break;
    }
  }
  r.em = em; r.autor = autor.email; s.guioes15k = { ...s.guioes15k, [chave]: r };
  return { antes: structuredClone(antes), depois: structuredClone(depois), privada: false };
}
/** O próprio TP recebe só o feedback fechado; nunca observações, checklist ou rascunhos do mentor. */
export function partilhaGuioes(guioes: EstadoIntegracao["guioes15k"]): EstadoIntegracao["guioes15k"] {
  return Object.fromEntries(Object.entries(guioes ?? {}).filter(([, r]) => r.concluidaEm).map(([n, r]) => [n, { ...r, itens: {}, observacoes: "", anteriores: [] }]));
}
const horaLisboa = (d: Date) => d.toLocaleString("sv-SE", { timeZone: "Europe/Lisbon" }).slice(0, 16).replace(" ", "T");
/** Horários indicados ou aceites pelo TP que esperam uma resposta do mentor. */
export function horariosPorResponder(s: EstadoIntegracao) {
  return Object.values(s.orientacao?.agenda ?? {}).filter(a => a.estado === "disponibilidade" && a.autor === a.participantes[0] || a.estado === "proposta" && a.aceitaPor === "tp");
}
export function resumoAcompanhamento(s: EstadoIntegracao, vendas: number | null, historico = false, agora = new Date()) {
  const registos = s.guioes15k ?? {}, agoraLisboa = horaLisboa(agora);
  const concluidas = GUIOES_REUNIOES.filter(g => registos[g.numero]?.concluidaEm).length, seguinte = GUIOES_REUNIOES.find(g => !registos[g.numero]?.concluidaEm) ?? null;
  const decisao = Object.values(registos).filter(r => r.proximaEm).sort((a, b) => b.proximaEm!.localeCompare(a.proximaEm!))[0]?.proxima;
  const datas = [...(decisao ? [decisao] : []), ...Object.values(s.orientacao?.agenda ?? {}).flatMap(a => a.estado === "confirmada" && a.inicioConfirmado ? [horaLisboa(new Date(a.inicioConfirmado))] : [])].sort();
  const proximaReuniao = datas.find(d => d >= agoraLisboa) ?? null, ultima = Object.values(registos).map(r => r.realizada ?? "").sort().at(-1) ?? "";
  const porRegistar = proximaReuniao ? null : datas.filter(d => d < agoraLisboa && d.slice(0, 10) > ultima).at(-1) ?? null;
  const bloqueios = s.bloqueios.filter(b => !b.resolvido), horarios = horariosPorResponder(s).length;
  // Concluir os cinco guiões não conclui a Missão: abaixo dos 15.000 € o acompanhamento continua ativo.
  const cor = s.pausada ? "pausado" : bloqueios.length ? "ajuda" : horarios || porRegistar ? "atrasado" : concluidas === GUIOES_REUNIOES.length && vendas !== null && vendas >= META_MISSAO_15K ? "concluido"
    : Object.keys(registos).length || s.inicio ? "ativo" : historico ? "historico" : "novo";
  const proximaAcao = bloqueios.length ? `Responder ao pedido de ajuda: ${bloqueios[0]!.texto}` : horarios ? "Responder aos horários do TP" : porRegistar ? "Registar a reunião que estava marcada"
    : seguinte ? `${registos[seguinte.numero] ? "Continuar" : "Preparar"} a Reunião ${seguinte.numero}: ${seguinte.titulo}` : cor === "concluido" ? "Percurso concluído" : proximaReuniao ? "Manter o acompanhamento até aos 15.000 €" : "Definir a próxima revisão até aos 15.000 €";
  return { cor, concluidas, seguinte: seguinte?.numero ?? null, proximaReuniao, porRegistar, proximaAcao, prioridade: bloqueios.some(b => b.urgente) ? 0 : cor === "ajuda" ? 1 : cor === "atrasado" ? 2 : 3 };
}
export type ResumoAcompanhamento = ReturnType<typeof resumoAcompanhamento>;

/** Correspondências explícitas com registos existentes. Só dão contexto ao mentor; nunca marcam um ponto. */
const CORRESPONDENCIAS: Record<string, { anterior?: string[]; jornada?: string }> = {
  "1:porque": { anterior: ["conhecer-motivacao"] }, "1:sonho": { anterior: ["conhecer-sonhos"] }, "1:alcancar": { anterior: ["conhecer-objetivos"] }, "1:tempo": { anterior: ["conhecer-disponibilidade"] },
  "1:acessos": { jornada: "myoffice" }, "1:dashboard": { anterior: ["instalar-app", "ativar-notificacoes"], jornada: "acessos" }, "1:eventos": { anterior: ["eventos"] },
  "1:iniciar-lista": { anterior: ["lista-contactos"] }, "1:comunicar-inicio": { anterior: ["publicar-apresentacao"], jornada: "apresentacao" }, "1:iniciar-formacao": { anterior: ["curso-travel-partner"], jornada: "curso" },
  "2:analisar-contactos": { anterior: ["avaliar-contactos"] },
};
export function contextoPonto(reuniao: number, ponto: string, s: EstadoIntegracao, feitosMentor: string[]): string | null {
  const c = s.orientacao?.compromisso, id = `${reuniao}:${ponto}`;
  if (c && id === "1:porque" && c.porque) return `O TP escreveu: ${c.porque}`;
  if (c && id === "1:alcancar") return `O TP escreveu: ${c.objetivo}`;
  if (c && id === "1:tempo") return `O TP indicou ${c.horas} horas por semana`;
  const v = CORRESPONDENCIAS[id]; if (!v) return null;
  if (v.jornada && s.jornada?.[v.jornada]) return "Já assinalado na Missão 15K; falta confirmares";
  return v.anterior?.every(a => feitosMentor.includes(a)) ? "Já registado no acompanhamento anterior; falta confirmares" : null;
}
