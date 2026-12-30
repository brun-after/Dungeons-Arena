# Como ler o ensaio de PvE

Versão 1 · 30/12/2026 · [Resultados por perfil e classe](veteranos.md) · [CSV por encontro](veteranos.csv)

## O que mudou e onde ainda falta ajustar

O grupo otimizado venceu 419 de 420 lutas contra Rei e Dragão 40 × 60 tanto na original quanto na final. As vitórias em até 1 s caíram de 45 para zero. O Rei passou de 12 para 210 avisos em 210 confrontos, e o Dragão de 66 para 210. A perda mediana de vida no primeiro segundo de dano caiu de 90% para 33% e de 98% para 31%, respectivamente. Os tempos finais de 6,17 s e 9,35 s cabem nas faixas de 5–9 s e 7–12 s. A vida mínima mediana do jogador contra o Rei ainda foi de 100%. Anunciar uma zona não garante que ela represente risco.

Na horda 30 × 50 venceram 198, 209 e 210 das 210 tentativas com as builds básica, especializada e otimizada, acima das faixas propostas de 55–75%, 70–85% e 85–95%. As medianas de 24,32 s, 17,98 s e 15,75 s cabem nas faixas de duração. A vantagem do piloto tático com a mesma ficha otimizada passou de 15 para 6 vitórias em 210. São 2,9 pontos percentuais no final, aquém dos 20–35 pretendidos. A vida mínima mediana foi 92,0% contra 78,3%. Até na horda 30 × 70 o tático otimizado venceu 206 vezes. A próxima prioridade é a coordenação da abordagem e a punição de uma abertura repetida que o grupo já observou. Aumentar a vida de todos afastaria a duração da faixa.

Em Hiemália, com preferência pela frente, os apoios produziram efeitos em 46, 162 e 166 lutas otimizadas de 210, respectivamente. A vantagem de priorizar apoios apareceu em 25/170, 58/210 e 50/210 pares com canal observado na frente. Os 23,8% finais ainda ficam abaixo dos 50% pretendidos. Com a básica foram 83/210 e com a especializada, 72/200. Convém testar interrupção e separação explícitas antes de atribuir o resultado inteiro ao valor dos apoios.

Nas otimizadas a distância entre os índices extremos caiu de 166 para 100 pontos. Três classes terminaram na faixa de 80 a 120, ante quatro originalmente. O Mago ficou em 72 na otimizada e em 140 na especializada. O Druida ficou em 172 e 75, respectivamente. O Druida otimizado venceu o Dragão mais lentamente, com 25,13 s na final contra 12,05 s na original. Uma próxima busca de builds deve investigar essas inversões, o tempo sob controle, a manutenção das formas e a troca de alvo dos servos.

## Decisões de combate

O ajuste exige um inimigo veterano no Mundo ou na Campanha. O ganho ou redução de dano de classe é gradual entre os níveis 21 e 30 do jogador. A defesa de abertura protege a retaguarda contra grandes impactos em área vindos de frente. Foco, flanco, controle e a queda de um apoio permitem atravessar a proteção. Contra chefes, a pressão do grupo é medida em janelas de um segundo. A brecha permite uma sequência maior. O último quarto de vida encerra o amortecimento adicional da sequência.

| Classe | Como aproveitar o ajuste |
|---|---|
| Guerreiro | Entrar em contato e concentrar o golpe durante a brecha ou contra um foco controlado. A área distante perde força fora do foco. |
| Mago | Alternar o elemento que acabou de ferir o alvo, controlar ou explorar brechas. A área de abertura contra alvos com muita vida perde força. |
| Arqueiro | Marcar antes de disparar ou esperar uma brecha. Olho de Águia e área fora do foco perdem força sem preparo. |
| Necromante | Concentrar servos no foco e seguir o ataque deles. Trevas ganha força contra comuns. |
| Alquimista | Usar a Retorta e veneno. A mistura alcança uma borda extra de comuns sem espalhar a propriedade da fórmula. |
| Druida | Encadear formas até a quimera. A partir do nível 30 seu ataque básico respinga mais uma célula contra comuns. |
| Artífice | Concentrar fogo e construtos contra o chefe. A Bobina perde parte do dano fora do foco sem brecha. |

## O que foi comparado

As três versões usam as mesmas decisões de build, os mesmos adversários e as mesmas sementes. Cada versão tem 9.030 lutas solo no modo Mundo. São 13 confrontos principais × 3 perfis × 7 classes × 30 sementes, mais 210 lutas com o robô direto e 630 controles de nível 20. Os controles cobrem horda, Rei e trio de apoios. O comparador exige igualdade em todas as colunas desses controles e confere as chaves dos demais confrontos antes de calcular o resumo.

- A original usa o combate de `62b1dc7e`.
- A segunda usa `6368a6aa`, com as mudanças de IA e defesa e as classes originais.
- A terceira acrescenta as especialidades das sete classes contra veteranos. Os parâmetros ficam em `veteranos` de `src/data/balance.json`.

