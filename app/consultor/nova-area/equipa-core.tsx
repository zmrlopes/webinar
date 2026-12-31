"use client";
import { useState } from "react";
import type { MembroEquipaCore } from "@/lib/core-rank-acompanhamento-servidor";
import { AcompanhamentoCoreRank } from "./core-rank-acompanhamento";
import { usePainelPiloto } from "./use-painel-piloto";
import s from "./ficha-mentor.module.css";

const dia = (v: string) => new Date(v.length === 10 ? `${v}T12:00:00Z` : v).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon" });
const euros = (v: number) => v.toLocaleString("pt-PT", { style: "currency", currency: "EUR" });

/** Percursos Core Rank de quem se acompanha. Sem percursos na equipa, não ocupa espaço na área do TP. */
export function EquipaCoreAcompanhamento({ email, admin = false }: { email?: string; admin?: boolean }) {
  const { dados, erro, aCarregar, carregar } = usePainelPiloto<{ membros: MembroEquipaCore[] }>(admin ? "/api/admin/core-rank-acompanhamento" : "/api/consultor/nova-area/core-rank-acompanhamento", email, { acao: "listar-equipa" });
  const [selecionado, setSelecionado] = useState<string | null>(null), [pesquisa, setPesquisa] = useState("");
  const membros = dados?.membros ?? [], aberto = membros.find(m => m.email === selecionado);
  if (aberto) return <section className={s.raiz} data-core-equipa><button type="button" className={s.voltarTP} onClick={() => setSelecionado(null)}>← Voltar à lista</button><AcompanhamentoCoreRank key={aberto.email} email={email} tpEmail={aberto.email} admin={admin} /></section>;
  if (!admin && !membros.length && !erro) return null;
  const visiveis = membros.filter(m => `${m.nome} ${m.email}`.toLowerCase().includes(pesquisa.trim().toLowerCase())).sort((a, b) => Number(b.pedeAjuda) - Number(a.pedeAjuda));
  return <section className={`${s.raiz} ${s.lista}`} data-core-equipa aria-labelledby="titulo-core-equipa">
    <div className={s.topoLista}><h2 id="titulo-core-equipa">{admin ? "Core Rank da equipa" : "Core Rank da minha equipa"}</h2><button type="button" className={s.secundario} onClick={() => void carregar()}>Atualizar lista</button></div>
    {erro && <p className={s.erro} role="alert">{erro}</p>}{aCarregar && !dados && <p role="status">A carregar os percursos…</p>}
    {membros.length > 6 && <div className={s.filtros}><label>Pesquisar TP<input type="search" placeholder="Nome ou email" value={pesquisa} onChange={e => setPesquisa(e.target.value)} /></label></div>}
    <div className={s.cartoes}>{visiveis.map(m => <button type="button" className={s.cartao} key={m.email} onClick={() => setSelecionado(m.email)} aria-label={`Abrir Core Rank de ${m.nome}`}>
      <h3>{m.nome}</h3><span className={s.situacao} data-atencao={m.pedeAjuda}>{m.pedeAjuda ? "! Pediu ajuda" : m.estado}</span>
      <p>{dia(m.inicio)} a {dia(m.fim)}</p><p>{m.vendas === null ? "Resultados por atualizar" : `${euros(m.vendas)} / 5.000 €`} · {m.novosTPs ?? "—"} / 2 novos TPs</p>
      <p><small>Última atividade</small>{m.ultimaAtividade ? dia(m.ultimaAtividade) : "Ainda sem registos"}</p>
    </button>)}</div>
    {dados && !visiveis.length && <p>{membros.length ? "Nenhum TP com esta pesquisa." : "Ainda ninguém iniciou um percurso Core Rank."}</p>}
  </section>;
}
