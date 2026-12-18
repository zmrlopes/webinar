-- Aviso único (email + notificação da app) do prazo de pagamento da
-- Convenção Nacional iCligo (26 de dezembro de 2026), a quem já tem
-- bilhetes comprados ou pedidos. Uma linha por pessoa avisada (com
-- sucesso ou falha) — o mesmo papel de avisos_formacoes, para o envio
-- andar por lotes e retomar a meio sem repetir a ninguém.
create table if not exists avisos_bilhetes_convencao_prazo (
  destinatario text primary key,
  sucesso      boolean not null,
  erro         text,
  enviado_em   timestamptz not null default now()
);
