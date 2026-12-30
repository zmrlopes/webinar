import { contaInicialDemo, SQL_DEMO_NOVO_TP, type SimulacaoNovoTP } from "@/lib/demo-novo-tp";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { temAcessoNovaArea } from "@/lib/consultor-nova-area-servidor";
import { calcularJornadaConsultor } from "@/lib/consultor-jornada";
import { obterJornadaEquipa } from "@/lib/consultor-jornada-servidor";

/** Resumo privado da jornada; o detalhe só percorre a descendência da própria conta. */
export async function POST(request: Request): Promise<Response> {
  const corpo = await request.json().catch(() => null);
  const email = typeof corpo?.email === "string" ? corpo.email.trim().toLowerCase() : "";
  const json = (dados: unknown, status = 200) => NextResponse.json(dados, {status, headers: {"Cache-Control": "private, no-store"}});
  try {
    if (!(await temAcessoNovaArea(email))) return json({erro: "Acesso reservado à equipa."}, 403);
    const {rows} = await db().query<{simulacao?: SimulacaoNovoTP; nivel: string | null; pontos: string | null; atualizado_em: Date | null}>(
      `select nivel, pontos, atualizado_em, ${SQL_DEMO_NOVO_TP} as simulacao from equipa_afiliados where email = $1`, [email],
    );
    if (!rows[0]) return json({erro: "Não encontrámos esta conta na equipa."}, 403);
    const membro = contaInicialDemo(email, rows[0]).conta;
    const jornada = calcularJornadaConsultor(membro.nivel, membro.pontos, membro.atualizado_em);
    if (jornada.estrutura || corpo.detalhe === true) {
      const detalhe = await obterJornadaEquipa(email, corpo.detalhe === true);
      if (!detalhe) return json({erro: "Não encontrámos esta conta na equipa."}, 403);
      return json({jornada: detalhe.jornada, ...(corpo.detalhe === true ? {detalhe} : {})});
    }
    return json({jornada});
  } catch (erro) {
    console.error("Falha ao carregar a jornada do consultor:", erro);
    return json({erro: "Não foi possível atualizar os teus pontos. Tenta novamente."}, 500);
  }
}
