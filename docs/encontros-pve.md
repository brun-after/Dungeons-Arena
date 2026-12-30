# Inimigos veteranos e metas de combate

O principal sinal de melhora está nas hordas. Contra sete inimigos 20 níveis acima, o ganho de usar a rotina de classe passou de 18 para 21 vitórias adicionais em 42 confrontos. Nos 32 pares em que essa rotina venceu nas duas versões, a mediana da diferença de tempo foi de **+1,52 s**. Os dois chefes ainda têm perfis bastante distintos. O Rei quase nunca exige defesa. O Dragão pune muito a rotina direta de algumas classes.

[Dados por luta](encontros-pve.csv) · [Simulador](../tools/balanceamento/encontros.ts) · Base `fe2bd36c`

Uma verificação adicional no nível 20 comparou as sete classes contra a horda, o Rei e o Dragão com ambos os robôs e a primeira semente. Todos os indicadores registrados foram idênticos nos 42 pares. Essas 84 execuções de controle ficam fora do CSV e das tabelas principais.

## Resultado agregado

Cada célula de resultado mostra **vitórias / mortes / limite de 45 s**. Os tempos são medianas apenas das vitórias e incluem a aproximação. A última coluna usa a diferença de tempo em cada par vencedor nas duas versões, por isso pode divergir da simples subtração das medianas.

| Encontro | Robô | Antes | Depois | Tempo antes → depois | Variação pareada |
|---|---|---:|---:|---:|---:|
| Horda 30 × 30 | Classe | 42 / 0 / 0 | 42 / 0 / 0 | 18,43 → 19,99 s | +1,09 s |
| Horda 30 × 50 | Direto | 19 / 23 / 0 | 14 / 27 / 1 | 26,03 → 26,80 s | +2,58 s |
| Horda 30 × 50 | Classe | 37 / 2 / 3 | 35 / 3 / 4 | 25,85 → 27,70 s | +1,52 s |
| Rei 40 × 40 | Classe | 42 / 0 / 0 | 42 / 0 / 0 | 5,96 → 5,17 s | −0,80 s |
| Rei 40 × 60 | Direto | 42 / 0 / 0 | 42 / 0 / 0 | 4,22 → 6,01 s | +1,54 s |
| Rei 40 × 60 | Classe | 42 / 0 / 0 | 42 / 0 / 0 | 5,04 → 7,41 s | +1,14 s |
| Dragão 40 × 60 | Direto | 32 / 10 / 0 | 28 / 12 / 2 | 6,42 → 20,13 s | +11,26 s |
| Dragão 40 × 60 | Classe | 42 / 0 / 0 | 42 / 0 / 0 | 8,14 → 12,82 s | +5,94 s |

### Quanto a defesa dos comuns acrescentou

Na rodada intermediária com táticas e sem a defesa treinada, o robô da classe venceu 36/42 hordas superiores em 26,6 s de mediana. Com defesa, venceu 35/42 em 27,7 s. O direto venceu 14/42 nas duas. A maior parte da mudança nas vitórias diretas apareceu antes do acréscimo de defesa. Manteria a escala atual enquanto se mede o comportamento dos jogadores.

### Picos nos chefes

- **Rei 60, rotina de classe.** Perda mediana de vida no primeiro segundo após o primeiro dano de 40,5% para 20%. Aberturas com perda de 70% ou mais caíram de 8 para 2. Mortes do chefe antes de 3 s caíram de 7 para 1. O maior dano em um único tick caiu de 74% para 49%.
- **Rei 60, ataque direto.** A mediana no primeiro segundo caiu de 23,5% para 14%. As vitórias continuaram em 42/42. Com a rotina da classe, em 25/42 o jogador manteve 100% de vida mínima arredondada. Dar ao Rei uma maneira de ameaçar quem ignora o bando é a prioridade desse encontro.
- **Rei 40.** A luta equivalente ficou mais rápida. A brecha pode favorecer quem interrompe a abertura. Acompanhar o ganho por classe antes de mexer em vida ou defesa.
- **Dragão 60.** Com a rotina de classe, a perda inicial mediana passou de 32,5% para 12,5%. O chefe anunciou alguma zona em 42/42 lutas, ante 19/42. O indicador inclui a repulsão. No ataque direto, o tempo mediano das vitórias triplicou. Verificar se a rota de saída é clara para todas as classes.

## Comparação das sete classes

Nas hordas, as colunas de vitórias têm seis tentativas por classe. Os tempos em segundos são medianas das vitórias da rotina da classe.

