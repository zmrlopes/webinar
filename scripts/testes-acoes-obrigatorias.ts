import "./_piloto";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db, fecharDb } from "../src/lib/db";
import { ErroAcaoObrigatoria, ordenarAcoes, situacaoAcao, validarDadosAcao, type DadosAcaoObrigatoria, type AcaoObrigatoria } from "../src/lib/acoes-obrigatorias";
import { confirmarAcaoObrigatoria, guardarAcaoObrigatoria, lembrarAcaoObrigatoria, obterAcoesPendentes, obterAcoesObrigatoriasAdmin } from "../src/lib/acoes-obrigatorias-servidor";
import { POST as consultor } from "../app/api/consultor/nova-area/acoes-obrigatorias/route";
import { POST as responderQuestionario } from "../app/api/consultor/questionario/route";
import { POST as admin } from "../app/api/admin/acoes-obrigatorias/route";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "../src/lib/demo";
import { QUESTIONARIOS } from "../src/lib/questionarios-lista";

const base: DadosAcaoObrigatoria = { tipo: "leitura", titulo: "Leitura de teste", descricao: "Mensagem de teste", referencia: "", link: "", inicio: "2020-01-01", fim: "2099-12-31", prioridade: 5, ativa: true, cancelada: false, formacaoOpcional: false, responsavel: "" };
assert.deepEqual(validarDadosAcao(base), base);
for (const extra of [{ prioridade: 0 }, { prioridade: 11 }, { inicio: "2027-02-30" }, { inicio: "2099-12-31", fim: "2027-01-01" }, { tipo: "__proto__" }, { tipo: "formacao", referencia: "" }, { tipo: "externa", link: "javascript:alert(1)" }, { tipo: "externa", link: "http://example.test" }, { tipo: "externa", link: "https://user:pass@example.test" }]) assert.throws(() => validarDadosAcao({ ...base, ...extra }), ErroAcaoObrigatoria);
assert.equal(situacaoAcao(base, "2026-12-23"), "ativa");
assert.equal(situacaoAcao({ ...base, fim: "2026-12-23" }, "2026-12-24"), "expirada");
assert.equal(situacaoAcao({ ...base, inicio: "2027-01-01" }, "2026-12-23"), "agendada");
assert.equal(situacaoAcao({ ...base, cancelada: true }, "2026-12-23"), "cancelada");
assert.equal(situacaoAcao(base, "2026-12-23", false), "indisponivel");
assert.deepEqual(ordenarAcoes([{ prioridade: 3, fim: "2027-01-01", criadoEm: "a", id: "a" }, { prioridade: 8, fim: "2027-02-01", criadoEm: "b", id: "b" }, { prioridade: 8, fim: "2027-01-01", criadoEm: "c", id: "c" }]).map(a => a.id), ["c", "b", "a"]);
const request = (body: unknown, origin?: string) => new Request("http://localhost/api", { method: "POST", headers: { "Content-Type": "application/json", ...(origin ? { origin } : {}) }, body: JSON.stringify(body) });
assert.equal((await consultor(request({ email: "apensarnaproxima@gmail.com", acao: "consultar" }))).status, 403);
assert.equal((await admin(request({ acao: "guardar" }, "https://example.test"))).status, 403);
console.log("OK: validação, prazos, prioridade, âmbito exclusivo do piloto e origem dos pedidos admin.");

