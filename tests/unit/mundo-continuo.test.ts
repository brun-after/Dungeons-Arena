// Marco 54 (26/11/2026, D-207): o lugar do Mundo contínuo, com as 24 regiões numa fase só.

import { describe, expect, it } from 'vitest';
import { conteudoOficial } from '../../src/core/conteudo';
import { montarMundoContinuo } from '../../src/mundo/mundo-continuo';
import { reinoDoConteudo } from '../../src/mundo/reino';
import { zonaEm } from '../../src/mundo/zonas';
import { Hibernacao } from '../../src/mundo/hibernacao';
import { clonarEstado } from '../../src/core/estado';
import { criarJogador } from '../../src/entities/fabrica';
import { passavel } from '../../src/world/fase';
import { caminho } from '../../src/world/navegacao';
import { ninhoDe } from '../../src/world/ninhos';
import { idDoInimigo } from '../../src/world/populacao';
import { aleatorio, criarRng } from '../../src/core/rng';

const conteudo = conteudoOficial();
const reino = reinoDoConteudo(conteudo);
const inicio = performance.now();
const mundo = montarMundoContinuo(conteudo, reino, conteudo.modos.get('mundo') ?? conteudo.modoCampanha);
const ms = performance.now() - inicio;

describe('Mundo contínuo montado', () => {
  it('cada portão tem dois guardas em piso livre, um de cada lado do caminho', () => {
    const guardas = mundo.estado.objetos.filter(o => o.tipo === 'npc' && o.ref === 'guarda');
    const vilas = reino.regioes.filter(r => r.vila);
    expect(guardas).toHaveLength(8 * vilas.length);
    expect(new Set(guardas.map(o => o.objetoId)).size).toBe(guardas.length);
    for (const r of vilas) {
      const v = mundo.ctx.fase.refugios?.find(x => x.regiao === r.id);
      if (!v) throw new Error(r.id);
      for (const dir of [0, 1, 2, 3]) {
        const dupla = guardas.filter(o => o.itemId === r.id && o.valor === dir);
        expect(dupla, r.id).toHaveLength(2);
        expect(dupla.map(o => dir % 2 ? o.x - v.x : o.y - v.y).sort()).toEqual([-1, 1]);
        for (const o of dupla) {
          expect(zonaEm(mundo.zonas, o.x, o.y)).toBe(r.id);
          expect(passavel(mundo.ctx.fase, o.x, o.y)).toBe(true);
        }
      }
    }
  });
  it('cada região mantém os ninhos e todos os chefes sorteados, mesmo abaixo do nível da espécie', () => {
    const { fase, balance } = mundo.ctx;
    const porId = new Map(mundo.estado.entidades.map(e => [e.id, e]));
    for (const r of reino.regioes) {
      const b = r.bosses;
      const previstos = b && aleatorio(criarRng(r.semente + 104729)) * 100 < b.chancePct ? b.quantidade : 0;
      const naZona = (p: { x: number; y: number }) => zonaEm(mundo.zonas, p.x, p.y) === r.id;
      const chefes = mundo.estado.entidades.filter(e => e.arquetipo === 'boss' && naZona(e));
      expect(chefes, r.id).toHaveLength(previstos);
      expect(new Set(chefes.map(e => e.preset)).size, r.id).toBe(Math.min(previstos, new Set(b?.presets).size));
      if (r.id === 'eclipse_exilados') expect(chefes.map(e => e.preset)).toContain('rei_das_mascaras');
      if (r.id === 'eclipse_tempestade') expect(chefes.map(e => e.preset)).toContain('harpia_soberana');
      const ninhos = fase.ninhos?.filter(naZona) ?? [];
      expect(ninhos, r.id).toHaveLength(r.ninhos?.length ?? 0);
      for (const n of ninhos) {
        const guardas = mundo.estado.entidades.filter(e => ninhoDe([n], e.preset, e.x, e.y));
        expect(guardas.length, n.nome).toBeGreaterThanOrEqual(balance.engaste.ninho.guardioes);
      }
    }
    fase.inimigos.forEach((p, i) => {
      if (conteudo.presets.get(p.preset)?.arquetipo === 'boss') {
        expect(porId.get(idDoInimigo(i))).toMatchObject({ preset: p.preset, x: p.x, y: p.y, arquetipo: 'boss' });
        expect(passavel(fase, p.x, p.y)).toBe(true);
      }
    });
  });
  it('a fase tem o tamanho do atlas e começa na Vila do Centro', () => {
    const f = mundo.ctx.fase;
    expect(f.largura).toBe(mundo.atlas.largura);
    expect(f.altura).toBe(mundo.atlas.altura);
    const s = f.spawns[0];
    expect(s && zonaEm(mundo.zonas, s.x, s.y)).toBe(reino.inicio);
    console.info(`atlas ${String(f.largura)}×${String(f.altura)}, ${String(mundo.estado.entidades.length)} entidades, ${String(mundo.estado.objetos.length)} objetos, ${ms.toFixed(0)} ms`);
  });

  it('ids de entidades e objetos não se repetem', () => {
    const ids = mundo.estado.entidades.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    const obj = mundo.estado.objetos.map((o) => o.objetoId);
    expect(new Set(obj).size).toBe(obj.length);
  });

  it('as zonas cobrem toda célula andável', () => {
    const f = mundo.ctx.fase;
    let fora = 0;
    for (let y = 0; y < f.altura; y += 3) for (let x = 0; x < f.largura; x += 3) if (passavel(f, x, y) && zonaEm(mundo.zonas, x, y) === null) fora++;
    expect(fora).toBe(0);
  });

  it('anda-se de uma região a outra pela costura, sem troca de sala', () => {
    const c = mundo.atlas.costuras.find((k) => k.par === ['vila_do_centro', 'campos_do_oeste'].sort().join('|'));
    if (!c) throw new Error('costura');
    const t = Math.floor((c.inicio + c.fim) / 2);
    const de = c.vertical ? { x: c.linha - 6, y: t } : { x: t, y: c.linha - 6 };
    const para = c.vertical ? { x: c.linha + 6, y: t } : { x: t, y: c.linha + 6 };
    expect(caminho(mundo.ctx.fase, de, para, 80).status).toBe('alcancado');
    expect(zonaEm(mundo.zonas, de.x, de.y)).not.toBe(zonaEm(mundo.zonas, para.x, para.y));
  });

  it('hiberna o que está longe do jogador e acorda ao chegar perto', () => {
    const estado = clonarEstado(mundo.estado);
    const s = mundo.ctx.fase.spawns[0];
    const classe = conteudo.classes.get('mago');
    if (!s || !classe) throw new Error('spawn');
    const eu = criarJogador(classe, 'p1', s.x, s.y, mundo.ctx.balance);
    estado.entidades.push(eu);
    const h = new Hibernacao(mundo.ctx.balance.mundo.hibernacao);
    const alvo = estado.entidades.find(e => zonaEm(mundo.zonas, e.x, e.y) === 'ruinas_do_norte');
    if (!alvo) throw new Error('região sem criaturas');
    const antes = estado.entidades.length;
    h.conferir(estado, true);
    expect(estado.entidades.length).toBeLessThan(antes / 10);
    expect(estado.entidades).toContain(eu);
    const r = mundo.ctx.balance.mundo.hibernacao;
    // Ninguém acordado fica longe demais; ninguém dormindo fica perto.
    for (const e of estado.entidades) if (e !== eu) expect(Math.max(Math.abs(e.x - eu.x), Math.abs(e.y - eu.y))).toBeLessThanOrEqual(r.raioDormir + r.bloco);
    // Andando até outra região, o que estava lá acorda.
    eu.x = alvo.x;
    eu.y = alvo.y;
    const dormindo = h.dormindo().entidades;
    h.conferir(estado, true);
    expect(h.dormindo().entidades).not.toBe(dormindo);
    expect(estado.entidades.some((e) => e !== eu && zonaEm(mundo.zonas, e.x, e.y) === 'ruinas_do_norte')).toBe(true);
    expect(h.dormindo().entidades + estado.entidades.length).toBe(antes);
  });
});

