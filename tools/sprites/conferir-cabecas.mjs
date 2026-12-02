/* global document, Image */
// node tools/sprites/conferir-cabecas.mjs [diretório das provas visuais]
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import itens from '../../src/data/itens.json' with {type:'json'};
import gerados from '../../src/data/itens-formas.json' with {type:'json'};
import antigos from '../../src/data/itens-base.json' with {type:'json'};

const destino = resolve(process.argv[2] ?? '.brutos/cabecas');
const pasta = 'src/assets/inventario';
const cabeca = /^(?:fixo-)?(?:capuz|elmo|coroa)[-_]/;
const bases = (await readdir(pasta)).filter(f => cabeca.test(f));
const formas = (await readdir(pasta+'/formas')).filter(f => cabeca.test(f));
// Uma nova família do catálogo precisa entrar na comparação mesmo que tenha outro prefixo.
for(const item of itens.itens.filter(i=>i.slotPadrao==='cabeca')){
  if(!bases.includes('fixo-'+item.id+'.webp'))throw Error(item.id+' sem prova');
}
for(const item of [...antigos.bases,...gerados.bases].filter(i=>i.slot==='cabeca')){
  for(const estilo of ['arcana','colorida','medieval']){
    const prefixo=item.icone+'-'+estilo;
    if(!bases.includes(prefixo+'.webp'))throw Error(prefixo+' sem prova');
    if(gerados.bases.includes(item))for(const forma of ['comum','epica','lendaria','ultima']){
      if(!formas.includes(prefixo+'~'+forma+'.webp'))throw Error(prefixo+'~'+forma+' sem prova');
    }
  }
}
const classes = ['guerreiro','arqueiro','mago','necromante','aventureiro'];

