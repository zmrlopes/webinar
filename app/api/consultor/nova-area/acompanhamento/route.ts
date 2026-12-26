import { responderIndividual } from "@/lib/percursos-individuais-servidor";
export const maxDuration = 60;
export async function POST(request: Request) { return responderIndividual(request); }
