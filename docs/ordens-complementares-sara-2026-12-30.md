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

## Correção de acesso e visibilidade

O utilizador não encontrava o Onboarding na conta de teste. A consulta publicada
confirmou `onboardingConcluido: true`: o menu escondia a entrada e a página
redirecionava o acesso direto para o Início. A integração nova ainda não tinha
data de início ou tarefas; não foi iniciada artificialmente para demonstrar a UI.

Por esta correção, o Onboarding permanece acessível no piloto mesmo concluído,
assinalando esse estado sem o apagar. O Início mostra três acessos diretos:
compromisso, tarefas partilhadas/intervenção e reuniões/guiões/mensagens.
O plano surge antes dos registos antigos e as ligações abrem o bloco escolhido.
O TP vê a execução reportada, a espera pelo mentor e o feedback/validação nas
mesmas tarefas; os pedidos de apoio mantêm o seu estado. Sem arranque registado,
o painel explica a ausência de tarefas, mas permite compromisso e disponibilidade.
O mentor continua a gerir a fila autorizada e os guiões; as notas privadas não
passam para o TP. O menu admin passa também a identificar a Missão 15K.

O teste `node --import tsx scripts/testes-integracao-navegador.mjs --visibilidade`
reproduz Onboarding concluído e integração sem arranque, verifica os acessos,
o compromisso preenchido pelo questionário, o reporte TP e validação mentor,
preservação e apresentação móvel. A variante `--publicado` faz apenas consultas
na versão pública: não submete formulários nem marca avisos como lidos.

Esta correção de acesso não fecha as pendências já identificadas na revisão:
ligações a recursos específicos, guiões próprios de 45/60 dias e configuração
mais completa das regras de intervenção. Os blocos funcionais acima não devem
ser apresentados como equivalência integral, ponto por ponto, ao documento.

## Arranque da demonstração e remoção do painel anterior

Por pedido explícito seguinte, a conta de teste passa a apresentar o arranque
de um novo TP. O script de reinício arquiva os registos de acompanhamento,
Missão anterior, Core Rank atual, primeiros passos e avisos antigos num único
registo recuperável, antes de preparar o estado inicial. A referência do sino,
materiais e inscrições ficam preservados; não repõe notificações históricas.
As datas de 26/12/2026–23/02/2027 continuam no arquivo da Missão anterior.

A simulação aplica zero de faturação e pontos, Júnior e data de entrada nova
apenas às leituras autorizadas da conta piloto. Nenhum valor oficial da tabela
da equipa é alterado. Mapas mostra zero e um TP (o próprio), sem fabricar uma
organização vazia com zero pessoas. A Missão e Core Rank começam por iniciar;
compromisso, questionário, atividade e competências começam vazios. O mentor
atribuído é preservado, e frequência obrigatória/push ficam desativados.

O modelo anterior deixa de estar na página principal de Onboarding. Os seus
registos permanecem apenas no Histórico da ficha. O Início também deixa de
apresentar a checklist antiga em paralelo com o plano novo.

O teste `scripts/testes-demo-novo-tp.ts` executa o reinício em tabelas temporárias,
verifica o arquivo, a preservação dos dados MyOffice/terceiros/reservas, a Missão
e Core Rank por iniciar, os valores zero, os acessos atuais e a persistência de
novos passos após o reinício. Não faz envios ou alterações em dados reais.
