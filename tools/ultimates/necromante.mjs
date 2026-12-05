// As 15 ultimates do Necromante (marco 59, D-214). Skills: Seta de almas (dardo_funesto), Ordem (comando_sepulcral),
// Colheita (ceifa_de_almas), Véu sombrio (mortalha_funebre), Explosão de cadáver (explosao_cadaverica), Erguer mortos
// (levante_profano).
import { ult, naMira, emVolta, linha, cone, contato, aliados, si, E } from './base.mjs';

const C = 'necromante';
const T = ['necromancia'];

ult(C, ['dardo_funesto', 'comando_sepulcral'], {
  id: 'revoada_de_almas', nome: 'Revoada de Almas', plano: 'vertical', onde: 'frente', glifo: 'legiao', cor: '#a77be0', img: 'a Revoada', tags: T,
  texto: 'Um portal do além se abre de pé à sua frente e solta uma revoada de setas de alma; ao mesmo tempo, a ordem faz seus mortos atacarem com mais fúria.',
  narrativa: 'O Necromante fala uma palavra, e tudo o que ele comanda, vivo ou não, sai para a caça.',
  visual: 'Um círculo vertical, escuro, com caveiras na borda, se abre à frente; dele saem dezenas de almas em curva que mergulham nos inimigos, e os olhos dos servos acendem.',
  doa: { dardo_funesto: 'quase tudo: as almas que voam e definham.', comando_sepulcral: 'a voz: a ordem que enfurece os mortos.' },
  principal: cone(5, '3d6', [E.definhando(25, 4000)], { alcance: 5 }),
  etapas: [{ nome: 'ordem', apos: 0, emSi: true, papel: 'invocacao', ...si([E.comandar(40, 6000)]) }, { nome: 'segunda revoada', apos: 650, ...cone(5, '2d6', [E.exposto(10, 3000)], { alcance: 5 }) }],
});

ult(C, ['dardo_funesto', 'ceifa_de_almas'], {
  id: 'foice_de_almas', nome: 'Foice de Almas', plano: 'vertical', onde: 'conjurador', glifo: 'sangria', cor: '#8b68d9', img: 'a Foice',
  texto: 'Um círculo de pé se abre às suas costas e dele sai uma foice feita de setas; ela varre o cone, puxa os inimigos e as almas arrancadas voltam curando você.',
  narrativa: 'Cada seta leva um pouco de alma. A foice leva o resto.',
  visual: 'Um círculo vertical se ergue atrás do Necromante e uma foice espectral sai dele, com a lâmina feita de setas; ela varre à frente e as almas sobem e voltam para o Necromante.',
  doa: { ceifa_de_almas: 'a forma: a foice que varre e puxa.', dardo_funesto: 'a matéria: a lâmina é feita de setas, e elas definham.' },
  principal: cone(4, '3d6', [E.puxao(1), E.definhando(20, 4000)]),
  etapas: [{ nome: 'volta da foice', apos: 600, ...cone(4, '3d6', [E.cura(6, 'conjurador')]) }],
});

ult(C, ['dardo_funesto', 'mortalha_funebre'], {
  id: 'mortalha_viva', nome: 'Mortalha Viva', plano: 'chao', onde: 'conjurador', glifo: 'contragolpe', cor: '#6c5a9a', img: 'a Mortalha',
  texto: 'O véu se fecha em volta de você sobre um círculo de cinzas e cada golpe que ele recebe sai de volta como uma seta de alma; no fim, ele se rasga em setas para todo lado.',
  narrativa: 'O véu que o Necromante veste aprendeu a revidar.',
  visual: 'Um círculo de cinzas se acende sob o Necromante e o véu sombrio sobe como pano em vento; setas finas saem dele a cada golpe e, no fim, o véu se rasga em dezenas delas.',
  doa: { mortalha_funebre: 'o corpo: o véu que intercepta e revida.', dardo_funesto: 'o revide: as setas que saem dele.' },
  papel: 'defesa',
  principal: emVolta(3, '2d6', [E.definhando(20, 4000)]),
  etapas: [{ nome: 'véu', apos: 0, emSi: true, papel: 'defesa', ...si([E.intercepta(8, 5000), E.escudo(14, 5000)]) }, { nome: 'rasgo', apos: 1000, emSi: true, ...emVolta(4, '3d6', [E.exposto(10, 3000)]) }],
});

