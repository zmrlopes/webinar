# Tenho um novo TP, e agora? — novo modelo de integração

Fonte: `Ordens_Tenho_um_Novo_TP_Dashboard.docx`, disponibilizado pelo utilizador em 28/12/2026. SHA-256: `8a669acb99b1ebcb3b998f8a6c06262b88c21293f2f7f9cf1376559e05b1e2c9`.

## Âmbito do piloto

A nova lista fica em O meu negócio → A minha organização → Tenho um novo TP, e agora?, para `EMAIL_PAINEL_DEMONSTRACAO`. A administração usa a página existente `/admin/acompanhamento`, com vistas por TP e por mentor. A conta de teste acompanha os seus diretos atuais ou atribuídos. A exceção de um mentor real dá acesso exclusivamente à ficha da conta de teste: upline direto atual ou mentor atribuído na configuração existente da Missão. Os restantes consultores conservam a checklist anterior para os seus outros TPs.

A vista própria do participante de teste integra Onboarding / Missão 10K. Após a saída desse menu aos 15.000 € importados, a ligação à integração e ao histórico continua no Início quando o novo modelo estiver iniciado. Uma ligação direta à ficha passa pelas mesmas permissões do servidor. Não foram criadas contas reais adicionais: os dois TPs exigidos nos testes são fixtures isoladas.

## Registos e funcionamento

- Sete etapas: preparação, reunião 1, check-in do dia 3, reunião 2, reunião 3, check-in do dia 21 e reunião 4. Guiões, exercício, mensagem de boas-vindas e grelha de competências transcrevem o documento.
- Cada TP tem uma cópia versionada do modelo. Tarefas têm responsável, prazo, instrução, estado e formação associada ao catálogo existente. O mentor pode acrescentar tarefas e ajustar prazos. O TP reporta; o mentor valida ou pede correção. Não aplicável exige motivo.
- Reuniões guardam data/hora de Lisboa, data realizada, estado, resumo, feedback, bloqueios, ação, prazo e próxima revisão. Uma revisão da ação tem registo próprio. Não há horários preenchidos por suposição.
- Só a primeira etapa pendente abre inicialmente. Concluir exige todas as ações aplicáveis e os campos da reunião; fecha o bloco e abre a próxima etapa pendente. Reabrir exige motivo, recalcula o progresso e preserva ações e eventos.
- Concluir a integração exige as sete etapas, competências de base autónomas, a decisão Domina a base e ausência de bloqueios abertos. Não exige uma venda. A integração concluída sai de ativos e permanece em Concluídos; Missão/Core Rank ativos têm filtro independente.
- Pesquisa, estado, prazo, mentor, vista e posição da lista mantêm-se ao abrir e voltar de uma ficha. A página monta uma só ficha.
- Estado e eventos persistem em `dashboard_config`, prefixo `dashboard2027:integracao:<email>:`. Escritas usam transação, revisão esperada, identificador idempotente e autorização atual. Eventos preservam autor, data, anterior e novo. As notas de gestão só chegam ao autor e ao admin; o TP recebe as partilhadas.
- Atualização ao regressar à janela e a cada minuto visível. Falhas mantêm a última consulta; 401/403 retiram os dados. Edições em curso conservam a revisão com que começaram para impedir sobreposição silenciosa.

## Migração e fontes partilhadas

Os antigos 42 checks não são apagados nem substituídos. A ficha consulta o arquivo privado do mentor autorizado, os cinco passos atuais e as presenças antigas existentes. Só equivalências explícitas passam para tarefas novas; um check do TP é reporte, não validação de autonomia. Alterações posteriores dos passos sincronizam as equivalências ainda não validadas. Etapas e competências novas não são inferidas. A integração antiga fica em Histórico e só é reativada com data e motivo.

Questionário, atividade por data, referências internas, reservas/vendas declaradas, Missão 10K, Core Rank, configuração de mentor do participante e resumo semanal continuam no registo individual existente. O questionário recebe motivação, blocos de trabalho, receios, apoio e opção vendas/equipa/ambos, mantendo compatibilidade com versões antigas. O painel de atividade é reutilizado na ficha, sem segunda recolha nem segundo login. O histórico anterior de Onboarding continua acessível a quem já tinha autorização.

As decisões explícitas anteriores continuam: check-ins livres, resultados oficiais exclusivamente MyOffice, Core Rank 5.000 € + 2 diretos em 60 dias, grupo Onboarding até 15.000 € próprios e Jornada inalterada. A fonte atualmente disponível da Missão é o acumulado próprio desde a entrada e aparece com essa identificação; não foi apresentada como faturação desde o início da nova integração. Não se inferem intervalos, reservas, cancelamentos ou resultados em falta nem se validam vendas manualmente a partir de tarefas. Para fichas sem fontes dos percursos, os resultados permanecem indisponíveis.

## Alertas e comunicações

O admin pode ativar alertas da integração; começam desligados. Reuniões próximas, reuniões por rever, tarefas fora de prazo, revisões acordadas e pedidos de ajuda urgentes entram no sino com identidade estável e são novamente filtrados pela hierarquia atual. Ler o aviso não conclui uma tarefa. O painel distingue responsabilidades de mentor e TP. A ausência de um check-in livre não cria atraso nem falhas consecutivas.

O resumo push existente mantém domingo às 10h de Lisboa e os destinatários atuais. Não há novo envio por tarefa, check-in, criação de integração ou configuração, nem emails ou mensagens WhatsApp. A mensagem de boas-vindas é apenas texto preparado para o mentor.

## Verificação

`node --import tsx scripts/testes-integracao-tp.ts --db` executa as consultas reais numa única transação com tabelas temporárias isoladas e confirma as respostas simuladas. Existe alternativa `--db-ws` pelo transporte oficial já usado nos outros testes. Verifica duas fichas, etapas, competências, bloqueios, migração, idempotência, versões, notas privadas, relações e atribuições atuais, revogação e fontes de alertas. Não escreve em tabelas reais nem envia comunicações.

`node --import tsx scripts/testes-integracao-navegador.mjs` verifica Chrome desktop/telemóvel, uma ficha de cada vez, fecho e próxima etapa, independência, filtros, conclusão, percursos ativos, reabertura, TP e admin. Usa APIs e contas fictícias, servidor e perfil próprios, bloqueando rede externa. Requer build local. As regressões de mentor, percursos, Core Rank, Onboarding, Jornada, notificações e nova área também se mantêm.
