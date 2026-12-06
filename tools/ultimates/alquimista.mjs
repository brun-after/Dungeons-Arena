// As 21 ultimates do Alquimista (marco 59, 06/12/2026, D-214; a classe é do marco 60, D-215). Skills: Refração
// (circulo_refracao), Condensação (circulo_condensacao), Petrificação (circulo_petrificacao), Inversão
// (circulo_inversao), Transposição (circulo_transposicao), Espelho de Mercúrio (circulo_espelho) e Natureza
// (circulo_natureza). Toda ultimate do Alquimista ainda libera os círculos dele e abre o Círculo Maior (a regra da
// classe em `classes.alquimista`).
import { ult, naMira, emVolta, linha, cone, contato, aliados, si, E } from './base.mjs';

const C = 'alquimista';
const R = 'circulo_refracao', CO = 'circulo_condensacao', P = 'circulo_petrificacao', I = 'circulo_inversao';
const T = 'circulo_transposicao', ES = 'circulo_espelho', N = 'circulo_natureza';
const petrificado = (ms = 1500) => ({ tipo: 'petrificado', duracaoMs: ms });
const cego = (ms = 1500) => ({ tipo: 'cego', duracaoMs: ms });
const molhado = (ms = 4000) => ({ tipo: 'molhado', duracaoMs: ms });
const atolado = (pct = 30, ms = 2500) => ({ tipo: 'atolado', pct, duracaoMs: ms });

ult(C, [R, CO], {
  id: 'prisma_condensado', nome: 'Prisma Condensado', plano: 'vertical', onde: 'frente', glifo: 'aniquilacao', cor: '#c8f0ff', img: 'o Prisma',
  texto: 'Um círculo de pé junta a luz num ponto só e a solta de uma vez, num feixe que atravessa a sala; no caminho, o feixe se parte em leque.',
  narrativa: 'A Condensação guarda; a Refração parte. O Alquimista guarda a luz inteira num prisma e só então a deixa quebrar.',
  visual: 'O círculo de transmutação gira de pé à frente do Alquimista, com um cristal no centro que escurece de tanta luz guardada; o feixe sai reto e, no meio da sala, se abre em cores.',
  doa: { circulo_condensacao: 'a espera: a luz guardada no prisma até o disparo.', circulo_refracao: 'o fim: o feixe que se parte em leque e em cacos.' },
  principal: linha(8, '4d6', [E.exposto(10, 3000)], { largura: 1 }),
  etapas: [{ nome: 'leque', apos: 600, ...cone(4, '2d6', []) }, { nome: 'cacos', apos: 1000, ...naMira(2, '1d6', [], { alcance: 8 }) }],
});

ult(C, [R, P], {
  id: 'jardim_de_cristal', nome: 'Jardim de Cristal', plano: 'chao', onde: 'mira', glifo: 'carcere', cor: '#b8e8f0', img: 'o Jardim',
  texto: 'Os cacos da Refração cravam no chão em volta dos inimigos e crescem em cristais; quando fecham, quem ficou dentro vira estátua.',
  narrativa: 'O vidro também é pedra que esqueceu de ser opaca. O Alquimista lembra a ele.',
  visual: 'O círculo se grava no chão sob os inimigos; cacos de luz caem e brotam em agulhas de cristal que sobem e se fecham por cima, e os presos ficam cinzentos por dentro.',
  doa: { circulo_refracao: 'os cacos que caem e viram semente de cristal.', circulo_petrificacao: 'o fim: o cristal que fecha e faz estátua.' },
  papel: 'controle',
  principal: naMira(2, '2d6', [E.resfriado(40, 3000)]),
  etapas: [{ nome: 'cristais', apos: 900, ...naMira(2, '3d6', [petrificado(1600)]) }],
});

