// Marco 55 (26/11/2026, D-208): o Mundo contínuo na página. Um só por página (sobrevive à ida a uma masmorra e à
// volta): o atlas do cliente (mundo/atlas-cliente.ts), o trabalhador que gera as regiões (plataforma/gerador-remoto.ts),
// a primeira a de onde o jogador está, e o desenho delas na cena (ui/atlas-na-cena.ts). O terreno é contínuo.
// Estrelas, guia, lápide e Portal temporário guardam o ponto na área da região.

import type { Conteudo } from '../core/conteudo';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { criarAtlasDoCliente, type AtlasDoCliente } from '../mundo/atlas-cliente';
import type { Reino } from '../mundo/reino';
import { zonaEm } from '../mundo/zonas';
import type { ModoDeJogo } from '../modos/modo';
import { criarGeradorDeRegioes, type GeradorDeRegioes } from '../plataforma/gerador-remoto';
import { desenhoDoAtlas, type DesenhoDoAtlas } from './atlas-na-cena';

export interface MundoContinuoNaTela {
  readonly atlas: AtlasDoCliente;
  readonly desenho: DesenhoDoAtlas;
  /** Espera chegar a região do ponto (do atlas); false se não chegou no prazo. */
  esperarRegiao: (x: number, y: number, prazoMs: number, motivo?: 'mapa') => Promise<boolean>;
  /** O jogador andou: quando muda de área, as regiões são pedidas de novo na ordem de onde ele está. */
  seguir: (x: number, y: number) => void;
  /** Pede também o entorno ao explorar longe da câmera. null solta essa vizinhança. */
  observarMapa: (centro: { x: number; y: number } | null) => void;
  /** O lugar da zona do ponto (`regiao:<id>`), ou null fora de toda zona. */
  zonaDe: (x: number, y: number) => string | null;
  /** O ponto do atlas nas coordenadas da área da zona dele. */
  naRegiao: (x: number, y: number) => { lugar: string; x: number; y: number } | null;
  /** O contexto da região (`regiao:<id>`) já chegada, com a fase em coordenadas da área. */
  ctxDaRegiao: (lugar: string) => ContextoSimulacao | null;
  /** O canto da área da região no atlas (a área sem o deslocamento do reino, `dx`/`dy`). */
  areaDe: (lugar: string) => { x: number; y: number; dx: number; dy: number } | null;
  /** O estado com as posições na área da região (para o mapa dela). */
  estadoNaRegiao: (estado: EstadoJogo | null, lugar: string) => EstadoJogo | null;
  /** 07/12/2026 (D-219): quanto o carimbo de cada região que chega levou (o relatório `?perf=1`). */
  aoMedirRegiao: ((regiaoId: string, ms: number) => void) | null;
}

export type PontoDeAcampamento = import('../mundo/painel-acampamentos').IdentificacaoCamp & { barraca?: true; abrir?: () => void; regiao: string; x: number; y: number };

export function acampamentosNoMapa(pontos: readonly PontoDeAcampamento[], atlas: Pick<MundoContinuoNaTela, 'areaDe'> | null): readonly PontoDeAcampamento[] {
  if (!atlas) return pontos;
  return pontos.map(p => {
    const area = atlas.areaDe(`regiao:${p.regiao}`);
    return area ? { ...p, x: p.x + area.dx, y: p.y + area.dy } : p;
  });
}

export function marcarLocalDeMissao(orientacao: import('./orientacao-mundo').OrientacaoMundo, nome: string, alvo: string | null, atual: string, jogador: { x: number; y: number } | undefined, mundo: MundoContinuoNaTela | null): void {
  const area = mundo?.areaDe(atual);
  const ponto = !alvo && jogador ? { x: jogador.x - (area?.x ?? 0), y: jogador.y - (area?.y ?? 0) } : undefined;
  orientacao.definir({ lugar: alvo ?? atual, nome, ...(ponto && { ponto }) });
}

export async function carregarTerrenoDoMapa(mundo: MundoContinuoNaTela, id: string, espera: number): Promise<ContextoSimulacao | null> {
  const area = mundo.atlas.atlas.areas.get(id.slice('regiao:'.length));
  if (area && !mundo.ctxDaRegiao(id)) await mundo.esperarRegiao(area.x + area.largura / 2, area.y + area.altura / 2, espera, 'mapa');
  return mundo.ctxDaRegiao(id);
}

let unico: MundoContinuoNaTela | null = null;