{
  if (process.argv.includes("--db")) await import("./_env");
  process.env.DATABASE_URL ||= "postgres://test:test@localhost/test";
  const pool = db(), queryOriginal = pool.query, connectOriginal = pool.connect, fetchOriginal = globalThis.fetch;
  const memoria = new Map<string, unknown>();
  const planos: { sql: string; args: unknown[]; linhas: Record<string, unknown>[] }[] = [];
  let inscrito = false, cancelada = false;
  async function q(sql: string, args: unknown[] = []): Promise<{ rows: Record<string, any>[]; rowCount: number }> {
    let rows: Record<string, unknown>[] = [];
    if (/^(begin|commit|rollback)$/.test(sql) || sql.includes("pg_advisory_xact_lock")) return { rows: [], rowCount: 0 };
    if (sql.startsWith("create temp table") || sql.startsWith("insert into equipa_afiliados") || sql.startsWith("insert into questionarios_estado") || sql.startsWith("insert into webinars")) { /* Fixtures. */ }
    else if (sql.startsWith("insert into registrations")) inscrito = true;
    else if (sql.startsWith("update webinars")) cancelada = true;
    else if (sql.startsWith("insert into dashboard_config")) {
      if (!args.length) memoria.set("preservar:real", { naoAlterar: true });
      else memoria.set(String(args[0]), JSON.parse(String(args[1])));
    } else if (sql.startsWith("select valor from dashboard_config where starts_with")) rows = [...memoria].filter(([k]) => k.startsWith(String(args[0]))).map(([, valor]) => ({ valor: structuredClone(valor) }));
    else if (sql.startsWith("select valor from dashboard_config")) { const chave = args.length ? String(args[0]) : "preservar:real"; rows = memoria.has(chave) ? [{ valor: structuredClone(memoria.get(chave)) }] : []; }
    else if (sql.startsWith("select aberto from questionarios_estado")) rows = [{ aberto: true }];
    else if (sql.includes("from equipa_afiliados")) rows = [{ nome: "Demonstração" }];
    else if (sql.includes("from webinars w")) rows = args[0] === formacao && !cancelada ? [{ id: formacao, titulo: "Formação aberta", sessao_externa_em: new Date("2090-01-01T20:00:00Z"), duracao_minutos: 60, inscrito }] : [];
    else if (sql.startsWith("select count(*)")) rows = [{ n: String(sql.includes("from registrations") && inscrito ? 1 : 0) }];
    else throw Error("Consulta inesperada: " + sql.slice(0, 100));
    planos.push({ sql, args: structuredClone(args), linhas: structuredClone(rows) });
    return { rows, rowCount: rows.length };
  }
  let lembretes = 0;
  const formacao = "00000000-0000-4000-8000-000000000001", restrita = "00000000-0000-4000-8000-000000000002";
  const slug = QUESTIONARIOS[0]!.slug;
  async function criar(extra: Partial<DadosAcaoObrigatoria> = {}) { return guardarAcaoObrigatoria({ id: randomUUID(), revisao: 0, dados: { ...base, ...extra } }); }
  const conta = (a: AcaoObrigatoria, extra: Record<string, unknown> = {}) => confirmarAcaoObrigatoria(demo, { id: a.id, versao: a.versao, ...extra });
  const temPendente = async (a: AcaoObrigatoria) => (await obterAcoesPendentes(demo)).some(p => p.id === a.id);
  const total = async (tabela: string) => Number((await q(`select count(*) as n from ${tabela}`)).rows[0]!.n);
  try {
    for (const tabela of ["dashboard_config", "equipa_afiliados", "webinars", "registrations", "questionarios_estado", "questionario_respostas", "questionario_participacoes", "comunicados"]) {
      await q(`create temp table ${tabela} (like public.${tabela} including all)`);
    }
    await q("insert into equipa_afiliados (email,nome) values ($1,'Demonstração'),('outra@example.test','Outra conta')", [demo]);
    await q("insert into dashboard_config (chave,valor) values ('preservar:real','{\"naoAlterar\":true}')");
    await q("insert into questionarios_estado (slug,aberto) values ($1,true)", [slug]);
    await q(`insert into webinars (id,titulo,tipo,sessao_externa_em,duracao_minutos,publico_para_leads,destinatarios_emails)
      values ($1,'Formação aberta','formacao','2090-01-01T20:00:00Z',60,false,null),($2,'Formação restrita','formacao','2090-01-01T20:00:00Z',60,false,array['outra@example.test'])`, [formacao, restrita]);
    pool.query = q as unknown as typeof pool.query;
    pool.connect = (async () => ({ query: q, release: () => {} })) as unknown as typeof pool.connect;
    globalThis.fetch = (async () => { throw Error("Os testes não podem enviar emails, push ou pedidos externos"); }) as typeof fetch;

    const leitura = await criar();
    assert(await temPendente(leitura));
    assert.equal((await guardarAcaoObrigatoria({ id: leitura.id, revisao: 0, dados: base })).revisao, 1, "Repetir a criação depois de perder a resposta é idempotente");
    await assert.rejects(() => conta(leitura, { confirmado: false }), ErroAcaoObrigatoria);
    await conta(leitura, { confirmado: true }); assert(!await temPendente(leitura));
    const antes = (await obterAcoesObrigatoriasAdmin(true)).find(r => r.acao.id === leitura.id)!.conclusao!;
    await conta(leitura, { confirmado: true });
    assert.equal((await obterAcoesObrigatoriasAdmin()).find(r => r.acao.id === leitura.id)!.conclusao!.concluidoEm, antes.concluidoEm, "Não repete a conclusão nem altera a hora");
    const metadata = await guardarAcaoObrigatoria({ id: leitura.id, revisao: leitura.revisao, dados: { ...base, prioridade: 8 } });
    assert.equal(metadata.versao, 1); assert(!await temPendente(metadata), "Mudar a prioridade não repete a leitura");
    await assert.rejects(() => guardarAcaoObrigatoria({ id: leitura.id, revisao: leitura.revisao, dados: base }), (e: unknown) => e instanceof ErroAcaoObrigatoria && e.status === 409);
    const novaVersao = await guardarAcaoObrigatoria({ id: metadata.id, revisao: metadata.revisao, dados: { ...base, descricao: "Nova mensagem" } });
    assert.equal(novaVersao.versao, 2); assert(await temPendente(novaVersao));
    await assert.rejects(() => conta(leitura, { confirmado: true }), (e: unknown) => e instanceof ErroAcaoObrigatoria && e.status === 409);
    await conta(novaVersao, { confirmado: true });
    assert.equal((await obterAcoesObrigatoriasAdmin(true)).find(r => r.acao.id === leitura.id)!.historicoConclusoes!.length, 2);
    await assert.rejects(() => guardarAcaoObrigatoria({ id: randomUUID(), revisao: 0, dados: base, destinatarios: ["outra@example.test"] }), ErroAcaoObrigatoria);

    for (const dados of [{ ativa: false }, { cancelada: true }, { fim: "2020-01-02" }, { inicio: "2099-01-01" }]) { const a = await criar(dados); assert(!await temPendente(a)); }
    const optional = await criar({ tipo: "formacao", referencia: formacao, formacaoOpcional: true });
    await conta(optional, { resposta: "indisponivel" });
    assert.equal(await total("registrations"), 0, "Recusar disponibilidade não cria inscrições");
    assert.equal((await obterAcoesObrigatoriasAdmin()).find(r => r.acao.id === optional.id)!.conclusao!.resposta, "indisponivel");
    const obrigatoria = await criar({ tipo: "formacao", referencia: formacao });
    await assert.rejects(() => conta(obrigatoria, { resposta: "indisponivel", confirmado: true }), ErroAcaoObrigatoria);
    await assert.rejects(() => conta(obrigatoria, { resposta: "participar", confirmado: true }), ErroAcaoObrigatoria);
    await q("insert into registrations (webinar_id,nome,email,telemovel,link_pessoal) values ($1,'Demo',$2,'912345678','https://example.test/acesso')", [formacao, demo]);
    assert(!await temPendente(obrigatoria), "Reconhece a inscrição existente na fonte");
    const repetida = await guardarAcaoObrigatoria({ id: obrigatoria.id, revisao: obrigatoria.revisao, dados: { ...base, tipo: "formacao", referencia: formacao }, novaVersao: true });
    assert(await temPendente(repetida), "Um novo pedido exige nova confirmação, mesmo com inscrição anterior");
    await conta(repetida, { resposta: "participar" }); assert(!await temPendente(repetida));
    await assert.rejects(() => criar({ tipo: "formacao", referencia: restrita }), ErroAcaoObrigatoria);
    const cancelavel = await criar({ tipo: "formacao", referencia: formacao });
    await q("update webinars set cancelada_em = now() where id = $1", [formacao]);
    assert(!await temPendente(cancelavel), "Uma sessão cancelada deixa de bloquear");

    const externa = await criar({ tipo: "externa", link: "https://example.test/formulario" });
    await assert.rejects(() => conta(externa, { confirmado: false }), ErroAcaoObrigatoria);
    await conta(externa, { confirmado: true });
    assert.equal((await obterAcoesObrigatoriasAdmin()).find(r => r.acao.id === externa.id)!.conclusao!.origem, "autodeclaracao");
    const questionario = await criar({ tipo: "questionario", referencia: slug });
    const respostas = Object.fromEntries(QUESTIONARIOS[0]!.perguntas.map(p => [p.id, p.tipo === "texto" ? "Resposta de teste" : p.tipo === "escala" ? p.min : p.opcoes[0]]));
    assert.equal((await responderQuestionario(request({ email: demo, slug, respostas }))).status, 200);
    assert(await temPendente(questionario), "O ensaio normal continua sem gravar respostas ou conclusões");
    assert.equal((await responderQuestionario(request({ email: demo, slug, respostas: {}, acaoObrigatoria: questionario.id, versaoAcao: 1 }))).status, 400);
    assert(await temPendente(questionario));
    assert.equal((await responderQuestionario(request({ email: demo, slug, respostas, acaoObrigatoria: questionario.id, versaoAcao: 1 }))).status, 200);
    assert(!await temPendente(questionario));
    assert.equal(await total("questionario_respostas"), 0); assert.equal(await total("questionario_participacoes"), 0, "O registo da conclusão não identifica respostas anónimas");
    const renovarQ = await guardarAcaoObrigatoria({ id: questionario.id, revisao: questionario.revisao, dados: { ...base, tipo: "questionario", referencia: slug }, novaVersao: true });
    assert(await temPendente(renovarQ));
    assert.equal((await responderQuestionario(request({ email: demo, slug, respostas, acaoObrigatoria: questionario.id, versaoAcao: 1 }))).status, 409, "Uma aba antiga não conclui a versão nova");

    const lembrete = await criar();
    const enviar = async (email: string) => { assert.equal(email, demo); lembretes++; return { configurado: true, enviadas: 1, falhas: 0 }; };
    await lembrarAcaoObrigatoria(lembrete.id, lembrete.versao, enviar);
    await assert.rejects(() => lembrarAcaoObrigatoria(lembrete.id, lembrete.versao, enviar), (e: unknown) => e instanceof ErroAcaoObrigatoria && e.status === 429);
    await conta(lembrete, { confirmado: true });
    await assert.rejects(() => lembrarAcaoObrigatoria(lembrete.id, lembrete.versao, enviar), ErroAcaoObrigatoria);
    assert.equal(lembretes, 1, "Só envia lembretes manuais a quem ainda não concluiu");
    assert.equal((await consultor(request({ email: demo, acao: "consultar" }))).status, 200);
    assert.equal((await consultor(request({ email: demo, acao: "concluir", id: randomUUID(), versao: 1, confirmado: true }))).status, 409);
    assert.deepEqual((await q("select valor from dashboard_config where chave = 'preservar:real'")).rows[0]!.valor, { naoAlterar: true });
    console.log("OK: conclusão persistente/idempotente, versões, concorrência por revisão, decisões sem inscrições fictícias, inscrição verificada, cancelamentos, formulário externo, questionário anónimo, abas antigas e lembretes só pendentes.");
  } finally {
    pool.query = queryOriginal; pool.connect = connectOriginal; globalThis.fetch = fetchOriginal;
    await fecharDb();
  }
  if (process.argv.includes("--db")) {
    const { neon } = await import("@neondatabase/serverless");
    const sql = neon(process.env.DATABASE_URL!);
    const resultados = await sql.transaction(planos.map(p => sql.query(p.sql.startsWith("create temp table") ? p.sql + " on commit drop" : p.sql, p.args)));
    function normalizar(valor: unknown): unknown {
      if (valor instanceof Date) return valor.toISOString();
      if (Array.isArray(valor)) return valor.map(normalizar);
      if (valor && typeof valor === "object") return Object.fromEntries(Object.entries(valor).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, normalizar(v)]));
      if (typeof valor === "string" && /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(valor) && Number.isFinite(Date.parse(valor))) return new Date(valor).toISOString();
      return valor;
    }
    planos.forEach((p, i) => {
      if (!p.sql.startsWith("select")) return;
      const real = resultados[i]!;
      assert.deepEqual(normalizar(real), normalizar(p.linhas), `SQL real diferente no passo ${i}: ${p.sql.slice(0, 80)}`);
    });
    console.log(`OK DB: ${planos.length} consultas reais numa transação com tabelas temporárias isoladas; resultados e restrições de acesso confirmados. Dados reais intactos, sem envios.`);
  }
}
