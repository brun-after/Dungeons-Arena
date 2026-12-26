// As 21 ultimates do Arqueiro (marco 59, D-214; as seis da Flecha herdeira em 26/12/2026, D-251, no fim do arquivo).
// Skills: Tiro carregado (flecha_perfurante), Flecha herdeira, Chuva de flechas,
// Saraivada (tiro_em_leque), Olho da tempestade (olho_de_aguia), Tiro de supressão (flecha_explosiva), Flecha
// marcadora (marca_do_cacador).
import { ult, naMira, emVolta, linha, cone, contato, si, E } from './base.mjs';

const C = 'arqueiro';

ult(C, ['flecha_perfurante', 'chuva_de_flechas'], {
  id: 'flecha_estelar', nome: 'Flecha Estelar', plano: 'vertical', onde: 'frente', glifo: 'cometa', cor: '#f7dc6f', img: 'a Flecha Estelar',
  texto: 'Você atira uma flecha só para o alto, através de um círculo de pé; lá em cima ela se parte e volta como uma chuva sobre a mira.',
  narrativa: 'Uma flecha retesada um instante a mais sobe o bastante para virar céu.',
  visual: 'O círculo vertical se acende à frente, inclinado para cima; a flecha passa por ele riscando luz, some no alto e desce em dezenas de traços sobre a área.',
  doa: { flecha_perfurante: 'a flecha: o tiro carregado que sobe.', chuva_de_flechas: 'a volta: a chuva sobre a área.' },
  principal: naMira(2, '2d6', [], { alcance: 9 }),
  etapas: [{ nome: 'chuva', apos: 500, ...naMira(2, '3d6', [E.resfriado(30, 2000)], { alcance: 9 }) }, { nome: 'última chuva', apos: 950, ...naMira(3, '2d6', [], { alcance: 9 }) }],
});

ult(C, ['flecha_perfurante', 'tiro_em_leque'], {
  id: 'leque_de_relampagos', nome: 'Leque de Relâmpagos', plano: 'vertical', onde: 'frente', glifo: 'aniquilacao', cor: '#f9e79f', img: 'o Leque',
  texto: 'Uma flecha carregada atravessa o círculo de pé e se abre em sete relâmpagos em leque, que furam tudo o que encontram.',
  narrativa: 'A Saraivada abre os dedos; o Tiro carregado dá força a cada um.',
  visual: 'O círculo vertical gira à frente do Arqueiro; a flecha entra nele e sai do outro lado multiplicada em feixes de raio que se abrem em leque.',
  doa: { tiro_em_leque: 'a forma: o leque de sete traços.', flecha_perfurante: 'a força: cada traço atravessa os inimigos.' },
  principal: cone(5, '3d6', [E.exposto(10, 3000)], { alcance: 5 }),
  etapas: [{ nome: 'faíscas', apos: 600, ...cone(5, '2d6', [E.resfriado(25, 2000)], { alcance: 5 }) }],
});

ult(C, ['flecha_perfurante', 'olho_de_aguia'], {
  id: 'olho_do_ceu', nome: 'Olho do Céu', plano: 'vertical', onde: 'frente', glifo: 'inabalavel', cor: '#f4d03f', img: 'o Olho',
  texto: 'Um olho de runas se abre de pé à sua frente e o tempo fica lento; a flecha sai dele em linha reta, perfeita, e acerta crítica tudo o que atravessa.',
  narrativa: 'O mundo para para quem olha direito. Para essa flecha, ele não volta a andar.',
  visual: 'Um círculo vertical em forma de olho dourado se abre diante do Arqueiro; tudo escurece um pouco, a mira trava e a flecha sai num risco branco que atravessa a sala.',
  doa: { olho_de_aguia: 'a calma: o olho, o tempo lento e o crítico.', flecha_perfurante: 'a flecha: o tiro que atravessa.' },
  principal: linha(10, '5d6', [E.exposto(15, 4000)]),
  etapas: [{ nome: 'foco', apos: 0, emSi: true, papel: 'defesa', ...si([E.critico(3000), E.recarga(30, 5000)]) }, { nome: 'eco do tiro', apos: 800, ...linha(10, '1d6', []) }],
  conjuracaoMs: 1200,
});

