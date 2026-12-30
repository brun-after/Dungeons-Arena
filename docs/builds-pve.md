# Builds no PvE

Sete classes, 129 pares de habilidades exclusivas e 1674 candidaturas contando os três níveis. 3936 lutas escolheram as fichas. A comparação abaixo usa outras 882 lutas.

[Lutas de validação](builds-pve.csv) · [Fichas completas com atributos, caminhos e runas](builds-pve.json) · [Método e reprodução](builds-metodo.md)

## Resultado geral

| Perfil | Vitórias | Taxa | Mortes | Limite de 45 s | Mediana nas vitórias | Nota média |
|---|---|---|---|---|---|---|
| Básica | 291 | 99,0% | 0 | 3 | 10,97 s | 131,0 |
| Especializada | 294 | 100,0% | 0 | 0 | 5,56 s | 134,8 |
| Otimizada | 293 | 99,7% | 1 | 0 | 2,20 s | 136,6 |

## Comparação por classe

Cada classe disputa 42 lutas por perfil. As três primeiras colunas contam vitórias. A última compara a duração da otimizada com a básica nos mesmos encontros e sementes em que ambas venceram. Valores negativos indicam ganho de tempo.

| Classe | Básica | Especializada | Otimizada | Notas na mesma ordem | Vitórias em comum | Mediana da diferença |
|---|---|---|---|---|---|---|
| Guerreiro | 42 | 42 | 42 | 133,5 / 134,4 / 138,0 | 42 | -1,90 s |
| Mago | 41 | 42 | 41 | 130,1 / 133,1 / 136,3 | 40 | -8,95 s |
| Arqueiro | 42 | 42 | 42 | 133,1 / 134,4 / 137,1 | 42 | -7,53 s |
| Necromante | 42 | 42 | 42 | 131,8 / 135,6 / 136,2 | 42 | -4,29 s |
| Alquimista | 40 | 42 | 42 | 127,7 / 135,0 / 135,5 | 40 | -4,96 s |
| Druida | 42 | 42 | 42 | 128,3 / 136,2 / 135,6 | 42 | -2,32 s |
| Artífice | 42 | 42 | 42 | 132,2 / 135,1 / 137,2 | 42 | -5,89 s |

## Comparação por encontro

Cada célula mostra vitórias em 42 tentativas e a duração mediana das vitórias.

| Encontro | Básica | Especializada | Otimizada |
|---|---|---|---|
| Horda 30 × 30 | 42 · 17,76 s | 42 · 14,79 s | 42 · 13,17 s |
| Horda 30 × 50 | 40 · 23,58 s | 42 · 21,00 s | 41 · 15,17 s |
| Rei 40 × 40 | 42 · 3,58 s | 42 · 3,13 s | 42 · 1,62 s |
| Rei 40 × 60 | 42 · 3,58 s | 42 · 3,65 s | 42 · 2,11 s |
| Dragão 40 × 60 | 42 · 11,71 s | 42 · 6,72 s | 42 · 2,05 s |
| Hiemália 60 × 75 · frente | 41 · 12,57 s | 42 · 4,11 s | 42 · 1,63 s |
| Hiemália 60 × 75 · apoios | 42 · 11,15 s | 42 · 3,38 s | 42 · 1,63 s |

## Vitórias em até um segundo

Cada célula conta as vitórias em até 1 s desde o início do cenário, em 42 lutas. O tempo inclui a aproximação. Uma vitória rápida pode reunir vários impactos.

| Encontro | Básica | Especializada | Otimizada |
|---|---|---|---|
| Horda 30 × 30 | 0 | 0 | 0 |
| Horda 30 × 50 | 0 | 0 | 0 |
| Rei 40 × 40 | 0 | 0 | 6 |
| Rei 40 × 60 | 0 | 0 | 6 |
| Dragão 40 × 60 | 0 | 0 | 3 |
| Hiemália 60 × 75 · frente | 0 | 6 | 18 |
| Hiemália 60 × 75 · apoios | 0 | 6 | 18 |

## Recursos em combate

Lutas de validação com pelo menos uma ativação observada, somando os três perfis. A última coluna lista os movimentos iniciados também durante a seleção.