ult(C, [R, I], {
  id: 'luz_invertida', nome: 'Luz Invertida', plano: 'chao', onde: 'conjurador', glifo: 'santuario', cor: '#fff0b8', img: 'a Luz invertida',
  texto: 'O círculo sob você parte a luz em dois: o lado claro cura os aliados em volta, o lado escuro corta os inimigos com os cacos.',
  narrativa: 'Toda luz tem um avesso. A Inversão escolhe para quem vai cada metade.',
  visual: 'O círculo se abre em volta do Alquimista com metade dourada e metade escura; a luz dourada sobe nos aliados como poeira quente e os cacos escuros voam para fora.',
  doa: { circulo_inversao: 'quase tudo: a escolha de quem recebe a cura e quem recebe o corte.', circulo_refracao: 'os cacos: a luz partida que fere.' },
  papel: 'cura',
  principal: emVolta(3, '2d6', [E.exposto(10, 3000)]),
  etapas: [{ nome: 'lado claro', apos: 500, papel: 'cura', ...aliados(3, [E.curaTempo(3, 4000)], '2d6') }, { nome: 'lado escuro', apos: 1000, ...emVolta(3, '1d6', []) }],
});

ult(C, [R, T], {
  id: 'estilhaco_errante', nome: 'Estilhaço Errante', plano: 'chao', onde: 'mira', glifo: 'tempestade_de_passos', cor: '#d0e0ff', img: 'o Estilhaço',
  texto: 'Dois círculos se ligam: os cacos que caem na mira saem também do círculo sob os seus pés, e voltam para a mira de novo.',
  narrativa: 'Um caco que passa pela Transposição chega duas vezes. O Alquimista conta com isso.',
  visual: 'Um círculo no chão da mira e outro sob o Alquimista, ligados por um fio de prata; a chuva de cacos cai num, some, e jorra do outro.',
  doa: { circulo_transposicao: 'o par de círculos que leva os cacos de um lado ao outro.', circulo_refracao: 'os cacos que vão e voltam.' },
  principal: naMira(2, '3d6', []),
  etapas: [{ nome: 'cacos de volta', apos: 600, emSi: true, ...emVolta(2, '2d6', []) }, { nome: 'última chuva', apos: 1000, ...naMira(2, '2d6', [E.exposto(10, 3000)]) }],
});

ult(C, [R, ES], {
  id: 'galeria_de_espelhos', nome: 'Galeria de Espelhos', plano: 'vertical', onde: 'conjurador', glifo: 'bastiao', cor: '#e0e8f0', img: 'a Galeria',
  texto: 'Um espelho de mercúrio se ergue atrás de você e multiplica a luz: os inimigos à frente ficam cegos com os reflexos e você fica protegido pelo espelho.',
  narrativa: 'Quem olha para o Alquimista vê mil Alquimistas. Nenhum deles está onde a lâmina vai.',
  visual: 'Um círculo de pé, cheio de mercúrio, se abre como um espelho atrás do Alquimista; reflexos dele saltam para a frente em leque e estouram em luz.',
  doa: { circulo_espelho: 'o espelho de pé que guarda quem conjura.', circulo_refracao: 'os reflexos que cegam e cortam.' },
  papel: 'defesa',
  principal: cone(5, '3d6', [cego(1500)]),
  etapas: [{ nome: 'espelho', apos: 100, emSi: true, papel: 'defesa', ...si([E.escudo(16, 5000)]) }, { nome: 'reflexos', apos: 900, ...cone(5, '1d6', [E.exposto(10, 3000)]) }],
});

ult(C, [R, N], {
  id: 'espectro_das_naturezas', nome: 'Espectro das Naturezas', plano: 'chao', onde: 'alto', glifo: 'aniquilacao', cor: '#f0c8ff', img: 'o Espectro',
  texto: 'Um círculo no alto parte a luz nas cores de todos os elementos e a derrama sobre os inimigos, que ficam fracos a tudo por um tempo.',
  narrativa: 'A Natureza diz de que o inimigo é feito; o Espectro responde com todas as coisas de uma vez.',
  visual: 'O círculo gira deitado no alto e solta faixas de cor que descem como cortina sobre a área; cada inimigo fica marcado por um glifo que troca de cor.',
  doa: { circulo_natureza: 'a fraqueza: a natureza do inimigo aberta a todo elemento.', circulo_refracao: 'as cores: a luz partida em todos os elementos.' },
  papel: 'controle',
  principal: naMira(3, '2d6', [E.exposto(20, 5000)]),
  etapas: [{ nome: 'cortina', apos: 900, ...naMira(3, '2d6', []) }],
});

