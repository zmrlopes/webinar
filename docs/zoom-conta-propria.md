# Ligação da conta Zoom própria

Primeira etapa, 30/12/2026: preparar e validar o receptor de eventos.

- Endpoint: `https://webinar.viajareviver.net/api/webhooks/zoom`.
- Configuração protegida: `/admin/zoom`, também acessível a partir do calendário admin.
- Guardar o **Secret Token** da página **Feature** do Marketplace, distinto do
  **Client Secret** OAuth. O segredo nunca é devolvido pela API admin.
- Alternativamente, usar `ZOOM_WEBHOOK_SECRET_TOKEN` no alojamento. Essa variável
  prevalece sobre a configuração admin e impede alterá-la pelo formulário.
- Depois de guardar, colocar o endpoint na subscrição do Zoom e usar **Validate**.
  O endpoint responde ao desafio CRC oficial, incluindo as revalidações.
- Os eventos `meeting.created`, `meeting.updated` e `meeting.deleted` exigem
  assinatura HMAC sobre o corpo original e timestamp a até cinco minutos.
  A confirmação HTTP só ocorre depois de guardar uma referência idempotente.
- A fila em `dashboard_config` guarda evento, datas, conta, reunião e ocorrência;
  não copia títulos, participantes, links de entrada ou links de anfitrião.

## Sincronização do calendário

Por confirmação seguinte de 30/12, importar **todas as reuniões agendadas na
conta**, sem filtro por título. A sincronização só é ativada depois de uma
primeira consulta completa bem-sucedida com as credenciais da aplicação.

1. No Marketplace, em **Scopes**, acrescentar `user:read:list_users:admin`,
   `meeting:read:list_meetings:admin` e `meeting:read:meeting:admin`.
2. Em **Activation**, ativar a aplicação Server-to-Server OAuth.
3. Em `/admin/zoom`, preencher **Account ID**, **Client ID**, **Client Secret**
   da página **App Credentials** e usar **Ligar e importar reuniões**.
4. A primeira importação grava as credenciais apenas se conseguir consultar
   todos os anfitriões, todas as páginas e todos os detalhes necessários.
   Os segredos não são devolvidos ao navegador, nem aparecem em erros/logs.

As datas das reuniões recorrentes são sessões distintas com identidade estável.
Reuniões sem data fixa ficam por agendar, identificadas na contagem do admin.
Os webhooks consultam o estado atual da reunião, incluindo nas eliminações,
para tratar ocorrências canceladas e ignorar a ordem de entrega dos avisos.
O cron autenticado `/api/cron/zoom` repete a consulta completa de cinco em cinco
minutos, recuperando avisos perdidos. Uma consulta parcial não cancela dados.

Nesta fase, as sessões são visíveis **só na conta de teste**. Reutilizam a tabela
`webinars` e o fluxo de inscrições existentes, com IDs externos `zoom-proprio:`
e `tipo=formacao`. Mantêm UUIDs e inscrições quando são alteradas. Atualizar o
acesso no Zoom atualiza os links dessas inscrições, preservando os cliques.
O histórico anterior mantém-se; apenas sessões futuras/em curso retiradas
da fonte são canceladas. Não envia comunicações pela importação.

As sessões do Patrick e as formações manuais anteriores ficam nas suas fontes.
As sessões desta ligação são geridas no Zoom e não editadas manualmente no admin.
No piloto, uma cópia manual com o mesmo ID Zoom e horário não duplica a sessão
sincronizada no calendário. A correspondência é feita no servidor e o ID Zoom
nunca é incluído no JSON enviado ao TP; os registos anteriores não são apagados.

Referência: [webhooks oficiais do Zoom](https://developers.zoom.us/docs/api/webhooks/).
Verificação: `node --import tsx scripts/testes-zoom-webhook.ts --db`, em tabela
temporária isolada, além de typecheck, build e regressões do calendário/nova área.
Também `node --import tsx scripts/testes-zoom-conta.ts --db`: OAuth e APIs simulados,
transações/savepoints, paginação, recorrência, alterações/cancelamentos, inscrições,
privacidade e falhas. Nunca cria reuniões ou altera dados reais durante os testes.

Fontes: [autenticação Server-to-Server](https://developers.zoom.us/docs/internal-apps/s2s-oauth/),
[API de reuniões](https://developers.zoom.us/docs/api/meetings/) e
[permissões](https://developers.zoom.us/docs/internal-apps/oauth-scopes-granular/).
