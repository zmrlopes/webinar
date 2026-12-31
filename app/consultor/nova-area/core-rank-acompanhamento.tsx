"use client";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { CAMPOS_CHECKIN_CORE, META_TPS_PERCURSO_CORE, META_VENDAS_PERCURSO_CORE, atividadeVaziaCore, estadoPercursoCore, prazoPercursoCore,
  type CheckinPercursoCore, type DadosPercursoCore, type EventoPercursoCore, type PedidoPercursoCore } from "@/lib/core-rank-acompanhamento";
import { dataLisboa, GRUPOS_CORE, TAREFAS_CORE, type EstadoTarefa } from "@/lib/core-rank";
import { usePainelPiloto } from "./use-painel-piloto";
import s from "./onboarding-acompanhamento.module.css";
import c from "./core-rank-acompanhamento.module.css";
import { temDashboard2027 } from "@/lib/dashboard-tp-2027";

const euros = (n: number) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(n);
const data = (v: string) => new Date(v.length === 10 ? `${v}T12:00:00Z` : v).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon", day: "2-digit", month: "2-digit", year: "numeric", ...(v.length > 10 ? { hour: "2-digit", minute: "2-digit" } : {}) });
const vazio = (): CheckinPercursoCore => ({ dia: dataLisboa(), atividade: atividadeVaziaCore(), tarefas: {}, duvidas: "", bloqueios: "", proximosPassos: "", pedirApoio: false });
export interface ApresentacaoCoreRank {
  dados: DadosPercursoCore; erro: string; aGuardar: boolean; mensagem: string;
  carregar: () => Promise<unknown>; iniciar: () => Promise<boolean>; painel: ReactNode;
}

