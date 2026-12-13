// Marco 61 (12/12/2026, D-223): as cinco formas animais do Druida que não vieram das feras do Aventureiro (o lobo e o
// urso estão em feras-vivas.ts): o falcão, o sapo gigante, o tatu, a revoada de corvos e o cervo. Peças rígidas em pivôs
// `f_*`, animadas por estado como as feras (`animar(estado, f)`) e assadas em clipes; olham para +z. Cada uma leva a
// marca do Druida acesa (é ele, transformado). Os números são do tamanho do corpo, não de jogo.

import * as THREE from 'three';
import { asaDeCorvo, cabecaAnimal, plumagem, sombraDeCorvos } from './silhuetas';
import { Escultura } from './escultura';
import { bola, ciclo, em, marcaDoDruida, mat, pernas, pivo, suave, type Fera } from '../feras-vivas';

const OLHO = (cor = 0xffc04a) => mat(cor, { emissive: cor, emissiveIntensity: 0.9, roughness: 0.2 });

/** Uma asa de penas em duas partes (o braço e a ponta), presa em `ombro`; devolve as duas para o bater. */
function asa(ombro: THREE.Group, lado: number): THREE.Group {
  plumagem(ombro, lado, false);
  const ponta = pivo(`ponta${lado > 0 ? 'D' : 'E'}`, ombro, lado * 0.49, 0, 0);
  plumagem(ponta, lado, true);
  return ponta;
}

/**
 * O falcão do Druida: grande (a envergadura de um homem), pardo de peito claro e riscado, o bico de gancho amarelo e as
 * garras abertas. Paira batendo as asas; no golpe mergulha com as garras na frente, varre com as asas e bica.
 */
