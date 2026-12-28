import { responderIntegracao } from "@/lib/integracao-tp-servidor";
export const maxDuration = 60;
// Basic Auth obrigatório no proxy de /api/admin.
export async function POST(request: Request) { return responderIntegracao(request, true); }
