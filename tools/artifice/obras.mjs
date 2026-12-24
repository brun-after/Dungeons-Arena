// Marco 63 (23/12/2026, D-236): as 21 Obras-primas, as máquinas de vestir das ultimates do Artífice. Os textos vêm do
// projeto (docs/ARTIFICE.md, "As 21"); aqui eles viram golpes do motor. `a` e `b` são os golpes das duas teclas do par
// (4 s de recarga cada), `basico` é o que sai no lugar do básico (em ciclo) e `passiva` é o que a máquina faz sempre.
// `estilo` é a mudança própria de cada obra (as cinco gerais ficam em balance.ajustesClasses.tecnoartifice.maquina).
import { aliados, cone, contato, E, emVolta, golpe, linha, naMira, si, tiro } from './base.mjs';

export const OBRAS = [];
const sangra = { tipo: 'sangrando', valor: 3, duracaoMs: 4000 };
const lento = (pct, ms) => E.resfriado(pct, ms);

/** `g.a`, `g.b` e `g.basico`: [nome, forma, opções]; o básico aceita vários, em ciclo. */
function obra(a, b, nome, papel, vida, runas, g, d) {
  const id = `ob_${a}_${b}`;
  const faz = (sufixo, [n, forma, o = {}], runa, ritmo) => golpe(`${id}_${sufixo}`, n, o.runa ?? runa, forma, { ritmo, preparo: o.preparo ?? (sufixo.startsWith('basico') ? 380 : 450), ...o, runa: undefined });
  OBRAS.push({
    id: `ult_${id}`, pecas: [a, b], nome, papel, vida, ...(d.exo && { exo: true }), corpo: d.corpo ?? 'anda',
    golpes: [faz('a', g.a, runas[0], 4000), faz('b', g.b, runas[1], 4000)],
    basico: g.basico.map((x, i) => faz(i === 0 ? 'basico' : `basico_${i + 1}`, x, x[2]?.runa ?? runas[2] ?? runas[0], x[2]?.ritmo ?? 1500)),
    passiva: d.passiva ?? {}, ia: d.ia, sobre: d.sobre, cena: d.cena, textos: d.textos, sozinha: d.sozinha, estilo: d.estilo,
  });
}
/** Uma parte do golpe que sai depois (a série da zona, da volta ou da mira). */
const parte = (id, nome, runa, forma, o = {}) => golpe(id, nome, runa, forma, { ritmo: 0, preparo: 0, ...o });

