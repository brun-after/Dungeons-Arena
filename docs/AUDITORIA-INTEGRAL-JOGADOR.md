# Auditoria integral das habilidades do jogador

Abertura, trajetória, chegada e estado sustentado podem contar partes diferentes da ação. O parecer identifica o que precisa continuar visível quando as partículas iniciais acabam, quem recebe o resultado e qual condição diferencia a habilidade de outra parecida. Nas tabelas de habilidades ativas, cada ID abre sua prancha de combate. A lista de evidências apresenta os quadros e o registro de eventos correspondentes. [Índice de cenas e eventos](imagens/auditoria-integral/README.md)

A base contém **109 livros comuns, 31 exclusivas, 45 ataques de arma, 20 comandos de movimento e 21 famílias de ultimate**, além de **30 pares de elemento e forma procedural**. Das 21 famílias, 14 têm combinação de duas exclusivas distintas da mesma classe na barra atual. As sete reservas ficam identificadas individualmente. Dois apêndices rastreiam as passivas migradas e as variantes gestuais do equipamento. Os livros fixos e habilidades de classe usam a expressão de rank 1. Os livros procedurais mostram exemplos de nível 4. Os marcos, a sintonia, os modificadores e a potência do portador podem mudar os números em combate.

**Conservar** é o parecer de conceito quando o mecanismo e a linguagem visual convergem. A condição individual é o teste que pode refutá-lo. **P1** designa uma divergência que pode induzir um erro de alvo, janela, estado ou trajetória. A direção registra separadamente o aceite das cenas, pedidos de ajuste e limites do material capturado. [Decisões de direção](AUDITORIA-INTEGRAL-DIRECAO.md) O parecer de criaturas cobre habilidades inimigas, legadas e fases internas dos veículos, inclusive quando um golpe derivado pertence a uma ultimate de jogador. [Parecer das criaturas e etapas](AUDITORIA-INTEGRAL-CRIATURAS.md)

## Livros comuns

O livro fixa o par entre núcleo e matéria. Trajetória, origem, cadência e momento de consumo vêm da entrega compilada. Em campos e muros, “próprio” é a política de execução da habilidade. O campo ou a parede tem posição no mundo, que deve ser verificada nas células realmente criadas. [Dados dos núcleos](../src/data/nucleos.json) · [Resolução do combate](../src/combat/acao.ts) · [Sinais de resultado](../src/render/vfx/comuns-resultados.ts) · [Estados sustentados dos livros](../src/render/estados-comuns.ts)

### Projetil

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Bola de fogo** · [`projetil_fogo`](imagens/auditoria-integral/comuns/projetil_fogo.webp) | projétil → inimigo · dano 1d8 · chão | **Conservar.** A esfera cruza o espaço. O contato deposita a marca no chão. Afastar a presa depois e verificar onde a marca ficou. |
| **Lança de gelo** · [`projetil_gelo`](imagens/auditoria-integral/comuns/projetil_gelo.webp) | projétil → inimigo · dano 1d8 · círculos atrás, 3 círculos | **Conservar.** Três círculos atrás do conjurador orientam a linha de gelo. Contar os portais de saída e distinguir cada cristal do acerto na vítima. |
| **Dardo voltaico** · [`projetil_raio`](imagens/auditoria-integral/comuns/projetil_raio.webp) | projétil → inimigo · dano 1d6 · caótica | **Conservar.** O dardo elétrico risca um zigue-zague. Conferir a ponta móvel na curva contra uma parede próxima. |
| **Seta sombria** · [`projetil_trevas`](imagens/auditoria-integral/comuns/projetil_trevas.webp) | projétil → inimigo · dano 1d8 · volta | **Conservar.** A presa é o ponto de partida da seta que volta. Reduzir os PV do conjurador para reconhecer a volta e sua recuperação real. |
| **Lâmina arremessada** · [`projetil_fisico`](imagens/auditoria-integral/comuns/projetil_fisico.webp) | projétil → inimigo · dano 1d8 · órbita | **Conservar.** A lâmina oferece a lateral metálica durante a órbita. O contato deve coincidir com a volta do aço até a presa. |

### Explosao

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Estouro de brasas** · [`explosao_fogo`](imagens/auditoria-integral/comuns/explosao_fogo.webp) | quadrado de raio 1 → célula · dano 2d6 · parábola | **Conservar.** Seguir a brasa em parábola até a mira e abrir a explosão só ao cair. Testar uma mira distante para ver a separação. |
| **Trovão** · [`explosao_raio`](imagens/auditoria-integral/comuns/explosao_raio.webp) | quadrado de raio 1 → célula · dano 2d8 · céu | **Conservar.** O trovão cai verticalmente sobre o quadrado. Conferir o centro do clarão e o último quadrado alcançado. |
| **Onda mental** · [`explosao_psiquico`](imagens/auditoria-integral/comuns/explosao_psiquico.webp) | quadrado de raio 1 → célula · dano 2d6 · erupção | **Conservar.** A pressão mental começa no solo indicado. Distinguir a preparação da erupção tardia medindo o primeiro impacto. |
| **Clarão** · [`explosao_sagrado`](imagens/auditoria-integral/comuns/explosao_sagrado.webp) | quadrado de raio 1 → célula · dano 2d6 · sob a mira | **Conservar.** O clarão irrompe por baixo. Ver a base do pilar na mira antes de a onda radial ocupar o chão. |
| **Abalo** · [`explosao_fisico`](imagens/auditoria-integral/comuns/explosao_fisico.webp) | quadrado de raio 1 → célula · dano 2d6 · chão | **Conservar.** A pancada propaga uma rachadura pelo piso. Na borda do quadrado, comparar o estalo da pedra com o instante da colisão. |

### Feixe

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Jato de chamas** · [`feixe_fogo`](imagens/auditoria-integral/comuns/feixe_fogo.webp) | linha → inimigo · dano 2d8 · rajada, 1,5 s | **Conservar.** Identificar as labaredas separadas da rajada. A distância entre a primeira e a última torna visível o compromisso de canalizar. |
| **Sopro gélido** · [`feixe_gelo`](imagens/auditoria-integral/comuns/feixe_gelo.webp) | linha → inimigo · dano 2d6 · feixe, 2 s | **Conservar.** Usar dois inimigos em fila. Cada pulso de geada termina no primeiro corpo interceptado na configuração base. |
| **Arco elétrico** · [`feixe_raio`](imagens/auditoria-integral/comuns/feixe_raio.webp) | linha → inimigo · dano 1d10 · feixe, 1,5 s | **Conservar.** Observar o canal elétrico quando o alvo se afasta da linha. A ponta e os pulsos acompanham o alcance efetivo. |
| **Feixe de luz** · [`feixe_sagrado`](imagens/auditoria-integral/comuns/feixe_sagrado.webp) | linha → inimigo · dano 2d6 · feixe, 2,5 s | **Conservar.** Manter o fio dourado estreito durante 2,5 s de base. Interromper cedo e conferir o desaparecimento da linha. |

### Cadeia

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Raio em cadeia** · [`cadeia_raio`](imagens/auditoria-integral/comuns/cadeia_raio.webp) | projétil → inimigo · dano 1d8 · círculos à frente, 2 círculos | **Conservar.** Ver dois círculos à frente e depois a bifurcação entre as presas reais. A segunda faísca parte da primeira vítima. |
| **Corrente de almas** · [`cadeia_trevas`](imagens/auditoria-integral/comuns/cadeia_trevas.webp) | projétil → inimigo · dano 1d8 · espiral | **Conservar.** Seguir a espiral escura até o primeiro contato e distinguir o elo curto que busca o segundo hospedeiro. |
| **Contágio** · [`cadeia_veneno`](imagens/auditoria-integral/comuns/cadeia_veneno.webp) | projétil → inimigo · dano 1d8 · grãos | **Conservar.** Distinguir o enxame inicial do único fio que leva a contaminação à presa seguinte. Separar duas vítimas para ler o salto. |
| **Eco mental** · [`cadeia_psiquico`](imagens/auditoria-integral/comuns/cadeia_psiquico.webp) | projétil → inimigo · dano 1d8 · pulsa | **Conservar.** O eco continua na presa enquanto o próximo elo parte dela. Conferir o fim do resíduo depois do último contato. |

### Campo

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Chão em brasa** · [`campo_fogo`](imagens/auditoria-integral/comuns/campo_fogo.webp) | próprio → célula · parábola · campo ofensivo 3 4 s queimando | **Conservar.** Andar de uma célula em brasa para uma fria. As fissuras delimitam onde o próximo pulso ainda pode atingir. |
| **Geada** · [`campo_gelo`](imagens/auditoria-integral/comuns/campo_gelo.webp) | próprio → célula · chão · campo ofensivo 1 6 s resfriado | **Conservar.** Cristais permanecem no piso durante a geada. Os passos resfriados pertencem a quem foi alcançado. Cruzar a borda. |
| **Pântano tóxico** · [`campo_veneno`](imagens/auditoria-integral/comuns/campo_veneno.webp) | próprio → célula · céu, grãos · campo ofensivo 2 7 s | **Conservar.** A chuva de grãos antecede um único pântano. Conferir por quanto tempo bolhas continuam marcando a área contaminada. |
| **Solo consagrado** · [`campo_sagrado`](imagens/auditoria-integral/comuns/campo_sagrado.webp) | próprio → célula · sob a mira · campo de cura 3 6 s | **Conservar.** Um selo abre junto à mira. Levar um aliado ferido da borda ao exterior para distinguir a zona ativa da cruz de cura recebida. |
| **Poça de sombra** · [`campo_trevas`](imagens/auditoria-integral/comuns/campo_trevas.webp) | próprio → célula · chão · campo ofensivo 1 6 s definhando | **Conservar.** O vórtice baixo acompanha o campo de enfraquecimento. Retirar os inimigos para ver a poça continuar no lugar. |

### Nova

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Nova glacial** · [`nova_gelo`](imagens/auditoria-integral/comuns/nova_gelo.webp) | ao redor de raio 2 → próprio · dano 1d8 · chão | **Conservar.** A expansão nasce nos pés do usuário. Ver a marca de chão separada dos cristais projetados para fora. |
| **Pulso** · [`nova_raio`](imagens/auditoria-integral/comuns/nova_raio.webp) | ao redor de raio 2 → próprio · dano 1d8 · silenciar 800 ms | **Conservar.** Atacar um inimigo de cada lado. A descarga deve ganhar distribuição radial e o silêncio deve aparecer em quem o recebeu. |
| **Tremor** · [`nova_terra`](imagens/auditoria-integral/comuns/nova_terra.webp) | ao redor de raio 2 → próprio · dano 1d8 · peso nos passos 25% 2,5 s | **Conservar.** O tremor parte do corpo, atola inimigos próximos e deixa o piso legível. Observar a passada depois que a onda acaba. |
| **Redemoinho de aço** · [`nova_fisico`](imagens/auditoria-integral/comuns/nova_fisico.webp) | ao redor de raio 1 → próprio · dano 2d6 | **Conservar.** O aço varre a volta inteira do conjurador. Posicionar um adversário nas costas para testar o arco. |
| **Coroa de luz** · [`nova_sagrado`](imagens/auditoria-integral/comuns/nova_sagrado.webp) | ao redor de raio 2 → próprio · dano 1d6 · cura 4 nos aliados | **Conservar.** Na mesma expansão, um inimigo sofre dano e um aliado ferido ganha PV. Verificar qual dos dois recebe a cruz. |

### Investida

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Investida** · [`investida_fisico`](imagens/auditoria-integral/comuns/investida_fisico.webp) | linha → inimigo · dano 1d8 · avanço 3 no lançador | **Conservar.** O risco de aço termina onde o usuário para. Uma parede curta permite verificar o limite do avanço. |
| **Relâmpago** · [`investida_raio`](imagens/auditoria-integral/comuns/investida_raio.webp) | linha → inimigo · dano 1d8 · avanço 4 no lançador | **Conservar.** O deslocamento elétrico dá um traço de até quatro células de base. Marcar o último passo atingido num corredor livre. |
| **Avalanche** · [`investida_terra`](imagens/auditoria-integral/comuns/investida_terra.webp) | linha → inimigo · dano 1d10 · avanço 3 no lançador | **Conservar.** A linha de avalanche abre crateras no trecho realmente percorrido. Interromper a investida antes da última célula teórica. |
| **Cometa** · [`investida_fogo`](imagens/auditoria-integral/comuns/investida_fogo.webp) | linha → inimigo · dano 1d8 · avanço 3 no lançador | **Conservar.** O cometa acompanha o usuário e as chamas breves se apagam na passagem. Voltar pelo trecho para conferir o piso livre. |

