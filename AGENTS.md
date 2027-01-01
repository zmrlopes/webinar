<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

Por indicação de 31/12/2026, tudo o que estava na conta de teste abre a toda a equipa em
01/01/2027. Abre sozinho à hora de `ABERTURA_DASHBOARD_2027` (`src/lib/dashboard-tp-2027.ts`); esta
autorização substitui as restrições “só no piloto / só na conta de teste” das indicações abaixo
sobre menu, Início, pesquisa, calendários da Sara, Marketing, plano 2027, comunidades,
Onboarding/Missão 15K, fichas do mentor, Core Rank novo, ações obrigatórias e Zoom próprio.
`NEXT_PUBLIC_DASHBOARD_2027` (`todos`/`teste`) só serve para ensaios e testes, nunca em produção;
os testes antigos da versão limitada importam `scripts/_piloto.ts`.
Cada TP usa a sua própria ficha (`tpDoPedido`, nunca a conta de teste por omissão) e as
permissões mantêm-se no servidor, em leituras e escritas: Onboarding para o próprio, upline
direto e admin; ficha do mentor para o próprio, mentor/upline atual e admin; Core Rank para
toda a linha ascendente atual. O mentor atribuído fica na ficha de integração; só a conta de
teste o guarda na configuração da Missão. No sino, a primeira visita não anuncia o que já
existia; o upline direto recebe pedidos de ajuda e inícios de Core Rank sem pop-up.
A recolha do MyOffice agrupa quem começou no mesmo dia e para uma semana após o fim.
Resumo semanal só por TP com `pushResumo` ativo, um por destinatário; lembretes push das ações
obrigatórias não existem para a equipa. Abrir não envia nada. Continuam só na conta de teste:
simulação de novo TP, simulação do BLACKFRIDAY e questionário sem gravação.
Correr `npx tsx scripts/testes-dashboard-todos.ts --db` (transação sempre desfeita).
Por indicação de 01/01/2027, a abertura fica agendada para as 07:00 de Lisboa desse dia, avaliada
em cada pedido, sem nova publicação; para adiar, mudar a hora e publicar. “Incentivos” (Gestão do
negócio, só na nova versão) mostra aos TPs apenas `FRASE_INCENTIVOS`, sem prémios, valores ou
dados de 2026, até haver incentivos novos. No admin, a mesma frase fica acima do arquivo.

Por indicação de 01/01/2027, a página “Incentivos” (separador próprio no menu, a seguir ao Core
Rank) mostra barras de progresso por incentivo, só na conta de teste até o utilizador aprovar;
abrir a todos é mudar `INCENTIVOS_2027_PUBLICADOS` (`src/lib/incentivos-2027.ts`) e atualizar a
frase da pesquisa. Até lá, os outros TPs veem só `FRASE_INCENTIVOS` e a API recusa-os (403).
Prémios, metas, datas e casas do bingo ficam em `dashboard_config`
(`incentivos:2027:definicoes:v1`), nunca no código: o repositório é público. Cada incentivo abre e
fecha sozinho pelas datas de Lisboa; fechado mostra os prémios, sem progresso. “Atualizar
dashboard” recolhe vendas próprias do ano, meses, campanhas (até uma semana após o fim) e janelas
de 30 dias; recolha incompleta preserva os valores anteriores e dados em falta não são zero.
Novos TPs são diretos registados em 2027 e não cancelados. Presenças em eventos ainda não têm
fonte: ficam por confirmar. “Valores de exemplo” é só da conta de teste e nunca se grava.
Correr `node --import tsx scripts/testes-incentivos-2027.ts --db`.

Por indicação de 31/12/2026, o Dashboard Negócio do admin passa de ano sozinho e o objetivo
de 2027 é crescer 70% face a 2026 (`dashboard_config.objetivos_negocio`, por ano; 1.7 = +70%).
Na primeira atualização de um ano novo (`src/lib/dashboard-ano.ts`), fecha dezembro com o mês
completo, arquiva Mapas, Linha direta, Incentivos e Core-rank em `ano_<ano>_<separador>` e só
depois abre o ano, numa única transação. Recolha incompleta mantém o ano anterior. O histórico
mensal nunca se apaga; os anos arquivados abrem com `?ano=`. As projeções partem do último ano
completo. Por correção de 01/01/2027, o fator por omissão é o crescimento real de cada atualização
(`fatorAtual`, só métricas com comparação), nunca o objetivo; este fica no separador Objetivos. Não voltar a escrever anos fixos nestes separadores.
Por indicação seguinte, os incentivos e o Core Rank com as regras de 2026 não continuam:
o ano novo abre-os em pausa (`emPausa`), só com o arquivo, até haver incentivos novos. Na área
dos TPs, o Core Rank antigo sai do menu a 02/01/2027 (`coreAntigoTerminado`; dia 1 ainda aceita
o registo de 31/12) e a ligação direta mostra só o histórico próprio, em leitura. Substitui-o o
Core Rank da Sara, que ainda guarda só a conta de teste e exige dados e permissões por TP
antes de abrir. Não apagar registos nem relatórios.
Correr `npx tsx scripts/testes-dashboard-ano.ts`.

Por indicação de 31/12/2026, o pop-up/detalhe de uma formação da equipa mostra sempre o
logótipo da Tropa de Elite, em destaque: Zoom próprio, criadas no admin e formações internas
do calendário (`logoNoDetalhe`). Sessões sincronizadas do Patrick e iCliGo não mudam.

Por indicação de 31/12/2026, `/admin/calendario` mostra o calendário da equipa em grelha
mensal; clicar numa atividade permite retirá-la (só essa data ou também as seguintes com o
mesmo nome) ou editá-la, com Anular e lista “Retiradas” para repor. Por confirmação do
utilizador, retiradas e edições valem para toda a equipa, no calendário, próximos, pesquisa,
sino e cartões de formações; substitui o âmbito de teste dos antigos detalhes. O resto do
piloto não muda de âmbito. Os ajustes são uma camada em `dashboard2027:calendario:detalhes:`
(`calendario-detalhes*.ts`), com versões; nunca apagam fontes, sessões, inscrições ou
lembretes, nem cancelam no Zoom. Retirar uma sessão real não faz voltar a previsão, e o
ajuste segue para a cópia que os outros TPs veem noutra fonte (`equivalentes`). Só as
previsões da Sara e os eventos online/de um dia da equipa mudam de data aqui; sessões, Zoom,
fórum e encontros de vários dias mudam na origem. Editar ou repor fica no sino, sem pop-up.
Reuniões privadas de acompanhamento não aparecem no admin. Correr calendario-detalhes e
calendario-dashboard com `--db` e `node --import tsx scripts/testes-calendario-admin-navegador.mjs`.

Por indicação de 31/12/2026, aplicar `docs/Ordens_Onboarding_Tropa_de_Elite_2027.docx`
sem alterar a estrutura simples de tarefas da Missão 15K do TP. A ficha do mentor em
“Tenho um novo TP, e agora?” é uma página única com cinco reuniões recolhíveis
(`ficha-mentor.tsx`, modelo em `src/lib/guioes-reunioes.ts`), que substituem as sete
etapas, os separadores e a central de intervenção. Não voltar a criar submenus,
questionários ou uma segunda checklist. Os 87 pontos têm IDs estáveis e texto integral
do documento; sequência livre, sem prazos. Tarefas só se marcam com confirmação do
mentor; correspondências com registos anteriores dão contexto, nunca marcam pontos.
Concluir exige data realizada e três campos de feedback, não exige pontos; reabrir
preserva o fecho anterior. Concluir os guiões não conclui a Missão 15K.
Os dados ficam em `estado.guioes15k` da integração (ações `reuniao-*`), só para o mentor
responsável atual e a administração; o próprio TP recebe apenas o feedback fechado e a
próxima data, sem observações nem checklist. Gravação automática em fila, sem indicar
sucesso antes do servidor. Ficha em branco, preto, rosa #C21865 e #FCE7F3. Registos
anteriores ficam no Histórico. Pedidos de ajuda e horários do TP aparecem no topo da
ficha enquanto esperam resposta. Correr `npx tsx scripts/testes-guioes-reunioes.ts`,
integração com `--db`/`--db-ws` e o navegador de integração nos três modos.
Ver `docs/onboarding-guioes-mentor-2026-12-31.md`.

Por indicação seguinte de 30/12/2026, separar o Onboarding do novo TP do
acompanhamento do mentor, só no piloto. O Onboarding é um percurso, não uma
biblioteca: tudo o que lá estiver contribui para a Missão 15K. A página do TP
(`jornada-15k.tsx`, modelo em `src/lib/jornada-15k.ts`) mostra euros/objetivo e
oito etapas: Primeiros passos, Conhecer as ferramentas, Aprender a fazer reservas,
Conseguir os primeiros clientes, Realizar a primeira reserva, 5.000 €, 10.000 € e
Concluir a Missão 15K. Só a etapa atual mostra tarefas e só a próxima tarefa abre;
as seguintes mostram o título e as concluídas ficam recolhidas, mas consultáveis.
Máximo de três tarefas curtas por etapa, com os recursos desse momento. Por indicação
de 31/12/2026, “Ver onde posso vender um destino” é a última tarefa de “Aprender a
fazer reservas”, que fica com quatro (exceção), mantendo o ID `operadores`. Não voltar
a pôr aqui gestão do mentor, questionários repetidos, construção de equipa ou
liderança; estas ficam no Core Rank. Os três acessos do Início e o aviso de
integração foram retirados; o Início mostra só o próximo passo.
As marcas ficam em `estado.jornada` da integração (ação `jornada`), antes ou depois
do arranque pelo mentor; não criar outra checklist. Equivalências explícitas chegam
ao mentor como reporte, nunca validação nem tarefas exclusivas do mentor. Objetivo e
primeira reunião confirmam-se na própria fonte; enviar horários basta para o TP
continuar. Os marcos em euros só se concluem com vendas próprias do MyOffice; dados
em falta não são zero e uma venda confirmada não prende em etapas anteriores.
“Tenho um novo TP, e agora?” é do mentor: “Os meus novos Travel Partners” em cartões
(Em dia / Requer atenção, etapa, euros, próxima ação) e ficha com Resumo (próxima
ação, reuniões, tarefas, bloqueios, observações), Reuniões e tarefas, Competências e
Histórico. As ligações do TP à própria ficha abrem o percurso. Não criar TPs
fictícios. Correr `node --import tsx scripts/testes-jornada-15k.ts`, integração e
orientação com `--db`, e o teste de navegador de integração normal, `--orientado` e
`--visibilidade` (percurso completo). Ver `docs/onboarding-missao-15k-2026-12-30.md`.

Por indicação seguinte de 30/12/2026, colocar a conta de teste a zeros para ver
o arranque de um novo TP e retirar o modelo antigo da página principal do
Onboarding. O novo acompanhamento é a única vista ativa; o anterior fica só
no Histórico, sem cartões, checklists ou formulários duplicados na página.
O reinício usa `scripts/reiniciar-demo-novo-tp.ts --aplicar`, com arquivo integral
das chaves afetadas e transação. Preserva a tabela oficial MyOffice e todos os
outros TPs, reservas, documentos, inscrições e configurações globais. A marca
`dashboard2027:demo-novo-tp:zmrlopes@gmail.com:v1` projeta faturação/pontos zero,
Júnior e entrada nova apenas no piloto; não publica esses valores como oficiais.
Compromisso, questionário, competências e atividade começam vazios; Missão e
Core Rank por iniciar, mentor preservado e envios/cadência desativados. O início
administrativo anterior de 26/12 e prazo de 23/02 ficam no arquivo; este reinício
explícito substitui a obrigação de os conservar como percurso ativo. Manter as
referências do sino, arquivando os avisos antigos sem repor notificações históricas.
Os novos passos continuam a guardar normalmente. Correr também
`npx tsx scripts/testes-demo-novo-tp.ts` (SQL isolado em tabelas temporárias).