ult(C, [CO, P], {
  id: 'coracao_de_pedra', nome: 'Coração de Pedra', plano: 'chao', onde: 'mira', glifo: 'cometa', cor: '#c8b090', img: 'o Coração',
  texto: 'O círculo condensa a pedra num coração pesado que cai no centro da mira: quem está lá vira estátua e a pedra estilhaça em volta.',
  narrativa: 'A Condensação não guarda só golpes: guarda peso. E peso, um dia, cai.',
  visual: 'Poeira de pedra é sugada para o meio do círculo e forma um coração de rocha que pulsa; ele cai, racha o chão e espalha lascas.',
  doa: { circulo_condensacao: 'o golpe único: todo o peso num ponto só.', circulo_petrificacao: 'a matéria: a pedra que prende e vira estátua.' },
  principal: naMira(1, '5d6', [petrificado(2000)]),
  etapas: [{ nome: 'lascas', apos: 900, ...naMira(2, '1d6', [atolado(30, 2500)]) }],
});

ult(C, [CO, I], {
  id: 'destilado_vital', nome: 'Destilado Vital', plano: 'chao', onde: 'conjurador', glifo: 'renascer', cor: '#b8ffd0', img: 'o Destilado',
  texto: 'O círculo em volta de você destila a vida: os aliados ganham escudo e cura, e o resto da mistura, invertido, apodrece os inimigos perto.',
  narrativa: 'Toda destilação deixa um resto. O Alquimista o devolve a quem merece.',
  visual: 'Uma retorta de luz se forma no centro do círculo e goteja; as gotas claras sobem nos aliados e as escuras escorrem para fora, fumegando.',
  doa: { circulo_condensacao: 'a destilação: a cura concentrada em gotas.', circulo_inversao: 'o resto invertido que definha os inimigos.' },
  papel: 'cura',
  principal: aliados(3, [E.escudo(12, 5000)], '2d6'),
  etapas: [{ nome: 'resto', apos: 600, ...emVolta(3, '2d6', [E.definhando(25, 4000)]) }, { nome: 'última gota', apos: 1000, papel: 'cura', ...aliados(3, [], '1d6') }],
});

ult(C, [CO, T], {
  id: 'golpe_transposto', nome: 'Golpe Transposto', plano: 'vertical', onde: 'frente', glifo: 'execucao_presa', cor: '#a8c8ff', img: 'o Golpe transposto',
  texto: 'Um portal de pé guarda o golpe; o outro se abre sobre o inimigo mirado e solta tudo de uma vez, atordoando.',
  narrativa: 'O golpe não precisa atravessar a sala se a sala atravessa o golpe.',
  visual: 'Um círculo de pé à frente do Alquimista engole a força como um ralo; sobre o alvo, outro círculo se abre virado para baixo e a força desce como um martelo.',
  doa: { circulo_condensacao: 'o golpe guardado.', circulo_transposicao: 'a porta que o leva até o alvo.' },
  principal: naMira(1, '2d6', [], { alcance: 8 }),
  etapas: [{ nome: 'martelo', apos: 900, ...naMira(2, '4d6', [E.atordoar(600)], { alcance: 8 }) }],
});

ult(C, [CO, ES], {
  id: 'gota_de_mercurio', nome: 'Gota de Mercúrio', plano: 'chao', onde: 'alto', glifo: 'cometa', cor: '#d8dce8', img: 'a Gota',
  texto: 'Um círculo no alto condensa o mercúrio numa gota enorme que cai sobre a mira, empurra quem está perto e espalha ondas que pesam.',
  narrativa: 'O Espelho de Mercúrio, apertado o bastante, deixa de refletir e passa a pesar.',
  visual: 'O mercúrio escorre para o meio de um círculo suspenso e forma uma gota que estica e se solta; no chão, ela estoura em anéis prateados.',
  doa: { circulo_espelho: 'a matéria: o mercúrio que vira peso.', circulo_condensacao: 'a gota única, apertada no alto.' },
  principal: naMira(2, '4d6', [E.empurrao(2)]),
  etapas: [{ nome: 'ondas', apos: 800, ...naMira(3, '1d6', [E.resfriado(35, 2500)]) }],
});

