"use client";
import { useEffect, useId, useRef, useState } from "react";
import { aniversarioRenovacao, comissaoDiretaPlano, diferencialPatamares, INICIO_PLANO_2027, janelasBonus2027, NIVEIS_COMERCIAIS, percentagemDiretaPlano, percentagemPatamar, simularBonus2027, simularCiclosComerciais, TABELA_CARREIRA_2027, type CategoriaComercial, type PerfilPlano2027 } from "@/lib/plano-carreira-2027";
import { calcularVenda } from "@/lib/calculadora-venda";
import { temDashboard2027 } from "@/lib/dashboard-tp-2027";
import { usePainelPiloto } from "./use-painel-piloto";
import s from "./plano-carreira-2027.module.css";

const euros = (v: number) => v.toLocaleString("pt-PT", { style: "currency", currency: "EUR", maximumFractionDigits: 2 });
const n = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 2 });
const data = (v: string) => v.split("-").reverse().join("/");
const quantidade = (texto: string): number | null => texto.trim() === "" ? null : Number(texto.replace(",", "."));
const nomeComercial = (id: string | null) => id === null ? "Por confirmar" : NIVEIS_COMERCIAIS.find(c => c.id === id)?.nome ?? "Por confirmar";
type Linha = ReturnType<typeof simularCiclosComerciais>[number];

export function PlanoCarreira2027({ email, modo, ativo }: { email: string; modo: "regras" | "projecoes"; ativo: boolean }) {
  const piloto = temDashboard2027(email);
  const { dados, erro, carregar, aCarregar } = usePainelPiloto<PerfilPlano2027>("/api/consultor/nova-area/plano-carreira", email, {}, ativo && piloto);
  if (!piloto) return null;
  if (!dados) return <section className={s.raiz} aria-label="Plano de carreira 2027">{aCarregar && !erro ? <p role="status">A carregar o teu plano…</p> : <p role="alert">{erro}<button type="button" onClick={() => void carregar()}>Tentar novamente</button></p>}</section>;
  return <section className={s.raiz} data-plano-carreira-2027 aria-label="Plano de carreira 2027">
    {erro && <p role="alert" className={s.erro}>{erro} <button type="button" onClick={() => void carregar()}>Atualizar plano</button></p>}
    <div hidden={modo !== "regras"}><RegrasPlano perfil={dados} /></div><div hidden={modo !== "projecoes"}><SimuladorComercial perfil={dados} /></div>
  </section>;
}