export function falcaoDruida(): Fera {
  const grupo = new THREE.Group();
  const raiz = pivo('raiz', grupo);
  const corpo = pivo('corpo', raiz, 0, 0.72, 0);
  const peito = new Escultura();
  peito.perfil(0x695343, [[-0.371, 0, 0, 0], [-0.212, 0.016, 0.119, 0.115], [0.012, -0.018, 0.186, 0.214],
    [0.135, -0.03, 0.171, 0.224], [0.246, 0.038, 0.139, 0.179], [0.331, 0.089, 0, 0]]);
  for (let i = 0; i < 52; i++) {
    const t = i / 52, ang = i * 2.4;
    const x = Math.sin(ang), z = Math.cos(ang);
    const r = 0.182 - 0.062 * Math.cos(t * Math.PI * 1.74);
    const y = 0.142 - t * 0.28;
    const tom = z > 0 ? i % 3 ? 0xc2b093 : 0x6a5141 : i % 2 ? 0x463731 : 0x775f4a;
    peito.arco(tom, [x * r * 0.61, y + 0.058, z * r * 0.79 + 0.115], [x * r, y, z * r + 0.121],
      [x * r * 0.69, y - 0.132, z * r * 0.83 + 0.048], 0.042, 0.016);
  }
  peito.montar(corpo);
  const cabeca = pivo('cabeca', corpo, 0, 0.149, 0.297);
  cabecaAnimal(cabeca, 'falcao', 0.98);
  marcaDoDruida(cabeca, 0.096, 0.095, 0.141);
  const cauda = pivo('cauda', corpo, 0, 0, -0.25);
  const leque = new Escultura();
  for (let i = -4; i <= 4; i++) leque.arco(i % 2 ? 0x453934 : 0x7c6752, [i * 0.012, 0, 0], [i * 0.033, 0.035, -0.13], [i * 0.054, -0.04, -0.396 + Math.abs(i) * 0.019], 0.037, 0.012);
  leque.montar(cauda);
  const ombroE = pivo('ombroE', corpo, -0.1, 0.06, 0.04);
  const ombroD = pivo('ombroD', corpo, 0.1, 0.06, 0.04);
  const pontaE = asa(ombroE, -1);
  const pontaD = asa(ombroD, 1);
  const garras: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const perna = pivo(`perna${s > 0 ? 'D' : 'E'}`, corpo, s * 0.084, -0.19, 0.083);
    const pata = new Escultura();
    pata.arco(0x846239, [0, 0.09, 0], [0, -0.092, 0], [0, -0.174, 0.01], 0.037, 0.033, 0.49);
    for (const lado of [-1, 0, 1]) {
      const x = lado * 0.058;
      pata.arco(0xc6933a, [0, -0.162, 0.01], [x, -0.15, 0.079], [x, -0.178, 0.116], 0.019, 0.017, 0.53);
      pata.arco(0x29211c, [x, -0.178, 0.111], [x, -0.181, 0.159], [x, -0.236, 0.131], 0.012);
    }
    pata.montar(perna);
    garras.push(perna);
  }
  return {
    grupo,
    animar(estado, f) {
      raiz.position.set(0, 0, 0);
      raiz.rotation.set(0, 0, 0);
      corpo.position.set(0, 0.72, 0);
      corpo.rotation.set(0, 0, 0);
      cabeca.rotation.set(0, 0, 0);
      cauda.rotation.set(0, 0, 0);
      for (const g of garras) g.rotation.set(0.5, 0, 0);
      const bater = (amplo: number, fase = 0) => {
        const v = ciclo(f, fase);
        ombroE.rotation.set(0, 0, -amplo * v);
        ombroD.rotation.set(0, 0, amplo * v);
        pontaE.rotation.set(0, 0, -amplo * 0.6 * ciclo(f, fase - 0.6));
        pontaD.rotation.set(0, 0, amplo * 0.6 * ciclo(f, fase - 0.6));
      };
      if (estado === 'parado') {
        bater(0.55);
        ombroE.rotation.z -= 0.57;
        ombroD.rotation.z += 0.57;
        corpo.rotation.x = -0.28;
        corpo.position.y = 0.72 + 0.04 * ciclo(f, Math.PI / 2);
        cabeca.rotation.y = 0.35 * ciclo(f * 0.5);
      } else if (estado === 'andar' || estado === 'correr') {
        const rapido = estado === 'correr';
        bater(rapido ? 0.9 : 0.6);
        corpo.rotation.x = rapido ? 0.35 : 0.18;
        corpo.position.y = 0.72 + 0.05 * ciclo(f, Math.PI / 2);
        for (const g of garras) g.rotation.x = 1.1;
      } else if (estado === 'golpe') {
        // O mergulho: sobe, fecha as asas e cai com as garras na frente.
        const sobe = f < 0.35 ? suave(f / 0.35) : 0;
        const cai = f < 0.35 ? 0 : Math.sin(((f - 0.35) / 0.65) * Math.PI);
        corpo.position.y = 0.72 + 0.25 * sobe - 0.3 * cai;
        corpo.position.z = 0.25 * cai;
        corpo.rotation.x = 0.9 * cai - 0.3 * sobe;
        ombroE.rotation.set(0, 0.9 * cai, -0.4 + 0.6 * sobe);
        ombroD.rotation.set(0, -0.9 * cai, 0.4 - 0.6 * sobe);
        pontaE.rotation.set(0, 0, 0);
        pontaD.rotation.set(0, 0, 0);
        for (const g of garras) g.rotation.x = -1.2 * cai;
      } else if (estado === 'golpe2') {
        // A asa que varre: as duas vêm para a frente juntas e empurram.
        const k = Math.sin(Math.min(1, f / 0.7) * Math.PI);
        ombroE.rotation.set(0, -1.1 * k, -0.2);
        ombroD.rotation.set(0, 1.1 * k, 0.2);
        pontaE.rotation.set(0, -0.6 * k, 0);
        pontaD.rotation.set(0, 0.6 * k, 0);
        corpo.rotation.x = -0.25 * k;
      } else if (estado === 'golpe3') {
        // A bicada: a cabeça recua e golpeia duas vezes, as garras rasgam.
        bater(0.4);
        const b = Math.max(0, Math.sin(f * Math.PI * 4));
        cabeca.rotation.x = 0.9 * b - 0.3 * (1 - b);
        corpo.rotation.x = 0.35;
        for (const g of garras) g.rotation.x = -0.8 * Math.sin(f * Math.PI);
      } else if (estado === 'conjurar') {
        // O grito: as asas abertas para o alto e a cabeça erguida.
        const u = suave(Math.min(1, f * 2.5));
        ombroE.rotation.set(0, 0, -0.9 * u + 0.1 * ciclo(f * 3));
        ombroD.rotation.set(0, 0, 0.9 * u - 0.1 * ciclo(f * 3));
        cabeca.rotation.x = -0.6 * u;
        corpo.rotation.x = -0.3 * u;
      } else {
        bater(0.2);
        raiz.rotation.z = 1.4 * suave(f);
        corpo.position.y = 0.72 - 0.6 * suave(f);
      }
    },
  };
}