| Classe | Ultimate | Técnica | Híbrida | Movimento | Movimentos observados |
|---|---|---|---|---|---|
| Guerreiro | 1 | 126 | 24 | 126 | marcha de guerra, posturas, salto de guerra |
| Mago | 23 | 126 | 36 | 114 | acelerar, ancora runica, voo arcano |
| Arqueiro | 34 | 126 | 36 | 126 | chegada, linha do espelho, salto atras |
| Necromante | 6 | 126 | 36 | 94 | forma de nevoa, posto dos mortos, troca de corpo |
| Alquimista | 5 | 126 | 24 | 126 | caminho de prata, solve et coagula, vestir filo |
| Druida | 0 | 126 | 12 | 126 | disparada, esquiva, salto druida |
| Artífice | 4 | 126 | 36 | 28 | deslize de engate, monorroda, remanejar |

## Cobertura da busca

Inclui seleção e validação. A coluna de exclusivas considera ações iniciadas. A de ultimates conta os pares em que houve ao menos uma ativação natural. No teste unitário de ativação, cada par é verificado separadamente com carga cheia.

| Classe | Pares equipados | Exclusivas iniciadas | Pares com ultimate usada | Estilos na validação | Duplas na validação |
|---|---|---|---|---|---|
| Guerreiro | 15 | 6/6 | 10 | 4 | 2 |
| Mago | 15 | 6/6 | 15 | 4 | 3 |
| Arqueiro | 21 | 7/7 | 21 | 4 | 2 |
| Necromante | 15 | 6/6 | 12 | 4 | 3 |
| Alquimista | 21 | 7/7 | 21 | 2 | 2 |
| Druida | 21 | 7/7 | 15 | 4 | 1 |
| Artífice | 21 | 7/7 | 21 | 4 | 3 |

## Fichas por nível

Vitórias por cenário na ordem dos títulos, em seis tentativas cada. O estilo e o parceiro são os reconhecidos pelo jogo após equipar a ficha. A busca pode manter a básica ou a especializada quando uma delas vence a seleção.

### Guerreiro

**Horda 30 × 30 / Horda 30 × 50**

| Perfil | Vitórias | Estilo e parceiro | Habilidades de classe | Ultimate | Comuns | Passivas |
|---|---|---|---|---|---|---|
| Básica | 6 / 6 | Carniceiro | Redemoinho + Investida brutal | Ciclone de Aço | Investida, Redemoinho de aço, Grito de guerra, Fôlego | — |
| Especializada | 6 / 6 | Comandante | Redemoinho + Investida brutal | Ciclone de Aço | Investida, Redemoinho de aço, Grito de guerra, Fôlego | Disciplina marcial, Tenacidade, Sangue quente |
| Otimizada | 6 / 6 | Baluarte | Terremoto + Golpe furioso | Fenda Ardente | Investida, Redemoinho de aço, Grito de guerra, Ignição | Disciplina marcial, Tenacidade, Peso da rocha |

**Rei 40 × 40 / Rei 40 × 60 / Dragão 40 × 60**

| Perfil | Vitórias | Estilo e parceiro | Habilidades de classe | Ultimate | Comuns | Passivas |
|---|---|---|---|---|---|---|
| Básica | 6 / 6 / 6 | Carniceiro | Redemoinho + Investida brutal | Ciclone de Aço | Investida, Redemoinho de aço, Grito de guerra, Fôlego | — |
| Especializada | 6 / 6 / 6 | Carniceiro | Redemoinho + Investida brutal | Ciclone de Aço | Investida, Redemoinho de aço, Grito de guerra, Fôlego | Disciplina marcial, Tenacidade, Sangue quente |
| Otimizada | 6 / 6 / 6 | Rúnico | Terremoto + Redemoinho | Olho do Furacão | Investida, Redemoinho de aço, Tremor, Fôlego | Disciplina marcial, Foco arcano, Sangue quente |

**Hiemália 60 × 75 · frente / Hiemália 60 × 75 · apoios**

| Perfil | Vitórias | Estilo e parceiro | Habilidades de classe | Ultimate | Comuns | Passivas |
|---|---|---|---|---|---|---|
| Básica | 6 / 6 | Carniceiro + Duelista | Redemoinho + Investida brutal | Ciclone de Aço | Investida, Redemoinho de aço, Grito de guerra, Fôlego | — |
| Especializada | 6 / 6 | Baluarte | Redemoinho + Investida brutal | Ciclone de Aço | Investida, Redemoinho de aço, Grito de guerra, Fôlego | Disciplina marcial, Tenacidade, Sangue quente |
| Otimizada | 6 / 6 | Rúnico + Comandante | Terremoto + Redemoinho | Olho do Furacão | Investida, Redemoinho de aço, Tremor, Fôlego | Disciplina marcial, Foco arcano, Sangue quente |

