import { contaInicialDemo, SQL_DEMO_NOVO_TP, type SimulacaoNovoTP } from "@/lib/demo-novo-tp";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { podeVerNovaArea, type DadosNovaArea } from "@/lib/consultor-nova-area";
import { podeVerAreaEquipa } from "@/lib/lideres-equipa";
import { obterElegibilidadeWelcomeAboard } from "@/lib/welcome-aboard";
import { buscarProximoWebinarPublico, buscarWebinarFormacao, listarFormacoesEquipa } from "@/lib/webinars";
import { listarFormacoesExternasFuturas } from "@/lib/formacoes-externas";
import { obterProgressoConsultor } from "@/lib/progresso-consultor";
import { obterAvisosConsultor } from "@/lib/avisos-consultor";
import { obterLinkGrupoWelcomeAboard } from "@/lib/welcome-aboard-grupo";
import { listarFormacoesForumFuturas } from "@/lib/forum-icligo";
import type { AcontecimentoCalendario } from "@/lib/calendario-consultor";
import { juntarFormacoesIcligo } from "@/lib/formacoes-forum-icligo";
import { lerAjustesCalendario } from "@/lib/calendario-detalhes-servidor";
import { ajusteDaAtividade } from "@/lib/calendario-detalhes";
import { calcularJornadaConsultor } from "@/lib/consultor-jornada";
import { EMAIL_PAINEL_DEMONSTRACAO } from "@/lib/demo";

/** Dados mínimos para quem só vê o separador "Admin" (líder de equipa), sem a carga do perfil completo. */
const DADOS_VAZIOS_LIDER: Omit<DadosNovaArea, "nome"> = {
  jornada: null,
  linkGrupoWelcomeAboard: "", linkPartilha: null, upline: null, welcomeAboard: null,
  proximoWebinar: null, proximasFormacoes: [],
  primeirosPassos: { feitos: [], guardado: true }, avisos: [], erroAvisos: false, acessoBlackfriday: false,
};

