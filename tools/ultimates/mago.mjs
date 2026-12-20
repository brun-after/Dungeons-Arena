// As duas runas do par também invocam seus encantamentos (combat/mago.ts).
import { ult, naMira, emVolta, linha, cone, aliados, si, E } from './base.mjs';

const C = 'mago';

ult(C, ['forja_de_auras', 'lanca_errante'], {
  id: 'lanca_do_firmamento', nome: 'Guarda do Firmamento', plano: 'vertical', onde: 'frente', glifo: 'cometa', cor: '#7fd0ff', img: 'a Guarda do Firmamento',
  texto: 'Abra um portal que dispara uma descarga em linha e espalha fagulhas. Um golem guarda a mira enquanto a lança caça os inimigos.',
  narrativa: 'A lança atravessa o portal primeiro. O guardião chega a tempo de fechar a passagem.',
  visual: 'Um portal rúnico de pé gira à frente do Mago e se enche de luz. A descarga sai dele como uma lança comprida, e na ponta estoura em fagulhas que voam atrás dos inimigos.',
  doa: { forja_de_auras: 'um golem que pulsa na mira.', lanca_errante: 'uma lança que parte imediatamente em busca de inimigos.' },
  principal: linha(9, '4d6', [E.exposto(10, 3000)], { largura: 1 }),
  etapas: [{ nome: 'fagulhas', apos: 650, ...naMira(2, '2d6', [], { alcance: 9 }) }, { nome: 'eco do portal', apos: 1050, ...linha(9, '1d6', [], { largura: 0 }) }],
});

ult(C, ['forja_de_auras', 'olho_do_ciclone'], {
  id: 'sentenca_runica', nome: 'Bastião da Tormenta', plano: 'chao', onde: 'mira', glifo: 'execucao_presa', cor: '#9fc8ff', img: 'o Bastião da Tormenta',
  texto: 'Prenda os inimigos no círculo e crave uma estaca no centro. O golem ataca quem ficou preso e o tornado persegue quem tiver menos vida.',
  narrativa: 'O golem finca os pés na última runa. Ali começa a tormenta.',
  visual: 'As runas se desenham no chão em volta dos inimigos, uma a uma. Correntes de luz os seguram, e uma estaca de energia desce vertical no centro, rachando o círculo em raios.',
  doa: { forja_de_auras: 'um golem que pulsa na mira.', olho_do_ciclone: 'um tornado que caça o inimigo com menos vida.' },
  papel: 'controle',
  principal: naMira(2, '2d6', [E.enraizado(1800), E.resfriado(40, 3000)]),
  etapas: [{ nome: 'estaca', apos: 800, ...naMira(1, '4d6', [E.exposto(15, 3000)]) }, { nome: 'raios do círculo', apos: 1100, ...naMira(2, '1d6', [E.resfriado(30, 2000)]) }],
});

ult(C, ['forja_de_auras', 'prisma_de_eco'], {
  id: 'coroa_de_descargas', nome: 'Coroa dos Guardiões', plano: 'vertical', onde: 'conjurador', glifo: 'aniquilacao', cor: '#ffb070', img: 'a Coroa dos Guardiões',
  texto: 'Um halo protege você e dispara três vezes em leque. O golem guarda a mira e o prisma transforma suas próximas magias em ondas e escudo.',
  narrativa: 'De cada face da coroa parte um clarão. Ao terceiro, o guardião abre os olhos.',
  visual: 'Um anel de runas de pé se abre atrás do Mago como uma coroa. O corpo dele brilha na cor da runa e três feixes largos varrem o cone à frente, em leque.',
  doa: { forja_de_auras: 'um golem que pulsa na mira.', prisma_de_eco: 'um prisma que converte magias em ondas e escudo.' },
  principal: cone(4, '2d6', []),
  etapas: [{ nome: 'segunda descarga', apos: 400, ...cone(4, '2d6', []) }, { nome: 'terceira descarga', apos: 800, ...cone(4, '2d6', [E.exposto(10, 3000)]) }, { nome: 'halo', apos: 100, emSi: true, papel: 'defesa', ...si([E.escudo(16, 5000), E.bonus(15, 5000)]) }],
});

