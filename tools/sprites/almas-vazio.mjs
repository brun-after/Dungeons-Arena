/* global document */
// Gera a folha do X com duas mãos articuladas por alma, em perspectiva oblíqua.
// node tools/sprites/almas-vazio.mjs (Chromium do Playwright)
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const build = dirname(createRequire(import.meta.url).resolve('three'));
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.route('**/*', route => {
    const nome = new URL(route.request().url()).pathname.slice(1);
    if (nome === '') return route.fulfill({ contentType:'text/html', body:'<!doctype html><body></body>' });
    if (!['three.module.js','three.core.js'].includes(nome)) return route.abort();
    return route.fulfill({ contentType:'text/javascript', body:readFileSync(join(build,nome)) });
  });
  await page.goto('http://modelos.local/');
  const folha = await page.evaluate(async () => {
    const T = await import('/three.module.js');
    const tela = document.createElement('canvas');
    const lado = 192;
    tela.width = 8*lado;
    tela.height = 4*lado;
    const ctx = tela.getContext('2d');
    const renderer = new T.WebGLRenderer({antialias:true,alpha:true});
    renderer.setSize(lado*2,lado*2);
    const cena = new T.Scene();
    const camera = new T.OrthographicCamera(-32,32,36,-28,.1,300);
    camera.position.z = 150;
    const cinza = new T.MeshStandardMaterial({color:0x574c67,roughness:1});
    const vazio = new T.MeshBasicMaterial({color:0x030107});
    cena.add(new T.HemisphereLight(0xd2c6eb,0x26142e,1.1));
    for(const [x,y,z,f] of [[-5,4,-5,6],[4,6,3,2.2],[5,1,-4,4]]) {
      const luz = new T.DirectionalLight(0xddd4ff,f);
      luz.position.set(x,y,z);
      cena.add(luz);
    }
    const {sin,cos,PI} = Math;
    const v = (x,y,z) => new T.Vector3(x,y,z);
    const esfera = new T.SphereGeometry(1,24,18);
    const corpo = new T.Group();
    cena.add(corpo);
    function volume(p,x,y,z,m=cinza) {
      const o = new T.Mesh(esfera,m);
      o.position.copy(p);
      o.scale.set(x,y,z);
      corpo.add(o);
      return o;
    }
    function fio(pontos,r,fim) {
      const curva = new T.CatmullRomCurve3(pontos);
      const geo = new T.TubeGeometry(curva,16,r,10);
      const pos = geo.attributes.position;
      const p = v(), c = v();
      for(let j=0;j<=16;j++) {
        curva.getPointAt(j/16,c);
        for(let i=0;i<=10;i++) {
          const k = j*11+i;
          p.fromBufferAttribute(pos,k).lerp(c,(1-fim)*j/16);
          pos.setXYZ(k,p.x,p.y,p.z);
        }
      }
      geo.computeVertexNormals();
      corpo.add(new T.Mesh(geo,cinza));
    }
    // Ao afundar, estende uma mão e tenta firmar a outra na superfície.
    function braco(s,t) {
      const f = t + s*1.12;
      const erguer = .5+.5*sin(f);
      const base = v(6*s,0,0);
      const cotovelo = v((14+2*cos(f))*s,-3+8*erguer,3+3*sin(f));
      const pulso = v((19-6*erguer+2*cos(f))*s,3+15*erguer,6+4*cos(f));
      fio([base,base.clone().lerp(cotovelo,.47),cotovelo],3.7,.58);
      fio([cotovelo,cotovelo.clone().lerp(pulso,.45),pulso],2.38,.52);
      const a = .85-.96*erguer+.17*cos(f);
      const p = (x,y,z=0) => pulso.clone().add(v(s*(x*cos(a)+y*sin(a)),y*cos(a)-x*sin(a),z));
      volume(p(0,2),2.6,3.55,1.65).rotation.z=-s*a;
      for(let j=0;j<4;j++) {
        const d = j-1.5, l = 11.8-1.1*d*d;
        fio([p(d*1.14,3),p(d*2.18,l*.73,.45),p(d*2.7,l,2.6-1.6*erguer)],.99,.32);
      }
      fio([p(-1,1),p(-3.6,3.3,1.2),p(-5.3,6.2,2.6)],1.3,.29);
    }
    // Leva o contorno para dentro e para fora em duas escalas. A cintura se
    // dissolve na fumaça do jogo sem depender de filtros durante a partida.
    const origem = document.createElement('canvas');
    origem.width = origem.height = lado;
    const g = origem.getContext('2d',{willReadFrequently:true});
    const dissolver = t => {
      g.clearRect(0,0,lado,lado);
      g.filter='blur(1.1px)';
      g.drawImage(renderer.domElement,0,0,lado,lado);
      const pixels = g.getImageData(0,0,lado,lado).data;
      const saida = g.createImageData(lado,lado);
      for(let y=0;y<lado;y++) for(let x=0;x<lado;x++) {
        const u = .16*x + sin(.08*y+t), w = .13*y + cos(.1*x-t);
        const r = sin(u+2*t)*cos(w+t) + .54*sin(3*u-w)*cos(2*w+t);
        const k = Math.max(0,(y-85)/50);
        const px = Math.round(x+r*(1.35+2*k));
        const py = Math.round(y+(1.4+2*k)*cos(u+w+t));
        if(px<0||px>=lado||py<0||py>=lado)continue;
        const i = (y*lado+x)*4, j = (py*lado+px)*4;
        const densidade = Math.min(1,Math.max(0,1-k*.79+r*.14));
        for(let c=0;c<3;c++)saida.data[i+c]=pixels[j+c]*(.94+.16*r);
        saida.data[i+3]=pixels[j+3]*densidade;
      }
      g.putImageData(saida,0,0);
    };
    for(let i=0;i<32;i++) {
      const t=i*PI/16;
      volume(v(0,-5,0),9.4,9,5);
      fio([v(0,0,0),v(0,-9,0),v(4*sin(t),-21,1)],7,.43);
      const rosto = v(1.3*cos(t),6+sin(t),3);
      const p = (x,y,z) => rosto.clone().add(v(x,y,z));
      volume(rosto,5.7,7.5,5.4);
      for(const s of [-1,1]) {
        volume(p(s*2.15,1.1,4.74),1.26,1.8,1.12,vazio).rotation.z=s*.3;
        braco(s,t);
      }
      volume(p(0,-2.95,4.6),1.68,2.45+.5*sin(t),1.4,vazio);
      corpo.rotation.x=.08+.09*sin(t);
      corpo.rotation.y=.23*sin(t+.9);
      corpo.rotation.z=.13*cos(t);
      renderer.render(cena,camera);
      dissolver(t);
      const x=i%8*lado,y=Math.floor(i/8)*lado;
      ctx.filter='blur(5px)';
      ctx.globalAlpha=.74;
      ctx.drawImage(origem,x,y);
      ctx.filter='none';
      ctx.globalAlpha=1;
      ctx.drawImage(origem,x,y);
      for(const m of corpo.children) if(m.geometry!==esfera)m.geometry.dispose();
      corpo.clear();
    }
    return tela.toDataURL('image/webp',.97);
  });
  writeFileSync(join(import.meta.dirname,'../../src/assets/animacoes/almas-vazio.webp'),Buffer.from(folha.split(',')[1],'base64'));
} finally {
  await browser.close();
}
