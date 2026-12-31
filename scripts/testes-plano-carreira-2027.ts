import "./_piloto";
import assert from "node:assert/strict";
import { aniversarioRenovacao, comissaoDiretaPlano, diferencialPatamares, INICIO_PLANO_2027, janelasBonus2027, objetivoComissaoPlano2027, percentagemDiretaPlano, percentagemPatamar, qualificarViaComercial, simularBonus2027, simularCiclosComerciais, TABELA_CARREIRA_2027 } from "../src/lib/plano-carreira-2027";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "../src/lib/demo";
import { db, fecharDb } from "../src/lib/db";
import { POST } from "../app/api/consultor/nova-area/plano-carreira/route";

for (const p of TABELA_CARREIRA_2027) {
  assert.equal(percentagemPatamar(p.nome, "2026-12-31"), p.anterior);
  assert.equal(percentagemPatamar(p.nome, INICIO_PLANO_2027), p.direta);
}
assert.equal(percentagemPatamar("COORDINATOR", INICIO_PLANO_2027), 67);
assert.equal(percentagemPatamar("SILVER", INICIO_PLANO_2027), 79);
assert.equal(percentagemPatamar(null, INICIO_PLANO_2027), null);
assert.equal(percentagemPatamar("DESCONHECIDO", INICIO_PLANO_2027), null);
assert.throws(() => percentagemPatamar("Júnior", "2027-02-30"));
for (const [p, categoria] of [[0, "sem"], [399.99, "sem"], [400, "especialista"], [749.99, "especialista"], [750, "pro"], [1249.99, "pro"], [1250, "elite"]] as const) assert.equal(qualificarViaComercial(p), categoria);
assert.equal(qualificarViaComercial(null), null); assert.throws(() => qualificarViaComercial(-1)); assert.throws(() => qualificarViaComercial(NaN));
assert.equal(percentagemDiretaPlano("Diretor", INICIO_PLANO_2027, "elite"), 75);
assert.equal(percentagemDiretaPlano("Ouro", INICIO_PLANO_2027, "elite"), 80);
assert.equal(percentagemDiretaPlano("Júnior", INICIO_PLANO_2027, "elite"), 60, "A via comercial só se aplica a partir de Coordenador");
assert.equal(percentagemDiretaPlano("Master", INICIO_PLANO_2027, null), 63);
assert.equal(percentagemDiretaPlano("Diretor", "2026-12-31", "elite"), 42, "A reserva anterior não passa ao regime novo por ter check-out em 2027");
assert.equal(percentagemDiretaPlano("Coordenador", INICIO_PLANO_2027, null), null, "Categoria ausente não significa ausência de qualificação");
assert.equal(percentagemDiretaPlano("Bronze", INICIO_PLANO_2027, null), 76, "Uma categoria desconhecida, limitada a 75%, não altera a taxa de carreira maior");
assert.equal(comissaoDiretaPlano(10000, 12, 60), 720); assert.equal(comissaoDiretaPlano(10000, 12, 70), 840); assert.equal(comissaoDiretaPlano(10000, 12, 80), 960);
assert.equal(comissaoDiretaPlano(500000, 12, 60), 36000, "Não reproduz o exemplo dos 44.400 € que ficou por confirmar");
assert.equal(comissaoDiretaPlano(0, 12, 60), 0); assert.equal(comissaoDiretaPlano(null, 12, 60), null); assert.equal(comissaoDiretaPlano(10000, 12, null), null);
assert.throws(() => comissaoDiretaPlano(100, 101, 60)); assert.throws(() => comissaoDiretaPlano(-1, 12, 60));
assert.deepEqual(objetivoComissaoPlano2027(500, 12, 60, 2), { bonus: 100, objetivoVendas: 400, vendasNecessarias: 5555.56 });
assert.equal(objetivoComissaoPlano2027(500, 12, 60)!.vendasNecessarias, 6944.45);
assert.equal(objetivoComissaoPlano2027(20, 0, null, 1)!.vendasNecessarias, 0);
assert.equal(objetivoComissaoPlano2027(null, 12, 60), null); assert.equal(objetivoComissaoPlano2027(500, 12, 60, null), null);
assert.equal(objetivoComissaoPlano2027(500, 0, 60)!.vendasNecessarias, null); assert.throws(() => objetivoComissaoPlano2027(500, 12, 60, 1.5));
assert(objetivoComissaoPlano2027(.01, 12, 60)!.vendasNecessarias! * .12 * .6 >= .01);
assert.equal(diferencialPatamares("Diretor", "Coordenador"), 5); assert.equal(diferencialPatamares("Bronze", "Sénior"), 15);
assert.equal(diferencialPatamares("Coordenador", "Diretor"), 0); assert.equal(diferencialPatamares("Diretor", null), null);
const parametros = { inicio: "2027-07-01", patamar: "Coordenador", vendas: 10000, margem: 12, fator: 1, pontos: [1250, 399, 750, 400, null] };
const ciclos = simularCiclosComerciais(parametros);
assert.deepEqual(ciclos.map(l => l.percentagem), [67, 75, 67, 72, 70], "A subida e a descida só se aplicam no ciclo seguinte; menos de 400 regressa à carreira");
assert.deepEqual(ciclos.map(l => l.comissao), [804, 900, 804, 864, 840]);
assert.deepEqual(ciclos.map(l => l.categoria), ["sem", "elite", "sem", "pro", "especialista"]);
assert.equal(ciclos[0]!.inicio, "2027-07-01"); assert.equal(ciclos[0]!.fim, "2028-06-29"); assert.equal(ciclos[1]!.inicio, "2028-06-30");
for (let i = 0; i < ciclos.length; i++) { assert.equal((Date.parse(ciclos[i]!.fim) - Date.parse(ciclos[i]!.inicio)) / 86400000 + 1, 365); if (i) assert.equal(Date.parse(ciclos[i]!.inicio) - Date.parse(ciclos[i - 1]!.fim), 86400000); }
assert.equal(ciclos.at(-1)!.seguinte, null);
assert(simularCiclosComerciais({ ...parametros, patamar: "Master" }).every(l => l.categoria === "sem" && l.percentagem === 63), "Os pontos simulados não promovem a carreira automaticamente");
assert(simularCiclosComerciais({ ...parametros, patamar: null }).every(l => l.categoria === null && l.percentagem === null && l.seguinte === null), "Patamar desconhecido não equivale a Júnior ou a ausência de qualificação");
const renovacoes = Array.from({ length: 6 }, (_, i) => aniversarioRenovacao(parametros.inicio, i));
const anuais = simularCiclosComerciais({ ...parametros, renovacoes });
assert.equal(anuais[0]!.fim, "2028-06-30"); assert.equal(anuais[1]!.inicio, "2028-07-01", "As datas anuais das FAQs não sofrem desvio no ano bissexto");
assert.equal(aniversarioRenovacao("2028-02-29", 1), "2029-02-28");
assert.deepEqual(anuais.map(l => l.percentagem), ciclos.map(l => l.percentagem));
assert.throws(() => simularCiclosComerciais({ ...parametros, renovacoes: [parametros.inicio] }));
const incompleto = simularCiclosComerciais({ ...parametros, vendas: null, pontos: [null, null] });
assert(incompleto.every(l => l.comissao === null)); assert.equal(incompleto[1]!.percentagem, null);
assert.deepEqual(simularCiclosComerciais({ ...parametros, fator: 2, pontos: [400, 400, 400] }).map(l => l.vendas), [10000, 20000, 40000]);
assert.throws(() => simularCiclosComerciais({ ...parametros, inicio: "2026-12-31" })); assert.throws(() => simularCiclosComerciais({ ...parametros, fator: -1 }));
assert.deepEqual(janelasBonus2027("2028-02-01"), { inicio: "2028-02-01", fimReservasTP: "2028-03-01", fimReservasPatrocinador: "2029-01-30" });
assert.throws(() => janelasBonus2027("2026-12-01"));
const bonus = { reservasTP30: 5000, reservasProprias365: 10000, checkoutsTP: 5000, checkoutsProprios: 10000 };
assert.equal(simularBonus2027(bonus), 50);
assert.equal(simularBonus2027({ ...bonus, reservasTP30: 8000, reservasProprias365: 15000 }), 50, "Bastam os primeiros check-outs que perfazem as metas");
assert.equal(simularBonus2027({ ...bonus, checkoutsTP: 4999.99 }), 0);
assert.equal(simularBonus2027({ ...bonus, checkoutsProprios: null }), null);
assert.throws(() => simularBonus2027({ ...bonus, checkoutsTP: 6000 }));

