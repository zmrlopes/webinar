import { db } from "./db";
import { EMAIL_PAINEL_DEMONSTRACAO } from "./demo";
import { dashboard2027ParaTodos } from "./dashboard-tp-2027";
import { sincronizarConclusaoOnboarding, sincronizarConclusoesEquipa } from "./onboarding-conclusao";

export interface LinhaEquipa {
  email: string;
  nome: string;
  uplineEmail: string | null;
  nivel: string | null;
  estado: string;
  vendas: number | null;
  pontos: number | null;
  dataRegisto: Date | null;
}

export interface ResultadoParseCsvEquipa {
  linhas: LinhaEquipa[];
  totalLinhasCru: number;
  semEmail: string[];
  /** Diagnóstico da importação — ver app/admin/equipa/importar: sem isto não há forma de perceber, a partir do site, porque é que uma coluna do CSV não foi lida. */
  colunas: string[];
  colunaDataRegisto: string | null;
  comDataRegisto: number;
  exemploDataRegisto: string | null;
  colunaPontos: string | null;
  comPontos: number;
}

/**
 * O nome exato da coluna da data de registo varia conforme a exportação, por
 * isso não se exige um nome fixo: procura-se sem distinguir maiúsculas nem
 * separadores, e depois por palavras parecidas.
 */
function encontrarColunaData(colunas: string[]): string | null {
  const normalizar = (c: string) => c.trim().toLowerCase().replace(/[\s-]+/g, "_");
  const exata = colunas.find((c) => normalizar(c) === "user_creation_date");
  if (exata) return exata;
  return (
    colunas.find((c) => /creation|created|registo|register|signup|sign_up|join/.test(normalizar(c))) ??
    null
  );
}

/**
 * A coluna dos pontos de qualificação de patamar — confirmado que existe
 * nesta exportação como "ponts" (assim mesmo, sem o "i"), mas aceita
 * também "points"/"pontos" caso a plataforma alguma vez corrija o nome.
 */
function encontrarColunaPontos(colunas: string[]): string | null {
  const normalizar = (c: string) => c.trim().toLowerCase().replace(/[\s-]+/g, "_");
  return colunas.find((c) => /^(user_)?(ponts|points|pontos)$/.test(normalizar(c))) ?? null;
}

/** Aceita ISO (2026-09-07) e o formato europeu (07/09/2026), que o `new Date` leria ao contrário. */
function parseDataRegisto(valor: string): Date | null {
  const texto = valor.trim();
  if (!texto) return null;

  const europeu = texto.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  if (europeu) {
    const data = new Date(Number(europeu[3]), Number(europeu[2]) - 1, Number(europeu[1]));
    return Number.isNaN(data.getTime()) ? null : data;
  }

  const data = new Date(texto);
  return Number.isNaN(data.getTime()) ? null : data;
}

/** Parser CSV mínimo (RFC4180: campos entre aspas, aspas escapadas como ""). */
function parseCsv(texto: string): Record<string, string>[] {
  const linhas: string[][] = [];
  let campo = "";
  let linha: string[] = [];
  let dentroDeAspas = false;

  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (dentroDeAspas) {
      if (c === '"' && texto[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') {
        dentroDeAspas = false;
      } else {
        campo += c;
      }
    } else if (c === '"') {
      dentroDeAspas = true;
    } else if (c === ",") {
      linha.push(campo);
      campo = "";
    } else if (c === "\r") {
      // ignora, o \n a seguir fecha a linha
    } else if (c === "\n") {
      linha.push(campo);
      linhas.push(linha);
      linha = [];
      campo = "";
    } else {
      campo += c;
    }
  }
  if (campo.length > 0 || linha.length > 0) {
    linha.push(campo);
    linhas.push(linha);
  }

  const [cabecalho, ...resto] = linhas.filter((l) => l.length > 1 || l[0] !== "");
  if (!cabecalho) return [];
  return resto.map((valores) => {
    const objeto: Record<string, string> = {};
    cabecalho.forEach((coluna, indice) => {
      objeto[coluna] = valores[indice] ?? "";
    });
    return objeto;
  });
}

function normalizarEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Lê o CSV exportado da plataforma de afiliados (colunas user_email,
 * user_name, upline_email, user_level, subscription_status, sales) e
 * devolve as linhas válidas (com email) prontas para upsert em
 * equipa_afiliados — mesma lógica de scripts/importar-equipa.ts,
 * partilhada com a página de importação no admin (app/admin/equipa/importar).
 * `sales` é o volume de faturação própria do consultor — usado na tabela
 * de patamar/faturação dos inscritos no Teambuilding.
 */
