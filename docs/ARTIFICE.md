# O Artífice

**Versão:** 1.1 (marco 63, D-239) · **Data:** 24/12/2026

> **Histórico**
> - **1.1 (24/12/2026)**: como medir a classe contra as outras (`&usa=1`, `&aquecer=`); os números estão em BENCHMARKS.md.
> - **1.0 (23/12/2026)**: a classe está no jogo. O documento deixa de ser proposta e vira o guia: onde mora cada regra, como
>   ver a classe sem servidor e o que o simulador mudou. As runas entraram na versão A.
> - **0.5 (23/12/2026)**: quem entra na máquina e quem tem preferência. O Artífice usa R e sempre retoma; o aliado do
>   grupo usa E. A máquina passa a se montar sempre com o Artífice dentro.
> - **0.4 (23/12/2026)**: sai o Trilho e entra o **Braço de Colosso**, com runa e seis encaixes novos. As 21 ultimates
>   viram máquinas de vestir, todas com 12 s: servem ao Artífice, a um aliado ou lutam sozinhas. Quem veste leva 10% do
>   dano e troca os movimentos de classe por três saltos. Aliados também vestem os construtos plantados.
> - **0.3 (23/12/2026)**: as 21 ultimates (Obras-primas), com a regra da classe, o que cada peça dá e o que o nível e o
>   estilo mudam. Todas animadas no protótipo. O Fole + Serra e o Trilho + Lente mudaram em relação aos exemplos da 0.1.
> - **0.2 (23/12/2026)**: runas próprias da tecnomagia, uma por construto, com meia runa de cada peça no encaixe; a cor
>   vem do elemento da skill. O Vórtice Espacial e o Jetpack substituem o deslize e a roda.
> - **0.1 (23/12/2026)**: desenho da classe para revisão. Marco 63.
>   O visual dos construtos e as skills em movimento estão no protótipo: https://claude.ai/artifact/TUaFfXtr2omboJBQxnT2BU
>   (código em `docs/prototipo-artifice/`).

O Artífice lê as máquinas que caem das fendas de Fulgúria. Ele grava runas no metal, e o metal passa a obedecer ao
pensamento. Isso é a tecnomagia. Na luta, ele monta equipamentos na hora, veste, planta no chão e desmonta. O que sobra
de cada um vira munição.

## O que já foi decidido

| Decisão | Escolha |
|---|---|
| Equipamento | O mesmo construto pode ser vestido ou plantado |
| Duas peças | Encaixam ou trabalham lado a lado, conforme a estratégia de quem joga |
| Arma | Núcleo flutuante |
| Runa padrão | Psíquico |
| Símbolo dos construtos | Uma runa nova para cada um, essencial para a tecnomagia; os encaixes combinam as runas |
| Cor da runa | A do elemento da skill |
| Destroços | O construto destruído deixa destroços, e a primeira skill comum os arremessa |
| Braço | No lugar do Trilho: um braço mecânico desproporcional, para bater. As ultimates dele são exoesqueletos |
| Aliados | Podem vestir os construtos e as máquinas das ultimates |
| Dano em quem veste a máquina | 10%; o resto sai da vida dela |
| Movimentos dentro da máquina | Salto à frente, salto para trás e salto parado que empurra |
| Duração das ultimates | Parecida nas 21, todas usáveis como equipamento |
| Máquina vazia | A IA assume: segue o Artífice e ataca |
| Quem entra na máquina vazia | Qualquer um do grupo, sem convite. O Artífice tem preferência e a retoma quando quiser |

Os números vivem em `src/data/balance.json` (`ajustesClasses.tecnoartifice`), `src/data/artifice.json` e `skills.json`; se um
deles mudar, vale o do arquivo.

## Como se joga

Cada tecla de classe comanda um construto. A mesma tecla faz três coisas, conforme onde a peça está:

| Onde está a peça | A tecla faz |
|---|---|
| Nova | Monta no corpo |
| Inativa por até 2 s após esgotar um modo | Retoma no outro modo, sem novo custo de montagem |
| No corpo | Planta na célula mirada, a até 5 células |
| Plantada | Desmonta com um golpe em volta e deixa 5 destroços |

Cada peça tem **25 s no corpo e mais 25 s no chão** antes dos bônus. Só passa o tempo do modo em uso.
Por exemplo, depois de 10 s vestida e 5 s plantada, a peça ainda tem 15 s no corpo e 20 s no chão.
Pisar nela enquanto ainda há tempo de corpo volta a vesti-la. Cada peça de um encaixe mantém seus próprios tempos.

Quando o primeiro tempo acaba, a peça para de atacar e proteger. Você tem **2 s para trocar de modo**.
Se acabou o tempo no corpo, mire para plantar. Se acabou o tempo no chão, toque para vestir.
Sem troca nesse intervalo, a peça vira sucata e a recarga começa. O botão mostra a ação e a contagem regressiva.
Quando os dois tempos acabam ou a peça quebra por dano, a recarga começa imediatamente. Na desmontagem,
a recarga começa quando o golpe sai.

Um aliado do grupo também pode vestir uma peça plantada: encosta e aperta a tecla de interagir (E). O efeito é o de
"vestido", com os golpes dele. A mesma tecla devolve a peça ao chão. O Artífice tem preferência: a tecla da peça a
tira do aliado e a põe de volta no corpo do Artífice, de qualquer distância. Dali, o ciclo segue como na tabela.

A sequência do primeiro minuto de jogo: **1** veste o Canhão, **1** planta, **1** desmonta, **3** arremessa os
destroços no alvo.

### Encostadas encaixam, separadas trabalham sozinhas

Não há botão para encaixar. A posição das peças decide.

