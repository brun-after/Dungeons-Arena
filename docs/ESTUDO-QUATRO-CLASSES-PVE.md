# Estratégia de quatro classes no PvE

Comparação local com o combate da revisão 3ab7cd33, antes da Defesa híbrida. As quatro classes usam as mesmas fichas otimizadas, equipamentos, inimigos, formações e sementes de cada par. O limite de combate é de 45 s. As decisões do robô são heurísticas que usam comandos normais do jogo. A escolha das táticas foi iterativa, inclusive nos casos das primeiras 30 sementes. Os números medem este simulador e estas fichas. Não estimam a taxa de vitória de jogadores.

Foram 2.100 combates na comparação final, com cinco condições por caso. As sementes 0 a 29 cobrem três encontros por classe. Para o Druida, a horda aberta e Hiemália também incluem as sementes 30 a 59. Em Hiemália o robô de classe prefere suportes e as formações compacta, aberta e em flancos se alternam. O piloto direto não recebe essa preferência. O Rei é o cenário rei60 do simulador. A mudança nas decisões também pode mudar a ordem dos sorteios após o início do combate.

## Antes e depois do robô de classe

O tempo é a mediana em segundos e a vida é a mediana do menor percentual de HP em cada vitória. A etapa intermediária usa todas as regras novas com as decisões antigas.

| Classe | Encontro | Vitórias antes | Tempo antes | Vida antes (%) | Tempo com regras novas | Vida com regras novas (%) | Vitórias depois | Tempo depois | Vida depois (%) |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Druida | Horda 30 × 50 | 60/60 | 14,27 | 92,84 | 14,27 | 92,84 | 60/60 | 15,52 | 96,00 |
| Druida | Hiemália 60 × 75 | 60/60 | 12,72 | 51,36 | 12,72 | 51,75 | 60/60 | 5,57 | 95,33 |
| Druida | Rei 40 × 60 | 30/30 | 7,72 | 95,89 | 7,72 | 95,89 | 30/30 | 7,87 | 97,08 |
| Mago | Horda 30 × 50 | 30/30 | 13,98 | 91,80 | 13,80 | 92,03 | 30/30 | 13,62 | 92,37 |
| Mago | Hiemália 60 × 75 | 30/30 | 3,10 | 85,40 | 3,10 | 85,40 | 30/30 | 2,00 | 98,12 |
| Mago | Rei 40 × 60 | 30/30 | 3,17 | 100,00 | 3,17 | 100,00 | 30/30 | 3,17 | 100,00 |
| Necromante | Horda 30 × 50 | 30/30 | 17,83 | 89,95 | 17,77 | 87,67 | 30/30 | 18,32 | 88,74 |
| Necromante | Hiemália 60 × 75 | 30/30 | 7,77 | 93,28 | 8,02 | 93,04 | 30/30 | 7,36 | 91,26 |
| Necromante | Rei 40 × 60 | 30/30 | 8,92 | 100,00 | 8,92 | 100,00 | 30/30 | 4,77 | 100,00 |
| Alquimista | Horda 30 × 50 | 30/30 | 21,09 | 90,11 | 21,48 | 94,78 | 30/30 | 21,42 | 91,78 |
| Alquimista | Hiemália 60 × 75 | 30/30 | 2,22 | 100,00 | 2,22 | 100,00 | 30/30 | 2,22 | 100,00 |
| Alquimista | Rei 40 × 60 | 30/30 | 5,65 | 100,00 | 5,65 | 100,00 | 30/30 | 5,65 | 100,00 |

## Comparação dentro dos pares

Cada diferença é calculada entre lutas com a mesma semente vencidas pelos dois pilotos. Depois se toma a mediana dessas diferenças. Valores negativos em tempo indicam ganho de velocidade. Valores positivos em vida indicam maior segurança. A coluna “Ambos” conta as lutas simultaneamente mais rápidas e mais seguras. As duas últimas colunas isolam a troca de piloto mantendo as novas regras.

