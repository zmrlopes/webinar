import assert from "node:assert/strict";
import { validarRespostaMindsetFevereiro, INTERESSE_AUSENTE, MAXIMO_TEMAS, type RespostaMindsetFevereiro } from "../src/lib/questionario-mindset-fevereiro";
import { listarRespostasMindsetFevereiro } from "../src/lib/questionario-mindset-fevereiro-servidor";
import { db, fecharDb } from "../src/lib/db";
import { POST } from "../app/api/consultor/nova-area/eventos/mindset-fevereiro/route";
import { EMAIL_PAINEL_DEMONSTRACAO } from "../src/lib/demo";

function testeAusenteTerminaCedo() {
  const entrada = validarRespostaMindsetFevereiro({ interesse: INTERESSE_AUSENTE, motivoAusencia: "Viagem marcada" });
  assert.equal(entrada.interesse, INTERESSE_AUSENTE);
  assert.equal(entrada.motivoAusencia, "Viagem marcada");
  assert.equal(entrada.familia, null);
  assert.deepEqual(entrada.temas, []);
}

function testeInteresseObrigatorio() {
  assert.throws(() => validarRespostaMindsetFevereiro({}));
  assert.throws(() => validarRespostaMindsetFevereiro({ interesse: "qualquer coisa" }));
}

function testeFamiliaObrigatoriaQuandoNaoAusente() {
  assert.throws(() => validarRespostaMindsetFevereiro({ interesse: "Sim, quero estar presente!" }));
}

function testeAcompanhantesEFilhosCondicionais() {
  const entrada = validarRespostaMindsetFevereiro({
    interesse: "Sim, quero estar presente!",
    familia: "Sim, vou com acompanhante e filhos.",
    acompanhantesAdultos: 2, numCriancas: 2, idadesCriancas: "2 e 5 anos",
    babysitting: "Não necessito.",
  });
  assert.equal(entrada.acompanhantesAdultos, 2);
  assert.equal(entrada.numCriancas, 2);
  assert.equal(entrada.idadesCriancas, "2 e 5 anos");

  const semFamilia = validarRespostaMindsetFevereiro({
    interesse: "Sim, quero estar presente!", familia: "Não, vou sozinho/a.", babysitting: "Não necessito.",
    acompanhantesAdultos: 5, numCriancas: 5, idadesCriancas: "ignorado",
  });
  assert.equal(semFamilia.acompanhantesAdultos, null);
  assert.equal(semFamilia.numCriancas, null);
  assert.equal(semFamilia.idadesCriancas, null);
}

function testeBabysittingObrigatorioQuandoNaoAusente() {
  assert.throws(() => validarRespostaMindsetFevereiro({ interesse: "Sim, quero estar presente!", familia: "Não, vou sozinho/a." }));
}

function testeLimiteDeTemas() {
  const temasDemais = [
    "Mentalidade de empregado vs. empreendedor", "Medo do julgamento e da exposição", "Síndrome do impostor",
    "Disciplina e consistência", "Mentalidade financeira", "Rejeição e medo de vender",
  ];
  assert.ok(temasDemais.length > MAXIMO_TEMAS);
  assert.throws(() => validarRespostaMindsetFevereiro({
    interesse: "Sim, quero estar presente!", familia: "Não, vou sozinho/a.", babysitting: "Não necessito.", temas: temasDemais,
  }));

  const ok = validarRespostaMindsetFevereiro({
    interesse: "Sim, quero estar presente!", familia: "Não, vou sozinho/a.", babysitting: "Não necessito.",
    temas: temasDemais.slice(0, MAXIMO_TEMAS),
  });
  assert.equal(ok.temas.length, MAXIMO_TEMAS);
}

function testeIgnoraValoresDesconhecidos() {
  const entrada = validarRespostaMindsetFevereiro({
    interesse: "Sim, quero estar presente!", familia: "Não, vou sozinho/a.", babysitting: "Não necessito.",
    temas: ["Tema inventado", "Disciplina e consistência"], dinamicas: ["Dinâmica inventada"],
  });
  assert.deepEqual(entrada.temas, ["Disciplina e consistência"]);
  assert.deepEqual(entrada.dinamicas, []);
}

