# Alquimia: fusões, runas e materiais

**Versão 2.3** · 22/12/2026

> **Histórico**
> - **2.3 (22/12/2026)** — Todas as receitas com runa elemental têm uma propriedade, uma gravura e uma manifestação de combate. A Raiz Vampira ganha nove variações.
> - **2.2 (22/12/2026)** — Seis propriedades extraordinárias surgem ao combinar uma receita e uma runa elemental.
> - **2.1 (22/12/2026)** — A fusão preserva as habilidades. Três materiais, runa de transmutação e essências elementais.
> - **2.0 (06/12/2026)** — As fusões doam em vez de somar (D-214): uma parte conduz, a outra doa até duas partes.
> - **1.9 (02/12/2026)** — Os encontros têm narrativa, figura e impacto próprios.
> - **1.8 (29/11/2026)**: marco 58 (D-212). A skill sem dano (cura, escudo, campo, postura, invocação…) também enche a compreensão.
> - **1.7 (29/11/2026)**: marco 58 (D-212). Cada emissão da fusão fecha elos de forma; os sete núcleos novos têm forma natural.
> - **1.6 (26/11/2026)**: D-206, continuação. A assinatura do núcleo é refeita na matéria da liga.
> - **1.5 (26/11/2026)**: D-206. A fusão enche o vínculo de todos os elementos e mostra a mescla deles (as ligas).
> - **1.4 (22/11/2026)**: marco 53 (D-203). A compreensão conta o acerto em inimigo de qualquer nível.
> - **1.3 (21/11/2026)**: D-198, adendo. Reaprender de graça e na hora, e a chance que sobe a cada tentativa.
> - **1.2 (21/11/2026)**: marco 52 (D-198). Os níveis de raridade da fusão e a fórmula refeita.
> - **1.1 (21/11/2026)**: marco 51 (D-197). A forja: engastes, receitas como loot e a mesa da forja.
> - **1.0 (21/11/2026)**: marco 50 (D-196). Fusões abertas, compreensão, runas elementais, material na magia e a aba
>   Alquimia.

Este guia explica a alquimia como ela está no código. As decisões ficam em [DECISOES.md](DECISOES.md) (D-192 a D-198).

## Habilidades extraordinárias

Ao encaixar uma runa elemental, a bancada mostra qual propriedade extraordinária a receita vai ganhar. Basta uma transmutação bem-sucedida. A fórmula sem runa mantém a habilidade comum. A raridade continua escalando a potência normal da habilidade. A Runa de transmutação serve para repetir a fórmula.

### Como se forma uma propriedade

O jogo compõe apenas a receita que o jogador está montando. Uma habilidade com material, uma dupla, um trio ou uma habilidade antiga seguem a mesma regra. O ID basta para reconstruir a composição. Receitas compatíveis já conhecidas ganham o efeito automaticamente.

1. O condutor define a silhueta, a área, o tempo de aviso e o número de alvos. Uma passagem marca o caminho real, um fio atravessa a linha, a lança se crava no destino e o espectro busca os mais feridos. Onda, terreno, guarda e selo têm contornos próprios.
2. O doador altera a manifestação. A onda alcança mais um alvo, o terreno alarga a figura e o fio faz o efeito saltar. O passo encurta o aviso, o dardo concentra o impacto, o selo prioriza feridos, a guarda concede escudo e o espírito devolve vida. Na infusão, o primeiro material na ordem canônica empresta essa função.
3. A runa dá a matéria e a reação. Por exemplo, uma brasa reage ao alvo em chamas, o gelo se quebra contra lentidão forte e o sagrado converte a cura em escudo na vida cheia. A magia de suporte também tem respostas próprias.
4. Com duas runas preservam-se as duas camadas elementais normais. A assinatura tem prioridade. Depois, a afinidade do condutor, do doador e do eco determina a runa da propriedade. O desempate segue a ordem canônica do ID. A segunda runa e o eco entram também no desenho. O rank, a raridade e a ordem dos materiais na bancada não sorteiam outro efeito.

