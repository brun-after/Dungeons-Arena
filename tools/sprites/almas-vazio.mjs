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
    tela.width = 8*320;
    tela.height = 4*160;
    const ctx = tela.getContext('2d');
    const renderer = new T.WebGLRenderer({antialias:true,alpha:true});
    renderer.setSize(640,320);
    const cena = new T.Scene();
    const camera = new T.OrthographicCamera(-42,78,30,-30,.1,300);
    camera.position.z = 150;
    const material = (cor, aspereza=.57) => new T.MeshStandardMaterial({color:cor,roughness:aspereza,metalness:.38});
    const pano = material(0x151222), pele = material(0x090813), osso = material(0x39334d);
    const prata = material(0x86789a,.46), vazio = new T.MeshBasicMaterial({color:0x010105,toneMapped:false});
    cena.add(new T.HemisphereLight(0xe3e2ff,0x44314f,.76));
    for(const [x,y,z,cor,f] of [[-5,4,-5,0x98c0ff,8],[4,5,3,0xc7b9fd,3], [6,-3,-4,0xe4c4ff,6]]) {
      const luz = new T.DirectionalLight(cor,f);
      luz.position.set(x,y,z);
      cena.add(luz);
    }
    const {sin,cos,PI} = Math;
    const v = (x,y,z) => new T.Vector3(x,y,z);
    const esfera = new T.SphereGeometry(1,24,18);
    const corpo = new T.Group();
    cena.add(corpo);
    function volume(m,p,x,y,z) {
      const o = new T.Mesh(esfera,m);
      o.position.copy(p);
      o.scale.set(x,y,z);
      corpo.add(o);
      return o;
    }
    // Superfícies tubulares de espessura variável, para os tendões e os farrapos.
    function fio(m, pontos, r, fim=.02) {
      const curva = new T.CatmullRomCurve3(pontos);
      const geo = new T.TubeGeometry(curva,18,r,10);
      const pos = geo.attributes.position;
      const p = v(), c = v();
      for(let j=0;j<=18;j++) {
        curva.getPointAt(j/18,c);
        for(let i=0;i<=10;i++) {
          const k = j*11+i;
          p.fromBufferAttribute(pos,k).lerp(c,(1-fim)*(j/18)**1.45);
          pos.setXYZ(k,p.x,p.y,p.z);
        }
      }
      geo.computeVertexNormals();
      corpo.add(new T.Mesh(geo,m));
    }
    function braco(s,t) {
      const f = t + (s<0?0:PI*.69);
      const esticar = .5+.5*sin(f), fechar = .5+.5*sin(f-.95);
      const z = 9*s, h = -10*s;
      const base = v(-6,h*.58-1,z*.68);
      const cotovelo = v(10+esticar*6,h-7+esticar*5,z*1.6);
      const pulso = v(30+esticar*12,h+1+sin(f+.6)*2,z*.78+5);
      const p = (x,y,d=0) => pulso.clone().add(v(x,y,d));
      volume(pano,base,8,6,6);
      fio(pele,[base,base.clone().lerp(cotovelo,.42),cotovelo],4.6,.58);
      volume(pano,cotovelo,3.2,3.4,3.1);
      fio(pele,[cotovelo,cotovelo.clone().lerp(pulso,.27).add(v(0,1,0)),pulso],3.35,.61);
      for(let j=-1;j<=1;j++) {
        fio(j===0?osso:pano,[cotovelo.clone().add(v(-2,j*2,1)),
          cotovelo.clone().lerp(pulso,.3).add(v(0,1+j*2.4,2.45)),p(0,j*1.5,1.3)],.76,.41);
        fio(pano,[base.clone().add(v(3,j*2,3)),base.clone().lerp(cotovelo,.51).add(v(-2,j*3,4)),
          cotovelo.clone().add(v(-3,j,1))],1.33);
      }
      for(let j=0;j<2;j++) {
        const aro = new T.Mesh(new T.TorusGeometry(2.48+j*.28,.39,8,32),j===1?osso:prata);
        aro.position.copy(pulso).lerp(cotovelo,.10+j*.12);
        aro.quaternion.setFromUnitVectors(v(0,0,1),pulso.clone().sub(cotovelo).normalize());
        corpo.add(aro);
      }
      volume(pele,p(3.3,0),5.75,4.8,2.6);
      for(let j=0;j<4;j++) {
        const a = j-1.5;
        const y = a*2.28, l = 18-1.5*a*a;
        const dobra = fechar*(2.4+j*.72);
        const junta = p(7,y,1-a*.28);
        const meio = p(l-3,y*1.68+1.2,2+dobra*.46);
        const distal = p(l+1-dobra*.44,y*1.92+.24,3+dobra);
        fio(osso,[p(-1,y*.29,1.5),p(3,y*.74,2.45),junta],.55,.84);
        volume(osso,junta,1.33,1.15,1.21);
        fio(pele,[junta,meio,distal],1.27,.58);
        volume(osso,meio,1,.84,.9);
        fio(prata,[distal,p(l+3-dobra*.62,y*1.92-.83,4.7+dobra),
          p(l+3.7-dobra*1.18,y*1.86-3.1,6+dobra)],.84);
      }
      fio(pele,[p(1,-s,0),p(4,-5*s,2),p(9,-7*s,4)],1.79,.62);
      fio(prata,[p(9,-7*s,4),p(12,-7.8*s,5),p(14-fechar*3,-6*s,8)],1.05);
    }
    for(let i=0;i<32;i++) {
      const t=i*PI/16;
      const o = v(-8,0,0);
      volume(pano,o,12,9,8);
      for(let j=0;j<24;j++) {
        const a = j*PI/12;
        const y=sin(a)*8.25,z=cos(a)*7.9;
        fio(j%4===0?pele:pano,[v(-3,y*.74,z*.74),v(-12,y,z),
          v(-21,y*.95+sin(t+a*3)*3,z*.89),v(-28-8*cos(j*4),y*.55+sin(t+a*3-1)*5,z*.64)],2.4);
      }
      // Laços de tecido ao redor do rosto, com o miolo negro sem iluminação.
      const cabeca = v(2.4,5+sin(t)*1.4,1.4);
      volume(pano,cabeca,9,8.2,8.6);
      const frente=v(.76,-.18+.16*cos(t),.82).normalize();
      for(let j=0;j<4;j++) {
        const aro = new T.Mesh(new T.TorusGeometry(6.75-.65*j,1.25,10,40),j===2?pano:pele);
        aro.position.copy(cabeca).addScaledVector(frente,3.64+j*1.13);
        aro.quaternion.setFromUnitVectors(v(0,0,1),frente);
        aro.scale.y=1.33;
        corpo.add(aro);
      }
      const rosto = volume(vazio,cabeca.clone().addScaledVector(frente,8.38),4.92,6.82,1.95);
      rosto.quaternion.setFromUnitVectors(v(0,0,1),frente);
      for(let j=0;j<9;j++) {
        const y=j*1.17;
        fio(j%2?pele:pano,[cabeca.clone().add(v(3-j*.4,7-y*.52,5+y*.36)),
          cabeca.clone().add(v(5-j,2-y*.71,8)),v(1-j,-3-y*.51,11),v(-6-j*1.76,-6-y*.6+sin(j+t)*2,10)],1.46);
      }
      for(const s of [-1,1]) braco(s,t);
      corpo.rotation.x=.2+.16*sin(t);
      corpo.rotation.y=.13*cos(t);
      renderer.render(cena,camera);
      ctx.drawImage(renderer.domElement,i%8*320,Math.floor(i/8)*160,320,160);
      for(const m of corpo.children) if(m.geometry!==esfera)m.geometry.dispose();
      corpo.clear();
    }
    return tela.toDataURL('image/webp',.97);
  });
  writeFileSync(join(import.meta.dirname,'../../src/assets/animacoes/almas-vazio.webp'),Buffer.from(folha.split(',')[1],'base64'));
} finally {
  await browser.close();
}
