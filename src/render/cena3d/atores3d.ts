// Os personagens da cena 3D (protótipo, 09/12/2026, D-220). Quem tem modelo em tempo real (as classes, as skins, os
// chefes, as feras e, pela chave `filo:`, as criaturas de Filo) entra na cena pelo elenco vivo (vivos/elenco-vivo.ts),
// o mesmo do palco dos jogadores, no lugar dele no mundo; quem só tem o atlas pré-renderizado vira uma placa com o
// quadro dele (a direção e o quadro como em render/sprites.ts). O estado do corpo é o essencial (parado, andar,
// conjurar, morte); o golpe com a carga e a volta, as auras, as barras e os rótulos ficam de fora do protótipo.

import * as THREE from 'three';
import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import type { Entidade } from '../../entities/entidade';
import { equipamento3d } from '../adornos';
import { atlasDe, existeArma3d, existeAtlas, urlDoAtlas } from '../personagens-3d';
import { direcaoDoAngulo, quadroDoEstado, type EstadoPersonagem } from '../quadros-personagem';
import { chaveDaSkin, chaveDoChefe } from '../vivos/classes-vivas';
import { ElencoVivo, type Ator } from '../vivos/elenco-vivo';
import { pedidoVivo } from '../vivos/pedido-vivo';

/** Quanto tempo depois do último passo o corpo ainda anda (ms), como sprites.ts. */
const ANDANDO_MS = 120;

interface Corpo {
  ator: Ator | null;
  placa: THREE.Sprite | null;
  textura: THREE.Texture | null;
  modelo: string;
  ultimoX: number;
  ultimoY: number;
  angulo: number;
  andandoAteMs: number;
  morteDesdeMs: number;
  visto: boolean;
  /** A sombra já foi ligada nas malhas do ator (depois da primeira veste). */
  sombraPosta: boolean;
  /** Quadros seguidos fora da vista (o corpo é solto depois de `ESQUECER_APOS`, como o palco vivo). */
  fora: number;
}

/** Quadros fora da vista até o corpo ser solto (volta a ser montado quando reaparece). */
const ESQUECER_APOS = 60;

export interface Atores3d {
  /** Põe cada entidade no lugar dela (células) com o chão `altura`. */
  /** Só quem está na `vista` (retângulo de células) é desenhado; os de fora somem e, depois de um tempo, são soltos. */
  desenhar: (estado: EstadoJogo, ctx: ContextoSimulacao, posicao: (e: Entidade) => { x: number; y: number }, agoraMs: number, altura: (x: number, y: number) => number, vista: readonly [number, number, number, number]) => void;
  contagem: () => { vivos: number; placas: number };
  destruir: () => void;
}

/** O modelo do atlas da entidade (o mesmo critério de `fonteDe` em sprites.ts, sem as trocas visuais). */
function modeloDe(e: Entidade, ctx: ContextoSimulacao): string {
  const classe = ctx.conteudo.classes.get(e.classeId ?? e.bolsa?.classeId ?? '')?.modelo;
  return e.invocacao?.modeloOriginal ?? ctx.conteudo.presets.get(e.preset)?.modelo ?? (e.arquetipo === 'jogador' ? (classe ?? 'aventureiro') : '');
}

