/** Incentivos 2027 com metas, prémios e pessoas inventados. `--db` usa tabelas temporárias numa transação desfeita. */
import assert from "node:assert/strict";
import { CHAVE_DEFINICOES_INCENTIVOS, CHAVE_PROGRESSO_INCENTIVOS, entradasExemplo, fimJanela, HOJE_EXEMPLO, INCENTIVOS_2027_PUBLICADOS, juntarRecolha, melhorRitmo, mesesSeguidos, montarIncentivos, periodosCampanhas, progressoVazio, veIncentivos2027, type DefinicaoIncentivo, type EntradasTP } from "../src/lib/incentivos-2027";
import { MENU_DASHBOARD_2027, menuDashboard2027 } from "../src/lib/dashboard-tp-2027";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "../src/lib/demo";

const base = { resumo: "", entrega: "", escaloes: [] as { meta: number; premio: string }[] };
const ano = { inicio: "2027-01-01", fim: "2027-12-31" };
const casa = (id: string, medida: NonNullable<DefinicaoIncentivo["casas"]>[number][number]["medida"]) => ({ id, titulo: id, medida });
const defs: DefinicaoIncentivo[] = [
  { ...base, id: "campanha", titulo: "Campanha", tipo: "vendas", inicio: "2027-01-11", fim: "2027-01-25", escaloes: [{ meta: 200, premio: "B" }, { meta: 100, premio: "A" }] },
  { ...base, id: "vendas", titulo: "Ano", tipo: "vendas", ...ano, escaloes: [{ meta: 1000, premio: "C" }] },
  { ...base, id: "tps", titulo: "TPs", tipo: "novos-tps", ...ano, escaloes: [{ meta: 2, premio: "D" }, { meta: 4, premio: "E" }] },
  { ...base, id: "ritmo", titulo: "Ritmo", tipo: "ritmo-tps", ...ano, escaloes: [{ meta: 3, premio: "F" }] },
  { ...base, id: "bingo", titulo: "Bingo", tipo: "bingo", ...ano, premio: "G", casas: [[casa("tp", { tipo: "novos-tps", meta: 3 }), casa("reserva", { tipo: "arranque-reserva" }), casa("rapido", { tipo: "arranque-30-dias", meta: 50 }), casa("duplica", { tipo: "arranque-duplica" }), casa("missao-tp", { tipo: "arranque-vendas", meta: 150 })],
    [casa("meses", { tipo: "meses-seguidos", meta: 3 }), casa("missao", { tipo: "vendas-ano", meta: 150 }), casa("core30", { tipo: "core-30-dias" }), casa("cores", { tipo: "cores", meta: 3 }), casa("evento", { tipo: "evento", data: "2027-02-20" })]] },
];
const vazio: EntradasTP = { atualizadoEm: null, ate: null, vendasAno: null, campanhas: {}, meses: {}, novos: [], cores: [] };
const ver = (e: Partial<EntradasTP>, hoje: string) => Object.fromEntries(montarIncentivos(defs, { ...vazio, ...e }, hoje).map(i => [i.id, i]));
const casas = (e: Partial<EntradasTP>, hoje = "2027-02-01") => Object.fromEntries(ver(e, hoje).bingo!.casas!.flat().map(c => [c.id, c]));

// Abre e fecha sozinho pelas datas; fechado nunca mostra progresso.
const comCampanha = { campanhas: { campanha: { ate: "2027-01-20", valor: 150 } } };
assert.equal(ver(comCampanha, "2027-01-10").campanha!.estado, "fechado"); assert.equal(ver(comCampanha, "2027-01-10").campanha!.valor, null);
assert.equal(ver({}, "2027-01-11").campanha!.estado, "aberto"); assert.equal(ver({}, "2027-01-11").campanha!.valor, null, "Sem recolha não é zero");
const aberta = ver(comCampanha, "2027-01-25").campanha!;
assert.deepEqual([aberta.estado, aberta.valor, aberta.escaloes.map(x => x.atingido), aberta.proximo], ["aberto", 150, [true, false], { meta: 200, premio: "B", falta: 50, percentagem: 75 }]);
assert.equal(ver(comCampanha, "2027-01-26").campanha!.estado, "terminado");
assert.equal(ver({ campanhas: { campanha: { ate: "2027-01-25", valor: 200 } } }, "2027-01-25").campanha!.proximo, null, "Meta exata conta");
assert.deepEqual(montarIncentivos(defs, vazio, "2027-01-26").at(-1)!.id, "campanha", "Os terminados ficam no fim");

assert.equal(fimJanela("2027-01-01"), "2027-01-30"); assert.equal(melhorRitmo([]), 0);
assert.equal(melhorRitmo(["2027-01-01", "2027-01-30", "2027-01-31", "2027-02-01"]), 3, "30 dias seguidos, incluindo o primeiro");
assert.equal(mesesSeguidos({ "2027-01": true, "2027-02": false, "2027-03": true, "2027-04": true }), 2);

