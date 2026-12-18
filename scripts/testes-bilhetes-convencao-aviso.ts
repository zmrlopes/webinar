import assert from "node:assert/strict";
import { db, fecharDb } from "../src/lib/db";
import { EMAIL_PAINEL_DEMONSTRACAO } from "../src/lib/demo";
import type { EmailSender, Mensagem } from "../src/lib/email";
import {
  avisarPrazoPagamentoConvencao,
  contarPorAvisarPrazoConvencao,
  resumoAvisosPrazoConvencao,
} from "../src/lib/bilhetes-convencao-aviso";

interface Pedido { email: string; nome: string }
interface Aviso { sucesso: boolean; erro: string | null }

async function main() {
  process.env.DATABASE_URL ||= "postgres://test:test@localhost/test";
  const pool = db(), originalQuery = pool.query;
  const pedidos: Pedido[] = [
    { email: "ana@example.com", nome: "Ana" },
    { email: "bruno@example.com", nome: "Bruno" },
    { email: "carla@example.com", nome: "Carla" },
  ];
  const avisos = new Map<string, Aviso>();
  const enviados: Mensagem[] = [];
  const falharPara = new Set<string>();
  const senderFalso: EmailSender = {
    async enviar(mensagem) {
      if (falharPara.has(mensagem.destinatario)) throw new Error("falha simulada do fornecedor");
      enviados.push(mensagem);
    },
  };

  pool.query = (async (sql: string, args: unknown[] = []) => {
    const texto = sql.trim();
    if (texto.startsWith("select count(*) as restantes from pedidos_bilhete_convencao")) {
      const restantes = pedidos.filter(p => !avisos.has(p.email.toLowerCase())).length;
      return { rows: [{ restantes: String(restantes) }] };
    }
    if (texto.startsWith("select count(*) filter")) {
      const sucesso = [...avisos.values()].filter(a => a.sucesso).length;
      const falhas = [...avisos.values()].filter(a => !a.sucesso).length;
      return { rows: [{ sucesso: String(sucesso), falhas: String(falhas) }] };
    }
    if (texto.startsWith("select $1::text as email")) {
      return { rows: [{ email: EMAIL_PAINEL_DEMONSTRACAO, nome: "Conta de teste" }] };
    }
    if (texto.startsWith("select email, nome from pedidos_bilhete_convencao")) {
      const limite = Number(args[0]);
      const restantes = pedidos.filter(p => !avisos.has(p.email.toLowerCase())).slice().sort((a, b) => a.email.localeCompare(b.email));
      return { rows: restantes.slice(0, limite) };
    }
    if (texto.startsWith("insert into avisos_bilhetes_convencao_prazo")) {
      const destinatario = String(args[0]);
      if (!avisos.has(destinatario)) avisos.set(destinatario, { sucesso: Boolean(args[1]), erro: args[2] === undefined ? null : (args[2] as string | null) });
      return { rows: [] };
    }
    throw new Error(`Consulta inesperada: ${texto}`);
  }) as typeof pool.query;

  try {
    assert.equal(await contarPorAvisarPrazoConvencao(), 3, "Os três pedidos ainda não foram avisados");
    assert.deepEqual(await resumoAvisosPrazoConvencao(), { sucesso: 0, falhas: 0 });

    // Teste: só vai ao painel de demonstração e não fica registado.
    const teste = await avisarPrazoPagamentoConvencao(senderFalso, { teste: true, limite: 20 });
    assert.deepEqual(teste, { enviados: 1, falhas: 0, restantes: 0 });
    assert.equal(enviados.length, 1);
    assert.equal(enviados[0]!.destinatario, EMAIL_PAINEL_DEMONSTRACAO);
    assert(enviados[0]!.assunto.includes("26 de dezembro"));
    assert.equal(avisos.size, 0, "O teste não fica registado como aviso real");
    enviados.length = 0;

    // Primeiro lote: 2 de 3, uma delas falha e ainda assim fica registada (não repete).
    falharPara.add("bruno@example.com");
    const lote1 = await avisarPrazoPagamentoConvencao(senderFalso, { teste: false, limite: 2 });
    assert.equal(lote1.enviados, 1); assert.equal(lote1.falhas, 1); assert.equal(lote1.restantes, 1);
    assert.deepEqual(enviados.map(e => e.destinatario), ["ana@example.com"]);
    assert.deepEqual(avisos.get("ana@example.com"), { sucesso: true, erro: null });
    assert.equal(avisos.get("bruno@example.com")?.sucesso, false);
    assert.equal(await contarPorAvisarPrazoConvencao(), 1);

    // Segundo lote: só falta a Carla; Ana e Bruno não voltam a ser avisados.
    enviados.length = 0; falharPara.clear();
    const lote2 = await avisarPrazoPagamentoConvencao(senderFalso, { teste: false, limite: 20 });
    assert.equal(lote2.enviados, 1); assert.equal(lote2.falhas, 0); assert.equal(lote2.restantes, 0);
    assert.deepEqual(enviados.map(e => e.destinatario), ["carla@example.com"]);
    assert.deepEqual(await resumoAvisosPrazoConvencao(), { sucesso: 2, falhas: 1 });

    // Chamar outra vez não envia nada: já não há ninguém por avisar.
    enviados.length = 0;
    const lote3 = await avisarPrazoPagamentoConvencao(senderFalso, { teste: false, limite: 20 });
    assert.deepEqual(lote3, { enviados: 0, falhas: 0, restantes: 0 });
    assert.equal(enviados.length, 0);

    console.log("OK: aviso do prazo de pagamento da Convenção — teste isolado, lotes retomáveis, falha isolada por pessoa, sem repetir a quem já foi avisado.");
  } finally { pool.query = originalQuery; await fecharDb(); }
}
main().catch(erro => { console.error(erro); process.exitCode = 1; });
