// As regiões da cena 3D do jogo (10/12/2026, D-221): o chão com relevo, o cenário e as construções de cada fase, num
// grupo deslocado para o canto dela. Uma fase comum (a campanha, a arena, uma sala de masmorra, uma região do Mundo
// por troca) é uma região só, no zero; o Mundo contínuo (marco 55, D-208) tem uma por região do atlas, montada quando a
// vista chega perto e solta quando se afasta, como ui/atlas-na-cena.ts faz na cena 2D.

import * as THREE from 'three';
import type { Balance } from '../../core/contexto';
import type { Fase } from '../../world/fase';
import type { Tema } from '../../world/temas';
import { soloDaFase } from '../solo/solo-da-fase';
import { criarCenario3d, criarModelosDoCenario, type Cenario3d } from './cenario3d';
import { criarChao3d, type Chao3d } from './chao3d';
import { criarConstrucoes3d, type Construcoes3d } from './construcoes3d';
import { criarAgua3d, type Agua3d } from './agua3d';
import { criarDescidas3d, type Descidas3d } from './descidas3d';
import { parar } from './parados';
import { criarEnfeites3d, type Enfeites3d } from './enfeites3d';
import type { FonteDeLuz } from './luz3d';
import { tipoEm } from '../../world/fase';
import { decoracaoDoTema } from '../decoracao-iso';
import { itensDoCenario, type ItemDoCenario } from '../cenario-iso';
import { retangulosDeFachada } from '../estruturas-iso';

/** Quantas células à frente do jogador (do lado da câmera) contam para o contorno. */
const FRENTE = 3;

/** As células com algo alto (parede, fachada, árvore ou rocha, telhado): o que pode cobrir quem está atrás. */
function celulasAltas(fase: Fase, itens: readonly ItemDoCenario[]): Uint8Array {
  const m = new Uint8Array(fase.largura * fase.altura);
  const marcar = (x: number, y: number) => {
    if (x >= 0 && y >= 0 && x < fase.largura && y < fase.altura) m[y * fase.largura + x] = 1;
  };
  for (let y = 0; y < fase.altura; y++) for (let x = 0; x < fase.largura; x++) if (tipoEm(fase, x, y) === 'parede') marcar(x, y);
  for (const it of itens) marcar(Math.round(it.x), Math.round(it.y));
  for (const r of retangulosDeFachada(fase)) for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) marcar(x, y);
  for (const t of fase.telhados ?? []) for (let y = t.y; y < t.y + t.altura; y++) for (let x = t.x; x < t.x + t.largura; x++) marcar(x, y);
  return m;
}

/** A região ganha a cena quando a vista chega a tantas células dela; perde quando se afasta o dobro. */
const MARGEM = 24;

type Vista = readonly [number, number, number, number];

/** Uma fase e o canto dela (células do atlas; 0, 0 fora do Mundo contínuo). */
export interface FonteDaRegiao {
  id: string;
  fase: Fase;
  tema: Tema | null;
  x: number;
  y: number;
}

interface Regiao3d {
  fonte: FonteDaRegiao;
  grupo: THREE.Group;
  chao: Chao3d;
  cenario: Cenario3d | null;
  construcoes: Construcoes3d | null;
  etapas: (() => void)[];
  descidas: Descidas3d | null;
  enfeites: Enfeites3d | null;
  luzes: FonteDeLuz[];
  itens: ItemDoCenario[];
  altas: Uint8Array | null;
  agua: Agua3d | null;
}

export interface Regioes3d {
  /** As árvores que mudam de lugar compartilham a malha da mata. */
  modelo: ReturnType<typeof criarModelosDoCenario>['modelo'];
  /** Monta as perto da vista (células do atlas), solta as longe e atualiza o que está à vista. */
  atualizar: (vista: Vista, jogador: { x: number; y: number } | null, agoraMs: number) => void;
  /** As luzes do cenário (as tochas e as fogueiras das receitas) das regiões montadas, no atlas. */
  juntarLuzes: (destino: FonteDeLuz[]) => void;
  pronto: () => boolean;
  /** Há algo alto na frente de (x, y) (células do atlas), do lado da câmera? (o contorno só é desenhado então) */
  cobre: (x: number, y: number) => boolean;
  /** 12/12/2026: quem está em (x, y) (células do atlas) fica escondido sob um telhado fechado? */
  oculto: (x: number, y: number) => boolean;
  contagem: () => { regioes: number; blocosChao: number; blocosAssados: number; blocosCenario: number; instancias: number };
  destruir: () => void;
}

