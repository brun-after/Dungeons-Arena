# Desafios da Party

Versão 1.1 · 16/12/2026

No Mundo, abra **Jornada → Party**. Você pode criar uma party, entrar por código e conferir a vida, o nível e a posição de cada companheiro. O painel consulta a sala a cada segundo enquanto está aberto. As coordenadas são locais à região ou ao interior.

## Como jogar

Escolha a modalidade, marque os participantes e envie o convite. Em PvP em times, o anfitrião fica no time A e escolhe A ou B para cada convidado. Um traço deixa a pessoa de fora. Qualquer membro pode convidar. O jogo começa quando todos aceitam. Convites expiram em um minuto.

Os jogadores precisam estar vivos na mesma região aberta e no mesmo canal para começar. A partida termina se alguém desistir, desconectar, deixar a party ou sair da região. Uma pessoa pode participar de um desafio por vez. Quem ficar de fora pode jogar outro desafio ao mesmo tempo.

| Modalidade | Como vencer |
| --- | --- |
| Corrida de abates | Atinja primeiro a meta escolhida, de 1 a 500 inimigos. |
| Contra o relógio | Faça mais abates no período escolhido, de 10 a 3.600 segundos. |
| Caça aos baús | Escolha a meta e a quantidade espalhada, até 40. Cada baú conta uma vez, ao terminar a abertura. Quando o último acaba, vale a maior pontuação. |
| Encontre e mate | Escolha a espécie. Cada participante caça uma criatura do próprio nível. O primeiro a abater sua presa vence. |
| PvP amistoso | Derrube o outro jogador. A luta para quando os dois ficam a 30 células ou mais. |
| PvP em times | De 2×2 a 5×5, elimine o time adversário. A distância máxima vale entre jogadores ainda na disputa. |
| Defesa do NPC | Mantenham o peregrino vivo por 90 segundos. Ele pode ficar parado ou caminhar, conforme o sorteio da partida. |
| Defesa do acampamento | Protejam o guardião da fogueira por 90 segundos. Usem **Renovar escudo** a até três células do guardião. O escudo dura até cinco segundos e pode quebrar antes. |

Nas duas provas de abate, o jogo continua no Mundo normal, com suas recompensas e riscos. A pontuação vai para quem deu o último golpe ou para o dono da invocação. A partilha de XP da party não duplica pontos. O servidor verifica as posições do jogador e do inimigo derrotado. Pontuações iguais no encerramento dão empate.

Nas outras modalidades, terminem o combate, a interação ou a troca antes de entrar. A sala usa cópias temporárias dos personagens, com vida e mana cheias. Ao sair, cada um volta ao local de partida com sua ficha original. A fogueira é temporária e as defesas não gastam materiais da mochila. As criaturas, os baús, os efeitos e o placar de uma partida privada não vão para os espectadores. Na caça, cada participante só recebe sua presa.

Os monstros da região continuam presentes em todas as modalidades. Nas partidas privadas, eles podem perseguir e derrubar os jogadores, e renascem dentro da própria partida. As ondas de defesa se somam aos monstros locais. Na caça aos baús, só abrir um baú dá ponto. Se todos caírem antes de concluir a busca, a partida termina em derrota. Em **Encontre e mate**, abater outra criatura da mesma espécie não vale como matar o alvo.

## Implementação

O contrato e os limites ficam em `src/mundo/desafio.ts` e `src/data/balance.json`. A sala decide quem pode participar e calcula o resultado em ticks. O conjunto de regiões válidas nasce com a região do anfitrião. Para desafios futuros que cubram várias regiões no atlas, o lugar central para definir a abrangência é `SalaDeDesafios.dentro`. A troca para outra sala ainda encerra a partida.

Os baús são sorteados em pontos alcançáveis, com pelo menos seis células entre eles. Os que ficam em arbustos ou mata fechada só entram na visão de quem se aproximar a três células. O servidor rejeita uma partida se faltar espaço válido para os objetivos.

Os testes ficam em `tests/net/desafios-party.test.ts` e `tests/e2e/desafios-party.spec.ts`.
