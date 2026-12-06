// As 15 ultimates do Mago (marco 59, D-214). Skills: Descarga (lanca_de_gelo), Míssil arcano (raio_em_cadeia),
// Círculo rúnico (nova_glacial), Encarnar (afinidade_elemental), Cataclismo (sobrecarga_arcana), Orbe instável.
import { ult, naMira, emVolta, linha, cone, aliados, si, E } from './base.mjs';

const C = 'mago';

ult(C, ['lanca_de_gelo', 'raio_em_cadeia'], {
  id: 'lanca_do_firmamento', nome: 'Lança do Firmamento', plano: 'vertical', onde: 'frente', glifo: 'cometa', cor: '#7fd0ff', img: 'a Lança',
  texto: 'Um portal de pé se abre à sua frente e atira uma descarga que atravessa a sala; no fim da linha, ela se parte em fagulhas que caçam quem sobrou.',
  narrativa: 'O Mago não mira mais: abre uma porta no ar e deixa o céu passar por ela, inteiro, numa linha só.',
  visual: 'Um portal rúnico de pé gira à frente do Mago e se enche de luz; a descarga sai dele como uma lança comprida, e na ponta estoura em fagulhas que voam atrás dos inimigos.',
  doa: { lanca_de_gelo: 'quase tudo: a linha que atravessa a sala inteira.', raio_em_cadeia: 'pouco: as fagulhas que, no fim, procuram alvos sozinhas.' },
  principal: linha(9, '4d6', [E.exposto(10, 3000)], { largura: 1 }),
  etapas: [{ nome: 'fagulhas', apos: 650, ...naMira(2, '2d6', [], { alcance: 9 }) }, { nome: 'eco do portal', apos: 1050, ...linha(9, '1d6', [], { largura: 0 }) }],
});

ult(C, ['lanca_de_gelo', 'nova_glacial'], {
  id: 'sentenca_runica', nome: 'Sentença Rúnica', plano: 'chao', onde: 'mira', glifo: 'execucao_presa', cor: '#9fc8ff', img: 'a Sentença',
  texto: 'O círculo se escreve sob os inimigos e os prende; quando a última runa acende, uma estaca de descarga cai do alto no centro e corre pelas linhas do círculo.',
  narrativa: 'Dentro do círculo vale a lei do Mago. Esta lei tem uma pena só, e ela cai do céu.',
  visual: 'As runas se desenham no chão em volta dos inimigos, uma a uma; correntes de luz os seguram, e uma estaca de energia desce vertical no centro, rachando o círculo em raios.',
  doa: { nova_glacial: 'muito: o círculo que prende e esfria quem está dentro.', lanca_de_gelo: 'o golpe: a descarga, aqui de pé, caindo como estaca.' },
  papel: 'controle',
  principal: naMira(2, '2d6', [E.enraizado(1800), E.resfriado(40, 3000)]),
  etapas: [{ nome: 'estaca', apos: 800, ...naMira(1, '4d6', [E.exposto(15, 3000)]) }, { nome: 'raios do círculo', apos: 1100, ...naMira(2, '1d6', [E.resfriado(30, 2000)]) }],
});

ult(C, ['lanca_de_gelo', 'afinidade_elemental'], {
  id: 'coroa_de_descargas', nome: 'Coroa de Descargas', plano: 'vertical', onde: 'conjurador', glifo: 'aniquilacao', cor: '#ffb070', img: 'a Coroa',
  texto: 'Um halo de pé se acende nas suas costas e você vira o próprio elemento: três descargas varrem à sua frente, uma atrás da outra, e o halo ainda o protege.',
  narrativa: 'Encarnado, o Mago não precisa juntar a magia: ela já é o corpo dele. A descarga sai três vezes, sem respirar.',
  visual: 'Um anel de runas de pé se abre atrás do Mago como uma coroa; o corpo dele brilha na cor da runa e três feixes largos varrem o cone à frente, em leque.',
  doa: { afinidade_elemental: 'a forma: o corpo de elemento e o halo que o guarda.', lanca_de_gelo: 'os golpes: três descargas em leque.' },
  principal: cone(4, '2d6', []),
  etapas: [{ nome: 'segunda descarga', apos: 400, ...cone(4, '2d6', []) }, { nome: 'terceira descarga', apos: 800, ...cone(4, '2d6', [E.exposto(10, 3000)]) }, { nome: 'halo', apos: 100, emSi: true, papel: 'defesa', ...si([E.escudo(16, 5000), E.bonus(15, 5000)]) }],
});

