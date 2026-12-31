# Placas, horda do Necromante e multiplicadores dos equipamentos

[Explorar os confrontos no painel](invocacoes-placas.html) · [Baixar as 504 comparações em CSV](invocacoes-placas.csv)

> Estudo anterior à integração completa da PR #450. A curva de dano foi antecipada para este ensaio. Os 26 poderes dos equipamentos ainda estavam em desenvolvimento.

## Leitura dos resultados

- **Escopo da correção.** A regra ampla alterava 7 lutas do Arqueiro, 33 do Mago e 20 do Artífice. O total geral de vitórias escondia o erro. Na primeira semente da horda de nível 50, o Arqueiro básico no direto voltou a vencer em 42,0 s. Na segunda formação de Hiemália, o Mago especializado no direto voltou a morrer em 15,2 s. Os dois voltaram a reproduzir o controle sem redução.
- **Decisões do Necromante.** A vantagem do modo de classe sobre o direto passou de 4 para 9 vitórias em 36. A build otimizada no modo de classe passou de 10 para 12 vitórias em 12. Os três sucessos adicionais do modo de classe vieram do Dragão do Silêncio, um com a especializada e dois com a otimizada. Nos outros três encontros, a quantidade de vitórias desse modo ficou igual.
- **Perfuração.** Os servos do robô de classe retiraram 30.423 PV através de placas na regra antiga e 50.338 na nova. No direto, foram 72 e 0. O coeficiente sobre a vida permaneceu integral. A placa mais durável também pode prolongar a janela para perfurar antes da próxima imunidade. Esta rodada mede o resultado conjunto do combate e não identifica uma causa única para cada vitória.
- **Equipamentos.** A troca dos multiplicadores sozinha reduziu as vitórias de 108 para 96 no direto e de 218 para 200 no modo de classe. Entre as vitórias compartilhadas, a mediana da diferença de tempo por luta foi de +3,6 s e +2,7 s, respectivamente. Esse efeito é maior do que o da regra das placas na amostra.
- **Limite da amostra.** Antes de generalizar o resultado do Necromante, vale repetir a luta contra o Dragão com mais sementes e comparar com outros chefes. As fichas não incluem os novos poderes compensatórios de equipamento.

## O que muda nas placas com os equipamentos novos

O controle aplica 100% do dano às placas. A regra corrigida aplica 30% apenas aos golpes dos servos, reanimados e ecos da horda do Necromante, inclusive sob posse. Um ataque de 100 que perfura tira 30 da placa e 100 da vida se ambos tiverem reserva suficiente. Sem placa, os 100 vão para a vida. A regra vale para comuns e chefes.

As seis outras classes repetiram os resultados do controle nas **432 lutas**, inclusive tempo, vida mínima, mana final e dano. O comparativo abaixo usa a curva de equipamentos nova nos dois lados.

| Modo | Vitórias | Taxa | Mortes | Limites | Ganhas / perdidas | Vitórias comuns | Segundos |
|:---|---:|---:|---:|---:|---:|---:|---:|
| Direto | 96 → 94 | 38,1% → 37,3% | 140 → 142 | 16 → 16 | +2 / −4 | 92 | 29,9 → 29,9 |
| Classe | 200 → 203 | 79,4% → 80,6% | 8 → 8 | 44 → 41 | +3 / −0 | 200 | 24,8 → 24,4 |

As setas mostram antes → depois. As contagens de vitórias são por modo. Os tempos são medianas em segundos apenas das lutas vencidas nas duas versões pelo mesmo modo. O traço indica ausência de vitórias em comum. Ganhas e perdidas contam mudanças de vitória em confrontos pareados.

| Classe | Lutas por modo | Direto | Classe | Segundos no direto | Segundos no modo de classe |
|:---|---:|---:|---:|---:|---:|
| Guerreiro | 36 | 16 → 16 | 27 → 27 | 36,9 → 36,9 | 24,4 → 24,4 |
| Mago | 36 | 23 → 23 | 31 → 31 | 21,4 → 21,4 | 20,7 → 20,7 |
| Arqueiro | 36 | 6 → 6 | 30 → 30 | 41,5 → 41,5 | 25,8 → 25,8 |
| Necromante | 36 | 22 → 20 | 26 → 29 | 30,1 → 30,1 | 25,3 → 23,7 |
| Alquimista | 36 | 11 → 11 | 31 → 31 | 23,1 → 23,1 | 28,8 → 28,8 |
| Druida | 36 | 12 → 12 | 25 → 25 | 31,3 → 31,3 | 26,3 → 26,3 |
| Artífice | 36 | 6 → 6 | 30 → 30 | 34,6 → 34,6 | 24,0 → 24,0 |

