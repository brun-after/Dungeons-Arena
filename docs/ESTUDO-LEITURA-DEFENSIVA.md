# Penetração por execução e defesa direcional

## O que mudou

• Abertura de 35 pontos percentuais. Com preparo de classe continuam valendo costas, controle, exposição, brecha e flanco da guarda. Sem preparo, ficar parado quando o inimigo se vira ou esperar a guarda acabar já não dá essa parcela. Ainda vale cumprir um objetivo de exposição, contornar a guarda ativa, acertar de novo pelas costas após cruzar para o outro lado em até 3 s, ou aplicar um controle e explorá-lo com outra técnica.

• O preparo de classe permanece em 35% ou 60%. Com abertura, o limite continua em 95%. A detonação da marca da travessia do Druida alcança sozinha o limite, inclusive quando a nova transformação não atinge ninguém diretamente.

• A partir do nível 31 nos comuns e 21 nos chefes elegíveis, o inimigo observa duas ações diretas sem penetração do mesmo jogador que tiraram vida do mesmo lado em até 3 s. O arco de 120° fica travado. O aviso amarelo dura de 750 a 450 ms conforme o nível. Ao ficar roxo, por até 1,75 s reduz em 35% nos comuns ou 45% nos chefes o dano direto previsto desse atacante. O intervalo mínimo entre avisos é 6,5 s.

• Desde o aviso, acertar por outro ângulo ou com preparo rompe a leitura e dá uma brecha compartilhada de 1,25 s se o inimigo sobreviver. Controle cancela a resposta. A expiração sozinha não abre brecha. A leitura não se sobrepõe à guarda e à cobertura, aos objetivos com defesas próprias ou ao último quarto da vida do chefe. Campos, impactos secundários e servos não ensinam o padrão.

## Resultado geral

| Modo | Lutas | Vitórias | Sem preparo¹ | Com preparo² | Teto³ | Penetração média | Tempo (s) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Direto | 420 | 357 → 353 | 57,8% → 10,1% | 64,3% → 64,0% | 64,1% → 64,2% | 30,2% → 17,0% | 11,8 → 12,7 |
| Classe | 420 | 419 → 419 | 64,8% → 15,5% | 75,6% → 76,1% | 78,6% → 80,3% | 44,5% → 34,4% | 9,5 → 9,8 |

Cada seta vai da versão anterior à nova. Os tempos são medianas apenas nas vitórias em comum. As estatísticas de impacto incluem todos os desfechos.

1. **Sem preparo** mede a fração de impactos sem preparo de classe que ainda conseguiram penetração. É uma aproximação da facilidade de conseguir o bônus. Inclui flancos e controles intencionais. O simulador não mede a intenção do jogador.

2. **Com preparo** mede a porcentagem média de Defesa ignorada nos impactos com preparo de classe, tanto parcial quanto completo.

3. **Teto** mede quantos dos impactos com preparo completo chegaram a 95%. A frequência depende das oportunidades de cada luta. Não se trata de aumento percentual do dano final.

## Resposta defensiva

| Modo | Lutas com arco | Avisos | Rupturas | Impactos reduzidos | Vitórias ganhas | Vitórias perdidas | Pares | Diferença média (s) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Direto | 65 | 87 | 8 | 27 | 2 | 6 | 351 | 0,3 |
| Classe | 22 | 31 | 2 | 6 | 0 | 0 | 419 | 0,2 |

Uma leitura pode reduzir vários impactos. O aviso pode terminar sem reduzir nenhum golpe, por exemplo após controle, mudança de alvo ou morte da criatura. A coluna de rupturas conta acertos que superaram uma leitura, inclusive letais.

## O que os dados mostram

Na soma dos dois modos, a proporção de impactos sem preparo que conseguiram penetrar caiu de 60,9% para 12,4%. A Defesa ignorada com preparo ficou em 71,6% → 71,8%. Essas medidas separam a frequência de conseguir o bônus do tamanho do bônus recebido.

