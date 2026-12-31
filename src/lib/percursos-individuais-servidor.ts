import { contaInicialDemo, SQL_DEMO_NOVO_TP, type SimulacaoNovoTP } from "./demo-novo-tp";
import type { PoolClient } from "pg";
import { isDeepStrictEqual } from "node:util";
import { db } from "./db";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "./demo";
import { tpDoPedido } from "./dashboard-tp-2027";
import { dataLisboa, somarDias } from "./core-rank";
import { faturacaoOnboarding } from "./onboarding-tp";
import { eventosPercursoCore } from "./core-rank-acompanhamento-servidor";
import { resumirCheckinsCore, type ResultadosPercursoCore } from "./core-rank-acompanhamento";
import { PREFIXO_RESULTADO_TARDIO } from "./core-rank-fora-prazo";
import { obterAcontecimentosFuturos } from "./calendario-consultor-servidor";
import { diaDoAcontecimento } from "./calendario-consultor";
import { carregarCategoriasGravadas } from "./formacoes-gravadas-servidor";
import { aulaTemVideo, urlDaAula } from "./formacoes-links";
import { avaliarAcompanhamento, diaPercurso, ErroIndividual, estadoIndividual, sugestaoPercurso, tarefasDoPercurso, totaisDeclarados, validarPedidoIndividual,
  type DiaAtividadeIndividual, type EventoIndividual, type PedidoIndividual, type PercursoIndividual } from "./percursos-individuais";
import type { AtorOnboarding } from "./onboarding-tp-servidor";
import { limparPrimeirosPassos, migrarPrimeirosPassosAnteriores } from "./primeiros-passos";

