# O Último Sino

**Versão:** 1.2 · **Data:** 25/12/2026 (as criaturas comuns refeitas, D-245)

Primeira campanha do Reino Central. A partir do **nível 10**, fale com a taverneira em qualquer vila do Reino Central. No quadro da taverna, escolha **Ouvir a história de Ada → Entrar e convocar aliados**. Em **Jornada → Missão do Reino** você acompanha a expedição. Somente personagens de nível 10 ou superior recebem e podem aceitar convites, mesmo à distância. A primeira pista está em Pedravale.

Oito pratos estão postos na casa de Ada. Sete pessoas desapareceram e ninguém se lembra de ter morado com ela. A receita do pão, porém, ainda pede farinha para oito.

## Formando a expedição

A expedição tem progresso próprio. Se dois grupos chegarem à mesma clareira, cada um encontrará seus próprios inimigos. Ao aceitar, você chama os jogadores da sua party e da sua guilda ativa que estão online no Reino Central, inclusive nos interiores. A pessoa que pertence às duas listas recebe um convite. Use **Convocar novos aliados** no conselho para alcançar quem chegou depois. É possível aceitar a distância, sem sair da party nem abandonar o que se está fazendo. **Participar** leva à história de quem fez o convite.

O painel mostra a história atual, o tamanho da expedição, o nível e os preparativos. Use **Marcar caminho** para orientar a viagem. Ao chegar, abra o painel de novo e escolha a ação descrita na missão. O grupo mantém um registro dos capítulos e dos favores concluídos. Desconectar preserva a participação. Ao voltar, o personagem recebe o progresso atual da expedição. Para trocar de expedição, saia da atual antes de aceitar o convite de outros aliados.

Cada encontro usa a média arredondada dos níveis dos participantes ativos no reino, mais cinco. Essa conta permanece fixa durante as ondas. Convites pendentes e personagens mortos não entram na conta. Uma equipe de níveis 10, 20 e 30, por exemplo, enfrenta guardiões de nível 25. A vida dos chefes e o número de oponentes também dependem do tamanho da expedição.

## Uma aventura de vários dias

Há dois períodos de preparação de 24 horas reais. O primeiro começa quando o grupo reúne os três cacos. Enquanto o bronze esfria, vale buscar suprimentos e resgatar os arqueiros. O segundo começa assim que o portal se abre. Já é possível explorar Véspera, enfrentar patrulhas, procurar as cartas e escoltar Lia antes de desafiar Neris.

- O grupo tem **72 horas por missão principal**, contadas a partir da liberação. O relógio corre mesmo com todos desconectados. O painel mostra o horário local do vencimento. Esgotado o prazo, a expedição é encerrada e a próxima começa em Pedravale.
- Se ninguém ficar de pé perto da luta, o encontro é cancelado. Voltem à missão, façam favores ou treinem antes de tentar de novo. Nem derrota nem favor reiniciam o relógio. Cada setor de Véspera pode gerar outra patrulha após cinco minutos.
- É possível concluir sozinho. Os chefes recebem 25% de vida adicional para um aventureiro solo. Em equipe, cada aliado além do primeiro acrescenta 55% à vida base. O nível da luta segue a regra da média mais cinco.
- **Sair da expedição** deixa o progresso com os demais. Para sair individualmente de Véspera, volte pelo portal. **Votar pela rendição** encerra a história para o grupo inteiro ao reunir mais da metade dos votos, incluindo os membros offline no cálculo. É possível retirar o voto. O próximo marco principal ou uma saída individual limpa a votação.
- Ao completar cinco marcos principais seguidos sem contribuir, o personagem sai automaticamente, inclusive se estiver desconectado. Causar dano, curar aliados na batalha, acionar um objetivo local, investigar uma pista ou concluir uma história paralela conta como participação. Derrotas e tempo de preparação não acumulam faltas.
- O encerramento afeta somente a expedição. A têmpera e o prêmio já recebidos ficam registrados no personagem.

## Seis capítulos

| Capítulo | O que está em jogo |
| --- | --- |
| Uma mesa para oito | Recuperar os registros de Pedravale e enfrentar Orvel antes que ele apague o nome de Ada. |
| Os três cacos | Tomar a coroa de Haldora, o badalo de Malco e o bronze do Devorador de Ecos. |
| O preço da vitória | Ler o juramento pelo lado de dentro do sino e libertar o ferreiro Ivo das mãos de Ulmar. |
| As sete vozes | Recuperar as lembranças da família, derrubar a Oitava Bandeira e defender o portal por doze ondas. |
| Véspera | Seguir os caminhos do reino perdido e tomar as chaves da Barqueira, de Téssaro e da Cerva. |
| A praça dos juramentos | Resistir à guarda do palácio. Só quando os aliados estiverem prontos, tocar o sino no trono e confirmar a última badalada. |

## Antes de tocar o sino

Depois de resgatar Ivo, aproxime-se da forja de uma vila com a arma escolhida na mão principal e escolha **Temperar arma equipada** no painel. A têmpera acrescenta 12% ao bônus de dano de itens enquanto aquela arma estiver equipada. É uma escolha por personagem, vinculada ao identificador do item no inventário.

Há sete histórias opcionais. As rações de Ada recuperam vida entre ondas. A resina de Ossinho reduz a vida dos reforços. Os arqueiros eliminam dois adversários por leva. Em Véspera, procure as cartas do cais, a cunha da rainha e os brinquedos. Para salvar Lia, procure a sineira no pomar e leve-a **viva** até o portal central. Aguarde a chegada dela antes de atravessar. Em caso de derrota, volte ao pomar.

Véspera é uma região exterior de 384 × 384 células, separada por expedição. O acesso depende do portal do Vale dos Sinos. O mapa não tem saída por uma região vizinha. Use o portal central para voltar.

O rei convoca reforços ao passar por 75%, 50% e 25% de vida. Lia impede a primeira convocação. O contrasselo enfraquece o rei. A escolta e as duas descobertas familiares, juntas, mudam o desfecho. A vitória concede 2.400 de ouro uma vez por personagem aos participantes vivos no campo que causaram dano ou curaram aliados durante a batalha final.

## Operação do servidor

Antes de publicar com Supabase, aplique a migração `20261224140000_expedicoes_mundo.sql`. O livro do grupo inclui participantes offline, prazos e votos e só pode ser lido pelo servidor. O modo de desenvolvimento em memória conserva o registro enquanto o processo estiver aberto. Os parâmetros de tempo, ausências e dificuldade ficam em `mundo.sino` no arquivo `src/data/balance.json`.

## Monstruário

As seis espécies comuns, os nove chefes intermediários e Vael’Thor têm uma seção própria no Monstruário. Os mesmos modelos dão origem aos retratos e aos quadros animados em oito direções.

Os dez guardiões (D-243) e as seis criaturas comuns (D-245) seguem o estilo dos outros chefes, cada um com uma cor própria. Os modelos ficam em `src/render/vivos/filo/` (os guardiões em `sino-a.ts`, `sino-b.ts` e `sino-feras.ts`; as comuns em `sino-comuns.ts` e `sino-ceifaluz.ts`) e se conferem em `?bench=chefes`; os atlas saem de `npx tsx tools/sprites/render.ts --so-corpo --so sino_escrivao,sino_haldora` (e assim por diante, com o nome de qualquer um dos dezesseis).

![Os dez guardiões de O Último Sino](imagens/ultimo-sino.png)

![As seis criaturas comuns de O Último Sino](imagens/ultimo-sino-comuns.png)
