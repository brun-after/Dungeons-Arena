# Quando o modo direto leva vantagem?

Versão 1.0 · 30/12/2026 · Estudo do [projeto de perfis PvE](PROJETO-PERFIS-PVE.md) · Combate de `9e467c2a`, anterior à Defesa híbrida

## Decisão sugerida

Preservar o valor de lutar de forma agressiva quando há pouco risco. Investigar primeiro as decisões que custam tempo **e** vida. Acelerar indiscriminadamente a classe favoreceria também o piloto direto que já mata rápido. O próximo ensaio deve medir quanto tempo o jogador leva para vencer várias hordas com os mesmos recursos iniciais.

Este estudo varia somente os comandos dos pilotos em cópias temporárias do simulador. As fichas otimizadas de nível 30, equipamentos raros, sete inimigos de nível 50, posições e sorteios foram mantidos em cada par. O limite foi de 45 s. As conclusões se aplicam a esse cenário e a essas fichas. Ainda não há dados de jogadores humanos ou da Defesa híbrida nesta comparação.

## O que a média do grupo esconde

Das 210 tentativas históricas por piloto, o de classe venceu todas e o direto venceu 204. Nas seis exclusivas do piloto de classe, quatro foram do Arqueiro, uma do Alquimista e uma do Artífice. Nos 204 pares vencidos pelos dois, o piloto de classe terminou 111 vezes mais cedo, 91 vezes mais tarde e empatou em duas. Dos 91 atrasos, preservou mais vida em 64, empatou em quatro e perdeu mais vida em 23. A diferença superou simultaneamente um segundo de atraso e cinco pontos de vida mínima em 14 pares. Esses dois cortes servem para triagem.

Cada linha usa a mediana das diferenças dentro dos pares vencidos pelos dois. O tempo é o de classe menos o direto, logo um sinal positivo indica atraso. A vida mínima é o menor percentual de HP observado durante a luta. O painel inverte o sinal do tempo para representar segundos poupados.

| Classe | Pares | Tempo extra | Vida mínima ganha | Mais rápido e mais seguro | Mais lento e menos seguro |
|---|---:|---:|---:|---:|---:|
| Guerreiro | 30 | −5,57 s | +3,97 pp | 17 | 4 |
| Mago | 30 | +1,33 s | +15,38 pp | 10 | 2 |
| Arqueiro | 26 | −3,77 s | +36,86 pp | 17 | 1 |
| Necromante | 30 | +2,63 s | +8,85 pp | 8 | 6 |
| Alquimista | 29 | +1,68 s | +18,00 pp | 8 | 4 |
| Druida | 30 | −1,32 s | +4,11 pp | 15 | 3 |
| Artífice | 29 | −4,57 s | +25,54 pp | 18 | 3 |

Os mesmos três atrasos já apareciam antes dos ajustes da #448. Na versão original, as medianas pareadas eram +2,25 s para o Mago, +1,97 s para o Necromante e +1,44 s para o Alquimista. As mudanças da PR não explicam sozinhas esse padrão.

## Investigação das três classes

Repetimos os dois pilotos nas sementes 0–29 e conferimos os 180 registros com os dados históricos. Resultado, tempo, vida mínima, mana, ficha e contagem de ultimates foram idênticos. Separadamente, usamos 30–59 para conferir hipóteses. As fichas da busca anterior haviam sido escolhidas com as sementes 100–105.

| Duas amostras reunidas | Vitórias direto → classe | Tempo extra | Vida mínima ganha | Mana final ganha | Atraso com pior vida |
|---|---:|---:|---:|---:|---:|
| Mago | 60 → 60 | +1,10 s | +10,93 pp | 0 pp | 9/60 |
| Necromante | 60 → 60 | +2,28 s | +11,66 pp | +12,78 pp | 9/60 |
| Alquimista | 57 → 60 | +1,88 s | +16,67 pp | +22,30 pp | 8/57 |

Nos 177 pares vencidos em comum, 113 foram mais lentos para o piloto de classe. Em 84 desses ele preservou mais vida. Dos 26 casos de piora em tempo e vida, em sete a mana final também ficou igual ou abaixo da do direto. O saldo final inclui regeneração durante a luta. Maior saldo não prova menor gasto.

### Controle de frequência

O [executor](../tools/balanceamento/cenarios.ts) chama os dois pilotos a cada tick. O [direto](../src/bench/bot-duelo.ts) avalia a luta até 60 vezes por segundo. O [de classe](../src/bench/bot-estilo.ts) decide 15 vezes. A defesa automática do direto foi desativada pelo [ensaio histórico](../tools/balanceamento/builds/combate.ts). Ambos compartilham a rotina de técnicas da subclasse. Os pilotos também diferem em alvo, habilidades, ultimates e movimentação.

A tabela abaixo compara os dois pilotos na mesma cadência nas sementes 30–59. As duas colunas mostram tempo extra e vida mínima ganha pelo de classe.

