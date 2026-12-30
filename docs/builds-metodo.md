# Como comparar builds no simulador

[Resultados por classe e por encontro](builds-pve.md) · [Lutas individuais](builds-pve.csv) · [Fichas escolhidas](builds-pve.json)

## O que é comparado

Cada perfil usa o mesmo robô de classe, equipamento, quantidade inicial de poções, mapa e sorteio de combate. O equipamento segue o perfil raro do projeto, que usa arma comum quando a classe exige uma forma específica. Os personagens começam com vida e mana cheias, e a ultimate carrega na luta. Não há ganho de XP no encontro.

- **Básica.** Duas exclusivas iniciais, quatro comuns da barra de referência, atributos típicos, primeira evolução disponível e runas padrão. Não equipa passivas gerais extras. A técnica de estilo continua disponível se a ficha atingir o requisito.
- **Especializada.** Conserva o par inicial e as quatro comuns. Testa as cinco distribuições de atributos da classe com passivas temáticas, escolhas de evolução e runas. As duas melhores voltam à seleção final.
- **Otimizada.** Testa cada par de exclusivas em quatro configurações. Varia ordem das teclas, caminhos dos ranks 3 e 5, uma comum de cada vez, passivas, runas e investimento em uma ou duas vias. Os quatro melhores candidatos disputam a seleção final com as duas especializadas e a básica. Se um desses três controles vencer, a otimizada pode repetir sua ficha.

A busca cobre os 129 pares possíveis nas sete classes. Os 21 pares do Druida compartilham a Forma Primordial. Uma verificação unitária separada começa com o medidor cheio para testar a ativação da ultimate de cada par. A busca amostra as demais combinações. A melhor ficha encontrada pode ficar abaixo de outra em novas lutas.

## Restrições e execução

As fichas pressupõem livros obtidos e estudos concluídos antes da luta. Os pontos de atributo obedecem à progressão e aos tetos do jogo. As exclusivas evoluem pelo nível. As comuns e passivas consomem o orçamento real, uma rodada de evolução por vez, com as habilidades da barra antes das passivas. Nem todos os ranks chegam ao máximo no nível 30. Uma habilidade sem opções de evolução não ganha um caminho fictício.

A montagem passa pelas regras de livros, estudo, rank, teclas e runas do jogo. Os atributos definem o estilo real e a elegibilidade para um parceiro. Os campos `via` e `secundaria` indicam o investimento pretendido. `estilo`, `grau` e `parceiro` registram o que a ficha alcançou. O robô emite os comandos de técnica a partir de 45 de domínio, configura variantes a partir de 65 e usa a híbrida quando há parceiro. Os movimentos continuam sujeitos a posição, cargas e recargas.

## Seleção e teste

1. Cada candidato enfrenta duas lutas de seleção. No nível 30 são duas hordas 50. No 40 são o Rei e o Dragão 60. No 60 são duas formações de Hiemália 75, com prioridades diferentes. Os índices de sorteio são 100 e 101.
2. Os sete finalistas repetem esses desafios em quatro novas lutas, com índices 102 a 105. A maior nota média dessa fase vence. Empates favorecem o menor identificador, começando pela básica.
3. A ficha fica fixa por classe e nível. A validação usa os índices 0 a 5 em cada cenário, sem devolver seus resultados à seleção. São 42 lutas por perfil em cada classe. O índice `s` gera a semente de combate `1000 + 7919 × s` e, nas hordas abertas, o sorteio de espécies e posições `84 + 131 × s`.

As hordas de sete inimigos e os dois chefes usam as formações de [encontros PvE](encontros-pve.md). Hiemália usa o [trio de apoios](apoios-das-dimensoes.md). Nesse cenário, a preferência por frente ou apoio vale entre inimigos ao alcance e no desempate da mira de área. O estilo pode privilegiar uma linha de flechas ou uma área melhor. A amostra reúne dois focos sobre os mesmos seis sorteios. Os robôs e as fichas usados nas medições históricas eram diferentes, então a comparação válida é entre as três colunas desta rodada.

## Leitura das métricas

- Vitória em até 45 s vale 100 pontos mais até 20 pela fração mínima de vida e até 20 pela fração do tempo poupado. Cada vitória vale mais do que qualquer derrota individual.
- Nas derrotas e limites, a nota considera até 60 pontos pela fração média de vida retirada dos inimigos iniciais no fim da luta, 20 pela proporção de abates e 10 pela vida mínima. Morrer junto com o último inimigo conta como morte.
- As medianas por cenário consideram as vitórias. A diferença pareada usa somente os encontros em que a básica e a otimizada venceram na mesma semente.
- O CSV distingue os movimentos iniciados, ações da barra registradas, ultimates usadas e técnicas que entraram em recarga. Ações instantâneas que não emitem evento de início podem ficar fora da lista `acoes_da_barra`. As curas contam apenas a curandeira da formação de Hiemália.
- Os resultados medem personagens sintéticos em encontros específicos. Seis sementes por cenário dão uma leitura inicial, com variação de 16,7 pontos percentuais por vitória. O tempo de uma luta não mede o custo de obter os livros, e um resultado de classe não isola o efeito de uma única habilidade.

## Reprodução

Use uma pasta nova para os dados intermediários. O primeiro comando também aceita IDs de classe depois da pasta para rodar por partes. Gere o relatório depois de completar os 21 arquivos de resultados.

```sh
npm run balancear:builds -- dist-server/amostra
npm run balancear:relatorio-builds -- dist-server/amostra
```

O segundo comando cria o painel interativo `builds-pve.html` na pasta da amostra e atualiza os três arquivos de resultados em `docs`. Para salvar os três arquivos em outra pasta existente, acrescente o caminho depois de `dist-server/amostra`. Os arquivos intermediários guardam a configuração de cada candidato e os resultados de seleção, incluindo os eliminados. O simulador não grava nas configurações de combate, nos saves ou no servidor.
