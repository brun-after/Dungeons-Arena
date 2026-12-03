import { describe, expect, it } from 'vitest';
import { iniciarAcao, processarAcoes } from '../../src/combat/acao';
import { invocar } from '../../src/combat/efeitos-fluxo';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { processarCampos } from '../../src/combat/tatica';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function exigir<T>(valor: T | null | undefined, nome: string): T {
  if (valor == null) throw new Error(`Ausente no cenário: ${nome}`);
  return valor;
}

const ctx = contexto(faseDeTexto(SALA_ABERTA));
function cena(classe = 'mago') {
  const estado = criarEstado({ semente: 9, faseId: ctx.fase.id });
  const eventos: EventoSimulacao[] = [];
  const jogador = (id: string, x: number, y: number) => {
    const e = criarJogador(exigir(CONTEUDO.classes.get(classe), classe), id, x, y, ctx.balance);
    estado.entidades.push(e);
    return e;
  };
  const hostil = (id: string, x: number, y: number) => {
    const e = criarInimigo(exigir(CONTEUDO.presets.get('boneco'), 'boneco'), id, x, y, ctx.balance);
    estado.entidades.push(e);
    return e;
  };
  const dono = jogador('a', 3, 5);
  const usar = (id: string, mira: string | { x: number; y: number }) => {
    expect(iniciarAcao(estado, ctx, dono, id, mira, eventos, true)).toBe(true);
    const chegada = exigir(dono.acao, 'ação em curso').lancamentoTick;
    for (; estado.tick < chegada;) { estado.tick++; processarAcoes(estado, ctx, eventos); }
  };
  return { estado, eventos, jogador, hostil, dono, usar };
}