export function mundoContinuoNaTela(conteudo: Conteudo, reino: Reino, modo: ModoDeJogo): MundoContinuoNaTela {
  if (unico) return unico;
  const atlas = criarAtlasDoCliente(conteudo, reino, modo);
  const esperando: { id: string; feito: () => void }[] = [];
  const desejadas = new Set<string>();
  let vizinhas: string[] = [];
  let mapa: string | null = null;
  let entorno: string[] = [];
  const party = new Map<string, string>();
  const gerador: GeradorDeRegioes = criarGeradorDeRegioes(reino, atlas.atlas, (regiaoId, ex, fase) => {
    if (ex && desejadas.has(regiaoId)) {
      const inicio = performance.now();
      atlas.receber(regiaoId, ex, fase);
      unico?.aoMedirRegiao?.(regiaoId, performance.now() - inicio);
    }
    for (let i = esperando.length - 1; i >= 0; i--) {
      const w = esperando[i];
      if (w?.id !== regiaoId) continue;
      esperando.splice(i, 1);
      w.feito();
    }
  });
  // O mapa pode consultar uma região distante sem mudar a vizinhança do jogador.
  // Uma câmera da Party também precisa de chão quando o aliado sai dessa vizinhança.
  const atualizarPedidos = () => {
    desejadas.clear();
    if (vizinhas[0]) desejadas.add(vizinhas[0]);
    for (const w of esperando) desejadas.add(w.id);
    if (mapa) desejadas.add(mapa);
    for (const id of party.values()) desejadas.add(id);
    for (const id of vizinhas) desejadas.add(id);
    for (const id of entorno) desejadas.add(id);
    for (const id of party.values()) {
      if (vizinhas[0] === id) continue;
      const a = atlas.atlas.areas.get(id);
      if (a) for (const v of atlas.ordemDePedido(a.x, a.y)) desejadas.add(v);
    }
    atlas.manter(desejadas);
    gerador.pedir([...desejadas].filter(id => !atlas.regioes.has(id)));
  };
  const acompanharParty: DesenhoDoAtlas['acompanharParty'] = (aliados) => {
    if (!aliados.length && !party.size) return;
    let mudou = false;
    for (const id of party.keys()) if (!aliados.some(e => e.id === id)) {
      party.delete(id);
      mudou = true;
    }
    for (const e of aliados) {
      const area = atlas.areaEm(e.x, e.y);
      if (area && party.get(e.id) !== area) {
        party.set(e.id, area);
        mudou = true;
      }
    }
    if (mudou) atualizarPedidos();
  };
  let areaAtual: string | null = null;
  const seguir = (x: number, y: number) => {
    const a = atlas.areaEm(x, y);
    if (!a || a === areaAtual) return;
    areaAtual = a;
    vizinhas = atlas.ordemDePedido(x, y);
    mapa = null;
    atualizarPedidos();
  };
  const idDe = (lugar: string) => (lugar.startsWith('regiao:') ? lugar.slice('regiao:'.length) : null);
  const areaDe = (lugar: string) => {
    const id = idDe(lugar);
    return id ? (atlas.atlas.areas.get(id) ?? null) : null;
  };
  const mover = <T extends { x: number; y: number }>(o: T, dx: number, dy: number): T => ({ ...o, x: o.x - dx, y: o.y - dy });
  let ultimoEstado: { de: EstadoJogo; lugar: string; para: EstadoJogo } | null = null;
  unico = {
    aoMedirRegiao: null,
    atlas,
    desenho: desenhoDoAtlas(atlas, acompanharParty),
    esperarRegiao: (x, y, prazoMs, motivo) => {
      const id = atlas.areaEm(x, y);
      if (!id) return Promise.resolve(false);
      if (motivo === 'mapa') mapa = id;
      else seguir(x, y);
      if (atlas.regioes.has(id)) return Promise.resolve(true);
      return new Promise<boolean>((resolver) => {
        const prazo = setTimeout(() => {
          const i = esperando.indexOf(w);
          if (i >= 0) esperando.splice(i, 1);
          if (mapa === id) mapa = null;
          atualizarPedidos();
          resolver(false);
        }, prazoMs);
        const w = { id, feito: () => { clearTimeout(prazo); resolver(atlas.regioes.has(id)); } };
        esperando.push(w);
        atualizarPedidos();
      });
    },
    seguir,
    observarMapa(centro) {
      const id = centro && atlas.areaEm(centro.x, centro.y);
      if (centro && id && id === entorno[0]) return;
      if (!centro && !entorno.length && !mapa) return;
      entorno = centro && id ? atlas.ordemDePedido(centro.x, centro.y) : [];
      mapa = null;
      atualizarPedidos();
    },
    zonaDe: (x, y) => {
      const z = zonaEm(atlas.zonas, x, y);
      return z ? `regiao:${z}` : null;
    },
    naRegiao: (x, y) => {
      const z = zonaEm(atlas.zonas, x, y);
      const a = z ? atlas.atlas.areas.get(z) : undefined;
      return z && a ? { lugar: `regiao:${z}`, x: x - a.x, y: y - a.y } : null;
    },
    ctxDaRegiao: (lugar) => {
      const id = idDe(lugar);
      return id ? (atlas.regioes.get(id)?.ctx ?? null) : null;
    },
    areaDe,
    estadoNaRegiao: (estado, lugar) => {
      const a = areaDe(lugar);
      if (!estado || !a) return estado;
      if (ultimoEstado?.de === estado && ultimoEstado.lugar === lugar) return ultimoEstado.para;
      const para: EstadoJogo = {
        ...estado,
        entidades: estado.entidades.map((e) => mover(e, a.x, a.y)),
        objetos: estado.objetos.map((o) => mover(o, a.x, a.y)),
      };
      ultimoEstado = { de: estado, lugar, para };
      return para;
    },
  };
  return unico;
}
