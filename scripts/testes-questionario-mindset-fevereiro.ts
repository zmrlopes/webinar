import assert from "node:assert/strict";
import { validarRespostaMindsetFevereiro, INTERESSE_AUSENTE, MAXIMO_TEMAS } from "../src/lib/questionario-mindset-fevereiro";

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

for (const teste of [
  testeAusenteTerminaCedo, testeInteresseObrigatorio, testeFamiliaObrigatoriaQuandoNaoAusente,
  testeAcompanhantesEFilhosCondicionais, testeBabysittingObrigatorioQuandoNaoAusente,
  testeLimiteDeTemas, testeIgnoraValoresDesconhecidos,
]) {
  teste();
  console.log(`ok: ${teste.name}`);
}
console.log("Todos os testes do questionário do Mindset de fevereiro passaram.");
