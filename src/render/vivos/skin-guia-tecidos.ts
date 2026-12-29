import * as T from 'three';
import { sorteio } from './sombrio-base';

type Pincel = CanvasRenderingContext2D;
const acervo = new Map<string, T.MeshStandardMaterial>();

export function pintar(nome: string, desenho: (g: Pincel) => void, rugosidade = .75, metal = 0, luz = .045) {
  const existente = acervo.get(nome);
  if (existente) return existente;
  const tela = document.createElement('canvas');
  tela.width = tela.height = nome === 'rosto' || nome === 'casaca' || nome === 'capa' ? 1024 : 512;
  const g = tela.getContext('2d');
  if (!g) throw new Error('Sem canvas para o traje de Guia');
  g.scale(tela.width/1024, tela.height/1024);
  desenho(g);
  const map = new T.CanvasTexture(tela);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const m = new T.MeshStandardMaterial({ name: nome, map, roughness: rugosidade, metalness: metal,
    emissiveMap: map, emissive: 0xffffff, emissiveIntensity: luz, side: T.DoubleSide });
  acervo.set(nome, m);
  return m;
}

function gradiente(g: Pincel, cores: string[], vertical = false, n = 1024) {
  const p = g.createLinearGradient(0, 0, vertical ? 0 : n, vertical ? n : 0);
  cores.forEach((cor,i) => { p.addColorStop(i / (cores.length-1), cor); });
  return p;
}

function fundo(g: Pincel, ...cores: string[]) {
  g.fillStyle = gradiente(g, cores);
  g.fillRect(0, 0, 1024, 1024);
  const r = sorteio(781);
  for (let i = 0; i < 14000; i++) {
    g.fillStyle = r()>.5 ? '#d3d0fa0b' : '#09051120';
    g.fillRect(r()*1024,r()*1024, 1+r()*3, 1+r()*6);
  }
}
function ouro(g: Pincel) {
  return gradiente(g, ['#834724','#efbb78','#b57433','#db9f53','#a56630','#e6ac62','#8e471b']);
}
function debrum(g: Pincel, d: string, n: number) {
  for (const [cor, l] of [['#140e19',n+9],['#905736',n+4],[ouro(g),n],['#e5af66',n*.15]] as const) {
    g.strokeStyle = cor; g.lineWidth = l; g.stroke(new Path2D(d));
  }
}

// Flor de três pontas com duas volutas. O mesmo desenho volta em escala menor nos punhos.
function insignia(g: Pincel, x: number, y: number, w: number, h: number) {
  g.save(); g.translate(x,y); g.scale(w/100,h/100);
  for (const s of [-1,1]) {
    g.save(); g.scale(s,1);
    g.fillStyle = '#f8d48c'; g.strokeStyle = '#824529'; g.lineWidth = 1.5;
    const arabesco = new Path2D('M0 -58 L15 -27 L4 7 Q38 -51 50 -17 Q56 2 35 12 Q51 14 55 5 Q55 33 16 29 Q27 21 27 16 Q21 15 11 29 L0 48 V25 Q15 8 34 2 Q48 -9 34 -17 Q19 -23 0 20Z');
    g.fill(arabesco); g.stroke(arabesco);
    g.restore();
  }
  g.fillStyle = '#98343a'; g.fill(new Path2D('M0 -41L6 -27L0 -11L-6 -27Z'));
  g.restore();
}
function casaca(g: Pincel) {
  fundo(g,'#16141f','#332a33','#14121d','#211e28','#322b33','#201e28','#12111a','#2c2630','#16141f');
  g.fillStyle = gradiente(g,['#0c091080','#1d151a00','#09070e30','#050309ab'],true);
  g.fillRect(0,0,1024,1024);
  for (const s of [-1,1]) {
    g.save(); g.translate(512,0); g.scale(s,1);
    g.fillStyle = '#0c0b15a1'; g.fill(new Path2D('M150 92 L102 618 L120 1024 H330 L255 226Z'));
    debrum(g,'M171 90 Q125 365 103 635 L126 1040',14);
    debrum(g,'M183 90 Q137 365 115 635 L139 1040',3);
    debrum(g,'M108 613 L178 587 L224 609',7);
    g.strokeStyle = '#77574890'; g.lineWidth = 2; g.setLineDash([6,6]);
    g.stroke(new Path2D('M60 82 Q47 470 69 670 L76 1024'));
    g.restore();
  }
  debrum(g,'M-5 992 H1029',19);
  g.fillStyle = '#731b29'; g.fill(new Path2D('M407 80 L456 70 L451 510 L436 560 L409 517Z'));
  debrum(g,'M414 100 L412 512 L436 546 L449 510 L452 100',3);
  debrum(g,'M326 -5 L512 166 L698 -5',21);
  debrum(g,'M327 17 L512 192 L697 17',4);
  // Coroa bordada no lado esquerdo do peito.
  g.save(); g.translate(571,288); g.scale(.55,1.04);
  g.lineJoin = 'round';
  for (const s of [-1,1]) {
    g.save(); g.scale(s,1);
    debrum(g,'M0 22 Q-5 10 -7 -9 Q-11 -32 4 -30 Q22 -32 23 -10 Q25 4 12 20 M22 -11 C52 -54 68 -3 31 9 L28 23',6);
    debrum(g,'M0 -31 L-6 -41 L0 -52 L6 -41Z',4);
    g.restore();
  }
  debrum(g,'M-32 20 Q0 14 32 20 L29 35 Q0 29 -29 35Z M-29 43 Q0 37 29 43',6);
  g.restore();
  for (let i=0; i<6; i++) {
    g.fillStyle = '#ab7e53'; g.beginPath(); g.arc(512,248+i*99,3.5,0,2*Math.PI); g.fill();
  }
}

