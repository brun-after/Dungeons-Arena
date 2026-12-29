// Marco 57 (28/11/2026, D-210): o subsolo do Mundo. Todo andar de toda masmorra e todo covil sai inteiro (contínuo, a
// pé de ponta a ponta pelo relevo), com as escadarias no lugar; o esboço é o mesmo para a mesma semente; e a escadaria
// de entrada de cada estrutura à vista cabe na área da região sem invadir a vila nem outra estrutura.

import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { montarPeca } from '../../src/render/procedural/descidas';
import { Quadro } from '../../src/render/procedural/descidas-pecas';
import { describe, expect, it } from 'vitest';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { modoPorId } from '../../src/core/conteudo';
import { andaresDe, pedidoDoAndar } from '../../src/mundo/andares';
import { montarAtlas } from '../../src/mundo/atlas';
import { escadariaDaEntrada } from '../../src/mundo/entradas';
import { lerLugar, montarLugar } from '../../src/mundo/lugares';
import { reinoDoConteudo } from '../../src/mundo/reino';
import { alcancaveis } from '../../src/world/navegacao';
import { nomeDaPeca, pegadaDaPeca } from '../../src/world/pecas-de-descida';
import CATALOGO_DESCIDAS from '../../src/assets/descidas/catalogo.json';
import { DT_MS } from '../../src/core/loop';
import { criarEstado } from '../../src/core/estado';
import type { ContextoSimulacao } from '../../src/core/contexto';
import { definirDirecao, integrarEntidade } from '../../src/world/movimento';
import { naSaidaAberta } from '../../src/world/portas';
import { criarJogador } from '../../src/entities/fabrica';
import { type Escadaria, alturaDoPasso, patamares, celulasDaEscadaria, centroDoPasso, escadariaDoPapel } from '../../src/world/escadaria';
import { passavel, type Fase } from '../../src/world/fase';
import { esbocarAndar } from '../../src/world/subsolo/andar';
import { decoracoesDaFase } from '../../src/world/decoracao';
import { CONTEUDO } from '../apoio/fases';

const REINO = reinoDoConteudo(CONTEUDO);
const MODO = modoPorId(CONTEUDO, 'mundo');
const REGRAS = BALANCE_PADRAO.mundo.andares;

function alcance(f: Fase, de: { x: number; y: number }): Set<number> {
  const visto = new Set([de.y * f.largura + de.x]);
  const fila = [de];
  const h = (x: number, y: number) => f.alturas?.[y * f.largura + x] ?? 0;
  for (let i = 0; i < fila.length; i++) {
    const c = fila[i] as { x: number; y: number };
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const x = c.x + dx;
      const y = c.y + dy;
      const k = y * f.largura + x;
      if (visto.has(k) || !passavel(f, x, y) || h(x, y) - h(c.x, c.y) > BALANCE_PADRAO.relevo.muroAltoMax) continue;
      visto.add(k);
      fila.push({ x, y });
    }
  }
  return visto;
}

/** Percorre de verdade a faixa central nos dois sentidos, sem salto ou escalada. */
function percorrer(ctx: ContextoSimulacao, e: Escadaria): void {
  const classe = CONTEUDO.classes.get('aventureiro');
  if (!classe) throw Error('classe');
  const fim = e.papel === 'interna' ? e.comprimento : e.comprimento - 1;
  for (const sinal of [1, -1]) {
    const de = centroDoPasso(e, sinal === 1 ? -1 : fim);
    const ate = centroDoPasso(e, sinal === 1 ? fim : -1);
    const estado = criarEstado({ semente: 1, faseId: ctx.fase.id });
    const j = criarJogador(classe, 'j', de.x, de.y, ctx.balance);
    estado.entidades.push(j);
    definirDirecao(j, 'parado', 1000 * sinal * e.dx, 1000 * sinal * e.dy);
    while ((j.x !== ate.x || j.y !== ate.y) && estado.tick < 600 && !j.escalada) {
      integrarEntidade(j, estado, ctx, [], DT_MS);
      estado.tick++;
    }
    expect([j.x, j.y], `${ctx.fase.id} ${e.papel} sentido ${sinal}`).toEqual([ate.x, ate.y]);
  }
}

