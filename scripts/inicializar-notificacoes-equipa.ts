/** Referência do lançamento: só configuração privada, sem avisos, leituras ou envios. */
import "./_env";
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { neon, neonConfig } from "@neondatabase/serverless";
import { db, fecharDb } from "../src/lib/db";
import { EMAIL_PAINEL_DEMONSTRACAO as demo } from "../src/lib/demo";
import { fontesPublicasPiloto, fonteRespostasInformacoes, informacaoCalendario } from "../src/lib/informacoes-piloto-fontes";
import { acontecimentosSessoes, type SessaoCalendario } from "../src/lib/calendario-consultor-servidor";
import { questionariosPendentes } from "../src/lib/questionarios";
import { avisoSondagemBeARock, avisoSondagemCruzeiro, avisoSondagemMindsetFevereiro } from "../src/lib/sondagens-eventos";
import type { AvisoInicio } from "../src/lib/consultor-nova-area";
import type { InformacaoPiloto } from "../src/lib/informacoes-piloto";
interface Plano { em: string; contas: number; comuns: { id: string; itens: InformacaoPiloto[] }[]; globais: InformacaoPiloto[]; porDestinatario: { emails: string[] | null; item: InformacaoPiloto }[] }

const chave = "notificacoes:equipa:lancamento:v1", sql = neon(process.env.DATABASE_URL!), pool = db(), original = pool.query;
// As escritas abaixo só inserem chaves novas e podem repetir o mesmo pedido sem redefinir referências.
neonConfig.fetchFunction = async (url: Parameters<typeof fetch>[0], opcoes?: Parameters<typeof fetch>[1]) => {
  for (let tentativa = 1; ; tentativa++) {
    try {
      const r = await fetch(url, { ...opcoes, signal: AbortSignal.timeout(60_000) });
      const bytes = await r.arrayBuffer();
      const headers = new Headers(r.headers); headers.delete("Content-Encoding"); headers.delete("Content-Length");
      return new Response(bytes, { status: r.status, headers });
    }
    catch (erro) { if (tentativa >= 3) throw erro; console.log(`A repetir a ligação de preparação (${tentativa}/3).`); }
  }
};
// Transporte HTTP apenas deste script; src/lib/db.ts e a ligação de produção não mudam.
pool.query = (async (texto: string, args: unknown[] = []) => { const rows = await sql.query(texto, args); return { rows, rowCount: rows.length }; }) as typeof pool.query;
try {
  const existente = await sql.query("select valor from dashboard_config where chave = $1", [chave]);
  if (existente.length) {
    const estado = await sql.query(`select
      (select count(*) from equipa_afiliados where email <> $1) as contas,
      (select count(*) from equipa_afiliados e where e.email <> $1 and exists (
        select 1 from unnest($3::text[]) f where not exists (
          select 1 from dashboard_config d where d.chave = 'dashboard2027:sino:' || e.email || ':v2:fonte:' || f
        )
      )) as contas_sem_referencia,
      (select count(*) from dashboard_config where starts_with(chave,'dashboard2027:sino:')
        and chave like '%:v2:aviso:%' and not starts_with(chave,$2)) as avisos_fora_piloto`,
    [demo, `dashboard2027:sino:${demo}:v2:aviso:`, ["comunicados", "documentos", "academia", "operadores", "frase", "noticia", "questionarios-sondagens", "calendario", "conclusao-onboarding"]]);
    console.log(JSON.stringify({ referenciaExistente: true, nadaRedefinido: true, ...estado[0] }));
  }
  else {
    const indicePlano = process.argv.indexOf("--usar-plano");
    let plano: Plano;
    if (indicePlano >= 0) {
      plano = JSON.parse(await readFile(process.argv[indicePlano + 1]!, "utf8"));
      assert(Number.isFinite(Date.parse(plano.em)) && Date.now() - Date.parse(plano.em) < 600_000, "O plano deve ter menos de dez minutos.");
      assert.deepEqual(plano.comuns.map(f => f.id).sort(), ["comunicados", "documentos", "academia", "operadores", "frase", "noticia", "questionarios-sondagens"].sort());
    } else {
      const contaNeutra = "referencia-notificacoes@invalid.example";
      // Reutiliza a notícia publicada/cacheada no Next, sem tentar criar um cache Next neste processo CLI.
      const rNoticia = await neonConfig.fetchFunction!("https://webinar.viajareviver.net/api/consultor/nova-area/noticia-turismo", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: demo }),
      });
      assert.equal(rNoticia.status, 200, "A notícia publicada deve estar disponível no lançamento.");
      const destaque = await rNoticia.json(); assert(destaque.noticia?.titulo && destaque.noticia?.url);
      const publicas = await fontesPublicasPiloto(contaNeutra, destaque.noticia);
      assert.deepEqual(publicas.falhas, [], "Todas as fontes têm de estar disponíveis antes do lançamento.");
      const agora = new Date(), questionarios = await questionariosPendentes(demo);
      const respostas: AvisoInicio[] = questionarios.map(q => ({ id: q.slug, categoria: "equipa", icone: "questionario", titulo: q.titulo, texto: q.chamada, href: `/consultor/questionario/${q.slug}`, anonimo: true }));
      for (const aviso of [avisoSondagemBeARock(null, agora), avisoSondagemCruzeiro(null, agora), avisoSondagemMindsetFevereiro(null, agora)]) if (aviso) respostas.push(aviso);
      const comuns = [...publicas.fontes.filter(f => f.id !== "calendario"), fonteRespostasInformacoes(respostas)].map(f => ({ id: f.id, itens: f.itens }));
      const calendario = publicas.fontes.find(f => f.id === "calendario")!;
      const globais = calendario.itens.filter(i => !i.id.startsWith("sessao-"));
      const sessoes = await sql.query(`select id, titulo, tipo, publico_para_leads, sessao_externa_em, duracao_minutos, destinatarios_emails
        from webinars where cancelada_em is null and sessao_externa_em + greatest(coalesce(duracao_minutos,0),0) * interval '1 minute' >= $1::timestamptz`, [agora.toISOString()]);
      const porDestinatario = sessoes.map(s => ({ emails: s.destinatarios_emails, item: informacaoCalendario(acontecimentosSessoes([{ ...s, sessao_externa_em: new Date(s.sessao_externa_em), inscrito: false } as SessaoCalendario])[0]!) }));
      const [contagem] = await sql.query("select count(*)::int as contas from equipa_afiliados where email <> $1", [demo]);
      const contas = contagem!.contas as number;
      plano = { em: agora.toISOString(), comuns, globais, porDestinatario, contas };
      const ficheiro = join(tmpdir(), "codex-webinar-notificacoes-plano.json");
      await writeFile(ficheiro, JSON.stringify(plano));
      console.log(JSON.stringify({ plano: ficheiro, validadeMinutos: 10 }));
    }
    const { comuns, globais, porDestinatario, contas } = plano, agora = new Date(plano.em);
    console.log(JSON.stringify({ aplicar: process.argv.includes("--aplicar"), contas, fontesComuns: comuns.map(f => f.id), calendarioPorDestinatario: true, avisosCriados: 0, leiturasCriadas: 0 }));
    const verificar = process.argv.includes("--verificar-bd");
    if (process.argv.includes("--aplicar") || verificar) {
      const antes = verificar ? [
        sql.query("create temp table equipa_afiliados (like public.equipa_afiliados including all) on commit drop"),
        sql.query("create temp table dashboard_config (like public.dashboard_config including all) on commit drop"),
        sql.query("insert into equipa_afiliados(email,nome,upline_email) values ($1,'Piloto','tp1@notificacoes.invalid'),('tp1@notificacoes.invalid','TP um',null),('tp2@notificacoes.invalid','TP dois',null)", [demo]),
        sql.query("insert into dashboard_config(chave,valor) values ($1,'{\"itens\":[]}')", ["dashboard2027:sino:tp1@notificacoes.invalid:fonte:core"]),
      ] : [];
      const itensSessoes = verificar ? [...porDestinatario, { emails: ["tp1@notificacoes.invalid"], item: { id: "sessao-destinatario-isolado", revisao: "v1" } }] : porDestinatario;
      const consultas = [...antes,
        sql.query("select pg_advisory_xact_lock(hashtext($1))", [chave]),
        sql.query(`insert into dashboard_config (chave, valor)
          select 'dashboard2027:sino:' || e.email || ':v2:fonte:' || (f->>'id'), jsonb_build_object('itens',f->'itens')
          from equipa_afiliados e cross join jsonb_array_elements($1::jsonb) f where e.email <> $2
          on conflict (chave) do nothing returning chave`, [JSON.stringify(comuns), demo]),
        sql.query(`insert into dashboard_config (chave, valor)
          select 'dashboard2027:sino:' || e.email || ':v2:fonte:calendario', jsonb_build_object('itens', $1::jsonb || coalesce((
            select jsonb_agg(s->'item') from jsonb_array_elements($2::jsonb) s
            where s->'emails' = 'null'::jsonb or exists(select 1 from jsonb_array_elements_text(s->'emails') m where m = e.email)
          ), '[]'::jsonb)) from equipa_afiliados e where e.email <> $3 on conflict (chave) do nothing returning chave`, [JSON.stringify(globais), JSON.stringify(itensSessoes), demo]),
        // Preserva referências privadas anteriores sem alargar os seus destinatários.
        sql.query(`insert into dashboard_config (chave, valor)
          select 'dashboard2027:sino:' || e.email || ':v2:fonte:' || f.id, d.valor
          from equipa_afiliados e cross join (values ('core'),('onboarding'),('conclusao-onboarding')) f(id)
          join dashboard_config d on d.chave = 'dashboard2027:sino:' || e.email || ':fonte:' || f.id
          where e.email <> $1 on conflict (chave) do nothing returning chave`, [demo]),
        sql.query(`insert into dashboard_config (chave, valor)
          select 'dashboard2027:sino:' || e.email || ':v2:fonte:conclusao-onboarding',
            case when e.email = (select upline_email from equipa_afiliados where email = $1)
              then coalesce((select valor from dashboard_config where chave = $2), '{"itens":[]}'::jsonb)
              else '{"itens":[]}'::jsonb end
          from equipa_afiliados e where e.email <> $1 on conflict (chave) do nothing returning chave`, [demo, `dashboard2027:sino:${demo}:v2:fonte:conclusao-onboarding`]),
        sql.query("insert into dashboard_config (chave, valor) values ($1,$2::jsonb) on conflict (chave) do nothing", [chave, JSON.stringify({ em: agora.toISOString(), contas, fontes: comuns.map(f => f.id), calendarioPorDestinatario: true })]),
        ...(verificar ? [sql.query("select chave,valor from dashboard_config where chave in ($1,$2)", ["dashboard2027:sino:tp1@notificacoes.invalid:v2:fonte:calendario", "dashboard2027:sino:tp2@notificacoes.invalid:v2:fonte:calendario"])] : []),
      ];
      const resultados = await sql.transaction(consultas);
      if (verificar) {
        assert.equal(resultados[antes.length + 1]!.length, 2 * comuns.length);
        assert.equal(resultados[antes.length + 2]!.length, 2);
        const calendarios = resultados.at(-1)!;
        assert(calendarios.find(r => r.chave.includes(":tp1@"))!.valor.itens.some((i: { id: string }) => i.id === "sessao-destinatario-isolado"));
        assert(!calendarios.find(r => r.chave.includes(":tp2@"))!.valor.itens.some((i: { id: string }) => i.id === "sessao-destinatario-isolado"));
        console.log("OK BD: preparação em tabelas temporárias, destinatários separados e referências privadas preservadas; sem alterações reais ou envios.");
      } else console.log(JSON.stringify({ referenciasComuns: resultados[1]!.length, calendarios: resultados[2]!.length, referenciasPrivadasPreservadas: resultados[3]!.length, semAvisosHistoricos: true }));
    }
  }
} finally { pool.query = original; await fecharDb(); }
