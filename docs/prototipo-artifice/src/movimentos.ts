// Os três movimentos sugeridos, em cena: o deslize que veste, a roda de viagem e o remanejo dos construtos plantados.
import * as THREE from 'three';
import type { Montado } from './cena';
import type { Roteiro } from './roteiros';
import { aro, cil, corDaRuna, engrenagem, fio, luz, M, malha } from './materiais';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const suave = (k: number) => { const q = Math.min(1, Math.max(0, k)); return q * q * (3 - 2 * q); };
const HOSTIL = new THREE.Color(0x8d6bd6);
const bocaDe = (m: Montado) => m.c.raiz.localToWorld(m.c.boca.clone());
let peca: Montado | null = null, outra: Montado | null = null, movel: THREE.Object3D | null = null, sentido = 1;

function prancha(): THREE.Group {
  const g = new THREE.Group(), e = engrenagem(0.36, 18, 0.05, M.latao, 0.72), l = aro(0.29, 0.012, luz), d = cil(0.25, 0.27, 0.03, M.escuro);
  e.rotation.x = l.rotation.x = Math.PI / 2;
  l.position.y = 0.03;
  g.add(e, l, d);
  return g;
}
/** Duas engrenagens finas, unidas por travessas: ele vai sentado dentro. */
function roda(): THREE.Group {
  const g = new THREE.Group(), gira = new THREE.Group(), R = 0.74;
  for (const z of [0.2, -0.2]) {
    const e = engrenagem(R, 30, 0.045, M.latao, 0.76), a = aro(R * 0.76, 0.018, M.aco), l = aro(R * 0.8, 0.012, luz);
    e.position.z = a.position.z = z;
    l.position.z = z * 1.16;
    gira.add(e, a, l);
  }
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, c = cil(0.02, 0.02, 0.4, i % 2 ? M.escuro : M.cobre, 8); c.rotation.x = Math.PI / 2; c.position.set(Math.cos(a) * R * 0.84, Math.sin(a) * R * 0.84, 0); gira.add(c); }
  gira.position.y = R;
  g.add(gira);
  g.userData.gira = gira;
  return g;
}