function RegrasPlano({ perfil }: { perfil: PerfilPlano2027 }) {
  const anterior = percentagemPatamar(perfil.patamar, "2026-12-31"), nova = percentagemPatamar(perfil.patamar, INICIO_PLANO_2027);
  return <div data-via-comercial><header className={s.intro}><span>VIA COMERCIAL · COORDENADOR</span><h2>Especialista, Pro e Elite</h2><p>A comissão incide sobre a margem líquida da reserva. Nas tuas vendas aplica-se a percentagem válida mais alta entre o patamar de carreira e a via comercial.</p></header>
    <div className={s.resumo}><article><span>Patamar confirmado no MyOffice</span><strong data-plano-patamar>{perfil.patamar ?? "Por confirmar"}</strong><p>{perfil.pontosCarreira === null ? "Pontos de carreira por atualizar." : `${n(perfil.pontosCarreira)} pontos acumulados de carreira.`}</p><p>Comissão do patamar: {anterior === null ? "por confirmar" : `${anterior}% no plano anterior`} → <b>{nova === null ? "por confirmar" : `${nova}% para reservas desde 01/01/2027`}</b>.</p></article><article><span>Via comercial da tua conta</span><strong>Por confirmar</strong><p>Data de renovação, pontos pessoais do ciclo e qualificação vigente ainda não disponíveis na importação.</p><p>Os pontos totais da organização não substituem os teus pontos pessoais do ciclo.</p></article></div>
    {perfil.atualizadoEm && <p className={s.nota}>Patamar e pontos atualizados em {new Date(perfil.atualizadoEm).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon", dateStyle: "short", timeStyle: "short" })}.</p>}
    {perfil.ativo === false && <p className={s.nota}>A conta está sem estado ativo na última importação. A consulta do plano não confirma acesso a comissões.</p>}
    <article className={s.cartao}><h3>A tua via comercial, ciclo a ciclo</h3><p>Aplica-se a partir de Coordenador. O ciclo começa na renovação de cada conta. Juntas pontos pessoais confirmados pelos check-outs durante 365 dias; esses pontos definem a percentagem do ciclo seguinte. A nova contagem começa do zero.</p>
      <div className={s.comerciais}>{NIVEIS_COMERCIAIS.slice(1).map(c => <article key={c.id}><strong>{c.nome}</strong><b>{c.percentagem}%</b><span>{n(c.pontos)} pontos próprios no ciclo anterior</span></article>)}</div>
      <p>Com menos de 400 pontos, o ciclo seguinte fica sem qualificação comercial e aplica a percentagem do patamar de carreira. A carreira e os seus pontos acumulados mantêm-se.</p>
    </article>
    <details className={s.cartao}><summary>Renovação e custos na Europa</summary><p>Anuidade de 300 €; subscrição inicial de 349 €. Deixa de existir um mínimo anual de vendas para manter a conta ativa. A FAQ prevê uma regularização até 60 dias após a anuidade, por 349 €.</p><p>O calendário transitório da anuidade depende de ter havido uma adesão ou uma renovação em 2026. A data real da conta precisa de confirmação.</p></details><p className={s.nota}>Fonte: formação da empresa e FAQs atualizadas em 23/12/2026, com as tuas decisões de renovação e perda de qualificação. Os 12% dos exemplos são uma margem média ajustável.</p>
  </div>;
}

export function RegrasLideranca2027() {
  return <section className={s.raiz} aria-label="Referência da via liderança">
    <details className={s.cartao}><summary>Percentagens antes e depois de 1 de janeiro</summary><div className={s.tabela}><table><caption>Comissão direta sobre a margem líquida</caption><thead><tr><th>Patamar</th><th>Pontos de carreira</th><th>Reservas até 2026</th><th>Reservas desde 2027</th></tr></thead><tbody>{TABELA_CARREIRA_2027.map(p => <tr key={p.nome}><th>{p.nome}</th><td>{n(p.pontos)}</td><td>{p.anterior}%</td><td>{p.direta}%</td></tr>)}</tbody></table></div><p>Conta a data em que a reserva foi feita. Uma reserva anterior a janeiro mantém o plano anterior, mesmo com check-out em 2027.</p></details>
    <details className={s.cartao}><summary>Bónus de acompanhamento · 50 €</summary><p>Por cada novo TP direto, o bónus exige as quatro condições:</p><ul><li>5.000 € de reservas do novo TP feitas nos primeiros 30 dias após a adesão.</li><li>10.000 € de reservas próprias do patrocinador feitas nos primeiros 365 dias após essa adesão.</li><li>Check-outs suficientes das reservas elegíveis do novo TP para perfazer 5.000 €.</li><li>Check-outs suficientes das reservas elegíveis do patrocinador para perfazer 10.000 €.</li></ul><p>A faturação acumulada do CSV não permite confirmar este bónus. O pagamento fica por verificar até existirem as reservas e os check-outs elegíveis.</p></details>
  </section>;
}

function SimuladorComercial({ perfil }: { perfil: PerfilPlano2027 }) {
  const [patamar, setPatamar] = useState(perfil.patamar ?? ""), escolhido = useRef(false);
  const [inicio, setInicio] = useState(""), [vendas, setVendas] = useState(""), [margem, setMargem] = useState("12"), [fator, setFator] = useState("1");
  const [pontos, setPontos] = useState(["", "", "", "", ""]), [custos, setCustos] = useState("nenhum");
  const [datas, setDatas] = useState(["", "", "", "", ""]);
  useEffect(() => { if (!escolhido.current) setPatamar(perfil.patamar ?? ""); }, [perfil.patamar]);
  let linhas: Linha[] = [], erro = "", renovacoes: string[] = [];
  try {
    if (inicio) {
      if (quantidade(margem) === null || quantidade(fator) === null) throw Error("Preenche a margem e o fator de crescimento.");
      renovacoes = [inicio, ...datas.map((d, i) => d || aniversarioRenovacao(inicio, i + 1))];
      linhas = simularCiclosComerciais({ inicio, patamar: patamar || null, vendas: quantidade(vendas), margem: quantidade(margem)!, fator: quantidade(fator)!, pontos: pontos.map(quantidade), renovacoes });
    }
  } catch (e) { erro = e instanceof Error ? e.message : "Revê os valores do cenário."; }
  const comCustos = linhas.map((l, i) => ({ ...l, custo: custos === "nenhum" ? 0 : custos === "adesao" && i === 0 ? 349 : 300 }));
  return <><header className={s.intro}><span>PROJEÇÕES · NOVO PLANO</span><h2>Simula os próximos cinco ciclos</h2><p>Escolhe a renovação e os valores que queres explorar. Os pontos deste ciclo definem a qualificação do seguinte; a comissão das tuas reservas usa a maior percentagem válida nesse ciclo.</p></header>
    <div className={s.cartao}><div className={s.campos}>
      <label>Patamar de carreira a simular<select data-plano-campo="patamar" value={patamar} onChange={e => { escolhido.current = true; setPatamar(e.target.value); }}><option value="">Por confirmar</option>{TABELA_CARREIRA_2027.map(p => <option key={p.nome}>{p.nome}</option>)}</select></label>
      <label>Renovação / início do primeiro ciclo<input data-plano-campo="inicio" type="date" min={INICIO_PLANO_2027} value={inicio} onChange={e => { setInicio(e.target.value); setDatas(["", "", "", "", ""]); }} /></label>
      <label>Vendas próprias no primeiro ciclo (€)<input data-plano-campo="vendas" type="number" min={0} max={1e12} step=".01" value={vendas} onChange={e => setVendas(e.target.value)} /></label>
      <label>Margem líquida média (%)<input data-plano-campo="margem" type="number" min={0} max={100} step=".1" value={margem} onChange={e => setMargem(e.target.value)} /></label>
      <label>Fator de vendas por ciclo<input data-plano-campo="fator" type="number" min={0} max={10} step=".1" value={fator} onChange={e => setFator(e.target.value)} /></label>
      <label>Custos a considerar<select data-plano-campo="custos" value={custos} onChange={e => setCustos(e.target.value)}><option value="nenhum">Sem deduzir custos</option><option value="renovacao">Anuidade · 300 € por ciclo</option><option value="adesao">Nova adesão · 349 €, depois 300 €</option></select></label>
    </div><p className={s.nota}>Cenário manual, sem alterar a tua conta. A data não é uma renovação importada. Parte de um primeiro ciclo sem qualificação comercial; os pontos indicados são hipóteses confirmadas no fim de cada ciclo. Campo vazio significa por confirmar; zero é um valor explícito. A margem de 12% é apenas um exemplo. ×1 mantém as vendas; ×1,1 cresce 10% por ciclo.</p></div>
    {erro && <p className={s.erro} role="alert">{erro}</p>}
    {!inicio && <p className={s.pendente} role="status">Indica a data de renovação que queres simular para veres os cinco ciclos.</p>}
    {!!renovacoes.length && <details className={s.cartao}><summary>Datas das próximas renovações</summary><p className={s.nota}>As sugestões seguem os aniversários anuais dos exemplos das FAQs. Ajusta às datas de renovação que pretendes simular, incluindo anos bissextos.</p><div className={s.campos}>{renovacoes.slice(1).map((d, i) => <label key={i}>Início do {i + 2}.º ciclo<input type="date" data-plano-renovacao={i} value={d} onChange={e => setDatas(v => v.map((anterior, j) => i === j ? e.target.value : anterior))} /></label>)}</div></details>}
    {!!linhas.length && <><div className={s.tabela}><table data-plano-ciclos><caption>Cenário de vendas próprias · os pontos só alteram a percentagem do ciclo seguinte</caption><thead><tr><th>Ciclo</th><th>Qualificação vigente</th><th>Percentagem aplicada</th><th>Vendas próprias</th><th>Comissão direta</th><th>Pontos próprios neste ciclo</th><th>No ciclo seguinte</th>{custos !== "nenhum" && <th>Após custo selecionado</th>}</tr></thead><tbody>{comCustos.map((l, i) => <tr key={l.ciclo} data-plano-ciclo={l.ciclo}><th>{l.ciclo}.º ciclo<small>{data(l.inicio)} a {data(l.fim)}</small></th><td>{nomeComercial(l.categoria)}</td><td data-plano-percentagem>{l.percentagem === null ? "Por confirmar" : `${l.percentagem}%`}</td><td>{l.vendas === null ? "—" : euros(l.vendas)}</td><td data-plano-comissao>{l.comissao === null ? "—" : euros(l.comissao)}</td><td><input aria-label={`Pontos próprios com check-out no ciclo ${l.ciclo}`} data-plano-pontos={i} type="number" min={0} max={1e12} step=".01" value={pontos[i]} onChange={e => setPontos(v => v.map((p, j) => i === j ? e.target.value : p))} /></td><td data-plano-seguinte>{nomeComercial(l.seguinte)}</td>{custos !== "nenhum" && <td>{l.comissao === null ? "—" : euros(l.comissao - l.custo)}<small>Custo: {euros(l.custo)}</small></td>}</tr>)}</tbody></table></div><GraficoCiclos linhas={linhas} /><p className={s.nota}>As comissões apresentadas são apenas das vendas próprias simuladas. As vendas previstas não atribuem pontos automaticamente. A carreira mantém o patamar escolhido; uma promoção real depende dos seus pontos e requisitos de equipa. As datas do cenário seguem as renovações anuais sugeridas, que podes ajustar. Datas oficiais de renovação, quando disponíveis, prevalecem.</p></>}
    <CalculadoraReserva patamar={patamar} /><CalculadoraDiferencial patamar={patamar} /><CalculadoraBonus />
  </>;
}

function GraficoCiclos({ linhas }: { linhas: Linha[] }) {
  const [ativo, setAtivo] = useState<number | null>(null), id = useId(), max = Math.max(1, ...linhas.map(l => l.comissao ?? 0));
  const y = (valor: number) => 135 - valor / max * 105;
  if (!linhas.some(l => l.comissao !== null)) return null;
  return <figure className={s.grafico}><figcaption>Comissão direta simulada por ciclo</figcaption><svg viewBox="0 0 500 175" role="group" aria-label="Comissões simuladas. Toca ou foca cada ciclo para ver o valor."><line x1="35" x2="465" y1="135" y2="135" stroke="#d2d8c2" />{linhas.map((l, i) => <g key={l.ciclo}>{i > 0 && l.comissao !== null && linhas[i - 1]!.comissao !== null && <line x1={45 + (i - 1) * 100} x2={45 + i * 100} y1={y(linhas[i - 1]!.comissao!)} y2={y(l.comissao)} stroke="#4b5320" strokeWidth="3" />}{l.comissao !== null && <><circle cx={45 + i * 100} cy={y(l.comissao)} r="5" fill="#4b5320" /><circle data-plano-grafico={i} role="button" tabIndex={0} aria-label={`Ciclo ${l.ciclo}: ${euros(l.comissao)}`} aria-describedby={ativo === i ? id : undefined} cx={45 + i * 100} cy={y(l.comissao)} r="16" fill="transparent" onPointerEnter={() => setAtivo(i)} onPointerLeave={() => setAtivo(null)} onFocus={() => setAtivo(i)} onBlur={() => setAtivo(null)} onClick={() => setAtivo(i)} onKeyDown={e => { if (e.key === "Escape") setAtivo(null); if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setAtivo(i); } }} /></>}<text x={45 + i * 100} y="162" textAnchor="middle">Ciclo {l.ciclo}</text></g>)}</svg>{ativo !== null && linhas[ativo]?.comissao !== null && <p id={id} role="tooltip">Ciclo {ativo + 1} · {data(linhas[ativo]!.inicio)} a {data(linhas[ativo]!.fim)} · <strong>{euros(linhas[ativo]!.comissao!)}</strong></p>}</figure>;
}

function CalculadoraReserva({ patamar }: { patamar: string }) {
  const [dia, setDia] = useState(INICIO_PLANO_2027), [vendas, setVendas] = useState(""), [margem, setMargem] = useState("12"), [categoria, setCategoria] = useState("sem");
  let resultado: number | null = null, taxa: number | null = null, pontos: number | null = null, erro = "";
  try { taxa = percentagemDiretaPlano(patamar, dia, categoria as CategoriaComercial); if (quantidade(margem) !== null) { resultado = comissaoDiretaPlano(quantidade(vendas), quantidade(margem)!, taxa); if (quantidade(vendas) !== null) pontos = calcularVenda(quantidade(vendas)!, quantidade(margem)!, taxa ?? 0)?.pontos ?? null; } } catch (e) { erro = e instanceof Error ? e.message : "Revê os valores."; }
  return <details className={s.cartao}><summary>Comparar uma reserva antes e depois de janeiro</summary><div className={s.campos}><label>Data em que a reserva foi feita<input type="date" data-reserva-plano="data" value={dia} onChange={e => setDia(e.target.value)} /></label><label>PVP da reserva (€)<input type="number" min={0} step=".01" data-reserva-plano="vendas" value={vendas} onChange={e => setVendas(e.target.value)} /></label><label>Margem líquida (%)<input type="number" min={0} max={100} step=".1" data-reserva-plano="margem" value={margem} onChange={e => setMargem(e.target.value)} /></label><label>Qualificação comercial já vigente (a partir de Coordenador)<select data-reserva-plano="categoria" value={categoria} onChange={e => setCategoria(e.target.value)}>{NIVEIS_COMERCIAIS.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label></div>{erro && <p role="alert" className={s.erro}>{erro}</p>}<p data-reserva-plano-resultado role="status">Comissão direta no cenário: <strong>{resultado === null ? "Por confirmar" : euros(resultado)}</strong>{taxa !== null ? ` · ${taxa}% sobre a margem` : ""}.</p><p data-reserva-plano-pontos>Estimativa de pontos: <strong>{pontos === null ? "Por confirmar" : n(pontos)}</strong>. Fatura??o × margem líquida ÷ 100 ÷ 200, mantendo a regra existente. A confirmação ocorre no MyOffice após o check-out.</p><p className={s.nota}>Usa o patamar escolhido no cenário. A data de check-out não muda o regime da reserva. A qualificação comercial escolhida é uma hipótese de simulação.</p></details>;
}

function CalculadoraDiferencial({ patamar }: { patamar: string }) {
  const [canal, setCanal] = useState("Coordenador"), [vendas, setVendas] = useState(""), [margem, setMargem] = useState("12");
  let taxa: number | null = null, valor: number | null = null, erro = "";
  try { taxa = diferencialPatamares(patamar, canal); if (quantidade(margem) !== null) valor = comissaoDiretaPlano(quantidade(vendas), quantidade(margem)!, taxa); } catch (e) { erro = e instanceof Error ? e.message : "Revê os valores."; }
  return <details className={s.cartao}><summary>Simular o diferencial de um canal</summary><p>Exemplo de vendas de um TP, sem patamares intermédios. O cálculo usa os patamares de carreira, preservando os diferenciais atuais.</p><div className={s.campos}><label>Patamar do TP do canal<select data-diferencial-plano="patamar" value={canal} onChange={e => setCanal(e.target.value)}>{TABELA_CARREIRA_2027.map(p => <option key={p.nome}>{p.nome}</option>)}</select></label><label>Vendas deste TP (€)<input data-diferencial-plano="vendas" type="number" min={0} step=".01" value={vendas} onChange={e => setVendas(e.target.value)} /></label><label>Margem líquida (%)<input data-diferencial-plano="margem" type="number" min={0} max={100} step=".1" value={margem} onChange={e => setMargem(e.target.value)} /></label></div>{erro && <p role="alert" className={s.erro}>{erro}</p>}<p role="status" data-diferencial-plano-resultado>Diferencial: {taxa === null ? "Por confirmar" : `${taxa}%`} · <strong>{valor === null ? "Valor por confirmar" : euros(valor)}</strong>.</p><p className={s.nota}>A categoria comercial nas vendas próprias não altera este diferencial. Uma organização com patamares intermédios exige o apuramento de cada linha; este exemplo não é a previsão das comissões totais da equipa.</p></details>;
}

function CalculadoraBonus() {
  const [adesao, setAdesao] = useState(""), [valores, setValores] = useState({ reservasTP30: "", reservasProprias365: "", checkoutsTP: "", checkoutsProprios: "" });
  let janelas: ReturnType<typeof janelasBonus2027> | null = null, bonus: number | null = null, erro = "";
  try { if (adesao) { janelas = janelasBonus2027(adesao); bonus = simularBonus2027(Object.fromEntries(Object.entries(valores).map(([k, v]) => [k, quantidade(v)])) as Parameters<typeof simularBonus2027>[0]); } } catch (e) { erro = e instanceof Error ? e.message : "Revê os valores."; }
  const campos = [["reservasTP30", "Reservas do novo TP nos primeiros 30 dias (€)"], ["reservasProprias365", "As tuas reservas nos primeiros 365 dias após essa adesão (€)"], ["checkoutsTP", "Reservas elegíveis do TP já com check-out (€)"], ["checkoutsProprios", "As tuas reservas elegíveis já com check-out (€)"]] as const;
  return <details className={s.cartao}><summary>Simular as condições do bónus de 50 €</summary><p>Introduz apenas montantes das reservas elegíveis deste novo TP direto e da janela correspondente do patrocinador.</p><div className={s.campos}><label>Data de adesão do novo TP<input type="date" min={INICIO_PLANO_2027} data-bonus-plano="adesao" value={adesao} onChange={e => setAdesao(e.target.value)} /></label>{campos.map(([id, titulo]) => <label key={id}>{titulo}<input data-bonus-plano={id} type="number" min={0} step=".01" value={valores[id]} onChange={e => setValores(v => ({ ...v, [id]: e.target.value }))} /></label>)}</div>{janelas && <p className={s.nota}>Booking date das reservas do TP: {data(janelas.inicio)} a {data(janelas.fimReservasTP)}. As tuas reservas: {data(janelas.inicio)} a {data(janelas.fimReservasPatrocinador)}. Os check-outs podem ocorrer depois dessas janelas.</p>}{erro && <p role="alert" className={s.erro}>{erro}</p>}<p role="status" data-bonus-plano-resultado>{bonus === null ? "Condições por verificar: preenche os quatro montantes e a data." : bonus === 50 ? "As quatro condições estão cumpridas neste cenário: 50 €." : "Ainda faltam condições neste cenário: bónus por cumprir."}</p><p className={s.nota}>Esta simulação não confirma nem regista um pagamento. As reservas elegíveis e eventuais cancelamentos têm de ser validados nas fontes oficiais.</p></details>;
}
