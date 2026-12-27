# Sino e confirmação das novas informações

Decisão de 27/12/2026, inicialmente aplicada à conta de teste de `src/lib/demo.ts`.
Por autorização posterior do mesmo dia, o sino e os pop-ups são publicados para
toda a equipa. O restante dashboard da Sara continua no piloto.

- O lançamento estabelece uma referência dos conteúdos já existentes, sem os
  transformar em notificações. Os antigos avisos e leituras ficam preservados.
- A contagem inclui exclusivamente novas informações por tratar, uma entrada
  por conteúdo e versão atual. Os antigos pendentes não são somados ao sino.
- Cada novidade aparece primeiro e abre uma janela que impede usar o restante
  dashboard. Comunicados e atividades usam os componentes e acessos existentes.
- Abrir uma informação não confirma leitura. O TP assinala “Li / vi” e confirma.
  Formações novas exigem tomar conhecimento; inscrições continuam no fluxo atual.
- Sondagens exigem a resposta completa nas fontes existentes. O questionário
  anónimo da demonstração não guarda respostas: após validar o formulário,
  regista só a conclusão privada da notificação correspondente. Não há alternativa
  de marcar uma sondagem ou questionário como lido.
- Após a leitura ou resposta, a notificação sai da fila. Só quando a fila estiver
  resolvida fica disponível o restante dashboard. As ações obrigatórias próprias
  mantêm as suas verificações e conclusões independentes.
- Atualizações de 15 em 15 segundos, enquanto a janela estiver visível, e ao
  regressar. Pedidos de consulta não se sobrepõem. Uma falha preserva os dados;
  permite acesso temporário sem concluir notificações e volta a verificar no
  regresso à janela. Fontes retiradas deixam de expor os respetivos conteúdos.

## Lançamento

A versão `v2` das chaves do sino guarda as referências e leituras por conta.
No lançamento para a equipa, executar primeiro
`node --import tsx scripts/inicializar-notificacoes-equipa.ts --verificar-bd`,
que verifica a preparação em tabelas temporárias, incluindo a separação de
destinatários. Depois executar a variante `--aplicar` antes da publicação.
Sem estas opções o script apenas consulta e apresenta a preparação. Guarda
também um plano temporário local, válido por dez minutos, que pode ser reutilizado
com `--usar-plano <ficheiro>` na verificação e na aplicação. O plano não deve ser
versionado. O código só ativa os pop-ups da equipa quando o marcador de lançamento
estiver guardado; preparar e ativar é uma única transação, sem período intermédio
com avisos históricos a bloquear as contas.

A preparação insere referências dos conteúdos existentes para os membros da
equipa, preservando as chaves já existentes. O calendário tem uma referência
por destinatário e os questionários respeitam as respostas de cada TP nas
consultas seguintes. Nenhum aviso ou leitura é criado pela preparação; não há
envios. O marcador de lançamento impede redefinir as referências. Alterações
posteriores são novidades mesmo para quem só entrar na plataforma mais tarde.
Contas criadas depois do lançamento começam em silêncio na primeira visita.

## Verificação

`node --import tsx scripts/testes-informacoes-comunidades.ts --db` verifica
catálogo inicial com mais de 99 conteúdos, preservação do histórico anterior,
ordenação, ausência de duplicações, leituras privadas, versões, questionário
correto, resposta idempotente, rejeição de leitura como resposta, retirada da
sondagem após resposta na fonte, falhas e permissões atuais. As consultas são
repetidas em tabelas temporárias numa transação, sem alterar dados reais ou
enviar comunicações. Correr também as regressões de ações obrigatórias, avisos,
dashboard, navegação, nova área, BLACKFRIDAY, Jornada, TypeScript e build.

## Ensaio com comunicado existente

Por autorização de 27/12/2026, usar um comunicado já publicado para experimentar
a notificação apenas na conta de teste. Criar só um aviso privado ligado à mesma
fonte e revisão, sem editar ou republicar o comunicado e sem envios à equipa.
As leituras do ensaio ficam no histórico; a demonstração seguinte é um novo
aviso, sem apagar ou reabrir conclusões anteriores.

O ensaio no Chrome detetou um pedido de fecho por Esc cujo evento `cancel` não
era cancelável. As janelas de notificações e ações obrigatórias agora impedem
a tecla Esc e reabrem se houver outro fecho enquanto continuam a bloquear.
Leitura confirmada e acesso temporário por erro técnico continuam a fechar a
janela normalmente. Verificar o conteúdo original, foco impedido no menu,
confirmação inicialmente desativada, Esc, leitura e persistência após atualizar.

Cada pop-up de comunicado apresenta exclusivamente o comunicado selecionado,
com “Li este comunicado” e confirmação associadas à sua notificação. A seleção
do check guarda o ID, para não passar para o aviso seguinte ou para uma novidade
entretanto recebida. Os restantes comunicados continuam disponíveis na sua
secção, sem serem marcados como lidos em conjunto.

Regressão de interface: após `npm run build`, correr
`node scripts/testes-notificacoes-popup.mjs` (Node 24+ e Chrome, configurável
por `CHROME_BIN`). O script usa um servidor e perfil locais temporários e APIs
simuladas com dois comunicados. Verifica um único comunicado e check por janela,
a leitura individual, o check desmarcado no seguinte, o bloqueio até concluir
ambos e a lista completa na secção. Não consulta a BD nem envia comunicações.
Repetir com `--equipa` verifica uma conta normal e confirma que o menu do piloto
não foi publicado. A API recusa contas exteriores à equipa antes de ler fontes;
as leituras de um TP não concluem notificações de outro. Fontes exclusivamente
do piloto, como os convites das comunidades e o calendário criativo da Sara,
continuam excluídas das notificações das restantes contas.
