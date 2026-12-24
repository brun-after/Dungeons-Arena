// Marco 40 (13/11/2026, D-163): os combos de papel — a skill anterior de um papel e esta de outro mudam esta — e o
// desdobramento pelo eixo mais forte.
import { describe, expect, it } from 'vitest';
import { papelDe } from '../../src/combat/combos-papel';
import { comCombosDoLancamento } from '../../src/combat/combos-assinados';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import type { Habilidade } from '../../src/combat/habilidades';
import type { Papel } from '../../src/combat/eixos';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { criarEntidade } from '../../src/entities/entidade';
import { criarJogador } from '../../src/entities/fabrica';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const obter = <T,>(v: T | undefined | null): T => {
  if (v === undefined || v === null) throw new Error('ausente');
  return v;
};
const hab = (chave: string) => obter(resolverHabilidade(ctx, chave));

function cena(papelAntes: Papel, alvoNoAntes = true) {
  const estado = criarEstado({ semente: 5, faseId: ctx.fase.id });
  const j = criarJogador(obter(CONTEUDO.classes.get('guerreiro')), 'j', 3, 3, ctx.balance);
  const inimigo = criarEntidade({ id: 'i', tipo: 'inimigo', x: 4, y: 3, hpMax: 100, nivel: 1, xpBase: 10 });
  estado.entidades.push(j, inimigo);
  j.ultimaDePapel = { id: 'outra', papel: papelAntes, tick: 0, alvoId: alvoNoAntes ? 'i' : null, atingidos: 2, abateu: false, alvos: ['i'], miraX: 4, miraY: 3 };
  const saida: EventoSimulacao[] = [];
  const lancar = (h: Habilidade) => comCombosDoLancamento(estado, ctx, j, h, inimigo, { x: inimigo.x, y: inimigo.y }, saida);
  return { estado, j, inimigo, saida, lancar };
}
const feitos = (saida: EventoSimulacao[]) => saida.flatMap((e) => (e.t === 'comboFeito' ? [e.combo] : []));
const ativo = (h: Habilidade, papel: Papel): Habilidade => ({ ...h, papel });

describe('combos de papel (D-163)', () => {
  it('cada combo do Códex está nos dados, e toda skill tem papel', () => {
    expect(CONTEUDO.combosDePapel.combos.size).toBe(20);
    expect(Object.keys(CONTEUDO.combosDePapel.desdobramentos)).toHaveLength(9);
    for (const d of CONTEUDO.definicoes.values()) expect(['dano', 'controle', 'cura', 'defesa', 'mobilidade', 'invocacao']).toContain(papelDe(d.base));
    expect(papelDe(hab('levante_profano'))).toBe('invocacao');
  });

  it('Golpe no preso: +30% de dano e o controle no alvo dura mais', () => {
    const c = cena('controle');
    c.inimigo.efeitos.push({ ...construirEfeito('enraizado', { duracaoMs: 1000 }), ateTick: 20, proximoTick: 0, inicioTick: 0, acumulos: 1, origemId: 'j' });
    const base = ativo(hab('lamina_em_brasa'), 'dano');
    const h = c.lancar(base);
    expect(feitos(c.saida)).toEqual(['golpe_no_preso']);
    expect(h.multDano).toBeCloseTo(base.multDano * 1.3);
    expect(c.inimigo.efeitos[0]?.ateTick).toBeGreaterThan(20);
  });

  it('sem o alvo preso, não há Golpe no preso; fora da janela, nenhum combo', () => {
    const c = cena('controle');
    c.lancar(ativo(hab('lamina_em_brasa'), 'dano'));
    expect(feitos(c.saida)).toEqual([]);
    const d = cena('mobilidade');
    d.estado.tick = 10_000;
    d.lancar(ativo(hab('lamina_em_brasa'), 'dano'));
    expect(feitos(d.saida)).toEqual([]);
  });

  it('Prisão dupla dobra o controle e deixa o alvo firme depois', () => {
    const c = cena('controle');
    const base = ativo({ ...hab('lamina_em_brasa'), efeitos: [construirEfeito('atordoar', { duracaoMs: 1000 })] }, 'controle');
    const h = c.lancar(base);
    expect(feitos(c.saida)).toEqual(['prisao_dupla']);
    expect(h.efeitos.find((e) => e.tipo === 'atordoar')?.duracaoMs).toBe(2000);
    expect(h.efeitos.find((e) => e.tipo === 'efeito_atrasado')?.interno?.tipo).toBe('firme');
  });

  it('Embalo empurra; Ritmo devolve metade do custo', () => {
    const c = cena('mobilidade');
    const h = c.lancar(ativo(hab('lamina_em_brasa'), 'dano'));
    expect(feitos(c.saida)).toEqual(['embalo']);
    expect(h.efeitos.some((e) => e.tipo === 'empurrao')).toBe(true);
    const r = cena('mobilidade');
    r.j.mana = 0;
    const mover = ativo({ ...hab('lamina_em_brasa'), custoRecurso: 10 }, 'mobilidade');
    r.lancar(mover);
    expect(feitos(r.saida)).toEqual(['ritmo']);
    expect(r.j.mana).toBe(5);
  });

  it('Sangue por sangue cresce a cura por inimigo atingido', () => {
    const c = cena('dano');
    const base = ativo(hab('lamina_em_brasa'), 'cura');
    expect(c.lancar(base).multCura).toBeCloseTo(base.multCura * 1.5);
  });

  it('o eixo da skill desdobra: com a marca, o combo deixa uma marca a mais', () => {
    const c = cena('mobilidade');
    const h = c.lancar({ ...ativo(hab('lamina_em_brasa'), 'dano'), formas: [{ mod: 'marca', faixa: 6 }] });
    expect(h.efeitos.some((e) => e.tipo === 'marca_estilo')).toBe(true);
  });
});

