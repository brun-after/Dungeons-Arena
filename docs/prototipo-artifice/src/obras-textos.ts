// O projeto das 21 ultimates (as Obras-primas): uma por par de construtos. A página e a proposta saem daqui.
// 23/12/2026: todas são máquinas de vestir, com a mesma duração. As seis do Braço são exoesqueletos.
import type { Peca } from './runas-tecnomagia';

/** Quanto dura cada uma, em segundos. O que muda entre elas é a vida, em parte da vida máxima do Artífice. */
export const DURA = 12;
export const VIDAS = { leve: 50, média: 70, pesada: 100 } as const;
export interface ObraTexto {
  par: readonly [Peca, Peca]; nome: string; papel: 'dano' | 'controle' | 'defesa' | 'cura';
  /** Uma linha: o que é a máquina. */
  sobre: string;
  /** O que acontece na luta, em ordem. */
  cena: string;
  /** O que a tecla de cada peça vira, na ordem do par. */
  golpes: readonly [string, string];
  /** O golpe básico e o que ela faz o tempo todo. */
  basico: string;
  /** O que ela faz sem ninguém dentro. */
  sozinha: string;
  vida: keyof typeof VIDAS;
  exo?: true;
  /** O estilo que mais muda esta obra e como. */
  estilo: readonly [string, string];
}

