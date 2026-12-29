import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { temDashboard2027 } from "@/lib/dashboard-tp-2027";
import { indicePatamar, ESCADA_PATAMARES } from "@/lib/patamares-carreira";
import type { PerfilPlano2027 } from "@/lib/plano-carreira-2027";

/** Consulta privada do piloto. Nenhum campo de ciclo é inferido dos pontos da organização. */
export async function POST(request: Request) {
  const json = (corpo: unknown, status = 200) => NextResponse.json(corpo, { status, headers: { "Cache-Control": "private, no-store" } });
  if (request.headers.get("origin") && request.headers.get("origin") !== new URL(request.url).origin) return json({ erro: "Origem não permitida." }, 403);
  if (Number(request.headers.get("content-length") ?? 0) > 4096) return json({ erro: "Pedido demasiado grande." }, 413);
  const texto = await request.text(); if (texto.length > 4096) return json({ erro: "Pedido demasiado grande." }, 413);
  let corpo; try { corpo = JSON.parse(texto); } catch { return json({ erro: "Pedido inválido." }, 400); }
  const email = typeof corpo?.email === "string" ? corpo.email.trim().toLowerCase() : "";
  if (!temDashboard2027(email)) return json({ erro: "Plano de carreira 2027 reservado à conta de teste." }, 403);
  if (corpo.acao !== "consultar") return json({ erro: "Apenas consulta disponível." }, 400);
  try {
    const { rows } = await db().query<{ nivel: string | null; pontos: string | null; estado: string | null; atualizado_em: Date | string | null }>("select nivel, pontos, estado, atualizado_em from equipa_afiliados where email = $1", [email]);
    const conta = rows[0]; if (!conta) return json({ erro: "Conta não encontrada na equipa." }, 403);
    const i = indicePatamar(conta.nivel), p = conta.pontos === null || String(conta.pontos).trim() === "" ? NaN : Number(conta.pontos);
    const em = conta.atualizado_em === null ? NaN : new Date(conta.atualizado_em).getTime();
    const dados: PerfilPlano2027 = { patamar: i < 0 ? null : ESCADA_PATAMARES[i]!.nome, pontosCarreira: Number.isFinite(p) && p >= 0 ? p : null,
      ativo: conta.estado === null ? null : conta.estado === "ACTIVE", atualizadoEm: Number.isFinite(em) ? new Date(em).toISOString() : null,
      inicioCiclo: null, pontosPropriosCiclo: null, categoriaComercialVigente: null };
    return json(dados);
  } catch { return json({ erro: "Não foi possível atualizar o plano. Tenta novamente." }, 500); }
}