ult(C, ['lanca_de_gelo', 'sobrecarga_arcana'], {
  id: 'juizo_celeste', nome: 'Juízo Celeste', plano: 'chao', onde: 'alto', glifo: 'cometa', cor: '#c4a0ff', img: 'o Juízo',
  texto: 'Um círculo se abre no céu sobre a mira e solta uma coluna de descarga que cai e se espalha pelo chão em ondas.',
  narrativa: 'O Cataclismo pede tempo; a Descarga, pressa. No Juízo, o céu demora a abrir, e quando abre não para mais.',
  visual: 'O círculo gira deitado no alto, acima dos inimigos, juntando nuvem e runas; uma coluna de luz desce reta e, no chão, abre anéis que correm para fora.',
  doa: { sobrecarga_arcana: 'quase tudo: o céu que abre e cai sobre a área.', lanca_de_gelo: 'a coluna: a descarga reta que desce do círculo.' },
  principal: naMira(2, '4d6', [E.atordoar(500)]),
  etapas: [{ nome: 'ondas', apos: 600, ...naMira(3, '2d6', [E.resfriado(30, 2000)]) }],
});

ult(C, ['lanca_de_gelo', 'orbe_instavel'], {
  id: 'nucleo_perfurado', nome: 'Núcleo Perfurado', plano: 'vertical', onde: 'frente', glifo: 'aniquilacao', cor: '#ff9a5a', img: 'o Núcleo',
  texto: 'Um portal de pé cria um orbe à sua frente; a descarga o atravessa e leva o orbe pela linha até o fim, onde ele estoura.',
  narrativa: 'Um orbe instável é perigoso perto. O Mago resolve isso furando o orbe e mandando-o para longe.',
  visual: 'Entre as runas do portal nasce uma esfera trêmula; a descarga a fura e a arrasta pela linha, e no fim ela incha e explode em estilhaços.',
  doa: { orbe_instavel: 'a explosão: a esfera que estoura no fim.', lanca_de_gelo: 'o caminho: a linha que leva a esfera.' },
  principal: linha(8, '3d6', [E.empurrao(1)]),
  etapas: [{ nome: 'estouro', apos: 550, ...naMira(2, '3d6', [E.exposto(10, 3000)], { alcance: 8 }) }, { nome: 'estilhaços', apos: 950, ...naMira(3, '1d6', [], { alcance: 8 }) }],
});

ult(C, ['raio_em_cadeia', 'nova_glacial'], {
  id: 'constelacao_cativa', nome: 'Constelação Cativa', plano: 'chao', onde: 'mira', glifo: 'carcere', cor: '#b0e0ff', img: 'a Constelação',
  texto: 'O círculo cai sobre os inimigos e os segura; acima dele, estrelas giram e soltam mísseis em quem está dentro, em três chuvas.',
  narrativa: 'O Mago escreve a lei do círculo e põe estrelas de guarda. Quem tenta sair leva o tiro.',
  visual: 'Runas no chão em volta dos inimigos e, sobre elas, pontos de luz que giram como uma constelação; de cada ponto parte um míssil fino, três vezes.',
  doa: { nova_glacial: 'o cárcere: o círculo que prende.', raio_em_cadeia: 'os tiros: os mísseis que as estrelas soltam.' },
  papel: 'controle',
  principal: naMira(2, '1d6', [E.preso(2000), E.resfriado(35, 3000)]),
  etapas: [{ nome: 'primeira chuva', apos: 400, ...naMira(2, '2d6', []) }, { nome: 'segunda chuva', apos: 750, ...naMira(2, '2d6', []) }, { nome: 'terceira chuva', apos: 1100, ...naMira(2, '2d6', [E.exposto(10, 3000)]) }],
});

