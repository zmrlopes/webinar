import { ACOES_GUIOES, partilhaGuioes, resumoAcompanhamento } from "./guioes-reunioes";
import { contaInicialDemo, SQL_DEMO_NOVO_TP, type SimulacaoNovoTP } from "./demo-novo-tp";
import type { PoolClient } from "pg";
import { isDeepStrictEqual } from "node:util";
import { db } from "./db";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "./demo";
import { dashboard2027ParaTodos, temDashboard2027 } from "./dashboard-tp-2027";
import { dataLisboa, somarDias } from "./core-rank";
import { origemPedidoValida } from "./http-piloto";
import { consultarIndividual, listarFormacoesIndividual, prefixoIndividual } from "./percursos-individuais-servidor";
import { ErroIndividual, estadoIndividual, type EventoIndividual } from "./percursos-individuais";
import { comporProgressoMentor } from "./mentor-checklist";
import { limparPrimeirosPassos, migrarPrimeirosPassosAnteriores } from "./primeiros-passos";
import { aplicarPedidoIntegracao, ErroIntegracao, estadoInicialIntegracao, MODELO_INTEGRACAO, resumoIntegracao, sincronizarJornada, sincronizarTarefasIntegracao, validarPedidoIntegracao, type AutorIntegracao, type EstadoIntegracao, type EventoIntegracao } from "./integracao-tp";
import type { AtorOnboarding } from "./onboarding-tp-servidor";
import { TITULO_WELCOME_ABOARD } from "./webinars";
import { ACOES_ORIENTADAS, acoesIntervencao, ErroOrientacao, orientacaoDoEstado, proximasAcoesIntegracao } from "./integracao-orientada";
import { verificarConflitoAgenda } from "./integracao-agenda-servidor";
import { jornadaMissao } from "./jornada-15k";
import { faturacaoOnboarding } from "./onboarding-tp";

