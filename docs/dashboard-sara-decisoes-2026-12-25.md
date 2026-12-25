# Dashboard da Sara — decisões confirmadas em 25/12/2026

O utilizador respondeu em conjunto às perguntas restantes do documento
`Dashboard_Tropa_de_Elite_2027_Requisitos.docx`.

1. O TP inicia o Core Rank quando quiser, também em paralelo com o Onboarding.
2. Toda a linha ascendente atual pode consultar o Core Rank; o admin mantém acesso.
3. Só resultados do MyOffice contam para 5.000 € de vendas próprias e 2 TPs diretos
   no período de 60 dias. Atividade declarada fica separada dos resultados.
4. O desafio de 2026 fica no histórico/arquivo, sem eliminar os registos.
5. Pode começar outro percurso após a conclusão ou fim do anterior, com contagem
   própria e sem duplicar resultados de dias já abrangidos pelo anterior.
6. Ao concluir o Onboarding aos 15.000 € próprios importados, desaparece do menu e
   do acesso inicial do TP e o upline recebe informação dessa conclusão. O segundo
   «5» da resposta do utilizador corresponde a esta pergunta 6.
7. Só o admin gere as novas atividades do calendário.
8. Toda a informação nova adicionada deve aparecer no sino dentro da plataforma.
   A pergunta respondida não incluía novos envios por email, push ou WhatsApp.
9. Mostrar os links dos grupos na nova organização: Onboarding, Core Rank,
   Promoções e Marketing, Travel Partner e Leaders, com atualização de cada convite.

Os check-ins são livres, sem intervalo obrigatório. Cada dia tem um registo de
atividade, corrigível por novas versões; orientações da linha ascendente ficam
separadas. Dias e campos sem informação não são avaliados como falhas.

O piloto continua em `zmrlopes@gmail.com`, definido em `src/lib/demo.ts`. As exceções
de acesso dos ascendentes permitem apenas acompanhar essa conta de teste. Não
publicam o novo dashboard para as outras contas. O Onboarding mantém o acesso
anterior do próprio TP, upline direto atual e admin; a autorização da linha
indireta aplica-se ao novo Core Rank.

Os filtros do MyOffice são por dias inteiros. Uma conclusão com resultados que
incluem hoje permite iniciar o próximo percurso a partir de amanhã. A atualização
do admin recolhe separadamente cada intervalo; não usa o acumulado vitalício ou
o total próprio + equipa para inferir vendas no período.

O novo acompanhamento do admin está em `/admin/core-rank-acompanhamento`; os
convites são geridos em `/admin/comunidades`, com versões e data da atualização.
Os convites novos aguardam os links fornecidos pelo responsável. Não reutilizar
automaticamente os antigos convites Welcome Aboard, adicionar pessoas, enviar
mensagens ou arquivar grupos no WhatsApp.

Testes específicos: `scripts/testes-core-rank-acompanhamento.ts` e
`scripts/testes-informacoes-comunidades.ts`, incluindo `--db` em tabelas temporárias
isoladas. Nenhum destes testes envia comunicações ou altera dados reais.
