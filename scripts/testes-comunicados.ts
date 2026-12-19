import assert from "node:assert/strict";
import { db, fecharDb } from "../src/lib/db";
import { ErroComunicado, validarComunicado } from "../src/lib/comunicados";
import {
  apagarComunicado,
  atualizarComunicado,
  buscarImagemComunicado,
  buscarImagemComunicadoAdmin,
  criarComunicado,
  listarComunicadosAdmin,
  listarComunicadosPublicados,
} from "../src/lib/comunicados-servidor";

function testeValidarComunicado() {
  assert.throws(() => validarComunicado(null), ErroComunicado);
  assert.throws(() => validarComunicado({ titulo: "" }), /título/);
  assert.throws(() => validarComunicado({ titulo: "Ok", link: "não é um link" }), /http/);
  const dados = validarComunicado({ titulo: " Título ", texto: " Texto ", link: " https://exemplo.test/pagina " });
  assert.deepEqual(dados, { titulo: "Título", texto: "Texto", link: "https://exemplo.test/pagina", visivel: true });
  assert.equal(validarComunicado({ titulo: "Ok", visivel: false }).visivel, false);
  assert.throws(() => validarComunicado({ titulo: "Ok", visivel: "sim" }), /[Vv]isibilidade/);
}

async function main() {
  process.env.DATABASE_URL ||= "postgres://test:test@localhost/test";
  const pool = db(), originalQuery = pool.query;
  interface Linha { id: number; criado_em: Date; titulo: string; texto: string; link: string; imagem_nome: string | null; imagem_tipo: string | null; imagem_bytes: Buffer | null; visivel: boolean }
  const tabela = new Map<number, Linha>();
  const notificacoes = new Map<string, unknown>();
  let proximoId = 1;
  pool.query = (async (sql: string, args: unknown[] = []) => {
    const texto = sql.trim();
    if (texto.startsWith("insert into comunicados")) {
      const linha: Linha = { id: proximoId++, criado_em: new Date(), titulo: args[0] as string, texto: args[1] as string, link: args[2] as string,
        imagem_nome: args[3] as string | null, imagem_tipo: args[4] as string | null, imagem_bytes: args[5] as Buffer | null, visivel: args[6] as boolean };
      tabela.set(linha.id, linha);
      return { rows: [linha] };
    }
    if (texto.startsWith("update comunicados")) {
      const id = Number(args[0]), linha = tabela.get(id);
      if (!linha) return { rows: [] };
      linha.titulo = args[1] as string; linha.texto = args[2] as string; linha.link = args[3] as string; linha.visivel = args[4] as boolean;
      if (args.length > 5) { linha.imagem_nome = args[5] as string | null; linha.imagem_tipo = args[6] as string | null; linha.imagem_bytes = args[7] as Buffer | null; }
      return { rows: [linha] };
    }
    if (texto.startsWith("delete from comunicados")) {
      const id = Number(args[0]), existia = tabela.delete(id);
      return { rows: [], rowCount: existia ? 1 : 0 };
    }
    if (texto.startsWith("select id, criado_em, titulo, texto, link, imagem_nome, visivel from comunicados where visivel")) {
      return { rows: [...tabela.values()].filter(l => l.visivel).sort((a, b) => b.criado_em.getTime() - a.criado_em.getTime()) };
    }
    if (texto.startsWith("select id, criado_em, titulo, texto, link, imagem_nome, visivel from comunicados")) {
      return { rows: [...tabela.values()].sort((a, b) => b.criado_em.getTime() - a.criado_em.getTime()) };
    }
    if (texto.includes("imagem_bytes is not null and visivel")) {
      const linha = tabela.get(Number(args[0]));
      return { rows: linha?.imagem_bytes && linha.visivel ? [{ nome: linha.imagem_nome, tipo: linha.imagem_tipo, bytes: linha.imagem_bytes }] : [] };
    }
    if (texto.includes("imagem_bytes is not null")) {
      const linha = tabela.get(Number(args[0]));
      return { rows: linha?.imagem_bytes ? [{ nome: linha.imagem_nome, tipo: linha.imagem_tipo, bytes: linha.imagem_bytes }] : [] };
    }
    if (texto.startsWith("insert into dashboard_config")) {
      const chave = String(args[0]);
      if (notificacoes.has(chave)) return { rows: [] };
      notificacoes.set(chave, JSON.parse(String(args[1])));
      return { rows: [{ chave }] };
    }
    if (texto.startsWith("select distinct equipa_afiliados.email")) return { rows: [] };
    throw new Error(`Consulta inesperada: ${texto}`);
  }) as typeof pool.query;

  try {
    testeValidarComunicado();

    const criado = await criarComunicado({ titulo: "Novo site", texto: "Já está no ar.", link: "https://exemplo.test" }, null);
    assert.equal(criado.visivel, true);
    assert.equal(criado.temImagem, false);
    assert(notificacoes.has(`notificacao-novidade:v1:comunicado-${criado.id}`), "A primeira publicação regista a notificação (ver notificarNovidadeEquipa)");

    const comImagem = await criarComunicado(
      { titulo: "Com imagem" },
      { nome: "banner.png", tipo: "image/png", bytes: Buffer.from("fake-png") },
    );
    assert.equal(comImagem.temImagem, true);
    const imagem = await buscarImagemComunicado(comImagem.id);
    assert.deepEqual(imagem, { nome: "banner.png", tipo: "image/png", bytes: Buffer.from("fake-png") });

    await assert.rejects(
      () => criarComunicado({ titulo: "Imagem errada" }, { nome: "a.svg", tipo: "image/svg+xml", bytes: Buffer.from("x") }),
      /JPEG, PNG, WEBP ou GIF/,
    );

    const oculto = await criarComunicado({ titulo: "Rascunho", visivel: false }, null);
    assert.equal(oculto.visivel, false);
    assert.equal(notificacoes.has(`notificacao-novidade:v1:comunicado-${oculto.id}`), false, "Um rascunho oculto não notifica a equipa");
    assert.equal(await buscarImagemComunicado(oculto.id), null, "A imagem de um rascunho oculto não é pública");

    const publicados = await listarComunicadosPublicados();
    assert.deepEqual(publicados.map(c => c.titulo).sort(), ["Com imagem", "Novo site"]);
    assert(!publicados.some(c => c.titulo === "Rascunho"), "Rascunhos ocultos não aparecem à equipa");

    const todos = await listarComunicadosAdmin();
    assert.equal(todos.length, 3, "O admin vê também os rascunhos ocultos");

    // Publicar o rascunho agora dispara a notificação (primeira publicação real).
    const publicado = await atualizarComunicado(oculto.id, { titulo: "Rascunho", visivel: true }, undefined);
    assert.equal(publicado.visivel, true);
    assert(notificacoes.has(`notificacao-novidade:v1:comunicado-${oculto.id}`));
    assert.equal((await buscarImagemComunicadoAdmin(oculto.id)), null, "Continua sem imagem, só o campo mudou");

    // Editar sem enviar nova imagem preserva a imagem existente.
    const editado = await atualizarComunicado(comImagem.id, { titulo: "Com imagem (editado)" }, undefined);
    assert.equal(editado.temImagem, true);
    assert.deepEqual(await buscarImagemComunicadoAdmin(comImagem.id), { nome: "banner.png", tipo: "image/png", bytes: Buffer.from("fake-png") });

    // Editar com nova imagem substitui a anterior.
    const substituido = await atualizarComunicado(comImagem.id, { titulo: "Com imagem (editado)" }, { nome: "novo.webp", tipo: "image/webp", bytes: Buffer.from("novo") });
    assert.equal(substituido.temImagem, true);
    assert.deepEqual(await buscarImagemComunicadoAdmin(comImagem.id), { nome: "novo.webp", tipo: "image/webp", bytes: Buffer.from("novo") });

    await assert.rejects(() => atualizarComunicado(99999, { titulo: "Não existe" }, undefined), /já não existe/);
    await assert.rejects(() => apagarComunicado(99999), /já não existe/);

    await apagarComunicado(criado.id);
    assert.equal((await listarComunicadosAdmin()).length, 2);

    console.log("OK: validação, publicação, rascunhos ocultos, notificação única na primeira publicação, imagem preservada ou substituída, e remoção.");
  } finally { pool.query = originalQuery; await fecharDb(); }
}
main().catch(erro => { console.error(erro); process.exitCode = 1; });