ult(C, ['flecha_perfurante', 'flecha_explosiva'], {
  id: 'tiro_de_contencao', nome: 'Tiro de Contenção', plano: 'vertical', onde: 'frente', glifo: 'carcere', cor: '#f0b27a', img: 'o Tiro',
  texto: 'A flecha atravessa o círculo de pé e prende cada inimigo da linha no lugar; no fim, ela estoura e cala quem estiver perto.',
  narrativa: 'Uma flecha que não quer matar, mas que atravessa todos para ter certeza de que ninguém vai a lugar nenhum.',
  visual: 'O círculo vertical se abre e a flecha passa deixando estacas de luz cravadas em cada inimigo; no fim, um estouro de pavio com fumaça.',
  doa: { flecha_explosiva: 'a contenção: o estouro que cala e atrasa.', flecha_perfurante: 'o alcance: a linha que prende todos.' },
  papel: 'controle',
  principal: linha(9, '3d6', [E.enraizado(1500)]),
  etapas: [{ nome: 'estouro', apos: 600, ...naMira(2, '2d6', [E.silenciar(1500), E.resfriado(35, 2500)], { alcance: 9 }) }],
});

ult(C, ['flecha_perfurante', 'marca_do_cacador'], {
  id: 'predador', nome: 'Predador', plano: 'vertical', onde: 'mira', glifo: 'execucao_presa', cor: '#d4ac0d', img: 'o Predador',
  texto: 'Um círculo de mira se abre de pé sobre a presa e a marca; você solta três tiros carregados, e cada um a encontra pelo caminho da marca.',
  narrativa: 'A primeira flecha escolhe a presa. As outras três já sabem onde ela vai estar.',
  visual: 'Uma mira de runas trava, de pé, sobre o alvo; três flechas grossas saem uma atrás da outra e entram no centro da mira, que encolhe a cada acerto.',
  doa: { marca_do_cacador: 'a presa: a marca que guia os tiros.', flecha_perfurante: 'os tiros: três disparos carregados.' },
  principal: contato(9, '2d6', [E.marca(25, 6000)]),
  etapas: [{ nome: 'primeiro tiro', apos: 300, ...contato(9, '2d6', []) }, { nome: 'segundo tiro', apos: 600, ...contato(9, '2d6', []) }, { nome: 'terceiro tiro', apos: 900, ...contato(9, '3d6', [E.exposto(15, 4000)]) }],
});

ult(C, ['chuva_de_flechas', 'tiro_em_leque'], {
  id: 'tempestade_de_aco', nome: 'Tempestade de Aço', plano: 'chao', onde: 'alto', glifo: 'tempestade_de_passos', cor: '#d5dbdb', img: 'a Tempestade',
  texto: 'Um círculo se abre no céu e as flechas não caem de uma vez: varrem a área em leques, de um lado ao outro, três vezes.',
  narrativa: 'A Chuva cai onde o Arqueiro quer. A Saraivada decide de que lado.',
  visual: 'O círculo deitado gira no alto e as flechas descem em cortinas inclinadas, uma da esquerda, outra da direita e a última por cima de tudo.',
  doa: { chuva_de_flechas: 'o céu: as flechas que caem do alto.', tiro_em_leque: 'o desenho: as cortinas em leque.' },
  principal: naMira(3, '2d6', [], { alcance: 8 }),
  etapas: [{ nome: 'segunda cortina', apos: 450, ...naMira(3, '2d6', [], { alcance: 8 }) }, { nome: 'terceira cortina', apos: 900, ...naMira(3, '2d6', [E.resfriado(30, 2000)], { alcance: 8 }) }],
});

ult(C, ['chuva_de_flechas', 'olho_de_aguia'], {
  id: 'firmamento_vigilante', nome: 'Firmamento Vigilante', plano: 'chao', onde: 'alto', glifo: 'inabalavel', cor: '#f7dc6f', img: 'o Firmamento',
  texto: 'Um olho se abre no céu sobre a mira; enquanto ele olha, as flechas caem certeiras, sempre críticas, em três chuvas.',
  narrativa: 'Com o Olho da tempestade no alto, nenhuma flecha da chuva cai à toa.',
  visual: 'Um círculo em forma de olho se abre no céu e uma luz dourada desce como um cone; as flechas que caem dentro dele brilham e estalam.',
  doa: { olho_de_aguia: 'a vista: o olho no céu e o crítico.', chuva_de_flechas: 'a chuva: as três quedas.' },
  principal: naMira(2, '2d6', [E.exposto(10, 4000)], { alcance: 8 }),
  etapas: [{ nome: 'foco', apos: 0, emSi: true, papel: 'defesa', ...si([E.critico(2500)]) }, { nome: 'segunda chuva', apos: 450, ...naMira(2, '2d6', [], { alcance: 8 }) }, { nome: 'terceira chuva', apos: 900, ...naMira(2, '3d6', [], { alcance: 8 }) }],
});

