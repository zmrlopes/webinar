-- Comunicados da equipa, geridos em /admin/comunicados e mostrados a toda
-- a equipa em "Comunicados" no Início da nova área. Cada comunicado é
-- sobretudo um link, com uma imagem opcional guardada aqui (como os
-- comprovativos e documentos, sem serviço externo).
create table if not exists comunicados (
  id            bigserial primary key,
  criado_em     timestamptz not null default now(),
  titulo        text not null,
  texto         text not null default '',
  link          text not null default '',
  imagem_nome   text,
  imagem_tipo   text,
  imagem_bytes  bytea,
  visivel       boolean not null default true
);
