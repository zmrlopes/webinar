import { verificarSegredoCron } from "@/lib/cron-auth";
import { processarResumoPushPercursos } from "@/lib/percursos-push";
export const maxDuration = 60;
export async function GET(request: Request) {
  const negado = verificarSegredoCron(request); if (negado) return negado;
  try { const resultado = await processarResumoPushPercursos(); return Response.json(resultado, { status: resultado.falhas ? 503 : 200 }); }
  catch { return Response.json({ erro: "Resumo temporariamente indisponível; o cron volta a tentar na janela autorizada." }, { status: 503 }); }
}
