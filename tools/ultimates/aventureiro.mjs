// A ultimate do Druida (o id técnico continua `aventureiro`): marco 61 (12/12/2026, D-222). No lugar das 21 por par
// (marco 59, D-214), uma só, a Forma Primordial: o círculo cresce em volta dele e a forma atual vira a fera primordial,
// humanoide e gigante (o lobo, o lobisomem; o urso, o homem-urso...), pelo efeito `forma_primordial`
// (combat/druida/gigante.ts). O que cada fera faz gigante fica em data/druida.json (`gigante`).
import { ult, emVolta, E } from './base.mjs';

const primordial = { tipo: 'forma_primordial', duracaoMs: 12000, em: 'conjurador' };

ult('aventureiro', null, {
  id: 'forma_primordial', nome: 'Forma Primordial', plano: 'chao', onde: 'conjurador', glifo: 'matilha', cor: '#7fae6a', img: 'a Fera Primordial',
  conjuracaoMs: 2000,
  texto: 'O círculo cresce em volta do Druida e a forma dele vira a fera primordial, gigante e de pé: o lobo, um lobisomem; o urso, um homem-urso. Por 12 s ela bate mais e o corpo dela fere, prende ou cura em volta.',
  narrativa: 'Toda fera que ele veste tem um ancestral. Por um instante, é o ancestral que veste o Druida.',
  visual: 'Raízes e runas sobem do círculo e envolvem o corpo, que cresce e se ergue nas patas de trás até ficar duas vezes mais alto; a armadura estoura em fragmentos presos ao pelo, às penas e às placas.',
  doa: {},
  papel: 'dano',
  principal: emVolta(2, '3d6', [E.empurrao(2), primordial]),
  estilos: {
    mestre_de_feras: { eixo: 'invocacao', texto: 'Feras: a fera primordial chega com fúria (+20% de dano por 8 s).', efeitos: [E.bonus(20, 8000, 'conjurador')] },
  },
});
