import { EMAIL_PAINEL_DEMONSTRACAO } from "./demo";
import type { AvisoInicio } from "./consultor-nova-area";
import type { SeccaoNovaArea } from "./consultor-navegacao";

/** A partir desta hora (07:00 em Lisboa), abre a todos os TPs o que estava na conta de teste. */
export const ABERTURA_DASHBOARD_2027 = "2027-01-01T07:00:00Z";
/** A variável só serve para ensaios e testes: "todos" abre e "teste" limita à conta de teste. */
export const dashboard2027ParaTodos = (agora = Date.now()): boolean => process.env.NEXT_PUBLIC_DASHBOARD_2027 === "todos"
  || (process.env.NEXT_PUBLIC_DASHBOARD_2027 !== "teste" && agora >= Date.parse(ABERTURA_DASHBOARD_2027));
/** Decide só a versão. A pertença à equipa e cada permissão confirmam-se no servidor. */
export function temDashboard2027(email: string): boolean {
  const conta = email.trim().toLowerCase();
  return conta === EMAIL_PAINEL_DEMONSTRACAO || (dashboard2027ParaTodos() && conta.includes("@"));
}
/** De quem é a ficha pedida: a própria conta por omissão, nunca a de outra pessoa. */
export function tpDoPedido(tpEmail: unknown, email: string, admin = false): string | null {
  if (tpEmail !== undefined && typeof tpEmail !== "string") return null;
  const tp = tpEmail === undefined ? !admin && temDashboard2027(email) ? email : EMAIL_PAINEL_DEMONSTRACAO : tpEmail;
  const conta = tp.trim().toLowerCase();
  return conta.length <= 254 && !conta.includes(":") && temDashboard2027(conta) ? conta : null;
}

/** Retira destaques expirados só no piloto; não altera respostas nem inscrições. */
export function avisosAtuaisDashboard(email: string, avisos: AvisoInicio[], agora = new Date()): AvisoInicio[] {
  if (!temDashboard2027(email)) return avisos;
  const hoje = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(agora);
  return avisos.filter(aviso => !aviso.eventoFim || aviso.eventoFim >= hoje);
}

export interface ItemMenu2027 {
  titulo: string;
  icone?: "inicio" | "pessoa" | "negocio" | "alvo" | "mala" | "marketing" | "academia" | "calendario" | "comunicado" | "assistente" | "trofeu";
  destino?: SeccaoNovaArea;
  vista?: "mapas" | "patamar";
  itens?: ItemMenu2027[];
}

/** Até haver incentivos novos, é a única coisa que os TPs veem nessa secção. */
export const FRASE_INCENTIVOS = "Os novos incentivos serão anunciados em breve.";

/** Apenas ferramentas existentes: as novas regras de acompanhamento chegam noutra fase. */
export const MENU_DASHBOARD_2027: ItemMenu2027[] = [
  { titulo: "Início", icone: "inicio", destino: "inicio" },
  { titulo: "Onboarding", icone: "pessoa", destino: "comeca-aqui" },
  { titulo: "O meu negócio", icone: "negocio", itens: [
    { titulo: "A minha organização", itens: [
      { titulo: "Tenho um novo TP, e agora?", destino: "mentor-checklist" },
      { titulo: "Leads", destino: "leads" },
      { titulo: "Próximo webinar", destino: "proximo-webinar" },
      { titulo: "Testemunhos", destino: "testemunhos" },
    ] },
    { titulo: "Gestão do negócio", itens: [
      { titulo: "Estatísticas e projeções", destino: "negocio", vista: "mapas" },
      { titulo: "Calculadoras", destino: "calculadoras" },
      { titulo: "Via liderança", destino: "negocio", vista: "patamar" },
      { titulo: "Incentivos", destino: "incentivos" },
    ] },
  ] },
  { titulo: "Core Rank", icone: "alvo", destino: "core-rank" },
  { titulo: "Reservas", icone: "mala", itens: [
    { titulo: "Onde posso vender?", destino: "operadores" },
    { titulo: "Pedidos de orçamento", destino: "orcamentos" },
    { titulo: "Propostas", destino: "propostas" },
    { titulo: "Travel Planner", destino: "travel-planner" },
  ] },
  { titulo: "Promoções e Marketing", icone: "marketing", itens: [
    { titulo: "Promoções e recursos", destino: "marketing" },
    { titulo: "Criar templates", destino: "reservas" },
    { titulo: "Calendário criativo", destino: "calendario-criativo" },
  ] },
  { titulo: "Academia", icone: "academia", itens: [
    { titulo: "Próximas formações", destino: "proximas-formacoes" },
    { titulo: "Formações gravadas", destino: "formacoes-gravadas" },
    { titulo: "Documentos e tutoriais", destino: "documentos" },
  ] },
  { titulo: "Calendário e Eventos", icone: "calendario", itens: [
    { titulo: "Calendário completo", destino: "calendario" },
    { titulo: "Eventos presenciais e sondagens", destino: "eventos-presenciais" },
  ] },
  { titulo: "Comunicados", icone: "comunicado", destino: "comunicados" },
  { titulo: "Assistente IA", icone: "assistente", destino: "assistente" },
];

/** Quem já vê os incentivos tem-nos num separador próprio, logo depois do Core Rank. */
export function menuDashboard2027(comIncentivos: boolean): ItemMenu2027[] {
  if (!comIncentivos) return MENU_DASHBOARD_2027;
  const semIncentivos = (itens: ItemMenu2027[]): ItemMenu2027[] => itens.filter(i => i.destino !== "incentivos").map(i => i.itens ? { ...i, itens: semIncentivos(i.itens) } : i);
  return semIncentivos(MENU_DASHBOARD_2027).flatMap(i => i.destino === "core-rank" ? [i, { titulo: "Incentivos", icone: "trofeu" as const, destino: "incentivos" as const }] : [i]);
}

export const ACESSOS_RAPIDOS_2027 = [
  { titulo: "Pedidos de orçamento", texto: "Prepara o próximo pedido de viagem.", destino: "orcamentos", icone: "mala" },
  { titulo: "Propostas", texto: "Organiza as opções para o teu cliente.", destino: "propostas", icone: "negocio" },
  { titulo: "Calculadoras", texto: "Consulta as ferramentas do teu negócio.", destino: "calculadoras", icone: "alvo" },
  { titulo: "Formações gravadas", texto: "Aprende ao teu ritmo, quando precisares.", destino: "formacoes-gravadas", icone: "academia" },
] as const;
