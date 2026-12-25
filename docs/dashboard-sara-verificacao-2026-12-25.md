# Verificação do dashboard da Sara · 25/12/2026

Âmbito: continuação do piloto em `src/lib/demo.ts`, novo acompanhamento de Core
Rank, conclusão do Onboarding, sino de informações e comunidades WhatsApp.

## Verificações funcionais aprovadas

- `scripts/testes-core-rank-acompanhamento.ts`: 60 dias em Lisboa, atividade e
  tarefas opcionais, vendas próprias e TPs diretos do MyOffice, versões sem
  duplicação, reinícios sem sobreposição, arquivo e linha ascendente atual.
- `scripts/testes-informacoes-comunidades.ts`: conclusão aos 15.000 € próprios,
  aviso ao upline direto atual, convites por percurso, versões dos links,
  leitura privada, retirada de conteúdos e falhas parciais.
- Dashboard 2027, avisos/sondagens, calendário compacto, pesquisa global,
  Onboarding e ações obrigatórias: regressões funcionais aprovadas.
- Jornada individual e da organização, navegação dos consultores, Core Rank
  anterior e Core Rank do grupo: aprovados.
- `npm run test:nova-area`, `npm run test:negocio` e `npm run test:blackfriday`:
  aprovados.
- `npm run typecheck`, `npm run build` e `git diff --check`: aprovados.

## SQL real e isolamento

As variantes `--db` do novo Core Rank, informações/comunidades, Onboarding,
calendário compacto e pesquisa global passaram em transações com tabelas
temporárias isoladas. As execuções não enviam comunicações nem alteram linhas
das tabelas reais.

Houve falhas de ligação intermitentes durante as verificações adicionais. O
Onboarding e o novo Core Rank passaram na repetição. A repetição da variante
`--db` das ações obrigatórias terminou por timeout da ligação; os seus testes
funcionais passaram. A variante de integração PostgreSQL do BLACKFRIDAY
terminou com `ECONNRESET`; a suite funcional passou. Estas duas limitações
de integração ficam registadas, sem alterações às regras dessas funcionalidades.

No ambiente Windows restrito, o `tsx` não conseguiu consultar a conta do sistema
(`uv_os_get_passwd`). Os testes foram executados fora dessa restrição; as
repetições de rede usaram um limite de tempo, preservando a verificação TLS.

## Dados por fornecer

Os cinco convites novos do WhatsApp ainda têm de ser fornecidos pelo responsável
ou preenchidos em `/admin/comunidades`. Não foram inferidos convites a partir
dos grupos antigos nem executadas ações externas no WhatsApp.
