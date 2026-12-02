# O que as animações das habilidades mostram

Inventário do agente observador · 2 de dezembro de 2026

As fichas seguem a habilidade do comando de combate ao que o renderizador manda desenhar. O campo **Preparo** traz o tempo de conjuração base em milissegundos e a matéria visível durante esse período. O equipamento, o rank, a runa, o Frenesi e as opções de movimento reduzido podem mudar a apresentação. O agente observador rastreou o código do checkout. A [prancha de oito assinaturas](imagens/auditoria-skills-galeria.png) mostra amostras isoladas da galeria em dois instantes. Os pareceres de direção também distinguem as verificações feitas em combate. Uma revisão por reprodução deve usar o modo de exibição e o equipamento do jogador.

[Classes](#habilidades-atuais-de-classe) · [Comuns](#habilidades-comuns) · [Arsenal](#arsenal-e-ataques-básicos) · [Ultimates](#ultimates-por-par-de-papéis) · [Movimentos](#movimentos-de-classe) · [Compatibilidade e criaturas](#compatibilidade-criaturas-e-ações-internas) · [Procedurais](#habilidades-procedurais-por-semente)

## Como ler o inventário

- Os 31 poderes de classe atuais estão nas primeiras tabelas. As 109 habilidades comuns estão agrupadas nos 27 núcleos. Uma habilidade que era exclusiva e saiu do kit, uma passiva antiga e uma ação que a IA ainda usa aparecem em seus próprios grupos. Uma remissão indica quando o mesmo ID também é usado por criaturas.
- A data identifica o checkout local. Os nomes exibidos aqui vêm dos dados atuais. Para a batalha do personagem, a runa padrão vem primeiro do elemento próprio da skill. Quando falta essa indicação, Guerreiro usa físico, Mago fogo, Arqueiro raio, Aventureiro terra e Necromante trevas. Os IDs retidos por compatibilidade por vezes descrevem uma versão antiga da habilidade.
- O lançamento usa a matéria de conjuração até a liberação. Os contatos emitem o desenho de acerto no alvo. As áreas têm uma chamada separada no lançamento ou na chegada, inclusive no vazio. A fase em si ocorre junto ao lançador. Quando há evento de impacto sobre o próprio corpo, ele pode acrescentar outro gesto. O cancelamento limpa a conjuração e a área pendente. [Fluxo de eventos](../src/render/efeitos-habilidade.ts#L165) · [Despacho de área e corpo](../src/render/efeitos-habilidade.ts#L454)
- O voo é renderizado por projétil da simulação, por desenho temporizado da assinatura, ou pelos dois. Alguns efeitos descritos como flecha ou lança são aplicados como linha ou contato. O alcance de dano e o movimento do personagem são decididos no combate. [Trajetória e marcações](../src/render/entrega-tela.ts#L99) · [Área de combate](../src/combat/impacto-area.ts)
- Nas comuns que compartilham uma assinatura, a matéria pode mudar para o elemento da habilidade. As linhas descrevem a silhueta da assinatura e o gesto do núcleo. O material e a cor podem ser transmutados. O gesto do núcleo some com movimento reduzido. Na qualidade mínima as assinaturas ricas cedem lugar à telegrafia simples. [Transmutação](../src/render/vfx/transmutacao.ts#L44) · [Gesto por núcleo](../src/render/vfx/diretor.ts#L104) · [Reserva do projétil](../src/render/telegrafia.ts#L201)
- Um estado ativo pode acrescentar uma aura periódica. O renderizador de auras escolhe o primeiro estado ativo elegível para cada entidade. A textura de chão puramente decorativa pode desaparecer antes de um efeito de combate terminar. [Auras](../src/render/efeitos-habilidade.ts#L491) · [Marcas de acerto](../src/render/vfx/diretor.ts#L167) · [Campos táticos e colisão](../src/combat/tatica.ts#L72) · [Desenho persistente da muralha e dos campos](../src/render/combos-taticos.ts#L33)
- Formas de estilo, grau da runa, afinidade dominante, impactos críticos e a arma equipada adicionam camadas. Um golpe de classe do Guerreiro pode receber pausa de impacto, e o Frenesi acrescenta brasas. [Compilação das variantes](../src/combat/compilar-habilidade.ts#L240) · [Efeitos de classe](../src/render/efeitos-classe.ts#L61) · [Gestos do equipamento](../src/render/efeitos-arma.ts#L59) · [Runa padrão da habilidade](../src/combat/encaixe-runa.ts#L27)

## Habilidades atuais de classe

As cinco classes começam com dois poderes exclusivos e uma habilidade comum. ★ indica as duas exclusivas iniciais. As demais exclusivas podem vir de livros. No Aventureiro, o falcão movimenta o próprio corpo com um clipe adicional. As variações de lobo e urso mudam a ação e a fera visível. [Classes e habilidades iniciais](../src/data/classes.json) · [Voos próprios do falcão](../src/render/voos-falcao.ts#L18) · [Restrição ao falcão](../src/render/voo-falcao.ts)

### Aventureiro

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| ★ Grito do falcão · `grito_do_falcao` | 200 ms · alvo indicado | Três arcos sonoros saem do companheiro em direção ao primeiro alvo. No acerto, penas. Com lobo e urso muda para área em torno da fera. A assinatura ainda solta penas e arcos na direção do primeiro atingido. O lobo atordoa e o urso afugenta. | [combate.ts](../src/render/vfx/familias/combate.ts#L357) |
| ★ Ataque do companheiro · `mergulho` | 300 ms · alvo indicado | Uma pena grande cai no alvo e dispara uma onda curta. Riscos de vento descem com ela. No acerto, penas e poeira. O falcão real recua, sobe e mergulha. Com lobo ou urso a criatura permanece no chão. A pena continua no impacto. A mordida do lobo pode saltar para outro alvo e a esmagada do urso empurra. | [combate.ts](../src/render/vfx/familias/combate.ts#L322) |
| Ordem: Agarrar · `garras_cegantes` | 300 ms · alvo indicado | Um rasgo de garra cruza o alvo entre sangue e fumaça escura. No acerto, gotas de sangue e fumaça. O falcão entra em zigue-zague e o alvo desliza no puxão. O lobo arrasta mais longe. O urso segura no lugar e mantém o mesmo desenho de garra. | [combate.ts](../src/render/vfx/familias/combate.ts#L367) |
| Armadilha do explorador · `vigia` | 200 ms · anel | A magia descreve uma parábola com sombra. A flecha de reserva avança. Uma onda se abre e a rajada dispersa penas pelas células. No acerto, penas. O falcão circula o dono e a armadilha fica armada na célula. As variantes de lobo e urso mudam o estado aplicado ao pisar. O anel de vigília da assinatura só está na fase em si. | [combate.ts](../src/render/vfx/familias/combate.ts#L373) |
| Carga montada · `rasante` | 400 ms · área telegrafada | Um risco claro corta a linha rente ao chão, arrastando penas, vento e poeira. No acerto, penas e riscos de vento. O falcão cruza baixo e ultrapassa o alvo. O lobo aumenta o alcance. No urso a carga demora mais e os corpos atingidos deslizam no empurrão. | [combate.ts](../src/render/vfx/familias/combate.ts#L334) |
| Chamado da matilha · `tempestade_de_penas` | 500 ms · penas | No lançamento, penas e gotas de sangue aparecem junto ao corpo. O falcão fecha uma espiral em voo. Surgem dois lobos espirituais na base, três na variante de lobo ou um na de urso. O turbilhão de penas pertence à fase de área. | [combate.ts](../src/render/vfx/familias/combate.ts#L346) |
| Instinto de sobrevivência · `retorno_ao_punho` | 200 ms · ativação no corpo | No lançamento, folhas e cintilações aparecem junto ao corpo. Penas orbitam por 600 ms e um feixe surge junto ao alvo. O falcão volta ao dono. A base dá invulnerabilidade breve, o lobo acrescenta velocidade e o urso ganha proteção adicional. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L351) |

### Guerreiro

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| ★ Redemoinho · `redemoinho` | 500 ms · área telegrafada | Três arcos de lâmina orbitam quem gira por 420 ms, com vento, poeira e fagulhas nos acertos. No acerto, fagulhas metálicas e gotas de sangue. Em Frenesi o alcance cresce e inimigos atingidos deslizam para dentro. | [combate.ts](../src/render/vfx/familias/combate.ts#L79) |
| ★ Investida brutal · `investida_de_escudo` | 250 ms · área telegrafada | Um hexágono desliza à frente. Na ponta abre uma onda branca e atrás sobe poeira. No acerto, fagulhas metálicas e poeira. O portador avança e a vítima empurrada desliza. No Frenesi o percurso é maior. | [combate.ts](../src/render/vfx/familias/combate.ts#L66) |
| Brado · `brado` | 300 ms · anel | Três anéis e oito arcos sonoros se abrem a partir do lançador. No acerto, estrelas. O segundo pulso automático empurra os hostis e solta poeira nos impactos. Os anéis em expansão vêm da ativação inicial. | [combate.ts](../src/render/vfx/familias/combate.ts#L90) |
| Golpe furioso · `lamina_em_brasa` | 500 ms · brasas | Um arco quente de lâmina varre o cone e lança chamas e brasas. No acerto, brasas. Fúria alta amplia o cone e permite deixar rastro de dano. No Frenesi a preparação some. | [fogo.ts](../src/render/vfx/familias/fogo.ts#L84) |
| Execução · `desafio` | 200 ms · sangue | No acerto, mira. A assinatura tem um olho expansivo apenas na fase de área. A execução é de alvo único. | [combate.ts](../src/render/vfx/familias/combate.ts#L108) |
| Terremoto · `salto_esmagador` | 400 ms · poeira | A magia avança rente ao chão. A flecha de reserva avança. Na mira se abrem uma onda e uma rachadura de 3 s. Poeira e rochas saltam no tremor. No acerto, pedras. A descarga de terreno não move o Guerreiro na base. A onda atordoa e causa dano na área. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L331) |

### Mago

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| ★ Descarga · `lanca_de_gelo` | 750 ms · flocos de geada e gelo | Uma estaca clara percorre a linha desenhada e solta fragmentos gelados. No acerto, fragmentos de gelo e flocos de geada. Deixa geada nos primeiros acertos. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L155) |
| ★ Míssil arcano · `raio_em_cadeia` | 875 ms · faíscas elétricas | Os arcos elétricos avançam com faíscas no rastro. Um arco elétrico liga a fonte ao alvo atingido e três arcos giram nele. No acerto, descargas elétricas. O Míssil básico usa um alvo. Saltos dependem de modificadores e leituras. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L54) |
| Círculo rúnico · `nova_glacial` | 600 ms · flocos de geada e névoa fria | Uma onda fria atravessa o chão, com cristais surgindo em volta do centro. No acerto, fragmentos de gelo e flocos de geada. Cada vítima resfriada pode mostrar a aura de estado. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L179) |
| Encarnar · `afinidade_elemental` | 300 ms · runas | Chama, cristal, arco elétrico e folha orbitam o corpo por 900 ms. No acerto, runas. Uma troca de encarnação efetiva também emite onda e matéria do elemento. O corpo encarnado deixa rastro ao andar. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L121) |
| Cataclismo · `sobrecarga_arcana` | 1800 ms · arcos | A magia cai do alto, com sombra e círculo na mira. O orbe de luz de reserva avança. Uma onda se abre e a rajada dispersa runas pelas células. No acerto, runas. Os arcos orbitais junto ao Mago pertencem à fase em si. A queda de Cataclismo usa a fase de área. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L88) |
| Orbe errante · `orbe_instavel` | 1100 ms · runas | Um orbe já nasce no centro da área, se contrai por 160 ms e estoura em onda, clarão, runas e estilhaços. No acerto, cacos arcanos. A encarnação muda o elemento efetivo. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L52) |

### Arqueiro

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| ★ Tiro carregado · `flecha_perfurante` | 600 ms · alvo indicado | A flecha clara com linha luminosa avança com faíscas no rastro. No acerto, lascas e gotas de sangue. Com a Mira firme cheia, o projétil carregado ganha rastro dourado. | [combate.ts](../src/render/vfx/familias/combate.ts#L195) |
| ★ Chuva de flechas · `chuva_de_flechas` | 900 ms · área telegrafada | A magia cai do alto, com sombra e círculo na mira e sai em salva de 5. A flecha de reserva avança. Hastes caem inclinadas em pontos da área e levantam poeira ao cravar. No acerto, lascas. | [combate.ts](../src/render/vfx/familias/combate.ts#L202) |
| Saraivada · `tiro_em_leque` | 500 ms · área telegrafada | Uma salva de flechas se abre da origem para os lados do cone. No acerto, lascas. | [combate.ts](../src/render/vfx/familias/combate.ts#L217) |
| Olho da tempestade · `olho_de_aguia` | 200 ms · brilho | Um olho se abre sobre a cabeça e uma mira luminosa converge. No acerto, cintilações. | [combate.ts](../src/render/vfx/familias/combate.ts#L269) |
| Tiro de supressão · `flecha_explosiva` | 600 ms · área telegrafada | Uma flecha desce inclinada na célula. Ao chegar, explode em fogo. No acerto, brasas. | [combate.ts](../src/render/vfx/familias/combate.ts#L225) |
| Flecha marcadora · `marca_do_cacador` | 200 ms · alvo indicado | Uma mira gira e trava sobre a vítima. No acerto, cintilações. O gesto da mira dura 900 ms. O efeito de marca dura até 8 s na base. | [combate.ts](../src/render/vfx/familias/combate.ts#L251) |

### Necromante

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| ★ Seta de almas · `dardo_funesto` | 300 ms · névoa escura | O crânio translúcido avança com fumaça escura e almas no rastro. O crânio se abre em almas e névoa. No acerto, almas e fumaça escura. A variante acrescenta almas. Antes do voo, um círculo suspenso permanece fixo na origem por 2 s após a conjuração. O crânio parte mesmo se o dono já andou. A vítima definha. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L25) |
| Ordem · `comando_sepulcral` | 400 ms · névoa escura | Um olho sobe sobre quem comanda e uma onda parte dos seus pés. No acerto, olho. O olho principal nasce no lançador. Os servos respondem à ordem pela ação de combate. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L192) |
| ★ Colheita · `ceifa_de_almas` | 400 ms · névoa escura | Uma foice espectral varre o cone e almas sobem do corte. No acerto, almas. Os corpos atingidos deslizam uma célula no puxão. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L126) |
| Véu sombrio · `mortalha_funebre` | 400 ms · névoa escura | No lançamento, ossos e fumaça escura aparecem junto ao corpo. As mãos que agarram pertencem à fase de área. O Véu intercepta e reflete efeitos por até 6 s na base. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L36) |
| Explosão de cadáver · `explosao_cadaverica` | 400 ms · névoa escura | Na posição da primeira vítima se expande uma onda violeta com núcleo luminoso. No acerto, ossos, gotas de sangue e fumaça escura. Deixa poça de sangue nos primeiros acertos. O servo elegível mais próximo da mira perde a vida e os hostis ao redor dele recebem dano. A assinatura marca a vítima selecionada mesmo quando não há servo elegível. A detonação por si não emite o evento visual de explosão no servo. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L152) |
| Erguer mortos · `levante_profano` | 700 ms · névoa escura | A magia sobe em coluna sob a célula. O orbe de luz de reserva avança. A entrega viajante não aciona o desenho de lançamento no corpo. A invocação faz aparecer dois esqueletos na base. O anel de criação do evento acompanha a entidade invocada. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L165) |

### Mecânicas inatas que aparecem durante o combate

O Guerreiro ganha um rastro mais quente à medida que acumula Fúria. No Frenesi, olhos e brasas acendem. A encarnação do Mago acompanha o movimento com rastro e pulsa levemente quando ele para. A Mira firme cheia deixa o arco do Arqueiro branco e o tiro carregado recebe uma esteira dourada. No Aventureiro, a espécie e o movimento do companheiro tornam a passiva visível. No Necromante, os servos são entidades independentes, e o retorno de uma invocação distante deixa fumaça na partida e sombra na chegada. [Efeitos de classe](../src/render/efeitos-classe.ts#L105) · [Sinais de encarnação, mira e retorno](../src/render/efeitos-habilidade.ts#L272)

## Habilidades comuns

Cada ficha identifica um par de núcleo e elemento existente. A entrega descreve o movimento do projétil ou do portador. Quando a fase rica da assinatura é chamada, a ficha registra sua silhueta separadamente. O tempo de preparo é o de rank 1. [Expansão do catálogo](../src/combat/nucleos.ts#L28) · [Gestos dos núcleos](../src/render/vfx/nucleo-no-visual.ts#L36) · [Lançamento pela entrega](../src/combat/entrega/lancar.ts#L76) · [Regras de chegada](../src/render/efeitos-habilidade.ts#L434)

### Projétil

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Bola de fogo · `projetil_fogo` | 600 ms · chama e brasa | A magia deixa área no chão. A esfera de fogo avança com chama e brasa no rastro. A esfera estoura ao tocar a vítima e libera chama e fumaça. No acerto, chama e brasa. Deixa marca queimada nos primeiros acertos. A variante acrescenta brasas. Três centelhas orbitam o primeiro ponto atingido. | [fogo.ts](../src/render/vfx/familias/fogo.ts#L61) |
| Lança de gelo · `projetil_gelo` | 600 ms · flocos de geada | A magia parte de círculos atrás do lançador (3). O cristal de gelo avança com flocos de geada no rastro. No acerto, fragmentos de gelo e flocos de geada. Deixa geada nos primeiros acertos. Três centelhas orbitam o primeiro ponto atingido. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L170) |
| Dardo voltaico · `projetil_raio` | 600 ms · faíscas elétricas | A magia serpenteia de forma irregular. Os arcos elétricos avançam com arcos elétricos no rastro. Um relâmpago ramificado liga a fonte à vítima e termina em clarão. No acerto, descargas elétricas. Três centelhas orbitam o primeiro ponto atingido. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L41) |
| Seta sombria · `projetil_trevas` | 600 ms · sombra | A magia liga a vítima ao lançador no retorno. O orbe de luz de reserva avança com sombra no rastro. Um corte de sombra atravessa a posição entre névoa e faíscas. No acerto, fumaça escura e faíscas. Três centelhas orbitam o primeiro ponto atingido. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L202) |
| Lâmina arremessada · `projetil_fisico` | 600 ms · riscos de corte | A magia gira ao redor da origem. A lâmina giratória avança com esteira no rastro. Três centelhas orbitam o primeiro ponto atingido. No contato, a lâmina roda e solta fagulhas. | [armas.ts](../src/render/vfx/familias/armas.ts#L196) |

### Explosão

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Estouro de brasas · `explosao_fogo` | 900 ms · chama e brasa | A magia descreve uma parábola com sombra. O orbe de luz de reserva avança. O centro incendeia, a fumaça sobe e um anel de calor corre pelo chão. No acerto, brasas. A variante acrescenta brasas. Dois anéis inclinados se cruzam e seis cacos saem do centro. | [fogo.ts](../src/render/vfx/familias/fogo.ts#L73) |
| Trovão · `explosao_raio` | 1100 ms · penas | A magia cai do alto, com sombra e círculo na mira. O orbe de luz de reserva avança. Um raio vertical cai sobre a mira e abre um anel elétrico com tremor. No acerto, descargas elétricas. Dois anéis inclinados se cruzam e seis cacos saem do centro. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L138) |
| Onda mental · `explosao_psiquico` | 900 ms · runas | A magia deixa uma erupção. Três ondas concêntricas se abrem no centro, entre cacos de vidro. Três anéis crescem na cabeça atingida. No acerto, cacos de vidro. Dois anéis inclinados se cruzam e seis cacos saem do centro. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L201) |
| Clarão · `explosao_sagrado` | 900 ms · cintilações | A magia sobe em coluna sob a célula. O orbe de luz de reserva avança. Estrelas caem na diagonal sobre pontos da área e cintilam ao tocar o chão. No acerto, cintilações. Dois anéis inclinados se cruzam e seis cacos saem do centro. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L324) |
| Abalo · `explosao_fisico` | 900 ms · poeira | A magia avança rente ao chão. A flecha de reserva avança. O chão racha, pedras saltam e um anel de pó se expande. No acerto, pedras. Dois anéis inclinados se cruzam e seis cacos saem do centro. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L302) |

### Feixe

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Jato de chamas · `feixe_fogo` | 800 ms · chama e brasa | A magia sai em disparos sucessivos por 1,5 s. Línguas de fogo avançam em leque a partir da origem. No acerto, brasas. A variante acrescenta brasas. Dois fios finos ladeiam o feixe principal. | [fogo.ts](../src/render/vfx/familias/fogo.ts#L188) |
| Sopro gélido · `feixe_gelo` | 800 ms · flocos de geada | A magia mantém um feixe contínuo por 2 s. Cristais e névoa se abrem em leque da origem à mira. No acerto, fragmentos de gelo e flocos de geada. Dois fios finos ladeiam o feixe principal. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L231) |
| Arco elétrico · `feixe_raio` | 800 ms · faíscas elétricas | A magia mantém um feixe contínuo por 1,5 s. Um feixe reto dura frações de segundo e relâmpagos se enroscam no seu eixo. No acerto, descargas elétricas. Dois fios finos ladeiam o feixe principal. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L66) |
| Feixe de luz · `feixe_sagrado` | 800 ms · cintilações | A magia mantém um feixe contínuo por 2,5 s. Um feixe luminoso liga a origem à última célula da linha. Um feixe liga a primeira vítima à origem e há clarão na ponta. No acerto, cintilações. Dois fios finos ladeiam o feixe principal. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L293) |

### Cadeia

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Raio em cadeia · `cadeia_raio` | 800 ms · faíscas elétricas | A magia parte de círculos à frente do lançador (2). Os arcos elétricos avançam com relâmpago no rastro. Um arco elétrico liga a fonte ao alvo atingido e três arcos giram nele. No acerto, descargas elétricas. Quatro elos giram perto do primeiro alvo. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L54) |
| Corrente de almas · `cadeia_trevas` | 800 ms · névoa | A magia avança em espiral. O orbe de luz de reserva avança com sombra no rastro. Elos espectrais ligam a origem à vítima entre fumaça. No acerto, névoa. Quatro elos giram perto do primeiro alvo. | [corrente.ts](../src/render/vfx/familias/corrente.ts#L51) |
| Contágio · `cadeia_veneno` | 800 ms · névoa escura | A magia se desfaz em grãos. O crânio esverdeado avança com névoa no rastro. No acerto, névoa e pontos. Quatro elos giram perto do primeiro alvo. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L301) |
| Eco mental · `cadeia_psiquico` | 800 ms · runas | A magia pulsa no alvo. O orbe de luz de reserva avança com runas no rastro. No acerto, cacos arcanos. Quatro elos giram perto do primeiro alvo. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L77) |

### Campo

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Chão em brasa · `campo_fogo` | 500 ms · chama e brasa | A magia descreve uma parábola com sombra. O orbe de luz de reserva avança. A entrega viajante não aciona o desenho de lançamento no corpo. A variante acrescenta brasas. O gesto adicional de campo fica sem chamada nessa configuração. Quando o terreno é criado, a mira recebe uma grade verde com bolhas por 4 s. | [fogo.ts](../src/render/vfx/familias/fogo.ts#L130) |
| Geada · `campo_gelo` | 500 ms · flocos de geada e névoa fria | A magia avança rente ao chão. O orbe de luz de reserva avança. A entrega viajante não aciona o desenho de lançamento no corpo. O gesto adicional de campo fica sem chamada nessa configuração. Quando o terreno é criado, a mira recebe uma grade verde com bolhas por 6 s. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L198) |
| Pântano tóxico · `campo_veneno` | 500 ms · bolhas | A magia cai do alto, com sombra e círculo na mira e se desfaz em grãos. O orbe de luz de reserva avança. A entrega viajante não aciona o desenho de lançamento no corpo. O gesto adicional de campo fica sem chamada nessa configuração. Quando o terreno é criado, a mira recebe uma grade verde com bolhas por 7 s. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L434) |
| Solo consagrado · `campo_sagrado` | 500 ms · cintilações | A magia sobe em coluna sob a célula. O orbe de luz de reserva avança. A entrega viajante não aciona o desenho de lançamento no corpo. O gesto adicional de campo fica sem chamada nessa configuração. Quando o terreno é criado, a mira recebe um selo verde de cura por 6 s. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L279) |
| Poça de sombra · `campo_trevas` | 500 ms · névoa escura | A magia avança rente ao chão. O orbe de luz de reserva avança. A entrega viajante não aciona o desenho de lançamento no corpo. O gesto adicional de campo fica sem chamada nessa configuração. Quando o terreno é criado, a mira recebe uma grade verde com bolhas por 6 s. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L261) |

### Nova

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Nova glacial · `nova_gelo` | 400 ms · flocos de geada e névoa fria | A magia deixa área no chão. Uma onda fria atravessa o chão, com cristais surgindo em volta do centro. No acerto, fragmentos de gelo e flocos de geada. Um anel sai do centro e outro converge de volta. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L179) |
| Pulso · `nova_raio` | 400 ms · faíscas elétricas | Vários relâmpagos curtos abrem em leque à frente. No acerto, descargas elétricas. Um anel sai do centro e outro converge de volta. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L128) |
| Tremor · `nova_terra` | 400 ms · poeira | O chão racha, pedras saltam e um anel de pó se expande. No acerto, pedras. Um anel sai do centro e outro converge de volta. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L302) |
| Redemoinho de aço · `nova_fisico` | 400 ms · riscos de corte | Três arcos de lâmina orbitam quem gira por 420 ms, com vento, poeira e fagulhas nos acertos. No acerto, fagulhas metálicas e gotas de sangue. Um anel sai do centro e outro converge de volta. | [combate.ts](../src/render/vfx/familias/combate.ts#L79) |
| Coroa de luz · `nova_sagrado` | 400 ms · sagrado | Uma onda se abre e a rajada dispersa cintilações pelas células. No acerto, cintilações. Um anel sai do centro e outro converge de volta. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L341) |

