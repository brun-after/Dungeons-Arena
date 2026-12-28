// 28/12/2026 (D-258): os rigs das classes e dos monstros são montados no mesmo esqueleto e traziam, cada um, uma cópia dos
// mesmos clipes: 159 clipes nos nove arquivos, e só 20 diferentes. Aqui eles saem dos modelos e ficam num arquivo só
// (src/render/vivos/clipes-comuns.ts); o modelo guarda os nomes dos que usa em `asset.extras.clipes`. Rode depois de
// exportar um modelo (`npx tsx tools/sprites/render.ts --modelos src/assets/modelos`): `node tools/sprites/clipes-comuns.mjs`.
// Rodar de novo sem modelo novo não muda nada.

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const RAIZ = join(import.meta.dirname, '..', '..');
const MODELOS = join(RAIZ, 'src', 'assets', 'modelos');
const DESTINO = join(RAIZ, 'src', 'assets', 'animacoes', 'clipes-comuns.glb');
const NUMEROS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const BYTES = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };

function lerGlb(arquivo) {
  const b = readFileSync(arquivo);
  const tamJson = b.readUInt32LE(12);
  const inicioBin = 20 + tamJson;
  return { json: JSON.parse(b.subarray(20, inicioBin).toString('utf8')), bin: b.subarray(inicioBin + 8, inicioBin + 8 + b.readUInt32LE(inicioBin)) };
}

function gravarGlb(arquivo, json, pedacos) {
  const bin = Buffer.concat(pedacos);
  json.buffers = [{ byteLength: bin.length }];
  const texto = Buffer.from(JSON.stringify(json), 'utf8');
  const cheio = Buffer.concat([texto, Buffer.alloc((4 - (texto.length % 4)) % 4, 0x20)]);
  const cab = Buffer.alloc(20), meio = Buffer.alloc(8);
  [0x46546c67, 2, 28 + cheio.length + bin.length, cheio.length, 0x4e4f534a].forEach((n, i) => cab.writeUInt32LE(n, i * 4));
  meio.writeUInt32LE(bin.length, 0);
  meio.writeUInt32LE(0x004e4942, 4);
  writeFileSync(arquivo, Buffer.concat([cab, cheio, meio, bin]));
  return 28 + cheio.length + bin.length;
}

/** Os trechos do binário, um atrás do outro e alinhados em 4 bytes. */
function novoBinario() {
  const pedacos = [], vistas = [];
  let fim = 0;
  return {
    pedacos, vistas,
    por(dados, resto = {}) {
      const folga = (4 - (dados.length % 4)) % 4;
      pedacos.push(dados, Buffer.alloc(folga));
      vistas.push({ ...resto, buffer: 0, byteOffset: fim, byteLength: dados.length });
      fim += dados.length + folga;
      return vistas.length - 1;
    },
  };
}

function dadosDe({ json, bin }, i) {
  const a = json.accessors[i], v = json.bufferViews[a.bufferView];
  if (a.sparse || v.byteStride) throw new Error('acessor de animação fora do esperado');
  const inicio = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
  return bin.subarray(inicio, inicio + a.count * NUMEROS[a.type] * BYTES[a.componentType]);
}

/** O clipe com os dados dele, e a marca do conteúdo (osso, caminho, tempos e valores). */
function clipeDe(fonte, anim) {
  const h = createHash('sha256');
  const canais = anim.channels.map((c) => {
    const s = anim.samplers[c.sampler], osso = fonte.json.nodes[c.target.node].name;
    if (!osso) throw new Error(`${anim.name}: canal num nó sem nome`);
    const canal = { osso, caminho: c.target.path, jeito: s.interpolation ?? 'LINEAR' };
    h.update(JSON.stringify(canal));
    for (const [k, i] of [['tempos', s.input], ['valores', s.output]]) {
      const { type, componentType, count, normalized, min, max } = fonte.json.accessors[i];
      const dados = dadosDe(fonte, i);
      canal[k] = { dados, acessor: { type, componentType, count, ...(normalized && { normalized }), ...(min && { min }), ...(max && { max }) } };
      h.update(JSON.stringify([type, componentType, count, !!normalized])).update(dados);
    }
    return canal;
  });
  return { nome: anim.name, canais, marca: h.digest('hex') };
}