/**
 * O sapo gigante do Druida: largo e baixo, verde-musgo com manchas escuras e barriga clara, as pernas de trás enormes
 * dobradas, o papo que incha e a língua comprida. Salta, chicoteia a língua, esmaga caindo e coaxa.
 */
export function sapoDruida(): Fera {
  const grupo = new THREE.Group();
  const raiz = pivo('raiz', grupo);
  const pele = mat(0x525e30, { roughness: 0.55 });
  const manchas = mat(0x2f4420, { roughness: 0.6 });
  const barriga = mat(0xb5a778, { roughness: 0.6 });
  const corpo = pivo('corpo', raiz, 0, 0.3, 0);
  corpo.add(bola(0.3, pele, 1.15, 0.7, 1.1));
  corpo.add(em(bola(0.26, barriga, 1.05, 0.55, 1), 0, -0.07, 0.05));
  const dorso = new Escultura();
  for (let i = 0; i < 54; i++) {
    const t = 0.28 + 1.31 * i / 54, a = 2.4 * i;
    const x = Math.sin(t) * Math.cos(a), z = Math.sin(t) * Math.sin(a);
    const r = 0.018 + 0.013 * (1 + Math.cos(i * 31.27));
    dorso.volume(i % 3 ? 0x394521 : 0x888346, x * 0.343, Math.cos(t) * 0.21, z * 0.33, r, r * 0.68, r);
  }
  dorso.montar(corpo);
  const cabeca = pivo('cabeca', corpo, 0, 0.06, 0.26);
  cabecaAnimal(cabeca, 'sapo', 1.29);
  marcaDoDruida(cabeca, 0.114, 0.049, 0.259);
  const papo = pivo('papo', cabeca, 0, -0.08, 0.08);
  papo.add(bola(0.12, barriga, 1.2, 0.8, 1));
  const lingua = pivo('lingua', cabeca, 0, -0.03, 0.17);
  const tira = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.3, 8), mat(0xc0506a, { roughness: 0.35 }));
  tira.geometry.translate(0, 0.15, 0);
  lingua.add(em(tira, 0, 0, 0, Math.PI / 2));
  lingua.add(em(bola(0.05, mat(0xd0607a, { roughness: 0.3 })), 0, 0, 0.3));
  lingua.scale.set(1, 1, 0.05);
  const coxas: THREE.Group[] = [];
  const canelas: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const coxa = pivo(`coxa${s > 0 ? 'D' : 'E'}`, corpo, s * 0.26, -0.02, -0.12);
    coxa.add(em(bola(0.14, pele, 0.8, 0.7, 1.5), 0, -0.04, 0.08, 0.3));
    const canela = pivo(`canela${s > 0 ? 'D' : 'E'}`, coxa, 0, -0.08, 0.2);
    canela.add(em(bola(0.07, pele, 0.8, 0.6, 1.9), 0, -0.05, -0.12, -0.2));
    canela.add(em(bola(0.07, manchas, 1.4, 0.38, 1.5), s * 0.03, -0.103, -0.149));
    const tarso = new Escultura();
    tarso.arco(0x49522a, [0, -0.05, -0.112], [s * 0.018, -0.1, -0.224], [s * 0.032, -0.109, -0.133], 0.054, 0.052, 0.56);
    tarso.montar(canela);
    coxas.push(coxa);
    canelas.push(canela);
    const braco = pivo(`braco${s > 0 ? 'D' : 'E'}`, corpo, s * 0.16, -0.08, 0.22);
    const dedos = new Escultura();
    dedos.arco(0x525e30, [0, 0, 0], [s * 0.05, -0.069, -0.06], [0, -0.204, 0.05], 0.054, 0.06, 0.53);
    for (const k of [-1, 0, 1]) dedos.arco(0x6c773f, [0, -0.176, 0.03], [k * 0.05, -0.21, 0.095], [k * 0.1, -0.215, 0.18], 0.018, 0.017, 0.5);
    dedos.montar(braco);
    braco.add(em(bola(0.05, pele, 1.4, 0.3, 1.4), 0, -0.17, 0.03));
  }
  return {
    grupo,
    animar(estado, f) {
      raiz.position.set(0, 0, 0);
      raiz.rotation.set(0, 0, 0);
      corpo.position.set(0, 0.3, 0);
      corpo.rotation.set(0, 0, 0);
      corpo.scale.set(1, 1, 1);
      cabeca.rotation.set(0, 0, 0);
      papo.scale.set(1, 1, 1);
      lingua.scale.set(1, 1, 0.05);
      lingua.rotation.set(0, 0, 0);
      for (const c of coxas) c.rotation.set(0, 0, 0);
      for (const c of canelas) c.rotation.set(0, 0, 0);
      const salto = (altura: number, k: number) => {
        corpo.position.y = 0.3 + altura * k;
        corpo.rotation.x = -0.35 * k;
        for (const c of coxas) c.rotation.x = 0.9 * k;
        for (const c of canelas) c.rotation.x = -0.8 * k;
      };
      if (estado === 'parado') {
        papo.scale.setScalar(1 + 0.25 * Math.max(0, ciclo(f * 2)));
        corpo.scale.set(1, 1 + 0.03 * ciclo(f), 1);
      } else if (estado === 'andar') {
        salto(0.12, Math.max(0, Math.sin(f * Math.PI * 2)));
      } else if (estado === 'correr') {
        salto(0.32, Math.max(0, Math.sin(f * Math.PI * 2)));
        raiz.position.z = 0.1 * ciclo(f);
      } else if (estado === 'golpe') {
        // A língua: abre a boca e chicoteia até longe.
        const k = Math.sin(Math.min(1, f / 0.75) * Math.PI);
        cabeca.rotation.x = -0.3 * k;
        lingua.scale.set(1, 1, 0.05 + 2.6 * k);
        lingua.rotation.x = 0.25 * k;
      } else if (estado === 'golpe2') {
        // O salto que esmaga: sobe alto e cai achatando.
        const sobe = f < 0.55 ? Math.sin((f / 0.55) * Math.PI) : 0;
        salto(0.6, sobe);
        if (f > 0.55) corpo.scale.set(1 + 0.2 * Math.sin(((f - 0.55) / 0.45) * Math.PI), 1 - 0.25 * Math.sin(((f - 0.55) / 0.45) * Math.PI), 1);
      } else if (estado === 'golpe3') {
        // O coice: vira de costas um instante e estica as pernas de trás.
        const k = Math.sin(Math.min(1, f / 0.8) * Math.PI);
        corpo.rotation.x = 0.4 * k;
        for (const c of coxas) c.rotation.x = -1.2 * k;
        for (const c of canelas) c.rotation.x = 1.3 * k;
      } else if (estado === 'conjurar') {
        const u = suave(Math.min(1, f * 2));
        papo.scale.setScalar(1 + 1.1 * u * (0.8 + 0.2 * ciclo(f * 4)));
        cabeca.rotation.x = -0.4 * u;
      } else {
        raiz.rotation.z = Math.PI * suave(f);
        raiz.position.y = 0.5 * suave(f);
      }
    },
  };
}

