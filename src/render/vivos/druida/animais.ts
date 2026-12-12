// Marco 61 (12/12/2026, D-223): as cinco formas animais do Druida que não vieram das feras do Aventureiro (o lobo e o
// urso estão em feras-vivas.ts): o falcão, o sapo gigante, o tatu, a revoada de corvos e o cervo. Peças rígidas em pivôs
// `f_*`, animadas por estado como as feras (`animar(estado, f)`) e assadas em clipes; olham para +z. Cada uma leva a
// marca do Druida acesa (é ele, transformado). Os números são do tamanho do corpo, não de jogo.

import * as THREE from 'three';
import { bola, ciclo, em, marcaDoDruida, mat, osso, pernas, pivo, suave, type Fera } from '../feras-vivas';

const OLHO = (cor = 0xffc04a) => mat(cor, { emissive: cor, emissiveIntensity: 0.9, roughness: 0.2 });

/** Uma asa de penas em duas partes (o braço e a ponta), presa em `ombro`; devolve as duas para o bater. */
function asa(ombro: THREE.Group, lado: number, envergadura: number, penas: THREE.Material, pontas: THREE.Material): THREE.Group {
  ombro.add(em(new THREE.Mesh(new THREE.BoxGeometry(envergadura * 0.5, 0.025, envergadura * 0.32), penas), lado * envergadura * 0.25, 0, -0.02));
  const ponta = pivo(`ponta${lado > 0 ? 'D' : 'E'}`, ombro, lado * envergadura * 0.5, 0, 0);
  for (let i = 0; i < 4; i++) {
    const pena = new THREE.Mesh(new THREE.BoxGeometry(envergadura * 0.42, 0.018, envergadura * 0.09), pontas);
    ponta.add(em(pena, lado * envergadura * 0.2, 0, -0.06 - i * envergadura * 0.06, 0, lado * (0.1 + i * 0.12), 0));
  }
  return ponta;
}

/**
 * O falcão do Druida: grande (a envergadura de um homem), pardo de peito claro e riscado, o bico de gancho amarelo e as
 * garras abertas. Paira batendo as asas; no golpe mergulha com as garras na frente, varre com as asas e bica.
 */
