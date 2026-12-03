// Na raiz: node tools/relatorios/auditoria-integral/capturar.mjs [--grupo=comuns] [--ids=a,b] [--refazer] [--trabalhadores=2]
/* global window -- Os callbacks de page.evaluate rodam na página do cliente. */
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { globSync, existsSync } from 'node:fs';
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { dirname, extname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const raiz = fileURLToPath(new URL('../../../', import.meta.url));
const pasta = resolve(raiz,'docs/imagens/auditoria-integral');
const argu = n => process.argv.find(a=>a.startsWith('--'+n+'='))?.split('=').slice(1).join('=');
const grupos = argu('grupo')?.split(',');
const ids = argu('ids')?.split(',');
const prioridade = new Set(argu('prioridade')?.split(','));
const refazer = process.argv.includes('--refazer');
const trabalhadores = Math.max(1, Math.min(5, Number(argu('trabalhadores') ?? 2)));
const assets = resolve(raiz,'src/assets');
const publico = resolve(raiz,'public');
const urlArte = f => '/arte/' + relative(assets,f).split(sep).join('/');
const atlas = await build({ absWorkingDir:raiz,entryPoints:['src/render/modelos/atlas.ts'],bundle:true,platform:'node',format:'esm',write:false });
const {moduloDoAtlas} = await import('data:text/javascript;base64,'+Buffer.from(atlas.outputFiles[0].contents).toString('base64'));
const arte = {name:'arte-do-cliente', setup(p) {
  p.onResolve({filter:/^virtual:atlas-criaturas$/},()=>({path:'atlas',namespace:'atlas'}));
  p.onLoad({filter:/.*/,namespace:'atlas'},()=>({contents:moduloDoAtlas()}));
  p.onResolve({filter:/\?url$/},arg=>({path:resolve(arg.resolveDir,arg.path.slice(0,-4)),namespace:'url'}));
  p.onLoad({filter:/.*/,namespace:'url'},arg=>({contents:'export default '+JSON.stringify(urlArte(arg.path))}));
  p.onLoad({filter:/\.ts$/},async arg=>{
    const original = await readFile(arg.path,'utf8');
    if (!original.includes('import.meta.glob')) return;
    const contents = original.replace(/import\.meta\.glob(?:<string>)?\('([^']+)',\s*\{([^}]*)\}\)/g,(_,padrao,opcoes)=>{
      const dir = dirname(arg.path);
      return '{'+globSync(resolve(dir,padrao).split(sep).join('/')).map(f=>{
        const chave=JSON.stringify(relative(dir,f).split(sep).join('/')),url=JSON.stringify(urlArte(f));
        return chave+':'+(opcoes.includes('eager: true')?url:'()=>Promise.resolve('+url+')');
      }).join(',')+'}';
    });
    return {contents,loader:'ts'};
  });
}};
const codigo = await build({absWorkingDir:raiz,entryPoints:['tools/relatorios/auditoria-integral/cena.ts'],bundle:true,platform:'browser',format:'iife',globalName:'Auditoria',minify:true,plugins:[arte],write:false,define:{'import.meta.env':'{}'}});
const css = await readFile(resolve(raiz,'src/estilos.css'),'utf8');
const clienteSha256 = createHash('sha256').update(codigo.outputFiles[0].contents).update(css).digest('hex');
if (process.argv.includes('--hash-cliente')) {
  console.log(clienteSha256);
  process.exit(0);
}
const mime = {'.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.json':'application/json','.glb':'model/gltf-binary','.otf':'font/otf'};
const url='http://auditoria.local';
async function servir(route){
  try {
    const pedido=new URL(route.request().url());
    if (pedido.origin !== url) return route.abort();
    let body, tipo;
    if(pedido.pathname==='/'){body='<!doctype html><meta charset=utf-8><link rel=stylesheet href=/estilos.css><main id=app></main><script src=/cliente.js></script>';tipo='text/html';}
    else if(pedido.pathname==='/cliente.js'){body=Buffer.from(codigo.outputFiles[0].contents);tipo='text/javascript';}
    else if(pedido.pathname==='/estilos.css'){body=css;tipo='text/css';}
    else {
      const caminho=decodeURIComponent(pedido.pathname);
      const daArte=caminho.startsWith('/arte/')||caminho.startsWith('/assets/');
      const base=daArte?assets:publico;
      const arq=resolve(base,'.'+(daArte?caminho.replace(/^\/(arte|assets)/,''):caminho));
      if(!arq.startsWith(base+sep)) throw Error('Fora da raiz');
      body=await readFile(arq);tipo=mime[extname(arq)]??'application/octet-stream';
    }
    await route.fulfill({contentType:tipo,body});
  } catch {await route.fulfill({status:404,body:''});}
}
const browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader']});
const nomeArquivo=c=>c.id.replace(/[^a-zA-Z0-9_-]/g,'_');
const caminhoFicha=c=>c.grupo+'/'+nomeArquivo(c)+'.webp';
const arquivo=(c,ext)=>resolve(pasta,c.grupo,nomeArquivo(c)+ext);
async function publicar(caminho,dados) {
  const temporario=caminho+'.'+process.pid+'.tmp';
  await writeFile(temporario,dados);
  await rename(temporario,caminho);
}
await mkdir(pasta,{recursive:true});
const novaAba=async()=>{
  const aba=await browser.newPage({viewport:{width:448,height:256},deviceScaleFactor:1.5,reducedMotion:'no-preference'});
  await aba.route('**/*',servir);
  const erros=[];
  aba.on('pageerror',e=>erros.push(e.message));
  aba.on('console',m=>{if(/Could not initialize shader|program not valid|CONTEXT_LOST_WEBGL|Precisions of uniform/i.test(m.text()))erros.push(m.text());});
  await aba.goto(url,{waitUntil:'load'});
  return {aba,erros};
};
let falhas=0;
try{
  const {aba}=await novaAba();
  const todos=await aba.evaluate(()=>window.Auditoria.catalogo());await aba.close();
  await publicar(resolve(pasta,'catalogo.json'),JSON.stringify(todos,null,1)+'\n');
  const fila=todos.filter(c=>(!grupos||grupos.includes(c.grupo))&&(!ids||ids.includes(c.id))&&(refazer||!existsSync(arquivo(c,'.webp'))||!existsSync(arquivo(c,'.json'))));
  fila.sort((a,b)=>Number(prioridade.has(b.id))-Number(prioridade.has(a.id)));
  console.log('Cobertura:',todos.length,' / nesta execução:',fila.length, ' /',url);
  async function trabalhador() {
    const {aba,erros}=await novaAba();
    await aba.evaluate(async()=>{window.prova=await window.Auditoria.preparar();await window.prova.aquecer();});
    while(fila.length){
      const c=fila.shift();if(!c)break;
      try {
        if(erros.length)throw Error(erros.join(' | '));
        const amplo = ['circulo_de_amparo','dizimo_vital','telecinese','purificacao','chamar_enxame','chamar_escultores','chamar_pedras','erguer_estatua','invocar_lacaios','levante_profano','invocar_ossuario','leitura_feras_voltam','fusao_invocacao_no_fim','tempestade_de_penas','ceifa_de_almas'].includes(c.id) ||
          c.grupo==='geradas' && /\/(cone|linha|quadrado|ao_redor)$/.test(c.forma);
        const aereo = c.id === 'voo_arcano' || c.id === 'troca_de_companheiro';
        await aba.setViewportSize(aereo ? {width:560,height:382} : amplo?{width:520,height:332}:{width:448,height:256});
        const {imagem,...meta}=await aba.evaluate(c=>window.prova.captura(c),c);
        if(erros.length)throw Error(erros.join(' | '));
        await mkdir(dirname(arquivo(c,'.webp')),{recursive:true});
        const img=Buffer.from(imagem,'base64');
        await publicar(arquivo(c,'.webp'),img);
        const ficha = {...c,...meta,clienteSha256,imagemSha256:createHash('sha256').update(img).digest('hex'),arquivo:caminhoFicha(c)};
        await publicar(arquivo(c,'.json'),JSON.stringify(ficha,null,1)+'\n');
        console.log(c.grupo,c.id,meta.ok?'OK':'RECUSA',meta.quadros.map(q=>q.etapa+'@'+q.tick).join(' / '),img.length);
      } catch(e) {falhas++;console.error('FALHA',c.grupo,c.id,String(e));if(erros.length)throw e;}
    }
    await aba.close();
  }
  await Promise.all(Array.from({length:Math.min(trabalhadores,fila.length)},trabalhador));
  const linhas=['# Evidências individuais no cliente','', 'Cada linha abre uma prancha de uma habilidade. Leia os quadros da esquerda para a direita e de cima para baixo. O relógio parte da ordem de lançamento ou do agendamento. O JSON inclui os eventos e os PV, estados e posições de cada participante. A coluna de rota distingue o lançamento, a etapa isolada, a passiva e a definição histórica inserida para observação.', '', 'As geradas são 30 sementes reais de grau 4, uma para cada par de elemento e forma. O espaço de sementes admite outras combinações numéricas. Cada ID fixo aparece uma vez por rota catalogada. Os portadores que compartilham a habilidade e as afinidades que também a concedem aparecem nas fichas JSON.','','| Grupo | ID | Rota | Prova | Fases |','| --- | --- | --- | --- | --- |'];
  linhas.splice(linhas.indexOf('| Grupo | ID | Rota | Prova | Fases |'), 0,
    'Na raiz do projeto, `node tools/relatorios/auditoria-integral/verificar.mjs --cliente-unico` confere as fichas e imprime o SHA-256 da compilação gravada. Para comparar com o código atual, execute `node tools/relatorios/auditoria-integral/capturar.mjs --hash-cliente`.','');
  for(const c of todos){
    if(!existsSync(arquivo(c,'.json')))continue;
    const m=JSON.parse(await readFile(arquivo(c,'.json'),'utf8'));
    linhas.push('| '+c.grupo+' | '+c.id+' | '+m.rota+' | [Quadros]('+m.arquivo+') · [Eventos]('+m.arquivo.replace('.webp','.json')+') | '+m.quadros.map(q=>q.etapa+' t'+q.tick).join(' · ')+' |');
  }
  await publicar(resolve(pasta,'README.md'),linhas.join('\n')+'\n');
} finally {await browser.close();}
if(falhas)process.exitCode=1;