/**
 * O tatu do Druida: as cintas da carapaça em arcos sobre o corpo, a cabeça de focinho comprido e orelhas em pé, as
 * garras de cavar e a cauda de anéis. Fecha-se em bola para rolar (a Disparada) e para se defender.
 */
export function tatuDruida(): Fera {
  const grupo = new THREE.Group();
  const raiz = pivo('raiz', grupo);
  const casco = mat(0x73563d, { roughness: 0.45, metalness: 0.1 });
  const cinta = mat(0x6d5a42, { roughness: 0.5 });
  const pele = mat(0x86644c, { roughness: 0.75 });
  const bola0 = pivo('bola', raiz, 0, 0.32, 0);
  const cintas: THREE.Group[] = [];
  for (let i = 0; i < 7; i++) {
    const t = (i - 3) / 3;
    const c = pivo(`cinta${i}`, bola0, 0, 0, t * 0.26);
    const arco = new THREE.Mesh(new THREE.SphereGeometry(0.33 - Math.abs(t) * 0.07, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), i % 2 ? casco : cinta);
    arco.scale.set(1, 0.9, 0.3);
    c.add(arco);
    const escamas = new Escultura();
    const raio = 0.33 - Math.abs(t) * 0.07;
    for (let k = -7; k <= 7; k++) {
      const ang = k * 0.198;
      escamas.volume((k + i) % 2 ? 0x73563c : 0x8b704f, Math.sin(ang) * raio, Math.cos(ang) * raio * 0.9, 0, 0.044, 0.041, 0.057);
    }
    escamas.montar(c);
    cintas.push(c);
  }
  bola0.add(em(bola(0.25, pele, 1.05, 0.6, 1.4), 0, -0.05, 0));
  const cabeca = pivo('cabeca', bola0, 0, -0.02, 0.38);
  cabecaAnimal(cabeca, 'tatu', 0.89);
  marcaDoDruida(cabeca, 0.092, 0.088, 0.127);
  const cauda = pivo('cauda', bola0, 0, -0.06, -0.4);
  for (let i = 0; i < 5; i++) cauda.add(em(bola(0.05 - i * 0.008, i % 2 ? casco : cinta, 1, 1, 1.2), 0, -i * 0.01, -i * 0.06));
  const ps = pernas(bola0, [[-0.16, -0.12, 0.2, 0], [0.16, -0.12, 0.2, Math.PI], [-0.16, -0.12, -0.2, Math.PI], [0.16, -0.12, -0.2, 0]], { coxa: pele, pe: cinta, garra: mat(0xe8dcc0) }, { r: 0.045, coxa: 0.1, canela: 0.1, pata: 0.045 });
  return {
    grupo,
    animar(estado, f) {
      raiz.position.set(0, 0, 0);
      raiz.rotation.set(0, 0, 0);
      bola0.position.set(0, 0.32, 0);
      bola0.rotation.set(0, 0, 0);
      cabeca.rotation.set(0, 0, 0);
      cauda.rotation.set(0.3, 0, 0);
      for (const p of ps) {
        p.coxa.rotation.set(0, 0, 0);
        p.canela.rotation.set(0, 0, 0);
        p.coxa.scale.setScalar(1);
      }
      cintas.forEach((c, i) => { c.rotation.set(0, 0, 0); c.position.z = ((i - 3) / 3) * 0.26; });
      // Fechar em bola: as cintas da frente e de trás giram para baixo e a cabeça e a cauda se recolhem.
      const fechar = (k: number) => {
        cintas.forEach((c, i) => {
          const t = (i - 3) / 3;
          c.rotation.x = t * 1.35 * k;
          c.position.z = t * 0.26 * (1 - 0.45 * k);
        });
        cabeca.rotation.x = 1.6 * k;
        cauda.rotation.x = 0.3 - 1.8 * k;
        for (const p of ps) p.coxa.scale.setScalar(1 - 0.9 * k);
      };
      if (estado === 'parado') {
        cabeca.rotation.y = 0.3 * ciclo(f * 0.5);
        cabeca.rotation.x = 0.1 * ciclo(f * 2);
      } else if (estado === 'andar') {
        bola0.position.y = 0.32 + 0.015 * Math.abs(ciclo(f));
        for (const p of ps) p.coxa.rotation.x = 0.6 * ciclo(f, p.fase);
      } else if (estado === 'correr') {
        // A bola rolando.
        fechar(1);
        bola0.position.y = 0.3;
        bola0.rotation.x = f * Math.PI * 2;
      } else if (estado === 'golpe') {
        // A cabeçada com as garras: avança curto e cava para a frente.
        const k = Math.sin(Math.min(1, f / 0.7) * Math.PI);
        bola0.position.z = 0.15 * k;
        cabeca.rotation.x = 0.5 * k;
        for (const p of ps) if (p.frente) p.coxa.rotation.x = -1.2 * k;
      } else if (estado === 'golpe2') {
        // A cauda que chicoteia: gira o corpo e varre.
        const k = Math.sin(Math.min(1, f / 0.8) * Math.PI);
        bola0.rotation.y = 1.4 * k;
        cauda.rotation.y = -1 * k;
      } else if (estado === 'golpe3') {
        // A bola curta: fecha, rola um passo e abre.
        const k = Math.sin(f * Math.PI);
        fechar(k);
        bola0.position.z = 0.35 * k;
        bola0.rotation.x = f * Math.PI * 2 * k;
      } else if (estado === 'conjurar') {
        fechar(suave(Math.min(1, f * 2.5)));
      } else {
        raiz.rotation.z = Math.PI * suave(f);
        raiz.position.y = 0.6 * suave(f);
      }
    },
  };
}