ult(C, ['dardo_funesto', 'explosao_cadaverica'], {
  id: 'pira_de_almas', nome: 'Pira de Almas', plano: 'chao', onde: 'mira', glifo: 'aniquilacao', cor: '#9a4ad9', img: 'a Pira',
  texto: 'O círculo se abre sob os inimigos e as setas caem nele como lenha; quando a pira está cheia, as almas presas estouram como um cadáver.',
  narrativa: 'O Necromante não precisa de um morto para explodir. As almas que ele juntou bastam.',
  visual: 'Runas roxas no chão; setas de alma caem do alto e se cravam no círculo, que se enche de chamas escuras e estoura em ossos e fumaça.',
  doa: { explosao_cadaverica: 'o estouro: a pira que explode.', dardo_funesto: 'a lenha: as almas que alimentam a pira.' },
  principal: naMira(2, '2d6', [E.definhando(20, 4000)]),
  etapas: [{ nome: 'lenha', apos: 400, ...naMira(2, '1d6', []) }, { nome: 'estouro', apos: 900, ...naMira(3, '4d6', [E.empurrao(1)]) }],
});

ult(C, ['dardo_funesto', 'levante_profano'], {
  id: 'portao_dos_lamentos', nome: 'Portão dos Lamentos', plano: 'vertical', onde: 'frente', glifo: 'legiao', cor: '#8b68d9', img: 'o Portão', tags: T,
  texto: 'Um portão de pé se abre à frente: primeiro saem as almas, em setas; depois, espectros que ficam lutando ao seu lado.',
  narrativa: 'Do outro lado do portão, os mortos esperam um motivo para voltar. A seta é o convite.',
  visual: 'Um círculo vertical, como um portão de ossos, se abre; setas de alma saem em jato e, em seguida, figuras de espectro atravessam o portão e flutuam ao lado do Necromante.',
  doa: { levante_profano: 'os que voltam: os espectros que ficam.', dardo_funesto: 'a abertura: as setas que saem primeiro.' },
  papel: 'invocacao',
  principal: cone(5, '3d6', [E.definhando(20, 4000)], { alcance: 5 }),
  etapas: [{ nome: 'espectros', apos: 600, emSi: true, papel: 'invocacao', ...si([E.invocar('espectro', 2, 10000)]) }],
});

ult(C, ['comando_sepulcral', 'ceifa_de_almas'], {
  id: 'ceifa_ordenada', nome: 'Ceifa Ordenada', plano: 'chao', onde: 'conjurador', glifo: 'exercito_em_furia', cor: '#7a5ac8', img: 'a Ceifa', tags: T,
  texto: 'Do círculo sob você brotam foices de alma na mão de cada morto seu; você e eles ceifam juntos, puxando os inimigos para o meio.',
  narrativa: 'Uma palavra e os mortos aprendem a ceifar como o mestre.',
  visual: 'Um círculo sepulcral se acende sob o Necromante e linhas dele correm até cada servo; foices espectrais surgem e varrem em volta, sincronizadas.',
  doa: { comando_sepulcral: 'a ordem: os servos atacam juntos e mais forte.', ceifa_de_almas: 'a arma: a foice que varre e puxa.' },
  principal: emVolta(3, '3d6', [E.puxao(1)]),
  etapas: [{ nome: 'ordem', apos: 0, emSi: true, papel: 'invocacao', ...si([E.comandar(40, 6000)]) }, { nome: 'segunda ceifa', apos: 700, emSi: true, ...emVolta(3, '2d6', [E.definhando(20, 4000)]) }],
});

ult(C, ['comando_sepulcral', 'mortalha_funebre'], {
  id: 'guarda_de_ossos', nome: 'Guarda de Ossos', plano: 'chao', onde: 'conjurador', glifo: 'muralha_viva', cor: '#c8c0a8', img: 'a Guarda', tags: T,
  texto: 'O círculo ergue servos de osso em volta de você, que recebem os golpes no seu lugar; sob a ordem, eles empurram os inimigos para longe.',
  narrativa: 'O véu do Necromante é feito de pano. A guarda dele, de osso.',
  visual: 'Do círculo sobem guardas de osso com escudos de costela, em anel; quando os inimigos chegam, eles batem os escudos e os empurram.',
  doa: { mortalha_funebre: 'a proteção: os guardas que tomam os golpes.', comando_sepulcral: 'a ordem: os guardas obedecem e empurram.' },
  papel: 'defesa',
  principal: emVolta(2, '2d6', [E.empurrao(2)]),
  etapas: [{ nome: 'guardas', apos: 0, emSi: true, papel: 'invocacao', ...si([E.invocar('servo_ossuario', 2, 10000), E.intercepta(8, 6000)]) }, { nome: 'empurrão dos escudos', apos: 900, emSi: true, ...emVolta(2, '2d6', [E.empurrao(2), E.atordoar(500)]) }],
});