ult(C, ['raio_em_cadeia', 'afinidade_elemental'], {
  id: 'corpo_de_estrelas', nome: 'Corpo de Estrelas', plano: 'vertical', onde: 'conjurador', glifo: 'legiao', cor: '#ffd27a', img: 'o Corpo de Estrelas',
  texto: 'Você se encarna em luz dentro de um halo de pé; dele saem mísseis para todos os inimigos em volta, em ondas, enquanto o halo o protege.',
  narrativa: 'Um míssil é uma faísca. Um Mago encarnado é uma fornalha delas.',
  visual: 'O halo se ergue nas costas do Mago e o corpo dele vira um núcleo de estrelas; de cada estrela parte um míssil em curva até um inimigo diferente, em três ondas.',
  doa: { afinidade_elemental: 'o corpo: o Mago virado núcleo de luz.', raio_em_cadeia: 'os mísseis, agora muitos, um por inimigo.' },
  principal: emVolta(4, '2d6', []),
  etapas: [{ nome: 'segunda onda', apos: 450, emSi: true, ...emVolta(4, '2d6', []) }, { nome: 'terceira onda', apos: 900, emSi: true, ...emVolta(4, '2d6', [E.exposto(10, 3000)]) }, { nome: 'halo', apos: 100, emSi: true, papel: 'defesa', ...si([E.escudo(12, 4000)]) }],
});

ult(C, ['raio_em_cadeia', 'sobrecarga_arcana'], {
  id: 'chuva_de_cometas', nome: 'Chuva de Cometas', plano: 'chao', onde: 'alto', glifo: 'cometa', cor: '#ff8a4a', img: 'a Chuva',
  texto: 'Um círculo se abre no céu e os mísseis, pesados como cometas, caem em ondas por toda a área.',
  narrativa: 'O míssil arcano, solto do alto de um Cataclismo, chega como pedra em brasa.',
  visual: 'O círculo deitado gira no céu; dele caem cometas pequenos, inclinados, com cauda de fogo, que racham o chão em pontos sorteados da área.',
  doa: { sobrecarga_arcana: 'a altura: o céu que se abre.', raio_em_cadeia: 'os projéteis: cada cometa é um míssil.' },
  principal: naMira(3, '2d6', []),
  etapas: [{ nome: 'segunda onda', apos: 450, ...naMira(3, '2d6', []) }, { nome: 'terceira onda', apos: 900, ...naMira(3, '2d6', [E.atordoar(400)]) }],
});

ult(C, ['raio_em_cadeia', 'orbe_instavel'], {
  id: 'orbita_instavel', nome: 'Órbita Instável', plano: 'chao', onde: 'mira', glifo: 'aniquilacao', cor: '#e07aff', img: 'a Órbita',
  texto: 'O círculo põe três orbes em órbita sobre a mira; os mísseis os alimentam até que eles estouram, um depois do outro, e por fim o centro.',
  narrativa: 'Orbes instáveis não ficam parados. O Mago os põe para girar, e espera.',
  visual: 'Três esferas trêmulas giram sobre o círculo; mísseis riscam do Mago até elas, que incham, estouram em sequência e deixam o centro implodir.',
  doa: { orbe_instavel: 'quase tudo: as esferas que estouram.', raio_em_cadeia: 'o pavio: os mísseis que alimentam as esferas.' },
  principal: naMira(2, '1d6', [E.puxao(1)]),
  etapas: [{ nome: 'primeiro estouro', apos: 400, ...naMira(1, '2d6', []) }, { nome: 'segundo estouro', apos: 700, ...naMira(2, '2d6', []) }, { nome: 'implosão', apos: 1100, ...naMira(2, '3d6', [E.puxao(1), E.exposto(10, 3000)]) }],
});