describe('espaço, equipe e instante de cada resultado', () => {
  it.each([false, true])('o espectro nasce no fim do traço ou ao lado da mira ocupada (%s)', ocupado => {
    const { estado, usar, hostil } = cena();
    const mira = { x: 7, y: 5 };
    if (ocupado) hostil('guarda', mira.x, mira.y);
    usar('fusao_invocacao_no_fim', mira);
    const espectro = exigir(estado.entidades.find(e => e.invocacao?.donoId === 'a'), 'espectro');
    expect(Math.max(Math.abs(espectro.x - mira.x), Math.abs(espectro.y - mira.y))).toBe(ocupado ? 1 : 0);
  });

  it.each([...CONTEUDO.ultimates.keys()])('emite a abertura na liberação de %s inclusive para as reservas do catálogo', id => {
    const { hostil, eventos, usar } = cena();
    const inimigo = hostil('presa', 5, 5);
    usar(id, inimigo.id);
    const fases = eventos.filter(e => e.t === 'faseLancada' && e.habilidadeId === id);
    expect(fases).toHaveLength(1);
    expect(fases[0]).toMatchObject({ fonteId: 'a', origem: { x: 3, y: 5 } });
  });

  it('Santuário abre um único campo mesmo sem hostis na borda', () => {
    const { estado, usar } = cena();
    usar('ult_santuario', { x: 6, y: 5 });
    expect(estado.camposTaticos?.filter(c => c.tipo === 'cura')).toHaveLength(1);
  });

  it('Fortaleza ergue a fileira atrás do olhar do dono mesmo sem mira externa', () => {
    const { estado, dono, usar } = cena();
    dono.olhando = 'N';
    usar('ult_fortaleza', dono.id);
    expect(estado.camposTaticos?.filter(c => c.tipo === 'muralha').map(c => [c.x, c.y])).toEqual([[2, 7], [3, 7], [4, 7]]);
    expect(dono.efeitos.some(ef => ef.tipo === 'escudo')).toBe(true);
  });

  it('Santuário cura o interior e prende hostis na borda, com as equipes invertidas nas mesmas células', () => {
    const { estado, eventos, jogador, hostil, usar } = cena();
    const centro = jogador('aliado-centro', 6, 5), beira = jogador('aliado-borda', 8, 5);
    const dentro = hostil('hostil-interior', 6, 6), preso = hostil('hostil-borda', 8, 4), fora = hostil('fora', 9, 4);
    for (const e of [centro, beira, dentro, preso, fora]) e.hp = 10;
    usar('ult_santuario', { x: 6, y: 5 });
    expect(centro.hp).toBeGreaterThan(10);
    for (const e of [beira, dentro, preso, fora]) expect(e.hp).toBe(10);
    expect(eventos.filter(e => e.t === 'efeitoAplicado' && e.tipo === 'enraizado').map(e => 'alvoId' in e && e.alvoId)).toEqual([preso.id]);
    const anterior = centro.hp;
    processarCampos(estado, ctx, eventos);
    expect(centro.hp).toBeGreaterThan(anterior);
    expect(dentro.hp).toBe(10);
    expect(beira.hp).toBe(10);
    estado.tick += 500;
    processarCampos(estado, ctx, eventos);
    expect(estado.camposTaticos).toHaveLength(0);
  });

  it.each([false, true])('Barreira de luz em piso livre ou centro ocupado (%s) conserva uma margem acessível para cura', ocupado => {
    const { estado, jogador, hostil, eventos, usar } = cena();
    if (ocupado) hostil('no-centro', 6, 5);
    const protegido = jogador('na-margem', 5, 5);
    protegido.hp = 10;
    usar('muro_sagrado', { x: 6, y: 5 });
    const muros = (estado.camposTaticos ?? []).filter(c => c.tipo === 'muralha');
    expect(muros.map(c => [c.x, c.y])).toEqual(ocupado ? [[6, 4], [6, 6]] : [[6, 4], [6, 5], [6, 6]]);
    expect(estado.camposTaticos).toContainEqual(expect.objectContaining({ tipo: 'cura', habilidadeId: 'muro_sagrado', x: 6, y: 5, raio: 1 }));
    processarCampos(estado, ctx, eventos);
    expect(protegido.hp).toBeGreaterThan(10);
  });

  it.each([false, true])('detona precisamente o servo escolhido, inclusive quando não há servo (%s)', comServo => {
    const { estado, eventos, hostil, dono, usar } = cena('necromante');
    const mira = hostil('mira', 6, 5), vizinho = hostil('junto', 9, 8);
    if (comServo) {
      invocar(estado, ctx, dono, construirEfeito('invocar_temporario', { ref: 'espectro', valor: 1, duracaoMs: 5000 }), eventos);
      const servo = exigir(estado.entidades.find(e => e.invocacao?.donoId === dono.id), 'servo invocado');
      servo.x = 9; servo.y = 7;
    }
    const antes = vizinho.hp;
    usar('explosao_cadaverica', mira.id);
    const explodiu = eventos.filter(e => e.t === 'explodiu' && e.cadaver);
    if (comServo) {
      expect(explodiu).toEqual([expect.objectContaining({ x: 9, y: 7 })]);
      expect(vizinho.hp).toBeLessThan(antes);
    } else {
      expect(explodiu).toHaveLength(0);
      expect(vizinho.hp).toBe(antes);
    }
    expect(mira.hp).toBe(mira.hpMax);
  });

  it('Renascer emite um único pilar na posição do caído mais próximo e cura os aliados vivos', () => {
    const { jogador, eventos, usar } = cena();
    const perto = jogador('perto', 4, 5), longe = jogador('longe', 5, 5), vivo = jogador('vivo', 3, 6);
    for (const e of [perto, longe]) { e.hp = 0; e.morto = true; e.reviverEmTick = 999; }
    vivo.hp = 10;
    usar('ult_renascer', vivo.id);
    expect(eventos.filter(e => e.t === 'reviveu')).toEqual([expect.objectContaining({ id: perto.id, habilidadeId: 'ult_renascer', x: 4, y: 5 })]);
    expect(longe.morto).toBe(true);
    expect(perto.hp).toBe(Math.round(perto.hpMax * 0.3));
    expect(vivo.hp).toBeGreaterThan(10);
  });
});