O simulador relê as escolhas de [builds-pve.json](builds-pve.json) da PR #446. Ele equipa itens raros, calcula os pontos, reavalia ranks e monta a barra em cada nível. Os níveis 30, 40 e 60 usam seus próprios planos. No controle de nível 20, usa-se a decisão básica do 30. Nos níveis 80 e 100, reutilizam-se as decisões do 60. “Otimizada” identifica a vencedora da busca anterior. Não houve nova seleção para favorecer uma rodada. Por isso uma ficha especializada pode vencer uma otimizada.

As lutas duram até 45 s. O tempo inclui aproximação e considera apenas vitórias. Compare sempre com mortes e limites de tempo, que somam o restante das tentativas. A vida é a mediana da menor fração observada em cada luta, incluindo derrotas. A mana é a fração restante no final. A regeneração e as diferentes durações influenciam esse indicador. Um chefe pode receber muitos golpes em um segundo. Para medir a abertura, registra-se a maior fração de vida perdida no primeiro segundo a partir do primeiro dano.

## O que cada cenário mede

- **Horda** usa sete criaturas com posições e espécies sorteadas no campo aberto. O nível do jogador permanece em 30 contra os níveis 30, 40, 50, 60 e 70. Há também um encontro 100 × 100. No 30 × 50 repete-se a ficha otimizada com o robô de duelo, que usa habilidades e se movimenta, com sua defesa automática desligada. Os dois têm acesso às técnicas de estilo. Essa comparação mede o conjunto de decisões do piloto, sem isolar uma ação específica.
- **Chefes** comparam o Rei em 40 × 40 e o Rei e o Dragão em 40 × 60 e 80 × 100. Uma zona anunciada pode ser interrompida ou cancelada. O contador de zonas mede oportunidade de resposta. O de ações mede o início de uma habilidade por ao menos um adversário inicial.
- **Hiemália** usa quatro combatentes e os três apoios. A cada semente alterna entre disposição compacta, aberta e em flancos, dez vezes cada. Frente e apoios são preferências de alvo ao alcance. As áreas ainda podem atingir outro inimigo. Para avaliar a recompensa da escolha, consideram-se os pares com preparo de apoio observado na luta contra a frente. Conta como ganho converter uma derrota em vitória ou, vencendo ambas, poupar pelo menos 15% do tempo ou 10 pontos de vida mínima em escala de 0 a 100. Um efeito observado significa cura, encantamento ou praga. Curar várias vezes continua valendo uma luta na tabela de efeitos.

O índice divide a mediana da classe pela mediana das sete medianas do cenário. As famílias são horda 30 × 50, chefes 40 × 60 e os dois focos de Hiemália. Usa-se a média geométrica dentro de cada família e entre as três famílias. Multiplica-se o resultado por 100. Uma classe sem vitórias inviabiliza a comparação do perfil. O índice não inclui sobrevivência, mana ou utilidade em grupo.

## Reproduzir

Use três cópias separadas do projeto, com dependências instaladas. Na original, copie apenas `tools/balanceamento/builds/combate.ts` e `tools/balanceamento/builds/veteranos.ts` da segunda versão para usar a instrumentação nova. Use uma pasta comum já criada para as saídas e rode um comando em cada cópia, na ordem acima.

```sh
npx tsx tools/balanceamento/builds/veteranos.ts ../lotes/prev0.csv 30
npx tsx tools/balanceamento/builds/veteranos.ts ../lotes/inim0.csv 30
npx tsx tools/balanceamento/builds/veteranos.ts ../lotes/classe0.csv 30
```

Para dividir a carga, troque o sufixo de cada arquivo pela parte de 0 a 3 e acrescente o número da parte e o total de partes após o 30. Por exemplo, `inim2.csv 30 2 4` usa as sementes 2, 6, 10 e assim por diante. O programa exige arquivos novos. A rodada registrada usou quatro partes e entradas empacotadas com esbuild para Node. Não inclua os pilotos nos prefixos.

Na última cópia, execute `npm run balancear:comparar-veteranos -- ../lotes/prev ../lotes/inim ../lotes/classe`. O comando produz o resumo Markdown e CSV em `docs`, além de `veteranos.html` e `lutas-veteranos.csv` na pasta dos lotes. O relatório é descritivo. As metas e os critérios de aprovação da CI continuam os mesmos.

## Limites

Os robôs jogam em arenas sintéticas, sem latência, com uma ficha por classe, perfil e nível. Não representam toda a população, todas as dimensões ou grupos em cooperação. Com 30 tentativas por célula, uma única vitória muda a taxa em 3,33 pontos percentuais. As sementes incluem as usadas na validação anterior e os pilotos informaram a calibração. Os resultados não são uma validação cega.
