// A cena 3D no jogo (10/12/2026, D-221): decide se a cena usa o mundo em three.js e liga as duas camadas. Com ela, o
// Pixi fica transparente e não desenha o chão, a luz nem o escuro (render/cena3d/cena-jogo3d.ts acende luz de
// verdade); a visão (ui/visao.ts) e as regiões do Mundo contínuo (render/camada-regiao.ts) deixam as paredes, as
// fachadas, os telhados, as árvores e os penhascos com ela; os personagens vivos vão para o lugar deles no mundo 3D
// (render/cena3d/vivos3d.ts). O resto da cena (o HUD, a entrada, os efeitos, a telegrafia) não muda.
// Em computadores e celulares com WebGL 2 acelerado, o jogo usa sempre esta cena.

import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { Barramento } from '../core/events';
import type { EventosDaSimulacao } from '../core/eventos-simulacao';
import { temaDaFase } from '../combat/clima';
import { resolverHabilidade } from '../combat/compilar-habilidade';
import type { Camera } from '../render/camera';
import { criarCenaJogo3d, type CenaJogo3d, type QuadroJogo3d } from '../render/cena3d/cena-jogo3d';
import type { FonteDaRegiao } from '../render/cena3d/regioes3d';
import type { PontoDeLuz } from '../render/luz';
import type { Palco } from '../render/stage';
import type { DesenhoDoAtlas } from './atlas-na-cena';

type Vista4 = readonly [number, number, number, number];

export interface Cena3dNoJogo {
  cena: CenaJogo3d;
  /** Desenha depois da câmera aplicada ao Pixi (mesmo quadro, por baixo). */
  quadro: (estado: EstadoJogo, agoraMs: number, vista: readonly [number, number, number, number], jogador: { id: string; x: number; y: number } | null, luzes: readonly PontoDeLuz[], escuro: { ambiente: number; nivel: number }, miraAlquimica?: QuadroJogo3d['miraAlquimica']) => void;
  destruir: () => void;
}

export interface MeiosDaCena3d {
  fontesOcultas?: import('../render/fontes-ocultas').FontesOcultas | undefined;
  host: HTMLElement;
  palco: Palco;
  camera: Camera;
  ctx: ContextoSimulacao;
  /** 27/12/2026 (D-255): os eventos que a cena 3D escuta (como acabou cada tiro). */
  bus?: Barramento<EventosDaSimulacao>;
  atlas: DesenhoDoAtlas | null;
  escalaSolo: number;
  resolucao: () => number;
  reduzido?: () => boolean;
  sombras: boolean;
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
  const cena = criarCenaJogo3d({ fontesOcultas: m.fontesOcultas, host: m.host, ctx: m.ctx, balance: m.ctx.balance, regioes, projecao: () => m.camera.projecaoAtual, escalaSolo: m.escalaSolo, resolucao: m.resolucao, reduzido: m.reduzido ?? (() => false), sombras, quebraveis: m.ctx.modo.objetosDeFase ? new Set(m.ctx.balance.quebraveis.tipos) : new Set<string>(),
    // 14/12/2026 (D-226): o chão da entrega pelo elemento da skill (a runa vence); o físico vira terra.
    materiaDoSolo: (s) => { const h = resolverHabilidade(m.ctx, s.chave); const e = h ? h.runa ?? h.elemento : null; return !e || e === 'fisico' ? 'terra' : e; } });
  if (m.bus) cena.voos.ligar(m.bus);
  // No desenvolvimento e nos benchmarks: a cena à mão no console (diagnóstico, contagens da medida).
  let destruida = false;
  const diagnostico = globalThis as { cena3dJogo?: CenaJogo3d };
  if (import.meta.env.DEV || location.search.includes('bench=')) diagnostico.cena3dJogo = cena;
  return {
    cena,
    quadro: (estado, agoraMs, vista, jogador, luzes, escuro, miraAlquimica) => {
      if (agoraMs !== ultimoMs) {
        ultimoMs = agoraMs;
        somaAnterior = soma;
        soma = null;
      }
      soma = juntar(soma, vista);
      const alcance = juntar(somaAnterior, soma);
      cena.quadro({ estado, agoraMs, mundo: palco.mundo, largura: palco.largura(), altura: palco.altura(), vista, jogador, luzes, escuro, alcance, miraAlquimica });
    },
    destruir: () => {
      if (destruida) return;
      destruida = true;
      if (diagnostico.cena3dJogo === cena) delete diagnostico.cena3dJogo;
      cena.destruir();
    },
  };
}