export async function POST(request: Request): Promise<Response> {
  const corpo = await request.json().catch(() => null);
  const email = typeof corpo?.email === "string" ? corpo.email.trim().toLowerCase() : "";
  if (!podeVerNovaArea(email)) {
    if (!podeVerAreaEquipa(email)) return NextResponse.json({ erro: "A nova área ainda está em preparação." }, { status: 403 });
    const { rows } = await db().query<{ nome: string }>("select nome from equipa_afiliados where email = $1", [email]);
    if (!rows[0]) return NextResponse.json({ erro: "Não encontrámos esta conta na equipa." }, { status: 403 });
    return NextResponse.json({ nome: rows[0].nome, ...DADOS_VAZIOS_LIDER }, { headers: { "Cache-Control": "private, no-store" } });
  }

  try {
    const { rows } = await db().query<{ simulacao?: SimulacaoNovoTP; nome: string; upline_email: string | null; upline_nome: string | null; nivel: string | null; pontos: string | null; atualizado_em: Date | null }>(
      `select membro.nome, membro.upline_email, upline.nome as upline_nome, membro.nivel, membro.pontos, membro.atualizado_em, ${SQL_DEMO_NOVO_TP} as simulacao
       from equipa_afiliados membro
       left join equipa_afiliados upline on upline.email = membro.upline_email
       where membro.email = $1`,
      [email],
    );
    const membro = rows[0] ? contaInicialDemo(email, rows[0]).conta : null;
    if (!membro) {
      return NextResponse.json({ erro: "Não encontrámos esta conta na equipa." }, { status: 403 });
    }
    const simulacao = contaInicialDemo(email, membro).simulacao;
    const [welcomeAboard, proximoWebinar, links, formacao, formacoesEquipa, formacoesExternas, formacoesForum, primeirosPassos, avisosInicio, linkGrupoWelcomeAboard, ajustes] = await Promise.all([
      obterElegibilidadeWelcomeAboard(email),
      buscarProximoWebinarPublico(),
      db().query<{ referencia: string }>(
        `select referencia from links_consultor where referencia_email = $1
         order by atualizado_em desc limit 1`,
        [email],
      ),
      buscarWebinarFormacao(),
      listarFormacoesEquipa(email),
      listarFormacoesExternasFuturas(),
      listarFormacoesForumFuturas(),
      // "Começa aqui" voltou a ser exclusivo da conta de teste.
      email === EMAIL_PAINEL_DEMONSTRACAO ? obterProgressoConsultor(email) : { feitos: [], guardado: true },
      obterAvisosConsultor(email).then(avisos => ({ avisos, erro: false })).catch(erro => {
        console.error("falha ao carregar avisos da página inicial:", erro);
        return { avisos: [], erro: true };
      }),
      obterLinkGrupoWelcomeAboard(email),
      lerAjustesCalendario(),
    ]);
    // Retiradas e títulos do admin valem também nos cartões; os IDs são os do calendário.
    const ajuste = (id: string) => ajusteDaAtividade(ajustes, { id } as AcontecimentoCalendario);
    async function jaInscrito(webinarId: string | undefined): Promise<boolean> {
      if (!webinarId) return false;
      const { rows } = await db().query<{ inscrito: boolean }>(
        `select exists(select 1 from registrations
         where webinar_id = $1 and email = $2 and cancelada_em is null
           and link_pessoal is not null) as inscrito`,
        [webinarId, email],
      );
      return rows[0]?.inscrito ?? false;
    }
    // `formacao` vem da sala sincronizada do Patrick (ex: a formação de segunda-feira);
    // `formacoesEquipa` vem do botão "Criar formação" do admin — só essas são "minhas".
    const internas = [
      ...(formacao ? [{ ...formacao, criadaPeloAdmin: false }] : []),
      ...formacoesEquipa.map(f => ({ ...f, criadaPeloAdmin: true })),
    ].filter(f => !ajuste(`sessao-${f.id}`)?.retirada);
    // As formações da iCliGo vêm de duas fontes: a tabela manual (`formacoes_externas`)
    // e a sincronização automática do fórum — o fórum prevalece quando há sobreposição,
    // mesma regra já usada no calendário (ver juntarFormacoesIcligo).
    const externas = juntarFormacoesIcligo(
      formacoesExternas.map(f => ({
        id: `externa-${f.id}`, titulo: f.titulo, categoria: "icligo" as const,
        comecaEm: f.sessaoExternaEm.toISOString(), terminaEm: null, diaInteiro: false, local: null, url: f.link,
      })),
      formacoesForum,
    ).map(f => ({ ...f, ajuste: ajuste(f.id.replace(/^externa-/, "icligo-")) })).filter(f => !f.ajuste?.retirada);
    const [inscritoWebinar, inscricoesFormacoes] = await Promise.all([
      jaInscrito(proximoWebinar?.id),
      Promise.all(internas.map(f => jaInscrito(f.id))),
    ]);
    const dados: DadosNovaArea = {
      nome: membro.nome,
      simulacaoNovoTP: simulacao ? { ativo: true, desde: simulacao.desde, em: simulacao.em } : undefined,
      jornada: calcularJornadaConsultor(membro.nivel, membro.pontos, membro.atualizado_em),
      linkGrupoWelcomeAboard,
      primeirosPassos,
      avisos: avisosInicio.avisos,
      erroAvisos: avisosInicio.erro,
      acessoBlackfriday: true,
      linkPartilha: links.rows[0] ? new URL(`/${encodeURIComponent(links.rows[0].referencia)}`, request.url).href : null,
      upline: membro.upline_email ? { nome: membro.upline_nome, email: membro.upline_email } : null,
      welcomeAboard: simulacao ? { sessao1Concluida: false, sessao2Concluida: false } : welcomeAboard,
      proximoWebinar: proximoWebinar && !ajuste(`sessao-${proximoWebinar.id}`)?.retirada ? {
        id: proximoWebinar.id, titulo: proximoWebinar.titulo,
        comecaEm: proximoWebinar.sessaoExternaEm.toISOString(),
        duracaoMinutos: proximoWebinar.duracaoMinutos, inscrito: inscritoWebinar,
      } : null,
      proximasFormacoes: [
        ...internas.map((f, i) => ({
          id: f.id, titulo: ajuste(`sessao-${f.id}`)?.titulo || f.titulo, comecaEm: f.sessaoExternaEm.toISOString(),
          tipo: "interna" as const, duracaoMinutos: f.duracaoMinutos, inscrito: inscricoesFormacoes[i] ?? false,
          criadaPeloAdmin: f.criadaPeloAdmin,
        })),
        ...externas.map(f => ({
          id: f.id, titulo: f.ajuste?.titulo || f.titulo, comecaEm: f.comecaEm, tipo: "externa" as const, link: f.url ?? "",
          lingua: f.lingua ?? null,
        })),
      ].sort((a, b) => new Date(a.comecaEm).getTime() - new Date(b.comecaEm).getTime()),
    };
    return NextResponse.json(dados, { headers: { "Cache-Control": "private, no-store" } });
  } catch (erro) {
    console.error("falha ao carregar a nova área:", erro);
    return NextResponse.json({ erro: "Não foi possível carregar a nova área. Tenta novamente." }, { status: 500 });
  }
}
