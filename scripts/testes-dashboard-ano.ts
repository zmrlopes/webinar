/** Passagem de ano do Dashboard Negócio com dados inventados, sem base de dados. */
import assert from "node:assert/strict";
import { abrirAno, anoDoTexto, fatorAtual, normalizarMapas, referenciasAno, type EstadoAnual } from "../src/lib/dashboard-ano";
import { calcularAnos } from "../src/lib/dashboard-calcular";
import { periodosAPedir } from "../src/lib/dashboard-sincronizar";
import { anosReservasAPedir, calcularAno, juntarAnos } from "../src/lib/reservas-medias";

{
  const metrica = (label: string, delta_pct: number | null, a = 10, b = 15) => ({ label, delta_pct, monthly_recent: { "2025": [a], "2026": [b], "2027": [0] } });
  const com = (...m: ReturnType<typeof metrica>[]) => fatorAtual({ years_recent: [2025, 2026, 2027], metrics: Object.fromEntries(m.map((x) => [x.label, x])) } as unknown as Parameters<typeof fatorAtual>[0]);
  assert.deepEqual(com(metrica("A", 30), metrica("B", 90), metrica("C", null)), { fator: 1.6, metricas: ["A", "B"], anoCompleto: false }, "Sem comparação não conta como 0%");
  assert.equal(com(metrica("A", -20)).fator, 0.8); assert.deepEqual(com(metrica("A", null)), { fator: 1.5, metricas: ["A"], anoCompleto: true });
  assert.equal(com(metrica("A", null, 0, 0)).fator, 1);
}
const doze = (v: number) => Array<number>(12).fill(v);
const metrica = (label: string) => ({
  label, unit: "num", decimals: 0, monthly_recent: { "2024": doze(5), "2025": doze(10), "2026": [...doze(20).slice(0, 11), 7] },
  ytd_2026: 227, ytd_2025: 115, delta_pct: 97, last_month_2026: 7, last_month_2025: 5, projection_values: [227],
});
const mapas = normalizarMapas({
  months: [], years_recent: [2024, 2025, 2026], projection_years: [2026, 2027, 2028, 2029, 2030, 2031], ytd_through_idx: 11, ytd_partial_day: 28,
  metrics: Object.fromEntries(["faturacao", "comissoes", "pontos", "consultores"].map((k) => [k, metrica(k)])),
  com_hist: [], com_outras: { "2026": doze(1) }, pat_escaloes: [], pat_ate: "", pat_meses_2026: 11.9,
  pat_linhas: [{ u: "eu", n: "Eu", lvl: "Bronze", p: 1000, a: 227, eu: true }, { u: "ana", n: "Ana", lvl: "Master", p: 80, a: 50 }],
})!;
assert.equal(mapas.metrics.pontos!.ytd_atual, 227); assert.equal(mapas.pat_meses, 11.9); assert(!("ytd_2026" in mapas.metrics.pontos!));
assert.deepEqual(normalizarMapas(mapas), mapas, "Normalizar duas vezes não muda nada");
const guardado: EstadoAnual = {
  mapas,
  linha_direta: { meses: [], geral: [], ate: "", linhas: [{ u: "ana", n: "Ana", c: "v", m: doze(1) }], anos: [{ ano: 2025, diretos: 1, geral: 1, eq: 1, pessoais: 0 }, { ano: 2026, diretos: 1, geral: 1, eq: 1, pessoais: 0, parcial: true }], hist: [{ u: "ana", n: "Ana", v: [3, 12] }] },
  incentivos: { escaloes: { "1": [1, 2] }, junior: 1, ate: "", meses: ["", "Janeiro"], linhas: [{ m: 1, t: "F", u: "ana", n: "Ana", v: 1, p: 1, c: "T", pr: "Tablet" }], metaFat: 250, metaDir: 30, anualFat: [], anualDir: [] },
  core_rank: { ate: "", meses: [], parcial: true, meta: { vendas: 3000, novos: 3, novoMin: 1000 }, consultores: [{ u: "ana", n: "Ana", v: doze(1), novos: [] }] },
};
const pessoa = (username: string, sales: number, points: number, creationDate: string, upline: string) => ({ user: { username, name: username, email: `${username}@x.pt`, level: 3, creationDate }, upline: { username: upline }, stats: { sales, points } });
const lista = (total: { sales: number; points: number; subscriptions: number }, ana: number, nova: number) => {
  const content = [pessoa("ana", ana, ana / 10, "2020-01-01", "raiz"), pessoa("nova", nova, nova / 10, "2026-12-20", "ana"), pessoa("jan", 0, 0, "2027-01-02", "ana")];
  return { corpo: { list: { content, totalElements: 3 }, stats: total } };
};
const mov = (v: number) => ({ corpo: { content: [{ state: "confirmed", commissions: v }, { state: "pending", commissions: 999 }] } });

