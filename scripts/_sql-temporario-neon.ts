/** Transporte alternativo só dos testes: mesmas consultas numa transação temporária. */
export async function executarPlanosTemporariosNeon(planos: { sql: string; args: unknown[] }[]) {
  const { Pool, neonConfig } = await import("@neondatabase/serverless");
  neonConfig.webSocketConstructor = globalThis.WebSocket;
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 20000 });
  const q = await pool.connect(), resultados: unknown[][] = [];
  try {
    await q.query("begin");
    for (const p of planos) resultados.push((await q.query(p.sql.startsWith("create temp table") ? p.sql + " on commit drop" : p.sql, p.args)).rows);
    await q.query("commit"); return resultados;
  } catch (e) { await q.query("rollback").catch(() => {}); throw e; }
  finally { q.release(); await pool.end(); }
}