async function fotografar({ arquivos, titulo, classes, pasta }) {
  const { PalcoVivo } = await import('/src/render/vivos/palco-vivo.ts');
  const palco = new PalcoVivo(1,1);
  let camera;
  palco.cena.onAfterRender=(_renderer,_scene,c)=>{ camera=c; };
  const cel = 128, largura = 620, altura = 760;
  const folha = document.createElement('canvas');
  folha.width = cel*(1+classes.length);
  folha.height = 60+(cel+24)*arquivos.length;
  const g = folha.getContext('2d');
  g.fillStyle='#23201f';g.fillRect(0,0,folha.width,folha.height);
  g.fillStyle='#f3ebe0';g.font='bold 18px sans-serif';g.fillText(titulo,12,23);
  g.font='14px sans-serif';
  ['Inventário',...classes].forEach((nome,i)=>g.fillText(nome,i*cel+12,50));
  const primeira = new Map();
  const amostra=document.createElement('canvas');
  amostra.width=amostra.height=64;
  const prova=amostra.getContext('2d',{willReadFrequently:true});
  function pixels(imagem,quadro){
    prova.clearRect(0,0,64,64);
    prova.drawImage(imagem,...quadro,0,0,64,64);
    return prova.getImageData(0,0,64,64).data;
  }
  try {
    for (const [linha,arq] of arquivos.entries()) {
      const id=arq.replace('formas/','').replace('.webp','');
      const icone=new Image();icone.src='/'+pasta+'/'+arq;await icone.decode();
      const y=60+linha*(cel+24);
      g.drawImage(icone,12,y,cel-24,cel-12);
      g.fillStyle='#dfcaae';g.font='13px sans-serif';g.fillText(id.replace('fixo-','').replaceAll('_',' '),12,y+cel+15);
      for(const [i,modelo] of classes.entries()) {
        const estilo=id.split('~')[0].split('-').at(-1);
        const p={id:'prova',modelo,pecas:{cabeca:'baluarte.'+estilo+'.placas.2'},desenhos:{cabeca:id},
          estado:'parado',angulo:0,fracao:0,tempoMs:0,arma:null,secundaria:null};
        const giro=-.15;
        const img=await palco.retrato(p,largura,altura,giro);
        if (!img) throw Error(modelo+'/'+id+' sem retrato');
        const a=palco.retratoEmCache.ator;
        const malhas=a.base.pecas.get('cabeca|'+p.pecas.cabeca+'|'+id)?.malhas ?? [];
        const cranio=a.esqueleto.bones.findIndex(b=>b.name==='Head');
        const suporteDaGola=a.esqueleto.bones.findIndex(b=>b.name==='spine_03');
        const suportes=new Set();
        for(const {geometria} of malhas) {
          const indices=geometria.attributes.skinIndex;
          for(let j=0;j<indices.count;j++)suportes.add(indices.getX(j));
        }
        if(!suportes.has(cranio) || (id.includes('capuz') && !suportes.has(suporteDaGola)) ||
          [...suportes].some(s=>s!==cranio && s!==suporteDaGola))throw Error(modelo+'/'+id+' sem encaixe');
        let quadro=primeira.get(modelo);
        if(!quadro){
          const corpo=a.raiz.getObjectByName('SuperHero_Male')??a.raiz.getObjectByName('Superhero_Female');
          const olhos=a.raiz.getObjectByName('Eyes');
          if(!olhos?.visible) throw Error(modelo+'/'+id+' sem rosto');
          const cab=corpo.skeleton.bones.findIndex(b=>b.name==='Head');
          let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
          const v=corpo.position.clone();
          const geo=corpo.geometry;
          for(let j=0;j<geo.attributes.position.count;j++){
            if(geo.attributes.skinIndex.getX(j)!==cab || geo.attributes.skinWeight.getX(j)<.6)continue;
            corpo.localToWorld(corpo.getVertexPosition(j,v)).project(camera);
            const x=(v.x+1)*largura/2,y=(1-v.y)*altura/2;
            xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);
          }
          const lado=(ymax-ymin)*2.24;
          quadro=[(xmin+xmax-lado)/2,(ymin+ymax-lado)/2+lado*.03,lado,lado];primeira.set(modelo,quadro);
        }
        // Mesmo ator, mesma pose, mesmos cabelos ocultos. Só as malhas da peça saem da foto de controle.
        // Assim a troca de visibilidade dos cabelos por si só não aprova um capuz invisível.
        const equipada=pixels(img,quadro);
        const cameraDaFoto=camera;
        palco.cena.add(a.raiz);
        for(const extra of a.extras)extra.visible=false;
        palco.renderer.setSize(largura,altura,false);
        palco.renderer.render(palco.cena,cameraDaFoto);
        const semPeca=pixels(palco.renderer.domElement,quadro);
        for(const extra of a.extras)extra.visible=true;
        a.raiz.removeFromParent();
        let visiveis=0;
        for(let y=12;y<38;y++)for(let x=17;x<47;x++){
          const k=(64*y+x)*4;
          const diferenca=[0,1,2,3].reduce((s,c)=>s+Math.abs(equipada[k+c]-semPeca[k+c]),0);
          if(diferenca>45)visiveis++;
        }
        if(visiveis<65)throw Error(modelo+'/'+id+' cobre apenas '+visiveis+' pixels do crânio');
        g.drawImage(img,...quadro,(i+1)*cel,y,cel,cel);
      }
    }
    return folha.toDataURL('image/webp',.94).split(',')[1];
  } finally { palco.destruir(); }
}

await mkdir(destino,{recursive:true});
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'});
let browser;
try {
  await server.listen();
  browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage();
  await page.route('**/provas-cabecas',r=>r.fulfill({contentType:'text/html',body:'<body></body>'}));
  await page.goto(server.resolvedUrls.local[0]+'provas-cabecas');
  const grupos=[
    ['fixas','Peças fixas',bases.filter(f=>f.startsWith('fixo-'))],
    ['estilos','Direções de arte',bases.filter(f=>!f.startsWith('fixo-'))],
    ...['capuz','elmo'].map(tipo=>[tipo,'Formas de '+tipo,formas.filter(f=>f.startsWith(tipo)).map(f=>'formas/'+f)])
  ];
  for(const [nome,titulo,arquivos] of grupos){
    const data=await page.evaluate(fotografar,{arquivos,titulo,classes,pasta});
    await writeFile(resolve(destino,nome+'.webp'),Buffer.from(data,'base64'));
    console.log(nome,arquivos.length*classes.length);
  }
}finally{await browser?.close();await server.close();}