| Classe | Vitórias diretas 30 × 50 | Vitórias de classe 30 × 50 | Tempo 30 × 50 | Tempo 30 × 30 |
|---|---:|---:|---:|---:|
| Guerreiro | 3 → 3 | 6 → 6 | 17,84 → 20,17 | 11,11 → 9,70 |
| Mago | 6 → 5 | 6 → 6 | 16,72 → 24,79 | 15,80 → 19,99 |
| Arqueiro | 1 → 1 | 5 → 4 | 26,57 → 27,38 | 16,27 → 19,65 |
| Necromante | 6 → 4 | 5 → 5 | 36,03 → 35,18 | 27,52 → 30,80 |
| Alquimista | 2 → 1 | 6 → 4 | 16,87 → 25,13 | 15,79 → 15,25 |
| Druida | 1 → 0 | 4 → 5 | 30,45 → 35,88 | 23,95 → 24,69 |
| Artífice | 0 → 0 | 5 → 5 | 29,30 → 19,58 | 18,80 → 21,02 |

Nos três cenários de chefe com rotina de classe e no Rei com ataque direto, todas as classes venceram as seis tentativas nas duas versões. As três primeiras colunas numéricas mostram tempos da rotina de classe, em segundos. A última mostra vitórias do ataque direto.

| Classe | Rei 40 × 40 | Rei 40 × 60 | Dragão 40 × 60 | Dragão 40 × 60 direto |
|---|---:|---:|---:|---:|
| Guerreiro | 4,78 → 6,98 | 6,73 → 9,47 | 9,75 → 19,12 | 6 → 6 |
| Mago | 6,52 → 4,49 | 6,55 → 7,17 | 4,23 → 11,79 | 6 → 6 |
| Arqueiro | 9,65 → 5,17 | 9,80 → 7,70 | 12,12 → 20,17 | 1 → 0 |
| Necromante | 3,55 → 4,32 | 3,45 → 3,42 | 3,37 → 9,50 | 6 → 6 |
| Alquimista | 6,75 → 5,71 | 3,38 → 6,01 | 7,60 → 10,23 | 6 → 6 |
| Druida | 7,01 → 3,97 | 5,69 → 4,92 | 10,42 → 8,05 | 6 → 4 |
| Artífice | 6,19 → 8,36 | 1,67 → 7,94 | 7,75 → 16,50 | 1 → 0 |

## Metas propostas para o próximo balanceamento

Estas faixas são hipóteses para uma nova bateria. As regras das classes e as metas oficiais permanecem como estavam.

| Cenário | Ataque direto | Rotina de classe | Duração desejada nas vitórias da classe |
|---|---:|---:|---:|
| Horda equivalente | medir referência | 90–100% | 12–22 s |
| Horda +20 | 25–45% | 70–85% | 20–32 s |
| Chefe equivalente | medir referência | 90–100% | 5–12 s |
| Chefe +20 | 30–55% | 70–90% | 8–18 s |

1. **Potencial comparável.** Usar pelo menos 50 sementes por classe e cenário com três composições de horda e chefes de perfis distintos. Dar o mesmo peso a cada cenário. Buscar distância de até 10 pontos percentuais da média de vitórias do conjunto e mediana de tempo até 20% acima ou abaixo da mediana entre classes. Permitir especialidades desde que se compensem em outras lutas. Confirmar com mais sementes ao ficar perto de um limite.
2. **Domínio da classe.** Em +20, buscar ao menos 25 pontos percentuais de ganho por jogar bem em cada família de encontros. Repetir com e sem poções nos dois robôs e observar jogadores humanos. Se os dois vencem sempre, investigar o encontro antes de reduzir o dano da classe.
3. **Abertura legível.** Em chefes +20, mirar mediana de 10–30% de vida perdida no primeiro segundo, menos de 5% de aberturas acima de 70% e ao menos uma ação de resposta claramente anunciada em 90% das tentativas. Um controle ou flanco bem executado deve continuar podendo interrompê-la.
4. **Evitar desgaste.** Manter menos de 10% de limites de tempo com rotina de classe. Registrar em separado vida mínima, tempo sem alvo, consumo de recursos e mortes. Se a vida sobra e o tempo estoura, investigar perseguição e seleção de alvos.

### O que revisar primeiro em cada classe

