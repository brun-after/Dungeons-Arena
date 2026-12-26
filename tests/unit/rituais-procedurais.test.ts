import { describe, expect, it } from 'vitest';
import { recortarPorInteresse } from '../../src/arena/interesse';
import { aplicarPatch, GeradorDePatches } from '../../src/arena/patches';
import { fonteDaHabilidade, iniciarAcao, processarAcoes } from '../../src/combat/acao';
import { idGerada } from '../../src/combat/chave-habilidade';
import { definicaoDe, resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { aplicarEfeito } from '../../src/combat/efeitos';
import { ELEMENTOS, type Elemento } from '../../src/combat/elementos';
import { FAMILIAS, familiaDaParte, type Familia } from '../../src/combat/fusao/fenomenos';
import { idDaFusao } from '../../src/combat/fusao/receita';
import { iniciarRitual, resolverRituais } from '../../src/combat/fusao/ritual-combate';
import { parametrosDoRitual, type RitualVisual } from '../../src/combat/fusao/rituais';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { clonarEstado, criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { posicionar } from '../../src/entities/entidade';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { fundivel } from '../../src/progression/alquimia';
import { bonusDaHabilidade } from '../../src/ui/bonus-habilidade';
import { comKit, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const r = ctx.balance.alquimia.rituais;
function obter<T>(v: T | null | undefined): T {
  if (v == null) throw new Error('Ausente');
  return v;
}
const partes = ['projetil_fogo', 'chuva_gelo'];
const id = (runa: Elemento) => idDaFusao({ partes, runas: [runa], material: null });

describe('composição sem catálogo de receitas por ID', () => {
  it.each([
    ['chuva_gelo', 'chuva_fisico', 'chuva', 'chuva'],
    ['nova_terra', 'nova_raio', 'nova', 'nova'],
    ['explosao_raio', 'explosao_fisico', 'explosao', 'explosao'],
    ['detonar_fogo', 'detonar_trevas', 'detonar', 'detonar'],
    ['chuva_gelo', 'prisao_gelo', 'prisao', 'chuva'],
    ['amarra_vento', 'nova_terra', 'amarra', 'nova'],
    ['marca_fogo', 'maldicao_trevas', 'marca', 'maldicao'],
    ['maldicao_trevas', 'marca_fogo', 'maldicao', 'marca'],
    ['onda_de_repulsao', 'telecinese_chuva', 'leque', 'chuva'],
  ])('%s e %s preservam os gestos de quem conduz e de quem doa', (a, b, gesto, gestoDoado) => {
    const chave = idDaFusao({ partes: [a, b], runas: ['fogo'], material: null });
    expect(resolverHabilidade(ctx, chave)?.ritual).toMatchObject({ gesto, gestoDoado });
  });

  it('cobre os pares das oito famílias e os nove elementos, com e sem um terceiro ingrediente', () => {
    const todas = [...ctx.conteudo.definicoes.keys()].filter(k => fundivel(ctx, k));
    const familia = (k: string) => familiaDaParte(obter(definicaoDe(ctx, k)));
    const grupo = (f: Familia) => todas.filter(k => familia(k) === f);
    for (const a of FAMILIAS) for (const b of FAMILIAS) {
      const par = [obter(grupo(a)[0]), obter(grupo(b)[a === b ? 1 : 0])];
      for (const runa of ELEMENTOS) {
        const eco = obter(todas.find(k => !par.includes(k) && familia(k) === 'guarda'));
        for (const ingredientes of [par, [...par, eco]]) {
          const chave = idDaFusao({ partes: ingredientes, runas: [runa], material: null });
          const h = obter(resolverHabilidade(ctx, chave));
          const visual = obter(h.ritual ?? h.sinalRitual);
          const bonus = bonusDaHabilidade(ctx, h).filter(b => b.fonte === 'extraordinaria');
          if (bonus.length !== 1 || !bonus[0]?.detalhe || !h.nome || visual.runa !== runa || !!visual.eco !== (ingredientes.length === 3)) {
            throw new Error('Fórmula incompleta ' + chave);
          }
        }
      }
    }
  }, 30000);

  it('cada material permite uma infusão, inclusive em skill gerada, e a versão sem runa continua comum', () => {
    const p = [idGerada(859, 40)];
    for (const material of ctx.conteudo.alquimia.materiais.keys()) {
      const comum = obter(resolverHabilidade(ctx, idDaFusao({ partes: p, runas: [], material })));
      expect(comum.ritual).toBeUndefined();
      const nova = obter(resolverHabilidade(ctx, idDaFusao({ partes: p, runas: ['gelo'], material })));
      expect(nova.ritual?.runa).toBe('gelo');
      expect(nova.custoRecurso).toBe(comum.custoRecurso);
      expect(nova.recargaMs).toBe(comum.recargaMs);
    }
  });

  it('afinidade, ordem das runas e dos materiais, rank e raridade preservam a mesma descoberta', () => {
    const receita = { partes: [...partes, 'cura_sagrado'], material: null, materiais: ['filacterio_rachado', 'erva_lunar'] };
    const a = obter(resolverHabilidade(ctx, idDaFusao({ ...receita, runas: ['fogo', 'trevas'] })));
    const b = obter(resolverHabilidade(ctx, idDaFusao({ ...receita, materiais: [...receita.materiais].reverse(), runas: ['trevas', 'fogo'], raridade: 1 }) + '@3'));
    expect(a.ritual).toEqual(b.ritual);
    expect(a.ritual).toMatchObject({ runa: 'fogo', secundaria: 'trevas', eco: 'guarda' });
    expect(a.extraordinaria).toBeUndefined();
  });

  it('os limites não crescem com a quantidade de encaixes, de salvas ou de ecos', () => {
    const nomes = new Set<string>();
    for (const familia of FAMILIAS) for (const doacao of FAMILIAS) for (const runa of ELEMENTOS) {
      const visual: RitualVisual = { familia, doacao, runa, secundaria: runa, eco: doacao, semente: 1 };
      const perfil = parametrosDoRitual(r, visual, false);
      expect(perfil.alvos).toBeLessThanOrEqual(r.limiteAlvos);
      expect(perfil.avisoMs).toBeGreaterThan(0);
      expect(perfil.raio).toBeLessThanOrEqual(3);
      nomes.add(familia + doacao + runa);
    }
    expect(nomes.size).toBe(FAMILIAS.length ** 2 * ELEMENTOS.length);
  });
});

function sala(runa: Elemento) {
  const st = criarEstado({ semente: 315, faseId: ctx.fase.id });
  const ator = comKit(criarJogador(obter(ctx.conteudo.classes.get('mago')), 'j', 2, 5, ctx.balance), [id(runa)]);
  const alvo = criarInimigo(obter(ctx.conteudo.presets.get('goblin')), 'a', 6, 5, ctx.balance);
  const outro = criarInimigo(obter(ctx.conteudo.presets.get('goblin')), 'b', 8, 5, ctx.balance);
  alvo.hp = alvo.hpMax = outro.hp = outro.hpMax = 10000;
  ator.hp = Math.ceil(ator.hpMax / 2);
  st.entidades.push(ator, alvo, outro);
  const h = obter(resolverHabilidade(ctx, id(runa)));
  const saida: EventoSimulacao[] = [];
  const armar = () => {
    iniciarRitual(st, ctx, ator, h, { ...fonteDaHabilidade(ator, ctx, st.tick, h), bonusAtributo: 160 },
      1, { x: ator.x, y: ator.y }, alvo, 6, saida);
    return obter(st.rituaisAtivos?.[0]);
  };
  return { st, ator, alvo, outro, h, saida, armar };
}

describe('o ritual respeita o aviso e a simulação', () => {
  it.each(ELEMENTOS)('%s tem efeito real e não consome sorte nem uma segunda ação', runa => {
    const { st, ator, alvo, outro, saida, armar } = sala(runa);
    const antes = clonarEstado(st);
    const p = armar();
    st.tick = p.tick - 1;
    resolverRituais(st, ctx, saida);
    expect(st.rituaisAtivos).toHaveLength(1);
    expect(alvo.hp).toBe(alvo.hpMax);
    st.tick++;
    resolverRituais(st, ctx, saida);
    resolverRituais(st, ctx, saida);
    expect(st.rituaisAtivos).toBeUndefined();
    expect(saida.filter(e => e.t === 'extraordinaria' && e.fase === 'impacto' && e.raio > 0)).toHaveLength(1);
    for (const ev of saida) if (ev.t === 'extraordinaria' && ev.tipo === 'procedural') {
      expect(ev.ritual?.gestoDoado).toBe('chuva');
      expect(!!ev.ritual?.aliados).toBe(['terra', 'vento', 'sagrado'].includes(runa));
    }
    expect(st.rng).toEqual(antes.rng);
    expect(st.recargas).toEqual(antes.recargas);
    expect(ator.mana).toBe(antes.entidades[0]?.mana);
    if (['raio','veneno','trevas','fogo'].includes(runa)) expect(alvo.hp).toBeLessThan(alvo.hpMax);
    if (runa === 'raio') expect(outro.hp).toBeLessThan(outro.hpMax);
    if (runa === 'gelo') expect(alvo.efeitos.some(e => e.tipo === 'resfriado')).toBe(true);
    if (runa === 'psiquico') expect(alvo.efeitos.some(e => e.tipo === 'marcado')).toBe(true);
    if (runa === 'trevas' || runa === 'sagrado') expect(ator.hp).toBeGreaterThan(obter(antes.entidades[0]).hp);
    if (runa === 'terra') expect(ator.efeitos.some(e => e.tipo === 'escudo_acumulado')).toBe(true);
    if (runa === 'vento') expect(ator.efeitos.some(e => e.tipo === 'acelerado')).toBe(true);
  });

  it('a vulnerabilidade não amplia o dano do pulso acima do teto de vida', () => {
    const { st, ator, alvo, saida, armar } = sala('fogo');
    aplicarEfeito(st, ctx, alvo, construirEfeito('exposto', { pct: 50, duracaoMs: 3000 }), ator, null, saida);
    const p = armar();
    p.potencia = alvo.hpMax;
    st.tick = p.tick;
    resolverRituais(st, ctx, saida);
    expect(alvo.hpMax - alvo.hp).toBe(Math.floor(alvo.hpMax * r.maxVidaPct / 100));
  });

  it('uma transmutação real lança um único aviso mesmo com pulsos múltiplos', () => {
    const { st, ator, alvo, saida } = sala('fogo');
    expect(iniciarAcao(st, ctx, ator, id('fogo'), alvo, saida)).toBe(true);
    st.tick = obter(ator.acao).lancamentoTick;
    processarAcoes(st, ctx, saida);
    expect(st.rituaisAtivos).toHaveLength(1);
    expect(saida.filter(e => e.t === 'extraordinaria' && e.fase === 'inicio')).toHaveLength(1);
  });

  it('quem sai do selo, ganha cobertura ou sobrevive ao dono evita o dano', () => {
    for (const motivo of ['esquiva', 'parede', 'morte']) {
      const { st, ator, alvo, saida, armar } = sala('fogo');
      st.tick = armar().tick;
      const mapa = [...SALA_ABERTA];
      if (motivo === 'esquiva') posicionar(alvo, 9, 9);
      if (motivo === 'parede') mapa[5] = '#..#.......#';
      if (motivo === 'morte') ator.hp = 0;
      resolverRituais(st, contexto(faseDeTexto(mapa)), saida);
      expect(alvo.hp).toBe(alvo.hpMax);
    }
  });

  it('o aviso é clonado, recortado e removido do patch no instante certo', () => {
    const { st, ator, saida, armar } = sala('vento');
    const patches = new GeradorDePatches();
    const antes = clonarEstado(st);
    patches.gerar(antes);
    st.tick++;
    const p = armar();
    const copia = clonarEstado(st);
    expect(copia.rituaisAtivos?.[0]?.ritual).not.toBe(p.ritual);
    expect(recortarPorInteresse(copia, 'ausente', 10).rituaisAtivos).toHaveLength(0);
    expect(recortarPorInteresse(copia, ator.id, 1).rituaisAtivos).toHaveLength(1);
    const durante = aplicarPatch(antes, patches.gerar(copia));
    expect(durante).toEqual(st);
    st.tick = p.tick;
    resolverRituais(st, ctx, saida);
    expect(aplicarPatch(durante, patches.gerar(st))).toEqual(st);
  });
});