function capa(g: Pincel) {
  // Dos dois lados da mesma malha, a metade superior é o veludo e a inferior o forro.
  for (let face = 0; face < 2; face++) {
    g.save(); g.translate(0,face*512); g.scale(1,.5);
    g.beginPath(); g.rect(0,0,1024,1024); g.clip();
    if (face) fundo(g,'#310611','#620818','#420919','#730c20','#510a17','#6e091a','#300815');
    else fundo(g,'#171522','#292631','#191620','#2a2430','#14131e','#262431','#15141f');
    g.fillStyle = gradiente(g,['#07051499','#130c151f','#c78b6610'],true);
    g.fillRect(0,0,1024,1024);
    debrum(g,'M11 -10 V1012 H1013 V-10',15);
    debrum(g,'M30 -10 V990 H994 V-10',4);
    for (const s of [-1,1]) {
      g.save(); if (s<0) {g.translate(1024,0); g.scale(-1,1);}
      debrum(g,'M39 812 Q49 960 163 981 Q74 973 39 935Z',3);
      if (!face) {
        debrum(g,'M55 956 C103 938 33 918 70 899 Q56 920 83 923 C136 929 93 969 87 948 Q102 950 94 939 Q83 931 55 956 M59 896 Q40 871 59 856 Q49 878 67 879Z',3);
      }
      debrum(g,'M48 949 L70 972 L48 965Z',4);
      for (let y=44; y<900; y+=80) {
        g.fillStyle = '#d4a262';
        g.fill(new Path2D(`M29 ${y-10}l5 10 -5 10 -5 -10Z`));
      }
      g.restore();
    }
    if (!face) {
      g.globalAlpha = .45;
      insignia(g,512,200,110,105);
      debrum(g,'M512 109 L604 206 L512 306 L420 206Z',3);
    }
    g.restore();
  }
}

function armadura(g: Pincel) {
  fundo(g,'#25212b','#66544b','#302935','#534944','#201d29','#584d4a','#332e36','#867365','#2d2831');
  for (const s of [-1,1]) {
    g.save(); g.translate(512,0); g.scale(s,1);
    g.fillStyle = '#bfae974a'; g.fill(new Path2D('M0 0 L213 0 L18 675Z'));
    debrum(g,'M0 370 L244 80 L370 104',11);
    debrum(g,'M0 404 L230 133',3);
    debrum(g,'M7 986 L21 520 L110 394 L30 581',6);
    g.restore();
  }
  for (const y of [42,962]) debrum(g,`M0 ${y}H1024`,23);
  insignia(g,512,164,132,155);
}
function couro(g: Pincel) {
  fundo(g,'#231a23','#36262a','#251b24','#2e2021','#211922');
  for (const y of [77,947]) {
    g.strokeStyle = '#b08b68'; g.lineWidth = 7; g.setLineDash([17,12]);
    g.beginPath(); g.moveTo(0,y); g.lineTo(1024,y); g.stroke();
  }
}