ult(C, [CO, N], {
  id: 'essencia_pura', nome: 'Essência Pura', plano: 'vertical', onde: 'conjurador', glifo: 'sangria', cor: '#ffd8a0', img: 'a Essência',
  texto: 'O círculo de pé às suas costas destila o elemento que o inimigo mais teme e dispara um frasco só: ele fica fraco e leva o golpe inteiro.',
  narrativa: 'A Natureza aponta a fraqueza; a Condensação faz dela um frasco. Um só basta.',
  visual: 'Atrás do Alquimista, um círculo de pé enche um frasco de luz na cor da runa; o frasco voa em arco, quebra no alvo e um glifo da natureza se grava nele.',
  doa: { circulo_natureza: 'a leitura: o elemento que o alvo mais teme.', circulo_condensacao: 'o frasco único, cheio até a borda.' },
  principal: naMira(1, '3d6', [E.exposto(25, 5000)], { alcance: 8 }),
  etapas: [{ nome: 'frasco', apos: 900, ...naMira(1, '4d6', [], { alcance: 8 }) }],
});

ult(C, [P, I], {
  id: 'estatuas_de_sal', nome: 'Estátuas de Sal', plano: 'chao', onde: 'mira', glifo: 'fortaleza', cor: '#f4f0e8', img: 'as Estátuas',
  texto: 'O círculo vira os inimigos em estátuas de sal; o sal que sobra sobe para curar os aliados, e depois as estátuas racham.',
  narrativa: 'A Inversão pede um preço. O Alquimista cobra em sal.',
  visual: 'O chão do círculo branqueia; os inimigos ficam cobertos de sal e param; grãos brilhantes sobem deles e voam para os aliados, e as estátuas estalam em lascas.',
  doa: { circulo_petrificacao: 'as estátuas que prendem.', circulo_inversao: 'o sal que volta como cura.' },
  papel: 'controle',
  principal: naMira(2, '2d6', [petrificado(1800)]),
  etapas: [{ nome: 'sal que cura', apos: 500, emSi: true, papel: 'cura', ...aliados(3, [], '2d6') }, { nome: 'estátuas racham', apos: 1000, ...naMira(2, '2d6', []) }],
});

ult(C, [P, T], {
  id: 'troca_petrea', nome: 'Troca Pétrea', plano: 'vertical', onde: 'frente', glifo: 'avanco_blindado', cor: '#b0a088', img: 'a Troca',
  texto: 'Você troca de lugar com o inimigo mirado; ele chega onde você estava já virando pedra, e o chão em volta de você estoura.',
  narrativa: 'A Transposição troca dois lugares. Ninguém disse que os dois chegam iguais.',
  visual: 'Um portal de pé se abre à frente do Alquimista e outro atrás do inimigo; os dois trocam de lado num clarão, e o inimigo chega cinzento, estalando.',
  doa: { circulo_transposicao: 'a troca de lugar.', circulo_petrificacao: 'a pedra que pega o inimigo no meio da troca.' },
  papel: 'controle',
  principal: contato(6, '3d6', [{ tipo: 'trocar_lugar' }, petrificado(2000)]),
  etapas: [{ nome: 'chão estoura', apos: 900, emSi: true, ...emVolta(2, '2d6', [E.empurrao(1)]) }],
});

ult(C, [P, ES], {
  id: 'estatua_espelhada', nome: 'Estátua Espelhada', plano: 'vertical', onde: 'conjurador', glifo: 'inabalavel', cor: '#c0c8d0', img: 'a Estátua espelhada',
  texto: 'Um espelho de mercúrio de pé guarda você; quem olha para ele à sua frente vira pedra, e o espelho ainda devolve o golpe.',
  narrativa: 'Contam em Filo de olhares que petrificam. O Alquimista só precisou de um espelho.',
  visual: 'O círculo de pé se enche de mercúrio e mostra o reflexo dos inimigos; os reflexos endurecem em pedra e, do lado de cá, os inimigos também.',
  doa: { circulo_espelho: 'o espelho que guarda e mostra.', circulo_petrificacao: 'o olhar que faz pedra.' },
  papel: 'defesa',
  principal: cone(4, '2d6', [petrificado(1500)]),
  etapas: [{ nome: 'espelho', apos: 100, emSi: true, papel: 'defesa', ...si([E.escudo(18, 5000)]) }, { nome: 'golpe devolvido', apos: 900, ...cone(4, '2d6', []) }],
});

