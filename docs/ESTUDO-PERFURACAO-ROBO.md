# Como o robô joga contra placas

Esta medição antecede a regra que limita a 30% o dano da horda do Necromante às placas.

Comparamos o robô anterior e o treinado sob as mesmas [regras de placas independentes](placas-vida.md). As setas mostram antes → depois. As 252 repetições do modo direto foram idênticas em todos os campos registrados. O treino mudou apenas as decisões do modo de classe.

[Painel interativo](perfuracao-robo.html) · [Tabela das 504 comparações](perfuracao-robo.csv) · [Fichas](builds-pve.json) · [Regras dos encontros](../tools/balanceamento/builds/combate.ts)

| Modo | Lutas por versão | Vitórias | Ganhas / perdidas | Vitórias nos dois | Medianas (s) | Dano à vida com placa |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Direto | 252 | 108 → 108 | +0 / −0 | 108 | 26,8 → 26,8 | 21,6% → 21,6% |
| Classe | 252 | 203 → 218 | +20 / −5 | 198 | 23,8 → 21,7 | 42,6% → 50,5% |

Medianas usam apenas as lutas vencidas nas duas versões do mesmo modo. Ganhas e perdidas contam mudanças de resultado entre vitória e qualquer falha. A última coluna divide a soma dos PV removidos enquanto ainda havia uma placa pela soma de todos os PV removidos dos alvos originais. Inclui o golpe que quebra a última placa quando também atinge a vida. Pesa mais as lutas com muito dano. O desgaste das placas e o dano aos reforços ficam fora dessa soma.

## Leitura dos resultados

- O robô de classe converteu 20 derrotas em vitórias e perdeu cinco vitórias anteriores. Houve duas mortes a menos e 13 lutas a menos encerradas por tempo. O Dragão do Silêncio respondeu por nove das 15 vitórias líquidas, com 33 vitórias em 63 lutas após o treino.
- O Alquimista ganhou oito vitórias em 36 lutas, cinco com a build básica. O Guerreiro mais que dobrou a parcela de dano perfurante e terminou com as mesmas 26 vitórias. Nas fichas otimizadas das sete classes houve oito vitórias a mais, mas a mediana das vitórias em comum aumentou de 19,7 para 21,7 segundos.
- As cinco regressões foram três do Guerreiro básico (duas mortes contra os apoios e um limite de tempo na horda 50), uma do Arqueiro especializado e uma do Artífice básico (ambas por tempo no Dragão).
- Em duas das 252 comparações finais o modo direto venceu e o de classe falhou. Foram o Guerreiro básico e o Necromante básico contra a horda 50, ambos na semente de índice zero e por tempo. Em 112 ocorreu o inverso.

## Resultados por classe

| Modo de classe | Lutas por versão | Vitórias | Ganhas / perdidas | Vitórias nos dois | Medianas (s) | Dano à vida com placa |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Guerreiro | 36 | 26 → 26 | +3 / −3 | 23 | 22,7 → 21,8 | 25,8% → 58,6% |
| Mago | 36 | 32 → 34 | +2 / −0 | 32 | 25,2 → 21,2 | 30,7% → 35,1% |
| Arqueiro | 36 | 31 → 32 | +2 / −1 | 30 | 29,2 → 23,6 | 20,8% → 25,1% |
| Necromante | 36 | 30 → 32 | +2 / −0 | 30 | 23,7 → 24,1 | 37,1% → 36,8% |
| Alquimista | 36 | 25 → 33 | +8 / −0 | 25 | 23,2 → 18,5 | 66,8% → 76,7% |
| Druida | 36 | 26 → 28 | +2 / −0 | 26 | 23,8 → 21,8 | 58,5% → 60,2% |
| Artífice | 36 | 33 → 33 | +1 / −1 | 32 | 23,1 → 19,5 | 58,3% → 61,3% |

## Modo direto e modo de classe depois do treino

A comparação abaixo muda o modo de jogar e mantém a mesma semente. As duas medianas usam apenas as partidas em que ambos venceram.

| Classe | Pares | Direto | Classe | Só direto | Só classe | Ambos | Direto → classe (s) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Guerreiro | 36 | 16 | 26 | 1 | 11 | 15 | 32,8 → 23,0 |
| Mago | 36 | 24 | 34 | 0 | 10 | 24 | 23,4 → 18,1 |
| Arqueiro | 36 | 8 | 32 | 0 | 24 | 8 | 30,7 → 18,9 |
| Necromante | 36 | 26 | 32 | 1 | 7 | 25 | 26,9 → 22,5 |
| Alquimista | 36 | 10 | 33 | 0 | 23 | 10 | 23,5 → 18,3 |
| Druida | 36 | 15 | 28 | 0 | 13 | 15 | 24,1 → 18,6 |
| Artífice | 36 | 9 | 33 | 0 | 24 | 9 | 28,9 → 12,9 |
| Total | 252 | 108 | 218 | 2 | 112 | 106 | 26,6 → 19,9 |

