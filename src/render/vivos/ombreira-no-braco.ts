// Os IDs da antiga ombreira vestem a Manopla no braço direito de qualquer classe.
// A luva e o lançador já vêm no primeiro grau. Cada melhoria reforça a proteção do braço.

import * as THREE from 'three';
import { coberturaDaOmbreira } from '../ombreira-camada';
import { aceso, anel, aoLongo, Corpo, esfera, grupoEm, liso, seg, torno, V, type Ossos, type PecaSombria } from './sombrio-base';
import { VIDRO_ALQUIMICO, vidro } from './retorta-viva';

/** A força do modelo (0 a 4), a cor da placa e a cor da gravura do círculo. */
const MODELOS: Readonly<Record<string, readonly [number, number, number]>> = {
  ombreira: [0, 0x5e4630, 0x9ccc65],
  ombreiralatao: [1, 0x7e6236, 0x9ccc65],
  ombreiracobre: [2, 0x8a4a22, 0x7ee0bb],
  ombreiraprata: [3, 0x9aa2aa, 0x85c1e9],
  ombreiraoricalco: [4, 0xa07a2a, 0xff8a65],
};
const PREFIXO = 'ombreira-braco';
const DEDOS = ['index', 'middle', 'ring', 'pinky'] as const;

export { ehOmbreira } from '../ombreira-camada';
/** A chave da peça no palco: o modelo e quanto do braço ela cobre. */
export const chaveDaOmbreira = (modelo: string, grau: number): string => `${PREFIXO}|${modelo}|${String(coberturaDaOmbreira(modelo, grau))}`;
/** A chave pela cobertura direta (o atlas grava uma camada por modelo e cobertura). */
export const chaveDaCobertura = (modelo: string, cobertura: number): string => `${PREFIXO}|${modelo}|${String(cobertura)}`;

/** Um tubo do perfil ao longo de a->b (o eixo do osso), fechado ou só a meia casca de fora. */
function placaAoLongo(c: Corpo, perfil: readonly (readonly [number, number])[], m: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, comp: number, t: number, fechada: boolean): THREE.Mesh {
  const p = torno(perfil, m, 24, fechada ? Math.PI * 2 : Math.PI * 1.25, fechada ? 0 : Math.PI * 0.4);
  p.scale.set(c.u, a.distanceTo(b) * comp, c.u);
  aoLongo(p, a, b, t);
  return p;
}

/** O veio aceso do círculo correndo pela frente da placa (o braço artificial). */
function veio(c: Corpo, m: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, raio: number): THREE.Group {
  const g = new THREE.Group();
  const fio = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 1, 5), m);
  fio.scale.set(c.u, a.distanceTo(b) * 0.8, c.u);
  fio.position.z = raio * c.u;
  g.add(fio);
  aoLongo(g, a, b, 0.5);
  return g;
}

