import { describe, expect, it, vi } from 'vitest';
import { idGerada } from '../../src/combat/chave-habilidade';
import { celulasDaForma } from '../../src/combat/formas';
import type { Animacao, Pincel } from '../../src/render/vfx/pincel';
import { aplicarEfeito } from '../../src/combat/efeitos';
import { construirEfeito, ehTipoEfeito } from '../../src/combat/registro-efeitos';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { criarEstado } from '../../src/core/estado';
import { Barramento } from '../../src/core/events';
import type { EventosDaSimulacao, EventoSimulacao } from '../../src/core/eventos-simulacao';
import { criarJogador } from '../../src/entities/fabrica';
import { areaDaComum, ligarResultadosDasComuns, usaGestoGenerico, areaPelaSimulacao } from '../../src/render/vfx/comuns-resultados';
import type { DiretorVfx } from '../../src/render/vfx/diretor';
import { desenharEstadosComuns } from '../../src/render/estados-comuns';
import { materiaDoCampo } from '../../src/render/campos-comuns';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));

function exigir<T>(valor: T | null | undefined, nome: string): T {
  if (valor == null) throw new Error(`Dado ausente no teste: ${nome}`);
  return valor;
}
const mago = exigir(CONTEUDO.classes.get('mago'), 'mago');
const habilidade = (id: string) => exigir(resolverHabilidade(ctx, id), id);

