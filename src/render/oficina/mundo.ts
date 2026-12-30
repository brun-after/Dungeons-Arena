import type { Scene } from 'three';
import type { EstadoJogo } from '../../core/estado';
import { msDe } from '../../core/tempo';
import type { Passagens3d } from '../cena3d/passagens3d';
import { alfaDoDesfeito, DESCONEXAO_MS } from '../movimento/desconexao';
import { montarMesa } from './mesa';

export class MesasNoMundo {
  private mesas = new Map<string, { modelo: ReturnType<typeof montarMesa>; inicio: number; visto: number; desfeita: boolean }>();
  constructor(private cena: Scene, private altura: (x: number, y: number) => number, private po: Passagens3d) {}

  quadro(s: EstadoJogo | null, agora: number, reduzido: boolean) {
    if (!s) return;
    for (const j of s.entidades) {
      if (!j.bancadas) continue;
      for (const b of j.bancadas) {
        const id = j.id + '/' + b.oficio;
        const x = b.x+.32, y = b.y+.32;
        const t = b.interrompida === undefined ? 0 : Math.min(1,msDe(s.tick-b.interrompida)/DESCONEXAO_MS);
        let m = this.mesas.get(id);
        if (!m || (m.desfeita && !t) || m.modelo.raiz.position.x !== x+.5 || m.modelo.raiz.position.z !== y+.5) {
          m?.modelo.destruir();
          const modelo = montarMesa(b.oficio,false);
          modelo.mao.visible = modelo.apoio.visible = false;
          modelo.raiz.position.set(x+.5,this.altura(b.x,b.y),y+.5);
          modelo.raiz.rotation.y = Math.PI/4;
          this.cena.add(modelo.raiz);
          m = { modelo, inicio: agora, visto: agora, desfeita: false };
          this.mesas.set(id,m);
        }
        m.visto = agora;
        m.desfeita = !!t;
        m.modelo.animar(t ? 1200 : agora-m.inicio,reduzido,alfaDoDesfeito(t));
        if (t) this.po.desfazer({ x,y,t,reduzido },.95);
      }
    }
    for (const [id,m] of this.mesas) if (m.visto !== agora) {
      m.modelo.destruir();
      this.mesas.delete(id);
    }
  }

  destruir() {
    for (const m of this.mesas.values()) m.modelo.destruir();
    this.mesas.clear();
  }
}