### Investida

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Investida · `investida_fisico` | 350 ms · riscos de corte | Riscos de luz correm em linha à frente enquanto a origem levanta vento e poeira. No acerto, poeira e fagulhas metálicas. Três arcos surgem em sequência ao longo do percurso. | [combate.ts](../src/render/vfx/familias/combate.ts#L55) |
| Relâmpago · `investida_raio` | 200 ms · penas | Um raio vertical cai sobre a mira e abre um anel elétrico com tremor. No acerto, descargas elétricas. Três arcos surgem em sequência ao longo do percurso. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L138) |
| Avalanche · `investida_terra` | 600 ms · poeira | Na mira se abrem uma onda e uma rachadura de 3 s. Poeira e rochas saltam no tremor. No acerto, pedras. Três arcos surgem em sequência ao longo do percurso. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L331) |
| Cometa · `investida_fogo` | 350 ms · chamas | A rajada de reserva emite chama e brasa na origem, apontada para o fim da linha. No acerto, chama e brasa. A variante acrescenta brasas. Três arcos surgem em sequência ao longo do percurso. | [fogo.ts](../src/render/vfx/familias/fogo.ts#L145) |

### Recuo

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Deslize · `recuo_gelo` | 350 ms · cristais | Um anel se contrai no ponto do corpo e solta cintilações. No acerto, runas. Um vulto pálido se desfaz no ponto de origem enviado ao gesto. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L68) |
| Passo sombrio · `recuo_trevas` | 350 ms · sombra | Um anel de sombra se fecha no corpo e solta fumaça e almas. No acerto, fumaça escura. Um vulto pálido se desfaz no ponto de origem enviado ao gesto. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L224) |
| Desvio · `recuo_psiquico` | 350 ms · runas | Um anel se contrai no ponto do corpo e solta cintilações. No acerto, runas. Um vulto pálido se desfaz no ponto de origem enviado ao gesto. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L68) |
| Cambalhota · `recuo_fisico` | 350 ms · riscos de corte | Uma rajada de poeira e riscos acompanha a saída do corpo. No acerto, poeira. Um vulto pálido se desfaz no ponto de origem enviado ao gesto. | [combate.ts](../src/render/vfx/familias/combate.ts#L263) |

### Maldição

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Maldição · `maldicao_trevas` | 500 ms · névoa escura | A magia sobe em coluna sob a célula e pulsa no alvo. O orbe de luz de reserva avança. No acerto, fumaça escura e almas. Um olho se abre e um fio desce até o alvo. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L289) |
| Praga · `maldicao_veneno` | 500 ms · névoa escura | A magia serpenteia de forma irregular e se desfaz em grãos. O crânio esverdeado avança com névoa no rastro. No acerto, névoa e pontos. Um olho se abre e um fio desce até o alvo. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L301) |
| Pesadelo · `maldicao_psiquico` | 500 ms · runas | A magia persiste em órbita no alvo. Os anéis de distorção avançam com anéis no rastro. Três anéis crescem na cabeça atingida. No acerto, cacos de vidro. Um olho se abre e um fio desce até o alvo. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L201) |
| Julgamento · `maldicao_sagrado` | 500 ms · névoa escura | A magia cai do alto, com sombra e círculo na mira. O orbe de luz de reserva avança. No acerto, fumaça escura e almas. Um olho se abre e um fio desce até o alvo. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L96) |

### Prisão

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Túmulo de gelo · `prisao_gelo` | 500 ms · flocos de geada | A magia sobe em coluna sob a célula. O orbe de luz de reserva avança. Cristais se formam no alvo e quebram. No acerto, fragmentos de gelo. Deixa geada nos primeiros acertos. Quatro barras de luz caem em torno do alvo. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L241) |
| Raízes · `prisao_terra` | 500 ms · pedras e poeira | A magia avança rente ao chão. A ponta rochosa avança com poeira no rastro. Uma onda se abre e a rajada dispersa pedras e poeira pelas células. Uma ponta rochosa emerge sob o alvo. No acerto, pedras e poeira. Deixa rachadura nos primeiros acertos. Quatro barras de luz caem em torno do alvo. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L288) |
| Grilhões · `prisao_trevas` | 500 ms · brasas | A magia parte em trajetórias que convergem. A algema avança com brasas no rastro. Uma algema se fecha na vítima e a corrente luminosa aparece. No acerto, brasas. Deixa marca queimada nos primeiros acertos. Quatro barras de luz caem em torno do alvo. | [corrente.ts](../src/render/vfx/familias/corrente.ts#L62) |
| Paralisia mental · `prisao_psiquico` | 500 ms · runas | A magia persiste em órbita no alvo. O orbe de luz de reserva avança. Cacos giram em volta do alvo e um anel aperta a silhueta. No acerto, cacos de vidro. Quatro barras de luz caem em torno do alvo. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L224) |