Por correção seguinte de 30/12/2026, o utilizador não encontrava o Onboarding
na conta de teste. Mantê-lo visível e acessível no piloto mesmo após a conclusão,
sem redirecionar para Início nem apagar/reiniciar a conclusão ou os percursos.
No Início, três acessos diretos abrem compromisso, tarefas partilhadas/intervenção
e reuniões/guiões/mensagens. Na página Onboarding, mostrar o plano antes dos
registos anteriores. Sem integração iniciada, explicar a ausência de tarefas;
não criar datas ou tarefas fictícias para demonstração. Compromisso e
disponibilidade continuam utilizáveis. A fila e os rascunhos privados mantêm
as permissões do mentor/admin. Correr também o teste de navegador de integração
com `--visibilidade`; `--publicado` verifica só consultas reais, sem submeter,
marcar leituras ou enviar comunicações.

Por indicação de 30/12/2026, executar integralmente o complemento da Sara
`docs/Ordens_Complementares_Dashboard_Tropa_de_Elite.docx`, nas áreas existentes
e no âmbito do piloto. O plano e as verificações estão em
`docs/ordens-complementares-sara-2026-12-30.md`. O utilizador confirmou a Missão
15K, mantendo o início de 26/12/2026 e o fim de 23/02/2027; não reiniciar os
percursos nem modificar as regras oficiais da Jornada/Core Rank. As novas
dependências aguardam revisão antes da ativação nas fichas existentes, preservam
execuções e permitem exceções justificadas. Plano pessoal/compromisso usam o
questionário atual, com proposta do responsável e confirmação do próprio TP.
Os novos campos partilhados são exclusivos do TP, responsável atual e admin;
notas/rascunhos privados não se propagam aos restantes autores ou ascendentes.
Tarefas, intervenções, agenda e guiões usam estado/eventos da integração atual,
com revisão, autoria e idempotência. A agenda é bilateral; confirmar só pela
outra parte, verificar conflitos e projetar o mesmo evento para os participantes
no calendário existente. Reagendar preserva o evento atual até novo acordo;
cancelamentos e reaberturas mantêm histórico. Guiões encerrados só se alteram
com reabertura justificada. Convites e mensagens são preparados para copiar;
nenhum envio automático. Lembretes configurados são do sino; o push semanal
existente mantém as regras. Plano social reutiliza Marketing/stories, e a
duplicação exige um TP direto real e atribuição da liderança, sem permissões
implícitas sobre terceiros. Desenvolvimento de liderança tem ações e revisões,
validação explícita e não altera patamares. Novos ciclos Core do plano revisto
exigem validação da liderança, além dos limites e do início voluntário atuais.
Correr `scripts/testes-integracao-orientada.ts --db`, integração/percursos/Core
com `--db`, navegador de integração normal e `--orientado`, regressões de
calendário, pesquisa, mentor, Onboarding, Jornada, sino e nova área, typecheck e
build; BD e navegadores de teste isolados, sem envios nem dados reais fictícios.

Por indicação seguinte de 30/12/2026, retirar do sino os avisos das 22 formações
da importação inicial Zoom e das previsões que substituíram, preservando os
registos e sem confirmar leituras. A fonte inicial tem `visivel=false`; os
avisos de substituição já existentes são ocultados com a mesma marca, sem
alterar as futuras notificações. Novas formações criadas no Zoom continuam
a aparecer no calendário e no pop-up. Os convites WhatsApp passam também para
o menu lateral, reutilizando a configuração e a API atuais. No início aparecem
Onboarding e Promoções e Marketing; aos 15.000 € próprios importados junta-se
Travel Partner. Os três convites mantêm-se depois dessa conclusão persistente,
também no Início; Onboarding deixa de ser retirado. Core Rank continua oculto
e Leaders conserva a permissão existente. Não alterar convites nem enviar
mensagens. Continuar só no piloto. Correr informações/comunidades e calendário
com `--db` isolado, navegador `--comunidades` e `--zoom-proprio`, typecheck/build.

Por indicação seguinte de 30/12/2026, as reuniões reais importadas do Zoom
próprio substituem as cópias já anunciadas no calendário, sem apagar fontes,
inscrições ou histórico. Cada ocorrência mantém a sua data; não juntar os
dias de uma série. Todas estas reuniões mostram o logótipo da Tropa de Elite,
incluindo no telemóvel, na agenda e nos detalhes. Por esclarecimento seguinte,
só as formações já existentes na importação inicial ficam sem pop-up, também
nos avisos guardados; por indicação posterior, saem também do sino. Uma nova formação
agendada pela Sara no Zoom entra no calendário e abre o pop-up habitual de
novidade, com confirmação individual de leitura. A referência imutável dos IDs
iniciais fica em `zoom:conta:sessoes-iniciais:v1`; sincronizações e novas visitas
nunca acrescentam IDs a esta referência. A primeira importação completa de uma
ligação nova cria-a na mesma transação. Avisos de retirada/substituição do
calendário também ficam informativos, sem confirmação automática de leitura.
Manter o âmbito da importação na conta de teste. Correr os testes de calendário
e informações/comunidades com `--db` isolado, o teste de navegador
`scripts/testes-notificacoes-popup.mjs --zoom-proprio`, typecheck e build.

Por confirmação seguinte de 30/12/2026, a conta Zoom própria importa todas as
reuniões agendadas dessa conta, sem prefixo obrigatório no título. Ligar em
`/admin/zoom` com Account ID, Client ID e Client Secret, só no servidor e nunca
devolvidos pela API. A primeira importação completa valida as credenciais antes
de as guardar. Enumerar todos os anfitriões/páginas, consultar os detalhes e
tratar cada ocorrência recorrente pela identidade estável, sem inventar datas
para reuniões sem horário fixo. Publicar as sessões no fluxo existente apenas
para a conta de teste, com `tipo=formacao`, sem comunicações adicionais.
Usar IDs externos `zoom-proprio:`; a sincronização e as presenças do Patrick
não lhes tocam. Datas/acessos/cancelamentos são geridos no Zoom, preservando
UUIDs de sessões, inscrições e histórico; atualizar o link de entrada existente
quando o Zoom o altera. Webhooks autenticados desencadeiam consulta da fonte
atual após a resposta, evitando reverter dados por eventos atrasados. O cron
`/api/cron/zoom`, autenticado, reconcilia a cada cinco minutos. Consultas
incompletas ou falhas não publicam resultados parciais nem cancelam sessões.
Transações e exclusão mútua evitam importações concorrentes. Recusar eventos
de outra conta. Correr `scripts/testes-zoom-conta.ts --db` e os testes do webhook,
calendário, destinatários de formações, nova área, typecheck e build. Testes de
BD usam tabelas temporárias/savepoints e uma chave de exclusão própria do teste.

Por indicação de 30/12/2026, preparar o endereço público de receção da conta
Zoom própria em `/api/webhooks/zoom` para validar a aplicação no Marketplace.
O admin configura o Secret Token em `/admin/zoom`, protegido pela autenticação
existente; nunca devolver o segredo ou registá-lo em logs. Também pode usar
`ZOOM_WEBHOOK_SECRET_TOKEN` no alojamento. Responder ao desafio CRC oficial;
os avisos exigem assinatura HMAC válida e timestamp recente. Guardar só as
referências autenticadas de reunião criada/alterada/eliminada numa fila
idempotente em `dashboard_config`, sem links privados, participantes ou títulos.
Esta etapa prepara a ligação: não ativa ainda a importação do calendário,
não altera sessões/inscrições/Patrick nem envia comunicações. Identificar isso
no admin até configurar a sincronização no passo seguinte. Correr
`scripts/testes-zoom-webhook.ts`, também com `--db` temporário isolado,
regressões de calendário, nova área, typecheck e build antes de publicar.

Por indicação de 30/12/2026, no piloto, os separadores do negócio são Maps,
Projeções, Via comercial e Via liderança, por esta ordem. A via comercial
reúne Coordenador (Especialista/Pro/Elite); a liderança mostra o próximo patamar
e requisitos de equipa, conservando o destino `vista=patamar` e os cálculos.
No Início, o calendário compacto fica dentro da coluna de conteúdo, à direita
do menu no computador; manter navegação adaptada ao telemóvel. Retirar do
Início o aviso do relatório Core Rank antigo, preservando o arquivo e histórico.
Retirar Destino do dia do menu, pesquisa e entrada do piloto.

Por indicação de 30/12/2026, no calendário do piloto, uma sessão com acesso Zoom
configurado (API do Patrick ou formação manual) prevalece sobre a previsão
duplicada sem acesso. Reconhecer os títulos oficiais e os horários provisórios
da mesma atividade/data, incluindo o webinar das 21h20 face à previsão das 21h25.
Manter os IDs, destinatários, inscrições e o fluxo de acesso da sessão real;
as leituras só recebem um indicador de acesso, nunca o link Zoom privado.
A mesma prioridade aplica-se ao calendário mensal, resumo, agenda, pesquisa e
sino através das fontes partilhadas. Preservar outras atividades, horários e
línguas distintos; previsões sem sessão real continuam anunciadas. Cancelamentos
não fazem reaparecer previsões substituídas. Restantes contas conservam a vista
anterior. Correr testes Sara/calendário/pesquisa/detalhes, também com `--db`
temporário isolado, fórum, informações, nova área/navegação, typecheck e build.

Por correção de 30/12/2026, conservar no piloto o visual e as três calculadoras
anteriores: pontos virtuais, comissão/pontos de uma venda e objetivo de comissão
com repartição entre vendas e TPs. Atualizar apenas as regras necessárias:
taxas diretas de 2027, ajuda opcional pela data/patamar/categoria comercial e
bónus elegíveis de 50 € explicitamente selecionados, sem 80 € ou pontos por adesão.
Percentagens continuam editáveis em cenários manuais; a referência inicial de
60% é um exemplo, não a qualificação importada da conta. A conversão aproximada
dos pontos virtuais mantém a regra existente. As calculadoras não precisam de
consultar o perfil privado para simular. Restantes contas mantêm as suas regras.
Correr os três testes `scripts/testes-calculadora-*.ts`, o teste de navegador
do plano 2027, regressões do negócio/nova área/navegação, typecheck e build.

Por indicação de 23/12/2026, implementar o documento da Sara
`docs/Dashboard_Tropa_de_Elite_2027_Requisitos.docx` por tarefas, uma de cada vez,
apenas na conta de teste definida em `src/lib/demo.ts` (`zmrlopes@gmail.com`).
A primeira entrega reorganiza Início, menu e acessos rápidos conforme o documento,
com verde tropa, verde escuro, dourado, rosa e marfim, preservando o logótipo.
Os destaques de eventos passados saem do dashboard e da contagem de pendentes,
pelo último dia do evento em Lisboa; não apagar respostas ou histórico.
O piloto e o menu estão em `src/lib/dashboard-tp-2027.ts`; não abrir esta alteração
aos restantes TPs. A jornada mantém as regras e os dados atuais. Os novos
acompanhamentos de Core Rank são tarefas seguintes, a esclarecer uma de cada vez. Correr também
`npx tsx scripts/testes-dashboard-tp-2027.ts` e
`npx tsx scripts/testes-avisos-sondagens.ts`.

Por confirmação de 23/12/2026, a segunda entrega do dashboard da Sara integra
o calendário mensal compacto no Início, imediatamente abaixo da jornada,
apenas em `zmrlopes@gmail.com`. Os próximos compromissos incluem todas as
atividades disponíveis ao TP, também sem inscrição e de meses seguintes,
assinalando as inscrições existentes. Reutilizar a API, fontes, destinatários
e fluxo de inscrição do calendário completo; não criar inscrições paralelas.
Dias mostram todas as atividades; abrir uma atividade permite ver detalhes,
acesso/inscrição quando disponível e adicionar ao calendário pessoal.
Atualizações e falhas preservam a última consulta; voltar à janela atualiza
o estado. Calendário completo mantém as vistas e filtros existentes.
Correr também `npx tsx scripts/testes-calendario-dashboard.ts` e a variante
`--db`, que verifica os destinatários em tabelas temporárias isoladas.