| Build | Lutas por modo | Direto | Classe | Segundos no direto | Segundos no modo de classe |
|:---|---:|---:|---:|---:|---:|
| Básica | 84 | 19 → 19 | 52 → 52 | 34,2 → 34,2 | 27,6 → 27,3 |
| Especializada | 84 | 45 → 44 | 71 → 72 | 28,8 → 28,7 | 24,4 → 24,4 |
| Otimizada | 84 | 32 → 31 | 77 → 79 | 24,0 → 25,7 | 23,4 → 21,9 |

| Encontro | Lutas por modo | Direto | Classe | Segundos no direto | Segundos no modo de classe |
|:---|---:|---:|---:|---:|---:|
| Horda 30 × 50 | 63 | 31 → 30 | 56 → 56 | 31,3 → 31,3 | 27,4 → 27,4 |
| Rei das Fagulhas 40 × 60 | 63 | 32 → 32 | 62 → 62 | 31,0 → 30,9 | 26,6 → 26,4 |
| Dragão do Silêncio 40 × 60 | 63 | 1 → 0 | 25 → 28 | — | 29,4 → 29,4 |
| Apoios 60 × 75 | 63 | 32 → 32 | 57 → 57 | 18,4 → 18,4 | 16,2 → 16,9 |

## Necromante

| Modo | Vitórias | Taxa | Mortes | Limites | Ganhas / perdidas | Vitórias comuns | Segundos |
|:---|---:|---:|---:|---:|---:|---:|---:|
| Direto | 22 → 20 | 61,1% → 55,6% | 11 → 13 | 3 → 3 | +2 / −4 | 18 | 30,1 → 30,1 |
| Classe | 26 → 29 | 72,2% → 80,6% | 0 → 0 | 10 → 7 | +3 / −0 | 26 | 25,3 → 23,7 |

| Encontro | Lutas por modo | Direto | Classe | Segundos no direto | Segundos no modo de classe | Vida retirada no direto | Vida retirada no modo de classe |
|:---|---:|---:|---:|---:|---:|---:|---:|
| Horda 30 × 50 | 9 | 6 → 5 | 6 → 6 | 27,8 → 27,7 | 30,9 → 30,9 | 87,4% → 87,7% | 95,3% → 94,9% |
| Rei das Fagulhas 40 × 60 | 9 | 9 → 9 | 9 → 9 | 31,2 → 31,2 | 24,0 → 20,3 | 100,0% → 100,0% | 100,0% → 100,0% |
| Dragão do Silêncio 40 × 60 | 9 | 1 → 0 | 2 → 5 | — | 32,5 → 22,1 | 12,1% → 0,8% | 62,0% → 81,8% |
| Apoios 60 × 75 | 9 | 6 → 6 | 9 → 9 | 31,7 → 33,9 | 18,1 → 21,5 | 82,3% → 75,5% | 100,0% → 100,0% |

Vida retirada é a média da fração de PV ausentes no fim, incluindo mortes e combates que chegaram aos 45 s. Cada alvo inicial pesa igualmente na sua luta.

| Modo e regra | Lutas com impacto da horda na placa | Dano da horda às placas | Dano da horda à vida | Parcela à vida com placa ativa | Placas quebradas por todas as fontes |
|:---|---:|---:|---:|---:|---:|
| Direto · 100% | 35 | 29728 | 76953 | 72 | 323 |
| Direto · 30% | 35 | 12481 | 71265 | 0 | 312 |
| Classe · 100% | 35 | 31378 | 75284 | 30423 | 352 |
| Classe · 30% | 35 | 16462 | 91142 | 50338 | 342 |