ult(C, ['forja_de_auras', 'moncao_arcana'], {
  id: 'juizo_celeste', nome: 'Dilúvio de Basalto', plano: 'chao', onde: 'alto', glifo: 'cometa', cor: '#c4a0ff', img: 'o Dilúvio de Basalto',
  texto: 'Uma coluna de luz atordoa os inimigos e se espalha em ondas. Um golem pulsa sob a chuva. Mude o elemento da chuva com acertos de magias comuns.',
  narrativa: 'Quando a primeira gota bate na rocha, a montanha se levanta.',
  visual: 'O círculo gira deitado no alto, acima dos inimigos, juntando nuvem e runas. Uma coluna de luz desce reta e, no chão, abre anéis que correm para fora.',
  doa: { forja_de_auras: 'um golem que pulsa na mira.', moncao_arcana: 'uma chuva que imbui tornados e muda de elemento a cada combo.' },
  principal: naMira(2, '4d6', [E.atordoar(500)]),
  etapas: [{ nome: 'ondas', apos: 600, ...naMira(3, '2d6', [E.resfriado(30, 2000)]) }],
});

ult(C, ['forja_de_auras', 'elo_dos_astros'], {
  id: 'nucleo_perfurado', nome: 'Sentinela Astral', plano: 'vertical', onde: 'frente', glifo: 'aniquilacao', cor: '#ff9a5a', img: 'a Sentinela Astral',
  texto: 'Uma descarga arrasta um orbe explosivo em linha. O golem guarda a mira. Alterne alvos e elementos para fazer a estrela saltar e explodir.',
  narrativa: 'O sentinela vigia a estrela. A cada salto dela, outra constelação se acende.',
  visual: 'Entre as runas do portal nasce uma esfera trêmula. A descarga a fura e a arrasta pela linha, e no fim ela incha e explode em estilhaços.',
  doa: { forja_de_auras: 'um golem que pulsa na mira.', elo_dos_astros: 'uma estrela que salta quando você alterna o alvo e o elemento.' },
  principal: linha(8, '3d6', [E.empurrao(1)]),
  etapas: [{ nome: 'estouro', apos: 550, ...naMira(2, '3d6', [E.exposto(10, 3000)], { alcance: 8 }) }, { nome: 'estilhaços', apos: 950, ...naMira(3, '1d6', [], { alcance: 8 }) }],
});

ult(C, ['lanca_errante', 'olho_do_ciclone'], {
  id: 'constelacao_cativa', nome: 'Agulha do Furacão', plano: 'chao', onde: 'mira', glifo: 'carcere', cor: '#b0e0ff', img: 'a Agulha do Furacão',
  texto: 'Prenda os inimigos sob três chuvas de mísseis. Uma lança atravessa o grupo enquanto o tornado persegue o inimigo com menos vida.',
  narrativa: 'No centro do furacão, uma ponta de metal encontra o caminho entre as estrelas.',
  visual: 'Runas no chão em volta dos inimigos e, sobre elas, pontos de luz que giram como uma constelação. De cada ponto parte um míssil fino, três vezes.',
  doa: { lanca_errante: 'uma lança que parte imediatamente em busca de inimigos.', olho_do_ciclone: 'um tornado que caça o inimigo com menos vida.' },
  papel: 'controle',
  principal: naMira(2, '1d6', [E.preso(2000), E.resfriado(35, 3000)]),
  etapas: [{ nome: 'primeira chuva', apos: 400, ...naMira(2, '2d6', []) }, { nome: 'segunda chuva', apos: 750, ...naMira(2, '2d6', []) }, { nome: 'terceira chuva', apos: 1100, ...naMira(2, '2d6', [E.exposto(10, 3000)]) }],
});