| Como o jogador arruma | Resultado | Serve para |
|---|---|---|
| As duas no corpo | Encaixe vestido | Concentrar tudo em si |
| Uma no corpo, outra plantada | Lado a lado | Lutar longe e segurar um ponto |
| As duas plantadas a até 1 célula | Encaixe plantado | Uma posição forte |
| As duas plantadas longe uma da outra | Lado a lado | Cobrir dois lugares |

O encaixe é um equipamento novo, igual em qualquer ordem. Ele soma a integridade das duas peças, mas é um alvo só: se
cair, caem as duas. Cada tecla continua comandando a sua peça, então dá para tirar uma e deixar a outra.

### Integridade

- Cada peça tem integridade igual a 25% da vida máxima do Artífice.
- **Vestida**, recebe 15% do dano no lugar de quem veste, seja ele ou um aliado. A divisão de 10% e 90%
  vale só para as máquinas das ultimates.
- **O tiro que a peça bloqueia sai todo da integridade dela** (`bloqueioPct`). A Barreira segura os primeiros tiros, não
  todos: na primeira medida, o duelo entre dois Artífices não acabava.
- **Plantada**, pode ser atacada. O bônus do Engenheiro de Campo aumenta o tempo no chão. A sintonia de duração
  aumenta os dois tempos. Os bônus são calculados na montagem.
- **O básico conserta.** Cada acerto do Núcleo devolve 3% às peças vestidas e às plantadas a até 6 células.
  A integridade acompanha a peça entre os modos. O conserto não repõe tempo.
- São no máximo dois construtos por Artífice, um por tecla. Eles não andam nem perseguem. Só a
  máquina da ultimate faz isso, e só quando está vazia.

### Destroços

| Como o construto acaba | Destroços |
|---|---:|
| Desmontado pela tecla | 5 |
| Destruído por inimigos | 5 |
| Fim dos dois prazos ou da janela de troca | 3 |
| Encaixe destruído | 10 |

- A skill comum inicial, na tecla 3, é o **Arremesso em Massa** (`telecinese_arremesso`), que já existe. Ela recolhe
  destroços a até 6 células.
- Cinco peças no mesmo alvo dão 120% do dano, o teto atual da skill (60% da primeira e 15% de cada outra). Um construto
  desmontado é um arremesso cheio.
- As outras nove skills de telecinese também funcionam com esses destroços: lança, cerco, chuva, prensa e as demais.
- Os destroços de construto duram 20 s, contra 60 s dos naturais, para não encher o chão nem a rede.
- Eles guardam o elemento do construto: a pilha brilha na cor dele, e o arremesso aplica o estado dele por metade do tempo
  (`destrocos.estadoPct`).

## Os sete construtos

O Canhão e a Barreira são os iniciais. Os outros vêm dos livros da classe.

| Construto | Papel | Vestido | Plantado |
|---|---|---|---|
| ★ **Canhão de Pulso** | dano | O básico vira um tiro pesado de alcance 7 | Atira sozinho no inimigo mais perto |
| ★ **Barreira Dobrável** | defesa | Bloqueia projéteis pela frente | Parede de 3 células; os tiros aliados passam |
| **Bobina de Ruído** | controle | Cada quarto básico interrompe a conjuração | Em 3 células, inimigos atacam 20% mais devagar e os tiros deles perdem metade da velocidade |
| **Fole Vital** | cura | Consertar também cura você | Cura aliados e conserta construtos em 3 células |
| **Braço de Colosso** | impacto | Um punho maior que a cabeça: o básico vira um soco lento e forte de 2 células, e o terceiro bate no chão e fere em volta | Cravado pelo ombro, esmaga quem chega a até 2 células |
| **Serra Orbital** | área | Lâminas giram em volta e ferem quem encosta | A serra vai e volta entre o ponto plantado e você |
| **Lente de Foco** | marca | +2 de alcance; o alvo marcado recebe 12% a mais dos construtos | Tiros e destroços que a atravessam se dividem em três, com 40% da força cada |

A Lente conversa direto com o arremesso: jogar destroços através dela é a jogada avançada da classe. O Braço é o único
construto de contato e dá à classe um jeito de lutar de perto.

## As runas da tecnomagia

Cada construto tem a sua runa. O Núcleo a escreve no ar, e as peças vêm até ela. Sem a runa, são só peças soltas.

| Construto | Runa | O que o desenho mostra (no jogo / a outra versão) |
|---|---|---|
| Canhão | **Disparo** | O canhão visto de cima / o clarão na boca do cano |
| Barreira | **Guarda** | Um escudo / as placas do muro |
| Bobina | **Ruído** | O fio enrolado / as ondas |
| Fole | **Sopro** | Um pulmão / o ar que se enrola |
| Braço | **Impacto** | O braço dobrado com o punho / o punho que racha o chão |
| Serra | **Corte** | O disco dentado / quatro lâminas que giram |
| Lente | **Foco** | O raio que se divide na lente / a lupa |

- **A marca da família é a porca sextavada no centro**, como o losango nas classes e a fenda nas dimensões.
- **No encaixe, cada peça entra com metade da sua runa**, e as duas se prendem na mesma porca. Sete desenhos dão os 21
  símbolos, e a ordem das peças não muda o resultado.
- **A cor é a do elemento da skill.** No encaixe, cada metade guarda a cor da sua peça. Sem runa trocada, é psíquico.
- **A runa mostra a integridade.** Ela apaga de cima para baixo. Quando se parte, as peças caem e viram destroços.
- A runa fica gravada nas placas e acesa no ar, sobre o construto. Na Lente, ela fica dentro do vidro.