export function tecidos() {
  return {
    casaca: pintar('casaca',casaca),
    capa: pintar('capa',capa),
    manteleta: pintar('manteleta',g=>{
      fundo(g,'#110e17','#242027','#15141a','#261e22','#110e17');
      for (const s of [-1,1]) {
        g.save(); g.translate(512,0); g.scale(s,1);
        g.strokeStyle='#7360527a'; g.lineWidth=3;
        for (let j=0;j<4;j++) g.stroke(new Path2D(`M0 ${125+16*j} Q143 ${130+10*j} 209 ${446+22*j} T512 ${548+28*j}`));
        g.restore();
      }
      debrum(g,'M0 917 H1024',51);
      debrum(g,'M0 855 H1024',10);
    }),
    gola: pintar('gola', g => {
      fundo(g,'#100e19','#2a2531','#17141f','#322933','#100e19');
      debrum(g,'M0 38 H1024',31);
      debrum(g,'M0 928 H1024',50);
      debrum(g,'M0 805 H1024',13);
    }),
    manga: pintar('manga',g=>{
      fundo(g,'#410e19','#691529','#631027','#841329','#4a101c');
      for (let y=260;y<655;y+=112) {
        g.fillStyle = '#3006135c';
        g.fill(new Path2D(`M0 ${y} q180 -25 295 28 t372 -5 t357 6 q-147 -62 -357 -30 t-338 -2 T0 ${y}`));
      }
    }),
    calca: pintar('calça',g=> {
      fundo(g,'#1c1720','#302933','#201c28','#292431','#16151f');
      g.fillStyle='#0a071161'; g.fillRect(223,0,66,1024); g.fillRect(735,0,66,1024);
      for (const x of [224,288,736,800]) debrum(g,`M${x} 0 V1024`,5);
    }),
    couro: pintar('couro', couro, .51),
    placa: pintar('placa',g=>{
      fundo(g,'#18161a','#67554a','#352d2c','#867569','#41373c','#231e22','#50473e');
      for (const s of [-1,1]) {
        g.save(); g.translate(512,0); g.scale(s,1);
        g.fillStyle = gradiente(g,['#baa999','#625755','#322c2c'],true);
        g.fill(new Path2D('M0 0 H301 L176 436 L0 361Z'));
        g.fillStyle = '#1a1517ab';
        g.fill(new Path2D('M0 357 L186 450 L241 536 L169 937 H0Z'));
        debrum(g,'M0 45 H268 L226 472 L189 962 H0 M207 452 L482 235 L512 198 M220 511 L479 315',24);
        debrum(g,'M0 105 H236 L179 451 L0 358 M178 450 L148 891 H0',6);
        g.restore();
      }
    },.39,.55),
    metal: pintar('aço', armadura, .32, .57),
    ouro: pintar('latão',g=> { fundo(g,'#9b6132','#ffdf97','#c79255','#fff0bf','#986137'); },.27,.64),
    sola: pintar('sola',g=> { fundo(g,'#100e17','#231c24','#110e18'); },.62),
    pele: pintar('pele',g=> { fundo(g,'#844b3f','#ba8364','#c89374','#995f50'); },.8),
    pescoco: pintar('pescoço',g=>{
      g.fillStyle = gradiente(g,['#613934','#905545','#ba805e','#704036'],true);
      g.fillRect(0,0,1024,1024);
      // A marca nasce junto à orelha esquerda e afina até entrar na gola.
      g.translate(534,113);
      g.fillStyle = '#15162b';
      g.fill(new Path2D('M25 338 Q104 204 96 57 Q160 153 144 225 Q211 111 306 60 Q227 179 254 245 L304 205 Q295 391 152 466 L83 674 Q96 500 25 338'));
      g.strokeStyle = '#514455'; g.lineWidth = 10;
      g.stroke(new Path2D('M87 580 Q148 273 257 149 M49 345 Q105 360 119 440 Q160 385 220 388 M81 247 Q130 282 143 365 Q182 302 247 300 M124 223 L174 285 L224 239'));
      g.fill(new Path2D('M11 361 Q84 451 71 589 L45 478Z M129 550 Q176 472 256 412 L192 501Z'));
    }),
    marca: pintar('marca',g=>{
      fundo(g,'#844b3f','#ba8364','#c89374','#995f50');
      g.translate(735,495);
      g.fillStyle = '#092452';
      g.fill(new Path2D('M-32 -512 Q44 -396 11 -147 Q93 -120 81 71 L116 -78 L112 184 L91 311 L64 203 L32 378 L3 205 L-42 318 L-38 175 C-168 106 -127 -226 -36 -191 Q19 -172 -4 47 L-38 44 Q-19 -136 -69 -94 Q-124 29 -40 86 Q59 159 39 -38 L-17 -96 Q0 -339 -32 -512'));
    }),
  };
}
export type Tecidos = ReturnType<typeof tecidos>;