## As 21 combinações de classe e build

| Classe e build | Por modo | Direto antes | Direto depois | Classe antes → depois | Ganhas / perdidas | Vitórias nos dois (classe) | Medianas classe (s) | Dano à vida com placa (classe) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Guerreiro · Básica | 12 | 5 | 5 | 9 → 7 | +1 / −3 | 6 | 30,6 → 21,5 | 30,4% → 55,0% |
| Guerreiro · Especializada | 12 | 6 | 6 | 8 → 9 | +1 / −0 | 8 | 28,2 → 24,5 | 13,7% → 52,5% |
| Guerreiro · Otimizada | 12 | 5 | 5 | 9 → 10 | +1 / −0 | 9 | 17,6 → 19,4 | 32,9% → 67,7% |
| Mago · Básica | 12 | 7 | 7 | 10 → 10 | +0 / −0 | 10 | 29,7 → 23,9 | 21,6% → 28,6% |
| Mago · Especializada | 12 | 7 | 7 | 12 → 12 | +0 / −0 | 12 | 21,6 → 19,1 | 22,9% → 24,2% |
| Mago · Otimizada | 12 | 10 | 10 | 10 → 12 | +2 / −0 | 10 | 24,5 → 22,1 | 47,0% → 52,2% |
| Arqueiro · Básica | 12 | 1 | 1 | 9 → 9 | +0 / −0 | 9 | 29,8 → 24,3 | 19,3% → 31,2% |
| Arqueiro · Especializada | 12 | 4 | 4 | 12 → 11 | +0 / −1 | 11 | 32,5 → 25,2 | 18,9% → 26,3% |
| Arqueiro · Otimizada | 12 | 3 | 3 | 10 → 12 | +2 / −0 | 10 | 18,1 → 18,1 | 24,3% → 18,0% |
| Necromante · Básica | 12 | 8 | 8 | 7 → 9 | +2 / −0 | 7 | 25,8 → 28,8 | 27,3% → 26,3% |
| Necromante · Especializada | 12 | 8 | 8 | 11 → 11 | +0 / −0 | 11 | 19,8 → 19,6 | 51,8% → 53,8% |
| Necromante · Otimizada | 12 | 10 | 10 | 12 → 12 | +0 / −0 | 12 | 24,1 → 25,4 | 30,8% → 29,8% |
| Alquimista · Básica | 12 | 0 | 0 | 5 → 10 | +5 / −0 | 5 | 11,9 → 8,2 | 75,0% → 80,1% |
| Alquimista · Especializada | 12 | 7 | 7 | 12 → 12 | +0 / −0 | 12 | 24,1 → 20,5 | 60,1% → 69,3% |
| Alquimista · Otimizada | 12 | 3 | 3 | 8 → 11 | +3 / −0 | 8 | 17,3 → 16,4 | 65,9% → 80,6% |
| Druida · Básica | 12 | 1 | 1 | 8 → 9 | +1 / −0 | 8 | 33,5 → 27,4 | 51,5% → 47,3% |
| Druida · Especializada | 12 | 8 | 8 | 9 → 10 | +1 / −0 | 9 | 16,4 → 16,3 | 59,5% → 74,0% |
| Druida · Otimizada | 12 | 6 | 6 | 9 → 9 | +0 / −0 | 9 | 18,9 → 26,5 | 64,6% → 59,1% |
| Artífice · Básica | 12 | 3 | 3 | 9 → 9 | +1 / −1 | 8 | 37,8 → 25,7 | 52,9% → 49,1% |
| Artífice · Especializada | 12 | 3 | 3 | 12 → 12 | +0 / −0 | 12 | 23,9 → 18,9 | 64,1% → 65,9% |
| Artífice · Otimizada | 12 | 3 | 3 | 12 → 12 | +0 / −0 | 12 | 18,3 → 17,5 | 57,6% → 68,1% |

| Build | Por modo | Direto antes | Direto depois | Classe antes → depois | Ganhas / perdidas | Vitórias nos dois (classe) | Medianas classe (s) | Dano à vida com placa (classe) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Básica | 84 | 25 | 25 | 57 → 63 | +10 / −4 | 53 | 30,2 → 24,6 | 40,1% → 45,4% |
| Especializada | 84 | 43 | 43 | 76 → 77 | +2 / −1 | 75 | 24,2 → 20,6 | 41,6% → 52,1% |
| Otimizada | 84 | 40 | 40 | 70 → 78 | +8 / −0 | 70 | 19,7 → 21,7 | 46,1% → 53,5% |

