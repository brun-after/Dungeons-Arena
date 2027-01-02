// Os modelos em tempo real (marco 37 e seguintes): cada classe, fera, chefe e skin com o GLB (ou a geometria), a
// altura, os clipes e a veste. Saiu de palco-vivo.ts em 09/12/2026 (D-220), com o pedido do quadro, para o elenco
// (elenco-vivo.ts) servir ao atlas do palco vivo e à cena 3D do protótipo. Ali, as criaturas de Filo também entram
// pela chave `filo:<modelo>` (só a cena 3D pede).

import { LIBREAS, trajeDaGuarda } from './guardas';
import { vesteCargueiro } from './cargueiro';
import { alvorada, ambulante, banqueiro, mensageiro } from './trajes-npcs';
import { ALTURA_MAGO } from '../altura-golem';
import * as THREE from 'three';
import { assar, CLIPES_DA_FERA, loboDruida, ursoDruida, type Fera } from './feras-vivas';
import { cervoDruida, falcaoDruida, revoadaDruida, sapoDruida, tatuDruida } from './druida/animais';
import type { Postura } from './druida/ossos';
import type { EstiloDeManejo } from './manejo/manejo';
import { comCartola, SUFIXO_MAGICO } from './druida/cartola';
import { orangoFera, orangoQuimera } from './druida/orango/fera';
import { desfazerEmFumaca } from './druida/orango/fumaca';
import { SUFIXO_ORANGO } from './druida/orango/skin';
import { ANIMAIS, type Animal } from '../../combat/druida/dados';
import { chaveDaQuimera, COMBINACOES, porteDaQuimera, posturaDaQuimera, vesteDaQuimera } from './druida/quimera';
import type { AparenciaEquipada } from '../../entities/entidade';
import type { EstadoPersonagem } from '../quadros-personagem';
import type { PecaDeArmadura } from '../equipamento-3d';
import type { Veste } from './sombrio-base';
import type { Realce } from './vestes-vivas';
import { CHEFES, CHEFES_DE_GEOMETRIA, COMUNS_VIVOS } from './chefes-vivos';
import { COMUNS_DO_SINO, PROCS_FILO } from './filo';
import { SKINS_VIVAS } from './skins-vivas';
import { skinPorId } from '../../entities/skins';
import { montarRetorta } from './retorta-viva';
import { oficina } from './traje-engrenagem';

export const URLS_DOS_MODELOS = import.meta.glob<string>('../../assets/modelos/*.glb', { query: '?url', import: 'default' });

/**
 * Cada modelo em tempo real: o GLB, a altura (células), a largura, as animações de cada estado (clipes da UAL) e,
 * nos chefes, a veste fixa e a arma deles.
 */
export interface Classe {
  glb: string;
  altura: number;
  largura: number;
  clipes: Record<'parado' | 'andar' | 'golpe' | 'conjurar' | 'morte', string>;
  /** 24/12/2026 (D-241): a veste pesada (o Ceifador, o Servo) sai em etapas, com um quadro entre elas. */
  veste: Veste | null;
  arma: { modelo: string; grau: number } | null;
  tingir?: Readonly<Record<string, number>> | undefined;
  /** 06/11/2026: o corpo acima do chão (anda no ar) e o ciclo do andar mais longo (cada passo cobre `passada` vezes o chão). */
  elevacao?: number | undefined;
  passada?: number | undefined;
  /** 22/11/2026: voa em vez de andar (skins-vivas.ts `voo`). */
  voo?: boolean | undefined;
  /** Marco 40 (13/11/2026, D-165): as feras de geometria (o lobo e o urso do Aventureiro), sem GLB: o corpo e os clipes assados. */
  proc?: (() => { grupo: THREE.Object3D; animacoes: THREE.AnimationClip[] }) | undefined;
  /** Marco 61 (D-223): a postura das quimeras do Druida, aplicada nos clipes do rig (druida/ossos.ts). */
  postura?: Postura | undefined;
  /** 26/12/2026 (D-248): o clipe de conjurar é um ciclo; a pose parada passa a ele no começo do preparo.
   *  `aoPosar`: o que a tela muda no ator depois da pose do quadro (o corvo do Orango, que vira fumaça ao se mover). */
  conjuraEmCiclo?: boolean | undefined;
  /** 26/12/2026 (D-252): como a skin usa a arma dela conforme a arma equipada (manejo/). */
  manejo?: EstiloDeManejo | undefined;
  /** A escala fixa do modelo (o Orango); sem ela, sai da altura da classe sobre a medida do modelo. */
  escala?: number | undefined;
  aoPosar?: ((raiz: THREE.Object3D, p: PedidoVivo, agoraMs: number | null) => void) | undefined;
}
export const HUMANO: Classe['clipes'] = { parado: 'Idle_Loop', andar: 'Walk_Loop', golpe: 'Sword_Attack', conjurar: 'Spell_Simple_Shoot', morte: 'Death01' };
const MAGIA: Classe['clipes'] = { ...HUMANO, golpe: 'Spell_Simple_Shoot' };
/** Marco 40 (D-165): o lobo e o urso do Aventureiro, de geometria (feras-vivas.ts), com os clipes assados. Marco 45 (D-182):
 * e os chefes de geometria de Filo. */
