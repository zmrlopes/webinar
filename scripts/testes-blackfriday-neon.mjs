// Node 24+. Mesmo teste de integração, pelo transporte TLS WebSocket oficial da Neon.
import "./_env.ts";
import { registerHooks } from "node:module";
const bridge = new URL("./pg-neon-teste.mjs", import.meta.url).href;
registerHooks({ resolve(specifier, context, nextResolve) {
  return specifier === "pg" ? { url: bridge, shortCircuit: true } : nextResolve(specifier, context);
} });
process.argv.push("--db");
await import("./testes-blackfriday.ts");
