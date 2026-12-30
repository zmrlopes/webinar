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

Esta etapa **não ativa a sincronização do calendário**. A ligação OAuth,
seleção de formações/anfitriões e importação ficam para a configuração seguinte.
Não altera a API do Patrick, sessões, inscrições, destinatários ou comunicações.

Referência: [webhooks oficiais do Zoom](https://developers.zoom.us/docs/api/webhooks/).
Verificação: `node --import tsx scripts/testes-zoom-webhook.ts --db`, em tabela
temporária isolada, além de typecheck, build e regressões do calendário/nova área.
