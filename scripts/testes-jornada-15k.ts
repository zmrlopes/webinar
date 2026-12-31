import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { aplicarPedidoIntegracao, estadoInicialIntegracao, MODELO_INTEGRACAO, resumoIntegracao, sincronizarJornada, validarPedidoIntegracao, type AutorIntegracao } from "../src/lib/integracao-tp";
import { TAREFAS_SOCIAIS } from "../src/lib/integracao-orientada";
import { ETAPAS_JORNADA, jornadaMissao, situacaoMentor } from "../src/lib/jornada-15k";

const agora = new Date("2026-12-30T12:00:00Z"), mentor: AutorIntegracao = { email: "mentor@example.test", nome: "Mentor", papel: "mentor" }, tp: AutorIntegracao = { email: "tp@example.test", nome: "TP", papel: "tp" };
let s = estadoInicialIntegracao();
const aplicar = (acao: string, dados: Record<string, unknown>, autor = tp) => { s = aplicarPedidoIntegracao(s, validarPedidoIntegracao({ acao, dados, revisao: s.revisao, idPedido: randomUUID() }), autor, agora, { tp: tp.email, mentor: mentor.email, primeiroTP: null }).estado; };
const marcar = (...ids: string[]) => ids.forEach(tarefa => aplicar("jornada", { tarefa, concluido: true }));
const tarefa = (id: string) => sincronizarJornada(s).tarefas.find(t => t.id === id)!;

assert.deepEqual(ETAPAS_JORNADA.map(e => e.titulo), ["Primeiros passos", "Conhecer as ferramentas", "Aprender a fazer reservas", "Conseguir os primeiros clientes", "Realizar a primeira reserva", "Alcançar os 5.000 €", "Alcançar os 10.000 €", "Concluir a Missão 15K"]);
const tarefas = ETAPAS_JORNADA.flatMap(e => e.tarefas); assert.equal(new Set(tarefas.map(t => t.id)).size, tarefas.length); assert(ETAPAS_JORNADA.every(e => e.tarefas.length <= (e.id === "aprender-reservas" ? 4 : 3)));
assert.deepEqual(ETAPAS_JORNADA.slice(1, 3).map(e => e.tarefas.map(t => t.id)), [["myoffice", "calendario"], ["curso", "pesquisa", "treino", "operadores"]], "Onde posso vender fecha a etapa 3");
const conhecidas = new Map([...MODELO_INTEGRACAO.flatMap(e => e.tarefas.map(t => [`${e.id}:${t.id}`, t.responsavel] as const)), ...TAREFAS_SOCIAIS.map(t => [t.id, "tp"] as const)]);
for (const id of tarefas.flatMap(t => t.equivale ?? [])) assert(conhecidas.has(id) && conhecidas.get(id) !== "mentor", `Equivalência inexistente ou exclusiva do mentor: ${id}`);

assert.equal(jornadaMissao(s, 0).atual!.id, "primeiros-passos"); assert.equal(jornadaMissao(s, 0).etapas.filter(e => e.situacao === "seguinte").length, 7);
marcar("acessos"); assert.equal(s.inicio, null, "O percurso começa sem esperar pelo mentor");
assert.throws(() => aplicar("jornada", { tarefa: "inventada", concluido: true }), /válida/); assert.throws(() => aplicar("jornada", { tarefa: "acessos", concluido: "sim" }), /válida/);
aplicar("compromisso", { porque: "", objetivo: "Primeira venda", prazo: "2027-02-20", horas: 5, dias: "", blocos: "", desafio: "", apoio: "" });
assert.equal(jornadaMissao(s, 0).proxima!.titulo, "Combinar a primeira reunião com o mentor");
aplicar("disponibilidade", { etapa: "reuniao-1", opcoes: ["2027-01-05T10:00:00Z", "2027-01-06T10:00:00Z"], fuso: "Europe/Lisbon", minutos: 60, local: "A combinar", tipo: "Reunião", lembreteMinutos: 0, motivo: "" });
assert.equal(jornadaMissao(s, 0, agora).atual!.id, "ferramentas", "Enviar os horários basta para continuar");
aplicar("agenda-propor", { etapa: "reuniao-1", proposta: "2027-01-05T10:00:00Z", motivo: "Opção escolhida" }, mentor);
assert.equal(jornadaMissao(s, 0, agora).proxima!.titulo, "Confirmar a reunião com o mentor"); assert.notEqual(jornadaMissao(s, 0, new Date("2027-01-06T12:00:00Z")).proxima!.titulo, "Confirmar a reunião com o mentor", "Uma proposta passada não fica por confirmar");
aplicar("agenda-confirmar", { etapa: "reuniao-1", proposta: s.orientacao!.agenda["reuniao-1"]!.proposta });
assert.equal(jornadaMissao(s, 0, agora).atual!.id, "ferramentas"); assert.equal(jornadaMissao(s, 0, agora).proxima!.titulo, "Entrar no MyOffice e encontrar o meu site");

