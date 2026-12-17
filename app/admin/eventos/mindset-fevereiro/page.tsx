import Link from "next/link";
import {
  QUESTIONARIO_MINDSET_FEVEREIRO,
  OPCOES_INTERESSE,
  INTERESSE_AUSENTE,
  type OpcaoInteresse,
  type RespostaMindsetFevereiro,
} from "@/lib/questionario-mindset-fevereiro";
import { listarRespostasMindsetFevereiro } from "@/lib/questionario-mindset-fevereiro-servidor";

export const dynamic = "force-dynamic";

function listaOuTraco(lista: string[]): string {
  return lista.length ? lista.join(", ") : "—";
}

function RespostaDetalhe({ resposta }: { resposta: RespostaMindsetFevereiro }) {
  if (resposta.interesse === INTERESSE_AUSENTE) {
    return <dl className="ad-qa">
      <dt>Motivo da ausência</dt><dd>{resposta.motivoAusencia || "—"}</dd>
    </dl>;
  }
  const familia = [
    resposta.familia,
    resposta.acompanhantesAdultos ? `${resposta.acompanhantesAdultos} acompanhante${resposta.acompanhantesAdultos === 1 ? "" : "s"} adulto${resposta.acompanhantesAdultos === 1 ? "" : "s"}` : null,
    resposta.numCriancas ? `${resposta.numCriancas} criança${resposta.numCriancas === 1 ? "" : "s"}${resposta.idadesCriancas ? ` (${resposta.idadesCriancas})` : ""}` : null,
  ].filter(Boolean).join(" · ");
  return <dl className="ad-qa">
    <dt>2. Vai com família?</dt><dd>{familia || "—"}</dd>
    <dt>3. Interesse em babysitting</dt><dd>{resposta.babysitting || "—"}</dd>
    <dt>4. Temas a abordar</dt><dd>{listaOuTraco(resposta.temas)}</dd>
    <dt>5. Maior bloqueio</dt><dd>{resposta.bloqueio || "—"}</dd>
    <dt>6. Dinâmicas preferidas</dt><dd>{listaOuTraco(resposta.dinamicas)}</dd>
    <dt>7. Orador ou formador sugerido</dt><dd>{resposta.orador || "—"}</dd>
    <dt>8. Sugestão adicional</dt><dd>{resposta.sugestao || "—"}</dd>
  </dl>;
}

export default async function AdminMindsetFevereiro() {
  let respostas: RespostaMindsetFevereiro[] = [];
  let erro = false;
  try { respostas = await listarRespostasMindsetFevereiro(); }
  catch (falha) { console.error("Falha ao consultar o questionário do Mindset de fevereiro:", falha); erro = true; }

  const total = respostas.length;
  const porInteresse = new Map<OpcaoInteresse, RespostaMindsetFevereiro[]>(OPCOES_INTERESSE.map(opcao => [opcao, []]));
  for (const resposta of respostas) porInteresse.get(resposta.interesse)?.push(resposta);

  return (
    <main className="ad-pagina">
      <style>{`
        .ad-pagina { max-width: none; background: #ffffff; color: #000000; margin: 0; padding: 2.5rem clamp(1.25rem, 5vw, 4rem) 4rem; min-height: calc(100vh - 4rem); }
        .ad-caixa { max-width: 900px; margin: 0 auto; }
        .ad-pagina h1 { color: #000000; font-size: 1.5rem; margin: 0.75rem 0 0.3rem; }
        .ad-subtitulo { color: #6b6a63; font-size: 0.9rem; margin: 0 0 0.5rem; }
        .ad-numero { font-weight: 700; font-size: 0.95rem; margin: 0 0 1.5rem; }
        .ad-voltar { color: #4b5320; font-size: 0.85rem; text-decoration: none; }
        .ad-voltar:hover { text-decoration: underline; }
        .ad-opcao { margin: 0 0 28px; border: 1px solid #e2e2da; border-radius: 12px; padding: 16px 18px; background: #f7f6f3; }
        .ad-opcao-cabecalho { display: flex; justify-content: space-between; gap: 12px; font-size: 0.95rem; font-weight: 700; }
        .ad-opcao-cabecalho span { font-weight: 600; color: #6b6a63; font-size: 0.85rem; }
        .ad-barra { height: 8px; margin: 10px 0 0; border-radius: 10px; background: #e0e2d6; overflow: hidden; }
        .ad-barra span { display: block; height: 100%; border-radius: inherit; background: #4b5320; }
        .ad-pessoas { display: grid; gap: 14px; margin: 16px 0 0; padding: 0; list-style: none; }
        .ad-pessoa { border-top: 1px solid #e2e2da; padding-top: 14px; }
        .ad-pessoa summary { cursor: pointer; display: flex; justify-content: space-between; gap: 10px; font-size: 0.95rem; }
        .ad-pessoa summary strong { font-weight: 700; }
        .ad-pessoa summary span { color: #6b6a63; font-size: 0.85rem; }
        .ad-qa { margin: 12px 0 0; padding: 0; }
        .ad-qa dt { font-size: 0.75rem; font-weight: 700; color: #4b5320; margin-top: 10px; letter-spacing: .02em; }
        .ad-qa dt:first-child { margin-top: 0; }
        .ad-qa dd { margin: 3px 0 0; font-size: 0.9rem; color: #000000; overflow-wrap: anywhere; }
      `}</style>

      <div className="ad-caixa">
        <Link href="/admin/eventos" className="ad-voltar">← Eventos</Link>
        <h1>{QUESTIONARIO_MINDSET_FEVEREIRO.titulo} — {QUESTIONARIO_MINDSET_FEVEREIRO.subtitulo}</h1>
        <p className="ad-subtitulo">{QUESTIONARIO_MINDSET_FEVEREIRO.dataTexto} · {QUESTIONARIO_MINDSET_FEVEREIRO.local}</p>
        <p className="ad-numero">{total} {total === 1 ? "resposta" : "respostas"}</p>

        {erro && <p role="alert">Não foi possível carregar os resultados do questionário. <Link href="/admin/eventos/mindset-fevereiro">Tentar novamente</Link></p>}

        {!erro && OPCOES_INTERESSE.map(opcao => {
          const respostasOpcao = porInteresse.get(opcao) ?? [];
          const quantidade = respostasOpcao.length;
          const percentagem = total ? Math.round(quantidade / total * 100) : 0;
          return <section key={opcao} className="ad-opcao">
            <div className="ad-opcao-cabecalho"><span>{opcao}</span><span>{quantidade} {quantidade === 1 ? "resposta" : "respostas"} · {percentagem}%</span></div>
            <div className="ad-barra" aria-hidden="true"><span style={{ width: `${percentagem}%` }} /></div>
            {quantidade > 0 && <ul className="ad-pessoas">{respostasOpcao.map(resposta => (
              <li key={resposta.email} className="ad-pessoa">
                <details>
                  <summary><strong>{resposta.nome || resposta.email}</strong><span>{resposta.email}</span></summary>
                  <RespostaDetalhe resposta={resposta} />
                </details>
              </li>
            ))}</ul>}
          </section>;
        })}

        {!erro && total === 0 && <p>Ainda não há respostas.</p>}
      </div>
    </main>
  );
}
