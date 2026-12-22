import { Mesh, MeshBasicMaterial } from 'three';
import { ALTURA_MAGO, alturaDoGolem } from '../altura-golem';
import type { Golem } from '../../combat/mago';
import { msDe } from '../../core/tempo';
import { Transformacao3d } from '../cena3d/transformacao3d';
import type { PedidoVivo } from './classes-vivas';
import type { Ator } from './elenco-vivo';

// Só o sagrado é uma aparição do próprio Mago. Os outros nascem da matéria.
export function pedidoDoGolem(g: Golem, tick: number, reduzido: boolean): PedidoVivo | null {
  if (g.elemento !== 'sagrado') return null;
  const d = g.ataque === undefined || reduzido ? Infinity : msDe(tick-g.ataque);
  const atacando = d < 490;
  const anda = g.movimento !== undefined && !reduzido && msDe(tick-g.movimento) < 180;
  return {
    id: g.corpoId, modelo: 'mago', golem: alturaDoGolem(g), pecas: {},
    arma: { modelo: 'espada', grau: 3 }, secundaria: null,
    estado: atacando ? 'golpeCorte' : anda ? 'andar' : 'parado',
    tempoMs: reduzido ? 350 : msDe(tick-g.inicio), fracao: atacando ? d/490 : 0,
    angulo: g.direcao ?? Math.PI/4,
    golpe: atacando ? { desdeMs:d, preparo:null, comPreparo:false, variacao:g.id%2 } : undefined,
  };
}

/** A própria malha articulada recebe a matéria da Forja. Cada ator tem os seus
 * uniformes e compartilha o programa de shader, o GLB e os clipes já carregados. */
export function vestirGolem(a: Ator, altura: number, tempoMs: number) {
  if (!a.forja) {
    const forja = new Transformacao3d(true);
    a.forja = forja;
    a.raiz.traverse(o => {
      if (o instanceof Mesh) o.material = forja.material;
    });
    const espada = a.extras.find(o => o.name === 'arma-equipada-r');
    if (espada) {
      const luz = new MeshBasicMaterial({ color:0xfff7b7, toneMapped:false });
      a.panos.push(luz);
      espada.scale.multiplyScalar(1.3);
      espada.traverse(o => {
        if (o instanceof Mesh) o.material = luz;
      });
    }
  }
  a.raiz.scale.setScalar(a.base.escala * altura / ALTURA_MAGO);
  a.forja.preparar(a.raiz,{ a:6, b:-1, forca:1, cheia:true },altura,tempoMs/1000);
}