ult(C, ['lanca_errante', 'prisma_de_eco'], {
  id: 'corpo_de_estrelas', nome: 'Estilhaços de Luz', plano: 'vertical', onde: 'conjurador', glifo: 'legiao', cor: '#ffd27a', img: 'a luz do prisma',
  texto: 'Um halo protege você e dispara três ondas de mísseis. A lança parte na hora e o prisma transforma as próximas magias em ondas e escudo.',
  narrativa: 'O prisma se parte em mil faíscas. Uma delas guarda a forma da lança.',
  visual: 'O halo se ergue nas costas do Mago e o corpo dele vira um núcleo de estrelas. De cada estrela parte um míssil em curva até um inimigo diferente, em três ondas.',
  doa: { lanca_errante: 'uma lança que parte imediatamente em busca de inimigos.', prisma_de_eco: 'um prisma que converte magias em ondas e escudo.' },
  principal: emVolta(4, '2d6', []),
  etapas: [{ nome: 'segunda onda', apos: 450, emSi: true, ...emVolta(4, '2d6', []) }, { nome: 'terceira onda', apos: 900, emSi: true, ...emVolta(4, '2d6', [E.exposto(10, 3000)]) }, { nome: 'halo', apos: 100, emSi: true, papel: 'defesa', ...si([E.escudo(12, 4000)]) }],
});

ult(C, ['lanca_errante', 'moncao_arcana'], {
  id: 'chuva_de_cometas', nome: 'Chuva de Relâmpagos', plano: 'chao', onde: 'alto', glifo: 'cometa', cor: '#ff8a4a', img: 'a Chuva de Relâmpagos',
  texto: 'Cometas caem em três ondas e a lança salta entre os inimigos. A chuva continua na área e muda de elemento com acertos de magias comuns.',
  narrativa: 'A lança risca o céu e a tempestade corre pelo sulco que ela abriu.',
  visual: 'O círculo deitado gira no céu. Dele caem cometas pequenos, inclinados, com cauda de fogo, que racham o chão em pontos sorteados da área.',
  doa: { lanca_errante: 'uma lança que parte imediatamente em busca de inimigos.', moncao_arcana: 'uma chuva que imbui tornados e muda de elemento a cada combo.' },
  principal: naMira(3, '2d6', []),
  etapas: [{ nome: 'segunda onda', apos: 450, ...naMira(3, '2d6', []) }, { nome: 'terceira onda', apos: 900, ...naMira(3, '2d6', [E.atordoar(400)]) }],
});

ult(C, ['lanca_errante', 'elo_dos_astros'], {
  id: 'orbita_instavel', nome: 'Órbita Perfurante', plano: 'chao', onde: 'mira', glifo: 'aniquilacao', cor: '#e07aff', img: 'a Órbita Perfurante',
  texto: 'Três orbes puxam os inimigos e explodem. A lança atravessa o grupo. Alterne alvos e elementos para saltar com a estrela.',
  narrativa: 'A estrela desenha o caminho. A lança passa pelos mesmos anéis de luz.',
  visual: 'Três esferas trêmulas giram sobre o círculo. Mísseis riscam do Mago até elas, que incham, estouram em sequência e deixam o centro implodir.',
  doa: { lanca_errante: 'uma lança que parte imediatamente em busca de inimigos.', elo_dos_astros: 'uma estrela que salta quando você alterna o alvo e o elemento.' },
  principal: naMira(2, '1d6', [E.puxao(1)]),
  etapas: [{ nome: 'primeiro estouro', apos: 400, ...naMira(1, '2d6', []) }, { nome: 'segundo estouro', apos: 700, ...naMira(2, '2d6', []) }, { nome: 'implosão', apos: 1100, ...naMira(2, '3d6', [E.puxao(1), E.exposto(10, 3000)]) }],
});