const CLIPES_FERA: Classe['clipes'] = { parado: CLIPES_DA_FERA.parado, andar: CLIPES_DA_FERA.andar, golpe: CLIPES_DA_FERA.golpe, conjurar: CLIPES_DA_FERA.conjurar, morte: CLIPES_DA_FERA.morte };
const deFera = (altura: number, criar: () => Fera): Classe => ({
  glb: '', altura, largura: 1, veste: null, arma: null, clipes: CLIPES_FERA, proc: () => { const fera = criar(); return { grupo: fera.grupo, animacoes: assar(fera) }; },
});
/**
 * Marco 61 (12/12/2026, D-223): as formas do Druida. O animal puro é de geometria (`forma:<animal>`), sem equipamento;
 * a quimera e o gigante usam o rig do Druida com a postura, a cabeça e a peça doada (`quimera:<corpo>:<doador>`).
 */
const FORMAS_ANIMAIS: Readonly<Record<string, [number, () => Fera]>> = {
  lobo: [0.95, loboDruida], urso: [1.2, ursoDruida], falcao: [1.1, falcaoDruida], sapo: [0.85, sapoDruida], tatu: [0.8, tatuDruida], revoada: [1.1, revoadaDruida], cervo: [1.35, cervoDruida],
};
const FERAS: Record<string, Classe> = Object.fromEntries(Object.entries(FORMAS_ANIMAIS).flatMap(([a, [altura, criar]]) => [
  [`forma:${a}`, deFera(altura, criar)],
  // O nome do atlas de reserva (`forma_<animal>`), para quem usa o animal como modelo (o Javali espiritual, o urso).
  [`forma_${a}`, deFera(altura, criar)],
  // A skin Mágico: o mesmo animal de cartola.
  [`forma:${a}${SUFIXO_MAGICO}`, deFera(altura, () => { const f = criar(); comCartola(f.grupo); return f; })],
]));
/**
 * 26/12/2026 (D-248): as formas da skin Orango: o orangotango que luta com a aura do bicho, com as animações dele. O
 * corpo é um só, então a escala é fixa por forma (o halo, as asas e a galhada não o encolhem); a altura é a do rótulo.
 */
