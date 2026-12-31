import "./_piloto";
import assert from "node:assert/strict";
import { db, fecharDb } from "../src/lib/db";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "../src/lib/demo";
import { categoriaMarketing, filtrarMarketing, juntarMarketing, type RecursoMarketing } from "../src/lib/marketing-piloto";
import { consultarMarketingPiloto, ErroMarketing } from "../src/lib/marketing-piloto-servidor";
import { POST } from "../app/api/consultor/nova-area/marketing/route";
import { seccaoEntradaNovaArea } from "../src/lib/consultor-navegacao";
assert.equal(categoriaMarketing("Promoção verão"), "promocoes"); assert.equal(categoriaMarketing("Promoções"), "promocoes");
assert.equal(categoriaMarketing("Guião de convite"), "guioes"); assert.equal(categoriaMarketing("Canva e Instagram", true), "formacoes");
assert.equal(categoriaMarketing("Mapa de faturação e comissões"), null);
assert.equal(seccaoEntradaNovaArea("?seccao=marketing", false), "inicio"); assert.equal(seccaoEntradaNovaArea("?seccao=marketing", false, true), "marketing");
const recurso: RecursoMarketing = { id: "d", titulo: "Guião de promoção", resumo: "Redes sociais", fonte: "documentos", categoria: "guioes", publicadoEm: null, caminho: "Marketing", destino: { tipo: "recurso", url: "/api/documentos/d" } };
assert.equal(filtrarMarketing([recurso], "guiao promocao", "guioes").length, 1);
assert.equal(filtrarMarketing([recurso], "", "formacoes").length, 0);
assert.equal(juntarMarketing({ itens: [recurso], fontesIndisponiveis: [] }, { itens: [], fontesIndisponiveis: ["documentos"] }).itens.length, 1);
assert.equal(juntarMarketing({ itens: [recurso], fontesIndisponiveis: [] }, { itens: [], fontesIndisponiveis: [] }).itens.length, 0, "Uma retirada confirmada não mantém o material antigo");
const request = (email: string, origin?: string) => new Request("http://localhost/api", { method: "POST", headers: { "Content-Type": "application/json", ...(origin ? { origin } : {}) }, body: JSON.stringify({ email }) });
assert.equal((await POST(request(demo, "https://fora.test"))).status, 403);
assert.equal((await POST(request("outro@example.test"))).status, 403);
if (process.argv.includes("--db")) await import("./_env");
process.env.DATABASE_URL ||= "postgres://test:test@localhost/test";
const pool = db(), originalQuery = pool.query, originalFetch = globalThis.fetch;
const pastaId = "00000000-0000-4000-8000-000000000010", docId = "00000000-0000-4000-8000-000000000011";
const docs = [
  { id: docId, titulo: "Guião de Instagram", nome: "guiao.pdf", tipo: "application/pdf", categoria: "Marketing", descricao: "Conteúdos para redes sociais", tamanho: 10, publicado: true, conhecimento_estado: "indexado", criado_em: new Date("2026-12-01T10:00:00Z"), pasta_id: pastaId, link_externo: null, estado: "pronto" },
  { id: "00000000-0000-4000-8000-000000000012", titulo: "Marketing privado", nome: "privado.pdf", tipo: "application/pdf", categoria: "Marketing", descricao: "PRIVADO", tamanho: 10, publicado: false, conhecimento_estado: "indexado", criado_em: new Date("2026-12-01T10:00:00Z"), pasta_id: pastaId, link_externo: null, estado: "pronto" },
  { id: "00000000-0000-4000-8000-000000000013", titulo: "Documento sem publicação", nome: "novo.pdf", tipo: "application/pdf", categoria: "Marketing", descricao: "EM_UPLOAD", tamanho: 10, publicado: true, conhecimento_estado: "indexado", criado_em: new Date("2026-12-01T10:00:00Z"), pasta_id: pastaId, link_externo: null, estado: "upload" },
];
const comunicados = [
  { id: "21", titulo: "Campanha verão", texto: "Promoção publicada", criado_em: new Date("2026-12-02T10:00:00Z"), visivel: true },
  { id: "22", titulo: "Promoção retirada", texto: "RETIRADO", criado_em: new Date("2026-12-02T10:00:00Z"), visivel: false },
];
const gravacoes = [
  { id: "gravacao-publica", titulo: "Canva ZXV", link: "https://youtu.be/abc123def45", categoria: "equipa", origem: "tropa-elite", curso: "Marketing ZXV", modulo: "Canva", data: "2026-12-02", min: 15, formador: "Equipa", visivel: true },
  { id: "gravacao-oculta", titulo: "PRIVADO ZXV", link: "https://youtu.be/abc123def46", categoria: "equipa", origem: "tropa-elite", curso: "Marketing ZXV", modulo: "Canva", data: "2026-12-01", min: 15, formador: "Equipa", visivel: false },
];
const planos: { sql: string; args: unknown[]; rows: unknown[] }[] = [];
let fonteEmErro = "", semMembro = false;
async function q(sql: string, args: unknown[] = []) {
  let rows: unknown[] = [];
  if (sql.startsWith("create temp table") || sql.startsWith("insert into")) { /* fixtures isoladas */ }
  else {
    assert(sql.trim().startsWith("select"), "O catálogo nunca grava termos, altera dados ou envia comunicações");
    if (fonteEmErro && sql.includes(fonteEmErro)) throw Error("Falha simulada");
    if (sql.includes("from equipa_afiliados")) rows = semMembro ? [] : [{ email: demo }];
    else if (sql.includes("from documentos where")) { assert(sql.includes("estado='pronto'") && sql.includes("and publicado")); rows = docs.filter(d => d.publicado && d.estado === "pronto").map(({ estado: _, ...d }) => d); }
    else if (sql.includes("from documentos_pastas")) rows = [{ id: pastaId, nome: "Marketing", total: 1 }];
    else if (sql.includes("from comunicados")) { assert(sql.includes("where visivel")); rows = comunicados.filter(c => c.visivel).map(({ visivel: _, ...c }) => c); }
    else if (sql.includes("starts_with(chave")) rows = gravacoes.map(valor => ({ valor }));
    else throw Error(`SQL inesperado: ${sql}`);
  }
  planos.push({ sql, args: structuredClone(args), rows: structuredClone(rows) }); return { rows, rowCount: rows.length };
}
try {
  await q("create temp table equipa_afiliados (email text primary key)"); await q("create temp table dashboard_config (chave text primary key, valor jsonb, atualizado_em timestamptz default now())");
  await q("create temp table documentos (id uuid primary key,titulo text,nome text,tipo text,categoria text,descricao text,tamanho bigint,publicado boolean,conhecimento_estado text,criado_em timestamptz,pasta_id uuid,link_externo text,estado text)");
  await q("create temp table documentos_pastas (id uuid primary key,nome text)"); await q("create temp table comunicados (id bigint primary key,titulo text,texto text,criado_em timestamptz,visivel boolean)");
  await q("insert into equipa_afiliados values ($1)", [demo]); await q("insert into documentos_pastas values ($1,'Marketing')", [pastaId]);
  for (const d of docs) await q("insert into documentos values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)", Object.values(d));
  for (const c of comunicados) await q("insert into comunicados values ($1,$2,$3,$4,$5)", Object.values(c));
  for (const g of gravacoes) await q("insert into dashboard_config (chave,valor) values ($1,$2::jsonb)", ["formacoes-gravadas:v1:" + g.id, JSON.stringify(g)]);
  pool.query = q as unknown as typeof pool.query; globalThis.fetch = (async () => { throw Error("Sem fontes externas ou envios."); }) as typeof fetch;
  const antes = planos.length; await assert.rejects(consultarMarketingPiloto("outra@example.test"), (e: unknown) => e instanceof ErroMarketing && e.status === 403); assert.equal(planos.length, antes);
  const dados = await consultarMarketingPiloto(demo);
  assert.deepEqual(dados.fontesIndisponiveis, []);
  const doc = dados.itens.find(i => i.id === `documento:${docId}`)!; assert(doc); assert(doc.destino.tipo === "recurso" && doc.destino.url.startsWith(`/api/documentos/${docId}?`), "Reutiliza o link privado existente");
  assert(dados.itens.some(i => i.id === "comunicado:21")); assert(!JSON.stringify(dados).includes("RETIRADO")); assert(!JSON.stringify(dados).includes("PRIVADO")); assert(!JSON.stringify(dados).includes("EM_UPLOAD"));
  assert(dados.itens.some(i => i.titulo === "Canva ZXV")); assert(!dados.itens.some(i => i.titulo === "PRIVADO ZXV"));
  fonteEmErro = "from documentos where"; const parcial = await consultarMarketingPiloto(demo); assert.deepEqual(parcial.fontesIndisponiveis, ["documentos"]); assert(juntarMarketing(dados, parcial).itens.some(i => i.id === doc.id)); fonteEmErro = "";
  semMembro = true; assert.equal((await POST(request(demo))).status, 403); semMembro = false;
  const r = await POST(request(` ${demo.toUpperCase()} `)); assert.equal(r.status, 200); assert.equal(r.headers.get("Cache-Control"), "private, no-store");
  console.log("OK: campanhas, materiais, guiões e cursos publicados, filtros com acentos, links privados, conta piloto antes das fontes, pertença à equipa, conteúdos retirados e fontes incompletas; sem escritas ou envios.");
} finally { pool.query = originalQuery; globalThis.fetch = originalFetch; await fecharDb(); }
if (process.argv.includes("--db")) {
  const { neon } = await import("@neondatabase/serverless"), sql = neon(process.env.DATABASE_URL!);
  // A consulta simulada de conta removida é verificada funcionalmente; a fixture SQL mantém a conta presente.
  const repetir = planos.filter(p => !(p.sql.includes("from equipa_afiliados") && p.rows.length === 0));
  const resultados = await sql.transaction(repetir.map(p => sql.query(p.sql.startsWith("create temp table") ? p.sql + " on commit drop" : p.sql, p.args)));
  function normalizar(v: unknown): unknown { if (v instanceof Date) return v.toISOString(); if (Array.isArray(v)) return v.map(normalizar); if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, normalizar(v)])); if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}[T ]\d{2}:/.test(v) && Number.isFinite(Date.parse(v))) return new Date(v).toISOString(); return v; }
  repetir.forEach((p, i) => { if (p.sql.startsWith("select")) assert.deepEqual(normalizar(resultados[i]), normalizar(p.rows), `SQL diferente no passo ${i}: ${p.sql.slice(0, 75)}`); });
  console.log(`OK DB: ${repetir.length} consultas só em tabelas temporárias; publicação, estados e links por fonte confirmados sem dados reais alterados.`);
}
