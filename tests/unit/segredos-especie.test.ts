import { COMUNS, JORNADA } from '../../src/mundo/ultimo-sino';
import { describe, expect, it } from 'vitest';
import { atrairEscombros } from '../../src/combat/alquimista/escombros';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { resistenciaPct } from '../../src/combat/elementos';
import { aplicarImpacto } from '../../src/combat/golpe';
import { especieDoMonstruario, especieInspecionavel, fatorDaMagia, segredosDaEspecie, tipoDeMagia } from '../../src/combat/segredos-especie';
import { conferirExtras } from '../../src/coop/conferir-extras';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import inimigos from '../../src/data/inimigos.json';
import { formaDeChefe } from '../../src/entities/criaturas/generais';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { lerPresets } from '../../src/entities/presets';
import { registrarDescobertas } from '../../src/progression/diario';
import { processarMortes } from '../../src/progression/morte';
import { novoObjeto } from '../../src/world/objeto-novo';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
function obter<T>(v: T | undefined): T {
  if (!v) throw new Error('Conteúdo ausente');
  return v;
}
const especie = (id: string) => obter(CONTEUDO.presets.get(id));
const alvoDe = (id: string) => criarInimigo(especie(id), 'alvo', 4, 3, ctx.balance);
const magia = (id: string) => obter(resolverHabilidade(ctx, id));

