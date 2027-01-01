# Necromante e Trevas

## Classe

Nova classe selecionável ao criar um personagem, com modelo nativo próprio nas duas vistas. Usa Inteligência, cajado e magia de Trevas. A afinidade concede +10% de dano e −20% de custo às habilidades desse elemento.

## Horda

A passiva funciona mesmo sem habilidades equipadas. O Servo do ossuário acompanha o jogador desde o primeiro instante. Quando cai, sua vaga fica reservada durante os 8 segundos de retorno.

O **Servo do ossuário** pode carregar uma bomba de um Alquimista aliado por até seis segundos. Mire o servo com o frasco ou deixe a carga no chão para ele recolher. Ao usar **Posto dos Mortos**, o Necromante envia primeiro o servo que leva a bomba. O Alquimista pode detoná-la no destino. Se o Necromante usar **Trocar** a tempo, a carga acompanha o servo na troca de posição.

Abates do Necromante ou dos seus mortos a até 6 células podem reanimar a vítima. O dono ganha a experiência do abate uma única vez. Outro Necromante hostil pode roubar um morto ao derrotá-lo. A queda de um aliado próximo pode deixar um eco, uma vez por aliado a cada 30 segundos. O eco usa a aparência do aliado e pode repetir técnicas ofensivas comuns ou de criaturas. O jogador original revive normalmente.

Os **6 lugares** da horda são compartilhados entre servos, reanimados e ecos (eram 10 até a D-247). Cada morto tem uma quantidade de ataques e uma reserva de resistência. Esgotar qualquer uma das reservas o derruba. Curas e mudanças de função preservam o saldo. Mortos da horda não deixam saque nem experiência.

Erguer mortos e as ultimates de invocação preenchem as vagas livres e podem exceder o limite. Só os reforços excedentes recebem prazo. Erguer mortos e Legião Sepulcral têm duração base de 12 segundos. Portão dos Lamentos, Guarda de Ossos, Seara dos Mortos, Cripta e Cemitério Desperto têm 10 segundos. Leituras de estilo podem gerar reforços com prazos próprios. A queda de um membro regular libera uma vaga para outro abate e preserva o prazo de cada reforço. O limite de NPCs da sala continua valendo.

### A horda cresce com o nível

Desde a D-247 (25/12/2026), menos mortos valem mais. Entre os níveis 1 e 20, em linha reta:

| Número | Nível 1 | Nível 20 em diante |
|---|---|---|
| Ataques de cada morto | 12 | 36 |
| Dano do ataque básico (Front) | 75% | 150% |
| Parcela da magia (Caster) | 10% | 20% |
| Vida do Front | igual à do corpo | 6 vezes |
| Vida do Caster | igual à do corpo | 3 vezes |
| Corte no dano direto do Necromante | 75% | nenhum |

Os pares ficam em `necromancia` no arquivo `src/data/balance.json`, e a conta, em `combat/crescimento-necromante.ts`. O
exército dos necromantes inimigos continua nos valores do nível 1. O Necromante também anda 20% mais rápido, é freado 10%
menos ao atacar e recupera o dobro da mana base.

### Atalhos diretos da horda

Abra a **Horda** com **L**. Em **Atalhos diretos da horda**, clique no botão de **Possuir invocação**, **Troca de Corpo** ou **Alternar formação** e pressione uma tecla livre. Por exemplo, use o apóstrofo para alternar a formação e o til para trocar de lugar com uma invocação. **Esc** cancela a edição e **Backspace** remove o atalho.

Os três atalhos começam vazios. O seletor de **Shift** continua disponível, com as mesmas regras de alcance, alvo e recarga. Durante a posse, você pode alternar a formação. Volte ao corpo antes de usar as outras duas ordens.

### Front e Caster

Pressione **L** com os atalhos padrão do Necromante, toque na caveira junto à vida ou use a ficha para abrir a Horda. O Diário continua no menu. Quem chega entra na função que tem menos mortos (no empate, Front), sem sorteio. Trocar a função leva junto a vida dela, na mesma proporção. A escolha individual acompanha o morto entre salas. A dispensa de todas as invocações é uma ação separada.

- **Front** mantém o ataque básico, com os ajustes anteriores da classe e da sintonia Lich.
- **Caster** alterna técnicas ofensivas da espécie. Usa Toque funesto nas recargas ou quando falta uma técnica ofensiva e um disparo original. Cada lançamento consome um ataque. Magias em área atingem até três alvos. O morto preserva o elemento e a geometria do ataque, sem copiar execuções, controles, cura, novas invocações ou sequências de múltiplos golpes.

O nível de referência acompanha o nível atual do Necromante, limitado à faixa da espécie. Um Fagulheiro de nível 30 reanimado por um Necromante de nível 15 usa atributos de nível 15, Golpe furioso e Bola de fogo. Uma espécie com nível mínimo 25 usa sua versão de nível 25 nesse mesmo cenário.