aplicar("iniciar", { inicio: "2026-12-30" }, mentor);
assert.equal(tarefa("preparacao:app").estado, "reportada"); assert.equal(tarefa("preparacao:questionario").estado, "reportada"); assert.equal(tarefa("preparacao:boas-vindas").estado, "por-fazer", "Nunca infere tarefas do mentor");
aplicar("jornada", { tarefa: "acessos", concluido: false }); assert.equal(tarefa("preparacao:app").estado, "por-fazer", "Desmarcar retira só o reporte automático"); marcar("acessos");
marcar("myoffice"); aplicar("tarefa", { id: "preparacao:myoffice", estado: "a-corrigir", motivo: "Rever o site" }, mentor);
assert.equal(jornadaMissao(s, 0).proxima!.titulo, "Entrar no MyOffice e encontrar o meu site"); marcar("myoffice"); assert.equal(tarefa("preparacao:myoffice").estado, "reportada");
aplicar("tarefa", { id: "preparacao:myoffice", estado: "validada", motivo: "Observado" }, mentor); aplicar("jornada", { tarefa: "myoffice", concluido: false });
assert(jornadaMissao(s, 0).etapas[1]!.tarefas[0]!.feita, "A validação do mentor conta mesmo sem marca do TP"); assert.equal(tarefa("preparacao:myoffice").estado, "validada");

marcar("calendario", "operadores", "curso", "pesquisa", "treino", "apresentacao", "conversas", "proposta", "condicoes", "reservar");
assert.equal(jornadaMissao(s, 0).atual!.id, "primeira-reserva", "Um visto não confirma uma venda");
assert.equal(jornadaMissao(s, null).atual!.id, "primeira-reserva"); assert.equal(jornadaMissao(s, null).vendas, null, "Sem dados não é zero");
for (const [vendas, etapa] of [[1, "5k"], [4999.99, "5k"], [5000, "10k"], [10_000, "15k"], [15_000, undefined]] as const) assert.equal(jornadaMissao(s, vendas).atual?.id, etapa);
const veterano = jornadaMissao(estadoInicialIntegracao(), 6000); assert.equal(veterano.atual!.id, "10k"); assert(veterano.etapas.slice(0, 6).every(e => e.situacao === "concluida"), "Uma venda confirmada não prende em etapas anteriores");
assert(jornadaMissao(s, 15_000).concluida && !jornadaMissao(s, 15_000).proxima);

aplicar("pausar", { motivo: "Acordado", revisaoEm: "2027-01-10" }, mentor); aplicar("jornada", { tarefa: "retomar", concluido: true });
aplicar("retomar", { motivo: "De volta" }, mentor);
aplicar("bloqueio", { id: randomUUID(), texto: "Preciso de apoio", urgente: false, resolvido: false, acao: "", revisaoEm: "2026-12-30" });
assert.deepEqual(situacaoMentor(resumoIntegracao(s, "2026-12-30").cor), { nome: "Requer atenção", atencao: true }); assert.equal(situacaoMentor("ativo").nome, "Em dia");
console.log("OK Missão 15K: oito etapas, tarefas curtas, percurso antes do arranque do mentor, objetivo e reunião confirmados na fonte, reporte/correção/validação sem inferências, marcos só pelas vendas importadas e dados em falta distintos de zero.");