describe('Segredos de cada espécie', () => {
  it('cada ficha tem fraqueza e resistência leves além de sua natureza, inclusive nas formas de general', () => {
    const especies = [...CONTEUDO.presets.values()].filter(especieDoMonstruario);
    const sino = [...COMUNS, ...JORNADA.flatMap(m => m.chefe ? [m.chefe] : [])];
    expect(new Set(sino).size).toBe(16);
    expect(especies.filter(p => !p.dimensao).map(p => p.id).sort()).toEqual(
      ['arvore_viva', 'reflexo_do_sonho', 'sombra_roubada', ...sino].sort(),
    );
    for (const p of especies) {
      const valores = Object.values(p.resistenciasMagias ?? {});
      expect(Math.min(...valores), p.id).toBeLessThan(0);
      expect(Math.max(...valores), p.id).toBeGreaterThan(0);
      expect(valores.every(v => Math.abs(v) <= 12), p.id).toBe(true);
      const ficha = segredosDaEspecie(ctx, p, el => el);
      expect(ficha.fraquezas.length).toBeGreaterThan(0);
      expect(ficha.resistencias.length).toBeGreaterThan(0);
      expect(segredosDaEspecie(ctx, formaDeChefe(p), el => el)).toEqual(ficha);
    }
  });

  it('a ficha soma o elemento da espécie à natureza, elimina os neutros e respeita o teto do combate', () => {
    const osso = segredosDaEspecie(ctx, especie('esqueleto'), el => el);
    expect(osso.fraquezas).toContainEqual({ nome: 'sagrado', pct: 50 });
    expect(osso.resistencias).toContainEqual({ nome: 'veneno', pct: 90 });
    expect(resistenciaPct(ctx, alvoDe('esqueleto'), 'veneno')).toBe(90);
    const bobina = segredosDaEspecie(ctx, especie('bobinadora'), el => el);
    expect([...bobina.fraquezas, ...bobina.resistencias].some(r => r.nome === 'raio')).toBe(false);
  });

  it('rejeita categoria desconhecida ou porcentagem inválida', () => {
    const p = { ...inimigos.presets[0], resistenciasMagias: { pedra: 10, area: -110 } };
    expect(lerPresets({ presets: [p] }).erros).toHaveLength(2);
  });

  it('preserva os encontros sem dimensão ao importar a ficha e continua rejeitando bonecos e invocações', () => {
    const j = criarJogador(obter(CONTEUDO.classes.get('mago')), 'j', 3, 3, ctx.balance);
    if (!j.bolsa) throw new Error('Ficha ausente');
    const r = { nivel: 12, mortes: 1, general: 0 };
    const validos = { arvore_viva: r, sombra_roubada: r, reflexo_do_sonho: r, sino_vaelthor: r, sino_raspa: r };
    const encontros = { ...validos, boneco: r, lobo_espiritual: r };
    const diario = Object.keys(encontros).map(id => `criatura:${id}`);
    conferirExtras(ctx, { diario, encontros }, j.bolsa, 0);
    expect(j.bolsa.encontros).toEqual(validos);
  });

  it('exclui bonecos, personagens, NPCs aliados e invocações, preservando os lacaios do chefe', () => {
    const estado = criarEstado({ faseId: 'teste', semente: 1 });
    const j = criarJogador(obter(CONTEUDO.classes.get('mago')), 'j', 3, 3, ctx.balance);
    const viajante = alvoDe('esqueleto');
    viajante.equipe = j.equipe;
    estado.entidades.push(j, viajante);
    for (const e of [j, alvoDe('boneco'), alvoDe('lobo_espiritual'), { ...viajante, controlador: 'remoto' as const }]) {
      expect(especieInspecionavel(ctx, e)).toBe(false);
      expect(fatorDaMagia(estado, ctx, e, 'escombros')).toBe(1);
    }
    expect(fatorDaMagia(estado, ctx, viajante, 'escombros')).toBe(1);
    const sombra = alvoDe('sombra_roubada');
    sombra.criatura = { donoId: 'chefe' };
    expect(especieInspecionavel(ctx, sombra)).toBe(true);
    expect(fatorDaMagia(estado, ctx, sombra, 'escombros')).toBe(0.9);
  });

  it('distingue alvo único de projétil perfurante, salto, feixe, área e escombros', () => {
    const seta = magia('seta_arcana');
    expect(tipoDeMagia(seta)).toBe('alvo_unico');
    expect(tipoDeMagia({ ...seta, perfura: true })).toBeNull();
    expect(tipoDeMagia({ ...seta, tipoAtaque: 'fisico' })).toBeNull();
    expect(tipoDeMagia(magia('cadeia_raio'))).toBe('cadeia');
    expect(tipoDeMagia(magia('feixe_raio'))).toBe('feixe');
    expect(tipoDeMagia(magia('bola_de_fogo'))).toBe('area');
    expect(tipoDeMagia(magia('telecinese_chuva'))).toBe('escombros');
    expect(tipoDeMagia(magia('telecinese_arremesso'))).toBe('escombros');
  });

  it.each(['campanha', 'mundo'])('o dano direto de %s aplica exatamente uma vez o fator anunciado', modo => {
    const dano = (preset: string, id: string, neutro = false) => {
      const c = { ...contexto(ctx.fase, ctx.balance, modo) };
      const estado = criarEstado({ faseId: 'teste', semente: 11 });
      const alvo = alvoDe(preset);
      alvo.hp = alvo.hpMax = 10000;
      estado.entidades.push(alvo);
      if (neutro) {
        const presets = new Map(c.conteudo.presets);
        presets.set(preset, { ...especie(preset), resistenciasMagias: {} });
        c.conteudo = { ...c.conteudo, presets };
      }
      const hab = { ...magia(id), formulaDano: '500', efeitos: [] };
      const fonte = { id: 'fonte', equipe: 'jogadores', bonusAtributo: 0, multRolagem: 1, potencia: 1,
        d20Minimo: 20, carisma: 0, multDano: 1, multCura: 1 };
      aplicarImpacto(estado, c, alvo, { acaoId: 1, hab, fonte, indice: 0 }, []);
      return alvo.hpMax - alvo.hp;
    };
    for (const [p, h, pct] of [
      ['zunzum', 'seta_arcana', -10], ['lobo', 'bola_de_fogo', 10], ['goblin', 'cadeia_raio', 10],
      ['lobo', 'cadeia_raio', -10], ['esqueleto', 'feixe_raio', -6],
      ['esqueleto', 'telecinese_chuva', 12], ['goblin', 'telecinese_arremesso', -8], ['troll', 'feixe_raio', 10],
    ] as const) {
      const base = dano(p, h, true);
      expect(base, h).toBeGreaterThan(0);
      expect(Math.abs(dano(p, h) - base * (1 + pct / 100)), h).toBeLessThanOrEqual(1);
    }
  });

  it('o choque de escombros do Éter também usa o fator da espécie', () => {
    // Amplia a base para que o arredondamento de golpes de 1 ou 2 de dano não masque o fator.
    const c = { ...ctx, balance: { ...ctx.balance, tatica: { ...ctx.balance.tatica, colisaoDano: 200 } } };
    const estado = criarEstado({ faseId: 'teste', semente: 1 });
    estado.tick = 5;
    const j = criarJogador(obter(CONTEUDO.classes.get('alquimista')), 'j', 2, 3, c.balance);
    const alvo = alvoDe('esqueleto');
    alvo.hpMax = alvo.hp = 500;
    estado.entidades.push(j, alvo);
    estado.objetos.push(novoObjeto('p', 'quebravel', 6, 3, { abertoTick: 1, destrocos: 2 }));
    atrairEscombros(estado, c, j, {}, j, 5, 2, []);
    expect(alvo.hpMax - alvo.hp).toBe(112);
  });

  it('preserva a descoberta no evento da campanha mesmo após a remoção da criatura', () => {
    const estado = criarEstado({ faseId: 'teste', semente: 1 });
    const j = criarJogador(obter(CONTEUDO.classes.get('mago')), 'j', 3, 3, ctx.balance);
    const c = alvoDe('lobo');
    estado.entidades.push(j, c);
    c.hp = 0;
    c.participacao.push({ id: j.id, tick: estado.tick });
    const eventos: EventoSimulacao[] = [];
    processarMortes(estado, ctx, eventos);
    expect(estado.entidades).not.toContain(c);
    registrarDescobertas(estado, ctx, eventos, []);
    expect(j.bolsa?.diario).toContain('criatura:lobo:caiu');
  });
});
