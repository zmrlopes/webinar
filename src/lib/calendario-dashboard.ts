import { diaDoAcontecimento, diaEmPortugal, type AcontecimentoCalendario } from "./calendario-consultor";

export interface DadosCalendarioConsultor {
  mes: string;
  acontecimentos: AcontecimentoCalendario[];
  presenciais?: AcontecimentoCalendario[];
  proximos?: AcontecimentoCalendario[];
  forum?: { atualizadoEm: string | null; aviso?: string };
}

export function acontecimentoPorTerminar(a: AcontecimentoCalendario, agora = new Date()): boolean {
  if (a.diaInteiro) return (a.diaFim ?? diaDoAcontecimento(a)) >= diaEmPortugal(agora);
  const fim = Date.parse(a.terminaEm ?? a.comecaEm);
  return Number.isFinite(fim) && fim >= agora.getTime();
}

/** Inclui atividades sem inscrição; o limite é só de apresentação. */
export function proximosCompromissos(acontecimentos: AcontecimentoCalendario[], agora = new Date(), limite = 4): AcontecimentoCalendario[] {
  const unicos = new Map<string, AcontecimentoCalendario>();
  for (const a of acontecimentos) if (acontecimentoPorTerminar(a, agora)) unicos.set(a.id, a);
  return [...unicos.values()].sort((a, b) => diaDoAcontecimento(a).localeCompare(diaDoAcontecimento(b))
    || Number(b.diaInteiro) - Number(a.diaInteiro) || a.comecaEm.localeCompare(b.comecaEm) || a.id.localeCompare(b.id)).slice(0, limite);
}

export function formatoAcontecimento(a: AcontecimentoCalendario): string {
  if (a.formato) return { online: "Online", presencial: "Presencial", hibrido: "Presencial / online" }[a.formato];
  if (a.local?.startsWith("Presencial")) return /online/i.test(a.local) ? "Presencial / online" : "Presencial";
  if (a.local && /online/i.test(a.local)) return "Online";
  return "Formato por confirmar";
}

export function estadoInscricao(a: AcontecimentoCalendario): string {
  if (a.webinarId) return a.inscrito ? "Inscrito" : "Inscrição disponível";
  if (a.url) return a.categoria === "icligo" ? "Acesso externo" : "Ver acesso / bilhetes";
  return "Consultar detalhes";
}

/** RFC 5545: datas sem hora, UTC com hora, fim exclusivo e texto escapado. */
export function ficheiroCalendario(a: AcontecimentoCalendario, agora = new Date()): string {
  const utc = (data: string | Date) => new Date(data).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const texto = (valor: string) => valor.replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");
  const linhas = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Tropa de Elite//Calendario//PT", "CALSCALE:GREGORIAN", "BEGIN:VEVENT",
    `UID:${encodeURIComponent(a.idCalendario ?? a.id)}@calendario.tropadeelite`, `DTSTAMP:${utc(agora)}`, `SUMMARY:${texto(a.titulo)}`, "CLASS:PRIVATE"];
  if (a.diaInteiro) {
    const inicio = a.diaInicio ?? diaDoAcontecimento(a);
    const fim = new Date(`${a.diaFim ?? inicio}T12:00:00Z`);
    fim.setUTCDate(fim.getUTCDate() + 1);
    linhas.push(`DTSTART;VALUE=DATE:${inicio.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${fim.toISOString().slice(0, 10).replace(/-/g, "")}`);
  } else {
    linhas.push(`DTSTART:${utc(a.comecaEm)}`);
    if (a.terminaEm) linhas.push(`DTEND:${utc(a.terminaEm)}`);
  }
  if (a.local) linhas.push(`LOCATION:${texto(a.local)}`);
  const notas = [a.descricao, a.responsavel ? `Formador / responsável: ${a.responsavel}` : "", a.formato ? `Formato: ${formatoAcontecimento(a)}` : "", "Consulta os detalhes e eventuais alterações no dashboard da Tropa de Elite.", "Adicionar ao calendário não faz a inscrição.", a.diaInteiro ? "Hora por confirmar." : !a.terminaEm ? "Hora de fim por confirmar." : ""];
  linhas.push(`DESCRIPTION:${texto(notas.filter(Boolean).join("\n"))}`, "END:VEVENT", "END:VCALENDAR");
  const encoder = new TextEncoder();
  return linhas.map(linha => {
    let resultado = "", tamanho = 0;
    for (const letra of linha) {
      const bytes = encoder.encode(letra).length;
      if (tamanho + bytes > 75) { resultado += "\r\n "; tamanho = 1; }
      resultado += letra; tamanho += bytes;
    }
    return resultado;
  }).join("\r\n") + "\r\n";
}