O sinal no chão é um aviso. O servidor escolhe os alvos no instante do impacto, respeitando a visão livre, as equipes e os refúgios. O pulso procedural ocorre uma vez por lançamento, inclusive nas salvas e rajadas. Ele atinge até três alvos. A potência de referência usa a rolagem média com os atributos do autor e o multiplicador da habilidade. A recarga abaixo de 4 s reduz o valor proporcionalmente até o piso de 35%. A parcela direta é limitada a 5% da vida máxima do alvo, ou 3% contra outro jogador. Os efeitos especiais abaixo têm regras próprias.

### Nove escolhas para Raízes e Drenar vida

| Runa | Resultado | Como muda a jogada |
| --- | --- | --- |
| Terra | Sepultamento | A última batida prolonga a prisão em 0,4 s contra criaturas e 0,2 s em PvP. |
| Fogo | Lenha de Sangue | Os carvões se unem após 1 s e explodem por 20% do dano total em até três inimigos. |
| Gelo | Seiva de Vidro | A seiva deixa uma faixa de gelo por 2 s que reduz os passos de quem cruza pela primeira vez. |
| Raio | Sinapse | Um novo golpe direto durante o elo salta uma vez. O arco vale 25% do golpe, até 20% do dano já causado pela raiz. |
| Veneno | Parasita | Se a presa rompe o elo, a vagem libera 15% do dano previsto ao longo de 3 s. A estimativa usa a média dos pulsos já acertados. Purificar o veneno remove a vagem. |
| Sagrado | Árvore da Vida | A folha leva 40% da cura efetiva ao aliado ferido mais próximo, até 5% da vida máxima dele. |
| Psíquico | Olho Subterrâneo | O segundo pulso deixa um sinal fixo por 2 s na última posição vista, sem seguir a presa atrás de paredes. |
| Vento | Raiz Peregrina | Ao prender a vítima, ganha duas células de tolerância para recuar enquanto houver visão livre. |
| Trevas | Floresta Faminta | Os pulsos se ramificam em até dois vizinhos. |

### Seis técnicas com regras próprias

| Resultado | Partes | Runa | Efeito e resposta em combate |
| --- | --- | --- | --- |
| Floresta Faminta | Raízes + Drenar vida | Trevas | A cada pulso até dois vizinhos da presa, a no máximo duas células, recebem 20% do dano cada. Só a presa alimenta o dreno. Distância ou cobertura rompem o vínculo. |
| Coração de Supernova | Bola de fogo + Filactério rachado | Fogo | O primeiro acerto deixa um sol fixo. Após 1,5 s, ele causa 30% do dano direto a até três inimigos no raio de duas células. Sair do anel evita a explosão. |
| Retorno Celestial | Investida + Clarão | Sagrado | Após a chegada, use a tecla outra vez em até 2 s para voltar à origem sem mana extra, novo dano ou mudança na recarga. O caminho e o destino devem estar livres. Atordoamento impede a volta enquanto durar. |
| Pacto de Sangue | Lâmina arremessada + Prece | Trevas | A cura conecta o aliado à vítima por até 4 s, com visão livre e até cinco células. Seu dano direto à vítima cura o aliado em 10% do dano, até 8% da vida máxima dele. |
| Fortaleza Viva | Golem + Muralha | Terra | Ao fincar a muralha surgem três placas por 4 s. Protegem o arco frontal de 90 graus contra projéteis e absorvem juntas até 15% da vida máxima. O excesso atravessa. |
| Coroa do Inverno | Granizo + Redemoinho de aço | Gelo | A última borda permanece por 2,5 s. Cada inimigo sofre 20% de lentidão por 1,2 s uma vez, sem dano adicional. O centro fica livre. Uma lentidão igual ou maior prevalece. |

Os pares aceitam as duas ordens. O eco pode acompanhar o par quando a receita conserva o fenômeno dele. Uma assinatura que substitui o fenômeno assume a combinação. A Supernova usa a infusão de uma única habilidade. Os outros encaixes continuam disponíveis. Como o jogo recompila a habilidade pelo ID, as fórmulas compatíveis já conhecidas também ganham a propriedade.

As seis receitas ficam em `src/combat/fusao/extraordinarias.ts`. O gerador fica em `rituais.ts`, o pulso em `ritual-combate.ts` e as variações da raiz em `raiz-ritual.ts`. Os valores ficam em `alquimia.extraordinarias`, `alquimia.rituais` e `alquimia.raizes` de `src/data/balance.json`. A simulação envia os eventos de início, impacto e fim para a apresentação em 2D ou 3D.