### Recuo

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Deslize** · [`recuo_gelo`](imagens/auditoria-integral/comuns/recuo_gelo.webp) | próprio → célula · passo sombrio 4 | **Conservar.** Comparar o centro do sulco de geada à posição abandonada e conferir as duas extremidades do deslize. |
| **Passo sombrio** · [`recuo_trevas`](imagens/auditoria-integral/comuns/recuo_trevas.webp) | próprio → célula · passo sombrio 3 | **Conservar.** O corpo já está fora quando a sombra se dissolve no lugar antigo. Travar a saída com uma parede e comparar a distância. |
| **Desvio** · [`recuo_psiquico`](imagens/auditoria-integral/comuns/recuo_psiquico.webp) | próprio → célula · passo sombrio 3 · invisivel 800 ms no lançador | **Conservar.** Distinguir a imagem que fica do personagem invisível na saída. Repetir pelo ponto de vista de um adversário. |
| **Cambalhota** · [`recuo_fisico`](imagens/auditoria-integral/comuns/recuo_fisico.webp) | próprio → célula · passo sombrio 2 | **Conservar.** A poeira começa no arranque da cambalhota. A silhueta reaparece na segunda célula livre alcançada na base. |

### Maldicao

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Maldição** · [`maldicao_trevas`](imagens/auditoria-integral/comuns/maldicao_trevas.webp) | contato → inimigo · sob a mira, pulsa · exposição 10% 6 s | **Conservar.** O olho de exposição acompanha a vítima enquanto ela recebe dano ampliado. Num imune deve restar somente a tentativa. |
| **Praga** · [`maldicao_veneno`](imagens/auditoria-integral/comuns/maldicao_veneno.webp) | contato → inimigo · caótica, grãos · envenenamento 2 50% 6 s | **Conservar.** Grãos convergem na praga e a gota identifica a vítima envenenada em movimento. Conferir a retirada na purificação. |
| **Pesadelo** · [`maldicao_psiquico`](imagens/auditoria-integral/comuns/maldicao_psiquico.webp) | contato → inimigo · gira · cego 25% 5 s | **Conservar.** O giro ritual antecipa o pesadelo. O olho de cegueira permanece junto à cabeça atingida e some se o efeito for dissipado. |
| **Julgamento** · [`maldicao_sagrado`](imagens/auditoria-integral/comuns/maldicao_sagrado.webp) | contato → inimigo · céu · marcado 25% 6 s | **Conservar.** O julgamento cai de cima e grava um selo na presa marcada. Mirar um alvo imune para separar a sentença do resultado. |

### Prisao

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Túmulo de gelo** · [`prisao_gelo`](imagens/auditoria-integral/comuns/prisao_gelo.webp) | contato → inimigo · dano 1d4 · sob a mira · congelado 1,5 s | **Conservar.** O cristal fecha sobre a figura congelada. Verificar que ela descongela no instante em que a simulação a libera. |
| **Raízes** · [`prisao_terra`](imagens/auditoria-integral/comuns/prisao_terra.webp) | quadrado de raio 1 → célula · dano 1d4 · chão · enraizamento 1,2 s | **Conservar.** As raízes prendem os pés de cada hostil atingido no quadrado. Misturar dois alvos e uma célula vazia. |
| **Grilhões** · [`prisao_trevas`](imagens/auditoria-integral/comuns/prisao_trevas.webp) | contato → inimigo · dano 1d4 · convergente · puxão 2 · movimento bloqueado 1 s | **Conservar.** Os grilhões puxam o corpo até o novo ponto, depois permanecem com os pés presos. Bloquear parte do puxão com terreno. |
| **Paralisia mental** · [`prisao_psiquico`](imagens/auditoria-integral/comuns/prisao_psiquico.webp) | contato → inimigo · dano 1d4 · gira · atordoamento 1,2 s | **Conservar.** A constelação acompanha a cabeça da vítima atordoada. Confirmar a duração com a retomada de uma ação. |

### Muro

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Muralha** · [`muro_terra`](imagens/auditoria-integral/comuns/muro_terra.webp) | próprio → célula · muralha pedra 1 5 s | **Conservar.** A junta horizontal identifica o bloco sólido. O segmento nasce somente na célula livre que o muro ocupou. |
| **Muro de fogo** · [`muro_fogo`](imagens/auditoria-integral/comuns/muro_fogo.webp) | próprio → célula · campo ofensivo 3 5 s queimando | **Conservar.** Testar uma travessia a pé da cortina. O piso de brasa continua em atividade, com vãos legíveis para passar. |
| **Parede de gelo** · [`muro_gelo`](imagens/auditoria-integral/comuns/muro_gelo.webp) | próprio → célula · muralha pedra 1 4 s | **Conservar.** A aresta e a trinca formam uma placa em cada célula aceita. Comparar a orientação das placas com a direção da mira. |
| **Barreira de luz** · [`muro_sagrado`](imagens/auditoria-integral/comuns/muro_sagrado.webp) | próprio → célula · muralha pedra 1 4 s · campo de cura 2 4 s | **Conservar.** Em sala vazia, verificar painéis sólidos e selo coexistindo. Um aliado ferido ao lado deve receber o pulso de cura. |

### Escudo

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Pele de pedra** · [`escudo_terra`](imagens/auditoria-integral/comuns/escudo_terra.webp) | próprio → próprio · escudo 16 8 s · peso nos passos 20% 4 s | **Conservar.** A couraça do escudo de terra antecede um período menor de peso. Comparar o escudo residual ao fim da lentidão. |
| **Armadura de gelo** · [`escudo_gelo`](imagens/auditoria-integral/comuns/escudo_gelo.webp) | próprio → próprio · escudo 12 8 s · reflexo de contato 6 s resfriado | **Conservar.** Dar um ataque de contato ao protegido. Procurar o reflexo frio sobre o agressor que efetivamente o recebeu. |
| **Égide** · [`escudo_sagrado`](imagens/auditoria-integral/comuns/escudo_sagrado.webp) | contato → aliado · escudo 12 8 s | **Conservar.** A Égide pertence ao aliado escolhido. Afastá-lo do lançador e seguir a placa até o destinatário. |
| **Manto de sombras** · [`escudo_trevas`](imagens/auditoria-integral/comuns/escudo_trevas.webp) | próprio → próprio · escudo 10 8 s · cura periódica 2 5 s | **Conservar.** A mortalha cobre o dono. Comparar o término da regeneração com a duração maior do escudo. |
| **Escudo estático** · [`escudo_raio`](imagens/auditoria-integral/comuns/escudo_raio.webp) | próprio → próprio · escudo 10 8 s · reflexo de contato 6 s eletrizado | **Conservar.** A carga do escudo envolve quem se protege. Usar o reflexo para observar a eletrização no agressor próximo. |

### Cura

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Prece** · [`cura_sagrado`](imagens/auditoria-integral/comuns/cura_sagrado.webp) | contato → aliado · cura 2d6+4 · céu | **Conservar.** O feixe desce sobre o aliado ferido, e a cruz corresponde à vida que voltou. Mudar a posição do conjurador. |
| **Fôlego** · [`cura_fisico`](imagens/auditoria-integral/comuns/cura_fisico.webp) | próprio → próprio · cura periódica 3 6 s | **Conservar.** O primeiro fôlego marca o socorro inicial e a respiração identifica a recuperação periódica no próprio corpo. |
| **Antídoto** · [`cura_veneno`](imagens/auditoria-integral/comuns/cura_veneno.webp) | contato → aliado · cura 1d6 · parábola · purificar | **Conservar.** Aplicar sobre um aliado com e sem mal removível. O brilho da purificação distingue a remoção efetiva da cura. |
| **Sangue roubado** · [`cura_trevas`](imagens/auditoria-integral/comuns/cura_trevas.webp) | contato → inimigo · dano 1d6 · cura 5 no lançador | **P1 · correção de destinatário.** Acompanhar as quatro gotas ao conjurador ferido e a cruz quando seu PV sobe. A vítima recebe a leitura da extração. |
| **Cauterizar** · [`cura_fogo`](imagens/auditoria-integral/comuns/cura_fogo.webp) | contato → aliado · cura 2d6 · purificar | **Conservar.** A cauterização fecha com uma brasa sobre a ferida do aliado. Verificar a limpeza de um estado e o ganho de PV separadamente. |

### Dreno

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Drenar vida** · [`dreno_trevas`](imagens/auditoria-integral/comuns/dreno_trevas.webp) | contato → inimigo · dano 1d8 · feixe, 2 s, volta · cura 4 no lançador | **P1.** Verificar cada recuperação do conjurador ferido e repetir com PV cheio. A cura fixa da habilidade e a restituição causada pela entrega têm gatilhos distintos. |
| **Sanguessuga** · [`dreno_veneno`](imagens/auditoria-integral/comuns/dreno_veneno.webp) | contato → inimigo · dano 1d4 · volta · envenenamento 2 50% 6 s · cura periódica 1 6 s no lançador | **Conservar.** A gota de veneno permanece na presa, a cura periódica fica no dono. Reduzir os PV dele e seguir a volta do portador. |
| **Drenar mente** · [`dreno_psiquico`](imagens/auditoria-integral/comuns/dreno_psiquico.webp) | contato → inimigo · dano 1d8 · espiral, volta · recuperação de recurso 4 no lançador | **Conservar.** Separar mana e vida no jogador que recebe a devolução. Com a reserva cheia, deve aparecer apenas o que realmente aumentou. |

### Invocar

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Esqueleto** · [`invocar_fisico`](imagens/auditoria-integral/comuns/invocar_fisico.webp) | próprio → próprio · sob a mira · invocação `esqueleto_profano` 2 12 s | **Conservar.** O chamado nominal só se completa com as duas silhuetas de esqueleto nos espaços livres. Repetir junto à parede. |
| **Elemental de fogo** · [`invocar_fogo`](imagens/auditoria-integral/comuns/invocar_fogo.webp) | próprio → próprio · céu · invocação `piromante_profano` 1 12 s | **Conservar.** O ser de fogo é um piromante profano. Conferir o cajado e a silhueta do preset na célula de nascimento. |
| **Golem** · [`invocar_terra`](imagens/auditoria-integral/comuns/invocar_terra.webp) | próprio → próprio · sob a mira · invocação `sentinela` 1 15 s | **Conservar.** O corpo que se ergue é o da sentinela. Seu tamanho e o centro do chamado devem corresponder à peça de jogo. |
| **Sombra** · [`invocar_trevas`](imagens/auditoria-integral/comuns/invocar_trevas.webp) | próprio → próprio · invocação `sombra` 1 12 s | **Conservar.** A sombra desprende-se e passa a perseguir adversários. Seguir o instante em que ganha posição própria. |
| **Espírito guardião** · [`invocar_sagrado`](imagens/auditoria-integral/comuns/invocar_sagrado.webp) | próprio → próprio · céu · invocação `fada` 1 15 s | **Conservar.** A invocação luminosa entrega uma fada. Ver o ponto do brilho coincidir com o modelo pequeno recém-criado. |

### Armadilha

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Armadilha de dentes** · [`armadilha_fisico`](imagens/auditoria-integral/comuns/armadilha_fisico.webp) | quadrado → célula · parábola · armadilha 6 30 s sangrando | **P1.** O aro dentado fica aberto no plantio e fecha na vítima do gatilho. Conferir as gotas quando o sangramento entra. |
| **Mina** · [`armadilha_fogo`](imagens/auditoria-integral/comuns/armadilha_fogo.webp) | quadrado → célula · parábola · armadilha 8 30 s queimando | **P1.** A mina permanece armada na mira após a parábola. O estouro de fogo deve coincidir com o disparo pelo hostil. |
| **Runa de geada** · [`armadilha_gelo`](imagens/auditoria-integral/comuns/armadilha_gelo.webp) | quadrado → célula · sob a mira · armadilha 4 30 s congelado | **P1.** Separar floco armado de cristal rompido no gatilho. Se congelar, acompanhar o estado no corpo atingido. |
| **Espinhos** · [`armadilha_veneno`](imagens/auditoria-integral/comuns/armadilha_veneno.webp) | quadrado → célula · céu, grãos · armadilha 4 30 s envenenamento | **P1.** Os grãos depositam uma runa única de bolhas. Entrar no centro para verificar onde e quando o veneno é liberado. |
| **Fio elétrico** · [`armadilha_raio`](imagens/auditoria-integral/comuns/armadilha_raio.webp) | quadrado → célula · chão · armadilha 5 30 s atordoamento | **P1.** O fio elétrico fino avisa quem pode vê-lo. Ver o rompimento no disparo e o atordoamento confirmado na vítima. |

### Marca

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Marca da morte** · [`marca_trevas`](imagens/auditoria-integral/comuns/marca_trevas.webp) | contato → inimigo · convergente · marcado 25% 6 s | **Conservar.** O eclipse permanece sobre a presa marcada durante a janela de morte. Tirar a marca e verificar a limpeza. |
| **Exposição** · [`marca_psiquico`](imagens/auditoria-integral/comuns/marca_psiquico.webp) | contato → inimigo · feixe, 1 s · exposição 15% 6 s | **Conservar.** O canal breve antecede seis segundos base de exposição. Acompanhar o triângulo depois que o feixe se desfizer. |
| **Para-raios** · [`marca_raio`](imagens/auditoria-integral/comuns/marca_raio.webp) | contato → inimigo · céu · eletrizado 6 s · exposição 10% 6 s | **Conservar.** A faísca cai de cima. Um único entalhe elétrico representa a vítima eletrizada, ainda que a mesma aplicação também a exponha. |
| **Pavio** · [`marca_fogo`](imagens/auditoria-integral/comuns/marca_fogo.webp) | contato → inimigo · parábola, pulsa · efeito atrasado 3 s dano direto | **Conservar.** O pavio viaja com a vítima enquanto encurta. Conferir o clarão de dano ao terminar a contagem e o ocultamento em PvP. |