ult(C, ['chuva_de_flechas', 'flecha_explosiva'], {
  id: 'ceu_calado', nome: 'Céu Calado', plano: 'chao', onde: 'alto', glifo: 'carcere', cor: '#f0b27a', img: 'o Céu Calado',
  texto: 'O círculo no céu solta flechas de pavio aceso; elas estouram em fumaça pela área, calando e atrasando todos.',
  narrativa: 'Uma chuva que não quer ferir: quer silêncio.',
  visual: 'Do círculo no alto caem flechas com pavios faiscando; ao tocar o chão estouram em nuvens de fumaça clara que cobrem a área.',
  doa: { flecha_explosiva: 'o pavio: o estouro que cala.', chuva_de_flechas: 'o alcance: a área inteira.' },
  papel: 'controle',
  principal: naMira(3, '2d6', [E.silenciar(1800), E.resfriado(35, 3000)], { alcance: 8 }),
  etapas: [{ nome: 'fumaça', apos: 600, ...naMira(3, '2d6', [E.resfriado(35, 2500)], { alcance: 8 }) }, { nome: 'últimos pavios', apos: 1000, ...naMira(2, '1d6', [E.silenciar(1000)], { alcance: 8 }) }],
});

ult(C, ['chuva_de_flechas', 'marca_do_cacador'], {
  id: 'ceu_cacador', nome: 'Céu Caçador', plano: 'chao', onde: 'alto', glifo: 'matilha', cor: '#d4ac0d', img: 'o Céu Caçador',
  texto: 'O círculo no céu marca todos os inimigos da área; depois a chuva cai sobre os marcados, mais forte a cada queda.',
  narrativa: 'A chuva costuma cair sobre todos. Esta só cai sobre quem foi escolhido.',
  visual: 'Do círculo no alto descem miras de luz que travam sobre cada inimigo; então as flechas caem em feixes finos direto nelas.',
  doa: { marca_do_cacador: 'a escolha: as marcas sobre as presas.', chuva_de_flechas: 'a queda: as flechas que procuram as marcas.' },
  principal: naMira(3, '1d6', [E.marca(20, 6000)], { alcance: 8 }),
  etapas: [{ nome: 'primeira queda', apos: 450, ...naMira(3, '2d6', [], { alcance: 8 }) }, { nome: 'segunda queda', apos: 900, ...naMira(3, '3d6', [E.exposto(10, 3000)], { alcance: 8 }) }],
});

ult(C, ['tiro_em_leque', 'olho_de_aguia'], {
  id: 'mil_olhos', nome: 'Mil Olhos', plano: 'vertical', onde: 'conjurador', glifo: 'legiao', cor: '#f9e79f', img: 'os Mil Olhos',
  texto: 'Um halo cheio de olhos se abre de pé nas suas costas; você solta três leques seguidos, todos críticos, cada um mais rápido.',
  narrativa: 'Quem olha por mil olhos não precisa escolher para onde atirar.',
  visual: 'Um círculo vertical se ergue atrás do Arqueiro, cheio de pequenos olhos dourados que se abrem; três leques de flechas saem em sequência, com rastros de luz.',
  doa: { olho_de_aguia: 'a vista: o halo e o crítico.', tiro_em_leque: 'os tiros: os três leques.' },
  principal: cone(4, '2d6', []),
  etapas: [{ nome: 'foco', apos: 0, emSi: true, papel: 'defesa', ...si([E.critico(2500), E.recarga(30, 5000)]) }, { nome: 'segundo leque', apos: 400, ...cone(4, '2d6', []) }, { nome: 'terceiro leque', apos: 750, ...cone(5, '2d6', [E.exposto(10, 3000)], { alcance: 5 }) }],
});