export interface MeiosDasRegioes {
  fontesOcultas?: import('../fontes-ocultas').FontesOcultas | undefined;
  balance: Balance;
  escalaSolo: number;
  sombras: boolean;
  /** O raio da luz das tochas do cenário (células). */
  raioTocha: number;
  /** Os enfeites que quebram (vêm do estado, desenhados pela cena 2D). */
  quebraveis: ReadonlySet<string>;
}

export function criarRegioes3d(cena: THREE.Scene, m: MeiosDasRegioes, fontes: () => Iterable<FonteDaRegiao>): Regioes3d {
  const regioes = new Map<string, Regiao3d>();
  const modelos = criarModelosDoCenario();
  const vistos = new Set<string>();
  let ultimoQuadro = Number.NaN;
  let ultimaDescida = Number.NaN;
  let pendente = false;
  const pxPorNivel = m.balance.relevo.pxPorNivel;
  const cfg = m.balance.visual.paredeIso;
  const montar = (f: FonteDaRegiao): Regiao3d => {
    const grupo = new THREE.Group();
    grupo.name = `regiao-3d-${f.id}`;
    grupo.position.set(f.x, 0, f.y);
    parar(grupo);
    cena.add(grupo);
    const solo = soloDaFase(f.fase, f.tema, m.balance.visual, m.escalaSolo, null);
    const chao = criarChao3d(grupo, f.fase, solo, pxPorNivel, m.sombras);
    const r: Regiao3d = {
      fonte: f, grupo, chao, cenario: null, construcoes: null, descidas: null,
      enfeites: null, luzes: [], itens: [], altas: null, agua: null, etapas: [],
    };
    // Primeiro o piso. As próximas etapas só existem enquanto esta região estiver perto.
    r.etapas.push(
      () => {
        r.construcoes = criarConstrucoes3d(grupo, f.fase, pxPorNivel, cfg.altura, cfg.telhadoPerto, m.sombras);
        void solo.texturas.then((t) => { r.construcoes?.pedra(t.get(solo.tema.parede) ?? null); });
      },
      () => {
        const decoracao = decoracaoDoTema(f.fase, f.tema, m.quebraveis);
        r.itens = itensDoCenario(f.fase, decoracao.pecas);
        r.altas = null;
        r.cenario = criarCenario3d(grupo, f.fase, chao.altura, m.sombras, r.itens, modelos, m.fontesOcultas, f.x, f.y);
        for (const l of r.cenario?.luzes ?? []) r.luzes.push({ ...l, x: l.x + f.x, y: l.y + f.y, raio: m.raioTocha });
        r.etapas.push(() => { r.enfeites = criarEnfeites3d(grupo, decoracao.enfeites, f.tema, chao.altura); });
      },
      () => {
        r.descidas = criarDescidas3d(grupo, f.fase, pxPorNivel, m.sombras, m.raioTocha);
      },
      () => { r.agua = criarAgua3d(grupo, f.fase, pxPorNivel); },
    );
    return r;
  };
  const soltar = (r: Regiao3d) => {
    r.etapas.length = 0;
    r.construcoes?.destruir();
    r.construcoes = null;
    r.agua?.destruir();
    r.descidas?.destruir();
    r.enfeites?.destruir();
    r.cenario?.destruir();
    r.chao.destruir();
    cena.remove(r.grupo);
  };
  const perto = (f: FonteDaRegiao, [x0, y0, x1, y1]: Vista, folga: number) =>
    f.x + f.fase.largura > x0 - folga && f.x < x1 + folga && f.y + f.fase.altura > y0 - folga && f.y < y1 + folga;
  return {
    modelo: modelos.modelo,
    atualizar: (vista, jogador, agoraMs) => {
      // Todas as vistas da Party dividem uma etapa por quadro, inclusive ao cruzar uma borda.
      const novoQuadro = agoraMs !== ultimoQuadro;
      ultimoQuadro = agoraMs;
      if (novoQuadro) modelos.iniciarQuadro();
      vistos.clear();
      let proxima: FonteDaRegiao | null = null;
      let prioridade = Infinity;
      for (const f of fontes()) {
        vistos.add(f.id);
        const r = regioes.get(f.id);
        if (r && (r.fonte.fase !== f.fase || !perto(f, vista, MARGEM * 2))) {
          soltar(r);
          regioes.delete(f.id);
        }
        if (!perto(f, vista, MARGEM) || regioes.get(f.id)?.etapas.length === 0) continue;
        const aqui = jogador && jogador.x >= f.x && jogador.y >= f.y && jogador.x < f.x + f.fase.largura && jogador.y < f.y + f.fase.altura;
        const peso = (aqui ? 0 : perto(f, vista, 0) ? 2 : 4) + (regioes.has(f.id) ? 1 : 0);
        if (peso < prioridade) {
          prioridade = peso;
          proxima = f;
        }
      }
      pendente = proxima !== null;
      if (novoQuadro && proxima) {
        const r = regioes.get(proxima.id);
        if (r) r.etapas.shift()?.();
        else regioes.set(proxima.id, montar(proxima));
      }
      for (const [id, r] of regioes) {
        if (!vistos.has(id)) {
          soltar(r);
          regioes.delete(id);
          continue;
        }
        const { x, y } = r.fonte;
        const local: Vista = [vista[0] - x, vista[1] - y, vista[2] - x, vista[3] - y];
        if (ultimaDescida !== agoraMs && r.descidas?.atualizar(local, r.luzes, x, y)) ultimaDescida = agoraMs;
        r.chao.atualizar(local);
        r.cenario?.atualizar(local);
        r.construcoes?.atualizar(local, jogador ? { x: jogador.x - x, y: jogador.y - y } : null);
      }
    },
    juntarLuzes: (destino) => {
      for (const r of regioes.values()) for (const luz of r.luzes) destino.push(luz);
    },
    oculto: (x, y) => {
      for (const r of regioes.values()) {
        const lx = x - r.fonte.x;
        const ly = y - r.fonte.y;
        if (lx >= 0 && ly >= 0 && lx < r.fonte.fase.largura && ly < r.fonte.fase.altura) return r.construcoes?.oculto(lx, ly) ?? false;
      }
      return false;
    },
    cobre: (x, y) => {
      const cx = Math.round(x);
      const cy = Math.round(y);
      for (const r of regioes.values()) {
        const { fase } = r.fonte;
        const lx = cx - r.fonte.x;
        const ly = cy - r.fonte.y;
        if (lx < -FRENTE || ly < -FRENTE || lx >= fase.largura || ly >= fase.altura) continue;
        if (!r.itens.length && r.etapas.length) continue;
        r.altas ??= celulasAltas(fase, r.itens);
        for (let j = 0; j <= FRENTE; j++) {
          for (let i = 0; i <= FRENTE; i++) {
            const qx = lx + i;
            const qy = ly + j;
            if (qx >= 0 && qy >= 0 && qx < fase.largura && qy < fase.altura && r.altas[qy * fase.largura + qx] === 1) return true;
          }
        }
      }
      return false;
    },
    pronto: () => !pendente && [...regioes.values()].every((r) => {
      const c = r.chao.contagem();
      return c.assados >= c.montados;
    }) && regioes.size > 0,
    contagem: () => {
      let blocosChao = 0;
      let blocosAssados = 0;
      let blocosCenario = 0;
      let instancias = 0;
      for (const r of regioes.values()) {
        const c = r.chao.contagem();
        const s = r.cenario?.contagem() ?? { blocos: 0, instancias: 0 };
        blocosChao += c.montados;
        blocosAssados += c.assados;
        blocosCenario += s.blocos;
        instancias += s.instancias;
      }
      return { regioes: regioes.size, blocosChao, blocosAssados, blocosCenario, instancias };
    },
    destruir: () => {
      for (const r of regioes.values()) soltar(r);
      regioes.clear();
      modelos.destruir();
    },
  };
}
