import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { extractText } from "unpdf";
const ficheiro = "docs/Calendario criativo.pdf", bytes = readFileSync(ficheiro);
const pdf = await extractText(new Uint8Array(bytes), { mergePages: false });
if (pdf.totalPages !== 31) throw Error("O calendário de janeiro deve ter 31 páginas.");
const dias = pdf.text.map((texto, pagina) => {
  const linhas = texto.split("\n"), cabecalho = /^(\d{2}) \/ JANEIRO 2027/.exec(linhas[0]!);
  if (!cabecalho || Number(cabecalho[1]) !== pagina + 1) throw Error(`Data inválida na página ${pagina + 1}`);
  const data = `2027-01-${cabecalho[1]}`, partes = [...texto.matchAll(/^(\d{2})h(\d{2}) • (STORY|CARROSSEL|REEL) \/ ([^\n]+)$/gm)];
  if (partes.length !== 5) throw Error(`Faltam conteúdos na página ${pagina + 1}`);
  const conteudos = partes.map((m, i) => {
    const corpo = texto.slice(m.index! + m[0].length, partes[i + 1]?.index ?? texto.length).replace(/TROPA DE ELITE \/ CALENDÁRIO DE CONTEÚDOS[^]*$/, "").trim().split("\n");
    const hora = `${m[1]}:${m[2]}`, titulo = corpo.shift()!, instrucao = corpo.join(" ").replace(/\s+/g, " ").trim();
    if (!titulo || !instrucao) throw Error(`Conteúdo incompleto em ${data} ${hora}`);
    return { id: `${data}:${m[1]}${m[2]}`, hora, formato: m[3]!.toLowerCase(), objetivo: m[4]!, titulo, instrucao };
  });
  if (conteudos.map(c => c.hora).join() !== "09:00,12:00,15:00,18:00,21:00") throw Error("Horários diferentes do PDF");
  return { data, tema: linhas[1]!, pagina: pagina + 1, conteudos };
});
writeFileSync("src/lib/calendario-criativo-sara.json", JSON.stringify({ origem: { ficheiro: "Calendario criativo.pdf", sha256: createHash("sha256").update(bytes).digest("hex"), paginas: 31 }, dias }, null, 2) + "\n");
console.log(`OK: ${dias.length} dias e ${dias.reduce((n, d) => n + d.conteudos.length, 0)} conteúdos transcritos do PDF, sem geração ou publicação externa.`);