A base do Caster vai de 10% do dano da técnica no nível 1 a 20% no nível 20. Cada ponto útil de Inteligência do dono acima de 10 aumenta essa parcela em 1%, até 50% de bônus. O multiplicador conjunto de Inteligência, domínio e estilo de invocação pode no máximo dobrar o dano do Caster. Em hordas pequenas, o poder do Necromante se divide entre menos mortos. Com dez (`hordaCheia`), esse adicional acaba. Acima disso, a parcela do Caster cai. Os parâmetros ficam em `necromancia.caster` no arquivo `src/data/balance.json`.

## Habilidades

| Habilidade | Função |
|---|---|
| Solo amaldiçoado | Ataque básico (D-126): uma área de Trevas sob o alvo que pulsa 3 vezes. Desde a D-247, a do cajado de ossos começa com 2 células de raio, cresce 1 a cada pulso e segue o alvo por 1,5 s. Anda enquanto conjura, como o básico do Mago, e cura o Necromante com 10% do dano sem nenhum morto, 9% com 1 e 1% a menos por morto além do 1º (D-179). |
| Dardo funesto | Projétil que aplica Definhando: menos dano causado e menos cura recebida. |
| Dízimo vital | Drena até 18 de vida da invocação própria mais próxima, a até 6 células, para curar o dono. Pode consumir o servo. Não atinge jogadores nem invocações alheias; vida cheia ou ausência de invocação recusa antes de gastar mana/recarga. A cura respeita veneno e outras reduções. |
| Garras do ossuário | Dano de Trevas em área e enraizamento, preparando ataques dos mortos e combos. |
| Comando sepulcral | Fortalece as próprias invocações próximas por 6 segundos: +25% de dano e 20% de redução na recarga do básico. |
| Mortalha fúnebre | Aprendível a partir do nível 3: escudo e breve passagem sem colisão. |
| Ceifa de almas | Aprendível a partir do nível 5: cone de Trevas que puxa inimigos. |

As seis habilidades ativas têm livros, ranks, caminhos de evolução e descrições. Os números acima são os valores de base, antes de rank e potência.

## Combos

- **Sepultura aberta:** Dardo funesto → Garras do ossuário no mesmo alvo definhando, +25% de dano nas garras.
- **Tributo da legião:** Comando sepulcral → Dízimo vital, com invocação realmente comandada e vida drenada, concede escudo de 8 por 3 segundos.
- **Crematório:** Garras do ossuário → Bola de fogo no mesmo alvo ainda enraizado, +20% de dano.
- **Absolvição funesta:** Dardo funesto → Lança radiante no mesmo alvo definhando, +15% de dano além das reações elementais.

As janelas entre etapas são de 3 segundos. Os dois primeiros estão disponíveis com o kit inicial, sem exigir outra habilidade. Os efeitos só são confirmados pelo impacto ou pelo dreno efetivo. Cada combo tem composição visual própria.

## Um único elemento Trevas

Trevas substitui a antiga identidade elemental `sombra`, mantendo Marca, Eclipse e as interações anteriores. Acrescenta Putrefação (Trevas sobre veneno), Pira fúnebre (fogo sobre Definhando) e Absolvição (sagrado sobre Definhando).

O elemento participa das etiquetas de afinidade, caminhos, resistências, armas e equipamentos gerados, cores, descrições e reações. Cinco bases recebem afinidade de Trevas: cajado, adaga, tomo, manto e anel. IDs de habilidades, essências e caminhos antigos permanecem estáveis. Um nome de habilidade como Punhal das sombras continua sendo apenas o nome temático da habilidade, cujo elemento é Trevas.

O schema 19 migra referências elementais nos saves atuais e nas fases visitadas. Itens antigos com `sombra` em seu ID continuam resolvendo como o mesmo item, agora de Trevas. A lista histórica dos cinco elementos do gerador de skills por semente permanece estável para não alterar os livros raros já salvos. Trevas tem skills autoradas e livros próprios, como os elementos mais recentes já tinham.

## Validação

Testes de passiva, limite, retorno, XP, morte simultânea, eco/renascimento, dreno real, custo recusado, combos, clone, patches e migração. Navegador em desktop e celular: escolha da classe, conjuração, mortos com modelos originais, consulta dos combos e exportação/reabertura do save. O servidor cooperativo testa o Necromante e a replicação de seu servo para outro cliente.

As 77 metas anteriores do balanceamento continuam passando. Uma sondagem adicional de 120 lutas do Necromante no Normal (8 sementes, goblin/orc/troll em sequência, níveis 1/5/10/20/30) teve 120 vitórias e tempos medianos de 6,1/4,1/4,2/5,6/12,1 segundos. O bot usa a barra e o servo automático; é uma amostra, sem cobrir todas as builds, dificuldades ou PvP.