function conferirAndar(id: string): void {
  const lugar = lerLugar(REINO, id);
  if (!lugar) throw new Error(`${id} não existe`);
  const { ctx, estado } = montarLugar(CONTEUDO, REINO, lugar, MODO);
  const f = ctx.fase;
  const spawn = f.spawns[0];
  if (!spawn) throw new Error(`${id} sem chegada`);
  const alcancadas = alcance(f, spawn);
  let andaveis = 0;
  for (let y = 0; y < f.altura; y++) for (let x = 0; x < f.largura; x++) if (passavel(f, x, y)) andaveis++;
  expect(alcancadas.size, `${id}: chão fora de alcance`).toBe(andaveis);
  expect(escadariaDoPapel(f.escadarias, 'chegada'), `${id}: sem chegada`).toBeDefined();
  // Nenhum enfeite (caixote, carrinho, vaso) em cima de uma escadaria.
  const nasEscadas = new Set((f.escadarias ?? []).flatMap((e) => celulasDaEscadaria(e).map((c) => c.y * f.largura + c.x)));
  for (const d of decoracoesDaFase(f, f.tema ? (CONTEUDO.temas.get(f.tema) ?? null) : null)) expect(nasEscadas.has(d.y * f.largura + d.x), `${id}: enfeite ${d.tipo} em (${String(d.x)}, ${String(d.y)}) sobre degraus`).toBe(false);
  const reservadas = new Set<number>();
  for (const e of f.escadarias ?? []) {
    percorrer(ctx, e);
    const conferir = (x: number, y: number, h: number) => {
      const k = y * f.largura + x;
      if (reservadas.has(k) || !passavel(f, x, y) || f.alturas?.[k] !== h) throw Error(`${id}: ${e.papel} obstruída ou desnivelada em ${x},${y}`);
      reservadas.add(k);
    };
    for (const c of celulasDaEscadaria(e)) conferir(c.x, c.y, alturaDoPasso(e, c.passo));
    for (const [i, c] of patamares(e).entries()) conferir(c.x, c.y, i < e.largura ? e.chao : e.fim);
    if (e.papel === 'saida' && f.portaSaida?.tranca === 'boss') {
      const classe = CONTEUDO.classes.get('aventureiro');
      if (!classe) throw Error('classe');
      for (const c of celulasDaEscadaria(e).filter(c => c.passo === e.comprimento - 1)) {
        const j = criarJogador(classe, 'j', c.x, c.y, ctx.balance);
        estado.saidaAberta = false;
        expect(naSaidaAberta(estado, ctx, j)).toBe(false);
        estado.saidaAberta = true;
        expect(naSaidaAberta(estado, ctx, j)).toBe(true);
      }
    }
    if (e.papel === 'interna') continue;
    const fim = centroDoPasso(e, e.comprimento - 1);
    expect(alcancadas.has(fim.y * f.largura + fim.x), `${id}: fim da ${e.papel} fora de alcance`).toBe(true);
  }
}

