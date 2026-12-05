// As 15 ultimates do Guerreiro (marco 59, D-214). Skills: Redemoinho, Investida brutal (investida_de_escudo), Brado,
// Golpe furioso (lamina_em_brasa), Execução (desafio), Terremoto (salto_esmagador).
import { ult, naMira, emVolta, linha, cone, contato, aliados, si, E } from './base.mjs';

const C = 'guerreiro';

ult(C, ['redemoinho', 'investida_de_escudo'], {
  id: 'ciclone_de_aco', nome: 'Ciclone de Aço', plano: 'chao', onde: 'conjurador', glifo: 'tempestade_de_passos', cor: '#d8dde4', img: 'o Ciclone',
  texto: 'As runas de guerra se riscam sob seus pés; você dispara pela linha girando a arma, levando tudo, e no fim do caminho o giro abre num redemoinho largo.',
  narrativa: 'O Guerreiro não espera a roda de inimigos fechar. Ele vai até ela, girando.',
  visual: 'O círculo de guerra se acende sob o Guerreiro; ele parte em linha como um pião de aço, deixando um rastro de vento cortante, e no fim abre um anel de lâminas que varre em volta.',
  doa: { investida_de_escudo: 'o caminho: a disparada em linha.', redemoinho: 'o golpe: o giro que corta tudo no caminho e no fim.' },
  principal: linha(6, '3d6', [E.avanco(6), E.empurrao(1)]),
  etapas: [{ nome: 'giro final', apos: 450, emSi: true, ...emVolta(2, '3d6', [E.puxao(1)]) }, { nome: 'vento', apos: 900, emSi: true, ...emVolta(2, '1d6', [E.resfriado(30, 2000)]) }],
});

ult(C, ['redemoinho', 'brado'], {
  id: 'tufao_de_guerra', nome: 'Tufão de Guerra', plano: 'chao', onde: 'conjurador', glifo: 'exercito_em_furia', cor: '#e8c06a', img: 'o Tufão',
  texto: 'Você brada no centro do círculo e gira três vezes; cada volta corta os inimigos em volta e cobre os aliados com um pouco mais de escudo.',
  narrativa: 'O grito põe o grupo de pé; o giro abre espaço para ele lutar.',
  visual: 'Ondas de som saem do Guerreiro e tingem o círculo; ele gira três vezes, e a cada volta um anel dourado desliza para os aliados como armadura.',
  doa: { brado: 'a voz: o grito que dá força e escudo ao grupo.', redemoinho: 'o corpo: as três voltas que cortam.' },
  principal: emVolta(2, '2d6', [E.escudo(6, 5000, 'aliados')]),
  etapas: [{ nome: 'segunda volta', apos: 450, emSi: true, ...emVolta(2, '2d6', [E.escudo(6, 5000, 'aliados')]) }, { nome: 'terceira volta', apos: 900, emSi: true, ...emVolta(2, '2d6', [E.escudo(6, 5000, 'aliados'), E.atordoar(400)]) }, { nome: 'brado', apos: 0, emSi: true, papel: 'controle', ...aliados(3, [E.bonus(15, 6000)]) }],
});

ult(C, ['redemoinho', 'lamina_em_brasa'], {
  id: 'roda_em_brasa', nome: 'Roda em Brasa', plano: 'vertical', onde: 'conjurador', glifo: 'aniquilacao', cor: '#ff8a3a', img: 'a Roda',
  texto: 'Um aro de runas em brasa se ergue nas suas costas; a lâmina esquenta até brilhar e você gira duas vezes deixando fogo, e fecha com um golpe largo à frente.',
  narrativa: 'A raiva de uma luta inteira não cabe num golpe. Cabe numa roda.',
  visual: 'Um círculo de pé, como um aro de ferreiro em brasa, gira atrás do Guerreiro; a lâmina dele acende e duas voltas deixam anéis de chama, e por fim um arco incandescente corta o cone à frente.',
  doa: { lamina_em_brasa: 'a lâmina: o fogo e o corte final em leque.', redemoinho: 'o giro: as duas voltas antes do golpe.' },
  principal: emVolta(2, '2d6', []),
  etapas: [{ nome: 'segunda volta', apos: 400, emSi: true, ...emVolta(2, '2d6', []) }, { nome: 'golpe em brasa', apos: 850, ...cone(4, '4d6', [E.exposto(10, 3000)]) }],
});