Veja as composições em [WebGL](imagens/rituais-3d.png), em [Pixi](imagens/rituais-2d.png) e na [prancha de sigilos](imagens/sigilos-rituais.png).

Para comparar a leitura de cada efeito, veja as amostras em cena isolada no [WebGL 3D](imagens/extraordinarias-3d.png) e no [Pixi 2D](imagens/extraordinarias-2d.png). As placas restantes indicam quantos projéteis ainda podem ser interceptados. O eco marca a origem do retorno. O anel do sol e a borda de gelo coincidem com as respectivas áreas de risco.

## Formas de lançamento

Baixe o [Grimório da Alquimia](../tools/grimorio/grimorio-da-alquimia.html) e abra o HTML no navegador.
A edição de 18/12/2026 reúne as prévias, os filtros por utilidade e mira, a bancada de fusões e os capítulos históricos.
As fichas mostram origem, trajetória, cadência, marca, permanência, sentido e corpo. As 30 opções originais recebem
seis acréscimos. A direção de uma onda radial escolhe entre expansão e contração.

| Eixo | Opção | Quando usar |
| --- | --- | --- |
| Origem | Selo no mapa | O efeito nasce em um círculo inscrito que independe da posição atual do dono. |
| Trajetória | Varredura | Um gume percorre um arco centrado na arma ou no corpo. |
| Trajetória | Radial | A onda parte do centro ou se fecha sobre ele. |
| Trajetória | Ricochete | Uma colisão muda a direção de um projétil. |
| Trajetória | Perseguição | A trajetória acompanha o alvo móvel. |
| Permanência | Revestimento | A luz acompanha o contorno de uma entidade enquanto o estado estiver ativo. |

As [receitas visuais](../src/render/vfx/grimorio/receitas.ts) incluem os golpes, as etapas de ultimate, as ações de
movimento e o desfecho dos combos. Ao criar uma habilidade fixa, declare sua combinação e escolha uma textura do atlas.
A forma de uma fusão depende da âncora, do traço, da operação e do eco. Uma prisão fecha um aro por contração.
Um enxame pode usar grãos e espiral. A geometria de um cone, de uma parede ou de um pulso vem da habilidade.

O [resolvedor](../src/render/vfx/grimorio/formas.ts) lê a entrega compilada. Na preparação e na resolução, o gesto
pode variar sem mudar o voo entre esses pontos. O combate continua definindo colisão, mira, área, pulsos e dano.
A prévia usa o mesmo pintor para esses gestos em uma arena ilustrativa. As distâncias, os atores e os tempos da
bancada são exemplos. O HTML é uma edição autônoma, com os dados de jogo da revisão 528f9c6d. As mudanças
experimentadas no navegador ficam locais.

## Como o jogador funde

1. **Usar a skill.** Cada acerto num inimigo, de qualquer nível, dá compreensão: +2% numa skill
   comum e +1% numa fusão, contando só o primeiro alvo do golpe. A essência da família acelera em 25%, uma vez por
   skill. A carta da skill mostra o sigilo da compreensão.
2. **Montar a mistura.** Na aba Alquimia da mochila, arraste ou toque os orbes até os vértices do círculo, na ordem
   núcleo, forma e eco. Ponha as runas e o material nos encaixes. A prévia mostra a magia nova contra as partes.
   Uma habilidade sozinha precisa de pelo menos um material. Com duas ou três, os materiais são opcionais.
   Há três encaixes de materiais, incluindo os que já estão nas fusões usadas como ingredientes.
3. **Transmutar.** A bancada mostra a chance de sucesso. A base é a média da compreensão das habilidades selecionadas.
   A Inteligência cobre uma fração do que falta, igual a `INT / (50 + INT)`. Com média de 100%, o sucesso é garantido.
   No sucesso, a mistura gasta as runas e os materiais adicionados. As habilidades de origem permanecem equipadas
   com os mesmos ranks, caminhos, raridades e compreensão. A nova magia inicia o estudo no rank médio das habilidades
   selecionadas, arredondado para baixo. Os ranks herdados não custam outros pontos ao entrar no grupo.
   Na falha, os materiais ficam na mochila e as runas são gastas. As habilidades da tentativa ficam feridas e saem da
   barra. Elas mantêm rank, caminhos e raridade. A recuperação exige dois ciclos completos do Mundo com o próprio
   personagem online (80 minutos na configuração atual). O tempo para durante uma desconexão, inclusive na reserva
   de reconexão. Depois é possível equipá-las de novo com compreensão zero, sem livro, ponto ou novo estudo.