export const OBRAS: Readonly<Record<string, ObraTexto>> = {
  ob_canhao_barreira: {
    par: ['canhao', 'barreira'], nome: 'Fortaleza Andante', papel: 'defesa', vida: 'pesada', sobre: 'Oito muralhas armadas que andam em volta de quem veste.',
    cena: 'As muralhas sobem em roda, cada uma com um canhão. Quem está no meio anda a pé, e elas vão junto.',
    golpes: ['As oito atiram em volta por 1,5 s. 1d6 por tiro, até 3 no mesmo alvo.', 'As oito voam 3 células para fora, causam 2d6, empurram 2 células e voltam.'],
    basico: 'A muralha virada para a mira dá um tiro de 1d6. Os tiros inimigos param nas placas.', sozinha: 'Fecha a roda em torre, com o Núcleo no meio, e fica entre o Artífice e os inimigos.',
    estilo: ['Blindado', 'Quem encosta por fora também fica coberto.'],
  },
  ob_canhao_bobina: {
    par: ['canhao', 'bobina'], nome: 'Grande Silêncio', papel: 'controle', vida: 'média', sobre: 'Um morteiro de três pernas, com quem veste preso embaixo.',
    cena: 'Ele dispara uma cápsula que cala a área. Os tiros param no ar e caem. Depois ele devolve todo o som de uma vez.',
    golpes: ['A cápsula abre um domo de raio 2 por 2 s. Lá dentro ninguém conjura e os tiros caem.', 'Devolve o som num cone de 5 células: 3d6 e atordoa por 0,8 s. Com o domo aberto, causa 5d6.'],
    basico: 'Um tiro em arco de 1d6, que passa por cima de obstáculos.', sozinha: 'Mira o domo em quem está conjurando.',
    estilo: ['Sucateiro', 'Cada tiro que cai no domo vira um destroço, até 4.'],
  },
  ob_canhao_fole: {
    par: ['canhao', 'fole'], nome: 'Fornalha-Mãe', papel: 'dano', vida: 'pesada', sobre: 'Uma fornalha de quatro patas. Quem veste vai montado.',
    cena: 'Ela puxa todos para perto da boca e sopra o fogo num cone. Quem anda atrás dela se aquece e se cura.',
    golpes: ['Sopra um cone de 5 células: 4d6 e empurra 1 célula.', 'Puxa em 2 células quem está à frente e deixa a próxima soprada 50% mais forte.'],
    basico: 'Cospe uma brasa de 1d6. Aliados a até 2 células atrás dela recuperam 3 por segundo.', sozinha: 'Puxa quando há três inimigos à frente e sopra logo em seguida.',
    estilo: ['Mecânico', 'O calor cura o dobro e também conserta construtos.'],
  },
  ob_canhao_braco: {
    par: ['canhao', 'braco'], nome: 'Punho de Cerco', papel: 'dano', vida: 'média', exo: true, sobre: 'Dois canhões nos ombros e um punho que sai voando.',
    cena: 'Os canhões dos ombros abrem caminho enquanto ele anda. O punho é disparado, leva quem estiver na frente, explode e volta para o pulso.',
    golpes: ['Os dois canhões dão quatro tiros de 1d6, com alcance de 7 células.', 'O punho voa 6 células, arrasta quem pega e explode: 4d6 em raio 2.'],
    basico: 'Um soco de 2d6 que alcança 2 células.', sozinha: 'Atira de longe e entra no soco quando o Artífice ataca o mesmo alvo.',
    estilo: ['Canhoneiro', 'O punho atravessa escudos e a explosão causa 20% a mais.'],
  },
  ob_canhao_serra: {
    par: ['canhao', 'serra'], nome: 'Cerco Dentado', papel: 'dano', vida: 'média', sobre: 'Uma aranha de seis pernas que rolam sobre serras.',
    cena: 'As seis serras saltam das pernas, cravam em volta do alvo e fecham o cerco. Depois voltam, e a aranha gira no meio dos inimigos.',
    golpes: ['Lança as seis serras em volta da mira, a até 7 células. Elas rodam, fecham e se chocam: 4d6.', 'Gira por 1 s e corta tudo a até 2 células: 3d6.'],
    basico: 'Atropela quem está na frente: 1d6. Ela anda 20% mais rápido.', sozinha: 'Cerca o maior grupo e gira quando fica rodeada.',
    estilo: ['Sucateiro', 'Quem morre no cerco deixa 3 destroços.'],
  },
  ob_canhao_lente: {
    par: ['canhao', 'lente'], nome: 'Risco do Céu', papel: 'dano', vida: 'leve', sobre: 'Uma lupa enorme que flutua sobre a cabeça de quem veste.',
    cena: 'O canhão das costas atira na lupa, e ela vira um feixe que segue a mira e risca o chão. Depois a lupa desce para a frente e o risco explode.',
    golpes: ['O feixe segue a mira por 2,5 s e deixa um risco de até 8 células: 3d6 em quem ele toca.', 'A lupa desce e o risco inteiro explode: 3d6.'],
    basico: 'Um raio fino de 1d6, com alcance de 8 células.', sozinha: 'Risca o chão por baixo do maior grupo e explode em seguida.',
    estilo: ['Engenheiro de Campo', 'O risco fica mais 2 s no chão e queima quem pisar.'],
  },
  ob_barreira_bobina: {
    par: ['barreira', 'bobina'], nome: 'Cofre Selado', papel: 'controle', vida: 'pesada', sobre: 'Um cofre de pernas curtas. As paredes são a armadura.',
    cena: 'As quatro paredes voam até os inimigos e se fecham em volta deles. O cofre treme com o ruído lá dentro, abre, e as paredes voltam.',
    golpes: ['As paredes voam até 6 células e prendem quem estiver em 3 por 3 células, por 2 s.', 'O ruído bate no cofre fechado: 4d6 e atordoa por 1 s ao abrir. Sem cofre, 2d6 em volta.'],
    basico: 'Uma placa bate à frente: 1d6. Com as paredes em casa, os tiros de trás e do lado param nelas.', sozinha: 'Prende o inimigo que está mais perto do Artífice.',
    estilo: ['Blindado', 'O cofre fica fechado mais 0,5 s, e quem sai fica lento por 3 s.'],
  },
  ob_barreira_fole: {
    par: ['barreira', 'fole'], nome: 'Pulmão de Ferro', papel: 'cura', vida: 'pesada', sobre: 'Uma caixa de costelas que anda e cabe o grupo dentro.',
    cena: 'As costelas andam na ponta dos pés, com uma pele de luz entre elas. A cada fôlego, quem está dentro se cura e quem está fora é empurrado.',
    golpes: ['Fecha as costelas por 1,5 s: nada entra, nem golpe nem tiro.', 'Três fôlegos: cada um cura 6 de quem está dentro e empurra 1 célula quem está fora.'],
    basico: 'Um sopro à frente: 1d6. Os tiros param na pele de luz.', sozinha: 'Anda por cima do Artífice e respira quando alguém perde vida.',
    estilo: ['Mecânico', 'Cada fôlego também tira um estado ruim de um aliado.'],
  },
  ob_barreira_braco: {
    par: ['barreira', 'braco'], nome: 'Muralha Viva', papel: 'defesa', vida: 'pesada', exo: true, sobre: 'O exoesqueleto mais pesado: um escudo de torre numa mão e o punho na outra.',
    cena: 'Ele avança com o escudo na frente e nenhum tiro passa. Bate com o escudo e abre espaço. Então soca o chão, e uma muralha sobe diante do grupo.',
    golpes: ['Avança 3 células com o escudo e empurra todos: 2d6.', 'O punho bate no chão, causa 2d6 e ergue uma muralha de 3 células por 4 s.'],
    basico: 'Um soco de 1d6 que empurra 1 célula. Tiros pela frente não passam.', sozinha: 'Fica entre o Artífice e o inimigo mais perto.',
    estilo: ['Blindado', 'A muralha fica mais 2 s e devolve 20% do dano que recebe.'],
  },
  ob_barreira_serra: {
    par: ['barreira', 'serra'], nome: 'Flor de Ferro', papel: 'defesa', vida: 'média', sobre: 'Uma saia de oito pétalas dentadas. Quem veste é o miolo.',
    cena: 'As pétalas fecham em botão e giram por entre os inimigos. Quando abrem, viram uma serra larga que joga todos longe. No salto, são uma hélice.',
    golpes: ['Fecha em botão por 1,6 s: quem está dentro não leva dano, e a flor atravessa o grupo com 2d6.', 'Abre de uma vez e corta tudo a até 2 células: 3d6 e empurra 2 células.'],
    basico: 'Uma pétala bate à frente: 1d6.', sozinha: 'Fecha em botão e roda de um inimigo a outro, como um pião.',
    estilo: ['Blindado', 'Parte do dano que bate no botão volta para quem bateu.'],
  },
  ob_barreira_lente: {
    par: ['barreira', 'lente'], nome: 'Mil Reflexos', papel: 'dano', vida: 'leve', sobre: 'Asas feitas de oito espelhos.',
    cena: 'As asas se soltam e cercam os inimigos. Um tiro só entra na roda e salta de espelho em espelho, cada vez mais rápido. Depois os espelhos voltam para as costas.',
    golpes: ['Os oito espelhos cercam a mira, a até 7 células, por 3 s. Ninguém atravessa.', 'Um tiro que ricocheteia: 12 saltos na roda, 5d6 no total. Sem a roda, 3 saltos e 2d6.'],
    basico: 'Um tiro de 1d6 que salta para mais um inimigo.', sozinha: 'Plana atrás do Artífice e cerca quem ele ataca.',
    estilo: ['Sucateiro', 'Um destroço atirado na roda também ricocheteia, até três vezes.'],
  },
  ob_bobina_fole: {
    par: ['bobina', 'fole'], nome: 'Grande Órgão', papel: 'cura', vida: 'média', sobre: 'Um órgão de tubos sobre dois pés de fole.',
    cena: 'Cada passo enche os foles, e cada golpe é um som. A nota aguda fere, o acorde grave paralisa e o do meio cura o grupo.',
    golpes: ['O acorde grave: 2d6 em 4 células e atordoa por 0,8 s.', 'O acorde do meio: cura 10 dos aliados a até 4 células.'],
    basico: 'Uma nota aguda de 1d6, que deixa o alvo exposto em 10%.', sozinha: 'Cura quando alguém perde vida; no resto do tempo, toca notas agudas.',
    estilo: ['Mecânico', 'O acorde do meio dá também um escudo de 8 a cada aliado.'],
  },
  ob_bobina_braco: {
    par: ['bobina', 'braco'], nome: 'Mãos de Trovão', papel: 'controle', vida: 'média', exo: true, sobre: 'Duas mãos do mesmo tamanho e duas bobinas nas costas.',
    cena: 'Cada passo dele faz o chão tremer. Ele bate palma, e o estrondo cala e joga longe quem está na frente. Depois salta e cai com as duas mãos no chão.',
    golpes: ['A palma: um cone de 5 células que causa 2d6, silencia por 1,5 s e empurra 2 células.', 'As duas mãos no chão: 3d6 em todos a até 3 células e atordoa por 0,8 s.'],
    basico: 'Um soco de 1d6. Cada passo deixa os inimigos a até 2 células 20% mais lentos.', sozinha: 'Bate palma para quem está conjurando.',
    estilo: ['Engenheiro de Campo', 'Os passos alcançam 3 células.'],
  },
  ob_bobina_serra: {
    par: ['bobina', 'serra'], nome: 'Meia-Noite', papel: 'controle', vida: 'média', sobre: 'Um relógio que desliza pelo chão, com ponteiros de serra e um sino.',
    cena: 'O mostrador entra por baixo dos inimigos e o tempo deles pesa. O ponteiro corta de hora em hora. Às doze, o sino toca e tudo para.',
    golpes: ['O sino toca: 2d6 em 3 células e atordoa por 1 s.', 'O ponteiro dá a volta das doze horas em 1,7 s: 3d6 em quem ele encontra.'],
    basico: 'Os dois ponteiros giram soltos: 1d6 em volta. Quem está no mostrador fica 35% mais lento.', sozinha: 'Desliza para baixo do maior grupo e fica lá.',
    estilo: ['Canhoneiro', 'Tocar o sino logo depois da volta completa causa o dobro.'],
  },
  ob_bobina_lente: {
    par: ['bobina', 'lente'], nome: 'Lanterna Mágica', papel: 'controle', vida: 'leve', sobre: 'Uma cabine de lanterna que flutua e projeta uma mão de luz.',
    cena: 'A mão agarra os inimigos, ergue todos e sacode. Depois abre a palma e bate no chão. No salto, é ela que empurra a cabine para cima.',
    golpes: ['A mão agarra em raio 1,5, ergue por 1,2 s e solta: 3d6.', 'A palma aberta esmaga raio 2: 3d6 e deixa lento por 2 s.'],
    basico: 'Um peteleco de 1d6, com alcance de 5 células.', sozinha: 'Agarra quem ataca o Artífice e joga para longe.',
    estilo: ['Canhoneiro', 'A palma bate duas vezes; a segunda causa 40% do dano.'],
  },
  ob_fole_braco: {
    par: ['fole', 'braco'], nome: 'Coração de Caldeira', papel: 'cura', vida: 'média', exo: true, sobre: 'Uma caldeira com pernas, que esquenta quanto mais bate.',
    cena: 'Cada soco que acerta solta um calor que cura o grupo. Quando a caldeira fica cheia, ele abre a válvula: o vapor cura todos e afasta os inimigos.',
    golpes: ['Abre a válvula: cura 8 em 3 células e empurra 2. Com a caldeira cheia, cura o dobro.', 'Oito socos seguidos, cada um mais rápido que o outro. 1d6 cada.'],
    basico: 'Um soco de 1d6. Cada acerto cura 2 dele e dos aliados a até 3 células, e enche a caldeira.', sozinha: 'Bate até encher a caldeira e solta o vapor perto do Artífice.',
    estilo: ['Mecânico', 'O vapor também tira um estado ruim de cada aliado.'],
  },
  ob_fole_serra: {
    par: ['fole', 'serra'], nome: 'Desmanche', papel: 'dano', vida: 'pesada', sobre: 'Um rolo compressor com dois rolos dentados e um funil.',
    cena: 'O funil aspira a sucata do chão e puxa os inimigos. Os rolos trituram, e tudo sai num jato que cai como chuva. No fim, ele passa por cima.',
    golpes: ['Aspira em 4 células: puxa 2 células e engole os destroços do chão. Cada um conserta 2% da máquina.', 'Cospe a sucata em chuva, em raio 3: 3d6, e mais 5% por destroço engolido, até 50%.'],
    basico: 'Os rolos moem quem está na frente: 2d6. Ele não para quando encosta em alguém.', sozinha: 'Procura destroços no chão e passa por cima de quem estiver no caminho.',
    estilo: ['Sucateiro', 'Quem tiver menos de 15% da vida nos rolos é executado e vira 3 destroços.'],
  },
  ob_fole_lente: {
    par: ['fole', 'lente'], nome: 'Vidro Soprado', papel: 'defesa', vida: 'leve', sobre: 'Uma bola de vidro que rola, com quem veste andando dentro.',
    cena: 'Os tiros param no vidro. Ele sopra bolhas que protegem os aliados. A casca estilhaça, corta quem está perto e se refaz.',
    golpes: ['Sopra uma bolha em cada aliado a até 5 células: escudo de 12 por 5 s.', 'A casca estilhaça: 3d6 em 2 células. Ela se refaz em 1 s.'],
    basico: 'Rola por cima de quem está na frente: 1d6. O primeiro tiro a cada segundo não passa do vidro.', sozinha: 'Rola em volta do Artífice e estilhaça quando fica rodeada.',
    estilo: ['Mecânico', 'A bolha que chega inteira ao fim vira cura, com metade do que sobrou.'],
  },
  ob_braco_serra: {
    par: ['braco', 'serra'], nome: 'Dente de Colosso', papel: 'dano', vida: 'média', exo: true, sobre: 'Uma mão que agarra e uma motosserra no lugar da outra.',
    cena: 'Ele salta e já cai agarrando o inimigo mais perto. A serra passa por ele, e o que sobra é jogado nos outros. Depois a serra corta tudo em frente.',
    golpes: ['Agarra um inimigo, passa a serra e o arremessa. 4d6 nele e 2d6 em quem for atingido.', 'A serra varre meia-volta de 3 células: 3d6 e expõe 15% por 3 s.'],
    basico: 'Um corte de 2d6 que faz sangrar.', sozinha: 'Agarra o inimigo com menos vida.',
    estilo: ['Sucateiro', 'Quem morre na serra vira 3 destroços, já na mão do Artífice.'],
  },
  ob_braco_lente: {
    par: ['braco', 'lente'], nome: 'Miragem de Ferro', papel: 'dano', vida: 'leve', exo: true, sobre: 'Um exoesqueleto alto e fino, com duas cópias feitas de luz.',
    cena: 'As cópias andam ao lado dele e repetem cada soco. Os três saltam juntos. No fim as cópias entram na lente, e o último soco sai do outro lado muito maior.',
    golpes: ['Os três avançam 3 células juntos e batem de baixo para cima: 2d6 e ergue por 0,8 s.', 'As cópias entram na lente, e o soco sai gigante: 4d6 numa linha de 5 células.'],
    basico: 'Um soco de 1d6, e cada cópia repete com 40% da força.', sozinha: 'Cada cópia escolhe um alvo diferente.',
    estilo: ['Engenheiro de Campo', 'As cópias podem ir até 3 células para os lados.'],
  },
  ob_serra_lente: {
    par: ['serra', 'lente'], nome: 'Rosácea', papel: 'dano', vida: 'leve', sobre: 'Um vitral com borda de serra, que flutua nas costas.',
    cena: 'O vitral se desfaz, os cacos cortam o cone à frente e voltam para o lugar. Depois ele passa para a frente e queima com a luz colorida.',
    golpes: ['Os cacos vão e voltam num cone de 5 células: 2d6 na ida e 2d6 na volta.', 'O vitral vai para a frente e queima um cone por 0,8 s: 3d6 e expõe 15%.'],
    basico: 'Um caco de 1d6 que volta para o vitral.', sozinha: 'Plana à frente do Artífice, com o vitral virado para o maior grupo.',
    estilo: ['Engenheiro de Campo', 'Os cacos param no ar por 1 s antes de voltar e ferem quem anda entre eles.'],
  },
};
