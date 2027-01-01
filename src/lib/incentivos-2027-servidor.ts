import { db } from "./db";
import { dataLisboa } from "./core-rank";
import { META_TPS_PERCURSO_CORE, META_VENDAS_PERCURSO_CORE } from "./core-rank-acompanhamento";
import { eventosPercursoCore, tpsComCore } from "./core-rank-acompanhamento-servidor";
import { lerConfig } from "./dashboard-negocio";
import type { Periodo } from "./dashboard-sincronizar";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "./demo";
import { ANO_INCENTIVOS, CHAVE_DEFINICOES_INCENTIVOS, CHAVE_PROGRESSO_INCENTIVOS, entradasExemplo, fimJanela, HOJE_EXEMPLO, INCENTIVOS_2027_PUBLICADOS, juntarRecolha, metaArranque, montarIncentivos,
  periodosCampanhas, progressoVazio, veIncentivos2027, type DefinicaoIncentivo, type EntradasTP, type ProgressoIncentivos, type VistaIncentivos } from "./incentivos-2027";

export class ErroIncentivos extends Error { constructor(mensagem: string, public status: number) { super(mensagem); } }
/** Cada janela de 30 dias lê a equipa toda; as restantes ficam para a atualização seguinte. */
const MAXIMO_JANELAS = 6;

const definicoes = async () => await lerConfig<DefinicaoIncentivo[]>(CHAVE_DEFINICOES_INCENTIVOS) ?? [];
const progressoAtual = async () => await lerConfig<ProgressoIncentivos>(CHAVE_PROGRESSO_INCENTIVOS) ?? progressoVazio();

async function coresDe(tp: string, progresso: ProgressoIncentivos, registos: string[], hoje: string) {
  const eventos = await eventosPercursoCore(db(), tp);
  return eventos.filter(e => e.pedido.acao === "iniciar").flatMap(inicio => {
    const dia = dataLisboa(new Date(inicio.em)); if (!dia.startsWith(ANO_INCENTIVOS)) return [];
    const cumpre = (r: { vendas: number; novosTPs: number | null }) => r.vendas >= META_VENDAS_PERCURSO_CORE && (r.novosTPs ?? 0) >= META_TPS_PERCURSO_CORE;
    const resultados = eventos.flatMap(e => e.percursoId === inicio.id && e.pedido.acao === "resultados" ? [e.pedido.resultados] : []);
    const completo = resultados.some(cumpre), fim = fimJanela(dia), janela = progresso.janelas[dia];
    const em30Dias = resultados.some(r => r.fim <= fim && cumpre(r)) ? true
      : janela ? cumpre({ vendas: janela[tp] ?? 0, novosTPs: registos.filter(r => r >= dia && r <= fim).length })
        : completo && hoje > fim ? null : false;
    return [{ dia, completo, em30Dias }];
  });
}

/** O que falta pedir ao MyOffice: campanhas a decorrer e janelas de 30 dias por confirmar. */
export async function periodosIncentivos(hoje: string): Promise<Periodo[]> {
  const defs = await definicoes(); if (!defs.length) return [];
  const progresso = await progressoAtual(), periodos = periodosCampanhas(defs, progresso, hoje), meta = metaArranque(defs);
  if (meta === null) return periodos;
  const { rows } = await db().query<{ registo: string }>(`select distinct to_char(data_registo, 'YYYY-MM-DD') as registo from equipa_afiliados
    where data_registo >= $1::date and vendas >= $2 and estado is distinct from 'CANCELED' and not (email = any($3::text[])) and ($4::boolean or upline_email = $5) order by 1`, [`${ANO_INCENTIVOS}-01-01`, meta, progresso.rapidos, INCENTIVOS_2027_PUBLICADOS, demo]);
  const inicios = new Set(rows.map(r => r.registo).filter(r => r.startsWith(ANO_INCENTIVOS) && hoje > fimJanela(r)));
  for (const tp of await tpsComCore(db())) if (veIncentivos2027(tp)) for (const c of await coresDe(tp, progresso, [], hoje)) if (c.em30Dias === null) inicios.add(c.dia);
  for (const inicio of [...inicios].filter(i => !progresso.janelas[i]).sort().slice(0, MAXIMO_JANELAS)) periodos.push({ chave: `incentivo-30d-${inicio}`, inicio, fim: fimJanela(inicio) });
  return periodos;
}