const PORTE_DO_ORANGO: Readonly<Record<Animal, readonly [altura: number, escala: number]>> = { lobo: [1.05, 1.02], urso: [1.2, 1.16], falcao: [1.5, 1], sapo: [0.95, 1.05], tatu: [0.95, 1.02], revoada: [1.1, 1], cervo: [1.3, 1.08] };
for (const a of ANIMAIS) {
  const [altura, escala] = PORTE_DO_ORANGO[a];
  FERAS[`forma:${a}${SUFIXO_ORANGO}`] = { ...deFera(altura, () => orangoFera(a)), escala, conjuraEmCiclo: true };
}
// A quimera e a Forma Primordial dele: em pé, com a aura dos dois. O Homem-corvo vira fumaça ao se mover.
for (const { corpo, doador } of COMBINACOES) {
  const escala = PORTE_DO_ORANGO[corpo][1];
  FERAS[chaveDaQuimera(corpo, doador) + SUFIXO_ORANGO] = { ...deFera(1.22 * escala, () => orangoQuimera(corpo, doador)), escala, conjuraEmCiclo: true, aoPosar: corpo === 'revoada' ? desfazerEmFumaca : undefined };
}
/** As alturas e os clipes como nas receitas do atlas (tools/sprites/receitas.ts). */
const classe = (glb: string, altura: number, clipes: Classe['clipes']): Classe => ({ glb, altura, largura: 1, clipes, veste: null, arma: null });
export const CLASSES: Record<string, Classe> = {
  ...Object.fromEntries((Object.keys(LIBREAS) as (keyof typeof LIBREAS)[]).map(regiao => [
    'npc:guarda:' + regiao, { ...classe('aventureiro', 1.2, HUMANO),
      arma: { modelo: 'lanca', grau: 2 }, veste: ossos => trajeDaGuarda(ossos, regiao) } satisfies Classe,
  ])),
  'npc:ambulante': { ...classe('aventureiro', 1.1, HUMANO), veste: ambulante, tingir: { Peasant: 0x55bdb4 } },
  'npc:mensageiro': { ...classe('aventureiro', 1.1, HUMANO), veste: mensageiro, tingir: { Peasant: 0x55bdb4 } },
  'npc:banqueiro': { ...classe('alquimista', 1.13, HUMANO), veste: banqueiro, tingir: { Peasant: 0x6686bd } },
  'npc:alvorada': { ...classe('mago', 1.18, HUMANO), veste: alvorada, tingir: { Peasant: 0xffeac3, Hair: 0xfff3bc } },
  guerreiro: classe('guerreiro', 1.14, { ...HUMANO, parado: 'Sword_Idle' }),
  mago: classe('mago', ALTURA_MAGO, MAGIA),
  arqueiro: classe('arqueiro', 1.08, MAGIA),
  necromante: classe('necromante', 1.14, MAGIA),
  aventureiro: classe('aventureiro', 1.12, HUMANO),
  alquimista: { ...classe('alquimista', 1.12, { ...HUMANO, golpe: 'OverhandThrow' }), veste: montarRetorta },
  // Marco 63 (23/12/2026, D-239): o Artífice, o mesmo corpo humano com o avental de oficina e as lentes na testa.
  tecnoartifice: { ...classe('alquimista', 1.12, MAGIA), veste: oficina, tingir: { Peasant: 0x8a6a78, Hair: 0x6a3a2a } },
  cargueiro: { ...classe('mago', .88, HUMANO), largura: 1.14, veste: vesteCargueiro,
    tingir: { Superhero: 0x94bb50, Regular: 0x94bb50, Peasant: 0x743621 } },
  ...FERAS,
  ...Object.fromEntries(COMBINACOES.flatMap(({ corpo, doador }) => [false, true].map((magico) => [chaveDaQuimera(corpo, doador) + (magico ? SUFIXO_MAGICO : ''), {
    glb: 'aventureiro', ...porteDaQuimera(corpo), clipes: HUMANO, arma: null, postura: posturaDaQuimera(corpo, doador),
    veste: (ossos: Parameters<NonNullable<Classe['veste']>>[0]) => vesteDaQuimera(ossos, corpo, doador, magico),
  } satisfies Classe]))),
  // Marco 45 (16/11/2026, D-182): os chefes de geometria de Filo (os dragões e a Mãe-Colmeia).
  ...Object.fromEntries(Object.entries(CHEFES_DE_GEOMETRIA).flatMap(([preset, modelo]) => { const c = PROCS_FILO[modelo]; return c ? [[`chefe:${preset}`, { ...deFera(c.altura, c.criar), conjuraEmCiclo: c.conjuraEmCiclo }]] : []; })),
  // Os chefes humanoides (chefes-vivos.ts), pela chave `chefe:<preset>`; os comuns de corpo de gente, pelo modelo (D-245).
  ...Object.fromEntries([...Object.entries(CHEFES).map(([preset, c]) => [`chefe:${preset}`, c] as const), ...Object.entries(COMUNS_VIVOS)].map(([chave, c]) => [chave, {
    glb: c.glb, altura: c.altura, largura: c.largura ?? 1, clipes: { ...HUMANO, parado: c.parado, golpe: c.golpe }, veste: c.veste, arma: c.arma, tingir: c.tingir,
  } satisfies Classe])),
};
// As skins (skins-vivas.ts). 22/11/2026: quem voa (`voo`) fica com as pernas paradas no andar, no ritmo da pose parada.
// 09/12/2026 (D-220): as criaturas de Filo pela chave `filo:<modelo>` (a cena 3D do protótipo; o jogo não pede).
// 25/12/2026 (D-245): as comuns de O Último Sino, pela chave do modelo (o jogo pede, em 3D ao vivo).
for (const id of COMUNS_DO_SINO) { const c = PROCS_FILO[id]; if (c) CLASSES[id] = deFera(c.altura, c.criar); }
for (const [modelo, c] of Object.entries(PROCS_FILO)) CLASSES[`filo:${modelo}`] ??= deFera(c.altura, c.criar);
for (const [id, k] of Object.entries(SKINS_VIVAS)) {
  const base = CLASSES[k.classe];
  const clipes = id === 'necromante-vazio'
    ? { ...HUMANO, parado: 'Zombie_Idle_Loop', andar: 'Zombie_Walk_Fwd_Loop', golpe: 'Zombie_Scratch' }
    : base && k.voo ? { ...base.clipes, andar: base.clipes.parado } : base?.clipes;
  if (base && clipes) CLASSES[`skin:${id}`] = { ...base, glb: k.glb ?? base.glb, clipes, altura: k.altura, largura: k.largura ?? base.largura, elevacao: k.elevacao, passada: k.voo ? 880 / 760 : k.passada, voo: k.voo, veste: k.veste, postura: k.postura, arma: k.arma, manejo: k.manejo };
}
/** A chave do palco da skin (só se existir o modelo e a skin for da classe), ou null. */
export function chaveDaSkin(skin: string | null | undefined, classe: string): string | null {
  // Só no servidor de desenvolvimento: `&skin=<id>` veste a skin no jogador da classe dela, para revisar o visual.
  skin ||= import.meta.env.DEV && typeof location !== 'undefined' ? new URLSearchParams(location.search).get('skin') : null;
  if (!skin) return null;
  const k = Object.hasOwn(SKINS_VIVAS, skin) ? SKINS_VIVAS[skin] : undefined;
  return k?.classe === classe && skinPorId(skin)?.classe === classe ? `skin:${skin}` : null;
}
/** A chave do modelo em tempo real do chefe (o preset), se houver. */
export const chaveDoChefe = (preset: string): string | null => (Object.hasOwn(CHEFES, preset) || Object.hasOwn(CHEFES_DE_GEOMETRIA, preset) ? `chefe:${preset}` : null);
export const OSSOS_DAS_PERNAS = /^(root|pelvis|thigh|calf|foot|ball)/i;