export function AcompanhamentoCoreRank({ email, tpEmail, admin = false, historico2026, abrirArquivo = 0, apresentar }: { email?: string; tpEmail?: string; admin?: boolean; historico2026?: ReactNode; abrirArquivo?: number; apresentar?: (estado: ApresentacaoCoreRank) => ReactNode }) {
  const [percursoId, setPercursoId] = useState<string>(), [cursor, setCursor] = useState<number>();
  const { dados, erro, aCarregar, aGuardar, carregar, executar } = usePainelPiloto<DadosPercursoCore>(admin ? "/api/admin/core-rank-acompanhamento" : "/api/consultor/nova-area/core-rank-acompanhamento", email,
    { ...(tpEmail ? { tpEmail } : {}), ...(percursoId ? { percursoId } : {}), ...(cursor ? { cursor } : {}) });
  const [ponto, setPonto] = useState(vazio), [editar, setEditar] = useState<EventoPercursoCore | null>(null), [mensagem, setMensagem] = useState("");
  const [verArquivoPlano, setVerArquivoPlano] = useState(false);
  const { dados: planoPessoal } = usePainelPiloto<{ opcaoPlano: string; escolhaDefinida: boolean }>("/api/consultor/nova-area/integracao", email, { acao: "resumo", tpEmail: email }, !!email && temDashboard2027(email) && !admin && (!tpEmail || tpEmail === email));
  const envio = useRef<{ assinatura: string; pedido: PedidoPercursoCore } | null>(null);
  const formulario = useRef<HTMLFormElement>(null), selecionado = dados?.percursoId;
  const [arquivoAberto, setArquivoAberto] = useState(!!abrirArquivo);
  useEffect(() => { if (abrirArquivo) setArquivoAberto(true); }, [abrirArquivo]);
  useEffect(() => { const p = vazio(); if (dados?.fim && p.dia > dados.fim) p.dia = dados.fim; setPonto(p); setEditar(null); envio.current = null; setMensagem(""); }, [selecionado]);
  function corrigir(e: EventoPercursoCore) {
    if (e.pedido.acao !== "registo") return;
    setEditar(e); setPonto(e.pedido.ponto); envio.current = null;
    formulario.current?.scrollIntoView({ block: "center", behavior: "instant" }); formulario.current?.querySelector("textarea")?.focus({ preventScroll: true });
  }
  async function iniciar() {
    const assinatura = JSON.stringify({ acao: "iniciar", anteriorId: dados?.atualId ?? null });
    if (envio.current?.assinatura !== assinatura) envio.current = { assinatura, pedido: { acao: "iniciar", idPedido: crypto.randomUUID(), anteriorId: dados?.atualId ?? null } };
    if (await executar(envio.current!.pedido)) { envio.current = null; setPercursoId(undefined); setCursor(undefined); setMensagem("O teu percurso de 60 dias começou. Regista a atividade quando quiseres."); return true; }
    return false;
  }
  async function submeter(e: FormEvent) {
    e.preventDefault(); if (!dados?.percursoId) return;
    const anterior = editar?.pedido.acao === "registo" ? editar.pedido : null;
    const assinatura = JSON.stringify({ percursoId: dados.percursoId, ponto, anterior });
    if (envio.current?.assinatura !== assinatura) {
      const id = crypto.randomUUID(); envio.current = { assinatura, pedido: { acao: "registo", idPedido: id, percursoId: dados.percursoId, registoId: anterior?.registoId ?? id, versao: (anterior?.versao ?? 0) + 1, ponto } };
    }
    const novos = await executar(envio.current!.pedido);
    if (novos) {
      const guardado = novos.eventos.find(e => e.id === envio.current!.pedido.idPedido);
      setEditar(guardado ?? null); envio.current = null; setCursor(undefined); setMensagem("Atualização guardada. Podes corrigir este registo sem duplicar os totais.");
    }
  }
  if (!dados) return <div className={s.raiz}>{aCarregar && !erro ? <p role="status">A carregar o acompanhamento…</p> : <div role="alert" className={s.erro}><p>{erro}</p><button onClick={() => void carregar()}>Tentar novamente</button></div>}</div>;
  if (planoPessoal?.escolhaDefinida && planoPessoal.opcaoPlano === "vendas" && !verArquivoPlano) return <section className={s.raiz}><h2>O teu percurso de vendas</h2><p>Manténs a formação prática, as ferramentas e a Missão 15K. Podes mudar a opção em «Construção de equipa e liderança», nesta página.</p>{dados.percursoId && <button onClick={() => setVerArquivoPlano(true)}>Consultar o histórico Core Rank já existente</button>}</section>;
  const estado = estadoPercursoCore(dados), prazo = dados.inicio ? prazoPercursoCore(dados.inicio, dados.hoje) : null;
  const ult = dados.ultimoCheckin?.pedido, apoio = ult?.acao === "registo" && (ult.ponto.pedirApoio || ult.ponto.bloqueios);
  const versoes = new Map<string, number>();
  for (const e of dados.eventos) if (e.pedido.acao === "registo") versoes.set(e.pedido.registoId, Math.max(versoes.get(e.pedido.registoId) ?? 0, e.pedido.versao));
  const painel = <section className={s.raiz} aria-label={`Core Rank · ${dados.conta.nome}`}>
    <header className={s.intro}><div><span className={s.etiqueta}>CONSTRUIR EQUIPA · AO TEU RITMO</span><h1>Core Rank<span>.</span></h1><p>{dados.papel !== "tp" && `${dados.conta.nome} · `}5.000 € de vendas próprias e 2 novos TPs diretos, no máximo em 60 dias.</p></div><span className={s.estado}>{estado}</span></header>
    <p className={s.nota}>Check-ins livres, quando quiseres atualizar. A atividade declarada acompanha o trabalho; só os resultados importados do MyOffice validam as metas.</p>
    {erro && <div role="alert" className={s.erro}><p>{erro}</p><button disabled={aGuardar} onClick={() => void carregar()}>Atualizar dados</button></div>}
    <p role="status" className={s.mensagem}>{aGuardar ? "A guardar…" : mensagem}</p>
    {dados.percursos.length > 0 && <label className={c.seletor}>Percurso<select value={dados.percursoId ?? ""} disabled={aGuardar} onChange={e => { setCursor(undefined); setPercursoId(e.target.value); }}>{dados.percursos.map((p, i) => <option key={p.id} value={p.id}>{i === 0 ? "Atual" : "Histórico"} · {data(p.inicio)} · {p.estado}</option>)}</select></label>}
    {dados.papel === "tp" && dados.podeIniciar && <article className={s.bloco}><h2>{dados.atualId ? "Um novo percurso" : "Começa quando quiseres"}</h2><p>O dia em que iniciares é o primeiro dos 60 dias. Podes continuar o Onboarding em paralelo. Cada percurso tem contagem e histórico próprios.</p><button disabled={aGuardar} onClick={() => void iniciar()}>{dados.atualId ? "Iniciar novo Core Rank" : "Iniciar Core Rank"}</button></article>}
    {dados.inicio && <>
      <div className={s.resumo}><article className={s.meta}><span>Vendas próprias · MyOffice</span><strong>{dados.resultados ? euros(dados.resultados.vendas) : "Por atualizar"}</strong><p>Meta: {euros(META_VENDAS_PERCURSO_CORE)}</p>{dados.resultados && <progress aria-label="Vendas próprias confirmadas" value={Math.max(0, Math.min(META_VENDAS_PERCURSO_CORE, dados.resultados.vendas))} max={META_VENDAS_PERCURSO_CORE} />}</article>
        <article className={s.meta}><span>Novos TPs diretos · MyOffice</span><strong>{dados.resultados?.novosTPs ?? "Por atualizar"} / {META_TPS_PERCURSO_CORE}</strong><p>Entradas durante este percurso.</p>{dados.resultados?.novosTPs !== null && dados.resultados?.novosTPs !== undefined && <progress aria-label="Novos TPs diretos confirmados" value={Math.min(META_TPS_PERCURSO_CORE, dados.resultados.novosTPs)} max={META_TPS_PERCURSO_CORE} />}</article></div>
      <article className={s.cartao}><h3>{data(dados.inicio)} → {data(dados.fim!)}</h3><p>{prazo!.diasDecorridos} de 60 dias decorridos · {prazo!.expirado ? "Prazo terminado" : `${60 - prazo!.diasDecorridos} dias após hoje até ao prazo`}.</p><p>Último check-in: {dados.ultimoCheckin ? data(dados.ultimoCheckin.em) : "ainda não registado"}.</p><p>{dados.tarefasAvaliadas ? `${dados.tarefasFeitas} de ${dados.tarefasAvaliadas} tarefas avaliadas realizadas.` : "Tarefas sem avaliação. Dias sem registo não são classificados como falhas."}</p><p>{dados.resultados ? `Resultados de ${data(dados.resultados.inicio)} a ${data(dados.resultados.fim)}, recolhidos em ${data(dados.resultados.atualizadoEm)}.` : "Aguardamos a recolha do MyOffice para este intervalo. O admin usa Atualizar dashboard para obter os resultados."}</p>{estado === "Concluído" && !dados.podeIniciar && dados.percursoId === dados.atualId && <p>Metas atingidas. O próximo percurso pode começar a partir de amanhã, sem repetir resultados do mesmo dia.</p>}</article>
      {apoio && <aside className={s.apoio}><strong>Precisa de apoio</strong><p>{ult.ponto.bloqueios || ult.ponto.duvidas || "O TP pediu apoio à sua linha ascendente."}</p></aside>}
      <details className={s.bloco}><summary>Plano de ação sugerido</summary><ol><li>Reserva tempo para novas conversas e convites adequados.</li><li>Acompanha apresentações e esclarece as dúvidas de quem demonstrou interesse.</li><li>Prepara propostas de viagem e combina os follow-ups.</li><li>Apoia os novos TPs na sua integração.</li><li>Revê o que avançou, identifica bloqueios e define o próximo passo.</li></ol><p>São sugestões opcionais. Os check-ins não têm frequência obrigatória.</p></details>
      {(dados.papel !== "tp" || editar) && <section className={s.bloco}><h2>{editar ? "Corrigir registo anterior" : "Orientação de acompanhamento"}</h2><p>Visível ao TP, à sua linha ascendente atual e ao admin. As novas atividades usam o botão Atualizar atividade no plano partilhado abaixo.</p>
        <form ref={formulario} className={s.formulario} onSubmit={e => void submeter(e)}><label>Dia da atividade<input className={c.campo} type="date" min={dados.inicio} max={dados.hoje < dados.fim! ? dados.hoje : dados.fim!} disabled={aGuardar || !!editar} value={ponto.dia} onChange={e => setPonto(p => ({ ...p, dia: e.target.value }))} required /></label>
          {dados.papel === "tp" && <><div className={c.metricas}>{CAMPOS_CHECKIN_CORE.map(([id, titulo]) => <label key={id}>{titulo}<input className={c.campo} type="number" min="0" max="100000000" step={id === "vendas" ? ".01" : "1"} disabled={aGuardar} value={ponto.atividade[id] ?? ""} onChange={e => setPonto(p => ({ ...p, atividade: { ...p.atividade, [id]: e.target.value === "" ? null : Number(e.target.value) } }))} /></label>)}</div><details><summary>Tarefas sugeridas · opcionais</summary><p>Assinala apenas o que queres avaliar neste dia. “Não se aplica” e campos vazios ficam fora das falhas. Os totais acima são registados uma única vez, independentemente destas tarefas.</p>{GRUPOS_CORE.map(g => <fieldset className={c.tarefas} key={g.id} disabled={aGuardar}><legend>{g.titulo}</legend>{TAREFAS_CORE.filter(t => t.grupo === g.id).map(t => <label key={t.id}><span><strong>{t.titulo}</strong><small>{t.descricao}</small></span><select className={c.campo} value={ponto.tarefas[t.id] ?? ""} onChange={e => setPonto(p => ({ ...p, tarefas: { ...p.tarefas, [t.id]: e.target.value as EstadoTarefa } }))}><option value="">Por registar</option><option value="done">Fiz</option><option value="no">Não fiz</option><option value="na">Não se aplica</option></select></label>)}</fieldset>)}</details></>}
          {([ ["duvidas", "Dúvidas"], ["bloqueios", "Bloqueios"], ["proximosPassos", "Próximos passos"] ] as const).map(([id, titulo]) => <label key={id}>{titulo}<textarea rows={2} maxLength={2000} disabled={aGuardar} value={ponto[id]} onChange={e => setPonto(p => ({ ...p, [id]: e.target.value }))} /></label>)}
          {dados.papel === "tp" && <label className={s.check}><input type="checkbox" disabled={aGuardar} checked={ponto.pedirApoio} onChange={e => setPonto(p => ({ ...p, pedirApoio: e.target.checked }))} />Preciso de apoio</label>}
          <div className={s.acoes}><button disabled={aGuardar}>{editar ? "Guardar nova versão" : "Guardar atualização"}</button>{editar && <button type="button" className={s.secundario} disabled={aGuardar} onClick={() => { setEditar(null); setPonto(vazio()); envio.current = null; }}>Novo registo</button>}</div>
        </form></section>}
      <details className={s.bloco}><summary>Atividade declarada acumulada neste percurso</summary><p>Somam-se apenas as versões atuais de cada check-in, sem duplicar correções. Estes valores não confirmam as metas.</p><div className={c.metricas}>{CAMPOS_CHECKIN_CORE.map(([id, titulo]) => <div key={id}><span>{titulo}</span><strong>{dados.atividade[id] === null ? "Sem informação" : id === "vendas" ? euros(dados.atividade[id]!) : dados.atividade[id]}</strong></div>)}</div></details>
      <section className={s.bloco}><div className={s.linha}><h2>Histórico e orientações</h2><button className={s.secundario} disabled={aGuardar} onClick={() => void carregar()}>Atualizar</button></div><ol className={s.historico}>{dados.eventos.map(e => <li key={e.id}><header><strong>{e.autor.nome} · {e.autor.papel === "tp" ? "TP" : e.autor.papel === "upline" ? "Linha ascendente" : "Admin"}</strong><time dateTime={e.em}>{data(e.em)}</time></header>
        {e.pedido.acao === "iniciar" ? <p>Iniciou o percurso de 60 dias.</p> : e.pedido.acao === "resultados" ? <p>Resultados importados do MyOffice: {euros(e.pedido.resultados.vendas)} · {e.pedido.resultados.novosTPs ?? "sem informação sobre"} novos TPs diretos · até {data(e.pedido.resultados.fim)}.</p> : <><small>Dia {data(e.pedido.ponto.dia)} · versão {e.pedido.versao}</small>{CAMPOS_CHECKIN_CORE.filter(([id]) => e.pedido.acao === "registo" && e.pedido.ponto.atividade[id] !== null).map(([id, titulo]) => <p key={id}>{titulo}: {e.pedido.acao === "registo" ? e.pedido.ponto.atividade[id] : ""}</p>)}{Object.entries(e.pedido.ponto.tarefas ?? {}).filter(([, v]) => v).map(([id, v]) => <p key={id}>{TAREFAS_CORE.find(t => t.id === id)?.titulo}: {v === "done" ? "Fiz" : v === "no" ? "Não fiz" : "Não se aplica"}</p>)}{e.pedido.ponto.duvidas && <p><b>Dúvidas:</b> {e.pedido.ponto.duvidas}</p>}{e.pedido.ponto.bloqueios && <p><b>Bloqueios:</b> {e.pedido.ponto.bloqueios}</p>}{e.pedido.ponto.proximosPassos && <p><b>Próximos passos:</b> {e.pedido.ponto.proximosPassos}</p>}{e.pedido.ponto.pedirApoio && <p>Pedido de apoio.</p>}{e.autor.email === dados.atorEmail && versoes.get(e.pedido.registoId) === e.pedido.versao && <button className={s.secundario} disabled={aGuardar} onClick={() => corrigir(e)}>Corrigir este registo</button>}</>}
      </li>)}</ol>{dados.proximoCursor && <button className={s.secundario} disabled={aGuardar} onClick={() => setCursor(dados.proximoCursor!)}>Ver atualizações anteriores</button>}{cursor && <button className={s.secundario} disabled={aGuardar} onClick={() => setCursor(undefined)}>Voltar às mais recentes</button>}</section>
    </>}
    {historico2026 && <details className={s.bloco} open={arquivoAberto} onToggle={e => setArquivoAberto(e.currentTarget.open)}><summary>Arquivo · desafio Core Rank 2026</summary>{arquivoAberto && historico2026}</details>}
  </section>;
  return apresentar ? apresentar({ dados, erro, aGuardar, mensagem, carregar, iniciar, painel }) : painel;
}
