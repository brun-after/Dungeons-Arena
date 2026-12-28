// A luz da cena 3D (protótipo, 09/12/2026, D-220). No lugar da camada de escuridão da cena 2D (a textura de luzes
// somadas e multiplicada por cima da tela, render/escuridao.ts), luz de verdade: o céu (hemisférica) e o sol ou a lua
// (direcional, com sombra que acompanha a vista) seguem a hora do Mundo (`luzDaHora`, mundo/ciclo.ts), e as tochas (a
// do jogador, os postes e as fogueiras do cenário) acendem um conjunto fixo de luzes pontuais, as mais perto da vista:
// sem sombra e sempre as mesmas N, para o shader não recompilar quando uma tocha entra ou sai. 24/12/2026 (D-242): nem
// quando anoitece. Elas nunca saem da cena: a que não ilumina tem intensidade zero, e o shader a pula (luzes-puladas.ts).

import * as THREE from 'three';
import type { RegrasDoCiclo } from '../../mundo/ciclo';
import { horaDoMundo, luzDaHora } from '../../mundo/ciclo';
import { assinaturaDaSombra } from './parados';
import { pularLuzesApagadas } from './luzes-puladas';

/** Quantas luzes pontuais ficam acesas (as mais perto do centro da vista). */
export const LUZES_PONTUAIS = 8;

/** Uma fonte de luz no mundo: x e y na grade (células), z a altura (unidades). */
export interface FonteDeLuz {
  x: number;
  y: number;
  z: number;
  cor: number;
  forca: number;
  /** Alcance em células. */
  raio: number;
}

/** As `n` fontes mais perto de (cx, cy), da mais perto para a mais longe. Puro (os testes usam). */
export function maisPerto(fontes: readonly FonteDeLuz[], cx: number, cy: number, n: number): FonteDeLuz[] {
  return selecionarLuzes(fontes, cx, cy, n, [], []);
}

// Inserção estável nas oito vagas. A cena reutiliza os vetores a cada quadro.
function selecionarLuzes(fontes: readonly FonteDeLuz[], cx: number, cy: number, n: number, saida: FonteDeLuz[], distancias: number[]) {
  saida.length = 0;
  if (n <= 0) return saida;
  for (const f of fontes) {
    const d = (f.x - cx) ** 2 + (f.y - cy) ** 2;
    if (saida.length === n && d >= (distancias[n - 1] ?? Infinity)) continue;
    let i = Math.min(saida.length, n - 1);
    while (i > 0 && d < (distancias[i - 1] ?? Infinity)) {
      const anterior = saida[i - 1];
      if (anterior) saida[i] = anterior;
      distancias[i] = distancias[i - 1] ?? Infinity;
      i--;
    }
    saida[i] = f;
    distancias[i] = d;
  }
  return saida;
}

export interface Luz3d {
  /** A hora (`agoraMs` do Mundo), o centro da vista (células e altura), o tamanho da vista (unidades) e as fontes. */
  /** `agora` (D-221): o escuro que a cena 2D usaria (o tema nas salas, a hora no exterior), no lugar do ciclo. */
  atualizar: (agoraMs: number, cx: number, cy: number, h: number, meiaVista: number, fontes: readonly FonteDeLuz[], agora?: { ambiente: number; nivel: number }) => void;
  /** O escuro de agora (0 = dia, 1 = noite fechada), para quem quiser saber. */
  escuro: () => number;
  destruir: () => void;
}

const COR_SOL = new THREE.Color(0xffe2b8);
/** O passo do centro da sombra (células) e de quantos em quantos quadros, com a vista parada, se vê se ela mudou. */
const PASSO_DA_SOMBRA = 4;
const RENOVA_SOMBRA = 30;
const COR_LUA = new THREE.Color(0x7d93c8);
/** As tochas: apagadas até o primeiro escuro (o do dia claro), com a força toda da hora a partir do segundo. */
const TOCHA_ACENDE = [0.06, 0.15] as const;

/** Quanto as tochas iluminam neste escuro: zero de dia, e mais quanto mais escuro. Sobe aos poucos, sem estalo. */
export function forcaDasTochas(escuro: number): number {
  return THREE.MathUtils.smoothstep(escuro, TOCHA_ACENDE[0], TOCHA_ACENDE[1]) * (0.6 + 3.4 * escuro);
}