export function falcaoDruida(): Fera {
  const grupo = new THREE.Group();
  const raiz = pivo('raiz', grupo);
  const penas = mat(0x7a4f2a);
  const escuras = mat(0x3f2a18);
  const claras = mat(0xe6dcc4);
  const amarelo = mat(0xe1b12c, { roughness: 0.4 });
  const corpo = pivo('corpo', raiz, 0, 0.72, 0);
  corpo.add(bola(0.15, penas, 1, 0.95, 1.8));
  corpo.add(em(bola(0.13, claras, 1, 1.05, 1.1), 0, -0.04, 0.1));
  for (let i = 0; i < 4; i++) corpo.add(em(bola(0.02, escuras, 3, 0.4, 1), 0, -0.02 - i * 0.04, 0.2 + i * 0.005));
  const cabeca = pivo('cabeca', corpo, 0, 0.1, 0.26);
  cabeca.add(bola(0.1, penas));
  cabeca.add(em(bola(0.07, escuras, 1.2, 0.5, 1), 0, 0.05, -0.02));
  const bico = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.11, 6), amarelo);
  cabeca.add(em(bico, 0, -0.02, 0.11, Math.PI / 2 + 0.55));
  for (const s of [-1, 1]) cabeca.add(em(bola(0.019, OLHO()), s * 0.055, 0.02, 0.06));
  marcaDoDruida(cabeca, 0.1, 0.06, 0.07);
  const cauda = pivo('cauda', corpo, 0, 0, -0.25);
  cauda.add(em(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.28), escuras), 0, 0, -0.12));
  const ombroE = pivo('ombroE', corpo, -0.1, 0.06, 0.04);
  const ombroD = pivo('ombroD', corpo, 0.1, 0.06, 0.04);
  const pontaE = asa(ombroE, -1, 0.95, penas, escuras);
  const pontaD = asa(ombroD, 1, 0.95, penas, escuras);
  const garras: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const perna = pivo(`perna${s > 0 ? 'D' : 'E'}`, corpo, s * 0.06, -0.1, 0.02);
    perna.add(osso(0.025, 0.14, amarelo, 0.02));
    for (const g of [-1, 0, 1]) perna.add(em(new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.07, 5), escuras), g * 0.025, -0.16, 0.03, Math.PI / 2 + 0.6));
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
  const pele = mat(0x5a7a3a, { roughness: 0.55 });
  const manchas = mat(0x2f4420, { roughness: 0.6 });
  const barriga = mat(0xd8d39a, { roughness: 0.6 });
  const corpo = pivo('corpo', raiz, 0, 0.3, 0);
  corpo.add(bola(0.3, pele, 1.15, 0.7, 1.1));
  corpo.add(em(bola(0.26, barriga, 1.05, 0.55, 1), 0, -0.07, 0.05));
  for (const [x, z] of [[-0.15, -0.1], [0.12, 0.05], [0.0, -0.18], [-0.05, 0.12], [0.2, -0.12]] as const) corpo.add(em(bola(0.05, manchas, 1, 0.3, 1), x, 0.19, z));
  const cabeca = pivo('cabeca', corpo, 0, 0.06, 0.26);
  cabeca.add(bola(0.22, pele, 1.25, 0.55, 0.9));
  for (const s of [-1, 1]) {
    cabeca.add(em(bola(0.07, pele), s * 0.15, 0.1, 0.0));
    cabeca.add(em(bola(0.045, OLHO(0xe8c040)), s * 0.16, 0.13, 0.04));
  }
  marcaDoDruida(cabeca, 0.18, 0.1, 0.12);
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
    canela.add(em(bola(0.07, manchas, 1.4, 0.25, 1.4), s * 0.03, -0.12, -0.02));
    coxas.push(coxa);
    canelas.push(canela);
    const braco = pivo(`braco${s > 0 ? 'D' : 'E'}`, corpo, s * 0.16, -0.08, 0.22);
    braco.add(osso(0.04, 0.16, pele, 0.035));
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
  const casco = mat(0x9a8566, { roughness: 0.45, metalness: 0.1 });
  const cinta = mat(0x6d5a42, { roughness: 0.5 });
  const pele = mat(0xc8a98a, { roughness: 0.75 });
  const bola0 = pivo('bola', raiz, 0, 0.32, 0);
  const cintas: THREE.Group[] = [];
  for (let i = 0; i < 7; i++) {
    const t = (i - 3) / 3;
    const c = pivo(`cinta${i}`, bola0, 0, 0, t * 0.26);
    const arco = new THREE.Mesh(new THREE.SphereGeometry(0.33 - Math.abs(t) * 0.07, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), i % 2 ? casco : cinta);
    arco.scale.set(1, 0.9, 0.3);
    c.add(arco);
    for (let k = -2; k <= 2; k++) c.add(em(bola(0.025, cinta, 1, 0.6, 1), Math.sin(k * 0.5) * 0.3, Math.cos(k * 0.5) * 0.28, 0));
    cintas.push(c);
  }
  bola0.add(em(bola(0.25, pele, 1.05, 0.6, 1.4), 0, -0.05, 0));
  const cabeca = pivo('cabeca', bola0, 0, -0.02, 0.38);
  cabeca.add(em(bola(0.1, casco, 1, 0.8, 1.2), 0, 0.03, 0));
  const focinho = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.24, 8), pele);
  cabeca.add(em(focinho, 0, -0.02, 0.15, Math.PI / 2));
  for (const s of [-1, 1]) {
    cabeca.add(em(new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 5), pele), s * 0.06, 0.1, -0.03, -0.2, 0, -s * 0.3));
    cabeca.add(em(bola(0.016, OLHO(0x2a1a0a)), s * 0.06, 0.04, 0.06));
  }
  marcaDoDruida(cabeca, 0.1, 0.08, 0.05);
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
    a.add(em(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.006, 0.07), penas), s * 0.07, 0, 0));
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
  nucleo.add(bola(0.16, mat(0x2a2432, { transparent: true, opacity: 0.55, roughness: 1 })));
  marcaDoDruida(nucleo, 0.16, 0.02, 0.14);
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
        anel(0.42, 0.6, giro, 0.12);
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

