# Contas, acampamentos e descanso

## Vínculos e permissões

O servidor identifica amigos e membros de guilda pela conta autenticada. O nome que os outros jogadores veem acompanha o personagem conectado. Na primeira leitura dos vínculos antigos, o servidor associa os personagens encontrados às contas, elimina pedidos repetidos e preserva amizades aceitas. Os registros continuam na tabela de vínculos existente. Uma conta que já participava de guildas diferentes pode selecionar a guilda ativa no painel. Novas adesões continuam limitadas a uma guilda.

A party de combate tem uma vaga por conta e fica em memória no servidor. Trocar de personagem mantém o grupo e a liderança. Sair explicitamente da party libera a vaga. A party recebe o nome inicial “Companhia de …” e o líder pode alterá-lo no painel Party.

Cada conta pode manter um acampamento próprio por região, além dos acampamentos compartilhados. A ficha que montou o acampamento continua armazenando os dados. Todos os personagens da conta podem usar o baú pessoal, levantar, mover e administrar o mesmo acampamento. Na primeira carga, a sala consolida as vagas antigas. Se houver dois acampamentos da mesma conta na mesma região, fica o do primeiro slot e os bens dos baús da duplicata são recolhidos ao banco do slot de origem.

Cada totem controla suas próprias permissões. O acesso concedido à conta permite localizar o acampamento, ir até ele, usar a barraca e abrir o baú compartilhado (e o totem, com a gestão) mesmo sem a party, depois de mudar de party ou de o servidor reiniciar (D-233). Ele vale até o dono escolher “Sem acesso”, o que funciona mesmo com o convidado ausente. A mescla de acampamentos de contas diferentes termina quando a party é desfeita: o acampamento volta ao lugar dele com o que o membro guardou, e o acesso fica.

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
