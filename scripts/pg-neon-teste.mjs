// Adaptador usado apenas pelo processo dos testes isolados; não altera src/lib/db.ts.
import { Pool, neonConfig } from "@neondatabase/serverless";
neonConfig.webSocketConstructor = globalThis.WebSocket;
export { Pool };
