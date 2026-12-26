// A skin Muse Elf do arqueiro (21/11/2026), montada a partir das medidas da arte
// (skin-muse-elf-medidas.ts), no mesmo processo da Sombra Rubra: as alturas passam da arte ao rig por marcos (chão,
// joelho, virilha, ombro e queixo) e os tamanhos e o lado usam a altura do rig. O desenho vai espelhado no lado: na
// arte o arco está na mão esquerda, aqui na direita, que é a dos golpes. As peças:
// - o rosto claro com os olhos azuis (skin-muse-elf-rosto.ts), o cabelo louro comprido que desce às costas e voa para o
//   lado livre, e a franja repartida (skin-muse-elf-cabelo.ts);
// - o elmo: o diadema de ouro com a pedra rubra na testa, as asinhas de penas brancas e douradas nas têmporas e a crista;
// - o peitoral de prata com as gavinhas de ouro, as taças azul-aço de borda dourada e os chevrons dourados da barriga;
// - as ombreiras em camadas com os espinhos, as braçadeiras com a ponta no cotovelo e as luvas de ouro;
// - as tassetes curtas de ouro e prata em pontas, a coxa à mostra, a liga escura, a joelheira em ponta, a greva e o pé
//   de placas;
// - a capa de pelo branco aberta na frente, com o forro azul estrelado e a barra em tufos;
// - as quatro asas de gelo de cada lado, translúcidas e estreladas, que flutuam devagar.
// O pano, o cabelo e as asas voam com o vento de skin-pano.ts. A arma é o arco de skin-arco.ts. O corpo do rig fica
// escondido.

import * as THREE from 'three';
import { cabelo, type Cabeca } from './skin-muse-elf-cabelo';
import { altura as alturaNaArte, ASAS, CAPA, lado as ladoNaArte, MARCOS, PECAS, RAIZ_DAS_ASAS, tam } from './skin-muse-elf-medidas';
import { rostoDaMuseElf } from './skin-muse-elf-rosto';
import { materiaisDaMuseElf, type MateriaisDaMuseElf as M } from './skin-muse-elf-texturas';
import type { Ossos, PecaSombria } from './sombrio-base';
import { aoLongo, Corpo, seg, V } from './sombrio-base';
import { eixosDoCorpo, mao, mix, pesosDoManto, suave, type Eixos } from './skin-ceifador';
import { lamina, naDensidadeDoJogo, superficie, type Anel } from './skin-pano';

type Obj = THREE.Object3D;

// ---------- a régua: da arte para o rig ----------
export interface Regua {
  /** A altura do rig de uma altura da arte (y em px), por marcos. */
  y: (yArte: number) => number;
  /** Um tamanho em px da arte no rig. */
  t: (px: number) => number;
  /** O lado de um x da arte no rig (espelhado). */
  x: (xArte: number) => number;
}
function regua(c: Corpo, e: Eixos): Regua {
  const H = c.p('Head').y + 0.225 * c.u;
  const queixo = c.p('Head').y + 0.022 * c.u;
  const marcos: [number, number][] = [
    [0, 0],
    [alturaNaArte(MARCOS.joelho), c.p('calf_l').y],
    [alturaNaArte(MARCOS.virilha), c.p('thigh_l').y],
    [alturaNaArte(MARCOS.ombro), e.topo],
    [alturaNaArte(MARCOS.queixo), queixo],
    [1, queixo + (1 - alturaNaArte(MARCOS.queixo)) * H],
  ];
  return {
    y: (yArte) => {
      const f = alturaNaArte(yArte);
      for (let i = 1; i < marcos.length; i++) {
        const [a0, r0] = marcos[i - 1] as [number, number], [a1, r1] = marcos[i] as [number, number];
        if (f <= a1 || i === marcos.length - 1) return mix(r0, r1, (f - a0) / (a1 - a0));
      }
      return H;
    },
    t: (px) => tam(px) * H,
    x: (xArte) => ladoNaArte(xArte) * H,
  };
}

