import type { PoolClient } from "pg";
import { db } from "./db";
import { EMAIL_PAINEL_DEMONSTRACAO } from "./demo";
import { temDashboard2027 } from "./dashboard-tp-2027";
import { diaEmPortugal } from "./calendario-consultor";
import { buscarQuestionario, QUESTIONARIOS } from "./questionarios-lista";
import { lerVotoBeARock } from "./be-a-rock-servidor";
import { lerVotoCruzeiroTropaElite } from "./cruzeiro-tropa-elite-servidor";
import { lerRespostaMindsetFevereiro } from "./questionario-mindset-fevereiro-servidor";
import { BE_A_ROCK } from "./be-a-rock";
import { CRUZEIRO_TROPA_ELITE } from "./cruzeiro-tropa-elite";
import { QUESTIONARIO_MINDSET_FEVEREIRO } from "./questionario-mindset-fevereiro";
import { avisoSondagemCruzeiro, eventoTerminou } from "./sondagens-eventos";
import { enviarPushComResultado, type ResultadoPush } from "./push";
import { ErroAcaoObrigatoria, ordenarAcoes, situacaoAcao, validarDadosAcao, validarIdAcao, type AcaoObrigatoria, type AcaoPendente, type ConclusaoAcao, type DadosAcaoObrigatoria, type EstadoAcaoAdmin, type FonteAcao, type OpcaoFonteAcao } from "./acoes-obrigatorias";

const PREFIXO = "dashboard2027:acoes:acao:";
const chaveAcao = (id: string) => PREFIXO + id;
const chaveConclusao = (a: AcaoObrigatoria, email: string) => `dashboard2027:acoes:conclusao:${a.id}:v${a.versao}:${email}`;
const chaveLembrete = (a: AcaoObrigatoria) => `dashboard2027:acoes:lembrete:${a.id}:v${a.versao}`;
const QUERY_SESSAO = `select w.id, w.titulo, w.sessao_externa_em, w.duracao_minutos,
  exists(select 1 from registrations r where r.webinar_id = w.id and r.email = $2
    and r.cancelada_em is null and r.link_pessoal is not null) as inscrito
  from webinars w where w.id::text = $1 and w.cancelada_em is null
    and w.tipo in ('formacao', 'sincronizado') and not w.publico_para_leads
    and (w.destinatarios_emails is null or $2 = any(w.destinatarios_emails))`;

