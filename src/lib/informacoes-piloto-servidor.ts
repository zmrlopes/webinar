import { createHash } from "node:crypto";
import { db } from "./db";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "./demo";
import { dashboard2027ParaTodos, temDashboard2027 } from "./dashboard-tp-2027";
import { conclusoesDaConta, sincronizarConclusaoOnboarding, type ConclusaoOnboarding } from "./onboarding-conclusao";
import { autorizarCorePiloto } from "./core-rank-acompanhamento-servidor";
import { ErroPercursoCore } from "./core-rank-acompanhamento";
import { obterAcoesPendentes } from "./acoes-obrigatorias-servidor";
import { obterAvisosConsultor } from "./avisos-consultor";
import { fontesPublicasPiloto, fonteCorePiloto, fonteOrientacoesOnboarding, fonteRespostasInformacoes, type FonteInformacoesPiloto } from "./informacoes-piloto-fontes";
import { eventoTerminou } from "./sondagens-eventos";
import type { AvisoInformacaoPiloto, DadosInformacoesPiloto, InformacaoPiloto } from "./informacoes-piloto";
import { fonteAlertasIntegracao } from "./integracao-tp-alertas";

export class ErroInformacoes extends Error { constructor(mensagem: string, public status = 400) { super(mensagem); } }
export const CHAVE_LANCAMENTO_NOTIFICACOES = "notificacoes:equipa:lancamento:v1";
const hash = (v: unknown) => createHash("sha256").update(JSON.stringify(v)).digest("hex");
export interface EstadoFontePiloto { itens: InformacaoPiloto[] }
/** O piloto começa com uma referência silenciosa. O histórico anterior fica nas chaves antigas. */
export function planearAvisosFonte(anterior: EstadoFontePiloto | undefined, fonte: FonteInformacoesPiloto, em: string, inicialSilencioso = false): AvisoInformacaoPiloto[] {
  if (!anterior && inicialSilencioso) return [];
  const anteriores = new Map(anterior?.itens.map(i => [i.id, i.revisao]));
  const novos = [...new Map(fonte.itens.map(i => [i.id, i])).values()].filter(i => i.visivel !== false && anteriores.get(i.id) !== i.revisao);
  const criar = (i: InformacaoPiloto | null): AvisoInformacaoPiloto => ({
    id: hash([fonte.id, i?.id ?? "resumo", i?.revisao ?? "primeira-visita", em, i ? anteriores.get(i.id) : null]), fonte: fonte.id, itemId: i?.id ?? null,
    titulo: i?.titulo ?? fonte.titulo, descricao: i?.descricao ?? `${fonte.itens.length} conteúdos disponíveis. Abre para consultar.`, destino: i?.destino ?? fonte.destino, em, lidoEm: null,
    ...(i ? { revisao: i.revisao, resposta: i.resposta, ...(i.popup !== undefined ? { popup: i.popup } : {}) } : {}),
  });
  if (!anterior && !fonte.imediata) return fonte.itens.some(i => i.visivel !== false) ? [criar(null)] : [];
  const avisos = novos.map(criar);
  if (fonte.id === "calendario") {
    const atuais = new Set(fonte.itens.map(i => i.id));
    for (const antigo of anterior?.itens ?? []) if (antigo.visivel !== false && !atuais.has(antigo.id) && antigo.expiraEm && Date.parse(antigo.expiraEm) > Date.parse(em)) avisos.push({
      id: hash([fonte.id, antigo.id, antigo.revisao, "retirada"]), fonte: fonte.id, itemId: null,
      titulo: "Atividade retirada do calendário", descricao: `${antigo.titulo} deixou de estar disponível para a tua conta. Consulta o calendário atualizado.`, destino: fonte.destino, em, lidoEm: null,
      popup: false,
    });
  }
  return avisos;
}
interface ContextoFontes { acessoCore: boolean; direto: boolean; onboardingConcluido: boolean }
export async function carregarFontesInformacoes(email: string, contexto: ContextoFontes) {
  const fontes: FonteInformacoesPiloto[] = [], falhas: string[] = [];
  const publicas = await fontesPublicasPiloto(email); fontes.push(...publicas.fontes); falhas.push(...publicas.falhas);
  try { fontes.push(await fonteAlertasIntegracao(email)); } catch {
    falhas.push("integracao-tp");
    // Sem confirmação da hierarquia, não recuperar descrições privadas de uma fonte anterior.
    fontes.push({ id: "integracao-tp", titulo: "Acompanhamento da integração", destino: { tipo: "seccao", seccao: "mentor-checklist" }, itens: [] });
  }
  if (contexto.acessoCore || dashboard2027ParaTodos()) fontes.push(await fonteCorePiloto(email));
  if ((temDashboard2027(email) && !contexto.onboardingConcluido) || contexto.direto) fontes.push(await fonteOrientacoesOnboarding(email));
  let pendentes = 0;
  if (temDashboard2027(email)) {
    try { pendentes = (await obterAcoesPendentes(email)).length; } catch { falhas.push("acoes-obrigatorias"); }
  }
  try { fontes.push(fonteRespostasInformacoes((await obterAvisosConsultor(email)).filter(a => !a.eventoFim || !eventoTerminou(a.eventoFim, new Date())))); }
  catch { falhas.push("questionarios-sondagens"); }
  return { fontes, falhas, pendentes };
}
export async function consultarInformacoesPiloto(email: string, lidoId?: unknown, carregar = carregarFontesInformacoes, respostaQuestionario?: { id: unknown; slug: string }): Promise<DadosInformacoesPiloto> {
  if (respostaQuestionario && (email !== demo || typeof respostaQuestionario.id !== "string" || !/^[a-f0-9]{64}$/.test(respostaQuestionario.id))) throw new ErroInformacoes("Notificação inválida.");
  if (lidoId !== undefined && (typeof lidoId !== "string" || !/^[a-f0-9]{64}$/.test(lidoId))) throw new ErroInformacoes("Notificação inválida.");
  const { rows } = await db().query<{ nome: string }>("select nome from equipa_afiliados where email = $1", [email]);
  if (!rows[0]) throw new ErroInformacoes("Conta não encontrada na equipa.", 403);
  const publicado = email === demo || !!(await db().query("select valor from dashboard_config where chave = $1", [CHAVE_LANCAMENTO_NOTIFICACOES])).rows[0];
  let acessoCore = false;
  // Aberto a todos, cada conta recebe só o seu acompanhamento; a liderança consulta a equipa nas próprias páginas.
  const aberto = dashboard2027ParaTodos();
  if (!aberto) try { await autorizarCorePiloto({ email }); acessoCore = true; } catch (e) { if (!(e instanceof ErroPercursoCore) || e.status !== 403) throw e; }
  const { rows: tp } = await db().query<{ nome: string; upline_email: string | null }>("select nome, upline_email from equipa_afiliados where email = $1", [demo]);
  const direto = !aberto && tp[0]?.upline_email === email && email !== demo;
  const conclusoes = aberto ? await conclusoesDaConta(email) : [];
  const conclusao = aberto ? conclusoes.find(c => c.email === email)?.valor ?? null : email === demo || direto ? await sincronizarConclusaoOnboarding() : null;
  const { fontes, falhas, pendentes } = await carregar(email, { acessoCore, direto, onboardingConcluido: !!conclusao });
  const itemConclusao = (id: string, c: ConclusaoOnboarding, doUpline: boolean): InformacaoPiloto => ({ id, titulo: doUpline ? `${c.nome} concluiu o Onboarding` : "Concluíste o Onboarding",
    descricao: "Foi atingida a meta de 15.000 € de faturação própria importada do MyOffice. O histórico do acompanhamento foi preservado.",
    revisao: c.em, destino: { tipo: "seccao", seccao: doUpline ? "mentor-checklist" : "inicio" } });
  const concluidos = aberto ? conclusoes.map(c => itemConclusao(c.email === email ? "conclusao" : `conclusao:${c.email}`, c.valor, c.email !== email))
    : conclusao && (direto || email === demo) ? [itemConclusao("conclusao", conclusao, direto)] : [];
  if (aberto || concluidos.length) fontes.push({ id: "conclusao-onboarding", titulo: "Onboarding concluído", imediata: true, destino: { tipo: "seccao", seccao: direto ? "mentor-checklist" : "inicio" }, itens: concluidos });
  const prefixo = `dashboard2027:sino:${email}:v2:`, q = await db().connect();
  try {
    await q.query("begin isolation level repeatable read"); await q.query("select pg_advisory_xact_lock(hashtext($1))", [prefixo]);
    if (!(await q.query("select email from equipa_afiliados where email = $1 for share", [email])).rows.length) throw new ErroInformacoes("Conta não encontrada na equipa.", 403);
    // Verifica novamente a hierarquia, também antes de devolver avisos já guardados de outra visita.
    if (acessoCore) {
      try { await autorizarCorePiloto({ email }, q, true); }
      catch (e) { if (!(e instanceof ErroPercursoCore) || e.status !== 403) throw e; acessoCore = false; const indice = fontes.findIndex(f => f.id === "core"); if (indice >= 0) fontes.splice(indice, 1); }
    }
    if (direto) {
      const atual = await q.query("select email from equipa_afiliados where email = $1 and upline_email = $2 for share", [demo, email]);
      if (!atual.rows.length) for (let i = fontes.length - 1; i >= 0; i--) if (["onboarding", "conclusao-onboarding"].includes(fontes[i]!.id)) fontes.splice(i, 1);
    }
    const indiceIntegracao = fontes.findIndex(f => f.id === "integracao-tp");
    if (indiceIntegracao >= 0 && fontes[indiceIntegracao]!.itens.length) fontes[indiceIntegracao] = await fonteAlertasIntegracao(email, q, true);
    const estados = await q.query<{ chave: string; valor: EstadoFontePiloto }>("select chave, valor from dashboard_config where starts_with(chave, $1)", [prefixo + "fonte:"]);
    const porFonte = new Map(estados.rows.map(r => [r.chave.slice((prefixo + "fonte:").length), r.valor]));
    const em = new Date().toISOString();
    // A primeira visita à nova versão não transforma o que a equipa ainda não via em dezenas de pop-ups.
    const chaveAbertura = prefixo + "abertura-2027", primeiraVisita = aberto && email !== demo && !(await q.query("select valor from dashboard_config where chave = $1", [chaveAbertura])).rows.length;
    if (primeiraVisita) await q.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb) on conflict (chave) do nothing", [chaveAbertura, JSON.stringify({ em })]);
    const existentes = await q.query<{ valor: AvisoInformacaoPiloto }>("select valor from dashboard_config where starts_with(chave, $1) order by valor->>'em' desc, chave desc", [prefixo + "aviso:"]);
    let ordem = existentes.rows.reduce((maior, r) => Math.max(maior, r.valor.ordem ?? 0), 0);
    for (const fonte of fontes) {
      const conhecidos = new Set(porFonte.get(fonte.id)?.itens.map(i => i.id));
      // Uma formação criada entretanto continua a ser novidade; o calendário da Sara e o Zoom próprio já lá estavam.
      const novidade = (a: AvisoInformacaoPiloto) => !primeiraVisita || (fonte.id !== "conclusao-onboarding" && (fonte.id !== "calendario" || (!!a.itemId?.startsWith("sessao-") && a.popup === undefined && !conhecidos.has(a.itemId))));
      for (const aviso of (publicado ? planearAvisosFonte(porFonte.get(fonte.id), fonte, em, !fonte.imediata).filter(novidade) : []).reverse()) await q.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb) on conflict (chave) do nothing", [prefixo + "aviso:" + aviso.id, JSON.stringify({ ...aviso, ordem: ++ordem })]);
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
      if (a.visivel === false) return [];
      // Falhas públicas preservam o último aviso, com ligação para a secção e indicação de leitura incompleta.
      if (!f) {
        const anterior = porFonte.get(a.fonte)?.itens.find(i => i.id === a.itemId);
        if (anterior?.visivel === false) return [];
        return falhas.includes(a.fonte) ? [{ ...a, destino: { tipo: "seccao" as const, seccao: "inicio" as const },
          ...(anterior?.popup === false || (a.fonte === "calendario" && !a.itemId) ? { popup: false } : {}) }] : [];
      }
      const atual = a.itemId ? f.itens.find(i => i.id === a.itemId) : null;
      if (atual?.visivel === false) return [];
      if (a.itemId && !atual) return [];
      if (atual && a.revisao && a.revisao !== atual.revisao) return [];
      return [{ ...a, destino: atual?.destino ?? f.destino, resposta: atual?.resposta ?? a.resposta,
        // Inclui os avisos antigos criados ao substituir previsões do calendário.
        ...(a.fonte === "calendario" && !a.itemId ? { popup: false } : atual?.popup !== undefined ? { popup: atual.popup } : {}) }];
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
    return { ativo: publicado, onboardingConcluido: temDashboard2027(email) && !!conclusao, acessoCore,
      avisos: avisos.sort((a, b) => Number(!!a.lidoEm) - Number(!!b.lidoEm) || b.em.localeCompare(a.em) || (b.ordem ?? 0) - (a.ordem ?? 0)), naoLidos: avisos.filter(a => !a.lidoEm).length, pendentes, fontesIndisponiveis: falhas };
  } catch (e) { await q.query("rollback").catch(() => {}); throw e; } finally { q.release(); }
}