4. **Equipar.** Depois do estudo, as teclas 3 a 6 ficam disponíveis no caderno de fórmulas e na aba Habilidades.

Ficam de fora das fórmulas as skills de classe, as ultimates, o ataque básico, as passivas e as internas.

### Mana, compreensão e variedade

Cada ponto efetivo de Sabedoria vale 10 de mana. A regeneração base é de 5 por segundo.
Nos modos com recuperação ao caminhar, cada célula percorrida sem perseguição dá mais 5 de mana.
O jogo aplica os percentuais antes de arredondar. Por exemplo, 65% de 120 são 78.

O custo de lançamento de uma habilidade geral ou fusão começa 20% acima do normal. O acréscimo cai linearmente até
zero com a compreensão. As duas habilidades de classe participam da variedade sem esse acréscimo. A cobrança
arredonda para cima uma única vez e guarda o excedente para o próximo uso daquela habilidade. Habilidades gratuitas
continuam gratuitas e as pagas têm piso de 10 para descontos de variedade, limitado ao custo base.
A compreensão também afeta os pulsos de feixes e rajadas. Só o lançamento inicial aproveita e concede descontos de variedade.

Enquanto uma habilidade da barra estiver pronta, cada outra habilidade diferente escolhida nos últimos 12 segundos
reduz em 10% o custo restante. A repetição renova apenas a presença daquela escolha na janela. Depois de 8 segundos
com duas outras escolhas distintas na janela, a economia mínima é de 10 de mana, respeitando o piso. Ao lançar, a
janela dessa habilidade é consumida. Se houve economia efetiva, por 30 segundos ela pode ser lançada normalmente,
mas não volta a acumular descontos. O ataque básico, a ultimate e os disparos automáticos não concedem descontos.

## O id é a receita

```
f__<núcleo>[__<forma>][__<eco>][__rr_<el>_<el>][__mm_<material>]…[__g2 ou __g1]
```

- `combat/fusao/receita.ts` lê e escreve o id. As runas e os materiais vão em ordem alfabética. Cada material
  acrescenta um segmento `__mm_`, inclusive se repetido. Receitas anteriores continuam válidas.
- A fusão de fusão é achatada: `f__a__b` + `c` vira `f__a__b__c`. Passou de 3 partes, a mistura não fecha. As runas e o
  material de uma fusão que entra de novo continuam nela.
- `definicaoDe` resolve os ids `f__` por `definicaoDaFusao` (`combat/fusao/fundir.ts`), com memória por catálogo. A
  ficha só guarda o id.

## O encontro das skills

A fusão não soma duas skills (D-214, 06/12/2026). Uma delas **conduz**: dá o quadro da animação e do comportamento.
A outra **doa** só o que cabe nesse quadro, em até duas partes: o que veste o **corpo**, o que fica no **caminho**, o
que acontece na **chegada**, o que pega no **alvo** e o que **retorna** a quem lançou.

- Os 27 núcleos se distribuem por oito famílias, cada uma com um peso: passo 8, espírito 6, terreno 5, selo 4, fio 3,
  dardo 2, guarda 1, onda 0. Conduz a de maior peso; com o mesmo peso, a primeira da receita. A ordem não muda a doação.
- O quadro de cada família diz onde cabe a doação e em que ordem (o passo recebe corpo, chegada, caminho...).
- Cada núcleo diz o que oferece em cada lugar (o clarão oferece a luz ao corpo e o clarão à chegada; o dreno, a fome
  de alma ao corpo e a vida ao retorno). As skills sem núcleo doam como o núcleo típico da família delas.