export function criarAtores3d(renderer: THREE.WebGLRenderer, cena: THREE.Scene, camera: THREE.Camera, sombras: boolean): Atores3d {
  const elenco = new ElencoVivo(renderer, cena, camera);
  const corpos = new Map<string, Corpo>();
  const atlas = new Map<string, THREE.Texture | 'carregando'>();
  const carregador = new THREE.TextureLoader();
  const origem = new THREE.Vector3();
  const atlasDoModelo = (nome: string): THREE.Texture | null => {
    const t = atlas.get(nome);
    if (t) return t === 'carregando' ? null : t;
    const url = urlDoAtlas(nome);
    if (!url) return null;
    atlas.set(nome, 'carregando');
    void url.then((u) => carregador.loadAsync(u)).then((tx) => {
      tx.colorSpace = THREE.SRGBColorSpace;
      atlas.set(nome, tx);
    });
    return null;
  };
  const soltar = (c: Corpo) => {
    if (c.ator) elenco.soltar(c.ator);
    if (c.placa) {
      cena.remove(c.placa);
      c.placa.material.dispose();
    }
    c.textura?.dispose();
  };

  /** A placa do atlas: o quadro do estado na direção do rumo (como Figura3d em sprites.ts). */
  const desenharPlaca = (c: Corpo, nome: string, estado: EstadoPersonagem, tempoMs: number, x: number, y: number, h: number) => {
    const e = atlasDe(nome);
    const base = atlasDoModelo(nome);
    if (!e || !base) return;
    if (!c.placa || !c.textura) {
      c.textura = base.clone();
      c.textura.needsUpdate = true;
      c.placa = new THREE.Sprite(new THREE.SpriteMaterial({ map: c.textura, alphaTest: 0.4 }));
      cena.add(c.placa);
    }
    const faixa = e.estados[estado] ?? e.estados.parado ?? { inicio: 0, n: 1 };
    const coluna = faixa.inicio + quadroDoEstado(estado, faixa.n, tempoMs, 0);
    const porFaixa = e.faixa ?? e.colunas;
    const imagem = base.image as { width: number; height: number };
    const larguraPx = imagem.width;
    const alturaPx = imagem.height;
    const px = (coluna % porFaixa) * e.quadroL;
    const py = (Math.floor(coluna / porFaixa) * 8 + direcaoDoAngulo(c.angulo)) * e.quadroA;
    c.textura.repeat.set(e.quadroL / larguraPx, e.quadroA / alturaPx);
    c.textura.offset.set(px / larguraPx, 1 - (py + e.quadroA) / alturaPx);
    c.placa.center.set(e.ancoraX / e.quadroL, 1 - e.ancoraY / e.quadroA);
    c.placa.scale.set(e.quadroL / e.pxCelula, e.quadroA / e.pxCelula, 1);
    c.placa.position.set(x, h, y);
  };

  let vivos = 0;
  let placas = 0;
  return {
    desenhar: (estado, ctx, posicao, agoraMs, altura, [vx0, vy0, vx1, vy1]) => {
      for (const c of corpos.values()) c.visto = false;
      vivos = 0;
      placas = 0;
      for (const e of estado.entidades) {
        const nome = modeloDe(e, ctx);
        if (!nome) continue;
        let c = corpos.get(e.id);
        if (!c) {
          c = { ator: null, placa: null, textura: null, modelo: '', ultimoX: e.px, ultimoY: e.py, angulo: Math.PI / 4, andandoAteMs: 0, morteDesdeMs: -1, visto: true, sombraPosta: false, fora: 0 };
          corpos.set(e.id, c);
        }
        c.visto = true;
        const dx = e.px - c.ultimoX;
        const dy = e.py - c.ultimoY;
        if (dx * dx + dy * dy > 1e-6) {
          c.angulo = Math.atan2(dy, dx);
          c.andandoAteMs = agoraMs + ANDANDO_MS;
        }
        if (e.acao) c.angulo = Math.atan2(e.acao.alvoY - e.py, e.acao.alvoX - e.px) || c.angulo;
        c.ultimoX = e.px;
        c.ultimoY = e.py;
        if (e.morto) {
          if (c.morteDesdeMs < 0) c.morteDesdeMs = agoraMs;
        } else c.morteDesdeMs = -1;
        const estadoDoCorpo: EstadoPersonagem = e.morto ? 'morte' : e.acao ? 'conjurar' : agoraMs < c.andandoAteMs ? 'andar' : 'parado';
        const tempo = e.morto ? agoraMs - c.morteDesdeMs : agoraMs;
        const p = posicao(e);
        // D-220: fora da vista, nem pose nem desenho (a cena 2D faz o mesmo com `longeDaVista`).
        if (p.x < vx0 || p.y < vy0 || p.x > vx1 || p.y > vy1) {
          if (c.ator) c.ator.raiz.visible = false;
          if (c.placa) c.placa.visible = false;
          if (++c.fora > ESQUECER_APOS) {
            soltar(c);
            c.ator = null;
            c.placa = null;
            c.textura = null;
            c.modelo = '';
            c.fora = 0;
          }
          continue;
        }
        c.fora = 0;
        if (c.placa) c.placa.visible = true;
        const x = p.x + 0.5;
        const y = p.y + 0.5;
        const h = altura(p.x, p.y);
        // O modelo vivo: o do chefe, a skin, a classe ou a criatura de Filo.
        const chave = (e.arquetipo === 'boss' ? chaveDoChefe(e.preset) : null) ?? chaveDaSkin(e.aparencia?.skin, nome) ?? (elenco.suporta(nome) ? nome : elenco.suporta(`filo:${nome}`) ? `filo:${nome}` : null);
        const base = chave ? elenco.base(chave) : null;
        if (chave && base) {
          if (c.placa) {
            soltar(c);
            c.placa = null;
            c.textura = null;
          }
          if (!c.ator || c.modelo !== chave) {
            if (c.ator) elenco.soltar(c.ator);
            c.ator = elenco.novoAtor(base);
            c.modelo = chave;
            c.sombraPosta = false;
          }
          const fracao = estadoDoCorpo === 'conjurar' && e.acao ? Math.min(1, Math.max(0, (estado.tick - e.acao.inicioTick) / Math.max(1, e.acao.lancamentoTick - e.acao.inicioTick))) : 0;
          const pedido = pedidoVivo(e.id, chave, e.aparencia, equipamento3d(nome, e.aparencia ?? null, existeArma3d, existeAtlas), estadoDoCorpo, tempo, fracao, c.angulo);
          elenco.atualizar(c.ator, pedido, origem.set(x, h, y));
          c.ator.raiz.visible = true;
          if (!c.sombraPosta) {
            c.ator.raiz.traverse((m) => { m.castShadow = sombras; });
            c.sombraPosta = true;
          }
          vivos++;
          continue;
        }
        if (existeAtlas(nome)) {
          desenharPlaca(c, nome, estadoDoCorpo, tempo, x, y, h);
          if (c.placa) placas++;
        }
      }
      for (const [id, c] of corpos) {
        if (c.visto) continue;
        soltar(c);
        corpos.delete(id);
      }
    },
    contagem: () => ({ vivos, placas }),
    destruir: () => {
      for (const c of corpos.values()) soltar(c);
      corpos.clear();
      for (const t of atlas.values()) if (t !== 'carregando') t.dispose();
      elenco.destruir();
    },
  };
}
