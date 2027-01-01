// 12/12/2026: os clipes da Universal Animation Library (Quaternius, CC0) que o 3D em tempo real usa além dos de cada
// modelo: a volta de cada golpe feita pelo autor (`_Rec`), as reações de quem apanha e a guarda de espada. Todos os personagens vivos são
// montados no mesmo esqueleto da biblioteca, então um arquivo só serve a todos (src/render/vivos/golpes-extras.ts),
// sem regravar cada modelo. Uso: `node tools/sprites/golpes-extras.mjs` (os pacotes ficam em .brutos/, fora do git).

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const RAIZ = join(import.meta.dirname, '..', '..');
const B = join(RAIZ, '.brutos');
// --bebedor grava à parte os mesmos três clipes de ZUMBI de receitas.ts.
const bebedor = process.argv.includes('--bebedor');
const FONTES = {
  ual1: join(B, 'q-anim', 'x', 'Universal Animation Library[Standard]', 'Unreal-Godot', 'UAL1_Standard.glb'),
  ual2: process.env.UAL2 ?? join(B, 'q-anim2', 'x', 'Universal Animation Library 2 [Standard]', 'Unreal-Godot', 'UAL2_Standard.glb'),
};
// 24/12/2026 (D-243): e a guarda (`Sword_Idle`), que só os rigs do guerreiro, do goblin e do demônio traziam. Os chefes de
// espada nos rigs do mago e do necromante (o Rei das Fagulhas, o Apagador...) ficavam em T, com as peças fora do corpo.
export const CLIPES = ['ual2:Sword_Regular_A_Rec', 'ual2:Sword_Regular_B_Rec', 'ual2:Melee_Hook_Rec', 'ual1:Hit_Chest', 'ual1:Hit_Head', 'ual2:Hit_Knockback', 'ual1:Sword_Idle'];
const lista = bebedor ? ['ual2:Zombie_Idle_Loop', 'ual2:Zombie_Walk_Fwd_Loop', 'ual2:Zombie_Scratch'] : CLIPES;
const arquivo = bebedor ? 'bebedor.glb' : 'golpes-extras.glb';
const DESTINO = join(RAIZ, 'src', 'assets', 'animacoes', arquivo);

function lerGlb(arquivo) {
  const b = readFileSync(arquivo);
  const tamJson = b.readUInt32LE(12);
  const json = JSON.parse(b.subarray(20, 20 + tamJson).toString('utf8'));
  const inicioBin = 20 + tamJson;
  const bin = b.subarray(inicioBin + 8, inicioBin + 8 + b.readUInt32LE(inicioBin));
  return { json, bin };
}

const fontes = Object.fromEntries(Object.entries(FONTES).filter(([k]) => !bebedor || k === 'ual2').map(([k, f]) => [k, lerGlb(f)]));
// Os nós (o esqueleto, sem malha nem pele) vêm da UAL2; os canais da UAL1 casam pelo nome do osso.
const base = fontes.ual2.json;
const nos = base.nodes.map((n) => {
  const resto = { ...n };
  delete resto.mesh;
  delete resto.skin;
  return resto;
});
const indicePorNome = new Map(nos.map((n, i) => [n.name, i]));
const saida = { asset: { version: '2.0', generator: 'golpes-extras.mjs' }, scene: 0, scenes: [{ nodes: base.scenes[base.scene ?? 0].nodes }], nodes: nos, animations: [], accessors: [], bufferViews: [], buffers: [] };
const pedacos = [];
let deslocamento = 0;
const copiados = new Map();
const copiarAcessor = (fonte, i) => {
  const chave = `${fonte === fontes.ual1 ? 1 : 2}:${i}`;
  const ja = copiados.get(chave);
  if (ja !== undefined) return ja;
  const ac = fonte.json.accessors[i];
  const bv = fonte.json.bufferViews[ac.bufferView];
  const dados = fonte.bin.subarray((bv.byteOffset ?? 0) + (ac.byteOffset ?? 0), (bv.byteOffset ?? 0) + bv.byteLength);
  const alinhado = Math.ceil(dados.length / 4) * 4;
  pedacos.push(dados, Buffer.alloc(alinhado - dados.length));
  saida.bufferViews.push({ buffer: 0, byteOffset: deslocamento, byteLength: dados.length });
  deslocamento += alinhado;
  const resto = { ...ac };
  delete resto.byteOffset;
  saida.accessors.push({ ...resto, bufferView: saida.bufferViews.length - 1 });
  copiados.set(chave, saida.accessors.length - 1);
  return saida.accessors.length - 1;
};
for (const ref of lista) {
  const [bib, nome] = ref.split(':');
  const fonte = fontes[bib];
  const anim = fonte.json.animations.find((a) => a.name === nome);
  if (!anim) throw new Error(`animação não encontrada: ${ref}`);
  // Só a rotação dos ossos e a posição da raiz e da bacia: a escala e a posição dos outros ossos são as do esqueleto
  // (a biblioteca as grava constantes em todo quadro); sem elas, o arquivo cai a menos da metade.
  const usados = anim.channels.filter((c) => {
    // O atlas do Bebedor usa as 3 trilhas por osso. As translações dos punhos,
    // ombros e joelhos na UAL2 diferem das do rig do Necromante.
    if (bebedor) return true;
    const osso = fonte.json.nodes[c.target.node]?.name;
    return c.target.path === 'rotation' || (c.target.path === 'translation' && (osso === 'root' || osso === 'pelvis'));
  });
  const samplers = [];
  const channels = usados.flatMap((c) => {
    const no = indicePorNome.get(fonte.json.nodes[c.target.node]?.name);
    if (no === undefined) return [];
    const s = anim.samplers[c.sampler];
    samplers.push({ input: copiarAcessor(fonte, s.input), output: copiarAcessor(fonte, s.output), interpolation: s.interpolation ?? 'LINEAR' });
    return [{ sampler: samplers.length - 1, target: { node: no, path: c.target.path } }];
  });
  saida.animations.push({ name: nome, samplers, channels });
}
saida.buffers.push({ byteLength: deslocamento });
const json = Buffer.from(JSON.stringify(saida), 'utf8');
const jsonPad = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
const bin = Buffer.concat(pedacos);
const cab = Buffer.alloc(12);
cab.writeUInt32LE(0x46546c67, 0);
cab.writeUInt32LE(2, 4);
cab.writeUInt32LE(12 + 8 + jsonPad.length + 8 + bin.length, 8);
const pedaco = (tipo, dados) => {
  const c = Buffer.alloc(8);
  c.writeUInt32LE(dados.length, 0);
  c.writeUInt32LE(tipo, 4);
  return Buffer.concat([c, dados]);
};
writeFileSync(DESTINO, Buffer.concat([cab, pedaco(0x4e4f534a, jsonPad), pedaco(0x004e4942, bin)]));
console.log(arquivo, Math.round((12 + 16 + jsonPad.length + bin.length) / 1024), 'KB', lista.length, 'clipes');
