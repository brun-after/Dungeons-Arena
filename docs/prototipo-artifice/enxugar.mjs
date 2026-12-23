// Tira do GLB as animações e malhas que a página não usa e recompacta o binário.
import fs from 'node:fs';
const [,, de, para, anims, tirar=''] = process.argv;
const quer = new Set(anims.split(',')), fora = new Set(tirar.split(',').filter(Boolean));
const b = fs.readFileSync(de), n = b.readUInt32LE(12), j = JSON.parse(b.slice(20, 20 + n)), bin = b.slice(20 + n + 8);
j.animations = (j.animations ?? []).filter(a => quer.has(a.name));
for (const no of j.nodes) if (no.mesh !== undefined && fora.has(no.name)) { delete no.mesh; delete no.skin; }
const malhas = [...new Set(j.nodes.filter(x => x.mesh !== undefined).map(x => x.mesh))];
j.nodes.forEach(x => { if (x.mesh !== undefined) x.mesh = malhas.indexOf(x.mesh); });
j.meshes = malhas.map(i => j.meshes[i]);
const acc = new Map(), usa = i => { if (i === undefined) return i; if (!acc.has(i)) acc.set(i, acc.size); return acc.get(i); };
for (const m of j.meshes) for (const p of m.primitives) { if (p.indices !== undefined) p.indices = usa(p.indices); for (const k in p.attributes) p.attributes[k] = usa(p.attributes[k]); delete p.targets; }
for (const s of j.skins ?? []) s.inverseBindMatrices = usa(s.inverseBindMatrices);
for (const a of j.animations) for (const s of a.samplers) { s.input = usa(s.input); s.output = usa(s.output); }
j.accessors = [...acc.keys()].map(i => j.accessors[i]);
const bv = new Map(), usaV = i => { if (!bv.has(i)) bv.set(i, bv.size); return bv.get(i); };
for (const a of j.accessors) if (a.bufferView !== undefined) a.bufferView = usaV(a.bufferView);
for (const i of j.images ?? []) if (i.bufferView !== undefined) i.bufferView = usaV(i.bufferView);
const partes = []; let o = 0;
j.bufferViews = [...bv.keys()].map(i => { const v = { ...j.bufferViews[i] }; const p = bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength); v.byteOffset = o; v.buffer = 0; partes.push(p); o += p.length; const f = (4 - o % 4) % 4; if (f) { partes.push(Buffer.alloc(f)); o += f; } return v; });
j.buffers = [{ byteLength: o }];
let t = Buffer.from(JSON.stringify(j)); t = Buffer.concat([t, Buffer.alloc((4 - t.length % 4) % 4, 32)]);
const cab = Buffer.alloc(20); cab.write('glTF', 0); cab.writeUInt32LE(2, 4); cab.writeUInt32LE(28 + t.length + o, 8); cab.writeUInt32LE(t.length, 12); cab.write('JSON', 16);
const c2 = Buffer.alloc(8); c2.writeUInt32LE(o, 0); c2.write('BIN\0', 4, 'latin1');
fs.writeFileSync(para, Buffer.concat([cab, t, c2, ...partes]));
console.log(para, (fs.statSync(para).size / 1024 | 0) + ' KB');
