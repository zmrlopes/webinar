# Levantamento do plano de carreira 2027

> Levantamento inicial dos prints. As respostas do utilizador e o PDF de FAQs
> foram entretanto consolidados em [Decisões e FAQs](plano-carreira-2027-decisoes-2026-12-29.md).
> Esse documento esclarece e atualiza as dúvidas e condições abaixo, incluindo
> a qualificação no ciclo seguinte e as quatro condições do bónus de 50 €.

Leitura dos 17 prints WhatsApp de 22/12/2026 em `docs/referencias`, realizada em
29/12/2026. Documento de análise e perguntas; os cálculos e o dashboard continuam
sem alterações enquanto se esclarecem as regras que os slides não explicam.

## Regras identificadas nos prints

As percentagens incidem sobre a margem da reserva. Os 12% usados nas comparações
são uma margem média ilustrativa da iCliGo, não a margem garantida de cada venda.
O slide dos dois percursos diz que se aplica às vendas próprias a maior
percentagem válida; as percentagens dos dois percursos não se somam.

### Base até Coordenador

| Patamar | Pontos apresentados | Percentagem |
| --- | ---: | ---: |
| Júnior | 0 | 60% |
| Sénior | 15 | 61% |
| Master | 75 | 63% |
| Coordenador | 250 | 67% |

O slide do Júnior anuncia a comissão de 60% a partir de 1 de janeiro.
O contexto da formação é o plano 2027. A regra de transição de reservas antigas
e a data relevante para aplicar a percentagem não constam destes prints.

### Percurso individual dentro do patamar Coordenador

| Especialização | Pontos próprios | Percentagem |
| --- | ---: | ---: |
| Specialist / Especialista | 400 | 70% |
| Pro | 750 | 72% |
| Elite | 1.250 | 75% |

São pontos próprios obtidos em 365 dias, sem requisitos de equipa. O patamar
individual é apresentado como válido por 365 dias e renovável. Os prints não
definem o início do ciclo, a renovação, a transição das contas existentes nem
uma fórmula para converter vendas ou margem em pontos.

### Progressão do negócio com equipa

| Patamar | Pontos acumulados apresentados | Percentagem |
| --- | ---: | ---: |
| Diretor | 1.000 | 72% |
| Bronze | 3.500 | 76% |
| Prata | 12.500 | 79% |
| Ouro e superiores | A partir de 50.000 | 80% |

Inclui pontos pessoais e da organização, acumulados, e requisitos de equipa em
linhas separadas. O patamar é mantido com subscrição ativa. Os prints não listam
os requisitos de cada linha nem a nova tabela de remuneração indireta.
Também não dizem se as especializações individuais alteram a qualificação
de uma linha da equipa.

### Bónus de 30 dias

- 50 € para o patrocinador direto, uma vez por novo TP elegível.
- O novo TP tem de atingir 5.000 € em reservas realizadas nos primeiros 30 dias.
- Pagamento depois do check-out de todas as reservas elegíveis desse período.
- O patrocinador tem de ter 10.000 € de vendas.
- A simples adesão não dá direito ao pagamento.

Faltam a janela e o momento de verificação dos 10.000 €, o tratamento de
cancelamentos/Gifts e a transição das contas e reservas existentes.

### Exemplos e limite da interpretação

Os três exemplos de venda de 10.000 € são coerentes com a multiplicação da
margem média por uma percentagem: 12% × 60% = 720 €, 12% × 70% = 840 € e
12% × 80% = 960 €. Os exemplos com concorrentes não definem percentagens
adicionais para a iCliGo.

O exemplo de 500.000 € de vendas mostra 22.000 € no plano anterior e 44.400 €
no plano 2027, partindo de Júnior. Uma taxa fixa de 60% sobre 12% de margem
resultaria em 36.000 €. O print não permite saber que progressões, margens,
bónus ou outros pressupostos conduzem aos 44.400 €. Não replicar esse total
como fórmula sem a respetiva decomposição.

## Comparação com a implementação atual

- `src/lib/patamares-carreira.ts`: já contém 15 / 75 / 250 / 1.000 / 3.500 /
  12.500 / 50.000 pontos e os patamares superiores. Os limiares visíveis nos
  prints não exigem trocar estes valores. Faltam as especializações próprias
  por ciclo e a seleção da percentagem aplicável.
- `src/lib/consultor-jornada.ts` e o detalhe da organização: usam pontos de
  carreira acumulados e o nível registado. Não calculam um saldo próprio de
  365 dias. Continuam a precisar dos requisitos de linhas confirmados.
- `src/lib/consultor-negocio.ts`: as projeções atuais multiplicam o acumulado
  parcial por um fator anual, durante cinco anos. Não simulam margem,
  percentagens por percurso, alterações de patamar, validade dos ciclos ou
  elegibilidade para o bónus.
- A recolha em `src/lib/consultor-negocio-ponte.ts` guarda faturação total,
  comissões ativas + passivas, pontos totais do período e dimensão da
  organização. Estes totais não identificam margem de cada reserva, pontos
  próprios de um ciclo, check-outs elegíveis ou decomposição dos bónus.
- `src/lib/equipa-import.ts`: a importação conserva nível, estado, vendas
  próprias acumuladas, pontos e data de entrada. Não conserva a série
  diária de pontos próprios nem a data de validade de uma especialização.

A Faturação Total atual também inclui subscrições e Gifts. Não a usar
automaticamente como se fosse o valor de reservas elegíveis em cada regra.
As comissões históricas confirmadas no MyOffice conservam os seus valores;
uma simulação do plano novo deve ficar identificada como cenário.

### Fonte pública anterior