O jogo usa a primeira versão de cada uma (A). As duas continuam no protótipo; trocar é mudar os traços em
`src/render/runas-tecnomagia.ts` e rodar `npm run fonte`.

## Os 21 encaixes

Cada encaixe tem um golpe só. Vestido, ele sai com o básico; plantado, sai sozinho no ritmo dele. Assim são 21 golpes, e
não 42.

| Par | Encaixe | O que faz |
|---|---|---|
| Canhão + Barreira | **Bastião de Cerco** | Cada tiro bloqueado carrega o próximo disparo, até +60% |
| Canhão + Bobina | **Canhão de Ruído** | O tiro interrompe e deixa 2 s de ruído no chão |
| Canhão + Fole | **Canhão de Solda** | Fere inimigos; em aliados e construtos, cura e conserta |
| Canhão + Braço | **Bate-Estaca** | O cano dispara o próprio punho no contato, e o golpe atravessa mais 3 células atrás do alvo |
| Canhão + Serra | **Lança-Serras** | A serra ricocheteia entre três inimigos |
| Canhão + Lente | **Canhão de Feixe** | Um feixe contínuo que cresce enquanto fica no mesmo alvo |
| Barreira + Bobina | **Domo de Ruído** | O tiro inimigo que entra para no ar e cai como destroço, até 6 |
| Barreira + Fole | **Abrigo** | Aliados dentro ganham um escudo que se refaz |
| Barreira + Braço | **Aríete** | O punho leva a barreira na frente, corre e empurra 3 células |
| Barreira + Serra | **Muro Dentado** | Quem encosta sangra e é repelido |
| Barreira + Lente | **Espelho Tático** | Devolve o tiro bloqueado dividido em três |
| Bobina + Fole | **Estabilizador** | Tira um estado ruim dos aliados a cada 3 s |
| Bobina + Braço | **Martelo de Ruído** | A pancada no chão interrompe quem está em volta |
| Bobina + Serra | **Serra Estática** | Cada corte atrasa o próximo ataque da vítima |
| Bobina + Lente | **Farol de Ruído** | Um cone que gira e confunde o primeiro que toca em cada volta |
| Fole + Braço | **Punho a Vapor** | Cada soco enche o fole; o terceiro solta vapor que cura |
| Fole + Serra | **Reciclador** | Tritura destroços próximos em cura e conserto |
| Fole + Lente | **Lente Vital** | Cura um aliado só, em dobro abaixo de 30% de vida |
| Braço + Serra | **Garra Dentada** | Agarra um inimigo e o segura contra a serra |
| Braço + Lente | **Punho Longo** | O soco sai do outro lado da lente, maior e mais longe |
| Serra + Lente | **Caleidoscópio** | Três serras menores em anéis diferentes |

O Reciclador disputa os destroços com o Arremesso em Massa. É de propósito: sobreviver ou ferir.

## O Núcleo flutuante

É a família de arma nova, `nucleo`: uma esfera de engrenagens que orbita o Artífice. O básico, **Pulso do Núcleo**, é o
golpe da esfera, que vai até o alvo a 5 células e volta. Quando ele monta uma peça, o Núcleo se abre e vira o centro dela.

- A passiva da família é o conserto pelo básico.
- Na mão secundária, um segundo Núcleo menor orbita no sentido contrário.
- Emprestado a outra classe: o abatido tem chance de deixar destroços.
- Nove desenhos, como nas garras do Druida: cobre, ferro-velho, giroscópio, astrolábio, bobinado, quartzo, geodo,
  relicário e um de Fulgúria.

A armadura ganha o propósito **Engrenagem**: casaco longo com costelas de latão, gola alta, visor de uma lente e botas com
pistões.

## Os movimentos

Seguem o padrão das outras classes: uma fuga curta, uma viagem longa e um movimento tático. Dentro da máquina da
ultimate, eles dão lugar aos três saltos, descritos em "As ultimates".

| Tecla | Movimento | Papel | O que faz | Alcance e recarga |
|---|---|---|---|---|
| Shift | **Vórtice Espacial** | fuga | Em 1,5 s o corpo se recolhe na espiral de partida e se recompõe no destino. Não recolhe peças pelo caminho | 10 células no nível 1, 13 no 50 e 15 no 100, 5 s |
| V | **Jetpack** | viagem | Os propulsores das pernas ligam em voo baixo. V de novo pousa em chão livre | 5 s de voo, 6 s de recarga |
| Shift | **Subir ou descer** | altitude | Durante o voo, alterna entre baixo (+85% de velocidade) e alto (+60%). No alto passa sobre peças, telhados e muros das vilas abertas | Sem custo, mantém o prazo do voo |
| X | **Remanejar** | tática | Os construtos plantados voam até a mira. Se chegam juntos, as runas se fecham e eles encaixam | 8 células, 10 s |

- Nenhum causa dano direto. Lutar e usar Remanejar preservam o voo e a velocidade. Em voo baixo, pisar na peça volta a vesti-la.
- O botão do Vórtice Espacial vira Subir ou Descer durante o voo. O atalho configurado acompanha o botão.
- A KingMachina abre aletas nas pernas e projeta plasma rosa. Seu braço metálico conduz o vórtice.
- O Vórtice ganha a segunda carga no nível 30 e a terceira no 90. No 30, o Remanejar também devolve 10% da integridade.
- **Por que saiu o Salto de Sucata:** ele gastava os destroços que o Arremesso em Massa usa, e a classe ficava sem viagem
  longa, que todas as outras têm.

## Os cinco estilos

