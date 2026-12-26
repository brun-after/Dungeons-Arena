// O cabelo da Sombra Rubra (26/12/2026, D-250: saiu de skin-mago.ts). O retrato dos menus o monta mecha por mecha, cada uma
// um tubo; no jogo ele são poucas folhas contínuas, com os fios pintados e a ponta recortada (cabeleira.ts), nos mesmos
// lugares e com o mesmo vento.

import * as THREE from 'three';
import { caindo, fiosPintados, folhaDeCabelo, onda, type Tons } from './cabeleira';
import { mix } from './skin-ceifador';
import type { M, Regua } from './skin-mago';
import { altura as alturaNaArte, caixa, CABELO, FAISCAS, lado as ladoNaArte, PECAS, tam } from './skin-mago-medidas';
import { flutuante, mecha, superficie, ventoso, type Anel } from './skin-pano';
import { paraOJogo, sorteio, V, type Corpo } from './sombrio-base';

type Obj = THREE.Object3D;

/** 06/11/2026: a cabeça (crânio, rosto, franja e mechas rentes) 20% menor: parecia um cabeção. */
const CABECA_MENOR = 0.8;
/**
 * As medidas da cabeça encolhida: o raio, o achatamento vertical (`alto`), quanto o centro desce (encolhe a partir do
 * queixo, para não abrir vão no cachecol) e o giro do rosto (o mesmo de antes, medido na arte).
 */
export function medidasDaCabeca(R: Regua): { raio: number; alto: number; descer: number; giro: number } {
  const massa = caixa(PECAS.cabeloMassa), rosto = caixa(PECAS.rosto);
  const raio0 = R.m(massa.largura) / 2;
  const alto = (R.y(1) - R.y(alturaNaArte(PECAS.cabeloMassa[3]))) / 2 / raio0;
  return { raio: raio0 * CABECA_MENOR, alto, descer: raio0 * alto * (1 - CABECA_MENOR), giro: Math.atan2(R.m(rosto.lado - massa.lado), raio0) };
}

/** Um caminho de mecha: da raiz até a ponta, ondulando, com a ponta caindo (`queda`). */
function caminho(raiz: THREE.Vector3, ponta: THREE.Vector3, onda: number, fase: number, queda: number): THREE.Vector3[] {
  return Array.from({ length: 9 }, (_, k) => {
    const t = k / 8;
    return raiz.clone().lerp(ponta, t).add(V(0, Math.sin(t * Math.PI * 1.6 + fase) * onda * t - queda * t * t * t, Math.cos(t * Math.PI * 1.3 + fase) * onda * 0.6 * t));
  });
}

/** Para que lado vai a maior parte da franja: +1 é o lado livre (o rumo do cabelo), -1 o lado do cajado. */
const LADO_DA_FRANJA = 1;
/** A linha do cabelo na frente: a elevação (rad) na esfera do crânio; abaixo dela o rosto é preto. */
export const ELEVACAO_DA_TESTA = 0.42;

/**
 * A franja jogada para o lado (06/11/2026). Vista de frente, a cabeça é ~65% rosto (preto) e ~35% franja. As mechas
 * partem de uma risca no alto, um pouco para o lado menor, e correm rentes à testa em arco: 75% para o lado
 * `LADO_DA_FRANJA` (descendo mais quanto mais longe vão, cobrindo o canto do rosto e a têmpora) e 25% para o outro,
 * curtas. Os caminhos seguem a esfera do crânio (ângulos de lado e de elevação no referencial do rosto).
 */