### Grito

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Grito de guerra** · [`grito_fisico`](imagens/auditoria-integral/comuns/grito_fisico.webp) | ao redor de raio 3 → aliados · bônus de dano 15% 8 s | **Conservar.** Distinguir a onda do emissor do bônus de ataque nos aliados próximos. Um hostil no mesmo raio ajuda a identificar o público. |
| **Intimidar** · [`grito_psiquico`](imagens/auditoria-integral/comuns/grito_psiquico.webp) | ao redor de raio 2 → próprio · terror 1,2 s | **Conservar.** A frente sonora abre ao redor do usuário. Somente o inimigo acometido de terror deve mudar a direção dos passos. |
| **Hino** · [`grito_sagrado`](imagens/auditoria-integral/comuns/grito_sagrado.webp) | ao redor de raio 3 → aliados · cura periódica 2 6 s | **Conservar.** O hino se espalha de uma vez. As cruzes seguintes acompanham os ganhos periódicos dos aliados feridos. |
| **Lamento** · [`grito_trevas`](imagens/auditoria-integral/comuns/grito_trevas.webp) | ao redor de raio 2 → próprio · resfriado 30% 3 s · marcado 15% 4 s | **Conservar.** O lamento marca e desacelera a área hostil. Contar os corpos antes e depois para verificar que o grito não criou servos. |

### Chuva

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Chuva de meteoros** · [`chuva_fogo`](imagens/auditoria-integral/comuns/chuva_fogo.webp) | quadrado de raio 1 → célula · dano 2d6 · céu, chão | **Conservar.** Ver os meteoros se aproximarem da célula marcada e a brasa permanecer quando o projétil já caiu. |
| **Granizo** · [`chuva_gelo`](imagens/auditoria-integral/comuns/chuva_gelo.webp) | quadrado de raio 2 → célula · dano 1d6 · céu, grãos | **Conservar.** O granizo cai em grãos distintos. Contar os pousos e observar se cada um conserva escala menor que o conjunto. |
| **Tempestade** · [`chuva_raio`](imagens/auditoria-integral/comuns/chuva_raio.webp) | quadrado de raio 2 → célula · dano 1d6 · céu, salva, 4 unidades | **Conservar.** As quatro descargas da salva têm ritmo próprio. Comparar cada chegada ao seu impacto na área. |
| **Chuva ácida** · [`chuva_veneno`](imagens/auditoria-integral/comuns/chuva_veneno.webp) | quadrado de raio 2 → célula · dano 1d6 · céu, chão · exposição 10% 3 s | **Conservar.** O ácido desce de cima, marca o chão e expõe vítimas. Verificar que o jogador reconhece a coluna pela orientação. |
| **Chuva de lâminas** · [`chuva_fisico`](imagens/auditoria-integral/comuns/chuva_fisico.webp) | quadrado de raio 2 → célula · dano 1d6 · céu, grãos | **Conservar.** As lâminas descem em grãos metálicos. Colocar uma vítima entre dois pousos para ler qual lâmina chegou a ela. |

### Postura

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Fúria ardente** · [`postura_fogo`](imagens/auditoria-integral/comuns/postura_fogo.webp) | próprio → próprio · bônus de dano 20% 8 s | **P1 · ajuste aceito pela direção.** A mão e a arma conservam brasa durante o bônus. Comparar repouso, ataque e fim. Um soco na ativação sugeria dano imediato fictício. |
| **Forma de pedra** · [`postura_terra`](imagens/auditoria-integral/comuns/postura_terra.webp) | próprio → próprio · escudo 14 6 s · peso nos passos 30% 6 s | **P1 · ajuste aceito pela direção.** A couraça cobre o portador no t127. Com o escudo consumido, as botas preservam as nervuras de pedra no t163 e voltam ao material normal no t387, quando o peso termina. |
| **Sobrecarga** · [`postura_raio`](imagens/auditoria-integral/comuns/postura_raio.webp) | próprio → próprio · acelerado 30% 6 s · redução da recarga básica 20% 6 s | **P1 · ajuste aceito pela direção.** A nervura curta alcança o ombro e o braço com o portador parado. O calcanhar deixa rastro ao caminhar no t160. A aplicação registra o PV pago e ambas as janelas de bônus. |
| **Forma espectral** · [`postura_trevas`](imagens/auditoria-integral/comuns/postura_trevas.webp) | próprio → próprio · fantasma 5 s · esquiva 20% 5 s | **Conservar · aceita pela direção.** Comparar arma e cabeça antes e após tornar-se translúcido. Cruzar um avatar sólido e verificar a colisão de volta depois da expiração. |
| **Avatar** · [`postura_sagrado`](imagens/auditoria-integral/comuns/postura_sagrado.webp) | próprio → próprio · cura periódica 2 8 s · bônus de dano 10% 8 s | **P1 · ajuste aceito pela direção.** O manto deve ficar após a abertura. Comparar PV cheio e ferido. A cruz pertence só a ganho efetivo. |

### Fragmentos

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Semeadura de brasas** · [`fragmentos_fogo`](imagens/auditoria-integral/comuns/fragmentos_fogo.webp) | projétil → inimigo · dano 1d10 · céu, salva, 3 unidades, chão | **Conservar.** Contar três disparos verticais e as preparações deixadas pelas brasas. Detonar somente as que persistem. |
| **Garoa de agulhas** · [`fragmentos_gelo`](imagens/auditoria-integral/comuns/fragmentos_gelo.webp) | projétil → inimigo · dano 1d10 · rajada, 1,5 s, grãos | **Conservar.** A rajada de agulhas tem grãos durante a canalização. Acompanhar o primeiro e o último cristal com o corpo do usuário parado. |
| **Nuvem de esporos** · [`fragmentos_veneno`](imagens/auditoria-integral/comuns/fragmentos_veneno.webp) | projétil → inimigo · dano 1d10 · caótica, grãos | **Conservar.** Distinguir as partículas pequenas de esporo em rota caótica da contaminação aplicada a uma presa. |
| **Anel de lâminas** · [`fragmentos_fisico`](imagens/auditoria-integral/comuns/fragmentos_fisico.webp) | projétil → inimigo · dano 1d10 · órbita, grãos | **Conservar.** As lâminas em grãos viajam em órbita e cercam o trajeto. Observar a abertura do anel entre duas vítimas. |
| **Rajada de penas** · [`fragmentos_vento`](imagens/auditoria-integral/comuns/fragmentos_vento.webp) | projétil → inimigo · dano 1d10 · salva, 5 unidades, órbita | **Conservar.** Contar os cinco disparos da salva de penas. Cada traço acompanha uma órbita e uma colisão próprias. |

### Amarra

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Âncora rúnica** · [`amarra_terra`](imagens/auditoria-integral/comuns/amarra_terra.webp) | contato → inimigo · dano 1d4 · sob a mira, pulsa · enraizamento 2 s | **Conservar.** A âncora sobe sob os pés, pulsa no contato e prende a presa. Trocar o ponto da mira com o alvo já em movimento. |
| **Laço de vento** · [`amarra_vento`](imagens/auditoria-integral/comuns/amarra_vento.webp) | contato → inimigo · dano 1d4 · gira · movimento bloqueado 1,5 s | **Conservar.** O laço de ar roda junto à vítima imobilizada. Ver exatamente quando ela volta a atravessar a célula. |
| **Convergência gélida** · [`amarra_gelo`](imagens/auditoria-integral/comuns/amarra_gelo.webp) | contato → inimigo · dano 2d4 · convergente · resfriado 3 s | **Conservar.** Os cristais convergentes deixam espaço para a presa ainda andar devagar. Tentar mover assim que atingir. |

### Circulo

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Círculo de vigília** · [`circulo_sagrado`](imagens/auditoria-integral/comuns/circulo_sagrado.webp) | projétil → inimigo · dano 2d6 · círculos atrás, 4 círculos | **Conservar.** Quatro círculos de vigília ficam atrás do emissor. Seguir o círculo que lança, seu projétil e a preparação remanescente. |

### Fio

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Fio de luz** · [`fio_sagrado`](imagens/auditoria-integral/comuns/fio_sagrado.webp) | linha → inimigo · dano 1d8 · feixe, 2,5 s | **Conservar.** O fio de luz expõe a presa que interceptou a linha. Colocar um inimigo na frente do alvo escolhido para ler a ponta. |
| **Sorver brasa** · [`fio_fogo`](imagens/auditoria-integral/comuns/fio_fogo.webp) | linha → inimigo · dano 1d8 · feixe, 2 s, volta | **Conservar.** A linha de brasa sustenta o contato e pode devolver vida. Acompanhar o feixe estreito e a cura no dono em instantes separados. |

### Lance

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Martelo de rocha** · [`lance_terra`](imagens/auditoria-integral/comuns/lance_terra.webp) | projétil → inimigo · dano 2d8 · parábola, grande | **Conservar.** Um martelo de rocha grande curva sua rota. Ver a altura no ápice e a queda pesada contra o primeiro obstáculo. |
| **Estilhaçar** · [`lance_gelo`](imagens/auditoria-integral/comuns/lance_gelo.webp) | projétil → inimigo · dano 2d8 · grande | **Conservar.** O estilhaço grande percorre uma trajetória legível. Ver seu volume contra uma presa pequena antes de se partir. |
| **Juízo do alto** · [`lance_raio`](imagens/auditoria-integral/comuns/lance_raio.webp) | projétil → inimigo · dano 2d8 · céu, grande | **Conservar.** O corpo grande de raio parte do alto. A queda deve distinguir o início celeste do choque na mira. |
| **Dardo de sangue** · [`lance_trevas`](imagens/auditoria-integral/comuns/lance_trevas.webp) | projétil → inimigo · dano 2d8 | **Conservar.** Um único dardo rubro voa até a presa. Atingir e verificar que o gesto conserva o sentido de saída do projétil. |

### Detonar

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Ignição** · [`detonar_fogo`](imagens/auditoria-integral/comuns/detonar_fogo.webp) | quadrado de raio 2 → célula · dano 2d6 · sob a mira | **Conservar.** Preparar solo de um lado e mirar no outro. Colunas menores devem marcar apenas os pontos consumidos pela ignição. |
| **Ruptura mental** · [`detonar_psiquico`](imagens/auditoria-integral/comuns/detonar_psiquico.webp) | quadrado de raio 2 → célula · dano 2d6 · sob a mira | **Conservar.** A ruptura contrai o centro da mira. Comparar o acento violeta onde havia uma preparação contra uma célula vazia. |
| **Pilar profano** · [`detonar_trevas`](imagens/auditoria-integral/comuns/detonar_trevas.webp) | quadrado de raio 2 → célula · dano 2d6 · sob a mira, erupção | **Conservar.** O pilar profano irrompe e deixa uma erupção. Comparar o segundo pulso com o instante em que a preparação foi consumida. |

### Rastro

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Sulco de geada** · [`rastro_gelo`](imagens/auditoria-integral/comuns/rastro_gelo.webp) | projétil → inimigo · dano 1d10 · chão, trilha | **Conservar.** O sulco abre no chão percorrido. Mudar a direção da mira e conferir quais células de geada permanecem na trilha. |
| **Espiral de cinzas** · [`rastro_fogo`](imagens/auditoria-integral/comuns/rastro_fogo.webp) | projétil → inimigo · dano 1d10 · espiral, trilha | **Conservar.** A espiral de cinzas acompanha a rota curva. O piso deve guardar a marca nos pontos percorridos pelo projétil. |

## Exclusivas das classes

A variante da fera, o Frenesi e a encarnação podem substituir fases e destinos. A ficha pede a situação que revela a diferença. [Exclusivas e variações](../src/data/skills.json) · [Kits](../src/data/classes.json) · [Efeitos por resultado da classe](../src/render/vfx/resultados-classes.ts) · [Assinaturas das classes](../src/render/vfx/familias/classes.ts)

