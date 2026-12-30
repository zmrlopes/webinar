"use client";

import {useCallback, useEffect, useId, useRef, useState} from "react";
import {anosNegocio, fatorMedioNegocio, MESES_NEGOCIO, METRICAS_NEGOCIO, projecoesNegocio, resumoNegocio, ROTULOS_NEGOCIO, totalAnoNegocio, VERSAO_DADOS_NEGOCIO, type DadosNegocio, type MetricaNegocio} from "@/lib/consultor-negocio";
import {favoritoNegocio, MYOFFICE_NEGOCIO} from "@/lib/consultor-negocio-ponte";
import gerais from "./nova-area.module.css";
import estilos from "./negocio.module.css";
import { DetalheJornadaNovaArea } from "./jornada-detalhe";
import { PlanoCarreira2027, RegrasLideranca2027 } from "./plano-carreira-2027";
import { temDashboard2027 } from "@/lib/dashboard-tp-2027";

const euros = (k: MetricaNegocio) => k === "faturacao" || k === "comissoes";
function formatar(valor: number, k: MetricaNegocio, compacto = false) {
  return valor.toLocaleString("pt-PT", {maximumFractionDigits: k === "consultores" ? 0 : 2, ...(compacto ? {notation: "compact" as const} : {}), ...(euros(k) ? {style: "currency", currency: "EUR"} : {})});
}
const dataCurta = (iso: string) => iso.split("-").reverse().join("/");
const CORES_ANOS_MAPA = ["#bfc7a0", "#8e9963", "#4b5320"];
const corAnoMapa = (indice: number, total: number) => CORES_ANOS_MAPA[3 - total + indice];
function formatarBarra(valor: number, k: MetricaNegocio) {
  if (!euros(k)) return formatar(valor, k);
  if (Math.abs(valor) >= 1_000_000) return `${(valor / 1_000_000).toLocaleString("pt-PT", {maximumFractionDigits: 1})} M€`;
  if (Math.abs(valor) >= 1_000) return `${(valor / 1_000).toLocaleString("pt-PT", {maximumFractionDigits: 0})} k€`;
  return `${valor.toLocaleString("pt-PT", {maximumFractionDigits: 0})} €`;
}

function GraficoMensal({dados, metrica, anos, titulo}: {dados: DadosNegocio; metrica: MetricaNegocio; anos: number[]; titulo: string}) {
  const valores = anos.flatMap(a => MESES_NEGOCIO.map((_, i) => dados.meses[`${a}-${String(i + 1).padStart(2, "0")}`]?.[metrica] ?? 0));
  const minimo = Math.min(0, ...valores) * 1.18, maximo = Math.max(1, ...valores) * 1.18;
  const largura = 940, altura = 250, esquerda = 56, direita = 12, topo = 26, fundo = 30;
  const larguraGrupo = (largura - esquerda - direita) / 12, intervalo = 3;
  const larguraBarra = (larguraGrupo - intervalo * (anos.length + 1)) / Math.max(1, anos.length);
  const y = (v: number) => altura - fundo - (v - minimo) / (maximo - minimo) * (altura - topo - fundo);
  return <div className={estilos.graficoScroll}>
    <svg className={estilos.grafico} viewBox={`0 0 ${largura} ${altura}`} role="img" aria-label={`${titulo} por mês, ${anos.join(" / ")}. Valores por cima das barras e valores exatos na tabela abaixo.`}>
      {[0, .25, .5, .75, 1].map(t => {
        const valor = minimo + t * (maximo - minimo);
        return <g key={t}><line x1={esquerda} x2={largura - direita} y1={y(valor)} y2={y(valor)} stroke="#e8e8de" /><text x={esquerda - 7} y={y(valor) + 4} textAnchor="end">{formatarBarra(valor, metrica)}</text></g>;
      })}
      <line x1={esquerda} x2={largura - direita} y1={y(0)} y2={y(0)} stroke="#999b87" />
      {MESES_NEGOCIO.map((mes, i) => <g key={mes}>
        {anos.map((a, j) => {
          const valor = dados.meses[`${a}-${String(i + 1).padStart(2, "0")}`]?.[metrica];
          if (valor === undefined) return null;
          const x = esquerda + i * larguraGrupo + intervalo + j * (larguraBarra + intervalo);
          const topoBarra = Math.min(y(valor), y(0));
          return <g key={a}>
            <rect data-mapa-ano={a} x={x} y={topoBarra} width={larguraBarra} height={Math.max(1.5, Math.abs(y(0) - y(valor)))} rx="2" fill={corAnoMapa(j, anos.length)} stroke="rgba(75,83,32,.3)" strokeWidth="1" opacity={valor === 0 ? .3 : 1}><title>{mes} {a}: {formatar(valor, metrica)}</title></rect>
            <text data-valor-barra={valor} className={estilos.valorBarra} x={x + larguraBarra / 2} y={topoBarra - 4} textAnchor="middle">{formatarBarra(valor, metrica)}</text>
          </g>;
        })}
        <text x={esquerda + (i + .5) * larguraGrupo} y={altura - 8} textAnchor="middle">{mes}</text>
      </g>)}
    </svg>
  </div>;
}

