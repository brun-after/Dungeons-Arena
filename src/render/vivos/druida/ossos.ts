// Marco 61 (12/12/2026, D-223): a postura e as proporções das quimeras do Druida. O rig é o do Druida humano (o GLB
// da UAL); cada clipe ganha, por osso, um giro a mais no espaço local do osso (depois da animação) e uma escala, e a
// bacia desce quando as pernas se dobram (o sapo agachado). No rig, cada osso corre ao longo do Y local e o X é o eixo
// do lado: girar a coluna em +X a inclina para a frente; a coxa em -X vai para a frente, a canela em +X dobra o joelho.

import * as THREE from 'three';

export interface AjusteDeOsso {
  /** O giro a mais (rad, X Y Z no espaço local do osso), depois do da animação. */
  giro?: readonly [number, number, number];
  /** A escala (igual nos três eixos: os filhos herdam sem torcer). */
  escala?: number;
}

export interface Postura {
  ossos: Readonly<Record<string, AjusteDeOsso>>;
  /** Quanto a bacia desce (metros do rig), para os pés ficarem no chão com as pernas dobradas. */
  desce?: number;
}

/** Junta posturas (o corpo e o doador): os giros somam e as escalas multiplicam; a descida soma. */
export function juntarPosturas(...lista: readonly Postura[]): Postura {
  const ossos: Record<string, AjusteDeOsso> = {};
  for (const p of lista) {
    for (const [nome, a] of Object.entries(p.ossos)) {
      const antes = ossos[nome];
      const g0 = antes?.giro ?? [0, 0, 0];
      const g1 = a.giro ?? [0, 0, 0];
      ossos[nome] = {
        ...(antes?.giro || a.giro ? { giro: [g0[0] + g1[0], g0[1] + g1[1], g0[2] + g1[2]] as const } : {}),
        ...(antes?.escala !== undefined || a.escala !== undefined ? { escala: (antes?.escala ?? 1) * (a.escala ?? 1) } : {}),
      };
    }
  }
  const desce = lista.reduce((s, p) => s + (p.desce ?? 0), 0);
  return { ossos, ...(desce ? { desce } : {}) };
}

/** O clipe com a postura aplicada (uma cópia; o original fica). */
export function ajustarClipe(c: THREE.AnimationClip, p: Postura): THREE.AnimationClip {
  const novo = c.clone();
  const q = new THREE.Quaternion();
  const extra = new THREE.Quaternion();
  for (const t of novo.tracks) {
    const ponto = t.name.lastIndexOf('.');
    const osso = t.name.slice(0, ponto);
    const prop = t.name.slice(ponto + 1);
    const a = p.ossos[osso];
    const v = t.values;
    if (prop === 'quaternion' && a?.giro) {
      extra.setFromEuler(new THREE.Euler(a.giro[0], a.giro[1], a.giro[2]));
      for (let i = 0; i < v.length; i += 4) {
        q.set(v[i] ?? 0, v[i + 1] ?? 0, v[i + 2] ?? 0, v[i + 3] ?? 1).multiply(extra);
        v[i] = q.x;
        v[i + 1] = q.y;
        v[i + 2] = q.z;
        v[i + 3] = q.w;
      }
    } else if (prop === 'scale' && a?.escala !== undefined) {
      for (let i = 0; i < v.length; i++) v[i] = (v[i] ?? 1) * a.escala;
    } else if (prop === 'position' && p.desce && /^pelvis$/i.test(osso)) {
      // A bacia é filha da raiz, que está deitada (o Z local da raiz é o alto do mundo).
      for (let i = 2; i < v.length; i += 3) v[i] = (v[i] ?? 0) - p.desce;
    }
  }
  return novo;
}