function franja(c: Corpo, R: Regua, m: M, extras: Obj[], giro: number): void {
  const rf = sorteio(913);
  const cab = c.p('Head');
  const massa = caixa(PECAS.cabeloMassa);
  const { raio, descer } = medidasDaCabeca(R);
  const centro = V(cab.x, R.y(massa.altura) - descer, cab.z - 0.01 * c.u);
  const naEsfera = (lado: number, el: number, r: number) =>
    centro.clone().add(V(Math.sin(giro + lado) * Math.cos(el) * 0.92, Math.sin(el), Math.cos(giro + lado) * Math.cos(el)).multiplyScalar(r));
  const s = LADO_DA_FRANJA;
  for (let i = 0; i < 90; i++) {
    const maior = rf() < 0.75;
    const lado0 = -s * (0.25 + rf() * 0.2), el0 = 0.95 + rf() * 0.3;
    // o lado maior vai longe e desce até o meio do rosto na ponta; o menor é mais curto. Todas passam da linha da
    // testa (escondem a borda do preto), com as pontas desencontradas
    const ate = rf();
    const lado1 = maior ? s * mix(-0.25, 1.1, ate) : -s * mix(0.3, 1.1, ate);
    const el1 = (maior ? mix(ELEVACAO_DA_TESTA - 0.12, -0.3, Math.pow(Math.max(0, ate - 0.15) / 0.85, 1.2)) : mix(ELEVACAO_DA_TESTA - 0.12, ELEVACAO_DA_TESTA - 0.3, ate)) + (rf() - 0.5) * 0.12;
    const pts = Array.from({ length: 10 }, (_, k) => {
      const t = k / 9;
      // a curva desce devagar no começo (corre pela testa) e mais no fim (cai na têmpora)
      return naEsfera(mix(lado0, lado1, Math.pow(t, 0.8)), mix(el0, el1, Math.pow(t, 1.4)), raio * (1.02 + 0.05 * t + (rf() - 0.5) * 0.006));
    });
    const n = pts[5]?.clone().sub(centro).normalize() ?? V(0, 1, 0);
    const grossa = rf() < 0.6;
    // poucas com a ponta carmesim, como na arte; as outras na cor da raiz
    const material = rf() < 0.18 ? m.cabelo : m.franja;
    extras.push(mecha(pts, R.m(tam(grossa ? 36 : 22)), R.m(tam(grossa ? 7 : 5)), 'Head', material, 0.25 + rf() * 0.1, n));
  }
}

// ---------- o cabelo do jogo: folhas contínuas ----------
/** A juba abre no leque do manto: os lados e as costas (a frente fica livre). */
const LEQUE = (Math.PI * 4) / 3, INICIO_DO_LEQUE = Math.PI / 2 + LEQUE / 4;
/** Do cinza-violeta da raiz ao carmesim da ponta, e só a raiz (as folhas rentes ao crânio e a franja). */
const TONS: Tons = [[0, '#312d37'], [0.35, '#201c26'], [0.58, '#4c1a30'], [0.76, '#981f39'], [0.9, '#d02a47'], [1, '#e42f50']];
const TONS_DA_RAIZ: Tons = [[0, '#312d37'], [0.78, '#201c26'], [1, '#2f1b2a']];

function materiaisPintados() {
  const pintado = (f: ReturnType<typeof fiosPintados>, flutua: number) =>
    flutuante(ventoso(new THREE.MeshStandardMaterial({ ...f, alphaTest: 0.5, color: new THREE.Color(0.8, 0.8, 0.8), roughness: 0.8, side: THREE.DoubleSide })), flutua);
  const comum = { sombra: '7,5,10', luz: '112,84,104' };
  return {
    fios: pintado(fiosPintados({ ...comum, semente: 921, tons: TONS, fios: 54, inteira: 0.26, curto: 0.42 }), 0.06),
    // poucas com a ponta carmesim, como na arte; as outras na cor da raiz
    raizes: pintado(fiosPintados({ ...comum, semente: 923, tons: TONS_DA_RAIZ, outros: { tons: TONS, parte: 0.18 }, fios: 30, inteira: 0.5, curto: 0.62 }), 0.03),
  };
}

/** Os lugares que as folhas e as mechas dividem. */
interface Cabeca { centro: THREE.Vector3; raio: number; centroMenor: THREE.Vector3; raioMenor: number; giro: number; alcance: number; queda: number }