type Q = Pick<PoolClient, "query">;
const prefixo = (tp: string) => `dashboard2027:integracao:${tp}:`;
const chave = (tp: string) => prefixo(tp) + "estado:v1";
const emailAtor = (ator: AtorOnboarding) => ator.admin ? "admin" : ator.email.trim().toLowerCase();
interface ContaIntegracao { simulacao?: SimulacaoNovoTP; email: string; nome: string; upline_email: string | null; data_registo: string | null; estado: string; atualizado_em: Date | string | null; vendas: string | number | null; nome_ator: string | null }
async function configPercurso(q: Q, tp: string) {
  const eventos = await q.query<{ valor: EventoIndividual }>("select valor from dashboard_config where starts_with(chave, $1) order by (valor->>'ordem')::bigint desc", [prefixoIndividual(tp) + "evento:"]);
  return estadoIndividual(eventos.rows.map(r => r.valor));
}
/** A própria ficha, a dos diretos/atribuídos atuais ou a administração. Antes da abertura, só a conta de teste. */
async function contexto(ator: AtorOnboarding, tp: string, q: Q, bloquear = false) {
  const email = emailAtor(ator);
  if (!ator.admin && !temDashboard2027(email) && tp !== demo) throw new ErroIntegracao("Este piloto está disponível apenas às contas autorizadas.", 403);
  const { rows } = await q.query<ContaIntegracao>(`select tp.email, tp.nome, tp.upline_email, to_char(tp.data_registo, 'YYYY-MM-DD') as data_registo,
    tp.estado, tp.atualizado_em, tp.vendas, ${SQL_DEMO_NOVO_TP} as simulacao, (select a.nome from equipa_afiliados a where a.email = $2) as nome_ator
    from equipa_afiliados tp where tp.email = $1 and ($3::boolean or exists(select 1 from equipa_afiliados a where a.email = $2))${bloquear ? " for share of tp" : ""}`, [tp, email, !!ator.admin]);
  const conta = rows[0] ? contaInicialDemo(tp, rows[0]).conta : null; if (!conta) throw new ErroIntegracao("Conta não encontrada ou acesso retirado.", 403);
  const estado = (await q.query<{ valor: EstadoIntegracao }>("select valor from dashboard_config where chave = $1", [chave(tp)])).rows[0]?.valor ?? estadoInicialIntegracao();
  const individual = temDashboard2027(tp) ? await configPercurso(q, tp) : null;
  const atribuido = (tp === demo ? individual?.configuracao.mentor : null) ?? estado.mentorAtribuido;
  const proprio = email === tp, gerir = !!ator.admin || (!proprio && (conta.upline_email === email || atribuido === email));
  if ((!proprio && !gerir) || (proprio && !temDashboard2027(email))) throw new ErroIntegracao("Não tens acesso a esta ficha. A relação atual é verificada no servidor.", 403);
  if (bloquear && !ator.admin) await q.query("select email from equipa_afiliados where email = $1 for share", [email]);
  const autor: AutorIntegracao = { email, nome: ator.admin ? "Administração" : conta.nome_ator ?? email, papel: ator.admin ? "admin" : proprio ? "tp" : "mentor" };
  const primeiroDireto = !contaInicialDemo(tp, conta).simulacao && estado.orientacao?.dependenciasAtivas ? !!(await q.query<{ tem: boolean }>("select exists(select 1 from equipa_afiliados where upline_email = $1 and email <> $1) as tem", [tp])).rows[0]?.tem : false;
  return { conta, estado, autor, gerir, mentor: atribuido ?? conta.upline_email, individual, primeiroDireto };
}
async function legado(q: Q, tp: string, mentor: string | null, ator: AtorOnboarding) {
  // As antigas marcas são privadas por mentor. Uma mudança não as expõe ao novo mentor.
  const email = emailAtor(ator), dono = ator.admin ? mentor : email === tp ? null : email;
  const chaves = [`consultor:primeiros-passos:${tp}:v2`, `consultor:primeiros-passos:${tp}:v1`, ...(dono ? [`consultor:mentor-checklist:${dono}:${tp}:v1`] : [])];
  const rows = (await q.query<{ chave: string; valor: unknown; atualizado_em: Date | string }>("select chave, valor, atualizado_em from dashboard_config where chave = any($1::text[])", [chaves])).rows;
  const v2 = rows.find(r => r.chave === chaves[0]), v1 = rows.find(r => r.chave === chaves[1]);
  const feitosTP = v2 ? limparPrimeirosPassos(v2.valor) : migrarPrimeirosPassosAnteriores(v1?.valor);
  const manual = rows.find(r => r.chave === chaves[2]);
  const presencas = (await q.query<{ sessao1: boolean; sessao2: boolean; simulacao?: SimulacaoNovoTP }>(`select (coalesce(tp.welcome_aboard_sessao1, false) or presencas.total >= 1) as sessao1,
    (coalesce(tp.welcome_aboard_sessao2, false) or presencas.total >= 2) as sessao2, ${SQL_DEMO_NOVO_TP} as simulacao from equipa_afiliados tp left join lateral (
      select count(distinct r.webinar_id) as total from registrations r join webinars w on w.id = r.webinar_id
      where r.email = tp.email and r.cancelada_em is null and r.presenca = 'attended' and w.tipo = 'sincronizado' and w.titulo = $2
    ) presencas on true where tp.email = $1`, [tp, TITULO_WELCOME_ABOARD])).rows[0];
  const novoTP = !!presencas && !!contaInicialDemo(tp, presencas).simulacao;
  const progresso = comporProgressoMentor(manual?.valor, feitosTP, !novoTP && presencas?.sessao1, !novoTP && presencas?.sessao2);
  return { ...progresso, progressoTP: { ...progresso.progressoTP, atualizadoEm: v2?.atualizado_em ? new Date(v2.atualizado_em).toISOString() : null }, atualizadoEm: manual?.atualizado_em ? new Date(manual.atualizado_em).toISOString() : null };
}
function historicoAnterior(conta: ContaIntegracao, estado: EstadoIntegracao, antigo: { feitos: string[] }) {
  return !estado.inicio && !estado.guioes15k && (antigo.feitos.length > 0 || !!conta.data_registo && conta.data_registo < somarDias(dataLisboa(), -60));
}
export async function consultarIntegracao(ator: AtorOnboarding, tp: string, comPercursos = true) {
  const q = await db().connect();
  let libertado = false;
  try {
    await q.query("begin isolation level repeatable read");
    const c = await contexto(ator, tp, q), antigo = await legado(q, tp, c.mentor, ator);
    const eventos = (await q.query<{ valor: EventoIntegracao }>("select valor from dashboard_config where starts_with(chave, $1) order by (valor->'pedido'->>'revisao')::bigint desc", [prefixo(tp) + "evento:"])).rows.map(r => r.valor);
    const historico = historicoAnterior(c.conta, c.estado, antigo), hoje = dataLisboa();
    const estado = sincronizarTarefasIntegracao(c.estado, antigo);
    const responsavel = !!ator.admin || emailAtor(ator) === tp || emailAtor(ator) === c.mentor;
    const orientacao = orientacaoDoEstado(estado);
    const opcao = orientacao.escolha?.opcao ?? (c.individual?.entrada?.construirEquipa ? "ambos" : "vendas");
    const vendas = faturacaoOnboarding(c.conta.vendas), jornada = jornadaMissao(estado, vendas), acompanhamento = resumoAcompanhamento(estado, vendas, historico);
    // Checklist, observações e rascunhos das reuniões são só do mentor responsável e da administração.
    const guioesAutorizados = responsavel && c.autor.papel !== "tp";
    if (!responsavel) delete estado.guioes15k; else if (!guioesAutorizados && estado.guioes15k) estado.guioes15k = partilhaGuioes(estado.guioes15k);
    if (!responsavel) delete estado.orientacao;
    else if (estado.orientacao) estado.orientacao.guioes = Object.fromEntries(Object.entries(orientacao.guioes).flatMap(([id, g]) => {
      if (ator.admin || g.autor === emailAtor(ator)) return [[id, g]];
      return g.concluidoEm ? [[id, { ...g, preparacao: "", blocos: {}, checks: [] }]] : [];
    }));
    estado.notas = estado.notas.filter(n => !n.privada || !!ator.admin || n.autor === emailAtor(ator));
    const visiveis = eventos.filter(e => (!ACOES_ORIENTADAS.includes(e.pedido.acao) || responsavel) && (!ACOES_GUIOES.includes(e.pedido.acao) || guioesAutorizados && ["reuniao-concluir", "reuniao-reabrir"].includes(e.pedido.acao)) && (!e.privada || !!ator.admin || e.autor.email === emailAtor(ator)));
    await q.query("commit");
    q.release(); libertado = true;
    const percursos = temDashboard2027(tp) && comPercursos ? await consultarIndividual(ator, true, tp) : null;
    const acoes = acoesIntervencao(estado, hoje, { questionarioRevisao: c.individual?.revisaoEntrada, primeiroTP: c.primeiroDireto ? "primeiro-direto" : null, missaoConcluida: percursos?.missao?.concluida });
    return { conta: { email: tp, nome: c.conta.nome, dataRegisto: c.conta.data_registo }, papel: c.autor.papel, mentor: c.mentor, hoje, estado, jornada, guioesAutorizados, acompanhamento: guioesAutorizados ? acompanhamento : null, proximaReuniao: responsavel ? acompanhamento.proximaReuniao : null, resumo: resumoIntegracao(estado, hoje, historico), historicoAnterior: historico,
      legado: antigo, eventos: visiveis, orientacaoAutorizada: responsavel, opcaoPlano: responsavel ? opcao : undefined, proximasAcoes: responsavel ? proximasAcoesIntegracao(estado, c.autor.papel, opcao) : [],
      acoesIntervencao: responsavel && c.autor.papel !== "tp" ? acoes : [], entradaPlano: responsavel ? c.individual?.entrada ?? null : null,
      acessoOnboardingAnterior: !!ator.admin || emailAtor(ator) === tp || emailAtor(ator) === c.conta.upline_email,
      percursos };
  } catch (e) { if (!libertado) await q.query("rollback").catch(() => {}); throw e; } finally { if (!libertado) q.release(); }
}
export type DadosFichaIntegracao = Awaited<ReturnType<typeof consultarIntegracao>>;
export async function guardarIntegracao(ator: AtorOnboarding, tp: string, valor: unknown) {
  const pedido = validarPedidoIntegracao(valor), q = await db().connect();
  try {
    await q.query("begin");
    // Também serializa a alteração da configuração que atribui o mentor no percurso existente.
    if (temDashboard2027(tp)) await q.query("select pg_advisory_xact_lock(hashtext($1))", [prefixoIndividual(tp)]);
    await q.query("select pg_advisory_xact_lock(hashtext($1))", [prefixo(tp)]);
    const c = await contexto(ator, tp, q, true);
    if ([...ACOES_ORIENTADAS, ...ACOES_GUIOES].includes(pedido.acao) && !ator.admin && c.autor.papel !== "tp" && emailAtor(ator) !== c.mentor) throw new ErroIntegracao("Só o mentor responsável atual atua neste plano partilhado.", 403);
    if (pedido.acao === "tarefa" && /^(social-|lideranca-|guiao:)/.test(String(pedido.dados.id)) && !ator.admin && c.autor.papel === "mentor" && emailAtor(ator) !== c.mentor) throw new ErroIntegracao("Só o mentor responsável atual revê estas ações.", 403);
    if (c.estado.inicio) c.estado = sincronizarTarefasIntegracao(c.estado, await legado(q, tp, c.mentor, ator));
    const anterior = (await q.query<{ valor: EventoIntegracao }>("select valor from dashboard_config where chave = $1", [prefixo(tp) + "evento:" + pedido.idPedido])).rows[0]?.valor;
    if (anterior) {
      if (anterior.autor.email !== c.autor.email || !isDeepStrictEqual(anterior.pedido, pedido)) throw new ErroIntegracao("Este identificador já foi usado noutro pedido.", 409);
      await q.query("commit"); return;
    }
    if (pedido.acao === "reuniao" && c.estado.orientacao?.dependenciasAtivas) throw new ErroIntegracao("Usa a agenda bilateral para marcar e o guião para encerrar esta reunião. O histórico anterior mantém-se.", 409);
    if (pedido.acao === "iniciar") {
      if (c.conta.data_registo && typeof pedido.dados.inicio === "string" && pedido.dados.inicio < c.conta.data_registo) throw new ErroIntegracao("O início não pode ser anterior à entrada do TP na equipa.");
      const antigo = await legado(q, tp, c.mentor, ator);
      if (historicoAnterior(c.conta, c.estado, antigo) && (pedido.dados.historico !== true || typeof pedido.dados.motivo !== "string" || !pedido.dados.motivo.trim())) throw new ErroIntegracao("O acompanhamento anterior está preservado no Histórico. Indica data e motivo para o reativar no novo modelo.");
    }
    if (pedido.acao === "configurar") {
      if (tp === demo && pedido.dados.mentor !== c.estado.mentorAtribuido) throw new ErroIntegracao("A atribuição desta conta é gerida na configuração existente da Missão, em Atividade.");
      if (pedido.dados.mentor) {
        if (pedido.dados.mentor === tp || !(await q.query("select email from equipa_afiliados where email = $1 for share", [pedido.dados.mentor])).rows.length) throw new ErroIntegracao("Escolhe um mentor existente na equipa, diferente do TP.");
      }
    }
    // Formação associada é uma referência às fontes existentes; nunca inventa uma inscrição.
    if (pedido.dados.formacaoId && (typeof pedido.dados.formacaoId !== "string" || !/^(aula|evento):/.test(pedido.dados.formacaoId))) throw new ErroIntegracao("Escolhe uma formação do catálogo atual.");
    if (pedido.dados.formacaoId) {
      if (!temDashboard2027(tp)) throw new ErroIntegracao("A associação de formações está disponível para o participante de teste com fontes confirmadas.");
      const catalogo = await listarFormacoesIndividual(tp);
      if (!catalogo.formacoes.some(f => f.id === pedido.dados.formacaoId)) throw new ErroIntegracao(catalogo.fontesIndisponiveis.length ? "Não foi possível verificar a formação. Tenta novamente." : "Esta formação já não está disponível.", catalogo.fontesIndisponiveis.length ? 503 : 400);
    }
    let primeiroTP: string | null = null;
    if (pedido.acao === "atribuir-duplicacao") {
      const vinculo = await q.query<{ email: string }>("select email from equipa_afiliados where email = $1 and upline_email = $2 for share", [pedido.dados.tp, tp]);
      primeiroTP = vinculo.rows[0]?.email ?? null;
    }
    let missaoConcluida = false;
    if (pedido.acao === "intervencao" && pedido.dados.id === "reconhecimento:missao") {
      const fonte = await q.query<{ vendas: string | number | null }>("select vendas from equipa_afiliados where email = $1 for share", [tp]);
      missaoConcluida = fonte.rows[0]?.vendas !== null && fonte.rows[0]?.vendas !== undefined && Number(fonte.rows[0].vendas) >= 15000;
    }
    const resultado = aplicarPedidoIntegracao(c.estado, pedido, c.autor, new Date(), { tp, mentor: c.mentor, primeiroTP, opcao: c.individual?.entrada?.construirEquipa ? "ambos" : "vendas",
      acoes: acoesIntervencao(c.estado, dataLisboa(), { questionarioRevisao: c.individual?.revisaoEntrada, primeiroTP: c.primeiroDireto ? "primeiro-direto" : null, missaoConcluida }) });
    if (pedido.acao === "agenda-confirmar") {
      if (!c.mentor || !(await q.query("select email from equipa_afiliados where email = $1 for share", [c.mentor])).rows.length) throw new ErroIntegracao("O mentor atribuído já não está disponível na equipa. Pede uma nova atribuição.", 409);
      await verificarConflitoAgenda(q, resultado.estado.orientacao!.agenda[String(pedido.dados.etapa)]!);
    }
    if (pedido.acao === "iniciar") {
      const antigo = await legado(q, tp, c.mentor, ator);
      for (const e of MODELO_INTEGRACAO) for (const t of e.tarefas) {
        if (!t.antigas.length || !t.antigas.every(id => antigo.feitos.includes(id))) continue;
        const tarefa = resultado.estado.tarefas.find(v => v.id === `${e.id}:${t.id}`)!;
        tarefa.estado = t.antigas.every(id => antigo.feitosMentor.includes(id)) ? "validada" : "reportada";
        tarefa.motivo = "Correspondência confirmada com o registo anterior; as etapas e competências continuam por validar.";
        tarefa.em = resultado.evento.em; tarefa.autor = "historico";
      }
    }
    await q.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb) on conflict (chave) do update set valor = excluded.valor, atualizado_em = now()", [chave(tp), JSON.stringify(resultado.estado)]);
    await q.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb)", [prefixo(tp) + "evento:" + pedido.idPedido, JSON.stringify(resultado.evento)]);
    await q.query("commit");
  } catch (e) { await q.query("rollback").catch(() => {}); throw e; } finally { q.release(); }
}
export async function listarIntegracoes(ator: AtorOnboarding) {
  const email = emailAtor(ator), piloto = !!ator.admin || temDashboard2027(email);
  // A lista não lê reuniões, questionários, atividade, notas ou histórico de todas as pessoas.
  const { rows } = await db().query<ContaIntegracao & { valor: EstadoIntegracao | null; legado: boolean }>(`select tp.email, tp.nome, tp.upline_email, to_char(tp.data_registo, 'YYYY-MM-DD') as data_registo, tp.estado, tp.atualizado_em, tp.vendas, ${SQL_DEMO_NOVO_TP} as simulacao,
      ficha.valor, exists(select 1 from dashboard_config anterior where anterior.chave = 'consultor:mentor-checklist:' || coalesce(tp.upline_email, '') || ':' || tp.email || ':v1') as legado
    from equipa_afiliados tp left join dashboard_config ficha on ficha.chave = $4 || tp.email || ':estado:v1'
    where ($1::boolean or exists(select 1 from equipa_afiliados a where a.email = $2))
      and ($1::boolean or ($3::boolean and tp.email <> $2 and (tp.upline_email = $2 or ficha.valor->>'mentorAtribuido' = $2)) or (tp.email = $5 and tp.email <> $2))
    order by tp.data_registo desc nulls last, lower(tp.nome), tp.email`, [!!ator.admin, email, piloto, "dashboard2027:integracao:", demo]);
  const membros = [];
  for (const linha of rows) {
    const conta = contaInicialDemo(linha.email, linha).conta;
    if (!ator.admin && email === demo && contaInicialDemo(demo, linha).simulacao) continue;
    // O mentor da conta de teste está na configuração do percurso; confirma-se à parte.
    if (!piloto || (!ator.admin && conta.email === demo)) {
      try { await contexto(ator, conta.email, db()); } catch (e) { if (e instanceof ErroIntegracao && e.status === 403) continue; throw e; }
      if (conta.email === email) continue;
    }
    const estado = sincronizarJornada(conta.valor ?? estadoInicialIntegracao()), historico = !estado.inicio && !estado.guioes15k && (conta.legado || !!conta.data_registo && conta.data_registo < somarDias(dataLisboa(), -60));
    const resumo = resumoIntegracao(estado, dataLisboa(), historico);
    const responsavelAtual = !!ator.admin || email === (estado.mentorAtribuido ?? conta.upline_email);
    membros.push({ acompanhamento: responsavelAtual ? resumoAcompanhamento(estado, faturacaoOnboarding(conta.vendas), historico) : null, email: conta.email, nome: conta.nome, dataRegisto: conta.data_registo, mentor: estado.mentorAtribuido ?? conta.upline_email,
      intervencoes: ator.admin || email === (estado.mentorAtribuido ?? conta.upline_email) ? acoesIntervencao(estado, dataLisboa(), { novo: !!conta.data_registo && conta.data_registo >= somarDias(dataLisboa(), -2) }) : [],
      atualizadoEm: estado.atualizadoEm, resumo, ativo: conta.estado === "ACTIVE", historico, missaoAtiva: false, coreAtivo: false, etapaMissao: jornadaMissao(estado, faturacaoOnboarding(conta.vendas)).atual?.titulo ?? "Missão 15K concluída",
      missaoValor: faturacaoOnboarding(conta.vendas), missaoAtualizadaEm: conta.atualizado_em ? new Date(conta.atualizado_em).toISOString() : null });
  }
  // A faturação própria vem da importação da equipa. Só o participante de teste tem também os percursos.
  const alvo = membros.find(m => m.email === demo);
  let percursosIndisponiveis = false;
  if (alvo) {
    try { const ficha = await consultarIndividual(ator, false); alvo.mentor = ficha.mentor; alvo.missaoAtiva = !!ficha.missao?.inicio && !ficha.missao.concluida; alvo.coreAtivo = !!ficha.core.inicio && !ficha.core.concluido; alvo.missaoValor = ficha.missao?.vendas ?? null; alvo.missaoAtualizadaEm = ficha.missao?.atualizadoEm ?? null;
      const estadoAlvo = sincronizarJornada(rows.find(r => r.email === demo)?.valor ?? estadoInicialIntegracao());
      alvo.acompanhamento = ator.admin || email === ficha.mentor ? resumoAcompanhamento(estadoAlvo, alvo.missaoValor, alvo.historico) : null;
      alvo.intervencoes = ator.admin || email === ficha.mentor ? acoesIntervencao(estadoAlvo, dataLisboa(), { questionarioRevisao: ficha.revisaoEntrada, missaoConcluida: ficha.missao?.concluida }) : [];
    }
    catch (e) {
      if (e instanceof ErroIndividual && e.status === 403) membros.splice(membros.indexOf(alvo), 1);
      else percursosIndisponiveis = true;
    }
  }
  const outros = membros.filter(m => m.email !== demo);
  if (dashboard2027ParaTodos() && outros.length) {
    try {
      const { rows: percursos } = await db().query<{ tp: string; valor: { em: string; pedido: { acao: string; resultados?: { vendas: number; novosTPs: number | null } } } }>(`select split_part(chave, ':', 3) as tp, valor from dashboard_config
        where (starts_with(chave, 'dashboard2027:individual:') or starts_with(chave, 'dashboard2027:core-rank:')) and split_part(chave, ':', 4) = 'evento'
          and split_part(chave, ':', 3) = any($1::text[]) and valor->'pedido'->>'acao' in ('iniciar-missao', 'iniciar', 'resultados') order by (valor->>'ordem')::bigint desc`, [outros.map(m => m.email)]);
      for (const m of outros) {
        const dele = percursos.filter(p => p.tp === m.email).map(p => p.valor), core = dele.find(e => e.pedido.acao === "iniciar");
        const resultados = core && dele.find(e => e.pedido.acao === "resultados" && e.em >= core.em)?.pedido.resultados;
        m.missaoAtiva = dele.some(e => e.pedido.acao === "iniciar-missao") && !(m.missaoValor !== null && m.missaoValor >= 15000);
        m.coreAtivo = !!core && somarDias(dataLisboa(new Date(core.em)), 59) >= dataLisboa() && !(resultados && resultados.vendas >= 5000 && (resultados.novosTPs ?? 0) >= 2);
      }
    } catch { percursosIndisponiveis = true; }
  }
  return { ativo: piloto || membros.length > 0, membros, hoje: dataLisboa(), admin: !!ator.admin, percursosIndisponiveis };
}
export type DadosListaIntegracao = Awaited<ReturnType<typeof listarIntegracoes>>;
export async function resumirIntegracaoTP(ator: AtorOnboarding, tp: string) {
  const c = await contexto(ator, tp, db());
  const responsavel = !!ator.admin || emailAtor(ator) === tp || emailAtor(ator) === c.mentor;
  return { jornada: responsavel ? jornadaMissao(c.estado, faturacaoOnboarding(c.conta.vendas)) : null, iniciado: !!c.estado.inicio, alertas: c.estado.alertas, resumo: resumoIntegracao(sincronizarJornada(c.estado), dataLisboa()), atualizadoEm: c.estado.atualizadoEm,
    proximasAcoes: responsavel ? proximasAcoesIntegracao(c.estado, c.autor.papel, c.individual?.entrada?.construirEquipa ? "ambos" : "vendas") : [],
    opcaoPlano: responsavel ? c.estado.orientacao?.escolha?.opcao ?? (c.individual?.entrada?.construirEquipa ? "ambos" : "vendas") : undefined,
    escolhaDefinida: responsavel && !!(c.estado.orientacao?.escolha || c.individual?.entrada) };
}
export async function responderIntegracao(request: Request, admin = false) {
  const headers = { "Cache-Control": "private, no-store" };
  if (!origemPedidoValida(request)) return Response.json({ erro: "Pedido inválido." }, { status: 403, headers });
  const c = await request.json().catch(() => null), email = typeof c?.email === "string" ? c.email.trim().toLowerCase() : "";
  if (!admin && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)) return Response.json({ erro: "Conta inválida." }, { status: 403, headers });
  const ator: AtorOnboarding = admin ? { admin: true } : { email };
  try {
    if (c?.acao === "listar" || (c?.acao === "consultar" && !c.tpEmail)) return Response.json(await listarIntegracoes(ator), { headers });
    const tp = typeof c?.tpEmail === "string" ? c.tpEmail.trim().toLowerCase() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(tp) || tp.length > 254) throw new ErroIntegracao("Escolhe uma ficha válida.");
    if (c.acao === "resumo") return Response.json(await resumirIntegracaoTP(ator, tp), { headers });
    if (c.acao !== "consultar") await guardarIntegracao(ator, tp, c.pedido);
    return Response.json(await consultarIntegracao(ator, tp), { headers });
  } catch (e) {
    const conhecido = e instanceof ErroIntegracao || e instanceof ErroIndividual || e instanceof ErroOrientacao;
    return Response.json({ erro: conhecido ? e.message : "Não foi possível atualizar a ficha. Os dados guardados mantêm-se. Tenta novamente." }, { status: conhecido ? e.status : 503, headers });
  }
}