ult(C, [P, N], {
  id: 'fossil_vivo', nome: 'Fóssil Vivo', plano: 'chao', onde: 'mira', glifo: 'legiao', cor: '#a89070', img: 'o Fóssil',
  texto: 'O círculo reescreve a natureza dos inimigos para pedra: atordoados, eles endurecem de dentro para fora e ficam frágeis a tudo.',
  narrativa: 'A Natureza não muda só a fraqueza: muda o que a coisa é. Esta vira fóssil ainda viva.',
  visual: 'Glifos de terra sobem pelo corpo dos inimigos dentro do círculo; camadas de rocha se fecham sobre eles, com veios que brilham na cor da runa.',
  doa: { circulo_natureza: 'a natureza reescrita para pedra.', circulo_petrificacao: 'o corpo que endurece.' },
  papel: 'controle',
  principal: naMira(2, '2d6', [E.atordoar(500)]),
  etapas: [{ nome: 'fóssil', apos: 900, ...naMira(2, '3d6', [petrificado(1500), E.exposto(15, 4000)]) }],
});

ult(C, [I, T], {
  id: 'balanca_invertida', nome: 'Balança Invertida', plano: 'chao', onde: 'conjurador', glifo: 'peregrino', cor: '#e8d0ff', img: 'a Balança',
  texto: 'O círculo em volta de você troca a sorte de todos: os aliados se curam e ficam velozes, os inimigos definham com o que os aliados perderam.',
  narrativa: 'A Inversão é uma balança. A Transposição troca os pratos.',
  visual: 'Dois pratos de luz giram sobre o círculo; um desce nos aliados com brilho verde e o outro nos inimigos com fumaça roxa, e os dois trocam de lugar no ar.',
  doa: { circulo_inversao: 'o avesso: a cura de um é a dor do outro.', circulo_transposicao: 'a troca dos pratos entre aliados e inimigos.' },
  papel: 'cura',
  principal: aliados(4, [E.acelerado(20, 4000)], '2d6'),
  etapas: [{ nome: 'prato pesado', apos: 500, ...emVolta(4, '1d6', [E.definhando(25, 4000)]) }, { nome: 'troca dos pratos', apos: 1000, papel: 'cura', ...aliados(4, [], '1d6') }],
});

ult(C, [I, ES], {
  id: 'reflexo_purificador', nome: 'Reflexo Purificador', plano: 'vertical', onde: 'frente', glifo: 'santuario', cor: '#f0f8ff', img: 'o Reflexo',
  texto: 'Um espelho de pé à sua frente limpa os males dos aliados e os devolve, invertidos, aos inimigos: o que era bom neles se desfaz.',
  narrativa: 'O Espelho de Mercúrio mostra o que está errado. A Inversão manda de volta.',
  visual: 'O espelho de pé se abre à frente do Alquimista; manchas escuras saem dos aliados, entram no espelho e saem do outro lado como farpas de luz contra os inimigos.',
  doa: { circulo_inversao: 'a limpeza e o avesso dos estados.', circulo_espelho: 'o espelho que recebe e devolve.' },
  papel: 'cura',
  principal: aliados(3, [{ tipo: 'purificar' }], '1d6'),
  etapas: [{ nome: 'farpas', apos: 600, ...cone(4, '2d6', [{ tipo: 'dissipar', valor: 2 }]) }, { nome: 'espelho que guarda', apos: 1000, emSi: true, papel: 'defesa', ...si([E.escudo(12, 5000)]) }],
});