ult(C, ['comando_sepulcral', 'explosao_cadaverica'], {
  id: 'marcha_explosiva', nome: 'Marcha Explosiva', plano: 'chao', onde: 'mira', glifo: 'exercito_em_furia', cor: '#c04ad0', img: 'a Marcha', tags: T,
  texto: 'O círculo se abre na mira e dele marcham cadáveres que correm para o centro e estouram, um depois do outro.',
  narrativa: 'A última ordem que um morto recebe é a mais curta: vá.',
  visual: 'Do círculo no chão saem corpos cambaleantes que correm para o centro e explodem em ossos e névoa roxa, um, dois, três.',
  doa: { explosao_cadaverica: 'o fim: cada morto estoura.', comando_sepulcral: 'a marcha: a ordem que os leva até lá.' },
  principal: naMira(2, '2d6', []),
  etapas: [{ nome: 'segundo estouro', apos: 400, ...naMira(2, '2d6', []) }, { nome: 'terceiro estouro', apos: 800, ...naMira(2, '3d6', [E.atordoar(500)]) }],
});

ult(C, ['comando_sepulcral', 'levante_profano'], {
  id: 'legiao_sepulcral', nome: 'Legião Sepulcral', plano: 'chao', onde: 'conjurador', glifo: 'legiao', cor: '#8b68d9', img: 'a Legião', tags: T,
  texto: 'O maior círculo do Necromante se abre e os mortos sobem em fila: uma legião de esqueletos que já nasce sob a ordem dele.',
  narrativa: 'O chão devolve o que recebeu, e desta vez devolve tudo.',
  visual: 'Um círculo enorme se desenha em volta do Necromante e mãos de osso rompem o chão em fileiras; os esqueletos se levantam com os olhos já acesos pela ordem.',
  doa: { levante_profano: 'quase tudo: os mortos que sobem.', comando_sepulcral: 'a ordem: eles já chegam atacando com fúria.' },
  papel: 'invocacao',
  principal: emVolta(3, '2d6', [E.resfriado(30, 2000)]),
  etapas: [{ nome: 'levante', apos: 300, emSi: true, papel: 'invocacao', ...si([E.invocar('esqueleto_profano', 4, 12000)]) }, { nome: 'ordem', apos: 600, emSi: true, papel: 'invocacao', ...si([E.comandar(40, 6000)]) }],
});

ult(C, ['ceifa_de_almas', 'mortalha_funebre'], {
  id: 'inverno_da_alma', nome: 'Inverno da Alma', plano: 'chao', onde: 'conjurador', glifo: 'sangria', cor: '#6c7ac8', img: 'o Inverno',
  texto: 'O véu se abre em volta de você como neve escura; a foice passa pelos inimigos dentro dele e cada alma colhida vira escudo e vida para você.',
  narrativa: 'A colheita do Necromante não serve para estocar. Serve para vestir.',
  visual: 'Flocos escuros caem sobre um círculo de cinza; a foice gira em volta e as almas arrancadas sobem e se costuram no véu do Necromante.',
  doa: { ceifa_de_almas: 'a colheita: a foice que arranca as almas.', mortalha_funebre: 'o destino: as almas viram o véu.' },
  principal: emVolta(3, '3d6', [E.puxao(1), E.cura(5, 'conjurador')]),
  etapas: [{ nome: 'véu', apos: 400, emSi: true, papel: 'defesa', ...si([E.escudo(18, 6000), E.intercepta(5, 5000)]) }, { nome: 'neve', apos: 900, emSi: true, ...emVolta(3, '1d6', [E.resfriado(40, 3000)]) }],
});

ult(C, ['ceifa_de_almas', 'explosao_cadaverica'], {
  id: 'colheita_rubra', nome: 'Colheita Rubra', plano: 'chao', onde: 'mira', glifo: 'sangria', cor: '#c0304a', img: 'a Colheita',
  texto: 'O círculo se abre sob os inimigos; a foice os ceifa e os puxa para o centro, onde o que foi colhido estoura de uma vez.',
  narrativa: 'A foice junta, a explosão espalha. Nada sobra para uma segunda colheita.',
  visual: 'Uma foice espectral varre o círculo e arrasta os inimigos para o meio; o centro incha em vermelho escuro e estoura em ossos e sangue.',
  doa: { ceifa_de_almas: 'o gesto: a foice que puxa todos para o centro.', explosao_cadaverica: 'o fim: o estouro no meio.' },
  principal: naMira(3, '2d6', [E.puxao(2)]),
  etapas: [{ nome: 'estouro', apos: 700, ...naMira(2, '4d6', [E.exposto(10, 3000)]) }],
});

