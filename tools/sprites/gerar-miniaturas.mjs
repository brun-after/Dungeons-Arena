import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import catalogo from '../../src/data/itens-formas.json' with {type:'json'};

const destino=new URL('../../src/assets/inventario/formas/',import.meta.url);
await mkdir(destino,{recursive:true});
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'});
await server.listen();
let browser;
try {
  browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage();
  await page.route('**/miniaturas',r=>r.fulfill({contentType:'text/html',body:'<body></body>'}));
  await page.goto(server.resolvedUrls.local[0]+'miniaturas');
  await page.evaluate(async()=>{ const {fotografo}=await import('/tools/sprites/miniaturas-formas.ts'); globalThis.fotografar=await fotografo(); });
  const filtro=new Set(process.argv.slice(2));
  for(const {base} of catalogo.bases.filter(b=>!filtro.size||filtro.has(b.base))) {
    for(const estilo of ['colorida','medieval','arcana']) {
      const imagens=await page.evaluate(([b,e])=>globalThis.fotografar(b,e),[base,estilo]);
      for(const {nome,webp} of imagens) await writeFile(new URL(nome+'.webp',destino),Buffer.from(webp.split(',')[1],'base64'));
    }
    console.log(base);
  }
} finally {
  await browser?.close();
  await server.close();
}