/** Um corvo pequeno: o corpo, a cabeça de bico preto e as duas asas que batem. */
function corvo(pai: THREE.Object3D, i: number, penas: THREE.Material, bicoM: THREE.Material): { voo: THREE.Group; asas: THREE.Group[] } {
  const voo = pivo(`corvo${i}`, pai);
  const corpo = new THREE.Group();
  voo.add(corpo);
  corpo.add(bola(0.05, penas, 1, 0.9, 1.9));
  corpo.add(em(bola(0.035, penas), 0, 0.02, 0.08));
  corpo.add(em(new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.05, 5), bicoM), 0, 0.015, 0.13, Math.PI / 2));
  corpo.add(em(bola(0.008, OLHO(0xff5a3a)), 0.02, 0.03, 0.1));
  corpo.add(em(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.008, 0.08), penas), 0, 0, -0.11));
  const asas = [-1, 1].map((s) => {
    const a = pivo(`asa${i}${s > 0 ? 'D' : 'E'}`, corpo, s * 0.03, 0.01, 0);
    asaDeCorvo(a, s);
    return a;
  });
  return { voo, asas };
}

const N_CORVOS = 9;

/**
 * A revoada de corvos: o Druida desfeito num bando em volta de um núcleo de sombra com a marca acesa. O bando gira
 * frouxo parado, corre em fila, converge no golpe e sobe em espiral no grito.
 */
