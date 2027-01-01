import { type BufferAttribute, Vector3 } from 'three';
import { seg } from './sombrio-base';

type Ponto = [number,number,number];
type Peso = [string,string?,number?];
type Perfil = [number,number,number];
type Vertice = (x:number,y:number,z:number,cor:number,p:Peso)=>number;
type Unir = (a:number[],b:number[],inicio?:number,fim?:number)=>void;
const prata = 0xdce5ed, titanio = 0x909ba9, cromo = 0xf1f6fa, aco = 0x677280;
const grafite = 0x39404d, junta = 0x1d222c, fundo = 0x10121c, rubi = 0xf24a91;
const V = (p:Ponto) => new Vector3(...p);

/**
 * Relevos da carcaça em milímetros. Compartilham os índices, pesos e material
 * da pele articulada. A ordem deixa o segmento retrátil no fim do índice.
 */
export class Relevos {
  private readonly normais = new Map<number, Vector3>();

  // Evita vincos causados pelo peso desigual dos triângulos na região curva.
  suavizar(n:BufferAttribute) {
    for (const [i,v] of this.normais) n.setXYZ(i,v.x,v.y,v.z);
  }

  constructor(private readonly vertice: Vertice, private readonly unir: Unir) {}

  // Perfil de revolução com rebaixos, flange externa e eixo central.
  private torno(p:Peso, centro:Ponto, eixo:Ponto, perfil:Perfil[], lados=20) {
    const n = seg(lados,Math.min(lados,10)), o = V(centro), w = V(eixo).normalize();
    const u = new Vector3(0,1,0);
    if (Math.abs(w.y)>.9) u.set(0,0,1);
    u.cross(w).normalize();
    const v = new Vector3().crossVectors(w,u), ponto = new Vector3();
    const circulo = Array.from({length:n},(_,i)=>{
      const a = i*2*Math.PI/n;
      return u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v,Math.sin(a));
    });
    let antes: number[] = [];
    for (const [z,r,cor] of perfil) {
      const faixa = circulo.map(d=>{
        ponto.copy(o).addScaledVector(w,z).addScaledVector(d,r);
        return this.vertice(ponto.x,ponto.y,ponto.z,cor,p);
      });
      if (antes.length) this.unir(antes,faixa);
      antes = faixa;
    }
  }

  private rotor(p:Peso, centro:Ponto, eixo:Ponto, r:number, luz=false) {
    const perfis:Perfil[] = [[-.66,.73,junta],[-.26,1,grafite],[-.08,1,titanio],
      [0,.91,cromo],[0,.77,aco],[-.12,.72,fundo],[-.14,.56,junta],
      [.01,.54,aco],[.065,.48,luz?rubi:titanio],[.07,.41,grafite],[.04,0,junta]];
    this.torno(p,centro,eixo,perfis.map(([h,d,c])=>[h*r,d*r,c]),24);
  }

  // A haste cromada entra no cilindro, com um anel de retenção na ponta.
  private pistao(p:Peso, a:Ponto, b:Ponto, raio:number) {
    const d = V(b).sub(V(a)), l = d.length(), r = raio;
    this.torno(p,a,[d.x,d.y,d.z],[[0,r,junta],[l*.09,r*1.18,aco],[l*.14,r,titanio],
      [l*.5,r,grafite],[l*.51,r*1.14,aco],[l*.57,r*1.14,cromo],[l*.59,r*.58,fundo],
      [l*.61,r*.58,prata],[l*.92,r*.58,cromo],[l*.94,r,junta],[l,r,aco]],12);
  }

  // Contorno externo, face lateral, chanfro e crista. Os pontos do perímetro
  // têm profundidades independentes para acompanhar o volume do corpo.
  private escudo(p:Peso, borda:Ponto[], centro:Ponto, esp:number, cor=prata, eixo:Ponto=[0,0,1]) {
    const o=V(centro), dir=V(eixo).normalize(), normal=new Vector3();
    const curva:Vector3[] = [];
    // Dois pontos por canto deixam um raio curto de usinagem. A normal
    // média define o plano tangente à coroa, sem vincos radiais no centro.
    for (const [i,ponto] of borda.entries()) {
      const vizinho=borda[(i+1)%borda.length];
      if (!vizinho) continue;
      const a=V(ponto), b=V(vizinho);
      normal.add(a.clone().sub(o).cross(b.clone().sub(o)));
      curva.push(a.clone().lerp(b,.075),a.clone().lerp(b,.925));
    }
    normal.normalize();
    const sentido=Math.sign(normal.dot(dir)) || 1;
    const raio=curva.reduce((s,b)=>s+b.distanceTo(o),0)/curva.length;
    const perfil:Perfil[] = [[0,-esp*2.3,junta],[.84,-esp*1.6,junta],[.98,-esp*.76,grafite],
      [1,-esp*.59,aco],[1,-esp*.38,titanio],[.985,-esp*.31,prata],
      [.9,-esp*.04,cor],[.86,0,cor],[.62,0,cor],[.31,0,cor],[.09,0,cor],[0,0,cor]];
    let anterior:number[]=[];
    for (const [escala,altura,tom] of perfil) {
      const faixa=curva.map(b=>{
        const v=b.clone().sub(o).multiplyScalar(escala);
        if (altura===0) v.addScaledVector(normal,-v.dot(normal)*(1-escala/.86));
        v.add(o).addScaledVector(dir,altura);
        const i=this.vertice(v.x,v.y,v.z,tom,p);
        if (altura===0) {
          const radial=v.clone().sub(o);
          radial.addScaledVector(normal,-radial.dot(normal));
          this.normais.set(i,normal.clone().addScaledVector(radial,sentido*.57/raio).normalize());
        }
        return i;
      });
      if (anterior.length) this.unir(anterior,faixa);
      anterior=faixa;
    }
  }

  // A bochecha envolve a órbita. O maxilar sobe até a dobradiça na têmpora.
  rosto() {
    const p:Peso=['Head'];
    this.escudo(p,[[-5,1710,102],[-18,1713,104],[-46,1720,98],[-69,1715,76],
      [-86,1724,38],[-77,1749,37],[-54,1762,79],[-6,1762,95]],[-42,1736,105],8,prata,[-.4,0,1]);
    this.escudo(p,[[-15,1691,93],[-34,1685,94],[-52,1691,87],[-69,1706,64],[-79,1704,42],
      [-85,1680,26],[-69,1667,63],[-53,1639,84],[-29,1630,92],[-27,1661,93]],
      [-50,1675,98],9,prata,[-.38,0,1]);
    this.escudo(p,[[-12,1596,97],[-33,1601,91],[-57,1616,77],[-73,1635,57],
      [-88,1669,14],[-87,1661,-8],[-78,1612,35],[-55,1589,62],[-17,1571,92]],
      [-51,1604,81],10,prata,[-.6,0,.8]);
    this.rotor(p,[-97,1686,-9],[-1,0,0],25,true);
    this.torno(p,[-97,1686,-9],[-1,0,0],[[0,8,junta],[2,7,aco],[2.2,4,grafite],[1,3,fundo]],10);
    this.escudo(p,[[-78,1710,53],[-69,1731,57],[-73,1744,39],[-87,1727,-4],[-91,1716,-7]],
      [-86,1726,28],6,aco,[-1,0,0]);
    this.pistao(p,[-84,1661,28],[-62,1610,61],5);
    this.pistao(p,[-81,1652,17],[-63,1611,46],3.4);
    this.torno(p,[-34,1701,91],[-.14,0,1],[[-8,15,fundo],[-2,14,grafite],[0,13,aco],
      [1,12,junta],[2,11,titanio],[3,10,aco],[3,9,junta],[1,8,fundo],[3,7,rubi],[2,5,fundo]],24);
    this.torno(['neck_01'],[0,1530,-35],[0,1,0],[[0,80,junta],[12,81,aco],
      [15,79,titanio],[19,74,fundo],[34,74,junta],[37,76,aco],[42,76,grafite],[46,68,fundo]],24);
    for (const s of [-1,1]) {
      this.pistao(['neck_01'],[s*53,1507,25],[s*60,1614,7],8);
    }
  }

  tronco() {
    const p:Peso=['spine_03'];
    for (const s of [-1,1]) {
      this.escudo(p,[[s*6,1321,172],[s*92,1259,156],[s*175,1306,118],
        [s*213,1362,73],[s*180,1453,101],[s*69,1471,143],[s*32,1445,161],
        [s*9,1382,174]],[s*90,1375,204],28);
      this.escudo(p,[[s*31,1461,149],[s*74,1479,139],[s*180,1457,99],[s*202,1473,45],
        [s*126,1534,47],[s*59,1524,84]],[s*99,1498,134],20,titanio);
      this.escudo(p,[[s*30,1261,-157],[s*160,1302,-127],[s*201,1400,-96],[s*144,1481,-130],
        [s*44,1504,-144],[s*22,1424,-178]],[s*96,1392,-192],20,titanio,[0,0,-1]);
      this.escudo(p,[[s*88,1481,81],[s*126,1504,64],[s*167,1510,22],[s*156,1487,-106],
        [s*91,1488,-103]],[s*134,1535,-14],18,aco,[0,1,0]);
      this.pistao(['spine_02'],[s*120,1020,67],[s*152,1305,62],13);
      this.rotor(['spine_02'],[s*144,1252,81],[s*.43,0,1],18);
      this.pistao(['spine_02'],[s*102,1031,91],[s*127,1292,95],7);
    }
    for (let i=0;i<3;i++) {
      const y=1286-i*79, r=146-i*12, z=158-i*5;
      const peso:Peso=i===0?['spine_02','spine_03',.62]:i===1?['spine_02']:['spine_01'];
      for (const s of [-1,1]) {
        this.escudo(peso,[[s*2,y-101,z+6],[s*(r-20),y-28,96],[s*r,y+45,61],
          [s*81,y-1,z-20],[s*2,y-9,z+6]],[s*59,y-42,z+10],17,i===0?aco:0x535e70);
      }
      this.escudo(peso,[[-21,y-74,-143],[21,y-74,-143],[26,y,-153],[-26,y,-153]],
        [0,y-33,-169],14,aco,[0,0,-1]);
    }
    this.torno(p,[0,1512,-22],[0,1,0],[[-26,102,junta],[-6,112,grafite],[9,111,titanio],
      [18,102,prata],[18,94,aco],[13,81,fundo]],28);
    for (const s of [-1,1]) {
      this.escudo(['spine_02'],[[s*143,1099,66],[s*161,1188,50],[s*157,1243,-32],
        [s*147,1173,-91],[s*131,1064,-72]],[s*176,1152,-18],18,aco,[s,0,0]);
    }
    this.escudo(p,[[0,1388,180],[36,1441,154],[0,1500,127],[-36,1441,154]],
      [0,1442,186],14,aco);
  }

  pernas() {
    for (const s of [-1,1]) {
      const x=91*s, lado=s<0?'r':'l';
      const perna:Peso=['calf_'+lado], coxa:Peso=['thigh_'+lado], pe:Peso=['foot_'+lado];
      this.escudo(coxa,[[x-54,641,35],[x,601,58],[x+54,641,35],[x+71,736,9],
        [x+23,759,48],[x-70,740,11]],[x,667,64],18,titanio);
      this.torno(perna,[x,542,-36],[s,0,0],[[26,52,junta],[60,56,grafite],[70,50,aco],[74,42,titanio]],20);
      this.rotor(perna,[x+83*s,541,-35],[s,0,0],45);
      this.escudo(perna,[[x,469,68],[x+64,517,44],[x+61,574,43],[x,609,68],
        [x-61,574,43],[x-64,517,44]],[x,548,94],26);
      this.escudo(perna,[[x,161,22],[x+49,199,-14],[x+81,380,-24],[x+64,479,23],
        [x,447,66],[x-64,479,23],[x-81,380,-24],[x-49,199,-14]],[x,361,83],25);
      this.pistao(perna,[x+52*s,148,-101],[x+77*s,484,-79],13);
      this.pistao(perna,[x+32*s,145,-131],[x+44*s,472,-132],10);
      this.rotor(pe,[x+60*s,114,-70],[s,0,0],30);
      this.torno(pe,[x,86,-70],[0,1,0],[[0,57,grafite],[7,70,aco],[19,72,prata],
        [39,69,titanio],[45,63,aco],[48,53,junta]],18);
      this.torno(pe,[x,14,7],[0,1,0],[[0,69,junta],[18,72,grafite],[30,67,aco]],16);
      this.escudo(pe,[[x-84,48,62],[x-72,51,144],[x-38,53,173],[x+38,53,173],
        [x+72,51,144],[x+84,48,62],[x+58,105,-14],[x-58,105,-14]],[x,113,95],23,titanio,[0,1,0]);
    }
  }

  braco() {
    const alto:Peso=['upperarm_r'], baixo:Peso=['lowerarm_r'];
    // Cúpula de seção variável sobre a rótula esférica do ombro.
    let anterior: number[] = [];
    const arcos: Perfil[] = [[155,73,grafite],[180,110,titanio],[216,136,prata],
      [251,145,prata],[279,139,prata],[299,134,titanio],[300,132,cromo],[307,123,aco],[298,92,junta]];
    for (const [x,r,cor] of arcos) {
      const faixa = Array.from({length:19},(_,i)=>{
        const a = (i-9)*.178;
        return this.vertice(-x+16*Math.sin(a)**2,1455+r*Math.cos(a),-61+r*Math.sin(a),cor,alto);
      });
      if (anterior.length) this.unir(anterior,faixa,0,18);
      anterior=faixa;
    }
    this.escudo(alto,[[-310,1515,-5],[-400,1510,-24],[-420,1457,3],[-390,1403,9],
      [-324,1409,-1],[-305,1450,19]],[-361,1461,33],19,prata);
    this.escudo(alto,[[-296,1528,-42],[-317,1532,-88],[-404,1507,-86],[-421,1504,-38]],
      [-346,1542,-62],12,aco,[0,1,0]);
    this.pistao(alto,[-303,1517,-94],[-431,1501,-97],16);
    this.pistao(alto,[-292,1496,-135],[-427,1485,-115],11);
    this.rotor(baixo,[-443,1455,11],[0,0,1],53);
    this.rotor(baixo,[-443,1455,-133],[0,0,-1],44);
    this.torno(baixo,[-444,1455,-12],[0,0,1],[[0,59,grafite],[6,60,titanio],[8,53,aco]],24);
    this.escudo(baixo,[[-466,1473,-4],[-492,1538,-42],[-557,1534,-47],[-651,1500,-48],
      [-670,1472,-21],[-646,1457,4],[-524,1478,24]],[-538,1504,24],18);
    this.escudo(baixo,[[-478,1436,1],[-505,1383,-28],[-577,1390,-30],[-659,1413,-45],
      [-665,1452,-13],[-532,1441,23]],[-541,1420,27],19);
    this.escudo(baixo,[[-479,1468,2],[-514,1510,-110],[-640,1489,-99],[-655,1469,-47]],
      [-551,1533,-57],15,titanio,[0,1,0]);
    this.pistao(baixo,[-484,1475,-141],[-644,1467,-118],16);
    this.pistao(baixo,[-476,1432,-134],[-647,1438,-115],12);
    this.torno(baixo,[-654,1455,-65],[-1,0,0],[[0,44,junta],[6,53,aco],[10,56,prata],
      [19,56,titanio],[22,47,grafite],[34,42,junta]],20);
    this.rotor(baixo,[-672,1456,-9],[0,0,1],20);
    this.escudo(['hand_r'],[[-685,1483,-36],[-741,1495,-15],[-786,1493,-32],[-789,1492,-99],
      [-720,1493,-109],[-684,1483,-86]],[-742,1510,-58],12,titanio,[0,1,0]);
  }
}