Por confirmação de 23/12/2026, a terceira entrega implementa ações obrigatórias
apenas para `zmrlopes@gmail.com`. O admin gere-as em `/admin/acoes-obrigatorias`:
tipo, conteúdo, prioridade, dias de início/fim em Lisboa, ativação, cancelamento,
versões, conclusões e histórico. Nenhuma ação existente passa a obrigatória
automaticamente. A criação e a ativação não enviam comunicações; o botão de
lembrete push é manual, só para a conta de teste e apenas enquanto pendente.
Os pop-ups impedem navegar até concluir cada ação por ordem de prioridade/prazo.
Leituras exigem confirmação; formulários externos usam autodeclaração explícita.
Sondagens e inscrições internas são verificadas nas fontes existentes.
Nas formações opcionais, aceitar “Vou participar” (inscrição real) ou
“Não tenho disponibilidade” (só uma decisão, sem inscrição). As conclusões são
privadas, persistentes e por versão; pedidos novos mantêm o histórico anterior.
O questionário anónimo na conta de teste continua sem guardar respostas: quando
aberto pelo pop-up, guarda apenas a conclusão privada da ação e versão certas.
Ações expiradas, canceladas ou com fonte retirada deixam de bloquear. Erros
técnicos permitem acesso temporário nesta visita sem marcar a ação concluída;
voltar à janela e atualizar a página verificam novamente o estado do servidor.
Correr `npx tsx scripts/testes-acoes-obrigatorias.ts` e a variante `--db`, que
repete as consultas numa transação com tabelas temporárias isoladas, sem envios.

Por confirmação de 23/12/2026, a quarta entrega integra a pesquisa global
“O que procuras?” no topo de todas as secções, apenas para a conta de teste.
Sugestões sem Enter, categorias, relevância, acentos, sinónimos e gralhas;
cada resultado mostra título, resumo, categoria, caminho e acesso direto.
Usar as secções existentes, o catálogo atual de aulas disponíveis e os seus
resumos, documentos publicados/prontos e fragmentos de texto, comunicados
publicados, FAQ/catálogo aprovado dos operadores e atividades futuras do
calendário com os destinatários atuais. Não limitar estas atividades aos
quatro destaques do Início. Comunicados antigos abrem o conteúdo escolhido,
verificando novamente a publicação; eventos abrem o detalhe e fluxo existentes.
Reutilizar os links privados de documentos. Não indexar históricos privados
de leads/reservas/propostas ou dados de outras contas. A API confirma a conta
de teste antes de ler fontes e verifica a pertença à equipa. Falhas de fontes
identificam uma pesquisa incompleta e permitem repetir. Não guardar termos
pesquisados nem ativar analítica nesta fase. Novos acompanhamentos e regras
de onboarding/Core Rank continuam tarefas seguintes. Correr também
`npx tsx scripts/testes-pesquisa-global.ts` e a variante `--db`, com tabelas
temporárias isoladas e sem alterar os dados reais.

Por confirmação de 23/12/2026, a quinta entrega acrescenta o acompanhamento
de Onboarding à conta de teste, preservando os cinco primeiros passos e as
chaves existentes. Faturação própria acumulada desde a entrada do TP na
iCliGo, importada do MyOffice pela importação da equipa (`equipa_afiliados.vendas`);
nunca usar o total próprio + equipa de Mapas, nem valores declarados nos
pontos de situação. Meta intermédia de 10.000 € e meta do percurso de 15.000 €;
data de início em `data_registo`. Dados ausentes não equivalem a zero. A ficha
mostra a data de atualização; o CSV atual não traz quantidade/lista de reservas,
que permanecem explicitamente indisponíveis em vez de serem inferidas.
Inclui guião de integração, tarefas práticas de formação/operadores/propostas/
follow-up, dúvidas, bloqueios, pedido de apoio e próximos passos. Apenas o
próprio TP assinala as novas tarefas; upline e admin podem registar orientações.
Acompanhamento e histórico visíveis só ao próprio TP de teste, ao seu upline
direto atual e ao admin. A vista do upline está no detalhe do TP em
“Tenho um novo TP, e agora?”; o admin usa `/admin/onboarding`. Esta exceção dá
acesso só ao acompanhamento da conta de teste, sem publicar o piloto para o
upline ou para os restantes TPs. Resolver a relação atual no servidor também
nas escritas; uma mudança de upline retira o acesso ao anterior. Atualizar ao
voltar à janela e a cada minuto enquanto visível; erros preservam os dados,
mas uma recusa de acesso retira-os do painel. Registos e correções guardam
autor, data e versões; só o autor corrige, com controlo de versão e pedidos
idempotentes. Corrigir uma nota antiga não substitui o último ponto de situação
do TP. Não enviar comunicações, alterar grupos WhatsApp ou promover de patamar;
Core Rank mantém as regras atuais até à próxima tarefa. Correr
`npx tsx scripts/testes-onboarding-tp.ts` e `npx tsx scripts/testes-onboarding-tp.ts --db`
(tabelas temporárias isoladas, sem dados reais ou envios).

Por confirmação de 25/12/2026, as dúvidas restantes do documento da Sara foram
reunidas e respondidas em conjunto. Continuar a implementar as decisões aprovadas,
sem voltar a perguntar por cada entrega. O piloto continua apenas na conta de
teste de `src/lib/demo.ts`. O novo Core Rank pode ser iniciado por opção do TP,
em paralelo com o Onboarding; conta 5.000 € de vendas próprias e 2 novos TPs
diretos importados do MyOffice nos 60 dias iniciados nesse percurso. Check-ins
livres, sem frequência obrigatória ou estados de atraso por ausência de registo.
Toda a linha ascendente atual e o admin podem consultar o acompanhamento e
registar orientações; só o TP declara atividade. Resolver a hierarquia atual no
servidor também nas escritas, tratando ciclos e retirando o acesso aos anteriores.
Depois da conclusão ou do prazo, pode começar outro percurso com contagem separada,
sem sobrepor dias já contados. O MyOffice filtra dias inteiros: uma conclusão
confirmada com resultados de hoje permite iniciar o seguinte a partir de amanhã.
O desafio 2026 fica no arquivo do piloto, preservando dados, relatórios e exportações;
os restantes TPs mantêm o Core Rank atual. Versões, autor, data e pedidos idempotentes
mantêm as correções rastreáveis, sem somar versões nem confundir declarações com
resultados confirmados. Os resultados de cada intervalo são recolhidos pelo fluxo
existente de Atualizar dashboard do admin; falhas preservam os últimos dados.

Na mesma confirmação, o Onboarding desaparece do menu e do acesso inicial do TP
após atingir 15.000 € próprios importados, com conclusão persistente e um aviso
na plataforma para o upline direto atual. Preservar primeiros passos e histórico,
acessíveis no acompanhamento autorizado; não alargar o Onboarding à linha indireta.
As novas atividades continuam a ser geridas apenas pelo admin, nas fontes e no
fluxo de inscrições existentes. O sino do piloto reúne novas informações publicadas,
atualizações de calendário, documentos, aulas, FAQ, notícias, frase, orientações
e convites dos grupos, além dos pendentes. Leituras privadas por conta; não dar
ações obrigatórias como concluídas ao ler um aviso. Os ascendentes veem apenas os
avisos do acompanhamento autorizado da conta de teste; a conclusão do Onboarding
é comunicada só ao upline direto atual. Não acrescentar envios por email, push ou
WhatsApp: a pergunta respondida refere-se ao sino dentro da plataforma.

Os cinco grupos são Onboarding, Core Rank, Promoções e Marketing (um único),
Travel Partner e Leaders, com convites atualizáveis em `/admin/comunidades` e
histórico de versões. Não inferir convites novos a partir dos antigos Welcome
Aboard. Onboarding deixa de aparecer após a conclusão; Core Rank acompanha a
escolha do percurso; Leaders mantém as permissões de líder existentes. Não
adicionar pessoas, enviar mensagens ou arquivar grupos no WhatsApp. O novo
acompanhamento do admin está em `/admin/core-rank-acompanhamento`. Correr também
`npx tsx scripts/testes-core-rank-acompanhamento.ts` e
`npx tsx scripts/testes-informacoes-comunidades.ts`, ambos com a variante `--db`
(transação e tabelas temporárias isoladas, sem dados reais ou envios).

Por indicação de 26/12/2026, concluir as pendências possíveis do documento da Sara.
O calendário do piloto tem descrição, formador/responsável, formato e local,
com gestão em `/admin/calendario` e API admin protegida, versões e pedidos
idempotentes. Os detalhes são complementos dos mesmos registos, nunca um novo
calendário: datas, cancelamentos, destinatários, acessos e inscrições mantêm as
fontes e os fluxos existentes. Reutilizar os detalhes nas vistas do calendário,
pesquisa, sino e ficheiro iCalendar, apenas para a conta de teste. Campos sem
fonte identificam-se como por confirmar, sem inventar responsáveis ou descrições.
Falhas preservam a última consulta também na vista completa do piloto.

Promoções e Marketing reúne campanhas publicadas, materiais, guiões e formações
na secção `marketing`, exclusiva do piloto na navegação e na API. Usar só
documentos prontos/publicados, comunicados visíveis e aulas/cursos disponíveis;
reutilizar links privados e o acesso original aos comunicados. Não criar
promoções, descontos, validades, publicações ou históricos de clientes paralelos.
A pesquisa local não guarda termos. Falhas identificam as fontes incompletas,
preservam os últimos materiais consultados e permitem repetir; a recusa de
acesso retira os dados do painel. Os convites WhatsApp foram fornecidos e
guardados na configuração existente em 26/12, sem os publicar no código.

A lista e a quantidade de reservas do Onboarding continuam explicitamente
indisponíveis: nem o CSV da equipa nem os volumes/médias por subárvore constituem
uma lista individual confirmada. Não inferir reservas a partir das médias.
Correr também `npx tsx scripts/testes-calendario-detalhes.ts` e
`npx tsx scripts/testes-marketing-piloto.ts`, ambos com `--db` em tabelas
temporárias isoladas. As verificações de BD das ações obrigatórias e do
BLACKFRIDAY foram concluídas em 26/12; para este último, quando a ligação TCP
for recusada no ambiente local, usar `node --import tsx scripts/testes-blackfriday-neon.mjs`
(Node 24+, transporte TLS WebSocket oficial, mesmo schema de teste isolado).
Não alterar a ligação ou os critérios de produção para executar testes.

Por indicação de 26/12/2026, executar também o segundo documento da Sara,
`docs/Ordens_Dashboard_Tropa_de_Elite.docx`, avançando com tudo o que estiver
definido e reunindo as questões restantes numa única lista no fim. O piloto
continua apenas em `src/lib/demo.ts`; a Jornada e os patamares não mudam.
O plano e as dúvidas estão em `docs/ordens-dashboard-sara-2026-12-26.md`.
A Missão 10K tem configuração/início próprios até 60 dias e meta de 10.000 €;
não muda a saída do grupo Onboarding aos 15.000 € próprios importados.
O novo registo individual é único por TP/data e partilhado pelos percursos,
com dois dias por pedido, referências internas únicas, cancelamentos,
versões/idempotência e separação de declarações/resultados MyOffice.
Não recolher dados ou documentos de clientes. Sem informação não é zero.
Admin atribui mentor da equipa e confirma o início; o próprio TP começa.
Questionário, tarefas por fase, metas ajustáveis, revisão por amostra de tarefas,
ações acordadas e resumo semanal estão em `/admin/acompanhamento` e nos painéis
autorizados. Mentores atribuídos recebem só acesso ao acompanhamento do piloto;
resolver permissões atuais também nas escritas. A linha indireta mantém apenas
o Core Rank, sem questionário ou notas exclusivas de Onboarding.
Manter inicialmente os check-ins livres e os envios externos desativados,
conforme decisões anteriores, até serem respondidas as diferenças entre os
documentos. Frequência diária/de dois dias e estados estão configuráveis.
Vendas/adesões oficiais continuam exclusivamente MyOffice; validar uma tarefa
por amostra não valida uma venda. Resultados Core Rank posteriores aos 60 dias
têm recolha suplementar própria, cortada antes de um novo percurso, e não
substituem os resultados no prazo. Histórico anterior não é apagado e o mesmo
dia não volta a somar na projeção Core Rank. Correr também
`npx tsx scripts/testes-percursos-individuais.ts` e
`npx tsx scripts/testes-core-rank-fora-prazo.ts`, ambos com `--db` isolado,
além dos testes existentes de Core Rank, Onboarding, Jornada e nova área.