A parcela com placa ativa já integra o dano à vida. As somas excluem reforços. O coeficiente de 30% vale por golpe antes do limite de PV da placa. O dano efetivo acumulado também depende da duração, dos golpes realizados e do excesso descartado na quebra. Frações são acumuladas em centésimos.

### Lutas do Necromante que mudaram de desfecho

| Build | Modo | Encontro | Semente | 100% | 30% |
|:---|---:|---:|---:|---:|---:|
| Básica | Direto | Horda 30 × 50 | 1000 | vitória em 43,8 s | limite em 45,0 s |
| Básica | Direto | Apoios 60 × 75 | 16838 | limite em 45,0 s | vitória em 32,6 s |
| Especializada | Direto | Apoios 60 × 75 | 8919 | vitória em 25,5 s | morte em 9,4 s |
| Especializada | Classe | Dragão do Silêncio 40 × 60 | 16838 | limite em 45,0 s | vitória em 40,8 s |
| Otimizada | Direto | Dragão do Silêncio 40 × 60 | 16838 | vitória em 42,8 s | morte em 13,4 s |
| Otimizada | Direto | Apoios 60 × 75 | 8919 | vitória em 17,1 s | morte em 12,0 s |
| Otimizada | Direto | Apoios 60 × 75 | 16838 | morte em 13,7 s | vitória em 18,5 s |
| Otimizada | Classe | Dragão do Silêncio 40 × 60 | 8919 | limite em 45,0 s | vitória em 35,3 s |
| Otimizada | Classe | Dragão do Silêncio 40 × 60 | 16838 | limite em 45,0 s | vitória em 27,9 s |

## As sete classes nas três builds

São 12 lutas por linha em cada modo, com a curva nova. As colunas de saldo indicam quantas lutas passaram a ser vencidas e quantas deixaram de ser vencidas.

| Classe | Build | Direto | Classe | Saldo direto | Saldo classe | Segundos no direto | Segundos no modo de classe |
|:---|---:|---:|---:|---:|---:|---:|---:|
| Guerreiro | Básica | 4 → 4 | 7 → 7 | +0 / −0 | +0 / −0 | 37,4 → 37,4 | 23,4 → 23,4 |
| Guerreiro | Especializada | 7 → 7 | 9 → 9 | +0 / −0 | +0 / −0 | 39,1 → 39,1 | 28,7 → 28,7 |
| Guerreiro | Otimizada | 5 → 5 | 11 → 11 | +0 / −0 | +0 / −0 | 30,7 → 30,7 | 21,2 → 21,2 |
| Mago | Básica | 7 → 7 | 8 → 8 | +0 / −0 | +0 / −0 | 33,5 → 33,5 | 21,4 → 21,4 |
| Mago | Especializada | 7 → 7 | 11 → 11 | +0 / −0 | +0 / −0 | 19,3 → 19,3 | 19,5 → 19,5 |
| Mago | Otimizada | 9 → 9 | 12 → 12 | +0 / −0 | +0 / −0 | 19,5 → 19,5 | 22,7 → 22,7 |
| Arqueiro | Básica | 1 → 1 | 9 → 9 | +0 / −0 | +0 / −0 | 42,0 → 42,0 | 28,5 → 28,5 |
| Arqueiro | Especializada | 4 → 4 | 10 → 10 | +0 / −0 | +0 / −0 | 38,6 → 38,6 | 28,5 → 28,5 |
| Arqueiro | Otimizada | 1 → 1 | 11 → 11 | +0 / −0 | +0 / −0 | 41,1 → 41,1 | 20,5 → 20,5 |
| Necromante | Básica | 6 → 6 | 7 → 7 | +1 / −1 | +0 / −0 | 34,6 → 36,3 | 28,2 → 27,7 |
| Necromante | Especializada | 9 → 8 | 9 → 10 | +0 / −1 | +1 / −0 | 28,0 → 27,9 | 21,5 → 21,5 |
| Necromante | Otimizada | 7 → 6 | 10 → 12 | +1 / −2 | +2 / −0 | 30,3 → 30,3 | 26,6 → 19,9 |
| Alquimista | Básica | 1 → 1 | 8 → 8 | +0 / −0 | +0 / −0 | 8,9 → 8,9 | 29,0 → 29,0 |
| Alquimista | Especializada | 8 → 8 | 11 → 11 | +0 / −0 | +0 / −0 | 24,9 → 24,9 | 26,6 → 26,6 |
| Alquimista | Otimizada | 2 → 2 | 12 → 12 | +0 / −0 | +0 / −0 | 15,4 → 15,4 | 29,1 → 29,1 |
| Druida | Básica | 0 → 0 | 6 → 6 | +0 / −0 | +0 / −0 | — | 33,4 → 33,4 |
| Druida | Especializada | 7 → 7 | 10 → 10 | +0 / −0 | +0 / −0 | 31,3 → 31,3 | 23,2 → 23,2 |
| Druida | Otimizada | 5 → 5 | 9 → 9 | +0 / −0 | +0 / −0 | 31,3 → 31,3 | 31,8 → 31,8 |
| Artífice | Básica | 0 → 0 | 7 → 7 | +0 / −0 | +0 / −0 | — | 30,6 → 30,6 |
| Artífice | Especializada | 3 → 3 | 11 → 11 | +0 / −0 | +0 / −0 | 35,8 → 35,8 | 24,1 → 24,1 |
| Artífice | Otimizada | 3 → 3 | 12 → 12 | +0 / −0 | +0 / −0 | 33,4 → 33,4 | 17,9 → 17,9 |

