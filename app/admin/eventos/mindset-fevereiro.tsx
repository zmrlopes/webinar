import Link from "next/link";
import { QUESTIONARIO_MINDSET_FEVEREIRO } from "@/lib/questionario-mindset-fevereiro";
import { listarRespostasMindsetFevereiro } from "@/lib/questionario-mindset-fevereiro-servidor";

export async function ResultadosMindsetFevereiro() {
  let total: number | null = null;
  try { total = (await listarRespostasMindsetFevereiro()).length; }
  catch (erro) { console.error("Falha ao consultar o questionário do Mindset de fevereiro:", erro); }

  return <Link href="/admin/eventos/mindset-fevereiro" className="ad-evento-cartao">
    <p className="ad-evento-titulo">{QUESTIONARIO_MINDSET_FEVEREIRO.titulo} — {QUESTIONARIO_MINDSET_FEVEREIRO.subtitulo}</p>
    <p className="ad-evento-meta">{QUESTIONARIO_MINDSET_FEVEREIRO.dataTexto} · {QUESTIONARIO_MINDSET_FEVEREIRO.local}</p>
    <div className="ad-evento-rodape">
      <span className="ad-evento-numero">{total === null ? "Resultados indisponíveis" : `${total} ${total === 1 ? "resposta" : "respostas"}`}</span>
      <span className="ad-evento-seta">Abrir →</span>
    </div>
  </Link>;
}
