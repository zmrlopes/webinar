import { FORMATOS_CONTEUDO, NOMES_FORMATOS } from "@/lib/calendario-criativo";
import { listarRankingCalendarioCriativo } from "@/lib/calendario-criativo-registos";
import css from "./ranking.module.css";
import { listarRankingCriativoSara } from "@/lib/calendario-criativo-sara-servidor";
import { TOTAL_CRIATIVO_SARA } from "@/lib/calendario-criativo-sara";

export const dynamic = "force-dynamic";

export default async function RankingCalendarioCriativo() {
  const [ranking, janeiro] = await Promise.all([listarRankingCalendarioCriativo(), listarRankingCriativoSara().catch(() => null)]);
  const totalPossivel = ranking[0]?.totalPossivel ?? 0;

  return (
    <section className={css.pagina}>
      <span className={css.etiqueta}>FORMAÇÃO E EVENTOS · CALENDÁRIO CRIATIVO</span>
      <h1>Ranking do calendário criativo</h1>
      <aside className={css.nota}><strong>Janeiro 2027</strong>{!janeiro ? <p>Não foi possível consultar o progresso de janeiro. Atualiza a página para tentar novamente.</p> : janeiro.length ? <ol>{janeiro.map(c => <li key={c.email}>{c.nome} · {c.total} de {TOTAL_CRIATIVO_SARA} conteúdos publicados</li>)}</ol> : <p>Ainda ninguém assinalou publicações de janeiro.</p>}<p>Esta edição está separada do arquivo de 2026, que continua abaixo.</p></aside>
      <p>
        Consultores ordenados pelo número de publicações marcadas como “Já publiquei”, com a contagem
        por área (Reel, Carrossel, Fotografia e Post estático). {totalPossivel > 0 && `Total possível: ${totalPossivel} publicações.`}
      </p>
      {ranking.length ? (
        <div className={css.tabela}>
          <table>
            <thead>
              <tr>
                <th>Posição</th>
                <th>Consultor</th>
                <th>Total</th>
                {FORMATOS_CONTEUDO.map(formato => <th key={formato}>{NOMES_FORMATOS[formato]}</th>)}
              </tr>
            </thead>
            <tbody>
              {ranking.map((c, i) => (
                <tr key={c.email}>
                  <td className={css.posicao}>{i + 1}</td>
                  <td>
                    <strong>{c.nome}</strong>
                    <small>{c.email}</small>
                  </td>
                  <td>
                    <strong>{c.total}</strong>
                    <small>{c.percentagem}% de {c.totalPossivel}</small>
                  </td>
                  {FORMATOS_CONTEUDO.map(formato => <td key={formato}>{c.porFormato[formato]}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className={css.vazio}>Ainda ninguém marcou publicações no calendário criativo.</p>
      )}
      <p className={`${css.nota} ${css.etiqueta}`} style={{ color: "#55574f", fontWeight: 400, letterSpacing: "normal" }}>
        Só consultores com pelo menos uma publicação marcada aparecem na lista.
      </p>
    </section>
  );
}