| Classe | Encontro | Pares | Δ s total | Δ vida (pp) | Ambos | Δ s só piloto | Δ vida só piloto (pp) |
|---|---|---:|---:|---:|---:|---:|---:|
| Druida | Horda 30 × 50 | 60 | 0,58 | 2,00 | 18 | 0,58 | 2,00 |
| Druida | Hiemália 60 × 75 | 60 | -8,63 | 39,36 | 42 | -8,63 | 39,36 |
| Druida | Rei 40 × 60 | 30 | 0,00 | 0,00 | 4 | 0,00 | 0,00 |
| Mago | Horda 30 × 50 | 30 | -0,19 | 0,00 | 7 | -0,12 | 0,00 |
| Mago | Hiemália 60 × 75 | 30 | -0,81 | 3,53 | 16 | -0,81 | 3,53 |
| Mago | Rei 40 × 60 | 30 | 0,00 | 0,00 | 0 | 0,00 | 0,00 |
| Necromante | Horda 30 × 50 | 30 | -0,43 | -0,40 | 9 | -1,27 | 3,22 |
| Necromante | Hiemália 60 × 75 | 30 | -0,53 | -1,13 | 7 | -0,66 | -1,13 |
| Necromante | Rei 40 × 60 | 30 | -4,15 | 0,00 | 0 | -4,15 | 0,00 |
| Alquimista | Horda 30 × 50 | 30 | -0,04 | 0,00 | 9 | 0,10 | 0,00 |
| Alquimista | Hiemália 60 × 75 | 30 | 0,00 | 0,00 | 0 | 0,00 | 0,00 |
| Alquimista | Rei 40 × 60 | 30 | 0,00 | 0,00 | 0 | 0,00 | 0,00 |

## Direto e classe com as novas regras

As diferenças usam o valor do robô de classe menos o do direto. As medianas de cada modo podem incluir vitórias sem par.

| Classe | Encontro | V. direto | s | Vida (%) | V. classe | s | Vida (%) | Pares | Δ s | Δ vida (pp) |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Druida | Horda 30 × 50 | 60/60 | 16,64 | 82,84 | 60/60 | 15,52 | 96,00 | 60 | -0,53 | 10,74 |
| Druida | Hiemália 60 × 75 | 60/60 | 3,33 | 92,09 | 60/60 | 5,57 | 95,33 | 60 | 2,23 | 2,14 |
| Druida | Rei 40 × 60 | 30/30 | 6,19 | 98,87 | 30/30 | 7,87 | 97,08 | 30 | 1,54 | -1,06 |
| Mago | Horda 30 × 50 | 30/30 | 12,60 | 79,61 | 30/30 | 13,62 | 92,37 | 30 | 0,81 | 8,43 |
| Mago | Hiemália 60 × 75 | 30/30 | 2,80 | 79,67 | 30/30 | 2,00 | 98,12 | 30 | -0,75 | 15,23 |
| Mago | Rei 40 × 60 | 30/30 | 2,87 | 100,00 | 30/30 | 3,17 | 100,00 | 30 | 0,30 | 0,00 |
| Necromante | Horda 30 × 50 | 30/30 | 16,03 | 80,70 | 30/30 | 18,32 | 88,74 | 30 | 2,17 | 10,32 |
| Necromante | Hiemália 60 × 75 | 30/30 | 9,55 | 85,36 | 30/30 | 7,36 | 91,26 | 30 | -2,29 | 7,20 |
| Necromante | Rei 40 × 60 | 30/30 | 7,65 | 94,89 | 30/30 | 4,77 | 100,00 | 30 | -2,88 | 5,11 |
| Alquimista | Horda 30 × 50 | 29/30 | 20,45 | 73,33 | 30/30 | 21,42 | 91,78 | 29 | 3,60 | 16,89 |
| Alquimista | Hiemália 60 × 75 | 30/30 | 2,57 | 87,21 | 30/30 | 2,22 | 100,00 | 30 | -0,35 | 11,34 |
| Alquimista | Rei 40 × 60 | 30/30 | 9,58 | 100,00 | 30/30 | 5,65 | 100,00 | 30 | -3,93 | 0,00 |

## Druida em Hiemália por formação

