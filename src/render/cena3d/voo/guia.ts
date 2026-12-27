// Por onde a ponta anda (27/12/2026, D-255). A simulação diz onde o tiro está de tanto em tanto; a guia segue com a velocidade
// dele entre um aviso e outro e corrige aos poucos, para a haste não receber trancos que não existem. Só números.

import { soma, unidade, type P3 } from './fisica';

const CORRIGE = 18;

export class Guia {
  p: P3;
  v: P3;
  private visto: P3;
  private parado = 0;

  /** `v`: a velocidade com que já sai (células por segundo); sem ela a ponta começaria atrasada. */
  constructor(onde: P3, v: P3 = { x: 0, y: 0, z: 0 }) {
    this.v = { ...v };
    this.p = { ...onde };
    this.visto = { ...onde };
  }

  /** `onde`: o último lugar que a simulação deu; `dt`: segundos desde o quadro anterior. */
  seguir(onde: P3, dt: number): P3 {
    if (dt <= 0) return this.p;
    this.parado += dt;
    const anda = { x: onde.x - this.visto.x, y: onde.y - this.visto.y, z: onde.z - this.visto.z };
    if (Math.hypot(anda.x, anda.y, anda.z) > 1e-4) {
      const k = 1 / this.parado, mistura = Math.min(1, dt * 24);
      this.v = soma({ x: this.v.x * (1 - mistura), y: this.v.y * (1 - mistura), z: this.v.z * (1 - mistura) }, anda, k * mistura);
      this.visto = { ...onde };
      this.parado = 0;
    } else if (this.parado > 0.2) this.v = { x: 0, y: 0, z: 0 };
    // Entre os avisos a ponta segue sozinha, nunca além de um décimo de segundo.
    const adiante = soma(onde, this.v, Math.min(0.1, this.parado)), k = 1 - Math.exp(-CORRIGE * dt);
    this.p = soma(this.p, this.v, dt);
    this.p = soma(this.p, { x: adiante.x - this.p.x, y: adiante.y - this.p.y, z: adiante.z - this.p.z }, k);
    return this.p;
  }

  rumo(reserva: P3): P3 {
    return Math.hypot(this.v.x, this.v.y, this.v.z) > 0.4 ? unidade(this.v) : reserva;
  }
}
