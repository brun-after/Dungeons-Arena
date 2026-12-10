// A luz da cena 3D (protótipo, 09/12/2026, D-220). No lugar da camada de escuridão da cena 2D (a textura de luzes
// somadas e multiplicada por cima da tela, render/escuridao.ts), luz de verdade: o céu (hemisférica) e o sol ou a lua
// (direcional, com sombra que acompanha a vista) seguem a hora do Mundo (`luzDaHora`, mundo/ciclo.ts), e as tochas (a
// do jogador, os postes e as fogueiras do cenário) acendem um conjunto fixo de luzes pontuais, as mais perto da vista:
// sem sombra e sempre as mesmas N, para o shader não recompilar quando uma tocha entra ou sai.

import * as THREE from 'three';
import type { RegrasDoCiclo } from '../../mundo/ciclo';
import { horaDoMundo, luzDaHora } from '../../mundo/ciclo';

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
  const escolhidas: { f: FonteDeLuz; d: number }[] = [];
  for (const f of fontes) {
    const d = (f.x - cx) ** 2 + (f.y - cy) ** 2;
    if (escolhidas.length < n) {
      escolhidas.push({ f, d });
      escolhidas.sort((a, b) => a.d - b.d);
    } else if (d < (escolhidas[n - 1]?.d ?? Infinity)) {
      escolhidas[n - 1] = { f, d };
      escolhidas.sort((a, b) => a.d - b.d);
    }
  }
  return escolhidas.map((e) => e.f);
}

export interface Luz3d {
  /** A hora (`agoraMs` do Mundo), o centro da vista (células e altura), o tamanho da vista (unidades) e as fontes. */
  atualizar: (agoraMs: number, cx: number, cy: number, h: number, meiaVista: number, fontes: readonly FonteDeLuz[]) => void;
  /** O escuro de agora (0 = dia, 1 = noite fechada), para quem quiser saber. */
  escuro: () => number;
  destruir: () => void;
}

const COR_SOL = new THREE.Color(0xffe2b8);
const COR_LUA = new THREE.Color(0x7d93c8);

export function criarLuz3d(cena: THREE.Scene, ciclo: RegrasDoCiclo | null, sombras: boolean): Luz3d {
  const ceu = new THREE.HemisphereLight(0x9aa8c4, 0x2a2218, 1);
  cena.add(ceu);
  const sol = new THREE.DirectionalLight(0xffe2b8, 2.6);
  sol.castShadow = sombras;
  if (sombras) {
    sol.shadow.mapSize.set(2048, 2048);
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
  const cor = new THREE.Color();
  return {
    escuro: () => escuro,
    atualizar: (agoraMs, cx, cy, h, meia, fontes) => {
      const ambiente = ciclo ? luzDaHora(horaDoMundo(agoraMs, ciclo), ciclo) : { ambiente: 0x3a3426, nivel: 0.3 };
      escuro = ambiente.nivel;
      const claro = 1 - escuro;
      // O céu: claro de dia; à noite, a cor do quadro da hora (o azul fundo), bem fraca.
      // O reflexo de ambiente da cena (palco3d.ts) já clareia: o céu completa, sem lavar o chão.
      ceu.intensity = 0.12 + 0.5 * claro;
      ceu.color.copy(cor.setHex(ambiente.ambiente).lerp(new THREE.Color(0x9aa8c4), claro));
      // O sol de dia e a lua à noite, sempre do alto à esquerda (a luz-chave das ferramentas de sprites).
      sol.color.copy(COR_SOL).lerp(COR_LUA, escuro);
      sol.intensity = 0.25 + 1.7 * claro * claro;
      // O reflexo de ambiente (palco3d.ts) clareia tudo por igual: à noite ele quase some.
      cena.environmentIntensity = 0.6 * (0.08 + 0.92 * claro * claro);
      sol.position.set(cx - 8, h + 18, cy + 6);
      sol.target.position.set(cx, h, cy);
      if (sombras) {
        const c = sol.shadow.camera;
        const r = meia * 1.3 + 4;
        c.left = -r;
        c.right = r;
        c.top = r;
        c.bottom = -r;
        c.near = 1;
        c.far = 60;
        c.updateProjectionMatrix();
      }
      // As tochas: mais fortes à noite (de dia mal se vê a chama no chão).
      const perto = maisPerto(fontes, cx, cy, LUZES_PONTUAIS);
      for (let i = 0; i < pontuais.length; i++) {
        const l = pontuais[i];
        const f = perto[i];
        if (!l) continue;
        if (!f) {
          l.intensity = 0;
          continue;
        }
        l.position.set(f.x, f.z, f.y);
        l.color.setHex(f.cor);
        l.distance = f.raio;
        l.intensity = f.forca * (0.6 + 3.4 * escuro) * (0.92 + 0.08 * Math.sin(agoraMs / 190 + i));
      }
    },
    destruir: () => {
      cena.remove(ceu, sol, sol.target, ...pontuais);
      sol.shadow.map?.dispose();
    },
  };
}
