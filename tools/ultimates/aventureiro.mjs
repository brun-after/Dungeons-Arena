// As 21 ultimates do Aventureiro (marco 59, D-214). Skills: Grito do falcão, Ataque do companheiro (mergulho), Ordem:
// Agarrar (garras_cegantes), Armadilha do explorador (vigia), Carga do companheiro (rasante), Chamado da matilha
// (tempestade_de_penas), Instinto de sobrevivência (retorno_ao_punho). As criaturas são cópias da fera da vez.
import { ult, naMira, emVolta, linha, cone, contato, aliados, si, E } from './base.mjs';

const C = 'aventureiro';
const T = ['falcao'];
const fera = (n, ms = 9000) => E.invocar('lobo_espiritual', n, ms, true);

ult(C, ['grito_do_falcao', 'mergulho'], {
  id: 'grito_do_abismo', nome: 'Grito do Abismo', plano: 'vertical', onde: 'mira', glifo: 'cometa', cor: '#c39a63', img: 'o Grito', tags: T,
  texto: 'Um totem de runas se ergue de pé sobre a presa; o companheiro grita lá do alto, a presa perde a guarda, e ele cai sobre ela como uma pedra.',
  narrativa: 'O grito avisa que ela foi vista. O mergulho, que não adianta mais.',
  visual: 'Um círculo vertical de pedra e penas se abre sobre o alvo; ondas de som descem dele e o companheiro mergulha pelo centro, batendo no chão com estrondo.',
  doa: { mergulho: 'o golpe: a queda do companheiro.', grito_do_falcao: 'a abertura: o grito que tira a guarda.' },
  principal: naMira(1, '2d6', [E.exposto(20, 5000)], { alcance: 8 }),
  etapas: [{ nome: 'mergulho', apos: 600, ...naMira(1, '4d6', [E.atordoar(700)], { alcance: 8 }) }, { nome: 'estrondo', apos: 750, ...naMira(2, '1d6', [E.empurrao(1)], { alcance: 8 }) }],
});

ult(C, ['grito_do_falcao', 'garras_cegantes'], {
  id: 'garras_do_eco', nome: 'Garras do Eco', plano: 'chao', onde: 'mira', glifo: 'carcere', cor: '#c39a63', img: 'as Garras', tags: T,
  texto: 'O grito ecoa no círculo sob os inimigos e os deixa sem guarda; as garras do companheiro surgem do eco e seguram cada um onde está.',
  narrativa: 'O companheiro grita uma vez, e o eco agarra por ele.',
  visual: 'Ondas de som batem nas pedras do círculo e voltam como garras de luz que se fecham nos inimigos; penas e poeira giram em volta.',
  doa: { garras_cegantes: 'a pegada: as garras que seguram.', grito_do_falcao: 'o eco: o grito que expõe e vira garra.' },
  papel: 'controle',
  principal: naMira(2, '2d6', [E.exposto(15, 5000)], { alcance: 8 }),
  etapas: [{ nome: 'garras', apos: 500, ...naMira(2, '2d6', [E.preso(1800), E.puxao(1)], { alcance: 8 }) }, { nome: 'eco', apos: 1000, ...naMira(2, '1d6', [E.resfriado(30, 2000)], { alcance: 8 }) }],
});

ult(C, ['grito_do_falcao', 'vigia'], {
  id: 'campo_de_alerta', nome: 'Campo de Alerta', plano: 'chao', onde: 'mira', glifo: 'armadilha_viva', cor: '#a8c070', img: 'o Campo', tags: T,
  texto: 'O círculo cobre a mira de armadilhas escondidas; o grito do companheiro assusta os inimigos, que correm e pisam nelas.',
  narrativa: 'Quem anda no mato sabe onde o inimigo vai pisar. Quem grita sabe para onde ele vai correr.',
  visual: 'O círculo de pedras se acende e armadilhas brotam do chão, cobertas de folhas; o grito estoura em ondas e as mandíbulas se fecham.',
  doa: { vigia: 'o chão: as armadilhas.', grito_do_falcao: 'o susto: o grito que expõe e empurra para elas.' },
  papel: 'controle',
  principal: naMira(2, '2d6', [E.exposto(15, 5000), E.armadilha(6, 15000, 1500)], { alcance: 6 }),
  etapas: [{ nome: 'grito', apos: 500, ...naMira(3, '1d6', [E.empurrao(1), E.resfriado(30, 2500)], { alcance: 6 }) }, { nome: 'mandíbulas', apos: 1000, ...naMira(2, '2d6', [E.enraizado(1500)], { alcance: 6 }) }],
});