| Estilo | Atributos | Aponta para |
|---|---|---|
| **Canhoneiro** | Inteligência e Destreza | O dano dos construtos |
| **Blindado** | Constituição e Vontade | As peças vestidas, que seguram mais dano |
| **Engenheiro de Campo** | Sabedoria e Inteligência | As peças plantadas, que duram e alcançam mais |
| **Mecânico** | Carisma e Sabedoria | O conserto que também cuida dos aliados |
| **Sucateiro** | Destreza e Vontade | Mais destroços e arremesso mais forte |

## As ultimates

Uma por par de construtos, como manda o D-214: são 21, chamadas **Obras-primas**. Todas são máquinas de vestir. As seis
do Braço são exoesqueletos; as outras 15 têm formas próprias. Todas estão animadas no protótipo, nos três modos.

### As regras da classe

- **As duas peças viram uma máquina.** Guardadas, em campo ou quebradas, elas voam para o círculo de conjuração. Ela se
  monta sempre em volta do Artífice: para deixá-la vazia ou para um aliado, ele sai.
- **Todas duram 12 s**, o mesmo tempo da Forma Primordial do Druida. O que muda entre elas é a vida.
- **Quem veste leva 10% do dano.** Os outros 90% saem da vida da máquina. Vazia, ela leva todo o dano. Se a vida acaba
  antes do tempo, ela desaba. Acertar o básico conserta um pouco.
- **Um aliado também veste.** Ele encosta na máquina vazia, aperta a tecla de interagir e entra. O lugar é um só, e o
  tempo não para nem recomeça nas trocas.
- **Vazia, ela luta sozinha.** O Núcleo assume o lugar do piloto. Ela segue o Artífice, escolhe os alvos e bate com 70%
  da força. Cada obra diz o que a máquina procura fazer.
- **As duas teclas do par viram os dois golpes dela**, com 4 s de recarga cada. O básico vira o da máquina. As skills
  comuns de quem veste continuam. O dano usa a ficha do Artífice, então serve para um aliado de qualquer classe.
- **No fim, ela desaba.** Ficam 10 destroços no chão, 5 de cada elemento, e as duas peças do Artífice voltam inteiras, sem
  recarga.
- **Uma peça conduz e a outra doa.** Nenhuma máquina é a soma dos dois golpes das peças.
- **O tempo da conjuração.** O círculo leva 1,1 s, com 1 s sem levar dano (`balance.ultimate.imuneMs`).
- **Como a carga enche.** Além do comum, um arremesso cheio (5 destroços no mesmo alvo) dá 8 de carga, o mesmo valor da
  mira firme do Arqueiro.

**Exceção à regra de invocação.** Até aqui, só o Necromante e o Druida tinham quem lutasse por eles. A máquina vazia abre
uma exceção, decidida em 23/12/2026: é uma só, tem prazo e é equipamento que alguém pode vestir a qualquer momento.

### Quem entra e quem tem preferência

A máquina é sempre do Artífice. O aliado a usa enquanto ele deixar.

| Quem | Tecla | Situação | O que acontece |
|---|---|---|---|
| Artífice | R (ultimate) | Medidor cheio | A máquina se monta com ele dentro |
| Artífice | R | Dentro dela | Ele sai, e ela passa a lutar sozinha |
| Artífice | R | Fora dela, vazia ou com um aliado | Ele a chama de volta, de qualquer distância |
| Aliado do grupo | E (interagir) | Perto dela, vazia | Entra na hora, sem convite |
| Aliado do grupo | E | Perto dela, com o Artífice dentro | Faz um pedido, que o Artífice aceita com E |
| Aliado do grupo | E | Dentro dela | Sai |

- **O R do Artífice sempre vence.** Se há um aliado dentro, ele recebe um aviso de 0,5 s e desce ao lado da máquina. Não
  há como recusar.
- **A volta é reservada.** Chamada de longe, a máquina vem aos saltos, e ninguém mais entra até ela chegar. O Artífice
  entra assim que ela encosta nele. Se ele apertar R de novo no caminho, desiste, e ela volta a ficar livre.
- **Empate é do Artífice.** Se os dois pedem no mesmo tick, a vaga é dele. Entre dois aliados, entra o mais perto.
- **Uma máquina por Artífice.** Enquanto ela existe, o R só entra, sai ou chama. O medidor pode encher nesse tempo, mas a
  próxima ultimate só sai depois que ela desaba.
- **O R do aliado continua sendo a ultimate dele.** Usá-la o tira da máquina antes.
- **Se o Artífice é derrotado**, a máquina continua até o fim, com quem estiver dentro ou sozinha. Se ele sai do jogo, ela
  desaba.
- **Só o grupo entra.** Ser aliado no Mundo não basta: é preciso estar no grupo do Artífice. Na campanha em grupo, isso
  vale para todos da sala; na Arena, para a equipe.

O pedido com E e o aceite com E são os da montaria do Druida (`combat/druida/montaria.ts`), com o mesmo prazo.

### Os três saltos

Valem para as 21 e entram no lugar dos movimentos de classe de quem veste, seja o Artífice ou um aliado. Vazia, a
máquina também os usa.

| Tecla | Salto | O que faz | Recarga |
|---|---|---|---:|
| Shift | **Salto à frente** | 5 células, por cima de inimigos e obstáculos baixos | 4 s |
| V | **Salto para trás** | 4 células, sem deixar de olhar para a mira | 4 s |
| X | **Salto parado** | Sobe, cai no mesmo lugar e empurra 3 células quem está a até 2 | 6 s |

### A vida da máquina