export function revoadaDruida(): Fera {
  const grupo = new THREE.Group();
  const raiz = pivo('raiz', grupo);
  const penas = mat(0x1c1a22, { roughness: 0.5 });
  const bicoM = mat(0x0c0c0e, { roughness: 0.3 });
  const nucleo = pivo('nucleo', raiz, 0, 0.6, 0);
  sombraDeCorvos(nucleo);
  marcaDoDruida(nucleo, 0.077, 0.319, 0.137);
  const bando = Array.from({ length: N_CORVOS }, (_, i) => corvo(raiz, i, penas, bicoM));
  /** Põe cada corvo no anel (raio, altura e giro do bando), de frente para o rumo do voo. */
  const anel = (raio: number, altura: number, giro: number, alto: number, frente = 0) => {
    bando.forEach((c, i) => {
      const a = giro + (i / N_CORVOS) * Math.PI * 2;
      const r = raio * (0.75 + 0.25 * Math.sin(i * 1.7));
      c.voo.position.set(Math.cos(a) * r, altura + alto * Math.sin(i * 2.3 + giro * 2), Math.sin(a) * r + frente);
      c.voo.rotation.set(0, -a, 0);
    });
  };
  return {
    grupo,
    animar(estado, f) {
      raiz.position.set(0, 0, 0);
      raiz.rotation.set(0, 0, 0);
      nucleo.position.set(0, 0.6, 0);
      nucleo.scale.setScalar(1);
      for (const c of bando) c.asas.forEach((a, k) => a.rotation.set(0, 0, (k ? 1 : -1) * 0.7 * ciclo(f * 4, c.voo.id)));
      const giro = f * Math.PI * 2;
      if (estado === 'parado') {
        anel(0.51, 0.64, giro, 0.258);
      } else if (estado === 'andar') {
        anel(0.36, 0.6, giro * 1.5, 0.1, 0.06);
      } else if (estado === 'correr') {
        // A fila: o bando se estica no rumo da corrida.
        bando.forEach((c, i) => {
          c.voo.position.set(0.18 * Math.sin(giro + i), 0.55 + 0.08 * Math.sin(giro * 2 + i), 0.4 - i * 0.1);
          c.voo.rotation.set(0, 0, 0);
        });
      } else if (estado === 'golpe' || estado === 'golpe3') {
        // O bando converge à frente e volta.
        const k = Math.sin(Math.min(1, f / 0.75) * Math.PI);
        anel(0.42 * (1 - 0.7 * k), 0.6 - 0.15 * k, giro, 0.06, 0.55 * k);
        if (estado === 'golpe3') raiz.position.y = 0.2 * Math.sin(f * Math.PI);
      } else if (estado === 'golpe2') {
        // O redemoinho largo.
        anel(0.42 + 0.35 * Math.sin(f * Math.PI), 0.5, giro * 3, 0.04);
      } else if (estado === 'conjurar') {
        // A espiral que sobe e escurece.
        const u = suave(Math.min(1, f * 2));
        bando.forEach((c, i) => {
          const a = giro * 2 + (i / N_CORVOS) * Math.PI * 2;
          c.voo.position.set(Math.cos(a) * 0.45, 0.4 + (i / N_CORVOS) * 0.8 * u, Math.sin(a) * 0.45);
          c.voo.rotation.set(0, -a, 0);
        });
        nucleo.scale.setScalar(1 + 0.6 * u);
      } else {
        anel(0.42 + 0.6 * f, 0.6 - 0.55 * f, giro * 0.3, 0.02);
        nucleo.scale.setScalar(Math.max(0.05, 1 - f));
      }
    },
  };
}