ult(C, ['grito_do_falcao', 'rasante'], {
  id: 'rasante_estridente', nome: 'Rasante Estridente', plano: 'vertical', onde: 'frente', glifo: 'tempestade_de_passos', cor: '#d8c08a', img: 'o Rasante', tags: T,
  texto: 'O companheiro passa por um círculo de pé e investe em linha rente ao chão, gritando; quem ele atravessa perde a guarda e fica tonto.',
  narrativa: 'Um grito que vem rápido demais para tapar os ouvidos.',
  visual: 'O círculo vertical se abre à frente com penas girando; o companheiro sai por ele num risco rente ao chão, e ondas de som estouram atrás dele em cada inimigo.',
  doa: { rasante: 'o caminho: a investida em linha.', grito_do_falcao: 'o som: o grito que acompanha a passagem.' },
  principal: linha(7, '3d6', [E.exposto(15, 4000)], { largura: 1 }),
  etapas: [{ nome: 'volta', apos: 600, ...linha(7, '2d6', [E.atordoar(500)], { largura: 1 }) }],
});

ult(C, ['grito_do_falcao', 'tempestade_de_penas'], {
  id: 'chamado_selvagem', nome: 'Chamado Selvagem', plano: 'chao', onde: 'conjurador', glifo: 'matilha', cor: '#c39a63', img: 'o Chamado', tags: T,
  texto: 'O grito vai longe pelo círculo de pedras e a matilha responde: feras do seu companheiro chegam e os inimigos em volta perdem a guarda.',
  narrativa: 'O chamado vai longe, e o que responde chega gritando junto.',
  visual: 'Um círculo de pedras com marcas de garra se acende; o grito sai em ondas e cópias espectrais do companheiro saltam das pedras.',
  doa: { tempestade_de_penas: 'a matilha: as feras que chegam.', grito_do_falcao: 'a voz: o grito que expõe os inimigos.' },
  papel: 'invocacao',
  principal: emVolta(4, '2d6', [E.exposto(15, 5000)]),
  etapas: [{ nome: 'matilha', apos: 400, emSi: true, papel: 'invocacao', ...si([fera(3)]) }],
});

ult(C, ['grito_do_falcao', 'retorno_ao_punho'], {
  id: 'grito_de_retirada', nome: 'Grito de Retirada', plano: 'chao', onde: 'conjurador', glifo: 'peregrino', cor: '#a8c070', img: 'o Grito de Retirada', tags: T,
  texto: 'Você e o companheiro se protegem no centro do círculo; o grito empurra os inimigos em volta e os deixa expostos, e você fica mais rápido para sair.',
  narrativa: 'Quando tudo dá errado, o companheiro grita para dar tempo.',
  visual: 'O círculo se acende e uma cúpula de penas cobre o Aventureiro; o grito estoura para fora em anéis, empurrando os inimigos.',
  doa: { retorno_ao_punho: 'o instinto: a proteção e a pressa para sair.', grito_do_falcao: 'o tempo: o grito que empurra e expõe.' },
  papel: 'defesa',
  principal: emVolta(3, '2d6', [E.empurrao(3), E.exposto(15, 5000)]),
  etapas: [{ nome: 'instinto', apos: 0, emSi: true, papel: 'defesa', ...si([E.imuneSi(800), E.acelerado(40, 4000), E.escudo(14, 5000)]) }, { nome: 'eco', apos: 900, emSi: true, ...emVolta(4, '1d6', [E.resfriado(35, 2500)]) }],
});

