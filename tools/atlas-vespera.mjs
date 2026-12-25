/* global window */
// Regera somente os atlas das criaturas comuns da campanha e a prancha de conferência. 24/12/2026 (D-243): os dez
// guardiões saem do gerador geral (`npx tsx tools/sprites/render.ts --so sino_escrivao,...`).
import { build } from 'esbuild';
import { chromium } from 'playwright';
import fs from 'node:fs';
const dir='src/assets/personagens/';
const {outputFiles}=await build({stdin:{resolveDir:process.cwd(),contents:`
import * as T from 'three';
import {esculpirVespera,VESPERA_MODELOS} from './src/render/vivos/filo/vespera';
const render=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
const scene=new T.Scene();
const luz=new T.DirectionalLight(0xffecd0,2.4);luz.position.set(-3,5,4);
const lua=new T.DirectionalLight(0x83beff,2.7);lua.position.set(2,4,-4);
scene.add(new T.HemisphereLight(0xfff6e5,0x9d8da7,1.85),luz,lua);
const amostra=document.createElement('canvas');amostra.width=1000;amostra.height=440;
const ctx=amostra.getContext('2d');ctx.fillStyle='#14192a';ctx.fillRect(0,0,1000,440);
window.grade=()=>amostra.toDataURL();
window.lista=VESPERA_MODELOS.map(a=>a[0]);
window.gerar=i=>{
 const [id,cor,altura]=VESPERA_MODELOS[i],fera=esculpirVespera(id,cor),g=fera.grupo;
 scene.add(g);
 const box=new T.Box3().setFromObject(g);
 const escala=altura/(box.max.y-box.min.y);
 g.scale.setScalar(escala);g.position.y=-box.min.y*escala;
 const pxCelula=56, w=192,h=w,ancoraY=h*.69;
 const camera=new T.OrthographicCamera(-w/112,w/112,ancoraY/56,(ancoraY-h)/56,.1,60);
 camera.position.set(0,7,12);camera.lookAt(0,0,0);
 const canvas=document.createElement('canvas');
 const estados={},c=canvas.getContext('2d');canvas.width=w*12;canvas.height=h*16;
 render.setSize(w,h);let col=0;
 for(const [e,n] of Object.entries({parado:4,andar:6,golpe:5,conjurar:5,morte:4})){
  estados[e]={inicio:col,n};
  for(let k=0;k<n;k++,col++){
   fera.animar(e,k/(e==='morte'?n-1:n));
   for(let d=0;d<8;d++){
    g.rotation.y=(1-d)*Math.PI/4;
    render.render(scene,camera);
    c.drawImage(render.domElement,col%12*w,(Math.floor(col/12)*8+d)*h);
    if(col===0&&d===1){const x=i%4*250,y=Math.floor(i/4)*220;
     ctx.drawImage(render.domElement,x+125-w/2,y+181-ancoraY);
     ctx.fillStyle='#d8bea0';ctx.font='16px Arial';ctx.textAlign='center';ctx.fillText(id,x+125,y+210);
    }
   }
  }
 }
 scene.remove(g);g.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
 return {dados:canvas.toDataURL('image/webp',.91),cat:{quadroL:w,quadroA:h,ancoraX:w/2,ancoraY,pxCelula,colunas:col,faixa:12,estados,altura}};
};
`},write:false,bundle:true});
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try {
 const p=await browser.newPage();
 p.on('pageerror',e=>console.error(e));
 await p.addScriptTag({content:outputFiles[0].text});
 const cat={};
 for(const [i,id] of (await p.evaluate(()=>window.lista)).entries()){
  const {dados,cat:info}=await p.evaluate(i=>window.gerar(i),i);
  fs.writeFileSync(dir+id+'.webp',Buffer.from(dados.split(',')[1],'base64'));
  cat[id]=info;console.log(id);
 }
 fs.writeFileSync(dir+'vespera.json',JSON.stringify(cat,null,2)+'\n');
 fs.mkdirSync('output',{recursive:true});
 fs.writeFileSync('output/vespera.png',Buffer.from((await p.evaluate(()=>window.grade())).split(',')[1],'base64'));
}finally{await browser.close()}
