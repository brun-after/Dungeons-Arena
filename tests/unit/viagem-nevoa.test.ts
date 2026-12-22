import { describe, expect, it } from 'vitest';
import { Camera } from '../../src/render/camera';
import { criarProjecao } from '../../src/render/projecao';
import { tocarViagem } from '../../src/ui/viagem-necro';
import { lerComando } from '../../src/arena/protocolo';
import { imuneADano } from '../../src/combat/efeitos';
import { podeEntrarNaNevoa } from '../../src/combat/viagem-nevoa';
import type { Comando } from '../../src/core/comandos';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import { clonarEntidade, posicionar, type Entidade } from '../../src/entities/entidade';
import { criarJogador } from '../../src/entities/fabrica';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function cena(mapa = SALA_ABERTA) {
  const ctx = contexto(faseDeTexto(mapa), undefined, 'cooperativo');
  const estado = criarEstado({ faseId: 'teste', semente: 7 });
  const eventos: EventoSimulacao[] = [];
  function jogador(classe: string, x: number, y: number) {
    const ficha = CONTEUDO.classes.get(classe);
    if (!ficha) throw Error(classe);
    const e = criarJogador(ficha, classe, x, y, ctx.balance);
    e.equipe = 'grupo';
    e.autoAtaque = false;
    estado.entidades.push(e);
    return e;
  }
  const dono = jogador('necromante', 5, 5);
  const aliado = jogador('mago', 3, 5);
  const passo = (ator: Entidade = aliado, cmd?: Comando) => {
    simular(estado, ctx, cmd ? [{ entidadeId: ator.id, tick: estado.tick, cmd }] : [], eventos, DT_MS, true);
  };
  const entrar: Comando = { t: 'viajarNasTrevas', alvo: dono.id };
  const nevoa: Comando = { t: 'movimentoClasse', botao: 2 };
  passo(dono, nevoa);
  return { estado, ctx, dono, aliado, jogador, passo, entrar, nevoa };
}

describe('Passageiros da Forma de Névoa', () => {
  it('a sala aceita somente o id do alvo. O cliente não escolhe o passageiro nem o destino', () => {
    const { entrar } = cena();
    for (const modo of CONTEUDO.modos.values()) {
      if (modo.comandosDeRede.includes('modoInvocacao')) expect(modo.comandosDeRede).toContain(entrar.t);
    }
    expect(lerComando({ ...entrar, x: 1, y: 1, aliadoId: 'outro' })).toEqual(entrar);
    expect(lerComando({ ...entrar, alvo: '' })).toBeNull();
    expect(lerComando({ ...entrar, alvo: { x: 1, y: 1 } })).toBeNull();
  });

  it('um toque no corpo ou na placa da nuvem em zoom isométrico emite a mesma intenção', () => {
    const { estado, ctx, dono, aliado, entrar } = cena();
    const camera = new Camera(criarProjecao('iso', 12, 12), 'janela', true);
    camera.definirVista({ largura: 720, altura: 480 });
    camera.zoom = 1.5;
    camera.centralizar(aliado);
    const pe = camera.paraTela(dono.px, dono.py);
    const comandos: Comando[] = [];
    for (const altura of [0, 28, 72, 120]) {
      const ponto = camera.pontoSob(pe.x, pe.y - altura * camera.zoom);
      expect(tocarViagem(estado, ctx, aliado, camera, ponto, c => comandos.push(c))).toBe(altura < 120);
    }
    expect(comandos).toEqual([entrar, entrar, entrar]);
  });

  it('só viajam os aliados que clicaram. A nuvem os protege, acompanha o dono e libera todos no fim', () => {
    const { estado, aliado, dono, jogador, passo, entrar, nevoa } = cena();
    const outro = jogador('guerreiro', 4, 6);
    const antes = aliado.px;
    passo(aliado, entrar);
    expect(aliado.movimentoClasse?.passageiroDe).toBe(dono.id);
    expect(clonarEntidade(aliado).movimentoClasse?.passageiroDe).toBe(dono.id);
    expect(aliado.px).toBeGreaterThan(antes);
    expect(aliado.px).toBeLessThan(dono.px);
    expect(outro.movimentoClasse?.passageiroDe).toBeUndefined();
    expect(imuneADano(aliado, estado.tick)).toBe(true);
    passo(outro, entrar);
    passo(dono, { t: 'mover', dir: 'E' });
    for (let i = 0; i < 18; i++) passo();
    for (const e of [aliado, outro]) {
      expect(Math.hypot(e.px - dono.px, e.py - dono.py)).toBeLessThan(1.6);
      expect(imuneADano(e, estado.tick)).toBe(true);
    }
    passo(dono, nevoa);
    for (const e of [aliado, outro]) {
      expect(e.movimentoClasse?.passageiroDe).toBeUndefined();
      expect(imuneADano(e, estado.tick)).toBe(false);
      expect(e.movimentoClasse?.cargas).toEqual({});
    }
  });

  it('soltar o direcional não cancela a viagem. Andar ou agir libera apenas o passageiro', () => {
    const { aliado, dono, passo, entrar, estado } = cena();
    aliado.autoAtaque = true;
    passo(aliado, entrar);
    passo(aliado, { t: 'mover', dir: 'parado' });
    expect(aliado.movimentoClasse?.passageiroDe).toBe(dono.id);
    passo(aliado, { t: 'mover', dir: 'N' });
    expect(aliado.py).toBeLessThan(5);
    expect(aliado.movimentoClasse?.passageiroDe).toBeUndefined();
    expect(imuneADano(aliado, estado.tick)).toBe(false);
    expect(aliado.autoAtaque).toBe(true);
    passo(aliado, entrar);
    passo(aliado, { t: 'ataqueBasico' });
    expect(aliado.movimentoClasse?.passageiroDe).toBeUndefined();
    expect(dono.movimentoClasse?.modo?.tipo).toBe('nevoa');
  });

  it('nega a entrada a inimigos, a quem está longe, ao próprio dono e através de paredes', () => {
    const mapa = [...SALA_ABERTA];
    mapa[5] = '#...#......#';
    const { estado, ctx, aliado, dono, passo, entrar } = cena(mapa);
    expect(podeEntrarNaNevoa(estado, ctx, aliado, dono)).toBe(false);
    passo(aliado, entrar);
    expect(aliado.movimentoClasse?.passageiroDe).toBeUndefined();
    posicionar(aliado, 10, 5);
    passo(aliado, entrar);
    expect(aliado.movimentoClasse?.passageiroDe).toBeUndefined();
    posicionar(aliado, 6, 5);
    aliado.equipe = 'inimigo';
    passo(aliado, entrar);
    passo(dono, entrar);
    expect(aliado.movimentoClasse?.passageiroDe).toBeUndefined();
    expect(dono.movimentoClasse?.passageiroDe).toBeUndefined();
  });

  it('encerra a proteção se o dono sair da sala ou a relação mudar', () => {
    const { estado, aliado, dono, passo, entrar } = cena();
    passo(aliado, entrar);
    aliado.equipe = 'inimigo';
    passo();
    expect(aliado.movimentoClasse?.passageiroDe).toBeUndefined();
    aliado.equipe = dono.equipe;
    passo(aliado, entrar);
    expect(imuneADano(aliado, estado.tick)).toBe(true);
    estado.entidades = estado.entidades.filter(e => e !== dono);
    passo();
    expect(aliado.movimentoClasse?.passageiroDe).toBeUndefined();
    expect(imuneADano(aliado, estado.tick)).toBe(false);
  });
});