### Aventureiro

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Grito do falcão** · [`grito_do_falcao`](imagens/auditoria-integral/classes/grito_do_falcao.webp) | contato → inimigo · exposição 15% 5 s | **Conservar.** Falcão encara a presa e grita em sua direção. Lobo atordoa ao redor e urso dispersa ao redor. Em cada forma, verificar a origem no companheiro e a reação individual de cada hostil. |
| **Ataque do companheiro** · [`mergulho`](imagens/auditoria-integral/classes/mergulho.webp) | contato → inimigo · dano 2d6+3 · atordoamento 300 ms | **Conservar.** Comparar a queda pontual do falcão, a mandíbula do lobo ao mudar de presa e a compressão de chão na pancada do urso. Cada acento precisa acompanhar a fera que atacou. |
| **Ordem: Agarrar** · [`garras_cegantes`](imagens/auditoria-integral/classes/garras_cegantes.webp) | contato → inimigo · dano 1d6 · movimento bloqueado 1 s · puxão 2 | **Conservar.** Garras seguram e puxam na base. No lobo ver a rota de arrasto. No urso observar a presa enraizada. Separar marca de imobilidade e deslocamento. |
| **Armadilha do explorador** · [`vigia`](imagens/auditoria-integral/classes/vigia.webp) | quadrado → célula · parábola · armadilha 6 30 s enraizamento | **Conservar.** Plantar na célula escolhida com a fera longe do jogador. No gatilho, comparar laço do falcão, dentes que sangram no lobo e pancada que atordoa no urso. |
| **Carga do companheiro** · [`rasante`](imagens/auditoria-integral/classes/rasante.webp) | linha → inimigo · dano 2d6 | **Conservar.** O corredor atacado pertence à carga do companheiro. Fixar o jogador num canto e comparar penas rasantes, passada de lobo e choque de urso. |
| **Chamado da matilha** · [`tempestade_de_penas`](imagens/auditoria-integral/classes/tempestade_de_penas.webp) | próprio → próprio · invocação `lobo_espiritual` 2 12 s | **Conservar.** Identificar cada lobo espiritual por sua célula de nascimento. Comparar o chamado base de dois, o chamado de três no lobo e um com proteção para o dono no urso. |
| **Instinto de sobrevivência** · [`retorno_ao_punho`](imagens/auditoria-integral/classes/retorno_ao_punho.webp) | próprio → próprio · cura 2d6 · imune dano 800 ms | **Conservar.** O contorno cobre o dono enquanto dura a imunidade curta. Repetir com as três feras para distinguir cura, corrida e escudo de cada variante. |

### Guerreiro

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Redemoinho** · [`redemoinho`](imagens/auditoria-integral/classes/redemoinho.webp) | ao redor de raio 1 → inimigo · dano 2d6 · escudo acumulado 2 10% 5 s no lançador | **Conservar.** O aço descreve uma volta completa com o Guerreiro no centro. Posicionar um hostil atrás e conferir a carga de escudo gerada pelo acerto. |
| **Investida brutal** · [`investida_de_escudo`](imagens/auditoria-integral/classes/investida_de_escudo.webp) | linha → inimigo · dano 1d8 · avanço 2 no lançador · empurrão 1 · escudo acumulado 4 16% 6 s no lançador · interceptação 3 600 ms no lançador | **Conservar.** A proa acompanha o Guerreiro até a posição real de avanço. Colocar uma parede atrás da presa para testar a leitura do empurrão encurtado. |
| **Brado** · [`brado`](imagens/auditoria-integral/classes/brado.webp) | ao redor de raio 2 → aliados · bônus de dano 20% 8 s · fase `brado_onda` | **Conservar.** A primeira onda reforça aliados. A fase ofensiva seguinte parte da mesma voz. Comparar a emissão normal com a onda de sangue em Frenesi. |
| **Golpe furioso** · [`lamina_em_brasa`](imagens/auditoria-integral/classes/lamina_em_brasa.webp) | cone de raio 3 → inimigo · dano 1d10 | **Conservar.** O arco frontal do golpe furioso acompanha o cone. Conferir quando a fúria cria um rastro ofensivo e quando aparece apenas o corte. |
| **Execução** · [`desafio`](imagens/auditoria-integral/classes/desafio.webp) | contato → inimigo · dano 2d8 · executar 20% | **Conservar.** O corte de execução pertence ao abate sob o limiar. Acima dele, testar a mira de desafio separadamente durante o Frenesi. |
| **Terremoto** · [`salto_esmagador`](imagens/auditoria-integral/classes/salto_esmagador.webp) | quadrado de raio 1 → célula · dano 2d6 · chão · atordoamento 500 ms | **Conservar.** O Guerreiro golpeia o piso e a onda chega à área escolhida. Marcar a posição de seus pés para diferenciá-lo do Salto de Guerra. |

### Mago

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Descarga** · [`lanca_de_gelo`](imagens/auditoria-integral/classes/lanca_de_gelo.webp) | linha → inimigo · dano 2d6 | **Conservar.** A descarga atravessa a linha de alvos, preservando uma só direção mesmo se a runa mudar a matéria. Pôr um segundo inimigo atrás do primeiro. |
| **Míssil arcano** · [`raio_em_cadeia`](imagens/auditoria-integral/classes/raio_em_cadeia.webp) | projétil → inimigo · dano 1d8 | **Conservar.** O projétil base é Míssil arcano. Observar um único alvo e depois equipar cadeia para pedir um traço ao segundo inimigo apenas no salto. |
| **Círculo rúnico** · [`nova_glacial`](imagens/auditoria-integral/classes/nova_glacial.webp) | quadrado de raio 1 → célula · dano 1d8 · resfriado 30% 3 s | **Conservar.** O círculo inscrito sob a mira abre a descarga e se dissipa. Ver se a última célula fria representa um único impacto ou um terreno ainda ativo. |
| **Encarnar** · [`afinidade_elemental`](imagens/auditoria-integral/classes/afinidade_elemental.webp) | próprio → próprio · bônus de dano 20% 8 s | **Conservar.** A mudança elemental do Mago deve seguir o corpo parado e os passos. Em dupla encarnação, observar a alternância das matérias. |
| **Cataclismo** · [`sobrecarga_arcana`](imagens/auditoria-integral/classes/sobrecarga_arcana.webp) | quadrado de raio 2 → célula · dano 3d6 · céu | **Conservar.** O cataclismo cai do céu e rompe o chão no quadrado de raio dois. Separar a fase de queda da fratura de chegada observando o centro. |
| **Orbe instável** · [`orbe_instavel`](imagens/auditoria-integral/classes/orbe_instavel.webp) | quadrado de raio 1 → célula · dano 2d8 | **Conservar.** A esfera contrai e explode no lugar escolhido. Manter um inimigo entre Mago e mira para distinguir esse impacto localizado de dano em rota. |

### Arqueiro

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Tiro carregado** · [`flecha_perfurante`](imagens/auditoria-integral/classes/flecha_perfurante.webp) | projétil → inimigo · dano 2d6 | **Conservar.** A flecha comprida atravessa o primeiro hostil. O rastro dourado identifica o disparo que consumiu a carga de Mira Firme. |
| **Chuva de flechas** · [`chuva_de_flechas`](imagens/auditoria-integral/classes/chuva_de_flechas.webp) | quadrado de raio 1 → célula · dano 2d6 · céu, salva, 5 unidades | **Conservar.** Marcar cinco descidas da salva do céu e sua chegada no chão. A cada pouso, distinguir flecha cravada de outro projétil surgindo. |
| **Saraivada** · [`tiro_em_leque`](imagens/auditoria-integral/classes/tiro_em_leque.webp) | cone de raio 3 → inimigo · dano 1d8 | **Conservar.** As linhas da saraivada divergem de um único arqueiro. Usar dois inimigos separados nas laterais do cone para validar sua abertura. |
| **Olho da tempestade** · [`olho_de_aguia`](imagens/auditoria-integral/classes/olho_de_aguia.webp) | próprio → próprio · redução da recarga básica 30% 6 s · critico garantido 6 s | **Conservar.** O olho fecha o foco sobre o arqueiro. Verificar o preparo de crítico e a duração da redução de recarga básica depois de consumir o crítico. |
| **Tiro de supressão** · [`flecha_explosiva`](imagens/auditoria-integral/classes/flecha_explosiva.webp) | quadrado de raio 1 → célula · dano 2d6 · resfriado 30% 2 s · silenciar 600 ms | **Conservar.** O estalo de supressão interrompe o som no hostil silenciado. A passada lenta dura mais. Comparar os dois términos dentro do mesmo quadrado. |
| **Flecha marcadora** · [`marca_do_cacador`](imagens/auditoria-integral/classes/marca_do_cacador.webp) | contato → inimigo · marca cacador 20% 8 s | **Conservar.** O contato direto trava o alvo. O entalhe deve seguir o inimigo em movimento pelos oito segundos base e desaparecer ao perder a marca. |

### Necromante

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Seta de almas** · [`dardo_funesto`](imagens/auditoria-integral/classes/dardo_funesto.webp) | projétil → inimigo · dano 1d4 · definhando 20% 4 s | **Conservar.** Os círculos suspensos aguardam o disparo das setas. Contar um círculo a menos a cada saída e acompanhar o crânio em voo. |
| **Ordem** · [`comando_sepulcral`](imagens/auditoria-integral/classes/comando_sepulcral.webp) | próprio → próprio · comandar mortos 30% 4 s | **Conservar.** Dar a ordem com servos em lados opostos. Ver o sinal partir do dono e um lampejo em cada servo efetivamente comandado. |
| **Colheita** · [`ceifa_de_almas`](imagens/auditoria-integral/classes/ceifa_de_almas.webp) | cone → inimigo · dano 2d6 · puxão 1 | **Conservar.** A meia-lua abre em cone, seguida do puxão de uma célula. Comparar a posição da presa contra a parede e em espaço livre. |
| **Véu sombrio** · [`mortalha_funebre`](imagens/auditoria-integral/classes/mortalha_funebre.webp) | próprio → próprio · interceptação 5 6 s · reflexo de contato 6 s envenenamento | **Conservar.** O véu consome uma dobra ao interceptar projétil. O veneno de reflexo pertence ao atacante próximo em contato. Testar as duas entradas separadamente. |
| **Explosão de cadáver** · [`explosao_cadaverica`](imagens/auditoria-integral/classes/explosao_cadaverica.webp) | contato → inimigo · detonar invocacao 2 60% | **Conservar.** Escolher célula distante do servo e da mira. Ossos devem partir do servo sacrificado. Tentar novamente sem servo elegível. |
| **Erguer mortos** · [`levante_profano`](imagens/auditoria-integral/classes/levante_profano.webp) | próprio → próprio · sob a mira · invocação `esqueleto_profano` 2 12 s | **Conservar.** O chão se rompe em duas células de nascimento na base. Junto a paredes, confirmar que cada mão corresponde a uma criatura que conseguiu surgir. |

## Ataques básicos das armas

A arma inicial e as oito alternativas de cada família têm seu próprio ataque. A direção, o projétil e os pulsos de solo são resolvidos separadamente da cor da raridade. [Arsenal](../src/data/armas.json) · [Variações de combate](../src/combat/basico.ts) · [Voo e ricochetes](../src/combat/projeteis-variacoes.ts) · [Solo](../src/combat/solos.ts)

### Lâminas

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Golpe** · [`ataque_basico`](imagens/auditoria-integral/arsenal/ataque_basico.webp) | contato → inimigo · dano 1d10 | **Conservar.** O golpe curto da arma inicial concentra o corte junto ao alvo. Marcar a extremidade e comparar a um ataque em alcance máximo. |
| **Arco amplo** · [`basico_machado`](imagens/auditoria-integral/arsenal/basico_machado.webp) | cone de raio 1 → inimigo · dano 1d10 | **Conservar.** O arco amplo exige varredura lateral do machado. Distribuir dois hostis nas extremidades do cone para julgar o ângulo. |
| **Estocada** · [`basico_lanca`](imagens/auditoria-integral/arsenal/basico_lanca.webp) | linha → inimigo · dano 1d10 | **Conservar.** A estocada corre sobre o eixo da haste. Usar uma fila estreita para ver a ponta atravessar a linha. |
| **Giro** · [`basico_montante`](imagens/auditoria-integral/arsenal/basico_montante.webp) | contato → inimigo · dano 1d12 | **Conservar.** Os dois primeiros golpes ficam frontais. No terceiro, conferir o giro inteiro de montante e o efeito real atrás do usuário. |
| **Onda de corte** · [`basico_espada`](imagens/auditoria-integral/arsenal/basico_espada.webp) | projétil → inimigo · dano 1d8 | **Conservar.** A onda se solta da espada como projétil cortante. Seguir o trecho entre o fim do gesto e o contato distante. |
| **Tremor** · [`basico_maca`](imagens/auditoria-integral/arsenal/basico_maca.webp) | linha → inimigo · dano 1d8 · atordoamento 300 ms | **Conservar.** A cabeça pesada abre um tremor no chão. Comparar a rachadura curta e os 300 ms de atordoamento efetivo. |
| **Passo de investida** · [`basico_sabre`](imagens/auditoria-integral/arsenal/basico_sabre.webp) | contato → inimigo · dano 1d10 · avanço 1 no lançador | **Conservar.** A passada e o fio da lâmina avançam juntos. Uma parede deve encurtar a distância corporal antes do próximo passo. |
| **Arrasto** · [`basico_mangual`](imagens/auditoria-integral/arsenal/basico_mangual.webp) | contato → inimigo · dano 1d10 · puxão 1 | **Conservar.** A corrente esticada é seguida do arrasto de uma célula. Aceitar o trecho realmente livre para a presa se aproximar. |
| **Riposta** · [`basico_rapieira`](imagens/auditoria-integral/arsenal/basico_rapieira.webp) | contato → inimigo · dano 1d8 | **Conservar.** Ferir o usuário e responder antes de um segundo. A inclinação da guarda e a riposta precisam diferir de uma estocada fora da janela. |