ult(C, ['olho_do_ciclone', 'prisma_de_eco'], {
  id: 'dominio_elemental', nome: 'Coração do Ciclone', plano: 'chao', onde: 'conjurador', glifo: 'santuario', cor: '#8ff0d0', img: 'o Coração do Ciclone',
  texto: 'Prenda os inimigos e proteja os aliados no círculo. O tornado caça o inimigo com menos vida. Converta suas próximas magias em ondas e escudo.',
  narrativa: 'Quem se abriga junto ao prisma pode ouvir o vento por dentro.',
  visual: 'Um círculo grande se desenha sob o Mago e o chão dentro dele vira a matéria da runa. Ondas lentas saem do centro, prendendo os inimigos e cobrindo os aliados.',
  doa: { olho_do_ciclone: 'um tornado que caça o inimigo com menos vida.', prisma_de_eco: 'um prisma que converte magias em ondas e escudo.' },
  papel: 'controle',
  principal: emVolta(3, '2d6', [E.resfriado(45, 3500)]),
  etapas: [{ nome: 'guarda', apos: 200, emSi: true, papel: 'defesa', ...aliados(3, [E.escudo(14, 5000)]) }, { nome: 'fechar o domínio', apos: 900, emSi: true, ...emVolta(3, '1d6', [E.enraizado(1500)]) }, { nome: 'corpo do domínio', apos: 0, emSi: true, papel: 'defesa', ...si([E.imuneSi(800)]) }],
});

ult(C, ['olho_do_ciclone', 'moncao_arcana'], {
  id: 'selo_do_fim', nome: 'Tempestade Viva', plano: 'chao', onde: 'mira', glifo: 'carcere', cor: '#b48cff', img: 'a Tempestade Viva',
  texto: 'Imobilize os inimigos sob uma tempestade. O tornado absorve a chuva e persegue quem tem menos vida. Acerte magias comuns na área para mudar o elemento da chuva.',
  narrativa: 'A primeira gota dá cor ao vento. A segunda lhe ensina a caçar.',
  visual: 'Runas largas se desenham devagar no chão e se fecham como um selo. O céu escurece sobre ele e desaba num clarão que apaga o círculo.',
  doa: { olho_do_ciclone: 'um tornado que caça o inimigo com menos vida.', moncao_arcana: 'uma chuva que imbui tornados e muda de elemento a cada combo.' },
  principal: naMira(3, '1d6', [E.enraizado(2000)]),
  etapas: [{ nome: 'queda', apos: 900, ...naMira(2, '5d6', [E.atordoar(600)]) }],
});

ult(C, ['olho_do_ciclone', 'elo_dos_astros'], {
  id: 'prisao_de_esferas', nome: 'Constelação Voraz', plano: 'chao', onde: 'mira', glifo: 'carcere', cor: '#a8b8ff', img: 'a Constelação Voraz',
  texto: 'Um orbe reúne os inimigos e implode. O tornado persegue quem tem menos vida. Alterne alvos e elementos para fazer a estrela saltar e explodir.',
  narrativa: 'Uma a uma as estrelas se apagam. O vento leva a luz até a próxima presa.',
  visual: 'Uma esfera escura cresce no meio do círculo e as runas se arrastam para ela, trazendo os inimigos. No fim, ela afunda em si e estoura para fora.',
  doa: { olho_do_ciclone: 'um tornado que caça o inimigo com menos vida.', elo_dos_astros: 'uma estrela que salta quando você alterna o alvo e o elemento.' },
  papel: 'controle',
  principal: naMira(2, '1d6', [E.preso(1500)]),
  etapas: [{ nome: 'atração', apos: 450, ...naMira(3, '1d6', [E.puxao(2)]) }, { nome: 'implosão', apos: 950, ...naMira(1, '4d6', [E.atordoar(500)]) }],
});