ult(C, ['tiro_em_leque', 'flecha_explosiva'], {
  id: 'barragem', nome: 'Barragem', plano: 'vertical', onde: 'frente', glifo: 'fortaleza', cor: '#f0b27a', img: 'a Barragem',
  texto: 'Um círculo de pé se abre à frente e despeja um leque de flechas explosivas; o cone vira uma parede de estouros que segura o avanço inimigo.',
  narrativa: 'Ninguém atravessa uma barragem. Quem tenta fica no meio dela.',
  visual: 'O círculo vertical solta um leque de flechas com pavio; elas cravam numa faixa à frente e estouram em sequência, da esquerda para a direita.',
  doa: { flecha_explosiva: 'a parede: os estouros que seguram.', tiro_em_leque: 'a largura: o leque que cobre a frente.' },
  papel: 'controle',
  principal: cone(4, '2d6', [E.resfriado(40, 3000)]),
  etapas: [{ nome: 'estouros', apos: 500, ...cone(4, '2d6', [E.empurrao(2), E.silenciar(1000)]) }, { nome: 'fumaça', apos: 950, ...cone(4, '1d6', [E.resfriado(30, 2000)]) }],
});

ult(C, ['tiro_em_leque', 'marca_do_cacador'], {
  id: 'matilha_de_flechas', nome: 'Matilha de Flechas', plano: 'vertical', onde: 'frente', glifo: 'matilha', cor: '#d4ac0d', img: 'a Matilha',
  texto: 'Um leque sai do círculo de pé e marca cada inimigo que toca; depois as flechas voltam do alto, cada uma atrás da sua presa.',
  narrativa: 'Na Matilha, cada flecha tem uma presa. E não larga.',
  visual: 'Um leque de flechas marca os inimigos com miras douradas; um instante depois, flechas em curva caem sobre cada mira, como cães sobre a caça.',
  doa: { marca_do_cacador: 'a presa: as marcas que as flechas perseguem.', tiro_em_leque: 'a matilha: o leque que espalha as marcas.' },
  principal: cone(4, '2d6', [E.marca(20, 6000)]),
  etapas: [{ nome: 'caçada', apos: 550, ...cone(4, '3d6', []) }, { nome: 'mordida', apos: 950, ...cone(4, '2d6', [E.exposto(10, 3000)]) }],
});

ult(C, ['olho_de_aguia', 'flecha_explosiva'], {
  id: 'zona_morta', nome: 'Zona Morta', plano: 'chao', onde: 'conjurador', glifo: 'santuario', cor: '#f4d03f', img: 'a Zona Morta',
  texto: 'Você abre um círculo em volta de si e o tempo fica lento lá dentro: os inimigos são calados e atrasados, e suas recargas andam mais rápido.',
  narrativa: 'Dentro da Zona Morta, só uma pessoa tem pressa.',
  visual: 'Um círculo largo se acende sob o Arqueiro com um olho no centro; o ar dentro dele fica pesado, com flechas explosivas estourando devagar na borda.',
  doa: { olho_de_aguia: 'o tempo: o olho que faz tudo andar devagar, menos você.', flecha_explosiva: 'a borda: os estouros que calam quem entra.' },
  papel: 'controle',
  principal: emVolta(3, '2d6', [E.silenciar(1500), E.resfriado(45, 3500)]),
  etapas: [{ nome: 'foco', apos: 0, emSi: true, papel: 'defesa', ...si([E.recarga(40, 5000), E.critico(2000)]) }, { nome: 'borda', apos: 800, emSi: true, ...emVolta(3, '2d6', [E.empurrao(1)]) }],
});

ult(C, ['olho_de_aguia', 'marca_do_cacador'], {
  id: 'sentenca_do_cacador', nome: 'Sentença do Caçador', plano: 'vertical', onde: 'mira', glifo: 'execucao_presa', cor: '#f4d03f', img: 'a Sentença',
  texto: 'Um olho de pé se abre sobre a presa e a marca; daí em diante seus tiros nela são certos: três flechas críticas, a última executando.',
  narrativa: 'Visto pelo Olho, marcado pela Flecha: a presa já está caçada antes de cair.',
  visual: 'O olho vertical se abre sobre o alvo e uma mira gira dentro dele; três flechas entram no olho, que pisca a cada uma, e fecha na última.',
  doa: { marca_do_cacador: 'a presa: a marca e a execução.', olho_de_aguia: 'a certeza: o olho que faz cada tiro crítico.' },
  principal: contato(9, '2d6', [E.marca(25, 6000), E.exposto(15, 4000)]),
  etapas: [{ nome: 'foco', apos: 0, emSi: true, papel: 'defesa', ...si([E.critico(2500)]) }, { nome: 'segundo tiro', apos: 400, ...contato(9, '2d6', []) }, { nome: 'tiro final', apos: 850, ...contato(9, '3d6', [E.executar(20)]) }],
});