ult(C, ['mergulho', 'garras_cegantes'], {
  id: 'presa_abatida', nome: 'Presa Abatida', plano: 'vertical', onde: 'mira', glifo: 'execucao_presa', cor: '#b08a5a', img: 'a Presa', tags: T,
  texto: 'O círculo de pé se abre sobre a presa: o companheiro a agarra e a traz para baixo, e depois cai sobre ela duas vezes.',
  narrativa: 'A presa não vai a lugar nenhum. O companheiro vai até ela, de novo e de novo.',
  visual: 'Um círculo vertical de penas e pedra aparece sobre o alvo; garras saem dele e o seguram, e o companheiro mergulha pelo centro duas vezes.',
  doa: { garras_cegantes: 'a pegada: segura a presa no lugar.', mergulho: 'os golpes: as duas quedas.' },
  principal: contato(8, '2d6', [E.preso(1800), E.puxao(1)]),
  etapas: [{ nome: 'primeiro mergulho', apos: 450, ...contato(8, '3d6', [E.atordoar(400)]) }, { nome: 'segundo mergulho', apos: 900, ...contato(8, '3d6', [E.exposto(15, 4000)]) }],
});

ult(C, ['mergulho', 'vigia'], {
  id: 'emboscada_alada', nome: 'Emboscada Alada', plano: 'chao', onde: 'mira', glifo: 'armadilha_viva', cor: '#a8c070', img: 'a Emboscada', tags: T,
  texto: 'O círculo arma o chão sob os inimigos e os prende; o companheiro espera no alto e cai sobre quem ficou preso.',
  narrativa: 'A armadilha segura. O companheiro, do alto, só escolhe.',
  visual: 'Mandíbulas de luz brotam no círculo e se fecham nos inimigos; uma sombra cruza o chão e o companheiro cai do alto no centro.',
  doa: { vigia: 'a espera: o chão que prende.', mergulho: 'a queda: o golpe do alto.' },
  principal: naMira(2, '2d6', [E.enraizado(1800)], { alcance: 7 }),
  etapas: [{ nome: 'queda', apos: 700, ...naMira(2, '4d6', [E.atordoar(500)], { alcance: 7 }) }],
});

ult(C, ['mergulho', 'rasante'], {
  id: 'voo_da_morte', nome: 'Voo da Morte', plano: 'vertical', onde: 'frente', glifo: 'tempestade_de_passos', cor: '#c39a63', img: 'o Voo', tags: T,
  texto: 'O companheiro sai por um círculo de pé, passa rente em linha e sobe; no fim da linha, mergulha de volta sobre o último.',
  narrativa: 'Ele passa por todos. Depois volta por um.',
  visual: 'O companheiro risca a linha rente ao chão saindo do círculo vertical, sobe em arco no fim e despenca de volta com estrondo.',
  doa: { rasante: 'a passagem: a linha rente ao chão.', mergulho: 'a volta: o mergulho no fim.' },
  principal: linha(7, '3d6', [], { largura: 1 }),
  etapas: [{ nome: 'mergulho', apos: 650, ...naMira(1, '4d6', [E.atordoar(600)], { alcance: 7 }) }],
});

ult(C, ['mergulho', 'tempestade_de_penas'], {
  id: 'revoada_feroz', nome: 'Revoada Feroz', plano: 'chao', onde: 'mira', glifo: 'matilha', cor: '#c39a63', img: 'a Revoada', tags: T,
  texto: 'O círculo abre o céu sobre a presa e cópias do companheiro caem nela uma atrás da outra; as que sobrevivem ficam lutando.',
  narrativa: 'O chamado traz muitos. Cada um vem do jeito que sabe: caindo.',
  visual: 'Do círculo, sombras de companheiros descem em fila sobre o alvo, cada uma com penas e poeira; as últimas pousam e ficam.',
  doa: { tempestade_de_penas: 'os muitos: as cópias que chegam e ficam.', mergulho: 'o jeito: cada uma chega mergulhando.' },
  principal: naMira(1, '2d6', [], { alcance: 8 }),
  etapas: [{ nome: 'segunda queda', apos: 350, ...naMira(1, '2d6', [], { alcance: 8 }) }, { nome: 'terceira queda', apos: 700, ...naMira(2, '2d6', [E.atordoar(400)], { alcance: 8 }) }, { nome: 'as que ficam', apos: 900, emSi: true, papel: 'invocacao', ...si([fera(2)]) }],
});

