// As peças do Herdeiro Carmesim (28/12/2026, D-260): junta a escultura (corpo.ts, rosto.ts, cabelo.ts, capa.ts, adornos.ts) com a
// cor, a sombra de contato entre elas e os ossos. O que cada `material` é fica no cliente (src/render/vivos/herdeiro).

import * as THREE from 'three';
import { armaduraDaPerna, BEIRA, bracal, brasao, cintos, frisoDaCalca, galoesDaTunica, anguloEm, LADO_DIREITO, LADO_ESQUERDO, selo } from './adornos';
import { cabelo } from './cabelo';
import { capaDeDentro, capaDeFora, comoGeometria, galaoDaCapa, golaGeometria, naCapa, normalDaCapa, pesosDaCapa, pesosDaGola, soltoDaCapa, tracoNaCapa, vestirSobre, vivoDaGola, type Folha } from './capa';
import { barraDaTunica, bota, calca, LADOS, mangas, mao, noTronco, pesosDaCalca, pesosDaColuna, pesosDaMao, pesosDaTunica, pesosDoMembro, tunica, vo, type Lado } from './corpo';
import { Barro, comOssos, elipsoide, em01, entre, esculpir, juntar, passo, pintar, sombra, uvDeCaixa, V, type P3, type PesosEm } from './escultor';
import type { PecaCrua } from './pacote';
import { barroDoRosto, rosto } from './rosto';

/** A cabeça: a meia altura (m), o queixo um pouco baixo e o rosto voltado para a direita dele, como na arte. */
const RAIO = 0.1135;
const CABECA = new THREE.Matrix4().compose(vo('Head').add(V(-0.004, 0.096, 0.052)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, -0.3, 0.05)), V(RAIO, RAIO, RAIO));
const DA_CABECA = CABECA.clone().invert();
const baseDoPescoco = (): P3 => { const p = vo('neck_01').add(V(0, -0.035, -0.012)).applyMatrix4(DA_CABECA); return [p.x, p.y, p.z]; };

const cor = (h: string) => new THREE.Color(h);
const guardar = <T>(f: () => T): (() => T) => { let v: T | undefined; return () => (v ??= f()); };
const B = {
  tunica: guardar(tunica), calca: guardar(calca), rosto: guardar(() => barroDoRosto(baseDoPescoco())),
  botas: guardar(() => ({ l: bota('l'), r: bota('r') })), mangas: guardar(() => ({ l: mangas('l'), r: mangas('r') })), bracais: guardar(() => ({ l: bracal('l'), r: bracal('r') })),
  // a luva é a mão mais grossa
  maos: guardar(() => ({ l: mao('l'), r: mao('r', 0.0035) })),
};
/** O cabelo e o rosto vistos do corpo (para a sombra), sem os detalhes. */
const CABELO_GROSSO = new Barro([elipsoide([0, 0.25, -0.1], [0.82, 0.95, 0.98], 0.1), elipsoide([0, -0.45, -0.5], [0.62, 0.5, 0.42], 0.2)]);
const noCorpo = (b: Barro): Barro => { const p = V(); return new Barro([{ c: [0, 1.6, 0], r: 0.4, k: 0.001, d: (x, y, z) => { p.set(x, y, z).applyMatrix4(DA_CABECA); return b.d(p.x, p.y, p.z) * RAIO; } }]); };
const cena = guardar((): Barro[] => [B.tunica(), B.calca(), B.mangas().l, B.mangas().r, B.bracais().l.placa, B.bracais().r.placa, B.botas().l.cano, B.botas().r.cano, B.botas().l.sapato, B.botas().r.sapato, B.maos().l, B.maos().r, noCorpo(CABELO_GROSSO), noCorpo(B.rosto())]);

