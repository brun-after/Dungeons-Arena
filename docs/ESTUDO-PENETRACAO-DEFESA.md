# Defesa e penetração no PvE

## Regras do combate

O reforço começa no nível 21 da criatura e para de crescer no 100. No Mundo e na Campanha, cada nível acima de 20 soma 0,4 ponto aos comuns e 0,5 aos chefes. No nível 50 são +12 e +15, no 75 são +22 e +27,5. O nível, os itens e o poder do jogador não entram nessa conta. PvP, bonecos, invocações e criaturas auxiliares com dono ficam fora.

A penetração vale só para o golpe. Uma abertura dá 35% ao acertar pelas costas, contornar a guarda ativa ou explorar uma brecha, exposição ou controle. Aberturas simultâneas contam uma vez. A ação de classe dá 35 ou 60 pontos percentuais adicionais. O teto é 95% e o mesmo critério vale para os dois bots e para pessoas.

| Classe | Preparo de 35% | Preparo de 60% |
| --- | ---: | ---: |
| Guerreiro | Postura ativa em contato | Salto, 4 ou mais de impulso no golpe marcial ou resposta ao adversário aparado |
| Mago | Alternar elementos em até 3 s no mesmo alvo | Liberar sobrecarga no voo ou pela Mana Zone |
| Arqueiro | Marca própria ou duas pontas na flecha | Mira cheia ou cópia da Linha do Espelho |
| Necromante | Foco ou proteção em vigor, com assistência da horda para o mestre | Ordem com cerco ou Domínio ≥ 75, ou golpe do corpo possuído |
| Alquimista | Mistura ou poção desestabilizada com atração ou repulsão | Combinar mistura e instabilidade na mesma reação |
| Druida | Primeiros 2 s da forma ou rotação de quimeras completa | Primeiros 2 s da quimera ou detonação das marcas da travessia |
| Artífice | Foco do construto ou alvo a até 2 células de peça própria | Desmontagem ofensiva, cerco com peça até 4 células, zona ou máquina |

O bônus reduz a Defesa base e o reforço nas duas etapas da fórmula híbrida. A parte fixa do reforço fica limitada a 10% do saldo depois da base e também recebe penetração. Isso protege rajadas e golpes pequenos. A mecânica mantém as regras de resistência elemental, imunidade, absorção, escudo, postura e objetivos de chefe. Não adiciona vida nem altera as fichas salvas.

Um impacto de 100 contra Defesa base 2 e reforço 12 passa de 96,1 antes para 77,4 sem preparo. A combinação de 60% da classe e 35% de abertura faz passar 98,7. Os valores representam só a etapa da Defesa, antes dos demais efeitos e do arredondamento.

O Monstruário informa a Defesa do nível registrado. Após a vitória, as táticas explicam a combinação da classe. A sigla PEN aparece no número de dano quando há penetração e o registro de combate detalha o percentual dos seus golpes.

## Ensaio comparativo

Foram comparados 840 confrontos por versão, com as mesmas 7 classes, 3 builds, 2 modos de jogo, 4 encontros e 5 sementes por combinação. Cada combate começa com ficha nova e dura até 45 s. A horda tem sete comuns. A de Hiemália inclui os três apoios em formações compacta, aberta e de flancos. Os chefes são enfrentados separadamente.

**A** usa o estado local anterior com Defesa híbrida, antes de incorporar as alterações de loot da PR #447. As três versões partem dessa mesma base de combate. **B** adiciona só a Defesa de nível, com penetração desativada. **C** aplica a nova regra completa. O bot direto também pode explorar uma abertura e acionar preparos. O bot de classe usa seus movimentos habituais e, no encontro com apoios, prioriza essas peças. Os bots não receberam decisões novas para este ensaio.

Pares são os confrontos vencidos nas três versões. As colunas de tempo mostram a mediana das variações percentuais calculadas em cada par. Valor negativo indica vitória mais rápida. Defesa ignorada é a média dos percentuais de penetração, incluindo zeros, nos impactos positivos com reforço de nível. Com preparo é a parcela desses impactos com bônus da classe. Essas medidas usam todos os desfechos da versão final, sem ponderar pelo dano. Não incluem efeitos periódicos nem pulsos que não emitem eventos de impacto.

| Modo | Lutas | Vitórias A → B → C | Pares | C vs B | C vs A | Defesa ignorada | Com preparo |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Direto | 420 | 356 → 352 → 357 | 341 | -0,7% | +1,4% | 30,2% | 22,5% |
| Classe | 420 | 418 → 417 → 419 | 416 | -1,5% | 0,0% | 44,5% | 41,2% |

## Duração até a vitória

| Modo | Comparação | Pares | Mais rápidas | Iguais | Mais lentas | Diferença média |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Direto | C vs A | 341 | 40 | 111 | 190 | 1,2 s |
| Direto | C vs B | 341 | 183 | 115 | 43 | -0,5 s |
| Classe | C vs A | 416 | 60 | 177 | 179 | 0,6 s |
| Classe | C vs B | 416 | 225 | 133 | 58 | -0,8 s |

## Por classe

