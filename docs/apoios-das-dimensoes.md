# Apoios das nove dimensões

[Ver os 27 modelos do jogo](apoios-filo.png) · [Consultar as 84 lutas](apoios-simulacao.csv)

| Dimensão | Encantador | Curandeiro | Agoureiro |
|---|---|---|---|
| Ignárea | Casco de Escória | Mariposa de Cera | Vespa de Fuligem |
| Hiemália | Prisma Polar | Fiandeira de Neve | Ferrugem Branca |
| Fulgúria | Dínamo de Âmbar | Remendadora de Cobre | Agulha de Indução |
| Toxívia | Casca de Líquen | Flor de Sutura | Mata-seiva |
| Umbrália | Escaravelho de Breu | Cerzideira de Almas | Viúva do Ocaso |
| Oníria | Olho de Opala | Tecedeira de Sonhos | Pungente do Pesadelo |
| Lítia | Couraça de Mica | Lapidária de Jade | Broca de Ônix |
| Halônia | Relicário Solar | Serafina do Orvalho | Vespa do Dízimo |
| Zefíria | Casco de Brisa | Asa de Bálsamo | Fura-vento |

## Como enfrentar o grupo

- **Escudo azul.** O encantador observa perdas reais de vida nos últimos 5,5 s, dando mais peso a golpes recentes e fortes. Protege um aliado por 4,8 s com 18 a 30 pontos de resistência ao elemento mais perigoso. Alternar elementos ou usar dano físico contorna a proteção. Derrubar o encantador desfaz os escudos dele.
- **Cruz verde.** O curandeiro considera ferimentos e dano recente. Com experiência, passa a valorizar também o dano que o aliado causou, o porte e a condição de chefe. Recupera até 16% da vida de um comum ou 3,5% da de um chefe, limitado a 45% da vida máxima do curandeiro. Há um intervalo de 3,6 s por alvo.
- **Ferrão violeta.** O agoureiro tenta reduzir dano e cura sob pressão, durante ações ou regeneração. Em outras situações, desacelera quem se move ou expõe quem fica parado. A praga dura 2,2 s.
- **O elo indica o alvo.** Silencie ou desloque o conjurador, quebre a linha de visão ou separe os dois por mais de sete células durante o preparo. A interrupção consome a recarga.

## Formação

O nível médio do encontro define a composição. Essa escolha mantém o mesmo desafio para todos que chegam a uma área compartilhada. Os apoios ocupam vagas de criaturas comuns nas hordas geradas do exterior e nas salas comuns de masmorras. A primeira criatura fica no grupo. Cada função aparece no máximo uma vez por formação.

| Nível do encontro | Tamanho mínimo para um apoio | Chance do primeiro | Chance do segundo* | Chance do terceiro* |
|---|---:|---:|---:|---:|
| 1 | 4 | 7,1% | 0 | 0 |
| 20 | 4 | 28% | 0 | 0 |
| 30 | 3 | 39% | 0 | 0 |
| 50 | 3 | 61% | 21% | 0 |
| 75 | 3 | 88,5% | 56% | 18% |
| 100 | 3 | 95% | 80% | 63% |

\* Chances condicionais. O segundo exige o primeiro, nível 36 e grupo de cinco ou mais. O terceiro exige os dois anteriores, nível 66 e grupo de sete ou mais. No nível 75, por exemplo, a chance de trio em uma horda elegível é de 8,9%.

Do nível 1 ao 100, o preparo cai de 1,35 s para 0,75 s e a recarga após o preparo cai de 6,6 s para 3,4 s. O intervalo de reposicionamento passa de 2,25 s para 0,65 s. Os veteranos procuram cobertura atrás dos aliados e evitam se amontoar.

## O que mudou quando o bot priorizou os apoios

O teste usa um personagem de nível 60 com equipamento raro contra sete inimigos de Hiemália de nível 75 em campo aberto. São dois orcs, um Silente, um Escultor de Geada e os três apoios. Cada classe enfrenta seis sementes repetidas com as duas prioridades. A rotina de combate é a mesma. O limite é de 45 s.

| Classe | Vitórias ao focar a frente | Vitórias ao focar os apoios | Curas inimigas, frente → apoios |
|---|---:|---:|---:|
| Guerreiro | 6/6 | 6/6 | 0 → 1 |
| Mago | 3/6 | 6/6 | 17 → 2 |
| Arqueiro | 6/6 | 4/6 | 6 → 8 |
| Necromante | 5/6 | 6/6 | 7 → 1 |
| Alquimista | 1/6 | 4/6 | 8 → 6 |
| Druida | 2/6 | 1/6 | 8 → 10 |
| Artífice | 2/6 | 6/6 | 17 → 12 |
| **Total** | **25/42** | **33/42** | **63 → 40** |

Ao focar a frente, houve 13 mortes e quatro lutas esgotaram o tempo. Ao focar os apoios, houve nove mortes e nenhuma luta esgotou o tempo. A mediana de duração das vitórias passou de 13,15 s para 10,70 s.

O cenário força o trio para medir a escolha de alvo. A amostra pequena e uma única formação limitam as conclusões sobre equilíbrio entre classes. Para Arqueiro e Druida, vale comparar a aproximação direta com a interrupção à distância e o recuo para separar os inimigos. Uma meta para a próxima rodada é que cada classe tenha pelo menos duas respostas viáveis a uma formação dessas, sem exigir a mesma ordem de abates.

Para reproduzir em um arquivo novo, execute `node --import tsx tools/balanceamento/apoios.ts resultado.jsonl 6`. No CSV, `s` identifica o par de lutas. `aventureiro` é o Druida e `tecnoartifice` é o Artífice.