### Arcos

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Tiro** · [`tiro`](imagens/auditoria-integral/arsenal/tiro.webp) | projétil → inimigo · dano 1d8 | **P1 · ajuste de leitura.** A flecha simples sai do arco e segue reta. A nova haste tem ponta metálica, pena bifurcada e bordo escuro visíveis sobre o chão. Priorizar a leitura da sua ponta entre emissor e alvo. |
| **Virote perfurante** · [`basico_besta`](imagens/auditoria-integral/arsenal/basico_besta.webp) | projétil → inimigo · dano 1d10 | **Conservar.** O virote deve ser reconhecível depois de atravessar o primeiro inimigo. Colocar duas presas em fila. |
| **Leque** · [`basico_composto`](imagens/auditoria-integral/arsenal/basico_composto.webp) | projétil → inimigo · dano 1d8 | **Conservar.** Três flechas se abrem por ângulos distintos. Isolar as duas laterais para ler os projéteis extras do arco composto. |
| **Salva** · [`basico_arcocurto`](imagens/auditoria-integral/arsenal/basico_arcocurto.webp) | projétil → inimigo · dano 1d6 | **Conservar.** Três flechas saem alinhadas e defasadas. Conferir visualmente o intervalo comparando a salva ao leque do composto. |
| **Tiro parabólico** · [`basico_arco`](imagens/auditoria-integral/arsenal/basico_arco.webp) | projétil → inimigo · dano 1d8 | **Conservar.** O tiro arqueado passa por cima. Pôr um alvo antes da mira para comparar a altitude no meio do caminho com a queda. |
| **Flecha teleguiada** · [`basico_elfico`](imagens/auditoria-integral/arsenal/basico_elfico.webp) | projétil → inimigo · dano 1d8 | **Conservar.** Mover a presa lateralmente durante o voo. A flecha acompanha a curva guiada com a ponta voltada na direção corrente. |
| **Flecha de tabela** · [`basico_chifre`](imagens/auditoria-integral/arsenal/basico_chifre.webp) | projétil → inimigo · dano 1d8 | **Conservar.** A ponta muda de rumo ao bater na parede. Confirmar uma tabela antes de atingir o inimigo de flanco. |
| **Flecha de estilhaço** · [`basico_arcoguerra`](imagens/auditoria-integral/arsenal/basico_arcoguerra.webp) | projétil → inimigo · dano 1d8 | **Conservar.** Três estilhaços curtos surgem do contato da flecha de guerra. Atirar para o vazio e comparar com a fragmentação ao atingir. |
| **Flecha que crava** · [`basico_arcocaca`](imagens/auditoria-integral/arsenal/basico_arcocaca.webp) | projétil → inimigo · dano 1d8 | **Conservar.** Uma flecha permanece cravada por 1,2 s na vítima que muda de célula. Marcar seu desprendimento no final da janela. |

### Tomos

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Dardo arcano** · [`dardo_arcano`](imagens/auditoria-integral/arsenal/dardo_arcano.webp) | projétil → inimigo · dano 1d6 | **Conservar.** O cristal do tomo voa e estala sobre a presa. Verificar a separação entre o brilho de partida e o contato mágico. |
| **Dardo encadeado** · [`basico_tomo`](imagens/auditoria-integral/arsenal/basico_tomo.webp) | projétil → inimigo · dano 1d6 | **Conservar.** O primeiro dardo encontra a presa. O elo seguinte parte dela e alcança um segundo hostil efetivo. |
| **Runa** · [`basico_codice`](imagens/auditoria-integral/arsenal/basico_codice.webp) | contato → inimigo · dano 1d6 | **Conservar.** O códice traça uma runa no solo antes de um único pulso atrasado em 700 ms. Entrar na célula nesse intervalo. |
| **Onda** · [`basico_mares`](imagens/auditoria-integral/arsenal/basico_mares.webp) | cone de raio 2 → inimigo · dano 1d6 · molhado 3 s | **Conservar.** A onda de água acompanha a linha. A pele molhada continua na vítima por três segundos base depois da passagem. |
| **Orbe pulsante** · [`basico_estelar`](imagens/auditoria-integral/arsenal/basico_estelar.webp) | projétil → inimigo · dano 1d6 | **Conservar.** A esfera pulsante continua viajando ao atravessar. Observar brilho do orbe e data de cada contato com dois inimigos. |
| **Feixe** · [`basico_prisma`](imagens/auditoria-integral/arsenal/basico_prisma.webp) | linha → inimigo · dano 1d6 | **Conservar.** O prisma resolve uma linha instantânea de luz. A comparação com a esfera lenta do estelar deve ser possível pelo tempo de voo. |
| **Dardo e imagem** · [`basico_espelhos`](imagens/auditoria-integral/arsenal/basico_espelhos.webp) | projétil → inimigo · dano 1d6 | **Conservar.** A segunda imagem acompanha o primeiro dardo com distância de recuo definida. Observar o mesmo eixo e dois contatos. |
| **Dardos orbitais** · [`basico_orbital`](imagens/auditoria-integral/arsenal/basico_orbital.webp) | projétil → inimigo · dano 1d6 | **Conservar.** Nos dois primeiros disparos sai um dardo. No terceiro, os pontos de preparo abrem três tiros. Repetir o ciclo. |
| **Dardo do vazio** · [`basico_vazio`](imagens/auditoria-integral/arsenal/basico_vazio.webp) | projétil → inimigo · dano 1d6 | **Conservar.** A implosão atrai apenas na chegada do dardo. Conferir o deslocamento de uma célula de uma presa junto ao epicentro. |

### Cajados

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Solo amaldiçoado** · [`solo_amaldicoado`](imagens/auditoria-integral/arsenal/solo_amaldicoado.webp) | contato → inimigo · dano 1d6+1 | **Conservar.** O cajado inicial concentra três pulsos no mesmo chão. Um inimigo que sai entre eles delimita a zona ainda ativa. |
| **Solo que cresce** · [`basico_cajado`](imagens/auditoria-integral/arsenal/basico_cajado.webp) | contato → inimigo · dano 1d6+1 | **Conservar.** Cada pulso alarga o solo a partir do mesmo centro. Ver o segundo anel alcançar células que o primeiro não atingiu. |
| **Solo da praga** · [`basico_praga`](imagens/auditoria-integral/arsenal/basico_praga.webp) | contato → inimigo · dano 1d6+1 | **Conservar.** A praga salta do chão inicial a outro hospedeiro. Identificar a mudança de centro entre os dois pulsos. |
| **Meia-lua** · [`basico_foice`](imagens/auditoria-integral/arsenal/basico_foice.webp) | contato → inimigo · dano 1d6+1 | **Conservar.** As duas meias-luas pulsam para a frente. Um alvo fora da abertura do cone deve ter espaço visual livre. |
| **Mãos da cova** · [`basico_cova`](imagens/auditoria-integral/arsenal/basico_cova.webp) | contato → inimigo · dano 1d6+1 | **Conservar.** As mãos brotam das células da cova em cada pulso. Comparar o gesto de ameaça e a raiz de 800 ms no atingido. |
| **Solo do lamento** · [`basico_lamento`](imagens/auditoria-integral/arsenal/basico_lamento.webp) | contato → inimigo · dano 1d6+1 | **Conservar.** O solo dá dois pulsos, depois a alma guiada procura um alvo. A ponta da alma deve se separar da onda sonora. |
| **Solo que drena** · [`basico_sanguineo`](imagens/auditoria-integral/arsenal/basico_sanguineo.webp) | contato → inimigo · dano 1d6+1 | **Conservar.** Ferir o dono antes dos três pulsos. A gota volta para sua posição somente quando o dano do chão gerou drenagem. |
| **Solo que persegue** · [`basico_espectro`](imagens/auditoria-integral/arsenal/basico_espectro.webp) | contato → inimigo · dano 1d6+1 | **Conservar.** Marcar a célula inicial e mover o alvo. O centro do solo perseguidor deve acompanhá-lo durante a janela de perseguição. |
| **Solo da colheita** · [`basico_colheita`](imagens/auditoria-integral/arsenal/basico_colheita.webp) | contato → inimigo · dano 1d6+1 | **Conservar.** As lâminas do solo pulsam na área. Comparar uma presa que sobrevive com outra que paga a recompensa de colheita ao cair. |

### Arremessos

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Bumerangue** · [`bumerangue`](imagens/auditoria-integral/arsenal/bumerangue.webp) | projétil → inimigo · dano 1d8 | **Conservar.** A arma do Aventureiro descreve ida e volta. Mover o dono durante o voo e seguir o destino do retorno. |
| **Chakram em ricochete** · [`basico_chakram`](imagens/auditoria-integral/arsenal/basico_chakram.webp) | projétil → inimigo · dano 1d8 | **Conservar.** O disco ricocheteia entre até duas presas adicionais. Em seguida distinguir o caminho de retorno ao dono da última tabela. |
| **Adaga de tabela** · [`basico_adaga`](imagens/auditoria-integral/arsenal/basico_adaga.webp) | projétil → inimigo · dano 1d8 | **Conservar.** Desenhar um corredor estreito para observar duas tabelas em parede e a adaga retornando de ponta. |
| **Machadinha em curva** · [`basico_machadinha`](imagens/auditoria-integral/arsenal/basico_machadinha.webp) | projétil → inimigo · dano 1d10 | **Conservar.** O desvio inicial da machadinha curva para a vítima guiada. Mover a presa enquanto o cabo está em voo. |
| **Shuriken em órbita** · [`basico_shuriken`](imagens/auditoria-integral/arsenal/basico_shuriken.webp) | projétil → inimigo · dano 1d8 | **Conservar.** O shuriken entra em órbita por um segundo e causa pulsos espaçados 250 ms. Identificar o momento em que retoma a volta. |
| **Bumerangue que se divide** · [`basico_duplo`](imagens/auditoria-integral/arsenal/basico_duplo.webp) | projétil → inimigo · dano 1d8 | **Conservar.** A divisão do bumerangue cria uma segunda trajetória real. Seguir as duas pontas e seus retornos separadamente. |
| **Arpéu** · [`basico_arpeu`](imagens/auditoria-integral/arsenal/basico_arpeu.webp) | projétil → inimigo · dano 1d8 | **Conservar.** A fisga puxa na volta. Marcar a posição da presa na ida e verificar só na segunda passagem o arrasto. |
| **Bumerangue do falcão** · [`basico_falcoeiro`](imagens/auditoria-integral/arsenal/basico_falcoeiro.webp) | projétil → inimigo · dano 1d8 | **Conservar.** Mudar a posição do falcão para ler o retorno que pode procurá-lo. Repetir com a fera indisponível. |
| **Bumerangue serrilhado** · [`basico_serrilhado`](imagens/auditoria-integral/arsenal/basico_serrilhado.webp) | projétil → inimigo · dano 1d8 | **Conservar.** A passagem deixa um trecho lesivo por dois segundos. Comparar o corpo móvel do bumerangue à marca estável que fica atrás. |

**Registro adicional do catálogo.** `toque_funesto` aparece entre os básicos na extração de definições. A arma inicial do Necromante usa `solo_amaldicoado`. A afinidade de trevas pode conceder este projétil de crânio a uma criatura, com dano 1d6+1 e alcance cinco. Conferir a cabeça que viaja da criatura afim à presa. [Afinidades de criaturas](../src/data/afinidades.json) [Ficha de Toque funesto](imagens/auditoria-integral/criaturas/toque_funesto.webp)

## Movimentos e ordens

Alcance e recarga da tabela são os de nível inicial. Movimento de montaria também depende da fera ativa, do fôlego e do comando em curso. [Definições de movimento](../src/data/movimentos.json) · [Ações](../src/combat/movimento-classe.ts) · [Ordens das feras](../src/combat/movimento-feras.ts) · [Corpo e travessia](../src/render/movimento/corpo-movimento.ts)

### Mago

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Viagem aérea** · [`voo_arcano`](imagens/auditoria-integral/movimentos/voo_arcano.webp) | voo · alcance 10 · recarga 5 s | **Conservar.** O Mago deita o corpo durante o voo e se recompõe ao pousar. Marcar o ponto real de chegada com obstáculo no caminho. |
| **Passo arcano de grupo** · [`acelerar`](imagens/auditoria-integral/movimentos/acelerar.webp) | acelerar · raio 2 · duração 8 s · recarga 16 s | **Conservar.** Pôr um aliado na borda do raio e outro fora. A cadência deve aumentar no corpo de quem recebeu velocidade. |
| **Retorno a uma âncora** · [`ancora_runica`](imagens/auditoria-integral/movimentos/ancora_runica.webp) | ancora · alcance 8 · duração 30 s · recarga 8 s | **Conservar.** Ver o totem aparecer na primeira ação, mover-se e disparar o retorno. A origem da segunda etapa é sempre o posto guardado. |

