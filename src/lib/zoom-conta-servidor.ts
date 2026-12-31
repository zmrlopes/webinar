import type { PoolClient } from "pg";
import { db } from "./db";
import { EMAIL_PAINEL_DEMONSTRACAO } from "./demo";
import { dashboard2027ParaTodos } from "./dashboard-tp-2027";
import { ApiContaZoom } from "./zoom-conta-api";
import { CHAVE_SESSOES_INICIAIS_ZOOM, credenciaisContaZoomValidas, ErroContaZoom, prefixoContaZoom, sessoesDaContaZoom, type CredenciaisContaZoom, type SessaoContaZoom } from "./zoom-conta";
import { chaveEventoZoom, type AvisoZoomRecebido } from "./zoom-webhook";

/** Antes da abertura as sessões são só da conta de teste; depois, de toda a equipa. */
const destinatarios = () => dashboard2027ParaTodos() ? null : [EMAIL_PAINEL_DEMONSTRACAO];
const CHAVE_CONTA = "zoom:conta:credenciais:v1", CHAVE_ESTADO = "zoom:conta:estado:v1";
type Consultas = Pick<PoolClient, "query">;
interface Estado { sincronizadoEm?: string; ultimoAvisoEm?: string; reunioes?: number; sessoes?: number; semData?: number; erro?: string | null }

async function lerCredenciais(q: Consultas): Promise<CredenciaisContaZoom | null> {
  const { rows } = await q.query<{ valor: unknown }>("select valor from dashboard_config where chave = $1", [CHAVE_CONTA]);
  return credenciaisContaZoomValidas(rows[0]?.valor) ? rows[0].valor : null;
}
export async function estadoContaZoom() {
  const [credenciais, estado] = await Promise.all([lerCredenciais(db()), db().query<{ valor: Estado }>("select valor from dashboard_config where chave = $1", [CHAVE_ESTADO])]);
  return { sincronizacaoCalendarioAtiva: !!credenciais, ultimaSincronizacao: estado.rows[0]?.valor ?? null, contaTeste: dashboard2027ParaTodos() ? "toda a equipa" : EMAIL_PAINEL_DEMONSTRACAO };
}
async function guardarEstado(q: Consultas, estado: Estado) {
  await q.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb) on conflict (chave) do update set valor = dashboard_config.valor || excluded.valor, atualizado_em = now()", [CHAVE_ESTADO, JSON.stringify(estado)]);
}
async function concluirAvisos(q: Consultas, chaves: string[], em: string) {
  if (chaves.length) await q.query("update dashboard_config set valor = valor || $2::jsonb, atualizado_em = now() where chave = any($1::text[])", [chaves, JSON.stringify({ processadoEm: em })]);
}

