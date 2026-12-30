# Decisões finais, Elite-Pioneer e Calendário criativo · 26/12/2026

## Decisões aplicadas

- Registos livres, quando o TP quiser. A API de configuração não impõe nem aceita
  ativar uma frequência obrigatória no piloto.
- Toda a linha ascendente atual continua a consultar o Core Rank. As notas e o
  questionário exclusivos de Onboarding mantêm as permissões próprias.
- Só o MyOffice confirma vendas e adesões. A revisão de uma tarefa pelo mentor
  continua distinta da confirmação de resultados.
- Mentor V²: `v2quadrado@gmail.com`, conta existente na equipa e upline direto
  atual da conta de teste.
- Missão iniciada na base real de `zmrlopes@gmail.com` em **26/12/2026**, com
  duração de **60 dias**, até **23/02/2027**, inclusive. Atribuição, configuração
  e início têm eventos persistentes; o início identifica o admin como autor,
  por indicação expressa do utilizador, sem atribuir a ação ao TP.
- Resumo semanal por push ativo na configuração do piloto: **domingo, 10h de
  Europe/Lisbon**, para o TP e liderança atualmente autorizada. Não há email
  nem push por cada submissão. A notificação não contém valores financeiros ou
  bloqueios no ecrã bloqueado; abre o painel que confirma novamente o acesso.
- Cron autenticado, janela de Lisboa no inverno/verão, reserva atómica de envio,
  registo por semana/destinatário, tag estável e até três tentativas na janela.
  Falhas, permissão retirada e ausência de subscrição têm estados próprios.
  A ativação não enviou um push imediato.

## Elite-Pioneer.pdf

Foram lidas as três páginas e verificada visualmente a posição das anotações.
O ficheiro é um calendário de formações de janeiro–março de 2027, não uma nova
escada de patamares. A Jornada mantém as regras anteriores.

- Pioneer Suíça: 29–31 de janeiro; Pioneer Reino Unido: 19–21 de março.
- Comunidade, Core Rank, Consultório, Formadores, Onboarding, salas Blue Monday
  e BTL e webinars por idioma nas datas/horas do PDF, sem extrapolar para abril.
- Sala Blue Monday nos 15 dias de 11–25 de janeiro, às 19h. Sala BTL apenas nos
  16 dias assinalados, de 19 de fevereiro a 12 de março, às 19h conforme a
  confirmação posterior do utilizador.
- Terças e quintas mostram uma única alternativa quando ainda não existe uma
  sessão oficial. Uma fonte real disponível conserva o seu ID, acesso e inscrição;
  uma sessão cancelada não reaparece a partir do PDF.
- Be a Rock identificado como presencial/online; Fátima no Mindset e Porto na
  Convenção. Feriados de 26/28 de março identificados como Sexta-feira Santa e
  Domingo de Páscoa em Portugal, conforme a confirmação posterior.
- As novas atividades estão apenas no piloto, no calendário mensal, próximos
  compromissos, presenciais, pesquisa e sino. Não foram criadas inscrições ou
  ligações de acesso fictícias. Detalhes complementares usam `/admin/calendario`.

## Calendario criativo.pdf

Foram transcritas as 31 páginas, com hash da fonte guardado no JSON e script de
importação reproduzível. São **155 conteúdos**, com cinco entradas independentes
por dia de janeiro de 2027: story às 09h, carrossel às 12h, story às 15h, reel às
18h e story às 21h. Os títulos e instruções provêm do PDF, sem gerar textos novos.

A vista do piloto inclui grelha diária, pesquisa, filtros, copiar sugestão e
progresso privado “Já publiquei”. Os três stories têm IDs distintos por horário.
As marcas são persistentes e idempotentes; a recusa de acesso retira os dados e
falhas preservam a última consulta. Os textos entram também na pesquisa global
e o calendário no sino. Nada é publicado automaticamente nas redes sociais.

O arquivo de 2026 e o ranking anterior mantêm os seus dados e chaves. O admin
mostra o progresso de janeiro do piloto num bloco separado, sem misturar totais.

## Respostas seguintes de 26/12/2026

1. Formadores de 4–6 de janeiro e Onboarding de 22 de janeiro: anunciar a
   existência da sessão às 21h de Lisboa; detalhes e links serão acrescentados
   depois pelo responsável.
2. Sala de dúvidas BTL / Open Season: 19h de Lisboa, vários responsáveis;
   link a acrescentar depois.
3. Sessão TOP: não colocar nada por enquanto, incluindo qualquer data fictícia.
4. Alternativas das terças/quintas: ainda não conhecidas. Continuam por confirmar
   nas datas sem fonte oficial disponível, com uma única sessão por horário.
5. Detalhes Pioneer: ainda não há informação. Manter apenas o que o PDF fornece.
6. Os feriados referem-se a Portugal. Identificar 26/03/2027 como Sexta-feira Santa
   e 28/03/2027 como Domingo de Páscoa, sem alterar as sessões previstas.

A natureza dos feriados foi verificada na
[DGAEP](https://www.dgaep.gov.pt/stap/infoPage.cfm?KeepThis=true&objid=9a36961c-71bc-40de-8ee0-5cdeb2dea832)
e as datas no [calendário de Portugal de 2027](https://www.timeanddate.com/holidays/portugal/2027).
Estas respostas encerram as perguntas anteriores; aguardar informação nova para
os elementos que o responsável indicou que acrescentará depois.

No momento da consulta, a conta de teste tinha duas subscrições push e a conta
do mentor não tinha nenhuma. A vista de acompanhamento inclui agora o botão
existente para ativar notificações no dispositivo do destinatário. A configuração
do serviço no alojamento é indicada ao admin; as chaves não são expostas.

## Verificações

Por indicação de 30/12, o piloto dá prioridade ao acesso Zoom real sobre a
previsão duplicada: tanto sessões sincronizadas do Patrick como formações
criadas manualmente. O webinar oficial das 21h20 substitui a previsão das
21h25. A correspondência usa a atividade/data e, para títulos provisórios,
o mesmo horário (até 15 minutos de diferença). Os registos reais conservam os
seus IDs e inscrições; links pessoais continuam no fluxo de acesso existente.
Uma página de fórum ou um ID manual sem link não são tratados como Zoom real.
Atividades distintas, línguas conhecidas diferentes e anúncios sem substituto
mantêm-se. O calendário mensal e as fontes do resumo/pesquisa/sino partilham
esta seleção, sem apagar registos ou reativar previsões canceladas.

- `scripts/testes-sara-calendarios.ts --db`: conteúdo, datas, identidade,
  privacidade, cancelamentos, progresso e 25 consultas SQL temporárias.
- `scripts/testes-percursos-push.ts --db`: horários de Lisboa, controlo de acesso,
  repetição, deduplicação e 80 consultas SQL temporárias; todos os envios simulados.
- Percursos individuais: 257 consultas SQL temporárias pelo transporte WebSocket
  TLS oficial da Neon (`--db-ws`), após timeout do transporte HTTP. A ligação de
  produção e os critérios das verificações mantêm-se.
- Regressões de calendário, pesquisa global, detalhes, percursos, Core Rank,
  informações, Onboarding, navegação e nova área; TypeScript e build de produção.