Foi consultado novamente em 29/12/2026 o [Plano de Vendas e Incentivos público](https://s3.eu-central-2.wasabisys.com/icligo-legal/compensation_plan_pt.pdf).
O ficheiro de 18 páginas ainda apresenta a tabela antiga de comissões diretas
de 30% a 50% na página 7, e os limiares/linhas atuais na página 14. Nas páginas
4 e 6 descreve pontos e comissões confirmados após a conclusão do serviço e
exemplos de pontos variáveis. Não confirma os ciclos Specialist/Pro/Elite nem
o novo bónus dos prints. É necessário o regulamento 2027 para resolver essas
lacunas; não misturar automaticamente fórmulas de versões diferentes.

## Alterações a preparar depois das respostas

1. Mostrar os dois percursos e a percentagem válida mais alta para vendas próprias.
2. Acompanhar pontos próprios por ciclo, objetivo seguinte e validade da especialização.
3. Preservar a carreira confirmada, os pontos acumulados e os requisitos de linhas
   que forem mantidos pelo novo regulamento.
4. Simular vendas próprias usando margem e percentagem, distinguindo a parcela
   de equipa e os bónus cuja fórmula estiver confirmada.
5. Apresentar a origem e data de cada dado; campos sem fonte continuam por confirmar.
6. Tratar o bónus de 30 dias com estados de elegibilidade e check-out apenas
   quando existirem dados para o verificar.
7. Preservar os mapas históricos e a privacidade por conta. A primeira revisão
   mantém o âmbito da conta de teste; este levantamento não publica alterações.

## Perguntas reunidas

1. **Entrada em vigor e transição:** confirmas 01/01/2027? A nova comissão aplica-se
   pela data de criação, pagamento ou check-out da reserva? Como ficam reservas
   anteriores com viagem depois dessa data?
2. **Ciclo individual:** os 365 dias começam na adesão, em 01/01/2027, na obtenção
   da especialização ou são uma janela móvel? Como se renovam e o que acontece
   quando não se atinge de novo a meta? Contam pontos próprios de 2026?
3. **Pontos e fontes:** a empresa mudou a fórmula dos pontos próprios ou a data em
   que ficam confirmados? O MyOffice vai mostrar separadamente pontos próprios
   do ciclo, especialização/validade e margem das reservas? Falta esse detalhe
   nas fontes que o dashboard recolhe hoje.
4. **Requisitos de equipa:** as combinações de Masters/Coordenadores/Diretores e
   linhas mantêm-se? Specialist, Pro e Elite continuam a contar como Coordenador
   para esses requisitos?
5. **Remuneração da equipa:** mantém-se a tabela de comissões indiretas e os
   incentivos por níveis do plano anterior? Há uma tabela 2027 para os simular?
   Os prints só explicam as percentagens aplicáveis às vendas próprias.
6. **Bónus de 50 €:** os 10.000 € do patrocinador são vendas próprias acumuladas
   desde a entrada ou de um período? Têm de existir na adesão do novo TP, no fim
   dos 30 dias ou no pagamento do bónus? Existem regras específicas para
   cancelamentos e Gifts?
7. **Exemplo dos 44.400 €:** inclui progressão durante o ano, outros bónus ou uma
   margem diferente? Existe a conta detalhada apresentada na formação?
8. **Projeções:** quando faltar margem real, queres uma margem ajustável com
   12% como exemplo inicial? A simulação deve mostrar separadamente vendas
   próprias, remuneração da equipa e bónus, além do total?

## Inventário dos prints lidos

Todos os ficheiros abaixo estão em `docs/referencias` e começam por
`WhatsApp Image 2026-12-22 at `.

| Fim do nome | Conteúdo lido |
| --- | --- |
| `14.50.23.jpeg` | Dois percursos, maior percentagem válida e incidência sobre margem |
| `14.50.23 (1).jpeg` | Bónus de 50 €, reservas de 5.000 €, primeiros 30 dias, patrocinador com 10.000 € |
| `14.50.23 (2).jpeg` | Diretor 72%, Bronze 76%, Prata 79%, Ouro e superiores 80% |
| `14.50.23 (3).jpeg` | Exemplo de 500.000 €: 22.000 € antes e 44.400 € no plano 2027 |
| `14.50.23 (4).jpeg` | Comparação ilustrativa: 960 € com 12% de margem e participação de 80% |
| `14.50.23 (5).jpeg` | Comparação ilustrativa: 840 € com 12% de margem e participação de 70% |
| `14.50.23 (6).jpeg` | Comparação ilustrativa: 720 € com 12% de margem e participação de 60% |
| `14.50.24.jpeg` | Specialist / Pro / Elite, pontos próprios e validade de 365 dias |
| `14.50.24 (1).jpeg` | Júnior / Sénior / Master / Coordenador, pontos e percentagens |
| `14.50.24 (2).jpeg` | Resumo dos dois percursos e percentagens sobre a margem |
| `14.50.24 (3).jpeg` | Passagem das comissões diretas de 30–50% para 60–80% |
| `14.50.24 (4).jpeg` | Júnior com 60% a partir de 1 de janeiro |
| `14.50.24 (5).jpeg` | Benefícios anunciados da nova plataforma; sem novas regras de cálculo |
| `14.50.24 (6).jpeg` | Aplicação móvel anunciada para março; documentos offline para viajantes |
| `14.50.24 (7).jpeg` | Organização comercial, propostas, calendário, clientes e confirmação de hotel |
| `14.50.24 (8).jpeg` | Plataforma, propostas assistidas, pipeline, sugestões e aplicação em março |
| `14.50.24 (9).jpeg` | Apresentação iCliGo Next e apoio da plataforma ao trabalho do TP |

Os cinco últimos prints são anúncios de funcionalidades. Não acrescentam
fórmulas para comissões, pontos ou projeções, nem constituem um pedido de
reconstruir essas funcionalidades no dashboard da equipa.
