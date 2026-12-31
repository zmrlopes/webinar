import "./_piloto";
import assert from "node:assert/strict";
import { db, fecharDb } from "../src/lib/db";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "../src/lib/demo";
import { configuracaoInicialPercursos, ErroIndividual } from "../src/lib/percursos-individuais";
import { janelaResumoPercursos, processarResumoPushPercursos, PREFIXO_PUSH_PERCURSOS } from "../src/lib/percursos-push";
import { GET } from "../app/api/cron/percursos/route";

for (const instante of ["2026-12-27T10:00:00Z", "2027-03-28T09:00:00Z", "2027-07-04T09:55:00Z", "2027-10-31T10:00:00Z"]) assert(janelaResumoPercursos(new Date(instante)), instante);
for (const instante of ["2026-12-27T09:59:00Z", "2027-03-28T10:00:00Z", "2027-07-04T10:00:00Z", "2027-10-31T09:00:00Z", "2026-12-26T10:00:00Z"]) assert.equal(janelaResumoPercursos(new Date(instante)), null, instante);
const segredo = process.env.CRON_SECRET; process.env.CRON_SECRET = "teste";
assert.equal((await GET(new Request("http://localhost/api/cron/percursos"))).status, 401);
if (segredo === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = segredo;
let consultasFora = 0;
assert.equal((await processarResumoPushPercursos({ agora: new Date("2026-12-26T10:00:00Z"), consultar: async () => { consultasFora++; throw Error(); } })).estado, "fora-do-horario"); assert.equal(consultasFora, 0);
if (process.argv.includes("--db")) await import("./_env");
process.env.DATABASE_URL ||= "postgres://test:test@localhost/test";
const pool = db(), originalQuery = pool.query, mentor = "mentor@example.test", memoria = new Map<string, Record<string, unknown>>(), planos: { sql: string; args: unknown[]; rows: unknown[] }[] = [];
async function q(sql: string, args: unknown[] = []) {
  let rows: unknown[] = [];
  if (sql.startsWith("create temp table") || sql.startsWith("insert into equipa_afiliados")) { /* fixture */ }
  else if (sql.startsWith("with recursive linha")) rows = [{ email: mentor }, { email: demo }];
  else if (sql.startsWith("insert into dashboard_config")) { if (!memoria.has(String(args[0]))) memoria.set(String(args[0]), JSON.parse(String(args[1]))); }
  else if (sql.startsWith("update dashboard_config")) {
    const chave = String(args[0]), d = memoria.get(chave)!;
    if (sql.includes("returning valor")) {
      if (d.estado === "pendente" && Number(d.tentativas) < 3) { d.estado = "a-enviar"; d.token = args[1]; d.reservaAte = "2099-01-01T00:00:00Z"; rows = [{ valor: structuredClone(d) }]; }
    } else if (d.token === args[1]) { d.estado = args[2]; d.tentativas = Number(d.tentativas) + 1; d.atualizadoEm = args[3]; delete d.token; delete d.reservaAte; }
  } else throw Error(`SQL inesperado: ${sql}`);
  planos.push({ sql, args: structuredClone(args), rows: structuredClone(rows) }); return { rows, rowCount: rows.length };
}
const configuracao = { ...configuracaoInicialPercursos(), pushResumo: true, mentor };
let ligado = true, recusado = "", modo: "ok" | "falha" | "sem-subscricao" = "ok";
const entregas: { email: string; aviso: unknown }[] = [];
const consultar: NonNullable<Parameters<typeof processarResumoPushPercursos>[0]>["consultar"] = async ator => {
  if (!ator.admin && ator.email === recusado) throw new ErroIndividual("Acesso retirado.", 403);
  return { configuracao: { ...configuracao, pushResumo: ligado }, mentor, papel: ator.admin ? "admin" : ator.email === demo ? "tp" : "mentor" };
};
const enviar: NonNullable<Parameters<typeof processarResumoPushPercursos>[0]>["enviar"] = async (email, aviso) => {
  entregas.push({ email, aviso }); return { configurado: true, enviadas: modo === "ok" ? 1 : 0, falhas: modo === "falha" ? 1 : 0 };
};
try {
  await q("create temp table equipa_afiliados (email text primary key, upline_email text)"); await q("create temp table dashboard_config (chave text primary key, valor jsonb, atualizado_em timestamptz default now())");
  await q("insert into equipa_afiliados (email, upline_email) values ($1,$2)", [mentor, null]); await q("insert into equipa_afiliados (email, upline_email) values ($1,$2)", [demo, mentor]);
  pool.query = q as unknown as typeof pool.query;
  const executar = (data = "2026-12-27T10:00:00Z") => processarResumoPushPercursos({ agora: new Date(data), enviar, consultar });
  ligado = false; assert.equal((await executar()).estado, "desativado"); assert.equal(entregas.length, 0); ligado = true;
  assert.equal((await executar()).enviadas, 2); await executar(); assert.equal(entregas.length, 2, "Cada destinatário recebe só um resumo da semana");
  for (const e of entregas) { assert([demo, mentor].includes(e.email)); const a = e.aviso as { corpo: string; url: string; tag: string }; assert(!/vendas|€|bloqueio|cliente/i.test(a.corpo), "Sem números privados no ecrã bloqueado"); assert(a.tag.endsWith("2026-12-27")); assert(a.url.startsWith("/consultor/nova-area")); }
  modo = "falha"; assert.equal((await executar("2027-01-03T10:00:00Z")).falhas, 2);
  const anteriores = entregas.length; modo = "ok"; assert.equal((await executar("2027-01-03T10:05:00Z")).enviadas, 2); await executar("2027-01-03T10:10:00Z"); assert.equal(entregas.length, anteriores + 2);
  recusado = mentor; const antes = entregas.length; await executar("2027-01-10T10:00:00Z"); assert.equal(entregas.length, antes + 1); assert.equal(memoria.get(`${PREFIXO_PUSH_PERCURSOS}2027-01-10:${mentor}`)?.estado, "cancelado", "Acesso é revalidado antes do envio"); recusado = "";
  modo = "sem-subscricao"; await executar("2027-01-17T10:00:00Z"); const sem = entregas.length; await executar("2027-01-17T10:05:00Z"); assert.equal(entregas.length, sem);
  modo = "falha"; for (let i = 0; i < 4; i++) await executar(`2027-01-24T10:${String(i * 5).padStart(2, "0")}:00Z`);
  assert.equal(memoria.get(`${PREFIXO_PUSH_PERCURSOS}2027-01-24:${demo}`)?.tentativas, 3, "Tentativas limitadas");
  console.log("OK: domingo 10h Lisboa no inverno/verão, cron autenticado, piloto e liderança atual, deduplicação por semana/destinatário, acesso retirado, subscrições ausentes, falhas e repetição limitada; todos os pushes simulados, sem envios reais.");
} finally { pool.query = originalQuery; await fecharDb(); }
if (process.argv.includes("--db")) {
  const { neon } = await import("@neondatabase/serverless"), sql = neon(process.env.DATABASE_URL!);
  const resultados = await sql.transaction(planos.map(p => sql.query(p.sql.startsWith("create temp table") ? p.sql + " on commit drop" : p.sql, p.args)));
  const normalizar = (v: unknown): unknown => Array.isArray(v) ? v.map(normalizar) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== "reservaAte").sort(([a],[b]) => a.localeCompare(b)).map(([k, valor]) => [k, normalizar(valor)])) : v;
  for (const [i,p] of planos.entries()) if (p.sql.startsWith("with recursive") || p.sql.includes("returning valor")) assert.deepEqual(normalizar(resultados[i]), normalizar(p.rows), `SQL diferente no passo ${i}`);
  console.log(`OK DB: ${planos.length} consultas reais em tabelas temporárias, sem alterar subscrições ou enviar notificações.`);
}
