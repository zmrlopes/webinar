import "./_env";
import { Pool, neonConfig } from "@neondatabase/serverless";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "../src/lib/demo";
import { reiniciarDemoNovoTP, registoReiniciavelDemo } from "../src/lib/demo-novo-tp-servidor";

neonConfig.webSocketConstructor = globalThis.WebSocket;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
try {
  if (!process.argv.includes("--aplicar")) {
    const { rows } = await pool.query("select chave from dashboard_config where chave like $1", [`%${demo}%`]);
    console.log(JSON.stringify({ conta: demo, registosAArquivar: rows.filter(r => registoReiniciavelDemo(r.chave)).length, aplicar: false }));
  } else {
    const q = await pool.connect();
    try { console.log(JSON.stringify(await reiniciarDemoNovoTP(q as unknown as Parameters<typeof reiniciarDemoNovoTP>[0]))); }
    finally { q.release(); }
  }
} finally { await pool.end(); }
