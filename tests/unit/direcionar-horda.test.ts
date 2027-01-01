import { describe, expect, it } from 'vitest';
import { lerComando } from '../../src/arena/protocolo';
import { erguer } from '../../src/combat/necromancia';
import { registrarParticipacao } from '../../src/combat/participacao';
import { alvoOfensivoValido } from '../../src/combat/selecao-de-alvos';
import type { Comando } from '../../src/core/comandos';
import { criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import { ticksDe } from '../../src/core/tempo';
import { posicionar } from '../../src/entities/entidade';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { criarEstadoIa, processarIa } from '../../src/entities/ia';
import { veTrevas } from '../../src/render/cores-necromancia';
import { textoIndicador } from '../../src/render/indicador-entidade';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function obter<T>(x: T | undefined | null) {
  if (!x) throw new Error('Cenário incompleto');
  return x;
}

function cena() {
  const ctx = contexto(faseDeTexto(SALA_ABERTA), undefined, 'cooperativo');
  const s = criarEstado({ faseId: 'teste', semente: 123 });
  const dono = criarJogador(obter(CONTEUDO.classes.get('necromante')), 'n', 3, 5, ctx.balance);
  dono.autoAtaque = false;
  s.entidades.push(dono);
  const servo = () => {
    expect(erguer(s, ctx, dono, 'servo', null, [])).toBe(true);
    return obter(s.entidades.at(-1));
  };
  const morto = servo();
  posicionar(morto, 4, 5);
  const inimigo = (x: number) => {
    const e = criarInimigo(obter(CONTEUDO.presets.get('orc')), 'orc' + String(x), x, 5, ctx.balance);
    e.arquetipo = 'boneco';
    e.equipe = 'monstros';
    e.ia = criarEstadoIa(s, e, ctx.balance.ia);
    s.entidades.push(e);
    return e;
  };
  const perto = inimigo(5), longe = inimigo(9);
  const pensar = () => { processarIa(s, ctx, []); };
  const passo = (...cmds: Comando[]) => {
    simular(s, ctx, cmds.map(cmd => ({ cmd, entidadeId: dono.id, tick: s.tick })), [], DT_MS);
  };
  return { s, ctx, dono, morto, perto, longe, pensar, passo, servo };
}

const alternar = { t: 'formacaoHorda', modo: 'alternar' } as const;
const proximo = (alvo: string) => ({ t: 'selecionarAlvo', alvo, proximo: true } as const);

describe('Ameaças e direção da horda', () => {
  it('o servo não percebe por proximidade e só passa a ser detectado ao entrar em combate', () => {
    const { s, ctx, dono, morto, perto, pensar } = cena();
    pensar();
    expect(morto.ia?.alvoId).toBeNull();
    expect(morto.acao).toBeNull();
    expect(alvoOfensivoValido(s, ctx, perto, morto)).toBe(false);
    dono.alvoSelecionado = perto.id;
    pensar();
    expect(morto.ia?.alvoId).toBe(perto.id);
    expect(alvoOfensivoValido(s, ctx, perto, morto)).toBe(true);
  });

  it('mede a ameaça pelo dono, inclusive durante a hesitação, e desiste fora do raio', () => {
    const { dono, morto, longe, pensar } = cena();
    posicionar(morto, 8, 4);
    const ia = obter(longe.ia);
    ia.modo = 'hesitando';
    ia.alvoId = dono.id;
    pensar();
    expect(morto.ia?.alvoId).toBeNull();
    posicionar(morto, 2, 5);
    posicionar(longe, 8, 5);
    pensar();
    expect(morto.ia?.alvoId).toBe(longe.id);
    ia.modo = 'perseguindo';
    posicionar(longe, 9, 5);
    pensar();
    expect(morto.ia?.alvoId).toBeNull();
    dono.alvoSelecionado = longe.id;
    pensar();
    expect(morto.ia?.alvoId).toBe(longe.id);
  });

  it('não atrai um monstro que só está perto do servo, até receber uma ordem', () => {
    const { s, ctx, dono, morto, longe, pensar } = cena();
    posicionar(dono, 1, 1);
    posicionar(morto, 9, 4);
    const vigia = criarInimigo(obter(CONTEUDO.presets.get('goblin')), 'vigia', 9, 3, ctx.balance);
    vigia.equipe = longe.equipe;
    s.entidades.push(vigia);
    pensar();
    expect(vigia.ia?.alvoId).toBeNull();
    dono.alvoSelecionado = longe.id;
    pensar();
    s.tick++;
    pensar();
    expect(vigia.ia?.alvoId).toBe(morto.id);
  });

  it('só a invocação atingida revida, mesmo fora do raio', () => {
    const { s, ctx, morto, longe, servo, pensar } = cena();
    const outro = servo();
    registrarParticipacao(morto, longe.id, s.tick, ctx);
    pensar();
    expect(morto.ia?.alvoId).toBe(longe.id);
    expect(outro.ia?.alvoId).toBeNull();
    s.tick += ticksDe(ctx.balance.combate.janelaParticipacaoS * 1000) + 1;
    pensar();
    expect(morto.ia?.alvoId).toBeNull();
  });

  it('o próximo alvo após alternar prevalece sobre o revide e a guarda, com +20 uma vez', () => {
    const { s, ctx, morto, servo, dono, perto, longe, passo } = cena();
    const outro = servo();
    posicionar(longe, 8, 5);
    dono.alvoSelecionado = perto.id;
    registrarParticipacao(morto, perto.id, s.tick, ctx);
    passo(alternar);
    expect(dono.dominioMortos?.pontos).toBe(50);
    passo(obter(lerComando(proximo(longe.id))));
    expect(dono.dominioMortos?.pontos).toBe(70);
    expect(morto.acao?.alvoId).not.toBe(perto.id);
    for (const e of [morto, outro]) expect(e.ia?.alvoId).toBe(longe.id);
    passo(proximo(perto.id));
    for (const e of [morto, outro]) expect(e.ia?.alvoId).toBe(perto.id);
    expect(dono.dominioMortos?.pontos).toBe(70);
  });

  it('clique, trava, mesmo alvo, troca tardia e escolha direta de formação não pontuam', () => {
    const { s, dono, perto, longe, passo } = cena();
    posicionar(longe, 8, 5);
    passo(alternar, { t: 'selecionarAlvo', alvo: perto.id });
    passo(proximo(perto.id), { t: 'selecionarAlvo', alvo: perto.id, travar: false });
    s.tick += ticksDe(3100);
    passo(proximo(longe.id));
    passo({ t: 'formacaoHorda', modo: 'livre' }, proximo(perto.id));
    expect(dono.dominioMortos?.pontos).toBe(50);
    expect(dono.dominioMortos?.focoDirigido).toBeUndefined();
  });

  it('a troca automática após o abate não direciona a horda', () => {
    const { s, dono, perto, longe, passo } = cena();
    dono.alvoSelecionado = longe.id;
    dono.autoAtaque = true;
    longe.hp = 0;
    posicionar(perto, 3, 4);
    Object.assign(obter(perto.ia), { modo: 'perseguindo', alvoId: dono.id });
    passo(alternar);
    for (let i = 0; i < 18 && dono.alvoSelecionado !== perto.id; i++) passo();
    expect(dono.alvoSelecionado).toBe(perto.id);
    expect(dono.dominioMortos?.pontos).toBe(50);
    expect(dono.dominioMortos?.focoDirigido).toBeUndefined();
    expect(s.tick).toBeLessThan(ticksDe(3000));
  });

  it('reserva o contorno aos aliados e ao dono e suprime só a interrogação do morto', () => {
    const { s, ctx, dono, morto, perto, pensar } = cena();
    pensar();
    const aliado = { ...dono, id: 'aliado' };
    expect(veTrevas(dono, morto, s, ctx.modo)).toBe(true);
    expect(veTrevas(aliado, morto, s, ctx.modo)).toBe(true);
    expect(veTrevas(perto, morto, s, ctx.modo)).toBe(false);
    expect(veTrevas(undefined, morto, s, ctx.modo)).toBe(false);
    obter(morto.ia).modo = obter(perto.ia).modo = 'hesitando';
    expect(textoIndicador(morto, 0)).toBe('');
    expect(textoIndicador(perto, 0)).toBe('?');
  });
});