/** Um tubo pela lista de pontos, com um raio e um osso por ponto de controle (mistura entre eles). */
function tubo(pontos: THREE.Vector3[], raios: number[], ossos: string[], m: THREE.Material, extras: Obj[], achatar = 0.95): void {
  const curva = new THREE.CatmullRomCurve3(pontos);
  const N = 12;
  const aneis: Anel[] = [];
  for (let i = 0; i < N; i++) {
    const f = (i / (N - 1)) * (raios.length - 1);
    const k = Math.min(raios.length - 2, Math.floor(f));
    const rr = mix(raios[k] as number, raios[k + 1] as number, f - k);
    aneis.push({ c: curva.getPointAt(i / (N - 1)), rx: rr, rz: rr * achatar });
  }
  extras.push(superficie({
    aneis, colunas: 18,
    pesos: (i) => {
      const f = (i / (N - 1)) * (ossos.length - 1);
      const k = Math.min(ossos.length - 2, Math.floor(f));
      return [ossos[k] as string, ossos[k + 1] as string, 1 - suave(0.25, 0.75, f - k)];
    },
  }, m));
}

/**
 * A silhueta feminina (22/11/2026): o fator da largura do tronco pela altura. Os ombros e o peito mais estreitos que o
 * perfil comum (eixosDoCorpo, que é o de uma veste larga), a cintura bem fina e o quadril que volta a abrir.
 */
function silhueta(c: Corpo, e: Eixos, R: Regua): (y: number) => number {
  const yCintura = R.y(MARCOS.cintura);
  const cintura = (y: number) => 0.3 * Math.exp(-(((y - yCintura) / (0.075 * c.u)) ** 2));
  const ombros = (y: number) => 0.14 * suave(c.p('spine_03').y, e.topo, y);
  const quadril = (y: number) => 0.1 * Math.exp(-(((y - (e.bacia + 0.02 * c.u)) / (0.06 * c.u)) ** 2));
  return (y) => 0.86 - cintura(y) - ombros(y) + quadril(y);
}

/** Um espinho de ouro: um cone de `de` até a ponta `ate`, preso ao osso. */
function espinho(c: Corpo, de: THREE.Vector3, ate: THREE.Vector3, raio: number, m: THREE.Material, osso: string, extras: Obj[]): void {
  const cone = new THREE.Mesh(new THREE.ConeGeometry(raio, 1, 6), m);
  cone.scale.y = de.distanceTo(ate);
  aoLongo(cone, de, ate, 0.5);
  c.prender(osso, cone, extras);
}

/** O ponto do osso `a` ao osso `b` na altura `y` do rig. */
function naAltura(a: THREE.Vector3, b: THREE.Vector3, y: number): THREE.Vector3 {
  return a.clone().lerp(b, Math.min(1, Math.max(0, (a.y - y) / (a.y - b.y || 1))));
}

// ---------- o corpo: a roupa de baixo, o peitoral e as tassetes ----------
function tronco(c: Corpo, e: Eixos, R: Regua, m: M, extras: Obj[]): void {
  const forma = silhueta(c, e, R);
  const N = 10;
  const aneis: Anel[] = [];
  for (let i = 0; i < N; i++) {
    const y = mix(e.topo, e.bacia - 0.06 * c.u, i / (N - 1));
    // a cintura fina da arte: o tronco afina até a cintura e volta a abrir no quadril
    aneis.push({ c: V(0, y, e.zDe(y)), rx: e.rx(y) * 0.9 * forma(y), rz: e.rz(y) * 0.85 * (0.4 + 0.6 * forma(y)) });
  }
  extras.push(superficie({ aneis, colunas: 24, pesos: pesosDoManto(c, e) }, m.roupa));
  // o pescoço à mostra e o colar de ouro
  const pesc = c.p('neck_01');
  tubo([V(pesc.x, e.topo - 0.02 * c.u, pesc.z), c.p('Head').clone().add(V(0, 0.02 * c.u, -0.005 * c.u))], [0.04 * c.u, 0.036 * c.u], ['neck_01', 'Head'], m.pele, extras);
  const colar = new THREE.Mesh(new THREE.TorusGeometry(0.056 * c.u, 0.008 * c.u, 6, 24), m.ouro);
  colar.rotation.x = Math.PI / 2 - 0.35;
  colar.position.set(pesc.x, e.topo + 0.005 * c.u, pesc.z + 0.012 * c.u);
  c.prender('neck_01', colar, extras);
}

