import { db } from "./db";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "./demo";
import { dashboard2027ParaTodos, temDashboard2027 } from "./dashboard-tp-2027";
import { listarDocumentos, linkDocumento } from "./documentos";
import { carregarCategoriasGravadas } from "./formacoes-gravadas-servidor";
import { aulaTemVideo, urlDaAula } from "./formacoes-links";
import { obterAcontecimentosFuturos } from "./calendario-consultor-servidor";
import { diaDoAcontecimento, type AcontecimentoCalendario } from "./calendario-consultor";
import { lerCatalogoOperadores } from "./operadores-atualizacao-servidor";
import { consultarComunidadesPiloto } from "./comunidades-piloto-servidor";
import { eventosPercursoCore } from "./core-rank-acompanhamento-servidor";
import { consultarOnboarding } from "./onboarding-tp-servidor";
import { obterFraseDoDia } from "./frase-do-dia";
import { obterNoticiaTurismo } from "./noticia-turismo-servidor";
import { DIAS_CRIATIVOS_SARA } from "./calendario-criativo-sara";
import type { DestinoPesquisa } from "./pesquisa-global";
import type { InformacaoPiloto } from "./informacoes-piloto";
import type { AvisoInicio } from "./consultor-nova-area";
import type { NoticiaTurismo } from "./noticia-turismo";
import { CHAVE_SESSOES_INICIAIS_ZOOM } from "./zoom-conta";
export interface FonteInformacoesPiloto { id: string; titulo: string; destino: DestinoPesquisa; itens: InformacaoPiloto[]; imediata?: boolean }
const seccao = (s: Extract<DestinoPesquisa, { tipo: "seccao" }>["seccao"]): DestinoPesquisa => ({ tipo: "seccao", seccao: s });
const item = (id: string, titulo: string, descricao: string, destino: DestinoPesquisa, revisao: unknown): InformacaoPiloto => ({ id, titulo, descricao, destino, revisao: JSON.stringify(revisao) });

