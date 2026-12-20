// As peças fundidas ficam no catálogo do modelo. Só a textura do líquido pertence a cada ator.
import * as THREE from 'three';
import type { Preparo, Retorta } from '../../combat/alquimista/tipos';
import { TINTA } from '../vfx/ultimates/retorta-visual';
import { anel, caixa, Corpo, grupoEm, liso, seg, torno, V, type Ossos, type PecaSombria } from './sombrio-base';

export const VIDRO_ALQUIMICO = new THREE.MeshStandardMaterial({
  color: 0x60ceb3, emissive: 0x328d88, roughness: 0.16, metalness: 0.14,
});
const LINHAS = 64;
const COLUNAS = { a: 0, b: 1, tanque: 2, valvula: 3 };
type Canal = keyof typeof COLUNAS;

/** Cada coluna de 1 px tinge todos os recipientes do mesmo tipo, também na Manopla. */
export function vidro(g: THREE.Mesh, canal: Canal) {
  const { geometry } = g;
  const uv = geometry.getAttribute('uv');
  const pontos = geometry.getAttribute('position');
  geometry.computeBoundingBox();
  const caixa = geometry.boundingBox;
  if (!caixa) return g;
  const altura = Math.max(0.0001, caixa.max.y - caixa.min.y);
  for (let i = 0; i < pontos.count; i++) uv.setXY(i, (COLUNAS[canal] + 0.5) / 4, (pontos.getY(i) - caixa.min.y) / altura);
  return g;
}

export class Liquidos {
  private readonly dados = new Uint8Array(4 * LINHAS * 4);
  private readonly mapa = new THREE.DataTexture(this.dados, 4, LINHAS);
  readonly material = VIDRO_ALQUIMICO.clone();
  private a = -1;
  private b = -1;
  private nivel = -1;
  private ruptura = false;

  constructor() {
    this.mapa.colorSpace = THREE.SRGBColorSpace;
    this.material.map = this.material.emissiveMap = this.mapa;
    this.material.color.setHex(0xffffff);
    this.material.emissive.setHex(0x999999);
    this.material.addEventListener('dispose', () => { this.mapa.dispose(); });
    this.atualizar();
  }

  atualizar(r?: Retorta, lancamento?: Preparo): void {
    const preparo = lancamento ?? r?.preparo ?? r?.imbuida ?? r?.mutacoes?.at(-1);
    const a = preparo ? TINTA[preparo.a] : 0x4dbfa0;
    const b = preparo?.b ? TINTA[preparo.b] : 0x4193b4;
    const ruptura = !!r?.rupturaAte;
    const nivel = Math.round(LINHAS * Math.min(1, Math.max(0, (r?.pressao ?? 0) / 100)));
    if (a === this.a && b === this.b && nivel === this.nivel && ruptura === this.ruptura) return;
    this.a = a;
    this.b = b;
    this.nivel = nivel;
    this.ruptura = ruptura;
    const aviso = ruptura ? 0xff3215 : nivel >= 0.86 * LINHAS ? 0xff7b27 : nivel >= 0.61 * LINHAS ? 0xffca53 : 0x7df9c6;
    for (let y = 0; y < LINHAS; y++) {
      this.pintar(y, 'a', a, preparo ? 54 : 27);
      this.pintar(y, 'b', b, preparo?.b ? 54 : 27);
      this.pintar(y, 'tanque', preparo?.b && y > nivel / 2 ? b : a, nivel);
      this.pintar(y, 'valvula', aviso, LINHAS + 1);
    }
    this.mapa.needsUpdate = true;
  }

  private pintar(y: number, canal: Canal, cor: number, nivel: number) {
    const i = (4 * y + COLUNAS[canal]) * 4;
    // O menisco claro separa o líquido do vidro vazio mesmo com a câmera afastada.
    const tinta = y >= nivel ? 0x163447 : y === nivel - 1 ? 0xdefffa : cor;
    this.dados[i] = (tinta >> 16) & 255;
    this.dados[i + 1] = (tinta >> 8) & 255;
    this.dados[i + 2] = tinta & 255;
    this.dados[i + 3] = 255;
  }
}