/** Um grão largo e macio, para nenhum pano sair de uma cor só. */
function grao(p: THREE.Vector3): number {
  const { x, y, z } = p;
  return 0.5 + 0.5 * (Math.sin(x * 47 + Math.sin(y * 31) * 2) * Math.sin(y * 53 + z * 29) * 0.6 + Math.sin(x * 121 + z * 97) * Math.sin(y * 137 + 1) * 0.4);
}
type Tinta = (p: THREE.Vector3, n: THREE.Vector3, c: THREE.Color) => void;
const deUmaCor = (h: string, varia = 0.16): Tinta => { const base = cor(h); return (p, _n, c) => { c.copy(base).multiplyScalar(1 - varia + 2 * varia * grao(p)); }; };
/** A cor com a sombra de contato, a beira gasta (mais clara onde o pano dobra para fora) e a luz que vem de cima. */
function acabar(g: THREE.BufferGeometry, tinta: Tinta, longe = 0.06, capota = true, minimo = 0): THREE.BufferGeometry {
  const lista = cena();
  return pintar(g, (p, n, c) => {
    tinta(p, n, c);
    let k = sombra(lista, p.clone().addScaledVector(n, 0.0015), n, longe);
    // debaixo do mantelete é mais escuro
    if (capota) { const { angulo } = noTronco(p.x, p.y, p.z); k *= 1 - 0.5 * passo(1.16, 1.3, p.y) * passo(1.0, 1.7, Math.abs(angulo)); }
    c.multiplyScalar(entre(minimo, 1, k));
  });
}
const peca = (nome: string, material: string, g: THREE.BufferGeometry, pesos: PesosEm, solto?: (p: THREE.Vector3) => number): PecaCrua => ({ nome, material, malha: comOssos(g, new THREE.MeshBasicMaterial(), pesos, solto) });
const caixaDe = (b: Barro, folga: number): { min: P3; max: P3 } => {
  const c = new THREE.Box3();
  for (const v of b.volumes) if (!v.tira) c.union(new THREE.Box3(V(...v.c).subScalar(v.r), V(...v.c).addScalar(v.r)));
  c.expandByScalar(folga);
  return { min: [c.min.x, c.min.y, c.min.z], max: [c.max.x, c.max.y, c.max.z] };
};
const TRAMA = 9;

