"use client";
import { useRef, useState } from "react";
import type { PedidoIntegracao } from "@/lib/integracao-tp";
import type { DadosFichaIntegracao } from "@/lib/integracao-tp-servidor";
import { usePainelPiloto } from "./use-painel-piloto";

export type EnviarIntegracao = (acao: string, dados: Record<string, unknown>, revisao?: number) => Promise<DadosFichaIntegracao | null>;
export const apiIntegracao = (admin: boolean) => admin ? "/api/admin/integracao" : "/api/consultor/nova-area/integracao";
/** Leitura e escrita de uma ficha; repetir o mesmo pedido após uma falha não duplica o registo. */
export function useFichaIntegracao(email: string | undefined, tpEmail: string, admin = false) {
  const painel = usePainelPiloto<DadosFichaIntegracao>(apiIntegracao(admin), email, { tpEmail });
  const [mensagem, setMensagem] = useState(""), pedidos = useRef(new Map<string, PedidoIntegracao>());
  const enviar: EnviarIntegracao = async (acao, payload, revisao = painel.dados?.estado.revisao ?? 0) => {
    const assinatura = JSON.stringify({ acao, payload, revisao }); let pedido = pedidos.current.get(assinatura);
    if (!pedido) { pedido = { acao, dados: payload, revisao, idPedido: crypto.randomUUID() }; pedidos.current.set(assinatura, pedido); }
    const novos = await painel.executar({ acao: "guardar", tpEmail, pedido });
    if (novos) { pedidos.current.delete(assinatura); setMensagem("Guardado."); }
    return novos;
  };
  return { ...painel, enviar, mensagem };
}
