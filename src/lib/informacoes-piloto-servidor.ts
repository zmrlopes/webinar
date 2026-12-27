import { createHash } from "node:crypto";
import { db } from "./db";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "./demo";
import { sincronizarConclusaoOnboarding } from "./onboarding-conclusao";
import { autorizarCorePiloto } from "./core-rank-acompanhamento-servidor";
import { ErroPercursoCore } from "./core-rank-acompanhamento";
import { obterAcoesPendentes } from "./acoes-obrigatorias-servidor";
import { obterAvisosConsultor } from "./avisos-consultor";
import { avisosAtuaisDashboard } from "./dashboard-tp-2027";
import { fontesPublicasPiloto, fonteCorePiloto, fonteOrientacoesOnboarding, type FonteInformacoesPiloto } from "./informacoes-piloto-fontes";
import type { AvisoInformacaoPiloto, DadosInformacoesPiloto, InformacaoPiloto } from "./informacoes-piloto";

export class ErroInformacoes extends Error { constructor(mensagem: string, public status = 400) { super(mensagem); } }
const hash = (v: unknown) => createHash("sha256").update(JSON.stringify(v)).digest("hex");
export interface EstadoFontePiloto { itens: InformacaoPiloto[] }
/** O piloto começa com uma referência silenciosa. O histórico anterior fica nas chaves antigas. */
export function planearAvisosFonte(anterior: EstadoFontePiloto | undefined, fonte: FonteInformacoesPiloto, em: string, inicialSilencioso = false): AvisoInformacaoPiloto[] {
  if (!anterior && inicialSilencioso) return [];
  const anteriores = new Map(anterior?.itens.map(i => [i.id, i.revisao]));
  const novos = [...new Map(fonte.itens.map(i => [i.id, i])).values()].filter(i => anteriores.get(i.id) !== i.revisao);
  const criar = (i: InformacaoPiloto | null): AvisoInformacaoPiloto => ({
    id: hash([fonte.id, i?.id ?? "resumo", i?.revisao ?? "primeira-visita", em, i ? anteriores.get(i.id) : null]), fonte: fonte.id, itemId: i?.id ?? null,
    titulo: i?.titulo ?? fonte.titulo, descricao: i?.descricao ?? `${fonte.itens.length} conteúdos disponíveis. Abre para consultar.`, destino: i?.destino ?? fonte.destino, em, lidoEm: null,
    ...(i ? { revisao: i.revisao, resposta: i.resposta } : {}),
  });
  if (!anterior && !fonte.imediata) return fonte.itens.length ? [criar(null)] : [];
  const avisos = novos.map(criar);
  if (fonte.id === "calendario") {
    const atuais = new Set(fonte.itens.map(i => i.id));
    for (const antigo of anterior?.itens ?? []) if (!atuais.has(antigo.id) && antigo.expiraEm && Date.parse(antigo.expiraEm) > Date.parse(em)) avisos.push({
      id: hash([fonte.id, antigo.id, antigo.revisao, "retirada"]), fonte: fonte.id, itemId: null,
      titulo: "Atividade retirada do calendário", descricao: `${antigo.titulo} deixou de estar disponível para a tua conta. Consulta o calendário atualizado.`, destino: fonte.destino, em, lidoEm: null,
    });
  }
  return avisos;
}
interface ContextoFontes { acessoCore: boolean; direto: boolean; onboardingConcluido: boolean }
export async function carregarFontesInformacoes(email: string, contexto: ContextoFontes) {
  const fontes: FonteInformacoesPiloto[] = [], falhas: string[] = [];
  if (email === demo) { const publicas = await fontesPublicasPiloto(); fontes.push(...publicas.fontes); falhas.push(...publicas.falhas); }
  if (contexto.acessoCore) fontes.push(await fonteCorePiloto(email));
  if ((email === demo && !contexto.onboardingConcluido) || contexto.direto) fontes.push(await fonteOrientacoesOnboarding(email));
  let pendentes = 0;
  if (email === demo) {
    const resultados = await Promise.allSettled([obterAcoesPendentes(email), obterAvisosConsultor(email)]);
    const acoes = resultados[0], avisos = resultados[1];
    if (acoes.status === "fulfilled") pendentes += acoes.value.length; else falhas.push("acoes-obrigatorias");
    if (avisos.status === "fulfilled") fontes.push({
      id: "questionarios-sondagens", titulo: "Questionários e sondagens", destino: { tipo: "seccao", seccao: "inicio" },
      itens: avisosAtuaisDashboard(email, avisos.value).map(a => ({ id: a.id, titulo: a.titulo, descricao: a.texto,
        destino: { tipo: "recurso", url: a.href }, revisao: JSON.stringify([a.titulo, a.href, a.eventoFim]),
        resposta: { referencia: a.id, url: a.href } })),
    }); else falhas.push("questionarios-sondagens");
  }
  return { fontes, falhas, pendentes };
}
export async function consultarInformacoesPiloto(email: string, lidoId?: unknown, carregar = carregarFontesInformacoes, respostaQuestionario?: { id: unknown; slug: string }): Promise<DadosInformacoesPiloto> {
  if (respostaQuestionario && (email !== demo || typeof respostaQuestionario.id !== "string" || !/^[a-f0-9]{64}$/.test(respostaQuestionario.id))) throw new ErroInformacoes("Notificação inválida.");
  if (lidoId !== undefined && (typeof lidoId !== "string" || !/^[a-f0-9]{64}$/.test(lidoId))) throw new ErroInformacoes("Notificação inválida.");
  const { rows } = await db().query<{ nome: string }>("select nome from equipa_afiliados where email = $1", [email]);
  if (!rows[0]) throw new ErroInformacoes("Conta não encontrada na equipa.", 403);
  let acessoCore = false;
  try { await autorizarCorePiloto({ email }); acessoCore = true; } catch (e) { if (!(e instanceof ErroPercursoCore) || e.status !== 403) throw e; }
  if (email !== demo && !acessoCore) return { ativo: false, onboardingConcluido: false, acessoCore: false, avisos: [], naoLidos: 0, pendentes: 0, fontesIndisponiveis: [] };
  const { rows: tp } = await db().query<{ nome: string; upline_email: string | null }>("select nome, upline_email from equipa_afiliados where email = $1", [demo]);
  const direto = tp[0]?.upline_email === email && email !== demo;
  const conclusao = email === demo || direto ? await sincronizarConclusaoOnboarding() : null;
  const ativo = email === demo || acessoCore || !!(direto && conclusao);
  if (!ativo) return { ativo: false, onboardingConcluido: false, acessoCore: false, avisos: [], naoLidos: 0, pendentes: 0, fontesIndisponiveis: [] };
  const { fontes, falhas, pendentes } = await carregar(email, { acessoCore, direto, onboardingConcluido: !!conclusao });
  if (conclusao && (direto || email === demo)) fontes.push({ id: "conclusao-onboarding", titulo: "Onboarding concluído", imediata: true,
    destino: { tipo: "seccao", seccao: direto ? "mentor-checklist" : "inicio" }, itens: [{ id: "conclusao", titulo: direto ? `${conclusao.nome} concluiu o Onboarding` : "Concluíste o Onboarding",
      descricao: "Foi atingida a meta de 15.000 € de faturação própria importada do MyOffice. O histórico do acompanhamento foi preservado.",
      revisao: conclusao.em, destino: { tipo: "seccao", seccao: direto ? "mentor-checklist" : "inicio" } }] });
  const prefixo = `dashboard2027:sino:${email}:${email === demo ? "v2:" : ""}`, q = await db().connect();
  try {
    await q.query("begin isolation level repeatable read"); await q.query("select pg_advisory_xact_lock(hashtext($1))", [prefixo]);
    if (!(await q.query("select email from equipa_afiliados where email = $1 for share", [email])).rows.length) throw new ErroInformacoes("Conta não encontrada na equipa.", 403);
    // Verifica novamente a hierarquia, também antes de devolver avisos já guardados de outra visita.
    if (acessoCore) {
      try { await autorizarCorePiloto({ email }, q, true); }
      catch (e) { if (!(e instanceof ErroPercursoCore) || e.status !== 403) throw e; acessoCore = false; fontes.splice(fontes.findIndex(f => f.id === "core"), 1); }
    }
    if (direto) {
      const atual = await q.query("select email from equipa_afiliados where email = $1 and upline_email = $2 for share", [demo, email]);
      if (!atual.rows.length) for (let i = fontes.length - 1; i >= 0; i--) if (["onboarding", "conclusao-onboarding"].includes(fontes[i]!.id)) fontes.splice(i, 1);
    }
    const estados = await q.query<{ chave: string; valor: EstadoFontePiloto }>("select chave, valor from dashboard_config where starts_with(chave, $1)", [prefixo + "fonte:"]);
    const porFonte = new Map(estados.rows.map(r => [r.chave.slice((prefixo + "fonte:").length), r.valor]));
    const em = new Date().toISOString();
    const existentes = await q.query<{ valor: AvisoInformacaoPiloto }>("select valor from dashboard_config where starts_with(chave, $1) order by valor->>'em' desc, chave desc", [prefixo + "aviso:"]);
    let ordem = existentes.rows.reduce((maior, r) => Math.max(maior, r.valor.ordem ?? 0), 0);
    for (const fonte of fontes) {
      for (const aviso of planearAvisosFonte(porFonte.get(fonte.id), fonte, em, email === demo).reverse()) await q.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb) on conflict (chave) do nothing", [prefixo + "aviso:" + aviso.id, JSON.stringify({ ...aviso, ordem: ++ordem })]);
      await q.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb) on conflict (chave) do update set valor = excluded.valor, atualizado_em = now()", [prefixo + "fonte:" + fonte.id, JSON.stringify({ itens: fonte.itens })]);
    }
    const registos = await q.query<{ valor: AvisoInformacaoPiloto }>("select valor from dashboard_config where starts_with(chave, $1) order by valor->>'em' desc, chave desc", [prefixo + "aviso:"]);
    const fonteAtual = new Map(fontes.map(f => [f.id, f]));
    const vistos = new Set<string>();
    const avisos = registos.rows.sort((a, b) => b.valor.em.localeCompare(a.valor.em) || (b.valor.ordem ?? 0) - (a.valor.ordem ?? 0)).flatMap<AvisoInformacaoPiloto>(({ valor: a }) => {
      const f = fonteAtual.get(a.fonte);
      const identidade = a.itemId ? `${a.fonte}:${a.itemId}` : a.id;
      if (vistos.has(identidade)) return [];
      vistos.add(identidade);
      // Falhas públicas preservam o último aviso, com ligação para a secção e indicação de leitura incompleta.
      if (!f) return email === demo && falhas.includes(a.fonte) ? [{ ...a, destino: { tipo: "seccao" as const, seccao: "inicio" as const } }] : [];
      const atual = a.itemId ? f.itens.find(i => i.id === a.itemId) : null;
      if (a.itemId && !atual) return [];
      if (atual && a.revisao && a.revisao !== atual.revisao) return [];
      return [{ ...a, destino: atual?.destino ?? f.destino, resposta: atual?.resposta ?? a.resposta }];
    });
    const concluirId = respostaQuestionario?.id ?? lidoId;
    if (concluirId !== undefined) {
      const aviso = avisos.find(a => a.id === concluirId);
      if (!aviso) throw new ErroInformacoes("Esta informação já não está disponível.", 404);
      if (falhas.includes(aviso.fonte)) throw new ErroInformacoes("Não foi possível verificar esta informação. Tenta novamente.", 503);
      if (respostaQuestionario) {
        if (aviso.fonte !== "questionarios-sondagens" || aviso.resposta?.referencia !== respostaQuestionario.slug || aviso.resposta.url !== `/consultor/questionario/${respostaQuestionario.slug}`) throw new ErroInformacoes("O questionário não corresponde à notificação.", 409);
      } else if (aviso.resposta) throw new ErroInformacoes("Responde primeiro ao questionário ou à sondagem.", 409);
      if (!aviso.lidoEm) {
        aviso.lidoEm = em;
        await q.query("update dashboard_config set valor = $2::jsonb, atualizado_em = now() where chave = $1", [prefixo + "aviso:" + aviso.id, JSON.stringify(aviso)]);
      }
    }
    await q.query("commit");
    return { ativo: email === demo || acessoCore || fontes.some(f => f.id === "conclusao-onboarding"), onboardingConcluido: email === demo && !!conclusao, acessoCore,
      avisos: avisos.sort((a, b) => Number(!!a.lidoEm) - Number(!!b.lidoEm) || b.em.localeCompare(a.em) || (b.ordem ?? 0) - (a.ordem ?? 0)), naoLidos: avisos.filter(a => !a.lidoEm).length, pendentes, fontesIndisponiveis: falhas };
  } catch (e) { await q.query("rollback").catch(() => {}); throw e; } finally { q.release(); }
}