describe('subsolo do Mundo', () => {
  it('todo andar de toda masmorra e todo covil é contínuo e alcança as escadarias', () => {
    for (const m of REINO.masmorras) {
      for (let n = 1; n <= andaresDe(m); n++) conferirAndar(n === 1 ? `masmorra:${m.id}` : `masmorra:${m.id}:${String(n)}`);
    }
    for (const c of REINO.covis) conferirAndar(`covil:${c.id}`);
  }, 120_000);

  it('o esboço é o mesmo para a mesma semente e muda com ela', () => {
    for (const tipo of ['caverna', 'cripta'] as const) {
      const pedido = (semente: number) => pedidoDoAndar(REGRAS, { tipo, torre: false, numero: 1, total: 2, semente, salas: 6 });
      const a = esbocarAndar(pedido(7), REGRAS.subsolo);
      const b = esbocarAndar(pedido(7), REGRAS.subsolo);
      const c = esbocarAndar(pedido(8), REGRAS.subsolo);
      expect(b.grade).toEqual(a.grade);
      expect(Array.from(b.alturas)).toEqual(Array.from(a.alturas));
      expect(b.escadarias).toEqual(a.escadarias);
      expect(c.grade).not.toEqual(a.grade);
    }
  });

  it.each([4, 5])('a torre de altura %i mostra o vão escuro acima do último degrau', altura => {
    const esc = escadariaDaEntrada({ tipo: 'torre', id: 'torre', escondida: false, largura: 5, altura, x: 10, y: 10 }, 10);
    if (!esc) throw new Error('Torre sem escadaria');
    const { x0, y0 } = pegadaDaPeca(esc);
    const q = new Quadro(esc, x0, y0);
    const { grupo } = montarPeca(esc);
    grupo.updateMatrixWorld(true);
    const fachada = grupo.children.filter(m => m instanceof Mesh && m.userData['parte'] === 'fachada');
    for (const lado of [-0.6, 0, 0.6]) {
      const origem = q.pt(esc.comprimento - 1, lado, q.h(esc.comprimento - 1) + 0.8);
      const raio = new Raycaster(origem, new Vector3(0, 0, -1));
      const primeiro = raio.intersectObjects(fachada)[0]?.object;
      expect(primeiro instanceof Mesh && primeiro.material instanceof MeshBasicMaterial).toBe(true);
    }
  });

  it('a escadaria de entrada de cada estrutura à vista cabe na área e não invade a vila nem outra estrutura', () => {
    const atlas = montarAtlas(REINO);
    let vistas = 0;
    for (const r of REINO.regioes) {
      const area = atlas.areas.get(r.id);
      if (!area) throw new Error(`${r.id} fora do atlas`);
      for (const e of r.estruturas) {
        const esc = escadariaDaEntrada(e, 10);
        if (e.escondida) {
          expect(esc).toBeNull();
          continue;
        }
        if (!esc) throw new Error(`${e.id} sem escadaria`);
        vistas++;
        for (const c of celulasDaEscadaria(esc)) {
          const ax = area.dx + c.x;
          const ay = area.dy + c.y;
          expect(ax > 0 && ay > 0 && ax < area.largura - 1 && ay < area.altura - 1, `${e.id}: (${String(c.x)}, ${String(c.y)}) fora da área`).toBe(true);
          if (r.vila) expect(Math.hypot(c.x - r.vila.x, c.y - r.vila.y), `${e.id} na vila`).toBeGreaterThan(r.vila.raio);
          for (const o of r.estruturas) {
            const dentro = c.x >= o.x && c.x < o.x + o.largura && c.y >= o.y && c.y < o.y + o.altura;
            expect(dentro, `${e.id} invade ${o.id}`).toBe(false);
          }
        }
      }
    }
    expect(vistas).toBeGreaterThan(10);
  });

  it('toda entrada à vista tem descida de verdade, peça de arte e o fim alcançável a pé do nascimento da região', () => {
    for (const r of REINO.regioes) {
      const { ctx } = montarLugar(CONTEUDO, REINO, { tipo: 'regiao', regiao: r }, MODO);
      const f = ctx.fase;
      const spawn = f.spawns[0];
      if (!spawn) throw new Error(`${r.id} sem nascimento`);
      const alcance = alcancaveis(f, spawn);
      for (const e of f.escadarias ?? []) {
        percorrer(ctx, e);
        expect(Object.hasOwn(CATALOGO_DESCIDAS, nomeDaPeca(e)), `${r.id} ${e.ref ?? ''}: sem peça ${nomeDaPeca(e)}`).toBe(true);
        for (const c of [...patamares(e), ...celulasDaEscadaria(e)]) {
          expect(passavel(f, c.x, c.y), e.ref).toBe(true);
          expect(f.alturas?.[c.y * f.largura + c.x], e.ref).toBe('passo' in c ? alturaDoPasso(e, Number(c.passo)) : e.chao);
        }
        const fim = centroDoPasso(e, e.comprimento - 1);
        expect(alcance[fim.y * f.largura + fim.x], `${r.id} ${e.ref ?? ''}: o fim da escadaria não se alcança`).toBe(1);
      }
    }
  }, 120_000);
});