Por respostas explícitas de 26/12/2026, as cinco dúvidas do segundo documento
ficaram resolvidas: check-ins quando o TP quiser, toda a linha ascendente atual
consulta o Core Rank, só MyOffice confirma resultados, resumo por push ao domingo
às 10h de Lisboa. O mentor V² é `v2quadrado@gmail.com`. Por indicação “começa já”,
a Missão da conta de teste foi configurada e iniciada pelo admin em 26/12/2026,
durante 60 dias, até 23/02/2027; conservar autoria administrativa e histórico.
Não voltar a pedir confirmação destas decisões. Não ativar cadência obrigatória.
O resumo usa `/api/cron/percursos`, com autenticação de cron, janela Europe/Lisbon,
destinatários atuais do piloto/mentor/linha ascendente, registos únicos por semana
e destinatário, repetição limitada e tag estável. Não enviar por cada check-in,
não enviar email e não pôr números financeiros ou bloqueios no ecrã bloqueado.
Ativar notificações exige permissão do próprio dispositivo; reutilizar o botão
existente no acompanhamento. Não substituir as chaves VAPID existentes.

Na mesma indicação, integrar `docs/Elite-Pioneer.pdf` e
`docs/Calendario criativo.pdf`, apenas no piloto. O primeiro é um calendário de
formações janeiro–março de 2027: Pioneer Suíça 29–31/01, Pioneer Reino Unido
19–21/03, sessões e salas das datas do PDF. Não altera patamares. Horas, acessos,
responsáveis, Sessão TOP e feriados sem confirmação não podem ser inventados.
Terças/quintas têm uma só sessão, escolhida pelas fontes oficiais quando
disponíveis; fontes reais conservam IDs, destinatários e inscrições. Sessões
canceladas não reaparecem como sugestões do PDF. O complemento está em
`src/lib/calendario-sara-2027.ts`; os restantes TPs mantêm o calendário anterior.
O criativo tem 31 dias e 155 conteúdos em janeiro, cinco por dia, com três stories
distintos por horário. Transcrição em `src/lib/calendario-criativo-sara.json`,
script de importação e hash da fonte. A nova vista, API e marcas são exclusivas
do piloto; arquivo/ranking/chaves de 2026 mantêm-se. Não publica nas redes.
O estado e as perguntas que os PDFs deixam em aberto estão em
`docs/sara-calendarios-decisoes-2026-12-26.md`. Correr também
`npx tsx scripts/testes-sara-calendarios.ts --db` e
`npx tsx scripts/testes-percursos-push.ts --db`, com tabelas temporárias e
pushes simulados, além das regressões existentes.
Se o transporte HTTP da Neon expirar na verificação longa dos percursos, usar
`npx tsx scripts/testes-percursos-individuais.ts --db-ws`: mesmas consultas e
comparações, numa transação temporária pelo WebSocket TLS oficial, só nos testes.

Por respostas seguintes de 26/12/2026 sobre os PDFs, Formadores de 4–6/01 e
Onboarding de 22/01 ficam anunciados às 21h de Lisboa, com os detalhes e links
a disponibilizar depois pelo responsável. Sala BTL / Open Season fica às 19h,
com “Vários responsáveis” e link ainda não fornecido. Não acrescentar Sessão TOP.
As alternativas de terça/quinta e os detalhes Pioneer continuam por confirmar;
não voltar a perguntar até haver informação nova. Os feriados assinalados são
de Portugal: Sexta-feira Santa em 26/03/2027 e Domingo de Páscoa em 28/03/2027,
sem cancelar automaticamente sessões. Manter IDs, destinatários, inscrições e
o limite de visibilidade à conta de teste.

Por indicação de 27/12/2026, o sino do piloto começa sem notificações históricas
ou soma dos antigos pendentes. A referência inicial por fonte fica nas chaves
`dashboard2027:sino:<email>:v2:`, preservando as chaves anteriores. Inicializar
esta referência no lançamento e confirmar todas as fontes. Só conteúdos novos
ou novas versões entram na fila, com os mais recentes primeiro. O dashboard
fica bloqueado até confirmar explicitamente “Li / vi” cada informação; abrir
não marca leitura. Sondagens e questionários exigem resposta nas fontes atuais,
sem botão de leitura como alternativa. O questionário anónimo de teste guarda
só a conclusão privada da notificação certa, nunca respostas. Leituras e
respostas retiram a notificação da fila sem apagar histórico. Mantém-se a
exceção temporária perante erros técnicos, sem concluir nada. Atualizar de
15 em 15 segundos enquanto visível e ao voltar à janela. Continuar apenas
na conta de teste; correr `scripts/testes-informacoes-comunidades.ts`, também
com `--db`, e as regressões de ações obrigatórias, avisos, dashboard e nova área.

Por autorização de 27/12/2026, publicar para toda a equipa apenas o sino e os
pop-ups de novas informações, com confirmação individual de leitura e respostas
verificadas nas fontes existentes. A API confirma a pertença à equipa antes
de consultar fontes; calendário usa os destinatários da própria conta. Não
alargar o menu, pesquisa, Onboarding, Missão, Core Rank novo, comunidades ou os
calendários da Sara. Os acompanhamentos privados mantêm as permissões atuais.
Preservar leituras e histórico por conta. Preparar a referência das contas no
lançamento com `scripts/inicializar-notificacoes-equipa.ts --aplicar`, depois
da verificação `--verificar-bd` em tabelas temporárias; não redefinir referências
existentes nem gerar avisos dos conteúdos antigos. A primeira visita de uma
conta nova começa em silêncio. Correr também o teste de Chrome
`node scripts/testes-notificacoes-popup.mjs --equipa` e as regressões existentes.

Por correção de 30/12/2026, notícias e frase do dia (fontes `noticia` e `frase`)
não abrem pop-ups nem bloqueiam o dashboard, incluindo avisos já guardados.
Continuam no sino e nas secções existentes, com leitura explícita opcional no
sino; não marcar como lidas automaticamente nem apagar histórico. A fila e a
contagem do pop-up consideram só as restantes informações. Esta correção
aplica-se ao sino já publicado para toda a equipa, preservando os pop-ups de
comunicados, formações, sondagens e questionários. Verificar
`node scripts/testes-notificacoes-popup.mjs --informativas`, também com `--equipa`.

Por correção de 28/12/2026, o calendário no Início do piloto é o calendário
completo já existente, imediatamente abaixo da Jornada. Reutilizar
`CalendarioConsultor` sem `compacto`, com as mesmas vistas, filtros, fontes,
destinatários, detalhes e inscrições. Esta correção substitui a apresentação
compacta no Início, sem publicar o restante piloto para os outros TPs.
Os cinco convites WhatsApp continuam guardados; a visibilidade segue as regras
já aprovadas de Onboarding, adesão ao Core Rank e permissão de Leaders.

Por simplificação seguinte de 28/12/2026, a apresentação do calendário no
Início do piloto fica mais pequena no PC, sem a descrição de apresentação e
sem a legenda de categorias. Reutilizar o calendário existente em modo
`simplificado`, com largura limitada, células menores e acesso a todas as
atividades do dia através de “+N mais”. Manter as vistas, detalhes, fontes e
inscrições; a secção própria do calendário conserva os controlos completos.

Por correção seguinte de 28/12/2026, as notificações de formações e atividades
mostram apenas o detalhe da atividade dentro do próprio pop-up, com confirmação
individual de leitura. Não montar o calendário completo nem abrir um segundo
diálogo dentro da notificação. Reutilizar os detalhes e o fluxo de inscrição
existentes; confirmar a leitura não deve deixar nenhuma janela por trás.
Verificar também `node scripts/testes-notificacoes-popup.mjs --formacao`, com
e sem `--equipa`, além das regressões de comunicados e do calendário completo.

Por indicação explícita de 17/11/2026, os pedidos de alterações incluem
publicá-las, depois das verificações, para o utilizador as poder ver logo.
Publicar no branch ligado ao Vercel e confirmar o estado da publicação.

Por correção explícita de 29/12/2026, a lista de convites WhatsApp do piloto
mostra Onboarding, Promoções e Marketing e Core Rank antes dos 15.000 € próprios
importados. A conclusão persistente de Onboarding troca apenas esse convite
por Travel Partner (geral); Promoções e Marketing e Core Rank mantêm-se.
Core Rank não exige começar um percurso para mostrar o convite e abrir/aderir
ao grupo não inicia o percurso. Leaders conserva a permissão atual. Uma única
entrada por grupo, com título e ligação identificados; preservar convites,
versões, histórico e âmbito de teste. Os componentes de comunidades e aviso de
integração no Início usam chaves distintas; voltar do Onboarding não pode manter
a lista antiga ao lado da atualizada. Correr os testes de informações/comunidades
também com `--db` e `node scripts/testes-notificacoes-popup.mjs --comunidades`.

Por correção seguinte de 29/12/2026, retirar Core Rank da lista de convites
WhatsApp do piloto em todas as fases, incluindo com percurso já iniciado.
Antes dos 15.000 € próprios importados, mostrar Onboarding e Promoções e
Marketing; depois, Promoções e Marketing e Travel Partner. Leaders mantém a
permissão existente. Preservar a configuração e o histórico do convite retirado;
esta correção não altera o menu nem o acompanhamento do percurso Core Rank.

Por indicação seguinte de 29/12/2026, os comunicados recentes no Início do
piloto passam a slides no telemóvel, com deslize horizontal e controlos de
anterior/seguinte. No PC mantêm a apresentação existente. Os comunicados novos
continuam a aparecer primeiro no pop-up obrigatório e, após leitura, conservam-se
na secção Comunicados, que mantém a lista completa. Usar o mesmo conteúdo e a
API atual; não marcar leitura ao deslizar. O modo de slides só se aplica ao
Início, sem alterar o pop-up nem a secção própria. Verificar também
`node scripts/testes-notificacoes-popup.mjs --slides`.

Por indicação de 29/12/2026, o visual Core Rank do piloto segue a referência
`https://claude.ai/artifact/KMAjehKbZu3fRFQgp9hfXr#play-15dd8cd198dd`, observada
no separador Chrome do utilizador: “O que fazer hoje”, painel verde com as duas
metas, seis contadores, apoio/resultados laterais e marcos até ao dia 60.
Os controladores de Core Rank e atividade são reutilizados; contadores alteram
só o campo escolhido do mesmo dia, preservando revisão, referências, formações
e tarefas. Por correção seguinte de 29/12, seguir só a apresentação nova da Sara,
sem reintroduzir o painel antigo nas consultas. Nova reserva abre referência e
valor no próprio cartão; Novo TP abre só a referência. Preciso de ajuda regista
um pedido genérico com um toque; os detalhes são opcionais no cartão. Reutilizar
a API de atividade partilhada, preservando
os restantes campos, versões e idempotência, também após resposta perdida e
atualização. Correções ficam num formulário simples por dia nas consultas.
Consultar outro percurso não muda os indicadores nem os botões do percurso atual.
Não gravar ao abrir. Só o TP grava; não ativar percursos, notificações ou cadência
automaticamente. Valores ausentes aparecem por registar, nunca como zero. Só
MyOffice confirma as duas metas; marcos e reuniões são sugestões. Questionário,
histórico, correções, resumo e arquivo 2026 ficam recolhidos, acessíveis.
Restantes TPs conservam a vista atual; Jornada, permissões e critérios não mudam.
Correr `node --import tsx scripts/testes-core-rank-dia.ts`, o teste de navegador
`node --import tsx scripts/testes-core-rank-dia-navegador.mjs` e as regressões
de Core Rank, atividade partilhada, percursos, Onboarding, Jornada e nova área,
incluindo as variantes de BD isoladas dos percursos e do Core Rank.

