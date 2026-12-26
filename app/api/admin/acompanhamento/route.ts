import { responderIndividual } from "@/lib/percursos-individuais-servidor";
export const maxDuration = 60;
// Basic Auth obrigatório no proxy de /api/admin.
export async function POST(request: Request) { return responderIndividual(request, true); }