ult(C, ['ceifa_de_almas', 'levante_profano'], {
  id: 'seara_dos_mortos', nome: 'Seara dos Mortos', plano: 'chao', onde: 'mira', glifo: 'renascer', cor: '#8b68d9', img: 'a Seara', tags: T,
  texto: 'A foice passa pela área e, onde as almas caem, o círculo as planta: esqueletos brotam do chão no meio dos inimigos.',
  narrativa: 'Toda colheita deixa sementes. As do Necromante têm ossos.',
  visual: 'A foice varre o círculo e almas caem como sementes no chão; um instante depois, mãos de osso brotam onde elas caíram e esqueletos se levantam.',
  doa: { ceifa_de_almas: 'a colheita: a foice que fere.', levante_profano: 'a seara: os mortos que brotam.' },
  papel: 'invocacao',
  principal: naMira(2, '3d6', [E.definhando(20, 4000)]),
  etapas: [{ nome: 'brotar', apos: 600, emSi: true, papel: 'invocacao', ...si([E.invocar('esqueleto_profano', 3, 10000)]) }, { nome: 'mãos', apos: 700, ...naMira(2, '1d6', [E.enraizado(1500)]) }],
});

ult(C, ['mortalha_funebre', 'explosao_cadaverica'], {
  id: 'ossario_ardente', nome: 'Ossário Ardente', plano: 'chao', onde: 'conjurador', glifo: 'fortaleza', cor: '#9a4ad9', img: 'o Ossário',
  texto: 'Um círculo de ossos se ergue em volta de você e o protege; quando ele se desfaz, cada osso estoura para fora.',
  narrativa: 'O Necromante se cerca dos próprios mortos. E os mortos sabem como sair.',
  visual: 'Ossos sobem do círculo e se encaixam numa cúpula em volta do Necromante; no fim, a cúpula estoura para fora em lascas e chamas roxas.',
  doa: { mortalha_funebre: 'o abrigo: a cúpula de osso.', explosao_cadaverica: 'a saída: os ossos estouram.' },
  papel: 'defesa',
  principal: emVolta(2, '1d6', [E.empurrao(1)]),
  etapas: [{ nome: 'cúpula', apos: 0, emSi: true, papel: 'defesa', ...si([E.escudo(22, 5000), E.intercepta(6, 5000)]) }, { nome: 'estouro', apos: 1000, emSi: true, ...emVolta(3, '4d6', [E.empurrao(2), E.definhando(20, 4000)]) }],
});

ult(C, ['mortalha_funebre', 'levante_profano'], {
  id: 'cripta', nome: 'Cripta', plano: 'chao', onde: 'conjurador', glifo: 'guardioes', cor: '#8a9ac8', img: 'a Cripta', tags: T,
  texto: 'O círculo vira uma cripta em volta de você: espectros saem dela para cuidar de você e dos aliados, e o véu cobre todos.',
  narrativa: 'Os mortos que o Necromante ergue também sabem proteger.',
  visual: 'Lápides de luz sobem em anel em volta do Necromante; espectros saem delas e rodeiam os aliados, cobrindo-os com um véu fino.',
  doa: { levante_profano: 'os guardiões: os espectros que saem.', mortalha_funebre: 'o véu: a proteção sobre todos.' },
  papel: 'cura',
  principal: emVolta(3, '2d6', [E.definhando(20, 4000)]),
  etapas: [{ nome: 'espectros', apos: 200, emSi: true, papel: 'invocacao', ...si([E.invocar('espectro', 2, 10000)]) }, { nome: 'véu sobre todos', apos: 500, emSi: true, papel: 'defesa', ...aliados(4, [E.escudo(14, 6000), E.curaTempo(3, 5000)]) }],
});

ult(C, ['explosao_cadaverica', 'levante_profano'], {
  id: 'cemiterio_desperto', nome: 'Cemitério Desperto', plano: 'chao', onde: 'mira', glifo: 'renascer', cor: '#9a4ad9', img: 'o Cemitério', tags: T,
  texto: 'O círculo vira um cemitério sob os inimigos: os mortos sobem, os que não cabem estouram, e os que ficam lutam por você.',
  narrativa: 'Nem todo morto que sobe serve para lutar. Os outros servem para explodir.',
  visual: 'Lápides rompem o chão do círculo; corpos se levantam entre elas, alguns estouram em ossos e névoa, e os que ficam viram esqueletos de olhos acesos.',
  doa: { levante_profano: 'os que ficam: os esqueletos que lutam.', explosao_cadaverica: 'os que estouram: as explosões no meio dos inimigos.' },
  papel: 'invocacao',
  principal: naMira(2, '3d6', [E.atordoar(500)]),
  etapas: [{ nome: 'estouros', apos: 500, ...naMira(3, '2d6', [E.empurrao(1)]) }, { nome: 'os que ficam', apos: 700, emSi: true, papel: 'invocacao', ...si([E.invocar('esqueleto_profano', 2, 10000)]) }],
});