assert.deepEqual(referenciasAno(2026, "2026-12-31"), ["2026-12-31"]);
assert.deepEqual(referenciasAno(2026, "2027-01-03"), ["2026-12-31", "2027-01-03"]);
assert.deepEqual(referenciasAno(2025, "2027-02-01"), ["2025-12-31", "2026-12-31", "2027-02-01"]);
const hoje = "2027-01-03";
const periodos = referenciasAno(2026, hoje).flatMap((r, i) => periodosAPedir(r, i ? 1 : 12));
assert.equal(new Set(periodos.map((p) => p.chave)).size, periodos.length, "Sem pedidos repetidos");
assert.deepEqual(periodos.find((p) => p.chave === "mes-2026-12"), { chave: "mes-2026-12", inicio: "2026-12-01", fim: "2026-12-31" });
assert.deepEqual(periodos.find((p) => p.chave === "mes-2027-01"), { chave: "mes-2027-01", inicio: "2027-01-01", fim: hoje });
assert.deepEqual(periodos.find((p) => p.chave === "parcial-2026-01"), { chave: "parcial-2026-01", inicio: "2026-01-01", fim: "2026-01-03" });

const bruto: Record<string, { corpo: unknown }> = {
  "equipa:p0": lista({ sales: 0, points: 0, subscriptions: 0 }, 9000, 1500), "falhas": { corpo: [] },
  "equipa-ano-2026:p0": lista({ sales: 240, points: 240, subscriptions: 1 }, 700, 900), "equipa-ano-2027:p0": lista({ sales: 9, points: 9, subscriptions: 1 }, 30, 600),
  "equipa-mes-2026-12:p0": lista({ sales: 20, points: 20, subscriptions: 20 }, 100, 900), "equipa-mes-2027-01:p0": lista({ sales: 9, points: 9, subscriptions: 1 }, 30, 600),
  "equipa-parcial-2025-12:p0": lista({ sales: 10, points: 10, subscriptions: 10 }, 0, 0), "equipa-parcial-2026-01:p0": lista({ sales: 3, points: 3, subscriptions: 2 }, 0, 0),
  "movimentos-mes-2026-12:p0": mov(20), "movimentos-parcial-2025-12:p0": mov(10), "movimentos-mes-2027-01:p0": mov(4), "movimentos-parcial-2026-01:p0": mov(2),
  "equipa-controlo-2026-11:p0": lista({ sales: 20, points: 20, subscriptions: 20 }, 0, 0), "movimentos-controlo-2026-11:p0": mov(20),
};
const antes = JSON.stringify(guardado);
const r = calcularAnos(bruto, periodos, guardado, hoje);
assert.equal(JSON.stringify(guardado), antes, "Não altera o que está guardado");
assert.equal(r.arquivos.length, 1);
const [ano, fechado] = r.arquivos[0]!;
assert.equal(ano, 2026); assert.equal(fechado.mapas!.metrics.faturacao!.monthly_recent["2026"]![11], 20, "Dezembro fecha com o mês completo");
assert.equal(fechado.mapas!.metrics.faturacao!.ytd_atual, 240); assert.equal(fechado.mapas!.pat_meses, 12);
assert.equal(fechado.incentivos!.linhas.length, 1, "Os prémios do ano ficam no arquivo");
assert.equal(fechado.core_rank!.consultores[0]!.v.length, 12); assert.equal(fechado.linha_direta!.anos.at(-1)!.parcial, false);
assert.deepEqual(fechado.core_rank!.consultores.find((c) => c.u === "ana")!.novos.map((n) => [n.u, n.s]), [["nova", 900]], "Vendas de janeiro não contam para 2026");
const m = r.novos.mapas!;
assert.deepEqual(m.years_recent, [2025, 2026, 2027]); assert.equal(m.projection_years[0], 2026);
assert.equal(m.metrics.faturacao!.ytd_atual, 9); assert.equal(m.metrics.faturacao!.ytd_anterior, 3); assert.equal(m.metrics.comissoes!.mes_atual, 4);
assert.deepEqual(m.metrics.faturacao!.monthly_recent["2024"], doze(5), "O histórico mensal mantém-se");
assert.equal(m.pat_linhas[0]!.p, 1000 + (240 - 227) + 9); assert.equal(m.pat_linhas[0]!.aAnterior, 240); assert.equal(m.pat_ate, "3 de Janeiro de 2027");
assert.deepEqual(r.novos.linha_direta!.anos.map((a) => a.ano), [2025, 2026, 2027]); assert(r.novos.linha_direta!.hist.every((h) => h.v.length === 3));
assert.deepEqual(r.novos.incentivos!.linhas, []); assert(r.novos.incentivos!.emPausa); assert(!fechado.incentivos!.emPausa); assert.equal(anoDoTexto(fechado.incentivos!.ate), 2026);
assert(r.novos.core_rank!.emPausa); assert(!fechado.core_rank!.emPausa); assert.deepEqual(r.novos.core_rank!.consultores, []);