export function montarRetorta(ossos: Ossos): PecaSombria {
  const c = new Corpo(ossos), extras: THREE.Object3D[] = [];
  const g = grupoEm(c, c.p('spine_03').add(V(0, -0.07 * c.u, -0.20 * c.u)));
  const latao = liso(0xe29743, 0.33, 0.57);
  const ferro = liso(0x36303b, 0.49, 0.58);
  const tubo = (pontos: THREE.Vector3[], raio: number) =>
    new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pontos), seg(44, 12), raio, seg(12, 5)), latao);

  // Arnês, coletor dos reagentes e câmara de pressão com uma cinta de metal em cada extremidade.
  g.add(caixa(0.285, 0.335, 0.075, ferro, 0, 0, 0.072));
  for (const s of [-1, 1]) {
    g.add(caixa(0.046, 0.37, 0.04, latao, s * 0.082, 0, 0.039));
    g.add(caixa(0.39, 0.036, 0.09, ferro, 0, s * 0.137, -0.012));
  }
  const deposito = vidro(torno([[0.069,-0.14],[0.09,-0.102],[0.09,0.1],[0.069,0.135]], VIDRO_ALQUIMICO, 32), 'tanque');
  deposito.position.z = -0.045;
  g.add(deposito);
  // A régua na lateral do reservatório fica atrás do menisco na vista das costas.
  for (let n = -2; n <= 2; n++) g.add(caixa(n ? 0.018 : 0.03, 0.005, 0.016, latao, 0.064, n*0.038, -0.11));
  for (const s of [-1, 1]) {
    const tampa = torno([[0.094,-0.02],[0.096,0],[0.068,0.04],[0.03,0.049],[0,0.049]], latao);
    tampa.position.set(0, s * 0.14, -0.045);
    if (s < 0) tampa.rotation.x = Math.PI;
    g.add(tampa);
    g.add(caixa(0.012,0.245,0.02,latao,s*0.08,0,-0.087));
    const v = new THREE.Group();
    v.position.set(s * 0.145, 0.026, -0.022);
    v.rotation.z = -s * 0.11;
    const frasco = vidro(torno([[0.04,-0.11],[0.052,-0.085],[0.052,0.036],[0.044,0.064],[0.025,0.086],[0.025,0.132]], VIDRO_ALQUIMICO), s < 0 ? 'a' : 'b');
    v.add(frasco);
    const cinta = anel(0.052,0.006,ferro);
    cinta.position.y = -0.05;
    v.add(cinta.rotateX(Math.PI/2));
    for (const fim of [-1,1]) {
      const raio = fim > 0 ? 0.031 : 0.052;
      const aro = new THREE.Mesh(new THREE.CylinderGeometry(raio, raio+0.004, 0.037, seg(22)), latao);
      aro.position.y = fim * 0.112;
      v.add(aro);
    }
    g.add(v);
    g.add(tubo([V(s*0.157,0.15,-0.022), V(s*0.13,0.215,-0.04), V(s*0.046,0.21,-0.047), V(0,0.17,-0.045)],0.013));
  }
  // A válvula de alívio e o tubo de retorno por cima do ombro direito.
  const volante = anel(0.048, 0.011, latao);
  volante.position.set(0, 0.175, -0.126);
  volante.add(caixa(0.094,0.011,0.012,latao), caixa(0.011,0.094,0.012,latao));
  volante.add(vidro(new THREE.Mesh(new THREE.CylinderGeometry(0.024,0.024,0.077,seg(18)),VIDRO_ALQUIMICO), 'valvula').rotateX(Math.PI/2));
  g.add(volante);
  g.add(tubo([V(-0.16,-0.135,0), V(-0.22,-0.09,0.01), V(-0.223,0.14,0.09), V(-0.155,0.205,0.225), V(-0.135,0.145,0.31), V(-0.125,0.072,0.335)],0.018));
  g.add(caixa(0.07,0.083,0.04,ferro,-0.125,0.064,0.33));
  g.add(vidro(caixa(0.047,0.046,0.009,VIDRO_ALQUIMICO,-0.125,0.07,0.354),'valvula'));
  c.prender('spine_03', g, extras);
  return { extras };
}
