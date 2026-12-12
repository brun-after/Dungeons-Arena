// Os quadros dos personagens pré-renderizados (marco 32, 31/10/2026, D-131): a direção pelo rumo e o quadro de cada
// estado pelo tempo. À parte de personagens-3d.ts (que carrega os atlas pelo Vite), para quem só desenha.

import type { EstadoJogo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import type { Golpe } from './caminhada';

/** Os golpes de cada tipo de arma no atlas das classes (tools/sprites/receitas.ts). */
export type GolpeDoAtlas = 'golpeCorte' | 'golpePesado' | 'golpeEsmagar' | 'golpeLeve' | 'golpeEstocada' | 'golpeDisparo' | 'golpeArremesso' | 'golpeGiro';
/** Os estados do atlas; o golpe e a conjuração andando levam o passo nas pernas (tools/sprites/receitas.ts). */
/** Marco 40 (13/11/2026): os estados do movimento da classe (tools/sprites/receitas.ts, MOVIMENTOS). */
export type MovimentoDoAtlas = 'correr' | 'saltar' | 'voar' | 'montar';
export type EstadoPersonagem = 'parado' | 'andar' | 'golpe' | 'conjurar' | 'morte' | 'andarGolpe' | 'andarConjurar' | GolpeDoAtlas | MovimentoDoAtlas;

/**
 * Marco 32 (31/10/2026, D-131): o golpe do atlas de cada golpe de arma (null: a leitura do tomo, que usa o golpe de
 * magia da receita).
 */
const GOLPE_DO_ATLAS: Readonly<Record<Golpe, GolpeDoAtlas | null>> = {
  corte: 'golpeCorte',
  corte_pesado: 'golpePesado',
  contundente: 'golpeEsmagar',
  contundente_leve: 'golpeLeve',
  estocada: 'golpeEstocada',
  estocada_rapida: 'golpeEstocada',
  disparo: 'golpeDisparo',
  arremesso: 'golpeArremesso',
  giro: 'golpeGiro',
  leitura: null,
  garra: 'golpeCorte',
};

/** O estado de reserva (o atlas sem os estados andando ou sem os golpes de arma: os monstros). */
export const SEM_PASSO: Readonly<Record<EstadoPersonagem, EstadoPersonagem>> = {
  parado: 'parado',
  andar: 'andar',
  golpe: 'golpe',
  conjurar: 'conjurar',
  morte: 'morte',
  andarGolpe: 'golpe',
  andarConjurar: 'conjurar',
  golpeCorte: 'golpe',
  golpePesado: 'golpe',
  golpeEsmagar: 'golpe',
  golpeLeve: 'golpe',
  golpeEstocada: 'golpe',
  golpeDisparo: 'golpe',
  golpeArremesso: 'golpe',
  golpeGiro: 'golpe',
  correr: 'andar',
  saltar: 'andar',
  voar: 'parado',
  montar: 'parado',
};

/** Quanto do golpe de arma a preparação mostra (o recuo antes do golpe, no lugar da pose de magia). */
export const RECUO_DO_GOLPE = 0.4;

/**
 * Marco 32 (31/10/2026, D-131): o estado do quadro. Quem golpeia ou conjura andando dá passos (antes o corpo inteiro
 * ficava na pose do golpe e parecia arrastado).
 */
export function estadoDoPersonagem(q: { morto: boolean; golpeando: boolean; conjurando: boolean; andando: boolean; golpe: Golpe | null; fisico?: boolean; movimento?: MovimentoDoAtlas | null | undefined }): EstadoPersonagem {
  if (q.morto) return 'morte';
  // Marco 40 (13/11/2026): o movimento da classe tem a pose dele (o golpe e a magia ainda saem com a pose deles).
  if (q.movimento && !q.golpeando && !q.conjurando) return q.movimento;
  // O golpe de arma tem a animação dela (e a preparação é o recuo dele); a magia estende a mão.
  const daArma = q.golpe ? GOLPE_DO_ATLAS[q.golpe] : null;
  if ((q.golpeando || q.conjurando) && daArma) return daArma;
  // Marco 37 (05/11/2026): o golpe físico sem arma de classe (as criaturas) também prepara no golpe, não na magia.
  if (q.conjurando && q.fisico) return q.andando ? 'andarGolpe' : 'golpe';
  if (q.golpeando) return q.andando ? 'andarGolpe' : 'golpe';
  if (q.conjurando) return q.andando ? 'andarConjurar' : 'conjurar';
  return q.andando ? 'andar' : 'parado';
}

/** O estado segue a fração (o golpe), e não o relógio? */
export const peloGolpe = (estado: EstadoPersonagem): boolean => SEM_PASSO[estado] === 'golpe';

const DIRECOES = 8;
/** Quanto dura cada quadro dos ciclos (ms). */
const MS_QUADRO: Readonly<Record<'parado' | 'andar' | 'conjurar' | 'morte' | 'andarConjurar' | MovimentoDoAtlas, number>> = {
  parado: 220, andar: 95, conjurar: 110, morte: 110, andarConjurar: 110, correr: 75, saltar: 110, voar: 140, montar: 170,
};
const CICLICOS: ReadonlySet<EstadoPersonagem> = new Set(['parado', 'andar', 'conjurar', 'andarConjurar', 'correr', 'saltar', 'montar']);
/**
 * 14/11/2026: o voo bate os braços uma vez (do começo do nado até os braços junto ao corpo) e plana nessa pose; o tempo
 * do voo é o desde o começo dele. `FRACAO_PLANAR`: onde o clipe do nado tem os braços colados (medida no GLB).
 */
export const BATIDA_DO_VOO_MS = 1000;
export const FRACAO_PLANAR = 0.76;

/** A direção do atlas para o rumo na grade (rad, de +x para +y). */
export function direcaoDoAngulo(angulo: number): number {
  const d = Math.round(angulo / (Math.PI / 4));
  return ((d % DIRECOES) + DIRECOES) % DIRECOES;
}

/**
 * O quadro do estado: os ciclos (parado, andar, conjurar) pelo relógio; o golpe pela fração (0 a 1) dele; a morte
 * pelo tempo desde a queda, parando no último.
 */
export function quadroDoEstado(estado: EstadoPersonagem, n: number, tMs: number, fracao: number | null): number {
  if (estado === 'morte') return Math.min(n - 1, Math.floor(tMs / MS_QUADRO.morte));
  if (estado === 'voar') return Math.min(n - 1, Math.floor((Math.max(0, tMs) / BATIDA_DO_VOO_MS) * n));
  if (CICLICOS.has(estado)) return Math.floor(tMs / MS_QUADRO[estado as keyof typeof MS_QUADRO]) % n;
  return Math.min(n - 1, Math.max(0, Math.floor((fracao ?? 0) * n)));
}

// --- Marco 37 (05/11/2026): o tempo do golpe. Antes, o clipe inteiro (preparação, golpe e volta, 1 a 1,5 s) cabia em
// 0,3–0,5 s depois do lançamento e recomeçava do zero ao lançar: um chacoalhão rápido. Agora a preparação acompanha a
// conjuração (o recuo cresce devagar e o golpe acelera até o impacto, que cai no lançamento, quando o dano acontece),
// o impacto segura um instante (o peso do golpe) e a volta sai sem pressa. Os pontos de cada clipe foram medidos pela
// velocidade da mão (o pico é o golpe; o mínimo antes dele, o fim da carga).

/** O clipe do golpe: a duração (s), o fim da carga e o impacto (frações), e o deslocamento dos clipes em laço. */
export interface PerfilDoGolpe {
  dur: number;
  carga: number;
  impacto: number;
  /** Clipes em laço (o machado de lenhador): onde começa a preparação, somado com volta ao início. */
  desloc?: number;
  /**
   * 12/12/2026: a volta feita pelo autor da biblioteca de animações (o clipe `_Rec`, do fim do golpe à guarda) e a
   * duração dela (s). Com ela, depois do impacto o golpe termina no tempo dele (o corpo acompanha a lâmina) e a volta
   * à guarda é a do clipe, não a mistura com a pose parada.
   */
  volta?: { clipe: string; dur: number };
}

export const PERFIS_DE_GOLPE: Readonly<Record<string, PerfilDoGolpe>> = {
  Sword_Attack: { dur: 1.53, carga: 0.15, impacto: 0.32 },
  Sword_Regular_A: { dur: 0.43, carga: 0.5, impacto: 0.68, volta: { clipe: 'Sword_Regular_A_Rec', dur: 0.97 } },
  Sword_Regular_B: { dur: 0.53, carga: 0.4, impacto: 0.58, volta: { clipe: 'Sword_Regular_B_Rec', dur: 1.03 } },
  Sword_Regular_C: { dur: 2, carga: 0.25, impacto: 0.36 },
  TreeChopping_Loop: { dur: 0.97, carga: 0.5, impacto: 0.68, desloc: 0.5 },
  Melee_Hook: { dur: 0.47, carga: 0.42, impacto: 0.6, volta: { clipe: 'Melee_Hook_Rec', dur: 0.6 } },
  Punch_Cross: { dur: 1, carga: 0.12, impacto: 0.25 },
  Punch_Jab: { dur: 0.87, carga: 0.13, impacto: 0.23 },
  Pistol_Shoot: { dur: 0.63, carga: 0, impacto: 0.06 },
  OverhandThrow: { dur: 1.33, carga: 0.23, impacto: 0.32 },
  Spell_Simple_Shoot: { dur: 0.5, carga: 0, impacto: 0.2 },
  Shield_OneShot: { dur: 0.83, carga: 0.05, impacto: 0.17 },
  Zombie_Scratch: { dur: 1.8, carga: 0.25, impacto: 0.38 },
};
/** O perfil das criaturas sem clipe medido (o lobo, a aranha, o esqueleto). */
export const PERFIL_PADRAO: PerfilDoGolpe = { dur: 1, carga: 0.3, impacto: 0.45 };

/** O clipe de cada golpe de arma no atlas das classes (tools/sprites/receitas.ts VARIANTES). */
const CLIPE_DO_ATLAS: Readonly<Partial<Record<EstadoPersonagem, string>>> = {
  golpeCorte: 'Sword_Regular_A', golpePesado: 'Sword_Attack', golpeEsmagar: 'TreeChopping_Loop', golpeLeve: 'Melee_Hook',
  golpeEstocada: 'Punch_Jab', golpeDisparo: 'Pistol_Shoot', golpeArremesso: 'OverhandThrow', golpeGiro: 'Sword_Regular_A',
};
/** O clipe do golpe genérico de cada modelo no atlas (as receitas; o resto fica com o perfil padrão). */
const GOLPE_DO_MODELO: Readonly<Record<string, string>> = {
  guerreiro: 'Sword_Attack', aventureiro: 'Sword_Attack', alquimista: 'OverhandThrow', mago: 'Spell_Simple_Shoot', arqueiro: 'Spell_Simple_Shoot',
  necromante: 'Spell_Simple_Shoot', goblin: 'Sword_Attack', orc: 'Sword_Attack', troll: 'Sword_Attack', sentinela: 'Sword_Attack',
  vampiro: 'Zombie_Scratch', sombra: 'Zombie_Scratch', demonio: 'Punch_Cross', cultista: 'Spell_Simple_Shoot', fada: 'Spell_Simple_Shoot',
};

/** O perfil do golpe que o atlas do modelo mostra no estado. */
export function perfilDoAtlas(estado: EstadoPersonagem, modelo: string): PerfilDoGolpe {
  const clipe = CLIPE_DO_ATLAS[estado] ?? (Object.hasOwn(GOLPE_DO_MODELO, modelo) ? GOLPE_DO_MODELO[modelo] : undefined);
  return (clipe ? PERFIS_DE_GOLPE[clipe] : undefined) ?? PERFIL_PADRAO;
}

// 12/12/2026: o golpe ficava num tremor (o arco inteiro em ~0,1 s, com quase todo o movimento nos últimos quadros, e
// 70 ms no impacto). Pelo jeito dos jogos de ação (antecipação, golpe, pausa no acerto, volta): a carga chega ao recuo
// e segura um instante; o golpe leva pelo menos GOLPE_MIN_MS, acelerando sem concentrar tudo no fim; o impacto segura
// ~90 ms (a pausa do acerto); a volta é a do clipe do autor, quando há.

/** O instante em que o golpe segura no impacto (ms). */
export const PAUSA_DO_IMPACTO_MS = 90;
/** O golpe sem conjuração visível desce do recuo ao impacto nesse tempo (ms). */
const GOLPE_RAPIDO_MS = 170;
/** Na preparação, a fração da conjuração que é carga, no máximo (o resto é o golpe até o impacto). */
const CARGA = 0.7;
/** O golpe (do recuo ao impacto) dura pelo menos isto, quando a conjuração deixa (ms). */
export const GOLPE_MIN_MS = 190;
/** A volta do autor sai um pouco mais rápida que a original (o jogo é mais ágil que a biblioteca). */
const RITMO_DA_VOLTA = 1.3;

/** A fração da conjuração que é carga: o golpe fica com pelo menos GOLPE_MIN_MS (entre 35% e 70% de carga). */
export function fracaoDaCarga(conjuraMs?: number): number {
  if (!conjuraMs || conjuraMs <= 0) return CARGA;
  return Math.min(CARGA, Math.max(0.35, 1 - GOLPE_MIN_MS / conjuraMs));
}

/** O resto do clipe depois do impacto, no tempo dele (ms): o corpo acompanha a lâmina antes da volta. */
const seguimentoMs = (p: PerfilDoGolpe): number => (1 - p.impacto) * p.dur * 1000;

/** A volta depois do impacto (ms): o seguimento e a volta do autor, ou o resto do clipe sem ficar arrastado nem sumir. */
export function voltaDoGolpe(p: PerfilDoGolpe): number {
  if (p.volta) return seguimentoMs(p) + (p.volta.dur * 1000) / RITMO_DA_VOLTA;
  return Math.min(620, Math.max(260, (1 - p.impacto) * p.dur * 1000));
}

/** Quanto o golpe fica na tela depois do lançamento (ms); `semVolta`: o atlas, que só tem o clipe do golpe. */
export function duracaoVisualDoGolpe(p: PerfilDoGolpe, comPreparo: boolean, semVolta = false): number {
  return (comPreparo ? 0 : GOLPE_RAPIDO_MS) + PAUSA_DO_IMPACTO_MS + voltaDoGolpe(semVolta ? semAVolta(p) : p);
}

export const semAVolta = (p: PerfilDoGolpe): PerfilDoGolpe => (p.volta ? { dur: p.dur, carga: p.carga, impacto: p.impacto, ...(p.desloc !== undefined && { desloc: p.desloc }) } : p);

const saida = (t: number) => 1 - (1 - t) * (1 - t);
/** O golpe acelera até o impacto, sem deixar quase todo o arco para os últimos quadros (como t²). */
const golpeando = (t: number) => Math.pow(t, 1.6);
const em01 = (t: number) => Math.min(1, Math.max(0, t));

/**
 * 12/12/2026: a fração da volta do autor (0 a 1) no instante, ou null fora dela (antes, no seguimento, ou sem volta).
 */
export function fracaoDaVolta(p: PerfilDoGolpe, desdeMs: number | null, comPreparo = true): number | null {
  if (!p.volta || desdeMs === null) return null;
  const t = desdeMs - (comPreparo ? 0 : GOLPE_RAPIDO_MS) - PAUSA_DO_IMPACTO_MS - seguimentoMs(p);
  if (t < 0) return null;
  return Math.min(0.999, t / ((p.volta.dur * 1000) / RITMO_DA_VOLTA));
}

/**
 * A fração do clipe no instante do golpe: `preparo` (0 a 1 da conjuração) enquanto prepara; `desdeMs` desde o
 * lançamento depois dele. `comPreparo`: a conjuração foi vista (o golpe já desceu até o impacto); sem ela, o golpe
 * desce rápido depois do lançamento.
 */
export function progressoDoGolpe(p: PerfilDoGolpe, preparo: number | null, desdeMs: number | null, comPreparo = true, conjuraMs?: number): number {
  let x: number;
  if (desdeMs === null) {
    const t = em01(preparo ?? 0);
    const carga = fracaoDaCarga(conjuraMs);
    // A carga chega ao recuo em 85% dela e segura (a antecipação que se lê antes do golpe).
    x = t < carga ? p.carga * saida(Math.min(1, t / (carga * 0.85))) : p.carga + (p.impacto - p.carga) * golpeando((t - carga) / (1 - carga));
  } else {
    let t = desdeMs;
    if (!comPreparo && t < GOLPE_RAPIDO_MS) x = p.carga + (p.impacto - p.carga) * golpeando(t / GOLPE_RAPIDO_MS);
    else {
      if (!comPreparo) t -= GOLPE_RAPIDO_MS;
      const depois = t - PAUSA_DO_IMPACTO_MS;
      // Com a volta do autor: o resto do golpe no tempo dele (linear, o embalo da lâmina), e o clipe para no fim.
      x = depois < 0 ? p.impacto : p.volta ? p.impacto + (1 - p.impacto) * em01(depois / seguimentoMs(p))
        : p.impacto + (1 - p.impacto) * saida(em01(depois / voltaDoGolpe(p)));
    }
  }
  const real = x + (p.desloc ?? 0);
  return Math.min(0.999, real > 1 ? real - 1 : real);
}

// --- 21/11/2026 (marco 49, D-194): a pose da magia dura o quanto a magia dura. Antes, o braço estendido do lançamento
// voltava em meio segundo, enquanto o projétil ainda voava, o feixe queimava ou a salva caía. Agora, enquanto a magia
// do lançamento vive (o canal, os projéteis dela no ar ou esperando a vez, ou o mínimo de uma área instantânea), o
// golpe segura no impacto; quando ela acaba, a volta sai dali sem pressa.

/** O mínimo que a pose segura numa magia sem projétil (a área que cai na hora) e o teto de qualquer uma (ms). */
const SUSTENTA_MIN_MS = 350;
const SUSTENTA_MAX_MS = 3000;

/** O instante, desde o lançamento, em que o golpe está no impacto (ms). */
export function instanteDoImpacto(comPreparo: boolean): number {
  return (comPreparo ? 0 : GOLPE_RAPIDO_MS) + PAUSA_DO_IMPACTO_MS;
}

/** A magia lançada na ação `acaoId` ainda está viva (o canal, ou um projétil dela que não ficou preso no alvo). */
export function magiaViva(e: Entidade, estado: EstadoJogo, acaoId: number, desdeMs: number): boolean {
  if (desdeMs > SUSTENTA_MAX_MS) return false;
  if (desdeMs < SUSTENTA_MIN_MS || e.canal?.acaoId === acaoId) return true;
  return estado.projeteis.some((p) => p.donoId === e.id && p.acaoId === acaoId && !p.perm && !p.traz);
}

/**
 * O início do golpe ajustado para a pose segurar no impacto enquanto `segura`: devolve o `ataqueDesdeMs` que mantém
 * o tempo do golpe parado no impacto (ou o mesmo, quando não segura ou ainda não chegou nele).
 */
export function sustentarGolpe(ataqueDesdeMs: number, agoraMs: number, comPreparo: boolean, segura: boolean): number {
  const impacto = instanteDoImpacto(comPreparo);
  return segura && agoraMs - ataqueDesdeMs > impacto ? agoraMs - impacto : ataqueDesdeMs;
}

/** Para onde a pose olha enquanto a magia vive: o alvo do feixe (que pode trocar) ou a mira do lançamento. */
export function anguloDaMagia(e: Entidade, estado: EstadoJogo, doLancamento: number): number {
  const c = e.canal;
  if (!c) return doLancamento;
  const alvo = c.alvoId ? estado.entidades.find((x) => x.id === c.alvoId) : undefined;
  const [x, y] = alvo ? [alvo.px, alvo.py] : [c.miraX, c.miraY];
  return Math.atan2(y - e.py, x - e.px) || doLancamento;
}
