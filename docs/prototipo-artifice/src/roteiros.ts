// O que cada construto faz na demonstração: vestido, plantado e guardado (só o Núcleo).
import * as THREE from 'three';
import type { Palco } from './cena';
import { chave, type Quadro } from './braco';
import { corDaRuna, fio, M, malha } from './materiais';
import { MOVIMENTOS } from './movimentos';
import { CENAS } from './obras-cenas';
import { SALTOS } from './obras-exos';
import { roteiroDaObra } from './obras';

export interface Roteiro { inicio?: (p: Palco) => void; passo: (p: Palco, dt: number) => void }
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const HOSTIL = new THREE.Color(0x8d6bd6);
const alvo = (p: Palco, i: number) => (p.feras[i] as Palco['feras'][number]).casa.clone().add(V(-0.1, 0.45, 0));
const tiroHostil = (p: Palco, i: number, para: THREE.Vector3, fim: () => void, d = 0.5) => p.tiro(alvo(p, i).add(V(-0.25, 0.1, 0)), para, { d, r: 0.055, cor: HOSTIL, fim });
const guardado: Roteiro = { passo: (p) => { if (p.cada(1.7, 0.7)) p.basico(Math.floor(p.t / 1.7) % 2); } };
const aliadoEm = (p: Palco, x: number, z: number, giro = Math.PI / 2) => { p.aliado.visible = true; p.aliado.position.set(x, 0, z); p.aliado.rotation.y = giro; p.posarAliado('Idle_Loop'); };
const cura = (p: Palco, em: THREE.Vector3) => { for (let i = 0; i < 12; i++) { const a = i * 0.52; p.soltar(em.clone().add(V(Math.cos(a) * 0.3, 0.1 + (i % 4) * 0.12, Math.sin(a) * 0.3)), V(0, 0.75, 0), 0.9, 0); } };

/** A fera leva o golpe e sai do chão. */
const pular = (p: Palco, i: number, alto = 0.4): void => { const f = p.feras[i]; if (!f) return; p.golpe(f, 24); p.tween(0.45, (k) => { f.alto = Math.sin(k * Math.PI) * alto; }); };
interface Combo { punho: readonly Quadro[]; tronco: readonly Quadro[]; bate: readonly number[] }
/** A sequência de socos do braço vestido: o punho manda, o tronco e o passo acompanham. */
function socos(p: Palco, x0: number, ciclo: number, q: Combo, bateu: (n: number) => void): void {
  const b = p.montado?.c.braco, c = p.t < 0.9 ? 0 : (p.t - 0.9) % ciclo;
  if (!b) return;
  const [x = 0, y = 0, z = 0] = chave(c, q.punho), [torce = 0, inclina = 0, passo = 0, fora = 0] = chave(c, q.tronco);
  b.punho.set(x, y, z); b.fora = fora; b.dedos = c > 0.2 && c < ciclo - 0.5 ? 1 : 0.8;
  p.torce = torce; p.inclina = inclina; p.art.position.x = x0 + passo;
  p.mira = b.cotovelo ?? null;
  q.bate.forEach((t, n) => { if (p.t > 0.9 && p.cada(ciclo, 0.9 + t)) bateu(n); });
}
const BAIXO = [-0.5, 0.3, 0.2] as const;
const SOCOS: Combo = {
  punho: [[0, BAIXO], [0.35, [-0.62, 0.95, -0.42], 'solta'], [0.5, [-0.62, 0.95, -0.42]], [0.6, [-0.06, 0.58, 1.02], 'bate'], [0.78, [-0.06, 0.58, 1.02]], [1.12, [-1.05, 0.72, 0.05]], [1.25, [-1.05, 0.72, 0.05]], [1.37, [0.16, 0.6, 0.98], 'bate'], [1.55, [0.2, 0.6, 0.95]], [2.05, [-0.3, 1.85, 0.02]], [2.25, [-0.3, 1.88, -0.05]], [2.36, [-0.14, 0.17, 0.98], 'bate'], [2.7, [-0.14, 0.17, 0.98]], [3.2, BAIXO], [3.4, BAIXO]],
  tronco: [[0, [0, 0, 0]], [0.35, [-0.75, -0.05, -0.05], 'solta'], [0.5, [-0.75, -0.05, -0.05]], [0.6, [0.65, 0.22, 0.12], 'bate'], [0.78, [0.65, 0.22, 0.12]], [1.12, [-0.7, 0.05, 0.1]], [1.25, [-0.7, 0.05, 0.1]], [1.37, [0.8, 0.15, 0.16], 'bate'], [1.55, [0.8, 0.15, 0.16]], [2.05, [-0.25, -0.3, 0.12]], [2.25, [-0.25, -0.34, 0.12]], [2.36, [0.3, 0.62, 0.2], 'bate'], [2.7, [0.3, 0.6, 0.2]], [3.2, [0, 0, 0]]],
  bate: [0.6, 1.37, 2.36],
};
const ESTACA: Combo = {
  punho: [[0, BAIXO], [0.6, [-0.6, 0.9, -0.42], 'solta'], [1.1, [-0.62, 0.9, -0.48]], [1.22, [-0.05, 0.56, 1.05], 'bate'], [1.75, [-0.05, 0.56, 1.02]], [2.4, BAIXO], [2.7, BAIXO]],
  tronco: [[0, [0, 0, 0, 0]], [0.6, [-0.7, -0.05, -0.05, 0], 'solta'], [1.1, [-0.8, -0.08, -0.08, 0]], [1.22, [0.7, 0.22, 0.1, 0], 'bate'], [1.27, [0.7, 0.22, 0.1, 0.24]], [1.5, [0.7, 0.2, 0.02, 0.24]], [1.9, [0.4, 0.1, 0, 0]], [2.4, [0, 0, 0, 0]]],
  bate: [1.22],
};