| Vida | Quanto | Quais |
|---|---:|---|
| **Leve** | 50% | Risco do Céu, Mil Reflexos, Lanterna Mágica, Vidro Soprado, Miragem de Ferro, Rosácea |
| **Média** | 70% | Grande Silêncio, Punho de Cerco, Cerco Dentado, Flor de Ferro, Grande Órgão, Mãos de Trovão, Meia-Noite, Coração de Caldeira, Dente de Colosso |
| **Pesada** | 100% | Fortaleza Andante, Fornalha-Mãe, Cofre Selado, Pulmão de Ferro, Muralha Viva, Desmanche |

A conta é sobre a vida máxima do Artífice, mesmo com um aliado dentro.

### O que o nível muda

| Nível | Efeito | No círculo |
|---|---|---|
| 15 | Mais 1 célula de alcance nos dois golpes | Um segundo anel |
| 35 | 15% a mais de dano, cura e vida da máquina | Um hexagrama no centro |
| 60 | Os três saltos recarregam em metade do tempo | Seis pilares de luz na borda |
| 85 | Ao desabar, ela repete o último golpe usado | Um segundo círculo |

### O que o estilo muda

Vale para as 21. Cada obra tem ainda uma mudança escrita só para o estilo que mais combina com ela.

| Estilo | Em qualquer obra |
|---|---|
| **Canhoneiro** | Mais 20% de dano, e os golpes atravessam armadura |
| **Blindado** | A máquina tem 50% a mais de vida |
| **Engenheiro de Campo** | Dura 3 s a mais, e vazia bate com 85% da força |
| **Mecânico** | Os dois golpes também curam ou protegem o grupo |
| **Sucateiro** | A queda fere em volta, e os destroços ricocheteiam |

Os números abaixo são de rank 1.

### Fortaleza Andante (Canhão + Barreira)

Oito muralhas armadas que andam em volta de quem veste. As muralhas sobem em roda, cada uma com um canhão. Quem está
no meio anda a pé, e elas vão junto.

- **Tecla do Canhão:** As oito atiram em volta por 1,5 s. 1d6 por tiro, até 3 no mesmo alvo.
- **Tecla da Barreira:** As oito voam 3 células para fora, causam 2d6, empurram 2 células e voltam.
- **Básico:** A muralha virada para a mira dá um tiro de 1d6. Os tiros inimigos param nas placas.
- **Vazia:** Fecha a roda em torre, com o Núcleo no meio, e fica entre o Artífice e os inimigos.
- **Vida pesada:** 100% da vida máxima do Artífice.
- **No Blindado:** Quem encosta por fora também fica coberto.

### Grande Silêncio (Canhão + Bobina)

Um morteiro de três pernas, com quem veste preso embaixo. Ele dispara uma cápsula que cala a área. Os tiros param no
ar e caem. Depois ele devolve todo o som de uma vez.

- **Tecla do Canhão:** A cápsula abre um domo de raio 2 por 2 s. Lá dentro ninguém conjura e os tiros caem.
- **Tecla da Bobina:** Devolve o som num cone de 5 células: 3d6 e atordoa por 0,8 s. Com o domo aberto, causa 5d6.
- **Básico:** Um tiro em arco de 1d6, que passa por cima de obstáculos.
- **Vazia:** Mira o domo em quem está conjurando.
- **Vida média:** 70% da vida máxima do Artífice.
- **No Sucateiro:** Cada tiro que cai no domo vira um destroço, até 4.

### Fornalha-Mãe (Canhão + Fole)

Uma fornalha de quatro patas. Quem veste vai montado. Ela puxa todos para perto da boca e sopra o fogo num cone. Quem
anda atrás dela se aquece e se cura.

- **Tecla do Canhão:** Sopra um cone de 5 células: 4d6 e empurra 1 célula.
- **Tecla do Fole:** Puxa em 2 células quem está à frente e deixa a próxima soprada 50% mais forte.
- **Básico:** Cospe uma brasa de 1d6. Aliados a até 2 células atrás dela recuperam 3 por segundo.
- **Vazia:** Puxa quando há três inimigos à frente e sopra logo em seguida.
- **Vida pesada:** 100% da vida máxima do Artífice.
- **No Mecânico:** O calor cura o dobro e também conserta construtos.

### Punho de Cerco (Canhão + Braço)

**Exoesqueleto.** Dois canhões nos ombros e um punho que sai voando. Os canhões dos ombros abrem caminho enquanto ele
anda. O punho é disparado, leva quem estiver na frente, explode e volta para o pulso.

- **Tecla do Canhão:** Os dois canhões dão quatro tiros de 1d6, com alcance de 7 células.
- **Tecla do Braço:** O punho voa 6 células, arrasta quem pega e explode: 4d6 em raio 2.
- **Básico:** Um soco de 2d6 que alcança 2 células.
- **Vazia:** Atira de longe e entra no soco quando o Artífice ataca o mesmo alvo.
- **Vida média:** 70% da vida máxima do Artífice.
- **No Canhoneiro:** O punho atravessa escudos e a explosão causa 20% a mais.

### Cerco Dentado (Canhão + Serra)

Uma aranha de seis pernas que rolam sobre serras. As seis serras saltam das pernas, cravam em volta do alvo e fecham o
cerco. Depois voltam, e a aranha gira no meio dos inimigos.

- **Tecla do Canhão:** Lança as seis serras em volta da mira, a até 7 células. Elas rodam, fecham e se chocam: 4d6.
- **Tecla da Serra:** Gira por 1 s e corta tudo a até 2 células: 3d6.
- **Básico:** Atropela quem está na frente: 1d6. Ela anda 20% mais rápido.
- **Vazia:** Cerca o maior grupo e gira quando fica rodeada.
- **Vida média:** 70% da vida máxima do Artífice.
- **No Sucateiro:** Quem morre no cerco deixa 3 destroços.

### Risco do Céu (Canhão + Lente)

