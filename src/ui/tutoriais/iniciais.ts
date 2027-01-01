import type { Licao } from './licoes';

// Cada etapa termina com uma mudança observável na partida. A simulação é independente da barra do jogador.
export interface AulaInicial extends Licao {
  treino: readonly [string, ...string[]];
  passos: readonly [string, string, string, ...string[]];
  resultado: string;
}

export const iniciais = {
  dardo_funesto: {
    id:'seta', titulo:'Seta de almas', alvo:'barra', treino:['dardo_funesto','dardo_funesto'],
    texto:'Enfraqueça a ameaça mais perigosa sem sair de trás dos servos. A Seta começa com duas cargas.',
    passos:[
      'Toque num inimigo com caminho livre para o disparo. No início, a Seta alcança seis células.',
      'Use Seta de almas uma vez. A Seta fica suspensa antes do disparo. Ao acertar, Definhando reduz em 20% o dano que o alvo causa e a cura que recebe por 4 s.',
      'A primeira Seta acertou. Confira as cargas no botão. Use a segunda Seta em outro inimigo para enfraquecer os dois ou repita no primeiro para manter a pressão.',
    ],
    resultado:'Você acertou duas Setas. As cargas voltam uma por vez. Guarde uma para quando um inimigo passar pelos servos.',
  },
  ceifa_de_almas: {
    id:'colheita', titulo:'Colheita', alvo:'barra', treino:['ceifa_de_almas'],
    texto:'A foice varre um cone à sua frente e puxa quem for atingido. Escolha a direção para trazer o grupo até os servos.',
    passos:[
      'Fique atrás de um servo e toque no inimigo no meio do grupo. O alvo define a direção do cone.',
      'Aproxime-se até quatro células do alvo. Mantenha os outros inimigos à frente, em vez de se deixar cercar.',
      'Use Colheita. A foice pode puxar os atingidos uma célula na sua direção. Prepare uma saída antes de lançar.',
    ],
    resultado:'A foice acertou. Recue para que seus servos fiquem entre você e os sobreviventes. Um abate pode reforçar sua horda.',
  },
  redemoinho: {
    id:'giro', titulo:'Redemoinho', alvo:'barra', treino:['redemoinho'],
    texto:'O giro atinge os inimigos ao seu redor. Ele custa vida e pode acumular escudo com os acertos.',
    passos:[
      'Escolha um inimigo próximo. O centro do giro é você, mesmo quando o alvo está longe.',
      'Chegue ao lado dele. Se houver mais inimigos, tente manter vários ao seu redor, a uma célula de distância.',
      'Confira a vida e use Redemoinho. Evite sair do grupo durante o preparo para o golpe alcançar os inimigos.',
    ],
    resultado:'O giro acertou. Use ataques básicos enquanto a habilidade recarrega para recuperar vida e encher a fúria.',
  },
  investida_de_escudo: {
    id:'investida', titulo:'Investida brutal', alvo:'barra', treino:['investida_de_escudo'],
    texto:'Avance em linha, empurre os inimigos e ganhe proteção. O ponto onde você termina importa para o golpe seguinte.',
    passos:[
      'Toque no inimigo à frente e alinhe os demais atrás dele. Evite avançar para longe dos aliados.',
      'Chegue a até duas células do primeiro inimigo. Reserve espaço para o empurrão.',
      'Use Investida brutal. Acompanhe o avanço e veja onde o alvo parou antes de tentar Redemoinho.',
    ],
    resultado:'Você atingiu a linha de frente. Se o empurrão abriu distância, encoste de novo antes de girar.',
  },
  forma_lobo: {
    id:'lobo', titulo:'Forma do lobo', alvo:'barra', treino:['forma_lobo','forma_lobo'],
    texto:'Entre de lobo para alcançar uma presa. A transformação funciona mesmo sem alvo, mas o golpe de entrada precisa de um inimigo.',
    passos:[
      'Escolha uma presa a até cinco células para aproveitar o avanço. Sem inimigos, use a forma para praticar a transformação.',
      'Ative Forma do lobo. O golpe de entrada avança na direção da presa e pode causar sangramento.',
      'Use as garras de perto. Depois toque em Forma do lobo outra vez para sair dessa forma e iniciar a recarga.',
    ],
    resultado:'Você saiu do lobo. Para formar uma quimera, da próxima vez ative o urso antes de sair.',
  },
  forma_urso: {
    id:'urso', titulo:'Forma do urso', alvo:'barra', treino:['forma_urso','forma_urso'],
    texto:'Use o urso para abrir espaço. Seu golpe de entrada atordoa e empurra inimigos próximos.',
    passos:[
      'Escolha um inimigo e chegue ao lado dele. Sem inimigos, você ainda pode praticar a mudança de forma.',
      'Toque em Forma do urso. O impacto sai ao seu redor, então entre quando o grupo já estiver perto.',
      'Aproveite o espaço para recuar ou usar as garras. Toque em Forma do urso outra vez para retirar o urso.',
    ],
    resultado:'Você saiu do urso. Em uma quimera, tocar em uma das formas tira apenas essa parte e mantém a outra.',
  },
  flecha_perfurante: {
    id:'tiro', titulo:'Tiro carregado', alvo:'barra', treino:['flecha_perfurante'],
    texto:'Segure o botão para mirar: uma linha sai do arco e segue o alvo enquanto você continua andando. Solte para atirar. Um toque rápido atira na hora.',
    passos:[
      'Escolha um alvo distante e alinhe outro inimigo atrás dele para aproveitar a colisão.',
      'Mantenha Tiro carregado pressionado. A linha cresce até acender inteira. Mexa o mouse ou use o direcional para movê-la.',
      'Solte o botão. A flecha sai pela linha, e o botão aceso indica que o próximo básico também está preparado.',
      'Mantenha o ataque básico ligado e o alvo ao alcance. Observe a carga sumir quando a flecha sair.',
    ],
    resultado:'O básico consumiu o preparo. A explosão arremessa a vítima e pode ferir quem estiver atrás. Com Mira cheia, o empurrão vai mais longe.',
  },
  flecha_herdeira: {
    id:'herdeira', titulo:'Flecha herdeira', alvo:'barra', treino:['explosao_gelo','flecha_herdeira'],
    texto:'Ela copia o elemento da sua última skill e atravessa todos na linha. Depois, os próximos básicos também atravessam e aplicam esse elemento.',
    passos:[
      'Use o Feixe polar num inimigo do grupo. A flecha vai herdar o gelo dele por 8 segundos.',
      'Segure Flecha herdeira e alinhe o maior número de inimigos. Solte para atirar.',
      'Mantenha o ataque básico ligado: enquanto o botão estiver aceso, cada flecha atravessa a fila.',
    ],
    resultado:'O gelo passou por todos na linha. Sem uma skill elemental há pouco tempo, vale a runa da própria flecha: raio sobre alvos com gelo causa Supercondução.',
  },
  forja_de_auras: {
    id:'forja', titulo:'Forja de Auras', alvo:'barra', treino:['forja_de_auras','projetil_fogo'],
    texto:'Acerte um inimigo para abrir a Forja por 9 s. Dentro dela, cada magia comum elemental cria um golem do elemento lançado, mesmo se for igual ao da Forja.',
    passos:[
      'Selecione uma presa perto de uma passagem. O círculo aparece onde a Forja acerta.',
      'Use Forja de Auras e espere o círculo surgir. Se a magia errar, tente outra vez quando recarregar.',
      'Ande para dentro do círculo. De fora, também vale acertar outro inimigo dentro dele com uma magia de outro elemento.',
      'Lance Bola de fogo de dentro do círculo. O fogo combina com a Forja de gelo e cria um golem.',
    ],
    resultado:'O golem de fogo persegue inimigos e queima quem fica perto. Sem alvos, ele acompanha você. Lance outra magia no círculo para criar mais um.',
  },
  olho_do_ciclone: {
    id:'ciclone', titulo:'Olho do Ciclone', alvo:'barra', treino:['olho_do_ciclone','forja_de_auras','projetil_fogo'],
    texto:'Acertar o Olho abre um círculo por 18 s. Dentro dele, combine a Forja de gelo e a Bola de fogo para criar um tornado.',
    passos:[
      'Escolha um inimigo próximo e espere a Forja e a Bola de fogo recarregarem.',
      'Use Olho do Ciclone. Ao acertar, você abre um círculo no chão.',
      'Entre no círculo do Olho antes que ele desapareça.',
      'Lance Forja de Auras de dentro do Olho para marcar o gelo.',
      'Ainda dentro do Olho, lance Bola de fogo. Se os dois círculos se sobrepõem, você também cria um golem.',
    ],
    resultado:'O tornado persegue primeiro quem tem menos vida. Ele dura 6 s e pode absorver o elemento de uma chuva sua. Também é possível criá-lo com duas magias comuns diferentes, de elementos distintos, dentro do Olho.',
  },
  circulo_petrificacao: {
    id:'resina', titulo:'Resina Viva', alvo:'barra', treino:['circulo_petrificacao','circulo_petrificacao'],
    texto:'A Resina adere à vítima e pode se espalhar por contato. Primeiro pratique um frasco puro.',
    passos:[
      'Toque em Resina Viva uma vez para preparar. O botão muda para Lançar e a outra fórmula oferece Misturar.',
      'Escolha uma presa junto de outras ou toque no chão para mirar. Toque de novo em Resina Viva para lançar sem misturar.',
      'Espere o frasco grudar e use Detonar no terceiro movimento. Se quiser reposicioná-lo antes, toque no botão da Resina durante a recarga.',
    ],
    resultado:'Você detonou a bomba. Para espalhar a Resina, tente deixá-la na vítima enquanto ela se aproxima do grupo.',
  },
  circulo_refracao: {
    id:'eter', titulo:'Éter Abissal', alvo:'barra', treino:['circulo_refracao','circulo_refracao'],
    texto:'O Éter cria um ponto de atração. Use-o para reunir inimigos antes da implosão.',
    passos:[
      'Toque uma vez em Éter Abissal para preparar o frasco. Não escolha Resina desta vez.',
      'Mire no meio do grupo e repita Éter Abissal para lançar. O terceiro movimento vira Detonar.',
      'Quando o frasco estiver no meio dos inimigos, use Detonar para abrir o núcleo de atração.',
      'Deixe o núcleo puxar os inimigos. Quando o terceiro movimento mostrar Implodir, toque para antecipar o fim ou aguarde.',
    ],
    resultado:'A implosão terminou. Compare o efeito de antecipá-la com o de esperar o grupo se reunir.',
  },
  construto_canhao: {
    id:'canhao', titulo:'Canhão de Pulso', alvo:'barra', treino:['construto_canhao','construto_canhao','construto_canhao'],
    texto:'A mesma tecla veste, planta e desmonta o Canhão. Você tem 25 s no corpo e mais 25 s no chão. Só o tempo em uso corre. Quando ele acabar, troque de modo em até 2 s ou a peça entra em recarga.',
    passos:[
      'Toque em Canhão de Pulso para vestir. Ele fica no seu ombro e atira junto com os seus ataques básicos.',
      'O botão agora mostra Plantar. Mire perto do inimigo e toque de novo. O Canhão fica no chão e atira sozinho.',
      'O botão mostra Desmontar. Espere um inimigo encostar no Canhão e toque mais uma vez. O golpe sai em volta dele e deixa cinco destroços.',
    ],
    resultado:'Você desmontou o Canhão e a recarga começou só agora. Use Arremesso em Massa para jogar os destroços no alvo.',
  },
  construto_barreira: {
    id:'barreira', titulo:'Barreira de Placas', alvo:'barra', treino:['construto_barreira','construto_barreira','construto_barreira'],
    texto:'No corpo, as placas seguram parte do dano. No chão, viram uma parede que só os tiros do seu grupo atravessam.',
    passos:[
      'Toque em Barreira de Placas para vestir. As placas seguem o seu braço e recebem parte do dano no seu lugar.',
      'Mire entre você e o inimigo e toque de novo para plantar. Ninguém passa por ela, e os tiros inimigos param ali.',
      'Atire por trás da parede. Quando ela estiver gasta, toque em Desmontar para bater em volta. Se ainda estiver inteira, pise nela para vestir de novo sem recarga.',
    ],
    resultado:'Você desmontou a Barreira. Da próxima vez, experimente pisar nela para vestir de novo.',
  },
} as const satisfies Record<string, AulaInicial>;

