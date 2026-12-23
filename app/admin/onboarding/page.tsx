import { AcompanhamentoOnboarding } from "../../consultor/nova-area/onboarding-acompanhamento";
import { EMAIL_PAINEL_DEMONSTRACAO } from "@/lib/demo";

export default function OnboardingAdmin() {
  return <main style={{ maxWidth: 1100, margin: "0 auto", padding: "24px 16px" }}>
    <h1>Acompanhamento de Onboarding · teste</h1>
    <p>Participante: {EMAIL_PAINEL_DEMONSTRACAO}.</p>
    <AcompanhamentoOnboarding admin />
  </main>;
}
