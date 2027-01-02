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

// A placa tem o mesmo perfil e pivô quando está no corpo e na máquina.
export type Placa = { osso:string; borda:Ponto[]; centro:Ponto; esp:number; eixo?:Ponto };
export const PLACAS: readonly Placa[] = [-1,1].flatMap((s):Placa[]=>{
  const x=91*s, lado=s<0?'r':'l';
  return [
    {osso:'spine_03',borda:[[s*7,1312,172],[s*92,1259,156],[s*175,1306,118],
      [s*213,1362,73],[s*180,1453,101],[s*69,1471,143],[s*39,1448,161],
      [s*57,1406,176]],centro:[s*108,1375,204],esp:28},
    {osso:'thigh_'+lado,borda:[[x-s*48,792,38],[x+s*29,697,46],[x+s*74,763,9],
      [x+s*78,862,12],[x+s*28,911,65],[x-s*27,874,74]],
      centro:[x+s*19,811,95],esp:22,eixo:[s*.22,0,1]},
    {osso:'calf_'+lado,borda:[[x,161,22],[x+49,199,-14],[x+81,380,-24],[x+64,479,23],
      [x,447,66],[x-64,479,23],[x-81,380,-24],[x-49,199,-14]],centro:[x,361,83],esp:25},
  ];
});
export const BRACADEIRAS: readonly Placa[] = [
  {osso:'lowerarm_r',borda:[[-466,1473,-4],[-492,1538,-42],[-557,1534,-47],[-651,1500,-48],
    [-670,1472,-21],[-646,1457,4],[-524,1478,24]],centro:[-538,1504,24],esp:18},
  {osso:'lowerarm_r',borda:[[-478,1436,1],[-505,1383,-28],[-577,1390,-30],[-659,1413,-45],
    [-665,1452,-13],[-532,1441,23]],centro:[-541,1420,27],esp:19},
];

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

  placa({osso,borda,centro,esp,eixo}:Placa) {
    this.escudo([osso],borda,centro,esp,prata,eixo);
  }

  tronco() {
    const p:Peso=['spine_03'];
    // O encaixe fica exposto quando o braço se desdobra na máquina.
    this.torno(p,[-151,1444,-57],[-1,0,0],[[-49,66,junta],[10,79,aco],[25,72,grafite],[33,49,junta]],18);
    this.rotor(p,[-191,1444,-57],[-1,0,0],54,true);
    for (const s of [-1,1]) {
      this.escudo(p,[[s*31,1461,149],[s*74,1479,139],[s*180,1457,99],[s*202,1473,45],
        [s*126,1534,47],[s*59,1524,84]],[s*99,1498,134],20,titanio);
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
    }
    this.torno(p,[0,1512,-22],[0,1,0],[[-26,102,junta],[-6,112,grafite],[9,111,titanio],
      [18,102,prata],[18,94,aco],[13,81,fundo]],28);
    // Moldura vazada. A seção interna recua até o núcleo, deixando o
    // cristal visível tanto pelo esterno como entre as costelas.
    const aro:Perfil[] = [[1.05,125,junta],[1.05,168,aco],[.96,181,cromo],[.84,181,titanio],
      [.79,177,grafite],[.75,169,fundo],[.75,158,0xa6577a],[.71,154,0xffbfd8],
      [.67,152,0xac496a],[.66,147,junta],[.83,107,0x742a48],[.95,84,junta]];
    const contorno=[[0,-95],[57,-5],[57,7],[0,95],[-57,7],[-57,-5]] as const;
    let anterior:number[]=[];
    for (const [r,z,cor] of aro) {
      const faixa=contorno.map(([x,y])=>this.vertice(x*r,1403+y*r,z-.22*y*r,cor,p));
      if (anterior.length) this.unir(anterior,faixa);
      anterior=faixa;
    }
    this.escudo(p,[[-73,1465,115],[0,1474,135],[73,1465,115],[64,1528,79],
      [-64,1528,79]],[0,1503,129],15,grafite);
    for (const y of [1219,1419]) {
      this.torno(p,[0,y,10],[0,1,0],[[-16,53,junta],[-9,72,aco],[-5,73,titanio],
        [3,74,prata],[9,70,grafite],[11,52,0x913957]],20);
    }
    for (const y of [1264,1332]) {
      this.torno(p,[0,y,10],[0,1,0],[[-10,67,junta],[-7,88,grafite],[-4,92,aco],
        [1,92,prata],[6,90,titanio],[8,80,0x6f3149],[10,67,junta]],20);
    }
  }

  // Arcos de seção octogonal. Cada costela contorna o flanco até o
  // suporte do peitoral, com um vão entre a face interna e a coluna.
  private costela(p:Peso, s:number, y:number, r:number, z:number) {
    const secao:Perfil[] = [[-12,14,grafite],[-6,21,aco],[7,21,cromo],[14,14,prata],
      [11,-8,titanio],[5,-18,aco],[-7,-18,junta],[-12,-11,junta]];
    let anterior:number[]=[];
    for (let i=0;i<=10;i++) {
      const t=i/10, a=.07+t*2.51, x=Math.sin(a), f=-Math.cos(a);
      const crista=Math.sin(t*2*Math.PI);
      const faixa=secao.map(([d,h,cor])=>this.vertice(s*x*(r+d),y+h*(.72+.49*crista)+37*t+24*crista,
        -18+f*(z+d-18*(1-t)**5),cor,p));
      if (anterior.length) this.unir(anterior,faixa);
      anterior=faixa;
    }
  }

  dorso() {
    const alto:Peso=['spine_03'], bacia:Peso=['pelvis'], nuca:Peso=['neck_01'];
    const tras:Ponto=[0,0,-1];
    // Cervicais entre o colar e a base do crânio.
    this.torno(nuca,[0,1558,-40],[0,1,0],[[0,61,junta],[23,62,grafite],[27,66,prata],
      [33,64,aco],[36,52,fundo],[48,52,grafite],[51,66,titanio],[62,69,aco],[70,61,junta]],18);
    this.escudo(['Head'],[[-72,1668,-54],[-67,1631,-67],[-38,1612,-102],
      [0,1606,-109],[38,1612,-102],[67,1631,-67],[72,1668,-54],[0,1683,-97]],
      [0,1641,-113],14,aco,tras);
    this.torno(alto,[0,1437,-201],tras,[[-96,54,junta],[-58,78,aco],[-40,74,grafite],[-28,58,junta]],16);
    for (const s of [-1,1]) {
      this.pistao(nuca,[s*52,1534,-98],[s*29,1632,-95],11);
      // Escápula em duas lâminas. A inferior apoia a primeira costela.
      this.escudo(alto,[[s*28,1507,-143],[s*93,1511,-132],[s*194,1476,-97],
        [s*215,1422,-110],[s*151,1409,-169],[s*83,1374,-196],[s*51,1421,-186]],
        [s*116,1452,-201],24,prata,tras);
      this.escudo(alto,[[s*69,1357,-192],[s*161,1394,-164],[s*196,1403,-111],
        [s*175,1340,-117],[s*68,1282,-172],[s*44,1310,-180]],
        [s*112,1345,-186],18,titanio,tras);
      this.pistao(alto,[s*26,1295,-158],[s*99,1462,-148],17);
      this.pistao(alto,[s*141,1493,-110],[s*31,1513,-128],10);
      this.costela(['spine_02','spine_03',.4],s,1271,174,138);
      this.costela(['spine_02'],s,1207,155,123);
      this.costela(['spine_02','spine_01',.6],s,1145,136,113);
      // Os êmbolos transferem o peso das costelas à bacia.
      this.pistao(['spine_01','spine_02',.7],[s*140,1030,-103],[s*69,1232,-122],18);
      this.pistao(['spine_01'],[s*77,1025,-133],[s*32,1161,-119],10);
      this.pistao(['spine_01'],[s*108,1021,-19],[s*144,1214,-21],14);
      this.escudo(bacia,[[s*21,975,-185],[s*83,962,-177],[s*174,965,-113],
        [s*178,1032,-93],[s*138,1059,-128],[s*47,1044,-163]],
        [s*97,1009,-183],20,aco,tras);
      this.rotor(bacia,[s*132,1016,-167],[s*.56,0,-1],27);
    }
    // Eixo central com discos intervertebrais e cristas chanfradas.
    const coluna:[number,number,Peso][]=[
      [1034,-159,['spine_01','pelvis',.4]],[1096,-141,['spine_01']],
      [1158,-143,['spine_01','spine_02',.4]],[1220,-154,['spine_02']],
      [1282,-166,['spine_02','spine_03',.4]],[1344,-173,alto],
    ];
    for (const [y,z,p] of coluna) {
      this.torno(p,[0,y,z+38],[0,1,0],[[-51,30,junta],[-25,30,aco],[-23,41,titanio],
        [10,41,grafite],[18,33,aco],[23,31,junta],[43,31,junta]],12);
      this.escudo(p,[[-49,y+21,z+14],[-24,y+19,z-4],[0,y+10,z-9],[24,y+19,z-4],
        [49,y+21,z+14],[40,y-12,z+8],[0,y-35,z-10],[-40,y-12,z+8]],
        [0,y-7,z-23],17,prata,tras);
    }
    this.rotor(alto,[0,1437,-201],tras,65);
    this.torno(alto,[0,1437,-201],tras,[[1,26,fundo],[6,24,aco],[7,22,prata],
      [7,18,grafite],[4,16,fundo],[5,13,rubi],[7,9,0xffbad9],[8,0,0xffe0ed]],20);
  }

  quadril() {
    const p:Peso=['pelvis'];
    this.torno(p,[0,996,-14],[0,1,0],[[-57,117,junta],[-33,144,grafite],
      [24,144,junta],[31,139,aco],[37,111,grafite],[40,82,junta]],20);
    this.escudo(p,[[-19,866,81],[19,866,81],[54,916,110],[70,980,120],[0,1006,144],
      [-70,980,120],[-54,916,110]],[0,937,149],24,grafite);
    this.escudo(p,[[0,915,147],[49,966,146],[34,1003,142],[-34,1003,142],
      [-49,966,146]],[0,969,170],15,aco);
    this.rotor(p,[0,972,174],[0,0,1],24,true);
    for (const s of [-1,1]) {
      this.escudo(p,[[s*41,946,133],[s*109,954,107],[s*180,936,41],
        [s*181,1007,21],[s*131,1036,95],[s*40,1001,145]],
        [s*108,989,144],20,titanio,[s*.5,0,1]);
      this.escudo(p,[[s*29,916,-133],[s*121,900,-120],[s*179,917,-61],
        [s*175,1009,-34],[s*87,993,-145],[s*24,969,-155]],
        [s*102,953,-158],21,grafite,[s*.4,0,-1]);
      this.torno(p,[s*102,909,-23],[s,0,0],[[0,72,junta],[38,83,grafite],
        [58,79,aco],[67,67,titanio],[68,46,junta]],18);
      this.rotor(p,[s*184,909,-23],[s,0,0],54);
    }
  }

  pernas() {
    for (const s of [-1,1]) {
      const x=91*s, lado=s<0?'r':'l';
      const perna:Peso=['calf_'+lado], coxa:Peso=['thigh_'+lado], pe:Peso=['foot_'+lado];
      // Cada proteção gira com o próprio fêmur, livre da outra perna.
      this.torno(coxa,[x,837,-26],[0,1,0],[[-44,44,junta],[-26,67,aco],
        [-19,69,prata],[4,72,grafite],[18,68,aco],[39,57,junta]],16);
      this.escudo(coxa,[[x+s*64,683,-4],[x+s*72,745,21],[x+s*82,842,-6],
        [x+s*67,837,-77],[x+s*51,734,-71]],
        [x+s*88,773,-32],15,aco,[s,0,0]);
      this.torno(coxa,[x,600,-38],[0,1,0],[[0,41,junta],[16,55,aco],[23,56,prata],
        [34,47,grafite],[58,46,aco],[65,35,junta]],14);
      this.pistao(coxa,[x+s*49,857,-69],[x+s*28,619,-78],17);
      this.pistao(coxa,[x-s*39,841,-67],[x-s*26,615,-75],13);
      this.escudo(coxa,[[x-s*50,641,35],[x,601,58],[x+s*54,641,35],[x+s*59,694,9],
        [x+s*21,682,52],[x-s*58,758,23]],[x,667,64],18,aco);
      this.torno(perna,[x,542,-36],[s,0,0],[[-54,0,junta],[-54,41,aco],[-48,50,titanio],
        [-35,50,aco],[-30,46,junta],[26,46,junta],[37,55,aco],[60,56,grafite],[70,50,aco],[74,42,titanio]],20);
      this.rotor(perna,[x+83*s,541,-35],[s,0,0],45);
      this.escudo(perna,[[x,469,68],[x+64,517,44],[x+61,574,43],[x,609,68],
        [x-61,574,43],[x-64,517,44]],[x,548,94],26);
      this.torno(perna,[x,474,-57],[0,1,0],[[-39,38,junta],[-33,68,aco],[-25,72,prata],
        [-4,69,grafite],[1,61,aco],[23,53,junta],[30,36,junta]],14);
      this.pistao(perna,[x+43*s,144,-86],[x+55*s,456,-82],14);
      this.pistao(perna,[x+19*s,147,-119],[x+18*s,460,-115],17);
      this.pistao(perna,[x-32*s,146,-94],[x-46*s,454,-92],12);
      this.torno(perna,[x,153,-71],[0,1,0],[[-29,42,junta],[-16,60,aco],[-6,61,titanio],
        [9,58,grafite],[14,49,aco],[19,34,junta]],16);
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
    this.pistao(alto,[-294,1410,-109],[-419,1421,-99],14);
    this.torno(alto,[-408,1455,-68],[-1,0,0],[[-11,33,junta],[0,57,aco],
      [6,59,titanio],[17,55,grafite],[21,49,junta]],16);
    this.rotor(baixo,[-443,1455,11],[0,0,1],53);
    this.rotor(baixo,[-443,1455,-133],[0,0,-1],44);
    this.torno(baixo,[-444,1455,-12],[0,0,1],[[0,59,grafite],[6,60,titanio],[8,53,aco]],24);
    for (const placa of BRACADEIRAS) this.placa(placa);
    this.escudo(baixo,[[-479,1468,2],[-514,1510,-110],[-640,1489,-99],[-655,1469,-47]],
      [-551,1533,-57],15,titanio,[0,1,0]);
    this.torno(baixo,[-484,1455,-69],[-1,0,0],[[-10,46,junta],[0,69,aco],
      [11,70,titanio],[16,66,grafite],[22,34,junta]],16);
    this.pistao(baixo,[-489,1475,-129],[-659,1467,-110],16);
    this.pistao(baixo,[-489,1432,-125],[-659,1438,-109],12);
    this.torno(baixo,[-654,1455,-65],[-1,0,0],[[0,44,junta],[6,53,aco],[10,56,prata],
      [19,56,titanio],[22,47,grafite],[34,42,junta]],20);
    this.rotor(baixo,[-672,1456,-9],[0,0,1],20);
    this.escudo(['hand_r'],[[-685,1483,-36],[-741,1495,-15],[-786,1493,-32],[-789,1492,-99],
      [-720,1493,-109],[-684,1483,-86]],[-742,1510,-58],12,titanio,[0,1,0]);
  }
}