function folhas(c: Corpo, R: Regua, h: Cabeca, extras: Obj[]): THREE.Material {
  const m = materiaisPintados(), u = c.u;
  /** Um ponto do crânio: `lado` em volta (0 = para onde o rosto olha) e `el` a elevação. */
  const noCranio = (lado: number, el: number, d: number) => h.centroMenor.clone().add(V(Math.sin(h.giro + lado) * Math.cos(el) * 0.94, Math.sin(el), Math.cos(h.giro + lado) * Math.cos(el)).multiplyScalar(h.raioMenor * d));
  // a touca: do alto da cabeça até a nuca, pelos lados e por trás do rosto
  extras.push(folhaDeCabelo({
    colunas: 22, linhas: 6, voltas: 2, ponta: 0.25,
    ponto: (s, t) => noCranio(mix(1.05, Math.PI * 2 - 1.05, s), mix(1.55, -0.2, t), 1.04 + 0.05 * t + 0.02 * onda(s, 1) * t),
  }, 'Head', m.raizes));
  // a franja: duas folhas para o lado livre, uma sobre a outra, e uma mais curta para o lado do cajado
  const f = LADO_DA_FRANJA;
  for (const [de, ate, alto, fundo, d, voltas, comeco] of [[-0.3, 1.16, 0.08, -0.7, 1.02, 0.6, 0], [-0.14, 1.06, 0.14, -0.5, 1.05, 0.5, 0.43], [-0.28, -1.14, 0.06, -0.12, 1.03, 0.4, 0.71]] as const) {
    extras.push(folhaDeCabelo({
      colunas: 10, linhas: 7, voltas, comeco, ponta: 0.3,
      ponto: (s, t) => noCranio(f * mix(mix(-0.24, -0.46, s) * Math.sign(ate), mix(de, ate, s), Math.pow(t, 0.8)), mix(1 + 0.25 * s, mix(alto, fundo, Math.pow(s, 1.2)), Math.pow(t, 1.4)), d + 0.05 * t + 0.012 * onda(s, d * 40)),
    }, 'Head', m.raizes));
  }
  // as que voam para o lado livre: folhas em pé, uma atrás da outra, da raiz medida até a faixa das pontas
  const rx = R.m(ladoNaArte(CABELO.raiz.x)), zCab = c.p('Head').z;
  for (const [k, fundo] of [0.22, 0.5, 0.8].entries()) {
    extras.push(folhaDeCabelo({
      colunas: 16, linhas: 8, voltas: 0.8, comeco: k * 0.37, ponta: 0.95,
      ponto: (s, t) => {
        const raiz = V(rx + 0.04 * u * onda(s, k), R.y(alturaNaArte(mix(CABELO.raiz.y0, CABELO.raiz.y1, 0.12 + 0.62 * s))), zCab - h.raio * (fundo + 0.1 * onda(s, k + 4)));
        // (a folha passa da faixa: o recorte faz os fios acabarem dentro dela)
        const ponta = V(R.m(ladoNaArte(mix(CABELO.pontas.x0, CABELO.pontas.x1, 0.1 + 0.4 * onda(s, k * 2 + 1)))) * 1.08, R.y(alturaNaArte(mix(CABELO.pontas.y0 - 24, CABELO.pontas.y1 + 34, s))), raiz.z - (0.12 + 0.05 * k) * u);
        return caindo(raiz, ponta, t, 0.07 * u, V(0, 0.05 * onda(s, k * 3 + 2) * u, 0.08 * onda(s, k * 5 + 1) * u));
      },
    }, 'Head', m.fios));
  }
  // a juba: três folhas no leque, da mais alta à mais baixa, cada uma com o seu alcance e a sua queda
  for (const [k, [el, longe, cai]] of ([[1.12, 1.08, 0.7], [0.72, 1.16, 0.98], [0.36, 1.0, 1.36]] as const).entries()) {
    extras.push(folhaDeCabelo({
      colunas: 44, linhas: 8, voltas: 1.6, comeco: k * 0.31, ponta: 0.9,
      ponto: (s, t) => {
        const a = INICIO_DO_LEQUE + s * LEQUE, ca = Math.cos(a), sa = Math.sin(a), r = h.alcance * (longe + 0.12 * onda(s, k * 3 + 1));
        const raiz = h.centro.clone().add(V(ca * Math.cos(el), Math.sin(el), sa * Math.cos(el)).multiplyScalar(h.raio * 0.92));
        const ponta = V(h.centro.x + ca * r, h.centro.y + h.raio * 0.3 - h.queda * (cai + 0.22 * onda(s, k * 5 + 2)), h.centro.z + sa * r);
        return caindo(raiz, ponta, t, 0.08 * u, V(-sa * 0.04 * onda(s, k + 7) * u, 0.035 * onda(s * 1.7, k * 2) * u, ca * 0.04 * onda(s, k + 7) * u));
      },
    }, 'Head', m.fios));
  }
  return m.fios;
}

