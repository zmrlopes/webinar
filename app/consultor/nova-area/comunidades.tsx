"use client";
import { dashboard2027ParaTodos } from "@/lib/dashboard-tp-2027";
import { useEffect, useState, type FormEvent } from "react";
import type { DadosComunidades } from "@/lib/comunidades-piloto";
import { usePainelPiloto } from "./use-painel-piloto";
import s from "./onboarding-acompanhamento.module.css";
import c from "./core-rank-acompanhamento.module.css";
import w from "./comunidades.module.css";
export function ComunidadesPiloto({ email, admin = false, lateral = false }: { email?: string; admin?: boolean; lateral?: boolean }) {
  const { dados, erro, aGuardar, carregar, executar } = usePainelPiloto<DadosComunidades>(admin ? "/api/admin/comunidades" : "/api/consultor/nova-area/comunidades", email);
  const [rascunho, setRascunho] = useState<DadosComunidades | null>(null), [mensagem, setMensagem] = useState("");
  useEffect(() => { if (dados) setRascunho(atual => atual ?? dados); }, [dados]);
  async function guardar(e: FormEvent) { e.preventDefault(); if (rascunho) { const novos = await executar({ acao: "guardar", ...rascunho }); if (novos) { setRascunho(novos); setMensagem("Convites atualizados. A alteração aparece nas contas com acesso e no sino de informações."); } } }
  if (!dados) return erro ? <div role="alert" className={s.erro}><p>{erro}</p><button onClick={() => void carregar()}>Atualizar grupos</button></div> : null;
  const grupos = admin ? rascunho?.grupos ?? dados.grupos : dados.grupos;
  if (lateral && !admin) return <section className={w.lateral} data-comunidades-whatsapp data-comunidades-local="menu" aria-label="Grupos WhatsApp">
    <h2>Grupos WhatsApp</h2>
    {erro && <p role="alert">{erro} <button type="button" onClick={() => void carregar()}>Atualizar grupos</button></p>}
    <ul>{grupos.map(g => <li key={g.id} data-grupo-comunidade={g.id}>{g.link ? <a href={g.link} target="_blank" rel="noopener noreferrer"><span>{g.titulo}</span><span aria-hidden="true">↗</span></a> : <span className={w.semConvite}>{g.titulo}<small>Convite em atualização</small></span>}</li>)}</ul>
  </section>;
  const conteudo = <>{erro && <p role="alert" className={s.erro}>{erro}</p>}{admin && <p>Convites dos cinco grupos do dashboard 2027. {dashboard2027ParaTodos() ? "Toda a equipa vê esta organização. " : "Só a conta de teste vê esta organização. "}Guardar os links não adiciona pessoas nem altera os grupos no WhatsApp.</p>}
    <ul className={s.tarefas}>{grupos.map(g => <li key={g.id} data-grupo-comunidade={g.id}><div><strong>{g.titulo}</strong><p>{g.descricao}</p>{admin ? <label>Convite atualizado<input className={c.campo} type="url" value={g.link} placeholder="https://chat.whatsapp.com/…" disabled={aGuardar} onChange={e => setRascunho(v => v ? { ...v, grupos: v.grupos.map(x => x.id === g.id ? { ...x, link: e.target.value } : x) } : v)} /></label> : g.link ? <a href={g.link} target="_blank" rel="noopener noreferrer">Entrar em {g.titulo} ↗</a> : <small>Convite em atualização.</small>}{admin && g.atualizadoEm && <small>Atualizado em {new Date(g.atualizadoEm).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" })}</small>}</div></li>)}</ul>
    {admin && <><p className={s.mensagem} role="status">{mensagem}</p><div className={s.acoes}><button disabled={aGuardar}>{aGuardar ? "A guardar…" : "Guardar convites"}</button><button type="button" className={s.secundario} disabled={aGuardar} onClick={() => { setRascunho(null); void carregar(); }}>Carregar versão atual</button></div></>}
  </>;
  return <section className={s.raiz} data-comunidades-whatsapp data-comunidades-local={admin ? "admin" : "inicio"}>{admin ? <form className={s.bloco} onSubmit={e => void guardar(e)}><h1>Comunidades WhatsApp</h1>{conteudo}</form> : <details className={s.bloco}><summary>Comunidades WhatsApp</summary>{conteudo}</details>}</section>;
}