ult(C, ['prisma_de_eco', 'moncao_arcana'], {
  id: 'ascensao', nome: 'Aurora de Vidro', plano: 'chao', onde: 'conjurador', glifo: 'inabalavel', cor: '#ffe08a', img: 'a Aurora de Vidro',
  texto: 'Três pulsos se alargam ao seu redor. Use magias comuns para mudar a chuva e alimentar o prisma, que libera ondas e recompõe seu escudo.',
  narrativa: 'Cada gota carrega um pedaço do prisma. A noite se desfaz em três ondas.',
  visual: 'O Mago se ergue um palmo acima do círculo, envolto no elemento. Nuvens fecham em volta e o céu cai em três anéis concêntricos.',
  doa: { prisma_de_eco: 'um prisma que converte magias em ondas e escudo.', moncao_arcana: 'uma chuva que imbui tornados e muda de elemento a cada combo.' },
  principal: emVolta(2, '2d6', []),
  etapas: [{ nome: 'segundo anel', apos: 450, emSi: true, ...emVolta(3, '2d6', []) }, { nome: 'terceiro anel', apos: 900, emSi: true, ...emVolta(4, '3d6', [E.atordoar(500)]) }, { nome: 'subida', apos: 0, emSi: true, papel: 'defesa', ...si([E.imuneSi(900), E.bonus(15, 4000)]) }],
});

ult(C, ['prisma_de_eco', 'elo_dos_astros'], {
  id: 'sol_interior', nome: 'Espelho das Estrelas', plano: 'vertical', onde: 'conjurador', glifo: 'aniquilacao', cor: '#ffb347', img: 'o Espelho das Estrelas',
  texto: 'Atraia os inimigos e exploda em luz. Suas magias alimentam o prisma. Alterne alvos e elementos para fazer a estrela saltar e explodir.',
  narrativa: 'Quando a estrela atravessa o espelho, o reflexo fica para guardar o Mago.',
  visual: 'O halo de pé gira atrás do Mago e o corpo dele incha de luz até virar uma esfera. Ela puxa tudo em volta e estoura em anel, e os restos de luz ficam orbitando o Mago.',
  doa: { prisma_de_eco: 'um prisma que converte magias em ondas e escudo.', elo_dos_astros: 'uma estrela que salta quando você alterna o alvo e o elemento.' },
  principal: emVolta(3, '1d6', [E.puxao(2)]),
  etapas: [{ nome: 'estouro', apos: 650, emSi: true, ...emVolta(3, '4d6', [E.empurrao(2)]) }, { nome: 'restos', apos: 700, emSi: true, papel: 'defesa', ...si([E.escudo(18, 5000)]) }],
});

ult(C, ['moncao_arcana', 'elo_dos_astros'], {
  id: 'singularidade', nome: 'Eclipse de Marés', plano: 'chao', onde: 'alto', glifo: 'aniquilacao', cor: '#9a6bff', img: 'o Eclipse de Marés',
  texto: 'Um orbe puxa os inimigos para o centro da chuva e explode. Alterne alvos e elementos para mudar a chuva e provocar explosões a cada salto da estrela.',
  narrativa: 'Sob o eclipse a maré sobe pelo céu. A última estrela cai com toda a água que trouxe.',
  visual: 'O círculo deitado no alto escurece e uma esfera desce dele devagar, curvando a luz em volta. Os inimigos deslizam para o centro, e a esfera estoura num clarão violeta.',
  doa: { moncao_arcana: 'uma chuva que imbui tornados e muda de elemento a cada combo.', elo_dos_astros: 'uma estrela que salta quando você alterna o alvo e o elemento.' },
  principal: naMira(3, '1d6', [E.puxao(2)]),
  etapas: [{ nome: 'gravidade', apos: 450, ...naMira(3, null, [E.puxao(1), E.resfriado(40, 2000)]) }, { nome: 'estouro', apos: 950, ...naMira(2, '5d6', [E.empurrao(2)]) }],
});