### Mago

**Horda 30 × 30 / Horda 30 × 50**

| Perfil | Vitórias | Estilo e parceiro | Habilidades de classe | Ultimate | Comuns | Passivas |
|---|---|---|---|---|---|---|
| Básica | 6 / 6 | Artilheiro arcano | Forja de Auras + Olho do Ciclone | Bastião da Tormenta | Bola de fogo, Tempestade, Ignição, Raio em cadeia | — |
| Especializada | 6 / 6 | Encantador | Forja de Auras + Olho do Ciclone | Bastião da Tormenta | Bola de fogo, Tempestade, Ignição, Raio em cadeia | Foco arcano, Brasa interior, Manto rúnico |
| Otimizada | 6 / 5 | Lâmina rúnica | Prisma de Eco + Lança Errante | Estilhaços de Luz | Bola de fogo, Feixe polar, Ignição, Raio em cadeia | Toxinas potentes, Brasa interior, Manto rúnico |

**Rei 40 × 40 / Rei 40 × 60 / Dragão 40 × 60**

| Perfil | Vitórias | Estilo e parceiro | Habilidades de classe | Ultimate | Comuns | Passivas |
|---|---|---|---|---|---|---|
| Básica | 6 / 6 / 6 | Artilheiro arcano | Forja de Auras + Olho do Ciclone | Bastião da Tormenta | Bola de fogo, Tempestade, Ignição, Raio em cadeia | — |
| Especializada | 6 / 6 / 6 | Encantador | Forja de Auras + Olho do Ciclone | Bastião da Tormenta | Bola de fogo, Tempestade, Ignição, Raio em cadeia | Foco arcano, Brasa interior, Manto rúnico |
| Otimizada | 6 / 6 / 6 | Encantador | Elo dos Astros + Olho do Ciclone | Constelação Voraz | Bola de fogo, Tremor, Ignição, Raio em cadeia | Golpe traiçoeiro, Brasa interior, Manto rúnico |

**Hiemália 60 × 75 · frente / Hiemália 60 × 75 · apoios**

| Perfil | Vitórias | Estilo e parceiro | Habilidades de classe | Ultimate | Comuns | Passivas |
|---|---|---|---|---|---|---|
| Básica | 5 / 6 | Guardião arcano + Artilheiro arcano | Forja de Auras + Olho do Ciclone | Bastião da Tormenta | Bola de fogo, Tempestade, Ignição, Raio em cadeia | — |
| Especializada | 6 / 6 | Artilheiro arcano + Lâmina rúnica | Forja de Auras + Olho do Ciclone | Bastião da Tormenta | Bola de fogo, Tempestade, Ignição, Raio em cadeia | Foco arcano, Brasa interior, Manto rúnico |
| Otimizada | 6 / 6 | Encantador + Artilheiro arcano | Elo dos Astros + Monção Arcana | Eclipse de Marés | Bola de fogo, Tempestade, Ignição, Redemoinho de aço | Foco arcano, Brasa interior, Disciplina marcial |

### Arqueiro

**Horda 30 × 30 / Horda 30 × 50**

| Perfil | Vitórias | Estilo e parceiro | Habilidades de classe | Ultimate | Comuns | Passivas |
|---|---|---|---|---|---|---|
| Básica | 6 / 6 | Mira firme | Tiro carregado + Flecha herdeira | Última Vontade | Feixe polar, Chuva de lâminas, Lâmina arremessada, Anel de lâminas | — |
| Especializada | 6 / 6 | Mira firme | Tiro carregado + Flecha herdeira | Última Vontade | Feixe polar, Chuva de lâminas, Lâmina arremessada, Anel de lâminas | Silhueta esquiva, Golpe traiçoeiro, Disciplina marcial |
| Otimizada | 6 / 6 | Atirador | Flecha marcadora + Olho da tempestade | Sentença do Caçador | Feixe polar, Chuva de lâminas, Lâmina arremessada, Prece | Silhueta esquiva, Golpe traiçoeiro, Couraça treinada |

**Rei 40 × 40 / Rei 40 × 60 / Dragão 40 × 60**