## Efeito dos itens, isolado da regra de placas

Agora a seta representa multiplicadores antigos → novos. Todas as fontes aplicam 100% do dano às placas nas duas versões.

| Modo | Vitórias | Taxa | Mortes | Limites | Ganhas / perdidas | Vitórias comuns | Segundos |
|:---|---:|---:|---:|---:|---:|---:|---:|
| Direto | 108 → 96 | 42,9% → 38,1% | 137 → 140 | 7 → 16 | +11 / −23 | 85 | 26,1 → 29,9 |
| Classe | 218 → 200 | 86,5% → 79,4% | 5 → 8 | 29 → 44 | +3 / −21 | 197 | 21,8 → 24,6 |

| Classe | Lutas por modo | Direto | Classe | Segundos no direto | Segundos no modo de classe |
|:---|---:|---:|---:|---:|---:|
| Guerreiro | 36 | 16 → 16 | 26 → 27 | 32,8 → 37,4 | 22,8 → 23,4 |
| Mago | 36 | 24 → 23 | 34 → 31 | 23,3 → 21,0 | 20,6 → 20,7 |
| Arqueiro | 36 | 8 → 6 | 32 → 30 | 34,1 → 41,5 | 23,6 → 25,8 |
| Necromante | 36 | 26 → 22 | 32 → 26 | 27,1 → 30,1 | 22,1 → 25,3 |
| Alquimista | 36 | 10 → 11 | 33 → 31 | 24,0 → 24,4 | 20,5 → 28,9 |
| Druida | 36 | 15 → 12 | 28 → 25 | 21,9 → 31,3 | 22,1 → 26,3 |
| Artífice | 36 | 9 → 6 | 33 → 30 | 25,9 → 34,6 | 19,5 → 24,0 |

| Build | Lutas por modo | Direto | Classe | Segundos no direto | Segundos no modo de classe |
|:---|---:|---:|---:|---:|---:|
| Básica | 84 | 25 → 19 | 63 → 52 | 29,8 → 34,6 | 22,5 → 27,6 |
| Especializada | 84 | 43 → 45 | 77 → 71 | 26,5 → 28,8 | 20,6 → 24,4 |
| Otimizada | 84 | 40 → 32 | 78 → 77 | 22,9 → 23,0 | 22,5 → 22,9 |

| Encontro | Lutas por modo | Direto | Classe | Segundos no direto | Segundos no modo de classe |
|:---|---:|---:|---:|---:|---:|
| Horda 30 × 50 | 63 | 35 → 31 | 61 → 56 | 25,6 → 31,3 | 21,8 → 27,3 |
| Rei das Fagulhas 40 × 60 | 63 | 31 → 32 | 63 → 62 | 27,2 → 31,0 | 23,6 → 26,6 |
| Dragão do Silêncio 40 × 60 | 63 | 2 → 1 | 33 → 25 | 38,5 → 42,8 | 30,7 → 31,1 |
| Apoios 60 × 75 | 63 | 40 → 32 | 61 → 57 | 21,1 → 18,4 | 12,8 → 16,2 |

