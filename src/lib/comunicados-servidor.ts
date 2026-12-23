import { db } from "./db";
import {
  type ComunicadoAdmin,
  type Comunicado,
  validarComunicado,
  ErroComunicado,
  TIPOS_IMAGEM_COMUNICADO,
  TAMANHO_MAXIMO_IMAGEM_COMUNICADO,
} from "./comunicados";
import { notificarNovidadeEquipa } from "./notificacoes-novidades";

type LinhaComunicado = {
  id: string; criado_em: Date; titulo: string; texto: string; link: string;
  imagem_nome: string | null; visivel: boolean;
};
// Sem os bytes da imagem: só se lê ao servir a imagem, em buscarImagemComunicado.
const COLUNAS = "id, criado_em, titulo, texto, link, imagem_nome, visivel";

function paraComunicado(r: LinhaComunicado): ComunicadoAdmin {
  return {
    id: Number(r.id), criadoEm: r.criado_em.toISOString(), titulo: r.titulo, texto: r.texto,
    link: r.link, temImagem: !!r.imagem_nome, visivel: r.visivel,
  };
}

/** Garante uma notificação à equipa — idempotente, nunca repete (ver notificarNovidadeEquipa). */
async function notificarComunicado(comunicado: ComunicadoAdmin): Promise<void> {
  if (!comunicado.visivel) return;
  await notificarNovidadeEquipa(`comunicado-${comunicado.id}`, {
    titulo: "Novo comunicado da equipa", corpo: comunicado.titulo, url: "/consultor/nova-area?seccao=inicio",
  }).catch(erro => console.error(`falha ao notificar o comunicado ${comunicado.id}:`, erro));
}

export async function listarComunicadosAdmin(): Promise<ComunicadoAdmin[]> {
  const { rows } = await db().query<LinhaComunicado>(`select ${COLUNAS} from comunicados order by criado_em desc`);
  return rows.map(paraComunicado);
}

/** Para a equipa: só os publicados, mais recentes primeiro. */
export async function listarComunicadosPublicados(): Promise<Comunicado[]> {
  const { rows } = await db().query<LinhaComunicado>(
    `select ${COLUNAS} from comunicados where visivel order by criado_em desc limit 20`,
  );
  return rows.map(paraComunicado);
}

/** Permite abrir um resultado antigo da pesquisa, sempre sujeito à publicação atual. */
export async function obterComunicadoPublicado(id: number): Promise<Comunicado | null> {
  const { rows } = await db().query<LinhaComunicado>(`select ${COLUNAS} from comunicados where id = $1 and visivel`, [id]);
  return rows[0] ? paraComunicado(rows[0]) : null;
}

function validarImagem(imagem: { tipo: string; bytes: Buffer } | null): void {
  if (!imagem) return;
  if (!TIPOS_IMAGEM_COMUNICADO.includes(imagem.tipo)) throw new ErroComunicado("A imagem tem de ser JPEG, PNG, WEBP ou GIF.");
  if (imagem.bytes.length > TAMANHO_MAXIMO_IMAGEM_COMUNICADO) throw new ErroComunicado("A imagem é demasiado grande (máximo 4MB).");
}

export async function criarComunicado(
  valor: unknown,
  imagem: { nome: string; tipo: string; bytes: Buffer } | null,
): Promise<ComunicadoAdmin> {
  const dados = validarComunicado(valor);
  validarImagem(imagem);
  const { rows } = await db().query<LinhaComunicado>(
    `insert into comunicados (titulo, texto, link, imagem_nome, imagem_tipo, imagem_bytes, visivel)
     values ($1, $2, $3, $4, $5, $6, $7)
     returning ${COLUNAS}`,
    [dados.titulo, dados.texto, dados.link, imagem?.nome ?? null, imagem?.tipo ?? null, imagem?.bytes ?? null, dados.visivel],
  );
  const comunicado = paraComunicado(rows[0]!);
  await notificarComunicado(comunicado);
  return comunicado;
}

/** `imagem` só substitui a anterior quando é enviada; `undefined` mantém a que já estava. */
export async function atualizarComunicado(
  id: unknown,
  valor: unknown,
  imagem: { nome: string; tipo: string; bytes: Buffer } | null | undefined,
): Promise<ComunicadoAdmin> {
  const idNum = Number(id);
  if (!Number.isInteger(idNum) || idNum < 1) throw new ErroComunicado("Comunicado inválido.");
  const dados = validarComunicado(valor);
  if (imagem !== undefined) validarImagem(imagem);
  const { rows } = await db().query<LinhaComunicado>(
    imagem === undefined
      ? `update comunicados set titulo = $2, texto = $3, link = $4, visivel = $5
         where id = $1 returning ${COLUNAS}`
      : `update comunicados set titulo = $2, texto = $3, link = $4, visivel = $5,
           imagem_nome = $6, imagem_tipo = $7, imagem_bytes = $8
         where id = $1 returning ${COLUNAS}`,
    imagem === undefined
      ? [idNum, dados.titulo, dados.texto, dados.link, dados.visivel]
      : [idNum, dados.titulo, dados.texto, dados.link, dados.visivel, imagem?.nome ?? null, imagem?.tipo ?? null, imagem?.bytes ?? null],
  );
  if (!rows[0]) throw new ErroComunicado("Este comunicado já não existe.", 404);
  const comunicado = paraComunicado(rows[0]);
  await notificarComunicado(comunicado);
  return comunicado;
}

export async function apagarComunicado(id: unknown): Promise<void> {
  const idNum = Number(id);
  if (!Number.isInteger(idNum) || idNum < 1) throw new ErroComunicado("Comunicado inválido.");
  const { rowCount } = await db().query("delete from comunicados where id = $1", [idNum]);
  if (!rowCount) throw new ErroComunicado("Este comunicado já não existe.", 404);
}

/** Só devolve a imagem de um comunicado publicado — nunca a de um rascunho oculto. */
export async function buscarImagemComunicado(id: unknown): Promise<{ nome: string; tipo: string; bytes: Buffer } | null> {
  const idNum = Number(id);
  if (!Number.isInteger(idNum) || idNum < 1) return null;
  const { rows } = await db().query<{ nome: string; tipo: string; bytes: Buffer }>(
    `select imagem_nome as nome, imagem_tipo as tipo, imagem_bytes as bytes
       from comunicados where id = $1 and imagem_bytes is not null and visivel`,
    [idNum],
  );
  return rows[0] ?? null;
}

/** Para o admin, que também pode ver a imagem de um rascunho oculto. */
export async function buscarImagemComunicadoAdmin(id: unknown): Promise<{ nome: string; tipo: string; bytes: Buffer } | null> {
  const idNum = Number(id);
  if (!Number.isInteger(idNum) || idNum < 1) return null;
  const { rows } = await db().query<{ nome: string; tipo: string; bytes: Buffer }>(
    `select imagem_nome as nome, imagem_tipo as tipo, imagem_bytes as bytes
       from comunicados where id = $1 and imagem_bytes is not null`,
    [idNum],
  );
  return rows[0] ?? null;
}