Por indicação de 28/12/2026, executar `docs/Ordens_Tenho_um_Novo_TP_Dashboard.docx`.
O novo modelo de “Tenho um novo TP, e agora?” está em `integracao-tp`, com sete
etapas por pessoa, reuniões, tarefas, competências, bloqueios, pausas e histórico.
O piloto da lista é exclusivo da conta de teste e da administração; o mentor
atual da conta de teste recebe só a exceção dessa ficha. A conta de teste gere
apenas os seus diretos/atribuídos atuais; não abrir a vista própria aos outros
TPs. Admin usa `/admin/acompanhamento`, sem duplicar o painel dos percursos.
Concluir etapa recolhe-a e abre a próxima pendente; reabrir exige motivo e
preserva as ações. Integração concluída sai de ativos mas os percursos ativos
continuam no seu filtro. Preservar os 42 checks anteriores no Histórico;
reativar com data e motivo, sem reinício automático. Só equivalências explícitas
se sincronizam, sem inferir autonomia ou reuniões. Questionário e atividade
reutilizam o registo individual, sem duplicar dados. Check-ins continuam livres,
MyOffice continua a única confirmação de resultados e a Jornada não muda.
Alertas começam desligados, são configuráveis pelo admin e limitados no servidor
à hierarquia/atribuição atual. Não criar envios externos por registo; manter o
resumo semanal existente. Notas de gestão só ao autor/admin; recusas de acesso
retiram dados. Plano e fontes em `docs/integracao-mentor-2026-12-28.md`.
Correr `node --import tsx scripts/testes-integracao-tp.ts --db` (ou `--db-ws`),
`node --import tsx scripts/testes-integracao-navegador.mjs` e as regressões de
mentor, percursos, Core Rank, Onboarding, Jornada, notificações e nova área.

Por confirmação de 29/12/2026, atualizar “O meu negócio” com o plano 2027,
apenas no piloto. Fontes: 17 prints de 22/12 e `docs/referencias/iCliGo Help Center.pdf`
(FAQs de 23/12), consolidadas em `docs/plano-carreira-2027-decisoes-2026-12-29.md`.
A data da reserva determina o regime: antes de 01/01/2027 conserva a taxa antiga.
As taxas diretas novas são 60/61/63/67/72/76/79/80%; pontos e diferenciais da
carreira mantêm-se. Especialista/Pro/Elite exigem 400/750/1250 pontos pessoais
com check-out num ciclo e atribuem 70/72/75% só no ciclo seguinte. O ciclo começa
na renovação de cada conta; abaixo de 400 volta à taxa de carreira no seguinte.
Nas vendas próprias usa a maior taxa válida, sem somar; a via comercial não
entra nos diferenciais da equipa. Datas de renovação oficiais prevalecem; as
simulações permitem ajustar as datas anuais, incluindo anos bissextos.
O bónus de 50 € exige as quatro condições da FAQ: novo TP direto com 5K de
reservas nos primeiros 30 dias, patrocinador com 10K de reservas próprias nos
365 dias após essa adesão, e check-outs elegíveis que perfaçam ambas as metas.
Não confirmar este bónus com totais acumulados nem somar uma simulação aos mapas.
As Calculadoras do piloto usam o modelo novo, sem os antigos 80 € + um ponto
automático por TP. Os objetivos só incluem bónus elegíveis de 50 € quando
explicitamente selecionados. A estimativa de pontos por venda mantém margem
líquida / 200, sem a tratar como confirmação do MyOffice. A via comercial só
se aplica a partir de Coordenador, sem promover a carreira pelos pontos simulados.
Anuidade europeia de 300 €, adesão de 349 €, sem mínimo anual obrigatório de
vendas; custos em cenários são opcionais e identificados. Não usar os 44.400 €
do print enquanto a empresa não os confirmar. Os campos próprios do ciclo e a
renovação ainda não têm fonte na importação: mostrar por confirmar, nunca inferir
dos pontos da organização. Cenários manuais não mudam a conta ou a Jornada.
A API `plano-carreira` é só de consulta, confirma piloto e pertença à equipa,
preserva dados perante falhas e retira o painel perante recusa. Restantes TPs
conservam a vista anterior; os mapas e comissões reais continuam no MyOffice.
Correr `node --import tsx scripts/testes-plano-carreira-2027.ts`, também com
`--db` temporário isolado, e `node --import tsx scripts/testes-plano-carreira-2027-navegador.mjs`;
regressões de negócio, Jornada/equipa, nova área e navegação, typecheck e build.

Por correção explícita de 17/11/2026, Prata exige 12.500 pontos, substituindo
os 10.000 da versão pública anterior, na jornada, nos cálculos e no admin.
Por confirmação no PDF atual em 17/11/2026, Prata exige também 2 Diretores e
3 Coordenadores em 5 canais independentes. A fonte atual é o Plano de Vendas
e Incentivos, página 14: `https://s3.eu-central-2.wasabisys.com/icligo-legal/compensation_plan_pt.pdf`.
A ligação foi encontrada no comunicado oficial da iCliGo de 10/04/2026 no
fórum, que indica a localização MyOffice → Conta → Perfil, no fim da página.
Este PDF substitui o antigo `backoffice.icligo.com/novoPlano` para estas regras.
Ouro exige 50.000 pontos (3 Diretores + 2 Coordenadores em 5 canais), Platina
225.000 (5 Bronze + 5 Diretores + 5 Coordenadores em 15 canais), Safira
1.125.000 (7 Prata + 7 Bronze + 6 Diretores em 20 canais) e Esmeralda
6.500.000 (8 Ouro + 7 Prata + 10 Bronze em 25 canais). A jornada e o detalhe
usam a escada completa; reconhecer também os nomes ingleses do PDF/MyOffice.

Por indicação de 17/11/2026, a área de cada TP apresenta “A minha jornada”
logo abaixo do cabeçalho e antes do menu/conteúdo, em todas as secções.
Mostra os pontos de carreira da própria conta, o patamar confirmado, a meta
do seguinte e os pontos em falta, com barra crescente e movimento reduzido.
Usa `equipa_afiliados.nivel`, `pontos` e a data da última atualização;
não usa pontos mensais/anuais dos Mapas nem soma pontos da descendência.
A escada partilhada é `src/lib/patamares-carreira.ts`. Atingir pontos não
confirma uma promoção: mantém o nível registado e identifica a meta cumprida.
Por indicação mais recente, não mostra a frase sobre confirmar requisitos no
MyOffice; explicita “Pontos necessários para [patamar]: [meta] no total”.
Dados ausentes/desconhecidos não são apresentados como zero ou como Júnior.
Atualiza a cada minuto enquanto visível e ao voltar à janela, com leituras
privadas por conta; falhas preservam os últimos dados. Publicado para a equipa.
Correr também `npx tsx scripts/testes-consultor-jornada.ts`.

Por indicação de 17/11/2026, a jornada mostra também os requisitos de linhas
para o patamar seguinte e “Ver em detalhe”, que abre Estatísticas e projeções
→ Próximo patamar (`?seccao=negocio&vista=patamar`), mantendo o menu lateral.
Diretor exige 3 Masters em 3 linhas; Bronze, 3 Coordenadores e 2 Masters em
5 linhas; Ouro, 3 Diretores e 2 Coordenadores em 5 linhas. Patamares superiores
incluem os anteriores; uma linha direta só ocupa uma vaga, mesmo com vários
qualificados na sua descendência. Usa a hierarquia atual e patamares registados,
sem promover por pontos nem inferir dados em falta. O detalhe sugere uma pessoa
por linha a desenvolver, com pontos em falta e os requisitos de equipa dessa
pessoa, além das linhas que já contam e das alternativas próximas. Só lê a
própria conta e descendência; nunca expõe outra equipa. Não envia comunicações.
Correr também `npx tsx scripts/testes-consultor-jornada-equipa.ts`.

Por indicação de 17/11/2026, o detalhe do próximo patamar permite comparar
até três caminhos, incluindo manter as linhas que já contam e redistribuir
as vagas entre linhas (por exemplo, promover um Master a Coordenador e
desenvolver outro Master noutra linha). A atribuição global usa uma vaga
por linha: prioriza cobrir mais vagas, menos requisitos de equipa adicionais
dos candidatos e depois menor soma dos pontos individuais em falta. Explica
as trocas, mostra a distribuição prevista, os motivos de cada pessoa e
permite selecionar outro caminho. Não altera patamares nem critérios atuais;
não confunde a soma dos défices dos candidatos com a meta do próprio TP,
não conta vagas sem dados como custo zero e não prevê atividade/interesse.
As comparações só são calculadas no pedido de detalhe e continuam privadas
por organização. A escolha de um caminho não grava nem envia comunicações.
Correr `npx tsx scripts/testes-consultor-jornada-equipa.ts`, incluindo a
regressão da troca de vagas e a comparação com enumeração de casos pequenos.

Por indicação de 17/11/2026, em Estatísticas e projeções, os TPs são o total
da organização de cada conta, incluindo o próprio TP e todos os diretos e
indiretos, e não apenas as novas adesões do período. Recolher a lista completa
no MyOffice e contar pelas datas de entrada até ao fim de cada mês; o mês
atual termina na data da atualização. O cartão mostra o último total, sem
somar os totais mensais; o homólogo compara a mesma data do ano anterior.
Os meses anteriores refletem a organização atual pelas suas datas de entrada.
Os dados passam à versão 6; recolhas antigas incompletas não podem publicá-la,
e dados antigos mantêm a indicação de novas entradas até nova atualização.
O favorito v5 continua compatível. Preservar faturação, comissões, pontos,
privacidade por conta e os últimos dados completos perante falhas.
Correr `npm run test:negocio`.

Por indicação de 17/11/2026, a página Eventos presenciais dos consultores
retira o card do Teambuilding de 14 de novembro e apresenta uma sondagem do
Be a Rock de 8 a 10 de janeiro de 2027, para assistir em comunidade.
Cada consultor da equipa pode votar NORTE ou SUL e alterar a escolha,
com um único voto persistente por conta. Em `/admin/eventos`, um card mostra
os totais e os votantes por zona, apenas ao admin. O histórico e os formulários
auxiliares do Teambuilding mantêm-se. Correr também
`npx tsx scripts/testes-be-a-rock.ts`.

Por indicação de 23/11/2026, os resultados do Be a Rock de janeiro são separados:
`/admin/eventos` exclui a Ana Custódia (`apensarnaproxima@gmail.com`) e toda a
sua descendência. O separador Admin da Ana mostra apenas os votos desse grupo,
com totais, percentagens e votantes por opção. Resolver a hierarquia atual no
servidor, também para votos anteriores, sem apagar, copiar ou reiniciar votos.
A API de resultados da equipa é exclusiva da Ana e não aceita âmbito do cliente.
Manter a votação e a alteração de escolha para todos os consultores.
Correr `npx tsx scripts/testes-be-a-rock.ts` e
`npx tsx scripts/testes-be-a-rock-equipas-db.ts` (tabelas temporárias isoladas).

Por indicação explícita mais recente do utilizador, a nova área completa está
publicada para todos os consultores da equipa (`equipa_afiliados`), incluindo
Reservas (Criar templates, Travel planner, Propostas, Onde posso vender) e as
APIs das secções, com os limites de pedidos por conta. Por confirmação de
14/11/2026, a nova área é a única área dos TPs: `/consultor` e os links antigos
das secções encaminham para `/consultor/nova-area`, mantendo a secção e a
categoria de formação. `?area=atual` não abre a versão anterior. Não existe
seletor nem ligação de regresso. A identificação por email fica na nova área;
os formulários auxiliares dos eventos mantêm-se disponíveis. Correr
`npx tsx scripts/testes-consultor-navegacao.ts`, `npm run test:nova-area`,
`npm run test:blackfriday`, `npm run typecheck` e `npm run build`.
O interruptor de acesso está em
`NOVA_AREA_PARA_TODOS` (`src/lib/consultor-nova-area.ts`); o servidor confirma
sempre a conta na equipa (`temAcessoNovaArea`). Esta publicação substitui as
restrições “exclusivo da conta de teste” das secções descritas abaixo, exceto:
a simulação do BLACKFRIDAY e “Limpar apenas os testes” continuam só na conta
de demonstração. Por indicação mais recente de 14/11/2026, o BLACKFRIDAY está
disponível para todos os consultores da equipa, no menu e na API, incluindo
quem não pertence à equipa de uma líder com meta própria. Cada conta conserva
as suas reservas e comprovativos privados; as metas específicas existentes
mantêm-se, e as restantes contas usam a meta geral. O separador Admin continua
exclusivo de líder. Os dados continuam privados por conta.