No modo de classe, as mesmas 419 lutas terminaram em vitória. O acréscimo médio de duração nas vitórias foi de 0,17 s. Seis classes venceram 60 de 60 confrontos e o Alquimista venceu 59 de 60. A única luta que passou do limite foi a mesma nas duas versões.

O Druida teve a maior alta no uso do teto. Entre os impactos com preparo completo no modo de classe, 63,6% chegaram a 95% de penetração antes e 82,4% depois. No Mago e no Necromante essa frequência caiu um pouco. A amostra não permite garantir desempenho idêntico para todo jogador.

Nas hordas de nível 50, os jogadores de nível 30 venceram 82 → 80 vezes no direto e 104 → 104 no modo de classe. A nova regra mudou mais a origem do dano do que a dificuldade para vencer.

O arco apareceu em 87 das 840 lutas, com 33 impactos reduzidos. Nos confrontos contra os dois chefes, o bot de classe nunca acionou o arco. O Rei das Fagulhas perdeu 210 de 210 lutas em cada versão. O próximo teste recomendado é uma reação própria para a abertura do Rei, com direção travada e possibilidade de interrupção. Essa mudança adicional não faz parte deste ensaio.

## Classes

| Grupo | Modo | Lutas | Vitórias | Sem preparo¹ | Com preparo² | Teto³ | Tempo (s) | Com arco |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Guerreiro | Direto | 60 | 58 → 57 | 62,4% → 9,9% | 64,2% → 64,4% | — → — | 13,2 → 17,6 | 13 |
| Guerreiro | Classe | 60 | 60 → 60 | 69,0% → 16,6% | 65,3% → 65,1% | 47,3% → 48,2% | 7,4 → 7,5 | 6 |
| Mago | Direto | 60 | 57 → 55 | 41,0% → 2,9% | 52,3% → 51,7% | — → — | 8,2 → 8,3 | 9 |
| Mago | Classe | 60 | 60 → 60 | 58,4% → 6,1% | 65,9% → 65,8% | 73,9% → 72,5% | 8,4 → 9,5 | 1 |
| Arqueiro | Direto | 60 | 41 → 41 | 61,9% → 8,0% | 81,8% → 81,8% | 64,6% → 64,6% | 15,1 → 15,0 | 2 |
| Arqueiro | Classe | 60 | 60 → 60 | 64,4% → 14,3% | 89,9% → 90,3% | 89,6% → 90,5% | 10,7 → 10,7 | 1 |
| Necromante | Direto | 60 | 59 → 60 | 55,1% → 2,1% | — → — | — → — | 11,2 → 12,7 | 4 |
| Necromante | Classe | 60 | 60 → 60 | 46,7% → 3,0% | 82,1% → 81,5% | 82,4% → 80,3% | 8,9 → 9,2 | 5 |
| Alquimista | Direto | 60 | 51 → 51 | 76,0% → 29,0% | 68,6% → 68,8% | — → — | 10,5 → 10,5 | 13 |
| Alquimista | Classe | 60 | 59 → 59 | 74,5% → 31,9% | 65,9% → 66,0% | 71,4% → 71,4% | 11,3 → 11,3 | 6 |
| Druida | Direto | 60 | 54 → 54 | 56,6% → 20,3% | 64,9% → 64,9% | 58,4% → 58,8% | 9,8 → 10,0 | 10 |
| Druida | Classe | 60 | 60 → 60 | 54,2% → 12,6% | 72,1% → 76,6% | 63,6% → 82,4% | 9,2 → 9,6 | 2 |
| Artífice | Direto | 60 | 37 → 35 | 62,0% → 8,2% | 82,1% → 81,8% | 70,8% → 71,1% | 15,5 → 15,5 | 14 |
| Artífice | Classe | 60 | 60 → 60 | 86,9% → 24,3% | 80,2% → 80,1% | 64,5% → 64,5% | 10,1 → 10,2 | 1 |

## Builds