/** Uma galhada de um lado: a haste que sobe para trás e as pontas que saem dela. */
function galhada(pai: THREE.Object3D, lado: number, m: THREE.Material, tamanho: number): void {
  const haste = new THREE.Group();
  haste.position.set(lado * 0.05, 0.08, -0.02);
  haste.rotation.set(-0.5, 0, -lado * 0.45);
  pai.add(haste);
  haste.add(em(osso(0.018, tamanho, m, 0.012), 0, 0, 0, Math.PI));
  for (let i = 1; i <= 3; i++) {
    const ponta = osso(0.012, tamanho * (0.55 - i * 0.08), m, 0.005);
    haste.add(em(ponta, 0, tamanho * (i / 3.4), 0, Math.PI - 0.9, 0, lado * 0.25));
  }
}

/**
 * O cervo do Druida: alto e de pernas finas, castanho-avermelhado de ventre claro, o pescoço comprido e a galhada larga
 * com folhas e flores presas. Corre aos saltos, investe com a galhada, ergue-se e bate os cascos, e brama.
 */
export function cervoDruida(): Fera {
  const grupo = new THREE.Group();
  const raiz = pivo('raiz', grupo);
  const pelo = mat(0x8a5432);
  const claro = mat(0xe8d6b8);
  const casco = mat(0x2a1e16, { roughness: 0.4 });
  const chifre = mat(0xd8c8a0, { roughness: 0.6 });
  const H = 0.72;
  const apoio = pivo('apoio', raiz, 0, H, -0.3);
  const tronco = pivo('tronco', apoio, 0, 0, 0.3);
  tronco.add(bola(0.16, pelo, 0.85, 0.95, 2.3));
  tronco.add(em(bola(0.13, claro, 0.8, 0.6, 1.8), 0, -0.08, 0));
  tronco.add(em(bola(0.06, claro, 1, 1, 0.6), 0, 0.04, -0.37));
  const pescoco = pivo('pescoco', tronco, 0, 0.08, 0.3);
  pescoco.add(em(bola(0.07, pelo, 0.9, 0.9, 2.4), 0, 0.12, 0.05, -1.0));
  const cabeca = pivo('cabeca', pescoco, 0, 0.26, 0.12);
  cabeca.add(bola(0.075, pelo, 0.9, 0.9, 1.2));
  cabeca.add(em(new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 8), pelo), 0, -0.03, 0.12, Math.PI / 2 + 0.2));
  cabeca.add(em(bola(0.02, mat(0x111111, { roughness: 0.2 })), 0, -0.05, 0.2));
  for (const s of [-1, 1]) {
    cabeca.add(em(new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.11, 5), pelo), s * 0.07, 0.05, -0.02, 0, 0, -s * 1.2));
    cabeca.add(em(bola(0.016, OLHO(0x1a1410)), s * 0.05, 0.02, 0.06));
    galhada(cabeca, s, chifre, 0.34);
  }
  for (const [x, y, z, cor] of [[0.12, 0.28, -0.12, 0xf4e6a8], [-0.16, 0.22, -0.1, 0xe89ab0], [0.2, 0.18, -0.15, 0x6f9e48], [-0.08, 0.3, -0.16, 0x6f9e48]] as const) cabeca.add(em(bola(0.03, mat(cor, { roughness: 0.7 }), 1, 0.6, 1), x, y, z));
  marcaDoDruida(cabeca, 0.08, 0.05, 0.06);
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