function GraficoProjecao({valores, metrica, ano, titulo}: {valores: number[]; metrica: MetricaNegocio; ano: number; titulo: string}) {
  const [ativo, setAtivo] = useState<number | null>(null);
  const tooltipId = useId();
  const min = Math.min(0, ...valores), max = Math.max(1, ...valores);
  const y = (v: number) => 110 - (v - min) / (max - min) * 85;
  const pontos = valores.map((v, i) => `${30 + i * 55},${y(v)}`).join(" ");
  return <div className={estilos.projecaoInterativa} onPointerLeave={() => setAtivo(null)}>
    <svg className={estilos.projecaoGrafico} viewBox="0 0 340 145" role="group" aria-label={`Cenário de ${titulo} entre ${ano} e ${ano + 5}. Passa pelo ponto de cada ano para ver o valor.`}>
    <line x1="24" x2="315" y1={y(0)} y2={y(0)} stroke="#e3e4d7" />
    <polyline points={pontos} fill="none" stroke="#4b5320" strokeWidth="2.5" strokeDasharray="5 4" />
    {valores.map((v, i) => <g key={i}>
      <circle cx={30 + i * 55} cy={y(v)} r={ativo === i ? 5 : 3.5} fill="#4b5320" aria-hidden="true" />
      <circle className={estilos.pontoProjecao} cx={30 + i * 55} cy={y(v)} r="13" fill="transparent" role="button" tabIndex={0}
        data-projecao-ano={ano + i} aria-label={`${ano + i}: ${formatar(v, metrica)}`}
        aria-describedby={ativo === i ? tooltipId : undefined}
        onPointerEnter={() => setAtivo(i)} onPointerLeave={() => setAtivo(null)}
        onFocus={() => setAtivo(i)} onBlur={() => setAtivo(null)} onClick={() => setAtivo(i)}
        onKeyDown={e => {if (e.key === "Escape") setAtivo(null); else if (e.key === "Enter" || e.key === " ") {e.preventDefault(); setAtivo(i);}}} />
      <text x={30 + i * 55} y="137" textAnchor="middle">{ano + i}</text>
    </g>)}
    </svg>
    {ativo !== null && valores[ativo] !== undefined && <div id={tooltipId} role="tooltip" className={estilos.projecaoTooltip}
      style={{left: `${Math.max(25, Math.min(75, (30 + ativo * 55) / 340 * 100))}%`, top: `${y(valores[ativo]!) / 145 * 100}%`}}>
      <span>{ano + ativo} · {ativo === 0 ? "real, parcial" : "projeção"}</span><strong>{formatar(valores[ativo]!, metrica)}</strong>
    </div>}
  </div>;
}