export function parseCsvEquipa(texto: string): ResultadoParseCsvEquipa {
  const linhasCru = parseCsv(texto);
  const linhas: LinhaEquipa[] = [];
  const semEmail: string[] = [];
  const colunas = linhasCru[0] ? Object.keys(linhasCru[0]) : [];
  const colunaDataRegisto = encontrarColunaData(colunas);
  const colunaPontos = encontrarColunaPontos(colunas);
  let exemploDataRegisto: string | null = null;

  for (const l of linhasCru) {
    const email = normalizarEmail(l.user_email ?? "");
    if (!email || !email.includes("@")) {
      semEmail.push(l.user_name ?? "(sem nome)");
      continue;
    }
    const vendas = Number(l.sales);
    const pontos = colunaPontos ? Number(l[colunaPontos]) : NaN;
    const dataRegistoBruta = colunaDataRegisto ? (l[colunaDataRegisto] ?? "") : "";
    if (dataRegistoBruta.trim() && exemploDataRegisto === null) {
      exemploDataRegisto = dataRegistoBruta.trim();
    }
    linhas.push({
      email,
      nome: (l.user_name ?? "").trim(),
      uplineEmail: l.upline_email ? normalizarEmail(l.upline_email) : null,
      nivel: l.user_level ? l.user_level.trim() : null,
      estado: (l.subscription_status ?? "ACTIVE").trim() || "ACTIVE",
      vendas: Number.isFinite(vendas) ? vendas : null,
      pontos: Number.isFinite(pontos) ? pontos : null,
      dataRegisto: parseDataRegisto(dataRegistoBruta),
    });
  }

  return {
    linhas,
    totalLinhasCru: linhasCru.length,
    semEmail,
    colunas,
    colunaDataRegisto,
    comDataRegisto: linhas.filter((l) => l.dataRegisto !== null).length,
    exemploDataRegisto,
    colunaPontos,
    comPontos: linhas.filter((l) => l.pontos !== null).length,
  };
}

/**
 * Upsert de cada linha em equipa_afiliados, pelo email — quem já existe só é
 * atualizado (nome, upline, nível, estado), ninguém é apagado daqui (uma
 * pessoa que saiu da plataforma de afiliados simplesmente deixa de aparecer
 * no CSV seguinte, mas fica com o estado antigo até o CSV trazer o estado
 * novo dela).
 *
 * `vendas` e `data_registo` são as duas colunas que um CSV pode
 * simplesmente não trazer (a exportação da plataforma nem sempre inclui
 * `sales`, e a coluna da data já apareceu com nomes diferentes). Nesse caso
 * chegam aqui a null em todas as linhas, e um `set` direto apagava o que já
 * estava — a faturação do evento ficava vazia e, pior, toda a gente perdia
 * a data de registo de que depende o Welcome Aboard. O coalesce mantém o
 * valor antigo quando o CSV não traz nada; um valor a sério (mesmo que
 * zero) continua a substituir o anterior.
 */
export async function importarLinhasEquipa(linhas: LinhaEquipa[]): Promise<void> {
  for (const l of linhas) {
    await db().query(
      `insert into equipa_afiliados (email, nome, upline_email, nivel, estado, vendas, pontos, data_registo, atualizado_em)
       values ($1, $2, $3, $4, $5, $6, $7, $8, now())
       on conflict (email) do update
         set nome = excluded.nome,
             upline_email = excluded.upline_email,
             nivel = excluded.nivel,
             estado = excluded.estado,
             vendas = coalesce(excluded.vendas, equipa_afiliados.vendas),
             pontos = coalesce(excluded.pontos, equipa_afiliados.pontos),
             data_registo = coalesce(excluded.data_registo, equipa_afiliados.data_registo),
             atualizado_em = now()`,
      [l.email, l.nome, l.uplineEmail, l.nivel, l.estado, l.vendas, l.pontos, l.dataRegisto],
    );
  }
  if (dashboard2027ParaTodos()) await sincronizarConclusoesEquipa();
  else if (linhas.some(l => l.email === EMAIL_PAINEL_DEMONSTRACAO && l.vendas !== null && l.vendas >= 15000)) await sincronizarConclusaoOnboarding();
}

/**
 * Quando é que o CSV da equipa foi importado pela última vez. Serve para as
 * páginas que dependem dele (patamar e faturação dos inscritos) poderem
 * dizer de quando são os números — sem isto não havia forma de distinguir
 * "este consultor não faturou" de "o CSV é de há três meses".
 */
export async function ultimaImportacaoEquipa(): Promise<Date | null> {
  const { rows } = await db().query<{ quando: Date | null }>(
    `select max(atualizado_em) as quando from equipa_afiliados`,
  );
  return rows[0]?.quando ?? null;
}