async function transacao<T>(fn: (q: PoolClient) => Promise<T>): Promise<T> {
  const q = await db().connect();
  try { await q.query("begin"); await q.query("select pg_advisory_xact_lock(hashtext('dashboard2027:acoes'))"); const result = await fn(q); await q.query("commit"); return result; }
  catch (erro) { await q.query("rollback").catch(() => {}); throw erro; } finally { q.release(); }
}
async function ler<T>(chave: string, q: Pick<PoolClient, "query"> = db()): Promise<T | null> {
  const { rows } = await q.query<{ valor: T }>("select valor from dashboard_config where chave = $1", [chave]);
  return rows[0]?.valor ?? null;
}
async function gravar(chave: string, valor: unknown, q: Pick<PoolClient, "query"> = db()) {
  await q.query(`insert into dashboard_config (chave, valor, atualizado_em) values ($1, $2::jsonb, now())
    on conflict (chave) do update set valor = excluded.valor, atualizado_em = now()`, [chave, JSON.stringify(valor)]);
}
async function acoes(): Promise<AcaoObrigatoria[]> {
  const { rows } = await db().query<{ valor: AcaoObrigatoria }>("select valor from dashboard_config where starts_with(chave, $1)", [PREFIXO]);
  return ordenarAcoes(rows.map(r => r.valor));
}
export async function resolverFonteAcao(a: DadosAcaoObrigatoria, agora = new Date(), email = EMAIL_PAINEL_DEMONSTRACAO): Promise<FonteAcao> {
  if (a.tipo === "externa") return { disponivel: true, concluida: false, url: a.link };
  if (a.tipo === "leitura") {
    if (!a.referencia) return { disponivel: true, concluida: false };
    const { rows } = await db().query<{ texto: string; link: string }>("select texto, link from comunicados where id::text = $1 and visivel", [a.referencia]);
    return rows[0] ? { disponivel: true, concluida: false, texto: rows[0].texto, ...(rows[0].link ? { url: rows[0].link } : {}) } : { disponivel: false, concluida: false, motivo: "Comunicado retirado ou não publicado." };
  }
  if (a.tipo === "questionario") {
    const q = buscarQuestionario(a.referencia);
    if (!q) return { disponivel: false, concluida: false, motivo: "Questionário inexistente." };
    const { rows } = await db().query<{ aberto: boolean }>("select aberto from questionarios_estado where slug = $1", [a.referencia]);
    // As respostas são anónimas; só a participação confirma que a conta já respondeu.
    const respondeu = email !== EMAIL_PAINEL_DEMONSTRACAO && !!(await db().query("select 1 from questionario_participacoes where slug = $1 and email = $2", [a.referencia, email])).rows.length;
    return { disponivel: rows[0]?.aberto === true, concluida: respondeu, url: `/consultor/questionario/${encodeURIComponent(q.slug)}?origem=nova-area`, motivo: rows[0]?.aberto ? undefined : "Questionário encerrado." };
  }
  if (a.tipo === "sondagem") {
    const url = "/consultor/nova-area?seccao=eventos-presenciais";
    if (a.referencia === "be-a-rock") return { disponivel: !eventoTerminou(BE_A_ROCK.fim, agora), concluida: !!(await lerVotoBeARock(email)), url };
    if (a.referencia === "cruzeiro") {
      const voto = await lerVotoCruzeiroTropaElite(email);
      return { disponivel: !eventoTerminou(CRUZEIRO_TROPA_ELITE.fim, agora), concluida: !!voto && !avisoSondagemCruzeiro(voto, agora), url };
    }
    if (a.referencia === "mindset-fevereiro") return { disponivel: !eventoTerminou(QUESTIONARIO_MINDSET_FEVEREIRO.data, agora), concluida: !!(await lerRespostaMindsetFevereiro(email)), url };
    return { disponivel: false, concluida: false, motivo: "Sondagem inexistente." };
  }
  const { rows } = await db().query<{ id: string; titulo: string; sessao_externa_em: Date; duracao_minutos: number | null; inscrito: boolean }>(QUERY_SESSAO, [a.referencia, email]);
  const w = rows[0];
  if (!w || !w.sessao_externa_em) return { disponivel: false, concluida: false, motivo: "Formação cancelada ou sem acesso para esta conta." };
  const fim = new Date(w.sessao_externa_em.getTime() + Math.max(w.duracao_minutos ?? 0, 0) * 60000);
  return { disponivel: fim.getTime() >= agora.getTime(), concluida: w.inscrito,
    formacao: { id: w.id, titulo: w.titulo, comecaEm: w.sessao_externa_em.toISOString(), terminaEm: w.duracao_minutos ? fim.toISOString() : null, local: "Online", inscrito: w.inscrito },
    motivo: fim.getTime() < agora.getTime() ? "Formação já realizada." : undefined };
}

