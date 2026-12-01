import * as T from 'three';
import { pano } from './sombrio-base';
import { Kit } from './armas3d';

type Ponto = [number, number, number];
const volta = Math.PI * 2;

function friso(k: Kit, pontos: Ponto[], raio: number, material: T.Material) {
  const linha = new T.CatmullRomCurve3(pontos.map(p => new T.Vector3(...p)));
  return k.add(new T.Mesh(new T.TubeGeometry(linha, 24, raio, 6, false), material));
}

function flecha(k: Kit, x: number, y: number, z: number, giro: number, cor: T.Material) {
  const haste = k.cil(0.004, -0.10, 0.10, k.mat(0xc8a476));
  const grupo = new T.Group();
  grupo.add(haste);
  for (let j = 0; j < 3; j++) {
    const pena = k.perfil([[0,0.056],[0.021,0.077],[0.021,0.105],[0,0.090]], 0.002, cor);
    pena.rotation.y = volta*j/3;
    grupo.add(pena);
  }
  grupo.rotation.z = giro;
  grupo.userData.repousoY = y;
  return k.add(grupo,x,y,z);
}

export function municaoDaAljava(): T.Group {
  const k = new Kit(0, 0x968266);
  flecha(k, 0.02, 0.195, 0.018, -0.12, k.mat(0xccb193)).name = 'flecha-pronta';
  return k.g;
}

// Aljava dobrada de couro, com boca oval e tubo de mapas preso ao lado por duas correias.
export function aljavaDoBatedor(): T.Group {
  const k = new Kit(0, 0x9c7952);
  const couro = pano('#ac754d',138), tira = k.mat(0x482d1d), latao = k.aco(0xd2a96a);
  const lona = pano('#456346',139), costura = k.mat(0xe7ce9b);
  const contorno = [[0.015,-0.205],[0.048,-0.176],[0.068,0.012],[0.071,0.090],[0.062,0.092],[0.057,0.060]];
  const bolsa = k.add(new T.Mesh(new T.LatheGeometry(contorno.map(([r,y])=>new T.Vector2(r,y)), 18), couro));
  bolsa.scale.z = 0.67;
  const mapa = new T.Group();
  mapa.add(k.cil(0.023,-0.112,0.108,lona), k.cil(0.026,0.094,0.121,tira),
    k.cil(0.025,-0.119,-0.109,latao));
  mapa.add(k.cil(0.019,0.117,0.133,k.mat(0xd9c08d)), k.cil(0.012,0.133,0.135,tira), k.cil(0.008,0.134,0.138,k.mat(0xddcda6)));
  mapa.position.set(0.069,-0.027,0.004);
  mapa.rotation.z = -0.15;
  k.g.add(mapa);
  for (const y of [-0.09,0.052]) {
    const cinta = k.curva(0.070,volta,0.007,tira,0.014,y,0);
    cinta.rotation.x = Math.PI/2;
    cinta.scale.set(y < 0 ? 1.04 : 1.22,y < 0 ? 0.53 : 0.67,1);
    k.caixa(0.022,0.015,0.006,latao,0.029,y,0.045);
  }
  const aba = k.perfil([[-0.064,0.09],[0.057,0.09],[0.056,0.039],[0.015,-0.025],[-0.042,0.013]],0.007,lona,0.043);
  aba.rotation.z = -0.08;
  for (let i=0; i<5; i++) k.caixa(0.003,0.010,0.003,costura,-0.041+i*0.010,0.021-i*0.007,0.050,-0.57);
  k.bola(0.008,latao,0.015,-0.008,0.052);
  // Rosa dos caminhos bordada sobre a aba. A ponta clara indica a flecha de marcação.
  const rumo = k.perfil([[0,0.077],[0.006,0.052],[0.026,0.047],[0.005,0.043],[0,0.022],[-0.004,0.042],[-0.024,0.047],[-0.005,0.052]],0.003,latao,0.055);
  rumo.rotation.z = -0.13;
  for (const y of [-0.15,-0.132,-0.114,-0.076,-0.058,-0.040]) {
    const x = -0.023, z = 0.026+(y+0.15)*0.084;
    k.caixa(0.003,0.012,0.004,costura,x,y,z,-0.65);
    k.caixa(0.003,0.012,0.004,costura,x+0.009,y,z+0.003,0.65);
  }
  const ponteira = k.cil(0.016,-0.208,-0.171,latao,0,0,0.050);
  ponteira.scale.z = 0.67;
  const penas = k.mat(0xb79a67), guia = k.mat(0xd8e5ce);
  flecha(k,-0.028,0.126,-0.012,0.15,penas);
  flecha(k,0.026,0.141,-0.006,-0.14,penas);
  flecha(k,-0.005,0.172,0.008,0.03,guia).name = 'flecha-pronta';
  k.g.userData.aljavaDoBatedor = true;
  return k.g;
}

