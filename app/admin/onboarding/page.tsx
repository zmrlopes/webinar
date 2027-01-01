import { redirect } from "next/navigation";
import { dashboard2027ParaTodos } from "@/lib/dashboard-tp-2027";
import { EMAIL_PAINEL_DEMONSTRACAO } from "@/lib/demo";
import { AcompanhamentoOnboarding } from "../../consultor/nova-area/onboarding-acompanhamento";

/** A página tem de mudar à hora da abertura, sem nova publicação. */
export const dynamic = "force-dynamic";

export default function OnboardingAdmin() {
  // Com toda a equipa, a ficha de cada TP reúne o percurso, as reuniões e estes registos.
  if (dashboard2027ParaTodos()) redirect("/admin/acompanhamento");
  return <main style={{ maxWidth: 1100, margin: "0 auto", padding: "24px 16px" }}>
    <h1>Acompanhamento de Onboarding · teste</h1>
    <p>Participante: {EMAIL_PAINEL_DEMONSTRACAO}.</p>
    <AcompanhamentoOnboarding admin tpEmail={EMAIL_PAINEL_DEMONSTRACAO} />
  </main>;
}
