import assert from "node:assert/strict";
import { db, fecharDb } from "../src/lib/db";
import { notificarNovidadeEquipa } from "../src/lib/notificacoes-novidades";
import type { AvisoPush } from "../src/lib/push";

async function main() {
  process.env.DATABASE_URL ||= "postgres://test:test@localhost/test";
  const pool = db(), originalQuery = pool.query;
  const registos = new Map<string, unknown>();
  const equipaComPush = ["ana@example.com", "bruno@example.com"];
  pool.query = (async (sql: string, args: unknown[] = []) => {
    if (sql.startsWith("insert into dashboard_config")) {
      const chave = String(args[0]);
      if (registos.has(chave)) return { rows: [] };
      registos.set(chave, JSON.parse(String(args[1])));
      return { rows: [{ chave }] };
    }
    if (sql.startsWith("select distinct equipa_afiliados.email")) {
      return { rows: equipaComPush.map(email => ({ email })) };
    }
    throw new Error(`Consulta inesperada: ${sql}`);
  }) as typeof pool.query;

  const aviso: AvisoPush = { titulo: "Nova sondagem da equipa", corpo: "Teste", url: "/consultor/nova-area?seccao=eventos-presenciais" };
  const enviados: { email: string; aviso: AvisoPush }[] = [];
  const enviarFalso = async (email: string, aviso: AvisoPush) => { enviados.push({ email, aviso }); };

  try {
    await notificarNovidadeEquipa("sondagem-teste", aviso, enviarFalso);
    assert.deepEqual(enviados.map(e => e.email).sort(), ["ana@example.com", "bruno@example.com"], "A primeira chamada notifica toda a equipa com push ativo");
    assert.deepEqual(enviados[0]!.aviso, aviso);

    enviados.length = 0;
    await notificarNovidadeEquipa("sondagem-teste", aviso, enviarFalso);
    assert.equal(enviados.length, 0, "Chamadas seguintes para a mesma novidade não voltam a enviar");

    // Uma falha ao enviar a uma pessoa não impede as outras nem rebenta a chamada.
    registos.clear(); enviados.length = 0;
    const enviarComFalha = async (email: string, aviso: AvisoPush) => {
      if (email === "ana@example.com") throw new Error("falha simulada");
      enviados.push({ email, aviso });
    };
    const logOriginal = console.error; console.error = () => {};
    try { await notificarNovidadeEquipa("sondagem-outra", aviso, enviarComFalha); }
    finally { console.error = logOriginal; }
    assert.deepEqual(enviados.map(e => e.email), ["bruno@example.com"], "A falha de uma pessoa não bloqueia as restantes");

    // Novidades diferentes são independentes entre si.
    enviados.length = 0;
    await notificarNovidadeEquipa("sondagem-terceira", aviso, enviarFalso);
    assert.equal(enviados.length, 2, "Uma novidade nova volta a notificar toda a equipa");

    console.log("OK: notificação única por novidade, sem repetir, privada à equipa com push ativo, e falhas isoladas por pessoa.");
  } finally { pool.query = originalQuery; await fecharDb(); }
}
main().catch(erro => { console.error(erro); process.exitCode = 1; });
