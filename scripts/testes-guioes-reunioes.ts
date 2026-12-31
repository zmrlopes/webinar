import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";
import { contextoPonto, estadoReuniao, GUIOES_REUNIOES, horariosPorResponder, partilhaGuioes, pontosGuiao, progressoReuniao, resumoAcompanhamento } from "../src/lib/guioes-reunioes";
import { aplicarPedidoIntegracao, estadoInicialIntegracao, type AutorIntegracao } from "../src/lib/integracao-tp";
import { jornadaMissao } from "../src/lib/jornada-15k";

const agora = new Date("2027-01-04T12:00:00Z"), mentor: AutorIntegracao = { email: "mentor@example.test", nome: "Mentor", papel: "mentor" }, tp: AutorIntegracao = { email: "tp@example.test", nome: "TP", papel: "tp" };
let s = estadoInicialIntegracao();
const aplicar = (acao: string, dados: Record<string, unknown>, autor = mentor, quando = agora, revisao = s.revisao) => { const r = aplicarPedidoIntegracao(s, { idPedido: randomUUID(), revisao, acao, dados }, autor, quando, { tp: tp.email, mentor: mentor.email }); s = r.estado; return r.evento; };
assert.deepEqual(GUIOES_REUNIOES.map(g => pontosGuiao(g).length), [27, 17, 16, 15, 12], "Totais indicados no documento");
for (const g of GUIOES_REUNIOES) assert.equal(new Set(pontosGuiao(g).map(p => p[0])).size, pontosGuiao(g).length);
// Compara com o original quando está disponível (o ficheiro não faz parte do repositório).
const docx = "docs/Ordens_Onboarding_Tropa_de_Elite_2027.docx";
if (existsSync(docx)) {
  const b = readFileSync(docx); let fim = b.length - 22; while (b.readUInt32LE(fim) !== 0x06054b50) fim--;
  let i = b.readUInt32LE(fim + 16), xml = "";
  for (let n = b.readUInt16LE(fim + 10); n > 0; n--) {
    const nome = b.toString("utf8", i + 46, i + 46 + b.readUInt16LE(i + 28)), local = b.readUInt32LE(i + 42);
    if (nome === "word/document.xml") { const inicio = local + 30 + b.readUInt16LE(local + 26) + b.readUInt16LE(local + 28), dados = b.subarray(inicio, inicio + b.readUInt32LE(i + 20)); xml = (b.readUInt16LE(i + 10) ? inflateRawSync(dados) : dados).toString("utf8"); }
    i += 46 + b.readUInt16LE(i + 28) + b.readUInt16LE(i + 30) + b.readUInt16LE(i + 32);
  }
  const linhas = xml.split("</w:p>").map(p => [...p.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map(m => m[1]).join("").trim()).filter(Boolean);
  const de = linhas.findIndex((l, n) => /^Reunião 1/.test(l) && linhas[n + 1]?.includes("pontos de checklist")), ate = linhas.findIndex(l => l.startsWith("Se o TP ainda não tiver atingido"));
  assert(de > 0 && ate > de);
  assert.deepEqual(linhas.slice(de, ate).filter(l => l.startsWith("☐")).map(l => l.replace(/^☐\s*/, "")), GUIOES_REUNIOES.flatMap(g => pontosGuiao(g).map(p => p[1])), "Texto integral, pela mesma ordem");
  const titulos = new Set(GUIOES_REUNIOES.flatMap(g => g.seccoes.map(v => v.titulo)));
  assert.deepEqual(linhas.slice(de, ate).filter(l => titulos.has(l)), GUIOES_REUNIOES.flatMap(g => g.seccoes.map(v => v.titulo)), "Agrupado pelos títulos das secções");
}
assert.equal(resumoAcompanhamento(s, 0, false, agora).cor, "novo"); assert.equal(resumoAcompanhamento(s, 0, true, agora).cor, "historico");
// Qualquer reunião abre sem as anteriores nem arranque prévio.
aplicar("reuniao-ponto", { reuniao: 3, ponto: "pesquisar", feito: true });
assert.equal(estadoReuniao(s.guioes15k?.["3"]), "em-curso"); assert.equal(estadoReuniao(s.guioes15k?.["1"]), "por-realizar"); assert.equal(s.guioes15k!["3"]!.itens.pesquisar!.autor, mentor.email);
aplicar("reuniao-ponto", { reuniao: 3, ponto: "pesquisar", feito: false }); assert.equal(progressoReuniao(GUIOES_REUNIOES[2]!, s.guioes15k!["3"]).feitos, 0);
for (const dados of [{ reuniao: 6, ponto: "sonho", feito: true }, { reuniao: 2, ponto: "sonho", feito: true }, { reuniao: 1, ponto: "sonho", feito: "sim" }]) assert.throws(() => aplicar("reuniao-ponto", dados));
for (const acao of ["reuniao-ponto", "reuniao-campos", "reuniao-concluir", "reuniao-reabrir"]) assert.throws(() => aplicar(acao, { reuniao: 1 }, tp), /mentor/);
assert.throws(() => aplicar("reuniao-ponto", { reuniao: 1, ponto: "sonho", feito: true }, mentor, agora, 0), /outra pessoa/, "Sem sobreposição silenciosa");
// Fechar exige data e os três campos; nunca exige nem marca tarefas.
assert.throws(() => aplicar("reuniao-concluir", { reuniao: 1 }), /data/);
aplicar("reuniao-campos", { reuniao: 1, campos: { realizada: "2027-01-04", bem: "Ouviu o cliente", observacoes: "Só para o mentor" } });
assert.throws(() => aplicar("reuniao-concluir", { reuniao: 1 }), /a melhorar/);
for (const campos of [{ realizada: "2027-01-05" }, { realizada: "2027-02-30" }, { proxima: "2027-01-18" }, { proxima: "2027-01-18T25:00" }, { cliente: "x" }, { bem: "x".repeat(2001) }]) assert.throws(() => aplicar("reuniao-campos", { reuniao: 1, campos }));
assert.throws(() => aplicar("reuniao-concluir", { reuniao: 1, campos: { melhorar: "Perguntar datas", acao: "Falar com três pessoas", proxima: "2027-01-03T21:00" } }), /anterior/);
aplicar("reuniao-concluir", { reuniao: 1, campos: { melhorar: "Perguntar datas", acao: "Falar com três pessoas", proxima: "2027-01-18T21:00" } });
assert.equal(progressoReuniao(GUIOES_REUNIOES[0]!, s.guioes15k!["1"]).feitos, 0, "Tarefas pendentes não são assinaladas ao concluir");
let r = resumoAcompanhamento(s, 2500, false, agora); assert.equal(r.proximaReuniao, "2027-01-18T21:00"); assert.equal(r.cor, "ativo"); assert.equal(r.seguinte, 2);
assert.equal(resumoAcompanhamento(s, 2500, false, new Date("2027-01-18T20:59:00Z")).porRegistar, null, "Hora de Lisboa");
r = resumoAcompanhamento(s, 2500, false, new Date("2027-01-18T21:01:00Z")); assert.equal(r.porRegistar, "2027-01-18T21:00"); assert.equal(r.cor, "atrasado");
assert.throws(() => aplicar("reuniao-campos", { reuniao: 1, campos: { bem: "" } }), /bem feita/, "Um registo concluído não fica incompleto");
aplicar("reuniao-campos", { reuniao: 1, campos: { bem: "Ouviu e resumiu" } }); aplicar("reuniao-ponto", { reuniao: 1, ponto: "ler-basico", feito: true });
const doTP = partilhaGuioes(s.guioes15k)!; assert.deepEqual(Object.keys(doTP), ["1"]); assert(!JSON.stringify(doTP).includes("Só para o mentor")); assert.deepEqual(doTP["1"]!.itens, {});
assert.equal(aplicar("reuniao-reabrir", { reuniao: 1 }).pedido.acao, "reuniao-reabrir"); assert.throws(() => aplicar("reuniao-reabrir", { reuniao: 1 }), /aberta/);
assert.equal(s.guioes15k!["1"]!.anteriores[0]!.bem, "Ouviu e resumiu"); assert.equal(s.guioes15k!["1"]!.itens["ler-basico"]!.feito, true, "Reabrir preserva o que foi feito");
assert(jornadaMissao(s, 0).etapas[0]!.tarefas.find(t => t.id === "reuniao")!.feita === false);
const dia = new Date("2027-01-19T12:00:00Z");
for (const n of [1, 2, 3, 4, 5]) aplicar("reuniao-concluir", { reuniao: n, campos: { realizada: "2027-01-19", bem: "a", melhorar: "b", acao: "c", proxima: "" } }, mentor, new Date(dia.getTime() + n * 1000));
r = resumoAcompanhamento(s, 14999.99, false, dia); assert.equal(r.concluidas, 5); assert.equal(r.cor, "ativo", "Concluir os guiões não conclui a Missão"); assert.equal(r.proximaReuniao, null); assert.match(r.proximaAcao, /15\.000/);
assert.equal(resumoAcompanhamento(s, null, false, dia).cor, "ativo", "Sem dados não é meta cumprida"); assert.equal(resumoAcompanhamento(s, 18000, false, dia).cor, "concluido");
// Pedidos do TP chegam ao mentor; o contexto anterior nunca marca pontos.
aplicar("disponibilidade", { etapa: "reuniao-1", opcoes: ["2027-02-01T10:00:00.000Z", "2027-02-02T10:00:00.000Z"], fuso: "Europe/Lisbon", minutos: 60, local: "A combinar", tipo: "Reunião 1", lembreteMinutos: 0, motivo: "" }, tp, dia);
assert.equal(horariosPorResponder(s).length, 1); assert.equal(resumoAcompanhamento(s, 18000, false, dia).proximaAcao, "Responder aos horários do TP");
aplicar("agenda-propor", { etapa: "reuniao-1", proposta: "2027-02-01T10:00:00.000Z", motivo: "Escolhido" }, mentor, dia); assert.equal(horariosPorResponder(s).length, 0);
aplicar("agenda-confirmar", { etapa: "reuniao-1", proposta: "2027-02-01T10:00:00.000Z" }, tp, dia); assert.equal(resumoAcompanhamento(s, 0, false, dia).proximaReuniao, "2027-02-01T10:00");
aplicar("bloqueio", { id: randomUUID(), texto: "Não encontro o site", urgente: true, resolvido: false, acao: "", revisaoEm: "2027-01-19" }, tp, dia); r = resumoAcompanhamento(s, 0, false, dia); assert.equal(r.cor, "ajuda"); assert.equal(r.prioridade, 0);
assert.match(contextoPonto(1, "sonho", s, ["conhecer-sonhos"])!, /anterior/); assert.equal(contextoPonto(1, "sonho", s, []), null); assert.equal(s.guioes15k!["1"]!.itens.sonho, undefined);
console.log("OK guiões: 87 pontos iguais ao documento, sequência livre, feedback/data obrigatórios, tarefas pendentes intactas, reabertura com histórico, permissões, próxima reunião, 15.000 € separados dos guiões e partilha mínima com o TP.");