ult(C, ['mergulho', 'retorno_ao_punho'], {
  id: 'ultimo_recurso', nome: 'Último Recurso', plano: 'chao', onde: 'conjurador', glifo: 'contragolpe', cor: '#a8c070', img: 'o Último Recurso', tags: T,
  texto: 'O círculo o protege e cura um pouco; enquanto isso, o companheiro cai sobre os inimigos mais perto, um de cada vez.',
  narrativa: 'O corpo sabe o que fazer. O companheiro também.',
  visual: 'Uma cúpula de penas se fecha sobre o Aventureiro, que respira; em volta dela, o companheiro mergulha três vezes, levantando poeira.',
  doa: { retorno_ao_punho: 'o instinto: a proteção e o fôlego.', mergulho: 'o revide: os mergulhos em volta.' },
  papel: 'defesa',
  principal: emVolta(2, '2d6', [E.atordoar(500)]),
  etapas: [{ nome: 'instinto', apos: 0, emSi: true, papel: 'cura', ...si([E.imuneSi(800), E.curaTempo(4, 5000)], '2d6') }, { nome: 'segundo mergulho', apos: 450, emSi: true, ...emVolta(3, '2d6', []) }, { nome: 'terceiro mergulho', apos: 900, emSi: true, ...emVolta(3, '2d6', [E.exposto(10, 3000)]) }],
});

ult(C, ['garras_cegantes', 'vigia'], {
  id: 'laco_do_cacador', nome: 'Laço do Caçador', plano: 'chao', onde: 'mira', glifo: 'carcere', cor: '#a8c070', img: 'o Laço', tags: T,
  texto: 'O círculo arma laços no chão em volta da mira; eles se fecham e puxam os inimigos para o centro, onde o companheiro os segura.',
  narrativa: 'O caçador põe o laço. O companheiro puxa a corda.',
  visual: 'Cordas de luz correm do círculo para dentro, como laços que se fecham; os inimigos são arrastados e garras os seguram no meio.',
  doa: { vigia: 'o laço: as armadilhas que se fecham.', garras_cegantes: 'a pegada: o companheiro que puxa e segura.' },
  papel: 'controle',
  principal: naMira(3, '2d6', [E.puxao(2)], { alcance: 7 }),
  etapas: [{ nome: 'pegada', apos: 550, ...naMira(1, '2d6', [E.preso(2000), E.exposto(15, 4000)], { alcance: 7 }) }, { nome: 'aperto', apos: 1000, ...naMira(1, '2d6', [], { alcance: 7 }) }],
});

ult(C, ['garras_cegantes', 'rasante'], {
  id: 'arrastao', nome: 'Arrastão', plano: 'vertical', onde: 'frente', glifo: 'avanco_blindado', cor: '#b08a5a', img: 'o Arrastão', tags: T,
  texto: 'O companheiro passa pela linha agarrando quem encontra e arrasta todos até o fim dela, onde os larga atordoados.',
  narrativa: 'Ele não ataca um de cada vez. Leva todos juntos.',
  visual: 'Do círculo vertical, o companheiro parte e garras se fecham em cada inimigo da linha; eles deslizam com ele e caem embolados no fim.',
  doa: { garras_cegantes: 'a pegada: quem ele encontra, ele leva.', rasante: 'o caminho: a carga em linha.' },
  papel: 'controle',
  principal: linha(7, '2d6', [E.puxao(2), E.preso(1000)], { largura: 1 }),
  etapas: [{ nome: 'largada', apos: 600, ...naMira(2, '3d6', [E.atordoar(800)], { alcance: 7 }) }],
});

ult(C, ['garras_cegantes', 'tempestade_de_penas'], {
  id: 'matilha_que_segura', nome: 'Matilha que Segura', plano: 'chao', onde: 'conjurador', glifo: 'carcereiros', cor: '#c39a63', img: 'a Matilha', tags: T,
  texto: 'Do círculo saltam cópias do companheiro que agarram os inimigos em volta e os seguram enquanto a matilha luta.',
  narrativa: 'Uma fera segura uma presa. Uma matilha segura todas.',
  visual: 'Cópias espectrais do companheiro saltam do círculo de pedras e mordem os inimigos em volta, que ficam presos pelas garras.',
  doa: { tempestade_de_penas: 'a matilha: as cópias que chegam.', garras_cegantes: 'a pegada: cada uma segura uma presa.' },
  papel: 'invocacao',
  principal: emVolta(3, '2d6', [E.preso(1800)]),
  etapas: [{ nome: 'matilha', apos: 300, emSi: true, papel: 'invocacao', ...si([fera(2)]) }, { nome: 'puxada', apos: 900, emSi: true, ...emVolta(4, '1d6', [E.puxao(1)]) }],
});