export async function atualizarIncentivos(bruto: Record<string, { corpo: unknown; recebidoEm?: string }>, gravar: boolean, hoje: string): Promise<string[]> {
  const defs = await definicoes(); if (!defs.length) return [];
  const { progresso, avisos } = juntarRecolha(bruto, await progressoAtual(), defs, hoje, new Date().toISOString());
  if (gravar) await db().query(`insert into dashboard_config (chave, valor, atualizado_em) values ($1, $2::jsonb, now())
    on conflict (chave) do update set valor = excluded.valor, atualizado_em = now()`, [CHAVE_PROGRESSO_INCENTIVOS, JSON.stringify(progresso)]);
  return avisos;
}

async function entradasDe(email: string, progresso: ProgressoIncentivos, hoje: string): Promise<EntradasTP> {
  const { rows } = await db().query<{ email: string; registo: string; vendas: string | null; trouxe: boolean }>(`select n.email, to_char(n.data_registo, 'YYYY-MM-DD') as registo, n.vendas,
      exists(select 1 from equipa_afiliados f where f.upline_email = n.email and f.email <> n.email and f.data_registo >= n.data_registo) as trouxe
    from equipa_afiliados n where n.upline_email = $1 and n.email <> $1 and n.data_registo between $2::date and $3::date and n.estado is distinct from 'CANCELED'`, [email, `${ANO_INCENTIVOS}-01-01`, `${ANO_INCENTIVOS}-12-31`]);
  const defs = await definicoes(), meta = metaArranque(defs) ?? Infinity;
  const novos = rows.map(n => {
    const vendas = Number(n.vendas ?? 0), janela = progresso.janelas[n.registo];
    return { registo: n.registo, vendas, trouxe: n.trouxe, rapido: progresso.rapidos.includes(n.email) ? true : janela ? (janela[n.email] ?? 0) >= meta : hoje > fimJanela(n.registo) && vendas >= meta ? null : false };
  });
  return { atualizadoEm: progresso.atualizadoEm, ate: progresso.ano?.ate ?? null, vendasAno: progresso.ano ? progresso.ano.valores[email] ?? 0 : null, novos,
    campanhas: Object.fromEntries(Object.entries(progresso.campanhas).map(([id, c]) => [id, { ate: c.ate, valor: c.valores[email] ?? 0 }])),
    meses: Object.fromEntries(Object.entries(progresso.meses).map(([mes, emails]) => [mes, emails.includes(email)])),
    cores: await coresDe(email, progresso, novos.map(n => n.registo), hoje) };
}

/** Só o próprio progresso. O exemplo é exclusivo da conta de teste e não lê nem grava dados. */
export async function consultarIncentivos(email: string, exemplo = false): Promise<VistaIncentivos> {
  if (!veIncentivos2027(email)) throw new ErroIncentivos("Os novos incentivos ainda não estão disponíveis.", 403);
  const { rows } = await db().query("select 1 from equipa_afiliados where email = $1", [email]);
  if (!rows.length) throw new ErroIncentivos("Conta não encontrada na equipa.", 403);
  if (exemplo && email !== demo) throw new ErroIncentivos("Exemplo reservado à conta de teste.", 403);
  const defs = await definicoes(), hoje = exemplo ? HOJE_EXEMPLO : dataLisboa();
  const entradas = exemplo ? entradasExemplo(defs) : await entradasDe(email, await progressoAtual(), hoje);
  return { hoje, atualizadoEm: entradas.atualizadoEm, exemplo, podeVerExemplo: email === demo, incentivos: montarIncentivos(defs, entradas, hoje) };
}
