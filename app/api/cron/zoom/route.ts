import { verificarSegredoCron } from "@/lib/cron-auth";
import { sincronizarContaZoom } from "@/lib/zoom-conta-servidor";
export const maxDuration = 60;
export async function GET(request: Request) {
  const negado = verificarSegredoCron(request); if (negado) return negado;
  try { return Response.json(await sincronizarContaZoom(), { headers: { "Cache-Control": "no-store" } }); }
  catch { return Response.json({ erro: "Não foi possível atualizar o Zoom. Os últimos dados mantêm-se." }, { status: 503 }); }
}