export const prefixoIndividual = (tp: string) => `dashboard2027:individual:${tp}:`;
export const PREFIXO_INDIVIDUAL = prefixoIndividual(demo);
type Q = Pick<PoolClient, "query">;
const atorEmail = (ator: AtorOnboarding) => ator.admin ? "admin" : ator.email.trim().toLowerCase();
interface ContaIndividual { simulacao?: SimulacaoNovoTP; email: string; nome: string; inicio: string | null; upline_email: string | null; vendas: string | null; atualizado_em: Date | null; nome_ator: string | null; ascendente: boolean }
export interface FormacaoIndividual { id: string; titulo: string; url: string | null; dia: string | null; origem: "gravacao" | "calendario"; inscricaoConfirmada: boolean }
async function lerEventos(q: Q, tp: string): Promise<EventoIndividual[]> {
  return (await q.query<{ valor: EventoIndividual }>("select valor from dashboard_config where starts_with(chave, $1) order by (valor->>'ordem')::bigint desc", [prefixoIndividual(tp) + "evento:"])).rows.map(r => r.valor);
}
/** A atribuição atual de mentor é lida de novo em cada pedido. */
async function contextoIndividual(ator: AtorOnboarding, q: Q, tp: string, bloquear = false) {
  const { rows } = await q.query<ContaIndividual>(`with recursive linha as (
    select email, upline_email, array[email]::text[] as caminho from equipa_afiliados where email = $1
    union all select e.email, e.upline_email, l.caminho || e.email from equipa_afiliados e join linha l on e.email = l.upline_email where not e.email = any(l.caminho)
  ) select tp.email, tp.nome, tp.upline_email, to_char(tp.data_registo, 'YYYY-MM-DD') as inicio, tp.vendas::text, tp.atualizado_em, ${SQL_DEMO_NOVO_TP} as simulacao,
    (select a.nome from equipa_afiliados a where a.email = $2) as nome_ator, exists(select 1 from linha where email = $2) as ascendente
    from equipa_afiliados tp where tp.email = $1 and ($3::boolean or exists(select 1 from equipa_afiliados a where a.email = $2))${bloquear ? " for share of tp" : ""}`, [tp, atorEmail(ator), !!ator.admin]);
  const conta = rows[0] ? contaInicialDemo(tp, rows[0]).conta : null; if (!conta) throw new ErroIndividual("Acompanhamento indisponível para esta conta.", 403);
  const eventos = await lerEventos(q, tp), estado = estadoIndividual(eventos), email = atorEmail(ator), proprio = email === tp;
  // Fora da conta de teste, o mentor atribuído vive só na ficha de integração.
  if (tp !== demo) estado.configuracao.mentor = (await q.query<{ valor: { mentorAtribuido?: string | null } }>("select valor from dashboard_config where chave = $1", [`dashboard2027:integracao:${tp}:estado:v1`])).rows[0]?.valor?.mentorAtribuido ?? null;
  const mentorAtribuido = email === estado.configuracao.mentor, direto = email === conta.upline_email && !proprio;
  const gerir = !!ator.admin || mentorAtribuido || direto;
  if (!ator.admin && !proprio && !mentorAtribuido && !conta.ascendente) throw new ErroIndividual("Não tens acesso ao acompanhamento desta conta.", 403);
  if (bloquear && !ator.admin) {
    // O lock da conta impede uma troca de upline direto durante a escrita.
    await q.query("select email from equipa_afiliados where email = $1 for share", [email]);
  }
  return { conta, eventos, estado, proprio, gerir, onboarding: proprio || gerir, core: proprio || gerir || conta.ascendente, papel: ator.admin ? "admin" as const : proprio ? "tp" as const : "mentor" as const };
}
export async function listarFormacoesIndividual(tp = demo): Promise<{ formacoes: FormacaoIndividual[]; fontesIndisponiveis: string[] }> {
  const resultados = await Promise.allSettled([carregarCategoriasGravadas(), obterAcontecimentosFuturos(tp, new Date(`${somarDias(dataLisboa(), -60)}T00:00:00Z`))]);
  const formacoes: FormacaoIndividual[] = [], fontesIndisponiveis: string[] = [];
  const gravacoes = resultados[0], calendario = resultados[1];
  if (gravacoes.status === "fulfilled") { for (const cat of gravacoes.value.filter(c => c.disponivel)) for (const curso of [...cat.cursos, ...cat.icligo.cursos]) for (const m of curso.modulos) for (const a of m.aulas) if (aulaTemVideo(a)) formacoes.push({ id: `aula:${a.youtube ?? a.id}`, titulo: `${cat.titulo} · ${a.titulo}`, url: urlDaAula(a), dia: null, origem: "gravacao", inscricaoConfirmada: false }); }
  else fontesIndisponiveis.push("gravacoes");
  if (calendario.status === "fulfilled") { for (const a of calendario.value) formacoes.push({ id: `evento:${a.idCalendario ?? a.id}`, titulo: `${diaDoAcontecimento(a)} · ${a.titulo}`, url: a.url ?? null, dia: diaDoAcontecimento(a), origem: "calendario", inscricaoConfirmada: !!a.inscrito }); }
  else fontesIndisponiveis.push("calendario");
  return { formacoes: [...new Map(formacoes.map(f => [f.id, f])).values()], fontesIndisponiveis };
}
function verificarReferencias(dias: DiaAtividadeIndividual[]) {
  const refs = new Set<string>(); for (const d of dias) for (const r of d.referencias) {
    const chave = `${r.tipo}:${r.referencia}`; if (refs.has(chave)) throw new ErroIndividual("Uma reserva ou adesão já está registada noutro dia. Corrige o dia original; não voltes a somar a referência.", 409); refs.add(chave);
  }
}
export async function guardarIndividual(ator: AtorOnboarding, valor: unknown, tp = demo) {
  const pedido = validarPedidoIndividual(valor);
  let opcoesFormacao: Awaited<ReturnType<typeof listarFormacoesIndividual>> | null = null;
  if (pedido.acao === "atividade" && pedido.dias.some(d => d.formacoes.length)) {
    const leitura = await db().connect();
    try { if (!(await contextoIndividual(ator, leitura, tp)).proprio) throw new ErroIndividual("Só o TP regista a sua atividade.", 403); }
    finally { leitura.release(); }
    // Fontes externas não ocupam a transação nem o lock do registo diário.
    opcoesFormacao = await listarFormacoesIndividual(tp);
  }
  const q = await db().connect();
  try {
    await q.query("begin"); await q.query("select pg_advisory_xact_lock(hashtext($1))", [prefixoIndividual(tp)]);
    const c = await contextoIndividual(ator, q, tp, true), { estado, eventos } = c;
    const repetido = eventos.find(e => e.id === pedido.idPedido);
    if (repetido) {
      if (repetido.autor.email !== atorEmail(ator) || !isDeepStrictEqual(repetido.pedido, pedido)) throw new ErroIndividual("Este pedido já foi usado para outra atualização.", 409);
      await q.query("commit"); return;
    }
    if (["entrada", "atividade"].includes(pedido.acao) && !c.proprio) throw new ErroIndividual("Só o TP regista a sua atividade.", 403);
    if (pedido.acao === "iniciar-missao" && !c.proprio && !ator.admin) throw new ErroIndividual("Só o TP ou o admin inicia a Missão 15K.", 403);
    if (["atribuir-tarefa", "nota-mentor"].includes(pedido.acao) && !c.gerir) throw new ErroIndividual("Só o mentor responsável ou o admin gere as tarefas e as revisões.", 403);
    if (pedido.acao === "configurar") {
      if (!c.gerir) throw new ErroIndividual("Configuração indisponível.", 403);
      if (pedido.revisao !== estado.revisaoConfig) throw new ErroIndividual("A configuração mudou. Atualiza antes de guardar; o formulário mantém-se.", 409);
      if (!ator.admin && (pedido.configuracao.mentor !== estado.configuracao.mentor || pedido.configuracao.inicioMissao !== estado.configuracao.inicioMissao || pedido.configuracao.diasMissao !== estado.configuracao.diasMissao)) throw new ErroIndividual("Só o admin atribui mentor e confirma o início e a duração da Missão.", 403);
      if (!ator.admin && pedido.configuracao.pushResumo !== estado.configuracao.pushResumo) throw new ErroIndividual("Só o admin altera o resumo push.", 403);
      if (estado.inicio && (pedido.configuracao.inicioMissao !== estado.configuracao.inicioMissao || pedido.configuracao.diasMissao !== estado.configuracao.diasMissao)) throw new ErroIndividual("A Missão já começou; preserva o início e a duração do histórico.", 409);
      if (pedido.configuracao.inicioMissao && c.conta.inicio && pedido.configuracao.inicioMissao < c.conta.inicio) throw new ErroIndividual("O início não pode ser anterior à entrada na iCliGo.");
      if (tp !== demo && pedido.configuracao.mentor !== estado.configuracao.mentor) throw new ErroIndividual("A atribuição de mentor é feita na ficha do TP, em Atribuição e alertas.", 409);
      if (pedido.configuracao.mentor) {
        if (pedido.configuracao.mentor === tp || !(await q.query("select email from equipa_afiliados where email = $1 for share", [pedido.configuracao.mentor])).rows.length) throw new ErroIndividual("Escolhe um mentor existente na equipa, diferente do TP.");
      }
    }
    if (pedido.acao === "entrada" && pedido.revisao !== estado.revisaoEntrada) throw new ErroIndividual("O questionário foi atualizado noutra janela.", 409);
    if (pedido.acao === "iniciar-missao") {
      if (pedido.revisao !== estado.revisaoConfig || estado.inicio || !estado.configuracao.inicioMissao || estado.configuracao.inicioMissao > dataLisboa()) throw new ErroIndividual("Aguarda a confirmação da data de início pelo admin ou atualiza a ficha.", 409);
    }
    if (pedido.acao === "atividade") {
      const substituicoes = new Map(pedido.dias.map(d => [d.dia, d]));
      for (const d of pedido.dias) {
        if (c.conta.inicio && d.dia < c.conta.inicio) throw new ErroIndividual("A atividade não pode ser anterior à entrada na iCliGo.");
        if (d.revisao !== (estado.dias.find(a => a.dia === d.dia)?.revisao ?? 0)) throw new ErroIndividual(`O dia ${d.dia} foi alterado noutra janela. Atualiza antes de corrigir.`, 409);
        if (Object.keys(d.tarefas).some(id => !estado.tarefas.some(t => t.tarefa.id === id && !t.tarefa.cancelada))) throw new ErroIndividual("Uma tarefa foi retirada ou não existe. Atualiza o plano.", 409);
        // Referências removidas mantêm o histórico e não podem ser reutilizadas noutro dia.
        for (const e of eventos) if (e.pedido.acao === "atividade") for (const antigo of e.pedido.dias) if (antigo.dia !== d.dia && antigo.referencias.some(r => d.referencias.some(n => n.tipo === r.tipo && n.referencia === r.referencia))) throw new ErroIndividual("Esta referência pertence a outro dia, mesmo que tenha sido cancelada. Corrige o registo original.", 409);
      }
      verificarReferencias([...estado.dias.filter(d => !substituicoes.has(d.dia)), ...pedido.dias]);
      const selecionadas = pedido.dias.flatMap(d => d.formacoes);
      if (selecionadas.length) {
        const opcoes = opcoesFormacao!, conhecidas = new Set([...opcoes.formacoes.map(f => f.id), ...estado.dias.flatMap(d => d.formacoes.map(f => f.id))]);
        if (selecionadas.some(f => !conhecidas.has(f.id))) throw new ErroIndividual(opcoes.fontesIndisponiveis.length ? "Não foi possível confirmar a formação. Atualiza as fontes e tenta novamente." : "Escolhe uma formação disponível no catálogo ou calendário.", opcoes.fontesIndisponiveis.length ? 503 : 400);
        for (const d of pedido.dias) for (const f of d.formacoes) {
          const opcao = opcoes.formacoes.find(o => o.id === f.id);
          if (f.estado === "participacao" && opcao?.dia && opcao.dia > d.dia) throw new ErroIndividual("Uma sessão futura pode ter inscrição, mas não participação num dia anterior à sessão.");
        }
      }
    }
    if (pedido.acao === "atribuir-tarefa") {
      const atual = estado.tarefas.find(t => t.tarefa.id === pedido.tarefa.id);
      if (pedido.revisao !== (atual?.revisao ?? 0)) throw new ErroIndividual("A tarefa foi alterada. Consulta a versão atual.", 409);
    }
    if (pedido.acao === "nota-mentor") {
      const anterior = estado.notas.find(e => e.pedido.acao === "nota-mentor" && e.pedido.registoId === pedido.registoId);
      if (anterior && anterior.autor.email !== atorEmail(ator)) throw new ErroIndividual("Só podes corrigir as tuas próprias notas.", 403);
      if (pedido.revisao !== (anterior?.pedido.acao === "nota-mentor" ? anterior.pedido.revisao + 1 : 0)) throw new ErroIndividual("A nota foi atualizada. Consulta a última versão.", 409);
      if (pedido.nota.tarefaId && !estado.tarefas.some(t => t.tarefa.id === pedido.nota.tarefaId)) throw new ErroIndividual("Escolhe uma tarefa atribuída.");
    }
    const evento: EventoIndividual = { id: pedido.idPedido, ordem: Math.max(0, ...eventos.map(e => e.ordem)) + 1, em: new Date().toISOString(), autor: { email: atorEmail(ator), nome: ator.admin ? "Administrador" : c.conta.nome_ator ?? atorEmail(ator), papel: c.papel }, pedido };
    await q.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb)", [prefixoIndividual(tp) + "evento:" + evento.id, JSON.stringify(evento)]);
    await q.query("commit");
  } catch (e) { await q.query("rollback").catch(() => {}); throw e; } finally { q.release(); }
}
export async function consultarIndividual(ator: AtorOnboarding, comFormacoes = true, tp = demo) {
  const q = await db().connect();
  let libertado = false;
  try {
    await q.query("begin isolation level repeatable read");
    const c = await contextoIndividual(ator, q, tp, true), { estado } = c, hoje = dataLisboa(), config = estado.configuracao;
    const coreEventos = await eventosPercursoCore(q, tp), coreInicio = coreEventos.find(e => e.pedido.acao === "iniciar");
    const coreProprios = coreEventos.filter(e => e.percursoId === coreInicio?.id), resultado = coreProprios.find(e => e.pedido.acao === "resultados")?.pedido;
    const coreResultados = resultado?.acao === "resultados" ? resultado.resultados : null, inicioCore = coreInicio ? dataLisboa(new Date(coreInicio.em)) : null;
    const tardio = coreInicio ? (await q.query<{ valor: ResultadosPercursoCore }>("select valor from dashboard_config where chave = $1", [PREFIXO_RESULTADO_TARDIO + coreInicio.id])).rows[0]?.valor ?? null : null;
    const foraPrazo = !!tardio && !!inicioCore && tardio.inicio === inicioCore && tardio.fim > somarDias(inicioCore, 59) && tardio.vendas >= 5000 && tardio.novosTPs !== null && tardio.novosTPs >= 2;
    const vendasOnboarding = faturacaoOnboarding(c.conta.vendas), inicioMissao = estado.inicio;
    const diasCore = estado.dias.filter(d => !!inicioCore && d.dia >= inicioCore && d.dia <= somarDias(inicioCore, 59));
    const diasMissao = estado.dias.filter(d => !!inicioMissao && d.dia >= inicioMissao && d.dia <= somarDias(inicioMissao, config.diasMissao - 1));
    const coreConcluido = !!coreResultados && coreResultados.vendas >= 5000 && coreResultados.novosTPs !== null && coreResultados.novosTPs >= 2;
    const missaoConcluida = vendasOnboarding !== null && vendasOnboarding >= 15000;
    const core = { percursoId: coreInicio?.id ?? null, inicio: inicioCore, fim: inicioCore ? somarDias(inicioCore, 59) : null, vendas: coreResultados?.vendas ?? null, tps: coreResultados?.novosTPs ?? null, atualizadoEm: coreResultados?.atualizadoEm ?? null, concluido: coreConcluido, foraPrazo: !coreConcluido && foraPrazo, resultadosTardios: tardio,
      reportado: totaisDeclarados(diasCore), acompanhamento: !coreConcluido && foraPrazo ? { cor: "rosa" as const, estado: "Atingido fora do prazo", motivo: "As duas metas foram confirmadas numa recolha posterior aos 60 dias; o resultado no prazo mantém-se separado.", prioridade: 4, falhas: 0, avisarMentor: false, execucao: null } : avaliarAcompanhamento({ config, dias: diasCore, inicio: inicioCore, concluido: coreConcluido, vendas: coreResultados?.vendas ?? null, tps: coreResultados?.novosTPs, core: true, hoje }) };
    const missao = c.onboarding ? { inicio: inicioMissao, fim: inicioMissao ? somarDias(inicioMissao, config.diasMissao - 1) : null, dia: inicioMissao ? Math.max(0, diaPercurso(inicioMissao, hoje)) : null, vendas: vendasOnboarding,
      atualizadoEm: c.conta.atualizado_em?.toISOString() ?? null, concluida: missaoConcluida, grupoConcluido: vendasOnboarding !== null && vendasOnboarding >= 15000, reportado: totaisDeclarados(diasMissao),
      acompanhamento: avaliarAcompanhamento({ config, dias: diasMissao, inicio: inicioMissao, duracao: config.diasMissao, concluido: missaoConcluida, vendas: vendasOnboarding, core: false, hoje }) } : null;
    const automaticas = new Map<string, string>();
    if (c.onboarding) {
      const passos = await q.query<{ chave: string; valor: unknown }>("select chave, valor from dashboard_config where chave = any($1::text[])", [[`consultor:primeiros-passos:${tp}:v2`, `consultor:primeiros-passos:${tp}:v1`]]);
      const v2 = passos.rows.find(r => r.chave.endsWith(":v2")), feitos = v2 ? limparPrimeirosPassos(v2.valor) : migrarPrimeirosPassosAnteriores(passos.rows[0]?.valor);
      if (feitos.includes(1)) { automaticas.set("missao-app", "Primeiros passos · acessos e equipa"); automaticas.set("missao-notificacoes", "Primeiros passos · acessos e equipa"); }
      const anteriores = await q.query<{ valor: { pedido: { acao: string; tarefa?: string; concluido?: boolean } } }>("select valor from dashboard_config where starts_with(chave, $1) order by (valor->>'ordem')::bigint desc", [`dashboard2027:onboarding:${tp}:evento:`]);
      for (const [antiga, nova] of [["proposta", "missao-proposta"], ["follow-up", "missao-followup"]]) {
        const p = anteriores.rows.find(r => r.valor.pedido.acao === "tarefa" && r.valor.pedido.tarefa === antiga)?.valor.pedido;
        if (p?.concluido) automaticas.set(nova!, "Tarefa prática já concluída no Onboarding");
      }
    }
    const tarefas = [ ...(c.onboarding ? tarefasDoPercurso(estado, "onboarding", inicioMissao, hoje) : []), ...tarefasDoPercurso(estado, "core", inicioCore, hoje) ]
      .map(t => ({ ...t, estado: t.estado || (automaticas.has(t.id) ? "done" : ""), origemAnterior: automaticas.get(t.id) ?? null }));
    const tarefaPermitida = new Set(tarefas.map(t => t.id));
    const eventos = c.onboarding ? c.eventos : c.eventos.filter(e => e.pedido.acao === "atividade" || (e.pedido.acao === "atribuir-tarefa" && e.pedido.tarefa.percurso === "core"));
    const visiveis = eventos.map(e => e.pedido.acao === "atividade" ? { ...e, pedido: { ...e.pedido, dias: e.pedido.dias.map(d => ({ ...d, tarefas: Object.fromEntries(Object.entries(d.tarefas).filter(([id]) => tarefaPermitida.has(id))) })) } } : e);
    await q.query("commit");
    q.release(); libertado = true;
    const semana = somarDias(hoje, -((new Date(`${hoje}T12:00:00Z`).getUTCDay() + 6) % 7));
    const legados = resumirCheckinsCore(coreProprios.filter(e => e.pedido.acao !== "registo" || !estado.dias.some(d => e.pedido.acao === "registo" && d.dia === e.pedido.ponto.dia)));
    return { conta: { email: tp, nome: c.conta.nome }, atorEmail: atorEmail(ator), papel: c.papel, permissoes: { onboarding: c.onboarding, gerir: c.gerir, admin: !!ator.admin }, hoje,
      configuracao: config, revisaoConfig: estado.revisaoConfig, pushConfigurado: ator.admin ? !!(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.CRON_SECRET) : null,
      entrada: c.onboarding ? estado.entrada : null, revisaoEntrada: c.onboarding ? estado.revisaoEntrada : 0,
      sugestao: c.onboarding ? sugestaoPercurso(estado.entrada, config.sugestaoAjustada) : null,
      mentor: config.mentor ?? c.conta.upline_email, missao, core, tarefas, ultimaAtualizacao: [...c.eventos].sort((a, b) => b.ordem - a.ordem).find(e => e.pedido.acao === "atividade")?.em ?? null,
      dias: estado.dias.map(d => ({ ...d, tarefas: Object.fromEntries(Object.entries(d.tarefas).filter(([id]) => tarefaPermitida.has(id))) })),
      notas: c.onboarding ? estado.notas : [], eventos: visiveis,
      legadoCore: { atividade: legados.atividade, ultimo: legados.ultimoCheckin?.em ?? null },
      resumoSemanal: { inicio: semana, fim: hoje, diasAtualizados: estado.dias.filter(d => d.dia >= semana && d.dia <= hoje).length, ...totaisDeclarados(estado.dias.filter(d => d.dia >= semana && d.dia <= hoje)), bloqueios: estado.dias.filter(d => d.dia >= semana && d.dia <= hoje && d.bloqueio).length },
      ...(comFormacoes ? await listarFormacoesIndividual(tp) : { formacoes: [] as FormacaoIndividual[], fontesIndisponiveis: [] as string[] }),
    };
  } catch (e) { if (!libertado) await q.query("rollback").catch(() => {}); throw e; } finally { if (!libertado) q.release(); }
}
export type DadosIndividual = Awaited<ReturnType<typeof consultarIndividual>>;
export async function listarGestaoIndividual(ator: AtorOnboarding, tp = demo) {
  try {
    const ficha = await consultarIndividual(ator, false, tp);
    if (ficha.papel === "tp") return { participantes: [] as DadosIndividual[], hoje: dataLisboa() };
    return { participantes: [ficha], hoje: dataLisboa() };
  } catch (e) { if (e instanceof ErroIndividual && e.status === 403) return { participantes: [] as DadosIndividual[], hoje: dataLisboa() }; throw e; }
}
export async function responderIndividual(request: Request, admin = false) {
  const { origemPedidoValida } = await import("./http-piloto"), headers = { "Cache-Control": "private, no-store" };
  if (!origemPedidoValida(request)) return Response.json({ erro: "Pedido inválido." }, { status: 403, headers });
  const c = await request.json().catch(() => null), email = typeof c?.email === "string" ? c.email.trim().toLowerCase() : "";
  const tp = tpDoPedido(c?.tpEmail, email, admin);
  if ((!admin && (!email.includes("@") || email.length > 254)) || !tp) return Response.json({ erro: "Este acompanhamento não está disponível para esta conta." }, { status: 403, headers });
  const ator: AtorOnboarding = admin ? { admin: true } : { email };
  try {
    if (c?.acao === "listar") return Response.json(await listarGestaoIndividual(ator, tp), { headers });
    if (c?.acao !== "consultar") await guardarIndividual(ator, c, tp);
    return Response.json(await consultarIndividual(ator, true, tp), { headers });
  } catch (e) { return Response.json({ erro: e instanceof ErroIndividual ? e.message : "Não foi possível atualizar o acompanhamento. Os dados guardados mantêm-se; tenta novamente." }, { status: e instanceof ErroIndividual ? e.status : 503, headers }); }
}
