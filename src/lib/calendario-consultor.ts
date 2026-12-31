import type { LinguaFormacao } from "./formacoes-forum-icligo";

export type CategoriaAcontecimento = "webinar" | "welcome" | "formacao" | "icligo" | "evento";

export interface AcontecimentoCalendario {
  id: string;
  titulo: string;
  categoria: CategoriaAcontecimento;
  comecaEm: string;
  terminaEm: string | null;
  diaInteiro: boolean;
  /** Último dia (AAAA-MM-DD) dos encontros de vários dias, na vista de eventos presenciais. */
  diaFim?: string;
  /** Início do encontro completo, quando o registo representa um dos seus dias. */
  diaInicio?: string;
  /** Identificador estável do encontro completo, comum às suas diferentes vistas. */
  idCalendario?: string;
  local: string | null;
  url: string | null;
  webinarId?: string;
  inscrito?: boolean;
  inscricoesAbertas?: boolean;
  lingua?: LinguaFormacao | null;
  origem?: "forum-icligo";
  /** Só para `categoria === "formacao"`: distingue as criadas no admin ("Criar formação") das sincronizadas da sala do Patrick. */
  criadaPeloAdmin?: boolean;
  /** Acesso configurado na fonte; os links Zoom privados continuam no fluxo de inscrição. */
  temAcessoZoom?: boolean;
  zoomProprio?: boolean;
  zoomReuniaoId?: string;
  descricao?: string;
  responsavel?: string;
  formato?: "online" | "presencial" | "hibrido";
  detalhesRevisao?: number;
  detalhesAtualizadosEm?: string;
}

export const NOMES_CATEGORIAS: Record<CategoriaAcontecimento, string> = {
  webinar: "Webinars", welcome: "Welcome Aboard", formacao: "Formações internas",
  icligo: "Formações iCliGo", evento: "Eventos da equipa",
};

/** A origem Zoom da equipa não confere permissões de edição no admin. */
export function logoDoAcontecimento(a: Pick<AcontecimentoCalendario, "categoria" | "criadaPeloAdmin" | "zoomProprio">): string | null {
  if (a.zoomProprio) return "/tropa-elite-logo.png";
  if (a.categoria === "icligo") return "/icligo-logo.png";
  if (a.categoria === "formacao" && a.criadaPeloAdmin) return "/tropa-elite-logo.png";
  return null;
}

/** No pop-up, todas as formações da equipa levam o nosso logótipo. Só as sessões sincronizadas trazem `criadaPeloAdmin` a falso. */
export function logoNoDetalhe(a: Pick<AcontecimentoCalendario, "categoria" | "criadaPeloAdmin" | "zoomProprio">): string | null {
  return logoDoAcontecimento(a) ?? (a.categoria === "formacao" && a.criadaPeloAdmin === undefined ? "/tropa-elite-logo.png" : null);
}

export function temAcessoZoomCalendario(a: AcontecimentoCalendario): boolean {
  if (a.temAcessoZoom === true) return true;
  try {
    const u = new URL(a.url ?? "");
    return u.protocol === "https:" && !u.username && !u.password
      && ["zoom.us", "zoom.com", "zoomgov.com"].some(h => u.hostname === h || u.hostname.endsWith(`.${h}`))
      && /^\/(?:j|s|w|wc|my|meeting|webinar)\/[^/]+/.test(u.pathname);
  } catch { return false; }
}

export function diaEmPortugal(data = new Date()): string {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(data);
  return ["year", "month", "day"].map(tipo => partes.find(p => p.type === tipo)?.value).join("-");
}

export function mudarMes(mes: string, diferenca: number): string {
  const [ano, numero] = mes.split("-").map(Number);
  return new Date(Date.UTC(ano!, numero! - 1 + diferenca, 1)).toISOString().slice(0, 7);
}

export function diasDoMes(mes: string): string[] {
  const inicio = new Date(`${mes}-01T12:00:00Z`);
  // A grelha começa à segunda-feira e inclui as semanas completas do mês.
  const ultimo = new Date(`${mudarMes(mes, 1)}-01T12:00:00Z`);
  ultimo.setUTCDate(0);
  const deslocamento = (inicio.getUTCDay() + 6) % 7;
  const total = Math.ceil((deslocamento + ultimo.getUTCDate()) / 7) * 7;
  return Array.from({ length: total }, (_, i) => {
    const dia = new Date(inicio);
    dia.setUTCDate(i + 1 - deslocamento);
    return dia.toISOString().slice(0, 10);
  });
}

export function diaDoAcontecimento(acontecimento: AcontecimentoCalendario): string {
  return acontecimento.diaInteiro ? acontecimento.comecaEm.slice(0, 10) : diaEmPortugal(new Date(acontecimento.comecaEm));
}