- **Guerreiro** limpa hordas equivalentes em 9,7 s e demora 19,1 s no Dragão. Medir tempo até voltar ao corpo a corpo depois de sair do silêncio.
- **Mago** ganhou 5/6 hordas +20 com ataque direto e 6/6 com sua rotina. Medir quanto do dano em área exige agrupar ou preparar os alvos.
- **Arqueiro** morreu duas vezes contra a horda +20 usando sua rotina. Examinar rota de fuga, linha de tiro e tempo atirando em movimento.
- **Necromante** derruba o Rei +20 em 3,4 s, mas chega a 35,2 s em hordas. Medir o tempo para os servos trocarem de alvo e quanto concentram no mesmo inimigo.
- **Alquimista** teve dois limites de tempo nas hordas +20 e ainda tinha 50% e 67% de vida mínima. Investigar alcance e reposição das áreas.
- **Druida** concentrou todas as aberturas de 70% ou mais desta amostra contra chefes com a rotina de classe. Medir sequências de múltiplos impactos e tempo entre formas. Sua horda +20 ainda leva 35,9 s.
- **Artífice** ganhou 5/6 hordas +20 com a rotina e nenhuma no direto. Medir tempo de montagem e cobertura das máquinas antes de alterar a potência delas.

## Regras para testar em jogo

- **Nv. 21.** Os comuns ganham 0,2 ponto percentual de redução de dano direto por nível acima de 20, até 12%. Golpes pelas costas, imobilização, exposição e dano periódico contornam essa defesa. A redução não se acumula com a cobertura ou a guarda. A seleção de habilidades considera alcance, custo, recarga, conjuração e controle em curso.
- **Nv. 31.** Os comuns podem abrir espaço, flanquear e proteger a retaguarda. Após duas baixas em três segundos ou a morte de um chefe próximo, espécies suscetíveis ficam vulneráveis por 1,8 s. Algumas hesitam, outras aceleram os golpes.
- **Nv. 41.** Os atacantes podem pressionar um curandeiro recente ou o dono visível de um servo. Defensores em guarda podem dar cobertura aos atiradores. Chefes sob pressão podem anunciar um empurrão sem dano por 1,2 s.
- **Nv. 51, 61, 76 e 91.** Entram em sequência memória curta de conjurações repetidas, ataques combinados com controles, abertura com controle e retirada tática, e reavaliação mais frequente da formação. Rotinas próprias de cada criatura têm prioridade.
- **Guarda.** O arco azul fica travado na direção anunciada. Golpear do outro lado, incapacitar o inimigo, forçar perda de vida ou esperar o fim abre uma brecha. O losango dourado dura 1,2 s no comum e 1,9 s no chefe. O bônus é de 25% antes da curva de picos.
- **Chefe veterano.** Contra um jogador de nível igual ou inferior, a curva individual começa em 10% da vida máxima por golpe e em 20% na brecha. O amortecimento adicional de rajadas considera a vida de fato perdida acima de 28% em uma janela de um segundo, somando jogadores e servos. Esse amortecimento adicional desliga na brecha e no último quarto de vida. Os objetivos próprios, como torres e pilares, conservam sua função.

## Método e reprodução

Foram 336 lutas por versão, em dificuldade normal no Mundo, com um jogador, oito cenários e seis sementes por combinação de classe e cenário. Os jogadores sintéticos usam a ficha típica, a barra do simulador e o perfil de equipamento raro do projeto, que usa arma comum quando a classe requer uma forma específica. HP e mana começam cheios. O simulador desativa o ganho de XP pelos alvos da amostra.

A horda sorteia sete inimigos entre Colosso, Arremessador, Obelisco, orc, esqueleto, cultista e vampiro em terreno aberto. As mesmas sementes determinam espécie e posição. O Rei das Fagulhas e o Dragão do Silêncio usam o mapa do simulador de duelo. O jogador vence quando todos os alvos iniciais morrem. A morte do jogador tem precedência no empate.

O robô direto usa habilidades com a defesa automática do simulador desligada. O robô de classe usa sua própria seleção de ações, movimentos, defesa e poções disponíveis. A diferença entre eles mede o conjunto dessas decisões. Os robôs não foram ensinados a explorar as novas guardas. Seis sementes permitem detectar tendências, com variação de 16,7 pontos por resultado individual. Não há personagens reais do Supabase, grupos de jogadores, teste humano ou representação de todas as combinações de itens e mapas.

Para repetir, execute na raiz com dependências instaladas e escolha um arquivo novo.

```sh
node --import tsx tools/balanceamento/encontros.ts resultado.jsonl 6
```

Para a base, use o mesmo arquivo de simulação em uma cópia do commit `fe2bd36c`. O CSV alterna antes e depois por classe, índice de semente, níveis, alvo e robô. `tempo` conta desde o início e `combate` desde o primeiro evento de dano nos alvos. `perda1s` soma as quedas líquidas de vida do chefe por tick durante o primeiro segundo a partir da primeira queda. `picoTick` é a maior queda em um tick, que pode reunir vários golpes. Ambos são percentuais arredondados. `acoesChefe` conta ações iniciadas, inclusive interrompidas. `zona` indica qualquer anúncio de zona do chefe.
