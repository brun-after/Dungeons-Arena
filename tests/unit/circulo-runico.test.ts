import { describe, expect, it } from 'vitest';
import { fonteDaHabilidade, iniciarAcao, processarAcoes } from '../../src/combat/acao';
import { CIRCULO_RUNICO, parcelaRunica } from '../../src/combat/circulo-runico';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { aplicarEfeito, processarEfeitos } from '../../src/combat/efeitos';
import { aplicarImpacto } from '../../src/combat/golpe';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { clonarEstado, criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { ticksDe } from '../../src/core/tempo';
import { criarEntidade, posicionar } from '../../src/entities/entidade';
import { criarJogador } from '../../src/entities/fabrica';
import { nomeDoEfeito, descreverEfeito } from '../../src/ui/descrever';
import { AURA_DO_ESTADO } from '../../src/render/materiais';
import { PRESETS_PARTICULA } from '../../src/render/presets-particula';
import { comKit, CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
function exigir<T>(x: T | undefined | null) {
  if (x == null) throw Error('Faltou o dado da cena');
  return x;
}
function cena() {
  const estado = criarEstado({ semente: 12, faseId: ctx.fase.id });
  const mago = (id: string) => comKit(criarJogador(exigir(CONTEUDO.classes.get('mago')), id, 2, 4, ctx.balance), [CIRCULO_RUNICO]);
  const inimigo = (id: string, x: number) => criarEntidade({ id, tipo: 'inimigo', x, y: 4, hpMax: 5000, nivel: 1, xpBase: 10 });
  const j = mago('m');
  const a = inimigo('a', 5), b = inimigo('b', 6), fora = inimigo('fora', 8);
  estado.entidades.push(j, a, b, fora);
  const saida: EventoSimulacao[] = [];
  function efeito(tipo: 'escudo' | 'imune_dano' | 'dano_periodico', valor: number, duracaoMs: number) {
    aplicarEfeito(estado, ctx, a, construirEfeito(tipo, { valor, duracaoMs }), j, null, saida);
  }
  function acertar(chave = CIRCULO_RUNICO, conjurador = j, acaoId = 1) {
    const hab = exigir(resolverHabilidade(ctx, chave));
    const fonte = { ...fonteDaHabilidade(conjurador, ctx, estado.tick, hab), d20Minimo: 16, bonusAtributo: 52 };
    aplicarImpacto(estado, ctx, a, { hab, fonte, acaoId, indice: 0 }, saida);
  }
  function avancar(ms: number) {
    for (let i = 0; i < ticksDe(ms); i++) {
      estado.tick++;
      processarEfeitos(estado, ctx, saida);
    }
  }
  const pulsos = () => saida.filter(e => e.t === 'efeitoResultado' && e.habilidadeId === CIRCULO_RUNICO && e.tipo === 'marca_runica');
  return { estado, j, mago, a, b, fora, saida, efeito, acertar, avancar, pulsos };
}

describe('Círculo rúnico', () => {
  it('marca só os alvos da área quando termina a conjuração e os acompanha ao saírem', () => {
    const { estado, j, a, b, fora, saida, avancar, pulsos } = cena();
    posicionar(b, 9, 4);
    expect(iniciarAcao(estado, ctx, j, CIRCULO_RUNICO, { x: 5, y: 4 }, saida)).toBe(true);
    posicionar(b, 6, 4);
    for (let i=0; i<ticksDe(1400) && !saida.some(e => e.t === 'impacto'); i++) {
      estado.tick++;
      processarAcoes(estado, ctx, saida);
    }
    expect(a.efeitos.some(f => f.tipo === 'resfriado')).toBe(true);
    expect(b.efeitos.some(f => f.marcaRunica)).toBe(true);
    posicionar(a, 10, 10);
    posicionar(fora, 5, 4);
    const inicio = a.hp;
    avancar(900);
    expect(a.hp).toBe(inicio);
    avancar(2100);
    expect(a.hp).toBeLessThan(inicio);
    expect(fora.hp).toBe(fora.hpMax);
    expect(fora.efeitos).toHaveLength(0);
    expect(pulsos()).toHaveLength(6);
    expect(saida.filter(e => e.t === 'impacto')).toHaveLength(2);
    expect(a.efeitos.some(f => f.marcaRunica)).toBe(false);
  });
  it('identifica a marca no HUD e mostra runas no alvo em vez de brasas', () => {
    const { a, acertar } = cena();
    acertar();
    const f = exigir(a.efeitos.find(x => x.marcaRunica));
    expect(nomeDoEfeito(f.tipo)).toBe('Marca rúnica');
    expect(descreverEfeito({ ...f, duracaoMs: 3000 })).toContain('mesmo fora do círculo');
    expect(PRESETS_PARTICULA[exigir(AURA_DO_ESTADO[f.tipo])].some(p => p.textura === 'runa')).toBe(true);
  });
  it('reduz o total de todos os ranks e não arredonda cada parcela para cima', () => {
    for (const [i, rank] of ctx.balance.habilidades.ranks.entries()) {
      const h = exigir(resolverHabilidade(ctx, CIRCULO_RUNICO + '@' + String(i + 1)));
      expect(h.multDano).toBeCloseTo(.8 * (1 + rank.danoPct / 100));
    }
    for (let n = 1; n < 301; n++) {
      expect([1,2,3].reduce((s,k) => s + parcelaRunica(n,k), 0)).toBe(n);
      expect(parcelaRunica(n,4)).toBe(0);
    }
    const { a, estado, acertar, avancar, pulsos } = cena();
    acertar();
    const entrada = a.hpMax - a.hp;
    const { saldo } = exigir(a.efeitos.find(f => f.marcaRunica)?.marcaRunica);
    expect(entrada).toBe(Math.round((entrada+saldo)/4));
    const rng = JSON.stringify(estado.rng);
    avancar(4000);
    expect(pulsos().map(p => p.tick)).toEqual([1000,2000,3000].map(ticksDe));
    expect(entrada+saldo).toBe(a.hpMax-a.hp);
    expect(JSON.stringify(estado.rng)).toBe(rng);
  });
  it.each(['nova_glacial@5/amplo,brutal&artilheiro10','nova_glacial^ecoar10&ocultista10','nova_glacial&lamina_runica10'])('integra os bônus de %s aos pulsos sem explosão extra', chave => {
    const { a, estado, acertar, avancar, pulsos } = cena();
    acertar(chave);
    const marca = exigir(a.efeitos.find(f => f.marcaRunica)?.marcaRunica);
    expect(marca.chave).toBe(chave);
    expect(estado.atrasados).toHaveLength(0);
    const hp = a.hp;
    avancar(3500);
    expect(pulsos()).toHaveLength(3);
    expect(hp-a.hp).toBe(marca.saldo);
    expect(a.ultimoGolpe).toEqual({ fonteId:'m', chave });
  });
  it('respeita escudo e imunidade a cada pulso sem cobrar o bloqueado mais tarde', () => {
    const { a, acertar, efeito, avancar } = cena();
    acertar();
    const { saldo } = exigir(a.efeitos.find(f => f.marcaRunica)?.marcaRunica);
    const hp = a.hp;
    efeito('escudo', 500, 1200);
    avancar(1000);
    expect(a.hp).toBe(hp);
    efeito('imune_dano', 0, 1500);
    avancar(1000);
    expect(a.hp).toBe(hp);
    avancar(1000);
    expect(a.hp).toBe(hp - parcelaRunica(saldo,3));
  });
  it('não cria marca com imunidade na invocação', () => {
    const { a, acertar, efeito, avancar } = cena();
    efeito('imune_dano', 0, 100);
    acertar();
    avancar(3000);
    expect(a.hp).toBe(a.hpMax);
    expect(a.efeitos.some(f => f.marcaRunica)).toBe(false);
  });
  it('separa autores e dano periódico comum, e conserva os saldos ao clonar um combate', () => {
    const { a, estado, acertar, efeito, avancar, mago, pulsos, saida } = cena();
    const outro = mago('m2');
    estado.entidades.push(outro);
    acertar();
    acertar(CIRCULO_RUNICO, outro, 2);
    efeito('dano_periodico', 3, 3000);
    expect(a.efeitos.filter(f => f.tipo === 'dano_periodico')).toHaveLength(1);
    expect(a.efeitos.filter(f => f.tipo === 'marca_runica')).toHaveLength(2);
    expect(saida.filter(e => e.t === 'efeitoAplicado' && e.habilidadeId === CIRCULO_RUNICO && e.tipo === 'marca_runica')).toHaveLength(2);
    avancar(1000);
    const copia = clonarEstado(estado);
    avancar(2000);
    while (copia.tick < estado.tick) {
      copia.tick++;
      processarEfeitos(copia, ctx, []);
    }
    expect(copia.entidades.find(e => e.id === 'a')?.hp).toBe(a.hp);
    expect(pulsos().map(e => e.t === 'efeitoResultado' && e.origemId)).toEqual(['m','m2','m','m2','m','m2']);
  });
});
