# Execução de Ordens_Dashboard_Tropa_de_Elite · 26/12/2026

Fonte: `docs/Ordens_Dashboard_Tropa_de_Elite.docx`, lido integralmente.
Pedido: implementar tudo o que for possível e reunir as dúvidas no fim.
Piloto: apenas `zmrlopes@gmail.com`, definido em `src/lib/demo.ts`.

## Implementado

| Parte do documento | Entrega |
| --- | --- |
| Integração | Conta existente, sem segundo login; Jornada, pontos e patamares preservados. |
| Entrada | Experiência, disponibilidade, objetivo, dificuldades e intenção de construir equipa; sugestão dos percursos e ajuste do responsável. Não inicia Core Rank automaticamente. |
| Ativação | Admin atribui mentor da equipa, confirma início e duração da Missão até 60 dias. O TP usa Começar percurso. O Core Rank conserva o início voluntário já aprovado. |
| Missão 10K | Meta própria de 10.000 €, barra, valor em falta, início, prazo e cinco fases de tarefas; a saída do grupo continua aos 15.000 €. |
| Tarefas | Instruções, prazos, fases, próxima tarefa e acesso às ferramentas existentes. Mentor atribui, ajusta e retira tarefas com histórico; só o TP declara execução. |
| Core Rank | Referências ajustáveis de 16 contactos, 6 convites, 5 follow-ups, 2 qualificados, 1 proposta e 1 dia com stories; 5 dias de trabalho, marcos 15/30/45/60. Sessões assistidas e convidados presentes separados. |
| Prazo Core Rank | Importação dos primeiros 60 dias separada de uma recolha suplementar após o prazo. As duas metas só contam no prazo com dados desse intervalo. Resultados posteriores identificam Atingido fora do prazo; a recolha termina antes de outro percurso. |
| Atividade | Um registo por TP/data partilhado entre os percursos. Uma submissão pode conter dois dias, validados atomicamente. Data futura recusada. |
| Resultados declarados | Reservas e adesões por referência interna única, valores incrementais, correções e cancelamentos; nunca somar versões ou reutilizar referência noutro dia. Sem dados de clientes. |
| Ausências e zeros | Quantidades vazias ficam sem informação; zero é explícito. Declaração de resultados do dia distingue zero reservas de resultados não informados. |
| Formação | Seleção do catálogo publicado e calendário existentes. Participação declarada distinta de inscrição; inscrições confirmadas mantêm a fonte original. Nenhum calendário paralelo. |
| Apoio | Bloqueio, urgência, problema, apoio necessário e próximo passo. Reuniões sugeridas nos dias 1/2, 7, 15, 30, 45 e 60, sem inscrições ou convites automáticos. |
| Mentor | Revisão por amostra de tarefas, pedido de correção, nota de reunião, ação acordada, prazo e próximo encontro. Só o autor corrige notas, com versões. |
| Gestão | `/admin/acompanhamento` e painel em Tenho um novo TP, e agora?: TP, mentor, percurso, prazo, valores reportados/confirmados, execução, último registo, estado, motivo e próximo passo. Filtros e ordem de urgência. |
| Alertas | Verde/amarelo/laranja/vermelho/rosa, limiar de execução e frequência configuráveis. Frequência livre preservada por defeito; atraso só quando é acordada frequência diária ou de dois dias. Dois incumprimentos sinalizam o mentor, sete dias configuráveis sinalizam intervenção. |
| Resumo semanal | Visível no painel do admin e dos responsáveis autorizados, sem aviso por cada submissão ou novos envios externos. |
| Persistência e permissões | Eventos centrais imutáveis, autoria/data/versões, idempotência, conflitos de edição e atualização a cada minuto/ao voltar. Mentor atribuído atual, upline direto e admin gerem; linha indireta conserva acompanhamento Core Rank, sem questionário ou notas exclusivas de Onboarding. Mudanças retiram acesso nos pedidos seguintes. |
| Compatibilidade | Históricos anteriores preservados. A atividade partilhada substitui a declaração antiga do mesmo dia na leitura Core Rank; não soma ambas. Dias partilhados corrigem-se no formulário novo. |

## Respostas recebidas em 26/12/2026

1. **Frequência:** quando o TP quiser, sem cadência obrigatória.
2. **Permissões:** toda a linha ascendente atual consulta o Core Rank.
3. **Comunicações:** push semanal ao domingo às 10h de Lisboa, sem email ou envio por cada submissão.
4. **Validação:** exclusivamente MyOffice; a revisão manual de tarefas não confirma vendas/adesões.
5. **Ativação:** mentor V² (`v2quadrado@gmail.com`), início administrativo em 26/12/2026, por indicação expressa do utilizador, durante 60 dias até 23/02/2027.

A execução destas respostas e dos dois novos PDFs está documentada em
`sara-calendarios-decisoes-2026-12-26.md`.

A lista de reservas importadas continua sem fonte confirmada. As novas referências
são declarações de atividade, claramente identificadas; não substituem essa lista.

## Verificação

- Testes específicos em `scripts/testes-percursos-individuais.ts` e
  `scripts/testes-core-rank-fora-prazo.ts`, com variantes `--db` em tabelas
  temporárias isoladas: 249 e 13 consultas reais, respetivamente. Os testes não
  enviam comunicações nem alteram dados reais.
- Regressões SQL de Onboarding (272 consultas) e Core Rank (122 consultas)
  aprovadas em tabelas temporárias.
- Regressões: Core Rank, Onboarding, Jornada, menu, notificações existentes,
  navegação, negócio e nova área; TypeScript e build de produção.
- Não foi publicada a nova experiência para outros TPs. A Missão do piloto foi
  iniciada apenas após a autorização expressa indicada acima.
