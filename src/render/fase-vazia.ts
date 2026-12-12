// A fase vazia (marco 55, D-208; saiu de ui/atlas-na-cena.ts em 10/12/2026, D-221): o que a cena 2D recebe quando o
// chão e o que fica em pé são de outra camada (as regiões do Mundo contínuo, ou a cena 3D embaixo). Pura.

import { codigoDeTipo, type Fase } from '../world/fase';

/** Uma fase de 1×1 vazia com os dados de `fase` (o que a cena 2D desenharia da fase inteira fica com outra camada). */
export function faseVaziaDe(fase: Fase): Fase {
  return {
    ...fase,
    largura: 1,
    altura: 1,
    celulas: new Uint8Array([codigoDeTipo('vazio')]),
    spawns: [],
    inimigos: [],
    objetos: [],
    ambientes: [],
    refugios: [],
    estruturas: [],
    matas: [],
    ninhos: [],
    cenario: [],
    telhados: [],
    alturas: new Uint8Array(1),
    obstaculos: new Uint8Array(1),
  };
}
