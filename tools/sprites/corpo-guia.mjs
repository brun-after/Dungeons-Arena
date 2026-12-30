// node tools/sprites/corpo-guia.mjs caminho/para/cavaleiro.glb
// Adapta o Cavaleiro V5 à pose Idle_Loop do mago e reutiliza a biblioteca de animações.
import { readFileSync, writeFileSync } from 'node:fs';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptSimplifier } from 'meshoptimizer';
import { chromium } from 'playwright';

function ler(arquivo) {
  const b = readFileSync(arquivo), fim = 20 + b.readUInt32LE(12);
  const g = JSON.parse(b.subarray(20, fim));
  const dados = i => {
    const v = g.bufferViews[i], inicio = fim + 8 + v.byteOffset;
    return b.subarray(inicio, inicio + v.byteLength);
  };
  function atributo(i) {
    const a = g.accessors[i], v = dados(a.bufferView);
    const Tipo = a.componentType === 5123 ? Uint16Array : Float32Array;
    return new Tipo(v.buffer, v.byteOffset, v.length / Tipo.BYTES_PER_ELEMENT);
  }
  return { g, dados, atributo, buffer: new Uint8Array(b).buffer };
}
const mago = ler('src/assets/modelos/mago.glb'), fonte = ler(process.argv[2]);
const loader = new GLTFLoader().register(() => ({
  name: 'semTexturas', loadMaterial: () => Promise.resolve(new T.MeshBasicMaterial()),
}));
const { scene } = await loader.parseAsync(mago.buffer, '');
const { animations } = await loader.parseAsync(ler('src/assets/animacoes/clipes-comuns.glb').buffer, '');
const mixer = new T.AnimationMixer(scene);
mixer.clipAction(animations.find(c => c.name === 'Idle_Loop')).play();
mixer.setTime(0);
scene.updateMatrixWorld(true);
const rig = mago.g.skins[0], nomes = rig.joints.map(i => mago.g.nodes[i].name);
const juntas = Object.fromEntries(nomes.map(n => [n, scene.getObjectByName(n).getWorldPosition(new T.Vector3())]));
const regioes = ['Manto real', 'Forro de veludo', 'Brasão das costas'].map(nome => {
  const p = fonte.g.meshes.find(m => m.name === nome).primitives[0];
  const uv = fonte.atributo(p.attributes.TEXCOORD_0);
  return [uv[0], uv[1], uv.at(-2)-uv[0], uv.at(-1)-uv[1]];
});

