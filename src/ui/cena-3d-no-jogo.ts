// A cena 3D no jogo (10/12/2026, D-221): decide se a cena usa o mundo em three.js e liga as duas camadas. Com ela, o
// Pixi fica transparente e não desenha o chão, a luz nem o escuro (render/cena3d/cena-jogo3d.ts acende luz de
// verdade); a visão (ui/visao.ts) e as regiões do Mundo contínuo (render/camada-regiao.ts) deixam as paredes, as
// fachadas, os telhados, as árvores e os penhascos com ela; os personagens vivos vão para o lugar deles no mundo 3D
// (render/cena3d/vivos3d.ts). O resto da cena (o HUD, a entrada, os efeitos, a telegrafia) não muda.
// Só no computador com placa de vídeo (o celular não foi medido); `?cena=2d` e `?cena=3d` forçam, para comparar.

import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { temaDaFase } from '../combat/clima';
import { resolverHabilidade } from '../combat/compilar-habilidade';
import type { Camera } from '../render/camera';
import { criarCenaJogo3d, type CenaJogo3d } from '../render/cena3d/cena-jogo3d';
import type { FonteDaRegiao } from '../render/cena3d/regioes3d';
import type { PontoDeLuz } from '../render/luz';
import type { Palco } from '../render/stage';
import { webglAcelerado } from '../render/vivos/acelerado';
import { gravarPreferencias, lerPreferencias, type Preferencias } from '../plataforma/preferencias';
import type { DesenhoDoAtlas } from './atlas-na-cena';

/** A cena usa o mundo em 3D? (`?cena=2d|3d` vence a preferência; o editor de aventuras fica no 2D). */
export function querCena3d(prefs: Preferencias, toque: boolean, tileset: boolean): boolean {
  if (tileset || !webglAcelerado()) return false;
  const pedido = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('cena');
  if (pedido === '2d') return false;
  if (pedido === '3d') return true;
  return toque ? prefs.cena3dCelular : prefs.cena3d;
}

/** 12/12/2026: no toque, os quadros mais lentos que isto (ms, a mediana) por GUARDA_MS desligam o 3D do celular. */
const LENTO_MS = 45;
const GUARDA_MS = 20000;

type Vista4 = readonly [number, number, number, number];

export interface Cena3dNoJogo {
  cena: CenaJogo3d;
  /** Desenha depois da câmera aplicada ao Pixi (mesmo quadro, por baixo). */
  quadro: (estado: EstadoJogo, agoraMs: number, vista: readonly [number, number, number, number], jogador: { id: string; x: number; y: number } | null, luzes: readonly PontoDeLuz[], escuro: { ambiente: number; nivel: number }) => void;
  destruir: () => void;
}

export interface MeiosDaCena3d {
  host: HTMLElement;
  palco: Palco;
  camera: Camera;
  ctx: ContextoSimulacao;
  atlas: DesenhoDoAtlas | null;
  escalaSolo: number;
  resolucao: () => number;
  escuroInicial: { ambiente: number; nivel: number };
  sombras: boolean;
  /** 12/12/2026: no toque (o celular), a guarda que desliga o 3D se o aparelho não aguentar. */
  toque?: boolean;
}

export function montarCena3dNoJogo(m: MeiosDaCena3d): Cena3dNoJogo {
  const { palco } = m;
  // O Pixi por cima, sem fundo (criarPalco transparente); o chão 2D, os poços de luz e o escuro saem (a cena 3D faz
  // os três).
  palco.terreno.visible = false;
  palco.luz.visible = false;
  palco.escuro.visible = false;
  const unica: FonteDaRegiao[] = [{ id: m.ctx.fase.id, fase: m.ctx.fase, tema: temaDaFase(m.ctx), x: 0, y: 0 }];
  const regioes = m.atlas ? m.atlas.regioes : () => unica;
  // `&sombra=0` desliga a sombra do sol (para medir sem ela).
  const sombras = m.sombras && (typeof location === 'undefined' || new URLSearchParams(location.search).get('sombra') !== '0');
  // 12/12/2026: na visão da party cada painel desenha com a câmera dele, no mesmo quadro; o que fica montado é a soma
  // das vistas (a do quadro anterior inteira e as deste até agora), para um painel não soltar o que o outro montou.
  let ultimoMs = Number.NaN;
  let soma: Vista4 | null = null;
  let somaAnterior: Vista4 | null = null;
  const juntar = (a: Vista4 | null, b: Vista4): Vista4 => (a ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : b);
  // 12/12/2026: a guarda do celular. Os intervalos entre quadros de GUARDA_MS em GUARDA_MS; mediana acima de LENTO_MS
  // (abaixo de ~22 quadros por segundo) desliga a preferência: na próxima entrada, a cena 2D (a de hoje no celular).
  const intervalos: number[] = [];
  let desde = Number.NaN;
  let desligado = false;
  const vigiar = (dt: number) => {
    if (desligado || !Number.isFinite(dt) || dt <= 0 || dt > 1000) return;
    intervalos.push(dt);
    if (Number.isNaN(desde)) desde = ultimoMs;
    if (ultimoMs - desde < GUARDA_MS) return;
    const ordem = [...intervalos].sort((a, b) => a - b);
    const mediana = ordem[Math.floor(ordem.length / 2)] ?? 0;
    intervalos.length = 0;
    desde = ultimoMs;
    if (mediana <= LENTO_MS) return;
    desligado = true;
    gravarPreferencias({ ...lerPreferencias(), cena3dCelular: false });
    console.warn(`[cena 3D] desligada no celular: quadro mediano de ${Math.round(mediana)} ms; volta à cena 2D na próxima entrada`);
  };
  const cena = criarCenaJogo3d({ host: m.host, balance: m.ctx.balance, regioes, projecao: () => m.camera.projecaoAtual, escalaSolo: m.escalaSolo, resolucao: m.resolucao, escuroInicial: m.escuroInicial, sombras, quebraveis: m.ctx.modo.objetosDeFase ? new Set(m.ctx.balance.quebraveis.tipos) : new Set<string>(),
    // 14/12/2026 (D-226): o chão da entrega pelo elemento da skill (a runa vence); o físico vira terra.
    materiaDoSolo: (s) => { const h = resolverHabilidade(m.ctx, s.chave); const e = h ? h.runa ?? h.elemento : null; return !e || e === 'fisico' ? 'terra' : e; } });
  // No desenvolvimento e nos benchmarks: a cena à mão no console (diagnóstico, contagens da medida).
  if (import.meta.env.DEV || location.search.includes('bench=')) (globalThis as { cena3dJogo?: CenaJogo3d }).cena3dJogo = cena;
  return {
    cena,
    quadro: (estado, agoraMs, vista, jogador, luzes, escuro) => {
      if (agoraMs !== ultimoMs) {
        if (m.toque) vigiar(agoraMs - ultimoMs);
        ultimoMs = agoraMs;
        somaAnterior = soma;
        soma = null;
      }
      soma = juntar(soma, vista);
      const alcance = juntar(somaAnterior, soma);
      cena.quadro({ estado, agoraMs, mundo: palco.mundo, largura: palco.largura(), altura: palco.altura(), vista, jogador, luzes, escuro, alcance });
    },
    destruir: () => {
      cena.destruir();
    },
  };
}