ult(C, ['garras_cegantes', 'retorno_ao_punho'], {
  id: 'guarda_feroz', nome: 'Guarda Feroz', plano: 'chao', onde: 'conjurador', glifo: 'muralha_viva', cor: '#a8c070', img: 'a Guarda Feroz', tags: T,
  texto: 'Você se protege no círculo e o companheiro agarra quem estiver mais perto, puxando-os para longe de você.',
  narrativa: 'Quando o corpo pede tempo, o companheiro o arranca dos inimigos.',
  visual: 'Uma cúpula de penas cobre o Aventureiro; garras saem do círculo e seguram os inimigos em volta, empurrando-os para fora.',
  doa: { retorno_ao_punho: 'o abrigo: a proteção e o fôlego.', garras_cegantes: 'a guarda: as garras que seguram quem chega.' },
  papel: 'defesa',
  principal: emVolta(2, '2d6', [E.preso(1500), E.empurrao(2)]),
  etapas: [{ nome: 'instinto', apos: 0, emSi: true, papel: 'defesa', ...si([E.imuneSi(800), E.escudo(18, 5000)]) }, { nome: 'segunda pegada', apos: 900, emSi: true, ...emVolta(3, '1d6', [E.preso(1200)]) }],
});

ult(C, ['vigia', 'rasante'], {
  id: 'trilha_minada', nome: 'Trilha Minada', plano: 'chao', onde: 'conjurador', glifo: 'armadilha_viva', cor: '#a8c070', img: 'a Trilha', tags: T,
  texto: 'O companheiro corre pela linha deixando armadilhas atrás; os inimigos que ele atropela ficam presos nelas.',
  narrativa: 'O companheiro abre o caminho e o fecha, ao mesmo tempo.',
  visual: 'O companheiro parte rente ao chão do círculo e, no rastro dele, mandíbulas de luz brotam e se fecham.',
  doa: { rasante: 'o caminho: a carga em linha.', vigia: 'o rastro: as armadilhas que ficam.' },
  principal: linha(7, '3d6', [E.enraizado(1500)], { largura: 1, alvo: 'celula' }),
  etapas: [{ nome: 'armadilhas', apos: 100, ...naMira(1, null, [E.armadilha(6, 15000, 1500)], { alcance: 7 }) }, { nome: 'mandíbulas', apos: 800, ...linha(7, '2d6', [E.resfriado(30, 2000)], { largura: 1, alvo: 'celula' }) }],
});

ult(C, ['vigia', 'tempestade_de_penas'], {
  id: 'toca_da_matilha', nome: 'Toca da Matilha', plano: 'chao', onde: 'mira', glifo: 'matilha', cor: '#a8c070', img: 'a Toca', tags: T,
  texto: 'O círculo arma a toca sob os inimigos: o chão os prende e cópias do companheiro saem de dentro dele para atacar.',
  narrativa: 'A toca é uma armadilha. E está cheia.',
  visual: 'O chão do círculo se abre em tocas cobertas de folhas; mandíbulas se fecham nos inimigos e cópias do companheiro saltam das tocas.',
  doa: { vigia: 'o chão: as tocas que prendem.', tempestade_de_penas: 'os de dentro: as cópias que saem.' },
  papel: 'invocacao',
  principal: naMira(2, '2d6', [E.enraizado(1800)], { alcance: 6 }),
  etapas: [{ nome: 'os de dentro', apos: 500, emSi: true, papel: 'invocacao', ...si([fera(3)]) }, { nome: 'mordidas', apos: 800, ...naMira(2, '2d6', [E.exposto(10, 3000)], { alcance: 6 }) }],
});

