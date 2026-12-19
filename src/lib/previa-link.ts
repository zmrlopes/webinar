import { TIPOS_IMAGEM_COMUNICADO, TAMANHO_MAXIMO_IMAGEM_COMUNICADO } from "./comunicados";

/**
 * Pré-visualização de um link (título, descrição e imagem), como o
 * WhatsApp mostra ao colar um link numa conversa — lê as tags Open Graph
 * da página (og:title, og:description, og:image) e descarrega a imagem
 * para a guardarmos nós (ver comunicados-servidor.ts), em vez de apontar
 * para um link do Instagram que pode deixar de responder.
 */
export interface PreviaLink {
  titulo: string | null;
  descricao: string | null;
  imagem: { tipo: string; bytes: Buffer } | null;
}

// O Instagram (e muitos outros sites) só serve as tags Open Graph completas
// a crawlers conhecidos de pré-visualização — o mesmo truque que o WhatsApp usa.
const AGENTE_PREVISUALIZADOR = "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)";
const TEMPO_LIMITE_MS = 10_000;

function descodificarEntidades(texto: string): string {
  return texto
    .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

function metaOg(html: string, propriedade: string): string | null {
  const escapada = propriedade.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const padroes = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${escapada}["'][^>]*content=["']([^"']*)["']`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${escapada}["']`, "i"),
  ];
  for (const padrao of padroes) {
    const encontrado = html.match(padrao);
    if (encontrado?.[1]) return descodificarEntidades(encontrado[1]).trim();
  }
  return null;
}

export async function obterPreviaLink(url: string): Promise<PreviaLink> {
  if (!/^https?:\/\//i.test(url)) throw new Error("Link inválido.");

  const resposta = await fetch(url, {
    headers: { "User-Agent": AGENTE_PREVISUALIZADOR, Accept: "text/html" },
    redirect: "follow",
    signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
  });
  if (!resposta.ok) throw new Error(`Não foi possível aceder ao link (código ${resposta.status}).`);
  const html = await resposta.text();

  const titulo = metaOg(html, "og:title") ?? metaOg(html, "twitter:title");
  const descricao = metaOg(html, "og:description") ?? metaOg(html, "twitter:description");
  const imagemUrl = metaOg(html, "og:image:secure_url") ?? metaOg(html, "og:image") ?? metaOg(html, "twitter:image");

  let imagem: PreviaLink["imagem"] = null;
  if (imagemUrl) {
    try {
      const respostaImagem = await fetch(new URL(imagemUrl, url).href, {
        headers: { "User-Agent": AGENTE_PREVISUALIZADOR },
        signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
      });
      const tipo = respostaImagem.headers.get("content-type")?.split(";")[0]?.trim() ?? "";
      if (respostaImagem.ok && TIPOS_IMAGEM_COMUNICADO.includes(tipo)) {
        const bytes = Buffer.from(await respostaImagem.arrayBuffer());
        if (bytes.length > 0 && bytes.length <= TAMANHO_MAXIMO_IMAGEM_COMUNICADO) imagem = { tipo, bytes };
      }
    } catch {
      // A pré-visualização funciona sem imagem se a descarga falhar.
    }
  }

  if (!titulo && !descricao && !imagem) throw new Error("Não encontrámos uma pré-visualização para este link.");
  return { titulo, descricao, imagem };
}