/** O peitoral: a prata da cintura ao peito, as taças de borda dourada e os chevrons de ouro da barriga. */
function peitoral(c: Corpo, e: Eixos, R: Regua, m: M, extras: Obj[]): void {
  const forma = silhueta(c, e, R);
  const N = 11;
  const aneis: Anel[] = [];
  for (let i = 0; i < N; i++) {
    const y = mix(e.topo - 0.035 * c.u, e.bacia - 0.02 * c.u, i / (N - 1));
    aneis.push({ c: V(0, y, e.zDe(y)), rx: e.rx(y) * 0.95 * forma(y), rz: e.rz(y) * 0.9 * (0.4 + 0.6 * forma(y)) });
  }
  // aberto atrás (lá fica a raiz das asas) e com o decote na frente, entre as taças
  extras.push(superficie({
    aneis, colunas: 26, arco: [-Math.PI * 0.35, Math.PI * 1.7],
    descer: (i, _j, a) => (i <= 1 ? 0.05 * c.u * (2 - i) / 2 * Math.exp(-(((a - Math.PI / 2) / 0.3) ** 2)) : 0),
    pesos: pesosDoManto(c, e),
  }, m.peitoral));
  // as taças: meia-esferas azul-aço achatadas, com a borda de ouro
  const raio = R.t(PECAS.taca[2] - PECAS.taca[0]) * 0.5;
  const yT = R.y((PECAS.taca[1] + PECAS.taca[3]) / 2);
  for (const s of [1, -1]) {
    const x = s * Math.abs(R.x((PECAS.taca[0] + PECAS.taca[2]) / 2)) * 1.05;
    const z = e.zDe(yT) + e.rz(yT) * 0.88 - raio * 0.15;
    const g = new THREE.Group();
    g.position.set(x, yT, z);
    g.rotation.set(0.15, s * 0.32, 0);
    const casca = new THREE.Mesh(new THREE.SphereGeometry(raio, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), m.taca);
    casca.rotation.x = Math.PI / 2;
    casca.scale.set(1, 0.55, 0.92);
    g.add(casca);
    const borda = new THREE.Mesh(new THREE.TorusGeometry(raio * 0.98, raio * 0.12, 6, 24), m.ouro);
    borda.scale.set(1, 0.95, 1);
    g.add(borda);
    c.prender('spine_03', g, extras);
  }
  // os chevrons de ouro da barriga: três vês que descem do peito até o quadril, colados no peitoral
  const barriga = PECAS.barriga;
  for (let k = 0; k < 3; k++) {
    const yMeio = R.y(mix(barriga[1], barriga[3], (k + 0.6) / 3)), yLado = yMeio + 0.05 * c.u;
    const largura = R.t(barriga[2] - barriga[0]) * (0.75 - k * 0.12);
    const pts = [-1, -0.5, 0, 0.5, 1].map((s) => {
      const y = mix(yMeio, yLado, Math.abs(s));
      const a = Math.PI / 2 - s * (largura / (e.rx(y) * 0.82));
      return V(Math.cos(a) * e.rx(y) * 0.84, y, e.zDe(y) + Math.sin(a) * e.rz(y) * 0.93);
    });
    const fio = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), 16, 0.011 * c.u, 5, false), k === 1 ? m.ouroEscuro : m.ouro);
    c.prender(k === 2 ? 'spine_01' : 'spine_02', fio, extras);
  }
  // o cinto de ouro no quadril
  const cinto = new THREE.Mesh(new THREE.TorusGeometry(1, 0.014 * c.u, 6, 36), m.ouro);
  cinto.rotation.x = Math.PI / 2;
  cinto.scale.set(e.rx(e.bacia) * 0.92, e.rz(e.bacia) * 0.92, 1);
  cinto.position.set(0, e.bacia + 0.03 * c.u, e.zDe(e.bacia));
  c.prender('pelvis', cinto, extras);
}