// A pose do GLB é o primeiro quadro do mago. A malha usa metros e +Z para frente.
// O eixo passa pelo centro de cada seção do desenho, medido em vistas.png.
const v = (x,y,z) => new T.Vector3(x,y,z);
const { clamp, smoothstep } = T.MathUtils;
const suave = (a,b,x) => smoothstep(x,a,b);
const giro = (a,b) => -Math.atan2(b.z-a.z,b.x-a.x);
const peito = giro(juntas.upperarm_r,juntas.upperarm_l);
const bacia = giro(juntas.thigh_r,juntas.thigh_l);
const vertical = v(0,1,0);
// A escala da skin limita o corpo a +14% em X/Z. Cabeça e pescoço acompanham os +20% da altura.
const fatorCabeca = 1.2 / 1.14;
function secao(y, linhas) {
  const i = linhas.findIndex(r => r[0] >= y);
  if (i < 0) return linhas.at(-1).slice(1);
  if (!i) return linhas[0].slice(1);
  const a = linhas[i-1], b = linhas[i], t = (y-a[0])/(b[0]-a[0]);
  return a.slice(1).map((x,k) => x+(b[k+1]-x)*t);
}
function adaptar(nome, ponto, normal) {
  const x = ponto.x / .00185, y = 983-ponto.y/.00185, z = 740-ponto.z/.00185;
  const lado = nome.endsWith(' E') || nome.endsWith('tatuagem') ? 'l' : 'r';
  const sinal = lado === 'l' ? 1 : -1;
  const par = (a,b,t) => [[a,1-t],[b,t]];
  const yaw = T.MathUtils.lerp(peito,bacia,suave(270,455,y));
  const eixo = juntas.pelvis.clone().lerp(juntas.neck_01,clamp((460-y)/305,0,1));
  const pos = v(.00192*x,0,(747-z)*.00188).applyAxisAngle(vertical,yaw).add(eixo);
  pos.y = 1.408+(202-y)*.00194;
  const tronco = y < 343 ? par('spine_03','spine_02',suave(268,343,y))
    : par('spine_02','pelvis',suave(343,450,y));
  let pesos = tronco, rot = yaw;
  const cabeca = /^(Rosto|Raiz|Prata|Azul)/.test(nome);
  if (nome === 'Gola interna') {
    // A borda cobre o pescoço mesmo quando a cabeça se inclina para conjurar.
    pos.add(v(.00023*x,0,(747-z)*.00034).applyAxisAngle(vertical,yaw));
  } else if (cabeca) {
    const f = nome.startsWith('Rosto') ? suave(133,154,y) : 0;
    const cab = v(.00192*x,(93-y)*.00192,(745-z)*.00192)
      .applyAxisAngle(v(1,0,0),.10).applyAxisAngle(vertical,-.215)
      .add(juntas.Head).add(v(0,.091,.015));
    pos.lerp(cab,1-f);
    normal.applyAxisAngle(v(1,0,0),.10*(1-f));
    rot = T.MathUtils.lerp(-.215,yaw,f);
    pesos = par('Head','spine_03',f);
  } else if (/^(Manga|Mão|Punho|Braçadeira|Ombreira)/.test(nome)) {
    const a='upperarm_'+lado, b='lowerarm_'+lado, c='hand_'+lado;
    const [cx,cz] = secao(y,[[200,88,764],[307,111,781],[335,117,782],[395,137,769],[453,149,756],[534,149,756]]);
    const base = y<332 ? juntas[a].clone().lerp(juntas[b],(y-200)/132) : juntas[b].clone().lerp(juntas[c],(y-332)/121);
    rot = T.MathUtils.lerp(peito,-.36*sinal,suave(230,450,y));
    const braco = v((x-sinal*cx)*.0021,0,(cz-z)*.00206).applyAxisAngle(vertical,rot).add(base);
    if (nome.startsWith('Ombreira')) {
      const f = suave(58,115,Math.abs(x)) * suave(168,242,y);
      pos.lerp(braco,f*.85);
      pesos = par('spine_03',a,f);
    } else {
      pos.copy(braco);
      pesos = y<385 ? par(a,b,suave(307,354,y)) : par(b,c,suave(435,464,y));
    }
  } else if (/^(Calça|Bota|Joelheira)/.test(nome)) {
    const a='thigh_'+lado, b='calf_'+lado, c='foot_'+lado;
    const [cx,cz] = secao(y,[[463,48,736],[518,51,736],[665,65,735],[763,73,753],[898,80,754]]);
    const base = y<674 ? juntas[a].clone().lerp(juntas[b],(y-465)/209) : juntas[b].clone().lerp(juntas[c],(y-674)/221);
    const pe = juntas['ball_'+lado].clone().sub(juntas[c]);
    rot = T.MathUtils.lerp(bacia,Math.atan2(pe.x,pe.z),suave(585,883,y));
    const perna = v((x-sinal*cx)*.00198,0,(cz-z)*.00197).applyAxisAngle(vertical,rot).add(base);
    if (y>895) {
      perna.x += juntas[c].x-base.x;
      perna.z += juntas[c].z-base.z;
      perna.y = juntas[c].y*(983-y)/88;
    }
    const f = suave(455,526,y);
    pos.lerp(perna,f);
    pesos = y<552 ? par('pelvis',a,f) : y<790 ? par(a,b,suave(624,716,y)) : par(b,c,suave(860,921,y));
  }
  normal.applyAxisAngle(vertical,rot);
  if (cabeca) {
    const base = juntas.neck_01;
    pos.x = base.x + (pos.x - base.x) * fatorCabeca;
    pos.z = base.z + (pos.z - base.z) * fatorCabeca;
    normal.x /= fatorCabeca;
    normal.z /= fatorCabeca;
  }
  return { pos, normal, pesos };
}