export function NegocioNovaArea({email, vistaInicial = "mapas"}: {email: string; vistaInicial?: "mapas" | "patamar"}) {
  const piloto = temDashboard2027(email);
  const [dados, setDados] = useState<DadosNegocio | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [aba, setAba] = useState<"mapas" | "projecoes" | "patamar" | "plano2027">(vistaInicial);
  useEffect(() => {setAba(vistaInicial);}, [vistaInicial]);
  const [metrica, setMetrica] = useState<MetricaNegocio>("faturacao");
  const [anoSelecionado, setAnoSelecionado] = useState<number | null>(null);
  const [fatorTexto, setFatorTexto] = useState("");
  const [copiado, setCopiado] = useState(false);
  const favorito = useRef<HTMLAnchorElement>(null);
  const pedido = useRef(false);
  const carregar = useCallback(async () => {
    if (pedido.current) return;
    pedido.current = true;
    try {
      const r = await fetch("/api/consultor/nova-area/negocio", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({email, acao: "ler"})});
      const c = await r.json();
      if (!r.ok) { if ([401, 403].includes(r.status)) setDados(null); throw new Error(c.erro ?? "Não foi possível carregar o dashboard."); }
      setDados(c.dados); setErro("");
    } catch (falha) {setErro(falha instanceof Error ? falha.message : "Falha de ligação. Tenta novamente.");}
    finally {pedido.current = false; setCarregando(false);}
  }, [email]);
  useEffect(() => {
    if (aba === "patamar" || aba === "plano2027") return;
    void carregar();
    const aoVoltar = () => {if (document.visibilityState === "visible") void carregar();};
    window.addEventListener("focus", aoVoltar); document.addEventListener("visibilitychange", aoVoltar);
    return () => {window.removeEventListener("focus", aoVoltar); document.removeEventListener("visibilitychange", aoVoltar);};
  }, [carregar, aba]);
  useEffect(() => {favorito.current?.setAttribute("href", favoritoNegocio(window.location.origin));}, [carregando]);
  const medio = dados ? fatorMedioNegocio(dados) : 1;
  const digitado = Number(fatorTexto.replace(",", "."));
  const fatorValido = fatorTexto === "" || (Number.isFinite(digitado) && digitado >= 0 && digitado <= 10);
  const fator = fatorTexto === "" || !fatorValido ? medio : digitado;
  const ano = dados ? Number(dados.ate.slice(0, 4)) : 0;
  const mes = dados ? Number(dados.ate.slice(5, 7)) : 0;
  const anos = dados ? anosNegocio(dados) : [];
  const anoMapa = anoSelecionado !== null && anos.includes(anoSelecionado) ? anoSelecionado : ano;
  const anosGrafico = [anoMapa - 2, anoMapa - 1, anoMapa].filter(a => anos.includes(a));
  const tpsTotais = dados?.versao === VERSAO_DADOS_NEGOCIO;
  const rotulo = (k: MetricaNegocio) => k === "consultores" && !tpsTotais ? "Novos TPs da equipa (por atualizar)" : k === "comissoes" && !dados?.versao ? "Comissões (por atualizar)" : ROTULOS_NEGOCIO[k];
  const metricasProjecao = piloto ? METRICAS_NEGOCIO.filter(k => k !== "comissoes") : METRICAS_NEGOCIO;
  const projecoesHistoricas = dados && <>
    <article className={estilos.painel}><h2>{piloto ? "Crescimento dos indicadores da organização" : "Simula os próximos cinco anos"}</h2><p>O ponto de partida é o acumulado real até {dataCurta(dados.ate)}. Cada ano seguinte aplica o fator escolhido a essa base{piloto ? ". As comissões do novo plano são simuladas acima, com margem e ciclos próprios." : ", como no dashboard admin."}</p><div className={estilos.simulador}><label htmlFor="negocio-fator">Fator de crescimento anual<input id="negocio-fator" type="number" min="0" max="10" step="0.1" placeholder={String(medio)} value={fatorTexto} onChange={e => setFatorTexto(e.target.value)} aria-invalid={!fatorValido} /></label><button type="button" className={estilos.secundario} onClick={() => setFatorTexto("")}>Repor média atual (×{medio})</button></div>{!fatorValido && <p role="alert" className={estilos.erro}>Escolhe um fator entre 0 e 10. A pré-visualização usa a média atual até corrigires o valor.</p>}<p className={estilos.nota}>×1 mantém · ×1,1 cresce 10% · ×2 duplica por ano. A média usa apenas os indicadores com base de comparação; sem base, usa ×1. São cenários matemáticos sobre um acumulado parcial, sem garantia de resultados.</p></article>
    <div className={estilos.projecoes}>{metricasProjecao.map(k => {
      const valores = projecoesNegocio(resumoNegocio(dados, k).atual, fator);
      return <article key={k} className={estilos.cartao}><h3>{rotulo(k)}</h3><GraficoProjecao valores={valores} metrica={k} ano={ano} titulo={rotulo(k)} /><span>Cenário para {ano + 5}</span><strong>{formatar(valores[5]!, k)}</strong><small>Fator ×{fator} por ano</small></article>;
    })}</div>
    <div className={estilos.tabelaScroll}><table><caption>Valores das projeções · fator ×{fator}</caption><thead><tr><th scope="col">Indicador</th>{Array.from({length: 6}, (_, i) => <th key={i} scope="col">{ano + i}{i === 0 ? " (real, parcial)" : " (cenário)"}</th>)}</tr></thead><tbody>{metricasProjecao.map(k => <tr key={k}><th scope="row">{rotulo(k)}</th>{projecoesNegocio(resumoNegocio(dados, k).atual, fator).map((v, i) => <td key={i}>{formatar(v, k)}</td>)}</tr>)}</tbody></table></div>
  </>;

  return <section className={estilos.raiz} aria-label="Estatísticas e projeções">
    <div className={gerais.intro}><span className={gerais.etiqueta}>ESTATÍSTICAS E PROJEÇÕES</span><h1>{piloto ? ({mapas: "Maps", projecoes: "Projeções", plano2027: "Via comercial", patamar: "Via liderança"})[aba] : aba === "patamar" ? "O teu próximo patamar" : "Mapas e Projeções"}<span>.</span></h1><p>{aba === "patamar" ? "Os requisitos que faltam e as pessoas da tua organização que podes acompanhar." : aba === "plano2027" ? "A progressão de Coordenador pela via comercial: Especialista, Pro e Elite." : "A evolução do teu negócio, com os números recolhidos da tua conta MyOffice."}</p></div>
    <div className={estilos.abas} role="group" aria-label="Vista do negócio"><button type="button" aria-pressed={aba === "mapas"} onClick={() => setAba("mapas")}>{piloto ? "Maps" : "Mapas"}</button><button type="button" aria-pressed={aba === "projecoes"} onClick={() => setAba("projecoes")}>Projeções</button>{piloto && <button type="button" aria-pressed={aba === "plano2027"} onClick={() => setAba("plano2027")}>Via comercial</button>}<button type="button" aria-pressed={aba === "patamar"} onClick={() => setAba("patamar")}>{piloto ? "Via liderança" : "Próximo patamar"}</button></div>
    {piloto && <div hidden={aba !== "plano2027" && aba !== "projecoes"}><PlanoCarreira2027 key={email} email={email} ativo={aba === "plano2027" || aba === "projecoes"} modo={aba === "projecoes" ? "projecoes" : "regras"} /></div>}
    {aba === "patamar" ? <div data-via-lideranca={piloto || undefined}><DetalheJornadaNovaArea key={email} email={email} />{piloto && <RegrasLideranca2027 />}</div> : aba === "plano2027" ? null : <>
    <details className={estilos.instrucoes} open={!carregando && !dados ? true : undefined}>
      <summary>Atualizar os dados pelo MyOffice</summary>
      <div className={estilos.instrucoesCorpo}>
        <p><strong>Instala uma vez:</strong> no computador, arrasta este botão para a barra de favoritos do browser.</p>
        <a ref={favorito} className={estilos.botao} draggable onClick={e => e.preventDefault()}>Atualizar o meu negócio</a>
        <ol><li>Abre o <a href={MYOFFICE_NEGOCIO} target="_blank" rel="noopener noreferrer">MyOffice</a> e entra com <strong>{email}</strong>.</li><li>No separador do MyOffice, clica no favorito <strong>Atualizar o meu negócio</strong>.</li><li>Mantém as duas janelas abertas até terminar. Depois, volta aqui.</li></ol>
        <p className={estilos.nota}>Se já tinhas este favorito, substitui-o por este botão para juntar a tua faturação e os teus pontos aos da equipa. A instalação é feita no computador; podes consultar os resultados no telemóvel.</p>
        <button className={estilos.secundario} type="button" onClick={async () => {try {await navigator.clipboard.writeText(favoritoNegocio(window.location.origin)); setCopiado(true);} catch {setErro("Não foi possível copiar. Arrasta o botão para a barra de favoritos.");}}}>{copiado ? "Código copiado" : "Copiar código para criar o favorito à mão"}</button>
      </div>
    </details>
    {erro && <p className={estilos.erro} role="alert">{erro} <button type="button" className={estilos.secundario} onClick={() => void carregar()}>Tentar novamente</button></p>}
    {carregando ? <p role="status">A carregar os teus mapas…</p> : !dados ? <div className={estilos.vazio}><h2>O teu primeiro mapa começa aqui</h2><p>Atualiza pelo MyOffice para veres as comissões próprias e passivas, o histórico desde o teu ano de entrada (no máximo desde 2019) e as projeções.</p></div> : <>
      {dados.versao !== 5 && !tpsTotais && <p className={estilos.aviso} role="status">Estes dados são da versão anterior e não coincidem com o separador Negócio do MyOffice. Substitui o favorito e atualiza pelo MyOffice para veres o total do teu negócio (próprio + equipa).</p>}
      {!tpsTotais && <p className={estilos.aviso} role="status">Atualiza pelo MyOffice para veres os TPs totais da tua organização, incluindo a tua conta. A contagem guardada ainda mostra as novas entradas da equipa.</p>}
      <div className={estilos.estado}><span>Dados até <strong>{dataCurta(dados.ate)}</strong> · Atualizado em {new Date(dados.atualizadoEm).toLocaleString("pt-PT", {dateStyle: "short", timeStyle: "short", timeZone: "Europe/Lisbon"})}</span><button type="button" className={estilos.secundario} onClick={() => void carregar()}>Recarregar dados guardados</button></div>
      {aba === "mapas" ? <>
        <div className={estilos.cartoes}>{METRICAS_NEGOCIO.map(k => {
          const r = resumoNegocio(dados, k);
          return <article className={estilos.cartao} key={k}><span>{rotulo(k)}</span><strong>{formatar(r.atual, k)}</strong><small>{k === "consultores" && tpsTotais ? "Total em " : "1 de janeiro a "}{dataCurta(dados.ate)}</small><p>{r.variacao === null ? "Sem base de comparação no ano anterior" : `${r.variacao > 0 ? "+" : ""}${r.variacao}% face à mesma data de ${ano - 1}`}</p></article>;
        })}</div>
        <article className={estilos.painel}>
          <div className={estilos.cabecalho}><h2>Evolução mensal</h2><div className={estilos.filtros}><label htmlFor="negocio-indicador">Indicador <select id="negocio-indicador" value={metrica} onChange={e => setMetrica(e.target.value as MetricaNegocio)}>{METRICAS_NEGOCIO.map(k => <option key={k} value={k}>{rotulo(k)}</option>)}</select></label><label htmlFor="negocio-ano">Ano final <select id="negocio-ano" value={anoMapa} onChange={e => setAnoSelecionado(Number(e.target.value))}>{anos.map(a => <option key={a} value={a}>{a}</option>)}</select></label></div></div>
          <div className={estilos.legenda}>{anosGrafico.map((a, i) => <span key={a}><i style={{background: corAnoMapa(i, anosGrafico.length)}} />{a}</span>)}</div>
          <GraficoMensal dados={dados} metrica={metrica} anos={anosGrafico} titulo={rotulo(metrica)} />
          <p className={estilos.nota}>O mês de {MESES_NEGOCIO[mes - 1]} de {ano} inclui apenas os dados até {dataCurta(dados.ate)}. Os cartões comparam os mesmos dias nos dois anos.</p>
        </article>
        <div className={estilos.tabelaScroll}><table><caption>Mapa mensal · {rotulo(metrica)} · histórico {anos[0]}–{ano}</caption><thead><tr><th scope="col">Ano</th>{MESES_NEGOCIO.map(m => <th key={m} scope="col">{m}</th>)}<th scope="col">{metrica === "consultores" && tpsTotais ? "Total na última data" : "Total recolhido"}</th></tr></thead><tbody>{anos.map(a => <tr key={a}><th scope="row">{a}</th>{MESES_NEGOCIO.map((m, i) => {const v = dados.meses[`${a}-${String(i + 1).padStart(2, "0")}`]?.[metrica]; return <td key={m}>{v === undefined ? "—" : formatar(v, metrica)}</td>;})}<td><strong>{formatar(totalAnoNegocio(dados, metrica, a), metrica)}</strong></td></tr>)}</tbody></table></div>
        <p className={estilos.nota}>Faturação Total = reservas + subscrições + gifts, os teus e os da tua equipa, como em Negócio → Visão Geral do Negócio no MyOffice. Pontos totais = os teus pontos + os da tua equipa, como no Top Pontos do MyOffice. {tpsTotais ? "TPs totais = tu e todos os TPs diretos e indiretos da tua organização atual que já tinham entrado em cada data. Cada mês mostra o total até ao seu último dia; no mês atual, até à data da atualização. Estes totais não se somam entre meses." : "A contagem antiga de TPs corresponde apenas às novas entradas da equipa no período."} Comissões totais = Comissões Ativas + Comissões Passivas, como no mesmo separador do MyOffice. O histórico começa no ano de entrada registado; sem essa data, procura desde 2019.</p>
      </> : <>
        {piloto ? <details className={estilos.instrucoes}><summary>Projeções gerais da organização</summary><div className={estilos.instrucoesCorpo}>{projecoesHistoricas}</div></details> : projecoesHistoricas}
      </>}
    </>}
    </>}
  </section>;
}
