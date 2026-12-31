// Cópia dos registos de mentoria antes dos cinco guiões. Só acrescenta um arquivo; não altera nem apaga registos.
import "./_env";
import { neon } from "@neondatabase/serverless";
const sql = neon(process.env.DATABASE_URL!), chave = "arquivo:acompanhamento-antes-guioes:v1";
const filtro = "starts_with(chave,'dashboard2027:integracao:') or starts_with(chave,'consultor:mentor-checklist:') or starts_with(chave,'consultor:primeiros-passos:')";
if (process.argv.includes("--aplicar")) await sql.query(`insert into dashboard_config (chave, valor) select $1, jsonb_build_object('versao', 1, 'em', now(), 'registos', jsonb_agg(jsonb_build_object('chave', chave, 'valor', valor, 'atualizado_em', atualizado_em))) from dashboard_config where ${filtro} on conflict (chave) do nothing`, [chave]);
console.log(JSON.stringify((await sql.query(`select (select count(*)::int from dashboard_config where ${filtro}) as registos, (select jsonb_array_length(valor->'registos') from dashboard_config where chave = $1) as copiados`, [chave]))[0]));