| Grupo de equipamentos | Nível 30 | Nível 40 | Nível 60 |
|:---|---:|---:|---:|
| Guerreiro, Mago, Arqueiro e Necromante | 34,2% → 4,8% | 45,6% → 5,5% | 68,4% → 7,1% |
| Alquimista, Druida e Artífice | 34,8% → 4,9% | 46,4% → 5,7% | 69,6% → 7,2% |

Os percentuais acima são o bônus fixo de dano das peças somadas. A mudança de bônus de 34,2% para 4,8% leva um golpe de base 100 de 134,2 para 104,8, antes de outros efeitos. A defesa, a vida máxima, a mana máxima e as peças equipadas permaneceram iguais nas 63 fichas.

## Por que a regra ampla foi descartada

A Flecha-âncora é uma flecha cravada que dispara sozinha. O jogo usa a mesma estrutura interna para ela, para o golem da Forja de Auras e para as armas do Artífice. O cajado também permite reanimar um morto emprestado. Nenhum deles é servo da horda. A autoria fica registrada no lançamento, inclusive nos projéteis e efeitos que sobrevivem ao lançador.

Esta tabela compara a tentativa que reduzia todas as invocações com a correção. As duas usam os multiplicadores novos. Lutas alteradas incluem diferenças no tempo, dano, vida, mana ou ações, mesmo com a mesma vitória ou derrota.

| Classe | Lutas com impacto sob a regra ampla | Lutas alteradas em 72 | Vitórias no direto | Vitórias no modo de classe |
|:---|---:|---:|---:|---:|
| Guerreiro | 0 | 0 | 16 → 16 | 27 → 27 |
| Mago | 39 | 33 | 24 → 23 | 31 → 31 |
| Arqueiro | 19 | 7 | 5 → 6 | 30 → 30 |
| Necromante | 70 | 0 | 20 → 20 | 29 → 29 |
| Alquimista | 0 | 0 | 11 → 11 | 31 → 31 |
| Druida | 0 | 0 | 12 → 12 | 25 → 25 |
| Artífice | 23 | 20 | 6 → 6 | 30 → 30 |

## Como foram feitos os testes

- Cada versão tem 504 lutas independentes. São sete classes, três builds, dois robôs, quatro encontros e três sementes de combate (1000, 8919 e 16838). Cada robô joga as mesmas 252 combinações. A horda de nível 50 usa sete inimigos sorteados. As duas lutas de nível 60 usam um chefe cada. Hiemália usa sete inimigos com apoios e alterna formação compacta, aberta e flancos entre sementes.
- Os níveis são jogador × inimigo. Cada combate inicia com vida e mana restauradas. Vitória exige eliminar o grupo inicial e sobreviver até o fim, com limite de 45 s. Reforços podem interferir, mas não são objetivos de vitória. As três sementes por combinação servem para diagnóstico. Variações pequenas precisam de mais amostras.
- O simulador usa [as mesmas fichas](builds-pve.json) e os dois robôs da rodada anterior. A build otimizada foi escolhida no estudo anterior e mantida para permitir a comparação entre as curvas. As peças seguem o equipamento do simulador em cada classe e nível.
- Os testes usaram as fórmulas de dano do trabalho paralelo na revisão `ad4498de` sem integrar a outra ramificação ao jogo. Aplicam 0,12% por nível até o 10, depois 21% desse ritmo, ponderados por raridade e slot. Os bônus se somam sobre a mesma base, com teto de 15% por peça. Os poderes adicionais de equipamento e os selos ficaram fora deste ensaio.
- O controle de 100% com os multiplicadores antigos foi validado contra os resultados anteriores. As 72 lutas do Necromante com os itens novos foram também repetidas com a classificação corrigida e coeficiente de 100% para conferir o controle. Os totais de dano da horda usam essa repetição. As colunas específicas da horda no CSV só são preenchidas para o Necromante.