// ---------- cada peça ----------
function doRosto(leve: boolean): PecaCrua[] {
  const { geometria, barro } = rosto(baseDoPescoco(), leve ? 0.036 : 0.0125), fios = new Barro([elipsoide([0, 0.3, -0.15], [0.74, 0.86, 0.9], 0.05)]), locais: number[] = [];
  const P = geometria.getAttribute('position');
  for (let i = 0; i < P.count; i++) locais.push(P.getY(i));
  pintar(geometria, (p, n, c) => {
    // a sombra do cabelo cai na testa e nas têmporas; a da gola, no pescoço
    const k = Math.min(sombra([barro], p, n, 0.14), entre(1, sombra([fios], p, n, 0.3), 0.55)) * entre(0.34, 1, passo(-1.6, -0.92, p.y)) * (1 - 0.32 * passo(0.12, 0.5, p.y));
    c.setRGB(entre(0.3, 1, k), entre(0.18, 1, k), entre(0.18, 1, k));
  });
  geometria.applyMatrix4(CABECA);
  let i = 0;
  const m = peca('rosto', 'pele', geometria, () => { const y = locais[i++] ?? 0; return ['Head', 'neck_01', passo(-1.55, -0.95, y)]; });
  return [m];
}
function doCabelo(leve: boolean): PecaCrua[] {
  const { geometria } = cabelo(leve ? 0.034 : 0.0115), solto = geometria.getAttribute('ponta');
  geometria.deleteAttribute('ponta');
  geometria.applyMatrix4(CABECA);
  let i = 0;
  // o brinco: o fecho de ouro e a gota de pedra azul
  const conta = (g: THREE.BufferGeometry, em: P3, h: string) => { g.translate(...em); g.applyMatrix4(CABECA); return pintar(g, deUmaCor(h, 0)); };
  const lados = [1, -1], orelha: PesosEm = () => ['Head', 'Head', 1];
  return [
    peca('cabelo', 'cabelo', geometria, () => ['Head', 'Head', 1], () => solto.getX(i++)),
    peca('brinco-ouro', 'ouro', juntar(lados.flatMap((s) => [conta(new THREE.TorusGeometry(0.045, 0.012, 8, 20), [s * 0.7, -0.4, -0.085], '#d9b160'), conta(new THREE.ConeGeometry(0.036, 0.07, 12), [s * 0.7, -0.475, -0.085], '#d9b160')])), orelha),
    peca('brinco-pedra', 'pedra', juntar(lados.map((s) => { const g = new THREE.OctahedronGeometry(1, 0); g.scale(0.05, 0.13, 0.05); return conta(comIndice(g), [s * 0.7, -0.625, -0.085], '#2c62b8'); })), orelha),
  ];
}
function comIndice(g: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!g.index) g.setIndex(Array.from({ length: g.getAttribute('position').count }, (_, i) => i));
  return g;
}
function daTunica(leve: boolean): PecaCrua[] {
  const b = B.tunica(), preto = cor('#1b1716'), vermelho = cor('#741320'), forro = cor('#120d0d');
  const g = esculpir(b, { ...caixaDe(b, 0.01), min: [-0.42, 0.95, -0.3], max: [0.44, 1.53, 0.2], celula: leve ? 0.0085 : 0.0034 });
  const tinta: Tinta = (p, n, c) => {
    const { angulo } = noTronco(p.x, p.y, p.z), noCorpoDele = p.y < 1.44, b0 = anguloEm(BEIRA, p.y), b1 = anguloEm(LADO_DIREITO, p.y);
    c.copy(noCorpoDele && angulo < b0 && angulo > b1 ? vermelho : preto).multiplyScalar(0.84 + 0.32 * grao(p));
    if (p.y < barraDaTunica(angulo) + 0.004 && n.y < -0.6) c.copy(forro);
  };
  const ouro = acabar(galoesDaTunica(b, barraDaTunica), deUmaCor('#b8965c', 0.1), 0.03, true, 0.25), emblema = pintar(brasao(b), deUmaCor('#d9b26a', 0.05));
  return [peca('tunica', 'pano', acabar(uvDeCaixa(g, TRAMA), tinta), pesosDaTunica), peca('galoes', 'galao', ouro, pesosDaTunica), peca('brasao', 'ouro', emblema, pesosDaTunica)];
}
function dosBracos(leve: boolean): PecaCrua[] {
  return LADOS.flatMap((l): PecaCrua[] => {
    const b = B.mangas()[l], m = B.maos()[l], { placa, ouro } = B.bracais()[l], pesos = pesosDoMembro([`upperarm_${l}`, `lowerarm_${l}`, `hand_${l}`]);
    const luva = l === 'r', maoG = esculpir(m, { ...caixaDe(m, 0.006), celula: leve ? 0.0045 : 0.00165 });
    const lista = [
      peca(`manga-${l}`, 'pano', acabar(uvDeCaixa(esculpir(b, { ...caixaDe(b, 0.015), celula: leve ? 0.008 : 0.003 }), TRAMA), deUmaCor('#6d121d', 0.18)), pesos),
      peca(`bracal-${l}`, 'aco', acabar(uvDeCaixa(esculpir(placa, { ...caixaDe(placa, 0.01), celula: leve ? 0.006 : 0.0021 }), 6), deUmaCor('#625c56', 0.14), 0.03, false), () => [`lowerarm_${l}`, `lowerarm_${l}`, 1]),
      peca(`bracal-ouro-${l}`, 'ouro', acabar(ouro, deUmaCor('#c9a05a', 0.1), 0.02, false, 0.3), () => [`lowerarm_${l}`, `lowerarm_${l}`, 1]),
      peca(`mao-${l}`, luva ? 'couro' : 'tez', acabar(uvDeCaixa(maoG, luva ? TRAMA : 4), deUmaCor(luva ? '#2b2421' : '#c08a74', luva ? 0.14 : 0.05), 0.016, false, luva ? 0 : 0.3), pesosDaMao(l)),
    ];
    if (!luva) lista.push(peca('selo', 'selo', pintar(selo(m), deUmaCor('#12398f', 0)), () => ['hand_l', 'hand_l', 1]));
    return lista;
  });
}
function daCalca(leve: boolean): PecaCrua[] {
  const b = B.calca(), g = esculpir(b, { min: [-0.36, 0.4, -0.3], max: [0.34, 1.07, 0.24], celula: leve ? 0.0095 : 0.0038 }), c = cintos(b);
  const bacia: PesosEm = (p) => (p.y > 0.9 ? ['pelvis', 'pelvis', 1] : ['pelvis', p.x > 0 ? 'thigh_l' : 'thigh_r', entre(0.45, 1, passo(0.82, 0.9, p.y))]);
  const bolsas = esculpir(c.bolsas, { ...caixaDe(c.bolsas, 0.01), celula: leve ? 0.007 : 0.0028 });
  return [
    peca('calca', 'pano', acabar(uvDeCaixa(g, TRAMA), deUmaCor('#221c1b', 0.2), 0.07, false), pesosDaCalca),
    peca('friso', 'galao', juntar(LADOS.map((l) => acabar(frisoDaCalca(l, b), deUmaCor('#a5824e', 0.14), 0.03, false, 0.2))), pesosDaCalca),
    peca('cintos', 'couro', acabar(uvEmMetros(c.couro), deUmaCor('#35201a', 0.2), 0.03, false, 0.15), bacia),
    peca('bolsas', 'couro', acabar(uvDeCaixa(bolsas, TRAMA), deUmaCor('#261b18', 0.16), 0.03, false, 0.1), bacia),
    peca('fivelas', 'ouro', acabar(c.cobre, deUmaCor('#b5764a', 0.1), 0.02, false, 0.4), bacia), peca('fechos', 'ouro', acabar(c.fechos, deUmaCor('#cda461', 0.1), 0.02, false, 0.4), bacia),
  ];
}
/** As fitas de couro levam a trama do couro pelo lugar, e não pelo comprimento delas. */
const uvEmMetros = (g: THREE.BufferGeometry): THREE.BufferGeometry => { g.deleteAttribute('uv'); return uvDeCaixa(g, TRAMA); };
function daPerna(l: Lado, leve: boolean): PecaCrua[] {
  const { cano, sapato, sola } = B.botas()[l], a = armaduraDaPerna(l, B.calca(), cano, sapato), canela: PesosEm = () => [`calf_${l}`, `calf_${l}`, 1];
  const pesos = pesosDoMembro([`thigh_${l}`, `calf_${l}`, `foot_${l}`], 0.06, `foot_${l}`), t = vo(`foot_${l}`), f = vo(`ball_${l}`).sub(t).setY(0).normalize(), z = (p: THREE.Vector3) => p.clone().sub(t).dot(f);
  const pe: PesosEm = (p) => (p.y > 0.11 ? [`calf_${l}`, `foot_${l}`, 0.75 * passo(0.11, 0.17, p.y)] : [`ball_${l}`, `foot_${l}`, passo(0.1, 0.16, z(p))]);
  const couro = (g: THREE.BufferGeometry, h: string, longe = 0.04) => acabar(uvDeCaixa(g, TRAMA), deUmaCor(h, 0.16), longe, false, 0.05), metal = (g: THREE.BufferGeometry, h: string) => acabar(g, deUmaCor(h, 0.1), 0.022, false, 0.35);
  const facetas = (g: THREE.BufferGeometry, tom = 1) => acabar(g, (p, n, c) => { c.set('#85807c').multiplyScalar(tom * (0.62 + 0.55 * em01(0.5 + 0.7 * n.dot(V(-0.4, 0.75, 0.5)))) * (0.88 + 0.24 * grao(p))); }, 0.02, false, 0.5);
  return [
    peca(`cano-${l}`, 'couro', couro(esculpir(cano, { ...caixaDe(cano, 0.012), celula: leve ? 0.0085 : 0.0032 }), '#241d1c', 0.06), pesos),
    peca(`sapato-${l}`, 'couro', couro(esculpir(sapato, { ...caixaDe(sapato, 0.01), celula: leve ? 0.0075 : 0.0026 }), '#2a1d1a'), pe),
    peca(`sola-${l}`, 'couro', couro(esculpir(sola, { ...caixaDe(sola, 0.008), celula: leve ? 0.0075 : 0.0032 }), '#130f0e'), pe),
    peca(`placas-${l}`, 'aco', facetas(a.aco), canela), peca(`placas-ouro-${l}`, 'ouro', metal(a.bronze, '#a88a62'), canela),
    peca(`correias-${l}`, 'couro', couro(uvEmMetros(a.couro), '#35241e', 0.02), pesos), peca(`costura-${l}`, 'couro', couro(uvEmMetros(a.costura), '#4e3f39', 0.02), pesos),
    peca(`pe-aco-${l}`, 'aco', facetas(a.pes.aco, 0.5), pe), peca(`pe-ouro-${l}`, 'ouro', metal(a.pes.bronze, '#a9855a'), pe), peca(`pe-correias-${l}`, 'couro', couro(uvEmMetros(a.pes.couro), '#3a251e', 0.02), pe),
  ];
}
function daCapa(leve: boolean): PecaCrua[] {
  const n = leve ? 44 : 150, lista = cena();
  vestirSobre([B.tunica(), B.mangas().l, B.mangas().r, B.bracais().r.placa, B.calca()], 0.013);
  /** Uma folha da capa com a cor, a sombra das dobras e do corpo, e o quanto cada ponto voa. */
  const montar = (nome: string, material: string, f: Folha, h: string, dentro: boolean): PecaCrua => {
    const g = comoGeometria(f), base = cor(h);
    let i = 0;
    pintar(g, (p, _n, c) => {
      const [s, t] = f.st[i++] ?? [0, 0], fora = normalDaCapa(s, t), e = 0.016;
      // o canal da dobra: o ponto afunda em relação à média dos vizinhos
      const media = naCapa(Math.max(0, s - e), t).add(naCapa(Math.min(1, s + e), t)).multiplyScalar(0.5), fundo = naCapa(s, t).sub(media).dot(fora) * (s < e || s > 1 - e ? 0 : 1);
      const canal = em01(0.5 + (dentro ? -1 : 1) * fundo * 60), k = dentro ? sombra(lista, p.clone().addScaledVector(fora, -0.004), fora.negate(), 0.13) : 1;
      c.copy(base).multiplyScalar(entre(0.42, 1.12, canal) * (0.88 + 0.24 * grao(p)) * (dentro ? entre(0.22, 1, k) * entre(0.55, 1, passo(0.3, 0.75, t)) : 1));
    });
    const malha = comOssos(g, new THREE.MeshBasicMaterial(), pesosPor(f), soltoPor(f));
    return { nome, material, malha };
  };
  const pesosPor = (f: Folha): PesosEm => { let i = 0; return () => { const [s, t] = f.st[i++] ?? [0, 0]; return pesosDaCapa(s, t); }; };
  const soltoPor = (f: Folha) => { let i = 0; return () => soltoDaCapa(f.st[i++]?.[1] ?? 0); };
  // o bordado do bico da frente: uma estrela de folhas, e outra menor subindo a beira
  const flor = (s0: number, t0: number, k: number) => Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2 + 0.4, r = i % 2 ? 1 : 0.62, em = (q: number, torce: number): readonly [number, number] => [s0 + Math.cos(a + torce) * q * k * r, t0 + Math.sin(a + torce) * q * k * 0.62 * r]; return tracoNaCapa([em(0.12, 0), em(0.55, 0.32), em(1, 0.05)], 0.006, 0.0014); });
  const bordado = pintar(juntar([...flor(0.905, 0.885, 0.032), ...flor(0.925, 0.7, 0.022), ...flor(0.095, 0.9, 0.032)]), deUmaCor('#a98450', 0.05));
  const perto = (p: THREE.Vector3): [number, number] => { let m: [number, number] = [0, 0], d = 1e9; for (const [s, t] of [[0.905, 0.885], [0.925, 0.7], [0.095, 0.9]] as const) { const q = naCapa(s, t).distanceTo(p); if (q < d) { d = q; m = [s, t]; } } return m; };
  const gola = (dentro: boolean) => acabar(golaGeometria(leve ? 10 : 26, dentro), deUmaCor(dentro ? '#1b1514' : '#2b2422', 0.14), 0.06, false, 0.15);
  // os fechos da clavícula, nas duas pontas do alto da capa
  const fecho = (s: number) => { const g = new THREE.SphereGeometry(0.0155, 20, 14), o = normalDaCapa(s, 0.012), p = naCapa(s, 0.012, 0.004); g.scale(1, 1, 0.5); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), o)); g.translate(p.x, p.y, p.z); return g; };
  return [
    montar('capa-fora', 'capa', capaDeFora(n), '#211b1a', false), montar('capa-dentro', 'forro', capaDeDentro(n), '#6a101b', true),
    montar('capa-galao', 'galao', galaoDaCapa(0.004, 0.03, 0.0034, leve ? 60 : 220), '#b8965c', false), montar('capa-filete', 'galao', galaoDaCapa(0.0375, 0.0455, 0.0024, leve ? 60 : 220), '#b8965c', false),
    { nome: 'capa-bordado', material: 'galao', malha: comOssos(bordado, new THREE.MeshBasicMaterial(), (p) => pesosDaCapa(...perto(p)), (p) => soltoDaCapa(perto(p)[1])) },
    peca('gola-fora', 'pano', gola(false), pesosDaGola), peca('gola-dentro', 'pano', gola(true), pesosDaGola), peca('gola-vivo', 'galao', pintar(vivoDaGola(0.0032, leve ? 60 : 200), deUmaCor('#b9965e', 0.1)), pesosDaGola),
    peca('fechos-da-capa', 'ouro', pintar(juntar([fecho(0.03), fecho(0.97)]), deUmaCor('#d7ad63', 0.05)), pesosDaColuna),
  ];
}

export const PECAS: Readonly<Record<string, (leve: boolean) => PecaCrua[]>> = {
  rosto: doRosto, cabelo: doCabelo, tunica: daTunica, bracos: dosBracos, calca: daCalca, 'perna-l': (l) => daPerna('l', l), 'perna-r': (l) => daPerna('r', l), capa: daCapa,
};
export function esculpirPeca(nome: string, leve: boolean): PecaCrua[] {
  const f = PECAS[nome];
  if (!f) throw new Error(`sem a peça ${nome}`);
  return f(leve);
}
