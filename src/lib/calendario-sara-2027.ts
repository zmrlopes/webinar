import { diaDoAcontecimento, temAcessoZoomCalendario, type AcontecimentoCalendario } from "./calendario-consultor";
import { temDashboard2027 } from "./dashboard-tp-2027";
import { somarDias } from "./core-rank";
const fonte = "Fonte: calendário Elite-Pioneer enviado pela Sara, janeiro–março de 2027.";
/** Converte a hora indicada em Lisboa, incluindo a mudança de hora em março. */
export function instanteLisboaSara(dia: string, hora: string) {
  const tentativa = new Date(`${dia}T${hora}:00Z`);
  const partes = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(tentativa);
  const local = Number(partes.find(p => p.type === "hour")!.value) * 60 + Number(partes.find(p => p.type === "minute")!.value);
  const [h, m] = hora.split(":").map(Number);
  return new Date(tentativa.getTime() - (local - (h! * 60 + m!)) * 60000).toISOString();
}
const atividade = (id: string, dia: string, titulo: string, hora: string | null, descricao = "", local = "Formato e local por confirmar", fim?: string): AcontecimentoCalendario => ({
  id: `sara-2027-${id}`, idCalendario: `sara-2027-${id}`, titulo, categoria: local.startsWith("Presencial") ? "evento" : "formacao",
  comecaEm: hora ? instanteLisboaSara(dia, hora) : dia, terminaEm: null, diaInteiro: !hora, ...(fim ? { diaFim: fim } : {}),
  local, formato: local.startsWith("Presencial") ? "presencial" : undefined, url: null,
  descricao: [descricao, hora ? `Horário: ${hora}, Lisboa.` : "Horário por confirmar.", "Acesso e inscrições aguardam confirmação nas fontes existentes.", fonte].filter(Boolean).join("\n"),
});
export function atividadesCalendarioSara2027(): AcontecimentoCalendario[] {
  const itens: AcontecimentoCalendario[] = [
    atividade("pioneer-suica", "2027-01-29", "Pioneer Suíça", null, "Encontro iCliGo de 29 a 31 de janeiro. Local exato e acesso por confirmar.", "Presencial · Suíça", "2027-01-31"),
    atividade("pioneer-reino-unido", "2027-03-19", "Pioneer Reino Unido", null, "Encontro iCliGo de 19 a 21 de março. Local exato e acesso por confirmar.", "Presencial · Reino Unido", "2027-03-21"),
    ...[4, 5, 6].map(d => atividade(`formadores-01-${d}`, `2027-01-0${d}`, "Formadores", "21:00", "Sessão prevista. Os detalhes e o link de acesso serão disponibilizados.")),
    atividade("onboarding-01-22", "2027-01-22", "Onboarding", "21:00", "Sessão prevista. Os detalhes e o link de acesso serão disponibilizados."),
    ...[{ dia: "2027-03-26", titulo: "Sexta-feira Santa · Portugal" }, { dia: "2027-03-28", titulo: "Domingo de Páscoa · Portugal" }].map(({ dia, titulo }) => ({ ...atividade(`feriado-${dia}`, dia, titulo, null), categoria: "evento" as const, local: "Portugal", formato: undefined,
      descricao: `Feriado nacional em Portugal.\n${fonte}` })),
  ];
  for (let d = "2027-01-04"; d <= "2027-03-31"; d = somarDias(d, 1)) {
    const semana = new Date(`${d}T12:00:00Z`).getUTCDay();
    if (semana === 1) itens.push(atividade(`comunidade-${d}`, d, "Comunidade InTravel", "21:00"));
    if (d >= "2027-01-19" && semana === 2) itens.push(atividade(`terca-${d}`, d, "Be Expert ou Reservas na Prática", "21:00", "Apenas uma sessão às 21h. A escolha depende do calendário oficial iCliGo; não são duas inscrições ou duas sessões simultâneas."));
    if (d >= "2027-01-20" && semana === 3) itens.push(atividade(`core-${d}`, d, "Core Rank · sessão de acompanhamento", "21:00"));
    if (d >= "2027-01-21" && semana === 4) itens.push(atividade(`quinta-${d}`, d, "Be a Pro ou Café Online", "21:00", "Apenas uma sessão às 21h. A escolha depende do calendário oficial iCliGo; não são duas inscrições ou duas sessões simultâneas."));
    if (["2027-01-29", "2027-02-05", "2027-02-19", "2027-02-26", "2027-03-05", "2027-03-12"].includes(d)) itens.push(atividade(`consultorio-${d}`, d, "Consultório", "13:00"));
    if (d >= "2027-01-11" && d <= "2027-01-25") itens.push(atividade(`reservas-bm-${d}`, d, "Sala de reservas · Blue Monday", "19:00", "Sala de reservas diária durante a campanha de 11 a 25 de janeiro. Não indica descontos ou condições comerciais."));
    if (d >= "2027-02-19" && d <= "2027-03-12" && semana >= 1 && semana <= 5) itens.push({ ...atividade(`duvidas-btl-${d}`, d, "Sala de dúvidas · BTL / Open Season", "19:00", "Sessão com vários responsáveis. O link de acesso será disponibilizado."), responsavel: "Vários responsáveis" });
    if (d >= "2027-01-17" && semana === 0) {
      const linguas = ["Português", "Inglês", "Espanhol", "Francês"], indice = Math.floor((Date.parse(d) - Date.parse("2027-01-17")) / 604800000) % 4;
      const a = atividade(`webinar-${d}`, d, `Webinar InTravel · ${linguas[indice]}`, "21:25");
      a.lingua = (["pt", "gb", "es", "fr"] as const)[indice]; itens.push(a);
    }
  }
  return itens;
}
function familia(a: AcontecimentoCalendario) {
  const t = a.titulo.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  if (/be (?:an )?expert|reservas na pratica/.test(t)) return "terca";
  if (/be a pro|cafe/.test(t)) return "quinta";
  if (a.categoria === "webinar" || /webinar/.test(t)) return "webinar";
  if (/comunidade/.test(t)) return "comunidade";
  if (/core\s*rank/.test(t)) return "core";
  if (/consultorio/.test(t)) return "consultorio";
  if (/\bformadores\b/.test(t)) return "formadores";
  if (/\bonboarding\b/.test(t)) return "onboarding";
  if (/blue monday/.test(t)) return "blue-monday";
  if (/\bbtl\b|open season/.test(t)) return "btl";
  return t;
}

