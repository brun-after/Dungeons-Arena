import * as T from 'three';

export interface Encaixes { vertices: string[]; runas: boolean[] }

export function textura(l: number, a: number) {
  const c = document.createElement('canvas');
  c.width = l;
  c.height = a;
  const mapa = new T.CanvasTexture(c);
  mapa.colorSpace = T.SRGBColorSpace;
  return mapa;
}

function anel(g: CanvasRenderingContext2D, r: number, x = 0, y = 0) {
  g.beginPath();
  g.arc(x, y, r, 0, 2 * Math.PI);
  g.stroke();
}

export function pergaminho(mapa: T.CanvasTexture, dados: Encaixes) {
  const g = mapa.image.getContext('2d');
  if (!g) return;
  g.save();
  g.translate(512, 256);
  const papel = g.createRadialGradient(0,0,100,0,0,546);
  papel.addColorStop(0, '#ffe7ac');
  papel.addColorStop(.78, '#e6ad61');
  papel.addColorStop(1, '#8b461e');
  g.fillStyle = papel;
  g.fillRect(-512,-256,1024,512);
  g.fillStyle = '#66381929';
  for (let i = 0; i < 5000; i++) g.fillRect(Math.sin(i*63)*516,Math.cos(i*47)*256,3,1.8);
  g.strokeStyle = '#612c23';
  g.lineWidth = 6;
  for (const d of [12,22]) g.strokeRect(d-512,d-256,1024-2*d,512-2*d);
  for (const r of [224,216,195,161,82,70,25]) anel(g,r);
  for (let i = 0; i < 60; i++) {
    g.rotate(Math.PI / 30);
    g.fillStyle = '#612c23';
    g.fillRect(-2,200,4,i % 5 ? 6 : 14);
  }
  for (const lado of [-1,1]) {
    g.save();
    g.translate(340*lado,0);
    anel(g,54,0,-118);
    g.strokeRect(-31,-149,62,62);
    for (let i = 0; i < 11; i++) {
      g.beginPath();
      for (let k = 0; k < 34; k++) g.lineTo(-81 + k*4.4, -24 + 16*i + 4*Math.sin(i*91+k*21));
      g.stroke();
    }
    g.restore();
  }
  for (const dir of [-1,1]) {
    g.beginPath();
    for (let i = 0; i <= 3; i++) {
      const a = i*2*Math.PI/3;
      g.lineTo(160*Math.sin(a),dir*160*Math.cos(a));
    }
    g.stroke();
  }
  const gema = (x: number,y: number,r: number,cor?: string) => {
    g.fillStyle = '#582631';
    anel(g,r,x,y);
    g.fill();
    g.strokeStyle = '#ffdb83';
    anel(g,r-6,x,y);
    if (cor) {
      g.fillStyle = cor;
      g.shadowColor = cor;
      g.shadowBlur = 32;
      anel(g,r-12,x,y);
      g.fill();
      g.shadowBlur = 0;
      g.fillStyle = '#fff5cd';
      g.fillRect(x-5,y-10,10,20);
    }
    g.strokeStyle = '#612c23';
  };
  for (let i = 0; i < 3; i++) {
    const a = i*2*Math.PI/3;
    gema(160*Math.sin(a),-160*Math.cos(a),43,dados.vertices[i]);
  }
  dados.runas.forEach((ativa,i) => {
    const a = (i+.5)*2*Math.PI / dados.runas.length;
    gema(77*Math.sin(a),-77*Math.cos(a),24,ativa ? '#51fff3' : '');
  });
  g.restore();
  mapa.needsUpdate = true;
}

export function portal() {
  const mapa = textura(512,512);
  const g = mapa.image.getContext('2d');
  if (!g) return mapa;
  g.translate(256,256);
  const grad = g.createRadialGradient(0,0,0,0,0,256);
  for (const [p,c] of [[0,'#050424'],[.54,'#0a123c'],[.72,'#3762ba'],[.77,'#8fffff'],[.8,'#064e72'],[1,'#0f404000']] as const) grad.addColorStop(p,c);
  g.fillStyle = grad;
  g.fillRect(-256,-256,512,512);
  g.strokeStyle = '#bcfffa';
  g.shadowBlur = 10;
  g.shadowColor = '#04f5ee';
  g.lineWidth = 2;
  for (const r of [180,194,201,228]) anel(g,r);
  for (let i=0; i<32; i++) {
    g.rotate(Math.PI/16);
    g.strokeRect(-4,208,8,12);
    g.beginPath();
    g.arc(0,0,64+i*3,i,i+.76);
    g.stroke();
  }
  return mapa;
}
