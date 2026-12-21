import * as THREE from 'three';
import type { Encanto } from '../../combat/mago';
import type { EstadoJogo } from '../../core/estado';
import { msDe } from '../../core/tempo';
import { PALETAS_DO_CHAO } from '../chao-elemental';
import { corDoEncanto, gravarSelo, luz, ouro, pisoDoEncanto, tempoDoEncanto, volta } from '../selos-mago';
import type { AlturaDoChao3d, AreaNoChao3d } from './chao-elemental3d';
import { Selos3d } from './selos3d';

function lote(geometria: THREE.BufferGeometry, material: THREE.Material, capacidade = 512) {
  const m = new THREE.InstancedMesh(geometria, material, capacidade);
  m.frustumCulled = false;
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.setColorAt(0, new THREE.Color());
  m.instanceColor?.setUsage(THREE.DynamicDrawUsage);
  m.count = 0;
  m.renderOrder = material.transparent ? 3 : 0;
  return m;
}

// Uma fita contínua. A crista é luminosa e o lado de baixo se dissolve,
// mantendo os inimigos visíveis através do funil.
function fita() {
  const pos: number[] = [], cores: number[] = [], indices: number[] = [];
  for (let i=0; i<=80; i++) {
    const u = i/80, a = u*volta*1.85;
    const f = Math.min(1,u*10,(1-u)*7);
    for (const v of [0,.78,1]) {
      const h = u + (v-.5)*f*.155;
      const r = .105+.94*h*h + .085*Math.sin(5*h);
      pos.push(Math.cos(a)*r,h*2.4,Math.sin(a)*r);
      cores.push(1,1,1,f*(v === 0 ? 0 : v === 1 ? .93 : .55));
    }
    if (i) for (const k of [i*3-3,i*3-2]) indices.push(k,k+1,k+3,k+1,k+4,k+3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(cores,4));
  g.setIndex(indices);
  return g;
}

export class Encantos3d {
  private readonly aura = new THREE.MeshBasicMaterial({ transparent: true, opacity: .91, depthWrite: false });
  private readonly vento = new THREE.MeshBasicMaterial({ transparent: true, vertexColors: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  private readonly pedra = new THREE.MeshStandardMaterial({ flatShading: true, roughness: .88 });
  private readonly cristal = lote(new THREE.OctahedronGeometry(1), this.aura);
  private readonly rocha = lote(new THREE.DodecahedronGeometry(1), this.pedra);
  private readonly metal = lote(new THREE.CylinderGeometry(1,.82,1,8),this.pedra,256);
  private readonly espiral = lote(fita(), this.vento,64);
  private readonly lotes = [this.cristal,this.rocha,this.metal,this.espiral];
  private readonly obj = new THREE.Object3D();
  private readonly tinta = new THREE.Color();
  private readonly selos: Selos3d;

  constructor(cena: THREE.Scene, private altura: AlturaDoChao3d) {
    this.selos = new Selos3d(cena,altura);
    cena.add(...this.lotes);
  }

  private por(l: THREE.InstancedMesh, cor: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, giro = 0, inclinacao = 0) {
    if (l.count >= l.instanceMatrix.count) return;
    const o = this.obj;
    o.position.set(x,y,z);
    o.scale.set(sx,sy,sz);
    o.rotation.set(0,giro,inclinacao,'YXZ');
    o.updateMatrix();
    l.setMatrixAt(l.count, o.matrix);
    l.setColorAt(l.count++, this.tinta.setHex(cor));
  }

  private golem(x: number, y: number, z: number, t: number, cor: number, clara: number, escura: number) {
    const v = .055*Math.sin(t*3);
    const basalto = 0x494353;
    // A frente da couraça acompanha a diagonal da câmera isométrica.
    const parte = (l: THREE.InstancedMesh, tinta: number, dx: number, dy: number, dz: number,
      sx: number, sy: number, sz: number, giro = 0, inclinacao = 0) => {
      const k = .88;
      this.por(l,tinta,x+(dx+dz)*k*Math.SQRT1_2,y+dy*k,z+(dz-dx)*k*Math.SQRT1_2,
        sx*k,sy*k,sz*k,giro+Math.PI/4,inclinacao);
    };
    parte(this.rocha,basalto,0,.76+v,0,.41,.48,.31,.3);
    parte(this.metal,ouro,0,.59+v,0,.33,.093,.29);
    parte(this.rocha,escura,0,1.03+v,0,.5,.34,.36,.1);
    parte(this.rocha,basalto,0,1.39+v,0,.27,.26,.26,.32);
    parte(this.metal,ouro,0,1.5+v,0,.25,.065,.24);
    parte(this.cristal,clara,0,1.37+v,.237,.185,.047,.07);
    // Veios na couraça, ombreiras fendidas e punhos suspensos.
    for (const s of [-1,1]) {
      parte(this.rocha,basalto,s*.21,.25,0,.224,.32,.245,s*.34);
      parte(this.cristal,cor,s*.19,1.06+v,.26,.054,.245,.07,0,-s*.99);
      parte(this.rocha,basalto,s*.51,1.11+v,0,.286,.3,.304,s*.29);
      parte(this.cristal,cor,s*.57,1.28+v,0,.15,.31,.167,.12,-s*.58);
      parte(this.metal,ouro,s*.64,.804-s*v,.115,.223,.131,.22,0,s*.18);
      parte(this.rocha,escura,s*.65,.564-s*v,.16,.273,.31,.255,s*.32);
      parte(this.cristal,cor,s*.65,.56-s*v,.38,.114,.147,.055,s*.24);
    }
    parte(this.cristal,ouro,0,.983+v,.342,.193,.29,.086);
    parte(this.cristal,cor,0,.983+v,.399,.141,.217,.086);
    parte(this.cristal,luz,0,1.025+v,.458,.075,.111,.041);
  }

  private lanca(estado: EstadoJogo, c: Extract<Encanto,{ tipo: 'lanca' }>, x: number, y: number, z: number, t: number, cor: number) {
    const alvo = c.fila.length ? estado.entidades.find(e => e.id === c.fila[0]) : undefined;
    const voo = estado.tick >= c.disparo && alvo;
    const g = voo ? Math.atan2(c.y-voo.y,voo.x-c.x) : Math.PI/4;
    // Em espera, a lança fica inclinada junto ao ombro, fora da coluna da barra
    // de vida e do emblema. Em voo o centro volta à posição simulada.
    const h = y+(voo ? 1 : 1.52+.075*Math.sin(4*t));
    const cos = Math.cos(g), sen = Math.sin(g);
    const a = voo ? 0 : .88;
    const haste = (l: THREE.InstancedMesh, tinta: number, d: number, r: number, largo: number, lado = 0, angulo = 0) => {
      const u = (voo ? 0 : 1.31) + d*Math.cos(a) - lado*Math.sin(a);
      const v = d*Math.sin(a) + lado*Math.cos(a);
      this.por(l,tinta,x+u*cos,h+v,z-u*sen,r,largo,r,g,Math.PI/2+a+angulo);
    };
    haste(this.metal,0x493343,-.22,.054,1.64);
    haste(this.cristal,cor,-.13,.079,1.01);
    for (const d of [-.93,-.31,.42,.55]) haste(this.metal,ouro,d,.09,.099);
    haste(this.cristal,cor,-1.07,.097,.25);
    haste(this.cristal,cor,.844,.185,.479);
    haste(this.cristal,luz,.958,.115,.39);
    for (const s of [-1,1]) {
      haste(this.cristal,ouro,.53,.083,.28,s*.13,s*.72);
      haste(this.cristal,cor,-.74,.074,.36,s*.083,-s*.39);
    }
    if (voo) haste(this.cristal,cor,-1.26,.053,.72);
    else for (let i=0; i<5; i++) {
      const b = 4*t+i*volta/5;
      const u = 1.31-.31*Math.sin(a)*Math.sin(b), v = .31*Math.cos(b);
      this.por(this.cristal,c.manual ? ouro : cor,x+u*cos+v*sen,h+.31*Math.cos(a)*Math.sin(b),z-u*sen+v*cos,.052,.103,.052,g,Math.PI/2+a);
    }
  }

  quadro(estado: EstadoJogo, vista: number[], reduzido = false, areas: AreaNoChao3d[] = []) {
    for (const l of this.lotes) l.count = 0;
    for (const c of estado.encantos ?? []) {
      if (c.x < (vista[0] ?? 0)-4 || c.x > (vista[2] ?? 0)+4 || c.y < (vista[1] ?? 0)-4 || c.y > (vista[3] ?? 0)+4 || c.ateTick <= estado.tick) continue;
      const piso = pisoDoEncanto(c);
      if (piso) areas.push({ ...piso, chave: 'm'+String(c.id), faltaMs: msDe(c.ateTick-estado.tick), estatico: reduzido });
      gravarSelo(estado,c,reduzido,this.selos.traco);
      const x = c.x + .5, z = c.y + .5, y = this.altura(c.x,c.y);
      const { t, alfa, vida } = tempoDoEncanto(c,estado.tick,reduzido);
      const cor = corDoEncanto(c.elemento);
      const { meio, borda } = PALETAS_DO_CHAO[c.elemento];
      if (c.tipo === 'tornado') {
        const a = 5*t;
        for (let i=0; i<3; i++) {
          const r = (.92+i*.075)*alfa;
          this.por(this.espiral,i === 1 ? borda : cor,x,y+.04,z,r,.95,r,a+i*volta/3,.075);
        }
        for (let i=0; i<12; i++) {
          const u = (i*.39+t*.53)%1, r = .23+u*u, g = a+i*2.4;
          this.por(this.cristal,i%3 ? cor : borda,x+r*Math.cos(g),y+.17+u*2.1,z-r*Math.sin(g),.044,.154*alfa,.044,g+Math.PI/2,.97);
        }
      } else if (c.tipo === 'golem') {
        const emerge = reduzido ? 0 : Math.max(0,1-t*2.8);
        this.golem(x,y-emerge*1.46,z,t,cor,borda,meio);
      } else if (c.tipo === 'lanca') {
        this.lanca(estado,c,x,y,z,t,cor);
      } else if (c.tipo === 'chuva') {
        const n = reduzido ? 9 : 24;
        for (let i=0;i<n;i++) {
          const g = i*2.4, r = Math.sqrt((i+.5)/n)*c.raio;
          const u = (i*.61+t*1.55)%1;
          const px = x+r*Math.cos(g), pz = z+r*Math.sin(g);
          const h = this.altura(px-.5,pz-.5)+.04;
          if (u < .85) {
            const d = (.85-u)*3;
            this.por(this.cristal,i%4 ? cor : borda,px+.16*d,h+d,pz,.034,.244*alfa,.034,0,-.16);
          } else {
            const l = (u-.85)*1.37;
            this.por(this.cristal,borda,px,h,pz,l,.041,l);
          }
        }
      } else if (c.tipo === 'prisma' || c.tipo === 'elo') {
        const n = c.tipo === 'prisma' ? c.restantes : 1;
        for (let i=0; i<n; i++) {
          const g = t*2+i*volta/n, r = c.tipo === 'prisma' ? .79 : 0;
          const px = x+r*Math.cos(g), pz = z+r*Math.sin(g), h = y+(r ? .82 : 2.04)+.1*Math.sin(g);
          this.por(this.cristal,cor,px,h,pz,.128,.265,.128,g);
          this.por(this.metal,ouro,px,h,pz,.134,.05,.134,g);
          if (!r) {
            this.por(this.cristal,luz,px,h,pz,.063,.37,.063,Math.PI/4,Math.PI/2);
            for (let k=0; k<c.restantes; k++) {
              const a = g+k*volta/c.restantes;
              this.por(this.cristal,ouro,px+.38*Math.cos(a),h+.12*Math.cos(a),pz+.38*Math.sin(a),.055,.087,.055,a);
            }
          }
        }
      } else if (c.tipo === 'onda' || c.tipo === 'explosao') {
        for (let i=0;i<12;i++) {
          const g = i*volta/12, r = c.raio*(reduzido ? .8 : 1-(1-vida)**4);
          this.por(this.cristal,i%2 ? cor : borda,x+r*Math.cos(g),y+.24,z-r*Math.sin(g),.077,.54*alfa,.077,g,-.55);
        }
      }
    }
    this.terminar();
  }

  private terminar() {
    this.selos.terminar();
    for (const l of this.lotes) {
      l.visible = l.count > 0;
      if (!l.visible) continue;
      for (const a of [l.instanceMatrix,l.instanceColor]) if (a) {
        a.clearUpdateRanges();
        a.addUpdateRange(0,l.count*a.itemSize);
        a.needsUpdate = true;
      }
    }
  }

  amostrar(desenhar: () => void) {
    try {
      this.selos.traco(0,0,1,1,.04,ouro,1);
      for (const l of this.lotes) this.por(l,ouro,.5,.65,.5,.12,.12,.12);
      this.terminar();
      desenhar();
    } finally {
      for (const l of this.lotes) l.count = 0;
      this.terminar();
    }
  }

  destruir() {
    this.selos.destruir();
    for (const l of this.lotes) { l.removeFromParent(); l.dispose(); l.geometry.dispose(); }
    this.pedra.dispose();
    this.aura.dispose();
    this.vento.dispose();
  }
}