Uma lupa enorme que flutua sobre a cabeça de quem veste. O canhão das costas atira na lupa, e ela vira um feixe que
segue a mira e risca o chão. Depois a lupa desce para a frente e o risco explode.

- **Tecla do Canhão:** O feixe segue a mira por 2,5 s e deixa um risco de até 8 células: 3d6 em quem ele toca.
- **Tecla da Lente:** A lupa desce e o risco inteiro explode: 3d6.
- **Básico:** Um raio fino de 1d6, com alcance de 8 células.
- **Vazia:** Risca o chão por baixo do maior grupo e explode em seguida.
- **Vida leve:** 50% da vida máxima do Artífice.
- **No Engenheiro de Campo:** O risco fica mais 2 s no chão e queima quem pisar.

### Cofre Selado (Barreira + Bobina)

Um cofre de pernas curtas. As paredes são a armadura. As quatro paredes voam até os inimigos e se fecham em volta
deles. O cofre treme com o ruído lá dentro, abre, e as paredes voltam.

- **Tecla da Barreira:** As paredes voam até 6 células e prendem quem estiver em 3 por 3 células, por 2 s.
- **Tecla da Bobina:** O ruído bate no cofre fechado: 4d6 e atordoa por 1 s ao abrir. Sem cofre, 2d6 em volta.
- **Básico:** Uma placa bate à frente: 1d6. Com as paredes em casa, os tiros de trás e do lado param nelas.
- **Vazia:** Prende o inimigo que está mais perto do Artífice.
- **Vida pesada:** 100% da vida máxima do Artífice.
- **No Blindado:** O cofre fica fechado mais 0,5 s, e quem sai fica lento por 3 s.

### Pulmão de Ferro (Barreira + Fole)

Uma caixa de costelas que anda e cabe o grupo dentro. As costelas andam na ponta dos pés, com uma pele de luz entre
elas. A cada fôlego, quem está dentro se cura e quem está fora é empurrado.

- **Tecla da Barreira:** Fecha as costelas por 1,5 s: nada entra, nem golpe nem tiro.
- **Tecla do Fole:** Três fôlegos: cada um cura 6 de quem está dentro e empurra 1 célula quem está fora.
- **Básico:** Um sopro à frente: 1d6. Os tiros param na pele de luz.
- **Vazia:** Anda por cima do Artífice e respira quando alguém perde vida.
- **Vida pesada:** 100% da vida máxima do Artífice.
- **No Mecânico:** Cada fôlego também tira um estado ruim de um aliado.

### Muralha Viva (Barreira + Braço)

**Exoesqueleto.** O exoesqueleto mais pesado: um escudo de torre numa mão e o punho na outra. Ele avança com o escudo
na frente e nenhum tiro passa. Bate com o escudo e abre espaço. Então soca o chão, e uma muralha sobe diante do grupo.

- **Tecla da Barreira:** Avança 3 células com o escudo e empurra todos: 2d6.
- **Tecla do Braço:** O punho bate no chão, causa 2d6 e ergue uma muralha de 3 células por 4 s.
- **Básico:** Um soco de 1d6 que empurra 1 célula. Tiros pela frente não passam.
- **Vazia:** Fica entre o Artífice e o inimigo mais perto.
- **Vida pesada:** 100% da vida máxima do Artífice.
- **No Blindado:** A muralha fica mais 2 s e devolve 20% do dano que recebe.

### Flor de Ferro (Barreira + Serra)

Uma saia de oito pétalas dentadas. Quem veste é o miolo. As pétalas fecham em botão e giram por entre os inimigos.
Quando abrem, viram uma serra larga que joga todos longe. No salto, são uma hélice.

- **Tecla da Barreira:** Fecha em botão por 1,6 s: quem está dentro não leva dano, e a flor atravessa o grupo com 2d6.
- **Tecla da Serra:** Abre de uma vez e corta tudo a até 2 células: 3d6 e empurra 2 células.
- **Básico:** Uma pétala bate à frente: 1d6.
- **Vazia:** Fecha em botão e roda de um inimigo a outro, como um pião.
- **Vida média:** 70% da vida máxima do Artífice.
- **No Blindado:** Parte do dano que bate no botão volta para quem bateu.

### Mil Reflexos (Barreira + Lente)

Asas feitas de oito espelhos. As asas se soltam e cercam os inimigos. Um tiro só entra na roda e salta de espelho em
espelho, cada vez mais rápido. Depois os espelhos voltam para as costas.

- **Tecla da Barreira:** Os oito espelhos cercam a mira, a até 7 células, por 3 s. Ninguém atravessa.
- **Tecla da Lente:** Um tiro que ricocheteia: 12 saltos na roda, 5d6 no total. Sem a roda, 3 saltos e 2d6.
- **Básico:** Um tiro de 1d6 que salta para mais um inimigo.
- **Vazia:** Plana atrás do Artífice e cerca quem ele ataca.
- **Vida leve:** 50% da vida máxima do Artífice.
- **No Sucateiro:** Um destroço atirado na roda também ricocheteia, até três vezes.

### Grande Órgão (Bobina + Fole)

Um órgão de tubos sobre dois pés de fole. Cada passo enche os foles, e cada golpe é um som. A nota aguda fere, o
acorde grave paralisa e o do meio cura o grupo.

- **Tecla da Bobina:** O acorde grave: 2d6 em 4 células e atordoa por 0,8 s.
- **Tecla do Fole:** O acorde do meio: cura 10 dos aliados a até 4 células.
- **Básico:** Uma nota aguda de 1d6, que deixa o alvo exposto em 10%.
- **Vazia:** Cura quando alguém perde vida; no resto do tempo, toca notas agudas.
- **Vida média:** 70% da vida máxima do Artífice.
- **No Mecânico:** O acorde do meio dá também um escudo de 8 a cada aliado.