export const praticas = {
  ...iniciais,
  lanca_errante: {
    id:'lanca', titulo:'Lança Errante', alvo:'barra', treino:['lanca_errante','projetil_fogo','lanca_errante','lanca_errante'],
    texto:'A Lança pode buscar alvos sozinha ou seguir sua ordem. Durante o preparo, uma magia comum de outro elemento também pode imbuí-la.',
    passos:[
      'Ative Lança Errante perto de inimigos. Procure a indicação Guiar no botão.',
      'Toque na Lança de novo antes do disparo para assumir a mira. Se preferir o modo automático, basta esperar.',
      'Toque nos inimigos no mapa na ordem de ataque. Escolha alvos diferentes enquanto a mira estiver ativa.',
    ],
    resultado:'Você indicou a rota da Lança. Experimente lançar Bola de fogo durante o preparo para mudar o elemento.',
  },
  emboscada: {
    id:'emboscada', titulo:'Traga a presa para os servos', alvo:'barra', treino:['dardo_funesto','ceifa_de_almas'],
    texto:'Combine as duas habilidades para puxar um inimigo enfraquecido até a sua linha de servos.',
    passos:[
      'Escolha um inimigo com bastante vida. Fique atrás dos servos e deixe espaço para recuar.',
      'Use uma Seta de almas e espere o disparo acertar. Guarde a segunda carga para quem escapar.',
      'A presa está Definhando. A até quatro células, use Colheita na mesma presa antes de o efeito acabar.',
    ],
    resultado:'Você acertou a Colheita enquanto a presa estava Definhando. Recue e deixe os servos segurarem a linha.',
  },
  // 26/12/2026 (D-251): saiu do kit inicial, mas segue com a aula dela.
  chuva_de_flechas: {
    id:'chuva', titulo:'Chuva de flechas', alvo:'barra', treino:['chuva_de_flechas','chuva_de_flechas'],
    texto:'Posicione a área da salva antes de disparar. Você controla a distância pelo tempo que segura o botão. Um toque rápido derruba as flechas em volta de você.',
    passos:[
      'Toque num inimigo no centro do grupo. Sem inimigos ao alcance, segure o botão para mirar à frente.',
      'Mantenha Chuva de flechas pressionada. A marca no chão avança enquanto você segura.',
      'Solte o botão quando a área cobrir o grupo. Mire onde os inimigos estarão quando as flechas caírem.',
    ],
    resultado:'A salva acertou a área. Experimente soltar mais cedo contra inimigos que correm na sua direção.',
  },
} as const satisfies Record<string, AulaInicial>;

export type Pratica = keyof typeof praticas;

export function praticaDe(aula: Licao) {
  // D-251 (26/12/2026): a habilidade ensinada pode vir depois na sequência (o Feixe polar abre a da Flecha herdeira).
  const passos: readonly string[] = [aula.id, ...(aula.treino ?? [])];
  return (Object.keys(praticas) as Pratica[]).find(id => praticas[id].id === aula.id && passos.includes(id));
}