Clarão + Investida: a Investida conduz e o Clarão doa a luz do corpo e o clarão da chegada, a **Passagem do
Alvorecer**. O dano ocorre no pouso real, inclusive se um obstáculo encurtar a corrida. Uma explosão de fogo no lugar
do Clarão doa o mesmo em brasa: a **Passagem da Brasa**. O nome é o do quadro de quem conduz com o epíteto da matéria
de quem doa; quando a doação veste o corpo, o elemento da fusão é o do doador (o Dardo da Geada é gelo).

O terceiro ingrediente continua como eco do mesmo fenômeno. Os 6 encontros autorais (como a **Lâmina Votiva**) e as
assinaturas de três ingredientes têm desenho completo. A fusão não tem círculo de conjuração, espetáculo mínimo nem
tempo sem dano: isso é das ultimates. Código em `combat/fusao/doacoes.ts` e `render/vfx/doacoes-na-tela.ts`; os quadros
e as ofertas estão no capítulo XI do Grimório.

## O orçamento

Os números estão em `balance.json → alquimia`.

| Mistura | Orçamento | Custo | Recarga | Runas |
|---|---|---|---|---|
| Par | 112% em 2 funções | 1,1× o maior | 1× a maior | 1 |
| Par harmônico | 127% (+15% de ressonância) | 1,1× | 1× | 1 |
| Trio | 130% em 3 funções, grau S | 1,35× | 1,25× | 2 |

- A ressonância só vale quando todos os pares de elementos da mistura são harmônicos (`alquimia.json → pares`).
- Cada par instável soma custo (+20% no par, +10% por par no trio) e +15% de recarga.
- O dano soma a fatia de cada parte que fere: dois golpes num par dão 112%, e um golpe e um controle dão 56% de dano
  mais o controle.
- A reação define o controle. A matéria dos ingredientes e das runas acrescenta os estados elementais.
- Os elementos além do principal entram como a camada do estado deles, na fatia.

Resultado: um par harmônico bem montado compete com um trio. O trio cobre mais situações, mas cada função sai mais fraca
e mais cara. A skill pura continua a mais eficiente por mana e a única que evolui por caminhos.

## Assinaturas

São 15 misturas com nome e efeito próprios (`alquimia.json → assinaturas`), definidas pelos núcleos das partes em
qualquer ordem. Ceifa das almas e Sino dos mortos distinguem qual dos dois núcleos veio primeiro. Cada assinatura soma poder (`danoPct`), saltos ou uma forma. Quando alguém acerta uma assinatura, o diário a
anota, e o caderno de fórmulas mostra as achadas e deixa as outras em branco.

## Runas

- **Runas elementais (item).** São nove, `runa_<elemento>`, e caem das criaturas do elemento:
  `dropRuna.chancePct` (4%) nas comuns e `chefePct` (60%) nos chefes.
  - A runa de um elemento já presente amplifica o estado dele em 25%.
  - A de um elemento novo acrescenta a camada dele a 50%. É o único jeito de uma magia ter 4 elementos.
- **Runa curinga.** É a antiga runa de fusão: vale o elemento do núcleo.
- **Runas de classe.** Ficam nas skills de classe e na ultimate, que levam a pedra que o vínculo libera. Arraste a pedra
  acesa até o encaixe da carta, ou toque nela. Não se gastam (D-151).

## Materiais na magia

A magia leva até três materiais, inclusive da mesma pilha. O efeito de cada um vem de `alquimia.json → materiais`.
Os materiais podem mudar
- dano, custo, recarga, duração, custo de vida, perfurar ou saltar;
- estados extras (o mesmo estado reforça o que a magia já tem);
- a forma (por exemplo, o fragmento de portal faz a magia sair de dois círculos atrás de quem lança).

A recarga é multiplicada pelos fatores dos materiais antes de arredondar, uma vez, para milissegundos.
Por exemplo, três Filactérios rachados levam a Bola de fogo de 4 s a 3 s, 2,25 s e finalmente 1,688 s.
O piso continua em 0,5 s. Os percentuais de dano, custo e duração dos materiais são somados por atributo.
Os bônus de materiais ficam em dourado e o histórico de essências aparece em verde-água.

## Essências nas habilidades

