import { describe, expect, it } from 'vitest';
import { iniciarAcao, processarAcoes } from '../../src/combat/acao';
import { tiroLivre } from '../../src/combat/linha-de-tiro';
import { quebrarEm } from '../../src/combat/quebraveis';
import { moldarTerra } from '../../src/combat/relevo-temporario';
import { muralhaEm } from '../../src/combat/tatica';
import { porteDaLanca, processarTelecineses, raioDoCerco } from '../../src/combat/telecinese';
import { TELECINESE } from '../../src/combat/telecinese-catalogo';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { ticksDe } from '../../src/core/tempo';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { processarObjetosDoMundo } from '../../src/mundo/objetos-mundo';
import { novoObjeto } from '../../src/world/objeto-novo';
import { DURACAO_RECONSTRUCAO, inicioDaVolta } from '../../src/world/reconstrucao';
import { comKit, CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function montar(id = 'telecinese_rajada') {
  const estado = criarEstado({ semente: 23, faseId: 'teste' });
  const ctx = contexto(faseDeTexto(SALA_ABERTA));
  const classe = CONTEUDO.classes.get('mago');
  const preset = CONTEUDO.presets.get('goblin');
  if (!classe || !preset) throw new Error('Conteúdo do cenário ausente');
  const mago = (nome: string, y: number) => comKit(criarJogador(classe, nome, 2, y, ctx.balance), [id]);
  const ator = mago('m', 4);
  const outro = mago('n', 5);
  const alvo = criarInimigo(preset, 'g', id === 'telecinese_redemoinho' ? 4 : 5, 4, ctx.balance);
  alvo.hp = 9999;
  estado.entidades.push(ator, outro, alvo);
  estado.tick = 10;
  const eventos: EventoSimulacao[] = [];
  function objeto(x: number, ref = 'barril') {
    const o = novoObjeto(`q:${x}`, 'quebravel', x, 4, { ref });
    estado.objetos.push(o);
    return o;
  }
  const usar = (e = ator) => iniciarAcao(estado, ctx, e, id, { x: 6, y: 4 }, eventos);
  function avancar() {
    for (let i = 0; i < ticksDe(3500); i++) {
      estado.tick++;
      processarAcoes(estado, ctx, eventos);
      processarTelecineses(estado, ctx, eventos);
    }
    // Uma falha crítica também conta como disparo. A cadência independe da rolagem do d20.
    return eventos.filter(e => e.t === 'impacto' && e.alvoId === alvo.id && e.habilidadeId === id).map(e => e.tick);
  }
  return { estado, ctx, ator, outro, alvo, usar, objeto, avancar, eventos };
}

describe('cenário elemental', () => {
  it('a luz antecipa a reconstrução uma vez e mantém os 3 s de proteção', () => {
    const { estado, ctx, ator, objeto, eventos, usar } = montar();
    const o = objeto(6);
    const atingir = () => quebrarEm(estado, ctx, [o], ator, eventos, 'sagrado');
    quebrarEm(estado, ctx, [o], ator, eventos, 'fogo');
    expect(o.reacao).toBe('fogo');
    expect(inicioDaVolta(o)).toBe(estado.tick + ticksDe(60000));
    estado.tick += 40;
    expect(atingir()).toBe(0);
    expect(inicioDaVolta(o)).toBe(estado.tick);
    expect(usar()).toBe(false);
    estado.tick += DURACAO_RECONSTRUCAO - 1;
    processarObjetosDoMundo(estado, ctx);
    expect(atingir()).toBe(0);
    estado.tick++;
    processarObjetosDoMundo(estado, ctx);
    expect(o.destrocos).toBeUndefined();
    expect(atingir()).toBe(1);
    expect(inicioDaVolta(o)).toBe(estado.tick);
  });

  it('raio alcança dois vizinhos sem duplicar a recompensa', () => {
    const { estado, ctx, ator, objeto, eventos } = montar();
    const o = objeto(4);
    objeto(6);
    objeto(8);
    objeto(10);
    expect(quebrarEm(estado, ctx, [o], ator, eventos, 'raio')).toBe(1);
    expect(o.arcos).toEqual([{ x: 6, y: 4 }, { x: 8, y: 4 }]);
    expect(eventos.filter(e => e.t === 'quebrou')).toHaveLength(1);
  });

  it.each(['trevas', 'gelo', 'terra', 'veneno', 'psiquico'] as const)('reage ao impacto de %s na vegetação', elemento => {
    const { estado, ctx, ator, objeto, eventos } = montar();
    const o = objeto(4, 'arbusto');
    quebrarEm(estado, ctx, [o], ator, eventos, elemento);
    expect(o.reacao).toBe(['veneno', 'psiquico'].includes(elemento) ? undefined : elemento);
    expect(o.destrocos).toBe(3);
  });

  it('a terra impede passagem e disparos por 3 s, preservando a célula ocupada', () => {
    const { estado, ctx, ator } = montar();
    const origem = { x: 4, y: 2 }, destino = { x: 4, y: 6 };
    const caminho = () => tiroLivre(estado, ctx, origem, destino);
    expect(caminho()).toBe(true);
    moldarTerra(estado, ctx, ator, 'pedregulho', 17, { x: 4, y: 4 });
    expect(muralhaEm(estado, 4, 3)).toBeTruthy();
    expect(muralhaEm(estado, 4, 5)).toBeTruthy();
    expect(caminho()).toBe(false);
    expect(tiroLivre(estado, ctx, ator, { x: 5, y: 4 })).toBe(true);
    moldarTerra(estado, ctx, ator, 'forma_urso', 18, ator);
    expect(muralhaEm(estado, 2, 5)).toBeFalsy(); // O segundo jogador já está nesta célula.
    estado.tick += ticksDe(3000);
    expect(caminho()).toBe(true);
  });
});

describe('telecinese', () => {
  it('reserva no servidor e não gasta mana com pilha insuficiente ou disputada', () => {
    const { estado, ctx, ator, outro, objeto, usar, eventos } = montar();
    const o = objeto(4, 'arbusto');
    quebrarEm(estado, ctx, [o], ator, eventos);
    const mana = ator.mana;
    expect(usar()).toBe(false);
    expect(ator.mana).toBe(mana);
    expect(o.destrocos).toBe(3);
    const barril = objeto(6);
    quebrarEm(estado, ctx, [barril], ator, eventos);
    expect(usar()).toBe(true);
    expect(ator.mana).toBeLessThan(mana);
    expect(barril.destrocos).toBe(3);
    expect(usar(outro)).toBe(false);
    expect(outro.mana).toBe(mana);
  });

  it('aumenta a lança e o anel conforme a quantidade', () => {
    expect(TELECINESE.size).toBe(10);
    expect(porteDaLanca(10)).toBeGreaterThan(porteDaLanca(3));
    expect(raioDoCerco(10)).toBeGreaterThan(raioDoCerco(3));
  });

  it.each([...TELECINESE.keys()])('%s depende de escombros e resolve seu efeito', id => {
    const { estado, ctx, ator, objeto, usar, avancar, eventos } = montar(id);
    expect(usar()).toBe(false);
    const o = objeto(7);
    quebrarEm(estado, ctx, [o], ator, eventos);
    expect(usar()).toBe(true);
    const acertos = avancar();
    expect(estado.telecineses).toBeUndefined();
    if (id === 'telecinese_cerco') {
      expect(muralhaEm(estado, 6, 3)).toBeTruthy();
      estado.tick += ticksDe(1000);
      expect(muralhaEm(estado, 6, 3)).toBeFalsy();
    } else {
      expect(acertos.length).toBeGreaterThan(0);
      expect(estado.entidades.find(e => e.id === 'g')?.hp).toBeLessThan(9999);
    }
    if (id === 'telecinese_trinca' || id === 'telecinese_rajada') {
      const forte = id === 'telecinese_trinca';
      expect(acertos).toHaveLength(forte ? 3 : 5);
      expect(Math.abs((acertos[1] ?? 0) - (acertos[0] ?? 0) - ticksDe(forte ? 420 : 125))).toBeLessThanOrEqual(1);
    }
  });
});
