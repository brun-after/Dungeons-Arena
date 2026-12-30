import * as T from 'three';
import { graoDesfeito } from '../movimento/desconexao';
import { rampa, type TravessiaVisual } from '../movimento/travessia-visual';
import type { AnimaisAstrais } from './animais-astrais';

const TAU = Math.PI * 2;
const cima = new T.Vector3(0, 1, 0);
/** O pó do Alquimista: a brasa, o dourado e o clarão. */
const corDoPo = (i: number) => i % 4 === 0 ? 0xfff4c9 : i % 3 ? 0xe8a034 : 0xa74d17;
const semente = (n: number) => (n * .61803398875) % 1;

/** Dois lotes por cena, um para peças sólidas e outro para a névoa.
 * Nada nasce por partícula. Fora da travessia os dois ficam ocultos. */
export class Passagens3d {
  private readonly pecas = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial({ toneMapped: false }), 1536);
  private readonly vapor = new T.InstancedMesh(new T.PlaneGeometry(), new T.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: `
      varying vec2 p;
      varying float fase;
      void main(){
        vec4 v = modelViewMatrix * instanceMatrix[3];
        v.xy += position.xy * instanceMatrix[0][0];
        fase = instanceMatrix[1][1];
        p = uv * 2. - 1.;
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `
      varying vec2 p;
      varying float fase;
      void main(){
        vec2 q = p + .085*sin(p.yx*5. + fase) + .035*sin(p.xy*12. - fase);
        float d = length(q);
        float borda = smoothstep(.18,.98,d);
        vec3 cor = mix(vec3(.002,.001,.005),vec3(.076,.035,.127),borda*borda);
        gl_FragColor = vec4(cor,.83*(1.-borda));
        #include <colorspace_fragment>
      }`,
  }), 384);
  private solidos = 0;
  private fumos = 0;
  private readonly de = new T.Vector3();
  private readonly para = new T.Vector3();
  private readonly mao = new T.Vector3();
  private readonly ponta = new T.Vector3();
  private readonly a = new T.Vector3();
  private readonly b = new T.Vector3();
  private readonly c = new T.Vector3();
  private readonly matriz = new T.Matrix4();
  private readonly cor = new T.Color();
  private readonly giro = new T.Quaternion();
  private readonly eixo = new T.Vector3();
  private readonly centro = new T.Vector3();
  private readonly escala = new T.Vector3();
  private readonly solto = { dx: 0, dy: 0, alto: 0, tamanho: 0 };

  constructor(cena: T.Scene, private readonly altura: (x: number, y: number) => number) {
    for (const lote of [this.pecas, this.vapor]) {
      lote.visible = lote.frustumCulled = false;
      lote.instanceMatrix.setUsage(T.DynamicDrawUsage);
      cena.add(lote);
    }
    this.pecas.setColorAt(0, this.cor);
    this.pecas.instanceColor?.setUsage(T.DynamicDrawUsage);
    this.vapor.renderOrder = 4;
  }

  private haste(a: T.Vector3, b: T.Vector3, largura: number, cor: number) {
    if (this.solidos >= this.pecas.instanceMatrix.count || largura < .001) return;
    this.eixo.subVectors(b, a);
    const comprimento = this.eixo.length();
    if (comprimento < .0001) return;
    this.centro.lerpVectors(a, b, .5);
    this.giro.setFromUnitVectors(cima, this.eixo.divideScalar(comprimento));
    this.escala.set(largura, comprimento, largura);
    this.matriz.compose(this.centro, this.giro, this.escala);
    this.pecas.setColorAt(this.solidos, this.cor.setHex(cor));
    this.pecas.setMatrixAt(this.solidos++, this.matriz);
  }

  private grao(x: number, y: number, z: number, r: number, cor: number) {
    if (this.solidos >= this.pecas.instanceMatrix.count || r < .001) return;
    this.matriz.makeRotationZ(x * 5 + y * 8).scale(this.escala.set(r, r * 1.45, r)).setPosition(x, y, z);
    this.pecas.setColorAt(this.solidos, this.cor.setHex(cor));
    this.pecas.setMatrixAt(this.solidos++, this.matriz);
  }

  private runa(t: number, reduzido: boolean) {
    const r = .46 * rampa(0, .26, t) * (1 - rampa(.83, 1, t));
    const alvo = this.para;
    const n = reduzido ? 20 : 40;
    const giro = reduzido ? 0 : t * .9;
    for (let i = 0; i < n; i++) {
      const f = giro + i * TAU / n;
      const g = f + TAU / n;
      this.a.set(r * Math.cos(f), .035, r * Math.sin(f)).add(alvo);
      this.b.set(r * Math.cos(g), .035, r * Math.sin(g)).add(alvo);
      this.haste(this.a, this.b, .022, 0xa07bff);
      if (i % (n / 10) === 0) {
        this.b.set(r * 1.21 * Math.cos(f), .05, r * 1.21 * Math.sin(f)).add(alvo);
        this.haste(this.a, this.b, .028, 0x8eeaff);
      }
    }
    for (let i = 0; i < 6; i++) {
      const f = i * TAU / 6 - giro;
      const g = f + TAU / 3;
      this.a.set(.86 * r * Math.cos(f), .045, .86 * r * Math.sin(f)).add(alvo);
      this.b.set(.86 * r * Math.cos(g), .045, .86 * r * Math.sin(g)).add(alvo);
      this.haste(this.a, this.b, .024, 0xbffaff);
      const p = (t * 2 + i / 6) % 1;
      this.b.y += 2.6 * r * p;
      this.a.copy(this.b);
      this.a.y += .28 * r;
      this.haste(this.a, this.b, .033 * Math.sin(Math.PI * p), 0xe5caff);
    }
  }

  private arpeu(v: TravessiaVisual, corpo: T.Object3D, escala: number) {
    const t = v.t, sobe = v.percurso.tipo === 'subir';
    const ancora = sobe ? this.para : this.de;
    const osso = corpo.getObjectByName('hand_r');
    if (osso) osso.getWorldPosition(this.mao);
    else { this.mao.copy(corpo.position); this.mao.y += .84 * escala; }
    const voo = rampa(.025, .235, t);
    const recolher = rampa(.85, .995, t);
    const k = voo * (1 - recolher);
    this.ponta.lerpVectors(this.mao, ancora, k);
    this.ponta.y += k * .09 + Math.sin(Math.PI * voo) * .45;
    const frouxa = .21 * Math.sin(Math.PI * voo) + .14 * recolher * (1 - recolher);
    this.a.copy(this.mao);
    for (let i = 1; i <= 8; i++) {
      this.b.lerpVectors(this.mao, this.ponta, i / 8);
      this.b.y -= frouxa * Math.sin(Math.PI * i / 8);
      this.haste(this.a, this.b, .023, i % 2 ? 0xf0c990 : 0xce935c);
      this.a.copy(this.b);
    }
    this.a.copy(this.ponta);
    this.a.y += .16 * k;
    this.haste(this.ponta, this.a, .042 * k, 0xb4c7d4);
    for (let i = 0; i < 3; i++) {
      const f = i * TAU / 3;
      this.b.set(.13 * k * Math.cos(f), -.045 * k, .13 * k * Math.sin(f)).add(this.ponta);
      this.c.copy(this.b); this.c.y += .095 * k;
      this.haste(this.ponta, this.b, .032 * k, 0xe0edf5);
      this.haste(this.b, this.c, .026 * k, 0x8daabb);
    }
  }

  private dispersar(v: TravessiaVisual, escala: number) {
    const nevoa = v.classe === 'necromante';
    const n = nevoa ? (v.reduzido ? 10 : 24) : (v.reduzido ? 38 : 136);
    const t = v.t;
    const forca = rampa(.025, .28, t) * (1 - rampa(.73, 1, t));
    for (let i = 0; i < n; i++) {
      const atraso = .22 * semente(i);
      const p = rampa(.09 + atraso, .69 + atraso, t);
      const f = i * 2.4 + (v.reduzido ? 1 : 5) * p;
      const arco = Math.sin(Math.PI * p);
      const h = semente(i * 13 + 3);
      // Os grãos partem da silhueta, descrevem uma espiral e voltam a ocupar
      // pernas, tronco e cabeça. A névoa tem núcleo escuro e bordas violetas.
      const raio = escala * ((h < .5 ? .105 : .18) + .21 * arco) * (.48 + .52 * semente(i * 7));
      this.a.lerpVectors(this.de, this.para, v.percurso.tipo === 'subir' ? p * p : 1 - (1 - p) ** 2);
      this.a.y = this.de.y + (this.para.y - this.de.y) * (v.percurso.tipo === 'subir' ? 1 - (1 - p) ** 2 : p * p);
      const x = this.a.x + raio * Math.cos(f), z = this.a.z + raio * Math.sin(f);
      const y = this.a.y + escala * (.08 + h * .96 + arco * .39);
      if (nevoa) {
        if (this.fumos >= this.vapor.instanceMatrix.count) break;
        this.matriz.makeScale(escala * forca * (.55 + .38 * semente(i * 17)), f + t * 4, 1).setPosition(x, y, z);
        this.vapor.setMatrixAt(this.fumos++, this.matriz);
      } else {
        this.grao(x, y, z, forca * escala * (.016 + .033 * semente(i * 11)), corDoPo(i));
      }
    }
  }

  /** 23/12/2026 (D-231): quem se desconecta. Os grãos partem da silhueta e se perdem no alto (movimento/desconexao.ts). */
  desfazer(v: Pick<TravessiaVisual, 'x' | 'y' | 't' | 'reduzido'>, escala: number) {
    const base = this.altura(v.x, v.y);
    const n = v.reduzido ? 38 : 150;
    for (let i = 0; i < n; i++) {
      const g = graoDesfeito(i, v.t, v.reduzido, this.solto);
      this.grao(v.x + .5 + escala * g.dx, base + escala * g.alto, v.y + .5 + escala * g.dy, .052 * escala * g.tamanho, corDoPo(i));
    }
  }

  /** Marco 63 (D-239): a engrenagem aberta gira sob os pés do Artífice e solta faíscas enquanto o Núcleo o ergue. */
  private sustentar(v: TravessiaVisual, corpo: T.Vector3, escala: number) {
    const { t, reduzido } = v;
    const k = rampa(.02, .16, t) * (1 - rampa(.84, .99, t));
    if (k <= 0) return;
    const dentes = reduzido ? 8 : 16, giro = reduzido ? 0 : t * 7, y = corpo.y - .05 * escala;
    for (let i = 0; i < dentes; i++) {
      // As duas metades da engrenagem deixam um vão de cada lado.
      if (i % (dentes / 2) === 0) continue;
      const f = giro + (i * TAU) / dentes, r = (i % 2 ? .36 : .3) * escala * k;
      this.grao(corpo.x + r * Math.cos(f), y, corpo.z + r * Math.sin(f), .05 * escala, i % 2 ? 0xd86fb8 : 0xffd9f2);
    }
    for (let i = 0; i < (reduzido ? 0 : 10); i++) {
      const p = (t * 3.2 + semente(i)) % 1, f = i * 2.4;
      this.grao(corpo.x + .16 * Math.cos(f), y - p * .5 * escala, corpo.z + .16 * Math.sin(f), .035 * (1 - p) * k, i % 3 ? 0xd86fb8 : 0xfff0fa);
    }
  }

  desenhar(v: TravessiaVisual, corpo: T.Object3D, escala: number, astrais: AnimaisAstrais, angulo: number) {
    const { percurso: s, t, reduzido } = v;
    this.de.set(s.deX + .5, this.altura(s.deX, s.deY), s.deY + .5);
    this.para.set(s.paraX + .5, this.altura(s.paraX, s.paraY), s.paraY + .5);
    switch (v.classe) {
      case 'mago': this.runa(t, reduzido); break;
      case 'arqueiro': this.arpeu(v, corpo, escala); break;
      case 'necromante':
      case 'alquimista': this.dispersar(v, escala); break;
      case 'tecnoartifice': this.sustentar(v, corpo.position, escala); break;
      case 'aventureiro': {
        const sobe = s.tipo === 'subir';
        const p = sobe ? (t - .24) / .61 : (t - .31) / .66;
        if (!v.animal || p <= 0 || p >= 1) break;
        const k = rampa(0, .18, p) * (1 - rampa(.55, 1, p));
        this.a.copy(corpo.position);
        this.a.y = Math.max(Math.min(this.de.y, this.para.y), this.a.y - .6 * escala);
        this.a.x -= Math.cos(angulo) * .2;
        this.a.z -= Math.sin(angulo) * .2;
        astrais.mostrar(v.animal, this.a, angulo, escala * .67 * k, .6 * p);
        break;
      }
      case 'guerreiro': {
        const pouso = t > .5;
        const p = pouso ? rampa(.83, 1, t) : rampa(.045, .24, t);
        const base = pouso ? this.para : this.de;
        if (p <= 0 || p >= 1) break;
        for (let i = 0; i < (reduzido ? 5 : 14); i++) {
          const f = i * 2.4;
          const raio = .12 + p * (.23 + semente(i) * .32);
          this.grao(base.x + raio * Math.cos(f), base.y + .04 + .13 * Math.sin(Math.PI * p), base.z + raio * Math.sin(f), .055 * (1 - p), i % 3 ? 0xb88a5a : 0xf6d696);
        }
      }
    }
  }

  finalizarPedidos() {
    this.pecas.count = this.solidos;
    this.vapor.count = this.fumos;
    this.pecas.visible = this.solidos > 0;
    this.vapor.visible = this.fumos > 0;
    if (this.solidos) {
      this.pecas.instanceMatrix.needsUpdate = true;
      if (this.pecas.instanceColor) this.pecas.instanceColor.needsUpdate = true;
    }
    if (this.fumos) this.vapor.instanceMatrix.needsUpdate = true;
    this.solidos = this.fumos = 0;
  }

  destruir() {
    for (const lote of [this.pecas, this.vapor]) {
      lote.removeFromParent();
      lote.geometry.dispose();
      lote.material.dispose();
      lote.dispose();
    }
  }
}