/** As tassetes: as placas de prata e, por cima, as de ouro mais compridas, abrindo em pontas sobre o quadril. */
function tassetes(c: Corpo, e: Eixos, R: Regua, m: M, extras: Obj[]): void {
  const y0 = e.bacia + 0.03 * c.u, y1 = e.bacia - R.t(PECAS.tassetes[3] - PECAS.tassetes[1]) * 0.85;
  for (const [mat, comprido, giro, folga] of [[m.placa, 1, 0.31, 1.0], [m.ouro, 0.7, 0, 1.06]] as const) {
    const N = 6;
    const aneis: Anel[] = [];
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      const y = mix(y0, mix(y0, y1, comprido), t);
      const r = (1.02 + t * 0.32) * folga;
      aneis.push({ c: V(0, y, e.zDe(e.bacia) + 0.01 * c.u), rx: e.rx(e.bacia) * 0.86 * r, rz: e.rz(e.bacia) * 0.95 * r });
    }
    extras.push(superficie({
      aneis, colunas: 40, arco: [-0.45, Math.PI + 0.9],
      // as pontas: cinco placas por cima, cada uma descendo em ponta no meio
      descer: (i, _j, a) => (Math.pow(1 - Math.abs(Math.sin((a + giro) * 2.5)), 2) - 0.6) * 0.08 * c.u * (i / (N - 1)) * comprido,
      pesos: pesosDoManto(c, e),
    }, mat));
  }
}

// ---------- os braços ----------
function bracos(c: Corpo, R: Regua, m: M, extras: Obj[]): void {
  const rBraco = R.t(PECAS.bracadeira[2] - PECAS.bracadeira[0]) * 0.27;
  for (const lado of ['l', 'r'] as const) {
    const ombro = c.p(`upperarm_${lado}`), cot = c.p(`lowerarm_${lado}`), pulso = c.p(`hand_${lado}`);
    const fora = lado === 'l' ? 1 : -1;
    tubo([ombro.clone().add(V(0, 0.03 * c.u, 0)), ombro.clone().lerp(cot, 0.5), cot, cot.clone().lerp(pulso, 0.5), pulso],
      [rBraco * 1.25, rBraco * 1.05, rBraco * 0.95, rBraco * 0.85, rBraco * 0.75],
      [`upperarm_${lado}`, `upperarm_${lado}`, `lowerarm_${lado}`, `lowerarm_${lado}`, `hand_${lado}`], m.roupa, extras);
    // a braçadeira: do cotovelo ao pulso, abrindo na boca, com a ponta para trás do cotovelo
    const b0 = cot.clone().lerp(pulso, 0.05), b1 = pulso.clone().lerp(cot, 0.02);
    tubo([b0, b0.clone().lerp(b1, 0.5), b1], [rBraco * 1.35, rBraco * 1.2, rBraco * 1.45], [`lowerarm_${lado}`, `lowerarm_${lado}`, `lowerarm_${lado}`], m.placa, extras);
    const eixo = pulso.clone().sub(cot).normalize();
    espinho(c, cot.clone().addScaledVector(eixo, 0.04 * c.u), cot.clone().addScaledVector(eixo, -0.07 * c.u).add(V(fora * 0.03 * c.u, 0.01 * c.u, -0.03 * c.u)), rBraco * 0.55, m.ouro, `lowerarm_${lado}`, extras);
    for (const t of [0.35, 0.7]) {
      const p = cot.clone().lerp(pulso, t);
      const aro = new THREE.Mesh(new THREE.TorusGeometry(rBraco * (1.24 + t * 0.15), rBraco * 0.12, 5, 18), m.ouro);
      aro.position.copy(p);
      aro.quaternion.setFromUnitVectors(V(0, 0, 1), eixo);
      c.prender(`lowerarm_${lado}`, aro, extras);
    }
    // a luva de ouro
    mao(c, lado, { osso: m.ouro }, extras, 1.6);
    const dedos = c.p(`middle_01_${lado}`);
    const dorso = new THREE.Mesh(new THREE.BoxGeometry(rBraco * 1.7, 1, rBraco * 0.7), m.ouro);
    dorso.scale.y = pulso.distanceTo(dedos) * 1.05;
    aoLongo(dorso, pulso, dedos, 0.5);
    c.prender(`hand_${lado}`, dorso, extras);
  }
}

