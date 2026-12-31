import type { PoolClient } from "pg";
import { db } from "./db";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "./demo";
import { temDashboard2027 } from "./dashboard-tp-2027";
import { dataLisboa, somarDias } from "./core-rank";
import { PREFIXO_INDIVIDUAL } from "./percursos-individuais-servidor";
import { resumoIntegracao, type EstadoIntegracao } from "./integracao-tp";
import type { FonteInformacoesPiloto } from "./informacoes-piloto-fontes";
import type { InformacaoPiloto } from "./informacoes-piloto";
import { acoesIntervencao } from "./integracao-orientada";

export function alertasDaIntegracao(emailTP: string, nome: string, estado: EstadoIntegracao, agora = new Date()): InformacaoPiloto[] {
  const hoje = dataLisboa(agora), amanha = somarDias(hoje, 1), itens: InformacaoPiloto[] = [];
  const destino = { tipo: "recurso" as const, url: `/consultor/nova-area?seccao=mentor-checklist&tp=${encodeURIComponent(emailTP)}` };
  const criar = (id: string, titulo: string, descricao: string, revisao: unknown) => itens.push({ id: `${emailTP}:${id}`, titulo: `${nome} · ${titulo}`, descricao, destino, revisao: JSON.stringify(revisao) });
  for (const a of Object.values(estado.orientacao?.agenda ?? {})) if (a.inicioConfirmado && !["cancelada", "faltou"].includes(a.estado) && a.lembreteMinutos > 0 && Date.parse(a.inicioConfirmado) > agora.getTime() && Date.parse(a.inicioConfirmado) - agora.getTime() <= a.lembreteMinutos * 60000) {
    itens.push({ id: `${emailTP}:lembrete:${a.id}:${a.inicioConfirmado}`, titulo: `${nome} · reunião a aproximar-se`, descricao: `${a.tipo} · ${new Date(a.inicioConfirmado).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" })}, Lisboa.`, destino, revisao: JSON.stringify([a.inicioConfirmado, a.local, a.lembreteMinutos]), popup: false, expiraEm: a.inicioConfirmado });
  }
  if (!estado.alertas || !estado.inicio || estado.concluidaEm || estado.pausada) return itens;
  if (estado.orientacao?.dependenciasAtivas) {
    for (const a of acoesIntervencao(estado, hoje).filter(a => !["resolvida", "dispensada"].includes(a.estado) && !(a.estado === "adiada" && a.prazo > hoje) && (a.urgente || a.prazo <= amanha || a.tipo === "validacoes"))) criar(`intervencao:${a.id}`, a.titulo, `${a.motivo} · responsável ${a.responsabilidade} · prazo ${a.prazo}`, [a.estado, a.prazo, a.urgente]);
    return itens;
  }
  for (const b of estado.bloqueios.filter(b => !b.resolvido && (b.urgente || b.revisaoEm <= hoje))) criar(`bloqueio:${b.id}`, b.urgente ? "Bloqueio urgente" : "Rever pedido de apoio", b.texto, [b.texto, b.urgente, b.revisaoEm]);
  for (const t of estado.tarefas.filter(t => !estado.etapas[t.etapa]?.concluidaEm && !["validada", "na"].includes(t.estado) && t.prazo < hoje)) criar(`tarefa:${t.id}`, "Tarefa para rever", `${t.titulo} · prazo ${t.prazo} · responsável: ${t.estado === "reportada" ? "mentor, para validar o reporte do TP" : t.responsavel}. Confirmar o estado com a pessoa.`, [t.prazo, t.responsavel, t.estado === "reportada"]);
  for (const r of Object.values(estado.reunioes).filter(r => r.estado !== "realizada")) {
    const dia = r.prevista.slice(0, 10);
    if (dia <= amanha) criar(`reuniao:${r.etapa}`, dia < hoje || r.estado === "faltou" ? "Reunião por rever pelo mentor" : "Reunião a aproximar-se", `${r.prevista.replace("T", " · ")} · Lisboa. ${r.acao || "Confirmar o próximo passo com o mentor."}`, [r.prevista, r.estado]);
  }
  for (const r of Object.values(estado.reunioes).filter(r => r.estado === "realizada" && !r.revisadaEm && r.revisaoEm < hoje)) criar(`revisao:${r.etapa}`, "Ação acordada por rever", `${r.acao} · revisão combinada para ${r.revisaoEm}.`, [r.acao, r.revisaoEm]);
  return itens;
}
/** Filtra a hierarquia e a atribuição atuais antes de devolver qualquer conteúdo privado. */
export async function fonteAlertasIntegracao(email: string, q: Pick<PoolClient, "query"> = db(), bloquear = false): Promise<FonteInformacoesPiloto> {
  const { rows } = await q.query<{ email: string; nome: string; valor: EstadoIntegracao }>(`select tp.email, tp.nome, ficha.valor from equipa_afiliados tp
    join dashboard_config ficha on ficha.chave = 'dashboard2027:integracao:' || tp.email || ':estado:v1'
    where (ficha.valor->>'alertas' = 'true' or exists(select 1 from jsonb_each(coalesce(ficha.valor->'orientacao'->'agenda','{}'::jsonb)) agenda where coalesce((agenda.value->>'lembreteMinutos')::int,0)>0)) and exists(select 1 from equipa_afiliados a where a.email = $1)
      and (($4::boolean and (tp.email = $1 or tp.upline_email = $1 or ficha.valor->>'mentorAtribuido' = $1))
        or (tp.email = $2 and (tp.upline_email = $1 or $1 = (
          select valor->'pedido'->'configuracao'->>'mentor' from dashboard_config
          where starts_with(chave, $3) and valor->'pedido'->>'acao' = 'configurar' order by (valor->>'ordem')::bigint desc limit 1))))${bloquear ? " for share of tp" : ""}`,
    [email, demo, PREFIXO_INDIVIDUAL + "evento:", temDashboard2027(email)]);
  return { id: "integracao-tp", titulo: "Acompanhamento da integração", imediata: true, destino: { tipo: "seccao", seccao: "mentor-checklist" }, itens: rows.flatMap(r => alertasDaIntegracao(r.email, r.nome, r.valor)) };
}
