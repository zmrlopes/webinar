import {createHash, randomUUID} from "node:crypto";
import sharp from "sharp";
import type {Pool, PoolClient} from "pg";
import {db} from "./db";
import {EMAIL_PAINEL_DEMONSTRACAO} from "./demo";
import {dataSimulacaoBF} from "./blackfriday-simulacao";
import {CAMPANHA_BF, CONFIG_BF, calcularLinhasDiretasBF, calcularMetricasOrgBF, dataValidaBF, hojeBF, periodoBF, validarReservaBF, type ConfiguracaoBF, type DadosBF, type DadosAdminBF, type FaturacaoBF, type InscricaoBF, type RankingBF} from "./blackfriday";
import {prepararRankingBF} from "./blackfriday-ranking";
import {LIDERES_EQUIPA_BF} from "./lideres-equipa";
import {equipaDoLider} from "./lideres-equipa-servidor";
import {LIDERES_TOPO} from "./admin";
import {CHAVE_METRICAS_GLOBAIS_BF, CHAVE_METRICAS_HOMOLOGAS_BF, obterHomologoBF, type MetricasGlobaisBF, type MetricasHomologasBF} from "./blackfriday-globais";

const PREFIXO = `blackfriday:${CAMPANHA_BF}:`;
export const CHAVE_FATURACAO_BF = PREFIXO + "faturacao";
export const CHAVE_RANKING_BF = PREFIXO + "ranking";
const prefixoRegistos = (simulacao: boolean) => PREFIXO + (simulacao ? "simulacao:" : "");
const chaveReserva = (id: string, simulacao = false) => prefixoRegistos(simulacao) + "reserva:" + id;
const chaveFicheiro = (id: string, simulacao = false) => prefixoRegistos(simulacao) + "ficheiro:" + id;
export class ErroBF extends Error {constructor(mensagem: string, public status = 400) {super(mensagem);}}
function verificarSimulacao(email: string | string[] | undefined, simulacao: boolean) {
  if (simulacao && email !== undefined && email !== EMAIL_PAINEL_DEMONSTRACAO) throw new ErroBF("A simulação está disponível apenas na conta de teste.", 403);
}
export async function configuracaoBF(cliente: Pool | PoolClient = db()): Promise<ConfiguracaoBF> {
  const {rows} = await cliente.query<{valor: Partial<ConfiguracaoBF>}>("select valor from dashboard_config where chave = $1", [PREFIXO + "config"]);
  // Aplica também a regra atual a configurações guardadas com o antigo centro livre.
  return {...CONFIG_BF, ...rows[0]?.valor, centro: "reserva5k"};
}
export async function listarReservasBF(email?: string | string[], simulacao = false): Promise<InscricaoBF[]> {
  verificarSimulacao(email, simulacao);
  const emails = Array.isArray(email) ? email : null;
  const {rows} = await db().query<{valor: InscricaoBF}>(
    `select valor from dashboard_config where starts_with(chave, $1)
       and ($2::text is null or valor->>'email' = $2)
       and ($3::text[] is null or valor->>'email' = any($3::text[]))
     order by valor->>'enviadoEm', chave`,
    [prefixoRegistos(simulacao) + "reserva:", emails ? null : email ?? null, emails]);
  return rows.map(r => r.valor);
}
export async function dadosBF(email?: string, simulacao = false): Promise<DadosBF> {
  const [config, inscricoes, {rows}] = await Promise.all([configuracaoBF(), listarReservasBF(email, simulacao),
    db().query<{valor: FaturacaoBF}>("select valor from dashboard_config where chave = $1", [CHAVE_FATURACAO_BF])]);
  const faturacao = rows[0]?.valor;
  const periodo = periodoBF(config, hojeBF());
  const corresponde = faturacao && faturacao.periodo === config.periodoFaturacao && faturacao.inicio === periodo.inicio
    && faturacao.fim <= config.fim && faturacao.fim >= periodo.inicio;
  return {config, inscricoes, hoje: simulacao ? dataSimulacaoBF(config, hojeBF()) : hojeBF(), faturacao: corresponde ? faturacao : null, simulacao};
}

