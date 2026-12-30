import { describe, expect, it } from 'vitest';
import { conferirExtras } from '../../src/coop/conferir-extras';
import { contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';
import { criarEstado } from '../../src/core/estado';
import { criarInimigo, criarJogador, habilidadesDoNivel } from '../../src/entities/fabrica';
import { clonarEntidade } from '../../src/entities/entidade';
import { registrarDescobertas } from '../../src/progression/diario';
import { processarMortes } from '../../src/progression/morte';
import { SELOS, type Selo } from '../../src/mundo/selos';
import { contextoTreino, prepararGolpe } from '../../src/ui/treino/simulacao';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const sala = contextoTreino(ctx);
function exigir<T>(valor: T | undefined): T {
  if (valor === undefined) throw new Error('Conteúdo ausente');
  return valor;
}
const mago = () => criarJogador(exigir(ctx.conteudo.classes.get('mago')), 'aprendiz', 4, 4, ctx.balance);
const slime = exigir(ctx.conteudo.presets.get('slime'));

describe('Monstruário por personagem', () => {
  it('só admite encontros próximos e preserva os maiores níveis vistos de cada forma', () => {
    const e = criarEstado({ semente: 1, faseId: ctx.fase.id });
    const j = mago();
    const c = criarInimigo(slime, 'gosma', 5, 5, ctx.balance, { nivel: 6 });
    e.entidades.push(j, c, criarInimigo(slime, 'longe', 20, 20, ctx.balance, { nivel: 50 }));
    const ver = () => { registrarDescobertas(e, ctx, [], []); };
    ver();
    expect(j.bolsa?.encontros?.slime).toEqual({ nivel: 6, general: 0, mortes: 0 });
    expect(habilidadesDoNivel(slime, 6)).not.toContain('campo_veneno');
    const copia = clonarEntidade(j);
    c.nivel = 20;
    ver();
    c.nivel = 5;
    ver();
    c.arquetipo = 'boss';
    c.nivel = 32;
    ver();
    expect(habilidadesDoNivel(slime, 20)).toContain('campo_veneno');
    expect(copia.bolsa?.encontros?.slime?.nivel).toBe(6);
    expect(j.bolsa?.encontros?.slime).toEqual({ nivel: 20, general: 32, mortes: 0 });
    expect(j.bolsa?.diario.filter(id => id === 'criatura:slime')).toHaveLength(1);
  });

  it('restaura o registro da mochila, descartando espécies e contagens inválidas', () => {
    const b = exigir(mago().bolsa ?? undefined);
    const r = { nivel: 6, general: 0, mortes: 2 };
    conferirExtras(ctx, { diario: ['criatura:slime', 'criatura:goblin'], encontros: {
      slime: r, goblin: { ...r, mortes: -1 }, inventado: r, lobo: r,
    } }, b, 0);
    expect(b.encontros).toEqual({ slime: r });
  });

  it('atribui uma única morte ao último agressor, sem alterar o registro de outra pessoa', () => {
    const e = criarEstado({ semente: 1, faseId: ctx.fase.id });
    const j = mago();
    const outro = mago();
    outro.id = 'outro';
    const c = criarInimigo(slime, 'gosma', 5, 5, ctx.balance, { nivel: 20 });
    e.entidades.push(j, outro, c);
    j.hp = 0;
    j.participacao.push({ id: c.id, tick: e.tick });
    processarMortes(e, ctx, []);
    processarMortes(e, ctx, []);
    expect(j.bolsa?.encontros?.slime?.mortes).toBe(1);
    expect(outro.bolsa?.encontros).toBeUndefined();
  });
});

describe('Demonstração isolada', () => {
  it.each(Object.keys(SELOS) as Selo[])('simula a defesa do selo %s sem alterar o personagem', tipo => {
    const jogador = mago(), antes = JSON.stringify(jogador);
    const g = prepararGolpe(sala, { jogador, id: 'bola_de_fogo', selo: { tipo, grau: 4 } });
    expect(g.avancar(5300, () => {}).acabou).toBe(true);
    expect(g.estado.objetos[0]?.protecao?.selos).toContain(tipo);
    if (SELOS[tipo].modo === 'elemental') expect(g.alvo.hp).toBeLessThan(g.alvo.hpMax);
    if (tipo === 'santuario') expect(g.autor.hp).toBeGreaterThan(100);
    expect(JSON.stringify(jogador)).toBe(antes);
  });

  it('prepara o servo e exibe o frasco e o resíduo até terminarem sem alterar o personagem', () => {
    const jogador = mago();
    const lancas = prepararGolpe(sala, { jogador, id: 'dizimo_vital' });
    expect(lancas.avancar(3200, () => {})).toMatchObject({ recusada: false, impacto: true, emSi: false });
    const antes = JSON.stringify(jogador);
    const golpe = prepararGolpe(sala, { jogador, id: 'circulo_natureza' });
    golpe.avancar(700, () => {});
    expect(golpe.estado.bombas?.[0]?.a).toBe('enxofre');
    expect(golpe.avancar(3600, () => {})).toMatchObject({ emArea: true, acabou: false });
    expect(golpe).toMatchObject({ legenda: 'Detonar' });
    expect(golpe.estado.bombas).toBeUndefined();
    expect(golpe.estado.residuos?.[0]?.a).toBe('enxofre');
    expect(golpe.avancar(7000, () => {})).toMatchObject({ emArea: false, acabou: true });
    expect(JSON.stringify(jogador)).toBe(antes);
  });

  it.each(['campo_fogo', 'orbe_instavel', 'lanca_de_gelo', 'bola_de_fogo', 'campo_veneno', 'cuspe_de_gosma', 'golpe_viscoso'])('executa %s e devolve o terreno ao estado inicial', id => {
    const jogador = mago();
    const antes = JSON.stringify(jogador);
    const monstro = ['campo_veneno', 'cuspe_de_gosma', 'golpe_viscoso'].includes(id);
    const g = prepararGolpe(sala, { jogador, id, ...(monstro ? { criatura: { preset: slime, nivel: 20 } } : {}) });
    const inicial = g.avancar(0, () => {});
    expect(inicial.impacto).toBe(false);
    const depois = g.avancar(2600, () => {});
    expect(depois.recusada).toBe(false);
    expect(depois.impacto).toBe(true);
    if (id.startsWith('campo_')) expect(depois.campos.length).toBeGreaterThan(0);
    const final = g.avancar(15000, () => {});
    expect(final.campos).toHaveLength(0);
    expect(final.efeitos).toHaveLength(0);
    expect(JSON.stringify(jogador)).toBe(antes);
    expect(g.estado.entidades).toHaveLength(2);
    expect(g.alvo.x).toBe(7);
  });
});