function broquel(k: Kit) {
  const borda = k.enfeite(), nacar = k.mat(0x7eabae,{metalness:0.38}), sombra = k.aco(0x284852);
  const umbo = k.bola(0.064,borda,0,0,0.060,2);
  umbo.scale.z = 0.64;
  k.cil(0.014,-0.074,0.074,k.mat(0x583728),0,-0.022);
  // Concha de sete valvas sobrepostas. A nervura curva acompanha cada bordo de ataque.
  for (let i = 0; i < 7; i++) {
    const valva = new T.Group();
    valva.name = 'valva'+String(i);
    valva.rotation.z = volta*i/7;
    const placa = k.perfil([[0,0.018],[-0.062,0.080],[-0.074,0.143],[-0.046,0.184],
      [0.025,0.174],[0.081,0.120],[0.073,0.092],[0.030,0.091]],0.012,i%2 ? nacar : sombra);
    valva.add(placa);
    valva.add(friso(k,[[0.008,0.035,0.030],[-0.041,0.097,0.026],[-0.043,0.153,0.013],[-0.044,0.181,0.011]],0.0042,borda));
    valva.add(friso(k,[[0.004,0.046,0.018],[-0.013,0.112,0.012],[0.020,0.167,0.009]],0.0026,k.brilho(0x41c7bd,0.36)));
    k.g.add(valva);
  }
}

function paves(k: Kit) {
  const bronze = k.enfeite(), ferro = k.aco(0x494557), vinho = k.mat(0x612d43);
  const vitral = k.brilho(0xecad5c,0.48);
  // A bitola vazada no alto deixa o sino visível de frente e de costas.
  k.perfil([[-0.086,0.10],[0.086,0.10],[0.091,-0.146],[0,-0.252],[-0.091,-0.146]],0.028,ferro);
  for (const lado of [-1,1]) {
    const ala = new T.Group();
    ala.name = 'postigo'+String(lado);
    ala.position.set(lado*0.078,0,0);
    const folha = k.perfil([[0,0.182],[0.026,0.207],[0.040,0.158],[0.077,0.144],[0.073,-0.096],
      [0.041,-0.169],[0,-0.195]],0.021,vinho);
    const lanceta = k.perfil([[0.012,0.119],[0.031,0.147],[0.057,0.111],[0.052,-0.068],[0.029,-0.123],[0.012,-0.096]],0.005,vitral,0.018);
    ala.add(folha,lanceta,friso(k,[[0.005,-0.187,0.018],[0.067,-0.09,0.019],[0.072,0.144,0.019],[0.043,0.155,0.019]],0.005,bronze));
    for (const y of [-0.07,0.008,0.084]) ala.add(k.caixa(0.044,0.006,0.008,bronze,0.034,y,0.025,0.44));
    ala.scale.x = lado;
    k.g.add(ala);
    friso(k,[[lado*0.075,0.085,0],[lado*0.066,0.187,0],[lado*0.031,0.210,0],[0,0.251,0]],0.010,bronze);
    friso(k,[[0,-0.224,0.026],[lado*0.062,-0.139,0.026],[lado*0.067,0.081,0.026]],0.006,bronze);
  }
  const sino = new T.Group();
  sino.name = 'sino';
  sino.position.y = 0.19;
  sino.add(k.cil(0.032,-0.071,-0.035,bronze,0,0,0.017),k.bola(0.009,vitral,0,-0.077));
  k.g.add(sino);
  k.perfil([[-0.032,-0.026],[0,0.047],[0.032,-0.026],[0,-0.129]],0.008,vitral,0.024);
  k.cil(0.012,-0.042,0.042,k.mat(0x775140),0,-0.04);
}

