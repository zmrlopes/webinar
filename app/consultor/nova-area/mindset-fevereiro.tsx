"use client";

import { useEffect, useState } from "react";
import {
  QUESTIONARIO_MINDSET_FEVEREIRO,
  OPCOES_INTERESSE, OPCOES_FAMILIA, OPCOES_BABYSITTING, OPCOES_TEMAS, OPCOES_DINAMICAS,
  MAXIMO_TEMAS, INTERESSE_AUSENTE,
  type OpcaoInteresse, type OpcaoFamilia, type OpcaoBabysitting, type OpcaoTema, type OpcaoDinamica,
  type RespostaMindsetFevereiro,
} from "@/lib/questionario-mindset-fevereiro";
import { avisoSondagemMindsetFevereiro, type AtualizarAvisoSondagem } from "@/lib/sondagens-eventos";
import estilos from "./nova-area.module.css";
import s from "./eventos.module.css";
import m from "./mindset-fevereiro.module.css";

interface FormularioMindset {
  interesse: OpcaoInteresse | null;
  motivoAusencia: string;
  familia: OpcaoFamilia | null;
  acompanhantesAdultos: string;
  numCriancas: string;
  idadesCriancas: string;
  babysitting: OpcaoBabysitting | null;
  temas: OpcaoTema[];
  bloqueio: string;
  dinamicas: OpcaoDinamica[];
  orador: string;
  sugestao: string;
}

const FORMULARIO_VAZIO: FormularioMindset = {
  interesse: null, motivoAusencia: "", familia: null, acompanhantesAdultos: "0", numCriancas: "0",
  idadesCriancas: "", babysitting: null, temas: [], bloqueio: "", dinamicas: [], orador: "", sugestao: "",
};

function formularioAPartirDaResposta(resposta: RespostaMindsetFevereiro): FormularioMindset {
  return {
    interesse: resposta.interesse, motivoAusencia: resposta.motivoAusencia ?? "", familia: resposta.familia,
    acompanhantesAdultos: String(resposta.acompanhantesAdultos ?? 0), numCriancas: String(resposta.numCriancas ?? 0),
    idadesCriancas: resposta.idadesCriancas ?? "", babysitting: resposta.babysitting, temas: resposta.temas,
    bloqueio: resposta.bloqueio ?? "", dinamicas: resposta.dinamicas, orador: resposta.orador ?? "", sugestao: resposta.sugestao ?? "",
  };
}

function alternar<T>(lista: T[], valor: T, maximo?: number): T[] {
  if (lista.includes(valor)) return lista.filter(v => v !== valor);
  if (maximo && lista.length >= maximo) return lista;
  return [...lista, valor];
}