## Resultados por encontro

| Encontro | Por modo | Direto antes | Direto depois | Classe antes → depois | Ganhas / perdidas | Vitórias nos dois (classe) | Medianas classe (s) | Dano à vida com placa (classe) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Horda 30 × 50 | 63 | 35 | 35 | 58 → 61 | +4 / −1 | 57 | 25,0 → 21,8 | 29,5% → 38,7% |
| Rei das Fagulhas 40 × 60 | 63 | 31 | 31 | 60 → 63 | +3 / −0 | 60 | 28,6 → 23,6 | 38,0% → 58,8% |
| Dragão do Silêncio 40 × 60 | 63 | 2 | 2 | 24 → 33 | +11 / −2 | 22 | 36,3 → 31,6 | 60,5% → 62,2% |
| Apoios 60 × 75 | 63 | 40 | 40 | 61 → 61 | +2 / −2 | 59 | 14,8 → 12,8 | 48,2% → 52,6% |

| Modo | Vitórias / mortes / limites antes | Vitórias / mortes / limites depois |
| --- | ---: | ---: |
| Direto | 108 / 137 / 7 | 108 / 137 / 7 |
| Classe | 203 / 7 / 42 | 218 / 5 / 29 |

## Como cada classe joga

- **Guerreiro**. Intercala os três segundos da Marcha de Guerra com a primeira pancada de cada postura, mesmo no corpo a corpo.

- **Mago**. Prioriza uma magia comum de dano na primeira conjuração ofensiva em voo. Aproveita a descarga no ar mesmo com só um inimigo e antecipa o retorno seguro ao totem.

- **Arqueiro**. Verifica se a linha do tiro atravessa o espelho e prioriza projéteis alinhados. Preserva a flecha preparada e procura um ataque iminente para o Salto para Trás ou um disparo no balanço da corda.

- **Necromante**. Prioriza o inimigo enganado, direciona os servos durante o domínio e usa a primeira ação de um servo disponível entre Setas quando a vida permite.

- **Alquimista**. Mistura contra um alvo isolado e tenta instabilizar o frasco simples antes da detonação. Usa Beber e os movimentos para cobrir as magias comuns.

- **Druida**. Marca também um alvo isolado pelo X e procura gastar os três ataques da quimera contra o alvo principal. Se o chefe está imune e só restam reforços, guarda a sequência quando tem vida suficiente.

- **Artífice**. Espaça vestir e plantar. Mantém a peça de tiro no campo e usa Remanejar para preparar outro ataque mesmo se o alvo estiver parado.

## Amostra histórica separada

Somente a semente de índice zero tem uma [referência com as placas antigas](placas-vida-amostra.csv). A primeira coluna de vitórias recupera a medição histórica com os PV segmentados. As duas seguintes usam as placas independentes. Só a transição entre estas duas isola o efeito do treino.

| Modo | Lutas por versão | Placas antigas | Placas novas antes | Placas novas depois |
| --- | ---: | ---: | ---: | ---: |
| Direto | 84 | 46 | 38 | 38 |
| Classe | 84 | 70 | 66 | 70 |

## Método e limites

A comparação final reúne 1.008 combates, organizados em 504 pares. Cada combate começou com os recursos da ficha restaurados. Cada versão usou 7 classes × 3 perfis × 2 modos × 4 encontros × 3 sementes. Os índices 0, 1 e 2 usam as sementes de combate 1000, 8919 e 16838. Nos apoios de nível 75, correspondem às formações compacta, aberta e flancos. Mantivemos as mesmas fichas, evoluções, atributos e habilidades entre as versões. Os resultados parciais orientaram ajustes no momento da transformação do Druida e na preferência por projéteis do Arqueiro. Para cada um deles, repetimos todos os 36 casos no modo de classe e substituímos a série inteira, inclusive os casos que pioraram. As sementes também serviram para aperfeiçoar as decisões, portanto a amostra mede o resultado nessas situações. Os resultados das tentativas intermediárias ficam fora das tabelas. Um combate termina ao derrotar o grupo inicial, morrer ou atingir 45 segundos. Reforços podem atacar e matar o jogador, mas não precisam ser eliminados para registrar a vitória.

A horda externa tem sete inimigos e a horda de Hiemália tem sete adversários com prioridade para os apoios. Os dois chefes convocam reforços. Os encontros que exigem derrubar torres ou subchefes estão fora desta amostra. Cada combinação de classe e build tem apenas 12 partidas por modo. Cada vitória corresponde a 8,3 pontos percentuais nessa linha. Os resultados descrevem essas fichas, mapas e sementes e não garantem a mesma taxa para jogadores reais.
