import { db } from "./db";
import { FRASE_INCENTIVOS, MENU_DASHBOARD_2027, temDashboard2027, type ItemMenu2027 } from "./dashboard-tp-2027";
import { carregarCategoriasGravadas } from "./formacoes-gravadas-servidor";
import { listarConhecimentoFormacoes } from "./formacoes-conhecimento";
import { aulaTemVideo, urlDaAula } from "./formacoes-links";
import { listarDocumentos, linkDocumento } from "./documentos";
import { listarPastasDocumentos } from "./documentos-pastas";
import { obterAcontecimentosFuturos } from "./calendario-consultor-servidor";
import { diaDoAcontecimento, NOMES_CATEGORIAS } from "./calendario-consultor";
import { lerCatalogoOperadores } from "./operadores-atualizacao-servidor";
import { testemunhos, linkTestemunho } from "./testemunhos";
import { DIAS_CRIATIVOS_SARA } from "./calendario-criativo-sara";
import { classificarPesquisa, gruposPesquisa, urlRecursoPesquisa, type CategoriaPesquisa, type ItemPesquisa, type RespostaPesquisaGlobal } from "./pesquisa-global";

const AJUDA: Record<string, string> = {
  marketing: "Promoções e campanhas publicadas, materiais de marketing, guiões, scripts, redes sociais, Instagram, Canva e tutoriais.",
  "comeca-aqui": "A minha jornada até à Missão 15K: primeiros passos, ferramentas, reservas, primeiros clientes, 5.000 €, 10.000 € e 15.000 €, reuniões com o mentor e pedir ajuda.",
  "mentor-checklist": "Os meus novos Travel Partners: reuniões, tarefas, bloqueios, observações e próxima ação do mentor.",
  leads: "Contactos interessados, acompanhamento e link pessoal de partilha.",
  "proximo-webinar": "Apresentação do modelo de negócio e convite para leads.",
  negocio: "Mapas do negócio, faturação, comissões, pontos, equipa e projeções.",
  calculadoras: "Calcular comissão de vendas, objetivo de comissões e pontos virtuais.",
  "core-rank": "Percursos de 60 dias, 5.000 € de vendas próprias, 2 novos TPs diretos, check-ins livres e acompanhamento da linha ascendente. Arquivo do desafio 2026.",
  incentivos: FRASE_INCENTIVOS,
  reservas: "Criar publicações para Instagram, stories e feed com os templates e a marca iCliGo.",
  "calendario-criativo": "Ideias de conteúdo, redes sociais, Instagram e marketing.",
  propostas: "Preparar propostas de viagem para clientes.",
  "travel-planner": "Planear um roteiro de viagem, itinerário e atividades.",
  orcamentos: "Preparar pedidos de orçamento de viagens.",
  operadores: "Destinos confirmados, FAQ, procedimentos e regras de reserva dos operadores.",
  "destino-dia": "Sugestões de destinos e viagens para criar publicações.",
  "eventos-presenciais": "Encontros presenciais e sondagens da equipa.",
  assistente: "Orientações da equipa, guiões, objeções, procedimentos e perguntas frequentes com fontes.",
};
export function itensNavegacaoPesquisa(): ItemPesquisa[] {
  const itens: ItemPesquisa[] = [];
  function visitar(menu: ItemMenu2027[], pais: string[]) {
    for (const item of menu) {
      const caminho = [...pais, item.titulo];
      if (item.destino) itens.push({ id: `seccao:${item.destino}:${item.vista ?? ""}`, titulo: item.titulo,
        categoria: "ferramentas", descricao: AJUDA[item.destino] ?? `Abrir ${item.titulo.toLowerCase()}.`, caminho: caminho.join(" → "),
        destino: { tipo: "seccao", seccao: item.destino, vista: item.vista },
        ...(item.vista === "patamar" ? { descricao: "A minha jornada, próximo patamar e requisitos de pontos e linhas da equipa." } : {}),
      });
      if (item.itens) visitar(item.itens, caminho);
    }
  }
  visitar(MENU_DASHBOARD_2027, []);
  for (const d of DIAS_CRIATIVOS_SARA) for (const c of d.conteudos) itens.push({ id: `criativo-sara:${c.id}`, titulo: c.titulo, categoria: "ferramentas",
    descricao: c.instrucao, texto: `${d.tema} ${c.objetivo} ${c.instrucao}`, palavras: "calendário criativo story reel carrossel janeiro conteúdos marketing",
    caminho: `Promoções e Marketing → Calendário criativo → ${d.data} · ${c.hora}`, destino: { tipo: "seccao", seccao: "calendario-criativo", consulta: c.titulo } });
  itens.push({ id: "calculadora:comissao", titulo: "Calculadora de comissão de vendas", categoria: "ferramentas",
    descricao: "Calcula a comissão de uma venda com a margem e a percentagem indicadas.", caminho: "O meu negócio → Gestão do negócio → Calculadoras",
    destino: { tipo: "seccao", seccao: "calculadoras", ancora: "calculadora-venda" } });
  return itens;
}
async function itensFormacoes(avisos: string[]): Promise<ItemPesquisa[]> {
  const categorias = await carregarCategoriasGravadas();
  // Um resumo em falta não deve retirar a aula do catálogo pesquisável.
  const conhecimento = await listarConhecimentoFormacoes().then(lista => new Map(lista.map(c => [c.id, c]))).catch(() => { avisos.push("Resumos das formações"); return null; });
  const itens: ItemPesquisa[] = [];
  const urls = new Set<string>();
  function acrescentar(id: string, titulo: string, url: string, caminho: string, descricao: string, palavras = "") {
    const seguro = urlRecursoPesquisa(url);
    if (!seguro || urls.has(seguro)) return;
    urls.add(seguro);
    const info = conhecimento?.get(id);
    itens.push({ id: `formacao:${id}`, titulo, categoria: "formacoes", caminho, descricao,
      palavras: `${palavras} ${(info?.temas ?? []).join(" ")}`, texto: info?.resumo ?? undefined, destino: { tipo: "recurso", url: seguro } });
  }
  for (const cat of categorias.filter(c => c.disponivel)) {
    for (const curso of [...cat.cursos, ...cat.icligo.cursos]) for (const modulo of curso.modulos) for (const aula of modulo.aulas) {
      if (!aulaTemVideo(aula)) continue;
      acrescentar(aula.youtube ?? aula.id, aula.titulo, urlDaAula(aula), `Academia → ${cat.titulo} → ${curso.titulo} → ${modulo.titulo}`,
        [curso.descricao, aula.formador, aula.min ? `${aula.min} min` : ""].filter(Boolean).join(" · "), `${aula.formador ?? ""} formação gravada vídeo tutorial`);
    }
    for (const curso of cat.icligo.externos) {
      if (!curso.modulos.some(m => m.licoes.length)) acrescentar(curso.id, curso.titulo, curso.url, `Academia → ${cat.titulo} → iCliGo Academy`, "Curso na iCliGo Academy. Acesso com a tua conta iCliGo.", curso.grupo);
      for (const modulo of curso.modulos) for (const licao of modulo.licoes) acrescentar(licao.id, licao.titulo, licao.url,
        `Academia → ${cat.titulo} → ${curso.titulo} → ${modulo.titulo}`, "Lição na iCliGo Academy. Acesso com a tua conta iCliGo.", licao.palavras);
    }
  }
  for (const t of testemunhos) {
    const url = urlRecursoPesquisa(linkTestemunho(t));
    if (url) itens.push({ id: `testemunho:${t.id}`, titulo: t.titulo, categoria: "formacoes", caminho: "O meu negócio → A minha organização → Testemunhos",
      descricao: t.resumo ?? `Testemunho · ${t.duracao}`, palavras: (t.temas ?? []).join(" "), destino: { tipo: "recurso", url } });
  }
  return itens;
}
/** Parametrizada; lê só fragmentos publicados correspondentes, sem enviar PDFs completos ao navegador. */
export async function fragmentosPesquisaDocumentos(consulta: string): Promise<Map<string, string>> {
  const termos = [...new Set(gruposPesquisa(consulta).flat())].filter(t => t.length >= 2).map(t => `%${t}%`);
  if (!termos.length) return new Map();
  const { rows } = await db().query<{ id: string; conteudo: string }>(`select d.id::text, fragmentos.conteudo
    from documentos d cross join lateral (
      select string_agg(c.conteudo, ' ' order by c.indice) as conteudo from (
        select c.indice, c.conteudo from documentos_conhecimento c where c.documento_id = d.id
          and translate(lower(c.conteudo), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc') like any($1::text[])
        order by c.indice limit 3
      ) c
    ) fragmentos where d.estado = 'pronto' and d.publicado and fragmentos.conteudo is not null`, [termos]);
  return new Map(rows.map(r => [r.id, r.conteudo]));
}
async function itensDocumentos(consulta: string): Promise<ItemPesquisa[]> {
  const [documentos, pastas, fragmentos] = await Promise.all([listarDocumentos(), listarPastasDocumentos(), fragmentosPesquisaDocumentos(consulta)]);
  return documentos.flatMap(d => {
    const url = d.link_externo ? urlRecursoPesquisa(d.link_externo) : linkDocumento(d.id);
    if (!url) return [];
    const pasta = pastas.find(p => p.id === d.pasta_id)?.nome;
    return [{ id: `documento:${d.id}`, titulo: d.titulo, categoria: "documentos" as const,
      descricao: d.descricao || `${d.categoria} · ${d.nome || "Ligação"}`, palavras: `${d.categoria} ${d.nome} ${pasta ?? ""}`,
      texto: fragmentos.get(d.id), caminho: ["Academia", "Documentos e tutoriais", pasta, d.titulo].filter(Boolean).join(" → "), destino: { tipo: "recurso" as const, url } }];
  });
}
async function itensEventos(email: string): Promise<ItemPesquisa[]> {
  return (await obterAcontecimentosFuturos(email)).map(a => {
    const dia = diaDoAcontecimento(a);
    return { id: `evento:${a.id}`, titulo: a.titulo, categoria: "eventos", palavras: NOMES_CATEGORIAS[a.categoria],
      descricao: `${new Date(`${dia}T12:00:00Z`).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon" })}${a.diaFim && a.diaFim !== dia ? ` a ${new Date(`${a.diaFim}T12:00:00Z`).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon" })}` : ""} · ${a.local ?? "Local por confirmar"}`,
      texto: [a.descricao, a.responsavel].filter(Boolean).join(" ") || undefined,
      caminho: `Calendário e Eventos → ${NOMES_CATEGORIAS[a.categoria]} → ${a.titulo}`,
      destino: { tipo: "calendario", mes: dia.slice(0, 7), dia, acontecimentoId: a.id } };
  });
}
async function itensComunicados(): Promise<ItemPesquisa[]> {
  const { rows } = await db().query<{ id: string; titulo: string; texto: string }>("select id, titulo, texto from comunicados where visivel order by criado_em desc");
  return rows.map(c => ({ id: `comunicado:${c.id}`, titulo: c.titulo, categoria: "comunicados", descricao: c.texto, texto: c.texto,
    caminho: `Comunicados → ${c.titulo}`, destino: { tipo: "seccao", seccao: "comunicados", comunicadoId: Number(c.id) } }));
}
async function itensOperadores(): Promise<ItemPesquisa[]> {
  const catalogo = await lerCatalogoOperadores();
  const itens: ItemPesquisa[] = catalogo.operadores.flatMap(o => {
    const url = urlRecursoPesquisa(o.faq);
    return url ? [{ id: `operador:${o.id}`, titulo: `${o.nome} · FAQ e regras`, categoria: "operadores" as const,
      descricao: o.resumo, texto: [o.resumo, ...o.permitido, ...o.proibido, ...(o.avisos ?? []), o.sinal].join(" "),
      caminho: `Reservas → Onde posso vender? → ${o.nome}`, palavras: "operador FAQ procedimentos reservas pagamentos",
      destino: { tipo: "recurso" as const, url } }] : [];
  });
  // Uma correspondência aponta para a pesquisa existente, que verifica a oferta e as permissões atuais.
  for (const destino of catalogo.destinos) itens.push({ id: `destino:${destino.id}`, titulo: destino.nome, categoria: "operadores",
    descricao: `Consultar as correspondências e regras disponíveis para ${destino.nome}. Confirma a disponibilidade antes de reservar.`,
    palavras: [destino.pais, ...destino.grupos, ...(destino.termos ?? [])].join(" "), caminho: "Reservas → Onde posso vender? → Destinos",
    destino: { tipo: "seccao", seccao: "operadores", consulta: destino.nome } });
  return itens;
}
/** Não lê históricos de leads, reservas, propostas ou outras contas; não grava termos de pesquisa. */
export async function pesquisarDashboard(email: string, consulta: string, categoria?: CategoriaPesquisa): Promise<RespostaPesquisaGlobal> {
  if (!temDashboard2027(email)) throw new Error("Acesso reservado à conta de teste.");
  const fontes = ["Formações e vídeos", "Documentos e tutoriais", "Calendário e eventos", "Comunicados", "Operadores e FAQ"];
  const fontesIndisponiveis: string[] = [];
  const resultados = await Promise.allSettled([itensFormacoes(fontesIndisponiveis), itensDocumentos(consulta), itensEventos(email), itensComunicados(), itensOperadores()]);
  const itens = itensNavegacaoPesquisa();
  resultados.forEach((r, i) => {
    if (r.status === "fulfilled") itens.push(...r.value);
    else { fontesIndisponiveis.push(fontes[i]!); console.error(`Fonte indisponível na pesquisa: ${fontes[i]}`); }
  });
  return { ...classificarPesquisa(itens, consulta, categoria), fontesIndisponiveis };
}