### Mãos de Trovão (Bobina + Braço)

**Exoesqueleto.** Duas mãos do mesmo tamanho e duas bobinas nas costas. Cada passo dele faz o chão tremer. Ele bate
palma, e o estrondo cala e joga longe quem está na frente. Depois salta e cai com as duas mãos no chão.

- **Tecla da Bobina:** A palma: um cone de 5 células que causa 2d6, silencia por 1,5 s e empurra 2 células.
- **Tecla do Braço:** As duas mãos no chão: 3d6 em todos a até 3 células e atordoa por 0,8 s.
- **Básico:** Um soco de 1d6. Cada passo deixa os inimigos a até 2 células 20% mais lentos.
- **Vazia:** Bate palma para quem está conjurando.
- **Vida média:** 70% da vida máxima do Artífice.
- **No Engenheiro de Campo:** Os passos alcançam 3 células.

### Meia-Noite (Bobina + Serra)

Um relógio que desliza pelo chão, com ponteiros de serra e um sino. O mostrador entra por baixo dos inimigos e o tempo
deles pesa. O ponteiro corta de hora em hora. Às doze, o sino toca e tudo para.

- **Tecla da Bobina:** O sino toca: 2d6 em 3 células e atordoa por 1 s.
- **Tecla da Serra:** O ponteiro dá a volta das doze horas em 1,7 s: 3d6 em quem ele encontra.
- **Básico:** Os dois ponteiros giram soltos: 1d6 em volta. Quem está no mostrador fica 35% mais lento.
- **Vazia:** Desliza para baixo do maior grupo e fica lá.
- **Vida média:** 70% da vida máxima do Artífice.
- **No Canhoneiro:** Tocar o sino logo depois da volta completa causa o dobro.

### Lanterna Mágica (Bobina + Lente)

Uma cabine de lanterna que flutua e projeta uma mão de luz. A mão agarra os inimigos, ergue todos e sacode. Depois
abre a palma e bate no chão. No salto, é ela que empurra a cabine para cima.

- **Tecla da Bobina:** A mão agarra em raio 1,5, ergue por 1,2 s e solta: 3d6.
- **Tecla da Lente:** A palma aberta esmaga raio 2: 3d6 e deixa lento por 2 s.
- **Básico:** Um peteleco de 1d6, com alcance de 5 células.
- **Vazia:** Agarra quem ataca o Artífice e joga para longe.
- **Vida leve:** 50% da vida máxima do Artífice.
- **No Canhoneiro:** A palma bate duas vezes; a segunda causa 40% do dano.

### Coração de Caldeira (Fole + Braço)

**Exoesqueleto.** Uma caldeira com pernas, que esquenta quanto mais bate. Cada soco que acerta solta um calor que cura
o grupo. Quando a caldeira fica cheia, ele abre a válvula: o vapor cura todos e afasta os inimigos.

- **Tecla do Fole:** Abre a válvula: cura 8 em 3 células e empurra 2. Com a caldeira cheia, cura o dobro.
- **Tecla do Braço:** Oito socos seguidos, cada um mais rápido que o outro. 1d6 cada.
- **Básico:** Um soco de 1d6. Cada acerto cura 2 dele e dos aliados a até 3 células, e enche a caldeira.
- **Vazia:** Bate até encher a caldeira e solta o vapor perto do Artífice.
- **Vida média:** 70% da vida máxima do Artífice.
- **No Mecânico:** O vapor também tira um estado ruim de cada aliado.

### Desmanche (Fole + Serra)

Um rolo compressor com dois rolos dentados e um funil. O funil aspira a sucata do chão e puxa os inimigos. Os rolos
trituram, e tudo sai num jato que cai como chuva. No fim, ele passa por cima.

- **Tecla do Fole:** Aspira em 4 células: puxa 2 células e engole os destroços do chão. Cada um conserta 2% da
  máquina.
- **Tecla da Serra:** Cospe a sucata em chuva, em raio 3: 3d6, e mais 5% por destroço engolido, até 50%.
- **Básico:** Os rolos moem quem está na frente: 2d6. Ele não para quando encosta em alguém.
- **Vazia:** Procura destroços no chão e passa por cima de quem estiver no caminho.
- **Vida pesada:** 100% da vida máxima do Artífice.
- **No Sucateiro:** Quem tiver menos de 15% da vida nos rolos é executado e vira 3 destroços.

### Vidro Soprado (Fole + Lente)

Uma bola de vidro que rola, com quem veste andando dentro. Os tiros param no vidro. Ele sopra bolhas que protegem os
aliados. A casca estilhaça, corta quem está perto e se refaz.

- **Tecla do Fole:** Sopra uma bolha em cada aliado a até 5 células: escudo de 12 por 5 s.
- **Tecla da Lente:** A casca estilhaça: 3d6 em 2 células. Ela se refaz em 1 s.
- **Básico:** Rola por cima de quem está na frente: 1d6. O primeiro tiro a cada segundo não passa do vidro.
- **Vazia:** Rola em volta do Artífice e estilhaça quando fica rodeada.
- **Vida leve:** 50% da vida máxima do Artífice.
- **No Mecânico:** A bolha que chega inteira ao fim vira cura, com metade do que sobrou.

### Dente de Colosso (Braço + Serra)

**Exoesqueleto.** Uma mão que agarra e uma motosserra no lugar da outra. Ele salta e já cai agarrando o inimigo mais
perto. A serra passa por ele, e o que sobra é jogado nos outros. Depois a serra corta tudo em frente.