export function informacaoCalendario(a: AcontecimentoCalendario, sessoesIniciaisZoom?: ReadonlySet<string>): InformacaoPiloto {
  const dia = diaDoAcontecimento(a);
  return { ...item(a.id, a.titulo, `${dia} · ${a.local ?? "Local por confirmar"}`, { tipo: "calendario", mes: dia.slice(0, 7), dia, acontecimentoId: a.id },
    [a.titulo, a.comecaEm, a.terminaEm, a.diaFim, a.local, a.url, a.inscricoesAbertas, a.descricao, a.responsavel, a.formato]),
    ...(a.zoomProprio ? { popup: sessoesIniciaisZoom ? !sessoesIniciaisZoom.has(a.id) : false,
      ...(sessoesIniciaisZoom?.has(a.id) ? { visivel: false } : {}) } : {}),
    // Editar ou repor no admin fica no sino, sem bloquear o dashboard de toda a equipa.
    ...(a.detalhesRevisao ? { popup: false } : {}), expiraEm: a.terminaEm ?? (a.diaFim ? `${a.diaFim}T23:59:59Z` : a.comecaEm) };
}
export async function informacoesCalendario(email: string): Promise<InformacaoPiloto[]> {
  const atividades = await obterAcontecimentosFuturos(email);
  if (!atividades.some(a => a.zoomProprio)) return atividades.map(a => informacaoCalendario(a));
  const { rows } = await db().query<{ valor: { sessoes?: unknown } }>("select valor from dashboard_config where chave = $1", [CHAVE_SESSOES_INICIAIS_ZOOM]);
  const sessoes = rows[0]?.valor?.sessoes;
  if (!Array.isArray(sessoes) || !sessoes.every(id => typeof id === "string")) throw Error("Não foi possível confirmar as sessões iniciais do Zoom.");
  const iniciais = new Set<string>(sessoes);
  return atividades.map(a => informacaoCalendario(a, iniciais));
}
export function fonteRespostasInformacoes(avisos: AvisoInicio[]): FonteInformacoesPiloto {
  return { id: "questionarios-sondagens", titulo: "Questionários e sondagens", destino: seccao("inicio"), itens: avisos.map(a => ({
    id: a.id, titulo: a.titulo, descricao: a.texto, destino: { tipo: "recurso", url: a.href },
    revisao: JSON.stringify([a.titulo, a.href, a.eventoFim]), resposta: { referencia: a.id, url: a.href },
  })) };
}
export async function fontesPublicasPiloto(email = demo, noticiaPublicada?: NoticiaTurismo): Promise<{ fontes: FonteInformacoesPiloto[]; falhas: string[] }> {
  const planos: { id: string; titulo: string; destino: DestinoPesquisa; ler: () => Promise<InformacaoPiloto[]> }[] = [
    { id: "criativo-sara", titulo: "Calendário criativo · janeiro 2027", destino: seccao("calendario-criativo"), ler: async () => DIAS_CRIATIVOS_SARA.map(d => item(d.data, `${d.tema} · ${d.data}`, "Cinco sugestões de conteúdos com horários e textos do calendário da Sara.", seccao("calendario-criativo"), d)) },
    { id: "comunicados", titulo: "Comunicados", destino: seccao("comunicados"), ler: async () => {
      const { rows } = await db().query<{ id: string; titulo: string; texto: string; link: string; imagem_nome: string | null }>("select id, titulo, texto, link, imagem_nome from comunicados where visivel order by criado_em desc");
      return rows.map(c => item(c.id, c.titulo, c.texto.slice(0, 200), { tipo: "seccao", seccao: "comunicados", comunicadoId: Number(c.id) }, c));
    } },
    { id: "documentos", titulo: "Documentos e tutoriais", destino: seccao("documentos"), ler: async () => (await listarDocumentos()).map(d => item(d.id, d.titulo, d.descricao || d.categoria,
      { tipo: "recurso", url: d.link_externo || linkDocumento(d.id) }, [d.titulo, d.descricao, d.nome, d.categoria, d.pasta_id, d.link_externo, d.tamanho, d.criado_em])) },
    { id: "academia", titulo: "Academia", destino: seccao("formacoes-gravadas"), ler: async () => {
      const categorias = await carregarCategoriasGravadas(), itens: InformacaoPiloto[] = [];
      for (const cat of categorias.filter(c => c.disponivel)) {
        for (const curso of [...cat.cursos, ...cat.icligo.cursos]) for (const modulo of curso.modulos) for (const aula of modulo.aulas) {
          if (aulaTemVideo(aula)) itens.push(item(aula.id, aula.titulo, `${cat.titulo} · ${curso.titulo}`, { tipo: "recurso", url: urlDaAula(aula) }, [aula, curso.titulo, modulo.titulo]));
        }
        for (const curso of cat.icligo.externos) {
          itens.push(item(`curso:${curso.id}`, curso.titulo, cat.titulo, { tipo: "recurso", url: curso.url }, [curso.titulo, curso.url]));
          for (const modulo of curso.modulos) for (const licao of modulo.licoes) itens.push(item(licao.id, licao.titulo, `${cat.titulo} · ${curso.titulo}`, { tipo: "recurso", url: licao.url }, licao));
        }
      }
      return itens;
    } },
    { id: "calendario", titulo: "Calendário e eventos", destino: seccao("calendario"), ler: () => informacoesCalendario(email) },
    { id: "operadores", titulo: "Operadores e FAQ", destino: seccao("operadores"), ler: async () => (await lerCatalogoOperadores()).operadores.map(o => item(o.id, `${o.nome} · orientações atualizadas`, o.resumo, seccao("operadores"), o)) },
    { id: "comunidades", titulo: "Comunidades WhatsApp", destino: seccao("inicio"), ler: async () => (await consultarComunidadesPiloto(email)).grupos.filter(g => g.link).map(g => item(g.id, `${g.titulo} · convite atualizado`, g.descricao, { tipo: "recurso", url: g.link }, [g.link, g.versao])) },
    { id: "frase", titulo: "Frase do dia", destino: seccao("inicio"), ler: async () => { const frase = obterFraseDoDia(); return [item("dia", "Frase do dia", frase.texto, seccao("inicio"), frase.texto)]; } },
    { id: "noticia", titulo: "Notícia de turismo", destino: seccao("inicio"), ler: async () => { const n = noticiaPublicada ?? (await obterNoticiaTurismo()).noticia; return [item("destaque", n.titulo, `${n.fonte} · ${n.publicadaEm}`, { tipo: "recurso", url: n.url }, [n.titulo, n.url, n.publicadaEm])]; } },
  ];
  const disponiveis = planos.filter(p => temDashboard2027(email) || !["criativo-sara", "comunidades"].includes(p.id));
  const resultados = await Promise.allSettled(disponiveis.map(p => p.ler())), fontes: FonteInformacoesPiloto[] = [], falhas: string[] = [];
  resultados.forEach((r, i) => { const p = disponiveis[i]!; if (r.status === "fulfilled") fontes.push({ id: p.id, titulo: p.titulo, destino: p.destino, itens: r.value }); else { falhas.push(p.id); console.error("Falha na fonte de notificações:", p.id, r.reason instanceof Error ? r.reason.message : "Fonte indisponível"); } });
  return { fontes, falhas };
}
/** O upline direto atual sabe quem começou um Core Rank ou pediu ajuda, só no sino e sem bloquear o dashboard. */
async function informacoesDiretos(email: string): Promise<InformacaoPiloto[]> {
  const { rows } = await db().query<{ email: string; nome: string; valor: { id: string; em: string; pedido: { acao: string; dias?: { dia: string; bloqueio: boolean; urgente: boolean; problema: string }[] } } }>(`select tp.email, tp.nome, c.valor from dashboard_config c
    join equipa_afiliados tp on tp.email = split_part(c.chave, ':', 3) and tp.upline_email = $1
    where split_part(c.chave, ':', 4) = 'evento' and ((starts_with(c.chave, 'dashboard2027:individual:') and c.valor->'pedido'->>'acao' = 'atividade')
      or (starts_with(c.chave, 'dashboard2027:core-rank:') and c.valor->'pedido'->>'acao' = 'iniciar')) and (c.valor->>'em')::timestamptz > now() - interval '14 days'
    order by (c.valor->>'ordem')::bigint desc`, [email]);
  const vistos = new Set<string>();
  return rows.flatMap(r => {
    if (r.valor.pedido.acao === "iniciar") return [{ ...item(`direto:${r.valor.id}`, `${r.nome} começou o Core Rank`, "Foi iniciado um percurso de 60 dias.", seccao("core-rank"), r.valor.id), popup: false }];
    return (r.valor.pedido.dias ?? []).flatMap(d => {
      const id = `ajuda:${r.email}:${d.dia}`; if (vistos.has(id)) return []; vistos.add(id);
      return d.bloqueio ? [{ ...item(id, `${r.nome} pediu ajuda`, d.problema || "Contacta esta pessoa para perceber como podes apoiar.", { tipo: "recurso", url: `/consultor/nova-area?seccao=mentor-checklist&tp=${encodeURIComponent(r.email)}` }, [d.problema, d.urgente]), popup: false }] : [];
    });
  });
}
export async function fonteCorePiloto(email: string): Promise<FonteInformacoesPiloto> {
  const eventos = await eventosPercursoCore(db(), dashboard2027ParaTodos() ? email : demo), vistos = new Set<string>(), itens: InformacaoPiloto[] = [];
  for (const e of eventos) {
    if (e.autor.email === email) continue;
    const p = e.pedido;
    const id = p.acao === "registo" ? `registo:${p.registoId}` : p.acao === "resultados" ? `resultados:${e.percursoId}` : e.id;
    if (vistos.has(id)) continue; vistos.add(id);
    itens.push(item(id, p.acao === "registo" ? `${e.autor.nome} · atualização do Core Rank` : p.acao === "resultados" ? "Core Rank · resultados atualizados" : "Novo percurso de Core Rank",
      p.acao === "registo" ? p.ponto.proximosPassos || p.ponto.bloqueios || p.ponto.duvidas || "Nova atividade registada." : p.acao === "resultados" ? `${p.resultados.vendas.toLocaleString("pt-PT")} € de vendas próprias · ${p.resultados.novosTPs ?? "sem informação sobre"} novos TPs diretos.` : "Foi iniciado um percurso de 60 dias.",
      seccao("core-rank"), p.acao === "resultados" ? [p.resultados.vendas, p.resultados.novosTPs, p.resultados.fim] : [e.id, p]));
  }
  if (dashboard2027ParaTodos()) itens.push(...await informacoesDiretos(email));
  return { id: "core", titulo: "Acompanhamento Core Rank", destino: seccao("core-rank"), itens };
}
export async function fonteOrientacoesOnboarding(email: string): Promise<FonteInformacoesPiloto> {
  const proprio = temDashboard2027(email), dados = await consultarOnboarding({ email }, undefined, proprio ? email : demo), vistos = new Set<string>();
  const itens = dados.eventos.flatMap(e => {
    if (e.pedido.acao !== "registo" || e.autor.email === email || vistos.has(e.pedido.registoId)) return [];
    vistos.add(e.pedido.registoId);
    return [item(e.pedido.registoId, `${e.autor.nome} · Onboarding`, e.pedido.ponto.proximosPassos || e.pedido.ponto.duvidas || e.pedido.ponto.bloqueios,
      seccao(proprio ? "comeca-aqui" : "mentor-checklist"), [e.id, e.pedido])];
  });
  return { id: "onboarding", titulo: "Acompanhamento Onboarding", destino: seccao(proprio ? "comeca-aqui" : "mentor-checklist"), itens };
}
