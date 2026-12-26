# Fecho das pendências possíveis · 26/12/2026

## Concluído nesta entrega

- Detalhes do calendário: descrição, formador/responsável, formato e local,
  com editor administrativo em `/admin/calendario`, versões, histórico,
  idempotência e conflitos de revisão. A escrita só é aceite para atividades
  atualmente disponíveis ao piloto, com autenticação de admin.
- O mesmo detalhe acompanha as vistas compacta/completa, os dias de um encontro,
  a pesquisa, o sino e o iCalendar. Datas, destinatários, cancelamentos, ligações
  e inscrições permanecem nas fontes originais. Não há envios ao editar detalhes.
- A vista completa do calendário do piloto preserva os dados perante falhas.
- Promoções e Marketing reúne materiais existentes e publicados, com pesquisa
  e filtros, ligações privadas de documentos e abertura do comunicado original.
  As outras contas não acedem à secção nem à API. Falhas parciais preservam a
  última consulta e identificam as fontes afetadas.
- Os cinco convites WhatsApp fornecidos foram guardados na configuração real,
  com histórico, sem os incluir no repositório.

## Verificações

- Detalhes do calendário: testes funcionais e 20 consultas reais em tabelas
  temporárias isoladas, sem alterar dados reais.
- Marketing: testes funcionais e 28 consultas reais em tabelas temporárias,
  verificando publicação, fontes e privacidade.
- Calendário compacto e pesquisa global: regressões e variantes `--db` aprovadas.
- Ações obrigatórias: a verificação antes pendente passou com 405 consultas reais
  numa transação e tabelas temporárias isoladas, sem envios.
- BLACKFRIDAY: o mesmo teste de integração passou pelo transporte WebSocket TLS
  oficial da Neon. Confirmados ficheiros, referências/hash, privacidade,
  revisão, reenvio, concorrência, faturação e atualização do dashboard no schema
  fictício criado e removido pelo teste. O código de produção não foi alterado.

## Limite de dados que permanece

A lista e quantidade de reservas individuais do Onboarding não estão disponíveis
na importação atual. A recolha do Analisador guarda volumes e médias por subárvore;
inferir quantidades dessas médias contrariaria a indicação de usar dados próprios
confirmados. Mantém-se a indicação de indisponibilidade e o acesso ao MyOffice.

Responsáveis e descrições de atividades que ainda não foram fornecidos ficam
por confirmar; o admin pode agora registá-los sem alterar as inscrições.

As estatísticas da pesquisa e operações externas nos grupos WhatsApp continuam
fora desta fase, conforme as decisões anteriores do utilizador.