| Perfil | Vitórias | Estilo e parceiro | Habilidades de classe | Ultimate | Comuns | Passivas |
|---|---|---|---|---|---|---|
| Básica | 6 / 6 / 6 | Mira firme | Tiro carregado + Flecha herdeira | Última Vontade | Feixe polar, Chuva de lâminas, Lâmina arremessada, Anel de lâminas | — |
| Especializada | 6 / 6 / 6 | Flecheiro arcano | Tiro carregado + Flecha herdeira | Última Vontade | Feixe polar, Chuva de lâminas, Lâmina arremessada, Anel de lâminas | Silhueta esquiva, Golpe traiçoeiro, Disciplina marcial |
| Otimizada | 6 / 6 / 6 | Flecheiro arcano | Olho da tempestade + Tiro carregado | Olho do Céu | Feixe polar, Chuva de lâminas, Grito de guerra, Anel de lâminas | Silhueta esquiva, Peso da rocha, Disciplina marcial |

**Hiemália 60 × 75 · frente / Hiemália 60 × 75 · apoios**

| Perfil | Vitórias | Estilo e parceiro | Habilidades de classe | Ultimate | Comuns | Passivas |
|---|---|---|---|---|---|---|
| Básica | 6 / 6 | Mira firme + Inabalável | Tiro carregado + Flecha herdeira | Última Vontade | Feixe polar, Chuva de lâminas, Lâmina arremessada, Anel de lâminas | — |
| Especializada | 6 / 6 | Inabalável + Mira firme | Tiro carregado + Flecha herdeira | Última Vontade | Feixe polar, Chuva de lâminas, Lâmina arremessada, Anel de lâminas | Silhueta esquiva, Golpe traiçoeiro, Disciplina marcial |
| Otimizada | 6 / 6 | Flecheiro arcano + Atirador | Chuva de flechas + Olho da tempestade | Firmamento Vigilante | Feixe polar, Chuva de lâminas, Lâmina arremessada, Grito de guerra | Silhueta esquiva, Golpe traiçoeiro, Graça |

### Necromante

**Horda 30 × 30 / Horda 30 × 50**

| Perfil | Vitórias | Estilo e parceiro | Habilidades de classe | Ultimate | Comuns | Passivas |
|---|---|---|---|---|---|---|
| Básica | 6 / 6 | Mestre de Elite | Seta de almas + Colheita | Foice de Almas | Pilar profano, Corrente de almas, Poça de sombra, Maldição | — |
| Especializada | 6 / 6 | Ceifador | Seta de almas + Colheita | Foice de Almas | Pilar profano, Corrente de almas, Poça de sombra, Maldição | Foco arcano, Fluxo restaurador, Manto rúnico |
| Otimizada | 6 / 6 | Ceifador | Erguer mortos + Véu sombrio | Cripta | Pilar profano, Corrente de almas, Poça de sombra, Grito de guerra | Foco arcano, Fluxo restaurador, Peso da rocha |

**Rei 40 × 40 / Rei 40 × 60 / Dragão 40 × 60**

| Perfil | Vitórias | Estilo e parceiro | Habilidades de classe | Ultimate | Comuns | Passivas |
|---|---|---|---|---|---|---|
| Básica | 6 / 6 / 6 | Mestre de Elite | Seta de almas + Colheita | Foice de Almas | Pilar profano, Corrente de almas, Poça de sombra, Maldição | — |
| Especializada | 6 / 6 / 6 | Senhor da Horda | Seta de almas + Colheita | Foice de Almas | Pilar profano, Corrente de almas, Poça de sombra, Maldição | Foco arcano, Fluxo restaurador, Manto rúnico |
| Otimizada | 6 / 6 / 6 | Mestre de Elite | Explosão de cadáver + Seta de almas | Pira de Almas | Pilar profano, Ignição, Poça de sombra, Maldição | Mente blindada, Fluxo restaurador, Manto rúnico |

**Hiemália 60 × 75 · frente / Hiemália 60 × 75 · apoios**

| Perfil | Vitórias | Estilo e parceiro | Habilidades de classe | Ultimate | Comuns | Passivas |
|---|---|---|---|---|---|---|
| Básica | 6 / 6 | Pacto de Sangue + Mestre de Elite | Seta de almas + Colheita | Foice de Almas | Pilar profano, Corrente de almas, Poça de sombra, Maldição | — |
| Especializada | 6 / 6 | Senhor da Horda + Pestilento | Seta de almas + Colheita | Foice de Almas | Pilar profano, Corrente de almas, Poça de sombra, Maldição | Foco arcano, Fluxo restaurador, Manto rúnico |
| Otimizada | 6 / 6 | Mestre de Elite + Senhor da Horda | Ordem + Véu sombrio | Guarda de Ossos | Pilar profano, Corrente de almas, Poça de sombra, Maldição | Foco arcano, Fluxo restaurador, Manto rúnico |