| Grupo | Modo | Lutas | Vitórias A → B → C | Pares | C vs B | C vs A | Defesa ignorada | Com preparo |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Guerreiro | Direto | 60 | 56 → 54 → 58 | 54 | -1,2% | 0,0% | 42,3% | 48,3% |
| Guerreiro | Classe | 60 | 60 → 60 → 60 | 60 | -1,9% | 0,0% | 48,6% | 59,5% |
| Mago | Direto | 60 | 58 → 56 → 57 | 56 | -2,4% | +3,8% | 27,0% | 33,4% |
| Mago | Classe | 60 | 60 → 60 → 60 | 60 | -4,6% | +1,7% | 42,8% | 49,1% |
| Arqueiro | Direto | 60 | 40 → 41 → 41 | 39 | -0,7% | 0,0% | 43,3% | 36,0% |
| Arqueiro | Classe | 60 | 60 → 60 → 60 | 60 | -11,4% | 0,0% | 57,9% | 52,5% |
| Necromante | Direto | 60 | 60 → 60 → 59 | 59 | 0,0% | +5,0% | 19,3% | 0,0% |
| Necromante | Classe | 60 | 60 → 60 → 60 | 60 | -0,6% | 0,0% | 42,9% | 40,3% |
| Alquimista | Direto | 60 | 48 → 52 → 51 | 48 | 0,0% | 0,0% | 29,0% | 5,7% |
| Alquimista | Classe | 60 | 59 → 59 → 59 | 59 | 0,0% | 0,0% | 33,4% | 18,4% |
| Druida | Direto | 60 | 57 → 53 → 54 | 52 | 0,0% | 0,0% | 39,7% | 44,2% |
| Druida | Classe | 60 | 60 → 58 → 60 | 58 | 0,0% | 0,0% | 39,9% | 39,4% |
| Artífice | Direto | 60 | 37 → 36 → 37 | 33 | -3,1% | +8,1% | 28,1% | 10,6% |
| Artífice | Classe | 60 | 59 → 60 → 60 | 59 | -2,9% | 0,0% | 43,4% | 26,1% |

## Por build

| Grupo | Modo | Lutas | Vitórias A → B → C | Pares | C vs B | C vs A | Defesa ignorada | Com preparo |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Básica | Direto | 140 | 106 → 100 → 104 | 94 | -0,3% | +2,4% | 29,2% | 23,2% |
| Básica | Classe | 140 | 138 → 138 → 139 | 137 | -2,0% | 0,0% | 46,1% | 43,2% |
| Especializada | Direto | 140 | 119 → 120 → 121 | 118 | -0,6% | +2,2% | 31,6% | 24,1% |
| Especializada | Classe | 140 | 140 → 140 → 140 | 140 | -2,4% | 0,0% | 43,8% | 40,1% |
| Otimizada | Direto | 140 | 131 → 132 → 132 | 129 | -1,1% | +0,6% | 29,8% | 20,3% |
| Otimizada | Classe | 140 | 140 → 139 → 140 | 139 | 0,0% | 0,0% | 43,2% | 39,9% |

## Por encontro

| Grupo | Modo | Lutas | Vitórias A → B → C | Pares | C vs B | C vs A | Defesa ignorada | Com preparo |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Horda 30 × 50 | Direto | 105 | 81 → 80 → 82 | 74 | 0,0% | +3,1% | 28,1% | 22,6% |
| Horda 30 × 50 | Classe | 105 | 103 → 104 → 104 | 103 | -1,8% | +1,1% | 37,5% | 35,9% |
| Rei das Fagulhas 40 × 60 | Direto | 105 | 105 → 105 → 105 | 105 | -2,2% | +3,7% | 38,1% | 22,0% |
| Rei das Fagulhas 40 × 60 | Classe | 105 | 105 → 105 → 105 | 105 | -3,3% | 0,0% | 54,3% | 47,8% |
| Dragão do Silêncio 40 × 60 | Direto | 105 | 79 → 77 → 77 | 77 | -1,1% | +0,2% | 29,0% | 20,0% |
| Dragão do Silêncio 40 × 60 | Classe | 105 | 105 → 103 → 105 | 103 | -4,3% | 0,0% | 52,9% | 46,3% |
| Apoios 60 × 75 | Direto | 105 | 91 → 90 → 93 | 85 | 0,0% | 0,0% | 28,9% | 24,4% |
| Apoios 60 × 75 | Classe | 105 | 105 → 105 → 105 | 105 | 0,0% | 0,0% | 43,5% | 42,0% |

## Leitura dos resultados

**Direto** terminou com 357 vitórias, 58 mortes e 5 por limite de tempo. Entre A e C, o saldo foi de 11 novas vitórias e 10 vitórias perdidas. Entre os 341 pares, as medianas de duração foram 10,5 s antes, 12,7 s com a Defesa adicional e 11,4 s com penetração.

**Classe** terminou com 419 vitórias, 0 mortes e 1 por limite de tempo. Entre A e C, o saldo foi de 1 novas vitórias e 0 vitórias perdidas. Entre os 416 pares, as medianas de duração foram 9,1 s antes, 10,6 s com a Defesa adicional e 9,3 s com penetração.

O modo de classe ignorou uma fração maior de Defesa nas sete classes. As maiores diferenças foram de 23,6 pontos percentuais para Necromante e 15,7 para Mago.

**Rei das Fagulhas 40 × 60** teve 210 vitórias dos jogadores em 210 lutas em cada versão. Este encontro merece uma avaliação própria das aberturas e da primeira resposta do inimigo antes de aumentar a Defesa de todos novamente.

As taxas de vitória do modo de classe já eram altas e cinco sementes por combinação dão pouca resolução para estimar dificuldade. A comparação C contra B isola o efeito de habilitar a penetração. A diferença entre modos também reflete outras decisões dos bots. Estes dados não medem a habilidade de jogadores humanos, o desgaste de hordas consecutivas ou o equilíbrio no nível 100.
