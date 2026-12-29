"use client";
import { useEffect, useState, type ReactNode } from "react";
import { AcompanhamentoCoreRank, type ApresentacaoCoreRank } from "./core-rank-acompanhamento";
import { PercursoIndividualPainel, type ApresentacaoIndividual } from "./percursos-individuais";
import { alterarIndicadorCoreDia, conversaSugeridaCoreDia, indicadoresCoreDia, marcosCoreDia, type IndicadorCoreDia } from "@/lib/core-rank-dia";
import { CAMPOS_CHECKIN_CORE, META_TPS_PERCURSO_CORE, META_VENDAS_PERCURSO_CORE, prazoPercursoCore, type DadosPercursoCore } from "@/lib/core-rank-acompanhamento";
import { ApoioRapidoCore, CorrigirDiaCore, ResultadoRapidoCore } from "./core-rank-dia-formularios";
import { usePainelPiloto } from "./use-painel-piloto";
import type { SeccaoNovaArea } from "@/lib/consultor-navegacao";
import css from "./core-rank-dia.module.css";

const euros = (n: number) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR", maximumFractionDigits: 2 }).format(n);
const diaCurto = (dia: string) => new Date(`${dia}T12:00:00Z`).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon", day: "numeric", month: "short" });
const dataHora = (em: string) => new Date(em).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function CoreRankDia({ email, historico2026, abrirArquivo = 0, abrir }: { email: string; historico2026?: ReactNode; abrirArquivo?: number; abrir: (s: SeccaoNovaArea) => void }) {
  return <AcompanhamentoCoreRank email={email} historico2026={historico2026} abrirArquivo={abrirArquivo} apresentar={core =>
    <PercursoIndividualPainel email={email} percurso="core" abrir={abrir} apresentar={individual =>
      <VistaCoreRankDia key={core.dados.percursoId ?? "por-iniciar"} core={core} individual={individual} abrirArquivo={abrirArquivo} historico2026={historico2026} />
    } />
  } />;
}
function VistaCoreRankDia({ core, individual, abrirArquivo, historico2026 }: { core: ApresentacaoCoreRank; individual: ApresentacaoIndividual; abrirArquivo: number; historico2026?: ReactNode }) {
  const { dados } = individual, percurso = core.dados;
  const [ajudaAberta, setAjudaAberta] = useState<IndicadorCoreDia | null>(), [consultasAbertas, setConsultasAbertas] = useState(!!abrirArquivo), [arquivoAberto, setArquivoAberto] = useState(!!abrirArquivo);
  const ocupado = core.aGuardar || individual.aGuardar;
  const prazo = percurso.inicio ? prazoPercursoCore(percurso.inicio, dados.hoje) : null;
  const atual = !!percurso.percursoId && percurso.percursoId === percurso.atualId;
  const podeEditar = dados.papel === "tp" && percurso.papel === "tp" && atual && !!prazo && !prazo.expirado;
  const podeRegistarAtividade = dados.papel === "tp" && percurso.papel === "tp" && atual;
  const dia = dados.dias.find(d => d.dia === dados.hoje), indicadores = indicadoresCoreDia(dados.configuracao, dia);
  const feitos = indicadores.filter(t => t.concluido === true).length, seguinte = indicadores.find(t => t.concluido !== true);
  const marcos = marcosCoreDia(percurso.inicio), resultados = percurso.resultados;
  const marcoVendas = marcos.find(m => resultados === null || m.vendas > resultados.vendas);
  const marcoTP = marcos.find(m => m.tps > 0 && (resultados?.novosTPs === null || resultados?.novosTPs === undefined || m.tps > resultados.novosTPs));
  const nota = dados.notas[0]?.pedido;
  const agendada = nota?.acao === "nota-mentor" && nota.nota.proximaReuniao && nota.nota.proximaReuniao >= dados.hoje ? nota.nota.proximaReuniao : null;
  const sugerida = conversaSugeridaCoreDia(percurso.inicio, dados.hoje);
  useEffect(() => { if (abrirArquivo) { setConsultasAbertas(true); setArquivoAberto(true); } }, [abrirArquivo]);
  async function alterar(id: IndicadorCoreDia, valor: number) {
    if (!podeEditar || ocupado) return;
    await individual.enviar({ acao: "atividade", dias: [alterarIndicadorCoreDia(dia, dados.hoje, id, valor)] });
  }
  async function iniciar() { if (await core.iniciar()) await individual.carregar(); }
  return <section className={css.pagina} data-core-rank-dia aria-label="Core Rank · O meu dia"><div className={css.conteudo}>
    <header className={css.cabecalho}><div><p>Core Rank · {prazo ? `dia ${prazo.diasDecorridos} de 60${prazo.expirado ? " · prazo terminado" : ""}` : "ao teu ritmo"}</p><h1>O que fazer hoje</h1></div><span className={css.guardado} role="status">{ocupado ? "A guardar…" : dados.ultimaAtualizacao ? `Guardado em ${dataHora(dados.ultimaAtualizacao)}` : "Ainda sem atividade registada"}</span></header>
    {(core.erro || individual.erro) && <div className={css.erro} role="alert"><p>{core.erro || individual.erro}</p><button className={css.botao} disabled={ocupado} onClick={() => { void core.carregar(); void individual.carregar(); }}>Atualizar dados</button></div>}
    <section className={css.metas} aria-label="As tuas duas metas">
      <article><p>Vendas próprias</p><div className={css.valorMeta}><strong>{resultados ? euros(resultados.vendas) : "Por atualizar"}</strong><span>de {euros(META_VENDAS_PERCURSO_CORE)}</span></div>{resultados ? <progress aria-label="Vendas próprias confirmadas" max={META_VENDAS_PERCURSO_CORE} value={Math.max(0, Math.min(META_VENDAS_PERCURSO_CORE, resultados.vendas))} /> : <div className={css.barraSemDados} aria-label="Vendas próprias ainda sem dados confirmados" />}<small>{marcoVendas ? `Próximo marco: ${euros(marcoVendas.vendas)}${marcoVendas.data ? ` até ${diaCurto(marcoVendas.data)}` : " após iniciares"}` : "Meta de vendas atingida no MyOffice"}</small></article>
      <article><p>Novos TPs diretos</p><div className={css.valorMeta}><strong>{resultados?.novosTPs ?? "Por atualizar"}</strong><span>de {META_TPS_PERCURSO_CORE}</span></div>{resultados?.novosTPs !== null && resultados?.novosTPs !== undefined ? <progress aria-label="Novos TPs diretos confirmados" max={META_TPS_PERCURSO_CORE} value={Math.min(META_TPS_PERCURSO_CORE, resultados.novosTPs)} /> : <div className={css.barraSemDados} aria-label="Novos TPs diretos ainda sem dados confirmados" />}<small>{marcoTP ? `Próximo marco: ${marcoTP.tps} ${marcoTP.tps === 1 ? "novo TP" : "novos TPs"}${marcoTP.data ? ` até ${diaCurto(marcoTP.data)}` : " após iniciares"}` : "Meta de novos TPs atingida no MyOffice"}</small></article>
    </section>
    <p className={css.referencia}>Resultados confirmados pelo MyOffice{resultados ? ` · de ${diaCurto(resultados.inicio)} a ${diaCurto(resultados.fim)} · atualização ${dataHora(resultados.atualizadoEm)}` : " · aguardamos a recolha deste intervalo"}.</p>
    {(!percurso.inicio || percurso.podeIniciar || !podeEditar) && <div className={css.estado}>
      <p>{!percurso.inicio ? "Começa quando quiseres. O início é voluntário e mantém o Onboarding em paralelo." : !atual ? "Estás a consultar um percurso anterior. Os registos e resultados mantêm o seu intervalo." : prazo?.expirado ? "O prazo de 60 dias terminou. Consulta o histórico e combina a continuidade sem prolongar este percurso." : "Consulta do acompanhamento; apenas o próprio TP regista a atividade."}</p>
      {percurso.papel === "tp" && percurso.podeIniciar && <button className={css.botao} disabled={ocupado} onClick={() => void iniciar()}>{percurso.atualId ? "Iniciar novo Core Rank" : "Iniciar Core Rank"}</button>}
    </div>}
    <div className={css.grelha}>
      <section className={css.cartao} aria-labelledby="tarefas-core-dia"><div className={css.linhaTitulo}><h2 id="tarefas-core-dia">As tuas 6 tarefas</h2><small>{feitos} de 6 feitas</small></div><p className={css.instrucao}>Toca em + sempre que fizeres uma. Fica guardado no teu registo do dia.</p>
        <ul className={css.lista}>{indicadores.map(t => {
          const proxima = seguinte?.id === t.id, aberta = ajudaAberta === undefined ? proxima : ajudaAberta === t.id;
          return <li key={t.id} className={css.tarefa} data-indicador-core={t.id} data-feita={t.concluido === true} data-seguinte={proxima}>
            <div className={css.linhaTarefa}><div className={css.textoTarefa}>{proxima && <small>A seguir</small>}<strong>{t.titulo}</strong><button type="button" className={css.comoFazer} aria-expanded={aberta} aria-controls={`ajuda-core-${t.id}`} onClick={() => setAjudaAberta(aberta ? null : t.id)}>{aberta ? "Fechar sugestão" : "Como fazer"}</button></div>
              {t.concluido === true && <span className={css.feito}>✓ Feito</span>}
              <div className={css.contador}><button type="button" aria-label={`Diminuir ${t.titulo.toLowerCase()}`} disabled={!podeEditar || ocupado || t.valor === null || t.valor === 0} onClick={() => void alterar(t.id, t.valor! - 1)}>−</button><span className={css.quantidade}><strong data-valor-core={t.id} aria-label={t.valor === null ? "Por registar" : undefined}>{t.valor ?? "—"}</strong><span> / {t.meta}</span></span><button type="button" aria-label={`Aumentar ${t.titulo.toLowerCase()}`} disabled={!podeEditar || ocupado || (t.id === "stories" && t.valor === 1) || (t.valor !== null && t.valor >= 1000000)} onClick={() => void alterar(t.id, (t.valor ?? 0) + 1)}>+</button></div>
            </div>{aberta && <p className={css.ajudaTarefa} id={`ajuda-core-${t.id}`}>{t.ajuda}</p>}
          </li>;
        })}</ul>
        <p className={css.nota}>As metas são orientações; os check-ins continuam livres. «—» significa por registar, não zero.</p>
      </section>
      <aside className={css.lateral} aria-label="Resultados e apoio">
        <article className={`${css.cartao} ${css.resultado}`}><h2>Tiveste um resultado?</h2><p>Regista no momento em que acontece.</p><ResultadoRapidoCore individual={individual} podeEditar={podeRegistarAtividade} ocupado={ocupado} /><p>O valor final é confirmado pelo MyOffice.</p>{prazo?.expirado && <p>Registos depois do prazo ficam na atividade partilhada; não alteram o resultado nos 60 dias.</p>}</article>
        <article className={css.cartao}><h2>Próxima conversa com o mentor</h2><p>{!atual && percurso.inicio ? "Consulta as orientações deste percurso no histórico." : agendada ? `Combinada para ${diaCurto(agendada)}.` : sugerida ? `Sugerida para ${diaCurto(sugerida.data)} (dia ${sugerida.dia}). Confirma com o mentor.` : "Combina a próxima revisão com o teu mentor."}</p>{atual && nota?.acao === "nota-mentor" && <p><strong>Ação acordada:</strong> {nota.nota.acao}{nota.nota.prazo ? ` · até ${diaCurto(nota.nota.prazo)}` : ""}</p>}<ApoioRapidoCore individual={individual} podeEditar={podeRegistarAtividade} ocupado={ocupado} /></article>
      </aside>
    </div>
    <section className={css.cartao}><h2>O caminho até ao dia 60</h2><ol className={css.marcos}>{marcos.map((m, i) => <li key={m.dia} data-atual={!!prazo && prazo.diasDecorridos <= m.dia && (i === 0 || prazo.diasDecorridos > marcos[i - 1]!.dia)}><strong>Dia {m.dia}{m.data ? ` · ${diaCurto(m.data)}` : ""}</strong><span>{euros(m.vendas)}{m.tps ? ` e ${m.tps} ${m.tps === 1 ? "novo TP" : "novos TPs"}` : " em vendas"}</span></li>)}</ol><p className={css.nota}>Marcos de orientação. As duas metas finais mantêm o prazo original de 60 dias.</p></section>
    {atual && dados.core.foraPrazo && dados.core.resultadosTardios && <aside className={css.estado}><strong>Resultados atingidos fora do prazo</strong><p>{euros(dados.core.resultadosTardios.vendas)} e {dados.core.resultadosTardios.novosTPs} novos TPs até {diaCurto(dados.core.resultadosTardios.fim)}. O resultado nos primeiros 60 dias continua separado.</p></aside>}
    <details className={`${css.cartao} ${css.consultas}`} open={consultasAbertas} onToggle={e => setConsultasAbertas(e.currentTarget.open)}><summary>Questionário, histórico e resumo da semana</summary><p className={css.nota}>Consulta os registos, as correções de dias anteriores e o arquivo de 2026 quando precisares.</p>{consultasAbertas && <>{individual.consultas}<details><summary>Corrigir um dia</summary><CorrigirDiaCore individual={individual} podeEditar={podeRegistarAtividade} ocupado={ocupado} /></details><HistoricoPercursosCore core={core} /><details open={arquivoAberto} onToggle={e => setArquivoAberto(e.currentTarget.open)}><summary>Arquivo · desafio Core Rank 2026</summary>{arquivoAberto && historico2026}</details></>}</details>
  </div></section>;
}