Por indicação de 14/11/2026, o envio do bingo foi revisto após uma falha
«Failed to fetch» no telemóvel. Ler primeiro o comprovativo para memória;
perante uma resposta perdida ou conflito, consultar a própria casa antes
de confirmar ou repetir. Repetir no máximo uma vez, só após conseguir ler
o cartão; preservar os campos em erro, a referência, os bytes e a hora
original do envio aceite pelo servidor. As regras de duplicação, datas,
validação e simulação mantêm-se. Correr também
`npx tsx scripts/testes-blackfriday-envio.ts` e
`npm run test:blackfriday -- --db` (estrutura isolada).

Por indicação anterior do utilizador, a nova área completa está também
publicada para a Ana Custódia (`apensarnaproxima@gmail.com`), como primeira
migração real, incluindo as APIs das secções. A entrada em `/consultor` abre
a nova área por defeito apenas para a Ana; `/consultor?area=atual` permite
consultar a versão anterior sem redirecionar. Mantém o menu completo e o
separador Admin exclusivo de líder para rever o bingo da sua equipa.
O bingo da Ana conserva a meta própria de 1.500.000 €, a faturação, as
reservas, os comprovativos e o histórico existentes, nas mesmas chaves.
A simulação e as ações de limpar testes continuam exclusivas da conta de
demonstração, nunca da Ana. As marcas locais dos primeiros passos são
separadas por email; só a conta de demonstração importa as antigas chaves
do navegador sem email. Os dados guardados no servidor mantêm-se por conta.
Esta autorização não inclui os descendentes da Ana nem os outros consultores;
as restrições anteriores à conta de teste passam a incluir apenas esta
exceção explícita. Correr `npm run test:nova-area`, `npm run test:blackfriday`,
`npm run typecheck` e `npm run build`.

Por indicação do utilizador, “Estatísticas e projeções” (antes “O meu negócio”) está em Gestão do negócio na nova área,
apenas para a conta de teste definida em `src/lib/demo.ts`, incluindo a API
`/api/consultor/nova-area/negocio`. Nesta fase inclui apenas Mapas e Projeções:
faturação e pontos da organização, comissões totais (próprias + passivas) e
adesões do período. Por indicação mais recente, o histórico mensal começa no
ano de entrada registado em `equipa_afiliados.data_registo`, nunca antes de
2019; sem essa data, procura desde 2019. Inclui todos esses anos na tabela e
um seletor de ano para o gráfico, com comparação pelos mesmos dias nos cartões.
Por indicação mais recente, os gráficos mensais mostram os três anos terminados
no ano escolhido (apenas os existentes), com as três cores oliva do admin e
o resultado por cima de cada barra, em formato compacto como no painel admin.
As comissões somam os `totalCommissions` de `stats/activeIncome` e
`stats/passiveIncome` para cada período, sem somar novamente movimentos ou
outros totais. A nova versão do favorito é necessária para essas duas fontes;
recolhas antigas não podem publicar dados como se fossem da versão nova.
As projeções usam o acumulado parcial e um fator ajustável,
como cenários matemáticos. Por indicação do utilizador, cada ponto das projeções
mostra imediatamente o ano e o valor exato ao passar o rato, focar pelo teclado
ou tocar, acompanhando os ajustes do fator de crescimento.
O novo favorito “Atualizar o meu negócio” corre no
MyOffice, confirma o email da sessão e recolhe os dados sem enviar tokens ou
palavras-passe à plataforma. Os dados e a recolha são privados por conta, em
chaves `consultor:negocio:`, separados do admin. Só uma recolha completa substitui
o dashboard; falhas mantêm os dados anteriores. Não importa a equipa nem altera
ranking, campanhas ou os snapshots do admin. Correr `npm run test:negocio`.

Por indicação de 16/11/2026, os Mapas e Projeções mostram o total do negócio
de cada TP (próprio + equipa, como um só), com os mesmos valores do MyOffice.
A faturação é a «Faturação Total» de Negócio → Visão Geral do Negócio
(reservas + subscrições + gifts, pessoal + equipa) e as comissões são as
Comissões Ativas + Passivas do mesmo separador, lidas para cada mês com o filtro
de datas personalizado. Os pontos totais são a linha da própria conta em
`ranking/topPoints?team=true` (o Top Pontos do Início); sem linha própria,
usam os pontos da equipa. Novos consultores continuam a vir da equipa. Esta
indicação substitui a soma de `stats/activeIncome` e `stats/passiveIncome`.
O favorito passa à versão 5; dados de versões anteriores mostram um aviso até
o TP voltar a atualizar.

Por indicação do utilizador, o separador BLACKFRIDAY da nova área apresenta
um bingo 5×5 inspirado em `docs/bingo.jpeg`, com gradiente escuro e progresso
privado por TP. Está em preparação apenas na conta de teste definida em
`src/lib/demo.ts`, incluindo a API. Por indicação mais recente, o desafio começa a 09/11/2026 e termina
a 07/12/2026, inclusive, no horário de Lisboa; as datas podem ser ajustadas
no admin antes da primeira participação. Por indicação mais recente, o
avião central começa vazio e exige uma reserva de pelo menos 5.000 € com
comprovativo. Como as outras casas, exige envio e revisão. Não oferece
uma marca automática, incluindo em configurações antigas e na simulação.
A linha central e o bingo exigem também essa reserva. Cada reserva preenche
uma única casa escolhida pelo TP, com referência, data, valor e comprovativo.
Uma única reserva de pelo menos 5.000 € pode preencher qualquer casa como
joker e não pode voltar a ser usada noutra casa. O envio conta imediatamente
como pendente; a recusa retira-o do progresso e permite novo envio. O admin
revê os comprovativos em `/admin/blackfriday`, com motivo e histórico.
Por indicação do utilizador, o admin organiza as reservas por consultor:
mostra primeiro a lista de nomes, com pesquisa, progresso e quantidades
por validar. Clicar num nome abre apenas as reservas e comprovativos desse
consultor, com filtros de estado e pesquisa dentro do seu detalhe, além de
voltar à lista. Não mostra uma lista conjunta de reservas na entrada.
A organização é a mesma no desafio real e no modo de simulação, preservando
aprovações, recusas, ficheiros e atualização automática.
Ao abrir um participante em `/admin/blackfriday`, o detalhe mostra também o
cartão de bingo 5×5, atualizado com os comprovativos desse TP no modo escolhido.
Os filtros de reservas não alteram o cartão. Usar a mesma grelha, ícones e
estados do cartão do consultor.
Todos os TPs que completem a sua primeira linha horizontal validada recebem
a entrada no evento Mindset Elite, uma vez por TP, apenas a entrada no evento.
Depois de submeter uma casa, o TP não pode trocar a reserva para outra casa.
Uma reserva de pelo menos 5.000 € só preenche uma casa e não pode ser dividida:
por exemplo, uma reserva de 15.000 € não pode preencher duas casas. O bingo e
os prémios exigem validação; a ordem usa a hora de envio do último comprovativo
necessário, preservada na revisão. A meta de 3.000.000 € usa a faturação geral
da equipa, recolhida no período escolhido ao atualizar os dados do dashboard,
sem somar os comprovativos do bingo. O período confirmado é o do desafio;
por indicação mais recente, cada atualização do dashboard conta a faturação geral
da equipa desde 09/11/2026 para a meta dos 3.000.000 €. O admin permite escolher
o acumulado anual. Se a meta for atingida, todos os
TPs com bingo válido recebem os bilhetes de todos os eventos anuais; caso
contrário, apenas o primeiro bingo válido. Não envia comunicações.

Por confirmação do utilizador, o cartão “O grande bingo” explicita os bilhetes
pagos para Be a Rock, Be a Pro, Convenção Nacional, Be a Leader, Mindset Elite
e Evento Natal Tropa de Elite. O prémio inclui apenas as entradas nesses eventos.
Mantém-se a regra dos 3.000.000 €: se a equipa atingir a meta, todos os TPs com
bingo validado recebem o prémio; caso contrário, apenas o primeiro bingo válido.

Por indicação do utilizador, o BLACKFRIDAY inclui uma simulação interativa
exclusiva da conta de teste. Permite anexar um print/PDF, ver a casa pendente,
simular aprovação ou recusa com motivo e visualizar a casa validada. Funciona
antes do desafio, usando uma data dentro do período apenas na demonstração.
Por indicação mais recente do utilizador, os ficheiros e as marcas desta
simulação são guardados numa área de testes separada no servidor para
aparecerem em `/admin/blackfriday?modo=simulacao`. O admin pode abrir o
comprovativo, aprovar ou recusar com motivo; o cartão de teste lê o estado
guardado a cada dez segundos enquanto visível e ao regressar à janela.
Apenas o admin faz a revisão; a conta de teste pode enviar e recomeçar a
simulação. Os testes permanecem ao mudar de secção ou sair, até se escolher
“Recomeçar simulação” ou “Limpar apenas os testes”. Essas ações apagam apenas
os ficheiros e marcas da simulação, nunca os registos reais. As chaves de
armazenamento, as leituras e as ações de revisão/comprovativo distinguem os
dois modos no servidor. Os testes não alteram as datas reais, a configuração,
o ranking, os prémios ou a faturação. As APIs mantêm o acesso exclusivo da
conta de teste e a autenticação do admin.

Por indicação do utilizador, as casas assinaladas do BLACKFRIDAY usam cores
vivas variadas (verde, azul, violeta, rosa, laranja e turquesa), estáveis por
posição, na simulação e no cartão real. As pendentes têm contorno tracejado;
as aprovadas mantêm o visto. É uma exceção às cores da marca limitada ao bingo.
A interface de consultor e admin, as regras e os erros usam a palavra “joker”
para a reserva de pelo menos 5.000 €. Os registos existentes mantêm-se.

Por indicação do utilizador, as seis cores das casas do BLACKFRIDAY mantêm
um acabamento sofisticado, com cores claras, vivas e alegres, reflexos suaves,
contornos luminosos e pequenos detalhes dourados. Por indicação mais recente,
evitar os tons escuros ou apagados das casas e usar texto escuro adequado
a cada cor para manter a leitura. Completar uma nova linha horizontal
mostra uma animação breve de parabéns, um reflexo nas casas e partículas
discretas, respeitando a preferência de movimento reduzido e sem som.
Não repete para linhas já existentes na leitura inicial, nas atualizações
ou na aprovação da mesma linha durante a visita. Distingue a conquista do
prémio sujeito a validação. A simulação permite pré-visualizar a animação
sem preencher ou gravar casas. Mantém-se exclusivo da conta de teste.

Por indicação do utilizador, o bingo apresenta também um prémio extra:
entrada no evento Mindset Elite de fevereiro para JUNIOR com faturação de
15.000 €, SENIOR com 25.000 € e MASTER com 35.000 € durante o desafio.
Se o TP conquistar o prémio de faturação do seu patamar e a primeira linha
horizontal validada, em qualquer ordem, recebe uma entrada no Mindset Elite
de fevereiro pelo primeiro prémio e uma entrada no evento Black Friday de
outubro pelo segundo prémio. Ambas as conquistas exigem validação.
Este destaque continua exclusivo da nova área da conta de teste.

Por indicação mais recente do utilizador, no telemóvel (até 600 px) o bingo
volta a mostrar os ícones decorativos, incluindo o avião central, em tamanho
compacto. Mantém as larguras da grelha e das casas da correção anterior,
as 25 casas com alturas iguais, nomes e estados legíveis, vistos e cores.
Aplica-se ao cartão real e à simulação, apenas na nova área da conta de teste.

## Alterações na área de consultor

Por indicação do utilizador, a nova área inclui “Assistente da equipa” em
A minha organização, no painel da direita. Pesquisa os resumos das formações,
os documentos publicados e as orientações da equipa para dar uma resposta curta,
passos práticos, exemplo e fontes. As ligações são resolvidas pelo servidor apenas
para fontes existentes; sem base suficiente, indica-o. A conversa só permanece
durante a visita, incluindo ao mudar de secção, e não é guardada no servidor.
O acesso ao painel e à API é exclusivo da conta de teste; há um limite de pedidos
separado das outras ferramentas de IA. Não envia mensagens nem altera leads.