ult(C, ['redemoinho', 'desafio'], {
  id: 'ceifa_do_carrasco', nome: 'Ceifa do Carrasco', plano: 'chao', onde: 'conjurador', glifo: 'execucao_presa', cor: '#c84a4a', img: 'a Ceifa',
  texto: 'O círculo sob seus pés puxa os inimigos para perto; você gira uma vez para feri-los e uma segunda para executar quem estiver no fim da vida.',
  narrativa: 'A primeira volta é para todos. A segunda é só para quem já está caindo.',
  visual: 'Correntes de runas saem do círculo e arrastam os inimigos; o Guerreiro gira e, na segunda volta, a arma deixa um rastro vermelho escuro como uma foice.',
  doa: { desafio: 'a sentença: a execução de quem está fraco.', redemoinho: 'o alcance: o giro que chega em todos em volta.' },
  principal: emVolta(3, '2d6', [E.puxao(2)]),
  etapas: [{ nome: 'execução', apos: 750, emSi: true, ...emVolta(2, '3d6', [E.executar(20)]) }],
});

ult(C, ['redemoinho', 'salto_esmagador'], {
  id: 'olho_do_furacao', nome: 'Olho do Furacão', plano: 'chao', onde: 'conjurador', glifo: 'inabalavel', cor: '#b89a6a', img: 'o Furacão',
  texto: 'Você bate a arma no centro do círculo e o chão treme e atordoa; o giro que vem depois arrasta os inimigos em volta como um furacão.',
  narrativa: 'O tremor derruba; o giro recolhe o que caiu.',
  visual: 'A arma bate no centro do círculo e rachaduras correm para fora; então o vento sobe em espiral com pedras e poeira, girando em volta do Guerreiro.',
  doa: { salto_esmagador: 'o chão: o tremor que atordoa.', redemoinho: 'o vento: o giro que arrasta.' },
  papel: 'controle',
  principal: emVolta(3, '2d6', [E.atordoar(800)]),
  etapas: [{ nome: 'furacão', apos: 500, emSi: true, ...emVolta(3, '2d6', [E.puxao(1)]) }, { nome: 'fim do furacão', apos: 1000, emSi: true, ...emVolta(2, '2d6', [E.empurrao(2)]) }],
});

ult(C, ['investida_de_escudo', 'brado'], {
  id: 'carga_da_vanguarda', nome: 'Carga da Vanguarda', plano: 'vertical', onde: 'conjurador', glifo: 'avanco_blindado', cor: '#e8c06a', img: 'a Carga',
  texto: 'Um estandarte de runas se ergue de pé atrás de você; o grito chama os aliados, que ficam mais rápidos e fortes, e você abre o caminho investindo à frente.',
  narrativa: 'A vanguarda não é quem corre primeiro. É quem faz os outros correrem atrás.',
  visual: 'Um círculo de pé, como um estandarte, se abre atrás do Guerreiro e ondas de som saem dele; o Guerreiro dispara com o ombro à frente e uma trilha dourada fica no chão para os aliados.',
  doa: { brado: 'muito: o chamado que acelera e fortalece o grupo.', investida_de_escudo: 'a frente: a investida que abre caminho.' },
  papel: 'mobilidade',
  principal: linha(6, '3d6', [E.avanco(6), E.empurrao(2)]),
  etapas: [{ nome: 'chamado', apos: 0, emSi: true, papel: 'controle', ...aliados(4, [E.bonus(20, 6000), E.acelerado(35, 4000)]) }, { nome: 'chegada', apos: 700, emSi: true, ...emVolta(2, '2d6', [E.atordoar(500)]) }],
});

ult(C, ['investida_de_escudo', 'lamina_em_brasa'], {
  id: 'cometa_de_ferro', nome: 'Cometa de Ferro', plano: 'chao', onde: 'conjurador', glifo: 'cometa', cor: '#ff7a3a', img: 'o Cometa de Ferro',
  texto: 'Você dispara pela linha com a lâmina em brasa à frente, como um cometa; no fim, a chegada vira um golpe em leque que incendeia o cone.',
  narrativa: 'A investida dá o peso; a lâmina em brasa, o fim.',
  visual: 'O círculo se acende e o Guerreiro parte deixando um rastro de faíscas e brasa; na chegada, a lâmina abre um arco incandescente que corta à frente.',
  doa: { investida_de_escudo: 'o caminho: o avanço em linha.', lamina_em_brasa: 'a chegada: o corte em brasa em leque.' },
  principal: linha(6, '2d6', [E.avanco(6)]),
  etapas: [{ nome: 'chegada em brasa', apos: 500, ...cone(4, '4d6', [E.exposto(10, 3000)]) }, { nome: 'brasas', apos: 950, emSi: true, ...emVolta(2, '1d6', []) }],
});