### Arqueiro

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Tirolesa do arqueiro** · [`chegada`](imagens/auditoria-integral/movimentos/chegada.webp) | tirolesa · alcance 10 · recarga 3 s | **Conservar.** A corda liga o arqueiro ao lugar alcançável durante a viagem. Uma parede permite ver onde a chegada realmente termina. |
| **Retirada curta** · [`salto_atras`](imagens/auditoria-integral/movimentos/salto_atras.webp) | recuo · alcance 3 · recarga 3,5 s | **Conservar.** A poeira nasce na decolagem e volta no pouso. Marcar o ponto inicial para ver o recuo e a distância da carga gasta. |
| **Quebra da leitura inimiga** · [`camuflagem`](imagens/auditoria-integral/movimentos/camuflagem.webp) | camuflagem · duração 6 s · recarga 12 s | **Conservar.** Contrastar ponto de vista de aliado e adversário. Corpo, nome e rastro devem respeitar o mesmo estado durante os seis segundos. |

### Guerreiro

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Salto do próprio Guerreiro** · [`salto_de_guerra`](imagens/auditoria-integral/movimentos/salto_de_guerra.webp) | salto · alcance 5 · recarga 6 s | **Conservar.** Seguir a silhueta em arco até o pouso. O jogador deixa a célula anterior, o que o distingue de Terremoto. |
| **Avanço direto** · [`arremetida`](imagens/auditoria-integral/movimentos/arremetida.webp) | avanço · alcance 3 · recarga 5 s | **Conservar.** Observar a linha curta de avanço físico até o destino liberado. Comparar a parada num muro à segunda carga do marco. |
| **Deslocamento marcial** · [`marcha_de_guerra`](imagens/auditoria-integral/movimentos/marcha_de_guerra.webp) | marcha · alcance 10 · recarga 3 s | **Conservar.** A passada pesada continua pelo deslocamento de viagem. Reservar o impacto ofensivo ao marco que realmente o aplica. |

### Necromante

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Viagem coletiva do Necromante** · [`forma_de_nevoa`](imagens/auditoria-integral/movimentos/forma_de_nevoa.webp) | nevoa · alcance 10 · recarga 6 s | **Conservar.** A névoa envolve os membros que acompanham o Necromante. Conferir quem atravessou e quem permaneceu fora do grupo. |
| **Troca com um servo** · [`troca_de_corpo`](imagens/auditoria-integral/movimentos/troca_de_corpo.webp) | troca · alcance 8 · recarga 8 s | **Conservar.** Os dois corpos mudam de lugar. Acentos escuros devem surgir nos dois extremos e coincidir com as posições finais. |
| **Fixar sentinela** · [`posto_dos_mortos`](imagens/auditoria-integral/movimentos/posto_dos_mortos.webp) | posto · alcance 10 · duração 60 s · recarga 4 s | **Conservar.** A marca no solo acompanha o servo designado para o posto. Mudar a ordem e confirmar que a guarnição muda de lugar. |

### Aventureiro

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Mudar a fera ativa** · [`troca_de_companheiro`](imagens/auditoria-integral/movimentos/troca_de_companheiro.webp) | troca pet · recarga 600 ms | **Conservar.** Ver a espécie anterior ceder espaço à próxima e o novo ícone corresponder ao modelo já em campo. |
| **Voo sustentado pelo falcão** · [`falcao_carrega`](imagens/auditoria-integral/movimentos/falcao_carrega.webp) | voo · alcance 10 · recarga 800 ms · com falcao | **Conservar.** O jogador fica suspenso na ave. Conferir o pouso e a separação dos corpos quando o fôlego termina. |
| **Montaria leve** · [`lobo`](imagens/auditoria-integral/movimentos/lobo.webp) | montaria · alcance 10 · recarga 800 ms · com lobo | **Conservar.** A relação sela–passada deve permitir identificar o lobo em velocidade. Cortar o fôlego para observar a desmontagem. |
| **Montaria pesada** · [`urso`](imagens/auditoria-integral/movimentos/urso.webp) | montaria · alcance 10 · recarga 800 ms · com urso | **Conservar.** Ver o dono acompanhar a passada curta e pesada do urso. Comparar o pouso das patas à montaria de lobo. |
| **Trazer o pet existente** · [`chamado`](imagens/auditoria-integral/movimentos/chamado.webp) | chamado · recarga 3 s | **Conservar.** Afastar o companheiro antes do assobio. O mesmo ID deve regressar ao dono com o novo rumo visível. |
| **Lançamento pelo falcão** · [`arremesso`](imagens/auditoria-integral/movimentos/arremesso.webp) | arremesso · com falcao | **Conservar.** A ave libera o jogador. A silhueta dele descreve o arco em vez de permanecer carregada. Conferir onde se separaram. |
| **Corrida montada no lobo** · [`disparada`](imagens/auditoria-integral/movimentos/disparada.webp) | disparada · com lobo | **Conservar.** Sustentar a corrida até a fadiga. A passada reforçada deve cortar no cancelamento e na perda do estado. |
| **Guarda territorial do urso** · [`contencao`](imagens/auditoria-integral/movimentos/contencao.webp) | contencao · com urso | **Conservar.** O círculo no chão delimita a contenção montada. Levar um hostil à borda para verificar a célula coberta e sua expiração. |

## Ultimates do par de exclusivas

As famílias resultam dos papéis das teclas 1 e 2. A coleta enumera os 81 pares distintos dos cinco kits. O Mago, o Guerreiro e o Arqueiro podem entregar etapas temáticas no lugar de um servo. No Necromante e no Aventureiro a entidade criada vem do veículo compilado. [Famílias e etapas](../src/data/ultimates.json) · [Seleção do par](../src/combat/ultimate-do-par.ts) · [Veículo de classe](../src/combat/fios-ultimate.ts) · [Sinais das ultimates](../src/render/vfx/resultados-ultimate.ts)

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Aniquilação** · [`ult_aniquilacao`](imagens/auditoria-integral/ultimates/ult_aniquilacao.webp) | quadrado de raio 3 → célula · dano 4d6 · fase `ult_aniquilacao_1` 400 ms | **Conservar.** Par de exemplo `mergulho` + `rasante`. Os dois sóis convergem sobre a mesma área. A segunda fase chega 400 ms depois na base. Conservar dois golpes distinguíveis no centro. |
| **Execução presa** · [`ult_execucao_presa`](imagens/auditoria-integral/ultimates/ult_execucao_presa.webp) | quadrado de raio 2 → célula · dano 2d6 · enraizamento 2 s · fase `ult_execucao_presa_1` 600 ms | **Conservar.** Par de exemplo `grito_do_falcao` + `mergulho`. Separar os grilhões do primeiro golpe, a lâmina da segunda fase e a queda de quem realmente cruzou o limiar de execução. |
| **Sangria** · [`ult_sangria`](imagens/auditoria-integral/ultimates/ult_sangria.webp) | quadrado de raio 2 → célula · dano 3d6 · cura 6 nos aliados · cura 6 no lançador | **Conservar.** Par de exemplo `mergulho` + `retorno_ao_punho`. Comparar aliado vivo ferido, dono ferido e vítima hostil. O sangue parte do contato e cada cruz precisa aparecer no aliado que efetivamente ganhou PV. |
| **Contragolpe** · [`ult_contragolpe`](imagens/auditoria-integral/ultimates/ult_contragolpe.webp) | próprio → próprio · guardar absorvido 3,5 s no lançador · escudo acumulado 4 25% 3 s no lançador · escudo 16 3 s no lançador · fase `ult_contragolpe_1` 3 s no lançador | **Conservar.** Par de exemplo `lanca_de_gelo` + `afinidade_elemental`. Armar a casca e variar o dano recebido antes da devolução. Acentuar o estilhaço na fase que devolve o dano armazenado. |
| **Cometa** · [`ult_cometa`](imagens/auditoria-integral/ultimates/ult_cometa.webp) | linha de raio 1 → célula · dano 3d6 · avanço 6 no lançador · fase `ult_cometa_1` 300 ms | **Conservar.** Par de exemplo `redemoinho` + `investida_de_escudo`. Seguir o avanço no corredor e a cratera da segunda fase. A borda lesiva deve desaparecer quando os quatro segundos de campo acabam. |
| **Exército em fúria** · [`ult_exercito_em_furia`](imagens/auditoria-integral/ultimates/ult_exercito_em_furia.webp) | quadrado de raio 1 → célula · dano 2d6 · invocação `espectro` 2 6 s no lançador · comandar mortos 60% 4 s no lançador · explodir ao cair 10 4 s nos aliados | **Conservar.** Par de exemplo `mergulho` + `tempestade_de_penas`. Ver a ordem chegar às invocações ou à etapa que a classe materializa. A morte de um aliado marcado dispara a explosão independente. |
| **Cárcere** · [`ult_carcere`](imagens/auditoria-integral/ultimates/ult_carcere.webp) | quadrado de raio 3 → célula · dano 2d6 · enraizamento 2,5 s · fase `ult_carcere_1` 1,5 s | **Conservar.** Par de exemplo `grito_do_falcao` + `garras_cegantes`. O primeiro enraizamento e o fecho da fase posterior devem ter ritmos distintos. A tentativa sobre imune conserva suas saídas visuais livres. |
| **Santuário** · [`ult_santuario`](imagens/auditoria-integral/ultimates/ult_santuario.webp) | quadrado de raio 2 → célula · cura 2d6 · campo de cura 4 6 s · enraizamento 1 s | **Conservar.** Par de exemplo `grito_do_falcao` + `retorno_ao_punho`. Aliado ferido no centro, hostil no centro e hostil na borda. Confirmar cura no aliado, imobilização no hostil da borda e o centro legível durante os pulsos. |
| **Fortaleza** · [`ult_fortaleza`](imagens/auditoria-integral/ultimates/ult_fortaleza.webp) | próprio → próprio · muralha pedra 6 s no lançador · escudo 14 6 s no lançador · reflexo de contato 6 s no lançador atordoamento | **Conservar.** Par de exemplo `nova_glacial` + `afinidade_elemental`. Comparar a fileira construída atrás do dono à casca em seu corpo. O reflexo atordoa o atacante em contato, por isso o entalhe deve acompanhá-lo. |
| **Armadilha viva** · [`ult_armadilha_viva`](imagens/auditoria-integral/ultimates/ult_armadilha_viva.webp) | linha de raio 1 → célula · dano 2d6 · armadilha 8 12 s no lançador enraizamento · avanço 5 no lançador · rastro efeito 3 s no lançador enraizamento | **Conservar.** Par de exemplo `investida_de_escudo` + `brado`. Marcar o começo do avanço e o rastro de prisões. Os mecanismos aguardam abertos até o gatilho de cada célula. |
| **Carcereiros** · [`ult_carcereiros`](imagens/auditoria-integral/ultimates/ult_carcereiros.webp) | ao redor de raio 3 → inimigo · invocação `espectro` 2 8 s no lançador · puxão 2 · enraizamento 1,5 s | **Conservar.** Par de exemplo `grito_do_falcao` + `tempestade_de_penas`. Puxar um alvo para junto dos guardas. Separar ganchos no inimigo e os corpos ou etapas que a classe consegue invocar. |
| **Renascer** · [`ult_renascer`](imagens/auditoria-integral/ultimates/ult_renascer.webp) | ao redor de raio 3 → aliados · cura 4d6 · cura periódica 3 6 s · imune dano 1 s · levantar 3 30% no lançador | **Conservar.** **Reserva de catálogo.** A barra atual não gera esse par de papéis. Derrubar um aliado e ferir outro. O pilar da ressurreição pertence ao revivido. No aliado já vivo podem entrar cura e proteção. |
| **Bastião** · [`ult_bastiao`](imagens/auditoria-integral/ultimates/ult_bastiao.webp) | ao redor de raio 3 → aliados · escudo 12 3 s · fase `ult_bastiao_1` 2 s · fase `ult_bastiao_1` 4 s · fase `ult_bastiao_1` 6 s | **Conservar.** **Reserva de catálogo.** A barra atual não gera esse par de papéis. Quebrar um escudo no intervalo entre fases. Marcar os pulsos de renovação aos dois, quatro e seis segundos base no aliado. |
| **Peregrino** · [`ult_peregrino`](imagens/auditoria-integral/ultimates/ult_peregrino.webp) | linha de raio 1 → célula · cura 2d6 · avanço 5 no lançador · campo de cura 3 5 s · rastro efeito 5 s no lançador cura | **Conservar.** **Reserva de catálogo.** A barra atual não gera esse par de papéis. Seguir a rota de avanço. Conferir onde o campo final e a trilha de cura acolhem um aliado que chega depois. |
| **Guardiões** · [`ult_guardioes`](imagens/auditoria-integral/ultimates/ult_guardioes.webp) | ao redor de raio 3 → aliados · cura 2d6 · invocação `espectro` 3 10 s no lançador · cura periódica 2 10 s | **Conservar.** Par de exemplo `tempestade_de_penas` + `retorno_ao_punho`. A bênção de grupo alcança os aliados feridos. As três luzes devem distinguir as presenças reais do veículo escolhido pela classe. |
| **Inabalável** · [`ult_inabalavel`](imagens/auditoria-integral/ultimates/ult_inabalavel.webp) | ao redor de raio 4 → inimigo · imune dano 3 s no lançador · desafiado 30% 3 s | **Conservar.** **Reserva de catálogo.** A barra atual não gera esse par de papéis. O corpo do usuário recebe imunidade, os hostis recebem provocação. Distribuir um inimigo em cada lado para ver os dois destinatários. |
| **Avanço blindado** · [`ult_avanco_blindado`](imagens/auditoria-integral/ultimates/ult_avanco_blindado.webp) | linha de raio 1 → célula · dano 3d6 · avanço 6 no lançador · escudo 16 4 s no lançador · empurrão 2 | **Conservar.** **Reserva de catálogo.** A barra atual não gera esse par de papéis. Observar a proa de escudo e o avanço. Comparar o empurrão da presa com o escudo que ficou no portador. |
| **Muralha viva** · [`ult_muralha_viva`](imagens/auditoria-integral/ultimates/ult_muralha_viva.webp) | próprio → próprio · invocação `espectro` 3 6 s no lançador · interceptação 12 6 s no lançador · escudo 8 6 s nos aliados | **Conservar.** Par de exemplo `comando_sepulcral` + `mortalha_funebre`. Marcar quem recebeu a interceptação e quem ganhou escudo. Disparar um projétil para localizar o ponto efetivo da defesa. |
| **Tempestade de passos** · [`ult_tempestade_de_passos`](imagens/auditoria-integral/ultimates/ult_tempestade_de_passos.webp) | contato → inimigo · dano 2d6 · teleporte no lançador · fase `ult_tempestade_de_passos_1` 300 ms · fase `ult_tempestade_de_passos_1` 600 ms · fase `ult_tempestade_de_passos_1` 900 ms | **Conservar.** **Reserva de catálogo.** A barra atual não gera esse par de papéis. A primeira mudança de posição precede três fases aos 300, 600 e 900 ms. Contar os golpes e distinguir a posição real de cada silhueta. |
| **Matilha** · [`ult_matilha`](imagens/auditoria-integral/ultimates/ult_matilha.webp) | linha de raio 1 → célula · dano 3d6 · empurrão 2 · invocação `espectro` 2 5 s no lançador | **Conservar.** **Reserva de catálogo.** A barra atual não gera esse par de papéis. As garras anunciam a onda em linha. A presa empurrada e os veículos invocados exigem marcas distintas nos respectivos centros. |
| **Legião** · [`ult_legiao`](imagens/auditoria-integral/ultimates/ult_legiao.webp) | próprio → próprio · invocação `espectro` 6 10 s no lançador | **Conservar.** Par de exemplo `comando_sepulcral` + `levante_profano`. A contagem base é seis. Observar as mãos do Necromante, as cópias de fera do Aventureiro e os veículos das demais classes quando o palco é estreito. |

