# Contas, acampamentos e descanso

## Vínculos e permissões

O servidor identifica amigos e membros de guilda pela conta autenticada. O nome que os outros jogadores veem acompanha o personagem conectado. Na primeira leitura dos vínculos antigos, o servidor associa os personagens encontrados às contas, elimina pedidos repetidos e preserva amizades aceitas. Os registros continuam na tabela de vínculos existente. Uma conta que já participava de guildas diferentes pode selecionar a guilda ativa no painel. Novas adesões continuam limitadas a uma guilda.

A party de combate tem uma vaga por conta e fica em memória no servidor. Trocar de personagem mantém o grupo e a liderança. Sair explicitamente da party libera a vaga. A party recebe o nome inicial “Companhia de …” e o líder pode alterá-lo no painel Party.

Cada conta pode manter um acampamento próprio no mundo e usar barracas de outros jogadores. Todos os personagens da conta podem usar o baú pessoal, levantar, mover e administrar o mesmo acampamento. Na primeira carga de um save antigo, fica o primeiro acampamento válido na ordem dos slots. Na migração, cada personagem recebe um **Baú de resgate** com os itens e o ouro dos seus antigos acampamentos, inclusive o que ficou ativo. As cotas antigas são devolvidas aos respectivos depositantes. O restante, incluindo o ouro coletivo e as cotas sem personagem identificável, fica com o anfitrião. O banco e o cargueiro permitem retirar quantidades para o inventário, o banco ou o acampamento da conta. O baú de resgate não aceita depósitos.

A primeira montagem é gratuita. No ermo, fora de combate, use **Acampamentos → Mover acampamento para cá**. Cada mudança válida consome uma Pedra do Chamado da mochila. A chance base de saque por monstro é de 2%. A mudança preserva a vida restante, a fila de selos, os reforços, o baú pessoal e a duração da fogueira. O baú pessoal comporta 260 pilhas. Quando há uma mescla, quem inicia a mudança pode convidar os demais ou ir sozinho. Só o iniciador paga. Os demais ficam no ponto atual até aceitarem. Se necessário, o primeiro integrante que fica assume o local anterior com suas próprias defesas.

Dentro do círculo, **Gerenciar acampamento** abre a fila de proteção, as inscrições, o fogo e as permissões. Clicar na fogueira abre diretamente as magias do fogo. O dono pode conceder gestão a uma conta amiga fora da party. Gestores usam a própria mochila e não podem remover selos para obter reembolsos. O dono sempre pode editar sua barraca e descansar nela. A mescla mantém a barraca do dono e acrescenta uma barraca por participante. A gestão por amizade não concede barraca. O baú no mapa abre o inventário individual de cada participante. Em **Baús individuais da mescla** cada jogador pode liberar e revogar acesso ao próprio baú. A separação encerra essas autorizações. A mescla termina ao sair da party.

A Fortaleza e as nove barreiras elementais bloqueiam invasores e projéteis de qualquer nível. Cada selo tem 60 de resistência mais os reforços. Os elementais atacam até seis células e aplicam uma aura do mesmo elemento. O dano base é 8 contra monstros e 16 em retaliação PvP.

Tochas funcionam no entardecer, à noite e ao amanhecer. Apagam quando começa o dia. A tocha acesa em fogo encantado leva a cor e a magia pelos cinco minutos iniciais. Renovar a chama ou gastar mana prolonga apenas a luz. Cada personagem pode receber uma magia a cada dez dias do Mundo, mesmo trocando de fogueira ou reconectando. Durante a recarga é possível acender a tocha comum.

Chefes são imunes. A até 30 células de um chefe vivo, a magia da tocha fica suspensa, o prazo continua correndo e acender uma tocha comum não inicia recarga. Definhamento de várias tochas e fogueiras não se acumula. Repulsão usa verde, Definhamento violeta, Luz lunar azul e Chamado vermelho. Em **Início**, use **Cessar magia da tocha** para manter a luz ou **Apagar tocha** para encerrar ambos. Uma tocha comum dura cinco minutos antes de consumir mana.

O mapa, a viagem e o nascimento distinguem acampamentos de donos diferentes na mesma região. As permissões são conferidas novamente no servidor ao usar o destino. O tempo dos selos corresponde à duração restante de toda a fila. Um ataque pode quebrar a defesa antes desse prazo.

## Descanso

Abra Acampamentos ou clique na barraca do mapa. O título Meu identifica a sua conta. Nos outros acampamentos, aparece o nome do dono. Ir para permite marcar o destino ou usar fragmentos de portal. A edição da sua barraca reúne posição, formato, cor e abertura. A primeira alteração é livre. Depois, aguarde cinco ciclos completos para salvar outra alteração nessa barraca.

Interaja com sua barraca fora de combate para dormir. Use E ou o botão de interação para acordar. Movimento, ataques e viagens ficam bloqueados durante o sono. Morte, remoção da barraca ou perda de acesso interrompem o descanso.

| Tempo de sono contínuo | Estágio | Velocidade adicional de estudo |
| --- | --- | --- |
| Até completar 2 minutos | Leve | +10% |
| A partir de 2 minutos | Tranquilo | +20% |
| A partir de 5 minutos | Profundo | +30% |

Após oito minutos, a carga do descanso chega a 100%. É possível continuar dormindo e estudando com +30%. Ao acordar, a carga concede até +10% de velocidade de estudo por dez minutos. O bônus de regeneração de mana começa em até +30% e cai linearmente até zero nos mesmos dez minutos. Com quatro minutos de sono os valores iniciais são +5% e +15%. Os bônus não se acumulam. As viagens entre salas preservam o tempo restante. O tempo de sono conta enquanto o personagem está na simulação.

Clique nas barras de vida, mana ou XP para ver o estágio, a próxima mudança, os bônus previstos ao acordar e as condições atuais do personagem.

## Conferência local

- Os testes de conta e descanso estão em `tests/unit/conta-descanso.test.ts` e `tests/unit/estudo.test.ts`.
- A troca de personagem e a liderança são exercitadas em `tests/unit/mundo-servicos.test.ts`.
- A interação, o crescimento da barreira e a revogação durante o sono estão em `tests/net/acampamento-party.test.ts`.
- As demonstrações dos selos usam a sala de treino descartável e são exercitadas em `tests/unit/treino-menu.test.ts`.
