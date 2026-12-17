import {
  QUESTIONARIO_MINDSET_FEVEREIRO,
  OPCOES_INTERESSE,
  INTERESSE_AUSENTE,
  type OpcaoInteresse,
  type RespostaMindsetFevereiro,
} from "@/lib/questionario-mindset-fevereiro";
import { listarRespostasMindsetFevereiro } from "@/lib/questionario-mindset-fevereiro-servidor";
import s from "./be-a-rock.module.css";

function notaResposta(resposta: RespostaMindsetFevereiro): string {
  if (resposta.interesse === INTERESSE_AUSENTE) {
    return resposta.motivoAusencia ? `Motivo: ${resposta.motivoAusencia}` : "Sem motivo indicado.";
  }
  const partes: string[] = [];
  if (resposta.familia) partes.push(resposta.familia);
  if (resposta.acompanhantesAdultos) partes.push(`${resposta.acompanhantesAdultos} acompanhante${resposta.acompanhantesAdultos === 1 ? "" : "s"} adulto${resposta.acompanhantesAdultos === 1 ? "" : "s"}`);
  if (resposta.numCriancas) partes.push(`${resposta.numCriancas} criança${resposta.numCriancas === 1 ? "" : "s"}${resposta.idadesCriancas ? ` (${resposta.idadesCriancas})` : ""}`);
  if (resposta.babysitting) partes.push(`Babysitting: ${resposta.babysitting}`);
  return partes.join(" · ");
}

export async function ResultadosMindsetFevereiro() {
  let respostas: RespostaMindsetFevereiro[];
  try { respostas = await listarRespostasMindsetFevereiro(); }
  catch (erro) {
    console.error("Falha ao consultar o questionário do Mindset de fevereiro:", erro);
    return <article className="ad-evento-cartao"><h2 className="ad-evento-titulo">{QUESTIONARIO_MINDSET_FEVEREIRO.titulo}</h2><p role="alert">Não foi possível carregar os resultados do questionário.</p><a href="/admin/eventos">Tentar novamente</a></article>;
  }
  const total = respostas.length;
  const porInteresse = new Map<OpcaoInteresse, RespostaMindsetFevereiro[]>(OPCOES_INTERESSE.map(opcao => [opcao, []]));
  for (const resposta of respostas) porInteresse.get(resposta.interesse)?.push(resposta);

  return <article className="ad-evento-cartao" aria-labelledby="admin-mindset-fevereiro">
    <p className={s.etiqueta}>QUESTIONÁRIO · EVENTO PRESENCIAL</p>
    <h2 id="admin-mindset-fevereiro" className="ad-evento-titulo">{QUESTIONARIO_MINDSET_FEVEREIRO.titulo} — {QUESTIONARIO_MINDSET_FEVEREIRO.subtitulo}</h2>
    <p className="ad-evento-meta">{QUESTIONARIO_MINDSET_FEVEREIRO.dataTexto} · {QUESTIONARIO_MINDSET_FEVEREIRO.local}</p>
    <p className="ad-evento-numero">{total} {total === 1 ? "resposta" : "respostas"}</p>
    {OPCOES_INTERESSE.map(opcao => {
      const respostasOpcao = porInteresse.get(opcao) ?? [];
      const quantidade = respostasOpcao.length;
      const percentagem = total ? Math.round(quantidade / total * 100) : 0;
      return <div key={opcao} className={s.zona}>
        <div className={s.total}><strong>{opcao}</strong><span>{quantidade} {quantidade === 1 ? "resposta" : "respostas"} · {percentagem}%</span></div>
        <div className={s.barra} aria-hidden="true"><span style={{ width: `${percentagem}%` }} /></div>
        {quantidade > 0 && <details className={s.detalhes}><summary>Ver quem respondeu &ldquo;{opcao}&rdquo;</summary><ul>{respostasOpcao.map(resposta => {
          const nota = notaResposta(resposta);
          return <li key={resposta.email}><strong>{resposta.nome || resposta.email}</strong><span>{resposta.email}{nota ? ` · ${nota}` : ""}</span></li>;
        })}</ul></details>}
      </div>;
    })}
    {total === 0 && <p className="ad-evento-meta">Ainda não há respostas.</p>}
    <a className={s.atualizar} href="/admin/eventos">Atualizar resultados</a>
  </article>;
}