Uma fusão aceita uma essência de qualquer elemento da receita, incluindo as runas elementais.
A ponta física aceita a essência técnica e Trevas aceita a de sombra. A essência substitui um ponto de habilidade.
O primeiro impulso de compreensão da habilidade vale até 25 pontos percentuais, limitado a 100%.
Depois da atualização, cada uso registra o nome, o rank obtido e o ganho de compreensão efetivo.
As fichas antigas só registravam se o impulso já tinha ocorrido. A antiga essência de fusão vira uma
Runa de transmutação por unidade.

## As fusões fixas antigas

As 4 fusões fixas viraram a fusão aberta das mesmas partes (`alquimia.json → legado`). A troca vale no save (migração
31 › 32) e nas fichas que chegam ao servidor.

| Antiga | Nova |
|---|---|
| Flecha arcana | `f__projetil_raio__flecha_perfurante` |
| Lança tempestuosa | `f__lanca_de_gelo__raio_em_cadeia` |
| Ciclone flamejante | `f__redemoinho__lamina_em_brasa` |
| Cadeia sombria | `f__corrente__recuo_psiquico` |

As definições antigas ficam no catálogo, sem o campo `fusao`, porque inimigos e visuais ainda as usam.

## A mescla dos elementos

A fusão guarda todos os elementos dela (`Habilidade.elementosFusao`: os das partes, na ordem da receita, e os das runas
novas; a parte sem elemento conta como Físico).

- **Vínculo.** Cada uso soma o uso de todos esses elementos. Na barra, a tecla se divide entre eles.
- **No combate.** Cada pulso desenha a figura que ocupa no mapa. A matéria e a cor vêm dos elementos da receita. Na travessia, a matéria substitui o corpo durante o movimento.
- **Na galeria.** O catálogo de ligas apresenta as matérias e suas cores.

Algumas ligas mudam com o elemento dominante (o do núcleo):

| Par | Dominante | Liga |
|---|---|---|
| Fogo e terra | fogo | Lava: gotas e bolhas de magma, a poça com veios acesos |
| Fogo e terra | terra | Pedra em brasa: o meteoro que cai e racha o chão |
| Fogo e gelo | fogo | Vapor: a coluna branca e a água que pinga |
| Fogo e gelo | gelo | Cristal ígneo: cristais com brasa presa dentro |
| Trevas e sagrado | sagrado | Eclipse com a coroa aberta em raios |

As outras: plasma (fogo e raio), chama pestilenta (fogo e veneno), chama da mente, fogo negro, fogo solar, metal
fundido, granizo carregado, gelo tóxico, prisma, permafrost, gelo da tumba, diamante, lâmina de gelo, descarga ácida,
sinapse, fulgurito (raio e terra), relâmpago negro, raio divino, aço carregado, alucinógeno, lodo, praga, elixir,
lâmina envenenada, monólito, pesadelo, epifania, telecinese, obsidiana, âmbar, cascalho, lâmina sombria e aço
consagrado. Para ver, toque a fusão na galeria (`?galeria=efeitos`).

## Níveis de raridade

Cada transmutação sai num nível, contado de trás para frente:

| Nível | Chance (Inteligência até 10) | Por ponto acima de 10 | Teto | Dano, cura e estados |
|---|---|---|---|---|
| 3º (comum) | 76% | o resto | — | como sempre |
| 2º | 20% | +0,5% | 42% | +10% |
| 1º | 4% | +0,3% | 22% | +22% |

- O nível fecha o id: `f__explosao_fisico__explosao_raio__g1`. Sem ele, é o 3º.
- O visual é a mesma magia com mais camadas: o 2º lapida o brilho, e o 1º soma a filigrana dourada, a estrela, o glifo
  e as colunas de luz (`render/vfx/manifestacao-raridade.ts`).
- **Tentar de novo.**
  - A primeira criação não exige Runa de transmutação. Para repetir uma fórmula conhecida, a bancada separa
    uma unidade no encaixe próprio, sem ocupar uma runa elemental. Ela se gasta mesmo na falha ou sem melhoria.
    A runa de fusão curinga continua servindo apenas como runa elemental. Quem já tinha habilidades consumidas
    antes desta atualização conserva o direito de reaprendê-las.
  - Cada tentativa anterior da mesma fórmula soma +3% ao 1º nível e +5% ao 2º, até 50% e 60%.
  - Fica o melhor nível. Um resultado igual ou inferior preserva a fusão anterior e dispensa novo estudo.
    Na melhoria, a habilidade assume a raridade nova ao concluir o estudo e conserva a tecla e o progresso.
  - No 1º nível, a fórmula está no teto.
