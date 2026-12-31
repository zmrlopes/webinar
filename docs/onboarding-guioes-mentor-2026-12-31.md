# Cinco reuniões do mentor

Fonte: `Ordens_Onboarding_Tropa_de_Elite_2027.docx`. Âmbito: conta de teste, o seu mentor atual e a administração.

- “Tenho um novo TP, e agora?” mantém o menu, a rota e a lista. A ficha é uma página única com faturação, próxima reunião e cinco reuniões recolhidas, sem separadores.
- Os 87 pontos (27, 17, 16, 15 e 12) estão em `src/lib/guioes-reunioes.ts`, com identificadores estáveis.
- Qualquer reunião abre em qualquer ordem. Gravação automática, uma de cada vez, com “A guardar…”, “✓ Guardado” ou erro com Repetir.
- Concluir exige data e três campos de feedback. Pontos por fazer continuam pendentes. Reabrir guarda o fecho anterior.
- Concluir os cinco guiões não conclui a Missão: abaixo de 15.000 € o acompanhamento continua ativo.
- A página Missão 15K do TP mantém a estrutura. Em “Reuniões com o mentor” recebe apenas o feedback fechado e a próxima data; nunca as observações nem a checklist.

## Registos anteriores

Nada foi apagado. As marcas antigas e as do próprio TP aparecem como contexto junto do ponto correspondente, sem o marcar. As sete etapas, competências, notas e checklist estão no Histórico. A cópia prévia é feita por `scripts/copia-seguranca-guioes.ts --aplicar`.

A próxima reunião registada na ficha não cria um evento no calendário. Os horários acordados pela agenda bilateral continuam a aparecer lá.