// A faixa da direita do atlas alimenta o painel de pano do jogo. A metade inferior
// dos UV é o forro, para conservar a tintura das magias no material de cada ator.
const inicioCapa = 2048 / 2432;
async function textura() {
  const browser = await chromium.launch({channel:'chrome',headless:true});
  try {
    const page = await browser.newPage();
    const png = fonte.dados(fonte.g.images[0].bufferView).toString('base64');
    const dados = await page.evaluate(async ({png, regioes}) => {
      const img = new globalThis.Image();
      img.src = 'data:image/png;base64,'+png;
      await img.decode();
      const canvas = globalThis.document.createElement('canvas');
      canvas.width = 2432; canvas.height = 2048;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img,0,0,2048,2048);
      ctx.translate(0,2048);
      ctx.scale(1,-1);
      for (const [i,area] of regioes.slice(0,2).entries()) {
        const [x,y,w,h]=area.map(f=>Math.round(f*img.width));
        ctx.drawImage(img,x,y,w,h,2048,i*1024,384,1024);
      }
      // O brasão segue as dobras do topo do painel, sem placa rígida sobre o pano.
      const [x,y,w,h]=regioes[2].map(f=>Math.round(f*img.width));
      for (let linha=0;linha<154;linha++) {
        const t=linha/153, largura=296+78*t;
        ctx.drawImage(img,x,y+t*(h-1),w,1,2240-largura/2,linha,largura,1);
      }
      return canvas.toDataURL('image/webp',.95).split(',')[1];
    },{png,regioes});
    return Buffer.from(dados,'base64');
  } finally { await browser.close(); }
}