## Geradas por semente

As 30 fichas usam sementes determinísticas de nível 4 e o resultado do compilador. Os dados, os estados adicionais, o alcance e o nome podem variar em outra semente do mesmo par. O gerador passou a compor o título com vocabulário da geometria e da matéria. Comparamos 1.200 livros contra a versão anterior, em 300 sementes nos níveis 1, 4, 17 e 60. Os campos compilados de combate, os marcos e os caminhos de evolução permaneceram idênticos. [Procedimento de geração](../src/combat/gerar-habilidade.ts) · [Vocabulário e pesos](../src/data/elementos.json) · [Seleção de assinatura](../src/render/vfx/resolver.ts) · [Células e acerto](../src/render/vfx/comuns-resultados.ts)

### Fogo

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Esfera bruxuleante de brasa** · [`g_grnhia_4`](imagens/auditoria-integral/geradas/g_grnhia_4.webp) | projétil → inimigo · dano 4d4 · silenciar 1,2 s · queimando 3 3 s | **Conservar.** **projétil.** Uma esfera de brasa viaja e alcança a presa. Pôr um obstáculo no trajeto e confirmar onde termina o voo. |
| **Chuva voraz de cinzas** · [`g_xjaz0k_4`](imagens/auditoria-integral/geradas/g_xjaz0k_4.webp) | quadrado de raio 1 → inimigo · dano 3d6 · queimando 3 3 s | **Conservar.** **quadrado.** Fagulhas marcam o quadrado da mira. O centro e os quatro cantos devem aparecer durante a descarga única. |
| **Fenda incandescente de fogo** · [`g_bapugf_4`](imagens/auditoria-integral/geradas/g_bapugf_4.webp) | linha → inimigo · dano 2d8 · queimando 3 3 s | **Conservar.** **linha.** O risco se estende a partir do emissor. Ver a última célula acender ao longo da linha e separar o rastro da queimadura do alvo. |
| **Roda ardente de brasas** · [`g_c8cw6p_4`](imagens/auditoria-integral/geradas/g_c8cw6p_4.webp) | ao redor de raio 1 → inimigo · dano 4d4 · queimando 3 3 s | **Conservar.** **ao redor.** O anel se expande do corpo. Um inimigo atrás do conjurador verifica a cobertura e o centro. |
| **Palma rubra de fogo** · [`g_2g2ku5_4`](imagens/auditoria-integral/geradas/g_2g2ku5_4.webp) | contato → inimigo · dano 5d8 · queimando 3 3 s | **Conservar.** **contato.** A mão inflamada alcança o adversário próximo. Comparar o soco, o dano e uma eventual semente com empurrão. |
| **Rajada incandescente de brasas** · [`g_k5d42p_4`](imagens/auditoria-integral/geradas/g_k5d42p_4.webp) | cone de raio 2 → inimigo · dano 1d8 · silenciar 1,2 s · queimando 3 3 s | **Conservar.** **cone.** O jato abre das mãos pela frente. Comparar o estreitamento perto do corpo com a frente larga sobre as células calculadas. |

### Gelo

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Lança silenciosa de cristal** · [`g_1acgcku_4`](imagens/auditoria-integral/geradas/g_1acgcku_4.webp) | projétil → inimigo · dano 6d6 · resfriado 30% 3 s | **Conservar.** **projétil.** O estilhaço atravessa o espaço com arestas legíveis. Mover a presa para separar a ponta da cristalização no alvo. |
| **Nevasca gélida de agulhas** · [`g_12fg4ou_4`](imagens/auditoria-integral/geradas/g_12fg4ou_4.webp) | quadrado de raio 1 → inimigo · dano 4d6 · resfriado 30% 3 s | **Conservar.** **quadrado.** A tempestade concentra cristais no quadrado escolhido. Conferir que o brilho remanescente no solo termina com seu gesto. |
| **Fenda pálida de geada** · [`g_w0vfwp_4`](imagens/auditoria-integral/geradas/g_w0vfwp_4.webp) | linha → inimigo · dano 3d8 · resfriado 30% 3 s | **Conservar.** **linha.** A lança glacial marca uma faixa estreita. Uma presa lateral separa a largura desenhada das células realmente atingíveis. |
| **Roda pálida de granizo** · [`g_pmar4k_4`](imagens/auditoria-integral/geradas/g_pmar4k_4.webp) | ao redor de raio 1 → inimigo · dano 4d6 · puxão 1 · resfriado 30% 3 s | **Conservar.** **ao redor.** A nova parte do conjurador. Repetir com presas em costas e frente para ver que o gelo se abre radialmente. |
| **Garra cortante de gelo** · [`g_1selg63_4`](imagens/auditoria-integral/geradas/g_1selg63_4.webp) | contato → inimigo · dano 5d8 · resfriado 30% 3 s | **Conservar.** **contato.** O toque reveste de frio a presa próxima. Acompanhar seu resfriamento ou congelamento apenas conforme o estado aceito. |
| **Rajada gélida de gelo** · [`g_1oo198z_4`](imagens/auditoria-integral/geradas/g_1oo198z_4.webp) | cone de raio 2 → inimigo · dano 3d6 · resfriado 30% 3 s | **Conservar.** **cone.** As agulhas abrem em leque frontal. Deixar o centro livre para conferir as duas extremidades do cone calculado. |

### Raio

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Seta veloz de relâmpago** · [`g_1r43u34_4`](imagens/auditoria-integral/geradas/g_1r43u34_4.webp) | projétil → inimigo · dano 4d8 · modificar dano 20% 3 s · eletrizado 2,5 s | **Conservar.** **projétil.** A descarga elétrica tem um corpo que viaja. Julgar a ponta móvel em vez de antecipar o dano na preparação. |
| **Chuva trovejante de coriscos** · [`g_1k4qnxe_4`](imagens/auditoria-integral/geradas/g_1k4qnxe_4.webp) | quadrado de raio 1 → inimigo · dano 6d4 · eletrizado 2,5 s | **Conservar.** **quadrado.** Os pontos de descarga ocupam o quadrado da mira. Colocar hostis no centro e fora da extremidade para ler o alcance. |
| **Linha trovejante de plasma** · [`g_1kpj5az_4`](imagens/auditoria-integral/geradas/g_1kpj5az_4.webp) | linha → inimigo · dano 4d8 · eletrizado 2,5 s | **Conservar.** **linha.** Os arcos marcam a linha resolvida. As pontas laterais devem conservar a largura contratada pelas células da fase. |
| **Roda ofuscante de faíscas** · [`g_dqsfak_4`](imagens/auditoria-integral/geradas/g_dqsfak_4.webp) | ao redor de raio 1 → inimigo · dano 3d6 · silenciar 1,2 s · eletrizado 2,5 s | **Conservar.** **ao redor.** O pulso de plasma parte do jogador em todas as direções. Verificar o inimigo imediatamente atrás do corpo. |
| **Palma veloz de trovão** · [`g_tksv2k_4`](imagens/auditoria-integral/geradas/g_tksv2k_4.webp) | contato → inimigo · dano 5d6 · movimento bloqueado 1 s · eletrizado 2,5 s | **Conservar.** **contato.** O toque elétrico salta entre mão e presa próxima. Uma segunda descarga sobre outro corpo exige um salto ou acerto confirmado. |
| **Língua ofuscante de raios** · [`g_l305sz_4`](imagens/auditoria-integral/geradas/g_l305sz_4.webp) | cone de raio 2 → inimigo · dano 2d6 · eletrizado 2,5 s | **Conservar.** **cone.** Ramos elétricos se abrem para a frente. Testar uma vítima lateral fora da boca do cone para reconhecer o limite. |

### Veneno

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Agulha pútrida de cicuta** · [`g_1csixez_4`](imagens/auditoria-integral/geradas/g_1csixez_4.webp) | projétil → inimigo · dano 3d8 · envenenamento 2 50% 5 s | **Conservar.** **projétil.** O dardo tóxico penetra e deixa a infecção no corpo. Mover a vítima para distinguir veneno persistente do projétil. |
| **Nuvem pútrida de esporos** · [`g_uifwsu_4`](imagens/auditoria-integral/geradas/g_uifwsu_4.webp) | quadrado de raio 1 → inimigo · dano 5d4 · envenenamento 2 50% 5 s | **Conservar.** **quadrado.** Gotas viscosas ocupam o quadrado da mira. Comparar o instante do golpe ao dano posterior da toxina na vítima que se afastou. |
| **Estria acre de veneno** · [`g_ygy0qu_4`](imagens/auditoria-integral/geradas/g_ygy0qu_4.webp) | linha → inimigo · dano 5d4 · envenenamento 2 50% 5 s | **Conservar.** **linha.** O fio tóxico deve respeitar a faixa estreita apesar da assinatura compartilhada com cone. Posicionar duas presas lado a lado. |
| **Coroa amarga de toxinas** · [`g_1xioiv9_4`](imagens/auditoria-integral/geradas/g_1xioiv9_4.webp) | ao redor de raio 1 → inimigo · dano 2d6 · puxão 1 · envenenamento 2 50% 5 s | **Conservar.** **ao redor.** A névoa tóxica abre a partir do emissor. Verificar o centro no repouso do lançador e o veneno na vítima em fuga. |
| **Garra pútrida de peçonha** · [`g_6ekos5_4`](imagens/auditoria-integral/geradas/g_6ekos5_4.webp) | contato → inimigo · dano 2d8 · silenciar 1,2 s · envenenamento 2 50% 5 s | **Conservar.** **contato.** O contato viscoso suja a presa adjacente. A toxina acompanha o alvo durante seus passos fora da célula inicial. |
| **Baforada amarga de peçonha** · [`g_1eaygiu_4`](imagens/auditoria-integral/geradas/g_1eaygiu_4.webp) | cone de raio 2 → inimigo · dano 3d4 · envenenamento 2 50% 5 s | **Conservar.** **cone.** O leque de gotas cresce em largura a partir do usuário. Comparar as duas laterais com a versão linear de veneno. |

### Psíquico