/** As ombreiras: três cascas sobrepostas (prata, ouro, prata) que descem pelo braço, e os espinhos para cima e para fora. */
function ombreiras(c: Corpo, R: Regua, m: M, extras: Obj[]): void {
  // 22/11/2026: menores e com espinhos curtos (as grandes deixavam os ombros largos, masculinos)
  const raio = R.t(PECAS.ombreira[2] - PECAS.ombreira[0]) * 0.38;
  const esp = R.t(PECAS.espinhoDaOmbreira[3] - PECAS.espinhoDaOmbreira[1]) * 0.6;
  for (const lado of ['l', 'r'] as const) {
    const ombro = c.p(`upperarm_${lado}`), cot = c.p(`lowerarm_${lado}`);
    const fora = lado === 'l' ? 1 : -1;
    const eixo = cot.clone().sub(ombro).normalize();
    for (let k = 0; k < 3; k++) {
      const casca = new THREE.Mesh(new THREE.SphereGeometry(raio * (1 - k * 0.1), 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), k === 1 ? m.ouro : m.placa);
      casca.scale.set(1, 0.75, 0.95);
      const p = ombro.clone().addScaledVector(eixo, raio * (0.05 + k * 0.42)).add(V(fora * 0.01 * c.u, raio * 0.15, 0));
      casca.position.copy(p);
      casca.quaternion.setFromUnitVectors(V(0, 1, 0), V(fora * 0.55, 1, 0).normalize());
      c.prender(`upperarm_${lado}`, casca, extras);
    }
    const topo = ombro.clone().add(V(fora * raio * 0.25, raio * 0.6, 0));
    espinho(c, topo, topo.clone().add(V(fora * esp * 0.35, esp, -esp * 0.1)), raio * 0.18, m.ouro, `upperarm_${lado}`, extras);
    const lateral = ombro.clone().add(V(fora * raio * 0.75, raio * 0.25, 0.01 * c.u));
    espinho(c, lateral, lateral.clone().add(V(fora * esp * 0.8, esp * 0.45, -esp * 0.15)), raio * 0.15, m.ouro, `upperarm_${lado}`, extras);
  }
}