// Marco 55 (26/11/2026, D-208): o cliente carimba as regiões conforme chegam (fora de ordem) e chega ao mesmo atlas.
describe('atlas do cliente', () => {
  it('carimbado em outra ordem, tem as mesmas células e listas do servidor', async () => {
    const { criarAtlasDoCliente } = await import('../../src/mundo/atlas-cliente');
    const { gerarRegiaoNoAtlas } = await import('../../src/mundo/atlas-fase');
    const cliente = criarAtlasDoCliente(conteudo, reino, conteudo.modos.get('mundo') ?? conteudo.modoCampanha);
    const areaInicial = cliente.atlas.areas.get('bosque_do_sul');
    if (!areaInicial) throw new Error('Bosque ausente');
    const vizinhas = cliente.ordemDePedido(areaInicial.x, areaInicial.y);
    expect(vizinhas[0]).toBe('bosque_do_sul');
    expect(vizinhas.length).toBeLessThan(reino.regioes.length);
    for (const c of cliente.atlas.costuras) {
      if (c.a === vizinhas[0]) expect(vizinhas).toContain(c.b);
      if (c.b === vizinhas[0]) expect(vizinhas).toContain(c.a);
    }
    expect(cliente.ordemDePedido(-1, -1)).toEqual([]);
    // Simula também o carregamento explícito de todas as outras regiões, em ordem inversa.
    const ordem = [...vizinhas, ...reino.regioes.map(r => r.id).reverse().filter(id => !vizinhas.includes(id))];
    expect(new Set(ordem).size).toBe(reino.regioes.length);
    const metade = Math.floor(ordem.length / 2);
    for (const id of ordem.slice(0, metade)) {
      const regiao = reino.regioes.find((r) => r.id === id);
      if (regiao) expect(cliente.receber(id, gerarRegiaoNoAtlas(reino, cliente.atlas, regiao))).not.toBeNull();
    }
    // Pela metade: o que falta é vazio e não se anda.
    const falta = ordem[metade];
    const area = falta ? cliente.atlas.areas.get(falta) : undefined;
    if (area) expect(passavel(cliente.ctx.fase, area.x + (area.largura >> 1), area.y + (area.altura >> 1))).toBe(false);
    const primeiraPeca = cliente.ctx.fase.cenario?.[0];
    if (!primeiraPeca) throw new Error('Cenário ausente');
    const lista = cliente.ctx.fase.cenario;
    for (const id of ordem.slice(metade)) {
      const regiao = reino.regioes.find((r) => r.id === id);
      if (regiao) cliente.receber(id, gerarRegiaoNoAtlas(reino, cliente.atlas, regiao));
    }
    const a = cliente.ctx.fase;
    const b = mundo.ctx.fase;
    for (const k of ['celulas', 'alturas', 'obstaculos'] as const) {
      const cliente = a[k], servidor = b[k];
      if (!cliente || !servidor) throw new Error(k);
      expect(cliente.length, k).toBe(servidor.length);
      expect(cliente.every((valor, i) => valor === servidor[i]), k).toBe(true);
    }
    for (const k of ['spawns', 'ambientes', 'refugios', 'telhados', 'ninhos', 'estruturas'] as const) expect(a[k]).toEqual(b[k]);
    expect(a.cenario).toBe(lista);
    expect(a.cenario?.includes(primeiraPeca)).toBe(true);
    expect(a.cenario?.length).toBe(b.cenario?.length);
    for (const k of ['objetos', 'inimigos', 'escadarias'] as const) expect(a[k]).toEqual(b[k]);
    const bosque = cliente.regioes.get('bosque_do_sul');
    if (!bosque) throw new Error('Bosque ausente');
    const pontos = cliente.pontos().slice();
    cliente.manter(new Set([...cliente.regioes.keys()].filter(id => id !== bosque.regiaoId)));
    expect(cliente.regiaoEm(areaInicial.x, areaInicial.y)).toBeNull();
    expect(passavel(a, areaInicial.x + 10, areaInicial.y + 10)).toBe(false);
    expect(a.cenario?.length).toBeLessThan(b.cenario?.length ?? 0);
    cliente.receber(bosque.regiaoId, bosque.ex);
    expect(cliente.pontos()).toEqual(pontos);
    expect(a.cenario?.length).toBe(b.cenario?.length);
    expect(a.ambientes).toEqual(b.ambientes);
    expect(a.celulas.every((v, i) => v === b.celulas[i])).toBe(true);
    expect(cliente.regiaoEm(b.spawns[0]?.x ?? 0, b.spawns[0]?.y ?? 0)?.regiaoId).toBe(reino.inicio);
  }, 120_000);
});
