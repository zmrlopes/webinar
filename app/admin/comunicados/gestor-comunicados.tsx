"use client";

import { useRef, useState, type FormEvent } from "react";
import type { ComunicadoAdmin } from "@/lib/comunicados";
import css from "./comunicados.module.css";

const API = "/api/admin/comunicados";
const vazio = () => ({ titulo: "", texto: "", link: "", visivel: true });

export function GestorComunicados({ iniciais }: { iniciais: ComunicadoAdmin[] }) {
  const [comunicados, setComunicados] = useState(iniciais), [dados, setDados] = useState(vazio);
  const [id, setId] = useState<number | null>(null), [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState(""), [mensagem, setMensagem] = useState("");
  const [preVisualizacao, setPreVisualizacao] = useState<string | null>(null);
  const formulario = useRef<HTMLFormElement>(null);
  const imagemInput = useRef<HTMLInputElement>(null);

  function campo<K extends keyof typeof dados>(nome: K, valor: (typeof dados)[K]) { setDados(d => ({ ...d, [nome]: valor })); }

  function escolherImagem(ficheiro: File | undefined) {
    if (!ficheiro) { setPreVisualizacao(null); return; }
    setPreVisualizacao(URL.createObjectURL(ficheiro));
  }

  function atualizar(comunicado: ComunicadoAdmin) {
    setComunicados(atuais => [comunicado, ...atuais.filter(c => c.id !== comunicado.id)].sort((a, b) => b.criadoEm.localeCompare(a.criadoEm)));
  }

  async function pedido(url: string, method: string, corpo: FormData) {
    const r = await fetch(url, { method, body: corpo });
    const resposta = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(resposta.erro || "Não foi possível guardar. Tenta novamente.");
    return resposta;
  }

  function corpoFormulario(): FormData {
    const corpo = new FormData();
    corpo.set("titulo", dados.titulo);
    corpo.set("texto", dados.texto);
    corpo.set("link", dados.link);
    corpo.set("visivel", String(dados.visivel));
    const ficheiro = imagemInput.current?.files?.[0];
    if (ficheiro) corpo.set("imagem", ficheiro);
    return corpo;
  }

  async function guardar(e: FormEvent) {
    e.preventDefault(); setOcupado(true); setErro(""); setMensagem("");
    try {
      const { comunicado } = id
        ? await pedido(`${API}/${id}`, "PATCH", corpoFormulario())
        : await pedido(API, "POST", corpoFormulario());
      atualizar(comunicado); setDados(vazio()); setId(null); setPreVisualizacao(null);
      if (imagemInput.current) imagemInput.current.value = "";
      setMensagem(comunicado.visivel ? "Comunicado guardado e visível à equipa." : "Comunicado guardado como oculto.");
    } catch (e) { setErro(e instanceof Error ? e.message : "Falha de ligação. Tenta novamente."); }
    finally { setOcupado(false); }
  }

  function editar(c: ComunicadoAdmin) {
    setId(c.id); setDados({ titulo: c.titulo, texto: c.texto, link: c.link, visivel: c.visivel });
    setPreVisualizacao(null); if (imagemInput.current) imagemInput.current.value = "";
    setErro(""); setMensagem("");
    formulario.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    formulario.current?.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true });
  }

  async function visibilidade(c: ComunicadoAdmin) {
    setOcupado(true); setErro(""); setMensagem("");
    try {
      const corpo = new FormData();
      corpo.set("titulo", c.titulo); corpo.set("texto", c.texto); corpo.set("link", c.link); corpo.set("visivel", String(!c.visivel));
      const { comunicado } = await pedido(`${API}/${c.id}`, "PATCH", corpo);
      atualizar(comunicado); if (id === c.id) campo("visivel", comunicado.visivel);
      setMensagem(comunicado.visivel ? "Comunicado publicado." : "Comunicado ocultado à equipa.");
    } catch (e) { setErro(e instanceof Error ? e.message : "Falha de ligação."); } finally { setOcupado(false); }
  }

  async function remover(c: ComunicadoAdmin) {
    if (!window.confirm(`Remover o comunicado “${c.titulo}”?`)) return;
    setOcupado(true); setErro(""); setMensagem("");
    try {
      const r = await fetch(`${API}/${c.id}`, { method: "DELETE" });
      const resposta = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(resposta.erro || "Não foi possível remover.");
      setComunicados(atuais => atuais.filter(a => a.id !== c.id));
      if (id === c.id) { setId(null); setDados(vazio()); setPreVisualizacao(null); }
      setMensagem("Comunicado removido.");
    } catch (e) { setErro(e instanceof Error ? e.message : "Falha de ligação."); } finally { setOcupado(false); }
  }

  return <>
    {erro && <p role="alert" className={css.erro}>{erro}</p>}
    {mensagem && <p role="status" className={css.sucesso}>{mensagem}</p>}
    <form className={css.cartao} onSubmit={guardar} ref={formulario}>
      <h2>{id ? "Editar comunicado" : "Novo comunicado"}</h2>
      <fieldset disabled={ocupado} className={css.campos}>
        <label>Título<input value={dados.titulo} onChange={e => campo("titulo", e.target.value)} required maxLength={200} placeholder="Ex.: Nova formação disponível" /></label>
        <label>Texto (opcional)<textarea value={dados.texto} onChange={e => campo("texto", e.target.value)} maxLength={2000} placeholder="Uma breve descrição do comunicado." /></label>
        <label>Link (opcional)<input type="url" value={dados.link} onChange={e => campo("link", e.target.value)} maxLength={2000} placeholder="https://…" /><small>Para onde o comunicado leva ao ser aberto.</small></label>
        <label>Imagem (opcional)<input ref={imagemInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={e => escolherImagem(e.target.files?.[0])} /><small>JPEG, PNG, WEBP ou GIF, até 4MB.</small>
          {preVisualizacao ? <img className={css.preVisualizacao} src={preVisualizacao} alt="" />
            : id && comunicados.find(c => c.id === id)?.temImagem && <>
              <img className={css.preVisualizacao} src={`/api/admin/comunicados/${id}/imagem`} alt="" />
              <small>Escolhe outro ficheiro para substituir a imagem atual.</small>
            </>}
        </label>
        <label className={css.checkbox}><input type="checkbox" checked={dados.visivel} onChange={e => campo("visivel", e.target.checked)} />Visível à equipa</label>
        <div className={css.acoes}>
          <button type="submit">{ocupado ? "A guardar…" : id ? "Guardar alterações" : "Guardar comunicado"}</button>
          {id && <button type="button" className={css.secundario} onClick={() => { setId(null); setDados(vazio()); setPreVisualizacao(null); if (imagemInput.current) imagemInput.current.value = ""; }}>Cancelar edição</button>}
        </div>
      </fieldset>
    </form>
    <h2>Comunicados ({comunicados.length})</h2>
    {!comunicados.length && <p className={css.nota}>Ainda não há comunicados.</p>}
    <div className={css.lista}>{comunicados.map(c => <article className={`${css.item} ${c.temImagem ? "" : css.semImagem}`} key={c.id}>
      {c.temImagem && <img className={css.itemImagem} src={`/api/admin/comunicados/${c.id}/imagem`} alt="" />}
      <div>
        <span className={c.visivel ? css.publicado : css.oculto}>{c.visivel ? "Publicado" : "Oculto"}</span>
        <h3>{c.titulo}</h3>
        {c.texto && <p>{c.texto}</p>}
        {c.link && <a href={c.link} target="_blank" rel="noopener noreferrer">Abrir link ↗</a>}
        <div className={css.acoes} style={{ marginTop: ".6rem" }}>
          <button type="button" disabled={ocupado} className={css.secundario} onClick={() => editar(c)}>Editar</button>
          <button type="button" disabled={ocupado} className={css.secundario} onClick={() => void visibilidade(c)}>{c.visivel ? "Ocultar" : "Publicar"}</button>
          <button type="button" disabled={ocupado} className={css.remover} onClick={() => void remover(c)}>Remover</button>
        </div>
      </div>
    </article>)}</div>
  </>;
}