ult(C, ['flecha_explosiva', 'marca_do_cacador'], {
  id: 'cerco', nome: 'Cerco', plano: 'chao', onde: 'mira', glifo: 'carcere', cor: '#f0b27a', img: 'o Cerco',
  texto: 'O círculo se fecha em volta da mira marcando todos dentro; flechas explosivas cravam na borda e estouram para dentro, apertando o cerco.',
  narrativa: 'O caçador cerca a presa antes de atirar. Aqui o cerco é que atira.',
  visual: 'Runas formam um anel em volta da mira; flechas com pavio cravam em volta, uma a uma, e estouram para o centro, empurrando todos para dentro.',
  doa: { marca_do_cacador: 'a caça: as marcas dentro do cerco.', flecha_explosiva: 'a cerca: os estouros que apertam.' },
  papel: 'controle',
  principal: naMira(3, '1d6', [E.marca(20, 6000), E.resfriado(35, 3000)], { alcance: 8 }),
  etapas: [{ nome: 'cerca', apos: 450, ...naMira(3, '2d6', [E.puxao(1), E.silenciar(1000)], { alcance: 8 }) }, { nome: 'aperto', apos: 950, ...naMira(1, '3d6', [E.enraizado(1200)], { alcance: 8 }) }],
});

// 26/12/2026 (D-251): as ultimates da Flecha herdeira, a que atravessa a fileira e entrega a todos o mesmo elemento.
ult(C, ['flecha_perfurante', 'flecha_herdeira'], {
  id: 'ultima_vontade', nome: 'Última Vontade', plano: 'vertical', onde: 'frente', glifo: 'cometa', cor: '#f7dc6f', img: 'a Última Vontade',
  texto: 'A flecha cruza a fileira inteira, bate no fim do caminho e volta por ele, mais pesada do que foi.',
  narrativa: 'Na ida, a flecha recolhe um nome de cada um. Na volta, ela lê o testamento.',
  visual: 'A flecha sai do círculo de pé riscando o chão; no fim da linha ela para no ar, gira a ponta e volta num feixe largo até a mão do Arqueiro.',
  doa: { flecha_herdeira: 'o caminho: a linha que passa por todos.', flecha_perfurante: 'o peso: a volta carregada.' },
  principal: linha(9, '2d6', [E.exposto(15, 4000)]),
  etapas: [{ nome: 'volta', apos: 700, ...linha(9, '4d6', [E.resfriado(30, 2000)]) }],
});

ult(C, ['flecha_herdeira', 'chuva_de_flechas'], {
  id: 'diluvio_herdado', nome: 'Dilúvio Herdado', plano: 'chao', onde: 'alto', glifo: 'tempestade_de_passos', cor: '#d5dbdb', img: 'o Dilúvio',
  texto: 'A flecha abre um risco no chão até a mira, e o céu despeja por ele: primeiro na linha, depois na área inteira, duas vezes.',
  narrativa: 'A chuva precisava de um leito. A herdeira cavou um.',
  visual: 'Um traço de luz corre pelo chão até a mira; as flechas caem em fila por cima dele, como uma cortina andando, e se abrem numa chuva larga no fim.',
  doa: { flecha_herdeira: 'o leito: a linha por onde a chuva anda.', chuva_de_flechas: 'a água: as quedas sobre a área.' },
  principal: linha(8, '2d6', [E.resfriado(30, 2500)]),
  etapas: [{ nome: 'cheia', apos: 550, ...naMira(3, '2d6', [], { alcance: 8 }) }, { nome: 'transbordo', apos: 1000, ...naMira(3, '2d6', [E.exposto(10, 3000)], { alcance: 8 }) }],
});

