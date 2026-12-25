import { responderPercursoCore } from "@/lib/core-rank-acompanhamento-http";
export async function POST(request: Request) { return responderPercursoCore(request); }
