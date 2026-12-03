// Verifica as fichas já gravadas sem abrir o navegador. Execute com Node 22+.
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pasta = fileURLToPath(new URL('../../../docs/imagens/auditoria-integral/', import.meta.url));
const catalogo = JSON.parse(await readFile(join(pasta,'catalogo.json'),'utf8'));
const esperadas = new Set();
const clientes = new Set();
const ticksPorFicha = new Map();
const problemas = [];
const matriz = new Set(catalogo.filter(c=>c.grupo==='geradas').map(c=>c.forma));
for (const elemento of ['gelo', 'fogo', 'raio', 'veneno', 'psiquico']) {
  for (const forma of ['contato', 'projetil', 'linha', 'cone', 'quadrado', 'ao_redor']) {
    if (!matriz.has(elemento+'/'+forma)) problemas.push('Falta a semente de '+elemento+'/'+forma+'.');
  }
}
let fotos = 0, bytes = 0;
for (const caso of catalogo) {
  const nome = caso.id.replace(/[^a-zA-Z0-9_-]/g,'_');
  const base = caso.grupo+'/'+nome;
  if (esperadas.has(base)) problemas.push(base+' duplicada');
  esperadas.add(base);
  try {
    const [texto,imagem] = await Promise.all([readFile(join(pasta,base+'.json'),'utf8'),readFile(join(pasta,base+'.webp'))]);
    const ficha = JSON.parse(texto);
    ticksPorFicha.set(base, new Set([...ficha.quadros, ...ficha.eventos].map(item => item.tick)));
    const sha = createHash('sha256').update(imagem).digest('hex');
    if (ficha.imagemSha256!==sha || !/^[0-9a-f]{64}$/.test(ficha.clienteSha256)) problemas.push(base+' sem proveniência íntegra');
    if (ficha.id!==caso.id || ficha.grupo!==caso.grupo || ficha.arquivo!==base+'.webp' || !ficha.rota) problemas.push(base+' com identificação incorreta');
    if (imagem.toString('ascii',0,4)!=='RIFF' || imagem.toString('ascii',8,12)!=='WEBP') problemas.push(base+' sem imagem WebP');
    if (!ficha.ok || !ficha.eventos.length || ficha.quadros.length<2 || ficha.estadosDosQuadros.length!==ficha.quadros.length ||
      ficha.assinaturaPixels.length!==ficha.quadros.length) problemas.push(base+' sem ação ou sequência completa');
    if (caso.grupo==='passivas' && !ficha.eventos.some(e=>e.t==='passivaDefinida')) problemas.push(base+' sem equipar a passiva');
    if (caso.grupo==='ultimates' && (!ficha.par || ficha.reserva!==caso.reserva)) problemas.push(base+' sem par de papéis identificado');
    if (caso.grupo==='etapas' && !caso.disparadores?.length) problemas.push(base+' sem disparador no catálogo');
    if (/^(campo|muro)_/.test(caso.id) && caso.grupo==='comuns' &&
      (!ficha.estadosDosQuadros.some(q=>q.campos?.length) || ficha.estadosDosQuadros.at(-1)?.campos?.length)) problemas.push(base+' sem formação e encerramento do chão');
    if (!Object.values(ficha.pixelsCorpos).some(n=>n>=20)) problemas.push(base+' sem corpo verificável');
    ficha.quadros.forEach((q,i)=>{
      if (q.tick!==ficha.estadosDosQuadros[i]?.tick || (i>0 && q.tick<=ficha.quadros[i-1].tick) || ficha.assinaturaPixels[i]<16) problemas.push(base+' com quadro inconsistente '+i);
    });
    clientes.add(ficha.clienteSha256); fotos+=ficha.quadros.length; bytes+=imagem.length;
  } catch (e) { problemas.push(base+' '+e.message); }
}
for(const entrada of await readdir(pasta,{withFileTypes:true})){
  if(!entrada.isDirectory())continue;
  for(const nome of await readdir(join(pasta,entrada.name))){
    if(/\.(json|webp)$/.test(nome)&&!esperadas.has(entrada.name+'/'+nome.replace(/\.[^.]+$/,''))) problemas.push(entrada.name+'/'+nome+' fora do catálogo');
  }
}
const decisoes = new Set();
for (const nome of ['DIRECAO', 'JOGADOR', 'CRIATURAS']) {
  const relatorio = await readFile(join(pasta, '..', '..', 'AUDITORIA-INTEGRAL-' + nome + '.md'), 'utf8');
  for (const linha of relatorio.split('\n')) {
    if (!linha.startsWith('|')) continue;
    const caminho = linha.match(/\(imagens\/auditoria-integral\/([^)]+)\.webp\)/)?.[1];
    if (!caminho) continue;
    const ticks = ticksPorFicha.get(caminho);
    if (!ticks) {
      problemas.push(nome + ' aponta para uma ficha ausente: ' + caminho);
      continue;
    }
    if (nome === 'DIRECAO') {
      if (decisoes.has(caminho)) problemas.push('Parecer duplicado para ' + caminho);
      decisoes.add(caminho);
    }
    for (const [,tick] of linha.matchAll(/\bt(\d+)\b/gi)) {
      if (!ticks.has(Number(tick))) problemas.push(nome + ' cita t' + tick + ' fora da gravação de ' + caminho);
    }
  }
}
for (const caminho of esperadas) {
  if (!decisoes.has(caminho)) problemas.push('Falta o parecer da direção para ' + caminho);
}
if (process.argv.includes('--cliente-unico') && clientes.size !== 1) {
  problemas.push('O lote final contém ' + clientes.size + ' compilações diferentes.');
}
console.log(catalogo.length+' fichas, '+fotos+' quadros, '+(bytes/1048576).toFixed(1)+' MiB de imagens, '+clientes.size+' '+(clientes.size===1?'compilação':'compilações')+'.');
if (clientes.size === 1) console.log('SHA-256 do cliente ' + [...clientes][0]);
for(const erro of problemas) console.error(erro);
if(problemas.length)process.exitCode=1;