export function criarLuz3d(cena: THREE.Scene, ciclo: RegrasDoCiclo | null, sombras: boolean): Luz3d {
  pularLuzesApagadas();
  const ceu = new THREE.HemisphereLight(0x9aa8c4, 0x2a2218, 1);
  cena.add(ceu);
  const sol = new THREE.DirectionalLight(0xffe2b8, 2.6);
  sol.castShadow = sombras;
  if (sombras) {
    // D-221: 1024 (a 2048 a sombra custava ~10 ms no p95 da GPU integrada; a vista do jogo cabe nela).
    sol.shadow.mapSize.set(1024, 1024);
    sol.shadow.bias = -0.0008;
    sol.shadow.normalBias = 0.04;
  }
  cena.add(sol);
  cena.add(sol.target);
  const pontuais = Array.from({ length: LUZES_PONTUAIS }, () => {
    const l = new THREE.PointLight(0xffa040, 0, 4, 1.6);
    cena.add(l);
    return l;
  });
  let escuro = 0;
  // D-221: o sol tem direção fixa; o mapa de sombra só muda quando a vista anda (o centro vai em passos de 4 células)
  // ou, de vez em quando, pelo chão e o cenário que acabaram de montar. Redesenhar a cena inteira na sombra a cada quadro
  // dobrava o custo do desenho na CPU.
  let chaveDaSombra = '';
  let quadrosDaSombra = 0;
  // 27/12/2026 (D-257): com a vista parada, só se redesenha se algo que projeta sombra mudou desde a última vez.
  let projetada: number | null = null;
  if (sombras) sol.shadow.autoUpdate = false;
  const cor = new THREE.Color();
  const corCeu = new THREE.Color(0x9aa8c4);
  const escolhidas: FonteDeLuz[] = [];
  const distancias: number[] = [];
  return {
    escuro: () => escuro,
    atualizar: (agoraMs, cx, cy, h, meia, fontes, agora) => {
      const ambiente = agora ?? (ciclo ? luzDaHora(horaDoMundo(agoraMs, ciclo), ciclo) : { ambiente: 0x3a3426, nivel: 0.3 });
      escuro = ambiente.nivel;
      const claro = 1 - escuro;
      // O céu: claro de dia; à noite, a cor do quadro da hora (o azul fundo), bem fraca.
      // O reflexo de ambiente da cena (palco3d.ts) já clareia: o céu completa, sem lavar o chão.
      ceu.intensity = 0.12 + 0.5 * claro;
      ceu.color.copy(cor.setHex(ambiente.ambiente).lerp(corCeu, claro));
      // O sol de dia e a lua à noite, sempre do alto à esquerda (a luz-chave das ferramentas de sprites).
      sol.color.copy(COR_SOL).lerp(COR_LUA, escuro);
      sol.intensity = 0.25 + 1.7 * claro * claro;
      // O reflexo de ambiente (palco3d.ts) clareia tudo por igual: à noite ele quase some.
      cena.environmentIntensity = 0.6 * (0.08 + 0.92 * claro * claro);
      const sx = Math.round(cx / PASSO_DA_SOMBRA) * PASSO_DA_SOMBRA;
      const sy = Math.round(cy / PASSO_DA_SOMBRA) * PASSO_DA_SOMBRA;
      const sh = Math.round(h);
      const chave = `${sx}|${sy}|${sh}|${Math.round(meia)}`;
      quadrosDaSombra++;
      if (sombras && chave !== chaveDaSombra) {
        chaveDaSombra = chave;
        quadrosDaSombra = 0;
        projetada = null;
        sol.shadow.needsUpdate = true;
      } else if (sombras && quadrosDaSombra > RENOVA_SOMBRA) {
        quadrosDaSombra = 0;
        const agora = assinaturaDaSombra(cena);
        if (agora === null || agora !== projetada) sol.shadow.needsUpdate = true;
        projetada = agora;
      }
      sol.position.set(sx - 8, sh + 18, sy + 6);
      sol.target.position.set(sx, sh, sy);
      if (sombras) {
        const c = sol.shadow.camera;
        const r = meia * 1.3 + 4 + PASSO_DA_SOMBRA;
        c.left = -r;
        c.right = r;
        c.top = r;
        c.bottom = -r;
        c.near = 1;
        c.far = 60;
        c.updateProjectionMatrix();
      }
      // As tochas: mais fortes à noite (de dia mal se vê a chama no chão). D-242: no claro ficam com intensidade zero, e
      // não invisíveis: tirar uma luz da cena muda o programa de todos os materiais iluminados.
      const tochas = forcaDasTochas(escuro);
      if (tochas > 0) selecionarLuzes(fontes, cx, cy, LUZES_PONTUAIS, escolhidas, distancias);
      else escolhidas.length = 0;
      for (let i = 0; i < pontuais.length; i++) {
        const l = pontuais[i];
        const f = escolhidas[i];
        if (!l) continue;
        if (!f) {
          l.intensity = 0;
          continue;
        }
        l.position.set(f.x, f.z, f.y);
        l.color.setHex(f.cor);
        l.distance = f.raio;
        l.intensity = f.forca * tochas * (0.92 + 0.08 * Math.sin(agoraMs / 190 + i));
      }
    },
    destruir: () => {
      cena.remove(ceu, sol, sol.target, ...pontuais);
      sol.shadow.map?.dispose();
    },
  };
}