// Reduzir cada superfície antes da junção preserva a silhueta de mechas e dedos.
await MeshoptSimplifier.ready;
const pos=[], nor=[], uv=[], cores=[], ids=[], pesos=[], indices=[];
for (const {name:nome,primitives:[p]} of fonte.g.meshes) {
  if (/^(Manto|Forro|Barra|Acabamento|Brasão)/.test(nome)) continue;
  const a = p.attributes, pontos=fonte.atributo(a.POSITION), coords=fonte.atributo(a.TEXCOORD_0);
  const normais=fonte.atributo(a.NORMAL), cor=a.COLOR_0===undefined ? null : fonte.atributo(a.COLOR_0);
  const limite = /^(Prata|Azul)/.test(nome) ? 108 : nome.startsWith('Rosto') ? 8400 :
    nome.startsWith('Mão') ? 1550 : /^(Gola|Bota|Ombreira|Calça|Casaco)/.test(nome) ? 1100 : 560;
  const [faces] = MeshoptSimplifier.simplifyWithAttributes(
    Uint32Array.from(fonte.atributo(p.indices)),pontos,3,coords,2,[.08,.08],null,limite*3,.035);
  const mapa = new Map();
  for (const i of faces) {
    if (!mapa.has(i)) {
      mapa.set(i,pos.length/3);
      const r = adaptar(nome,new T.Vector3().fromArray(pontos,i*3),new T.Vector3().fromArray(normais,i*3));
      pos.push(...r.pos.toArray());
      nor.push(...r.normal.normalize().toArray());
      uv.push(coords[2*i]*inicioCapa,coords[2*i+1]);
      for(let j=0;j<3;j++) cores.push(cor ? Math.round(cor[3*i+j]*255) : 255);
      for(const [n,w] of r.pesos) {
        if (!nomes.includes(n)) throw Error(n);
        ids.push(nomes.indexOf(n)); pesos.push(w);
      }
      ids.push(0,0); pesos.push(0,0);
    }
    indices.push(mapa.get(i));
  }
}
// Somente as juntas e a hierarquia do mago. Nenhuma malha ou textura da roupa antiga.
const nos = rig.joints.map((k,i)=>{
  const osso = scene.getObjectByName(nomes[i]);
  const children = (mago.g.nodes[k].children??[]).map(f=>rig.joints.indexOf(f)).filter(n=>n>=0);
  return {name:osso.name,translation:osso.position.toArray(),rotation:osso.quaternion.clone().normalize().toArray(),
    scale:osso.scale.toArray(),...(children.length ? {children} : {})};
});
const inv = nomes.flatMap(n=>scene.getObjectByName(n).matrixWorld.clone().invert().toArray());
const bufferViews=[], accessors=[], bin=[];
let byteLength=0;
function gravar(array) {
  const dados = Buffer.from(array.buffer,array.byteOffset,array.byteLength);
  const id=bufferViews.push({buffer:0,byteOffset:byteLength,byteLength:dados.length})-1;
  const pad=Buffer.alloc((4-dados.length%4)%4);
  bin.push(dados,pad);
  byteLength+=dados.length+pad.length;
  return id;
}
function acc(arr,tipo,n,extras={}) {
  const tipoArray = tipo===5121 ? Uint8Array : tipo===5123 ? Uint16Array : Float32Array;
  const a = new tipoArray(arr);
  const type = ({1:'SCALAR',2:'VEC2',3:'VEC3',4:'VEC4',16:'MAT4'})[n];
  return accessors.push({bufferView:gravar(a),componentType:tipo,count:a.length/n,type,...extras})-1;
}
if(pos.length/3>=65535) throw Error('Excesso de vértices no Guia');
const caixa = new T.Box3().setFromArray(Float32Array.from(pos));
const attributes = {
  POSITION:acc(pos,5126,3,{min:caixa.min.toArray(),max:caixa.max.toArray()}),
  NORMAL:acc(nor,5126,3), TEXCOORD_0:acc(uv,5126,2),
  COLOR_0:acc(cores,5121,3,{normalized:true}),JOINTS_0:acc(ids,5121,4),WEIGHTS_0:acc(pesos,5126,4),
};
const imagem=await textura();
const g={
  asset:{version:'2.0',generator:'Cavaleiro V5 • corpo-guia.mjs',extras:{clipes:mago.g.asset.extras.clipes}},
  scene:0,scenes:[{nodes:[0,nos.length]}],nodes:[...nos,{name:'CorpoGuia',mesh:0,skin:0,extras:{inicioCapa}}],
  skins:[{joints:nomes.map((_,i)=>i),skeleton:0,inverseBindMatrices:acc(inv,5126,16)}],
  meshes:[{name:'Guia',primitives:[{attributes,indices:acc(indices,5123,1),material:0}]}],
  materials:[{name:'Guia',doubleSided:true,pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:.85}}],
  extensionsUsed:['EXT_texture_webp'],extensionsRequired:['EXT_texture_webp'],
  textures:[{extensions:{EXT_texture_webp:{source:0}}}],images:[{bufferView:gravar(imagem),mimeType:'image/webp'}],
  bufferViews,accessors,buffers:[{byteLength}],
};
const json=Buffer.from(JSON.stringify(g));
const cab=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
const u32=(...ns)=>Buffer.from(new Uint32Array(ns).buffer);
const glb=Buffer.concat([u32(0x46546c67,2,28+cab.length+byteLength,cab.length,0x4e4f534a),cab,u32(byteLength,0x004e4942),...bin]);
console.log({vertices:pos.length/3,triangulos:indices.length/3,bytes:glb.length});
writeFileSync('src/assets/modelos/mago-guia.glb',glb);