- Números em `balance.json → alquimia.raridade`.

## A forja: engastes e receitas

Os mesmos materiais também vão para armas e equipamento, engastados no ferreiro.

**Engastes.** A peça leva de 1 a 3 materiais:

| Raridade | Engastes | | Nível da peça | Teto |
|---|---|---|---|---|
| Comum, incomum | 1 | | até 19 | 1 |
| Rara, épica | 2 | | 20 a 49 | 2 |
| Lendária, última | 3 | | 50 ou mais | 3 |

Vale o menor dos dois. O id guarda os materiais: `en_escama_ignea.po_de_sonho__fu_fogo_1__espada_curta`. A fusão
elemental fica por dentro, os engastes por fora.

**O material na arma e na peça.** Cada material tem uma leitura para a arma e outra para o equipamento
(`alquimia.json → materiais.<id>.arma` e `.peca`), em ganchos. A escama ígnea, por exemplo: na arma, 20% de chance de
queimar; na peça, resistência de 15% a fogo.

**Conjuntos dentro da peça.**
- **Mesmo elemento**: com 2, os efeitos sobem 25%; com 3, 40%.
- **Mesma dimensão de Filo**: com 2, sobem 15%; com 3, sobem 30% e vem o eco da fenda (às vezes, o estado da dimensão
  em volta de quem é golpeado).
- **Par instável**: a reação do par entra na peça, e os efeitos caem 15%.

**Receitas.** As 15 receitas do Grimório são itens `receita_<id>` que caem das criaturas que as guardam (e dos chefes,
as de grau V). Toda receita parte de uma peça pronta:
- a Lâmina de cinzas pede uma lâmina e uma escama ígnea, e a lâmina sai de fogo com a escama engastada;
- o Arco da tempestade pede um arco épico, um segundo arco, o núcleo trovejante e a runa do raio.

Os moldes ficam em `forja.json → moldes`.

**No ferreiro, sem receita**, também se engasta e se extrai. As duas operações custam ouro pelo nível da peça, e o
material extraído volta 35% das vezes.

## Compreensão das skills sem dano (marco 58)

Só o acerto com dano enchia a compreensão, e as skills sem dano direto nunca chegavam a 100%. Agora cada lançamento de
uma skill sem dano (cura, escudo, campo, muro, armadilha, recuo, postura, invocação, grito) soma o mesmo 2% (1% na
fusão); a recarga já limita o ritmo. As de alvo hostil sem dano (maldição, marca) contam quando o efeito pega no
inimigo, como o acerto. Em `progression/compreensao.ts` (`compreenderPorUso`).

## Elos de forma (marco 58)

O fenômeno interage com os elos pelo controle que aplica, pela trilha que grava e pela entrega conferida pelo material. Os selos de uma infusão de habilidade única seguem sua entrega.

## Onde mexer

| O quê | Onde |
|---|---|
| Pares, formas naturais, assinaturas, nomes, materiais, legado | `src/data/alquimia.json` (lido por `combat/fusao/catalogo.ts`) |
| Orçamento, compreensão, runas, drop | `src/data/balance.json → alquimia` |
| A definição da fusão | `src/combat/fusao/fundir.ts` |
| O comando e as regras de quem pode fundir | `src/progression/alquimia.ts` |
| A compreensão | `src/progression/compreensao.ts` |
| Os níveis de raridade (chance, sorteio, troca da antiga) | `src/progression/fusao-raridade.ts`, `balance.json → alquimia.raridade` |
| O visual dos níveis | `src/render/vfx/manifestacao-raridade.ts` |
| A aba | `src/ui/alquimia/` (bancada, círculo, prévia, caderno, arrastar) |
| Engastes, conjuntos e o id `en_` | `src/progression/engaste.ts`, `balance.json → engaste` |
| As receitas da forja, os comandos e o drop | `src/progression/moldes.ts`, `src/data/forja.json → moldes` |
| A mesa e a cena da forja | `src/ui/forja/` (mesa, cena) |
| Os textos | `src/i18n/pt-BR-alquimia.ts` |