function dadosDaAcao(a: AcaoObrigatoria): DadosAcaoObrigatoria {
  const { id: _id, versao: _v, revisao: _r, criadoEm: _c, atualizadoEm: _at, historico: _h, ...dados } = a;
  return dados;
}
async function concluir(q: PoolClient, a: AcaoObrigatoria, origem: ConclusaoAcao["origem"], resposta?: ConclusaoAcao["resposta"], em = new Date().toISOString(), email = EMAIL_PAINEL_DEMONSTRACAO): Promise<ConclusaoAcao> {
  const chave = chaveConclusao(a, email);
  const existente = await ler<ConclusaoAcao>(chave, q);
  if (existente) return existente;
  const valor: ConclusaoAcao = { id: a.id, versao: a.versao, email, concluidoEm: em, origem, ...(resposta ? { resposta } : {}) };
  await gravar(chave, valor, q); return valor;
}
export async function guardarAcaoObrigatoria(entrada: unknown): Promise<AcaoObrigatoria> {
  if (!entrada || typeof entrada !== "object") throw new ErroAcaoObrigatoria("Dados inválidos.");
  const v = entrada as Record<string, unknown>, id = validarIdAcao(v.id), dados = validarDadosAcao(v.dados);
  if (v.destinatarios !== undefined) throw new ErroAcaoObrigatoria("Este piloto só aceita a conta de teste.");
  const fonte = await resolverFonteAcao(dados);
  if (dados.ativa && !fonte.disponivel) throw new ErroAcaoObrigatoria(fonte.motivo ?? "O conteúdo já não está disponível.");
  return transacao(async q => {
    const anterior = await ler<AcaoObrigatoria>(chaveAcao(id), q);
    if (anterior && v.revisao === 0 && anterior.revisao === 1 && Object.entries(dados).every(([campo, valor]) => (dadosDaAcao(anterior) as unknown as Record<string, unknown>)[campo] === valor)) return anterior;
    if (anterior && v.revisao !== anterior.revisao) throw new ErroAcaoObrigatoria("Esta ação mudou noutra janela. Atualiza antes de guardar.", 409);
    if (!anterior && v.revisao !== 0) throw new ErroAcaoObrigatoria("A ação já não existe.", 404);
    const mudouConteudo = anterior && (anterior.tipo !== dados.tipo || anterior.referencia !== dados.referencia || anterior.link !== dados.link || anterior.formacaoOpcional !== dados.formacaoOpcional
      || (dados.tipo === "leitura" && (anterior.titulo !== dados.titulo || anterior.descricao !== dados.descricao)) || (anterior.cancelada && dados.ativa));
    const agora = new Date().toISOString(), versao = anterior ? anterior.versao + (v.novaVersao === true || mudouConteudo ? 1 : 0) : 1, revisao = (anterior?.revisao ?? 0) + 1;
    const acao: AcaoObrigatoria = { ...dados, id, versao, revisao, criadoEm: anterior?.criadoEm ?? agora, atualizadoEm: agora,
      historico: [...(anterior?.historico ?? []), { em: agora, autor: "admin", versao, revisao, dados }] };
    await gravar(chaveAcao(id), acao, q); return acao;
  });
}
export async function obterAcoesObrigatoriasAdmin(comHistorico = false, email = EMAIL_PAINEL_DEMONSTRACAO): Promise<EstadoAcaoAdmin[]> {
  const hoje = diaEmPortugal();
  return Promise.all((await acoes()).map(async acao => {
    const fonte = await resolverFonteAcao(acao, new Date(), email);
    let conclusao = await ler<ConclusaoAcao>(chaveConclusao(acao, email));
    if (!conclusao && acao.versao === 1 && fonte.concluida && situacaoAcao(acao, hoje, fonte.disponivel) === "ativa") {
      conclusao = await transacao(async q => {
        const atual = await ler<AcaoObrigatoria>(chaveAcao(acao.id), q);
        if (!atual || atual.versao !== acao.versao || situacaoAcao(atual, diaEmPortugal()) !== "ativa") return null;
        return concluir(q, atual, "fonte", atual.tipo === "formacao" ? "participar" : undefined, fonte.concluidaEm, email);
      });
    }
    const lembrete = await ler<{ em: string }>(chaveLembrete(acao));
    const historicoConclusoes = comHistorico ? (await db().query<{ valor: ConclusaoAcao }>("select valor from dashboard_config where starts_with(chave, $1)", [`dashboard2027:acoes:conclusao:${acao.id}:`])).rows.map(r => r.valor) : undefined;
    return { acao, situacao: situacaoAcao(acao, hoje, fonte.disponivel), fonte, conclusao, historicoConclusoes, lembreteEm: lembrete?.em };
  }));
}
async function confirmarConta(email: string) {
  if (!temDashboard2027(email) || (email !== EMAIL_PAINEL_DEMONSTRACAO && !(await db().query("select email from equipa_afiliados where email = $1", [email])).rows.length)) throw new ErroAcaoObrigatoria("Acesso reservado à equipa.", 403);
}
export async function obterAcoesPendentes(email: string): Promise<AcaoPendente[]> {
  await confirmarConta(email);
  return (await obterAcoesObrigatoriasAdmin(false, email)).filter(r => r.situacao === "ativa" && !r.conclusao).map(({ acao, fonte }) => ({ ...dadosDaAcao(acao), id: acao.id, versao: acao.versao, fonte }));
}
export async function confirmarAcaoObrigatoria(email: string, entrada: Record<string, unknown>): Promise<void> {
  await confirmarConta(email);
  const id = validarIdAcao(entrada.id);
  await transacao(async q => {
    const a = await ler<AcaoObrigatoria>(chaveAcao(id), q);
    if (!a || a.versao !== entrada.versao) throw new ErroAcaoObrigatoria("Esta ação foi atualizada. Volta a consultar as pendências.", 409);
    const fonte = await resolverFonteAcao(a, new Date(), email);
    if (situacaoAcao(a, diaEmPortugal(), fonte.disponivel) !== "ativa") throw new ErroAcaoObrigatoria("Esta ação já não está pendente. Atualiza a lista.", 409);
    if (await ler<ConclusaoAcao>(chaveConclusao(a, email), q)) return;
    if (a.tipo === "leitura") {
      if (entrada.confirmado !== true) throw new ErroAcaoObrigatoria("Confirma que leste e tomaste conhecimento.");
      await concluir(q, a, "leitura", undefined, undefined, email);
    } else if (a.tipo === "externa") {
      if (entrada.confirmado !== true) throw new ErroAcaoObrigatoria("Confirma explicitamente que já respondeste ao formulário externo.");
      await concluir(q, a, "autodeclaracao", undefined, undefined, email);
    } else if (a.tipo === "formacao" && a.formacaoOpcional && entrada.resposta === "indisponivel") {
      await concluir(q, a, "decisao", "indisponivel", undefined, email);
    } else {
      if (!fonte.concluida) throw new ErroAcaoObrigatoria(a.tipo === "formacao" ? "A inscrição ainda não está confirmada. Tenta novamente." : "A resposta ainda não está registada. Conclui o formulário primeiro.", 409);
      await concluir(q, a, "fonte", a.tipo === "formacao" ? "participar" : undefined, fonte.concluidaEm, email);
    }
  });
}