// ---------- o cabelo mecha por mecha (o retrato) e o que os dois dividem ----------
/**
 * O cabelo (CABELO). As mechas saem da raiz medida e vão até a faixa das pontas, todas para o lado livre e um pouco para
 * trás, com a ponta caindo. Os fios finos e enrolados ficam soltos no alto. Devolve o sorteio, de onde as faíscas seguem.
 */
export function cabelo(c: Corpo, R: Regua, m: M, extras: Obj[]): () => number {
  // 26/12/2026 (D-250): no jogo as mechas viram folhas. O sorteio delas segue consumido, e os fios do alto e as faíscas
  // ficam onde o retrato os tem.
  const jogo = paraOJogo();
  const solta = (...a: Parameters<typeof mecha>) => { if (!jogo) extras.push(mecha(...a)); };
  const r = sorteio(909);
  const cab = c.p('Head');
  const massa = caixa(PECAS.cabeloMassa);
  const raio = R.m(massa.largura) / 2;
  const centro = V(R.m(massa.lado), R.y(massa.altura), cab.z - 0.01 * c.u);
  // a capa de mechas curtas sobre o crânio, deitando para o lado livre e para trás
  // 06/11/2026: mais mechas e mais longas, deitadas rente ao crânio (o alto não fica calvo); na cor da raiz
  // (os sorteios do laço antigo seguem consumidos, para o resto do cabelo, aprovado, não mudar)
  for (let i = 0; i < 90; i++) {
    const az = r() * Math.PI * 2, el = 0.15 + r() * 1.35;
    if (Math.cos(az) * Math.cos(el) > 0.55 && Math.sin(el) < 0.5) continue;
    r(); r(); r();
  }
  const rr = sorteio(911);
  // o rosto olha para o lado livre (o giro de `cabeca`): na frente dele, só a franja cobre a testa
  // (na cabeça 20% menor: o crânio delas é o de `medidasDaCabeca`; o resto do cabelo segue a medida da arte)
  const cabecaMenor = medidasDaCabeca(R);
  const giroDoRosto = cabecaMenor.giro, raioC = cabecaMenor.raio, centroC = centro.clone().sub(V(0, cabecaMenor.descer, 0));
  const frenteDoRosto = V(Math.sin(giroDoRosto), 0, Math.cos(giroDoRosto));
  for (let i = 0; i < (jogo ? 0 : 200); i++) {
    const az = rr() * Math.PI * 2, el = 0.15 + rr() * 1.4;
    const n = V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    if (n.dot(frenteDoRosto) > 0.3 && n.y < 0.8) continue; // não cobre o rosto (lá é a franja)
    const p = centroC.clone().add(n.clone().multiplyScalar(raioC * 0.97));
    // deita sobre o crânio: desce pela esfera para o lado livre e para trás, e fica rente (por fora do raio)
    const fim = p.clone().add(V((0.08 + rr() * 0.07) * c.u, -(0.06 + rr() * 0.07) * c.u, -(0.05 + rr() * 0.05) * c.u).multiplyScalar(CABECA_MENOR));
    const longe = Math.max(fim.distanceTo(centroC), raioC * 1.03);
    fim.sub(centroC).setLength(longe).add(centroC);
    extras.push(mecha(caminho(p, fim, 0.008 * c.u, rr() * 6, 0.015 * c.u), R.m(tam(30)), R.m(tam(7)), 'Head', rr() < 0.85 ? m.franja : m.cabelo, 0.25, n));
  }
  if (!jogo) franja(c, R, m, extras, giroDoRosto);
  // 06/11/2026: a escuridão que enche o vão entre o crânio e as mechas: massas negras que saem da cabeça na direção do
  // vento (para o lado livre e para trás), da largura do crânio, e afinam até perto da metade das mechas
  const rx = R.m(ladoNaArte(CABELO.raiz.x));
  const rumo = V(R.m(ladoNaArte((CABELO.pontas.x0 + CABELO.pontas.x1) / 2)), R.y(alturaNaArte((CABELO.pontas.y0 + CABELO.pontas.y1) / 2)), cab.z - raio * 0.6 - 0.12 * c.u);
  for (const [escala, ate, sobe] of [[1, 0.62, 0], [0.7, 0.8, 0.25], [0.6, 0.72, -0.3]] as const) {
    const aneis: Anel[] = [];
    for (let k = 0; k < 8; k++) {
      const t = k / 7;
      // (saem da cabeça menor: da medida dela no começo até a do cabelo de trás no fim)
      const ctr = centroC.clone().lerp(rumo, t * ate).add(V(0, sobe * raio * t, -raio * 0.15 * t));
      const f = (Math.pow(1 - t, 1.3) * 0.88 + 0.06) * mix(CABECA_MENOR, 1, t);
      aneis.push({ c: ctr, rx: raio * escala * f, rz: raio * escala * f * 0.85 });
    }
    extras.push(superficie({
      aneis, colunas: 18, frente: V(1, 0, 0),
      ruga: (i, _j, a) => 1 + Math.sin(a * 7 + i) * 0.12 * (i / 7),
      solto: (i) => Math.pow(i / 7, 1.2) * 0.75,
      pesos: () => ['Head', 'Head', 1],
    }, m.escuridao));
  }
  // as mechas longas ao vento: da raiz medida até a faixa das pontas (lado livre = +x), com a ponta caindo
  for (let i = 0; i < 72; i++) {
    const yRaiz = R.y(alturaNaArte(mix(CABELO.raiz.y0, CABELO.raiz.y1, r())));
    const raiz = V(rx + (r() - 0.5) * 0.14 * c.u, yRaiz, cab.z - raio * (0.1 + r() * 0.75));
    const ponta = V(R.m(ladoNaArte(mix(CABELO.pontas.x0, CABELO.pontas.x1, r()))), R.y(alturaNaArte(mix(CABELO.pontas.y0, CABELO.pontas.y1, r()))), raiz.z - (0.08 + r() * 0.12) * c.u);
    const grossa = r() < 0.5;
    solta(caminho(raiz, ponta, (0.02 + r() * 0.03) * c.u, r() * 6, (0.03 + r() * 0.05) * c.u),
      R.m(tam(grossa ? 28 : 16)), R.m(tam(grossa ? 9 : 5)), 'Head', m.cabelo, 0.8 + r() * 0.3, V(0, 1, 0));
  }
  // 06/11/2026: a juba. O cabelo abre no mesmo leque de 240° do manto (os lados e as costas; a frente fica livre), com
  // metade do alcance dele, caindo nas pontas. Por baixo, uma casca com a cor do cabelo e o mesmo formato fecha os vãos.
  const a0 = INICIO_DO_LEQUE;
  const alcance = R.m(tam(640)) * 0.5;
  const queda = 0.32 * c.u;
  const daCasca = jogo ? folhas(c, R, { centro, raio, centroMenor: centroC, raioMenor: raioC, giro: giroDoRosto, alcance, queda }, extras) : m.cabelo;
  {
    const N = 10;
    const aneis: Anel[] = [];
    for (let k = 0; k < N; k++) {
      // (no jogo, um pouco além: a barra dela é recortada em fios)
      const t = (k / (N - 1)) * (jogo ? 1.24 : 1);
      // a casca da juba, com a cor do cabelo: só a cabeça é o círculo preto. Desce mais depressa do que abre (sem aba no alto)
      const rr = mix(raio * 0.9, alcance * 0.75, Math.pow(t, 1.4));
      aneis.push({ c: V(centro.x, centro.y + raio * 0.2 - queda * 1.3 * Math.pow(t, 0.85), centro.z), rx: rr, rz: rr });
    }
    extras.push(superficie({
      aneis, colunas: 40, arco: [a0, LEQUE],
      ruga: (i, _j, a) => 1 + Math.sin(a * 9 + i * 0.7) * 0.1 * (i / (N - 1)),
      descer: (i, _j, a) => Math.abs(Math.sin(a * 4.5)) * 0.06 * c.u * (i / (N - 1)),
      solto: (i) => Math.pow(i / (N - 1), 1.1) * 0.8,
      pesos: () => ['Head', 'Head', 1],
    }, daCasca));
  }
  for (let i = 0; i < 150; i++) {
    const a = a0 + r() * LEQUE, el = 0.25 + r() * 1.1;
    const n = V(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el));
    const raiz = centro.clone().add(n.clone().multiplyScalar(raio * 0.92));
    const longe = alcance * (0.65 + r() * 0.45);
    const ponta = V(centro.x + Math.cos(a) * longe, centro.y + raio * 0.3 - queda * (0.5 + r() * 0.7), centro.z + Math.sin(a) * longe);
    const grossa = r() < 0.55;
    solta(caminho(raiz, ponta, (0.02 + r() * 0.04) * c.u, r() * 6, (0.04 + r() * 0.08) * c.u),
      R.m(tam(grossa ? 30 : 17)), R.m(tam(grossa ? 9 : 5)), 'Head', m.cabelo, 0.7 + r() * 0.4, n);
  }
  // os fios soltos do alto: finos, em laço
  for (let i = 0; i < 9; i++) {
    const x = R.m(ladoNaArte(mix(CABELO.fiosDoAlto.x0, CABELO.fiosDoAlto.x1, r())));
    const y = R.y(alturaNaArte(mix(CABELO.fiosDoAlto.y0, CABELO.fiosDoAlto.y1, r())));
    const raiz = V(centro.x + (r() - 0.5) * raio, centro.y + raio * 0.7, centro.z - r() * raio * 0.4);
    const pts = Array.from({ length: 8 }, (_, k) => {
      const t = k / 7, a = t * Math.PI * 1.4;
      return raiz.clone().lerp(V(x, y, raiz.z - 0.03 * c.u), t).add(V(0, Math.sin(a) * 0.035 * c.u, Math.cos(a) * 0.02 * c.u - 0.02 * c.u));
    });
    extras.push(mecha(pts, R.m(tam(5)), R.m(tam(3)), 'Head', m.cabelo, 0.6, V(0, 1, 0)));
  }
  return r;
}

/** As faíscas (FAISCAS), nas duas nuvens medidas; `r` é o sorteio do cabelo, que segue daqui. */
export function faiscas(c: Corpo, R: Regua, m: M, extras: Obj[], r: () => number): void {
  const cab = c.p('Head');
  for (const [x0, y0, x1, y1] of FAISCAS) {
    for (let i = 0; i < 9; i++) {
      const p = V(R.m(ladoNaArte(mix(x0, x1, r()))), R.y(alturaNaArte(mix(y0, y1, r()))), cab.z - (r() * 0.25) * c.u);
      const l = R.m(tam(5 + r() * 6));
      extras.push(superficie({
        aneis: [{ c: p, rx: l, rz: l * 0.25 }, { c: p.clone().add(V(0, -l, 0)), rx: l * 0.7, rz: l * 0.2 }],
        colunas: 4, solto: () => 0.9 + r() * 0.3, pesos: () => ['Head', 'Head', 1],
      }, m.faisca));
    }
  }
}