export interface PedidoVivo {
  movimentoGuia?: { x: number; y: number } | undefined;
  guia?: import('./conjuracao-guia').PulsoGuia | undefined;
  posturaGuerreiro?: number;
  /** Altura em células do duplo sagrado da Forja. */
  golem?: number;
  propulsao?: import('../movimento/voo-artifice').PoseArtifice | undefined;
  quique?: number | undefined;
  deslize?: import('./pose-deslize').PoseDeslize | undefined;
  instanteRetorta?: import('./instante-retorta').InstanteDaRetorta | undefined;
  retorta?: import('../../combat/alquimista/tipos').Retorta | undefined;
  travessia?: import('../movimento/travessia-visual').TravessiaVisual;
  grauDoApoio?: number;
  desenhos?: AparenciaEquipada['desenhos'];
  acabamentos?: AparenciaEquipada['acabamentos'];
  id: string;
  modelo: string;
  /** As peças vestidas (marco 46: `<propósito>.<estilo>.<marca>.<grau>`), o realce delas e as armas de cada mão. */
  pecas: Partial<Record<PecaDeArmadura, string>>;
  realce?: Realce | undefined;
  arma: { modelo: string; grau: number } | null;
  secundaria: { modelo: string; grau: number } | null;
  estado: EstadoPersonagem;
  /** Relógio dos ciclos (ms), a fração do golpe (0 a 1) e o tempo desde a queda (ms). */
  tempoMs: number;
  fracao: number;
  /** O rumo na grade (rad, de +x para +y). */
  angulo: number;
  /** Marco 37 (05/11/2026): o tempo do golpe (quadros-personagem.ts progressoDoGolpe) e a variação dele. */
  golpe?: { preparo: number | null; desdeMs: number | null; comPreparo: boolean; variacao: number; habilidade?: string | undefined; esquerda?: boolean; conjuraMs?: number } | undefined;
  /** 12/12/2026: levou um golpe há `desdeMs` (a reação do autor da biblioteca: no peito, na cabeça, o tranco). */
  golpeado?: { desdeMs: number; forte: boolean; variacao: number } | undefined;
  /** 26/12/2026 (D-248, D-252): como a skin usa a arma dela neste golpe, pela arma equipada que ela esconde (null fora do golpe). */
  manejo?: import('./manejo/manejo').Manejo | null | undefined;
}

/** O clipe só com as faixas dos ossos que passam no teste (o passo nas pernas, o golpe no resto). */
/**
 * Marco 37 (05/11/2026): o golpe no lugar. As espadadas da UAL avançam o corpo (o passo do bote); o jogo já move a
 * entidade, então a bacia e a raiz ficam no ponto do primeiro quadro no chão (a altura continua: a base baixa do golpe).
 */
export function noLugar(c: THREE.AnimationClip): THREE.AnimationClip {
  for (const t of c.tracks) {
    const [osso, prop] = t.name.split('.');
    if (prop !== 'position' || !/^(root|pelvis)$/i.test(osso ?? '')) continue;
    const v = t.values;
    const x0 = v[0] ?? 0, z0 = v[2] ?? 0;
    for (let i = 0; i < v.length; i += 3) {
      v[i] = x0;
      v[i + 2] = z0;
    }
  }
  return c;
}

export function recortar(c: THREE.AnimationClip, pernas: boolean): THREE.AnimationClip {
  const faixas = c.tracks.filter((t) => OSSOS_DAS_PERNAS.test(t.name.split('.')[0] ?? '') === pernas);
  return new THREE.AnimationClip(`${c.name}:${pernas ? 'pernas' : 'tronco'}`, c.duration, faixas);
}