obra('canhao', 'barreira', 'Fortaleza Andante', 'defesa', 'pesada', ['disparo', 'guarda'], {
  a: ['Salva das Oito Muralhas', emVolta(4, '1d6'), { tec: { serie: { golpe: parte('ob_canhao_barreira_salva', 'Salva das Oito Muralhas', 'disparo', emVolta(4, '1d6')), vezes: 2, intervaloMs: 600 } } }],
  b: ['Muralhas para Fora', emVolta(3, '2d6', [E.empurrao(2)])],
  basico: [['Tiro da Muralha', tiro(6, '1d6')]],
}, {
  passiva: { bloqueia: 'volta' }, ia: { distancia: 2, guarda: true },
  sobre: 'Oito muralhas armadas que andam em volta de quem veste.',
  cena: 'As muralhas sobem em roda, cada uma com um canhão. Quem está no meio anda a pé, e elas vão junto.',
  textos: ['As oito atiram em volta por 1,5 s.', 'As oito voam 3 células para fora, empurram 2 células e voltam.', 'A muralha virada para a mira atira. Os tiros inimigos param nas placas.'],
  sozinha: 'Fecha a roda em torre, com o Núcleo no meio, e fica entre o Artífice e os inimigos.',
  estilo: { id: 'blindado', texto: 'Quem encosta por fora também fica coberto.', cobre: 1 },
});
obra('canhao', 'bobina', 'Grande Silêncio', 'controle', 'média', ['disparo', 'ruido'], {
  a: ['Cápsula do Silêncio', naMira(2, null, [E.silenciar(2000)]), { runa: 'ruido', tec: { zona: { tipo: 'domo', raio: 2, ms: 2000 } } }],
  b: ['Todo o Som de Volta', cone(5, '3d6', [E.atordoar(800)]), { tec: { comZona: { tipo: 'domo', danoPct: 167 } } }],
  basico: [['Tiro de Morteiro', tiro(7, '1d6', [], { vel: 10, variacao: { porCima: true } })]],
}, {
  ia: { distancia: 5, alvo: 'conjurando' },
  sobre: 'Um morteiro de três pernas, com quem veste preso embaixo.',
  cena: 'Ele dispara uma cápsula que cala a área. Os tiros param no ar e caem. Depois ele devolve todo o som de uma vez.',
  textos: ['A cápsula abre um domo de raio 2 por 2 s. Lá dentro ninguém conjura e os tiros caem.', 'Devolve o som num cone de 5 células e atordoa por 0,8 s. Com o domo aberto, causa muito mais dano.', 'Um tiro em arco, que passa por cima de obstáculos.'],
  sozinha: 'Mira o domo em quem está conjurando.',
  estilo: { id: 'sucateiro', texto: 'Cada tiro que cai no domo vira um destroço, até 4.', destrocosNoDomo: 4 },
});
obra('canhao', 'fole', 'Fornalha-Mãe', 'dano', 'pesada', ['disparo', 'sopro'], {
  a: ['Sopro da Fornalha', cone(5, '4d6', [E.empurrao(1)]), { tec: { usa: { carga: 'brasa', pct: 50 } } }],
  b: ['Tragada', cone(4, '1d4', [E.puxao(2)]), { tec: { da: { carga: 'brasa', max: 1 } } }],
  basico: [['Cusparada de Brasa', tiro(5, '1d6')]],
}, {
  passiva: { aura: { raio: 2, alvo: 'aliados', cadaMs: 1000, efeitos: [E.cura(3)] } }, ia: { distancia: 3, segundoCom: 3 },
  sobre: 'Uma fornalha de quatro patas. Quem veste vai montado.',
  cena: 'Ela puxa todos para perto da boca e sopra o fogo num cone. Quem anda atrás dela se aquece e se cura.',
  textos: ['Sopra um cone de 5 células e empurra 1 célula.', 'Puxa em 2 células quem está à frente e deixa a próxima soprada 50% mais forte.', 'Cospe uma brasa. Os aliados a até 2 células recuperam vida a cada segundo.'],
  sozinha: 'Puxa quando há três inimigos à frente e sopra logo em seguida.',
  estilo: { id: 'mecanico', texto: 'O calor cura o dobro e também conserta construtos.', auraMult: 2, auraConsertaPct: 3 },
});
obra('canhao', 'braco', 'Punho de Cerco', 'dano', 'média', ['disparo', 'impacto', 'impacto'], {
  a: ['Canhões dos Ombros', tiro(7, '1d6', [], { vel: 16 }), { tec: { serie: { golpe: parte('ob_canhao_braco_tiro', 'Canhões dos Ombros', 'disparo', tiro(7, '1d6', [], { vel: 16 })), vezes: 3, intervaloMs: 170, noAlvo: true } } }],
  b: ['Punho Voador', naMira(2, '4d6', [E.puxao(1)], { alcance: 6 }), { preparo: 700 }],
  basico: [['Soco de Cerco', contato(2, '2d6')]],
}, {
  exo: true, ia: { distancia: 5, aproximaNoFoco: true },
  sobre: 'Dois canhões nos ombros e um punho que sai voando.',
  cena: 'Os canhões dos ombros abrem caminho enquanto ele anda. O punho é disparado, leva quem estiver na frente, explode e volta para o pulso.',
  textos: ['Os dois canhões dão quatro tiros, com alcance de 7 células.', 'O punho voa 6 células, arrasta quem pega e explode em raio 2.', 'Um soco que alcança 2 células.'],
  sozinha: 'Atira de longe e entra no soco quando o Artífice ataca o mesmo alvo.',
  estilo: { id: 'canhoneiro', texto: 'O punho atravessa escudos e a explosão causa 20% a mais.', golpeB: 20 },
});
obra('canhao', 'serra', 'Cerco Dentado', 'dano', 'média', ['corte', 'corte', 'corte'], {
  a: ['Cerco das Seis Serras', naMira(2, '4d6', [E.puxao(1), E.preso(500)]), { preparo: 650 }],
  b: ['Giro da Aranha', emVolta(2, '1d6'), { tec: { serie: { golpe: parte('ob_canhao_serra_giro', 'Giro da Aranha', 'corte', emVolta(2, '1d6')), vezes: 2, intervaloMs: 350 } } }],
  basico: [['Atropelo', contato(2, '1d6'), { ritmo: 1200 }]],
}, {
  passiva: { velocidadePct: 20 }, ia: { distancia: 1.5, alvo: 'grupo', segundoCom: 2 },
  sobre: 'Uma aranha de seis pernas que rolam sobre serras.',
  cena: 'As seis serras saltam das pernas, cravam em volta do alvo e fecham o cerco. Depois voltam, e a aranha gira no meio dos inimigos.',
  textos: ['Lança as seis serras em volta da mira, a até 7 células. Elas rodam, fecham e se chocam.', 'Gira por 1 s e corta tudo a até 2 células.', 'Atropela quem está na frente. Ela anda 20% mais rápido.'],
  sozinha: 'Cerca o maior grupo e gira quando fica rodeada.',
  estilo: { id: 'sucateiro', texto: 'Quem morre no cerco deixa 3 destroços.', destrocosAoMatar: 3 },
});
obra('canhao', 'lente', 'Risco do Céu', 'dano', 'leve', ['foco', 'foco', 'foco'], {
  a: ['Risco no Chão', linha(8, '3d6'), { preparo: 600, tec: { zona: { tipo: 'risco', raio: 0, ms: 4500, linha: 8 } } }],
  b: ['O Risco Explode', naMira(1, '3d6', [], { alcance: 8 }), { tec: { naZona: { tipo: 'risco' } } }],
  basico: [['Raio Fino', contato(8, '1d6'), { ritmo: 1200 }]],
}, {
  corpo: 'flutua', ia: { distancia: 6, alvo: 'grupo' },
  sobre: 'Uma lupa enorme que flutua sobre a cabeça de quem veste.',
  cena: 'O canhão das costas atira na lupa, e ela vira um feixe que segue a mira e risca o chão. Depois a lupa desce para a frente e o risco explode.',
  textos: ['O feixe risca o chão por até 8 células e fere quem ele toca.', 'A lupa desce e o risco inteiro explode. Sem risco, explode na mira.', 'Um raio fino, com alcance de 8 células.'],
  sozinha: 'Risca o chão por baixo do maior grupo e explode em seguida.',
  estilo: { id: 'engenheiro_de_campo', texto: 'O risco fica mais 2 s no chão e queima quem pisar.', zonaMs: 2000, zonaQueima: 3 },
});
obra('barreira', 'bobina', 'Cofre Selado', 'controle', 'pesada', ['guarda', 'ruido', 'guarda'], {
  a: ['Quatro Paredes', naMira(1, null, [E.preso(2000)], { alcance: 6 }), { tec: { zona: { tipo: 'cofre', raio: 1, ms: 2100 } } }],
  b: ['Ruído no Cofre', emVolta(2, '2d6'), { tec: { naZona: { tipo: 'cofre', golpe: parte('ob_barreira_bobina_cofre', 'Ruído no Cofre', 'ruido', naMira(1, '4d6', [E.atordoar(1000)], { alcance: 12 })) } } }],
  basico: [['Batida de Placa', contato(2, '1d6')]],
}, {
  passiva: { bloqueia: 'costas' }, ia: { distancia: 1.5, alvo: 'perto_do_dono' },
  sobre: 'Um cofre de pernas curtas. As paredes são a armadura.',
  cena: 'As quatro paredes voam até os inimigos e se fecham em volta deles. O cofre treme com o ruído lá dentro, abre, e as paredes voltam.',
  textos: ['As paredes voam até 6 células e prendem quem estiver em 3 por 3 células, por 2 s.', 'O ruído bate no cofre fechado e atordoa por 1 s ao abrir. Sem cofre, bate em volta.', 'Uma placa bate à frente. Os tiros de trás e do lado param nas paredes.'],
  sozinha: 'Prende o inimigo que está mais perto do Artífice.',
  estilo: { id: 'blindado', texto: 'O cofre fica fechado mais 0,5 s, e quem sai fica lento por 3 s.', zonaMs: 500, aoSair: lento(35, 3000) },
});
obra('barreira', 'fole', 'Pulmão de Ferro', 'cura', 'pesada', ['guarda', 'sopro', 'sopro'], {
  a: ['Costelas Fechadas', si([]), { papel: 'defesa', preparo: 0, tec: { postura: { ms: 1500, raio: 1 } } }],
  b: ['Três Fôlegos', aliados(2, [], '2d4'), { tec: { serie: { golpe: 'ob_barreira_fole_folego', vezes: 2, intervaloMs: 700 }, empurra: { raio: 2, celulas: 1 } } }],
  basico: [['Sopro à Frente', cone(2, '1d6')]],
}, {
  passiva: { bloqueia: 'volta' }, ia: { distancia: 1, guarda: true, segundoFerido: true },
  sobre: 'Uma caixa de costelas que anda e cabe o grupo dentro.',
  cena: 'As costelas andam na ponta dos pés, com uma pele de luz entre elas. A cada fôlego, quem está dentro se cura e quem está fora é empurrado.',
  textos: ['Fecha as costelas por 1,5 s: nada entra, nem golpe nem tiro.', 'Três fôlegos: cada um cura quem está dentro e empurra 1 célula quem está fora.', 'Um sopro à frente. Os tiros param na pele de luz.'],
  sozinha: 'Anda por cima do Artífice e respira quando alguém perde vida.',
  estilo: { id: 'mecanico', texto: 'Cada fôlego também tira um estado ruim de um aliado.', purifica: 2 },
});
parte('ob_barreira_fole_folego', 'Fôlego', 'sopro', aliados(2, [], '2d4'), { tec: { empurra: { raio: 2, celulas: 1 } } });
obra('barreira', 'braco', 'Muralha Viva', 'defesa', 'pesada', ['guarda', 'impacto', 'impacto'], {
  a: ['Investida de Torre', cone(3, '2d6', [E.empurrao(2)]), { tec: { avanca: { celulas: 3 } } }],
  b: ['Punho que Ergue a Muralha', emVolta(2, '2d6'), { tec: { muralha: { largura: 3, ms: 4000 } } }],
  basico: [['Soco do Escudeiro', contato(2, '1d6', [E.empurrao(1)])]],
}, {
  exo: true, passiva: { bloqueia: 'frente' }, ia: { distancia: 1.5, guarda: true },
  sobre: 'O exoesqueleto mais pesado: um escudo de torre numa mão e o punho na outra.',
  cena: 'Ele avança com o escudo na frente e nenhum tiro passa. Bate com o escudo e abre espaço. Então soca o chão, e uma muralha sobe diante do grupo.',
  textos: ['Avança 3 células com o escudo e empurra todos.', 'O punho bate no chão e ergue uma muralha de 3 células por 4 s.', 'Um soco que empurra 1 célula. Os tiros pela frente não passam.'],
  sozinha: 'Fica entre o Artífice e o inimigo mais perto.',
  estilo: { id: 'blindado', texto: 'A muralha fica mais 2 s e devolve 20% do dano que recebe.', muralhaMs: 2000, devolvePct: 20 },
});
obra('barreira', 'serra', 'Flor de Ferro', 'defesa', 'média', ['guarda', 'corte', 'corte'], {
  a: ['Botão que Gira', emVolta(1, '1d6'), { preparo: 200, tec: { postura: { ms: 1600, raio: 0 }, serie: { golpe: parte('ob_barreira_serra_giro', 'Botão que Gira', 'corte', emVolta(1, '1d6')), vezes: 2, intervaloMs: 500 } } }],
  b: ['Flor Aberta', emVolta(2, '3d6', [E.empurrao(2)])],
  basico: [['Pétala Dentada', contato(2, '1d6'), { ritmo: 1300 }]],
}, {
  ia: { distancia: 1.5, alvo: 'grupo' },
  sobre: 'Uma saia de oito pétalas dentadas. Quem veste é o miolo.',
  cena: 'As pétalas fecham em botão e giram por entre os inimigos. Quando abrem, viram uma serra larga que joga todos longe. No salto, são uma hélice.',
  textos: ['Fecha em botão por 1,6 s: quem está dentro não leva dano, e a flor fere por onde passa.', 'Abre de uma vez, corta tudo a até 2 células e empurra 2 células.', 'Uma pétala bate à frente.'],
  sozinha: 'Fecha em botão e roda de um inimigo a outro, como um pião.',
  estilo: { id: 'blindado', texto: 'Parte do dano que bate no botão volta para quem bateu.', devolvePct: 30 },
});
obra('barreira', 'lente', 'Mil Reflexos', 'dano', 'leve', ['guarda', 'foco', 'foco'], {
  a: ['Roda de Espelhos', naMira(2, null, [E.preso(1500)]), { tec: { zona: { tipo: 'roda', raio: 2, ms: 3000 } } }],
  b: ['Tiro sem Fim', tiro(7, '2d6', [], { variacao: { ricochetes: 2, ricochetePct: 100 } }), { tec: { naZona: { tipo: 'roda', golpe: parte('ob_barreira_lente_roda', 'Doze Saltos', 'foco', naMira(2, '5d6', [], { alcance: 12 })) } } }],
  basico: [['Tiro Refletido', tiro(7, '1d6', [], { variacao: { ricochetes: 1, ricochetePct: 100 } })]],
}, {
  corpo: 'flutua', ia: { distancia: 5, alvo: 'do_dono' },
  sobre: 'Asas feitas de oito espelhos.',
  cena: 'As asas se soltam e cercam os inimigos. Um tiro só entra na roda e salta de espelho em espelho, cada vez mais rápido. Depois os espelhos voltam para as costas.',
  textos: ['Os oito espelhos cercam a mira, a até 7 células, por 3 s. Quem está dentro fica preso no começo.', 'Um tiro que salta doze vezes dentro da roda. Sem a roda, salta três vezes.', 'Um tiro que salta para mais um inimigo.'],
  sozinha: 'Plana atrás do Artífice e cerca quem ele ataca.',
  estilo: { id: 'sucateiro', texto: 'Quem cai dentro da roda deixa 3 destroços.', destrocosAoMatar: 3 },
});
obra('bobina', 'fole', 'Grande Órgão', 'cura', 'média', ['ruido', 'sopro', 'ruido'], {
  a: ['Acorde Grave', emVolta(4, '2d6', [E.atordoar(800)]), { preparo: 600 }],
  b: ['Acorde do Meio', aliados(4, [], '2d8')],
  basico: [['Nota Aguda', tiro(6, '1d6', [E.exposto(10, 3000)])]],
}, {
  ia: { distancia: 4, segundoFerido: true },
  sobre: 'Um órgão de tubos sobre dois pés de fole.',
  cena: 'Cada passo enche os foles, e cada golpe é um som. A nota aguda fere, o acorde grave paralisa e o do meio cura o grupo.',
  textos: ['O acorde grave fere em 4 células e atordoa por 0,8 s.', 'O acorde do meio cura os aliados a até 4 células.', 'Uma nota aguda, que deixa o alvo exposto em 10%.'],
  sozinha: 'Cura quando alguém perde vida; no resto do tempo, toca notas agudas.',
  estilo: { id: 'mecanico', texto: 'O acorde do meio dá também um escudo a cada aliado.', escudoB: 8 },
});
obra('bobina', 'braco', 'Mãos de Trovão', 'controle', 'média', ['ruido', 'impacto', 'impacto'], {
  a: ['A Palma', cone(5, '2d6', [E.silenciar(1500), E.empurrao(2)])],
  b: ['Duas Mãos no Chão', emVolta(3, '3d6', [E.atordoar(800)]), { preparo: 650 }],
  basico: [['Soco Trovejante', contato(2, '1d6')]],
}, {
  exo: true, passiva: { aura: { raio: 2, alvo: 'hostil', cadaMs: 900, efeitos: [lento(20, 1100)] } }, ia: { distancia: 2, alvo: 'conjurando' },
  sobre: 'Duas mãos do mesmo tamanho e duas bobinas nas costas.',
  cena: 'Cada passo dele faz o chão tremer. Ele bate palma, e o estrondo cala e joga longe quem está na frente. Depois salta e cai com as duas mãos no chão.',
  textos: ['A palma: um cone de 5 células que silencia por 1,5 s e empurra 2 células.', 'As duas mãos no chão ferem todos a até 3 células e atordoam por 0,8 s.', 'Um soco. Cada passo deixa os inimigos a até 2 células 20% mais lentos.'],
  sozinha: 'Bate palma para quem está conjurando.',
  estilo: { id: 'engenheiro_de_campo', texto: 'Os passos alcançam 3 células.', auraRaio: 1 },
});
obra('bobina', 'serra', 'Meia-Noite', 'controle', 'média', ['ruido', 'corte', 'corte'], {
  a: ['O Sino das Doze', emVolta(3, '2d6', [E.atordoar(1000)]), { preparo: 600, tec: { usa: { carga: 'volta', pct: 0 } } }],
  b: ['Volta Completa', emVolta(3, '1d6'), { tec: { serie: { golpe: parte('ob_bobina_serra_volta', 'Volta Completa', 'corte', emVolta(3, '1d6')), vezes: 2, intervaloMs: 800 }, da: { carga: 'volta', max: 1 } } }],
  basico: [['Ponteiros Soltos', emVolta(1, '1d6'), { ritmo: 1200 }]],
}, {
  corpo: 'desliza', passiva: { aura: { raio: 2, alvo: 'hostil', cadaMs: 900, efeitos: [lento(35, 1100)] } }, ia: { distancia: 0.8, alvo: 'grupo' },
  sobre: 'Um relógio que desliza pelo chão, com ponteiros de serra e um sino.',
  cena: 'O mostrador entra por baixo dos inimigos e o tempo deles pesa. O ponteiro corta de hora em hora. Às doze, o sino toca e tudo para.',
  textos: ['O sino toca, fere em 3 células e atordoa por 1 s.', 'O ponteiro dá a volta das doze horas em 1,7 s e corta quem ele encontra.', 'Os dois ponteiros giram soltos. Quem está no mostrador fica 35% mais lento.'],
  sozinha: 'Desliza para baixo do maior grupo e fica lá.',
  estilo: { id: 'canhoneiro', texto: 'Tocar o sino logo depois da volta completa causa o dobro.', cargaPct: 100 },
});
obra('bobina', 'lente', 'Lanterna Mágica', 'controle', 'leve', ['foco', 'foco', 'foco'], {
  a: ['Mão que Agarra', naMira(1, '3d6', [E.puxao(1), E.atordoar(1200)], { alcance: 6 }), { preparo: 550 }],
  b: ['Palma Aberta', naMira(2, '3d6', [lento(35, 2000)], { alcance: 6 }), { preparo: 550 }],
  basico: [['Peteleco de Luz', contato(5, '1d6')]],
}, {
  corpo: 'flutua', ia: { distancia: 4, alvo: 'perto_do_dono' },
  sobre: 'Uma cabine de lanterna que flutua e projeta uma mão de luz.',
  cena: 'A mão agarra os inimigos, ergue todos e sacode. Depois abre a palma e bate no chão. No salto, é ela que empurra a cabine para cima.',
  textos: ['A mão agarra quem está perto da mira, ergue por 1,2 s e solta.', 'A palma aberta esmaga raio 2 e deixa lento por 2 s.', 'Um peteleco, com alcance de 5 células.'],
  sozinha: 'Agarra quem ataca o Artífice e joga para longe.',
  estilo: { id: 'canhoneiro', texto: 'A palma bate duas vezes; a segunda causa 40% do dano.', repeteB: 40 },
});
obra('fole', 'braco', 'Coração de Caldeira', 'cura', 'média', ['sopro', 'impacto', 'impacto'], {
  a: ['Válvula Aberta', aliados(3, [], '2d6'), { tec: { empurra: { raio: 3, celulas: 2 }, usa: { carga: 'vapor', pct: 100, cheia: 8 } } }],
  b: ['Oito Socos', contato(2, '1d6'), { tec: { serie: { golpe: parte('ob_fole_braco_soco', 'Oito Socos', 'impacto', contato(3, '1d6'), { tec: { da: { carga: 'vapor', max: 8 } } }), vezes: 7, intervaloMs: 190, acelera: 0.88, noAlvo: true }, da: { carga: 'vapor', max: 8 } } }],
  basico: [['Soco Quente', contato(2, '1d6'), { ritmo: 1200, tec: { da: { carga: 'vapor', max: 8 }, curaAoAcertar: { raio: 3, valor: 2 } } }]],
}, {
  exo: true, ia: { distancia: 1.5, primeiroCheio: 'vapor' },
  sobre: 'Uma caldeira com pernas, que esquenta quanto mais bate.',
  cena: 'Cada soco que acerta solta um calor que cura o grupo. Quando a caldeira fica cheia, ele abre a válvula: o vapor cura todos e afasta os inimigos.',
  textos: ['Abre a válvula: cura em 3 células e empurra 2. Com a caldeira cheia, cura o dobro.', 'Oito socos seguidos, cada um mais rápido que o outro.', 'Um soco. Cada acerto cura os aliados a até 3 células e enche a caldeira.'],
  sozinha: 'Bate até encher a caldeira e solta o vapor perto do Artífice.',
  estilo: { id: 'mecanico', texto: 'O vapor também tira um estado ruim de cada aliado.', purifica: 3 },
});
obra('fole', 'serra', 'Desmanche', 'dano', 'pesada', ['sopro', 'corte', 'corte'], {
  a: ['Funil Aberto', emVolta(4, '1d4', [E.puxao(2)]), { tec: { engole: { raio: 4, reparoPct: 2, max: 10 } } }],
  b: ['Chuva de Sucata', naMira(3, '3d6', [], { alcance: 6 }), { preparo: 650, tec: { usa: { carga: 'sucata', pct: 5, max: 10 } } }],
  basico: [['Rolos Dentados', cone(1, '2d6'), { ritmo: 1500 }]],
}, {
  passiva: { atravessa: true }, ia: { distancia: 0.8, buscaDestrocos: true },
  sobre: 'Um rolo compressor com dois rolos dentados e um funil.',
  cena: 'O funil aspira a sucata do chão e puxa os inimigos. Os rolos trituram, e tudo sai num jato que cai como chuva. No fim, ele passa por cima.',
  textos: ['Aspira em 4 células: puxa 2 células e engole os destroços do chão. Cada um conserta 2% da máquina.', 'Cospe a sucata em chuva, em raio 3. Cada destroço engolido soma 5% de dano, até 50%.', 'Os rolos moem quem está na frente. Ele não para quando encosta em alguém.'],
  sozinha: 'Procura destroços no chão e passa por cima de quem estiver no caminho.',
  estilo: { id: 'sucateiro', texto: 'Quem tiver menos de 15% da vida nos rolos é executado e vira 3 destroços.', executaPct: 15, destrocosAoMatar: 3 },
});
obra('fole', 'lente', 'Vidro Soprado', 'defesa', 'leve', ['sopro', 'foco', 'foco'], {
  a: ['Bolhas de Vidro', aliados(5, [E.escudo(12, 5000)]), { papel: 'defesa' }],
  b: ['Casca Estilhaçada', emVolta(2, '3d6')],
  basico: [['Rolada', contato(2, '1d6'), { ritmo: 1300 }]],
}, {
  passiva: { bloqueia: 'um_por_segundo' }, ia: { distancia: 1.5, guarda: true, segundoCom: 2 },
  sobre: 'Uma bola de vidro que rola, com quem veste andando dentro.',
  cena: 'Os tiros param no vidro. Ele sopra bolhas que protegem os aliados. A casca estilhaça, corta quem está perto e se refaz.',
  textos: ['Sopra uma bolha em cada aliado a até 5 células: um escudo por 5 s.', 'A casca estilhaça e corta em 2 células.', 'Rola por cima de quem está na frente. O primeiro tiro a cada segundo não passa do vidro.'],
  sozinha: 'Rola em volta do Artífice e estilhaça quando fica rodeada.',
  estilo: { id: 'mecanico', texto: 'A bolha também cura os aliados aos poucos.', curaA: 2 },
});
obra('braco', 'serra', 'Dente de Colosso', 'dano', 'média', ['impacto', 'corte', 'corte'], {
  a: ['Agarra, Serra e Arremessa', contato(3, '4d6', [E.puxao(2), E.atordoar(700)]), { preparo: 550, tec: { serie: { golpe: parte('ob_braco_serra_arremesso', 'Corpo Arremessado', 'impacto', naMira(1, '2d6', [E.empurrao(1)], { alcance: 6 })), vezes: 1, intervaloMs: 700, naMira: true } } }],
  b: ['Meia-volta da Serra', cone(3, '3d6', [E.exposto(15, 3000)])],
  basico: [['Corte da Motosserra', contato(2, '2d6', [sangra]), { ritmo: 1600 }]],
}, {
  exo: true, ia: { distancia: 1.5, alvo: 'menor_vida' },
  sobre: 'Uma mão que agarra e uma motosserra no lugar da outra.',
  cena: 'Ele salta e já cai agarrando o inimigo mais perto. A serra passa por ele, e o que sobra é jogado nos outros. Depois a serra corta tudo em frente.',
  textos: ['Agarra um inimigo, passa a serra e o arremessa em quem estiver perto.', 'A serra varre meia-volta de 3 células e expõe 15% por 3 s.', 'Um corte que faz sangrar.'],
  sozinha: 'Agarra o inimigo com menos vida.',
  estilo: { id: 'sucateiro', texto: 'Quem morre na serra vira 3 destroços.', destrocosAoMatar: 3 },
});
obra('braco', 'lente', 'Miragem de Ferro', 'dano', 'leve', ['impacto', 'foco', 'impacto'], {
  a: ['Três de uma Vez', cone(3, '2d6', [E.atordoar(800)]), { tec: { avanca: { celulas: 3 } } }],
  b: ['Soco Gigante', linha(5, '4d6', [], { largura: 1 }), { preparo: 650 }],
  basico: [['Soco com Cópias', contato(2, '1d6'), { tec: { serie: { golpe: parte('ob_braco_lente_copia', 'Soco da Cópia', 'foco', contato(3, '1d6'), { tec: { danoPct: 40 } }), vezes: 2, intervaloMs: 140, noAlvo: true } } }]],
}, {
  exo: true, ia: { distancia: 1.5 },
  sobre: 'Um exoesqueleto alto e fino, com duas cópias feitas de luz.',
  cena: 'As cópias andam ao lado dele e repetem cada soco. Os três saltam juntos. No fim as cópias entram na lente, e o último soco sai do outro lado muito maior.',
  textos: ['Os três avançam 3 células juntos, batem de baixo para cima e erguem por 0,8 s.', 'As cópias entram na lente, e o soco sai gigante numa linha de 5 células.', 'Um soco, e cada cópia repete com 40% da força.'],
  sozinha: 'Cada cópia escolhe um alvo diferente.',
  estilo: { id: 'engenheiro_de_campo', texto: 'As cópias batem com 60% da força.', serieMult: 1.5 },
});
obra('serra', 'lente', 'Rosácea', 'dano', 'leve', ['corte', 'foco', 'corte'], {
  a: ['Cacos que Vão e Voltam', cone(5, '2d6'), { tec: { serie: { golpe: parte('ob_serra_lente_volta', 'Cacos na Volta', 'corte', cone(5, '2d6')), vezes: 1, intervaloMs: 650, naMira: true } } }],
  b: ['Luz do Vitral', cone(4, '3d6', [E.exposto(15, 3000)]), { preparo: 600 }],
  basico: [['Caco de Vidro', tiro(6, '1d6', [], { variacao: { retorna: true, voltaPct: 45 } })]],
}, {
  corpo: 'flutua', ia: { distancia: 4, alvo: 'grupo' },
  sobre: 'Um vitral com borda de serra, que flutua nas costas.',
  cena: 'O vitral se desfaz, os cacos cortam o cone à frente e voltam para o lugar. Depois ele passa para a frente e queima com a luz colorida.',
  textos: ['Os cacos vão e voltam num cone de 5 células, ferindo nas duas vezes.', 'O vitral vai para a frente, queima um cone e expõe 15%.', 'Um caco que volta para o vitral.'],
  sozinha: 'Plana à frente do Artífice, com o vitral virado para o maior grupo.',
  estilo: { id: 'engenheiro_de_campo', texto: 'Os cacos param no ar por 1 s antes de voltar e ferem 30% mais na volta.', serieMult: 1.3, serieAtrasoMs: 1000 },
});