export function QuestionarioMindsetFevereiro({ email, aoAtualizarAviso }: { email: string; aoAtualizarAviso?: AtualizarAvisoSondagem }) {
  const [carregar, setCarregar] = useState(true);
  const [erro, setErro] = useState("");
  const [tentativa, setTentativa] = useState(0);
  const [resposta, setResposta] = useState<RespostaMindsetFevereiro | null>(null);
  const [aEditar, setAEditar] = useState(false);
  const [form, setForm] = useState<FormularioMindset>(FORMULARIO_VAZIO);
  const [aEnviar, setAEnviar] = useState(false);
  const [erroEnvio, setErroEnvio] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setCarregar(true);
    setErro("");
    void fetch("/api/consultor/nova-area/eventos/mindset-fevereiro", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, acao: "consultar" }), signal: controller.signal,
    }).then(async r => {
      const corpo = await r.json();
      if (!r.ok) throw new Error(corpo.erro ?? "Não foi possível consultar a tua resposta.");
      if (!controller.signal.aborted) {
        setResposta(corpo.resposta);
        setAEditar(!corpo.resposta);
        if (corpo.resposta) setForm(formularioAPartirDaResposta(corpo.resposta));
        setCarregar(false);
        aoAtualizarAviso?.("sondagem-mindset-fevereiro", avisoSondagemMindsetFevereiro(corpo.resposta));
      }
    }).catch(falha => {
      if (!controller.signal.aborted) { setErro(falha instanceof Error ? falha.message : "Falha de ligação. Tenta novamente."); setCarregar(false); }
    });
    return () => controller.abort();
  }, [email, tentativa, aoAtualizarAviso]);

  const familiaIncluiAcompanhante = form.familia === "Sim, vou com acompanhante adulto." || form.familia === "Sim, vou com acompanhante e filhos.";
  const familiaIncluiFilhos = form.familia === "Sim, vou com filhos." || form.familia === "Sim, vou com acompanhante e filhos.";
  const ausente = form.interesse === INTERESSE_AUSENTE;

  async function enviar() {
    if (aEnviar || !form.interesse) return;
    setAEnviar(true); setErroEnvio("");
    try {
      const corpoResposta = ausente ? { interesse: form.interesse, motivoAusencia: form.motivoAusencia } : {
        interesse: form.interesse, familia: form.familia,
        acompanhantesAdultos: familiaIncluiAcompanhante ? Number(form.acompanhantesAdultos) || 0 : 0,
        numCriancas: familiaIncluiFilhos ? Number(form.numCriancas) || 0 : 0,
        idadesCriancas: familiaIncluiFilhos ? form.idadesCriancas : "",
        babysitting: form.babysitting, temas: form.temas, bloqueio: form.bloqueio,
        dinamicas: form.dinamicas, orador: form.orador, sugestao: form.sugestao,
      };
      const r = await fetch("/api/consultor/nova-area/eventos/mindset-fevereiro", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, acao: "responder", resposta: corpoResposta }),
      });
      const corpo = await r.json();
      if (!r.ok) throw new Error(corpo.erro ?? "Não foi possível guardar as tuas respostas.");
      setResposta(corpo.resposta);
      setAEditar(false);
      aoAtualizarAviso?.("sondagem-mindset-fevereiro", avisoSondagemMindsetFevereiro(corpo.resposta));
    } catch (falha) {
      setErroEnvio(falha instanceof Error ? falha.message : "Falha de ligação. Tenta novamente.");
    } finally { setAEnviar(false); }
  }

  const podeEnviar = !!form.interesse && (ausente || (!!form.familia && !!form.babysitting));

  return <article className={`${s.cartao} ${s.cartaoLargo}`} aria-labelledby="titulo-mindset-fevereiro">
    <span className={estilos.etiqueta}><img className={s.logo} src="/tropa-elite-logo.png" alt="" width={20} height={20} />EVENTO TROPA DE ELITE</span>
    <h2 id="titulo-mindset-fevereiro">{QUESTIONARIO_MINDSET_FEVEREIRO.titulo} — {QUESTIONARIO_MINDSET_FEVEREIRO.subtitulo}</h2>
    <p className={s.data}><time dateTime={QUESTIONARIO_MINDSET_FEVEREIRO.data}>{QUESTIONARIO_MINDSET_FEVEREIRO.dataTexto}</time></p>
    <p className={s.local}>{QUESTIONARIO_MINDSET_FEVEREIRO.local} <span>·</span> {QUESTIONARIO_MINDSET_FEVEREIRO.formato}</p>
    <p className={s.descricao}>{QUESTIONARIO_MINDSET_FEVEREIRO.introducao}</p>

    {carregar && <p className={s.estadoSondagem} role="status">A consultar a tua resposta…</p>}
    {erro && <div className={s.erro} role="alert"><p>{erro}</p><button type="button" className={estilos.botaoSecundario} onClick={() => setTentativa(n => n + 1)}>Tentar novamente</button></div>}

    {!carregar && !erro && !aEditar && resposta && <div className={m.resumo}>
      <p className={s.estadoSondagem} role="status"><strong>Obrigado! A tua resposta foi registada.</strong> Interesse em estar presente: {resposta.interesse}</p>
      <button type="button" className={estilos.botaoSecundario} onClick={() => setAEditar(true)}>Editar respostas</button>
    </div>}

    {!carregar && !erro && aEditar && <form onSubmit={e => { e.preventDefault(); void enviar(); }}>
      <div className={m.etapa}>
        <p className={s.pergunta}>1. Tens interesse em estar presente no evento de 20 de fevereiro?</p>
        <div className={m.lista} role="radiogroup" aria-label="Interesse em estar presente">
          {OPCOES_INTERESSE.map(opcao => <label key={opcao} className={m.opcao}>
            <input type="radio" name="interesse" value={opcao} checked={form.interesse === opcao}
              onChange={() => setForm(f => ({ ...f, interesse: opcao }))} />
            {opcao}
          </label>)}
        </div>
      </div>

      {ausente && <div className={m.etapa}>
        <p className={s.pergunta}>Existe algum motivo que queiras partilhar connosco? <span className={m.subtitulo}>(opcional)</span></p>
        <textarea className={m.campoTexto} value={form.motivoAusencia} onChange={e => setForm(f => ({ ...f, motivoAusencia: e.target.value }))} />
      </div>}

      {!ausente && <>
        <div className={m.etapa}>
          <p className={s.pergunta}>2. Pretendes levar família contigo?</p>
          <div className={m.lista} role="radiogroup" aria-label="Família">
            {OPCOES_FAMILIA.map(opcao => <label key={opcao} className={m.opcao}>
              <input type="radio" name="familia" value={opcao} checked={form.familia === opcao}
                onChange={() => setForm(f => ({ ...f, familia: opcao }))} />
              {opcao}
            </label>)}
          </div>

          {familiaIncluiAcompanhante && <div className={m.subpergunta}>
            <label htmlFor="mindset-acompanhantes">Quantos acompanhantes adultos pretendes levar?</label>
            <input id="mindset-acompanhantes" type="number" min={0} max={20} inputMode="numeric" className={m.campoNumero}
              value={form.acompanhantesAdultos} onChange={e => setForm(f => ({ ...f, acompanhantesAdultos: e.target.value }))} />
          </div>}
          {familiaIncluiFilhos && <div className={m.subpergunta}>
            <label htmlFor="mindset-criancas">Quantas crianças pretendes levar?</label>
            <input id="mindset-criancas" type="number" min={0} max={20} inputMode="numeric" className={m.campoNumero}
              value={form.numCriancas} onChange={e => setForm(f => ({ ...f, numCriancas: e.target.value }))} />
            <p className={m.rotulo} style={{ marginTop: 10 }}>Que idades terão as crianças na data do evento? <span className={m.subtitulo}>(exemplo: 2 e 5 anos)</span></p>
            <input type="text" className={m.campoNumero} style={{ width: "100%" }} value={form.idadesCriancas} onChange={e => setForm(f => ({ ...f, idadesCriancas: e.target.value }))} />
          </div>}
        </div>

        <div className={m.etapa}>
          <p className={s.pergunta}>3. Se existisse um serviço de babysitting durante o evento, terias interesse?</p>
          <div className={m.lista} role="radiogroup" aria-label="Babysitting">
            {OPCOES_BABYSITTING.map(opcao => <label key={opcao} className={m.opcao}>
              <input type="radio" name="babysitting" value={opcao} checked={form.babysitting === opcao}
                onChange={() => setForm(f => ({ ...f, babysitting: opcao }))} />
              {opcao}
            </label>)}
          </div>
        </div>

        <div className={m.etapa}>
          <p className={s.pergunta}>4. Que temas gostarias que fossem abordados?</p>
          <p className={m.contagem}>Seleção múltipla — até {MAXIMO_TEMAS} opções. Escolhidos: {form.temas.length}/{MAXIMO_TEMAS}</p>
          <div className={m.lista} role="group" aria-label="Temas a abordar">
            {OPCOES_TEMAS.map(opcao => <label key={opcao} className={m.opcao}>
              <input type="checkbox" checked={form.temas.includes(opcao)} disabled={!form.temas.includes(opcao) && form.temas.length >= MAXIMO_TEMAS}
                onChange={() => setForm(f => ({ ...f, temas: alternar(f.temas, opcao, MAXIMO_TEMAS) }))} />
              {opcao}
            </label>)}
          </div>
        </div>

        <div className={m.etapa}>
          <p className={s.pergunta}>5. Qual é, neste momento, o teu maior bloqueio para crescer no negócio? <span className={m.subtitulo}>(opcional)</span></p>
          <textarea className={m.campoTexto} value={form.bloqueio} onChange={e => setForm(f => ({ ...f, bloqueio: e.target.value }))} />
        </div>

        <div className={m.etapa}>
          <p className={s.pergunta}>6. Que tipo de dinâmicas gostarias de ter no evento?</p>
          <p className={m.contagem}>Seleção múltipla.</p>
          <div className={m.lista} role="group" aria-label="Dinâmicas do evento">
            {OPCOES_DINAMICAS.map(opcao => <label key={opcao} className={m.opcao}>
              <input type="checkbox" checked={form.dinamicas.includes(opcao)}
                onChange={() => setForm(f => ({ ...f, dinamicas: alternar(f.dinamicas, opcao) }))} />
              {opcao}
            </label>)}
          </div>
        </div>

        <div className={m.etapa}>
          <p className={s.pergunta}>7. Existe algum orador ou formador que gostarias de ouvir? <span className={m.subtitulo}>(opcional)</span></p>
          <textarea className={m.campoTexto} value={form.orador} onChange={e => setForm(f => ({ ...f, orador: e.target.value }))} />
        </div>

        <div className={m.etapa}>
          <p className={s.pergunta}>8. Tens alguma sugestão adicional para este evento? <span className={m.subtitulo}>(opcional)</span></p>
          <textarea className={m.campoTexto} value={form.sugestao} onChange={e => setForm(f => ({ ...f, sugestao: e.target.value }))} />
        </div>
      </>}

      {erroEnvio && <div className={s.erro} role="alert"><p>{erroEnvio}</p></div>}
      {resposta && <button type="button" className={estilos.botaoSecundario} onClick={() => { setAEditar(false); setForm(formularioAPartirDaResposta(resposta)); setErroEnvio(""); }} style={{ marginTop: 14 }}>Cancelar</button>}
      <button type="submit" className={`${estilos.botao} ${m.enviar}`} disabled={!podeEnviar || aEnviar}>{aEnviar ? "A enviar…" : "Enviar respostas"}</button>
    </form>}

    <p className={s.nota}>{QUESTIONARIO_MINDSET_FEVEREIRO.nota} As tuas respostas são privadas e podem ser alteradas a qualquer momento.</p>
  </article>;
}