| Classe | Ambos a 15 decisões/s | Ambos a 60 decisões/s |
|---|---:|---:|
| Mago | +1,13 s / +6,38 pp | +1,04 s / +6,04 pp |
| Necromante | +2,03 s / +13,40 pp | +1,29 s / +13,00 pp |
| Alquimista | +0,33 s / +18,89 pp | +1,27 s / +20,22 pp |

As vitórias importam para interpretar o tempo. A 15 decisões/s, o direto venceu 29, 30 e 26 vezes, respectivamente. A 60, venceu 30, 30 e 28. O de classe venceu 30 em cada célula. A cadência interfere no resultado e deve ser controlada nos próximos experimentos. Avaliar a cada tick é um diagnóstico do simulador, sem representar uma velocidade de reação humana.

### Mago

O [estilo](../src/bench/estilos/mago.ts) pode avançar porque uma das habilidades prontas ainda está fora de alcance. No recuo pode segurar uma magia quando um adversário se aproxima. Liberar a magia nessa condição teve efeito mediano zero nos dois lotes. Simplificar a caminhada apenas com vida a partir de 65% e no máximo um inimigo em três células poupou 0,55 s na exploração e 0,20 s na confirmação, com mediana pareada de vida inalterada. Houve seis pioras simultâneas na confirmação. A próxima hipótese é comparar a vantagem de acertar mais alvos com o custo de interromper a sequência para buscar alcance.

### Necromante

O [estilo](../src/bench/estilos/necromante.ts) destaca um servo para permitir a fuga quando há pelo menos dois livres. Dispensar o posto poupou 1,97 s na exploração e 1,12 s na confirmação, mas a segunda amostra perdeu 4,56 pp de vida mínima. Exigir três servos para abrir o posto teve efeito mediano zero em tempo e vida. Na semente 25 o direto levou 7,18 s, o de classe levou 17,77 s e o de classe sem iniciar movimentos especiais levou 7,52 s. O caso justifica investigar o uso de mobilidade, sem concluir que um movimento específico é a causa de todo o atraso.

**Teste adicional em 30 sementes novas (60–89).** O robô experimental só inicia movimentos especiais quando tem até 75% de vida ou ao menos dois inimigos a três células ou menos. Pode sempre encerrar a névoa. Os três pilotos venceram 30/30. Em relação ao piloto de classe anterior, o experimental foi mais rápido em 18, mais lento em dez e empatou em duas. Poupou 1,25 s na mediana dos pares, perdeu 0,27 pp de vida mínima e preservou 6,39 pp de mana final. Ainda foi mais lento e menos seguro em cinco pares. Contra o direto, custou 2,09 s e preservou 8,58 pp de vida. É uma hipótese de decisão contextual para o robô. O teste não demonstra que a mecânica precise de mudanças.

### Alquimista

O [estilo](../src/bench/estilos/alquimista.ts) circula a horda e tenta combinar fórmulas. Trocar apenas a caminhada por entrar no alcance do básico e parar custou 4,00 s na exploração. Desativar os movimentos especiais custou 1,45 s. Aumentar a avaliação do piloto de classe para 60 vezes/s poupou 3,48 s na exploração e 1,25 s na confirmação. A 30 vezes/s houve atraso de 0,26 s na confirmação. A Retorta exige ao menos 100 ms entre toques. A 15 decisões/s, o próximo toque só pode ocorrer após 133 ms quando há alinhamento com o ciclo do piloto. Medir em seguida o intervalo real de preparo, arremesso e detonação, além dos alvos por frasco. Preservar a possibilidade de circular e testar o momento de disparo separadamente.

## Como decidir se há penalização

1. Comparar rotas de três hordas consecutivas com a mesma vida, mana e inventário iniciais. Preservar o estado entre ondas, sem cura ou reposição artificial. Incluir deslocamento e eventual recuperação no tempo total.
2. Usar as mesmas regras de percepção e de cadência para os dois pilotos. Registrar tempo até o primeiro abate, intervalos sem causar dano, perda de alcance, consumo real, oportunidades de controle e tempo dos servos em combate. Separar a decisão de atacar do momento em que o comando é aceito.
3. Conferir se o jogador mais cuidadoso ganha em ritmo sustentado, sobrevivência ou economia de recursos. Quando perde nos três, reproduzir a sequência com uma única decisão alterada e conferir com jogadores antes de mudar a mecânica.
4. Priorizar regras que se sustentem com novas sementes, outras builds e a Defesa híbrida. Evitar bônus por caminhar ou apertar botões sem benefício tático. A menor diferença detectável em taxa de vitória com 30 tentativas é 3,33 pp. As diferenças pequenas de tempo são indícios para investigação.

## Registro do ensaio

Foram 1.680 execuções do estudo, incluindo as 180 reproduções históricas. As variantes de cada semente compartilham a mesma situação inicial e não são observações independentes. Os resultados históricos das sete classes foram lidos do arquivo bruto do [ensaio de veteranos](veteranos-metodo.md). O pacote local inclui os CSVs, painel e gerador experimental para reprodução. A implementação dos cinco perfis continua em pausa.