const clipes = new Map();
const juntar = (fonte, de) => {
  for (const anim of fonte.json.animations ?? []) {
    const c = clipeDe(fonte, anim), ja = clipes.get(c.nome);
    if (ja && ja.marca !== c.marca) throw new Error(`${de}: o clipe ${c.nome} é diferente do que já está em clipes-comuns.glb. Exporte todos os modelos de novo e apague o arquivo antes.`);
    if (!ja) clipes.set(c.nome, c);
  }
};
if (existsSync(DESTINO)) juntar(lerGlb(DESTINO), 'clipes-comuns.glb');
const modelos = readdirSync(MODELOS).filter((n) => n.endsWith('.glb')).sort().map((nome) => ({ nome, fonte: lerGlb(join(MODELOS, nome)) }));
for (const { nome, fonte } of modelos) juntar(fonte, nome);

// O arquivo dos clipes. Os tempos (e os valores parados, que são muitos) iguais entram uma vez só. A posição da raiz e a da
// bacia ficam sempre com cópia própria: o jogo as altera no lugar (`noLugar`, em classes-vivas.ts).
const bin = novoBinario(), acessores = [], porMarca = new Map();
const por = ({ dados, acessor }, propria) => {
  const marca = createHash('sha256').update(JSON.stringify(acessor)).update(dados).digest('hex');
  if (!propria && porMarca.has(marca)) return porMarca.get(marca);
  acessores.push({ ...acessor, bufferView: bin.por(dados) });
  if (!propria) porMarca.set(marca, acessores.length - 1);
  return acessores.length - 1;
};
const ossos = [...new Set([...clipes.values()].flatMap((c) => c.canais.map((k) => k.osso)))];
const animations = [...clipes.values()].map((c) => ({
  name: c.nome,
  samplers: c.canais.map((k) => ({ input: por(k.tempos), output: por(k.valores, k.caminho === 'translation' && /^(root|pelvis)$/i.test(k.osso)), interpolation: k.jeito })),
  channels: c.canais.map((k, sampler) => ({ sampler, target: { node: ossos.indexOf(k.osso), path: k.caminho } })),
}));
const bytes = gravarGlb(DESTINO, {
  asset: { version: '2.0', generator: 'clipes-comuns.mjs' }, scene: 0, scenes: [{ nodes: ossos.map((_, i) => i) }],
  nodes: ossos.map((name) => ({ name })), animations, accessors: acessores, bufferViews: bin.vistas,
}, bin.pedacos);
console.log('clipes-comuns.glb', Math.round(bytes / 1024), 'KB', clipes.size, 'clipes');

// Os modelos, só com a malha, a pele e as imagens.
for (const { nome, fonte: { json, bin: antes } } of modelos) {
  if (!json.animations?.length) continue;
  const novo = novoBinario(), vistas = new Map(), novos = [], trocados = new Map();
  const vista = (i) => {
    if (!vistas.has(i)) {
      const v = json.bufferViews[i], inicio = v.byteOffset ?? 0;
      vistas.set(i, novo.por(antes.subarray(inicio, inicio + v.byteLength), v));
    }
    return vistas.get(i);
  };
  const acessor = (i) => {
    if (!trocados.has(i)) {
      const a = json.accessors[i];
      if (a.sparse) throw new Error(`${nome}: acessor esparso`);
      trocados.set(i, novos.push({ ...a, bufferView: vista(a.bufferView) }) - 1);
    }
    return trocados.get(i);
  };
  for (const p of json.meshes.flatMap((m) => m.primitives)) {
    for (const k of Object.keys(p.attributes)) p.attributes[k] = acessor(p.attributes[k]);
    if (p.indices !== undefined) p.indices = acessor(p.indices);
    if (p.targets) throw new Error(`${nome}: malha com formas (morph)`);
  }
  for (const s of json.skins ?? []) if (s.inverseBindMatrices !== undefined) s.inverseBindMatrices = acessor(s.inverseBindMatrices);
  for (const im of json.images ?? []) im.bufferView = vista(im.bufferView);
  json.asset.extras = { ...json.asset.extras, clipes: json.animations.map((a) => a.name) };
  delete json.animations;
  json.accessors = novos;
  json.bufferViews = novo.vistas;
  console.log(nome, Math.round(gravarGlb(join(MODELOS, nome), json, novo.pedacos) / 1024), 'KB');
}