| Grupo | Modo | Lutas | Vitórias | Sem preparo¹ | Com preparo² | Teto³ | Tempo (s) | Com arco |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Básica | Direto | 140 | 104 → 102 | 55,3% → 8,6% | 61,8% → 61,3% | 62,1% → 61,5% | 17,5 → 18,5 | 19 |
| Básica | Classe | 140 | 139 → 139 | 66,3% → 12,5% | 76,2% → 75,9% | 80,1% → 80,7% | 14,4 → 14,7 | 13 |
| Especializada | Direto | 140 | 121 → 120 | 59,2% → 13,7% | 65,8% → 65,9% | 68,4% → 67,9% | 11,3 → 11,4 | 17 |
| Especializada | Classe | 140 | 140 → 140 | 65,8% → 16,8% | 74,7% → 76,1% | 75,4% → 77,9% | 8,4 → 8,6 | 5 |
| Otimizada | Direto | 140 | 132 → 131 | 59,2% → 8,2% | 65,5% → 65,0% | 61,2% → 62,8% | 9,6 → 10,5 | 29 |
| Otimizada | Classe | 140 | 140 → 140 | 62,0% → 17,8% | 75,7% → 76,3% | 80,0% → 82,3% | 8,0 → 8,3 | 4 |

## Encontros

| Grupo | Modo | Lutas | Vitórias | Sem preparo¹ | Com preparo² | Teto³ | Tempo (s) | Com arco |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Horda 30 × 50 | Direto | 105 | 82 → 80 | 52,1% → 7,0% | 62,1% → 61,3% | 63,7% → 63,5% | 20,3 → 19,9 | 33 |
| Horda 30 × 50 | Classe | 105 | 104 → 104 | 55,5% → 8,5% | 69,7% → 70,4% | 68,8% → 70,7% | 20,1 → 20,2 | 20 |
| Rei das Fagulhas 40 × 60 | Direto | 105 | 105 → 105 | 82,3% → 22,1% | 70,9% → 71,0% | 78,3% → 78,5% | 8,1 → 8,3 | 6 |
| Rei das Fagulhas 40 × 60 | Classe | 105 | 105 → 105 | 87,5% → 42,3% | 80,3% → 80,3% | 89,9% → 90,0% | 6,7 → 6,7 | 0 |
| Dragão do Silêncio 40 × 60 | Direto | 105 | 77 → 77 | 59,9% → 16,1% | 61,4% → 61,3% | 44,9% → 44,9% | 18,2 → 18,2 | 16 |
| Dragão do Silêncio 40 × 60 | Classe | 105 | 105 → 105 | 84,0% → 27,3% | 80,2% → 80,1% | 89,6% → 89,3% | 11,4 → 11,7 | 0 |
| Apoios 60 × 75 | Direto | 105 | 93 → 91 | 49,4% → 2,8% | 64,9% → 65,1% | 65,4% → 65,9% | 9,1 → 10,0 | 10 |
| Apoios 60 × 75 | Classe | 105 | 105 → 105 | 55,8% → 5,2% | 76,8% → 77,4% | 71,7% → 76,5% | 6,8 → 7,0 | 2 |

## Protocolo e limites

Duas versões com 840 confrontos cada, usando as mesmas sete classes, três builds e cinco sementes por encontro e modo. Ambos os bots mantiveram as decisões originais. Foram comparados a horda de sete inimigos, o Rei das Fagulhas, o Dragão do Silêncio e os sete inimigos de Hiemália com três apoios. Os níveis nas tabelas indicam jogador × inimigos. As formações dos apoios alternaram entre compacta, aberta e flancos.

Cada luta começa com ficha nova e tem limite de 45 s. O ensaio usa o combate do Mundo. Os impactos considerados tiraram vida dos inimigos originais e receberam a Defesa de nível. Efeitos periódicos e pulsos sem evento de impacto ficam de fora dessas médias. As simulações não medem sequências sem recuperação, jogadores humanos nem latência de rede.

O ensaio compara o conjunto das mudanças. Os efeitos individuais da nova exigência de abertura e da defesa direcional não foram isolados. Cinco sementes por combinação são insuficientes para certificar equilíbrio entre classes ou estimar a dificuldade em produção.
