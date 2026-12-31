import { describe, expect, it } from 'vitest';
import { anelDeVida, COR_ANEL_NECROMANTE } from '../../src/render/anel-invocacao';
import { criarEstado } from '../../src/core/estado';
import { criarInimigo } from '../../src/entities/fabrica';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function cena() {
  const ctx = contexto(faseDeTexto(SALA_ABERTA));
  const estado = criarEstado({ semente: 7, faseId: ctx.fase.id });
  const preset = CONTEUDO.presets.get('esqueleto_profano');
  if (!preset) throw Error('Faltou o esqueleto');
  const morto = criarInimigo(preset, 'morto', 3, 3, ctx.balance);
  morto.hp = morto.hpMax = 100;
  morto.invocacao = {
    criadoTick: 0, expiraTick: 500, donoId: 'mestre', necromancia: 'reanimado',
    comportamento: 'agressivo', avatar: false, dominado: false, golpesRestantes: 0,
    nivelDominacao: 0, abates: 0, ataquesTotal: 36, ataquesRestantes: 36,
    resistenciaTotal: 100, resistenciaRestante: 100,
  };
  return { morto, inv: morto.invocacao, estado, anel: () => anelDeVida(morto, estado) };
}

describe('anel de vida da horda', () => {
  it('só a vida determina o arco, a cor e a opacidade, inclusive no fim do prazo de um reforço', () => {
    const { morto, inv, estado, anel } = cena();
    const cheio = { fracao: 1, cor: COR_ANEL_NECROMANTE, alpha: 0.95 };
    expect(anel()).toEqual(cheio);
    inv.extra = true;
    estado.tick = inv.expiraTick - 1;
    inv.ataquesRestantes = 1;
    inv.resistenciaRestante = 12;
    expect(anel()).toEqual(cheio);
    morto.hp = 50;
    expect(anel()).toEqual({ ...cheio, fracao: 0.5 });
    morto.hp = 1;
    expect(anel()?.fracao).toBe(0.01);
    expect(anel()?.alpha).toBeLessThan(0.35);
    expect(anel()?.cor).not.toBe(COR_ANEL_NECROMANTE);
    morto.hp = 0;
    expect(anel()?.fracao).toBe(0);
  });

  it('a cura aumenta o círculo mesmo sem renovar reserva ou ataques', () => {
    const { morto, inv, anel } = cena();
    inv.expiraTick = Number.MAX_SAFE_INTEGER;
    inv.ataquesRestantes = 2;
    inv.resistenciaRestante = morto.hp = 15;
    expect(anel()?.fracao).toBe(0.15);
    morto.hp = 85;
    expect(anel()?.fracao).toBe(0.85);
    expect(inv.resistenciaRestante).toBe(15);
    expect(inv.ataquesRestantes).toBe(2);
  });
});
