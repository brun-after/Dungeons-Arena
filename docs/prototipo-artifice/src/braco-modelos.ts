// O Braço de Colosso e o Bate-Estaca como equipamentos: vestidos, saem do ombro dele; plantados, ficam cravados no chão.
import * as THREE from 'three';
import { dispor, fazerBraco, fundir, type Braco } from './braco';
import { coracao, Montagem, type Construto, type Controle, type Modo } from './construtos';
import { aro, caixa, cil, engrenagem, garra, luz, M, segunda, tubo } from './materiais';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
/** O que o Artífice carrega nas costas para aguentar o peso. */
function arreio(): THREE.Object3D[] {
  const e = engrenagem(0.1, 14, 0.03, M.latao, 0.5), c = cil(0.05, 0.05, 0.16, M.cobre, 14), l = aro(0.05, 0.009, luz);
  e.position.set(0.02, 0.02, -0.055); l.position.set(0.02, 0.02, -0.078); c.position.set(0.1, -0.04, -0.02);
  return [caixa(0.24, 0.2, 0.06, M.escuro), caixa(0.26, 0.03, 0.07, M.latao, 0, 0.09, 0), e, l, c];
}
function vestido(m: Montagem, b: Braco): Construto {
  for (const p of [b.ombro, b.alto, b.cotovelo, b.ante, b.mao]) m.peca(0, 0, 0, p);
  const [ombro, alto, cotovelo, ante, mao] = m.pecas as [THREE.Object3D, THREE.Object3D, THREE.Object3D, THREE.Object3D, THREE.Object3D], costas = m.peca(0, 0.8, -0.2, fundir(m.solto(...arreio())));
  const c: Controle = { punho: V(-0.5, 0.3, 0.2), dedos: 0.85, polo: V(-1, 0.1, -0.7), fora: 0 };
  let osso: THREE.Object3D | undefined, tronco: THREE.Object3D | undefined;
  const a = V(), q = V();
  const f = m.fim('corpo', V(-0.3, 0.7, 0.6), (t) => {
    if (osso) m.raiz.worldToLocal(osso.getWorldPosition(a)); else a.set(-0.17, 0.9, 0);
    a.x -= 0.09; a.y += 0.015;
    b.dedos(c.dedos);
    const d = dispor({ ombro, alto, cotovelo, ante, mao }, b, a, q.copy(c.punho).add(V(0, Math.sin(t * 1.8) * 0.012, 0)), c.polo, 1, c.fora);
    c.cotovelo = m.raiz.localToWorld(d.meio.clone());
    if (tronco) m.raiz.worldToLocal(tronco.getWorldPosition(costas.position)).add(V(0, 0.03, -0.17));
  });
  f.braco = c;
  f.prender = (ossos) => { osso = ossos.get('upperarm_r'); tronco = ossos.get('spine_03'); };
  return f;
}
export function bracoDeColosso(modo: Modo): Construto {
  const m = new Montagem();
  if (modo === 'vestido') return vestido(m, fazerBraco(0.68));
  const b = fazerBraco(1.02);
  const nuc = coracao(0.11), base = m.peca(0, 0.12, 0, cil(0.3, 0.22, 0.16, M.escuro), engrenagem(0.34, 20, 0.06, M.fosco, 0.7).rotateX(Math.PI / 2), nuc.g);
  nuc.g.position.y = 0.2;
  for (const p of [b.alto, b.cotovelo, b.ante, b.mao]) m.peca(0, 0, 0, p);
  const [, alto, cotovelo, ante, mao] = m.pecas as [THREE.Object3D, THREE.Object3D, THREE.Object3D, THREE.Object3D, THREE.Object3D];
  for (let i = 0; i < 4; i++) { const g = garra(0.46, 0.2, M.escuro, 0.055); g.rotation.y = (i * TAU) / 4 + TAU / 8; g.position.y = -0.12; base.add(g); }
  const c: Controle = { punho: V(0, 1.45, 0.3), dedos: 0.3, polo: V(-0.35, 0.5, -1), fora: 0 }, sobra = new THREE.Group();
  const f = m.fim('chao', V(0, 1.3, 0.3), (t) => { nuc.girar(t); b.dedos(c.dedos); dispor({ ombro: sobra, alto, cotovelo, ante, mao }, b, V(0, 0.32, 0), c.punho.clone().add(V(Math.sin(t * 1.3) * 0.04, Math.sin(t * 1.9) * 0.03, 0)), c.polo); });
  f.braco = c;
  return f;
}
/** Canhão + Braço: o cano dentro do antebraço dispara o próprio punho. */
export function bateEstaca(modo: Modo): Construto {
  const m = new Montagem();
  if (modo === 'vestido') {
    const b = fazerBraco(0.74, -1, true);
    // o cano guarda a luz do Canhão; o resto é do Braço
    segunda(b.ombro, b.alto, b.cotovelo, b.mao);
    return vestido(m, b);
  }
  const b = fazerBraco(1.25, -1, true), Y = 1.18;
  segunda(b.mao);
  const mao = m.peca(0, 0.7, 0, b.mao), cano = m.peca(0, Y + 0.72, 0, b.ante);
  cano.rotation.x = Math.PI / 2;
  const culatra = m.peca(0, Y + 0.84, 0, tubo([[0.05, -0.12], [0.2, -0.1], [0.24, 0.05], [0.16, 0.16]], M.escuro).rotateX(-Math.PI / 2), engrenagem(0.3, 18, 0.06, M.latao, 0.6).rotateX(Math.PI / 2));
  const nuc = coracao(0.13);
  m.peca(0, Y + 1.06, 0, nuc.g);
  // o tripé
  for (let i = 0; i < 3; i++) {
    const g = m.peca(0, 0, 0), h = caixa(0.09, 1.5, 0.12, M.chapa), l = caixa(0.02, 1.1, 0.13, luz), p = cil(0.05, 0.05, 0.7, M.cobre, 12);
    for (const [o, r, y] of [[h, 0.52, 0.72], [l, 0.52, 0.72], [p, 0.4, 0.62]] as const) { o.position.set(0, y, r); o.rotation.x = -0.32; g.add(o); }
    g.add(caixa(0.3, 0.08, 0.3, M.escuro, 0, 0.04, 0.78), caixa(0.32, 0.03, 0.32, M.fosco, 0, 0.08, 0.78));
    g.rotation.y = (i * TAU) / 3 + Math.PI;
    if (i) segunda(g);
  }
  b.dedos(1);
  const c: Controle = { punho: V(0, 1, 0), dedos: 1, polo: V(0, 0, 1), fora: 0 };
  const f = m.fim('chao', V(0, 0.2, 0), (t, a) => { nuc.girar(t * (1 + a * 4)); (culatra.children[1] as THREE.Object3D).rotation.z = t * 0.8; mao.position.set(0, 0.42 + (1 - c.fora) * 0.62, 0); mao.rotation.x = Math.PI / 2; cano.position.y = Y + 0.72 + a * 0.06; });
  f.braco = c;
  return f;
}