/**
 * As equipas dos líderes com variante própria (ex.: Ana Custódia) revem o
 * seu próprio bingo em "/consultor/nova-area" → Admin; por isso ficam de
 * fora do que chega aqui para o admin geral aprovar.
 */
async function emailsComRevisaoPropria(): Promise<Set<string>> {
  const todos = await Promise.all(Object.keys(LIDERES_EQUIPA_BF).map(equipaDoLider));
  return new Set(todos.flat());
}

/**
 * As linhas diretas da organização (um TP direto de um dos 4 líderes de
 * topo fixos + a sua equipa) — só os pares email/upline, sem mais nenhum
 * dado sensível, para a contagem de "linhas a faturar" do painel admin.
 */
async function obterLinhasDiretasBF() {
  const {rows} = await db().query<{email: string; upline_email: string | null}>(
    "select email, upline_email from equipa_afiliados");
  return calcularLinhasDiretasBF(rows.map(r => ({email: r.email, uplineEmail: r.upline_email})), LIDERES_TOPO);
}

/** Só a API do admin recebe o ranking completo e as métricas da organização. */
export async function dadosAdminBF(simulacao = false): Promise<DadosAdminBF> {
  const dados = await dadosBF(undefined, simulacao);
  if (!simulacao) {
    const excluidos = await emailsComRevisaoPropria();
    dados.inscricoes = dados.inscricoes.filter(i => !excluidos.has(i.email.trim().toLowerCase()));
  }
  if (simulacao) return {...dados, ranking: null, metricas: null, metricasGlobais: null};
  const {rows} = await db().query<{valor: RankingBF}>("select valor from dashboard_config where chave = $1", [CHAVE_RANKING_BF]);
  const intervalo = periodoBF({...dados.config, periodoFaturacao: "desafio"}, dados.hoje);
  const cache = rows[0]?.valor;
  let ranking: RankingBF | null;
  if (cache && cache.inicio === intervalo.inicio && cache.fim >= intervalo.inicio && cache.fim <= intervalo.fim) {
    ranking = cache;
  } else {
    // Aproveita a última recolha já existente, sem exigir uma nova
    // atualização para estrear o painel. Nunca usa faturação anual nem uma
    // lista parcial.
    const {rows: recolha} = await db().query<{chave: string; corpo: unknown; recebido_em: Date}>(
      "select chave, corpo, recebido_em from dashboard_bruto where chave in ('plano', 'falhas') or starts_with(chave, $1)", [`equipa-blackfriday-`]);
    const bruto = Object.fromEntries(recolha.map(r => [r.chave, {corpo: r.corpo}]));
    const atualizadoEm = recolha.filter(r => r.chave.startsWith("equipa-blackfriday-"))
      .map(r => new Date(r.recebido_em).toISOString()).sort().at(-1) ?? new Date().toISOString();
    const hojeRecolha = (bruto.plano?.corpo as {hoje?: string} | undefined)?.hoje;
    ranking = dataValidaBF(hojeRecolha) && hojeRecolha <= dados.hoje
      ? prepararRankingBF(bruto, dados.config, hojeRecolha, atualizadoEm) : null;
  }
  const metricas = ranking ? calcularMetricasOrgBF(ranking.consultores, await obterLinhasDiretasBF()) : null;
  const {rows: globais} = await db().query<{chave: string; valor: MetricasGlobaisBF | MetricasHomologasBF}>(
    "select chave, valor from dashboard_config where chave = any($1::text[])", [[CHAVE_METRICAS_GLOBAIS_BF, CHAVE_METRICAS_HOMOLOGAS_BF]]);
  const atual = globais.find(r => r.chave === CHAVE_METRICAS_GLOBAIS_BF)?.valor as MetricasGlobaisBF | undefined;
  const anterior = globais.find(r => r.chave === CHAVE_METRICAS_HOMOLOGAS_BF)?.valor as MetricasHomologasBF | undefined;
  const metricasGlobais = atual ? {...atual, homologo: obterHomologoBF(atual, anterior)} : null;
  return {...dados, ranking, metricas, metricasGlobais};
}