function linguasCompativeis(a: AcontecimentoCalendario, b: AcontecimentoCalendario) {
  return !a.lingua || !b.lingua || a.lingua === b.lingua;
}
function online(a: AcontecimentoCalendario) {
  return !a.diaInteiro && a.formato !== "presencial" && !a.local?.startsWith("Presencial");
}
function prevista(a: AcontecimentoCalendario) {
  return a.id.startsWith("sara-2027-") || a.id.startsWith("equipa-2027-");
}
export function mesmaAtividade(a: AcontecimentoCalendario, b: AcontecimentoCalendario) {
  if (a.id.startsWith("acompanhamento-") || b.id.startsWith("acompanhamento-")) return false;
  if (!online(a) || !online(b) || diaDoAcontecimento(a) !== diaDoAcontecimento(b) || !linguasCompativeis(a, b)) return false;
  const perto = Math.abs(Date.parse(a.comecaEm) - Date.parse(b.comecaEm)) <= 15 * 60_000;
  // As previsões têm títulos/horas provisórios. A fonte real decide o horário.
  return (familia(a) === familia(b) && (prevista(a) || perto)) || (prevista(a) && perto);
}
/** Complementos só do piloto, com preferência por sessões reais e os seus acessos. */
export function complementarCalendarioSara(email: string, existentes: AcontecimentoCalendario[], opcoes: { mes?: string; presenciais?: boolean; retiradas?: AcontecimentoCalendario[] } = {}) {
  if (!temDashboard2027(email)) return existentes;
  const complementos = atividadesCalendarioSara2027().filter(a => !opcoes.presenciais || a.formato === "presencial");
  const lista = existentes.filter(a => !prevista(a) || !opcoes.retiradas?.some(e => mesmaAtividade(a, e)));
  for (const a of complementos) {
    const inicio = diaDoAcontecimento(a), fim = a.diaFim ?? inicio;
    if (opcoes.mes && !(inicio.slice(0, 7) <= opcoes.mes && fim.slice(0, 7) >= opcoes.mes)) continue;
    if (opcoes.retiradas?.some(e => diaDoAcontecimento(e) >= inicio && diaDoAcontecimento(e) <= fim && ((familia(e) === familia(a) && linguasCompativeis(a, e)) || mesmaAtividade(a, e)))) continue;
    const correspondentes = existentes.filter(e => !e.id.startsWith("acompanhamento-") && diaDoAcontecimento(e) >= inicio && diaDoAcontecimento(e) <= fim && familia(e) === familia(a) && linguasCompativeis(a, e));
    if (correspondentes.length) continue;
    if (opcoes.mes && a.diaFim) {
      for (let dia = inicio; dia <= fim; dia = somarDias(dia, 1)) if (dia.startsWith(opcoes.mes)) lista.push({ ...a, id: `${a.id}-${dia}`, diaInicio: inicio, comecaEm: dia });
    } else lista.push(a);
  }
  const comZoom = lista.filter(temAcessoZoomCalendario);
  // Uma ocorrência da conta pode ter sido anunciada/importada antes por outra
  // fonte. A sessão Zoom é a referência; não apagar registos nem inscrições.
  const daConta = comZoom.filter(a => a.zoomProprio);
  return lista.filter(a => !daConta.some(real => {
      if (real === a) return false;
      if (a.zoomProprio) {
        // Repetições da mesma ocorrência, nunca as restantes datas da série.
        return !!real.zoomReuniaoId && real.zoomReuniaoId === a.zoomReuniaoId
          && Date.parse(real.comecaEm) === Date.parse(a.comecaEm)
          && linguasCompativeis(a, real)
          && (Number(!!real.inscrito) > Number(!!a.inscrito) || (!!real.inscrito === !!a.inscrito && real.id < a.id));
      }
      return mesmaAtividade(a, real) || (!!real.zoomReuniaoId && real.zoomReuniaoId === a.zoomReuniaoId
        && linguasCompativeis(a, real)
        && diaDoAcontecimento(a) === diaDoAcontecimento(real)
        && Math.abs(Date.parse(a.comecaEm) - Date.parse(real.comecaEm)) <= 15 * 60_000);
    }))
    .filter(a => temAcessoZoomCalendario(a) || !comZoom.some(real => mesmaAtividade(a, real)))
    .map(a => /be a rock/i.test(a.titulo) ? { ...a, formato: "hibrido" as const }
    : a.titulo === "Mindset Elite" && diaDoAcontecimento(a) === "2027-02-20" ? { ...a, local: "Presencial · Fátima · dia inteiro" }
    : a.id === "convencao-2027" ? { ...a, local: "Presencial · Exponor · Porto" } : a)
    .sort((a, b) => a.comecaEm.localeCompare(b.comecaEm) || a.id.localeCompare(b.id));
}