export async function sincronizarContaZoom(opcoes: { credenciais?: CredenciaisContaZoom; aviso?: AvisoZoomRecebido; transporte?: typeof fetch; agora?: Date } = {}) {
  if (opcoes.credenciais && !credenciaisContaZoomValidas(opcoes.credenciais)) throw new ErroContaZoom("Credenciais Zoom inválidas.", 400);
  const q = await db().connect(), agora = opcoes.agora ?? new Date();
  try {
    await q.query("begin");
    const trava = await q.query<{ bloqueado: boolean }>("select pg_try_advisory_xact_lock(hashtext($1)) as bloqueado", ["zoom:conta:sincronizacao:v1"]);
    if (!trava.rows[0]?.bloqueado) { await q.query("rollback"); return { ativo: true, ocupado: true }; }
    const anterior = await lerCredenciais(q), c = opcoes.credenciais ?? anterior;
    if (!c) { await q.query("rollback"); return { ativo: false }; }
    if (anterior && anterior.accountId !== c.accountId) throw new ErroContaZoom("Esta ligação já pertence a outra conta Zoom. Mantém a mesma Account ID.", 409);
    if (opcoes.aviso && opcoes.aviso.contaId !== c.accountId) {
      await concluirAvisos(q, [chaveEventoZoom(opcoes.aviso)], agora.toISOString()); await q.query("commit");
      return { ativo: true, ignorado: true };
    }
    const pendentes = opcoes.aviso ? [chaveEventoZoom(opcoes.aviso)] : (await q.query<{ chave: string }>("select chave from dashboard_config where starts_with(chave, 'zoom:webhook:entrada:v1:') and valor->>'contaId' = $1 and valor->>'processadoEm' is null", [c.accountId])).rows.map(r => r.chave);
    const api = new ApiContaZoom(c, AbortSignal.timeout(45000), opcoes.transporte);
    const ids = opcoes.aviso ? [opcoes.aviso.reuniaoId] : await api.reunioesAgendadas();
    const sessoes: SessaoContaZoom[] = []; let semData = 0;
    for (const id of ids) {
      let reuniao;
      try { reuniao = await api.reuniao(id); }
      catch (e) { if (opcoes.aviso && e instanceof ErroContaZoom && e.status === 404) continue; throw e; }
      if (String(reuniao.id) !== id) throw new ErroContaZoom("O Zoom devolveu uma reunião diferente da pedida.");
      const normalizada = sessoesDaContaZoom(c.accountId, reuniao, agora);
      sessoes.push(...normalizada.sessoes); if (normalizada.semData) semData++;
    }
    // Só uma consulta completa permite substituir os resultados e retirar sessões.
    const prefixo = prefixoContaZoom(c.accountId) + (opcoes.aviso ? opcoes.aviso.reuniaoId + ":" : "");
    const antigos = await q.query<{ id: string; sessao_externa_id: string; link_zoom: string | null }>("select id, sessao_externa_id, link_zoom from webinars where tipo = 'formacao' and starts_with(sessao_externa_id, $1) and (destinatarios_emails is null or destinatarios_emails = $2::text[]) and not publico_para_leads", [prefixo, [EMAIL_PAINEL_DEMONSTRACAO]]);
    const porReferencia = new Map(antigos.rows.map(a => [a.sessao_externa_id, a]));
    const idsIniciais = new Set(antigos.rows.map(a => `sessao-${a.id}`));
    for (const s of sessoes) {
      const resultado = await q.query<{ id: string }>(`insert into webinars (titulo,sessao_externa_id,sessao_externa_em,duracao_minutos,tipo,link_zoom,publico_para_leads,destinatarios_emails,presencas_fechadas)
        values ($2,$1,$3,$4,'formacao',$5,false,$6,true)
        on conflict (sessao_externa_id) do update set titulo=excluded.titulo, sessao_externa_em=excluded.sessao_externa_em,
          duracao_minutos=excluded.duracao_minutos, destinatarios_emails=excluded.destinatarios_emails, link_zoom=excluded.link_zoom, cancelada_em=null, presencas_fechadas=true
        where webinars.tipo='formacao' and (webinars.destinatarios_emails is null or webinars.destinatarios_emails=$7::text[]) and not webinars.publico_para_leads
        returning id`, [s.referencia, s.titulo, s.comecaEm, s.duracao, s.link, destinatarios(), [EMAIL_PAINEL_DEMONSTRACAO]]);
      if (!resultado.rows.length) throw new ErroContaZoom("A sessão existente tem destinatários diferentes. A atualização foi interrompida.");
      idsIniciais.add(`sessao-${resultado.rows[0]!.id}`);
      const antigo = porReferencia.get(s.referencia);
      if (antigo?.link_zoom && antigo.link_zoom !== s.link) await q.query("update registrations set link_pessoal = $2 where webinar_id = $1 and link_pessoal = $3 and cancelada_em is null", [resultado.rows[0]!.id, s.link, antigo.link_zoom]);
    }
    const canceladas = await q.query(`update webinars set cancelada_em=now() where tipo='formacao' and starts_with(sessao_externa_id,$1)
      and (destinatarios_emails is null or destinatarios_emails=$2::text[]) and not publico_para_leads and cancelada_em is null
      and sessao_externa_em + greatest(coalesce(duracao_minutos,0),0)*interval '1 minute' >= $3::timestamptz
      and not (sessao_externa_id=any($4::text[])) returning id`, [prefixo, [EMAIL_PAINEL_DEMONSTRACAO], agora.toISOString(), sessoes.map(s => s.referencia)]);
    if (opcoes.credenciais) await q.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb) on conflict (chave) do update set valor = excluded.valor, atualizado_em = now()", [CHAVE_CONTA, JSON.stringify(c)]);
    // Só a primeira importação completa define o histórico silencioso.
    // As sincronizações seguintes nunca acrescentam novas sessões à referência.
    if (!opcoes.aviso) await q.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb) on conflict (chave) do nothing", [CHAVE_SESSOES_INICIAIS_ZOOM, JSON.stringify({ em: agora.toISOString(), sessoes: [...idsIniciais].sort() })]);
    await guardarEstado(q, opcoes.aviso ? { ultimoAvisoEm: agora.toISOString(), erro: null } : { sincronizadoEm: agora.toISOString(), reunioes: ids.length, sessoes: sessoes.length, semData, erro: null });
    await concluirAvisos(q, pendentes, agora.toISOString());
    await q.query("commit");
    return { ativo: true, reunioes: ids.length, sessoes: sessoes.length, semData, canceladas: canceladas.rowCount ?? 0 };
  } catch (e) {
    await q.query("rollback").catch(() => {});
    const erro = e instanceof ErroContaZoom ? e : new ErroContaZoom("Não foi possível atualizar o Zoom. Os últimos dados mantêm-se.");
    await guardarEstado(q, { erro: erro.message }).catch(() => {});
    throw erro;
  } finally { q.release(); }
}

export async function processarAvisoContaZoom(aviso: AvisoZoomRecebido) {
  try { return await sincronizarContaZoom({ aviso }); }
  catch { return { ativo: true, pendente: true }; }
}