ult(C, ['investida_de_escudo', 'desafio'], {
  id: 'sentenca_em_disparada', nome: 'Sentença em Disparada', plano: 'vertical', onde: 'frente', glifo: 'execucao_presa', cor: '#c84a4a', img: 'a Sentença',
  texto: 'Um círculo de pé se abre entre você e o alvo; você passa por ele numa disparada e acerta o golpe de misericórdia do outro lado.',
  narrativa: 'Quando o Guerreiro decide que é o fim, a distância não muda nada.',
  visual: 'O círculo de pé aparece à frente como uma porta vermelha; o Guerreiro atravessa e some num risco, e reaparece diante do alvo com a arma descendo.',
  doa: { desafio: 'quase tudo: o golpe de misericórdia.', investida_de_escudo: 'a ponte: a disparada até o alvo.' },
  principal: linha(7, '3d6', [E.avanco(7)]),
  etapas: [{ nome: 'golpe de misericórdia', apos: 550, ...contato(3, '4d6', [E.executar(25), E.atordoar(500)]) }],
});

ult(C, ['investida_de_escudo', 'salto_esmagador'], {
  id: 'avalanche', nome: 'Avalanche', plano: 'chao', onde: 'conjurador', glifo: 'avanco_blindado', cor: '#a88a5a', img: 'a Avalanche',
  texto: 'Você dispara e o chão se levanta atrás de você em ondas; na chegada, um salto esmagador atordoa a área.',
  narrativa: 'O Guerreiro corre e a terra corre junto, atrasada, como se quisesse alcançar.',
  visual: 'O círculo se acende e, enquanto o Guerreiro avança, placas de terra se erguem e caem no caminho; na chegada, a arma bate e a terra estoura em volta.',
  doa: { salto_esmagador: 'a terra: as ondas e o impacto na chegada.', investida_de_escudo: 'o rumo: a disparada que a terra segue.' },
  papel: 'controle',
  principal: linha(6, '2d6', [E.avanco(6), E.resfriado(30, 2000)]),
  etapas: [{ nome: 'impacto', apos: 500, emSi: true, ...emVolta(2, '3d6', [E.atordoar(900)]) }, { nome: 'tremor', apos: 950, emSi: true, ...emVolta(3, '1d6', [E.resfriado(30, 2000)]) }],
});

ult(C, ['brado', 'lamina_em_brasa'], {
  id: 'rugido_de_brasa', nome: 'Rugido de Brasa', plano: 'vertical', onde: 'frente', glifo: 'exercito_em_furia', cor: '#ff6a2a', img: 'o Rugido',
  texto: 'Um círculo de pé se abre à sua frente e o grito passa por ele virando fogo: o cone à frente arde e os aliados lutam com mais força.',
  narrativa: 'Há gritos que esquentam o sangue. Este esquenta o ar.',
  visual: 'O círculo vertical se abre à frente e as ondas de som do brado atravessam o centro, saindo do outro lado como labaredas em leque.',
  doa: { brado: 'a voz: o grito e a força que ele dá aos aliados.', lamina_em_brasa: 'o fogo: o cone em brasa.' },
  principal: cone(4, '3d6', [E.exposto(10, 3000)]),
  etapas: [{ nome: 'ânimo', apos: 0, emSi: true, papel: 'controle', ...aliados(4, [E.bonus(20, 6000)]) }, { nome: 'segundo rugido', apos: 700, ...cone(4, '3d6', [E.resfriado(30, 2000)]) }],
});

ult(C, ['brado', 'desafio'], {
  id: 'desafio_do_campeao', nome: 'Desafio do Campeão', plano: 'chao', onde: 'conjurador', glifo: 'inabalavel', cor: '#e04a4a', img: 'o Desafio',
  texto: 'O círculo de duelo se abre em volta e todos os inimigos nele só conseguem olhar para você; os aliados ganham escudo, e depois você executa o mais fraco à frente.',
  narrativa: 'O campeão chama todos para si. Os aliados respiram; os inimigos, não.',
  visual: 'Um círculo de arena se desenha em volta do Guerreiro e olhos vermelhos acendem sobre os inimigos; escudos dourados descem nos aliados e a arma desce no alvo à frente.',
  doa: { brado: 'a voz: o desafio que prende o olhar e protege o grupo.', desafio: 'o fim: a execução depois do chamado.' },
  papel: 'controle',
  principal: emVolta(3, '2d6', [E.desafiado(20, 4000)]),
  etapas: [{ nome: 'guarda', apos: 0, emSi: true, papel: 'defesa', ...aliados(4, [E.escudo(14, 5000)]) }, { nome: 'execução', apos: 800, ...contato(3, '4d6', [E.executar(25)]) }],
});

