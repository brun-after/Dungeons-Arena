# O que muda quando a ficha melhora

Rodada sobre `23bed1b4`, com o mesmo robô por classe nos três perfis. Foram 3.936 lutas de seleção e 882 lutas de validação. Consulte o [método](builds-metodo.md), os [resultados por cenário e fichas vencedoras](builds-pve.md) e o [CSV de validação](builds-pve.csv).

## Duração das vitórias por classe

Mediana em segundos, contando os sete cenários. Entre parênteses aparece o número de vitórias em 42 tentativas. Cada nível tem uma ficha própria por classe e perfil. A tabela agrega lutas com distâncias e objetivos diferentes e não estabelece um ranking de dano.

| Classe | Básica | Especializada | Otimizada |
|---|---:|---:|---:|
| Guerreiro | 4,36 (42) | 8,60 (42) | 1,40 (42) |
| Mago | 12,25 (41) | 6,69 (42) | 2,05 (41) |
| Arqueiro | 11,57 (42) | 9,53 (42) | 1,52 (42) |
| Necromante | 12,73 (42) | 3,30 (42) | 2,77 (42) |
| Alquimista | 9,88 (40) | 4,86 (42) | 2,20 (42) |
| Druida | 15,55 (42) | 3,45 (42) | 3,15 (42) |
| Artífice | 9,38 (42) | 5,35 (42) | 3,48 (42) |

A especializada venceu as 294 tentativas. A otimizada venceu 293 e teve 51 vitórias em até um segundo, contra 12 da especializada e zero da básica. A nota da seleção considera também a preservação de vida. A escolha pode sacrificar velocidade em certos encontros, e não há garantia de que vença em sementes novas.

## Onde a diferença aparece

- **Horda 50 contra personagem 30.** A básica já venceu 40 de 42. O Alquimista básico atingiu o limite de 45 s com quatro e cinco abates. A especializada venceu 42 de 42. A otimizada venceu 41 de 42, com mediana de 15,17 s. O Mago otimizado morreu após seis abates na semente de índice 4. Nenhuma horda aberta caiu em até um segundo. A distância inicial e a dispersão entram no tempo.
- **Rei 60 contra personagem 40.** O Arqueiro com Olho da tempestade e Tiro carregado venceu seis vezes em até um segundo. Na repetição de índice 0, o Rei tinha 4.711 de vida. Os impactos começaram no tick 24 e a luta terminou em 35 ticks (0,58 s). Vários impactos se somaram nessa janela. O mesmo Arqueiro venceu o Dragão 60 em até um segundo em três das seis lutas.
- **Hiemália 75 contra personagem 60.** Guerreiro, Mago e Artífice otimizados venceram em até um segundo em todos os testes das duas prioridades. O Artífice com Bobina de Ruído e Canhão de Pulso venceu as 12 lutas em 0,35 s, sem cura inimiga. No teste de índice 0 com foco nos apoios, a Bobina atingiu os sete inimigos no tick 20. Cada um recebeu mais dano do que sua vida inicial. O grupo começa concentrado nas mesmas casas em todos os testes.
- **Variação entre encontros.** Contra a formação de apoios, o Necromante especializado teve mediana de 3,30 s e o otimizado de 4,91 s. Já contra a horda 50, a mediana caiu de 20,92 s para 18,73 s. Uma única ficha por nível permite ver esses custos de escolha.

## Como interpretar

A taxa de vitória sozinha distingue pouco os perfis nestes encontros. O robô básico também usa movimentos e técnicas. Os resultados medem o efeito das fichas com o mesmo piloto. Não estimam a diferença entre quem acabou de começar a jogar e um veterano.

Para a próxima rodada, vale medir quantas vezes o inimigo consegue agir antes de cair, o tempo a partir do primeiro impacto e a fração de vida perdida pelo jogador. Em Hiemália, repetir os dois focos com formações dispersas ajudaria a separar o efeito da posição inicial do efeito da escolha de alvo. Os dois focos desta rodada compartilham as mesmas seis sementes. Não houve alteração de balanceamento.