### Alquimista

**Horda 30 × 30 / Horda 30 × 50**

| Perfil | Vitórias | Estilo e parceiro | Habilidades de classe | Ultimate | Comuns | Passivas |
|---|---|---|---|---|---|---|
| Básica | 6 / 4 | Demolidor | Resina Viva + Éter Abissal | Horizonte de Eventos | Chuva ácida, Explosão, Ignição, Nuvem de esporos | — |
| Especializada | 6 / 6 | Provedor | Resina Viva + Éter Abissal | Horizonte de Eventos | Chuva ácida, Explosão, Ignição, Nuvem de esporos | Toxinas potentes, Imunidade adquirida, Brasa interior |
| Otimizada | 6 / 6 | Provedor | Fulminato + Éter Abissal | Supernova Negra | Chuva ácida, Explosão, Ignição, Feixe polar | Toxinas potentes, Imunidade adquirida, Manto rúnico |

**Rei 40 × 40 / Rei 40 × 60 / Dragão 40 × 60**

| Perfil | Vitórias | Estilo e parceiro | Habilidades de classe | Ultimate | Comuns | Passivas |
|---|---|---|---|---|---|---|
| Básica | 6 / 6 / 6 | Demolidor | Resina Viva + Éter Abissal | Horizonte de Eventos | Chuva ácida, Explosão, Ignição, Nuvem de esporos | — |
| Especializada | 6 / 6 / 6 | Provedor | Resina Viva + Éter Abissal | Horizonte de Eventos | Chuva ácida, Explosão, Ignição, Nuvem de esporos | Toxinas potentes, Imunidade adquirida, Brasa interior |
| Otimizada | 6 / 6 / 6 | Demolidor | Fulminato + Mercúrio Elástico | Aríete de Prata | Chuva ácida, Bola de fogo, Ignição, Nuvem de esporos | Pressão mental, Imunidade adquirida, Brasa interior |

**Hiemália 60 × 75 · frente / Hiemália 60 × 75 · apoios**

| Perfil | Vitórias | Estilo e parceiro | Habilidades de classe | Ultimate | Comuns | Passivas |
|---|---|---|---|---|---|---|
| Básica | 6 / 6 | Demolidor | Resina Viva + Éter Abissal | Horizonte de Eventos | Chuva ácida, Explosão, Ignição, Nuvem de esporos | — |
| Especializada | 6 / 6 | Provedor + Mutagênico | Resina Viva + Éter Abissal | Horizonte de Eventos | Chuva ácida, Explosão, Ignição, Nuvem de esporos | Toxinas potentes, Imunidade adquirida, Brasa interior |
| Otimizada | 6 / 6 | Provedor + Demolidor | Enxofre Faminto + Cristal de Cisão | Coroa de Caça | Chuva ácida, Explosão, Ignição, Feixe polar | Toxinas potentes, Imunidade adquirida, Pele de pedra |

### Druida

**Horda 30 × 30 / Horda 30 × 50**

| Perfil | Vitórias | Estilo e parceiro | Habilidades de classe | Ultimate | Comuns | Passivas |
|---|---|---|---|---|---|---|
| Básica | 6 / 6 | Implacável | Forma do lobo + Forma do urso | Forma Primordial | Prece, Tremor, Trovão, Tempestade | — |
| Especializada | 6 / 6 | Batedor | Forma do lobo + Forma do urso | Forma Primordial | Prece, Tremor, Trovão, Tempestade | Graça, Pele de pedra, Peso da rocha |
| Otimizada | 6 / 6 | Batedor | Forma do urso + Forma do lobo | Forma Primordial | Prece, Tremor, Feixe polar, Tempestade | Graça, Tenacidade, Peso da rocha |

**Rei 40 × 40 / Rei 40 × 60 / Dragão 40 × 60**