function urze(k: Kit) {
  const casca = k.mat(0x593e2c), vime = k.mat(0xb78953), folha = k.mat(0x588463), pena = k.mat(0xac536b);
  const perfil = [[0.018,-0.22],[0.046,-0.176],[0.062,-0.026],[0.067,0.098],[0.059,0.098],[0.053,0.063]];
  const cesto = new T.LatheGeometry(perfil.map(([x,y])=>new T.Vector2(x,y)),18);
  k.add(new T.Mesh(cesto,casca));
  for (let i = 0; i < 8; i++) {
    const pontos: Ponto[] = [];
    for (let j=0;j<=8;j++) {
      const t=j/8, a=volta*i/8+t*1.2, r=0.022+0.048*Math.sin(t*Math.PI*0.5);
      pontos.push([r*Math.cos(a),-0.212+0.31*t,r*Math.sin(a)]);
    }
    friso(k,pontos,0.0045,vime);
  }
  for (let i=0;i<5;i++) {
    const pontos: Ponto[] = [];
    for (let j=0;j<=10;j++) {
      const t=j/10, a=volta*i/5-t*2.4, r=0.023+0.047*Math.sin(t*Math.PI*0.5);
      pontos.push([r*Math.cos(a),-0.211+0.309*t,r*Math.sin(a)]);
    }
    friso(k,pontos,0.0028,vime);
  }
  for (const y of [-0.138,-0.054,0.044,0.098]) {
    const aro=k.curva(y < -0.1 ? 0.05 : y < 0 ? 0.061 : 0.068,volta,0.0045,vime,0,y,0);
    aro.rotation.x=Math.PI/2;
  }
  for (const lado of [-1,1]) {
    friso(k,[[0,-0.18,0.02],[lado*0.043,-0.097,0.04],[lado*0.064,0.055,0.02],[lado*0.083,0.135,0]],0.007,casca);
    for (let i=0;i<3;i++) {
      const broto=k.perfil([[0,0],[0.008,0.034],[0.049,0.061],[0.039,0.019]],0.005,folha,0.034);
      broto.position.set(lado*0.05,-0.088+i*0.064,0.03);
      broto.scale.x=lado;
    }
  }
  flecha(k,-0.036,0.110,0,-0.13,pena);
  flecha(k,0.034,0.134,0.009,-0.16,pena);
  flecha(k,0.005,0.154,-0.012,0.06,pena).name='flecha-pronta';
}

function eclipse(k: Kit) {
  const liga=k.aco(0x49445a), ouro=k.enfeite(), luz=k.brilho(0xe1b978,0.59), violeta=k.mat(0x745890);
  // Carrossel aberto: três canhões entre o crescente traseiro e o mostrador orbital.
  k.perfil([[-0.048,-0.194],[-0.113,-0.121],[-0.136,-0.018],[-0.123,0.075],[-0.069,0.133],[-0.084,0.055],
    [-0.078,-0.018],[-0.047,-0.067],[0.034,-0.087],[0.095,-0.055],[0.065,-0.124]],0.031,ouro);
  const coroa = new T.Group();
  coroa.name='carrossel';
  for(let i=0;i<3;i++){
    const angulo=(i-1)*-0.28;
    const tubo=new T.Group();
    tubo.rotation.z=angulo;
    tubo.position.x=(i-1)*0.022;
    tubo.add(k.cil(0.017,-0.12,0.103,liga,0,0,0.022),k.cil(0.026,0.084,0.099,ouro));
    const seta=flecha(k,0,0.135+i%2*0.028,0,0,violeta);
    if(i===1) seta.name='flecha-pronta';
    tubo.add(seta);
    coroa.add(tubo);
  }
  k.g.add(coroa);
  for (let i=0;i<9;i++) {
    const angulo = volta*i/9;
    k.bola(i%3 === 0 ? 0.008 : 0.004, i%3 === 0 ? luz : ouro,0.084*Math.cos(angulo),-0.042+0.084*Math.sin(angulo),0.052);
  }
  for (const z of [-0.04,0.048]) {
    const anel=k.curva(0.084,volta,0.006,ouro,0,-0.042,0);
    anel.position.z=z;
  }
  const disco=k.bola(0.053,liga,0,-0.042,0.057,2);
  disco.scale.z=0.37;
  const ponteiro=k.perfil([[-0.01,-0.055],[0.015,0],[0,0.064],[-0.014,0.006]],0.004,luz);
  ponteiro.position.set(0,-0.042,0.082);
  ponteiro.name='ponteiro-solar';
}

export const escudosEAljavas = {
  broquel_da_contramare: broquel, paves_do_campanario: paves,
  aljava_da_urze: urze, aljava_do_eclipse: eclipse,
};
