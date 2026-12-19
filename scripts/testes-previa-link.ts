import assert from "node:assert/strict";
import { obterPreviaLink } from "../src/lib/previa-link";

const PNG_1X1 = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");

async function main() {
  const original = globalThis.fetch;
  const respostas = new Map<string, () => Promise<Response>>();
  globalThis.fetch = (async (url: string | URL | Request) => {
    const chave = String(url);
    const gerador = respostas.get(chave);
    if (!gerador) throw new Error(`fetch inesperado: ${chave}`);
    return gerador();
  }) as typeof fetch;

  function paginaHtml(meta: string): Response {
    return new Response(`<html><head>${meta}</head><body></body></html>`, { status: 200, headers: { "content-type": "text/html" } });
  }

  try {
    await assert.rejects(() => obterPreviaLink("ftp://exemplo.test"), /inválido/i);

    // Ordem property…content e content…property, e descodifica entidades.
    respostas.set("https://exemplo.test/post", async () => paginaHtml(
      `<meta property="og:title" content="Vem conhecer a Tropa &amp; Elite" />
       <meta content="Uma formação imperdível." property="og:description" />
       <meta property="og:image" content="https://exemplo.test/imagem.jpg" />`,
    ));
    respostas.set("https://exemplo.test/imagem.jpg", async () => new Response(new Uint8Array(PNG_1X1), { status: 200, headers: { "content-type": "image/jpeg" } }));
    const previa = await obterPreviaLink("https://exemplo.test/post");
    assert.equal(previa.titulo, "Vem conhecer a Tropa & Elite");
    assert.equal(previa.descricao, "Uma formação imperdível.");
    assert.deepEqual(previa.imagem, { tipo: "image/jpeg", bytes: PNG_1X1 });

    // Sem imagem (tipo não aceite): continua a dar título e descrição.
    respostas.set("https://exemplo.test/sem-imagem", async () => paginaHtml(
      `<meta property="og:title" content="Só texto" /><meta property="og:image" content="https://exemplo.test/ficheiro.svg" />`,
    ));
    respostas.set("https://exemplo.test/ficheiro.svg", async () => new Response("<svg/>", { status: 200, headers: { "content-type": "image/svg+xml" } }));
    const semImagem = await obterPreviaLink("https://exemplo.test/sem-imagem");
    assert.equal(semImagem.titulo, "Só texto");
    assert.equal(semImagem.imagem, null, "Tipos de imagem não suportados (ex: svg) não são descarregados");

    // A descarga da imagem falha: a pré-visualização continua a funcionar sem ela.
    respostas.set("https://exemplo.test/imagem-falha", async () => paginaHtml(
      `<meta property="og:title" content="Com falha na imagem" /><meta property="og:image" content="https://exemplo.test/inexistente.jpg" />`,
    ));
    respostas.set("https://exemplo.test/inexistente.jpg", async () => new Response("não encontrado", { status: 404 }));
    const comFalha = await obterPreviaLink("https://exemplo.test/imagem-falha");
    assert.equal(comFalha.titulo, "Com falha na imagem");
    assert.equal(comFalha.imagem, null);

    // Nada encontrado (nem título, nem descrição, nem imagem): erro explícito.
    respostas.set("https://exemplo.test/vazio", async () => paginaHtml(""));
    await assert.rejects(() => obterPreviaLink("https://exemplo.test/vazio"), /não encontrámos/i);

    // A página não responde bem (ex: 404): erro explícito com o código.
    respostas.set("https://exemplo.test/404", async () => new Response("não encontrado", { status: 404 }));
    await assert.rejects(() => obterPreviaLink("https://exemplo.test/404"), /404/);

    console.log("OK: pré-visualização do link — título e descrição nas duas ordens das tags, entidades descodificadas, imagem descarregada ou omitida sem rebentar, e erros claros.");
  } finally { globalThis.fetch = original; }
}
main().catch(erro => { console.error(erro); process.exitCode = 1; });