| Habilidade e conceito | Entrega e efeito na base | Parecer e sinal que decide o aceite |
|---|---|---|
| **Seta lancinante de memória** · [`g_4w55oa_4`](imagens/auditoria-integral/geradas/g_4w55oa_4.webp) | projétil → inimigo · dano 5d6 · exposição 20% 4 s | **Conservar.** **projétil.** Uma agulha mental voa com direção e ponta visíveis. Colocar a presa longe para ler a diferença entre intenção e chegada. |
| **Rede insana de delírios** · [`g_1v2ly14_4`](imagens/auditoria-integral/geradas/g_1v2ly14_4.webp) | quadrado de raio 1 → inimigo · dano 5d4 · movimento bloqueado 1 s · exposição 20% 4 s | **Conservar.** **quadrado.** O símbolo de mente partida abre no ponto escolhido. Conferir a dissociação entre o emissor distante e o centro da área. |
| **Fenda oculta de memória** · [`g_4bcoap_4`](imagens/auditoria-integral/geradas/g_4bcoap_4.webp) | linha → inimigo · dano 3d8 · modificar dano 20% 3 s · exposição 20% 4 s | **Conservar.** **linha.** O pulso mental avança em linha estreita. Uma semente com puxão deve mover a presa só depois do acerto confirmado. |
| **Roda oculta de ecos** · [`g_17wdrqp_4`](imagens/auditoria-integral/geradas/g_17wdrqp_4.webp) | ao redor de raio 1 → inimigo · dano 3d6 · movimento bloqueado 1 s · exposição 20% 4 s | **Conservar.** **ao redor.** Os olhos se acendem ao redor do lançador. Contrapor a uma mira distante para que o centro da onda fique inequívoco. |
| **Garra insana de pesadelo** · [`g_n686af_4`](imagens/auditoria-integral/geradas/g_n686af_4.webp) | contato → inimigo · dano 8d6 · exposição 20% 4 s | **Conservar.** **contato.** O toque mental atinge um único adversário próximo. Testar uma semente com empurrão e outra que só causa dano. |
| **Rajada perene de sussurros** · [`g_f97yef_4`](imagens/auditoria-integral/geradas/g_f97yef_4.webp) | cone de raio 2 → inimigo · dano 5d4 · exposição 20% 4 s | **Conservar.** **cone.** A frente mental abre em cone e pode afetar vários inimigos. A forma das células distingue a onda frontal da versão em linha. |

## Identidade natural das cinco classes

Estes mecanismos acompanham o personagem desde a escolha da classe. O jogador os percebe na barra, nas entidades em cena ou durante o uso de uma habilidade. Não ocupam um espaço adicional no catálogo de livros.

| Classe | Conceito e resultado | Sinal que distingue a identidade |
| --- | --- | --- |
| Guerreiro | A Fúria acumula em golpes básicos que ferem. Ao encher, reforça a própria cura. O intervalo sem atacar esvazia a barra. | Comparar a barra antes de um golpe que erra e de um que causa dano. Em Frenesi, ela se mantém no topo durante o estado e esvazia ao terminar. [Fúria](../src/combat/furia.ts) |
| Arqueiro | A Mira firme carrega enquanto o Arqueiro evita dano. O próximo disparo elegível consome a barra cheia e pode atravessar mais de uma vítima. | Enfileirar duas presas, vigiar a barra entre os tiros e comparar o projétil carregado com o tiro ordinário. A passagem pela primeira vítima pertence à carga. [Mira firme](../src/combat/mira.ts) |
| Mago | A magia ofensiva de elemento elegível ativa a encarnação correspondente. A afinidade e os marcos alteram os elementos disponíveis e a duração. | O chip exibe o elemento e os segundos restantes. Trocar de fogo para gelo, conferir o tempo e relacionar a nova cor ao Mago enquanto a magia anterior termina no cenário. [Encarnações](../src/combat/encarnacao.ts) · [Indicador](../src/ui/barra-classe.ts) |
| Necromante | O limite e o tipo de servo determinam a contagem mostrada junto à vida. Invocações fora do limite podem coexistir com as que ocupam vaga. | Comparar o contador e as figuras quando nasce um servo comum, surge um extra e morre um deles. Cada mudança precisa corresponder ao dono daquele exército. [Contagem dos servos](../src/ui/barra-classe.ts) |
| Aventureiro | A fera acompanha o dono, participa da seleção de alvo e compartilha parte do dano recebido. O companheiro serve de origem para as ordens à fera. | Afastar o companheiro do dono e intercalar uma ordem ofensiva, o ataque básico e uma postura. A ordem parte da fera, o básico sai da mão equipada e a postura reveste o Aventureiro. [Companheiro](../src/combat/companheiro.ts) · [Emissor da habilidade](../src/combat/acao.ts) |

## Passivas de compatibilidade

As 18 definições antigas têm destino no conversor de bolsas. Ao carregar uma ficha antiga, o jogador passa a usar a apresentação do sucessor. O bônus histórico registrado abaixo explica o conceito que o nome antigo representava. [Registro de passivas](../src/data/skills.json) · [Mapa de equivalências](../src/data/nucleos.json) · [Migração da bolsa](../src/save/migracao-40.ts)

| ID histórico | Conceito original | Correção de leitura ao migrar |
|---|---|---|
| [`pele_de_pedra`](imagens/auditoria-integral/passivas/pele_de_pedra.webp) | Armadura natural com +10% de vida máxima e dois de defesa. | Comparar PV máximos e defesa histórica antes de abrir a bolsa migrada. A migração entrega [`escudo_terra`](imagens/auditoria-integral/comuns/escudo_terra.webp). |
| [`tenacidade`](imagens/auditoria-integral/passivas/tenacidade.webp) | Resistência que encurtava os controles recebidos em 15%. | Cronometrar o mesmo controle com o portador original e observar a recuperação antecipada. A migração entrega [`grito_fisico`](imagens/auditoria-integral/comuns/grito_fisico.webp). |
| [`disciplina_marcial`](imagens/auditoria-integral/passivas/disciplina_marcial.webp) | Eficiência marcial reduzia o custo dos ataques físicos em 10%. | Tomar o consumo de recurso do mesmo golpe físico como referência. A migração entrega [`grito_fisico`](imagens/auditoria-integral/comuns/grito_fisico.webp). |
| [`fluxo_restaurador`](imagens/auditoria-integral/passivas/fluxo_restaurador.webp) | Um quarto do fluxo restaurador alimentava o escudo. | Ferir e curar um aliado para medir o escudo que sobra depois do ganho de PV. A migração entrega [`cura_fisico`](imagens/auditoria-integral/comuns/cura_fisico.webp). |
| [`couraca_treinada`](imagens/auditoria-integral/passivas/couraca_treinada.webp) | O treinamento da couraça mitigava 10% do dano físico. | Repetir um único golpe físico contra o portador e comparar o dano que atravessa a defesa. A migração entrega [`escudo_terra`](imagens/auditoria-integral/comuns/escudo_terra.webp). |
| [`manto_runico`](imagens/auditoria-integral/passivas/manto_runico.webp) | O manto absorvia 15% do dano mágico. | Alternar um impacto mágico e um físico e conferir onde a mitigação age. A migração entrega [`escudo_gelo`](imagens/auditoria-integral/comuns/escudo_gelo.webp). |
| [`foco_arcano`](imagens/auditoria-integral/passivas/foco_arcano.webp) | Ataques mágicos ganhavam 10% de dano e 5% de redução de recarga. | Cronometrar dois disparos da mesma magia e confrontar o dano da primeira chegada. A migração entrega [`feixe_raio`](imagens/auditoria-integral/comuns/feixe_raio.webp). |
| [`sangue_quente`](imagens/auditoria-integral/passivas/sangue_quente.webp) | O calor dava resistência a fogo e encurtava frio e peso nos pés. | Comparar a duração de frio e atolamento separadamente da resistência a um impacto de fogo. A migração entrega [`postura_fogo`](imagens/auditoria-integral/comuns/postura_fogo.webp). |
| [`brasa_interior`](imagens/auditoria-integral/passivas/brasa_interior.webp) | Um acerto podia acender uma queimadura de três segundos. | Só procurar brasa no alvo depois de um acerto que ative a chance histórica. A migração entrega [`campo_fogo`](imagens/auditoria-integral/comuns/campo_fogo.webp). |
| [`imunidade_adquirida`](imagens/auditoria-integral/passivas/imunidade_adquirida.webp) | A adaptação dava resistência a veneno e encurtava os estados nocivos correspondentes. | Envenenar o portador e observar a duração real da marca sobre ele. A migração entrega [`cura_veneno`](imagens/auditoria-integral/comuns/cura_veneno.webp). |
| [`toxinas_potentes`](imagens/auditoria-integral/passivas/toxinas_potentes.webp) | A toxina podia reforçar em 20% o veneno e acrescentar um segundo à duração. | Cronometrar a última pulsação no envenenado e conferir o total de dano. A migração entrega [`chuva_veneno`](imagens/auditoria-integral/comuns/chuva_veneno.webp). |
| [`peso_da_rocha`](imagens/auditoria-integral/passivas/peso_da_rocha.webp) | Ataques ganhavam 15% contra presas enraizadas, atordoadas ou imobilizadas. | Acertar a mesma vítima livre e depois presa para isolar o multiplicador. A migração entrega [`nova_terra`](imagens/auditoria-integral/comuns/nova_terra.webp). |
| [`silhueta_esquiva`](imagens/auditoria-integral/passivas/silhueta_esquiva.webp) | A defesa premiava esquiva e ampliava a chance enquanto invisível. | Comparar as tentativas de esquiva quando a silhueta está visível e quando se oculta. A migração entrega [`recuo_gelo`](imagens/auditoria-integral/comuns/recuo_gelo.webp). |
| [`golpe_traicoeiro`](imagens/auditoria-integral/passivas/golpe_traicoeiro.webp) | Um ataque pelas costas ganhava 20% de dano. | Acertar a mesma criatura pela frente e depois por trás e relacionar o aumento à orientação. A migração entrega [`marca_trevas`](imagens/auditoria-integral/comuns/marca_trevas.webp). |
| [`graca`](imagens/auditoria-integral/passivas/graca.webp) | O alvo recebia mais cura e resistia a trevas. | Ferir com trevas e, em seguida, curar o portador para medir as duas partes da graça. A migração entrega [`cura_sagrado`](imagens/auditoria-integral/comuns/cura_sagrado.webp). |
| [`zelo`](imagens/auditoria-integral/passivas/zelo.webp) | A ofensiva sagrada ganhava dano e ignorava parte da resistência. | Aplicar o mesmo golpe sagrado contra um inimigo resistente e observar quanto dano atravessa. A migração entrega [`grito_sagrado`](imagens/auditoria-integral/comuns/grito_sagrado.webp). |
| [`mente_blindada`](imagens/auditoria-integral/passivas/mente_blindada.webp) | A mente resistia a medo, confusão e duração de silêncio. | Separar medo, confusão e silêncio e conferir imunidade ou duração em cada aplicação. A migração entrega [`maldicao_psiquico`](imagens/auditoria-integral/comuns/maldicao_psiquico.webp). |
| [`pressao_mental`](imagens/auditoria-integral/passivas/pressao_mental.webp) | O ataque se beneficiava de uma presa já controlada. | Preparar uma presa com controle elegível antes de registrar o dano da magia seguinte. A migração entrega [`explosao_psiquico`](imagens/auditoria-integral/comuns/explosao_psiquico.webp). |

## Gestos dos dez instrumentos de classe

A relíquia responde à ação já descrita na ficha da classe. O teste equipa e desequipa o item com a mesma habilidade. [Pareamento entre item e habilidade](../src/data/instrumentos.ts) · [Animação do instrumento](../src/render/vivos/gesto-das-reliquias.ts)

| Instrumento | Habilidade | Gesto condicional a conservar |
|---|---|---|
| `broquel_da_contramare` | `investida_de_escudo` | As sete valvas abrem na investida. A frente do broquel acompanha o braço. |
| `paves_do_campanario` | `brado` | Os postigos abrem e o sino oscila durante o brado. |
| `aljava_da_urze` | `flecha_perfurante` | A flecha sobe na aljava e desaparece na soltura. O carrossel acompanha o preparo. |
| `aljava_do_eclipse` | `tiro_em_leque` | O ponteiro solar gira durante a saraivada e a haste deixa a aljava na soltura. |
| `diapasao_de_geada` | `raio_em_cadeia` | As hastes vibram em sentidos opostos ao disparo. O cristal ressonador sobe. |
| `ampulheta_da_imobilidade` | `lanca_de_gelo` | A ampulheta gira no preparo da descarga e assenta na volta à guarda. |
| `turibulo_de_cicuta` | `dardo_funesto` | O pêndulo abre o arco e surgem mechas de fumaça no disparo da seta de almas. |
| `regente_do_ossuario` | `comando_sepulcral` | A marionete inclina e dobra enquanto o dono comanda os mortos reais. |
| `laco_das_tres_luas` | `mergulho` | Os três ramais abrem com a ordem da fera e recolhem ao fim do gesto. |
| `trompa_da_alvorada` | `retorno_ao_punho` | A mão leva o bocal aos lábios na janela do instinto e o apoio acompanha o braço. |

