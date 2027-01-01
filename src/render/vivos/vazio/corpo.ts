// Corpo próprio sobre o esqueleto do Necromante. As medidas locais são em metros.
// O vazio frontal absorve a luz. Os tecidos que o cercam só revelam as dobras de perfil.
import * as THREE from 'three';
import { aoLongo, Corpo, esfera, grupoEm, liso, pano, seg, V, type Ossos, type PecaSombria } from '../sombrio-base';
import { naDensidadeDoJogo, superficie } from '../skin-pano';
import type { Etapas } from '../montagem-em-fatias';
import { troncoDoVazio } from './tronco';

type Grupo = THREE.Group;
type Mat = THREE.Material;
type Ponto = readonly [number, number, number];
type Vetor = THREE.Vector3;
const sombra = new THREE.MeshBasicMaterial({ color: 0x010103, side: THREE.DoubleSide });
const pele = liso(0x080714, .73, .89);
const osso = liso(0x19172c, .62, .81);
const aro = liso(0x373044, .48, .72);
const fio = liso(0x5d536b, .45, .74);

function volume(g: Grupo, m: Mat, p: Ponto, r: Ponto, giro = 0): THREE.Mesh {
  const o = new THREE.Mesh(esfera(1, r[0]<.017?10:28, r[0]<.017?7:18), m);
  o.position.set(...p);
  o.scale.set(...r);
  o.rotation.x = giro;
  g.add(o);
  return o;
}

/** Os veios do pescoço, mangueiras e garras têm secção variável e terminam em ponta. */
function nervura(g: Grupo, m: Mat, pontos: Ponto[], raio: number, fim = .02, fechada = false): void {
  const curva = new THREE.CatmullRomCurve3(pontos.map(p => V(...p)), fechada);
  const n = seg(pontos.length * 4, pontos.length * 2), lados = seg(9, 5);
  const geo = new THREE.TubeGeometry(curva, n, raio, lados, fechada);
  const pos = geo.getAttribute('position'), c = V(), p = V();
  for (let j = 0; j <= n; j++) {
    const t = j / n;
    curva.getPointAt(t, c);
    const r = 1 - (1 - fim) * t ** 1.7;
    for (let i = 0; i <= lados; i++) {
      const k = j * (lados + 1) + i;
      p.fromBufferAttribute(pos, k).lerp(c, 1-r);
      pos.setXYZ(k, p.x, p.y, p.z);
    }
  }
  geo.computeVertexNormals();
  g.add(new THREE.Mesh(geo, m));
}

