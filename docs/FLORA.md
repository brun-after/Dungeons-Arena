# Flora do Mundo

As árvores adultas marcam a mata, as mudas acompanham as trilhas e o sub-bosque ocupa as bordas. A silhueta deve continuar legível com a câmera isométrica a 30° e o zoom de jogo. O catálogo tem 23 variantes de árvores e 5 de arbustos.

## Guia de campo

| Série | Variantes | Como reconhecer | Onde aparece | Triângulos por modelo 3D |
| --- | ---: | --- | --- | ---: |
| [Carvalho](../src/assets/cenario/carvalho_1.webp) | 4 | Tronco robusto, bifurcação baixa e copa larga em verde-oliva | Campo, floresta, colinas e ruínas | 770–910 |
| [Faia](../src/assets/cenario/faia_1.webp) | 3 | Casca clara, copa vertical e pontas verde-amareladas | Campo, floresta, colinas e pântano | 840–980 |
| [Outono](../src/assets/cenario/outono_1.webp) | 3 | Ramos abertos com brotos de cobre a dourado | Campo e colinas | 770–840 |
| [Salgueiro](../src/assets/cenario/salgueiro_1.webp) | 3 | Ramos finos formam cortinas pendentes de alturas diferentes | Baixios e matas do pântano | 970–1.150 |
| [Pinheiro](../src/assets/cenario/pinheiro_1.webp) | 4 | Agulhas de verde frio e galhos inclinados em espiral | Floresta, serra, neve e matas de campo e colinas | 430–442 |
| [Pinheiro nevado](../src/assets/cenario/pinheiro_neve_1.webp) | 3 | Depósitos descontínuos de neve sobre os ramos | Neve e pilares de pinheiro | 554–594 |
| [Árvore seca](../src/assets/cenario/morta_1.webp) | 3 | Tronco exposto, galhos angulosos e pontas bifurcadas | Pântano, ruínas e deserto | 308–376 |
| [Arbusto](../src/assets/cenario/arbusto_1.webp) | 3 | Vários talos saindo da base, folhas verdes | Bordas de campo, floresta, colinas e trilhas | 322–414 |
| [Arbusto seco](../src/assets/cenario/arbusto_seco_1.webp) | 2 | Porte baixo, ramos castanhos e folhas ocres | Pântano, ruínas e deserto | 276–322 |

## Distribuição e repetição

- [cenario.json](../src/data/mundo/cenario.json) define as listas por bioma. Repetir um nome aumenta seu peso. Os talhões têm cerca de 9 células, com variação na borda e 15% de sorteios independentes. As listas de mata têm prioridade, seguidas pelas de altitude a partir do nível 6 e pelas comuns. O sub-bosque usa lista própria.
- [cenario-iso.ts](../src/render/cenario-iso.ts) escolhe a espécie, a variante, a posição e a escala pela célula. A mesma semente sempre reconstrói a mesma geometria. Cada série mistura seu nome com a semente da receita para que espécies distintas tenham arquiteturas diferentes.
- [decoracao-iso.ts](../src/render/decoracao-iso.ts) leva as mudas e os pilares vegetais para o lote do cenário. Uma muda usa 36% do porte adulto e um pilar vegetal usa 56%, com variação de 20% para cada lado. O arbusto quebrável acompanha o objeto da simulação até ser destruído.
- O modelo é visual. Obstáculos, camuflagem e passagem continuam definidos pela fase. O contorno 3D considera a célula inteira sob cada planta, mesmo com o deslocamento visual do tronco.

## Renderização e custo

[folhagem.ts](../src/render/procedural/folhagem.ts) constrói raízes, tronco e galhos afilados. Cada ramo de folhas usa seis vértices e quatro triângulos com uma dobra. [atlas-flora.ts](../src/render/procedural/atlas-flora.ts) gera uma textura RGBA de 512 × 512 compartilhada por todas as espécies, com casca, folhas largas, agulhas e folhas pendentes. A máscara de recorte usa limiar 0,34 e mipmaps. Os tons vêm das cores dos vértices e das instâncias.

[cenario3d.ts](../src/render/cena3d/cenario3d.ts) preserva UV e recorte ao converter o material para Lambert. Cada variante usa uma malha instanciada por bloco de 16 × 16 células. A posição determina rotação, proporção e tonalidade. Ao voltar ao bloco, o jogador encontra os mesmos exemplares. A câmera ortográfica mantém o tamanho aparente com a distância, por isso o cenário usa uma malha por variante em todos os níveis de zoom e descarta blocos fora da vizinhança da câmera.

A tabela conta triângulos da malha fundida antes da multiplicação pelas instâncias. Na base `680620bb`, carvalho, faia e outono consumiam 4.288 a 5.708 triângulos e duas partes. O pinheiro nevado usava 498 e a árvore seca usava de 108 a 148. Os novos detalhes de neve e ramificação aumentam o custo dessas duas séries. O custo por quadro também depende da sobreposição de folhas, das sombras e do dispositivo.

## Manutenção

1. Ajuste o perfil em [folhagem.ts](../src/render/procedural/folhagem.ts) e as sementes em [receitas-cenario.ts](../src/render/procedural/receitas-cenario.ts). Para uma nova série, registre o nome no bioma correspondente. Preserve os nomes e a ordem das variantes existentes.
2. Gere as imagens isométricas e âncoras com Chromium do Playwright disponível. Para uma única série, restrinja a lista de nomes após `--so`. Para reconstruir a flora inteira, use o comando abaixo.
3. Rode `npm test -- tests/unit/flora.test.ts tests/unit/cenario-mundo.test.ts tests/unit/em-pe-iso.test.ts tests/unit/cena3d.test.ts`. O teste de flora cobre o catálogo, a fusão, o limite de 1.200 triângulos, a variação e o retorno ao bloco.
4. Rode `npm run dev` e abra `/?bench=mundo&regiao=floresta_antiga&cena=3d&qualidade=alto`. Confira as trilhas, o contorno de quem passa atrás de uma árvore, as sombras e o recorte das copas. Repita com `cena=2d` e com `zoom=0.6`. Para medir o tempo de quadro, use `npm run bench:cena3d -- --so floresta-dia`.

```sh
npx tsx tools/objetos/render.ts --cenario --so carvalho_1,carvalho_2,carvalho_3,carvalho_4,faia_1,faia_2,faia_3,outono_1,outono_2,outono_3,salgueiro_1,salgueiro_2,salgueiro_3,pinheiro_1,pinheiro_2,pinheiro_3,pinheiro_4,pinheiro_neve_1,pinheiro_neve_2,pinheiro_neve_3,morta_1,morta_2,morta_3,arbusto_1,arbusto_2,arbusto_3,arbusto_seco_1,arbusto_seco_2
```