// ---------- as pernas ----------
function pernas(c: Corpo, R: Regua, m: M, extras: Obj[]): void {
  const largura = (k: readonly [number, number, number, number]) => R.t(k[2] - k[0]);
  // 22/11/2026: as pernas finas, a coxa que afina até o joelho e o pé miúdo
  const rCoxa = largura(PECAS.coxa) * 0.25, rCanela = largura(PECAS.greva) * 0.26, rPe = largura(PECAS.pe) * 0.3;
  const yLiga = R.y(PECAS.coxa[3]), yGreva = R.y(PECAS.joelheira[1]);
  for (const lado of ['l', 'r'] as const) {
    const quadril = c.p(`thigh_${lado}`), joelho = c.p(`calf_${lado}`), tornozelo = c.p(`foot_${lado}`), bola = c.p(`ball_${lado}`);
    // a coxa à mostra até a liga escura
    const liga = naAltura(quadril, joelho, yLiga);
    tubo([quadril.clone().add(V(0, 0.04 * c.u, 0)), quadril.clone().lerp(liga, 0.5), liga], [rCoxa * 1.05, rCoxa, rCoxa * 0.92], [`thigh_${lado}`, `thigh_${lado}`, `thigh_${lado}`], m.pele, extras);
    const fimDaLiga = naAltura(quadril, joelho, yLiga - 0.035 * c.u);
    tubo([liga.clone().add(V(0, 0.01 * c.u, 0)), fimDaLiga], [rCoxa * 0.98, rCoxa * 0.95], [`thigh_${lado}`, `thigh_${lado}`], m.liga, extras);
    // a perna de prata: da liga ao tornozelo, com a greva que alarga na canela
    const inicio = naAltura(quadril, joelho, yGreva);
    tubo([fimDaLiga, inicio, joelho, joelho.clone().lerp(tornozelo, 0.45), tornozelo],
      [rCoxa * 0.94, rCoxa * 0.86, rCanela * 1.08, rCanela * 1.05, rCanela * 0.78],
      [`thigh_${lado}`, `thigh_${lado}`, `calf_${lado}`, `calf_${lado}`, `foot_${lado}`], m.placa, extras);
    // a joelheira de ouro em ponta para cima e para baixo, e as aletas dos lados
    const frente = V(0, 0, 1);
    const yj = R.y((PECAS.joelheira[1] + PECAS.joelheira[3]) / 2);
    const pj = naAltura(quadril, tornozelo, yj).add(frente.clone().multiplyScalar(rCanela * 1.05));
    const altoJ = R.t(PECAS.joelheira[3] - PECAS.joelheira[1]);
    for (const s of [1, -1]) {
      espinho(c, pj, pj.clone().add(V(0, s * altoJ * 0.55, s > 0 ? -0.004 * c.u : 0.008 * c.u)), rCanela * 0.75, m.ouro, `calf_${lado}`, extras);
      espinho(c, pj.clone().add(V(s * rCanela * 0.6, 0.01 * c.u, -rCanela * 0.4)), pj.clone().add(V(s * rCanela * 1.6, altoJ * 0.25, -rCanela * 0.9)), rCanela * 0.3, m.ouroEscuro, `calf_${lado}`, extras);
    }
    // as tiras de ouro da greva
    for (const t of [0.3, 0.65]) {
      const p = joelho.clone().lerp(tornozelo, t);
      const aro = new THREE.Mesh(new THREE.TorusGeometry(rCanela * (1.12 - t * 0.2), rCanela * 0.1, 5, 18), m.ouro);
      aro.position.copy(p);
      aro.quaternion.setFromUnitVectors(V(0, 0, 1), tornozelo.clone().sub(joelho).normalize());
      c.prender(`calf_${lado}`, aro, extras);
    }
    // o pé de placas em ponta, de ouro
    const ponta = bola.clone().add(bola.clone().sub(tornozelo).setY(0).normalize().multiplyScalar(rPe * 1.6)).setY(0.01 * c.u);
    tubo([tornozelo.clone().add(V(0, 0.03 * c.u, 0)), tornozelo.clone().lerp(bola, 0.5).setY(0.04 * c.u), bola.clone().setY(0.03 * c.u), ponta],
      [rPe * 1.05, rPe * 0.95, rPe * 0.7, rPe * 0.1], [`foot_${lado}`, `foot_${lado}`, `ball_${lado}`, `ball_${lado}`], m.ouro, extras, 0.8);
  }
}

// ---------- a capa de pelo ----------
/**
 * A capa de pelo: da cintura de trás até a barra (CAPA), aberta na frente num leque de 240° (os lados e as costas),
 * com o pelo branco por fora e o forro azul de gelo por dentro. A barra se desfaz em tufos (o recorte do material).
 */
function capa(c: Corpo, e: Eixos, R: Regua, m: M, extras: Obj[]): void {
  const yCima = R.y(CAPA.cintura), yBarra = R.y(CAPA.barra);
  const N = 12, LEQUE = (Math.PI * 4) / 3, a0 = Math.PI / 2 + LEQUE / 4;
  const aneis: Anel[] = [];
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const y = mix(yCima, yBarra, t);
    const r = R.t(mix(CAPA.larguraEmCima, CAPA.larguraEmbaixo, Math.pow(t, 0.8))) / 2;
    aneis.push({ c: V(0, y, e.zDe(e.bacia) - 0.03 * c.u - t * 0.05 * c.u), rx: r, rz: r * 0.8 });
  }
  const opcoes = {
    aneis, colunas: 44, arco: [a0, LEQUE] as const,
    ruga: (i: number, _j: number, a: number) => 1 + Math.sin(a * 8 + i * 0.4) * 0.05 * (i / (N - 1)),
    solto: (i: number) => Math.pow(i / (N - 1), 1.2) * 0.95,
    pesos: pesosDoManto(c, e),
  };
  // a face de trás da malha fica para fora (o pelo) e a da frente, para o corpo (o forro)
  const fora = superficie(opcoes, m.pelo);
  (fora.material as THREE.MeshStandardMaterial).side = THREE.BackSide;
  const dentro = superficie(opcoes, m.forro);
  (dentro.material as THREE.MeshStandardMaterial).side = THREE.FrontSide;
  extras.push(fora, dentro);
}

