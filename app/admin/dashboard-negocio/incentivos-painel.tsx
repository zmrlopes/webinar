import { anoDoTexto, chaveArquivoAno } from "@/lib/dashboard-ano";
import { lerConfig } from "@/lib/dashboard-negocio";
import { FRASE_INCENTIVOS } from "@/lib/dashboard-tp-2027";
import { type DadosIncentivos, IncentivosCliente } from "./incentivos-cliente";

const VAZIO = {
  background: "#f7f8f2",
  border: "1px dashed rgba(75,83,32,0.3)",
  borderRadius: 12,
  padding: "2rem",
  textAlign: "center" as const,
  color: "#6b6a63",
  fontSize: "0.9rem",
};

function AvisoNovos({ ano }: { ano: string }): React.JSX.Element {
  return <div style={{ ...VAZIO, marginBottom: "1.5rem" }}>
    <strong style={{ display: "block", color: "#4b5320", fontSize: "1.1rem", marginBottom: "0.4rem" }}>{FRASE_INCENTIVOS}</strong>
    {ano}
  </div>;
}

export async function IncentivosPainel({ ano }: { ano?: number }): Promise<React.JSX.Element> {
  const dados = await lerConfig<DadosIncentivos>(ano ? chaveArquivoAno(ano, "incentivos") : "incentivos");
  if (!dados) return <div style={VAZIO}>Ainda não há dados dos incentivos carregados na base de dados.</div>;
  if (dados.emPausa) return <AvisoNovos ano="Os de 2026, com os prémios e o que falta entregar, continuam no ano 2026, em cima." />;
  // Até à primeira atualização do ano novo, os dados guardados ainda são os do ano anterior.
  const anoDados = ano ? null : anoDoTexto(dados.ate);
  const anoAtual = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric" }).format(new Date()));
  if (anoDados && anoDados < anoAtual) return <>
    <AvisoNovos ano={`Em baixo estão os de ${anoDados}, para consulta.`} />
    <IncentivosCliente dados={dados} />
  </>;
  return <IncentivosCliente dados={dados} />;
}