ult(C, ['brado', 'salto_esmagador'], {
  id: 'rugido_da_terra', nome: 'Rugido da Terra', plano: 'chao', onde: 'conjurador', glifo: 'fortaleza', cor: '#c9a24a', img: 'o Rugido',
  texto: 'O grito desce pelo círculo até o chão, que responde: os inimigos em volta caem atordoados e os aliados ficam firmes, com escudo.',
  narrativa: 'Os seus se lembram de por que estão ali; o chão se lembra também.',
  visual: 'Ondas de som batem no círculo e o fazem trincar; pedras saltam em anel e o chão sob os aliados brilha firme.',
  doa: { salto_esmagador: 'o chão: o tremor que atordoa.', brado: 'a voz: o grito que firma os aliados.' },
  papel: 'controle',
  principal: emVolta(3, '2d6', [E.atordoar(1000)]),
  etapas: [{ nome: 'firmeza', apos: 100, emSi: true, papel: 'defesa', ...aliados(4, [E.escudo(16, 6000)]) }, { nome: 'eco do rugido', apos: 900, emSi: true, ...emVolta(4, '1d6', [E.resfriado(35, 2500)]) }],
});

ult(C, ['lamina_em_brasa', 'desafio'], {
  id: 'lamina_do_juizo', nome: 'Lâmina do Juízo', plano: 'vertical', onde: 'mira', glifo: 'execucao_presa', cor: '#ff7a3a', img: 'a Lâmina',
  texto: 'Um círculo de pé se abre sobre o alvo e dele desce uma lâmina enorme, em brasa, que fere em volta e executa quem estiver no fim.',
  narrativa: 'O Guerreiro levanta a arma, e o círculo levanta uma maior, que cai com ela.',
  visual: 'Um círculo vertical se abre acima do alvo como uma moldura; dele desce uma lâmina gigante incandescente que crava no chão e solta brasas e lascas.',
  doa: { desafio: 'a sentença: a execução de quem está no fim.', lamina_em_brasa: 'a lâmina: o fogo e o peso do golpe.' },
  principal: naMira(1, '4d6', [E.executar(20)], { alcance: 5 }),
  etapas: [{ nome: 'brasas', apos: 600, ...naMira(2, '2d6', [E.exposto(10, 3000)], { alcance: 5 }) }],
});

ult(C, ['lamina_em_brasa', 'salto_esmagador'], {
  id: 'fenda_ardente', nome: 'Fenda Ardente', plano: 'chao', onde: 'conjurador', glifo: 'cometa', cor: '#ff6a2a', img: 'a Fenda',
  texto: 'A arma bate no chão no centro do círculo e abre uma fenda em brasa à sua frente, que se alarga em três rachas de fogo.',
  narrativa: 'O tremor abre o chão; a lâmina em brasa põe fogo no que estava embaixo.',
  visual: 'O círculo racha a partir do centro; uma fenda de lava corre à frente do Guerreiro e se abre em três dedos de fogo, com rochas e brasas saltando.',
  doa: { salto_esmagador: 'o chão: a fenda que se abre.', lamina_em_brasa: 'o fogo: a brasa que corre por ela.' },
  principal: linha(6, '3d6', [E.atordoar(500)], { alvo: 'celula', largura: 1 }),
  etapas: [{ nome: 'rachas', apos: 500, ...cone(5, '2d6', []) }, { nome: 'lava', apos: 1000, ...cone(5, '2d6', [E.resfriado(30, 2000)]) }],
});

ult(C, ['desafio', 'salto_esmagador'], {
  id: 'tumulo_aberto', nome: 'Túmulo Aberto', plano: 'chao', onde: 'mira', glifo: 'carcere', cor: '#8a6a4a', img: 'o Túmulo',
  texto: 'O círculo se abre sob o alvo e o chão o engole até a cintura; você salta e esmaga o lugar, executando quem não sair.',
  narrativa: 'O Guerreiro cava a cova e fecha com o próprio peso.',
  visual: 'Runas de terra se acendem sob o alvo e o chão cede em volta dele; o Guerreiro cai do alto com a arma e o túmulo se fecha numa nuvem de pó.',
  doa: { salto_esmagador: 'a cova: o chão que cede e o salto que fecha.', desafio: 'a sentença: a execução de quem fica.' },
  papel: 'controle',
  principal: naMira(1, '2d6', [E.enraizado(1800)], { alcance: 5 }),
  etapas: [{ nome: 'esmagar', apos: 800, ...naMira(2, '4d6', [E.executar(20), E.atordoar(600)], { alcance: 5 }) }],
});
