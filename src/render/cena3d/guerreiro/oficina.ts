// As peças do Guerreiro juntas (26/12/2026, D-254): a bancada comum (bancada.ts) e o que é só dele, os escudos, a lâmina
// tomada e as rachaduras.

import type * as THREE from 'three';
import type { AlturaDoChao3d } from '../chao-elemental3d';
import type { Destrocos3d } from '../destrocos3d';
import { Bancada } from './bancada';
import { Escudos } from './escudos';
import { Laminas } from './laminas';
import { Rachaduras } from './rachaduras';

export { entre, solta, sorte } from './bancada';

export class Oficina extends Bancada {
  readonly escudos: Escudos;
  readonly laminas: Laminas;
  readonly rachaduras: Rachaduras;

  constructor(cena: THREE.Object3D, altura: AlturaDoChao3d, destrocos: Pick<Destrocos3d, 'desenhar'>) {
    super(cena, altura, destrocos);
    this.escudos = new Escudos(cena, this.relogio);
    this.laminas = new Laminas(cena, this.relogio);
    this.rachaduras = new Rachaduras(cena, this.relogio, altura);
  }

  override terminar(): void {
    super.terminar();
    for (const p of [this.escudos, this.laminas, this.rachaduras]) p.quadro();
  }

  override destruir(): void {
    super.destruir();
    for (const p of [this.escudos, this.laminas, this.rachaduras]) p.destruir();
  }
}
