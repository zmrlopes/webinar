import Link from "next/link";
import { listarComunicadosAdmin } from "@/lib/comunicados-servidor";
import { GestorComunicados } from "./gestor-comunicados";
import css from "./comunicados.module.css";

export const dynamic = "force-dynamic";

export default async function PaginaComunicados() {
  const comunicados = await listarComunicadosAdmin();
  return <main className={css.pagina}>
    <div className={css.caixa}>
      <Link href="/admin">← Início</Link>
      <h1>Comunicados</h1>
      <p className={css.nota}>Cada comunicado é sobretudo um link, com texto e imagem opcionais. Ao guardar, fica visível em Comunicados no Início da área dos consultores, para toda a equipa.</p>
      <p className={css.nota}>Na primeira publicação, os consultores com notificações ativas recebem automaticamente um aviso na app. Editar ou voltar a publicar o mesmo comunicado não repete o aviso.</p>
      <GestorComunicados iniciais={comunicados} />
    </div>
  </main>;
}