if (process.argv.includes("--db")) process.loadEnvFile(".env");
process.env.DATABASE_URL ||= "postgres://test:test@localhost/test";
const pool = db(), originalQuery = pool.query, em = "2026-12-29T12:00:00.000Z";
let conta: { nivel: string | null; pontos: string | null; estado: string | null; atualizado_em: string | null } | null = { nivel: "COORDINATOR", pontos: "100000", estado: "ACTIVE", atualizado_em: em };
let consultas = 0, falhar = false; const sqlPessoal = "select nivel, pontos, estado, atualizado_em from equipa_afiliados where email = $1";
pool.query = (async (sql: string, args: unknown[] = []) => { consultas++; assert.equal(sql, sqlPessoal); assert.deepEqual(args, [demo]); if (falhar) throw Error("Falha técnica simulada"); return { rows: conta ? [conta] : [] }; }) as typeof pool.query;
const pedir = (corpo: unknown, origem?: string) => POST(new Request("https://painel.example/api/consultor/nova-area/plano-carreira", { method: "POST", headers: { "Content-Type": "application/json", ...(origem ? { origin: origem } : {}) }, body: JSON.stringify(corpo) }));
try {
  for (const email of ["", "sem-arroba", "outra@example.test"]) assert.equal((await pedir({ email, acao: "consultar" })).status, 403);
  assert.equal((await pedir({ email: demo, acao: "consultar" }, "https://outro.example")).status, 403);
  assert.equal((await pedir({ email: demo, acao: "guardar" })).status, 400);
  assert.equal((await pedir({ email: demo, acao: "consultar", extra: "x".repeat(4200) })).status, 413);
  assert.equal(consultas, 0, "Verifica a conta de teste e o pedido antes de qualquer fonte");
  const resposta = await pedir({ email: " " + demo.toUpperCase() + " ", acao: "consultar", patamar: "Ouro", pontosPropriosCiclo: 1250 });
  assert.equal(resposta.headers.get("cache-control"), "private, no-store");
  const dados = await resposta.json(); assert.equal(dados.patamar, "Coordenador", "Pontos acumulados não promovem nem usam patamar fornecido pelo cliente");
  assert.equal(dados.pontosCarreira, 100000); assert.equal(dados.pontosPropriosCiclo, null); assert.equal(dados.categoriaComercialVigente, null); assert.equal(dados.inicioCiclo, null);
  conta = { nivel: null, pontos: null, estado: null, atualizado_em: null }; const ausente = await (await pedir({ email: demo, acao: "consultar" })).json();
  assert.equal(ausente.patamar, null); assert.equal(ausente.pontosCarreira, null); assert.equal(ausente.ativo, null);
  conta = null; assert.equal((await pedir({ email: demo, acao: "consultar" })).status, 403, "Também confirma a pertença real à equipa");
  falhar = true; assert.equal((await pedir({ email: demo, acao: "consultar" })).status, 500);
} finally { pool.query = originalQuery; await fecharDb(); }
if (process.argv.includes("--db")) {
  const { neon } = await import("@neondatabase/serverless"), sql = neon(process.env.DATABASE_URL!);
  const r = await sql.transaction([
    sql.query("create temp table equipa_afiliados (email text, nivel text, pontos numeric, estado text, atualizado_em timestamptz) on commit drop", []),
    sql.query("insert into equipa_afiliados values ($1, $2, $3, $4, $5), ($6, 'OURO', 999999, 'ACTIVE', $5)", [demo, "COORDINATOR", 100000, "ACTIVE", em, "outra@example.test"]),
    sql.query(sqlPessoal, [demo]),
  ]);
  assert.equal(r[2]!.length, 1); assert.equal(r[2]![0]!.nivel, "COORDINATOR"); assert.equal(Number(r[2]![0]!.pontos), 100000);
  console.log("OK DB: consulta privada executada em tabela temporária isolada, sem dados reais alterados.");
}
console.log("OK: transição por booking date, taxas e margem, ciclos de 365 dias, qualificação seguinte e descida, dados ausentes, diferenciais preservados, quatro condições do bónus, API só do piloto, pertença à equipa e sem escritas.");