export async function guardarConfigBF(corpo: unknown) {
  const c = corpo as ConfiguracaoBF | null;
  if (!c || !dataValidaBF(c.inicio) || !dataValidaBF(c.fim) || c.fim < c.inicio
    || c.centro !== "reserva5k" || !["desafio", "anual"].includes(c.periodoFaturacao)
    || typeof c.premioLinha !== "string" || !c.premioLinha.trim() || c.premioLinha.length > 400
    || typeof c.premioBingo !== "string" || !c.premioBingo.trim() || c.premioBingo.length > 400) throw new ErroBF("Revê as datas e os prémios do desafio.");
  const config: ConfiguracaoBF = {inicio: c.inicio, fim: c.fim, centro: c.centro, periodoFaturacao: c.periodoFaturacao,
    premioLinha: c.premioLinha.trim(), premioBingo: c.premioBingo.trim()};
  const cliente = await db().connect();
  try {
    await cliente.query("begin");
    await cliente.query("select pg_advisory_xact_lock(hashtext($1))", [PREFIXO]);
    const {rows} = await cliente.query("select 1 from dashboard_config where starts_with(chave, $1) limit 1", [PREFIXO + "reserva:"]);
    const antigo = await configuracaoBF(cliente);
    if (rows.length && (antigo.inicio !== config.inicio || antigo.fim !== config.fim || antigo.centro !== config.centro)) {
      throw new ErroBF("Já existem participações. As datas e a regra do avião ficam bloqueadas para preservar os cartões e a ordem de conclusão.", 409);
    }
    await cliente.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb) on conflict (chave) do update set valor = excluded.valor, atualizado_em = now()", [PREFIXO + "config", JSON.stringify(config)]);
    await cliente.query("commit");
  } catch (e) {await cliente.query("rollback"); throw e;} finally {cliente.release();}
  return config;
}