### Muro

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Muralha · `muro_terra` | 500 ms · poeira | Blocos emergem em fileira perto do lançador e soltam poeira. No acerto, pedras. Cinco placas sobem em fileira. Na mira até três células livres e válidas ganham blocos marrons sólidos por 5 s. A fileira provisória junto ao lançador e os obstáculos na mira podem aparecer em lugares diferentes. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L317) |
| Muro de fogo · `muro_fogo` | 500 ms · brasas | No lançamento, brasas aparecem junto ao corpo. A variante acrescenta brasas. Cinco placas sobem em fileira. Na mira se forma um campo atravessável por 5 s. Sua grade verde com bolhas aplica queimadura. As placas junto a quem lança não representam colisão. | [fogo.ts](../src/render/vfx/familias/fogo.ts#L112) |
| Parede de gelo · `muro_gelo` | 500 ms · flocos de geada | No lançamento, fragmentos de gelo e flocos de geada aparecem junto ao corpo. Deixa geada nos primeiros acertos. Cinco placas sobem em fileira. Até três blocos marrons sólidos ocupam as células válidas na mira por 4 s. A geada junto ao lançador é uma camada breve e separada. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L170) |
| Barreira de luz · `muro_sagrado` | 500 ms · cintilações | Hexágonos fecham uma cúpula acompanhando o portador. Placas hexagonais fecham uma cúpula no alvo. No acerto, cintilações. Cinco placas sobem em fileira. Na mira surgem até três blocos marrons por 4 s. Se a muralha ocupa o centro, a condição de ocupação impede criar ali o campo de cura. No caso reproduzido o selo de cura não apareceu. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L262) |

### Escudo

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Pele de pedra · `escudo_terra` | 300 ms · pedra | Seis pedras orbitam o corpo e um anel se fecha entre partículas de poeira. No acerto, pedras. Uma cúpula fecha, com uma placa frontal que encaixa. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L345) |
| Armadura de gelo · `escudo_gelo` | 300 ms · flocos de geada | No lançamento, fragmentos de gelo aparecem junto ao corpo. Cristais se formam no alvo e quebram. Deixa geada nos primeiros acertos. Uma cúpula fecha, com uma placa frontal que encaixa. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L241) |
| Égide · `escudo_sagrado` | 300 ms · cintilações | Placas hexagonais fecham uma cúpula no alvo. No acerto, cintilações. Uma cúpula fecha, com uma placa frontal que encaixa. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L262) |
| Manto de sombras · `escudo_trevas` | 300 ms · névoa escura | Uma mortalha de fumaça escura envolve e gira junto ao portador. No acerto, fumaça escura. Uma cúpula fecha, com uma placa frontal que encaixa. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L138) |
| Escudo estático · `escudo_raio` | 300 ms · faíscas elétricas | Um núcleo crepitante aparece junto ao corpo, com descargas em órbita. Um núcleo brilhante incha no primeiro alvo e emite descargas. No acerto, descargas elétricas. Uma cúpula fecha, com uma placa frontal que encaixa. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L79) |

### Cura

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Prece · `cura_sagrado` | 900 ms · cintilações | A magia cai do alto, com sombra e círculo na mira. O orbe de luz de reserva avança. Uma faixa de luz desce e o anel segue o alvo curado por meio segundo. No acerto, luz descendente, folhas e cintilações. Uma cruz luminosa se ergue do corpo atingido. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L248) |
| Fôlego · `cura_fisico` | 100 ms · brilho | No lançamento, folhas e cintilações aparecem junto ao corpo. Penas orbitam por 600 ms e um feixe surge junto ao alvo. Uma cruz luminosa se ergue do corpo atingido. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L351) |
| Antídoto · `cura_veneno` | 700 ms · cintilações | A magia descreve uma parábola com sombra. O orbe de luz de reserva avança. Um feixe se ergue pelo corpo em meio a brilho e fumaça que se dispersa. No acerto, cintilações e fumaça. Uma cruz luminosa se ergue do corpo atingido. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L270) |
| Sangue roubado · `cura_trevas` | 700 ms · gotas de sangue | Quatro gotas vermelhas voltam da primeira vítima para a fonte em 360 ms. No acerto, gotas de sangue. Deixa poça de sangue nos primeiros acertos. Uma cruz luminosa se ergue do corpo atingido. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L211) |
| Cauterizar · `cura_fogo` | 700 ms · chama e brasa | Um arco quente na pancada solta labaredas. No acerto, brasas e fumaça escura. A variante acrescenta brasas. Uma cruz luminosa se ergue do corpo atingido. | [fogo.ts](../src/render/vfx/familias/fogo.ts#L217) |

### Dreno

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Drenar vida · `dreno_trevas` | 600 ms · gotas de sangue | A magia mantém um feixe contínuo por 2 s e liga a vítima ao lançador no retorno. Quatro gotas vermelhas voltam da primeira vítima para a fonte em 360 ms. No acerto, gotas de sangue. Deixa poça de sangue nos primeiros acertos. Três gotas correm do alvo para quem lançou. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L211) |
| Sanguessuga · `dreno_veneno` | 600 ms · brasas | A magia liga a vítima ao lançador no retorno. O orbe de luz de reserva avança. No acerto, cintilações. Três gotas correm do alvo para quem lançou. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L176) |
| Drenar mente · `dreno_psiquico` | 600 ms · runas | A magia avança em espiral e liga a vítima ao lançador no retorno. A agulha de luz avança com faíscas no rastro. Uma onda fina abre em torno da perfuração. No acerto, cacos de vidro. Três gotas correm do alvo para quem lançou. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L216) |

### Invocar

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Esqueleto · `invocar_fisico` | 700 ms · névoa escura | A magia sobe em coluna sob a célula. O orbe de luz de reserva avança. A entrega viajante não aciona o desenho de lançamento no corpo. O gesto adicional de invocar fica sem chamada nessa configuração. A criação efetiva acrescenta 2 × Esqueleto profano por até 12 s, com anel no aparecimento. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L165) |
| Elemental de fogo · `invocar_fogo` | 700 ms · chamas | A magia cai do alto, com sombra e círculo na mira. O orbe de luz de reserva avança. A entrega viajante não aciona o desenho de lançamento no corpo. A variante acrescenta brasas. O gesto adicional de invocar fica sem chamada nessa configuração. A criação efetiva acrescenta 1 × Piromante profano por até 12 s, com anel no aparecimento. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L251) |
| Golem · `invocar_terra` | 700 ms · pedra | A magia sobe em coluna sob a célula. O orbe de luz de reserva avança. A entrega viajante não aciona o desenho de lançamento no corpo. O gesto adicional de invocar fica sem chamada nessa configuração. A criação efetiva acrescenta 1 × Sentinela por até 15 s, com anel no aparecimento. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L251) |
| Sombra · `invocar_trevas` | 700 ms · sombra | Um círculo abre sob quem conjura e uma coluna de luz sobe. No acerto, almas. Cinco runas circundam o selo de invocação. A criação efetiva acrescenta 1 × Sombra por até 12 s, com anel no aparecimento. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L251) |
| Espírito guardião · `invocar_sagrado` | 700 ms · sagrado | A magia cai do alto, com sombra e círculo na mira. O orbe de luz de reserva avança. A entrega viajante não aciona o desenho de lançamento no corpo. O gesto adicional de invocar fica sem chamada nessa configuração. A criação efetiva acrescenta 1 × Fada por até 15 s, com anel no aparecimento. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L251) |

### Armadilha

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Armadilha de dentes · `armadilha_fisico` | 400 ms · riscos de corte | A magia descreve uma parábola com sombra. A flecha de reserva avança. Mandíbulas dentadas abrem e fecham no centro. No acerto, fagulhas metálicas e gotas de sangue. Seis dentes convergem para o centro da armadilha. O círculo armado permanece na célula por até 30 s e dispara quando alguém o aciona. | [combate.ts](../src/render/vfx/familias/combate.ts#L236) |
| Mina · `armadilha_fogo` | 400 ms · chamas | A magia descreve uma parábola com sombra. O orbe de luz de reserva avança. Minas caem e piscam antes de soltar estilhaços. No acerto, fagulhas metálicas. A variante acrescenta brasas. Seis dentes convergem para o centro da armadilha. O círculo armado permanece na célula por até 30 s e dispara quando alguém o aciona. | [combate.ts](../src/render/vfx/familias/combate.ts#L294) |
| Runa de geada · `armadilha_gelo` | 400 ms · flocos de geada e névoa fria | A magia sobe em coluna sob a célula. O orbe de luz de reserva avança. Placas de geada se assentam na área e soltam cristais e névoa. No acerto, fragmentos de gelo e flocos de geada. Seis dentes convergem para o centro da armadilha. O círculo armado permanece na célula por até 30 s e dispara quando alguém o aciona. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L198) |
| Espinhos · `armadilha_veneno` | 400 ms · bolhas | A magia cai do alto, com sombra e círculo na mira e se desfaz em grãos. A flecha de reserva avança. Os grãos atingem individualmente. O desenho coletivo da área não dispara na chegada. No acerto, gosma e bolhas. O gesto adicional de armadilha fica sem chamada nessa configuração. O círculo armado permanece na célula por até 30 s e dispara quando alguém o aciona. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L434) |
| Fio elétrico · `armadilha_raio` | 400 ms · faíscas elétricas | A magia avança rente ao chão. O orbe de luz de reserva avança. Uma onda se abre e a rajada dispersa descargas elétricas pelas células. Uma descarga breve liga a fonte ao alvo e arcos curtos giram na vítima. No acerto, descargas elétricas. Seis dentes convergem para o centro da armadilha. O círculo armado permanece na célula por até 30 s e dispara quando alguém o aciona. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L117) |

### Marca

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Marca da morte · `marca_trevas` | 300 ms · névoa escura | A magia parte em trajetórias que convergem. O orbe de luz de reserva avança. No acerto, fumaça escura e almas. Uma mira gira e trava acima do alvo. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L289) |
| Exposição · `marca_psiquico` | 300 ms · runas | A magia mantém um feixe contínuo por 1 s. No acerto, cintilações. Uma mira gira e trava acima do alvo. | [combate.ts](../src/render/vfx/familias/combate.ts#L269) |
| Para-raios · `marca_raio` | 300 ms · faíscas elétricas | A magia cai do alto, com sombra e círculo na mira. O orbe de luz de reserva avança. Uma descarga breve liga a fonte ao alvo e arcos curtos giram na vítima. No acerto, descargas elétricas. Uma mira gira e trava acima do alvo. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L117) |
| Pavio · `marca_fogo` | 300 ms · chama e brasa | A magia descreve uma parábola com sombra e pulsa no alvo. O orbe de luz de reserva avança. No acerto, brasas. A variante acrescenta brasas. Uma mira gira e trava acima do alvo. | [fogo.ts](../src/render/vfx/familias/fogo.ts#L203) |

### Grito

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Grito de guerra · `grito_fisico` | 300 ms · riscos de corte | Três anéis e oito arcos sonoros se abrem a partir do lançador. No acerto, estrelas. Três arcos sonoros crescem junto à origem do gesto. | [combate.ts](../src/render/vfx/familias/combate.ts#L90) |
| Intimidar · `grito_psiquico` | 300 ms · runas | Um anel corre pelo chão e ergue uma coroa de poeira. No acerto, poeira. Três arcos sonoros crescem junto à origem do gesto. | [combate.ts](../src/render/vfx/familias/combate.ts#L98) |
| Hino · `grito_sagrado` | 300 ms · sagrado | Uma onda se abre e a rajada dispersa cintilações pelas células. No acerto, cintilações. Três arcos sonoros crescem junto à origem do gesto. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L341) |
| Lamento · `grito_trevas` | 300 ms · névoa escura | Almas cruzam a área e deixam uma névoa. No acerto, almas. Três arcos sonoros crescem junto à origem do gesto. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L276) |

### Chuva

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Chuva de meteoros · `chuva_fogo` | 1000 ms · cintilações | A magia cai do alto, com sombra e círculo na mira e deixa área no chão. O orbe de luz de reserva avança. Uma rocha flamejante cruza o alto na diagonal e abre uma cratera na queda. No acerto, brasas. A variante acrescenta brasas. Seis riscos descem em diagonal na área. | [fogo.ts](../src/render/vfx/familias/fogo.ts#L155) |
| Granizo · `chuva_gelo` | 1000 ms · flocos de geada e névoa fria | A magia cai do alto, com sombra e círculo na mira e se desfaz em grãos. O orbe de luz de reserva avança. Os grãos atingem individualmente. O desenho coletivo da área não dispara na chegada. No acerto, fragmentos de gelo. O gesto adicional de chuva fica sem chamada nessa configuração. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L252) |
| Tempestade · `chuva_raio` | 1000 ms · faíscas elétricas | A magia cai do alto, com sombra e círculo na mira e sai em salva de 4. O orbe de luz de reserva avança. Relâmpagos caem do alto em pontos da área e deixam clarões. No acerto, descargas elétricas. Seis riscos descem em diagonal na área. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L100) |
| Chuva ácida · `chuva_veneno` | 1000 ms · bolhas | A magia cai do alto, com sombra e círculo na mira e deixa área no chão. O orbe de luz de reserva avança. Um jato de gosma e vapor verde abre em leque. No acerto, bolhas. Seis riscos descem em diagonal na área. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L424) |
| Chuva de lâminas · `chuva_fisico` | 600 ms · riscos de corte | A magia cai do alto, com sombra e círculo na mira e se desfaz em grãos. A flecha de reserva avança. Os grãos atingem individualmente. O desenho coletivo da área não dispara na chegada. No acerto, fagulhas metálicas. O gesto adicional de chuva fica sem chamada nessa configuração. | [combate.ts](../src/render/vfx/familias/combate.ts#L171) |

### Postura

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Fúria ardente · `postura_fogo` | 300 ms · chama e brasa | No lançamento, brasas e fumaça escura aparecem junto ao corpo. Um arco quente na pancada solta labaredas. A variante acrescenta brasas. Uma coluna ascende no corpo e duas runas orbitam. | [fogo.ts](../src/render/vfx/familias/fogo.ts#L217) |
| Forma de pedra · `postura_terra` | 300 ms · pedra | Seis pedras orbitam o corpo e um anel se fecha entre partículas de poeira. No acerto, pedras. Uma coluna ascende no corpo e duas runas orbitam. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L345) |
| Sobrecarga · `postura_raio` | 300 ms · arcos | Arcos e runas giram em sentidos contrários junto ao corpo e há um clarão. No acerto, runas. Uma coluna ascende no corpo e duas runas orbitam. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L88) |
| Forma espectral · `postura_trevas` | 300 ms · fios pálidos junto ao conjurador | O corpo equipado perde opacidade. Uma segunda silhueta se afasta ao andar e se recolhe quando o estado termina. Em movimento reduzido o contorno fica estável. A versão da PR #206 só mostrava fumaça e runas. | [Material do corpo](../src/render/forma-espectral.ts) |
| Avatar · `postura_sagrado` | 300 ms · sagrado | No lançamento, cintilações e penas aparecem junto ao corpo. Duas asas abrem junto ao alvo, batem uma vez e somem. Uma coluna ascende no corpo e duas runas orbitam. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L309) |

