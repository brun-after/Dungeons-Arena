import { describe, expect, it } from 'vitest';
import { lerComando } from '../../src/arena/protocolo';
import { estadoPublico } from '../../src/arena/estado-publico';
import { GeradorDePatches } from '../../src/arena/patches';
import { aplicarForma } from '../../src/combat/druida/formas';
import type { Comando } from '../../src/core/comandos';
import { criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import { montadoNoDruida, posicionar, type Entidade } from '../../src/entities/entidade';
import { criarJogador } from '../../src/entities/fabrica';
import { Camera } from '../../src/render/camera';
import { CorpoEmMovimento } from '../../src/render/movimento/corpo-movimento';
import { criarProjecao } from '../../src/render/projecao';
import { acaoMontaria, textoMontaria } from '../../src/ui/montaria-druida';
import { tocarViagem } from '../../src/ui/viagem-necro';
import { novoObjeto } from '../../src/world/objeto-novo';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function cena(mapa = SALA_ABERTA) {
  const ctx = contexto(faseDeTexto(mapa), undefined, 'cooperativo');
  const estado = criarEstado({ faseId: ctx.fase.id, semente: 2 });
  function jogador(classe: string, x: number, y: number) {
    const ficha = CONTEUDO.classes.get(classe);
    if (!ficha) throw Error(classe);
    const e = criarJogador(ficha, classe, x, y, ctx.balance);
    e.equipe = 'grupo';
    e.autoAtaque = false;
    estado.entidades.push(e);
    return e;
  }
  const druida = jogador('aventureiro', 5, 5);
  const aliado = jogador('mago', 4, 5);
  const outro = jogador('guerreiro', 4, 6);
  const passo = (ator: Entidade = aliado, cmd?: Comando) => {
    simular(estado, ctx, cmd ? [{ entidadeId: ator.id, tick: estado.tick, cmd }] : [], [], DT_MS, true);
  };
  const interagir = (quem: Entidade) => {
    const cmd = lerComando(acaoMontaria(estado, ctx, quem));
    if (!cmd) throw Error('Interação de montaria indisponível');
    passo(quem, cmd);
  };
  aplicarForma(estado, ctx, druida, 'lobo', []);
  const pedir: Comando = { t: 'interagir', montaria: 'pedir', alvo: druida.id };
  const aceitar: Comando = { t: 'interagir', montaria: 'aceitar', alvo: aliado.id };
  return { ctx, estado, druida, aliado, outro, passo, interagir, pedir, aceitar };
}

describe('Montaria em Druida aliado', () => {
  it.each(['lobo', 'urso', 'sapo', 'tatu', 'cervo'] as const)('o E pede e o segundo E aceita em %s', animal => {
    const { estado, ctx, aliado, druida, passo, interagir, pedir, aceitar } = cena();
    druida.formaCorpo = animal;
    expect(acaoMontaria(estado, ctx, aliado)).toEqual(pedir);
    interagir(aliado);
    expect(aliado.px).toBe(4);
    expect(montadoNoDruida(aliado)).toBe(false);
    expect(acaoMontaria(estado, ctx, druida)).toEqual(aceitar);
    expect(textoMontaria(estado, ctx, druida, 'E')).toContain('E · Aceitar');
    interagir(druida);
    expect(montadoNoDruida(aliado)).toBe(true);
    passo(druida, { t: 'mover', dir: 'E' });
    passo(aliado, { t: 'mover', dir: 'O' });
    for (let i = 0; i < 20; i++) passo();
    expect(druida.px).toBeGreaterThan(5);
    expect(aliado.px).toBe(druida.px);
    expect(aliado.py).toBe(druida.py);
    interagir(aliado);
    expect(aliado.montariaDruida).toBeNull();
    expect(druida.montariaDruida).toBeNull();
    expect(aliado.px).toBeLessThan(druida.px);
  });

  it('o toque direto envia o mesmo pedido e o protocolo recusa intenções ambíguas', () => {
    const { estado, ctx, aliado, druida, pedir } = cena();
    const camera = new Camera(criarProjecao('iso', 12, 12), 'janela', true);
    camera.definirVista({ largura: 720, altura: 480 });
    camera.centralizar(aliado);
    const comandos: Comando[] = [];
    expect(tocarViagem(estado, ctx, aliado, camera, druida, c => comandos.push(c))).toBe(true);
    expect(comandos).toEqual([pedir]);
    expect(lerComando({ ...pedir, objetoId: 'bau' })).toBeNull();
    expect(lerComando({ ...pedir, alvo: '' })).toBeNull();
    expect(lerComando({ ...pedir, montaria: 'impor' })).toBeNull();
    expect(lerComando({ t: 'interagir', objetoId: 'bau' })).toEqual({ t: 'interagir', objetoId: 'bau' });
  });

  it('não pede nem embarca através de parede, mesmo dentro do alcance', () => {
    const mapa = [...SALA_ABERTA];
    mapa[5] = '#...#......#';
    const { estado, ctx, druida, aliado, passo, interagir, pedir, aceitar } = cena(mapa);
    posicionar(aliado, 3, 5);
    expect(acaoMontaria(estado, ctx, aliado)).toBeNull();
    passo(aliado, pedir);
    expect(druida.montariaDruida).toBeUndefined();
    posicionar(aliado, 5, 6);
    interagir(aliado);
    posicionar(aliado, 3, 5);
    passo(druida, aceitar);
    expect(aliado.montariaDruida).toBeNull();
    expect(aliado.px).toBe(3);
  });

  it('preserva o E do baú e o aceite identifica o solicitante mesmo com a bolsa privada', () => {
    const { estado, ctx, druida, aliado, passo, pedir, aceitar } = cena();
    estado.objetos.push(novoObjeto('bau', 'bau', 4, 6));
    expect(acaoMontaria(estado, ctx, aliado)).toBeNull();
    passo(aliado, pedir);
    const publico = estadoPublico(estado);
    const eu = publico.entidades.find(e => e.id === druida.id);
    if (!eu) throw Error('Druida ausente');
    expect(eu.bolsa).toBeNull();
    expect(acaoMontaria(publico, ctx, eu)).toEqual(aceitar);
    passo(druida, aceitar);
    expect(montadoNoDruida(aliado)).toBe(true);
    expect(druida.interacao).toBeNull();
  });

  it('só o Druida pode aceitar e ninguém ocupa o lugar do solicitante', () => {
    const { estado, ctx, aliado, druida, outro, passo, interagir, pedir, aceitar } = cena();
    passo(druida, aceitar);
    expect(aliado.montariaDruida).toBeUndefined();
    passo(aliado, pedir);
    passo(outro, pedir);
    passo(aliado, { ...aceitar, alvo: druida.id });
    passo(druida, { ...aceitar, alvo: outro.id });
    expect(outro.montariaDruida).toBeUndefined();
    expect(montadoNoDruida(aliado)).toBe(false);
    expect(acaoMontaria(estado, ctx, druida)).toEqual(aceitar);
    interagir(druida);
    passo(outro, pedir);
    expect(montadoNoDruida(aliado)).toBe(true);
    expect(outro.montariaDruida).toBeUndefined();
    interagir(druida);
    expect(montadoNoDruida(aliado)).toBe(false);
  });

  it('revalida forma, equipe, alcance e prazo a cada pedido e no aceite', () => {
    const { estado, ctx, aliado, druida, passo, interagir, aceitar } = cena();
    for (const corpo of [null, 'falcao', 'revoada'] as const) {
      druida.formaCorpo = corpo;
      expect(acaoMontaria(estado, ctx, aliado)).toBeNull();
    }
    druida.formaCorpo = 'lobo';
    druida.classeId = 'mago';
    expect(acaoMontaria(estado, ctx, aliado)).toBeNull();
    druida.classeId = 'aventureiro';
    druida.formaPocao = { animal: 'urso', ateTick: 20 };
    expect(acaoMontaria(estado, ctx, aliado)).toBeNull();
    druida.formaPocao = null;
    druida.giganteAteTick = 20;
    expect(acaoMontaria(estado, ctx, aliado)).toBeNull();
    druida.giganteAteTick = null;
    interagir(aliado);
    aliado.equipe = 'oponentes';
    passo(druida, aceitar);
    expect(aliado.montariaDruida).toBeNull();
    expect(acaoMontaria(estado, ctx, aliado)).toBeNull();
    aliado.equipe = 'grupo';
    interagir(aliado);
    posicionar(aliado, 2, 5);
    passo(druida, aceitar);
    expect(aliado.montariaDruida).toBeNull();
    posicionar(aliado, 4, 5);
    interagir(aliado);
    estado.tick = aliado.montariaDruida?.pedidoAteTick ?? 0;
    passo(druida, aceitar);
    expect(aliado.montariaDruida).toBeNull();
  });

  it('a pose da sela acompanha o salto em 2D e 3D, e a quimera desmonta pelos patches', () => {
    const { estado, ctx, aliado, druida, passo, interagir } = cena();
    const patches = new GeradorDePatches();
    patches.gerar(estadoPublico(estado));
    interagir(aliado);
    interagir(druida);
    const patch = patches.gerar(estadoPublico(estado));
    expect(patch.entidades.alteradas.find(e => e.id === aliado.id)?.campos).toMatchObject({ montariaDruida: { outroId: druida.id, pedidoAteTick: null } });
    for (const no3d of [true, false]) {
      const corpo = new CorpoEmMovimento({ tipoDe: () => null, posicao: e => ({ x: e.px, y: e.py }), no3d: () => no3d });
      const sela = corpo.ajuste(aliado, 100, estado);
      expect(sela?.estado).toBe('montar');
      expect(sela?.alturaPx).toBeGreaterThan(0);
      druida.movimentoClasse = { ativo: '', cargas: {}, modo: { id: 'salto', tipo: 'salto', desdeTick: 0, x: 7, y: 5, saltosV: 1, distanciaInicial: 4 } };
      expect(corpo.ajuste(aliado, 150, estado)?.alturaPx).toBeGreaterThan(sela?.alturaPx ?? 0);
      delete druida.movimentoClasse;
    }
    aplicarForma(estado, ctx, druida, 'urso', []);
    passo();
    expect(montadoNoDruida(aliado)).toBe(false);
    expect(acaoMontaria(estado, ctx, aliado)).toBeNull();
    expect(patches.gerar(estadoPublico(estado)).entidades.alteradas.find(e => e.id === aliado.id)?.campos).toMatchObject({ montariaDruida: null });
  });

  it.each(['fim', 'morte', 'desconexao', 'saida', 'equipe'])('desmonta na mudança de estado do Druida ou passageiro (%s)', causa => {
    const { estado, druida, aliado, passo, interagir } = cena();
    interagir(aliado);
    interagir(druida);
    if (causa === 'fim') druida.formaAteTick = estado.tick;
    if (causa === 'morte') druida.hp = 0;
    if (causa === 'desconexao') aliado.desconectada = true;
    if (causa === 'saida') estado.entidades = estado.entidades.filter(e => e !== druida);
    if (causa === 'equipe') aliado.equipe = 'outra';
    passo();
    expect(aliado.montariaDruida).toBeNull();
    if (causa !== 'saida') expect(druida.montariaDruida).toBeNull();
  });
});