ult(C, ['nova_glacial', 'afinidade_elemental'], {
  id: 'dominio_elemental', nome: 'Domínio Elemental', plano: 'chao', onde: 'conjurador', glifo: 'santuario', cor: '#8ff0d0', img: 'o Domínio',
  texto: 'O círculo se abre sob você e vira o seu elemento: os inimigos dentro esfriam e travam, os aliados ganham escudo e você fica imune mais um pouco.',
  narrativa: 'Encarnado, o Mago não escreve a lei do círculo: ele é a lei.',
  visual: 'Um círculo grande se desenha sob o Mago e o chão dentro dele vira a matéria da runa; ondas lentas saem do centro, prendendo os inimigos e cobrindo os aliados.',
  doa: { nova_glacial: 'o lugar: o círculo e a lei dentro dele.', afinidade_elemental: 'a matéria: o chão vira o elemento do Mago.' },
  papel: 'controle',
  principal: emVolta(3, '2d6', [E.resfriado(45, 3500)]),
  etapas: [{ nome: 'guarda', apos: 200, emSi: true, papel: 'defesa', ...aliados(3, [E.escudo(14, 5000)]) }, { nome: 'fechar o domínio', apos: 900, emSi: true, ...emVolta(3, '1d6', [E.enraizado(1500)]) }, { nome: 'corpo do domínio', apos: 0, emSi: true, papel: 'defesa', ...si([E.imuneSi(800)]) }],
});

ult(C, ['nova_glacial', 'sobrecarga_arcana'], {
  id: 'selo_do_fim', nome: 'Selo do Fim', plano: 'chao', onde: 'mira', glifo: 'carcere', cor: '#b48cff', img: 'o Selo',
  texto: 'Um círculo enorme se escreve sob os inimigos e os prende no lugar; quando ele se fecha, o céu inteiro cai no centro.',
  narrativa: 'O Cataclismo é lento e os inimigos fogem dele. Com o Selo, ninguém foge.',
  visual: 'Runas largas se desenham devagar no chão e se fecham como um selo; o céu escurece sobre ele e desaba num clarão que apaga o círculo.',
  doa: { nova_glacial: 'a espera: o selo que prende até o céu cair.', sobrecarga_arcana: 'o fim: a queda no centro.' },
  principal: naMira(3, '1d6', [E.enraizado(2000)]),
  etapas: [{ nome: 'queda', apos: 900, ...naMira(2, '5d6', [E.atordoar(600)]) }],
});

ult(C, ['nova_glacial', 'orbe_instavel'], {
  id: 'prisao_de_esferas', nome: 'Prisão de Esferas', plano: 'chao', onde: 'mira', glifo: 'carcere', cor: '#a8b8ff', img: 'a Prisão',
  texto: 'O círculo prende os inimigos e um orbe nasce no centro, puxando todos para ele antes de implodir.',
  narrativa: 'O círculo segura, o orbe chama. Entre os dois, o inimigo não escolhe.',
  visual: 'Uma esfera escura cresce no meio do círculo e as runas se arrastam para ela, trazendo os inimigos; no fim, ela afunda em si e estoura para fora.',
  doa: { nova_glacial: 'a prisão: o círculo que segura.', orbe_instavel: 'o centro: a esfera que puxa e implode.' },
  papel: 'controle',
  principal: naMira(2, '1d6', [E.preso(1500)]),
  etapas: [{ nome: 'atração', apos: 450, ...naMira(3, '1d6', [E.puxao(2)]) }, { nome: 'implosão', apos: 950, ...naMira(1, '4d6', [E.atordoar(500)]) }],
});

