import { responderPercursoCore } from "@/lib/core-rank-acompanhamento-http";
// A autenticação de /api/admin é aplicada pelo proxy.
export async function POST(request: Request) { return responderPercursoCore(request, true); }