async function testeRotaGravaNomeEAdminLista() {
  process.env.DATABASE_URL ||= "postgres://test:test@localhost/test";
  const pool = db(), originalQuery = pool.query;
  const registos = new Map<string, RespostaMindsetFevereiro>();
  const equipa = new Map([["ana@example.com", "Ana"], ["bruno@example.com", "Bruno"]]);
  const pedido = (corpo: unknown) => new Request("http://localhost/api", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo),
  });
  pool.query = (async (sql: string, args: unknown[] = []) => {
    if (sql.startsWith("select nome from equipa_afiliados")) return { rows: equipa.has(String(args[0])) ? [{ nome: equipa.get(String(args[0])) }] : [] };
    if (sql.startsWith("select valor from dashboard_config where chave = $1")) return { rows: registos.has(String(args[0])) ? [{ valor: structuredClone(registos.get(String(args[0]))) }] : [] };
    if (sql.startsWith("select valor from dashboard_config where starts_with")) return { rows: [...registos].filter(([k]) => k.startsWith(String(args[0]))).map(([, valor]) => ({ valor: structuredClone(valor) })) };
    if (sql.startsWith("insert into dashboard_config")) { registos.set(String(args[0]), JSON.parse(String(args[1]))); return { rows: [] }; }
    throw new Error(`Consulta inesperada: ${sql}`);
  }) as typeof pool.query;
  try {
    for (const email of ["", "fora@example.com", EMAIL_PAINEL_DEMONSTRACAO]) {
      assert.equal((await POST(pedido({ email, acao: "responder", resposta: { interesse: INTERESSE_AUSENTE } }))).status, 403, "Exige conta na equipa, incluindo a demonstração");
    }
    assert.equal(registos.size, 0, "Pedidos sem conta na equipa não gravam");

    const responderAna = await POST(pedido({ email: " ANA@EXAMPLE.COM ", acao: "responder", resposta: { interesse: INTERESSE_AUSENTE, motivoAusencia: "Viagem" } }));
    assert.equal(responderAna.status, 200);
    const corpoAna = await responderAna.json();
    assert.equal(corpoAna.resposta.nome, "Ana", "O nome vem da equipa, nunca do pedido");
    assert.equal(corpoAna.resposta.email, "ana@example.com");

    await POST(pedido({ email: "bruno@example.com", acao: "responder", resposta: {
      interesse: "Sim, quero estar presente!", familia: "Não, vou sozinho/a.", babysitting: "Não necessito.",
    } }));
    let respostas = await listarRespostasMindsetFevereiro();
    assert.deepEqual(respostas.map(r => r.nome), ["Ana", "Bruno"], "Lista ordenada por nome, com o nome da equipa");

    // Respostas gravadas antes de existir o campo nome (16/12/2026) não podem rebentar a listagem do admin.
    registos.set("eventos:mindset-fevereiro:2027:questionario:carla@example.com", {
      email: "carla@example.com", interesse: INTERESSE_AUSENTE, motivoAusencia: null, familia: null,
      acompanhantesAdultos: null, numCriancas: null, idadesCriancas: null, babysitting: null,
      temas: [], bloqueio: null, dinamicas: [], orador: null, sugestao: null, atualizadoEm: new Date().toISOString(),
    } as unknown as RespostaMindsetFevereiro);
    respostas = await listarRespostasMindsetFevereiro();
    assert.equal(respostas.length, 3, "Uma resposta antiga sem nome continua a aparecer na lista do admin");
    assert(respostas.some(r => r.email === "carla@example.com" && !r.nome));

    // Responder de novo substitui a resposta anterior, sem duplicar por conta.
    await POST(pedido({ email: "ana@example.com", acao: "responder", resposta: { interesse: INTERESSE_AUSENTE, motivoAusencia: "Motivo atualizado" } }));
    respostas = await listarRespostasMindsetFevereiro();
    assert.equal(respostas.length, 3, "Responder de novo não duplica a resposta da conta");
    assert.equal(respostas.find(r => r.email === "ana@example.com")?.motivoAusencia, "Motivo atualizado");

    const consultarBruno = await POST(pedido({ email: "bruno@example.com", acao: "consultar" }));
    assert.equal((await consultarBruno.json()).resposta.nome, "Bruno");
  } finally { pool.query = originalQuery; await fecharDb(); }
}

async function main() {
  for (const teste of [
    testeAusenteTerminaCedo, testeInteresseObrigatorio, testeFamiliaObrigatoriaQuandoNaoAusente,
    testeAcompanhantesEFilhosCondicionais, testeBabysittingObrigatorioQuandoNaoAusente,
    testeLimiteDeTemas, testeIgnoraValoresDesconhecidos,
  ]) {
    teste();
    console.log(`ok: ${teste.name}`);
  }
  await testeRotaGravaNomeEAdminLista();
  console.log("ok: testeRotaGravaNomeEAdminLista");
  console.log("Todos os testes do questionário do Mindset de fevereiro passaram.");
}
main().catch(erro => { console.error(erro); process.exitCode = 1; });