ult(C, ['afinidade_elemental', 'sobrecarga_arcana'], {
  id: 'ascensao', nome: 'Ascensão', plano: 'chao', onde: 'conjurador', glifo: 'inabalavel', cor: '#ffe08a', img: 'a Ascensão',
  texto: 'Você sobe no centro de um círculo e vira a tempestade: três pulsos de céu caem em volta de você, cada um mais largo.',
  narrativa: 'O Mago que encarna o Cataclismo não chama o céu. Ele sobe até lá.',
  visual: 'O Mago se ergue um palmo acima do círculo, envolto no elemento; nuvens fecham em volta e o céu cai em três anéis concêntricos.',
  doa: { afinidade_elemental: 'a subida: o corpo que vira tempestade.', sobrecarga_arcana: 'a queda: os três anéis de céu.' },
  principal: emVolta(2, '2d6', []),
  etapas: [{ nome: 'segundo anel', apos: 450, emSi: true, ...emVolta(3, '2d6', []) }, { nome: 'terceiro anel', apos: 900, emSi: true, ...emVolta(4, '3d6', [E.atordoar(500)]) }, { nome: 'subida', apos: 0, emSi: true, papel: 'defesa', ...si([E.imuneSi(900), E.bonus(15, 4000)]) }],
});

ult(C, ['afinidade_elemental', 'orbe_instavel'], {
  id: 'sol_interior', nome: 'Sol Interior', plano: 'vertical', onde: 'conjurador', glifo: 'aniquilacao', cor: '#ffb347', img: 'o Sol',
  texto: 'O halo se fecha nas suas costas e o seu corpo vira um orbe: ele puxa os inimigos em volta e explode, deixando você coberto pelo que sobrou dele.',
  narrativa: 'O Mago encarnado guarda tanto elemento que ele mesmo vira o orbe instável. Só ele sobrevive ao próprio estouro.',
  visual: 'O halo de pé gira atrás do Mago e o corpo dele incha de luz até virar uma esfera; ela puxa tudo em volta e estoura em anel, e os restos de luz ficam orbitando o Mago.',
  doa: { orbe_instavel: 'o estouro: o corpo vira a esfera.', afinidade_elemental: 'o abrigo: o elemento que sobra protege o Mago.' },
  principal: emVolta(3, '1d6', [E.puxao(2)]),
  etapas: [{ nome: 'estouro', apos: 650, emSi: true, ...emVolta(3, '4d6', [E.empurrao(2)]) }, { nome: 'restos', apos: 700, emSi: true, papel: 'defesa', ...si([E.escudo(18, 5000)]) }],
});

ult(C, ['sobrecarga_arcana', 'orbe_instavel'], {
  id: 'singularidade', nome: 'Singularidade', plano: 'chao', onde: 'alto', glifo: 'aniquilacao', cor: '#9a6bff', img: 'a Singularidade',
  texto: 'Do círculo no céu desce um orbe enorme; ele puxa todos para o centro e estoura com o peso de um Cataclismo.',
  narrativa: 'O orbe que o Mago lança é instável; o que o céu solta, também. A Singularidade é os dois de uma vez.',
  visual: 'O círculo deitado no alto escurece e uma esfera desce dele devagar, curvando a luz em volta; os inimigos deslizam para o centro, e a esfera estoura num clarão violeta.',
  doa: { sobrecarga_arcana: 'o tamanho: o orbe é do céu.', orbe_instavel: 'a natureza: puxa, incha e estoura.' },
  principal: naMira(3, '1d6', [E.puxao(2)]),
  etapas: [{ nome: 'gravidade', apos: 450, ...naMira(3, null, [E.puxao(1), E.resfriado(40, 2000)]) }, { nome: 'estouro', apos: 950, ...naMira(2, '5d6', [E.empurrao(2)]) }],
});