- **Tecla do Braço:** Agarra um inimigo, passa a serra e o arremessa. 4d6 nele e 2d6 em quem for atingido.
- **Tecla da Serra:** A serra varre meia-volta de 3 células: 3d6 e expõe 15% por 3 s.
- **Básico:** Um corte de 2d6 que faz sangrar.
- **Vazia:** Agarra o inimigo com menos vida.
- **Vida média:** 70% da vida máxima do Artífice.
- **No Sucateiro:** Quem morre na serra vira 3 destroços, já na mão do Artífice.

### Miragem de Ferro (Braço + Lente)

**Exoesqueleto.** Um exoesqueleto alto e fino, com duas cópias feitas de luz. As cópias andam ao lado dele e repetem
cada soco. Os três saltam juntos. No fim as cópias entram na lente, e o último soco sai do outro lado muito maior.

- **Tecla do Braço:** Os três avançam 3 células juntos e batem de baixo para cima: 2d6 e ergue por 0,8 s.
- **Tecla da Lente:** As cópias entram na lente, e o soco sai gigante: 4d6 numa linha de 5 células.
- **Básico:** Um soco de 1d6, e cada cópia repete com 40% da força.
- **Vazia:** Cada cópia escolhe um alvo diferente.
- **Vida leve:** 50% da vida máxima do Artífice.
- **No Engenheiro de Campo:** As cópias podem ir até 3 células para os lados.

### Rosácea (Serra + Lente)

Um vitral com borda de serra, que flutua nas costas. O vitral se desfaz, os cacos cortam o cone à frente e voltam para
o lugar. Depois ele passa para a frente e queima com a luz colorida.

- **Tecla da Serra:** Os cacos vão e voltam num cone de 5 células: 2d6 na ida e 2d6 na volta.
- **Tecla da Lente:** O vitral vai para a frente e queima um cone por 0,8 s: 3d6 e expõe 15%.
- **Básico:** Um caco de 1d6 que volta para o vitral.
- **Vazia:** Plana à frente do Artífice, com o vitral virado para o maior grupo.
- **Vida leve:** 50% da vida máxima do Artífice.
- **No Engenheiro de Campo:** Os cacos param no ar por 1 s antes de voltar e ferem quem anda entre eles.

## O que mudou em volta

- **O estilo do Alquimista.** O estilo que se chamava "Artífice" agora é o **Provedor**, com o mesmo id e os mesmos
  números; a "Manopla do Artífice" é a "Manopla do Provedor". O id técnico da classe nova é `tecnoartifice`.
- **A runa da classe** é a engrenagem aberta em duas, presa por um eixo, com o losango no meio. As sete da tecnomagia são
  dos construtos, não da classe.
- **Vestir o que é de outro.** A peça e a máquina têm dono (o Artífice, de quem vêm os números e os destroços) e portador
  (quem veste, de quem vêm a mira e as teclas). O servidor decide quem entrou.
- **Quem pode vestir** se decide por `relacao()` e, no Mundo, também pelo `grupo` da entidade. Nunca pelo tipo dela.
- **No celular e sem placa de vídeo**, a classe usa o atlas do Alquimista: os modelos dela só existem no 3D em tempo real.
- **Fora desta versão:** fabricar itens para a mochila.

## Onde mora cada regra

| O quê | Onde |
|---|---|
| Peças, encaixes, obras e golpes | `src/data/artifice.json`, gerado por `node tools/artifice/main.mjs .` |
| Números da classe | `src/data/balance.json`, em `ajustesClasses.tecnoartifice` |
| As 21 ultimates | `src/data/ultimates.json`, gerado por `node tools/ultimates/main.mjs .` |
| O ciclo da tecla | `src/combat/artifice/teclas.ts` e `construtos.ts` |
| Encaixe, dono e portador | `src/combat/artifice/estado.ts` |
| O dano que a peça e a máquina seguram | `src/combat/artifice/defesa.ts` |
| Golpes, ruído, cura e feixe | `src/combat/artifice/golpes.ts` e `tick.ts` |
| Máquina: entrar, sair, preferência, saltos | `src/combat/artifice/maquina.ts` |
| Máquina vazia | `src/combat/artifice/ia.ts` |
| Destroços e arremesso | `src/combat/artifice/sucata.ts` |
| Movimentos | `src/combat/movimento-artifice.ts` |
| Técnicas dos estilos | `src/combat/artifice/tecnicas.ts` |
| Modelos 3D | `src/render/cena3d/artifice/` |
| Runas | `src/render/runas-tecnomagia.ts` |
| Barra, avisos e botão da máquina | `src/ui/tecnomagia.ts` |

Construto novo entra em `tools/artifice/`, ganha a runa em `runas-tecnomagia.ts` e o modelo em `cena3d/artifice/`. Nada de
`if` por peça no combate: o que ela faz são os golpes e a passiva do dado.

## Como ver a classe sem servidor

- `?bench=artifice`: a bancada dos modelos, com as sete peças, os encaixes, as 21 máquinas e os Núcleos.
- `?bench=mundo&regiao=vila_do_centro&classe=tecnoartifice&par=canhao,braco`: o ciclo inteiro na cena do jogo, sozinho.
  `&manual=1` deixa as teclas com você.
- `&artifices=6` põe outros seis lutando em volta, cada um com um par; `&quem=mago` troca a classe deles, para comparar.
  `&classe=mago&usa=1` faz outra classe lutar no mesmo compasso, e `&aquecer=8` começa a medir depois do carregamento.
- `npx tsx tools/balanceamento/recorte.ts tecnoartifice`: as metas do simulador só para a classe.
- `node tools/sprites/gerar-miniaturas-nucleos.mjs`: refaz as miniaturas dos Núcleos.