describe('sinais das variantes comuns', () => {
  it('a cruz de Sangue roubado só aparece no beneficiário de uma cura positiva', () => {
    const es = criarEstado({ semente: 9, faseId: 'teste' });
    const j = criarJogador(mago, 'mago', 3, 3, ctx.balance);
    es.entidades.push(j);
    const eventos: EventoSimulacao[] = [];
    const origem = { id: j.id, x: j.x, y: j.y, habilidadeId: 'cura_trevas' };
    const bus = new Barramento<EventosDaSimulacao>();
    const nucleo = vi.fn();
    ligarResultadosDasComuns(bus, { nucleo } as unknown as DiretorVfx, id => id === j.id ? j : null, id => resolverHabilidade(ctx, id) ?? undefined, id => id === 'cura_trevas');
    const curar = () => {
      aplicarEfeito(es, ctx, j, construirEfeito('cura', { valor: 8 }), origem, null, eventos);
      for (const ev of eventos.splice(0)) if (ev.t === 'efeitoResultado') bus.emitir(ev.t, ev);
    };
    j.hp = j.hpMax;
    curar();
    expect(nucleo).not.toHaveBeenCalled();
    j.hp -= 10;
    curar();
    expect(nucleo).toHaveBeenCalledExactlyOnceWith('cura', expect.objectContaining({ em: j }));
    expect(usaGestoGenerico(habilidade('cura_trevas'), 'cura')).toBe(false);
    expect(resolverHabilidade(ctx, 'lance_trevas')?.visual?.assinatura).toBe('dardo_de_sangue');
  });

  it('somente a purificação que remove um mal confirma o gesto', () => {
    const es = criarEstado({ semente: 5, faseId: 'teste' });
    const j = criarJogador(mago, 'mago', 3, 3, ctx.balance);
    es.entidades.push(j);
    const eventos: EventoSimulacao[] = [];
    const origem = { id: j.id, x: j.x, y: j.y, habilidadeId: 'cura_veneno' };
    const purificar = () => { aplicarEfeito(es, ctx, j, construirEfeito('purificar'), origem, null, eventos); };
    purificar();
    expect(eventos).toHaveLength(0);
    const removivel = ctx.balance.tatica.removiveis.find(ehTipoEfeito);
    if (!removivel) throw new Error('Nenhum efeito removível reconhecido no balanceamento de teste');
    aplicarEfeito(es, ctx, j, construirEfeito(removivel, { duracaoMs: 3000, valor: 1 }), origem, null, eventos);
    purificar();
    expect(eventos.some(e => e.t === 'efeitoAplicado' && e.tipo === 'purificar')).toBe(true);
    expect(j.efeitos.some(f => f.tipo === removivel)).toBe(false);
  });

  it('uma renovação sem skill substitui a proveniência anterior do mesmo estado', () => {
    const es = criarEstado({ semente: 5, faseId: 'teste' });
    const j = criarJogador(mago, 'mago', 3, 3, ctx.balance);
    const efeito = construirEfeito('cura_periodica', { duracaoMs: 4000, valor: 1 });
    aplicarEfeito(es, ctx, j, efeito, { id: 'um', x: 3, y: 3, habilidadeId: 'cura_fisico' }, null, []);
    aplicarEfeito(es, ctx, j, efeito, { id: 'dois', x: 3, y: 3 }, null, []);
    expect(j.efeitos[0]?.origemId).toBe('dois');
    expect(j.efeitos[0]?.habilidadeId).toBeUndefined();
  });

  it('preserva a janela da postura quando o equipamento também concede fantasma', () => {
    const es = criarEstado({ semente: 5, faseId: 'teste' });
    const j = criarJogador(mago, 'mago', 3, 3, ctx.balance);
    const aplicar = (tick: number, duracaoMs: number, postura: boolean) => {
      es.tick = tick;
      aplicarEfeito(es, ctx, j, construirEfeito('fantasma', { duracaoMs }),
        { id: j.id, x: j.x, y: j.y, ...(postura && { habilidadeId: 'postura_trevas' }) }, null, []);
      expect(j.efeitos).toHaveLength(1);
      return j.efeitos[0];
    };
    expect(aplicar(0, 5000, true)?.formaEspectral).toEqual({ inicioTick: 0, ateTick: 300 });
    expect(aplicar(60, 8000, false)?.formaEspectral).toEqual({ inicioTick: 0, ateTick: 300 });
    expect(aplicar(120, 5000, true)?.formaEspectral).toEqual({ inicioTick: 0, ateTick: 420 });
    expect(j.efeitos[0]?.ateTick).toBe(540);
    expect(aplicar(450, 5000, true)?.formaEspectral).toEqual({ inicioTick: 450, ateTick: 750 });
    j.efeitos = [];
    expect(aplicar(800, 8000, false)?.formaEspectral).toBeUndefined();
    expect(aplicar(810, 5000, true)?.formaEspectral).toEqual({ inicioTick: 810, ateTick: 1110 });
    expect(j.efeitos[0]?.ateTick).toBe(1280);
  });

  it('marcadores e pavio respeitam o corpo oculto ao observador', () => {
    const estado = criarEstado({ semente: 9, faseId: 'teste' });
    const j = criarJogador(mago, 'alvo', 3, 3, ctx.balance);
    estado.entidades.push(j);
    aplicarEfeito(estado, ctx, j, construirEfeito('enraizado', { duracaoMs: 1000 }), { id: 'mago', x: 2, y: 2, habilidadeId: 'prisao_terra' }, null, []);
    estado.atrasados.push({ alvoId: j.id, origemId: 'mago', origemX: 2, origemY: 2, inicioTick: 0, disparaTick: 40, efeito: construirEfeito('dano_direto', { valor: 3 }), habilidadeId: 'marca_fogo' });
    const projetar = vi.fn(() => ({ x: 0, y: 0 }));
    desenharEstadosComuns({} as Parameters<typeof desenharEstadosComuns>[0], estado, projetar, () => false);
    expect(projetar).not.toHaveBeenCalled();
  });

  it('os elos dos Grilhões acompanham o pé puxado e somem quando o movimento é liberado', () => {
    const estado = criarEstado({ semente: 9, faseId: 'teste' });
    const alvo = criarJogador(mago, 'alvo', 5, 3, ctx.balance);
    estado.entidades.push(alvo);
    const origem = { id: 'fonte', x: 2, y: 3, habilidadeId: 'prisao_trevas' };
    aplicarEfeito(estado, ctx, alvo, construirEfeito('sem_movimento', { duracaoMs: 1000 }), origem, null, []);
    aplicarEfeito(estado, ctx, alvo, construirEfeito('marcado', { duracaoMs: 4000 }), origem, null, []);
    const g = { ellipse: vi.fn().mockReturnThis(), stroke: vi.fn().mockReturnThis(), poly: vi.fn().mockReturnThis(), fill: vi.fn().mockReturnThis() };
    const chao = vi.fn(() => ({x: 81, y: 41})), peito = vi.fn(() => ({x: 81, y: 20}));
    const quadro = () => { desenharEstadosComuns(g as unknown as Parameters<typeof desenharEstadosComuns>[0], estado, peito, () => true, chao); };
    quadro();
    expect(g.ellipse).toHaveBeenCalledWith(83, 37, 3.6, 1.8);
    expect(peito).not.toHaveBeenCalled();
    chao.mockClear();
    estado.tick = 61;
    quadro();
    expect(chao).not.toHaveBeenCalled();
  });

  it('as 30 combinações geradas conservam as formas e cada área só emite nas células atingíveis', () => {
    const formas = new Set<string>();
    const origem = { x: 3, y: 5 }, mira = { x: 5, y: 5 };
    for (let i = 1; i <= 3000 && formas.size < 30; i++) {
      const h = habilidade(idGerada(Math.imul(i, 2654435761) >>> 0, 4));
      const forma = h.tipoArea === 'nenhuma' ? h.politicaImpacto : h.tipoArea;
      const chave = `${exigir(h.elemento, h.id)}/${forma}`;
      if (formas.has(chave)) continue;
      formas.add(chave);
      if (h.politicaImpacto !== 'area') continue;
      const celulas = celulasDaForma(h, origem, mira, ctx.fase);
      const tocadas: number[][] = [];
      // As marcas ficam nas células da simulação. Cinza em queda e raios entre elas também desenham em pixels de tela.
      const pixels: number[][] = [];
      const pincel = { desenhar: (_: string, x: number, y: number) => pixels.push([x, y]), esticar: () => {} };
      const cena = {
        tocar: (a: Animacao) => a.desenhar(0, 0, pincel as unknown as Pincel),
        tela: (p: { x: number; y: number }) => { tocadas.push([p.x, p.y]); return p; },
        chao: (p: { x: number; y: number }) => p,
      };
      const diretor = { cena: () => cena } as unknown as DiretorVfx;
      expect(areaDaComum(diretor, h, { chave: h.chave, atorId: 'mago', origem, mira, centro: mira, celulas, cor: 0xffffff, escala: 1, tipoArea: h.tipoArea, raio: h.raioArea })).toBe(true);
      expect(tocadas).toEqual(celulas.map(p => [p.x, p.y]));
      expect(pixels).toEqual(expect.arrayContaining(tocadas));
      if (forma === 'linha') expect(tocadas.some(([,y]) => y !== 5)).toBe(false);
      if (forma === 'cone') expect(tocadas.some(([,y]) => y !== 5)).toBe(true);
    }
    expect(formas.size).toBe(30);
  });

  it('os campos conservam matéria e as armadilhas não fecham no plantio', () => {
    const materia = (habilidadeId: string) => materiaDoCampo({ tipo: 'veneno', habilidadeId, efeito: null });
    expect(['campo_fogo','campo_gelo','campo_veneno','campo_trevas','muro_fogo','nevoa_venenosa'].map(materia)).toEqual(['brasas','geada','pantano','sombra','brasas','nevoa']);
    expect(materiaDoCampo({ tipo: 'cura', habilidadeId: 'campo_sagrado', efeito: null })).toBe('consagrado');
    expect(materiaDoCampo({ tipo: 'veneno', habilidadeId: 'nevoa_venenosa', pantano: true, efeito: null })).toBe('pantano');
    for (const elemento of ['fisico','fogo','gelo','veneno','raio']) {
      const h = habilidade(`armadilha_${elemento}`);
      expect(areaPelaSimulacao(h, 'armadilha')).toBe(true);
      expect(usaGestoGenerico(h, 'armadilha')).toBe(false);
    }
  });

  it.each(['nova_terra', 'prisao_terra'])('%s abre o piso somente nas células atingidas', (id) => {
    const origem = { x: 3, y: 3 }, mira = { x: 5, y: 4 };
    const celulas = [origem, {x: 4, y: 3}, mira];
    const h = habilidade(id), desenhos = vi.fn<Pincel['desenhar']>();
    const cena = {
      chao: (p: {x: number; y: number}) => ({x: p.x * 30, y: p.y * 20}),
      tocar: (a: Animacao) => a.desenhar(.35, 170, {desenhar: desenhos, esticar: vi.fn()} as unknown as Pincel),
    };
    const diretor = { cena: () => cena } as unknown as DiretorVfx;
    expect(usaGestoGenerico(h, id.split('_')[0] ?? '')).toBe(false);
    expect(areaDaComum(diretor, h, {chave: id, atorId:'mago', origem, mira, centro:mira, celulas, cor:0xffffff, escala:1, tipoArea:h.tipoArea, raio:2})).toBe(true);
    const fraturas = desenhos.mock.calls.filter(([textura]) => textura === 'rachadura');
    expect(fraturas.map(([, x, y]) => [x,y])).toEqual(celulas.map(p => [p.x * 30, p.y * 20]));
    expect(desenhos.mock.calls.map(([textura]) => textura)).not.toContain('choque');
  });
});
