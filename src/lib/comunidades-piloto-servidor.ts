import { db } from "./db";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "./demo";
import { GRUPOS_PILOTO, ErroComunidades, validarLinkComunidade, type DadosComunidades } from "./comunidades-piloto";
import { sincronizarConclusaoOnboarding } from "./onboarding-conclusao";
import { podeVerAreaEquipa } from "./lideres-equipa";

const CHAVE = "dashboard2027:comunidades:config";
export async function lerComunidadesAdmin(): Promise<DadosComunidades> {
  const { rows } = await db().query<{ valor: DadosComunidades }>("select valor from dashboard_config where chave = $1", [CHAVE]);
  return rows[0]?.valor ?? { revisao: 0, atualizadoEm: null, grupos: GRUPOS_PILOTO.map(g => ({ ...g, link: "", atualizadoEm: null, versao: 0 })) };
}
export async function guardarComunidades(valor: unknown): Promise<DadosComunidades> {
  const v = valor as Record<string, unknown> | null;
  if (!v || !Number.isSafeInteger(v.revisao) || Number(v.revisao) < 0 || !Array.isArray(v.grupos) || v.grupos.length !== GRUPOS_PILOTO.length) throw new ErroComunidades("Dados dos grupos inválidos.");
  const recebidos = v.grupos as { id: unknown; link: unknown }[];
  const links = GRUPOS_PILOTO.map(g => {
    const iguais = recebidos.filter(r => r?.id === g.id);
    if (iguais.length !== 1) throw new ErroComunidades("Inclui cada grupo uma única vez.");
    return { id: g.id, link: validarLinkComunidade(iguais[0]!.link) };
  });
  const q = await db().connect();
  try {
    await q.query("begin"); await q.query("select pg_advisory_xact_lock(hashtext($1))", [CHAVE]);
    const { rows } = await q.query<{ valor: DadosComunidades }>("select valor from dashboard_config where chave = $1", [CHAVE]);
    const anterior = rows[0]?.valor;
    if ((anterior?.revisao ?? 0) !== v.revisao) throw new ErroComunidades("Os grupos foram atualizados noutra janela. Atualiza antes de guardar; os teus links mantêm-se no formulário.", 409);
    const em = new Date().toISOString();
    const dados: DadosComunidades = { revisao: Number(v.revisao) + 1, atualizadoEm: em, grupos: GRUPOS_PILOTO.map(g => {
      const atual = anterior?.grupos.find(a => a.id === g.id), link = links.find(l => l.id === g.id)!.link, mudou = link !== (atual?.link ?? "");
      return { ...g, link, atualizadoEm: mudou ? em : atual?.atualizadoEm ?? null, versao: (atual?.versao ?? 0) + (mudou ? 1 : 0) };
    }) };
    await q.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb) on conflict (chave) do update set valor = excluded.valor, atualizado_em = now()", [CHAVE, JSON.stringify(dados)]);
    await q.query("insert into dashboard_config (chave, valor) values ($1, $2::jsonb)", [`${CHAVE}:versao:${dados.revisao}`, JSON.stringify(dados)]);
    await q.query("commit"); return dados;
  } catch (e) { await q.query("rollback").catch(() => {}); throw e; } finally { q.release(); }
}
export async function consultarComunidadesPiloto(email: string): Promise<DadosComunidades> {
  if (email !== demo) throw new ErroComunidades("As novas comunidades estão disponíveis apenas na conta de teste.", 403);
  const membro = await db().query("select email from equipa_afiliados where email = $1", [email]);
  if (!membro.rows[0]) throw new ErroComunidades("Conta não encontrada na equipa.", 403);
  const [dados, concluido, core] = await Promise.all([lerComunidadesAdmin(), sincronizarConclusaoOnboarding(),
    db().query("select chave from dashboard_config where starts_with(chave, $1) and valor->'pedido'->>'acao' = 'iniciar' limit 1", [`dashboard2027:core-rank:${demo}:evento:`])]);
  return { ...dados, grupos: dados.grupos.filter(g => (g.id !== "onboarding" || !concluido) && (g.id !== "core-rank" || core.rows.length > 0) && (g.id !== "leaders" || podeVerAreaEquipa(email))) };
}