// ---------- as asas de gelo ----------
/** O quanto as asas encolhem em relação à arte (no jogo, a envergadura inteira passaria do quadrinho). */
const ASAS_MENORES = 0.82;

function asas(c: Corpo, e: Eixos, R: Regua, m: M, extras: Obj[]): void {
  const s3 = c.p('spine_03');
  const raiz = V(0, R.y(RAIZ_DAS_ASAS[1]), s3.z - e.rz(s3.y) * 0.75);
  for (const s of [1, -1]) {
    ASAS.forEach((asa, k) => {
      // cada ponto da arte: o lado (espelhado para o outro lado), a altura e o recuo para trás (as asas abrem para as costas)
      const ponto = ([x, y]: readonly [number, number]) => {
        const p = V(s * Math.abs(R.x(x)), R.y(y), raiz.z);
        p.sub(raiz).multiplyScalar(ASAS_MENORES).add(raiz);
        p.z -= Math.abs(p.x) * (0.55 + k * 0.08) + 0.02 * c.u;
        return p;
      };
      const malha = lamina({
        estacoes: asa.map(([i, o]) => ({ i: ponto(i), o: ponto(o) })),
        colunas: 6,
        barriga: 0.06,
        dobra: (t, u) => V(0, 0, Math.sin(u * Math.PI) * 0.012 * c.u * t),
        solto: (t) => Math.pow(t, 1.3) * 0.35,
        pesos: () => ['spine_03', 'spine_03', 1],
      }, m.asa);
      // 22/11/2026: o bater (skin-pano.ts `batente`): cada asa gira em volta da raiz dela, no eixo de pé (o sentido diz o
      // lado), e as de baixo batem um pouco depois das de cima
      const qtd = malha.geometry.getAttribute('position').count;
      const centro = new Float32Array(qtd * 3), deriva = new Float32Array(qtd * 4);
      const pivo = ponto(asa[0]?.[0] ?? RAIZ_DAS_ASAS).lerp(ponto(asa[0]?.[1] ?? RAIZ_DAS_ASAS), 0.5);
      for (let q = 0; q < qtd; q++) {
        centro.set([pivo.x, pivo.y, pivo.z], q * 3);
        deriva.set([0.12 * s, s, 0, -k * 0.45], q * 4);
      }
      malha.geometry.setAttribute('centro', new THREE.BufferAttribute(centro, 3));
      malha.geometry.setAttribute('deriva', new THREE.BufferAttribute(deriva, 4));
      extras.push(malha);
    });
  }
}

// ---------- a cabeça, o cabelo e o elmo ----------
/** A cabeça: o crânio de cabelo, recuado, e na frente o rosto numa superfície só (skin-muse-elf-rosto.ts, D-250). */
function cabeca(c: Corpo, R: Regua, m: M, extras: Obj[]): Cabeca {
  const cab = c.p('Head');
  const raio = R.t(PECAS.cabeca[2] - PECAS.cabeca[0]) * 0.5;
  const centro = V(cab.x, (R.y(MARCOS.queixo) + R.y(PECAS.cabeca[1])) / 2 - 0.03 * c.u, cab.z + 0.012 * c.u);
  const g = new THREE.Group();
  g.position.copy(centro);
  const cranio = new THREE.Mesh(new THREE.SphereGeometry(raio, seg(28, 16), seg(18, 10)), m.cranio);
  // acaba na altura da boca: mais embaixo ele aparecia dos lados do queixo
  cranio.scale.set(0.82, 0.8, 0.84);
  cranio.position.set(0, raio * 0.26, -raio * 0.2);
  g.add(cranio, rostoDaMuseElf(raio));
  c.prender('Head', g, extras);
  return { centro, raio };
}

