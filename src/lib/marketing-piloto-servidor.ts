import { db } from "./db";
import { temDashboard2027 } from "./dashboard-tp-2027";
import { listarDocumentos, linkDocumento } from "./documentos";
import { listarPastasDocumentos } from "./documentos-pastas";
import { carregarCategoriasGravadas } from "./formacoes-gravadas-servidor";
import { aulaTemVideo, urlDaAula } from "./formacoes-links";
import { categoriaMarketing, type DadosMarketing, type RecursoMarketing } from "./marketing-piloto";
import { urlRecursoPesquisa } from "./pesquisa-global";
export class ErroMarketing extends Error { constructor(mensagem: string, public status = 400) { super(mensagem); } }
async function documentosMarketing(): Promise<RecursoMarketing[]> {
  const [docs, pastas] = await Promise.all([listarDocumentos(), listarPastasDocumentos()]);
  return docs.flatMap(d => {
    const pasta = pastas.find(p => p.id === d.pasta_id)?.nome ?? "";
    const categoria = categoriaMarketing(`${pasta} ${d.categoria} ${d.titulo} ${d.descricao}`);
    const url = d.link_externo ? urlRecursoPesquisa(d.link_externo) : linkDocumento(d.id);
    if (!categoria || !url || d.publicado === false) return [];
    return [{ id: `documento:${d.id}`, titulo: d.titulo, resumo: d.descricao || d.categoria, categoria, fonte: "documentos" as const,
      caminho: ["Documentos", pasta, d.categoria].filter(Boolean).join(" → "), publicadoEm: d.criado_em ? new Date(d.criado_em).toISOString() : null, destino: { tipo: "recurso" as const, url } }];
  });
}
async function comunicadosMarketing(): Promise<RecursoMarketing[]> {
  const { rows } = await db().query<{ id: string; titulo: string; texto: string; criado_em: Date }>("select id, titulo, texto, criado_em from comunicados where visivel order by criado_em desc");
  return rows.flatMap(c => {
    const categoria = categoriaMarketing(`${c.titulo} ${c.texto}`);
    return categoria ? [{ id: `comunicado:${c.id}`, titulo: c.titulo, resumo: c.texto.slice(0, 240), categoria, fonte: "comunicados" as const,
      caminho: "Comunicados da equipa", publicadoEm: c.criado_em.toISOString(), destino: { tipo: "seccao" as const, seccao: "comunicados" as const, comunicadoId: Number(c.id) } }] : [];
  });
}
async function formacoesMarketing(): Promise<RecursoMarketing[]> {
  const cats = await carregarCategoriasGravadas(), itens: RecursoMarketing[] = [];
  for (const cat of cats.filter(c => c.disponivel)) {
    for (const curso of [...cat.cursos, ...cat.icligo.cursos]) for (const modulo of curso.modulos) for (const aula of modulo.aulas) {
      if (!aulaTemVideo(aula) || !categoriaMarketing(`${cat.titulo} ${curso.titulo} ${modulo.titulo} ${aula.titulo}`, true)) continue;
      const url = urlRecursoPesquisa(urlDaAula(aula)); if (!url) continue;
      itens.push({ id: `formacao:${aula.youtube ?? aula.id}`, titulo: aula.titulo, resumo: `${curso.titulo}${aula.formador ? ` · ${aula.formador}` : ""}`, categoria: "formacoes", fonte: "formacoes", caminho: `Academia → ${cat.titulo} → ${curso.titulo}`, publicadoEm: null, destino: { tipo: "recurso", url } });
    }
    for (const curso of cat.icligo.externos) {
      if (!categoriaMarketing(`${cat.titulo} ${curso.grupo} ${curso.titulo}`, true)) continue;
      const url = urlRecursoPesquisa(curso.url); if (!url) continue;
      itens.push({ id: `curso:${curso.id}`, titulo: curso.titulo, resumo: "Curso disponível na iCliGo Academy.", categoria: "formacoes", fonte: "formacoes", caminho: `Academia → ${cat.titulo}`, publicadoEm: null, destino: { tipo: "recurso", url } });
    }
  }
  return [...new Map(itens.map(i => [i.id, i])).values()];
}
export async function consultarMarketingPiloto(email: string): Promise<DadosMarketing> {
  if (!temDashboard2027(email)) throw new ErroMarketing("Esta área ainda está disponível apenas na conta de teste.", 403);
  if (!(await db().query("select email from equipa_afiliados where email = $1", [email])).rows.length) throw new ErroMarketing("Conta não encontrada na equipa.", 403);
  const fontes = ["documentos", "comunicados", "formacoes"] as const;
  const resultados = await Promise.allSettled([documentosMarketing(), comunicadosMarketing(), formacoesMarketing()]);
  const itens: RecursoMarketing[] = [], fontesIndisponiveis: DadosMarketing["fontesIndisponiveis"] = [];
  resultados.forEach((r, i) => { if (r.status === "fulfilled") itens.push(...r.value); else fontesIndisponiveis.push(fontes[i]!); });
  return { itens: itens.sort((a, b) => (b.publicadoEm ?? "").localeCompare(a.publicadoEm ?? "") || a.titulo.localeCompare(b.titulo, "pt")), fontesIndisponiveis };
}