| Formação | V. antes | s | Vida (%) | V. depois | s | Vida (%) | Δ s | Δ vida (pp) | Ambos |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Compacta | 20/20 | 17,17 | 43,71 | 20/20 | 5,57 | 93,51 | -11,60 | 47,92 | 18 |
| Aberta | 20/20 | 8,48 | 92,41 | 20/20 | 9,25 | 97,15 | 0,77 | 5,06 | 4 |
| Flancos | 20/20 | 14,23 | 43,97 | 20/20 | 3,52 | 92,48 | -10,71 | 48,44 | 20 |

## Regras do ensaio

- **Druida**. Cada pisada real da Travessia selvagem marca o alvo por 6 s. Outra pisada do mesmo Druida renova o prazo. Entrar em forma ou montar a quimera consome as próprias marcas e aplica um impacto secundário de 30% com a fórmula de entrada, sem repetir os efeitos da habilidade. A entrada pode atingir também os marcados. O robô evita gastar a transformação no meio da cadeia e tenta preservar a Disparada para quebrar a perseguição e encontrar espaço.
- **Mago**. Os ganhos de Sobrecarga durante o voo são multiplicados por 1,5. Voltar com sucesso pela Âncora Rúnica devolve metade do gasto efetivo desde a colocação, arredondada à unidade e limitada à mana máxima. O robô prioriza o voo ao conjurar e considera a mana e a segurança do ponto de retorno.
- **Necromante**. Cada inimigo que passa a perseguir invocações pode descobrir o dono, desde que ele esteja acessível, visível e na distância de perseguição. A janela cai de 4 para 1 s e a chance por tentativa sobe de 15% para 85% entre os níveis 1 e 100 do inimigo. Após sucesso ele prioriza o dono por 2,1 s. Os inimigos conservam o revide contra ataques diretos. A posse reduz o dano recebido no corpo em 20%. O Posto cria uma cópia temporária do servo, fora da contagem do exército. O piloto prepara uma rota com o primeiro servo e alterna entre fuga, troca e posse curta.
- **Alquimista**. Misturas ganham 20% em dano, cura, escudo e aceleração. Cada comando de Atrair ou Repelir que move a carga acrescenta 10% de dano e de área de explosão, até três cargas. O fator de área é aplicado pela raiz quadrada no raio. Com três cargas uma mistura chega a 1,56 vez o dano anterior da mesma mistura, antes de defesa e arredondamentos. O robô prioriza detonar no grupo e reposiciona frascos fora da zona de impacto.

## O que os robôs usaram

- **Druida**. Em 150 vitórias, 107 lutas tiveram ao menos uma marca acionada. Foram 411 impactos solicitados pela marca. A Disparada começou 199 vezes, 190 sob perseguição. Em 180 dessas 190 houve uma observação astral em que todos os perseguidores anteriores haviam deixado de persegui-lo. A contagem inclui morte ou troca de alvo. Nenhum ataque foi iniciado no mesmo tick do Shift. As 150 lutas foram repetidas com a instrumentação e reproduziram os resultados.
- **Mago**. Houve 297 ganhos de Sobrecarga durante o voo e 42 retornos com restituição positiva. Se a Descarga já encheu toda a mana, o retorno não gera crédito.
- **Necromante**. Houve 38 trocas para o dono pela nova leitura, 95 entradas em posse e 169 viagens do Necromante pelo Posto. As perseguições por revide ou detecção normal ficam fora das 38.
- **Alquimista**. Dos 125 frascos principais detonados na horda aberta, 74 tinham instabilidade e 27 estavam no máximo. Em Hiemália as 30 lutas terminaram com uma única mistura detonada por luta, sem precisar de impulsos.

## Leitura para o próximo teste

O piloto de classe venceu 420 de 420 com a configuração final. O direto venceu 419, perdendo uma horda aberta com o Alquimista. As vitórias já eram frequentes antes. Observar o tempo e a vida mínima ajuda a distinguir decisões quando a taxa de vitória chega ao teto.

Em Hiemália o Druida melhorou mais nas formações compacta e em flancos. O estilo direto ainda terminou mais cedo na comparação geral desse cenário e também foi mais seguro contra o Rei. Vale medir uma abertura mais curta contra alvos isolados. O Mago e o Alquimista resolveram Hiemália muito depressa. Antes de aumentar o poder das classes, convém testar hordas consecutivas, mais variações de terreno e fichas básicas e especializadas. É importante repetir os casos quando a Defesa híbrida entrar no projeto.