Por indicação do utilizador, no primeiro contacto com uma lead que acabou de
assistir ao webinar ou de ver a apresentação, o Assistente da equipa responde
apenas “O que gostaste mais?”. Não acrescenta perguntas, passos, pedidos de decisão
nem mensagens alternativas. Esta orientação tem prioridade sobre respostas genéricas
das fontes e mantém-se ao reformular a mesma situação. Uma objeção já expressa
pela lead é uma situação distinta. A alteração continua exclusiva da conta de teste.

Por indicação do utilizador, o Início da nova área inclui uma frase diária sobre
o modelo de negócio, com reflexões originais inspiradas em referências de network
marketing e ligação à fonte. A rotação segue o dia em `Europe/Lisbon`, com os
textos em `src/lib/frase-do-dia.ts`. Continua exclusiva da nova área da conta de teste.

Por indicação do utilizador, o Início da nova área inclui também uma notícia diária
de turismo, recolhida nos feeds públicos da Turisver, Ambitur e TNews (com API
alternativa), com título, fonte,
data real e ligação para o original. O destaque é guardado em cache por dia de Lisboa;
sem notícias do dia, identifica a última disponível (até 7 dias). Falhas permitem
nova tentativa. O cartão e a API continuam exclusivos da nova área da conta de teste.

Por indicação do utilizador, a frase diária é compacta e fica à esquerda da notícia
na mesma linha no computador. A notícia usa a fotografia publicada no feed quando
disponível, com alternativa visual se não carregar. Em ecrãs estreitos, os cartões
ficam em coluna. Este ajuste continua exclusivo da nova área da conta de teste.

As novas alterações de visual e organização devem ficar visíveis apenas na
conta de teste `zmrlopes@gmail.com`. Publicar estas alterações para todos os
consultores requer uma instrução explícita do utilizador. Reutilizar o email
definido em `src/lib/demo.ts` para limitar a visibilidade à conta de teste.

A nova área está em `/consultor/nova-area`; a área atual permanece em
`/consultor` para comparação. As próximas mudanças do novo visual devem ser
feitas na nova área, sem alterar a versão que os consultores veem. O seletor
entre as duas versões só aparece na conta de teste.

Na nova área, as secções (incluindo Leads) abrem no painel da direita,
mantendo o menu lateral. O link pessoal de partilha aparece no topo das
Leads. A página original de Leads continua disponível na área atual.
O botão Calendário fica entre Primeiros passos e A minha organização e
abre uma vista mensal dos acontecimentos da plataforma no painel direito.
Por indicação do utilizador, além de “Mês” e “Agenda”, o calendário tem
“Eventos presenciais”: uma lista, agrupada por mês, de todos os encontros
presenciais a partir de hoje (um item por evento, com o intervalo de dias),
sem depender do mês escolhido.
Por indicação explícita do utilizador, o calendário (Mês, Agenda e Eventos
presenciais) está publicado para todos os consultores da equipa na área atual,
em `/consultor/calendario`, com botão no menu; a API do calendário aceita os
membros da equipa. Esta autorização abrange apenas o calendário; a restante
nova área e o seletor continuam exclusivos da conta de teste.

Manter as cores da marca existente (branco, preto e verde-oliva `#4b5320`),
mesmo quando a organização se inspira numa referência com outras cores.
Por indicação do utilizador, os cards das próximas formações iCliGo
mantêm o destaque laranja da área atual (fundo, contorno, etiqueta e botão).
Os avisos importantes da página Início mantêm o destaque dourado da área
atual, com fundo claro e contorno `#c9971c`, por indicação do utilizador.
No telemóvel, estes destaques usam linhas compactas clicáveis, com ícone,
título, descrição curta e seta, como na versão atual.
Por indicação do utilizador, o menu da nova área tem Início, Começa aqui e
Calendário fora de separadores, seguidos de O meu negócio, Reservas
(Propostas, Travel planner, Criar templates, Calendário criativo) e Formação e
eventos. Por indicação mais recente, o separador O meu negócio contém dois
subseparadores: A minha organização (as opções que já tinha) e Gestão do negócio
(as opções do antigo Objetivos: Estatísticas e projeções, Core Rank e Calculadoras).
Os grupos do menu começam recolhidos no computador e no telemóvel; clicar
no nome do separador mostra ou esconde as opções desse grupo.
Na nova área, os Documentos são organizados em pastas. Os PDFs Be a Leader
Madrid 2026 ficam em “Be a Leader 26”. As pastas são criadas e escolhidas no admin;
Por indicação explícita do utilizador, a organização por pastas também aparece
em `/consultor/documentos`, na área atual, para todos os consultores da equipa.
Esta autorização é específica dos Documentos; o restante novo visual continua
limitado à nova área da conta de teste.

Por indicação explícita do utilizador, o desafio Core Rank está publicado
para todos os consultores na área atual em `/consultor/core-rank`.
Reutiliza o mesmo componente e os mesmos registos da nova área, com histórico
e relatórios privados por consultor. Esta autorização abrange apenas o Core
Rank; `/consultor/nova-area` e o seletor continuam exclusivos da conta de teste.

Por indicação explícita do utilizador, a separação do Core Rank em “Gravar”
(progresso editável) e “Fechar o dia” está publicada para todos os consultores,
incluindo as ações da API. Os dias já fechados, incluindo os registos antigos,
mantêm-se bloqueados para alterações. Esta autorização abrange apenas o Core
Rank; a nova área e o seletor continuam exclusivos da conta de teste.

Por indicação explícita do utilizador, Reservas → Criar templates fica
publicado apenas na nova área da conta de teste. Cada consultor poderá
carregar referências próprias para stories/feed; os textos e gráficos são
editáveis, mas o logótipo e nome iCliGo ficam protegidos. A importação de
propostas PDF, os modelos e o histórico seguem a mesma restrição na API.
Publicar Reservas para os restantes consultores requer nova instrução explícita.

Por indicação explícita do utilizador, Criar templates passa a abrir o fluxo
de referência completa → orçamento confirmado → publicação gerada por IA.
Cada referência e cada versão ficam privadas por consultor; os ajustes são
pedidos por texto e geram uma nova imagem. Não pedir uma base limpa nem
posicionar campos neste fluxo. O editor antigo continua em “Editor e materiais
anteriores”. A marca iCliGo é aplicada pelo servidor e permanece protegida.
Este fluxo e a respetiva API continuam exclusivos da conta de teste.

Por indicação do utilizador, em teste, Reservas inclui “Destino do dia”: uma
lista de 10 destinos já pesquisados no motor de Operadores do MyOffice
(destino, hotel, regime, datas, noites e preço, em `src/lib/destino-dia.ts`),
sem API própria nesta fase. Mostra sempre 2 cartões diferentes, por rotação diária em
Europe/Lisbon (como a Frase do dia), com fotografia fixa de domínio
público/CC0 do Wikimedia Commons, crédito e ligação à origem. Cada cartão tem
“Criar template com este destino”, que
abre Criar templates já com esses dados confirmados e avança diretamente para
escolher a referência; ao escolher ou guardar a referência, segue direto para
gerar a publicação, saltando o passo do orçamento. Rever orçamento continua
disponível com esses dados pré-preenchidos, caso o TP queira ajustar antes de
gerar. Continua exclusivo da nova área da conta de teste.

Por indicação explícita do utilizador, as publicações geradas incluem um
pequeno editor para selecionar textos, alterar os tipos/tamanhos de letra e
trocar a imagem de fundo. A preparação automática é feita na primeira abertura;
os ajustes seguintes são imediatos e gravam uma nova versão privada. Preservar
a publicação original, os dados confirmados e a marca iCliGo protegida. O editor
continua limitado à nova área da conta de teste, incluindo todas as ações da API.

Por indicação explícita do utilizador, este editor também permite corrigir o
conteúdo dos textos e apagá-los, com desfazer e restauro. As alterações manuais
ficam na versão da publicação, sem substituir os dados do orçamento importado.
Na geração, os talheres correspondem ao regime alimentar confirmado, nunca a
uma frase promocional. A marca mantém-se protegida e o acesso exclusivo de teste.

Por indicação explícita do utilizador, o logótipo dos templates pode ser branco
(ícone e letras) com fundo transparente e pode ser movido livremente dentro da
imagem. A proteção abrange o desenho da marca, não a sua posição. Referências
que já incluem o logótipo não recebem uma segunda marca automática. O editor
permite deslocar a marca sem deixar a cópia anterior; nas publicações antigas,
a preparação do fundo retira também o cartão/logótipo da sua posição original.
Esta alteração continua limitada à nova área e à API da conta de teste.

Por indicação explícita do utilizador, o logótipo branco a inserir quando
necessário é o ficheiro `docs/referencias-reservas/icligo branco.png`. A cópia
de publicação fica em `public/icligo-logo-branco.png`, sem redesenhar o ícone,
as letras, as proporções ou a transparência. Remover apenas as margens vazias
para o posicionar. Editores guardados devem atualizar o recurso de marca,
preservando os seus textos, posições, fundos e as publicações originais.

Por indicação explícita do utilizador, o separador Eventos da área atual e da
nova área mostra a todos os consultores inscritos no Teambuilding de 14 de
novembro um card para trocar o comprovativo de pagamento de cada inscrição
feita com o seu email (`/api/consultor/evento-comprovativo`). O novo ficheiro
substitui o anterior e o admin vê-o no mesmo sítio.

Por indicação explícita do utilizador, o card de entrada no grupo WhatsApp
Welcome Aboard também aparece nos Avisos da área atual (`/consultor`) para
os consultores da equipa, com o mesmo convite definido em
`LINK_GRUPO_WELCOME_ABOARD`. Esta autorização abrange apenas este card.

Por indicação explícita do utilizador, o convite Welcome Aboard da Ana Custódia
(`apensarnaproxima@gmail.com`) e de toda a sua descendência é
`https://chat.whatsapp.com/CDFcyL0eYXc0kVl8Fp7XMK`, com exceção da Marisa Araújo
(`marisa.araujo.icligo@gmail.com`) e de toda a sua descendência, cujo convite é
`https://chat.whatsapp.com/JBWy7ygb6CmJQHr8gpiT5m`. A Lara Rodrigues
(`viajarviversonhar@gmail.com`) e toda a sua descendência usam
`https://chat.whatsapp.com/HZ1wZbrQgtv4m5CkuEJEqE?s=cl&p=a&mlu=4&ilr=4&iam=2`.
Com líderes encadeadas, vale a mais próxima na hierarquia. Resolver pela hierarquia atual
em `src/lib/welcome-aboard-grupo.ts`, incluindo automaticamente novos consultores,
na área atual e na nova área. As restantes equipas mantêm o convite existente.

Por indicação explícita do utilizador, o admin pode adicionar e gerir links
de formações gravadas em `/admin/formacoes-gravadas`. As gravações publicadas
integram a biblioteca existente em `/consultor/formacoes` para a equipa e a
mesma secção na nova área da conta de teste. As aulas antigas e o progresso
por consultor mantêm-se. Esta autorização abrange apenas as formações gravadas.

Por indicação explícita do utilizador, a primeira publicação de cada nova
formação gravada envia automaticamente uma notificação push aos consultores
ativos com painel e notificações ativadas. Editar, ocultar e voltar a publicar
a mesma gravação não repete o aviso. As falhas são retomadas pela fila automática.

Por indicação explícita do utilizador, Reservas → Travel planner fica publicado
apenas na nova área da conta de teste, com o mesmo acesso de Reservas
(`acessoReservas`). Parte de uma proposta (PDF de orçamento ou à mão), pergunta
o perfil da viagem e a IA propõe roteiro e dicas que o consultor edita; as
dicas de documentos, saúde e emergência têm de ser confirmadas antes do PDF.
Fases seguintes já pedidas: link web para o cliente (expira 30 dias após o
regresso) e imagens 9:16 (capa + 1 por dia + resumo).