ult(C, ['vigia', 'retorno_ao_punho'], {
  id: 'refugio', nome: 'Refúgio', plano: 'chao', onde: 'conjurador', glifo: 'santuario', cor: '#8fd18f', img: 'o Refúgio', tags: T,
  texto: 'O círculo vira um refúgio em volta de você: armadilhas na borda prendem quem chega, e dentro você e os aliados se curam e se protegem.',
  narrativa: 'Quem anda no mato sabe fazer um acampamento que ninguém invade.',
  visual: 'Um círculo de pedras e folhas se acende; armadilhas brotam na borda e uma luz verde sobe do centro sobre o Aventureiro e os aliados.',
  doa: { retorno_ao_punho: 'o fôlego: a cura e a proteção dentro.', vigia: 'a borda: as armadilhas em volta.' },
  papel: 'cura',
  principal: emVolta(3, '2d6', [E.enraizado(1500)]),
  etapas: [{ nome: 'abrigo', apos: 0, emSi: true, papel: 'cura', ...aliados(3, [E.escudo(12, 5000), E.curaTempo(4, 5000)], '2d6') }, { nome: 'borda', apos: 600, emSi: true, ...emVolta(3, null, [E.armadilha(6, 15000, 1500)]) }],
});

ult(C, ['rasante', 'tempestade_de_penas'], {
  id: 'estouro_da_manada', nome: 'Estouro da Manada', plano: 'vertical', onde: 'frente', glifo: 'matilha', cor: '#c39a63', img: 'o Estouro', tags: T,
  texto: 'Um círculo de pé se abre e dele sai uma manada de cópias do companheiro em carga, atropelando a linha; algumas ficam para lutar.',
  narrativa: 'Uma carga é um animal. Um estouro é a manada inteira.',
  visual: 'O círculo vertical se abre como uma porta de pedra; cópias espectrais do companheiro saem em carga larga, levantando poeira, e as últimas param e viram.',
  doa: { tempestade_de_penas: 'a manada: as cópias que saem.', rasante: 'a carga: a linha que elas atropelam.' },
  principal: linha(7, '3d6', [E.empurrao(2)], { largura: 1 }),
  etapas: [{ nome: 'segunda leva', apos: 450, ...linha(7, '2d6', [E.atordoar(400)], { largura: 1 }) }, { nome: 'as que ficam', apos: 800, emSi: true, papel: 'invocacao', ...si([fera(2)]) }],
});

ult(C, ['rasante', 'retorno_ao_punho'], {
  id: 'fuga_selvagem', nome: 'Fuga Selvagem', plano: 'chao', onde: 'conjurador', glifo: 'peregrino', cor: '#a8c070', img: 'a Fuga', tags: T,
  texto: 'O círculo o protege e você e o companheiro disparam juntos pela linha, atropelando quem estiver no caminho, mais rápidos ao chegar.',
  narrativa: 'Às vezes fugir é atacar na direção certa.',
  visual: 'Uma cúpula de penas cobre o Aventureiro, que dispara com o companheiro ao lado num risco de vento e folhas.',
  doa: { retorno_ao_punho: 'a proteção: o abrigo e a pressa.', rasante: 'o caminho: a carga em linha.' },
  papel: 'mobilidade',
  principal: linha(6, '3d6', [E.avanco(6), E.empurrao(2)]),
  etapas: [{ nome: 'instinto', apos: 0, emSi: true, papel: 'defesa', ...si([E.imuneSi(700), E.acelerado(45, 5000), E.escudo(12, 5000)]) }, { nome: 'poeira', apos: 700, emSi: true, ...emVolta(2, '2d6', [E.resfriado(35, 2500)]) }],
});

ult(C, ['tempestade_de_penas', 'retorno_ao_punho'], {
  id: 'alcateia_protetora', nome: 'Alcateia Protetora', plano: 'chao', onde: 'conjurador', glifo: 'guardioes', cor: '#8fd18f', img: 'a Alcateia', tags: T,
  texto: 'O círculo chama cópias do companheiro que cercam você e os aliados; enquanto elas lutam, todos ganham escudo e fôlego.',
  narrativa: 'O chamado não vem só para lutar. Vem para cuidar.',
  visual: 'Cópias do companheiro saltam do círculo e andam em volta do grupo; uma luz verde sobe delas e cobre os aliados.',
  doa: { tempestade_de_penas: 'os que vêm: as cópias que cercam.', retorno_ao_punho: 'o cuidado: o escudo e o fôlego para todos.' },
  papel: 'cura',
  principal: emVolta(3, '2d6', [E.exposto(10, 3000)]),
  etapas: [{ nome: 'alcateia', apos: 200, emSi: true, papel: 'invocacao', ...si([fera(2)]) }, { nome: 'cuidado', apos: 500, emSi: true, papel: 'cura', ...aliados(4, [E.escudo(12, 5000), E.curaTempo(3, 5000)]) }],
});