/** Só confirma a conclusão do ensaio; nunca guarda ou associa as respostas anónimas. */
export async function registarQuestionarioDeTeste(slug: string, id: unknown, versao: unknown): Promise<void> {
  const acaoId = validarIdAcao(id);
  await transacao(async q => {
    const a = await ler<AcaoObrigatoria>(chaveAcao(acaoId), q);
    if (!a || a.versao !== versao || a.tipo !== "questionario" || a.referencia !== slug) throw new ErroAcaoObrigatoria("A ação foi atualizada. Volta à tua área para continuar.", 409);
    const fonte = await resolverFonteAcao(a);
    if (situacaoAcao(a, diaEmPortugal(), fonte.disponivel) !== "ativa") throw new ErroAcaoObrigatoria("Este pedido já encerrou. Volta à tua área.", 409);
    await concluir(q, a, "fonte");
  });
}

export async function listarFontesAcoes(): Promise<OpcaoFonteAcao[]> {
  const [comunicados, questionarios, formacoes] = await Promise.all([
    db().query<{ id: string; titulo: string }>("select id, titulo from comunicados where visivel order by criado_em desc"),
    db().query<{ slug: string }>("select slug from questionarios_estado where aberto"),
    db().query<{ id: string; titulo: string }>(`select id, titulo from webinars where cancelada_em is null and tipo in ('formacao', 'sincronizado')
      and not publico_para_leads and sessao_externa_em >= now()
      and (destinatarios_emails is null or $1 = any(destinatarios_emails)) order by sessao_externa_em`, [EMAIL_PAINEL_DEMONSTRACAO]),
  ]);
  return [
    { tipo: "leitura", referencia: "", titulo: "Mensagem escrita nesta ação" },
    ...comunicados.rows.map(c => ({ tipo: "leitura" as const, referencia: String(c.id), titulo: c.titulo })),
    ...questionarios.rows.flatMap(r => { const q = QUESTIONARIOS.find(q => q.slug === r.slug); return q ? [{ tipo: "questionario" as const, referencia: q.slug, titulo: q.titulo }] : []; }),
    ...formacoes.rows.map(f => ({ tipo: "formacao" as const, referencia: f.id, titulo: f.titulo })),
    ...[{ referencia: "be-a-rock", titulo: BE_A_ROCK.titulo, fim: BE_A_ROCK.fim }, { referencia: "cruzeiro", titulo: CRUZEIRO_TROPA_ELITE.titulo, fim: CRUZEIRO_TROPA_ELITE.fim }, { referencia: "mindset-fevereiro", titulo: QUESTIONARIO_MINDSET_FEVEREIRO.titulo, fim: QUESTIONARIO_MINDSET_FEVEREIRO.data }]
      .filter(s => !eventoTerminou(s.fim, new Date())).map(s => ({ tipo: "sondagem" as const, referencia: s.referencia, titulo: s.titulo })),
  ];
}

export async function lembrarAcaoObrigatoria(id: unknown, versao: unknown, enviar = enviarPushComResultado): Promise<ResultadoPush> {
  const acaoId = validarIdAcao(id);
  return transacao(async q => {
    const a = await ler<AcaoObrigatoria>(chaveAcao(acaoId), q);
    if (!a || a.versao !== versao) throw new ErroAcaoObrigatoria("Atualiza esta ação antes de enviar o lembrete.", 409);
    const fonte = await resolverFonteAcao(a);
    if (situacaoAcao(a, diaEmPortugal(), fonte.disponivel) !== "ativa" || (a.versao === 1 && fonte.concluida) || await ler(chaveConclusao(a, EMAIL_PAINEL_DEMONSTRACAO), q)) throw new ErroAcaoObrigatoria("Só podes lembrar uma ação ativa e ainda pendente.", 409);
    const anterior = await ler<{ em: string }>(chaveLembrete(a), q);
    if (anterior && Date.now() - Date.parse(anterior.em) < 60000) throw new ErroAcaoObrigatoria("Aguarda um minuto antes de repetir este lembrete.", 429);
    const resultado = await enviar(EMAIL_PAINEL_DEMONSTRACAO, { titulo: "Tens uma ação pendente", corpo: a.titulo, url: "/consultor/nova-area", tag: `acao-${a.id}-v${a.versao}` });
    await gravar(chaveLembrete(a), { em: new Date().toISOString(), ...resultado }, q); return resultado;
  });
}