const novo = (registo: string, vendas = 0, trouxe = false, rapido: boolean | null = false) => ({ registo, vendas, trouxe, rapido });
const c1 = casas({ novos: [novo("2027-01-02", 160, true, true), novo("2027-01-03"), novo("2027-01-04")], vendasAno: 150, meses: { "2027-01": true, "2027-02": true, "2027-03": true }, cores: [{ completo: true, em30Dias: true }] });
for (const id of ["tp", "reserva", "rapido", "duplica", "missao-tp", "meses", "missao", "core30"]) assert(c1[id]!.feita, id);
assert(!c1.cores!.feita); assert.equal(c1.cores!.valor, 1); assert.equal(c1.evento!.nota, "Ainda por realizar"); assert.equal(casas({}, "2027-02-20").evento!.nota, "Presença por confirmar");
const c2 = casas({ novos: [novo("2027-01-02", 60, false, null)], cores: [{ completo: true, em30Dias: null }] });
for (const id of ["rapido", "core30"]) { assert(!c2[id]!.feita); assert.equal(c2[id]!.nota, "A confirmar na próxima atualização"); }
assert.equal(casas({}).missao!.nota, "Por atualizar"); assert.equal(casas({}).meses!.nota, "Por atualizar");

// Recolha do MyOffice.
const pessoa = (email: string, sales: number, bookings = 0, creationDate = "2020-01-01T10:00:00Z") => ({ user: { username: email.split("@")[0], email, creationDate }, stats: { sales, bookings } });
const pagina = (lista: ReturnType<typeof pessoa>[], totalElements = lista.length) => ({ corpo: { list: { content: lista, totalElements } } });
const a = "a@example.test", b = "b@example.test", hoje = "2027-01-20";
const plano = (chaves: [string, string, string][]) => ({ corpo: { periodos: chaves.map(([chave, inicio, fim]) => ({ chave, inicio, fim })) } });
assert.deepEqual(periodosCampanhas(defs, progressoVazio(), "2027-01-10"), [], "Antes de abrir não se pede nada");
assert.deepEqual(periodosCampanhas(defs, progressoVazio(), hoje), [{ chave: "incentivo-campanha", inicio: "2027-01-11", fim: hoje }]);
const fechada = (recolhidoEm: string) => ({ ...progressoVazio(), campanhas: { campanha: { ate: "2027-01-25", recolhidoEm, valores: {} } } });
assert.equal(periodosCampanhas(defs, fechada("2027-02-01"), "2027-02-03")[0]!.fim, "2027-01-25", "Pede até uma semana depois do fim"); assert.deepEqual(periodosCampanhas(defs, fechada("2027-02-02"), "2027-02-03"), []);
const bruto: Record<string, { corpo: unknown }> = { falhas: { corpo: [] }, plano: plano([["mes-2027-01", "2027-01-01", hoje], ["ano-2027", "2027-01-01", hoje], ["incentivo-campanha", "2027-01-11", hoje], ["incentivo-30d-2027-01-01", "2027-01-01", "2027-01-30"], ["mes-2026-12", "2026-12-01", "2026-12-31"]]),
  "equipa:p0": pagina([pessoa(a, 9999), pessoa(b, 50, 1, "2027-01-05T10:00:00Z")]), "equipa-mes-2027-01:p0": pagina([pessoa(a, 0, 1), pessoa(b, 0)]), "equipa-ano-2027:p0": pagina([pessoa(a, 300)], 2), "equipa-ano-2027:p1": pagina([pessoa(b, 50)], 2),
  "equipa-incentivo-campanha:p0": pagina([pessoa(a.toUpperCase(), 120.5), pessoa(b, 0)]), "equipa-incentivo-30d-2027-01-01:p0": pagina([pessoa(b, 70)]) };
const r = juntarRecolha(bruto, progressoVazio(), defs, hoje, "2027-01-20T10:00:00Z");
assert.deepEqual(r, { avisos: [], progresso: { atualizadoEm: "2027-01-20T10:00:00Z", ano: { ate: hoje, valores: { [a]: 300, [b]: 50 } }, campanhas: { campanha: { ate: hoje, recolhidoEm: hoje, valores: { [a]: 120.5 } } }, meses: { "2027-01": [a] }, rapidos: [b], janelas: { "2027-01-01": { [b]: 70 } } } });
for (const estragar of [(x: typeof bruto) => { delete x["equipa-ano-2027:p1"]; }, (x: typeof bruto) => { x.falhas = { corpo: ["Equipa ano-2027: demorou"] }; }]) {
  const x = structuredClone(bruto); estragar(x); const s = juntarRecolha(x, { ...progressoVazio(), ano: { ate: "2027-01-19", valores: { [a]: 200 } } }, defs, hoje, "x");
  assert.deepEqual(s.progresso.ano, { ate: "2027-01-19", valores: { [a]: 200 } }, "Recolha incompleta preserva o anterior"); assert.equal(s.avisos.length, 1); assert(s.progresso.campanhas.campanha);
}
assert.deepEqual(juntarRecolha({ ...bruto, "equipa:p0": pagina([pessoa(b, 50, 1, "2026-12-31T10:00:00Z")]) }, progressoVazio(), defs, hoje, "x").progresso.rapidos, [], "Só conta quem entrou em 2027");