export async function enviarReservaBF(email: string, nome: string, corpo: Record<string, unknown>, ficheiro: File, simulacao = false) {
  verificarSimulacao(email, simulacao);
  if (!(ficheiro instanceof File) || !ficheiro.size || ficheiro.size > 3 * 1024 * 1024) throw new ErroBF("Anexa um print ou PDF com até 3 MB.");
  const bytes = Buffer.from(await ficheiro.arrayBuffer());
  let tipo: string;
  if (bytes.subarray(0, 5).toString() === "%PDF-") tipo = "application/pdf";
  else {
    const formato = await sharp(bytes, {limitInputPixels: 40_000_000}).metadata().then(m => m.format).catch(() => null);
    const tipos: Record<string, string> = {jpeg: "image/jpeg", png: "image/png", webp: "image/webp"};
    const detetado = tipos[formato ?? ""];
    if (!detetado) throw new ErroBF("Usa um print em PNG, JPG ou WebP, ou um PDF.");
    tipo = detetado;
  }
  const hash = createHash("sha256").update(bytes).digest("hex");
  const cliente = await db().connect();
  try {
    await cliente.query("begin");
    await cliente.query("select pg_advisory_xact_lock(hashtext($1))", [PREFIXO]);
    const config = await configuracaoBF(cliente);
    let reserva: ReturnType<typeof validarReservaBF>;
    try {reserva = validarReservaBF(corpo, config, simulacao ? dataSimulacaoBF(config, hojeBF()) : hojeBF());} catch (e) {throw new ErroBF(e instanceof Error ? e.message : "Reserva inválida.");}
    const {rows} = await cliente.query<{valor: InscricaoBF}>("select valor from dashboard_config where starts_with(chave, $1) and valor->>'email' = $2", [prefixoRegistos(simulacao) + "reserva:", email]);
    const ativas = rows.map(r => r.valor).filter(i => i.estado !== "recusada");
    if (ativas.some(i => i.casa === reserva.casa)) throw new ErroBF("Esta casa já tem uma reserva enviada. Atualiza o cartão.", 409);
    if (ativas.some(i => i.referencia === reserva.referencia || i.hash === hash)) throw new ErroBF("Esta reserva ou este comprovativo já está a preencher outra casa. Cada reserva só pode ser usada uma vez.", 409);
    if (rows.length >= 150) throw new ErroBF("Atingiste o limite de envios deste desafio. Contacta a organização.", 429);
    const inscricao: InscricaoBF = {...reserva, id: randomUUID(), email, nome, estado: "pendente", enviadoEm: new Date().toISOString(),
      ficheiroNome: ficheiro.name.slice(0, 160), ficheiroTipo: tipo, hash, revisoes: [], ...(simulacao ? {simulacao: true} : {})};
    await cliente.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb), ($3, $4::jsonb)",
      [chaveReserva(inscricao.id, simulacao), JSON.stringify(inscricao), chaveFicheiro(inscricao.id, simulacao), JSON.stringify({base64: bytes.toString("base64")})]);
    await cliente.query("commit");
    return inscricao;
  } catch (e) {await cliente.query("rollback"); throw e;} finally {cliente.release();}
}
export async function reverReservaBF(id: unknown, estado: unknown, motivo: unknown, simulacao = false) {
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/.test(id) || !["aprovada", "recusada"].includes(String(estado))) throw new ErroBF("Revisão inválida.");
  if (typeof motivo !== "string" || motivo.length > 1000 || (estado === "recusada" && !motivo.trim())) throw new ErroBF("Indica o motivo da recusa (até 1.000 caracteres).");
  const cliente = await db().connect();
  try {
    await cliente.query("begin");
    await cliente.query("select pg_advisory_xact_lock(hashtext($1))", [PREFIXO]);
    const {rows} = await cliente.query<{valor: InscricaoBF}>("select valor from dashboard_config where chave = $1 for update", [chaveReserva(id, simulacao)]);
    const i = rows[0]?.valor;
    if (!i) throw new ErroBF("Reserva não encontrada.", 404);
    if (i.estado === "recusada" && estado === "aprovada") {
      const {rows: outras} = await cliente.query<{valor: InscricaoBF}>("select valor from dashboard_config where starts_with(chave, $1) and valor->>'email' = $2 and chave <> $3 and valor->>'estado' <> 'recusada'", [prefixoRegistos(simulacao) + "reserva:", i.email, chaveReserva(id, simulacao)]);
      if (outras.some(r => r.valor.casa === i.casa || r.valor.referencia === i.referencia || r.valor.hash === i.hash)) throw new ErroBF("Já existe outra participação a usar esta casa ou reserva. Revê-a primeiro.", 409);
    }
    const em = new Date().toISOString();
    const novo: InscricaoBF = {...i, estado: estado as "aprovada" | "recusada", motivo: motivo.trim(), revistoEm: em,
      revisoes: [...i.revisoes, {estado: estado as "aprovada" | "recusada", em, motivo: motivo.trim()}]};
    await cliente.query("update dashboard_config set valor = $2::jsonb, atualizado_em = now() where chave = $1", [chaveReserva(id, simulacao), JSON.stringify(novo)]);
    await cliente.query("commit");
  } catch (e) {await cliente.query("rollback"); throw e;} finally {cliente.release();}
}
export async function comprovativoBF(id: string, email?: string, simulacao = false) {
  verificarSimulacao(email, simulacao);
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new ErroBF("Comprovativo não encontrado.", 404);
  const {rows} = await db().query<{valor: InscricaoBF; base64: string}>(
    "select r.valor, f.valor->>'base64' as base64 from dashboard_config r join dashboard_config f on f.chave = $2 where r.chave = $1 and ($3::text is null or r.valor->>'email' = $3)",
    [chaveReserva(id, simulacao), chaveFicheiro(id, simulacao), email ?? null]);
  const r = rows[0];
  if (!r) throw new ErroBF("Comprovativo não encontrado.", 404);
  return new Response(new Uint8Array(Buffer.from(r.base64, "base64")), {headers: {"Content-Type": r.valor.ficheiroTipo,
    "Content-Disposition": `${r.valor.ficheiroTipo === "application/pdf" ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(r.valor.ficheiroNome)}`,
    "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox"}});
}
// ---------- variante por equipa de um líder ----------
const chaveFaturacaoEquipa = (liderEmail: string) => PREFIXO + "faturacao:" + liderEmail;