export function montarOmbreira(ossos: Ossos, chave: string): PecaSombria | null {
  const [parte, modelo = '', coberturaTexto = ''] = chave.split('|');
  const dados = parte === PREFIXO ? MODELOS[modelo] : undefined;
  if (!dados) return null;
  const e = Math.max(0, Math.min(5, Number(coberturaTexto) || 0));
  const [forca, cor, gravura] = dados;
  const c = new Corpo(ossos), extras: THREE.Object3D[] = [];
  const placa = forca > 0 ? liso(cor, 0.4, 0.7) : liso(cor, 0.75);
  const borda = liso(0xe29743, 0.33, 0.57);
  const couro = liso(0x4a3424, 0.85);
  const luz = aceso(gravura, 1 + 0.35 * e);
  const ombro = c.p('upperarm_r'), cot = c.p('lowerarm_r'), mao = c.p('hand_r'), dedo = c.p('middle_01_r');
  const sx = -1;

  // a peça do ombro: as lâminas em cúpula, uma sobre a outra, com o círculo gravado na de cima
  const cume = grupoEm(c, ombro.clone().add(V(sx * 0.014 * c.u, 0.006 * c.u, 0)));
  const laminas = Math.min(4, 1 + Math.ceil(e / 2) + (e >= 5 ? 1 : 0));
  for (let i = 0; i < laminas; i++) {
    const r = 0.125 + 0.007 * e - i * 0.012, teta = 0.95 - i * 0.04;
    const cal = new THREE.Mesh(esfera(r, 32, 12, 0, Math.PI * 2, 0, teta), i % 2 && e >= 2 ? borda : placa);
    cal.scale.set(1, 0.62, 0.95);
    cal.position.set(sx * i * 0.018, -i * 0.039, 0);
    cal.rotation.z = -sx * (0.35 + i * 0.12);
    const aro = anel(r * Math.sin(teta), 0.006, borda);
    aro.rotation.x = Math.PI / 2;
    aro.position.y = r * Math.cos(teta);
    cal.add(aro);
    cume.add(cal);
  }
  const selo = anel(0.034, 0.005, e >= 2 ? luz : borda);
  selo.position.set(sx * 0.1, 0.016, 0.02);
  selo.rotation.set(0, Math.PI / 2, -sx * 0.5);
  cume.add(selo);
  if (e >= 3) {
    const tri = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.004, 4, 3), luz);
    tri.position.copy(selo.position);
    tri.rotation.copy(selo.rotation);
    cume.add(tri);
  }
  c.prender('upperarm_r', cume, extras);
  // a tira de couro que prende a peça (até o braçal tomar o lugar dela)
  if (e < 1) {
    const tira = anel(0.062, 0.008, couro);
    tira.scale.setScalar(c.u);
    aoLongo(tira, ombro, cot, 0.4).rotateX(Math.PI / 2);
    c.prender('upperarm_r', tira, extras);
  }
  // o braçal (o braço de cima): meia casca, fechada do avambraço em diante
  if (e >= 1) c.prender('upperarm_r', placaAoLongo(c, [[0.058, -0.5], [0.064, 0], [0.062, 0.5]], placa, ombro, cot, 0.72, 0.58, e >= 3), extras);
  // a cotoveleira em cúpula, com o rebite aceso no braço inteiro
  if (e >= 2) {
    const cotovelo = new THREE.Mesh(esfera(0.062, 20, 10, 0, Math.PI * 2, 0, 1.6), borda);
    cotovelo.scale.setScalar(c.u);
    aoLongo(cotovelo, ombro, cot, 1).rotateX(-Math.PI / 2);
    c.prender('upperarm_r', cotovelo, extras);
  }
  // As duas ampolas alimentam o bocal de latão. O eixo do osso vai do cotovelo até o punho.
  const aco = liso(0x36303b, 0.49, 0.58);
  const canhao = grupoEm(c, cot);
  aoLongo(canhao, cot, mao, 0.55, V(-1,0,0));
  canhao.scale.y = cot.distanceTo(mao) / 0.26;
  canhao.add(torno([[0.072,-0.117],[0.076,-0.09],[0.06,0.03],[0.064,0.116]], aco));
  for (const s of [-1,1]) {
    const bracadeira = anel(s < 0 ? 0.076 : 0.068,0.012,borda);
    bracadeira.position.y = s * 0.092;
    canhao.add(bracadeira.rotateX(Math.PI/2));
    const cartucho = new THREE.Group();
    cartucho.position.set(s*0.055,-0.012,0.061);
    cartucho.add(vidro(new THREE.Mesh(new THREE.CylinderGeometry(0.026,0.026,0.136,seg(16)),VIDRO_ALQUIMICO), s < 0 ? 'a' : 'b'));
    for (const lado of [-1,1]) {
      const trava = new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.03,0.032,seg(16)),borda);
      trava.position.y = lado * 0.071;
      cartucho.add(trava);
    }
    canhao.add(cartucho);
  }
  const bocal = torno([[0.046,-0.082],[0.043,0.04],[0.038,0.107],[0.051,0.127],[0.051,0.156],[0.035,0.156],[0.035,0.105]],borda);
  bocal.position.z = 0.077;
  const furo = new THREE.Mesh(new THREE.CylinderGeometry(0.035,0.035,0.022,seg(18)),aco);
  furo.position.set(0,0.119,0.077);
  canhao.add(bocal, furo);
  for (const y of [-0.062,0.078]) {
    const trava = anel(y < 0 ? 0.047 : 0.043, 0.007, aco);
    trava.position.set(0,y,0.077);
    canhao.add(trava.rotateX(Math.PI/2));
  }
  const indicador = vidro(new THREE.Mesh(new THREE.CylinderGeometry(0.023,0.023,0.014,seg(22)),VIDRO_ALQUIMICO),'valvula');
  indicador.position.set(0,0.134,0.077);
  canhao.add(indicador);
  if (e >= 3) {
    const pistao = new THREE.Mesh(new THREE.CylinderGeometry(0.029,0.029,0.058,seg(16)), placa);
    pistao.position.set(0,-0.11,0.077);
    canhao.add(pistao);
  }
  c.prender('lowerarm_r',canhao,extras);
  // O dorso de placa e as lâminas dos nós acompanham a mão sem travar o pulso.
  const luva = new THREE.Mesh(esfera(0.064,24,14),forca ? placa : aco);
  luva.scale.set(c.u*0.93,c.u*1.44,c.u*0.94);
  c.prender('hand_r', aoLongo(luva, mao, dedo, 0.56), extras);
  for (const d of DEDOS) {
    const raiz = ossos.get(`${d}_01_r`), fim = ossos.get(`${d}_03_r`);
    if (!raiz || !fim) continue;
    const a = c.p(`${d}_01_r`), b = c.p(`${d}_03_r`);
    const no = new THREE.Mesh(esfera(0.022,12,9),borda);
    no.scale.setScalar(c.u);
    no.position.copy(a);
    c.prender(raiz.name,no,extras);
    if (e < 4) continue;
    const lasca = new THREE.Mesh(esfera(1,12,9), placa);
    lasca.scale.set(0.019*c.u, a.distanceTo(b) * 0.7, 0.019*c.u);
    c.prender(raiz.name, aoLongo(lasca, a, b, 0.55), extras);
  }
  // o braço artificial: as juntas acesas, os veios do círculo e os dedos de placa
  if (e >= 4) {
    for (const [junta, r] of [[cot, 0.034], [mao, 0.028]] as const) {
      const bola = new THREE.Mesh(esfera(r, 14, 10), luz);
      bola.scale.setScalar(c.u);
      bola.position.copy(junta);
      c.prender(junta === cot ? 'upperarm_r' : 'lowerarm_r', bola, extras);
    }
    if (e >= 5) c.prender('upperarm_r', veio(c, luz, ombro, cot, 0.066), extras);
  }
  return { extras };
}