describe('combos assinados das classes (D-163)', () => {
  // Marco 58 (29/11/2026, D-212): todas as classes com os mesmos combos — 10 assinados (classe + classe), 10 de ofício
  // (classe + qualquer skill comum de um núcleo, metade em cada sentido) e 3 que fecham com o kit inicial.
  it('são iguais entre as classes: 10 assinados, 10 de ofício e 3 no kit inicial', () => {
    const nucleos = new Set([...CONTEUDO.definicoes.values()].map((d) => d.nucleo).filter((n) => n !== undefined));
    const porClasse = new Map<string, { assinados: number; oficio: number; ida: number; kit: number; usos: Map<string, number> }>();
    for (const k of CONTEUDO.combosAssinados.values()) {
      const c = obter(CONTEUDO.classes.get(k.classe));
      const daClasse = [...c.exclusivas, ...c.saidas];
      const conta = porClasse.get(k.classe) ?? { assinados: 0, oficio: 0, ida: 0, kit: 0, usos: new Map<string, number>() };
      porClasse.set(k.classe, conta);
      // Marco 63 (D-237): a skill comum que o Artífice já traz (o Arremesso em Massa) não tem núcleo: vale por ela mesma.
      const semNucleo = c.geralInicial && !CONTEUDO.definicoes.get(c.geralInicial)?.nucleo ? c.geralInicial : undefined;
      const comum = [k.antes, k.depois].find((x) => x.startsWith('@') || x === semNucleo);
      for (const id of [k.antes, k.depois]) {
        if (id === semNucleo) continue;
        if (id === comum) expect(nucleos, k.id).toContain(id.slice(1));
        else expect(daClasse, k.id).toContain(id);
      }
      const geral = CONTEUDO.definicoes.get(c.geralInicial ?? '')?.nucleo;
      if (comum) {
        conta.oficio++;
        if (k.antes === comum) conta.ida++;
        if ((comum === semNucleo || comum === `@${geral ?? ''}`) && [k.antes, k.depois].some((x) => c.iniciais.includes(x))) conta.kit++;
      } else {
        conta.assinados++;
        for (const id of [k.antes, k.depois]) conta.usos.set(id, (conta.usos.get(id) ?? 0) + 1);
        if (c.iniciais.includes(k.antes) && c.iniciais.includes(k.depois)) conta.kit++;
      }
    }
    expect(porClasse.size).toBe(7); // marco 63 (D-237): o Artífice
    for (const [classe, conta] of porClasse) {
      expect({ classe, assinados: conta.assinados, oficio: conta.oficio, ida: conta.ida, kit: conta.kit }).toEqual({ classe, assinados: 10, oficio: 10, ida: 5, kit: 3 });
      const c = obter(CONTEUDO.classes.get(classe));
      for (const id of c.exclusivas) expect(conta.usos.get(id) ?? 0, `${classe}: ${id}`).toBeGreaterThanOrEqual(2);
    }
  });

  it('o assinado vem no lugar do de papel: o Aríete aumenta a área do tremor', () => {
    const c = cena('mobilidade');
    obter(c.j.ultimaDePapel).id = 'investida_de_escudo';
    const base = hab('salto_esmagador');
    const h = c.lancar(base);
    expect(feitos(c.saida)).toEqual(['ariete']);
    expect(h.raioArea).toBe(base.raioArea + 1);
  });

  it('o Moedor puxa quem a investida atingiu; a Tempestade de aço agenda a saraivada central', () => {
    const c = cena('mobilidade');
    obter(c.j.ultimaDePapel).id = 'investida_de_escudo';
    c.inimigo.x = 7;
    c.lancar(hab('redemoinho'));
    expect(c.inimigo.x).toBeLessThan(7);
    const d = cena('dano');
    obter(d.j.ultimaDePapel).id = 'chuva_de_flechas';
    d.lancar(hab('tiro_em_leque'));
    expect(d.estado.fases?.some((f) => f.chave === 'combo_saraivada_central' && f.x === 4 && f.y === 3)).toBe(true);
  });
});