| Perfil | Vitórias | Estilo e parceiro | Habilidades de classe | Ultimate | Comuns | Passivas |
|---|---|---|---|---|---|---|
| Básica | 6 / 6 / 6 | Implacável | Forma do lobo + Forma do urso | Forma Primordial | Prece, Tremor, Trovão, Tempestade | — |
| Especializada | 6 / 6 / 6 | Pergaminhista | Forma do lobo + Forma do urso | Forma Primordial | Prece, Tremor, Trovão, Tempestade | Graça, Pele de pedra, Peso da rocha |
| Otimizada | 6 / 6 / 6 | Implacável | Forma do lobo + Forma do urso | Forma Primordial | Prece, Tremor, Trovão, Tempestade | — |

**Hiemália 60 × 75 · frente / Hiemália 60 × 75 · apoios**

| Perfil | Vitórias | Estilo e parceiro | Habilidades de classe | Ultimate | Comuns | Passivas |
|---|---|---|---|---|---|---|
| Básica | 6 / 6 | Implacável + Sobrevivente | Forma do lobo + Forma do urso | Forma Primordial | Prece, Tremor, Trovão, Tempestade | — |
| Especializada | 6 / 6 | Batedor | Forma do lobo + Forma do urso | Forma Primordial | Prece, Tremor, Trovão, Tempestade | Graça, Pele de pedra, Peso da rocha |
| Otimizada | 6 / 6 | Mestre de Feras | Forma da revoada + Forma do lobo | Forma Primordial | Prece, Tremor, Trovão, Bola de fogo | Graça, Pele de pedra, Couraça treinada |

### Artífice

**Horda 30 × 30 / Horda 30 × 50**

| Perfil | Vitórias | Estilo e parceiro | Habilidades de classe | Ultimate | Comuns | Passivas |
|---|---|---|---|---|---|---|
| Básica | 6 / 6 | Canhoneiro | Canhão de Pulso + Barreira Dobrável | Fortaleza Andante | Arremesso em Massa, Onda mental, Eco mental, Ruptura mental | — |
| Especializada | 6 / 6 | Canhoneiro | Canhão de Pulso + Barreira Dobrável | Fortaleza Andante | Arremesso em Massa, Onda mental, Eco mental, Ruptura mental | Pressão mental, Mente blindada, Couraça treinada |
| Otimizada | 6 / 6 | Mecânico | Serra Orbital + Lente de Foco | Rosácea | Arremesso em Massa, Onda mental, Prece, Ruptura mental | Pressão mental, Sangue quente, Couraça treinada |

**Rei 40 × 40 / Rei 40 × 60 / Dragão 40 × 60**

| Perfil | Vitórias | Estilo e parceiro | Habilidades de classe | Ultimate | Comuns | Passivas |
|---|---|---|---|---|---|---|
| Básica | 6 / 6 / 6 | Canhoneiro | Canhão de Pulso + Barreira Dobrável | Fortaleza Andante | Arremesso em Massa, Onda mental, Eco mental, Ruptura mental | — |
| Especializada | 6 / 6 / 6 | Canhoneiro | Canhão de Pulso + Barreira Dobrável | Fortaleza Andante | Arremesso em Massa, Onda mental, Eco mental, Ruptura mental | Pressão mental, Mente blindada, Couraça treinada |
| Otimizada | 6 / 6 / 6 | Canhoneiro | Serra Orbital + Barreira Dobrável | Flor de Ferro | Arremesso em Massa, Onda mental, Nuvem de esporos, Ruptura mental | Pressão mental, Peso da rocha, Couraça treinada |

**Hiemália 60 × 75 · frente / Hiemália 60 × 75 · apoios**

| Perfil | Vitórias | Estilo e parceiro | Habilidades de classe | Ultimate | Comuns | Passivas |
|---|---|---|---|---|---|---|
| Básica | 6 / 6 | Blindado + Canhoneiro | Canhão de Pulso + Barreira Dobrável | Fortaleza Andante | Arremesso em Massa, Onda mental, Eco mental, Ruptura mental | — |
| Especializada | 6 / 6 | Mecânico + Engenheiro de Campo | Canhão de Pulso + Barreira Dobrável | Fortaleza Andante | Arremesso em Massa, Onda mental, Eco mental, Ruptura mental | Pressão mental, Mente blindada, Couraça treinada |
| Otimizada | 6 / 6 | Sucateiro + Blindado | Bobina de Ruído + Canhão de Pulso | Grande Silêncio | Arremesso em Massa, Onda mental, Redemoinho de aço, Ruptura mental | Pressão mental, Silhueta esquiva, Couraça treinada |
