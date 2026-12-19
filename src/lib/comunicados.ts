/**
 * Comunicados da equipa: geridos em /admin/comunicados, mostrados em
 * "Comunicados" no Início da nova área, para toda a equipa. Sobretudo um
 * link, com texto e imagem opcionais.
 */
export interface Comunicado {
  id: number;
  criadoEm: string;
  titulo: string;
  texto: string;
  link: string;
  temImagem: boolean;
}

export interface ComunicadoAdmin extends Comunicado {
  visivel: boolean;
}

export const TIPOS_IMAGEM_COMUNICADO = ["image/jpeg", "image/png", "image/webp", "image/gif"];
export const TAMANHO_MAXIMO_IMAGEM_COMUNICADO = 4 * 1024 * 1024;

export class ErroComunicado extends Error {
  constructor(mensagem: string, public status = 400) { super(mensagem); }
}

function campo(valor: unknown, nome: string, max: number, obrigatorio = true): string {
  if (typeof valor !== "string" || valor.trim().length > max || (obrigatorio && !valor.trim())) {
    throw new ErroComunicado(`Preenche ${nome} (máximo ${max} caracteres).`);
  }
  return valor.trim();
}

const FORMATO_URL = /^https?:\/\/\S+$/i;

export interface DadosComunicado { titulo: string; texto: string; link: string; visivel: boolean }

/** Valida os campos de texto vindos do formulário do admin (a imagem é validada à parte, no servidor). */
export function validarComunicado(valor: unknown): DadosComunicado {
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) throw new ErroComunicado("Dados inválidos.");
  const v = valor as Record<string, unknown>;
  const link = campo(v.link ?? "", "o link", 2000, false);
  if (link && !FORMATO_URL.test(link)) throw new ErroComunicado("O link tem de começar por http:// ou https://.");
  if (v.visivel !== undefined && typeof v.visivel !== "boolean") throw new ErroComunicado("Visibilidade inválida.");
  return {
    titulo: campo(v.titulo, "o título", 200),
    texto: campo(v.texto ?? "", "o texto", 2000, false),
    link,
    visivel: v.visivel !== false,
  };
}