/** Todas as reservas de quem pertence à equipa (lista de emails) de um líder. */
export async function listarReservasEquipaBF(emailsEquipa: string[]): Promise<InscricaoBF[]> {
  return listarReservasBF(emailsEquipa, false);
}

export async function faturacaoEquipaBF(liderEmail: string): Promise<FaturacaoBF | null> {
  const {rows} = await db().query<{valor: FaturacaoBF}>("select valor from dashboard_config where chave = $1", [chaveFaturacaoEquipa(liderEmail)]);
  const faturacao = rows[0]?.valor;
  if (!faturacao) return null;
  const config = await configuracaoBF();
  const periodo = periodoBF(config, hojeBF());
  const corresponde = faturacao.periodo === config.periodoFaturacao && faturacao.inicio === periodo.inicio
    && faturacao.fim <= config.fim && faturacao.fim >= periodo.inicio;
  return corresponde ? faturacao : null;
}

export async function guardarFaturacaoEquipaBF(liderEmail: string, valor: number): Promise<FaturacaoBF> {
  if (typeof valor !== "number" || !Number.isFinite(valor) || valor < 0) throw new ErroBF("A faturação da equipa não é válida.");
  const config = await configuracaoBF();
  const {inicio, fim} = periodoBF(config, hojeBF());
  const faturacao: FaturacaoBF = {valor: Math.round(valor * 100) / 100, atualizadoEm: new Date().toISOString(), inicio, fim, periodo: config.periodoFaturacao};
  await db().query(`insert into dashboard_config (chave, valor) values ($1, $2::jsonb)
    on conflict (chave) do update set valor = excluded.valor, atualizado_em = now()`, [chaveFaturacaoEquipa(liderEmail), JSON.stringify(faturacao)]);
  return faturacao;
}

/** A função `reverReservaBF` não verifica posse nenhuma — confirma aqui que a reserva é de alguém da equipa antes de a chamar. */
export async function reverReservaEquipaBF(emailsEquipa: string[], id: unknown, estado: unknown, motivo: unknown): Promise<void> {
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/.test(id)) throw new ErroBF("Revisão inválida.");
  const {rows} = await db().query<{valor: InscricaoBF}>("select valor from dashboard_config where chave = $1", [chaveReserva(id, false)]);
  if (!rows[0] || !emailsEquipa.includes(rows[0].valor.email)) throw new ErroBF("Esta reserva não pertence à tua equipa.", 403);
  await reverReservaBF(id, estado, motivo, false);
}

export async function comprovativoEquipaBF(emailsEquipa: string[], id: string): Promise<Response> {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new ErroBF("Comprovativo não encontrado.", 404);
  const {rows} = await db().query<{valor: InscricaoBF}>("select valor from dashboard_config where chave = $1", [chaveReserva(id, false)]);
  if (!rows[0] || !emailsEquipa.includes(rows[0].valor.email)) throw new ErroBF("Comprovativo não encontrado.", 404);
  return comprovativoBF(id, undefined, false);
}

/** Limpa exclusivamente os ficheiros e as marcas de demonstração desta campanha. */
export async function limparSimulacaoBF() {
  const cliente = await db().connect();
  try {
    await cliente.query("begin");
    await cliente.query("select pg_advisory_xact_lock(hashtext($1))", [PREFIXO]);
    await cliente.query("delete from dashboard_config where starts_with(chave, $1)", [prefixoRegistos(true)]);
    await cliente.query("commit");
  } catch (e) {await cliente.query("rollback"); throw e;} finally {cliente.release();}
}
