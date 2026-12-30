"use client";

import { useState } from "react";
import { diaDoAcontecimento, diasDoMes, logoDoAcontecimento, mudarMes, NOMES_CATEGORIAS, type AcontecimentoCalendario } from "@/lib/calendario-consultor";
import { estadoInscricao, formatoAcontecimento, proximosCompromissos, type DadosCalendarioConsultor } from "@/lib/calendario-dashboard";
import s from "./calendario.module.css";
import c from "./calendario-compacto.module.css";

const SEMANA = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const dataDia = (dia: string) => new Date(`${dia}T12:00:00Z`).toLocaleDateString("pt-PT", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Lisbon" });
function dataAtividade(a: AcontecimentoCalendario) {
  const dia = new Date(`${diaDoAcontecimento(a)}T12:00:00Z`).toLocaleDateString("pt-PT", { day: "numeric", month: "short", timeZone: "Europe/Lisbon" });
  return a.diaInteiro ? `${dia} · Hora por confirmar` : `${dia} · ${new Date(a.comecaEm).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Lisbon" })}`;
}

export function CalendarioCompacto({ dados, mes, hoje, diaSelecionado, aCarregar, erro, aoEscolherDia, aoEscolherMes, aoAbrir, aoVerCompleto, aoTentar }: {
  dados: DadosCalendarioConsultor | null; mes: string; hoje: string; diaSelecionado: string;
  aCarregar: boolean; erro: string;
  aoEscolherDia: (dia: string) => void; aoEscolherMes: (mes: string) => void;
  aoAbrir: (a: AcontecimentoCalendario) => void; aoVerCompleto?: () => void; aoTentar: () => void;
}) {
  const [mostrarDia, setMostrarDia] = useState(false);
  const acontecimentos = dados?.mes === mes ? dados.acontecimentos : [];
  const porDia = new Map<string, AcontecimentoCalendario[]>();
  for (const a of acontecimentos) { const dia = diaDoAcontecimento(a); porDia.set(dia, [...(porDia.get(dia) ?? []), a]); }
  const lista = mostrarDia ? porDia.get(diaSelecionado) ?? [] : proximosCompromissos(dados?.proximos ?? []);
  const tituloMes = new Date(`${mes}-01T12:00:00Z`).toLocaleDateString("pt-PT", { month: "long", year: "numeric", timeZone: "Europe/Lisbon" });
  const categorias = Object.keys(NOMES_CATEGORIAS) as AcontecimentoCalendario["categoria"][];
  function escolherMes(novo: string) { setMostrarDia(false); aoEscolherMes(novo); }
  return <div className={`${s.contentor} ${c.raiz}`} data-calendario-compacto="true">
    <div className={c.cabecalho}>
      <div><span className={c.etiqueta}>ORGANIZA OS TEUS PRÓXIMOS PASSOS</span><h2>Calendário da equipa</h2></div>
      {aoVerCompleto && <button type="button" className={c.verCompleto} onClick={aoVerCompleto}>Ver calendário completo <span aria-hidden="true">→</span></button>}
    </div>
    {erro && <div role="alert" className={c.erro}><span>{erro}{dados?.mes === mes ? " A mostrar a última consulta disponível." : ""}</span><button type="button" onClick={aoTentar}>Tentar novamente</button></div>}
    <div className={c.corpo}>
      <div className={c.mensal}>
        <div className={c.navegacao}>
          <button type="button" aria-label="Mês anterior no resumo" disabled={mes === "2000-01"} onClick={() => escolherMes(mudarMes(mes, -1))}>‹</button>
          <h3 aria-live="polite">{tituloMes}</h3>
          <button type="button" aria-label="Mês seguinte no resumo" disabled={mes === "2099-12"} onClick={() => escolherMes(mudarMes(mes, 1))}>›</button>
          <button type="button" className={c.hoje} onClick={() => { aoEscolherMes(hoje.slice(0, 7)); aoEscolherDia(hoje); setMostrarDia(true); }}>Hoje</button>
        </div>
        <div className={c.grelha} role="group" aria-label={`Calendário de ${tituloMes}`} aria-busy={aCarregar}>
          {SEMANA.map(dia => <span className={c.semana} key={dia}>{dia}</span>)}
          {diasDoMes(mes).map(dia => {
            const atividades = porDia.get(dia) ?? [];
            const marcas = [...new Set(atividades.map(a => logoDoAcontecimento(a) ?? a.categoria))];
            const descricao = !dia.startsWith(mes) ? "abrir este mês" : dados?.mes !== mes ? "a consultar atividades" : `${atividades.length} ${atividades.length === 1 ? "atividade" : "atividades"}`;
            return <button key={dia} type="button" className={c.dia} data-dia={dia} data-hoje={dia === hoje} data-fora={!dia.startsWith(mes)} aria-current={dia === hoje ? "date" : undefined} aria-pressed={mostrarDia && diaSelecionado === dia} aria-label={`${dataDia(dia)}, ${descricao}`} onClick={() => { aoEscolherDia(dia); setMostrarDia(true); }}>
              <span>{Number(dia.slice(-2))}</span>
              <span className={c.marcas} aria-hidden="true">{marcas.slice(0, 3).map(marca => marca.startsWith("/") ? <img key={marca} src={marca} alt="" width={12} height={12} /> : <i key={marca} className={s.ponto} data-categoria={marca} />)}{atividades.length > 1 && <small>{atividades.length}</small>}</span>
            </button>;
          })}
        </div>
        <div className={c.legenda} aria-label="Tipos de atividades">{categorias.map(categoria => <span key={categoria} data-categoria={categoria}><i className={s.ponto} aria-hidden="true" />{NOMES_CATEGORIAS[categoria]}</span>)}</div>
      </div>
      <div className={c.compromissos}>
        <div className={c.listaCabecalho}><h3>{mostrarDia ? dataDia(diaSelecionado) : "Próximos compromissos"}</h3>
          {mostrarDia && <button type="button" onClick={() => setMostrarDia(false)}>Ver próximos</button>}
        </div>
        <p className={c.nota}>{mostrarDia ? "Escolhe uma atividade para ver os detalhes." : "Todas as próximas atividades disponíveis · Horas de Portugal"}</p>
        {aCarregar && dados?.mes !== mes && <p className={c.nota} role="status">A carregar as atividades…</p>}
        <div className={c.lista}>{lista.map(a => <button type="button" key={a.id} className={c.atividade} data-evento-id={a.id} data-categoria={a.categoria} data-criado-pelo-admin={a.criadaPeloAdmin} data-zoom-proprio={a.zoomProprio} aria-haspopup="dialog" onClick={() => aoAbrir(a)}>
          <span className={c.marca}>{logoDoAcontecimento(a) ? <img src={logoDoAcontecimento(a)!} alt="" width={24} height={24} /> : <i className={s.ponto} aria-hidden="true" />}</span>
          <span className={c.atividadeTexto}><strong>{a.titulo}</strong><span>{dataAtividade(a)} · {formatoAcontecimento(a)}</span><small>{NOMES_CATEGORIAS[a.categoria]} · <span data-inscrito={a.inscrito === true}>{estadoInscricao(a)}</span></small></span>
          <span className={c.seta} aria-hidden="true">→</span>
        </button>)}</div>
        {!aCarregar && !lista.length && !erro && <p className={c.nota}>{mostrarDia ? "Sem atividades para este dia." : "Sem próximas atividades anunciadas de momento."}</p>}
        {dados?.forum?.aviso && <p className={c.aviso} role="status">{dados.forum.aviso} As formações já importadas continuam disponíveis.</p>}
      </div>
    </div>
  </div>;
}