export const ROTEIROS: Record<string, Partial<Record<'guardado' | 'vestido' | 'plantado' | 'movimento' | 'obra', Roteiro>>> = {
  ...MOVIMENTOS,
  ...Object.fromEntries(Object.entries(CENAS).map(([id, c]) => [id, { obra: roteiroDaObra(id, c) }])),
  ...Object.fromEntries(Object.entries(SALTOS).map(([id, c]) => [id, { movimento: roteiroDaObra(id, c, { de: 2.1, runa: 'ob_canhao_braco', estado: 'movimento' }) }])),
  canhao: {
    vestido: { passo: (p) => { p.mira = alvo(p, 0).add(V(0, 0.15, 0)); if (p.cada(1.25, 0.9)) { p.acao = 1; const b = p.boca(); p.estouro(b, 8, 1.4, false); p.anel(b, 0.3, 0.25, false); p.tiro(b, alvo(p, 0), { d: 0.26, r: 0.1, fim: () => { p.golpe(p.feras[0]!, 24); p.anel(alvo(p, 0), 0.7, 0.35, false); } }); } } },
    plantado: { passo: (p) => { if (p.cada(1.05, 0.9)) { const i = Math.floor(p.t / 1.05) % 2; p.lugar(0.35, 0, Math.atan2(alvo(p, i).x - 0.35, alvo(p, i).z)); p.acao = 1; const b = p.boca(); p.estouro(b, 8, 1.2, false); p.tiro(b, alvo(p, i), { d: 0.22, r: 0.09, fim: () => p.golpe(p.feras[i]!, 18) }); } if (p.cada(3.4, 2)) p.basico(0); } },
  },
  barreira: {
    vestido: { passo: (p) => { if (p.cada(0.85, 0.8)) { const i = Math.floor(p.t / 0.85) % 2; const para = p.art.position.clone().add(V(0.62, 0.62, (i ? 1 : -1) * 0.12)); tiroHostil(p, i, para, () => { p.acao = 1; p.anel(para, 0.42, 0.35, false); p.estouro(para, 14, 1.7); }); } if (p.cada(3.4, 2.2)) p.basico(0); } },
    plantado: { inicio: (p) => { p.lugar(0.5, 0.1); aliadoEm(p, -0.9, -0.75); }, passo: (p) => { if (p.cada(0.6, 0.8)) { const i = Math.floor(p.t / 0.6) % 2, para = V(0.62, 0.6, i ? 0.7 : -0.55); tiroHostil(p, i, para, () => { p.acao = 1; p.anel(para, 0.5, 0.4, false); p.estouro(para, 12, 1.6); }); } if (p.cada(1.9, 1.5)) p.tiro(p.aliado.position.clone().add(V(0.3, 0.75, 0)), alvo(p, 0), { d: 0.4, r: 0.05, cor: new THREE.Color(0xffd79a), fim: () => p.golpe(p.feras[0]!) }); } },
  },
  bobina: {
    vestido: { passo: (p) => { if (p.cada(1.1, 0.8)) { const n = Math.floor((p.t - 0.8) / 1.1) % 3; if (n < 2) p.basico(0); else { p.acao = 1; const b = p.boca(); for (let i = 0; i < 3; i++) p.em(i * 0.07, () => { p.arco(b, alvo(p, 0)); p.arco(alvo(p, 0), alvo(p, 1)); }); p.golpe(p.feras[0]!, 18); p.golpe(p.feras[1]!, 12); p.anel(alvo(p, 0), 0.8, 0.5, false); } } } },
    plantado: { inicio: (p) => { p.lugar(1.5, 0); p.lugares([[2.7, -0.7], [3.1, 0.75]]); }, passo: (p) => { if (p.cada(0.9, 0.6)) { p.acao = 1; p.anel(V(1.5, 0.04, 0), 2.6, 1.5); } if (p.cada(1.8, 1.1)) { const i = Math.floor(p.t / 1.8) % 2; tiroHostil(p, i, p.peito(), () => p.estouro(p.peito(), 4, 0.8, false), 2.4); p.arco(V(1.5, 1.2, 0), alvo(p, i).add(V(0, 0.2, 0)), 0.35); } } },
  },
  fole: {
    vestido: { passo: (p) => { if (p.cada(1.6, 0.8)) p.basico(0, () => { p.acao = 1; cura(p, p.art.position); p.anel(p.art.position.clone().add(V(0, 0.04, 0)), 0.75, 0.8); }); } },
    plantado: { inicio: (p) => { p.lugar(-0.2, 0.1); aliadoEm(p, 0.95, 0.75); }, passo: (p) => { if (p.cada(1.2, 0.7)) { p.anel(V(-0.2, 0.04, 0.1), 2, 1.1); for (const a of [p.art.position, p.aliado.position]) { const para = a.clone().add(V(0, 0.7, 0)); p.tiro(p.boca(), para, { d: 0.6, r: 0.045, arco: 0.5, fim: () => cura(p, a) }); } } } },
  },
  braco: {
    vestido: {
      inicio: (p) => { p.art.position.set(0.35, 0, 0.1); p.lugares([[1.75, 0.02], [1.95, 1]]); },
      passo: (p) => socos(p, 0.35, 3.4, SOCOS, (n) => {
        const f = p.feras[0]!, chao = V(1.5, 0.04, 0.2);
        if (n < 2) { p.golpe(f, 26); p.anel(alvo(p, 0), 0.6, 0.3, false); p.tremer(0.35); f.casa.x += 0.06; } else { p.anel(chao, 1.7, 0.5); p.anel(chao, 1, 0.4); p.estouro(chao, 44, 4); p.tremer(1.1); p.clarear(chao, 0.8); pular(p, 0); pular(p, 1); }
      }),
    },
    plantado: {
      inicio: (p) => { p.lugar(0.7, 0); p.lugares([[1.95, -0.45], [1.45, 1.05]]); p.art.position.set(-1.5, 0, -0.3); },
      passo: (p) => {
        const b = p.montado?.c.braco, c = p.t % 1.7, i = Math.floor(p.t / 1.7) % 2, d = V(alvo(p, i).x - 0.7, 0, alvo(p, i).z), antes = V(alvo(p, 1 - i).x - 0.7, 0, alvo(p, 1 - i).z);
        if (!b) return;
        const g = Math.atan2(d.x, d.z), g0 = p.t < 1.7 ? g : Math.atan2(antes.x, antes.z);
        p.lugar(0.7, 0, g0 + (g - g0) * Math.min(1, c / 0.5));
        const [y = 0, z = 0, k = 0] = chave(c, [[0, [1.35, 0.35, 0.25]], [0.75, [1.62, -0.35, 1], 'solta'], [0.9, [1.62, -0.35, 1]], [1.02, [0.2, 1.16, 1], 'bate'], [1.22, [0.2, 1.16, 1]], [1.7, [1.35, 0.35, 0.25]]]);
        b.punho.set(0, y, z); b.dedos = k;
        if (p.cada(1.7, 1.02)) { const e = alvo(p, i).setY(0.05); p.anel(e, 1.2, 0.45); p.estouro(e, 34, 3.4); p.tremer(0.7); pular(p, i); }
      },
    },
  },
  serra: {
    vestido: { inicio: (p) => { p.art.position.set(0.4, 0, 0); p.lugares([[1.42, -0.25], [0.7, 1.08], [-0.55, -0.45]]); }, passo: (p) => { if (p.cada(0.35, 0.8)) { const i = Math.floor(p.t / 0.35) % 3, f = p.feras[i]!; f.susto = 0.7; const d = f.casa.clone().sub(p.art.position).setY(0).normalize(); p.estouro(p.art.position.clone().addScaledVector(d, 0.82).add(V(0, 0.52, 0)), 9, 2.2); } } },
    plantado: {
      inicio: (p) => { p.lugar(2.5, 0.1); p.art.position.set(-1.7, 0, 0.1); p.lugares([[0.6, -0.62], [1.4, 0.72]]); const l = malha(new THREE.CylinderGeometry(0.012, 0.012, 3.9, 6), fio); l.rotation.z = Math.PI / 2; l.position.set(0.5, 0.38, 0.1); p.objeto(l); p.posicaoDaSerra = () => { const s = p.peca('serra'); if (!s || p.id !== 'serra' || p.estado !== 'plantado') return; const k = 0.5 - 0.5 * Math.cos(p.t * 2.1); s.position.set(0, 0.46, -(0.5 + k * 3.1)); s.rotation.set(0, Math.PI / 2, 0); }; },
      passo: (p) => { const k = 0.5 - 0.5 * Math.cos(p.t * 2.1), x = 2.5 - (0.5 + k * 3.1); p.soltar(V(x, 0.05, 0.1), V((Math.random() - 0.5) * 2, 1.2, (Math.random() - 0.5)), 0.35, 5, new THREE.Color(0xffc070)); for (const f of p.feras) if (f.g.visible && Math.abs(f.casa.x - x) < 0.12 && f.susto < 0.3) p.golpe(f, 20); },
    },
  },
  lente: {
    vestido: { passo: (p) => { const f = p.feras[0]!; if (p.cada(0.5, 0.4)) { const c = f.casa.clone().add(V(0, 1.05, 0)); p.anel(c, 0.22, 0.5, false); } if (p.cada(1.4, 0.9)) { p.acao = 1; const b = p.art.localToWorld(V(-0.2, 0.88, 0.55)); p.tiro(p.nuc.g.position.clone(), b, { d: 0.12, r: 0.05, fim: () => { p.feixe(b, alvo(p, 0), 0.035, 0.4); p.golpe(p.feras[0]!, 20); } }); } } },
    plantado: { inicio: (p) => { p.lugar(0.4, 0.05); p.lugares([[3.1, -1.15], [3.4, 0.05], [3.1, 1.2]]); }, passo: (p) => { if (p.cada(1.3, 0.8)) { const l = V(0.4, 0.78, 0.05), pedra = () => { const m = malha(new THREE.DodecahedronGeometry(0.09, 0), M.escuro); p.objeto(m); return m; }; const m = pedra(), de = p.peito().add(V(0.25, 0.1, 0)); p.posar(''); p.tween(0.24, (k) => { m.position.copy(de).lerp(l, k); m.rotation.x += 0.4; p.soltar(m.position, V(), 0.25, 0); }, () => { p.tirar(m); p.acao = 1; p.anel(l, 0.6, 0.35, false); for (let i = 0; i < 3; i++) { const q = pedra(), para = alvo(p, i); q.scale.setScalar(0.75); p.tween(0.3, (k) => { q.position.copy(l).lerp(para, k); q.rotation.x += 0.5; for (let j = 0; j < 2; j++) p.soltar(q.position, V(), 0.3, 0); }, () => { p.tirar(q); p.golpe(p.feras[i]!, 16); }); } }); } } },
  },
  bastiao: {
    vestido: { passo: (p) => { p.mira = alvo(p, 0).add(V(0, 0.15, 0)); const c = p.t % 2.4; if (p.cada(0.8, 0.5) && c < 1.7) { const b = p.boca().add(V(0.05, (Math.random() - 0.5) * 0.3, 0)); tiroHostil(p, 1, b, () => { p.estouro(b, 12, 1.5); p.acao = 0.5; }, 0.4); } if (p.cada(2.4, 2)) { p.acao = 1; const b = p.boca(); p.estouro(b, 20, 2, false); p.tiro(b, alvo(p, 0), { d: 0.24, r: 0.15, fim: () => { p.golpe(p.feras[0]!, 40); p.golpe(p.feras[1]!, 8); p.anel(alvo(p, 0).setY(0.04), 1.4, 0.5); } }); } } },
    plantado: { inicio: (p) => { p.lugar(0.3, 0.05); }, passo: (p) => { const c = p.t % 2.8; if (p.cada(0.5, 0.6) && c < 1.9) { const i = Math.floor(p.t / 0.5) % 2, b = V(0.72, 0.5 + Math.random() * 0.5, 0.05 + (i ? 0.42 : -0.42)); tiroHostil(p, i, b, () => { p.estouro(b, 10, 1.5); p.arco(b, V(0.7, 0.66, 0.05), 0.25); p.acao = 0.4; }, 0.4); } if (p.cada(2.8, 2.2)) { p.acao = 1; const b = p.boca(); p.estouro(b, 24, 2.2, false); p.tiro(b, alvo(p, 0), { d: 0.26, r: 0.17, fim: () => { p.golpe(p.feras[0]!, 44); p.golpe(p.feras[1]!, 12); p.anel(alvo(p, 0).setY(0.04), 1.6, 0.5); } }); } } },
  },
  bate_estaca: {
    vestido: {
      inicio: (p) => { p.art.position.set(-0.15, 0, 0.1); p.lugares([[1.35, 0.02], [2.5, 0.12], [3.6, 0.02]]); },
      passo: (p) => socos(p, -0.15, 2.7, ESTACA, () => {
        const b = V(1.05, 0.55, 0.1); p.acao = 1; p.tremer(1.1); p.clarear(b, 1.1); p.estouro(b, 40, 3.6, false); p.feixe(b, V(4.6, 0.5, 0.1), 0.065, 0.4); for (let i = 0; i < 4; i++) p.em(i * 0.05, () => p.anel(V(1.3 + i * 0.85, 0.52, 0.1), 0.62 - i * 0.07, 0.35, false)); p.feras.forEach((f, i) => p.em(i * 0.06, () => { if (f.g.visible) { p.golpe(f, 26); pular(p, i, 0.25); } }));
      }),
    },
    plantado: {
      inicio: (p) => { p.lugar(0.6, 0, Math.PI / 2 + 0.35); p.lugares([[2.5, -0.65], [2.9, 0.85]]); p.art.position.set(-1.6, 0, 0.4); },
      passo: (p) => {
        const b = p.montado?.c.braco, c = p.t % 1.8, i = Math.floor(p.t / 1.8) % 2;
        if (!b) return;
        b.fora = chave(c, [[0, [1]], [0.9, [0]], [1.1, [0]], [1.17, [1], 'bate'], [1.8, [1]]])[0] as number;
        if (p.cada(1.8, 1.17)) { const e = V(0.6, 0.05, 0), para = alvo(p, i).setY(0.1); p.acao = 1; p.anel(e, 1.3, 0.45); p.estouro(e.clone().setY(0.15), 40, 3.4); p.tremer(0.9); p.clarear(e, 0.9); p.tiro(e.clone().setY(0.1), para, { d: 0.34, r: 0.09, durante: (_, q) => { if (Math.random() < 0.6) p.estouro(q, 5, 2.4); }, fim: () => { p.anel(para, 0.9, 0.4); pular(p, i); } }); }
      },
    },
  },
  domo: Object.fromEntries((['vestido', 'plantado'] as const).map((modo) => [modo, {
    inicio: (p: Palco) => { if (modo === 'plantado') { p.lugar(0.2, 0); p.art.position.set(-0.45, 0, 0.5); aliadoEm(p, -0.3, -0.6); } else p.lugares([[2.6, -0.6], [3, 0.8]]); },
    passo: (p: Palco) => { if (p.cada(0.55, 0.7)) { const i = Math.floor(p.t / 0.55) % 2, R = modo === 'plantado' ? 1.3 : 0.78, c = modo === 'plantado' ? V(0.2, 0.05, 0) : p.art.position.clone().add(V(0, 0.38, 0)); const a = (i ? 0.5 : -0.45) + (Math.random() - 0.5) * 0.5, e = 0.32 + Math.random() * 0.3; const b = c.clone().add(V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)).multiplyScalar(R)); tiroHostil(p, i, b, () => { p.acao = 0.8; p.anel(b, 0.3, 0.5, false); const m = malha(new THREE.OctahedronGeometry(0.06, 0), M.escuro); m.position.copy(b); p.objeto(m); p.tween(0.55, (k) => { m.rotation.y = k * 6; m.position.y = b.y + Math.sin(k * 20) * 0.01; }, () => p.tween(0.3, (k) => { m.position.y = b.y + (0.05 - b.y) * k * k; m.position.x = b.x + k * 0.12; }, () => p.em(1.6, () => p.tirar(m)))); }, 0.42); } if (p.cada(2.8, 1.8)) p.basico(0); },
  } satisfies Roteiro])),
  caleidoscopio: {
    vestido: { inicio: (p) => { p.art.position.set(0.4, 0, 0); p.lugares([[1.5, -0.3], [0.7, 1.15], [-0.65, -0.5]]); }, passo: (p) => { if (p.cada(0.22, 0.7)) { const i = Math.floor(p.t / 0.22) % 3, f = p.feras[i]!; f.susto = 0.7; const d = f.casa.clone().sub(p.art.position).setY(0).normalize(); p.estouro(p.art.position.clone().addScaledVector(d, 0.85).add(V(0, 0.35 + Math.random() * 0.4, 0)), 8, 2.2); } } },
    plantado: { inicio: (p) => { p.lugar(1.5, 0); p.lugares([[2.6, -0.45], [1.75, 1.1], [0.55, -0.7]]); }, passo: (p) => { if (p.cada(0.22, 0.7)) { const i = Math.floor(p.t / 0.22) % 3, f = p.feras[i]!; f.susto = 0.7; const d = f.casa.clone().sub(V(1.5, 0, 0)).normalize(); p.estouro(V(1.5, 0.45 + Math.random() * 0.4, 0).addScaledVector(d, 0.8), 8, 2.2); } } },
  },
};
for (const r of Object.values(ROTEIROS)) r.guardado = guardado;
void corDaRuna;
