"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export function usePainelPiloto<T>(api: string, email?: string, parametros: Record<string, unknown> = {}, ativo = true, intervaloMs = 60_000) {
  const [dados, setDados] = useState<T | null>(null), [erro, setErro] = useState("");
  const [aCarregar, setACarregar] = useState(true), [aGuardar, setAGuardar] = useState(false);
  const geracao = useRef(0), leitura = useRef<AbortController | null>(null), ocupado = useRef(false), montado = useRef(true);
  /** Mensagem da última falha, disponível antes de um novo render para quem encadeia gravações. */
  const ultimoErro = useRef({ mensagem: "", status: 0 });
  const consulta = JSON.stringify(parametros);
  /** A ficha consultada acompanha também as gravações, para nunca escrever noutra. */
  const tpEmail = typeof parametros.tpEmail === "string" ? parametros.tpEmail : undefined;
  const pedir = useCallback(async (corpo: Record<string, unknown>, signal: AbortSignal) => {
    const r = await fetch(api, { method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store", signal, body: JSON.stringify({ email, tpEmail, ...corpo }) });
    const c = await r.json().catch(() => null);
    if (!r.ok) {
      if ([401, 403].includes(r.status) && montado.current) setDados(null);
      ultimoErro.current = { mensagem: c?.erro ?? "Não foi possível atualizar os dados.", status: r.status };
      throw Error(ultimoErro.current.mensagem);
    }
    if (!c || typeof c !== "object") throw Error("A resposta ficou incompleta. Tenta novamente.");
    return c as T;
  }, [api, email, tpEmail]);
  const carregar = useCallback(async (): Promise<T | null> => {
    if (!ativo || ocupado.current || (leitura.current && !leitura.current.signal.aborted)) return null;
    leitura.current?.abort(); const controller = new AbortController(); leitura.current = controller;
    const numero = ++geracao.current, tempo = window.setTimeout(() => controller.abort("demora"), 20_000);
    try {
      const novos = await pedir({ acao: "consultar", ...JSON.parse(consulta) }, controller.signal);
      if (numero === geracao.current && montado.current) { setDados(novos); setErro(""); }
      return novos;
    } catch (e) {
      if (numero === geracao.current && montado.current && (!controller.signal.aborted || controller.signal.reason === "demora")) setErro(controller.signal.reason === "demora" ? "A ligação demorou demasiado. Tenta novamente." : e instanceof Error ? e.message : "Falha de ligação.");
      return null;
    } finally { window.clearTimeout(tempo); if (leitura.current === controller) leitura.current = null; if (numero === geracao.current && montado.current) setACarregar(false); }
  }, [ativo, consulta, pedir]);
  useEffect(() => {
    montado.current = true; setDados(null); setErro(""); setACarregar(true);
    return () => { montado.current = false; ++geracao.current; leitura.current?.abort(); };
  }, [api, email, consulta]);
  useEffect(() => {
    void carregar(); const atualizar = () => { if (document.visibilityState === "visible") void carregar(); };
    const intervalo = window.setInterval(atualizar, intervaloMs);
    window.addEventListener("focus", atualizar); document.addEventListener("visibilitychange", atualizar);
    return () => { window.clearInterval(intervalo); window.removeEventListener("focus", atualizar); document.removeEventListener("visibilitychange", atualizar); leitura.current?.abort(); };
  }, [carregar, intervaloMs]);
  const executar = async (corpo: Record<string, unknown>): Promise<T | null> => {
    if (ocupado.current) return null;
    ocupado.current = true; ++geracao.current; leitura.current?.abort(); setAGuardar(true); setErro(""); ultimoErro.current = { mensagem: "A ligação falhou.", status: 0 };
    const controller = new AbortController(), tempo = window.setTimeout(() => controller.abort(), 20_000);
    try {
      const novos = await pedir(corpo, controller.signal);
      if (montado.current) setDados(novos);
      return novos;
    } catch (e) { if (montado.current) setErro(controller.signal.aborted ? "A resposta demorou demasiado. Repete o envio para verificar o mesmo pedido, sem duplicar o registo." : e instanceof Error ? e.message : "Falha de ligação."); return null; }
    finally { window.clearTimeout(tempo); ocupado.current = false; if (montado.current) setAGuardar(false); }
  };
  return { dados, setDados, erro, aCarregar, aGuardar, carregar, executar, ultimoErro };
}
