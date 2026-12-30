import { db } from "./db";
import { chaveEventoZoom, segredoZoomValido, type AvisoZoomRecebido } from "./zoom-webhook";
import { estadoContaZoom } from "./zoom-conta-servidor";

const CHAVE_SEGREDO = "zoom:webhook:segredo:v1";

export async function lerSegredoWebhookZoom(): Promise<string | null> {
  const ambiente = process.env.ZOOM_WEBHOOK_SECRET_TOKEN;
  if (ambiente) {
    if (!segredoZoomValido(ambiente)) throw Error("Configuração Zoom inválida.");
    return ambiente;
  }
  const { rows } = await db().query<{ valor: { segredo?: unknown } }>("select valor from dashboard_config where chave = $1", [CHAVE_SEGREDO]);
  const segredo = rows[0]?.valor?.segredo;
  return segredoZoomValido(segredo) ? segredo : null;
}

export async function estadoWebhookZoom() {
  const [segredo, conta] = await Promise.all([lerSegredoWebhookZoom(), estadoContaZoom()]);
  return { configurado: !!segredo, geridoNoAlojamento: !!process.env.ZOOM_WEBHOOK_SECRET_TOKEN, ...conta };
}

export async function guardarSegredoWebhookZoom(segredo: string) {
  if (!segredoZoomValido(segredo)) throw Error("Secret Token inválido.");
  await db().query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb) on conflict (chave) do update set valor = excluded.valor, atualizado_em = now()", [CHAVE_SEGREDO, JSON.stringify({ segredo })]);
}

export async function guardarAvisoWebhookZoom(aviso: AvisoZoomRecebido) {
  await db().query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb) on conflict (chave) do nothing", [chaveEventoZoom(aviso), JSON.stringify(aviso)]);
}
