import { responderIntegracao } from "@/lib/integracao-tp-servidor";
export const maxDuration = 60;
export async function POST(request: Request) { return responderIntegracao(request); }