export const MOVIMENTOS: Record<string, { movimento: Roteiro }> = {
  mov_deslize: { movimento: {
    inicio: (p) => { p.art.position.set(-2.5, 0, 0); p.lugares([[3, -0.45], [3.5, 0.7]]); peca = p.por('canhao', 'plantado', 0, 0, Math.PI / 2, true); movel = p.objeto(prancha()); movel.visible = false; },
    passo: (p) => {
      const c = p.t % 4.6, pr = movel as THREE.Object3D;
      if (p.cada(4.6, 4.6)) { p.limpar(); p.mira = null; p.art.position.set(-2.5, 0, 0); peca = p.por('canhao', 'plantado', 0, 0); }
      const k = (c - 1) / 0.55, x = -2.5 + 4 * suave(k);
      pr.visible = c > 0.75 && c < 1.85;
      p.art.position.x = c < 1 ? -2.5 : x;
      p.art.position.y = pr.visible ? 0.1 : 0;
      pr.position.set(p.art.position.x, 0.06, 0);
      pr.rotation.y = p.t * 9;
      pr.scale.setScalar(Math.min(1, (c - 0.75) * 6, (1.85 - c) * 6) || 0.001);
      p.nucleoEm = pr.visible ? p.art.position.clone().setY(0.04) : null;
      if (k > 0 && k < 1) for (let i = 0; i < 3; i++) p.soltar(p.art.position.clone().add(V(-0.3, -0.04, (Math.random() - 0.5) * 0.5)), V(-1.2, 0.25, 0), 0.5, 0);
      if (peca && peca.c.onde === 'chao' && c > 1 && x > -0.25) { p.recolher(peca); peca = p.por('canhao', 'vestido'); p.anel(V(0, 0.04, 0), 1.2, 0.5); p.estouro(V(0, 0.6, 0), 26, 2.4); }
      if (c > 1.9) p.mira = (p.feras[0]!).casa.clone().add(V(-0.1, 0.6, 0));
      if (p.cada(4.6, 2.5) || p.cada(4.6, 3.4)) { p.acao = 1; const b = bocaDe(peca as Montado); p.estouro(b, 8, 1.4, false); p.tiro(b, p.feras[0]!.casa.clone().add(V(-0.1, 0.45, 0)), { d: 0.2, r: 0.1, fim: () => p.golpe(p.feras[0]!, 22) }); }
    },
  } },
  mov_roda: { movimento: {
    inicio: (p) => { sentido = 1; p.lugares([]); p.art.position.set(-5, 0, 0); peca = p.por('canhao', 'plantado', -4.1, 0.9, Math.PI / 2, true); outra = p.por('bobina', 'plantado', -4.2, -1.1, 0, true); movel = p.objeto(roda()); movel.visible = false; },
    passo: (p, dt) => {
      const P = 6.8, c = p.t % P, r = movel as THREE.Group, gira = r.userData.gira as THREE.Group;
      if (p.cada(P, P)) { sentido *= -1; p.art.rotation.y = (sentido * Math.PI) / 2; }
      if (p.cada(P, 0.7)) for (const m of [peca, outra]) if (m) {
        const de = m.c.raiz.position.clone();
        p.tween(0.45, (k) => { m.c.raiz.position.copy(de).lerp(p.art.position.clone().setY(0.5), k * k); m.c.raiz.position.y += Math.sin(k * Math.PI) * 0.5; m.c.raiz.scale.setScalar(1 - 0.75 * k); }, () => { p.recolher(m); p.estouro(p.art.position.clone().setY(0.6), 12, 1.6); });
      }
      const aberto = c > 1.1 && c < 4.9, e = Math.min(1, (c - 1.1) * 3.4, (4.9 - c) * 3.4), antes = p.art.position.x;
      r.visible = aberto;
      p.posar(aberto ? 'Driving_Loop' : 'Idle_Loop', 0.15);
      if (c > 1.4 && c < 4.6) p.art.position.x = sentido * (-5 + 10 * suave((c - 1.4) / 3.2) * 0.35 + 10 * ((c - 1.4) / 3.2) * 0.65);
      p.art.position.y = aberto ? 0.3 * Math.max(0, e) : 0;
      if (aberto) {
        r.position.set(p.art.position.x, 0.02, 0);
        r.scale.setScalar(Math.max(0.01, e));
        gira.rotation.z -= (p.art.position.x - antes) / 0.74;
        p.nucleoEm = p.art.position.clone().setY(0.26);
        if (c > 1.4 && c < 4.6) for (let i = 0; i < 2; i++) p.soltar(V(p.art.position.x - sentido * 0.2, 0.05, i ? 0.2 : -0.2), V(-sentido * 1.4, 0.3 + Math.random() * 0.5, 0), 0.6, 2);
      } else p.nucleoEm = null;
      if (p.cada(P, 5.2)) { const x = p.art.position.x; peca = p.por('canhao', 'plantado', x - sentido * 0.9, 0.9, (-sentido * Math.PI) / 2); outra = p.por('bobina', 'plantado', x - sentido * 0.8, -1.1, 0); p.anel(V(x, 0.04, 0), 1.6, 0.6); }
      void dt;
    },
  } },
  mov_remanejar: { movimento: {
    inicio: (p) => { p.art.position.set(-2, 0, 0.1); p.lugares([[3, -0.5], [3.4, 0.75]]); peca = p.por('barreira', 'plantado', -0.7, -1.7, Math.PI / 2, true); outra = p.por('bobina', 'plantado', -0.3, 1.5, 0, true); },
    passo: (p) => {
      const P = 6, c = p.t % P, fim = V(1.1, 0, 0);
      if (p.cada(P, P)) { p.limpar(); peca = p.por('barreira', 'plantado', -0.7, -1.7); outra = p.por('bobina', 'plantado', -0.3, 1.5, 0); }
      if (p.cada(P, 1.1)) {
        p.posar('Idle_Loop', 0.05); p.posar('Spell_Simple_Shoot', 0.08, 1.2);
        p.anel(fim.clone().setY(0.04), 1.4, 0.7);
        [peca, outra].forEach((m, i) => { if (!m) return; const de = m.c.raiz.position.clone(); p.tween(0.75, (k) => { m.c.raiz.position.copy(de).lerp(fim, suave(k)); m.c.raiz.position.y = Math.sin(k * Math.PI) * 1.1; m.c.raiz.rotation.y += 0.05; m.c.raiz.scale.setScalar(1 - 0.35 * Math.sin((k * Math.PI) / 2)); p.soltar(m.c.raiz.position.clone().add(V(0, 0.4, 0)), V(0, -0.4, 0), 0.5, 0); }, () => { p.recolher(m); if (i) { outra = null; peca = p.por('domo', 'plantado', fim.x, fim.z); p.estouro(fim.clone().setY(0.7), 30, 2.6); } }); });
      }
      if (p.cada(P, 2.4)) p.posar('Idle_Loop');
      if (c > 2.7 && p.cada(0.5, 0.1)) { const i = Math.floor(p.t / 0.5) % 2, a = (i ? 0.45 : -0.4) + (Math.random() - 0.5) * 0.4, e = 0.4 + Math.random() * 0.25, b = fim.clone().add(V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)).multiplyScalar(1.3)); p.tiro(p.feras[i]!.casa.clone().add(V(-0.3, 0.55, 0)), b, { d: 0.4, r: 0.055, cor: HOSTIL, fim: () => { p.acao = 0.8; p.anel(b, 0.3, 0.5, false); const m = malha(new THREE.OctahedronGeometry(0.06, 0), M.escuro); m.position.copy(b); p.objeto(m); p.tween(0.8, (k) => { m.position.y = b.y * (1 - k * k) + 0.05; }, () => p.em(1.2, () => p.tirar(m))); } }); }
    },
  } },
};
void corDaRuna; void fio;