function cabeca(g: Grupo, panoEscuro: Mat): void {
  // O alto da cabeça é liso e fechado atrás. A frente afunda até uma cavidade sem fundo.
  g.rotateX(.68).rotateY(-.17).rotateZ(.03);
  const n = seg(88, 44);
  const pos: number[] = [], uv: number[] = [], indices: number[] = [];
  const perfil = [
    [-.164,.002],[-.155,.048],[-.133,.091],[-.103,.119],[-.063,.135],[-.012,.138],
    [.041,.132],[.088,.12],[.113,.111],[.118,.103],[.114,.096],[.091,.086],[.063,.078],[.02,.07],
  ] as const;
  const borda: Ponto[] = [];
  for (const [i,[z,r]] of perfil.entries()) {
    for (let j=0;j<=n;j++) {
      const a = j*Math.PI*2/n, h = Math.cos(a);
      const dobra = 1 + .021*Math.sin(9*a+z*10) + .012*Math.cos(17*a-z*13);
      const x = Math.sin(a)*r*(1+.17*h)*dobra;
      const y = .072 + h*r*1.34*dobra;
      const frente = z + .03*h + .009*Math.sin(6*a+z*8) + .016*Math.cos(2*a);
      if (i===9 && j%4===0 && j<n) borda.push([x,y,frente]);
      pos.push(x,y,frente);
      uv.push(j/n,i/13);
      if (i && j) {
        const k = i*(n+1)+j;
        indices.push(k-n-2,k-n-1,k, k-n-2,k,k-1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  g.add(new THREE.Mesh(geo,panoEscuro));
  nervura(g,aro,borda,.0045,1,true);
  volume(g,sombra,[0,.068,.032],[.099,.148,.057]);
  // Uma dobra desce por baixo do queixo e fecha a costura com a gola.
  volume(g,panoEscuro,[0,-.03,-.062],[.115,.117,.107]);
  // As lascas escorrem da têmpora até o pescoço. Fica livre a abertura negra inteira.
  for (const s of [-1,1]) for (let i=0;i<4;i++) {
    const x = s*(.108+.006*i);
    nervura(g, i%2 ? pele : osso, [[x,.13,.066-.034*i],[x*1.17,.066,.055-.03*i],
      [x*1.02,-.011,.05-.032*i],[x*.77,-.082,.017-.028*i],[x*.63,-.126-.015*i,-.018-.03*i]], .009);
  }
}

// Cada falange acompanha o osso correspondente no clipe, inclusive ao fechar a mão.
function mao(c: Corpo, extras: THREE.Object3D[], lado: string): void {
  const pulso = 'hand_'+lado;
  const centro = c.p('middle_01_'+lado);
  const palma = colocar(c,extras,pulso,centro);
  const l = centro.distanceTo(c.p(pulso))/c.u;
  volume(palma,pele,[0,-l*.52,0],[.04,l*.67,.047]);
  for (const dedo of ['thumb','index','middle','ring','pinky']) {
    const ossoDoDedo = (i: number) => `${dedo}_0${i}${i === 4 ? '_leaf' : ''}_${lado}`;
    const raiz = c.p(ossoDoDedo(1));
    const tendao = colocar(c,extras,pulso,raiz);
    const d = raiz.distanceTo(c.p(pulso))/c.u;
    nervura(tendao,osso,[[0,0,0],[0,-d*.56,0],[0,-d,0]],.013,.78);
    for (let j=0;j<3;j++) {
      const nome = ossoDoDedo(j+1), fim = c.p(ossoDoDedo(j+2));
      const falange = colocar(c,extras,nome,fim);
      const comp = fim.distanceTo(c.p(nome))/c.u;
      const r = (dedo==='thumb'?.015:.012)-j*.0015;
      volume(falange,osso,[0,0,0],[r,r,r]);
      nervura(falange,pele,[[0,.004,0],[0,-comp*.45,0],[0,-comp,0]],r,.79);
      if (j===2) nervura(falange,aro,[[0,-comp*.62,0],[0,-comp-.014,0],[0,-comp-.038,-.016]],r*.85);
    }
  }
}

function antebraco(g: Grupo, s: number, l: number): void {
  // As duas alças de cada braço mantêm a leitura do Bebedor. A seiva também virou breu.
  for (let i=0;i<2;i++) {
    const a = -.07-i*.088;
    const pontos: Ponto[] = [[s*.035,a,.028],[s*.087,a-.029,.052],[s*(.122-i*.019),a-.117,.012],
      [s*.087,a-.151,-.039],[s*.041,a-.088,-.027]];
    nervura(g,pele,pontos,.013,.85);
    nervura(g,aro,pontos.map(([x,y,z])=>[x+s*.01,y,z+.003]),.0028,.6);
  }
  for (const t of [.14,.24,.72,.84,.89]) {
    const r = t<.5 ? .059 : .041;
    const malha = new THREE.Mesh(new THREE.TorusGeometry(r,t===.84?.009:.004,seg(8,4),seg(30,12)), t===.89 ? fio : aro);
    malha.position.y = -l*t;
    malha.rotation.x = Math.PI/2+.1*Math.sin(t*25);
    g.add(malha);
  }
  for(let i=-2;i<=2;i++) {
    const a=i*.54;
    nervura(g,osso,[[s*.05*Math.cos(a),-.05,.05*Math.sin(a)],
      [s*.06*Math.cos(a),-l*.36,.06*Math.sin(a)],[s*.036*Math.cos(a+.3),-l*.84,.036*Math.sin(a+.3)]],.006);
  }
}

function pe(g: Grupo): void {
  volume(g,pele,[0,.014,.014],[.052,.106,.073],-.25);
  volume(g,pele,[0,-.021,.052],[.059,.066,.115],.31);
  volume(g,pele,[0,-.059,.122],[.067,.035,.084]);
  for (let i=-2;i<=2;i++) {
    const x = i*.024;
    nervura(g,osso,[[x*.61,.022,.06],[x,-.021,.133],[x*1.14,-.038,.195-.012*Math.abs(i)]],.014,.72);
    nervura(g,aro,[[x*1.1,-.037,.18-.012*Math.abs(i)],[x*1.3,-.055,.219-.01*Math.abs(i)],
      [x*1.42,-.086,.246-.014*Math.abs(i)]],.012);
  }
}

function membro(c: Corpo, extras: THREE.Object3D[], de: string, ate: string, largura: number, m: Mat): void {
  const a = c.p(de), b = c.p(ate);
  const raios = [.43,.91,1,.95,.87,.72,.57,.56,.15];
  const aneis = raios.map((r,i) => ({
    c: a.clone().lerp(b, i/(raios.length-1)*1.25-.12),
    rx: r*largura*c.u, rz: r*largura*c.u*1.08,
  }));
  extras.push(superficie({ aneis, colunas: 24, ruga:(i,_j,t)=>1+.065*Math.cos(t*7+i*.21),
    pesos: i=>[de,ate, i<7?1:i===7?.74:.38] }, m));
}

function colocar(c: Corpo, extras: THREE.Object3D[], nome: string, ate?: Vetor): Grupo {
  const a = c.p(nome);
  const grupo = grupoEm(c,a);
  if (ate) aoLongo(grupo,ate,a,1);
  c.prender(nome,grupo,extras);
  return grupo;
}

export function* corpoDoVazio(ossos: Ossos): Etapas<PecaSombria> {
  const c = new Corpo(ossos), extras: THREE.Object3D[] = [];
  const tecido = pano('#09091a', 7301, { aspereza: .87 }).clone();
  tecido.metalness = .89;
  yield;
  cabeca(colocar(c, extras, 'Head'), tecido);
  for (const lado of ['l','r']) {
    const s = lado==='l'?1:-1;
    const ombro='upperarm_'+lado, cotovelo='lowerarm_'+lado, pulso='hand_'+lado;
    const coxa='thigh_'+lado, joelho='calf_'+lado, tornozelo='foot_'+lado;
    yield;
    volume(colocar(c,extras,ombro),tecido,[0,-.011,0],[.077,.082,.078]);
    naDensidadeDoJogo(()=>{
      membro(c,extras,'clavicle_'+lado,ombro,.082,tecido);
      membro(c,extras,ombro,cotovelo,.069,tecido);
      membro(c,extras,cotovelo,pulso,.055,pele);
      membro(c,extras,coxa,joelho,.089,tecido);
      membro(c,extras,joelho,tornozelo,.066,pele);
    });
    const braco = colocar(c,extras,cotovelo,c.p(pulso));
    antebraco(braco,s,c.p(pulso).distanceTo(c.p(cotovelo))/c.u);
    mao(c,extras,lado);
    const base = colocar(c,extras,tornozelo);
    const rumo = c.p('ball_'+lado).sub(c.p(tornozelo));
    base.rotateY(Math.atan2(rumo.x,rumo.z));
    pe(base);
    const canela = colocar(c,extras,joelho,c.p(tornozelo));
    volume(canela,pele,[0,-.004,0],[.063,.076,.066]);
    volume(canela,osso,[0,-.015,.047],[.042,.069,.027],-.15);
    for(let i=0;i<4;i++) {
      const faixa=new THREE.Mesh(new THREE.TorusGeometry(.044-i*.001,.007,seg(7,4),seg(28,12)),i===2?aro:osso);
      faixa.position.y=-.29-i*.024;
      faixa.rotation.x=1.57+.18*Math.cos(i*3);
      faixa.rotation.y=.21*Math.sin(i*2);
      canela.add(faixa);
    }
    for(let i=0;i<5;i++) {
      const z = .054-.004*i;
      const x=s*(i-2)*.016;
      nervura(canela,osso,[[x,-.022,z],[x,-.12,z+.014],[x*.7,-.24,z-.007],[x*.45,-.385,z-.021]],.006);
    }
  }
  yield;
  naDensidadeDoJogo(() => { troncoDoVazio(c, extras, tecido); });
  return { extras, esconder: '.' };
}