### Fragmentos

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Semeadura de brasas · `fragmentos_fogo` | 600 ms · chama e brasa | A magia cai do alto, com sombra e círculo na mira, sai em salva de 3 e deixa área no chão. O orbe de luz de reserva avança. No acerto, brasas. Cinco estilhaços ficam brevemente cravados e apagam. | [fogo.ts](../src/render/vfx/familias/fogo.ts#L172) |
| Garoa de agulhas · `fragmentos_gelo` | 600 ms · flocos de geada e névoa fria | A magia sai em disparos sucessivos por 1,5 s e se desfaz em grãos. O orbe de luz de reserva avança com cristais no rastro. No acerto, fragmentos de gelo. Cinco estilhaços ficam brevemente cravados e apagam. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L252) |
| Nuvem de esporos · `fragmentos_veneno` | 600 ms · bolhas | A magia serpenteia de forma irregular e se desfaz em grãos. O orbe de luz de reserva avança com bolhas no rastro. No acerto, bolhas. Cinco estilhaços ficam brevemente cravados e apagam. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L393) |
| Anel de lâminas · `fragmentos_fisico` | 600 ms · riscos de corte | A magia gira ao redor da origem e se desfaz em grãos. A flecha de reserva avança com esteira no rastro. No acerto, fagulhas metálicas e gotas de sangue. Cinco estilhaços ficam brevemente cravados e apagam. | [combate.ts](../src/render/vfx/familias/combate.ts#L79) |
| Rajada de penas · `fragmentos_vento` | 600 ms · vento | A magia gira ao redor da origem e sai em salva de 5. O orbe de luz de reserva avança. No acerto, penas. Cinco estilhaços ficam brevemente cravados e apagam. | [combate.ts](../src/render/vfx/familias/combate.ts#L405) |

### Amarra

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Âncora rúnica · `amarra_terra` | 500 ms · pedras e poeira | A magia sobe em coluna sob a célula e pulsa no alvo. A ponta rochosa avança com poeira no rastro. Uma ponta rochosa emerge sob o alvo. No acerto, pedras e poeira. Deixa rachadura nos primeiros acertos. Uma algema desce e um elo circular fecha no chão. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L288) |
| Laço de vento · `amarra_vento` | 500 ms · fagulhas metálicas | A magia persiste em órbita no alvo. O orbe de luz de reserva avança. Um laço articulado se fecha em volta da vítima. No acerto, fagulhas metálicas. Uma algema desce e um elo circular fecha no chão. | [corrente.ts](../src/render/vfx/familias/corrente.ts#L118) |
| Convergência gélida · `amarra_gelo` | 500 ms · flocos de geada e gelo | A magia parte em trajetórias que convergem. A estaca de gelo avança com flocos de geada e névoa fria no rastro. No acerto, fragmentos de gelo e flocos de geada. Deixa geada nos primeiros acertos. Uma algema desce e um elo circular fecha no chão. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L155) |

### Círculo

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Círculo de vigília · `circulo_sagrado` | 800 ms · cintilações | A magia parte de círculos atrás do lançador (4). O orbe de luz de reserva avança. No acerto, cintilações e folhas. Quatro runas ficam acesas junto à origem do disparo. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L279) |

### Fio

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Fio de luz · `fio_sagrado` | 800 ms · cintilações | A magia mantém um feixe contínuo por 2,5 s. Um feixe luminoso liga a origem à última célula da linha. Um feixe liga a primeira vítima à origem e há clarão na ponta. No acerto, cintilações. Um fio fino persiste por 700 ms e um olho abre sobre a vítima. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L293) |
| Sorver brasa · `fio_fogo` | 800 ms · chama e brasa | A magia mantém um feixe contínuo por 2 s e liga a vítima ao lançador no retorno. Línguas de fogo avançam em leque a partir da origem. No acerto, brasas. Um fio fino persiste por 700 ms e um olho abre sobre a vítima. | [fogo.ts](../src/render/vfx/familias/fogo.ts#L188) |

### Lance

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Martelo de rocha · `lance_terra` | 900 ms · pedras | A magia descreve uma parábola com sombra e tem corpo ampliado. O orbe de luz de reserva avança. No acerto, pedras e poeira. Um disco escuro marca o solo e uma onda se expande. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L271) |
| Estilhaçar · `lance_gelo` | 900 ms · flocos de geada | A magia tem corpo ampliado. O orbe de luz de reserva avança com cristais no rastro. No acerto, fragmentos de gelo. Um disco escuro marca o solo e uma onda se expande. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L213) |
| Juízo do alto · `lance_raio` | 900 ms · penas | A magia cai do alto, com sombra e círculo na mira e tem corpo ampliado. O orbe de luz de reserva avança. No acerto, descargas elétricas. Um disco escuro marca o solo e uma onda se expande. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L138) |
| Sangria devolvida · `lance_trevas` | 900 ms · gotas de sangue | A gota de sangue avança com gotas de sangue no rastro. Quatro gotas vermelhas voltam da primeira vítima para a fonte em 360 ms. No acerto, gotas de sangue. Deixa poça de sangue nos primeiros acertos. Um disco escuro marca o solo e uma onda se expande. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L211) |

### Detonar

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Ignição · `detonar_fogo` | 700 ms · chama e brasa | A magia sobe em coluna sob a célula. O orbe de luz de reserva avança. Uma onda se abre e a rajada dispersa brasas pelas células. Uma coluna de fogo sobe no ponto atingido. No acerto, brasas. Deixa marca queimada nos primeiros acertos. Cinco colunas breves sobem em volta de uma cúpula. | [fogo.ts](../src/render/vfx/familias/fogo.ts#L130) |
| Ruptura mental · `detonar_psiquico` | 700 ms · runas | A magia sobe em coluna sob a célula. Os anéis de distorção avançam com anéis no rastro. Três ondas concêntricas se abrem no centro, entre cacos de vidro. Três anéis crescem na cabeça atingida. No acerto, cacos de vidro. Cinco colunas breves sobem em volta de uma cúpula. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L201) |
| Pilar profano · `detonar_trevas` | 700 ms · névoa escura | A magia sobe em coluna sob a célula e deixa uma erupção. O orbe de luz de reserva avança. Um dardo escuro traça a linha e faz sombra roxa irromper nas células. No acerto, fumaça escura e almas. Cinco colunas breves sobem em volta de uma cúpula. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L96) |

