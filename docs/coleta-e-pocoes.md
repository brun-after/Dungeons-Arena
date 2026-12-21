# Coleta e alquimia

## Como jogar

- No Mundo, golpeie uma rocha ou planta de coleta. Também dá para interagir de perto e esperar 2,5 segundos. Sofrer dano interrompe a interação. Quando a mochila está cheia, procure o material no chão.
- Abra **Mochila → Alquimia**. Em **Magias**, confira a chance antes de transmutar. Em **Poções**, escolha a receita e confira as quantidades disponíveis e exigidas. **Só com ingredientes** oculta o que ainda não dá para preparar. A faixa no topo indica o resultado ou explica a recusa.
- Três ervas curativas produzem uma poção de vida que recupera 40% da vida máxima. O preparo é garantido fora de combate quando há materiais e espaço. Uma receita pode usar várias pilhas e liberar a vaga que o frasco vai ocupar. Uma recusa preserva todos os materiais.
- **P** abre **Alquimia → Poções**. No celular, abra a mochila e toque em **Alquimia → Poções**. O filtro **Na mochila** mostra os frascos disponíveis para uso. Portais continuam disponíveis pelos itens e podem receber uma tecla em Configurações.
- **Beber** afeta o próprio personagem. **Usar no grupo** escolhe os aliados próximos que podem se beneficiar, do mais próximo ao mais distante, até o limite do frasco. Não inclui quem bebe. **Escolher alvo** abre a mira. Clique ou toque em um inimigo visível em até sete células. Use **Esc** ou **Cancelar** para desistir. A seleção por si só não gasta o item.
- O voo dura 30 segundos. Outra dose no ar renova o prazo a partir do uso, sem somar minutos. As sete formas animais mudam a aparência e os bônus temporários. As habilidades e a forma de classe permanecem independentes.

## Onde procurar

O sorteio usa os pesos de [fontes.json](../src/data/fontes.json). O bioma multiplica o peso por 1,65. Dentro de um andar dominado, a afinidade com a dimensão multiplica por 9. Na cota de um chefe, a afinidade com ele multiplica por 15 e prevalece sobre o bônus da dimensão para o mesmo material. Os multiplicadores ajustam os pesos antes de calcular as probabilidades. Outros materiais continuam possíveis.

| Afinidade | Exemplos de materiais | Chefes |
| --- | --- | --- |
| fulguria | Minério de cobre (colinas), Cristal arcano (ruinas) | dragao raio, maquinista voltaico |
| halonia | Âmbar solar (campo), Erva curativa (campo), Minério de prata (neve) | imperatriz das estatuas, hierofante |
| hiemalia | Flor da geada (neve), Cristal de gelo (neve) | dragao gelo |
| ignarea | Orquídea-fênix (deserto), Flor de fogo (deserto), Minério de obsidiana (deserto) | dragao fogo |
| litia | Raiz férrea (floresta), Minério de ferro (colinas), Geodo vivo (colinas) | rei goblin, monarca de geodo |
| oniria | Lunita (ruinas), Folha de névoa (pantano), Erva lunar (floresta) | rei das mascaras |
| putrevia | Musgo fosforescente (pantano), Seiva venenosa (pantano) | bruxa do pantano, dragao veneno, mae colmeia |
| umbralia | Quartzo abissal (ruinas), Resina negra (floresta) | dragao das ruinas, necromante ancestral, o apagador |
| zefiria | Safira dos ventos (colinas), Pluma de vento (colinas) | almirante dos ventos, harpia soberana |

Cada região com pontos de recursos tem até oito fontes extras. Cada andar tem até doze. Um chefe com afinidade pode gerar até quatro em um raio de oito células. O jogo verifica a população a cada cinco segundos. O nó esgotado conta para a cota durante os cinco minutos de recuperação. Quando o chefe morre, as fontes vinculadas somem na próxima verificação após o fim de interações em andamento.

No renascimento, a fonte procura outro ponto livre e acessível na mesma zona. Se a área estiver saturada, permanece na posição anterior. Os pontos regionais preservam os materiais das missões. Os extras sorteiam novamente o conteúdo. Lenha e obstáculos naturais do terreno mantêm as regras próprias. O sorteio usa uma sequência separada do combate.

## Receitas e loot

Cada personagem começa com quatro receitas, inclusive em partidas antigas. São as poções de vida e mana e suas versões maiores. As outras 50 são descobertas em saques. Encontrar um frasco permite usá-lo. Para fabricá-lo, é preciso aprender a receita.

Em **Configuração de loot → Receitas de poções**, pegar e aprender receitas novas vem ativado. O personagem lê uma cópia, mesmo com a mochila cheia, e a descoberta fica na ficha. Cópias já aprendidas ficam no chão por padrão. Ative **Pegar receitas já aprendidas** para guardá-las ou escolha uma cópia na lista de loot próximo. Desmarque **Aprender ao pegar** para guardar a receita e usar **Aprender** em **Mochila → Itens**.

O sorteio adicional de receitas tem chance base de 4% por inimigo e 35% por chefe, ajustada pelo multiplicador de loot do abate. A raridade segue os pesos do jogo e o mínimo de chefe. A receita e o frasco têm a mesma raridade. O sorteio usa uma sequência independente e mantém as chances dos demais itens.

