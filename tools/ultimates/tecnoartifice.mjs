// Marco 63 (23/12/2026, D-236): as 21 Obras-primas do Artífice. Todas são máquinas de vestir que duram 12 s; o que cada
// uma faz (os golpes, o básico, a passiva, a IA) sai de tools/artifice/obras.mjs. Aqui fica o que o motor das ultimates
// pede: o golpe da chegada (as peças voam e fecham a máquina em volta dele), o rank e a leitura de cada estilo.
import { E, emVolta, ult } from './base.mjs';
import { OBRAS } from '../artifice/obras.mjs';

const PECA = {
  canhao: ['O Canhão de Pulso', 'empresta os canos e a pólvora'], barreira: ['A Barreira Dobrável', 'empresta as placas da couraça'],
  bobina: ['A Bobina de Ruído', 'empresta o fio e a voz'], fole: ['O Fole Vital', 'empresta o ar e o calor'],
  braco: ['O Braço de Colosso', 'veste a máquina inteira como um exoesqueleto'], serra: ['A Serra Orbital', 'empresta os dentes'],
  lente: ['A Lente de Foco', 'empresta o vidro e a luz'],
};
const GLIFO = {
  canhao_barreira: 'fortaleza', canhao_bobina: 'carcere', canhao_fole: 'cometa', canhao_braco: 'avanco_blindado', canhao_serra: 'execucao_presa', canhao_lente: 'aniquilacao',
  barreira_bobina: 'carcereiros', barreira_fole: 'santuario', barreira_braco: 'muralha_viva', barreira_serra: 'contragolpe', barreira_lente: 'bastiao',
  bobina_fole: 'exercito_em_furia', bobina_braco: 'inabalavel', bobina_serra: 'armadilha_viva', bobina_lente: 'legiao',
  fole_braco: 'renascer', fole_serra: 'sangria', fole_lente: 'guardioes', braco_serra: 'matilha', braco_lente: 'peregrino', serra_lente: 'tempestade_de_passos',
};
const COR = { dano: '#e0a2ff', controle: '#a48cff', defesa: '#8fb8ff', cura: '#86e6c4' };
/** A leitura de cada estilo: o que muda na máquina e na chegada dela. */
const GERAIS = {
  canhoneiro: 'Canhoneiro: os golpes da máquina causam até 20% a mais e atravessam parte da resistência.',
  blindado: 'Blindado: a máquina tem até 50% mais vida, e a chegada dela devolve vida a você.',
  engenheiro_de_campo: 'Engenheiro de Campo: a máquina dura até 3 s a mais e luta com até 85% da força quando vazia.',
  mecanico: 'Mecânico: cada golpe da máquina também cura o grupo a até 4 células.',
  sucateiro: 'Sucateiro: a queda da máquina fere em volta, e os destroços ricocheteiam.',
};

for (const o of OBRAS) {
  const [a, b] = o.pecas;
  const chave = `${a}_${b}`;
  const estilos = Object.fromEntries(Object.entries(GERAIS).map(([id, texto]) => [id, { texto: o.estilo.id === id ? `${texto} ${o.estilo.texto}` : texto }]));
  const nomeA = PECA[a][0]; const nomeB = PECA[b][0];
  ult('tecnoartifice', [`construto_${a}`, `construto_${b}`], {
    id: `ob_${chave}`, nome: o.nome, plano: 'chao', onde: 'conjurador', glifo: GLIFO[chave], cor: COR[o.papel], img: `a chegada da ${o.nome}`,
    texto: `${o.sobre} Dura 12 s. As teclas 1 e 2 viram os golpes dela: ${o.textos[0]} ${o.textos[1]} Quem veste leva 10% do dano. Vazia, ela luta sozinha.`,
    narrativa: o.cena, visual: `${o.sobre} ${o.textos[2]}`,
    doa: { [`construto_${a}`]: `${nomeA} ${PECA[a][1]}.`, [`construto_${b}`]: `${nomeB} ${PECA[b][1]}.` },
    principal: emVolta(2, '2d6', [E.empurrao(1)]),
    etapas: [{ nome: 'a runa acende', apos: 900, emSi: true, ...emVolta(2, '1d6') }],
    ataque: 'magico', papel: o.papel, estilos,
    nivel: {
      2: 'A chegada cresce +1 de raio, e os golpes da máquina alcançam 1 célula a mais.', 3: 'A máquina causa, cura e aguenta 15% mais.',
      4: 'A chegada cresce +1 de raio, e os saltos da máquina voltam na metade do tempo.', 5: 'A runa acende uma segunda vez, e a máquina repete o último golpe ao desabar.',
    },
  });
}