ult(C, ['flecha_herdeira', 'tiro_em_leque'], {
  id: 'arvore_genealogica', nome: 'Árvore Genealógica', plano: 'vertical', onde: 'frente', glifo: 'legiao', cor: '#f9e79f', img: 'a Árvore',
  texto: 'Uma flecha vira tronco, o tronco vira galhos e os galhos viram folhas: cada leva sai mais aberta do que a anterior.',
  narrativa: 'Toda flecha desta família tem duas filhas. Conte as gerações.',
  visual: 'A primeira flecha risca um tronco de luz à frente; dele saem dois leques, um dentro do outro, até a copa cobrir tudo.',
  doa: { flecha_herdeira: 'o tronco: a linha de onde tudo sai.', tiro_em_leque: 'os galhos: os leques que se abrem.' },
  principal: linha(6, '2d6', [E.exposto(10, 3000)]),
  etapas: [{ nome: 'galhos', apos: 450, ...cone(4, '2d6', []) }, { nome: 'copa', apos: 900, ...cone(5, '2d6', [E.resfriado(25, 2000)], { alcance: 5 }) }],
});

ult(C, ['flecha_herdeira', 'olho_de_aguia'], {
  id: 'olhar_ancestral', nome: 'Olhar Ancestral', plano: 'vertical', onde: 'conjurador', glifo: 'inabalavel', cor: '#f4d03f', img: 'o Olhar',
  texto: 'A flecha planta olhos pelo caminho. Eles se abrem juntos e soltam a tempestade em duas ondas sobre a faixa inteira.',
  narrativa: 'Quem olha por você já olhou por muita gente.',
  visual: 'Um halo com um olho se ergue atrás do Arqueiro; ao longo da linha da flecha abrem-se olhos menores, que piscam em sequência e soltam anéis.',
  doa: { flecha_herdeira: 'a faixa: a linha onde os olhos se abrem.', olho_de_aguia: 'a tempestade: as ondas e o crítico.' },
  principal: linha(8, '2d6', [E.exposto(10, 4000)], { largura: 1 }),
  etapas: [{ nome: 'foco', apos: 0, emSi: true, papel: 'defesa', ...si([E.critico(2500), E.recarga(30, 5000)]) }, { nome: 'primeira onda', apos: 500, ...linha(8, '2d6', [E.resfriado(30, 2000)], { largura: 1 }) }, { nome: 'segunda onda', apos: 1000, ...linha(8, '2d6', [], { largura: 1 }) }],
});

ult(C, ['flecha_herdeira', 'flecha_explosiva'], {
  id: 'estopim', nome: 'Estopim', plano: 'vertical', onde: 'frente', glifo: 'aniquilacao', cor: '#f0b27a', img: 'o Estopim',
  texto: 'A flecha deixa um pavio aceso no chão. O fogo corre por ele, cala quem estiver em cima e chega à carga cravada no fim.',
  narrativa: 'O caminho inteiro era o pavio.',
  visual: 'A flecha crava no fim da linha e uma faísca corre de volta pelo risco no chão; ela gira, retorna depressa e tudo estoura na ponta.',
  doa: { flecha_herdeira: 'o pavio: a linha no chão.', flecha_explosiva: 'a carga: o estouro que cala e empurra.' },
  papel: 'controle',
  principal: linha(8, '1d6', [E.resfriado(35, 3000)]),
  etapas: [{ nome: 'faísca', apos: 500, ...linha(8, '2d6', [E.silenciar(1500)]) }, { nome: 'carga', apos: 1000, ...naMira(2, '3d6', [E.empurrao(2)], { alcance: 8 }) }],
});

ult(C, ['flecha_herdeira', 'marca_do_cacador'], {
  id: 'corrente_de_familia', nome: 'Corrente de Família', plano: 'vertical', onde: 'frente', glifo: 'matilha', cor: '#d4ac0d', img: 'a Corrente',
  texto: 'A flecha costura todos numa corrente só. Um puxão os prende no lugar, e o golpe seguinte dói em cada elo.',
  narrativa: 'Família é isto: mexeu com um, a corrente inteira sente.',
  visual: 'A flecha atravessa a fileira levando um elo de luz; a corrente estica, trava cada inimigo com uma mira dourada e se fecha com um tranco.',
  doa: { marca_do_cacador: 'os elos: as marcas que prendem.', flecha_herdeira: 'a costura: a linha que junta todos.' },
  papel: 'controle',
  principal: linha(9, '2d6', [E.marca(20, 6000)]),
  etapas: [{ nome: 'tranco', apos: 500, ...linha(9, '2d6', [E.enraizado(1200)]) }, { nome: 'último elo', apos: 1000, ...linha(9, '2d6', [E.exposto(15, 3000)]) }],
});