[Poções](../src/data/pocoes.json) define os ingredientes, o alvo, a quantidade de aliados, o alcance e as formas temporárias. [Itens](../src/data/itens.json) define os efeitos, a duração, a descrição e a raridade. As quatro receitas tradicionais se somam a 50 novas. As novas fórmulas usam 2, 3, 5, 7 ou 11 unidades conforme a raridade, de comum a lendária. A dificuldade está no custo e na disponibilidade dos materiais.

Depois da escolha de raridade, quando há poções novas e outros itens na mesma faixa do catálogo fixo, 18% dos sorteios dessa faixa vão para as novas poções. A chance por abate depende também do modo, da região, do inimigo e do sorteio de equipamentos gerados.

A mochila tem 26 espaços, o baú pessoal do acampamento tem 52 e o banco tem 260. O baú compartilhado começa com 52 espaços e ganha mais 26 por barraca. Com duas barracas, são 104 espaços.

O filtro automático padrão guarda uma unidade de cada equipamento e uma pilha por item empilhável, distinguindo referências. O excedente fica disponível para coleta manual. Desmarque o limite de uma pilha para configurar quantidades. Os filtros já salvos continuam valendo.

## Validação

Os testes em [pocoes.test.ts](../tests/unit/pocoes.test.ts) conferem as receitas, a troca de materiais, a escolha de alvos, a renovação em voo, as fontes e o excedente de loot.

## Lojas do Mundo

A cada abertura da cidade, o apotecário mantém quatro poções básicas e sorteia dez poções, oito receitas e seis dos vinte elixires exclusivos. Os elixires não têm receita nem entram no sorteio de itens das dungeons. O ferreiro renova a vitrine e os equipamentos adicionais. O generalista renova os materiais. As mercadorias da cidade não esgotam.

As dungeons renovam na semana comercial do servidor. As bancas ambulantes renovam na troca de vendedor. Uma visita de evento dura o equivalente a um dia ou uma noite. O multiplicador de preço de cada produto fica entre 0,8 e 2 durante a visita. Ambulantes recusam materiais comuns e incomuns. As vendas a eles são finais. A mercadoria pode ser comprada por qualquer visitante por até três minutos ou até a partida.

A quantidade inicial de cada produto fora das cidades é uma fração das contas distintas ativas na semana comercial anterior, arredondada para cima, com mínimo de um exemplar. Comum recebe 70%, incomum 60%, raro 50%, épico 40%, lendário 30% e última 20%. O coordenador mantém as contagens e os saldos em comercio.json no volume de dados. Sem histórico, começa com um exemplar. As revendas temporárias permanecem apenas na sala.

## Elixires do apotecário

| Elixir | Efeito | Ouro base |
| --- | --- | ---: |
| Bosque de Bolso | Plante uma árvore no chão escolhido. Ela dura cinco minutos. | 3200 |
| Coração de Carvalho | Desperte uma árvore. Ela acompanha você e luta até perder toda a vida. | 9200 |
| Teatro de Palha | Transforme os inimigos próximos do alvo em bonecos de treino por 20 s. Conservam a vida e não atacam. | 8500 |
| Alçapão do Acaso | Em 3 s, um portal leva você ou o inimigo escolhido e os vizinhos a outro ponto da região. | 6700 |
| Areia de Ontem | Remova a recarga das suas habilidades e recupere toda a mana. | 8100 |
| Nove Gargantas | Por 18 s, seus ataques básicos alcançam quatro células além do normal e atingem oito alvos extras. | 5400 |
| Aurora Engarrafada | Purifique seu grupo e proteja todos contra dano por 6 s. | 8900 |
| Procissão dos Ausentes | O grupo desaparece por até 12 s e atravessa corpos por 20 s. | 4900 |
| Catedral de Vidro | Envolva o grupo em escudos de 350 pontos por 30 s e intercepte projéteis por 10 s. | 7100 |
| Cauda de Cometa | Corra 120% mais rápido por 25 s e atravesse corpos. Esquiva de 60% durante a corrida. | 4600 |
| Baile dos Traidores | Enfeitice os inimigos ao redor do alvo por 9 s, voltando-os contra os próprios aliados. | 7400 |
| Inverno Imóvel | Congele os inimigos por 8 s e aumente o dano que recebem em 65% por 15 s. | 6900 |
| Eclipse de Veludo | Apague a visão e silencie os inimigos durante 12 s. | 5700 |
| Banquete Astral | Por 30 s, o grupo recupera 30 de vida e 15 de mana por pulso. | 6300 |
| Pomar de Brasas | Enraíze os inimigos por 6 s e incendeie a área atingida por 10 s, causando 28 de dano por pulso. | 6200 |
| Coro dos Gigantes | O grupo causa 75% mais dano durante 20 s. Os ataques básicos atingem mais três alvos. | 7800 |
| Dízimo Rubro | Os inimigos sangram por 15 s. Cada golpe contra eles cura o atacante em 25 pontos. | 5900 |
| Sol na Garganta | Durante 15 s, garanta críticos e atravesse alvos com projéteis. Sua próxima magia recebe 150% de dano extra. | 8300 |
| Silêncio das Coroas | Dissipe até oito bênçãos por inimigo e reduza o dano que causam e a cura recebida em 70% por 18 s. | 6500 |
| Mil Tambores | Por 20 s, reduza a recarga dos ataques básicos do grupo em 65% e acrescente 35 de dano a cada golpe básico. | 6800 |