function HistoricoPercursosCore({ core }: { core: ApresentacaoCoreRank }) {
  const [percursoId, setPercursoId] = useState<string>(), [cursor, setCursor] = useState<number>();
  const consulta = usePainelPiloto<DadosPercursoCore>("/api/consultor/nova-area/core-rank-acompanhamento", core.dados.atorEmail, { ...(percursoId ? { percursoId } : {}), ...(cursor ? { cursor } : {}) }, !!percursoId || !!cursor);
  const dados = percursoId || cursor ? consulta.dados : core.dados;
  return <details><summary>Percursos anteriores e orientações</summary>{core.dados.percursos.length > 0 && <label className={css.formularioRapido}>Percurso<select data-core-percursos value={percursoId ?? core.dados.percursoId ?? ""} onChange={e => { setCursor(undefined); setPercursoId(e.target.value === core.dados.percursoId ? undefined : e.target.value); }}>{core.dados.percursos.map((p, i) => <option key={p.id} value={p.id}>{i === 0 ? "Atual" : "Histórico"} · {diaCurto(p.inicio)} · {p.estado}</option>)}</select></label>}
    {consulta.erro && <p className={css.erro} role="alert">{consulta.erro}<button className={css.botao} onClick={() => void consulta.carregar()}>Tentar novamente</button></p>}
    {!dados ? <p role="status">{consulta.erro ? "A consulta não está disponível." : "A carregar o histórico…"}</p> : <>{dados.resultados && <p data-core-resultados-historico>MyOffice: {euros(dados.resultados.vendas)} · {dados.resultados.novosTPs ?? "por atualizar"} novos TPs · de {diaCurto(dados.resultados.inicio)} a {diaCurto(dados.resultados.fim)}.</p>}
    <ol className={css.historico}>{dados.eventos.map(e => <li key={e.id}><strong>{e.autor.nome}</strong> · <time dateTime={e.em}>{dataHora(e.em)}</time>{e.pedido.acao === "iniciar" ? <p>Iniciou o percurso de 60 dias.</p> : e.pedido.acao === "resultados" ? <p>Resultados MyOffice: {euros(e.pedido.resultados.vendas)} · {e.pedido.resultados.novosTPs ?? "por atualizar"} novos TPs.</p> : <><p>Registo de {diaCurto(e.pedido.ponto.dia)} · versão {e.pedido.versao}</p>{CAMPOS_CHECKIN_CORE.map(([id, titulo]) => e.pedido.acao === "registo" && e.pedido.ponto.atividade[id] !== null ? <p key={id}>{titulo}: {id === "vendas" ? euros(e.pedido.ponto.atividade[id]!) : e.pedido.ponto.atividade[id]}</p> : null)}{e.pedido.ponto.duvidas && <p>Dúvidas: {e.pedido.ponto.duvidas}</p>}{e.pedido.ponto.bloqueios && <p>Bloqueios: {e.pedido.ponto.bloqueios}</p>}{e.pedido.ponto.proximosPassos && <p>Próximo passo: {e.pedido.ponto.proximosPassos}</p>}</>}</li>)}</ol>{!dados.eventos.length && <p>Sem registos neste percurso.</p>}{dados.proximoCursor && <button className={css.botao} onClick={() => setCursor(dados.proximoCursor!)}>Ver anteriores</button>}{cursor && <button className={css.botao} onClick={() => setCursor(undefined)}>Voltar às mais recentes</button>}</>}
  </details>;
}