ult(C, [I, N], {
  id: 'natureza_invertida', nome: 'Natureza Invertida', plano: 'chao', onde: 'mira', glifo: 'carcereiros', cor: '#c0f0e0', img: 'a Natureza invertida',
  texto: 'O círculo vira do avesso a natureza dos inimigos: o que os protegia passa a feri-los, e o que eles perdem volta como cura aos aliados.',
  narrativa: 'Se a natureza de uma criatura é fogo, a Inversão lhe dá a do gelo, e a Natureza garante que ela sinta.',
  visual: 'O círculo gira ao contrário sob os inimigos; os glifos deles trocam de cor, do quente para o frio, e uma névoa clara sobe e corre até os aliados.',
  doa: { circulo_natureza: 'a natureza que se troca.', circulo_inversao: 'o avesso: o oposto exato.' },
  papel: 'controle',
  principal: naMira(3, '2d6', [E.exposto(20, 5000), E.resfriado(35, 3000)]),
  etapas: [{ nome: 'névoa clara', apos: 600, emSi: true, papel: 'cura', ...aliados(3, [], '2d6') }, { nome: 'avesso', apos: 1000, ...naMira(3, '2d6', []) }],
});

ult(C, [T, ES], {
  id: 'portal_de_mercurio', nome: 'Portal de Mercúrio', plano: 'vertical', onde: 'frente', glifo: 'tempestade_de_passos', cor: '#d8e0f0', img: 'o Portal',
  texto: 'Você atravessa um portal de mercúrio e sai lá na frente, ferindo quem estava no caminho; atrás de você, o portal desaba e empurra quem chegou perto.',
  narrativa: 'O Caminho de Prata liga dois círculos. Este liga dois lugares quaisquer, por um instante.',
  visual: 'Um círculo de pé, cheio de mercúrio, se abre à frente; o Alquimista entra nele e sai do outro lado em respingos prateados, e o portal cai como uma onda.',
  doa: { circulo_transposicao: 'a passagem de um ponto ao outro.', circulo_espelho: 'o mercúrio do portal que desaba e empurra.' },
  papel: 'mobilidade',
  principal: linha(6, '2d6', [E.avanco(5)]),
  etapas: [{ nome: 'onda de mercúrio', apos: 900, emSi: true, ...emVolta(2, '3d6', [E.empurrao(2)]) }],
});

ult(C, [T, N], {
  id: 'semente_errante', nome: 'Semente Errante', plano: 'chao', onde: 'mira', glifo: 'armadilha_viva', cor: '#a8e090', img: 'a Semente',
  texto: 'O círculo planta a natureza das raízes nos inimigos e a transpõe de um para o outro: as raízes prendem e brotam de novo em quem está perto.',
  narrativa: 'Uma semente que muda de lugar nunca deixa de brotar.',
  visual: 'Sementes de luz caem no círculo e afundam no chão; raízes rompem sob os inimigos, somem e rompem de novo um pouco adiante.',
  doa: { circulo_natureza: 'a natureza das raízes.', circulo_transposicao: 'o salto da semente de um inimigo a outro.' },
  papel: 'controle',
  principal: naMira(2, '2d6', [E.enraizado(1500)]),
  etapas: [{ nome: 'raízes adiante', apos: 700, ...naMira(3, '2d6', [E.enraizado(1000)]) }, { nome: 'último broto', apos: 1100, ...naMira(2, '2d6', []) }],
});

ult(C, [ES, N], {
  id: 'mar_de_mercurio', nome: 'Mar de Mercúrio', plano: 'chao', onde: 'mira', glifo: 'muralha_viva', cor: '#c8d4e8', img: 'o Mar',
  texto: 'O círculo vira o chão em mercúrio líquido: os inimigos ficam molhados e lentos, e uma onda prateada os empurra para fora.',
  narrativa: 'A Natureza do chão também se troca. Por um instante, a sala inteira é um espelho que se pode afogar.',
  visual: 'O círculo derrete o chão em prata líquida que reflete o teto; os inimigos afundam até os tornozelos e uma onda se ergue do centro e quebra para fora.',
  doa: { circulo_espelho: 'o mercúrio: o chão que vira espelho líquido.', circulo_natureza: 'a natureza do chão trocada para água.' },
  papel: 'controle',
  principal: naMira(3, '2d6', [molhado(4000), E.resfriado(35, 3000)]),
  etapas: [{ nome: 'onda', apos: 900, ...naMira(3, '2d6', [E.empurrao(1)]) }],
});