/** O elmo: o diadema de ouro na testa com a pedra rubra, a ponta do meio, a crista e as asinhas de penas das têmporas. */
function elmo(c: Corpo, R: Regua, m: M, h: Cabeca, extras: Obj[]): void {
  const { centro, raio } = h;
  const g = new THREE.Group();
  g.position.copy(centro);
  const yTesta = R.y(MARCOS.testa) - centro.y;
  // o diadema: a faixa em arco na frente e nos lados, sobre a franja
  const faixa = new THREE.Mesh(new THREE.TorusGeometry(raio * 1.08, raio * 0.07, 6, 30, Math.PI * 1.25), m.ouro);
  // o arco do toro começa em +x; girado para o plano do chão, a frente (+z) é o meio dele, e a frente desce um pouco
  faixa.rotation.set(Math.PI / 2 + 0.2, 0, -Math.PI * 0.125);
  faixa.scale.set(0.92, 1, 1);
  faixa.position.set(0, yTesta + raio * 0.08, 0);
  g.add(faixa);
  // a placa do meio, em ponta para baixo sobre a testa, e a pedra rubra
  const frente = V(0, yTesta + raio * 0.02, raio * 1.06);
  const placa = new THREE.Mesh(new THREE.ConeGeometry(raio * 0.2, raio * 0.5, 4), m.ouro);
  placa.position.copy(frente).add(V(0, raio * 0.05, 0));
  placa.rotation.set(Math.PI + 0.2, Math.PI / 4, 0);
  placa.scale.set(1, 1, 0.35);
  g.add(placa);
  const pedra = new THREE.Mesh(new THREE.SphereGeometry(R.t(PECAS.pedra[2] - PECAS.pedra[0]) * 0.45, 12, 10), m.pedra);
  pedra.scale.set(0.8, 1.1, 0.6);
  pedra.position.copy(frente).add(V(0, raio * 0.12, raio * 0.06));
  g.add(pedra);
  // a crista: a lâmina de ouro que sobe da testa e corre por cima da cabeça
  const crista = new THREE.Mesh(new THREE.ConeGeometry(raio * 0.16, raio * 0.75, 4), m.ouro);
  crista.position.set(0, raio * 1.05, raio * 0.45);
  crista.rotation.set(-0.5, Math.PI / 4, 0);
  crista.scale.set(1, 1, 0.3);
  g.add(crista);
  // as asinhas das têmporas: cinco penas em leque, as de fora de ouro e as de dentro brancas, para cima e para trás
  const comp = R.t(PECAS.asaDoElmo[3] - PECAS.asaDoElmo[1]);
  for (const s of [1, -1]) {
    const base = V(s * raio * 0.95, yTesta + raio * 0.2, -raio * 0.05);
    for (let k = 0; k < 6; k++) {
      const ouro = k >= 4, l = comp * (ouro ? 0.55 : 1 - k * 0.12);
      const pena = new THREE.Mesh(new THREE.ConeGeometry(raio * (ouro ? 0.16 : 0.24), l, 4), ouro ? m.ouro : m.penas);
      pena.geometry.translate(0, l / 2, 0);
      pena.position.copy(base).add(V(s * k * 0.003 * c.u, -k * 0.006 * c.u, -k * 0.01 * c.u));
      pena.rotation.set(-0.25 - (ouro ? (k - 4) * 0.5 : k * 0.28), 0, -s * (ouro ? 0.15 : 0.38 + k * 0.1));
      pena.scale.set(1, 1, 0.22);
      g.add(pena);
    }
  }
  c.prender('Head', g, extras);
}

/** A veste inteira da skin; o palco esconde o corpo do rig (`esconder`) e põe o arco na mão direita. */
export function vesteDaMuseElf(ossos: Ossos): PecaSombria {
  const c = new Corpo(ossos);
  const e = eixosDoCorpo(c);
  const R = regua(c, e);
  const m = materiaisDaMuseElf();
  const extras: Obj[] = [];
  naDensidadeDoJogo(() => {
    tronco(c, e, R, m, extras);
    peitoral(c, e, R, m, extras);
    tassetes(c, e, R, m, extras);
    bracos(c, R, m, extras);
    ombreiras(c, R, m, extras);
    pernas(c, R, m, extras);
    capa(c, e, R, m, extras);
    asas(c, e, R, m, extras);
    const h = cabeca(c, R, m, extras);
    cabelo(c, e, R, m, h, extras);
    elmo(c, R, m, h, extras);
  });
  return { extras, esconder: '.' };
}
