import { chaveArquivoAno } from "@/lib/dashboard-ano";
import { lerConfig } from "@/lib/dashboard-negocio";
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

export async function IncentivosPainel({ ano }: { ano?: number }): Promise<React.JSX.Element> {
  const dados = await lerConfig<DadosIncentivos>(ano ? chaveArquivoAno(ano, "incentivos") : "incentivos");
  if (!dados) return <div style={VAZIO}>Ainda não há dados dos incentivos carregados na base de dados.</div>;
  if (dados.emPausa) return <div style={VAZIO}>Os novos incentivos ainda não estão definidos. Os de 2026, com os prémios e o que falta entregar, continuam no ano 2026, em cima.</div>;
  return <IncentivosCliente dados={dados} />;
}
