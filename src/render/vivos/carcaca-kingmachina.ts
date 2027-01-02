import * as THREE from 'three';
import { polir } from '../metal-kingmachina';
import { PLACAS, Relevos } from './relevos-kingmachina';

export const CARCACA = 'carcaca-kingmachina';
const recolhidas = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
const chassis = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();

export function semPlacas(g: THREE.BufferGeometry) {
  return chassis.get(g);
}

/** A versão curta compartilha os vértices. Só o ator que veste o Colosso troca de índice. */
export function semBraco(g: THREE.BufferGeometry) {
  return recolhidas.get(g);
}

type Faixa = number[];

function em<T>(lista: readonly T[], i: number): T {
  const valor = lista[i];
  if (valor === undefined) throw new RangeError('Contorno inválido da carcaça');
  return valor;
}

type Peso = [string, string?, number?];
type Perfil = [number, number, number, number, number, ...Peso];
const prata = 0x424a58, titanio = 0x29313c, sombra = 0x232632, fenda = 0x0c0c17;

// Uma superfície contínua na pose de referência do próprio GLB. As junções
// reutilizam os vértices de contorno, inclusive quando os ossos giram.
// Coordenadas em mm. Cada perfil contém altura, raios, recuo, cor e pesos.
export function montarCarcaca(pele: THREE.SkinnedMesh): void {
  const pontos: number[] = [], indices: number[] = [], tons: number[] = [], juntas: number[] = [], pesos: number[] = [];
  const osso = new Map(pele.skeleton.bones.map((b,i) => [b.name,i]));
  const tinta = new THREE.Color();
  function vertice(x: number, y: number, z: number, cor: number, [a,b = a,p = 1]: Peso) {
    const i = pontos.length/3;
    pontos.push(x/1000,y/1000,z/1000);
    juntas.push(osso.get(a) ?? 0,osso.get(b) ?? 0,0,0);
    pesos.push(p,1-p,0,0);
    tinta.setHex(cor).toArray(tons,i*3);
    return i;
  }
  function unir(a: Faixa, b: Faixa, inicio = 0, fim = a.length) {
    for (let j=inicio; j<fim; j++) {
      const i=j%a.length, k=(j+1)%a.length;
      indices.push(em(a,i),em(a,k),em(b,k),em(a,i),em(b,k),em(b,i));
    }
  }
  function anel(n: number, criar: (s: number, c: number, j: number) => number) {
    return Array.from({length:n},(_,j) => {
      const a = 2*Math.PI*j/n;
      return criar(Math.sin(a),Math.cos(a),j);
    });
  }

  // A lombar afunila até a longarina central. O espaço entre ela e as
  // costelas fica vazio, inclusive quando o tronco gira com a animação.
  const tronco: Perfil[] = [
    [938,166,119,-18,titanio,'pelvis'],[1012,95,87,-10,titanio,'pelvis','spine_01',.45],
    [1080,53,61,-28,sombra,'spine_01'],[1130,52,62,-28,titanio,'spine_01','spine_02',.6],
    [1215,45,38,-61,sombra,'spine_02'],[1265,39,25,-86,titanio,'spine_02','spine_03',.5],
    [1300,40,23,-101,titanio,'spine_03'],[1340,51,25,-105,titanio,'spine_03'],
    [1390,71,28,-98,titanio,'spine_03'],[1440,161,62,-63,titanio,'spine_03'],
    [1486,174,99,-25,titanio,'spine_03'],[1514,139,86,-30,titanio,'spine_03'],
    [1527,102,84,-32,sombra,'spine_03','neck_01',.65],[1546,76,76,-36,titanio,'neck_01'],
    [1587,49,54,-34,titanio,'neck_01','Head',.5],[1605,64,68,-30,sombra,'Head'],
  ];
  const corpo: Faixa[] = [];
  for (const [y,rx,rz,z,cor,...peso] of tronco) {
    const anterior = corpo.at(-1);
    const linha = anel(32,(s,c) => vertice(rx*s,y,z+rz*c,cor,peso));
    if (anterior) {
      if (y>1340 && y<=1514) unir(anterior,linha,28,52);
      else unir(anterior,linha);
    }
    corpo.push(linha);
  }

  // As duas pernas partilham o arco sob a bacia.
  const quadril = em(corpo,0);
  const arco = Array.from({length:7},(_,i) => vertice(0,881+Math.abs(i-3)*10,79-i*32,sombra,['pelvis']));
  for (const lado of [-1,1]) {
    const coxa = lado<0?'thigh_r':'thigh_l', perna = lado<0?'calf_r':'calf_l', pe = lado<0?'foot_r':'foot_l';
    const perfis: Perfil[] = [
      [5,68,135,0,sombra,pe],[17,78,157,0,sombra,pe],[33,79,157,0,titanio,pe],
      [64,76,152,1,prata,pe],[84,71,131,-7,prata,pe],[99,68,102,-30,prata,pe],
      [123,62,73,-68,titanio,pe,perna,.65],[157,42,44,-66,sombra,pe,perna,.24],
      [198,30,32,-54,prata,perna],[370,32,33,-41,prata,perna],[451,33,35,-40,titanio,perna],
      [490,45,46,-39,titanio,perna],[516,51,55,-32,sombra,perna,coxa,.8],
      [548,54,59,-28,prata,perna,coxa,.5],[581,49,50,-36,sombra,perna,coxa,.16],
      [612,35,36,-40,titanio,coxa],[756,40,41,-28,prata,coxa],[861,53,62,-22,titanio,coxa,'pelvis',.84],
    ];
    let ultima: Faixa = [];
    for (const [y,rx,rz,z,cor,...peso] of perfis) {
      const reducao = y<124 ? .91 : 1;
      const linha = anel(24,(s,c) => vertice(91*lado+rx*s*reducao,y,z+rz*c*reducao,
        y>=198 && y<=490 && Math.abs(s)>.88 ? titanio : cor,peso));
      if (ultima.length) unir(ultima,linha);
      else for (let j=2; j<24; j++) indices.push(em(linha,0),em(linha,j),em(linha,j-1));
      ultima = linha;
    }
    const topo = lado>0 ? [...quadril.slice(0,17),...arco.slice().reverse()] : [em(quadril,0),...arco,...quadril.slice(16)];
    const deslocamento = lado>0 ? 2 : 22;
    unir(ultima,topo.map((_,i)=>em(topo,(i+deslocamento)%24)));
  }

  // A mandíbula continua a lateral do pescoço. Os dois lados do rosto
  // conservam o mesmo eixo dos olhos, da sobrancelha e da maçã do rosto.
  const rosto = [
    [[13,1572,89],[26,1581,84],[43,1591,65],[58,1601,42],[64,1614,10],[61,1625,-20]],
    [[20,1596,92],[33,1600,84],[53,1610,67],[68,1623,35],[74,1636,8],[69,1643,-22]],
    [[27,1620,89],[42,1625,80],[60,1632,65],[74,1644,38],[80,1654,8],[82,1658,-32]],
    [[29,1642,88],[42,1649,81],[60,1659,66],[73,1666,41],[82,1675,8],[88,1676,-35]],
    [[21,1652,91],[36,1657,88],[52,1661,80],[70,1671,55],[81,1680,12],[89,1684,-35]],
    [[17,1674,93],[33,1675,90],[50,1678,83],[65,1682,67],[80,1688,20],[90,1691,-34]],
    [[16,1695,90],[33,1689,88],[49,1695,81],[63,1703,68],[77,1702,37],[89,1705,-34]],
    [[12,1703,96],[33,1708,92],[53,1714,83],[64,1712,66],[76,1712,39],[86,1718,-33]],
    [[8,1710,99],[32,1719,95],[52,1725,84],[63,1721,66],[74,1721,36],[83,1727,-30]],
    [[4,1733,96],[30,1734,90],[51,1736,80],[62,1737,65],[72,1737,37],[75,1742,-18]],
    [[4,1760,87],[26,1760,82],[50,1754,71],[62,1750,58],[70,1748,34],[75,1750,-21]],
  ] as const;
  let anterior = em(corpo,corpo.length-1).slice(24,30).reverse();
  for (const [k,perfil] of rosto.entries()) {
    const linha = perfil.map(([x,y,z],j) => vertice(-x,y,z-(k>=8 ? 4 : 0),j>=4 ? titanio : k===7 || (k===6 && j===1) ? fenda : 0x2b3039,['Head']));
    unir(anterior,linha,0,5);
    anterior = linha;
  }

  // A abertura da cava tem 24 vértices, os mesmos do braço até a mão.
  const cava = [...em(corpo,7).slice(20,29), ...[8,9,10].map(i=>em(em(corpo,i),28)),
    ...em(corpo,11).slice(20,29).reverse(), ...[10,9,8].map(i=>em(em(corpo,i),20))];
  const relevos = new Relevos(vertice,unir);
  relevos.rosto();
  relevos.tronco();
  relevos.dorso();
  relevos.quadril();
  relevos.pernas();
  const semBlindagem = indices.length;
  for (const placa of PLACAS) relevos.placa(placa);
  const corte = indices.length;
  relevos.braco();
  const braco: Perfil[] = [
    [201,100,114,-56,prata,'upperarm_r','spine_03',.58],[235,117,121,-61,prata,'upperarm_r','spine_03',.86],
    [270,123,125,-64,prata,'upperarm_r'],[290,116,117,-64,prata,'upperarm_r'],
    [304,64,67,-64,titanio,'upperarm_r'],
    [328,37,38,-64,prata,'upperarm_r'],[402,33,35,-68,prata,'upperarm_r'],
    [428,58,62,-69,titanio,'upperarm_r','lowerarm_r',.8],[445,62,67,-69,sombra,'upperarm_r','lowerarm_r',.5],
    [465,62,69,-68,titanio,'upperarm_r','lowerarm_r',.15],[502,42,44,-66,prata,'lowerarm_r'],
    [534,39,40,-65,prata,'lowerarm_r'],[625,36,36,-65,prata,'lowerarm_r'],
    [661,49,52,-65,titanio,'lowerarm_r','hand_r',.82],[684,43,48,-65,sombra,'lowerarm_r','hand_r',.45],
  ];
  let punho = cava;
  for (const [x,ry,rz,z,cor,...peso] of braco) {
    const raio = x<300 ? .82 : x>480 && x<661 ? .78 : .85;
    const linha = anel(24,(s,c) => vertice(-x,1455-raio*ry*c,z+raio*rz*s,cor,peso));
    const alinhada = linha.map((_,j)=>em(linha,(j+20)%24));
    unir(punho,alinhada);
    punho = alinhada;
  }

  // A luva herda as falanges animadas da mão original e fecha no punho.
  const g = pele.geometry, p = g.getAttribute('position'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight');
  const mapa = new Map<number,number>(), borda: number[] = [];
  function mao(i: number) {
    const feito = mapa.get(i);
    if (feito !== undefined) return feito;
    const j = pontos.length/3;
    pontos.push(p.getX(i),p.getY(i),p.getZ(i));
    juntas.push(si.getX(i),si.getY(i),si.getZ(i),si.getW(i));
    pesos.push(sw.getX(i),sw.getY(i),sw.getZ(i),sw.getW(i));
    const nome = pele.skeleton.bones[si.getX(i)]?.name;
    tinta.setHex(nome === 'hand_r' ? 0x484f5b : sw.getX(i) > .87 ? 0xb2c0ca : 0x252d3a).toArray(tons,j*3);
    mapa.set(i,j);
    if (p.getX(i)>-.693) borda.push(j);
    return j;
  }
  if (g.index) for (let i=0;i<g.index.count;i+=3) {
    const a=g.index.getX(i), b=g.index.getX(i+1), c=g.index.getX(i+2);
    if (Math.max(p.getX(a),p.getX(b),p.getX(c))<-.678) indices.push(mao(a),mao(b),mao(c));
  }
  const v = new THREE.Vector3(), u = new THREE.Vector3();
  if (borda.length) unir(punho,punho.map(i=>{
    v.fromArray(pontos,i*3);
    let d = Infinity, proximo = i;
    for (const j of borda) {
      const distancia = u.fromArray(pontos,j*3).distanceToSquared(v);
      if (distancia<d) { d=distancia; proximo=j; }
    }
    return proximo;
  }));

  const metal = polir(new THREE.MeshStandardMaterial({vertexColors:true,metalness:.76,roughness:.31,side:THREE.DoubleSide}));
  const malha = pele.clone(false);
  malha.name = CARCACA;
  malha.material = metal;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pontos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(tons,3));
  geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(juntas,4));
  geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(pesos,4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  relevos.suavizar(geo.getAttribute('normal') as THREE.BufferAttribute);
  malha.geometry = geo;
  const curta = new THREE.BufferGeometry();
  for (const [nome,atributo] of Object.entries(geo.attributes)) curta.setAttribute(nome,atributo);
  curta.setIndex(indices.slice(0,corte));
  recolhidas.set(geo,curta);
  const esqueleto = new THREE.BufferGeometry();
  for (const [nome,atributo] of Object.entries(geo.attributes)) esqueleto.setAttribute(nome,atributo);
  esqueleto.setIndex(curta.getIndex());
  esqueleto.setDrawRange(0,semBlindagem);
  chassis.set(geo,esqueleto);
  pele.parent?.add(malha);
}