for (const estragar of [(b: typeof bruto) => { delete b["movimentos-mes-2026-12:p0"]; }, (b: typeof bruto) => { b.falhas = { corpo: ["Movimentos mes-2026-12: erro"] }; }, (b: typeof bruto) => { delete b["equipa-mes-2027-01:p0"]; }]) {
  const b = structuredClone(bruto); estragar(b);
  const f = calcularAnos(b, periodos, guardado, hoje);
  assert.deepEqual([Object.values(f.novos).every((v) => v === null), f.arquivos.length], [true, 0], "Recolha incompleta não passa de ano nem arquiva");
  assert(f.avisos.some((a) => a.startsWith("Passagem de ano")));
}
// Já em 2027, a atualização seguinte não volta a arquivar.
const seguinte = calcularAnos(bruto, periodosAPedir(hoje, 1), r.novos, hoje);
assert.equal(seguinte.arquivos.length, 0); assert.deepEqual(seguinte.novos.mapas, m);
assert.deepEqual(abrirAno({ mapas: null, linha_direta: null, incentivos: null, core_rank: null }, 2027), { mapas: null, linha_direta: null, incentivos: null, core_rank: null });
const arvore = { raiz: { v: 10, a: 5, f: [] }, nos: [], ate: "2026-12-31" };
assert.deepEqual(anosReservasAPedir(juntarAnos(null, [calcularAno(2026, arvore, "2026-12-31")], "2026-12-31"), 2027).slice(-2), [2026, 2027], "O último dia do ano ainda é parcial");
assert.equal(calcularAno(2026, arvore, "2027-01-01").parcial, false);
console.log("OK: dezembro fechado com o mês completo, ano arquivado, ano novo aberto sem perder histórico e nada muda se a recolha falhar");