Por indicação explícita do utilizador, cada consultor escolhe as cores dos
seus travel planners (principal, destaque e escura, com paletas sugeridas),
guardadas por consultor e aplicadas a todos os seus PDFs. É uma exceção à
regra das cores da marca, limitada aos documentos do travel planner; o
logótipo e o nome iCliGo mantêm-se protegidos e a área de consultor continua
com as cores da marca. O texto sobre cada cor ajusta-se para se ler bem.

Por indicação explícita do utilizador, Reservas → Propostas fica publicado
apenas na nova área da conta de teste (mesmo acesso de Reservas). Junta até 3
PDFs iCliGo da mesma viagem (um por hotel) numa proposta visual: voos, o que
está incluído, as opções com preço total e por pessoa, comparação com mapa,
destaques do destino, dicas (documentos e saúde a confirmar), validade e QR
para o WhatsApp do consultor. As fotografias dos hotéis vêm primeiro da
imagem do site oficial do hotel e, sem ela, de fotografias livres. Uma opção
escolhida pelo cliente pode dar origem a um travel planner.

Por indicação explícita do utilizador, nas Leads da área atual
(`/consultor/webinares`), cada sessão separa as leads em “Leads pessoais” e
“Leads equipa”, tal como em “Todas as sessões”, para todos os consultores.
A nova área usa o mesmo componente. Esta autorização abrange apenas esta separação.
Por indicação do utilizador, só nas Leads da nova área (conta de teste), os 4
cartões dão lugar a um funil (inscritas → assistiram → follow up → converteram)
da aba visível e, nas Leads pessoais, a um bloco “A precisar de ação”
(assistiram sem estado, follow up parado há mais de 7 dias, faltaram).

Na resolução de objeções das Leads, além das 2-3 respostas geradas a partir da
base de conhecimento, a IA sugere um testemunho da playlist iCliGo
(`src/lib/testemunhos.json`) para o follow-up, com uma frase de como o usar e
o link para enviar à lead. Por indicação explícita do utilizador, está
publicado para todos os consultores na área atual: a resolução de objeções é
um campo geral no topo das Leads (sem coluna por lead). Na nova área, o mesmo
campo fica dentro do Assistente da equipa (IA), na opção “Resolução de objeções”,
e não aparece nas Leads nem como opção separada em A minha organização.
A conversa e o formulário de objeções mantêm o estado ao alternar entre as
duas ferramentas e ao mudar de secção durante a visita. Esta reorganização
continua exclusiva da nova área da conta de teste; o campo das Leads da área
atual e a API existente mantêm-se.

Por indicação explícita do utilizador, os testemunhos Instagram revistos juntam-se
aos vídeos YouTube em `src/lib/testemunhos.json`, com links originais, contexto e
limites para a sugestão de follow-up. Os botões de ver e copiar respeitam a plataforma.
A secção Testemunhos continua limitada à nova área da conta de teste; a resolução
de objeções da área atual reutiliza o mesmo catálogo para a equipa. Excertos
formativos permanecem no conhecimento de objeções, sem serem tratados como relatos pessoais.

Por indicação explícita do utilizador, a biblioteca de Testemunhos também fica
disponível na área atual para os consultores da equipa, através de um cartão em
`/consultor/formacoes` que abre `/consultor/formacoes/testemunhos`. Reutiliza os
mesmos vídeos, pesquisa e links da nova área e o acesso existente às Formações.
Esta autorização abrange apenas os Testemunhos; a restante nova área e o seletor
continuam exclusivos da conta de teste.

Por indicação do utilizador, “Começa aqui” na nova área substitui os passos
anteriores pelo onboarding refeito a partir da checklist do mentor em
`src/lib/mentor-checklist.ts`. Para o novo TP mostra apenas 5 passos curtos,
com poucos checks: acessos e grupos; primeira reunião para objetivos e primeira
tarefa; formação; primeiras publicações e conversas; segunda reunião e próximos
passos. A formação tem três checks independentes: curso Be a Travel Partner,
Sessão 1 e Sessão 2 Welcome Aboard (sete checks no total). O discurso indica
sempre a próxima ação, incluindo marcar e fazer as reuniões com o upline,
sem partir do princípio de que já estão marcadas ou realizadas.
O curso continua obrigatório antes de orçamentos ou vendas. Os detalhes ficam
para o acompanhamento com o upline. O separador temporário “onboarding codex”
foi retirado. Os sete checks são reversíveis e guardados por conta no servidor,
na chave de primeiros passos v2. Recupera uma vez as marcas da proposta no
navegador, incluindo o antigo check agregado de formação; do progresso antigo
importa apenas curso e sessões, com critérios equivalentes. Os registos v1
mantêm-se intactos e abas antigas não podem escrever na v2. Mantém os acessos
ao grupo, ao curso, à inscrição Welcome Aboard e às mensagens de reunião que
o próprio TP pode preparar. Continua exclusivo da nova área da conta de teste;
a área atual não muda. Não envia comunicações.

Por indicação do utilizador, o calendário criativo da Black Friday (PDF da Sara
`docs/calendario_criativo_160_conteudos_tropa_de_elite.pdf`, dados em
`src/lib/calendario-criativo.json`) mostra um tema por dia de 22/10 a 30/11; ao
clicar abre um popup com as 4 ideias (Reel, Carrossel, Fotografia, Post estático),
com copiar textos e “Já publiquei” guardado por consultor. Está em
`/consultor/calendario-criativo` (área atual) e em Reservas na nova área.
Por indicação explícita do utilizador, está publicado na área atual para todos os
consultores da equipa (destaque e botão no menu), com progresso privado por
consultor. Esta autorização abrange apenas o calendário criativo; a nova área e o
seletor continuam exclusivos da conta de teste.
No calendário criativo, as fases usam cores vivas por indicação do utilizador:
laranja iCliGo (`#f0603f`) em “Inspirar e crescer”, rosa (`#e6337a`) em “Aquecer
a audiência” e preto na Black Friday. É uma exceção limitada a este calendário.

Por indicação do utilizador, Criar templates não acrescenta automaticamente a
frase «X noites em…». Sem frase promocional preenchida, omite esse título.
Os sombreados e gradientes sob os textos são camadas independentes da fotografia
e mantêm-se ao trocar o fundo, incluindo a sombra das letras originais. Os
editores antigos recebem a separação dos sombreados ao reabrir, preservando as
publicações e os ajustes privados. Continua exclusivo da nova área da conta de teste.

Por indicação do utilizador, os cartões, retângulos e outras formas preenchidas
dos templates também são camadas independentes da fotografia. No editor, entram
em “Formas e cartões”, com seleção na imagem, mudança da cor do preenchimento,
desfazer e reposição da cor original. Preservar transparência, contornos irregulares,
textos e pictogramas sobre o novo fundo; não limitar a deteção a branco/amarelo.
As publicações antigas recebem esta preparação ao reabrir, mantendo as versões
originais e os ajustes privados. Continua exclusivo da nova área da conta de teste.

Por indicação do utilizador, A minha organização inclui “Tenho um novo TP, e agora?”,
como primeira opção do separador,
com as 42 tarefas e 10 etapas de `docs/Checklist do mentor — Novo Travel Partner.pdf`.
Cada TP direto atual aparece automaticamente a partir de `equipa_afiliados.upline_email`
depois da adição no admin e atualização da árvore da equipa. O checklist é privado
por mentor e TP, com marcas guardadas no servidor, reversíveis e sem prazo que apague
o acompanhamento. A API verifica a relação atual também ao gravar; não envia emails
nem mensagens e não altera os primeiros passos ou as presenças Welcome Aboard.
Esta página e a respetiva API continuam exclusivas da nova área da conta de teste.

Por indicação do utilizador, “Tarefas iniciais da equipa” foi retirada da nova
área, incluindo o menu e os dados dessa secção na API de entrada. O acompanhamento
fica em “Tenho um novo TP, e agora?”. Os sete checks guardados pelo próprio TP
em “Começa aqui” atualizam automaticamente as tarefas correspondentes do mentor,
com origem identificada. As duas sessões Welcome Aboard só confirmam a tarefa
conjunta quando ambas estiverem concluídas; as presenças reais e correções
Welcome Aboard existentes também contam. Não infere tarefas exclusivas do mentor.
As confirmações automáticas são calculadas na leitura, sem copiar ou apagar
marcas manuais privadas; desmarcar no TP retira a sua confirmação, preservando
eventuais confirmações independentes do mentor. Mostra também os sete indicadores
no detalhe do TP. Atualiza a cada dez segundos enquanto visível e ao regressar à
janela. Só lê os TPs diretos da hierarquia atual, sem prazo de expiração.
Continua exclusivo da nova área e API da conta de teste; não abre o acesso dos
restantes consultores nem altera os seus checks ou as presenças Welcome Aboard.

Por indicação do utilizador, Reservas → “Onde posso vender?” (primeira opção do
grupo) tem um motor de pesquisa por destino, país, ilha, tema (Fim de Ano, Páscoa…)
ou código IATA que indica em que operadores turísticos o TP pode vender esse destino,
segundo as FAQs do Centro de Ajuda iCliGo (help.icligo.com, protegido por login).
Os dados estão transcritos em `src/lib/operadores-destinos.ts` (destinos autorizados,
motor/manual, sinal, regras e data de cada FAQ) e só são lidos no servidor pela API
`/api/consultor/nova-area/operadores`, com o mesmo acesso de Reservas (`acessoReservas`).
Ao rever as FAQs, atualizar as linhas, as datas `atualizado` e `REVISTO_EM`, e correr
`npm run test:operadores`. Continua exclusivo da nova área da conta de teste.

Por indicação mais recente de 15/11/2026, “Onde posso vender?” só mostra operadores
com destinos concretos identificados nas FAQs ou com pacotes confirmados no motor.
Não apresenta “confirma no site se tem este destino”, não infere países a partir
de continentes e não sugere todos os operadores integrados. A autorização geral
de todo o produto de Catai/Icárion mantém-se nas regras, mas não comprova um destino.
A FAQ da Icárion identifica Maldivas, Vietname, Japão, Costa Rica e safaris; a
transcrição da recolha publicada em 12/11/2026 recebe essa correção de leitura,
limitada à versão revista, sem alterar o registo original nem o histórico.
Hurghada na Nortravel é uma confirmação explícita do utilizador para o motor
iCliGo em 15/11/2026; não autoriza automaticamente o formulário manual e não se
estende a outros destinos. Aceita também “hurgadha” e “hurgada”. Novas publicações
de FAQs mantêm os seus próprios dados e fontes.

Por indicação do utilizador, o admin inclui “Atualizar FAQs” em `/admin/operadores`,
independente de Atualizar dados do MyOffice. Um favorito corre no Centro de Ajuda
autenticado e recolhe os textos e imagens das FAQs sem transmitir credenciais.
A recolha completa fica privada no servidor em `operadores-faq:v1:`, com análise
retomável por operador, comparação, fontes e confirmação explícita antes de publicar.
Só uma versão completa e validada substitui o catálogo da pesquisa; falhas preservam
a versão publicada. O histórico mantém as fontes e os dados anteriores de cada recolha.
Publicações concorrentes ou base entretanto alterada são recusadas. A base inicial
em `src/lib/operadores-destinos.ts` mantém-se; as atualizações aprovadas são lidas
pela API no servidor. O acesso de consultor continua exclusivo da conta de teste.
Correr `npm run test:operadores` e `npm run typecheck`.

Na continuação do levantamento dos operadores de 16/11/2026, a pesquisa cruza
as FAQs revistas com produtos concretos dos catálogos autorizados. As fontes,
categorias e datas estão em `src/lib/operadores-oferta.json`; a auditoria está em
`docs/operadores-oferta-2026-11-16.md`. O cruzamento só se aplica à recolha de FAQs
efetivamente revista e às mesmas regras por operador, preservando os originais.
Novas publicações de FAQs são soberanas. A página oficial de Hurghada na secção
Voos Especiais da Nortravel confirma agora essa categoria para reserva manual;
não autoriza as estadas regulares de Praias. Não inferir destinos a partir de
continentes, safaris genéricos ou páginas sem programas. Não apresentar este
levantamento como disponibilidade em tempo real ou inventário integral do motor.
Correr `npm run test:operadores`, `npm run typecheck` e `npm run build`.
