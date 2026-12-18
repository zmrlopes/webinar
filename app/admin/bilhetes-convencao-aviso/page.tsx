import Link from "next/link";
import { EMAIL_PAINEL_DEMONSTRACAO } from "@/lib/demo";
import { contarPorAvisarPrazoConvencao, resumoAvisosPrazoConvencao } from "@/lib/bilhetes-convencao-aviso";
import { BotoesAvisoPrazoConvencao } from "./botoes";

export const dynamic = "force-dynamic";

export default async function BilhetesConvencaoAvisoPagina() {
  // Sem a migração 057 a tabela avisos_bilhetes_convencao_prazo não existe
  // — em vez de rebentar a página, diz o que falta fazer.
  const dados = await Promise.all([contarPorAvisarPrazoConvencao(), resumoAvisosPrazoConvencao()]).catch(
    (erro: unknown) => {
      console.error("falha ao ler os avisos do prazo da Convenção:", erro);
      return null;
    },
  );

  return (
    <main className="ad-pagina">
      <style>{`
        .ad-pagina {
          max-width: none;
          background: #ffffff;
          color: #000000;
          margin: 0;
          padding: 2.5rem clamp(1.25rem, 5vw, 4rem) 4rem;
          min-height: calc(100vh - 4rem);
        }
        .ad-caixa { max-width: 1100px; margin: 0 auto; }
        .ad-pagina h1 { color: #000000; font-size: 1.5rem; margin: 0.75rem 0 0.4rem; }
        .ad-subtitulo { color: #6b6a63; font-size: 0.9rem; margin: 0 0 1.5rem; }
        .ad-legenda { color: #6b6a63; font-size: 0.85rem; }
        .ad-voltar { color: #4b5320; font-size: 0.85rem; text-decoration: none; }
        .ad-voltar:hover { text-decoration: underline; }
      `}</style>

      <div className="ad-caixa">
        <Link href="/admin/bilhetes-convencao" className="ad-voltar">
          ← Bilhetes da Convenção
        </Link>
        <h1>Aviso — Prazo de pagamento da Convenção</h1>

        {dados === null ? (
          <p className="ad-subtitulo">
            Falta criar a tabela dos avisos: aplica as migrações pendentes em{" "}
            <Link href="/admin/migrar">/admin/migrar</Link> e volta a esta página.
          </p>
        ) : (
          <>
            <p className="ad-subtitulo">
              Email + notificação da app a dizer que o prazo de pagamento (ou da primeira parte) é dia 26 de
              dezembro de 2026. Vai a todos os pedidos de bilhete, comprados ou não · {dados[1].sucesso} já
              avisado(s)
              {dados[1].falhas > 0 && ` · ${dados[1].falhas} falha(s)`} · {dados[0]} por avisar.
            </p>
            <BotoesAvisoPrazoConvencao porAvisar={dados[0]} emailDemonstracao={EMAIL_PAINEL_DEMONSTRACAO} />
          </>
        )}
      </div>
    </main>
  );
}