assert(!INCENTIVOS_2027_PUBLICADOS); assert(veIncentivos2027(` ${demo.toUpperCase()}`)); assert(!veIncentivos2027(a));
const topo = menuDashboard2027(true).map(i => i.titulo); assert.equal(topo[topo.indexOf("Core Rank") + 1], "Incentivos"); assert.equal(JSON.stringify(menuDashboard2027(true)).split('"incentivos"').length, 2, "Uma só entrada");
assert.equal(menuDashboard2027(false), MENU_DASHBOARD_2027); assert(!MENU_DASHBOARD_2027.some(i => i.destino === "incentivos"));
assert(montarIncentivos(defs, entradasExemplo(defs), HOJE_EXEMPLO).every(i => i.estado !== "aberto" || i.valor !== null));

if (process.argv.includes("--db")) {
  await import("./_env");
  const { Pool, neonConfig } = await import("@neondatabase/serverless"); neonConfig.webSocketConstructor = globalThis.WebSocket;
  const { db } = await import("../src/lib/db"), real = new Pool({ connectionString: process.env.DATABASE_URL }), q = await real.connect();
  const pool = db(); pool.query = ((s: string, v?: unknown[]) => q.query(s, v as never[])) as unknown as typeof pool.query;
  try {
    await q.query("begin");
    for (const t of ["equipa_afiliados", "dashboard_config"]) await q.query(`create temp table ${t} (like public.${t} including defaults including indexes) on commit drop`);
    const { atualizarIncentivos, consultarIncentivos, periodosIncentivos } = await import("../src/lib/incentivos-2027-servidor");
    const config = (chave: string, valor: unknown) => q.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb) on conflict (chave) do update set valor = excluded.valor", [chave, JSON.stringify(valor)]);
    const membro = (email: string, upline: string | null, registo: string, vendas: number, estado = "ACTIVE") => q.query("insert into equipa_afiliados (email, nome, upline_email, data_registo, vendas, estado) values ($1, $1, $2, $3, $4, $5)", [email, upline, registo, vendas, estado]);
    assert.deepEqual(await periodosIncentivos(hoje), [], "Sem definições não muda a atualização do dashboard"); assert.deepEqual(await atualizarIncentivos(bruto, true, hoje), []);
    await membro(demo, null, "2024-01-01", 5000); await membro(b, demo, "2027-01-01", 70); await membro("neto@example.test", b, "2027-01-08", 0);
    await membro("antigo@example.test", demo, "2026-12-31", 900); await membro("cancelado@example.test", demo, "2027-01-02", 900, "CANCELED"); await membro("alheio@example.test", a, "2027-01-02", 900);
    await config(CHAVE_DEFINICOES_INCENTIVOS, defs);
    assert.deepEqual((await periodosIncentivos("2027-02-02")).map(p => p.chave), ["incentivo-campanha", "incentivo-30d-2027-01-01"], "Só as janelas da conta que já vê os incentivos");
    const evento = (id: string, em: string, pedido: unknown, ordem: number) => config(`dashboard2027:core-rank:${demo}:evento:${id}`, { id, percursoId: "p1", ordem, ordemInicial: ordem, em, autor: { email: demo, nome: "", papel: "tp" }, pedido });
    await evento("p1", "2027-01-03T10:00:00Z", { acao: "iniciar", idPedido: "p1", anteriorId: null }, 1);
    await evento("r1", "2027-01-19T10:00:00Z", { acao: "resultados", resultados: { inicio: "2027-01-03", fim: "2027-01-19", vendas: 5000, novosTPs: 2, atualizadoEm: "2027-01-19T10:00:00Z" } }, 2);
    await atualizarIncentivos(bruto, false, hoje); assert.equal((await q.query("select 1 from dashboard_config where chave = $1", [CHAVE_PROGRESSO_INCENTIVOS])).rows.length, 0, "A pré-visualização não grava");
    await atualizarIncentivos(bruto, true, hoje);
    const meus = await consultarIncentivos(demo), bingo = Object.fromEntries(meus.incentivos.find(i => i.id === "bingo")!.casas!.flat().map(c => [c.id, c]));
    assert.equal(meus.incentivos.find(i => i.id === "tps")!.valor, 1, "Antigos, cancelados e TPs de outras pessoas não contam"); assert.equal(meus.incentivos.find(i => i.id === "vendas")!.valor, 0);
    for (const id of ["reserva", "rapido", "duplica", "core30"]) assert(bingo[id]!.feita, id);
    assert.equal(bingo.cores!.valor, 1); assert(!JSON.stringify(meus).includes("@"), "Não devolve contactos de ninguém");
    assert.equal((await consultarIncentivos(demo, true)).exemplo, true);
    await membro(a, null, "2024-01-01", 1); for (const e of [a, "", "fora@example.test"]) await assert.rejects(consultarIncentivos(e), (x: { status?: number }) => x.status === 403);
    console.log("Incentivos 2027: consultas, permissões e gravação verificadas em tabelas temporárias.");
  } finally { await q.query("rollback").catch(() => {}); q.release(); await real.end(); }
}
console.log("Testes dos incentivos 2027: OK");