### Rastro

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Sulco de geada · `rastro_gelo` | 600 ms · flocos de geada e névoa fria | A magia avança rente ao chão e deixa uma trilha. O orbe de luz de reserva avança. No acerto, fragmentos de gelo e flocos de geada. Quatro pontos acendem em sequência da origem até o acerto. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L198) |
| Espiral de cinzas · `rastro_fogo` | 600 ms · chama e brasa | A magia avança em espiral e deixa uma trilha. O orbe de luz de reserva avança com brasas no rastro. No acerto, brasas. Quatro pontos acendem em sequência da origem até o acerto. | [fogo.ts](../src/render/vfx/familias/fogo.ts#L98) |

## Arsenal e ataques básicos

São os 45 IDs básicos das armas atuais. Os arremessos podem usar a imagem do equipamento em voo. O primeiro alvo recebe a silhueta completa do acerto. As raridades acrescentam brilho, marcas e onda final. O desenho de chão dos cajados também responde aos pulsos reais do solo. [Armas equipáveis](../src/data/armas.json) · [Silhuetas do acerto](../src/render/vfx/familias/armas.ts#L52) · [Rastros](../src/render/vfx/familias/rastros-do-arsenal.ts#L8) · [Arma em voo](../src/render/armas-em-voo.ts#L80) · [Solos](../src/render/solos-visual.ts)

### Lâminas e armas de mão

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Arco amplo · `basico_machado` | 560 ms · área telegrafada | O machado varre um cone. O primeiro acerto abre arco pesado e onda curta. Lascas e faíscas saltam nas vítimas. | [armas.ts](../src/render/vfx/familias/armas.ts#L151) |
| Estocada · `basico_lanca` | 520 ms · área telegrafada | Um risco fino liga a ponta da arma à vítima na linha. A estocada termina em clarão e fagulhas. | [armas.ts](../src/render/vfx/familias/armas.ts#L152) |
| Giro · `basico_montante` | 600 ms · alvo indicado | O primeiro acerto abre arco pesado e onda curta com poeira. O giro de área ocorre a cada terceiro golpe. | [armas.ts](../src/render/vfx/familias/armas.ts#L153) |
| Onda de corte · `basico_espada` | 504 ms · alvo indicado | Uma meia-lua se desprende da espada e atravessa a linha, deixando arcos menores pelo caminho. Faíscas abrem no contato. | [armas.ts](../src/render/vfx/familias/armas.ts#L154) |
| Tremor · `basico_maca` | 620 ms · área telegrafada | A pancada marca a primeira vítima com rachadura e onda de choque. Poeira sobe ao longo dos acertos na linha. | [armas.ts](../src/render/vfx/familias/armas.ts#L155) |
| Passo de investida · `basico_sabre` | 480 ms · alvo indicado | O portador avança e corta. Três riscos rápidos de lâmina e fagulhas ampliam o golpe curto. | [armas.ts](../src/render/vfx/familias/armas.ts#L156) |
| Arrasto · `basico_mangual` | 560 ms · alvo indicado | O impacto abre um arco pesado e uma onda com faíscas. O corpo atingido desliza no puxão. | [armas.ts](../src/render/vfx/familias/armas.ts#L157) |
| Riposta · `basico_rapieira` | 420 ms · alvo indicado | A estocada termina em clarão, faíscas e duas estrelas douradas. A janela de riposta é de 1 s. | [armas.ts](../src/render/vfx/familias/armas.ts#L158) |
| Golpe · `ataque_basico` | 504 ms · alvo indicado | A arma equipada varre para a frente com seu gesto de corte. O contato solta faíscas. Sem esse gesto de arma, o motor usa o arco curto do golpe genérico. | [combate.ts](../src/render/vfx/familias/combate.ts#L33) |

### Arcos

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Virote perfurante · `basico_besta` | 620 ms · alvo indicado | Virote escuro atravessa, deixando lascas curtas no ar. No impacto há um clarão com lascas escuras. | [armas.ts](../src/render/vfx/familias/armas.ts#L160) |
| Leque · `basico_composto` | 560 ms · alvo indicado | Três flechas abrem um leque de 30 graus. O rastro ondula e o impacto espalha lascas e gotas verdes. | [armas.ts](../src/render/vfx/familias/armas.ts#L161) |
| Salva · `basico_arcocurto` | 480 ms · alvo indicado | Três flechas avançam na mesma direção com pequeno recuo entre elas, deixando pares de faíscas curtas. O contato espalha lascas. | [armas.ts](../src/render/vfx/familias/armas.ts#L162) |
| Tiro parabólico · `basico_arco` | 560 ms · alvo indicado | Hastes translúcidas marcam o tiro. A flecha passa sobre corpos no percurso até a célula mirada. No fim, sobem lascas e poeira. | [armas.ts](../src/render/vfx/familias/armas.ts#L163) |
| Flecha teleguiada · `basico_elfico` | 520 ms · alvo indicado | Uma haste clara procura a vítima. Folhas caem no percurso e o acerto cintila. | [armas.ts](../src/render/vfx/familias/armas.ts#L164) |
| Flecha de tabela · `basico_chifre` | 520 ms · alvo indicado | A flecha muda de direção ao ricochetear. Fumaça curta desenha a rota, e o impacto levanta lascas e poeira. | [armas.ts](../src/render/vfx/familias/armas.ts#L165) |
| Flecha de estilhaço · `basico_arcoguerra` | 580 ms · alvo indicado | A flecha deixa brasas. O acerto espalha madeira e metal e lança três estilhaços secundários. | [armas.ts](../src/render/vfx/familias/armas.ts#L166) |
| Flecha que crava · `basico_arcocaca` | 520 ms · alvo indicado | Penas marcam o percurso. A flecha crava por 1,2 s junto à vítima, com lascas e penas no contato. | [armas.ts](../src/render/vfx/familias/armas.ts#L167) |
| Tiro · `tiro` | 504 ms · alvo indicado | A haste com pena segue reta, deixa uma pena curta para trás e se parte em lascas no alvo. | [combate.ts](../src/render/vfx/familias/combate.ts#L188) |

### Tomos

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Dardo encadeado · `basico_tomo` | 630 ms · brilho | O dardo rúnico voa, deixa símbolos e liga novos acertos. Um feixe fino e faíscas assinam o impacto. | [armas.ts](../src/render/vfx/familias/armas.ts#L169) |
| Runa · `basico_codice` | 600 ms · brilho | Uma runa se arma no chão e espera 700 ms antes do pulso. O acerto abre círculo luminoso, runa que encolhe, brasas e caracteres. | [armas.ts](../src/render/vfx/familias/armas.ts#L170) |
| Onda · `basico_mares` | 600 ms · brilho | Uma onda se propaga até o alvo do cone. No contato sai outra ondulação com gotas azuis. | [armas.ts](../src/render/vfx/familias/armas.ts#L171) |
| Orbe pulsante · `basico_estelar` | 650 ms · brilho | Um orbe dourado deixa estrelas pelo ar. Clarão e três pontos em órbita marcam o alvo. | [armas.ts](../src/render/vfx/familias/armas.ts#L172) |
| Feixe · `basico_prisma` | 650 ms · brilho | Um feixe direto e dois filetes laterais unem fonte e alvo. Cacos multicoloridos saltam no fim da linha. | [armas.ts](../src/render/vfx/familias/armas.ts#L173) |
| Dardo e imagem · `basico_espelhos` | 620 ms · brilho | Dois dardos seguem pelo mesmo rumo, um atrás do outro. No rastro há pares de estilhaços. Pontos orbitam o alvo atingido. | [armas.ts](../src/render/vfx/familias/armas.ts#L174) |
| Dardos orbitais · `basico_orbital` | 600 ms · brilho | Dardos deixam elos e cintilações no ar. A cada terceiro ataque, três saem em leque. No alvo, há luzes em órbita curta. | [armas.ts](../src/render/vfx/familias/armas.ts#L175) |
| Dardo do vazio · `basico_vazio` | 650 ms · brilho | Um dardo escuro arrasta fumaça arroxeada. O impacto brilha entre pontos em órbita e puxa os atingidos perto do centro. | [armas.ts](../src/render/vfx/familias/armas.ts#L176) |
| Dardo arcano · `dardo_arcano` | 630 ms · runas | O cristal facetado sai com núcleo luminoso e deixa pequenas runas girando no ar. Abre-se um clarão e o cristal solta estilhaços no alvo. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L22) |

### Cajados

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Solo que cresce · `basico_cajado` | 500 ms · sombra | O terreno abre no alvo com fumaça, lascas de osso e um osso que cresce. A área do solo acompanha seu crescimento. | [armas.ts](../src/render/vfx/familias/armas.ts#L178) |
| Solo da praga · `basico_praga` | 500 ms · sombra | O solo fumega na vítima. Três bolhas orbitam baixo e outras bolhas sobem do local. | [armas.ts](../src/render/vfx/familias/armas.ts#L179) |
| Meia-lua · `basico_foice` | 500 ms · sombra | O solo fuma e uma lâmina em meia-lua corta no sentido inverso junto ao alvo. | [armas.ts](../src/render/vfx/familias/armas.ts#L180) |
| Mãos da cova · `basico_cova` | 500 ms · sombra | Uma mão óssea rompe a terra sob o alvo com poeira, ossos e fumaça. | [armas.ts](../src/render/vfx/familias/armas.ts#L181) |
| Solo do lamento · `basico_lamento` | 500 ms · sombra | Uma onda de som se abre sobre solo enfumaçado e almas pálidas se desprendem. | [armas.ts](../src/render/vfx/familias/armas.ts#L182) |
| Solo que drena · `basico_sanguineo` | 500 ms · sombra | No chão fumegante surgem gotas vermelhas. Uma gota volta do alvo para o portador. | [armas.ts](../src/render/vfx/familias/armas.ts#L183) |
| Solo que persegue · `basico_espectro` | 500 ms · sombra | Uma alma se ergue no impacto. Fumaça, cristais gelados e o chão móvel marcam a perseguição. | [armas.ts](../src/render/vfx/familias/armas.ts#L184) |
| Solo da colheita · `basico_colheita` | 500 ms · sombra | Duas lâminas circulam a vítima entre fragmentos, fumaça e almas. | [armas.ts](../src/render/vfx/familias/armas.ts#L185) |
| Solo amaldiçoado · `solo_amaldicoado` | 500 ms · sombra | O solo se abre sob o alvo, com fissura, fumaça e um osso que emerge. Os pulsos seguintes acompanham o estado de solo. | [armas.ts](../src/render/vfx/familias/armas.ts#L186) |

### arremesso

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Chakram em ricochete · `basico_chakram` | 520 ms · alvo indicado | O disco gira e rebate, deixando elos circulares no ar. No contato a lâmina roda e faisca. | [armas.ts](../src/render/vfx/familias/armas.ts#L188) |
| Adaga de tabela · `basico_adaga` | 520 ms · alvo indicado | A adaga passa e rebate com um risco de corte curto atrás. Um corte giratório fecha o impacto. | [armas.ts](../src/render/vfx/familias/armas.ts#L189) |
| Machadinha em curva · `basico_machadinha` | 520 ms · alvo indicado | A machadinha curva em voo, deixa farpas e solta lascas quando bate. | [armas.ts](../src/render/vfx/familias/armas.ts#L190) |
| Shuriken em órbita · `basico_shuriken` | 520 ms · alvo indicado | O arremesso orbita por 1 s, com contatos a cada 250 ms, e retorna. Estrelas menores ficam no rastro e cacos azulados saem no impacto. | [armas.ts](../src/render/vfx/familias/armas.ts#L191) |
| Bumerangue que se divide · `basico_duplo` | 520 ms · alvo indicado | O bumerangue se subdivide, deixa pares de arcos no rastro e volta ao portador. Poeira e um pequeno giro marcam o contato. | [armas.ts](../src/render/vfx/familias/armas.ts#L192) |
| Arpéu · `basico_arpeu` | 520 ms · alvo indicado | Um gancho parte, com elos marcando a trajetória. A vítima arrastada acompanha a volta quando o puxão é aplicado. | [armas.ts](../src/render/vfx/familias/armas.ts#L193) |
| Bumerangue do falcão · `basico_falcoeiro` | 520 ms · alvo indicado | O arremesso gira com penas no trajeto e no impacto. | [armas.ts](../src/render/vfx/familias/armas.ts#L194) |
| Bumerangue serrilhado · `basico_serrilhado` | 520 ms · alvo indicado | A lâmina gira, perde estilhaços e solta gotas de sangue na vítima. | [armas.ts](../src/render/vfx/familias/armas.ts#L195) |
| Bumerangue · `bumerangue` | 520 ms · alvo indicado | A arma desenhada roda no voo de ida e volta, deixa arcos no ar e risca a vítima no contato. | [armas.ts](../src/render/vfx/familias/armas.ts#L196) |

## Ultimates por par de papéis

As 21 famílias são ações do medidor de ultimate. O par de papéis seleciona a família. Há uma runa circular de classe durante a preparação e, no uso, uma emissão adicional do evento de ultimate. A classe, a afinidade, o estilo, as etapas e as invocações podem alterar a sequência. Em algumas famílias o gesto da assinatura foi escrito para uma fase diferente da selecionada. [Catálogo de famílias](../src/data/ultimates.json) · [Círculo da ultimate](../src/render/vfx/diretor.ts#L140) · [Camada da classe](../src/render/vfx/classe-na-ultimate.ts)

### Famílias

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Aniquilação · `ult_aniquilacao` | 500 ms · brilho | Dois pontos luminosos orbitam o centro. Dois anéis se expandem e um clarão central cresce após 360 ms. No acerto, cintilações e runas. Deixa marca queimada nos primeiros acertos. Papéis de dano e dano. | [ultimates.ts](../src/render/vfx/familias/ultimates.ts#L30) |
| Execução presa · `ult_execucao_presa` | 300 ms · brilho | Uma lâmina alta cai sobre o centro enquanto as algemas fecham. Um corte branco desce sobre a vítima. No acerto, elos. Papéis de controle e dano. | [ultimates.ts](../src/render/vfx/familias/ultimates.ts#L45) |
| Sangria · `ult_sangria` | 300 ms · brilho | Dois cortes atravessam o centro em sentidos opostos. Gotas vermelhas se espalham. Gotas de sangue voam da vítima para o lançador. No acerto, fumaça e sombra. Deixa poça de sangue nos primeiros acertos. Papéis de cura e dano. | [ultimates.ts](../src/render/vfx/familias/ultimates.ts#L56) |
| Contragolpe · `ult_contragolpe` | 300 ms · brilho | Placas hexagonais fecham uma casca em torno de quem lança. No acerto, fagulhas metálicas e estilhaços. Papéis de dano e defesa. | [ultimates.ts](../src/render/vfx/familias/ultimates.ts#L71) |
| Cometa · `ult_cometa` | 300 ms · área telegrafada | Um traço luminoso marca o caminho e uma rocha cai na ponta, abrindo cratera e poeira. No acerto, pedras e poeira. Deixa rachadura nos primeiros acertos. Papéis de dano e mobilidade. | [ultimates.ts](../src/render/vfx/familias/ultimates.ts#L84) |
| Exército em fúria · `ult_exercito_em_furia` | 300 ms · brilho | Olhos vermelhos se abrem sobre até cinco células selecionadas na área. No acerto, almas e fagulhas metálicas. Papéis de dano e invocacao. | [ultimates.ts](../src/render/vfx/familias/ultimates.ts#L101) |
| Cárcere · `ult_carcere` | 500 ms · brilho | Doze barras caem sucessivamente e uma algema fecha no centro. No acerto, elos. Papéis de controle e controle. | [ultimates.ts](../src/render/vfx/familias/ultimates.ts#L115) |
| Santuário · `ult_santuario` | 300 ms · brilho | Um círculo gira sob a cúpula. Elos dourados percorrem a borda. No acerto, cintilações e folhas. Papéis de controle e cura. | [ultimates.ts](../src/render/vfx/familias/ultimates.ts#L126) |
| Fortaleza · `ult_fortaleza` | 300 ms · brilho | No lançamento, pedras e cintilações aparecem junto ao corpo. Deixa rachadura nos primeiros acertos. Papéis de controle e defesa. | [ultimates.ts](../src/render/vfx/familias/ultimates.ts#L138) |
| Armadilha viva · `ult_armadilha_viva` | 300 ms · brilho | Um arco corta a linha e pares de espinhos nascem atrás dele. No acerto, espinhos. Papéis de controle e mobilidade. | [ultimates.ts](../src/render/vfx/familias/ultimates.ts#L153) |
| Carcereiros · `ult_carcereiros` | 300 ms · brilho | Uma onda se abre e a rajada dispersa elos e almas pelas células. Uma algema desce e aperta a vítima. No acerto, elos e almas. Papéis de controle e invocacao. | [ultimates.ts](../src/render/vfx/familias/ultimates.ts#L168) |
| Renascer · `ult_renascer` | 300 ms · brilho | Duas asas abrem na origem, um pilar de luz desce e uma onda expande com penas. Uma coluna clara desce no alvo. No acerto, penas e cintilações. Papéis de cura e cura. | [ultimates.ts](../src/render/vfx/familias/ultimates.ts#L184) |
| Bastião · `ult_bastiao` | 300 ms · brilho | Três fileiras de placas orbitam em sentidos alternados ao redor de quem lança. Uma cúpula curta fecha sobre o alvo. No acerto, cintilações e fagulhas metálicas. Papéis de cura e defesa. | [ultimates.ts](../src/render/vfx/familias/ultimates.ts#L196) |
| Peregrino · `ult_peregrino` | 300 ms · brilho | Sete círculos rúnicos se acendem pela linha em sequência e deles brotam folhas. No acerto, folhas e cintilações. Papéis de cura e mobilidade. | [ultimates.ts](../src/render/vfx/familias/ultimates.ts#L207) |
| Guardiões · `ult_guardioes` | 300 ms · brilho | Três almas descem, brilham ao pousar e orbitam sobre o círculo. No acerto, almas e cintilações. Papéis de cura e invocacao. | [ultimates.ts](../src/render/vfx/familias/ultimates.ts#L221) |
| Inabalável · `ult_inabalavel` | 300 ms · brilho | Rochas giram junto ao corpo, um olho vermelho se abre e dois anéis de provocação se expandem. No acerto, pedras e fagulhas metálicas. Papéis de defesa e defesa. | [ultimates.ts](../src/render/vfx/familias/ultimates.ts#L233) |
| Avanço blindado · `ult_avanco_blindado` | 300 ms · área telegrafada | Três escudos avançam juntos. Uma onda abre na ponta e poeira sai do caminho. No acerto, fagulhas metálicas e poeira. Papéis de defesa e mobilidade. | [ultimates.ts](../src/render/vfx/familias/ultimates.ts#L246) |
| Muralha viva · `ult_muralha_viva` | 300 ms · brilho | Três placas se plantam em fila junto ao lançador por 1,2 s. No acerto, fagulhas metálicas e cintilações. Papéis de defesa e invocacao. | [ultimates.ts](../src/render/vfx/familias/ultimates.ts#L259) |
| Tempestade de passos · `ult_tempestade_de_passos` | 300 ms · alvo indicado | Um arco de lâmina alterna o sentido conforme o índice da vítima. No acerto, fagulhas metálicas. Papéis de mobilidade e mobilidade. | [ultimates.ts](../src/render/vfx/familias/ultimates.ts#L272) |
| Matilha · `ult_matilha` | 300 ms · brilho | Três rasgos de garra percorrem a linha, com poeira no rastro. No acerto, garras. Papéis de invocacao e mobilidade. | [ultimates.ts](../src/render/vfx/familias/ultimates.ts#L289) |
| Legião · `ult_legiao` | 300 ms · brilho | Um círculo rúnico gira. Oito mãos rompem o chão na borda, com névoa baixa e rachadura no centro. No acerto, almas e ossos. Deixa rachadura nos primeiros acertos. Papéis de invocacao e invocacao. | [ultimates.ts](../src/render/vfx/familias/ultimates.ts#L306) |

As **42 ações internas** deste inventário (24 auxiliares do arquivo de habilidades e 18 etapas/modificadores de ultimate) são lançadas pela fila de fases no uso normal. A espera vem do gatilho. O motor não emite nova preparação nem chama os desenhos de área e de lançamento no corpo para essas etapas sem entrega. O acerto por vítima, os estados, invocações, campos e deslocamentos reais continuam visíveis conforme os eventos emitidos. Uma exibição que chama a assinatura de área diretamente pode mostrar um efeito que o jogador não vê nessa fase. [Fila de fases](../src/combat/acao.ts#L449) · [Veículos convertidos em fases](../src/combat/fios-ultimate.ts#L116) · [Combos que agendam etapas](../src/combat/combos-assinados.ts#L116)

### Sete fases associadas às famílias

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Aniquilação (impacto) · `ult_aniquilacao_1` | Fase automática | No impacto elegível, o efeito libera cintilações. O primeiro impacto pode pedir tremor forte. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L150) |
| Execução presa (golpe) · `ult_execucao_presa_1` | Fase automática | Uma onda curta sacode o ponto da pancada e deixa uma rachadura. No impacto elegível, o efeito libera pedras e poeira. Os primeiros acertos deixam rachadura. Uma vítima elegível pode ser executada. O primeiro impacto pode pedir tremor forte. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L371) |
| Contragolpe (devolução) · `ult_contragolpe_1` | Fase automática | No impacto elegível, o efeito libera cacos de vidro. O dano previamente absorvido pode ser devolvido. Os corpos empurrados deslizam. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L233) |
| Cometa (cratera) · `ult_cometa_1` | Fase automática | No impacto elegível, o efeito libera pedras. Um campo pode permanecer na mira válida. O primeiro impacto pode pedir tremor forte. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L331) |
| Cárcere (correntes) · `ult_carcere_1` | Fase automática | Uma algema se fecha na vítima e a corrente luminosa aparece. No impacto elegível, o efeito libera brasas. Os primeiros acertos deixam marca queimada. A vítima fica imobilizada. | [corrente.ts](../src/render/vfx/familias/corrente.ts#L62) |
| Bastião (renovação) · `ult_bastiao_1` | Fase automática | Placas hexagonais fecham uma cúpula no alvo. No impacto elegível, o efeito libera cintilações. O alvo recebe escudo. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L262) |
| Tempestade de passos (salto) · `ult_tempestade_de_passos_1` | Fase automática | Um arco curto de arma corta a posição atingida. No impacto elegível, o efeito libera fagulhas metálicas. | [combate.ts](../src/render/vfx/familias/combate.ts#L33) |

### Nove etapas de classe e dois modificadores de eixos

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Invocação no fim do traço · `fusao_invocacao_no_fim` | Fase automática | No impacto elegível, o efeito libera almas. A criatura invocada aparece com seu anel de criação. Efeito complementar do par de eixos da ultimate. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L251) |
| Borda que prende · `fusao_borda` | Fase automática | Um gancho e seus elos se esticam entre a origem e a vítima e recolhem. No impacto elegível, o efeito libera fumaça. O alvo fica enraizado. Efeito complementar do par de eixos da ultimate. | [corrente.ts](../src/render/vfx/familias/corrente.ts#L43) |
| Glifos arcanos · `etapa_glifos_arcanos` | Fase automática | No impacto elegível, o efeito libera runas. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L88) |
| Círculo de restauração · `etapa_circulo_restauracao` | Fase automática | No impacto elegível, o efeito libera cintilações e folhas. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L279) |
| Barreira arcana · `etapa_barreira_arcana` | Fase automática | Placas hexagonais fecham uma cúpula no alvo. No impacto elegível, o efeito libera cintilações. O alvo recebe escudo. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L262) |
| Onda de lâminas · `etapa_onda_de_laminas` | Fase automática | No impacto elegível, o efeito libera fagulhas metálicas. Os corpos empurrados deslizam. | [combate.ts](../src/render/vfx/familias/combate.ts#L171) |
| Grito de guerra · `etapa_grito_de_guerra` | Fase automática | No impacto elegível, o efeito libera estrelas. O portador recebe velocidade. | [combate.ts](../src/render/vfx/familias/combate.ts#L90) |
| Parede de escudos · `etapa_parede_de_escudos` | Fase automática | No impacto elegível, o efeito libera fagulhas metálicas. O alvo recebe escudo. | [combate.ts](../src/render/vfx/familias/combate.ts#L160) |
| Saraivada · `etapa_saraivada` | Fase automática | No impacto elegível, o efeito libera lascas. | [combate.ts](../src/render/vfx/familias/combate.ts#L202) |
| Unguento do caçador · `etapa_unguento_do_cacador` | Fase automática | No impacto elegível, o efeito libera cintilações. O portador recebe velocidade. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L341) |
| Cerca de armadilhas · `etapa_cerca_de_armadilhas` | Fase automática | No impacto elegível, o efeito libera fagulhas metálicas e gotas de sangue. O alvo fica enraizado. | [combate.ts](../src/render/vfx/familias/combate.ts#L236) |

## Movimentos de classe

O jogo tem 20 entradas de movimento acionadas por comandos de classe. O deslocamento do corpo, a montaria, os rastros e a marca no chão seguem o estado do movimento. A Troca de companheiro também tem um registro de habilidade antiga listado adiante. [Comandos de movimento](../src/combat/movimento-classe.ts#L280) · [Corpo e montaria](../src/render/movimento/corpo-movimento.ts#L134) · [Rastros e marcas persistentes](../src/render/movimento/rastros-movimento.ts#L99)

| Classe | Movimento | Ação visível |
| --- | --- | --- |
| Aventureiro | `troca_de_companheiro` | O companheiro ativo troca de espécie. O falcão usa voo próprio e lobo e urso têm corpo e caminhada de quadrúpede. |
| Aventureiro | `falcao_carrega` | O falcão sobe sobre o Aventureiro e o leva pelos ombros. A figura pendurada oscila até o pouso. |
| Aventureiro | `lobo` | O Aventureiro assume pose de montar e o lobo galopa sob a sela, deixando poeira. |
| Aventureiro | `urso` | A figura monta mais alto no urso pesado. A silhueta maior da montaria e as passadas acompanham o deslocamento. |
| Aventureiro | `chamado` | A fera deixa a perseguição e volta para junto do dono. O retorno da entidade identifica a ordem. |
| Aventureiro | `arremesso` | O falcão solta o Aventureiro em pleno voo. O corpo descreve um salto em arco até uma célula de pouso. |
| Aventureiro | `disparada` | O lobo montado passa à velocidade de disparada. O deslocamento e as passadas sobre o rastro de poeira mostram a mudança. |
| Aventureiro | `contencao` | O Aventureiro desmonta. O urso permanece fazendo a contenção e a região recebe uma marca no chão. |
| Guerreiro | `salto_de_guerra` | O corpo inclina e descreve uma parábola até a célula de pouso. A queda abre rachaduras e um anel de poeira. |
| Guerreiro | `arremetida` | O corpo avança de uma vez, com rastro no ar e poeira na partida. |
| Guerreiro | `marcha_de_guerra` | O corpo adota a corrida enquanto se desloca e levanta poeira a cada passo. |
| Mago | `voo_arcano` | O Mago sobe, inclina o corpo em voo horizontal, oscila no ar e desce gradualmente no final. |
| Mago | `acelerar` | O ponto mirado recebe anéis que se fecham por traçado. Divisas e espirais começam a girar quando o círculo se forma. O chão se apaga ao terminar. |
| Mago | `ancora_runica` | Um totem permanece na origem com anel e sombra. A volta acende as duas pontas e deixa um traço na cor da afinidade. Aliados veem o limite. |
| Arqueiro | `chegada` | O Arqueiro se pendura numa corda visível. O corpo desce no meio de cada balanço e sobe nas pontas, relançando a corda pelo trajeto. |
| Arqueiro | `salto_atras` | O corpo se projeta para trás com deslize curto. A distância acompanha o marco. Quando a armadilha está liberada ela fica na saída. |
| Arqueiro | `camuflagem` | Folhas se soltam e o corpo assume tom esverdeado e baixa opacidade para si e aliados. O personagem some da visão hostil durante o efeito. |
| Necromante | `forma_de_nevoa` | O corpo e os servos acolhidos se desfazem numa única nuvem escura móvel. Cinzas escapam e os corpos reaparecem na saída. |
| Necromante | `troca_de_corpo` | O Necromante e o servo trocam de posição. Escuridão irrompe em ambas as pontas. |
| Necromante | `posto_dos_mortos` | O servo permanece sobre um chão escuro pulsante com cruz pálida. Aliados veem o limite. A troca produz escuridão nas duas posições. |

## Compatibilidade, criaturas e ações internas

O catálogo conserva definições para saves, habilidades de criaturas, reações e fases automáticas. A coluna de encaminhamento identifica a habilidade que um personagem atualizado recebe. Um ID antigo ainda referenciado em uma criatura mantém a ficha visual antiga quando o encontro usa aquele ID. [Migração da barra](../src/progression/habilidades-classe.ts#L40) · [Mapeamento das antigas gerais](../src/data/nucleos.json) · [Presets de criaturas](../src/data/inimigos.json)

### Dez exclusivas que saíram da barra

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Presa dupla · `presa_dupla` | 300 ms · alvo indicado | Dois cortes atravessam a vítima em sentidos contrários, separados por 90 ms. No acerto, gotas de sangue e penas. O falcão real entra, sai pelo lado e retorna cruzando o alvo. | [combate.ts](../src/render/vfx/familias/combate.ts#L385) |
| Troca de companheiro · `troca_de_companheiro` | Imediata | No lançamento, folhas e cintilações aparecem junto ao corpo. Penas orbitam por 600 ms e um feixe surge junto ao alvo. A troca atual é acionada pelo movimento homônimo, descrito na seção de mobilidade. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L351) |
| Corrente · `corrente` | 400 ms · fagulhas metálicas | Um gancho e seus elos se esticam entre a origem e a vítima e recolhem. No acerto, fumaça. | [corrente.ts](../src/render/vfx/familias/corrente.ts#L43) |
| Contragolpe · `contragolpe` | 100 ms · ativação no corpo | Um reflexo branco atravessa a lâmina e produz um clarão curto. Uma lâmina devolve um corte curto com reflexo branco. No acerto, fagulhas metálicas. O aparo confirmado produz clarão branco e pausa de impacto. O contra-ataque automático aplica partículas aos atingidos. | [combate.ts](../src/render/vfx/familias/combate.ts#L117) |
| Mente partida · `mente_partida` | 600 ms · runas | Os anéis de distorção avançam com anéis no rastro. Três anéis crescem na cabeça atingida. No acerto, cacos de vidro. Também consta em Bebedor. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L201) |
| Piscar · `piscar` | 100 ms · brilho | Um anel se contrai no ponto do corpo e solta cintilações. No acerto, runas. O corpo se desloca. O eco posterior solta estilhaços nos acertos, sem disparar seu anel de área ao ser agendado. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L68) |
| Armadilha de caça · `armadilha_de_caca` | 400 ms · área telegrafada | Mandíbulas dentadas abrem e fecham no centro. No acerto, fagulhas metálicas e gotas de sangue. | [combate.ts](../src/render/vfx/familias/combate.ts#L236) |
| Rolamento · `rolamento` | Imediata | Uma rajada de poeira e riscos acompanha a saída do corpo. No acerto, poeira. | [combate.ts](../src/render/vfx/familias/combate.ts#L263) |
| Lanças da escuridão · `dizimo_vital` | 700 ms · névoa escura | No lançamento, fumaça escura e almas aparecem junto ao corpo. Durante o preparo, há um círculo escuro sob o lançador. Cada morto que lança desencadeia uma linha de espinhos que irrompem até a ponta. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L53) |
| Garras do ossuário · `garras_do_ossuario` | 400 ms · névoa escura | Mãos ósseas brotam em vários pontos da área. No acerto, ossos e fumaça escura. Mãos na região, com osso e névoa no acerto. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L36) |

### Gerais ativas com ID de migração

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Seta arcana · `seta_arcana` | 600 ms · runas | A seta rúnica avança com runas no rastro. No acerto, runas e cacos arcanos. Na migração do personagem passa a `projetil_raio`. Também consta em Piromante profano. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L31) |
| Explosão · `explosao` | 900 ms · chama e brasa | O centro incendeia, a fumaça sobe e um anel de calor corre pelo chão. No acerto, brasas. Na migração do personagem passa a `explosao_fogo`. | [fogo.ts](../src/render/vfx/familias/fogo.ts#L73) |
| Curar · `curar` | 700 ms · cintilações | Uma faixa de luz desce e o anel segue o alvo curado por meio segundo. No acerto, luz descendente, folhas e cintilações. Na migração do personagem passa a `cura_sagrado`. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L248) |
| Golpe atordoante · `golpe_atordoante` | 600 ms · alvo indicado | Há clarão branco e três estrelas giram acima da vítima por 1,1 s. No acerto, estrelas e fagulhas metálicas. Na migração do personagem passa a `prisao_psiquico`. Também consta em Fagulheiro e Quebra-gelo e outros. | [combate.ts](../src/render/vfx/familias/combate.ts#L39) |
| Investida · `investida` | 350 ms · área telegrafada | Riscos de luz correm em linha à frente enquanto a origem levanta vento e poeira. No acerto, poeira e fagulhas metálicas. Na migração do personagem passa a `investida_fisico`. Também consta em Quebra-gelo e Galgo do Vendaval. | [combate.ts](../src/render/vfx/familias/combate.ts#L55) |
| Bola de fogo · `bola_de_fogo` | 1000 ms · chama e brasa | Uma esfera em chamas descreve um arco até a mira e explode com fumaça e anel de calor. No acerto, brasas. Na migração do personagem passa a `projetil_fogo`. Também consta em Pregador e Dragão da Fornalha e outros. | [fogo.ts](../src/render/vfx/familias/fogo.ts#L45) |
| Barreira · `barreira` | 300 ms · cintilações | Placas hexagonais fecham uma cúpula no alvo. No acerto, cintilações. Na migração do personagem passa a `escudo_sagrado`. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L262) |
| Flecha venenosa · `flecha_venenosa` | 500 ms · alvo indicado | A flecha de madeira avança com penas no rastro. No acerto, lascas. A variante acrescenta bolhas. Na migração do personagem passa a `maldicao_veneno`. | [combate.ts](../src/render/vfx/familias/combate.ts#L188) |
| Troca sombria · `troca_sombria` | 300 ms · brilho | Duas fendas abrem nas pontas com um traço ligando as posições. No acerto, fumaça escura e almas. Na migração do personagem passa a `recuo_psiquico`. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L241) |
| Chuva de estrelas · `chuva_de_estrelas` | 700 ms · cintilações | Estrelas caem na diagonal sobre pontos da área e cintilam ao tocar o chão. No acerto, cintilações. Na migração do personagem passa a `explosao_sagrado`. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L324) |
| Estaca de pedra · `estaca_de_pedra` | 500 ms · pedras e poeira | A ponta rochosa avança com poeira no rastro. Uma ponta rochosa emerge sob o alvo. No acerto, pedras e poeira. Deixa rachadura nos primeiros acertos. Na migração do personagem passa a `prisao_terra`. Também consta em Colosso de Geodo. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L288) |
| Abalo sísmico · `abalo_sismico` | 500 ms · poeira | O chão racha, pedras saltam e um anel de pó se expande. No acerto, pedras. Na migração do personagem passa a `nova_terra`. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L302) |
| Muralha de pedra · `muralha_de_pedra` | 500 ms · poeira | Blocos emergem em fileira perto do lançador e soltam poeira. No acerto, pedras. Blocos marrons persistem nas células válidas da mira por 5 s. Na migração do personagem passa a `muro_terra`. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L317) |
| Passo sombrio · `passo_sombrio` | 350 ms · sombra | Um anel de sombra se fecha no corpo e solta fumaça e almas. No acerto, fumaça escura. Na migração do personagem passa a `recuo_trevas`. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L224) |
| Punhal das sombras · `punhal_das_sombras` | 500 ms · sombra | Um corte de sombra atravessa a posição entre névoa e faíscas. No acerto, fumaça escura e faíscas. A variante acrescenta laminas. Na migração do personagem passa a `dreno_trevas`. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L202) |
| Véu da noite · `veu_da_noite` | 500 ms · sombra | Fumaça sobe sobre o corpo e escurece a silhueta. No acerto, fumaça escura. Na migração do personagem passa a `postura_trevas`. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L233) |
| Lança radiante · `lanca_radiante` | 500 ms · cintilações | O feixe luminoso avança com cintilações no rastro. Um feixe liga a primeira vítima à origem e há clarão na ponta. No acerto, cintilações. Na migração do personagem passa a `feixe_sagrado`. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L293) |
| Círculo de amparo · `circulo_de_amparo` | 500 ms · cintilações | Um glifo gira no chão durante 1,2 s, com folhas e luz ascendente. No acerto, cintilações e folhas. A zona tática na mira desenha contorno verde com selo enquanto durar. Na migração do personagem passa a `campo_sagrado`. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L279) |
| Purificação · `purificacao` | 500 ms · cintilações | Um feixe se ergue pelo corpo em meio a brilho e fumaça que se dispersa. No acerto, cintilações e fumaça. Na migração do personagem passa a `cura_veneno`. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L270) |
| Dardo tóxico · `dardo_toxico` | 500 ms · bolhas | A gota tóxica avança com gotas no rastro. No acerto, bolhas. Deixa poça de veneno nos primeiros acertos. Na migração do personagem passa a `dreno_veneno`. Também consta em Tecelã do Vazio. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L384) |
| Névoa venenosa · `nevoa_venenosa` | 500 ms · bolhas | Uma nuvem baixa se espalha ao redor do corpo e libera bolhas. No acerto, bolhas. A zona tática persistente usa grade esverdeada com bolhas na mira. Na migração do personagem passa a `campo_veneno`. Também consta em Gosminho e Dragão Fermentado. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L393) |
| Corte dilacerante · `corte_dilacerante` | 500 ms · brilho | Três cortes alternam o sentido em rápida sucessão. No acerto, gotas de sangue. Deixa poça de sangue nos primeiros acertos. Na migração do personagem passa a `armadilha_fisico`. Também consta em Fagulheiro e Galgo do Vendaval. | [combate.ts](../src/render/vfx/familias/combate.ts#L140) |
| Postura de aparo · `postura_de_aparo` | 300 ms · brilho | A lâmina clareia na guarda, solta cintilações e termina em clarão. No acerto, fagulhas metálicas. Na migração do personagem passa a `postura_terra`. | [combate.ts](../src/render/vfx/familias/combate.ts#L151) |
| Onda de repulsão · `onda_de_repulsao` | 500 ms · runas | Três arcos se alargam da origem à mira, com faíscas em leque. No acerto, cacos de vidro. Na migração do personagem passa a `explosao_fisico`. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L233) |
| Dissipar · `dissipar` | 500 ms · brilho | Uma onda clara varre a área enquanto caem vidro e runas. No acerto, cacos de vidro. Na migração do personagem passa a `maldicao_sagrado`. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L112) |
| Runa amplificadora · `runa_amplificadora` | 500 ms · runas | Um círculo grande se acende sob quem lança. Quatro runas sobem em sequência. No acerto, runas. Na migração do personagem passa a `grito_sagrado`. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L99) |
| Impulso · `impulso` | 200 ms · brilho | Uma onda se expande dos pés e deixa riscos em espiral. No acerto, faíscas. Na migração do personagem passa a `investida_raio`. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L190) |
| Rastro ígneo · `rastro_igneo` | 150 ms · brilho | Pegadas curtas se acendem junto ao lançador, com brasas. No acerto, chama e brasa. Na migração do personagem passa a `investida_fogo`. | [fogo.ts](../src/render/vfx/familias/fogo.ts#L145) |
| Anel de chamas · `anel_de_chamas` | 400 ms · brasas | Um círculo de chamas sobe e pulsa para fora. No acerto, brasas. Na migração do personagem passa a `muro_fogo`. | [fogo.ts](../src/render/vfx/familias/fogo.ts#L112) |
| Incinerar · `incinerar` | 500 ms · chama e brasa | Uma coluna de fogo sobe no ponto atingido. No acerto, brasas. Deixa marca queimada nos primeiros acertos. Na migração do personagem passa a `marca_fogo`. | [fogo.ts](../src/render/vfx/familias/fogo.ts#L130) |
| Seiva corrosiva · `seiva_corrosiva` | 200 ms · brilho | Ácido escorre ao longo do corpo e pinga no chão. No acerto, gosma e bolhas. Na migração do personagem passa a `escudo_raio`. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L407) |
| Pedregulho · `pedregulho` | 600 ms · pedras | Uma rocha atravessa a linha cercada de poeira e lascas. No acerto, pedras e poeira. Na migração do personagem passa a `investida_terra`. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L271) |
| Asas da aurora · `asas_da_aurora` | 200 ms · brilho | Duas asas abrem junto ao alvo, batem uma vez e somem. No acerto, cintilações e penas. Na migração do personagem passa a `cura_fogo`. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L309) |
| Agulha mental · `agulha_mental` | 300 ms · brilho | A agulha de luz avança com faíscas no rastro. Uma onda fina abre em torno da perfuração. No acerto, cacos de vidro. Na migração do personagem passa a `marca_psiquico`. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L216) |
| Telecinese · `telecinese` | 300 ms · brilho | Cacos giram em volta do alvo e um anel aperta a silhueta. No acerto, cacos de vidro. Na migração do personagem passa a `prisao_trevas`. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L224) |
| Presságio · `pressagio` | 150 ms · brilho | Um olho se abre acima do corpo enquanto cinco pontos giram em volta. No acerto, cintilações. Na migração do personagem passa a `recuo_fisico`. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L181) |

### Passivas históricas

| Nome e ID | Como aparece | Encaminhamento da migração |
| --- | --- | --- |
| Pele de pedra · `pele_de_pedra` | Passiva defensiva. Modifica o portador ou seu próximo efeito durante o combate, sem uma conjuração própria. | `escudo_terra` |
| Tenacidade · `tenacidade` | Passiva defensiva. Modifica o portador ou seu próximo efeito durante o combate, sem uma conjuração própria. | `grito_fisico` |
| Disciplina marcial · `disciplina_marcial` | Passiva ofensiva. Modifica o portador ou seu próximo efeito durante o combate, sem uma conjuração própria. | `grito_fisico` |
| Fluxo restaurador · `fluxo_restaurador` | Passiva ofensiva. Modifica o portador ou seu próximo efeito durante o combate, sem uma conjuração própria. | `cura_fisico` |
| Couraça treinada · `couraca_treinada` | Passiva defensiva. Modifica o portador ou seu próximo efeito durante o combate, sem uma conjuração própria. | `escudo_terra` |
| Manto rúnico · `manto_runico` | Passiva defensiva. Modifica o portador ou seu próximo efeito durante o combate, sem uma conjuração própria. | `escudo_gelo` |
| Foco arcano · `foco_arcano` | Passiva ofensiva. Modifica o portador ou seu próximo efeito durante o combate, sem uma conjuração própria. | `feixe_raio` |
| Sangue quente · `sangue_quente` | Passiva defensiva. Modifica o portador ou seu próximo efeito durante o combate, sem uma conjuração própria. | `postura_fogo` |
| Brasa interior · `brasa_interior` | Passiva ofensiva. Modifica o portador ou seu próximo efeito durante o combate, sem uma conjuração própria. | `campo_fogo` |
| Imunidade adquirida · `imunidade_adquirida` | Passiva defensiva. Modifica o portador ou seu próximo efeito durante o combate, sem uma conjuração própria. | `cura_veneno` |
| Toxinas potentes · `toxinas_potentes` | Passiva ofensiva. Modifica o portador ou seu próximo efeito durante o combate, sem uma conjuração própria. | `chuva_veneno` |
| Peso da rocha · `peso_da_rocha` | Passiva ofensiva. Modifica o portador ou seu próximo efeito durante o combate, sem uma conjuração própria. | `nova_terra` |
| Silhueta esquiva · `silhueta_esquiva` | Passiva defensiva. Modifica o portador ou seu próximo efeito durante o combate, sem uma conjuração própria. | `recuo_gelo` |
| Golpe traiçoeiro · `golpe_traicoeiro` | Passiva ofensiva. Modifica o portador ou seu próximo efeito durante o combate, sem uma conjuração própria. | `marca_trevas` |
| Graça · `graca` | Passiva defensiva. Modifica o portador ou seu próximo efeito durante o combate, sem uma conjuração própria. | `cura_sagrado` |
| Zelo · `zelo` | Passiva ofensiva. Modifica o portador ou seu próximo efeito durante o combate, sem uma conjuração própria. | `grito_sagrado` |
| Mente blindada · `mente_blindada` | Passiva defensiva. Modifica o portador ou seu próximo efeito durante o combate, sem uma conjuração própria. | `maldicao_psiquico` |
| Pressão mental · `pressao_mental` | Passiva ofensiva. Modifica o portador ou seu próximo efeito durante o combate, sem uma conjuração própria. | `explosao_psiquico` |

### Ações auxiliares usadas por habilidades, leituras e combos

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Brado (onda) · `brado_onda` | Fase automática | No impacto elegível, o efeito libera poeira. Os corpos empurrados deslizam. | [combate.ts](../src/render/vfx/familias/combate.ts#L98) |
| Brado (onda no Frenesi) · `brado_onda_frenesi` | Fase automática | No impacto elegível, o efeito libera poeira. A variante acrescenta sangue. Os corpos empurrados deslizam. | [combate.ts](../src/render/vfx/familias/combate.ts#L98) |
| Contragolpe (arco) · `contragolpe_arco` | Fase automática | No impacto elegível, o efeito libera fagulhas metálicas e gotas de sangue. | [combate.ts](../src/render/vfx/familias/combate.ts#L130) |
| Contragolpe (giro) · `contragolpe_giro` | Fase automática | No impacto elegível, o efeito libera fagulhas metálicas e gotas de sangue. A variante acrescenta faiscas. | [combate.ts](../src/render/vfx/familias/combate.ts#L79) |
| Eco do Piscar · `piscar_eco` | Fase automática | No impacto elegível, o efeito libera cacos arcanos. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L77) |
| Presa dupla (falcão) · `presa_dupla_falcao` | Fase automática | Dois cortes atravessam a vítima em sentidos contrários, separados por 90 ms. No impacto elegível, o efeito libera gotas de sangue e penas. A variante acrescenta penas. | [combate.ts](../src/render/vfx/familias/combate.ts#L385) |
| Anel de chamas (pulso) · `anel_de_chamas_pulso` | Fase automática | No impacto elegível, o efeito libera brasas. A variante acrescenta brasas. Os corpos empurrados deslizam. | [fogo.ts](../src/render/vfx/familias/fogo.ts#L112) |
| Estouro · `leitura_estouro` | Fase automática | No impacto elegível, o efeito libera cintilações. O primeiro impacto pode pedir tremor forte. Etapa automática da leitura ou do combo que a convocou. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L150) |
| Golpe em área · `leitura_golpe_area` | Fase automática | No impacto elegível, o efeito libera cintilações. O primeiro impacto pode pedir tremor forte. Etapa automática da leitura ou do combo que a convocou. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L150) |
| Hesitação · `leitura_hesitacao` | Fase automática | No impacto elegível, o efeito libera cintilações. A vítima entra em hesitação. O primeiro impacto pode pedir tremor forte. Etapa automática da leitura ou do combo que a convocou. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L150) |
| Medo · `leitura_medo` | Fase automática | No impacto elegível, o efeito libera cintilações. A vítima recua em medo. O primeiro impacto pode pedir tremor forte. Etapa automática da leitura ou do combo que a convocou. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L150) |
| Provocação · `leitura_provocar` | Fase automática | No impacto elegível, o efeito libera cintilações. A provocação é aplicada à vítima. O primeiro impacto pode pedir tremor forte. Etapa automática da leitura ou do combo que a convocou. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L150) |
| Onda da runa · `leitura_onda_runa` | Fase automática | No impacto elegível, o efeito libera cintilações. O primeiro impacto pode pedir tremor forte. Etapa automática da leitura ou do combo que a convocou. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L150) |
| Revelação · `leitura_revelar` | Fase automática | No impacto elegível, o efeito libera cintilações. O estado de marca fica ativo na vítima. O primeiro impacto pode pedir tremor forte. Etapa automática da leitura ou do combo que a convocou. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L150) |
| Contágio · `leitura_contagio` | Fase automática | No impacto elegível, o efeito libera cintilações. A vítima passa a sofrer o veneno. O primeiro impacto pode pedir tremor forte. Etapa automática da leitura ou do combo que a convocou. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L150) |
| Detonação · `leitura_detonar` | Fase automática | No impacto elegível, o efeito libera cintilações. Um servo elegível é consumido e o dano é resolvido nos hostis em torno dele. O primeiro impacto pode pedir tremor forte. Etapa automática da leitura ou do combo que a convocou. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L150) |
| Atração · `leitura_atrair` | Fase automática | No impacto elegível, o efeito libera cintilações. Os corpos puxados deslizam. O primeiro impacto pode pedir tremor forte. Etapa automática da leitura ou do combo que a convocou. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L150) |
| Armadilha em linha · `leitura_armadilha` | Fase automática | No impacto elegível, o efeito libera cintilações. O círculo da armadilha é criado na célula elegível. O primeiro impacto pode pedir tremor forte. Etapa automática da leitura ou do combo que a convocou. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L150) |
| Feras que voltam · `leitura_feras_voltam` | Fase automática | No impacto elegível, o efeito libera cintilações. A criatura invocada aparece com seu anel de criação. O primeiro impacto pode pedir tremor forte. Etapa automática da leitura ou do combo que a convocou. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L150) |
| Sombra rápida · `leitura_sombra` | Fase automática | No impacto elegível, o efeito libera cintilações. O portador recebe velocidade. O portador ganha passagem fantasma. O véu se aplica ao portador. O primeiro impacto pode pedir tremor forte. Etapa automática da leitura ou do combo que a convocou. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L150) |
| Golpe do Ceifador · `leitura_golpe_ceifador` | Fase automática | No impacto elegível, o efeito libera cintilações. O primeiro impacto pode pedir tremor forte. Etapa automática da leitura ou do combo que a convocou. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L150) |
| Saraivada central · `combo_saraivada_central` | Fase automática | No impacto elegível, o efeito libera cintilações. O primeiro impacto pode pedir tremor forte. Etapa automática da leitura ou do combo que a convocou. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L150) |
| Míssil do orbe · `combo_missil_do_orbe` | Fase automática | No impacto elegível, o efeito libera cintilações. O primeiro impacto pode pedir tremor forte. Etapa automática da leitura ou do combo que a convocou. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L150) |
| Pulso do orbe · `combo_pulso_orbe` | Fase automática | No impacto elegível, o efeito libera cintilações. O primeiro impacto pode pedir tremor forte. Etapa automática da leitura ou do combo que a convocou. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L150) |

### Ataques de criaturas, servos e outras definições

| Habilidade e ID | Preparo | Desenho durante a ação | Fonte visual |
| --- | --- | --- | --- |
| Golpe · `golpe` | 600 ms · alvo indicado | Um arco curto de arma corta a posição atingida. No acerto, fagulhas metálicas. Também consta em Fagulheiro e Colosso de Geodo e outros. | [combate.ts](../src/render/vfx/familias/combate.ts#L33) |
| Raio · `raio` | 504 ms · faíscas elétricas | Os arcos elétricos avançam com arcos elétricos no rastro. Um relâmpago ramificado liga a fonte à vítima e termina em clarão. No acerto, descargas elétricas. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L41) |
| Flecha · `flecha` | 700 ms · alvo indicado | A flecha de madeira avança com penas no rastro. No acerto, lascas. Também consta em Arqueiro de Osso e Flecha-âncora e outros. | [combate.ts](../src/render/vfx/familias/combate.ts#L188) |
| Marca sombria · `marca_de_area` | 1200 ms · névoa escura | Um símbolo pulsa no chão e se abre em sombra. No acerto, fumaça escura e almas. Também consta em Pregador e Arauto Caído e outros. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L289) |
| Golpe demoníaco · `golpe_demoniaco` | 700 ms · alvo indicado | Um corte de sombra atravessa a posição entre névoa e faíscas. No acerto, fumaça escura e faíscas. Também consta em Arauto Caído e Dragão das Ruínas e outros. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L202) |
| Teia · `teia` | 504 ms · brilho | A rede avança com pontos no rastro. A rede se abre e gruda sobre a vítima. No acerto, fumaça. Também consta em Tecelã do Vazio. | [combate.ts](../src/render/vfx/familias/combate.ts#L278) |
| Golpe viscoso · `golpe_viscoso` | 600 ms · alvo indicado | Gosma verde se espalha na pancada. No acerto, bolhas. Deixa poça de veneno nos primeiros acertos. Também consta em Gosminho e Mãe-Colmeia. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L415) |
| Golpe pesado · `golpe_pesado` | 600 ms · alvo indicado | Uma onda curta sacode o ponto da pancada e deixa uma rachadura. No acerto, pedras e poeira. Deixa rachadura nos primeiros acertos. Também consta em Quebra-gelo e Cavaleiro da morte e outros. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L371) |
| Raio vampírico · `raio_vampirico` | 504 ms · gotas de sangue | A gota de sangue avança com gotas de sangue no rastro. Quatro gotas vermelhas voltam da primeira vítima para a fonte em 360 ms. No acerto, gotas de sangue. Deixa poça de sangue nos primeiros acertos. Também consta em Bruxa dos Sonhos e Necromante Ancestral e outros. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L211) |
| Chamar lacaios · `invocar_lacaios` | 900 ms · anel | Um círculo abre sob quem conjura e uma coluna de luz sobe. No acerto, almas. Também consta em Arauto Caído e Rei das Fagulhas. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L251) |
| Armar teia · `armar_teia` | 800 ms · fumaça | Fios de teia se estendem e desenham a rede no chão. Também consta em Tecelã do Vazio e Bruxa dos Sonhos. | [combate.ts](../src/render/vfx/familias/combate.ts#L286) |
| Toque funesto · `toque_funesto` | 450 ms · névoa escura | O crânio translúcido avança com fumaça escura e almas no rastro. O crânio se abre em almas e névoa. No acerto, almas e fumaça escura. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L25) |
| Erguer ossuário · `invocar_ossuario` | 900 ms · anel | Um círculo abre sob quem conjura e uma coluna de luz sobe. No acerto, almas. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L251) |
| Pedra arremessada · `pedra_arremessada` | 750 ms · pedras | A flecha de reserva avança com esteira no rastro. No acerto, pedras e poeira. Também consta em Fundeiro e Monarca de Geodo. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L271) |
| Salto do duende · `salto_do_duende` | 550 ms · poeira | Na mira se abrem uma onda e uma rachadura de 3 s. Poeira e rochas saltam no tremor. No acerto, pedras. Também consta em Saltafaísca. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L331) |
| Runa do medroso · `runa_do_medroso` | 150 ms · fumaça | Minas caem e piscam antes de soltar estilhaços. No acerto, fagulhas metálicas. Também consta em Riscador. | [combate.ts](../src/render/vfx/familias/combate.ts#L294) |
| Rajada · `rajada` | 700 ms · riscos de vento | Arcos de vento, folhas e poeira avançam em leque da origem até a mira. No acerto, folhas. Também consta em Ciclonista e O Apagador e outros. | [vento.ts](../src/render/vfx/familias/vento.ts#L83) |
| Caco de vidro · `caco_de_vidro` | 600 ms · alvo indicado | A flecha de reserva avança. Um arco curto de arma corta a posição atingida. No acerto, fagulhas metálicas. Também consta em Vidraceiro. | [combate.ts](../src/render/vfx/familias/combate.ts#L33) |
| Inspirar · `inspirar_fornalha` | 200 ms · runas | Três arcos se alargam da origem à mira, com faíscas em leque. No acerto, cacos de vidro. Também consta em Fornalheiro. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L233) |
| Sopro da fornalha · `soprar_fornalha` | 600 ms · chama e brasa | O centro incendeia, a fumaça sobe e um anel de calor corre pelo chão. No acerto, brasas. Também consta em Fornalheiro. | [fogo.ts](../src/render/vfx/familias/fogo.ts#L73) |
| Toque silente · `toque_silente` | 600 ms · brilho | Um arco curto de arma corta a posição atingida. No acerto, fagulhas metálicas. Também consta em Silente. | [combate.ts](../src/render/vfx/familias/combate.ts#L33) |
| Estilhaço gélido · `estilhaco_gelido` | 600 ms · flocos de geada | O cristal de gelo avança com flocos de geada no rastro. No acerto, fragmentos de gelo e flocos de geada. Deixa geada nos primeiros acertos. Também consta em Escultor de Geada. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L170) |
| Erguer estátua · `erguer_estatua` | 800 ms · brilho | Um círculo abre sob quem conjura e uma coluna de luz sobe. No acerto, almas. Também consta em Escultor de Geada. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L251) |
| Faísca da bobina · `faisca_da_bobina` | 600 ms · faíscas elétricas | Os arcos elétricos avançam com arcos elétricos no rastro. Um relâmpago ramificado liga a fonte à vítima e termina em clarão. No acerto, descargas elétricas. Também consta em Bobinadora e Maquinista Voltaico. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L41) |
| Sorver · `sorver_seiva` | 600 ms · gotas de sangue | A gota de sangue avança com gotas de sangue no rastro. Quatro gotas vermelhas voltam da primeira vítima para a fonte em 360 ms. No acerto, gotas de sangue. Deixa poça de sangue nos primeiros acertos. Também consta em Bebedor. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L211) |
| Cogumelo-bomba · `cogumelo_bomba` | 600 ms · brilho | No acerto, fagulhas metálicas. Também consta em Esporeiro. | [combate.ts](../src/render/vfx/familias/combate.ts#L294) |
| Cogumelo-bomba de estouro rápido · `cogumelo_bomba_rapido` | 600 ms · brilho | No acerto, fagulhas metálicas. Também consta em Esporeiro. | [combate.ts](../src/render/vfx/familias/combate.ts#L294) |
| Picadas · `picadas` | 600 ms · alvo indicado | Um arco curto de arma corta a posição atingida. No acerto, fagulhas metálicas. Também consta em Enxame. | [combate.ts](../src/render/vfx/familias/combate.ts#L33) |
| Mordida faminta · `mordida_faminta` | 600 ms · alvo indicado | Um arco curto de arma corta a posição atingida. No acerto, fagulhas metálicas. Também consta em Faminto e Sombra roubada. | [combate.ts](../src/render/vfx/familias/combate.ts#L33) |
| Bocejo · `bocejo` | 700 ms · runas | Três arcos se alargam da origem à mira, com faíscas em leque. No acerto, cacos de vidro. Também consta em Sonequinha. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L233) |
| Lasca de espelho · `lasca_de_espelho` | 600 ms · flocos de geada | O cristal de gelo avança com flocos de geada no rastro. No acerto, fragmentos de gelo e flocos de geada. Deixa geada nos primeiros acertos. Também consta em Espelhante e Rei das Máscaras. | [elementos.ts](../src/render/vfx/familias/elementos.ts#L170) |
| Fio cortante · `fio_cortante` | 600 ms · gotas de sangue | A gota de sangue avança com gotas de sangue no rastro. Quatro gotas vermelhas voltam da primeira vítima para a fonte em 360 ms. No acerto, gotas de sangue. Deixa poça de sangue nos primeiros acertos. Também consta em Marionetista. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L211) |
| Olho do obelisco · `olho_do_obelisco` | 600 ms · runas | A seta rúnica avança com runas no rastro. No acerto, runas e cacos arcanos. Também consta em Obelisco Vigia. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L31) |
| Faísca de vela · `faisca_de_vela` | 600 ms · cintilações | O feixe luminoso avança com cintilações no rastro. Um feixe liga a primeira vítima à origem e há clarão na ponta. No acerto, cintilações. Também consta em Candelinha. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L293) |
| Pregação · `pregacao` | 2500 ms · cintilações | O glifo gira no chão por 1,2 s e emite cintilações e folhas. No acerto, cintilações e folhas. Também consta em Pregador. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L279) |
| Flagelo · `flagelo` | 600 ms · alvo indicado | Um arco curto de arma corta a posição atingida. No acerto, fagulhas metálicas. Também consta em Penitente. | [combate.ts](../src/render/vfx/familias/combate.ts#L33) |
| Sopro de pluma · `sopro_de_pluma` | 600 ms · riscos de vento | No acerto, folhas. Também consta em Pluminha. | [vento.ts](../src/render/vfx/familias/vento.ts#L83) |
| Flecha de vento · `flecha_de_vento` | 600 ms · alvo indicado | A flecha de reserva avança. Um arco curto de arma corta a posição atingida. No acerto, fagulhas metálicas. Também consta em Velejador e Almirante dos Ventos. | [combate.ts](../src/render/vfx/familias/combate.ts#L33) |
| Lufada · `lufada` | 600 ms · riscos de vento | O orbe de luz de reserva avança. No acerto, folhas. Também consta em Ciclonista. | [vento.ts](../src/render/vfx/familias/vento.ts#L83) |
| Toque glacial · `toque_glacial` | 600 ms · brilho | Um arco curto de arma corta a posição atingida. No acerto, fagulhas metálicas. Também consta em Imperatriz das Estátuas. | [combate.ts](../src/render/vfx/familias/combate.ts#L33) |
| Toque do vazio · `toque_do_vazio` | 600 ms · brilho | Um arco curto de arma corta a posição atingida. No acerto, fagulhas metálicas. Também consta em O Apagador. | [combate.ts](../src/render/vfx/familias/combate.ts#L33) |
| Raio do juízo · `raio_do_juizo` | 600 ms · cintilações | O feixe luminoso avança com cintilações no rastro. Um feixe liga a primeira vítima à origem e há clarão na ponta. No acerto, cintilações. Também consta em Hierofante. | [arcano.ts](../src/render/vfx/familias/arcano.ts#L293) |
| Garra · `garra_de_harpia` | 600 ms · alvo indicado | Um arco curto de arma corta a posição atingida. No acerto, fagulhas metálicas. Também consta em Harpia Soberana. | [combate.ts](../src/render/vfx/familias/combate.ts#L33) |
| Chamar fundeiros · `chamar_pedras` | 900 ms · brilho | Um círculo abre sob quem conjura e uma coluna de luz sobe. No acerto, almas. Também consta em Dragão das Ruínas. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L251) |
| Chamar enxame · `chamar_enxame` | 900 ms · brilho | Um círculo abre sob quem conjura e uma coluna de luz sobe. No acerto, almas. Também consta em Mãe-Colmeia. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L251) |
| Chamar escultores · `chamar_escultores` | 900 ms · brilho | Um círculo abre sob quem conjura e uma coluna de luz sobe. No acerto, almas. Também consta em Imperatriz das Estátuas. | [trevas.ts](../src/render/vfx/familias/trevas.ts#L251) |

## Habilidades procedurais por semente

O gerador resolve `g_<semente>_<nível>` sob demanda. No checkout, sorteia fogo, gelo, raio, veneno ou psíquico, com seis formas por elemento. Os 30 campos abaixo cobrem o vocabulário fechado da assinatura de base. A semente seleciona nome, forma e intensidade, e pode acrescentar um estado secundário. A conjuração base varia de 500 a 900 ms. Ao contrário das 109 comuns fixas, o nome de núcleo usado para escolher o ícone não registra um gesto de núcleo no catálogo. [Gerador](../src/combat/gerar-habilidade.ts#L88) · [Elementos permitidos](../src/combat/elementos.ts#L24) · [Resolução da assinatura](../src/render/vfx/resolver.ts#L25)

| Elemento | Forma | O que se vê |
| --- | --- | --- |
| fogo | projétil | A esfera de fogo avança com chama e brasa no rastro. A esfera estoura ao tocar a vítima e libera chama e fumaça. No acerto, chama e brasa. Deixa marca queimada nos primeiros acertos. [fogo.ts](../src/render/vfx/familias/fogo.ts#L61) |
| fogo | contato | Um arco quente na pancada solta labaredas. No acerto, brasas e fumaça escura. [fogo.ts](../src/render/vfx/familias/fogo.ts#L217) |
| fogo | linha | Labaredas surgem uma após outra entre a origem e a ponta. No acerto, brasas. [fogo.ts](../src/render/vfx/familias/fogo.ts#L203) |
| fogo | cone | Línguas de fogo avançam em leque a partir da origem. No acerto, brasas. [fogo.ts](../src/render/vfx/familias/fogo.ts#L188) |
| fogo | quadrado | Pequenos meteoros caem em pontos espaçados e levantam brasas. No acerto, brasas. [fogo.ts](../src/render/vfx/familias/fogo.ts#L172) |
| fogo | ao redor | Um círculo de chamas sobe e pulsa para fora. No acerto, brasas. [fogo.ts](../src/render/vfx/familias/fogo.ts#L112) |
| gelo | projétil | O cristal de gelo avança com flocos de geada no rastro. No acerto, fragmentos de gelo e flocos de geada. Deixa geada nos primeiros acertos. [elementos.ts](../src/render/vfx/familias/elementos.ts#L170) |
| gelo | contato | Cristais se formam no alvo e quebram. No acerto, fragmentos de gelo. Deixa geada nos primeiros acertos. [elementos.ts](../src/render/vfx/familias/elementos.ts#L241) |
| gelo | linha | Uma estaca clara percorre a linha desenhada e solta fragmentos gelados. No acerto, fragmentos de gelo e flocos de geada. Deixa geada nos primeiros acertos. [elementos.ts](../src/render/vfx/familias/elementos.ts#L155) |
| gelo | cone | Cristais e névoa se abrem em leque da origem à mira. No acerto, fragmentos de gelo e flocos de geada. [elementos.ts](../src/render/vfx/familias/elementos.ts#L231) |
| gelo | quadrado | Estacas caem de cima sobre pontos da área e se quebram. No acerto, fragmentos de gelo. [elementos.ts](../src/render/vfx/familias/elementos.ts#L252) |
| gelo | ao redor | Uma onda fria atravessa o chão, com cristais surgindo em volta do centro. No acerto, fragmentos de gelo e flocos de geada. [elementos.ts](../src/render/vfx/familias/elementos.ts#L179) |
| raio | projétil | Os arcos elétricos avançam com arcos elétricos no rastro. Um relâmpago ramificado liga a fonte à vítima e termina em clarão. No acerto, descargas elétricas. [elementos.ts](../src/render/vfx/familias/elementos.ts#L41) |
| raio | contato | Uma descarga breve liga a fonte ao alvo e arcos curtos giram na vítima. No acerto, descargas elétricas. [elementos.ts](../src/render/vfx/familias/elementos.ts#L117) |
| raio | linha | Um feixe reto dura frações de segundo e relâmpagos se enroscam no seu eixo. No acerto, descargas elétricas. [elementos.ts](../src/render/vfx/familias/elementos.ts#L66) |
| raio | cone | Vários relâmpagos curtos abrem em leque à frente. No acerto, descargas elétricas. [elementos.ts](../src/render/vfx/familias/elementos.ts#L128) |
| raio | quadrado | Relâmpagos caem do alto em pontos da área e deixam clarões. No acerto, descargas elétricas. [elementos.ts](../src/render/vfx/familias/elementos.ts#L100) |
| raio | ao redor | Um globo com arcos elétricos cresce e explode em onda. Um núcleo brilhante incha no primeiro alvo e emite descargas. No acerto, descargas elétricas. [elementos.ts](../src/render/vfx/familias/elementos.ts#L79) |
| veneno | projétil | A gota tóxica avança com gotas no rastro. No acerto, bolhas. Deixa poça de veneno nos primeiros acertos. [elementos.ts](../src/render/vfx/familias/elementos.ts#L384) |
| veneno | contato | Gosma verde se espalha na pancada. No acerto, bolhas. Deixa poça de veneno nos primeiros acertos. [elementos.ts](../src/render/vfx/familias/elementos.ts#L415) |
| veneno | linha | Um jato de gosma e vapor verde abre em leque. No acerto, bolhas. [elementos.ts](../src/render/vfx/familias/elementos.ts#L424) |
| veneno | cone | Um jato de gosma e vapor verde abre em leque. No acerto, bolhas. [elementos.ts](../src/render/vfx/familias/elementos.ts#L424) |
| veneno | quadrado | Gotas caem em pontos da área e se abrem em poças borbulhantes. No acerto, gosma e bolhas. [elementos.ts](../src/render/vfx/familias/elementos.ts#L434) |
| veneno | ao redor | Nuvens verdes se espalham na região e soltam bolhas. No acerto, bolhas. [elementos.ts](../src/render/vfx/familias/elementos.ts#L393) |
| psíquico | projétil | A agulha de luz avança com faíscas no rastro. Uma onda fina abre em torno da perfuração. No acerto, cacos de vidro. [arcano.ts](../src/render/vfx/familias/arcano.ts#L216) |
| psíquico | contato | Cacos giram em volta do alvo e um anel aperta a silhueta. No acerto, cacos de vidro. [arcano.ts](../src/render/vfx/familias/arcano.ts#L224) |
| psíquico | linha | Três arcos se alargam da origem à mira, com faíscas em leque. No acerto, cacos de vidro. [arcano.ts](../src/render/vfx/familias/arcano.ts#L233) |
| psíquico | cone | Três arcos se alargam da origem à mira, com faíscas em leque. No acerto, cacos de vidro. [arcano.ts](../src/render/vfx/familias/arcano.ts#L233) |
| psíquico | quadrado | Três ondas concêntricas se abrem no centro, entre cacos de vidro. Três anéis crescem na cabeça atingida. No acerto, cacos de vidro. [arcano.ts](../src/render/vfx/familias/arcano.ts#L201) |
| psíquico | ao redor | Três ondas concêntricas se abrem no centro, entre cacos de vidro. Três anéis crescem na cabeça atingida. No acerto, cacos de vidro. [arcano.ts](../src/render/vfx/familias/arcano.ts#L201) |

## Conferência de cobertura

O catálogo de combate concatena **214** registros do arquivo principal, **109** comuns e **39** habilidades da família de ultimates. Destes **362**, este inventário descreve **358**. Os quatro IDs excluídos possuem família explícita de fusão no arquivo principal (`flecha_arcana`, `lanca_tempestuosa`, `ciclone_flamejante`, `cadeia_sombria`). As fusões criadas na bancada também ficam para a etapa seguinte. Os modificadores internos `fusao_borda` e `fusao_invocacao_no_fim` pertencem à tabela de eixos da ultimate e foram descritos em suas próprias linhas. Os **20** movimentos e as **30** combinações de forma e elemento procedural têm seções próprias. [Montagem do catálogo](../src/core/conteudo.ts#L207) · [Dados de receitas](../src/data/alquimia.json) · [Combinações de ultimate](../src/combat/ultimates.ts#L97)
