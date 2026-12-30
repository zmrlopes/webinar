# Execução do complemento da Sara · 30/12/2026

Fonte lida integralmente: `Ordens_Complementares_Dashboard_Tropa_de_Elite.docx`.
SHA-256: `D8E818B2ABBA83085F4071201F87EE381288E54C69B4778F3FBCC95B1183231A`.
Âmbito: piloto existente, contas de teste e administração; sem CRM nem novos
separadores principais. As ferramentas, resultados MyOffice e Jornada mantêm as
regras atuais. Não enviar mensagens automaticamente.

O utilizador confirmou que a Missão passa para 15.000 €, conservando o início
administrativo de 26/12/2026 e o fim de 23/02/2027. Os grupos WhatsApp seguem a
decisão posterior: Onboarding e Promoções permanecem, Travel Partner junta-se aos
15.000 €. Não retirar o convite Onboarding.

## Execução

- [x] Missão 15K, sem reiniciar datas ou histórico.
- [x] Dependências sujeitas a revisão antes da ativação, exceções justificadas, tarefas
  paralelas e próxima ação junto à Jornada / após o calendário no telemóvel.
- [x] Fila de intervenção na gestão existente, identidade por evento, estados,
  responsável, adiamento, dispensa e resolução rastreáveis.
- [x] Compromisso e percurso a partir do questionário existente, mudanças sem
  reiniciar Core Rank; dados partilhados só para TP/responsável/admin autorizado.
- [x] Disponibilidade bilateral, acordo, conflitos e evento único nas fontes do
  calendário; reagendamento e cancelamento com histórico.
- [x] Guiões interativos, rascunhos, mensagens contextuais e modelos versionados.
- [x] Plano social integrado em Marketing; reutilização do indicador stories.
- [x] Duplicação e liderança com atribuição e validação explícitas, sem fichas
  fictícias nem acesso implícito à informação de terceiros.
- [x] Testes isolados, navegador PC/telemóvel e regressões.

## Verificações

Passaram `npm run typecheck`, `npm run build`, `npm run test:nova-area`,
`npm run test:blackfriday` e `npm run test:negocio`. Passaram os testes de
integração orientada, integração TP, Core Rank, percursos individuais,
Onboarding, resultados fora de prazo, push semanal simulado, calendário,
detalhes, pesquisa, Marketing, informações/comunidades, calendários da Sara e
ações obrigatórias, incluindo as variantes `--db` com tabelas temporárias.
Passaram também as regressões da Jornada, requisitos de equipa, mentor,
dashboard, navegação e avisos/sondagens.

O navegador verificou o fluxo orientado, o fluxo anterior, as posições PC e
telemóvel, o isolamento de outras contas e os pop-ups Zoom/convites WhatsApp.
As APIs desses testes de navegador são simuladas; não foram criadas reuniões
reais, contas, envios ou respostas de produção. A agenda foi também verificada
em SQL isolado para ambos os participantes, exclusão de terceiros e conflitos.

O estado, os eventos e o controlo de versão reutilizam o acompanhamento
existente. A agenda projeta o mesmo registo confirmado no calendário atual e
na exportação pessoal; não cria um calendário ou inscrição paralelos. Os
recursos apontam para as secções e catálogo existentes. Nenhuma formação,
venda ou promoção de patamar é confirmada por uma declaração ou revisão de
tarefa.

As datas de referência e os limiares são configuráveis. A ausência de check-in
livre não gera atraso. As novas dependências ficam para revisão nos percursos
existentes antes de bloquear qualquer tarefa. Integrações externas de agenda e
novos envios não são ativados por inferência.