/**
 * O cervo do Druida: alto e de pernas finas, castanho-avermelhado de ventre claro, o pescoço comprido e a galhada larga
 * com folhas e flores presas. Corre aos saltos, investe com a galhada, ergue-se e bate os cascos, e brama.
 */
export function cervoDruida(): Fera {
  const grupo = new THREE.Group();
  const raiz = pivo('raiz', grupo);
  const pelo = mat(0x64412c);
  const claro = mat(0xa08869);
  const casco = mat(0x2a1e16, { roughness: 0.4 });

  const H = 0.72;
  const apoio = pivo('apoio', raiz, 0, H, -0.3);
  const tronco = pivo('tronco', apoio, 0, 0, 0.3);
  const flancos = new Escultura();
  flancos.perfil(0x64412c, [[-0.411, 0, 0, 0], [-0.304, 0, 0.145, 0.174], [-0.126, 0.023, 0.129, 0.128], [0.161, 0.001, 0.144, 0.169], [0.298, 0.018, 0.137, 0.202], [0.39, 0.044, 0, 0]]);
  for (const s of [-1, 1]) {
    flancos.volume(0x62412b, s * 0.072, -0.041, -0.28, 0.096, 0.159, 0.13);
    for (let i = 0; i < 11; i++) {
      const z = -0.314 + 0.042 * i;
      flancos.volume(0xb19977, s * 0.123, 0.061 + Math.sin(i * 4) * 0.026, z, 0.012, 0.009, 0.014);
    }
  }
  flancos.montar(tronco);
  tronco.add(em(bola(0.13, claro, 0.8, 0.6, 1.8), 0, -0.08, 0));
  tronco.add(em(bola(0.06, claro, 1, 1, 0.6), 0, 0.04, -0.37));
  const pescoco = pivo('pescoco', tronco, 0, 0.08, 0.3);
  const crina = new Escultura();
  crina.arco(0x6b4931, [0, -0.032, 0], [0, 0.142, 0.073], [0, 0.284, 0.127], 0.095, 0.105, 0.65, 1.46);
  for (let i = 0; i < 12; i++) {
    const x = Math.sin(i * 2.4) * 0.088;
    crina.arco(i % 2 ? 0x54402b : 0x4d572a, [x, 0.183, 0.101], [x * 1.57, 0.091, 0.162], [x * 1.4, 0.008 - 0.072 * Math.cos(i), 0.123], 0.036, 0.021);
  }
  crina.montar(pescoco);
  const cabeca = pivo('cabeca', pescoco, 0, 0.26, 0.12);
  cabecaAnimal(cabeca, 'cervo', 0.84);
  marcaDoDruida(cabeca, 0.093, 0.079, 0.118);
  const ps = pernas(tronco, [[-0.07, -0.08, 0.25, 0], [0.07, -0.08, 0.25, Math.PI], [-0.07, -0.06, -0.28, Math.PI], [0.07, -0.06, -0.28, 0]], { coxa: pelo, pe: casco }, { r: 0.035, coxa: 0.33, canela: 0.33, pata: 0.025 });
  return {
    grupo,
    animar(estado, f) {
      raiz.position.set(0, 0, 0);
      raiz.rotation.set(0, 0, 0);
      apoio.position.set(0, H, -0.3);
      apoio.rotation.set(0, 0, 0);
      pescoco.rotation.set(0, 0, 0);
      cabeca.rotation.set(0, 0, 0);
      for (const p of ps) {
        p.coxa.rotation.set(0, 0, 0);
        p.canela.rotation.set(0, 0, 0);
      }
      if (estado === 'parado') {
        pescoco.rotation.y = 0.25 * ciclo(f * 0.5);
        cabeca.rotation.x = 0.08 * ciclo(f);
      } else if (estado === 'andar') {
        apoio.position.y = H + 0.02 * Math.abs(ciclo(f));
        for (const p of ps) {
          const v = ciclo(f, p.fase);
          p.coxa.rotation.x = 0.45 * v;
          p.canela.rotation.x = (p.frente ? -0.6 : 0.6) * Math.max(0, -v);
        }
      } else if (estado === 'correr') {
        // O salto: as quatro patas se esticam juntas no ar.
        const ar = Math.max(0, Math.sin(f * Math.PI * 2));
        apoio.position.y = H + 0.22 * ar;
        apoio.rotation.x = 0.2 * ciclo(f, Math.PI / 2);
        for (const p of ps) {
          p.coxa.rotation.x = (p.frente ? -0.9 : 0.9) * ar;
          p.canela.rotation.x = (p.frente ? 0.4 : -0.4) * (1 - ar);
        }
      } else if (estado === 'golpe') {
        // A investida com a galhada baixa.
        const carga = suave(Math.min(1, f / 0.4));
        const bote = f < 0.4 ? 0 : Math.sin(((f - 0.4) / 0.6) * Math.PI);
        pescoco.rotation.x = 0.9 * carga;
        apoio.position.z = -0.3 + 0.3 * bote;
        for (const p of ps) p.coxa.rotation.x = p.frente ? -0.5 * bote : 0.6 * bote;
      } else if (estado === 'golpe2') {
        // Ergue-se e desce os cascos da frente.
        const sobe = f < 0.5 ? suave(f / 0.5) : 1 - suave((f - 0.5) / 0.3);
        apoio.rotation.x = -0.8 * sobe;
        for (const p of ps) {
          if (p.frente) {
            p.coxa.rotation.x = -1.1 * sobe;
            p.canela.rotation.x = 1.0 * sobe;
          } else p.coxa.rotation.x = 0.8 * sobe;
        }
      } else if (estado === 'golpe3') {
        // A galhada que varre de lado.
        const k = Math.sin(Math.min(1, f / 0.8) * Math.PI);
        pescoco.rotation.x = 0.6 * k;
        pescoco.rotation.y = 1.0 * Math.sin(f * Math.PI * 2) * k;
      } else if (estado === 'conjurar') {
        // O bramido: a cabeça para o alto.
        const u = suave(Math.min(1, f * 2.5));
        pescoco.rotation.x = -0.6 * u;
        cabeca.rotation.x = -0.5 * u;
      } else {
        raiz.rotation.z = (Math.PI / 2) * suave(f);
        raiz.position.y = 0.2 * f;
        apoio.position.y = H - 0.5 * f;
      }
    },
  };
}
