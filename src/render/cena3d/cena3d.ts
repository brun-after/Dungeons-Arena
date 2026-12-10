// A cena 3D inteira do protótipo (09/12/2026, D-220): junta o palco, o chão, o cenário, as construções, os
// personagens e a luz de uma fase, e desenha um quadro a partir do estado do jogo, como `Cena.quadro` faz na cena 2D.
// Só aparência: a simulação é a mesma, o que muda é quem desenha. Serve ao bench `?bench=mundo&cena=3d`.

import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import type { Entidade } from '../../entities/entidade';
import type { Tema } from '../../world/temas';
import { temLuzPropria } from '../../combat/luz-propria';
import { soloDaFase } from '../solo/solo-da-fase';
import { criarAtores3d } from './atores3d';
import { criarCenario3d } from './cenario3d';
import { criarChao3d } from './chao3d';
import { criarConstrucoes3d } from './construcoes3d';
import { celulasDaVista, meiaVista } from './escala';
import { criarLuz3d, type FonteDeLuz } from './luz3d';
import { criarObjetos3d } from './objetos3d';
import { criarPalco3d, type Palco3d } from './palco3d';

export interface OpcoesCena3d {
  host: HTMLElement;
  ctx: ContextoSimulacao;
  tema: Tema | null;
  /** Px do canvas do chão por px de mundo (a qualidade, como `soloEscala`). */
  escalaSolo: number;
  zoom: number;
  sombras: boolean;
}

export interface Cena3d {
  palco: Palco3d;
  /** Desenha o quadro com a câmera no `foco` (células). */
  quadro: (estado: EstadoJogo, posicao: (e: Entidade) => { x: number; y: number }, agoraMs: number, foco: { x: number; y: number }) => void;
  /** O que está montado e o custo do último quadro na GPU (contagens do three). */
  contagem: () => Record<string, number>;
  /** O chão à vista já está assado? */
  pronto: () => boolean;
  destruir: () => void;
}

export function criarCena3d(o: OpcoesCena3d): Cena3d {
  const { ctx } = o;
  const fase = ctx.fase;
  const palco = criarPalco3d(o.host, o.zoom);
  palco.renderer.shadowMap.enabled = o.sombras;
  const pxPorNivel = ctx.balance.relevo.pxPorNivel;
  const solo = soloDaFase(fase, o.tema, ctx.balance.visual, o.escalaSolo, null);
  const chao = criarChao3d(palco.cena, fase, solo, pxPorNivel, o.sombras);
  const cenario = criarCenario3d(palco.cena, fase, chao.altura, o.sombras);
  const cfg = ctx.balance.visual.paredeIso;
  const construcoes = criarConstrucoes3d(palco.cena, fase, pxPorNivel, cfg.altura, cfg.telhadoPerto, o.sombras);
  void solo.texturas.then((t) => { construcoes.pedra(t.get(solo.tema.parede) ?? null); });
  const atores = criarAtores3d(palco.renderer, palco.cena, palco.camera, o.sombras);
  const objetos = criarObjetos3d(palco.cena, o.sombras);
  const luz = criarLuz3d(palco.cena, fase.exterior ? ctx.balance.mundo.ciclo : null, o.sombras);
  const vis = ctx.balance.visual.luz;
  const doCenario: FonteDeLuz[] = (cenario?.luzes ?? []).map((l) => ({ x: l.x, y: l.y, z: l.z, cor: l.cor, forca: l.forca, raio: vis.raioTocha * 1.4 }));
  let vista: [number, number, number, number] = [0, 0, 0, 0];
  return {
    palco,
    quadro: (estado, posicao, agoraMs, foco) => {
      const h = chao.altura(foco.x, foco.y);
      const { largura, altura } = palco.tamanho();
      vista = celulasDaVista(foco.x + 0.5, foco.y + 0.5, largura, altura, palco.zoom);
      palco.seguir(foco.x + 0.5, foco.y + 0.5, h);
      chao.atualizar(vista);
      cenario?.atualizar(vista);
      construcoes.atualizar(vista, foco);
      atores.desenhar(estado, ctx, posicao, agoraMs, chao.altura, vista);
      // As tochas: as do cenário e as de quem carrega luz própria (a tocha do jogador, marco 43).
      const fontes = [...doCenario, ...objetos.desenhar(estado, chao.altura, vista)];
      for (const e of estado.entidades) {
        if (e.morto || !temLuzPropria(e)) continue;
        const p = posicao(e);
        fontes.push({ x: p.x + 0.5, y: p.y + 0.5, z: chao.altura(p.x, p.y) + 1.2, cor: 0xffb060, forca: 1.6, raio: vis.raioJogador * 1.3 });
      }
      const m = meiaVista(largura, altura, palco.zoom);
      luz.atualizar(agoraMs, foco.x + 0.5, foco.y + 0.5, h, Math.max(m.x, m.y), fontes);
      palco.desenhar();
    },
    contagem: () => {
      const info = palco.renderer.info;
      const c = chao.contagem();
      const s = cenario?.contagem() ?? { blocos: 0, instancias: 0 };
      const a = atores.contagem();
      return { chamadas: info.render.calls, triangulos: info.render.triangles, blocosChao: c.montados, blocosAssados: c.assados, blocosCenario: s.blocos, instancias: s.instancias, vivos: a.vivos, placas: a.placas, escuro: Math.round(luz.escuro() * 100) / 100 };
    },
    pronto: () => {
      const c = chao.contagem();
      return c.montados > 0 && c.assados >= c.montados;
    },
    destruir: () => {
      atores.destruir();
      objetos.destruir();
      luz.destruir();
      construcoes.destruir();
      cenario?.destruir();
      chao.destruir();
      palco.destruir();
    },
  };
}
