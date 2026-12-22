import * as THREE from 'three';
import type { Encanto, Golem } from '../../combat/mago';
import { corpoOculto, corpoVivo, montarGolem, raiosDoGolem } from '../golem';
import { labareda, estalactite, veu } from './golem3d';
import { CorposElementais3d } from './corpos-elementais3d';
import { alturaDoGolem } from '../altura-golem';
import { desenharFios } from '../fios-do-golem';
import type { EstadoJogo } from '../../core/estado';
import { msDe } from '../../core/tempo';
import { PALETAS_DO_CHAO } from '../chao-elemental';
import { montarCiclone, raioDoFunil } from '../ciclone';
import { corDoEncanto, gravarSelo, luz, ouro, pisoDoEncanto, tempoDoEncanto, volta } from '../selos-mago';
import type { AlturaDoChao3d, AreaNoChao3d, ChaosElementais3d } from './chao-elemental3d';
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
      const r = raioDoFunil(h);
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
  private readonly cristal = lote(new THREE.OctahedronGeometry(1), this.aura, 2048);
  private readonly rocha = lote(new THREE.DodecahedronGeometry(1), this.pedra, 768);
  private readonly metal = lote(new THREE.CylinderGeometry(1,.82,1,8),this.pedra,256);
  private readonly espiral = lote(fita(), this.vento,64);
  private readonly aco = new THREE.MeshStandardMaterial({ flatShading: true, roughness: .29, metalness: .65, emissive:0x221f19 });
  private readonly fio = lote(new THREE.CylinderGeometry(1,1,1,7), this.aco);
  private readonly placa = lote(new THREE.OctahedronGeometry(1), this.aco);
  private readonly amarelo = new THREE.MeshBasicMaterial({ toneMapped:false });
  private readonly halo = new THREE.MeshBasicMaterial({ transparent:true, opacity:.23, depthWrite:false, blending:THREE.AdditiveBlending, toneMapped:false });
  private readonly descarga = lote(new THREE.CylinderGeometry(.78,1,1,5), this.amarelo, 4096);
  private readonly corona = lote(new THREE.CylinderGeometry(.7,1,1,5), this.halo, 4096);
  private readonly pavio = lote(new THREE.CylinderGeometry(1,1,1,6), this.pedra, 768);
  private readonly elementos: CorposElementais3d;
  private readonly nevoa = new THREE.MeshBasicMaterial({ transparent: true, opacity: .47, depthWrite: false });
  private readonly brilho = new THREE.MeshBasicMaterial({ transparent: true, vertexColors: true, depthWrite: false });
  private readonly partes = {
    rocha: this.rocha, luz: this.cristal,
    aco: lote(new THREE.DodecahedronGeometry(1),this.aco),
    chama: lote(labareda(),this.brilho),
    gelo: lote(estalactite(),this.brilho),
    veu: lote(veu(),this.brilho,128),
    vulto: lote(new THREE.DodecahedronGeometry(1),this.nevoa,1024),
  };
  private readonly lotes = [...Object.values(this.partes),this.metal,this.espiral,this.fio,this.pavio,this.placa,this.descarga,this.corona];
  private readonly obj = new THREE.Object3D();
  private readonly tinta = new THREE.Color();
  private readonly selos: Selos3d;

  constructor(cena: THREE.Scene, private altura: AlturaDoChao3d,
    private particulas?: ChaosElementais3d, private costas?: (id: string) => THREE.Vector3 | undefined) {
    this.elementos = new CorposElementais3d(cena);
    this.selos = new Selos3d(cena,altura);
    cena.add(...this.lotes);
  }

  private por(l: THREE.InstancedMesh, cor: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, giro = 0, inclinacao = 0, avanco = 0) {
    if (l.count >= l.instanceMatrix.count) return;
    const o = this.obj;
    o.position.set(x,y,z);
    o.scale.set(sx,sy,sz);
    o.rotation.set(avanco,giro,inclinacao,'YXZ');
    o.updateMatrix();
    l.setMatrixAt(l.count, o.matrix);
    l.setColorAt(l.count++, this.tinta.setHex(cor));
  }

  private golem(g: Golem, tick: number, x: number, y: number, z: number, t: number, reduzido: boolean) {
    const a = Math.PI/2-(g.direcao ?? Math.PI/4);
    const cos = Math.cos(a), sen = Math.sin(a);
    const h = alturaDoGolem(g);
    if (g.elemento === 'terra' || g.elemento === 'gelo') {
      this.elementos.desenhar(g,x,y,z,a,h,tick,t,reduzido);
      return;
    }
    if (g.elemento === 'fogo' || g.elemento === 'raio') {
      let foco = 0;
      desenharFios(g,tick,t,reduzido,(tipo,cor,u,v,w,U,V,W,r) => {
        const dx = U-u, dy = V-v, dz = W-w, d = Math.hypot(dx,dz);
        const largura = h*r, comprimento = h*Math.hypot(d,dy);
        const malha = tipo === 'arco' ? this.descarga : tipo === 'metal' ? this.fio : tipo === 'folha' ? this.placa : this.pavio;
        const px = x+h*((u+U)*cos+(w+W)*sen)*.5, py = y+h*(v+V)*.5, pz = z+h*((w+W)*cos-(u+U)*sen)*.5;
        const giro = a+Math.atan2(-dz,dx), angulo = -Math.atan2(d,dy);
        this.por(malha,cor,px,py,pz,largura,tipo === 'folha' ? comprimento*.64 : comprimento+largura*.84,largura,giro,angulo);
        if (tipo === 'arco' && !reduzido) this.por(this.corona,0xffac00,px,py,pz,largura*2.4,comprimento+largura,largura*2.4,giro,angulo);
      }, (u,v,w,r) => {
        const i = foco++, s = i*.618+g.id*.39;
        const f = (t*(1.6+.35*Math.sin(i))+s)%1;
        const px = x+h*(u*cos+w*sen), pz = z+h*(w*cos-u*sen);
        this.particulas?.emitirDaForja(px,y+h*(v+r*(.3+f*.62)),pz,f,s,h*r*1.61,false,.98);
        if (i%2 === 0) {
          const b = .009*h*(1-f);
          this.por(this.cristal,i%6 ? 0xff6221 : 0xffde73,px+.13*h*f*Math.sin(s*11),
            y+h*(v+.32*f),pz+.08*h*f*Math.cos(s*13),b,b*2.9,b);
        }
      });
    } else {
      const k = g.elemento === 'sagrado' ? h/1.57 : h;
      const vivo = corpoVivo(g,tick);
      const costas = vivo && g.elemento === 'sagrado' ? this.costas?.(g.corpoId) : undefined;
      if (costas) {
        // A base das penas fica na altura dos ombros e recuada em relação ao peito.
        x = costas.x + .12*k*sen;
        y = costas.y - 1.27*k;
        z = costas.z + .12*k*cos;
      }
      let n = 0;
      montarGolem(g,tick,t,reduzido,(forma,cor,dx,dy,dz,rx,ry,rz,inclinacao=0,avanco=0) => {
        const px = x+k*(dx*cos+dz*sen), pz = z+k*(dz*cos-dx*sen);
        this.por(this.partes[forma],cor,px,y+k*dy,pz,k*rx,k*ry,k*rz,a,-inclinacao,avanco);
        if (g.elemento === 'trevas' && forma === 'vulto') {
          const i = n++;
          this.particulas?.emitirDaForja(px,y+k*Math.max(0,dy-ry),pz,(t*.91+i*.61)%1,i*.43,h*(rx*2.44+.092),true,.84);
        }
      },vivo);
    }
    raiosDoGolem(g,tick,reduzido,(x,y,X,Y,inicio,r,cor,fim) => {
      const baixo = this.altura(x,y)+inicio*h/1.4, alto = this.altura(X,Y)+fim*h/1.4;
      const d = Math.hypot(X-x,Y-y);
      const px = .5+(x+X)/2, py = (baixo+alto)/2, pz = .5+(y+Y)/2;
      const comp = Math.hypot(d,alto-baixo)+r, giro = Math.atan2(y-Y,X-x), angulo = -Math.atan2(d,alto-baixo);
      this.por(this.descarga,cor,px,py,pz,r,comp,r,giro,angulo);
      if (!reduzido) this.por(this.corona,0xffac00,px,py,pz,2.6*r,comp,2.6*r,giro,angulo);
    });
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
    this.elementos.iniciar();
    for (const l of this.lotes) l.count = 0;
    for (const c of estado.encantos ?? []) {
      if (c.tipo === 'golem' && corpoOculto(c,estado.tick)) continue;
      if (c.x < (vista[0] ?? 0)-4 || c.x > (vista[2] ?? 0)+4 || c.y < (vista[1] ?? 0)-4 || c.y > (vista[3] ?? 0)+4 || c.ateTick <= estado.tick) continue;
      const piso = pisoDoEncanto(c);
      if (piso) areas.push({ ...piso, chave: 'm'+String(c.id), faltaMs: msDe(c.ateTick-estado.tick), estatico: reduzido });
      gravarSelo(estado,c,reduzido,this.selos.traco);
      const x = c.x + .5, z = c.y + .5, y = this.altura(c.x,c.y);
      const { t, alfa, vida } = tempoDoEncanto(c,estado.tick,reduzido);
      const cor = corDoEncanto(c.elemento);
      const { borda } = PALETAS_DO_CHAO[c.elemento];
      if (c.tipo === 'tornado') {
        montarCiclone(c.elemento,c.id,t,reduzido,(forma,tinta,dx,dy,dz,sx,sy,sz,giro,inc) => {
          const lote = forma === 'espiral' ? this.espiral : this.partes[forma];
          this.por(lote,tinta,x+alfa*dx,y+dy,z+alfa*dz,sx*alfa,sy,sz*alfa,giro,inc);
        });
      } else if (c.tipo === 'golem') {
        const emerge = reduzido ? 0 : Math.max(0,1-t*2.8);
        this.golem(c,estado.tick,x,y-emerge*alturaDoGolem(c)*1.4,z,t,reduzido);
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
    this.elementos.concluir();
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
    this.elementos.destruir();
    this.selos.destruir();
    for (const l of this.lotes) { l.removeFromParent(); l.dispose(); l.geometry.dispose(); }
    this.aco.dispose();
    this.amarelo.dispose();
    this.halo.dispose();
    this.nevoa.dispose();
    this.brilho.dispose();
    this.pedra.dispose();
    this.aura.dispose();
    this.vento.dispose();
  }
}
