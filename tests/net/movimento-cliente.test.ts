import { expect, it } from 'vitest';
import { buscarEntidade } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { posicionar } from '../../src/entities/entidade';
import { ClienteArena } from '../../src/net/cliente';
import { novaSala } from './apoio';

function entrar(classeId: string) {
  const sala = novaSala();
  let receber: (texto: string) => void = () => {};
  const conexao = sala.conectar((texto) => { receber(texto); });
  const cliente = new ClienteArena({
    ctx: sala.ctx, nome: 'Teste', pedidoFicha: { classeId }, agoraMs: () => 0,
    transporte: {
      enviar: (texto) => { conexao.receber(texto); },
      aoReceber: (ouvinte) => { receber = ouvinte; },
      fechar: () => { conexao.fechar(); },
    },
  });
  cliente.entrar();
  const id = cliente.entidadeId;
  if (!id) throw new Error('sem identidade do jogador');
  const e = buscarEntidade(sala.estado, id);
  if (!e) throw new Error('sem jogador');
  // Isola o movimento de ataques e colisões com NPCs.
  sala.estado.entidades = [e];
  e.autoAtaque = false;
  const passo = () => { sala.tick(DT_MS); cliente.passo(); };
  return { cliente, e, passo };
}

it('a predição aguarda o despertar e o primeiro passo chega em pé após E', () => {
  const { cliente, e, passo } = entrar('mago');
  const previsto = () => cliente.previsto && buscarEntidade(cliente.previsto, e.id);
  posicionar(e, 2, 8);
  e.sono = { objetoId: 'barraca', inicio: 0 };
  for (let i = 0; i < 6; i++) passo();
  expect(previsto()?.sono).toBeDefined();
  cliente.enviarComando({ t: 'mover', dir: 'S' });
  for (let i = 0; i < 5; i++) {
    passo();
    expect(previsto()?.py).toBe(8);
  }
  cliente.enviarComando({ t: 'interagir' });
  for (let i = 0; i < 6; i++) passo();
  expect(previsto()?.sono).toBeUndefined();
  expect(previsto()?.descanso).toBeDefined();
  cliente.enviarComando({ t: 'mover', dir: 'S' });
  for (let i = 0; i < 6; i++) passo();
  expect(previsto()?.py).toBeGreaterThan(8);
  expect(e.py).toBeGreaterThan(8);
});

it('clicar para cima substitui a direção mantida e termina olhando para cima', () => {
  const { cliente, e, passo } = entrar('aventureiro');
  cliente.enviarComando({ t: 'mover', dir: 'S' });
  for (let i = 0; i < 6; i++) passo();
  const destino = { x: e.px, y: e.py - 1 };
  cliente.enviarComando({ t: 'irPara', ...destino });
  for (let i = 0; i < 100; i++) passo();
  expect(e.py).toBeCloseTo(destino.y, 1);
  expect(e.olhando).toBe('N');
  const previsto = cliente.previsto;
  if (!previsto) throw new Error('sem estado previsto');
  expect(buscarEntidade(previsto, e.id)?.olhando).toBe('N');
  expect(e.direcao).toBe('parado');
});

it('a simulação da sala e a predição acompanham a mesma curva do Deslizamento', () => {
  const { cliente, e, passo } = entrar('alquimista');
  // Faixa livre a oeste das pilastras do Fosso dos desafios.
  posicionar(e, 2, 8);
  cliente.enviarComando({ t: 'movimentoClasse', botao: 1, dx: 1000, dy: 0 });
  for (let i = 0; i < 6; i++) passo();
  cliente.enviarComando({ t: 'guiarDeslize', dx: 0, dy: 1000 });
  for (let i = 0; i < 14; i++) passo();
  const previsto = cliente.previsto && buscarEntidade(cliente.previsto, e.id);
  expect(cliente.rejeitados).toBe(0);
  expect(e.py).toBeGreaterThan(9);
  expect(previsto?.py).toBeGreaterThan(9);
  expect(previsto?.movimentoClasse?.modo?.desvioPrata).toBeCloseTo(Math.PI / 2);
  for (let i = 0; i < 42; i++) passo();
  const fim = cliente.previsto && buscarEntidade(cliente.previsto, e.id);
  expect(fim?.alquimia?.rio?.celulas).toEqual(e.alquimia?.rio?.celulas);
  expect(fim?.px).toBeCloseTo(e.px, 2);
  expect(fim?.py).toBeCloseTo(e.py, 2);
  expect(e.direcao).toBe('parado');
});

it('a sala e a predição da Chegada acompanham a curva e a soltura sem deixar o arqueiro andando', () => {
  const { cliente, e, passo } = entrar('arqueiro');
  posicionar(e, 3, 3);
  const previsto = () => cliente.previsto && buscarEntidade(cliente.previsto, e.id);
  cliente.enviarComando({ t: 'movimentoClasse', botao: 1, dx: 1000, dy: 0 });
  for (let i = 0; i < 72; i++) {
    if (i % 12 === 0) cliente.enviarComando({ t: 'controlarCorda', manter: true });
    passo();
  }
  expect(e.movimentoClasse?.modo?.cordaEstendida).toBe(true);
  expect(previsto()?.movimentoClasse?.modo?.cordaEstendida).toBe(true);
  cliente.enviarComando({ t: 'controlarCorda', manter: true, dx: 0, dy: 1000 });
  for (let i = 0; i < 8; i++) passo();
  expect(e.py).toBeGreaterThan(3);
  expect(previsto()?.py).toBeGreaterThan(3);
  cliente.enviarComando({ t: 'controlarCorda', manter: false });
  for (let i = 0; i < 12; i++) passo();
  expect(cliente.rejeitados).toBe(0);
  expect(e.movimentoClasse?.modo).toBeUndefined();
  expect(previsto()?.movimentoClasse?.modo).toBeUndefined();
  expect(previsto()?.px).toBeCloseTo(e.px, 2);
  expect(previsto()?.py).toBeCloseTo(e.py, 2);
  expect(e.direcao).toBe('parado');
});

it('a sala transmite a Âncora no alvo e o voo dobrado, e o cliente acompanha a curva no Acelerar', () => {
  const { cliente, e, passo } = entrar('mago');
  posicionar(e, 3, 10);
  cliente.enviarComando({ t: 'movimentoClasse', botao: 2, alvo: { x: 8, y: 10 } });
  for (let i = 0; i < 40; i++) passo();
  posicionar(e, 6, 10);
  cliente.enviarComando({ t: 'movimentoClasse', botao: 0 });
  for (let i = 0; i < 6; i++) passo();
  const alvo = { x: 4, y: 8 };
  cliente.enviarComando({ t: 'movimentoClasse', botao: 1, alvo });
  cliente.enviarComando({ t: 'mover', dir: 'S' });
  for (let i = 0; i < 5; i++) passo();
  cliente.enviarComando({ t: 'mover', dir: 'parado' });
  for (let i = 0; i < 9; i++) passo();
  const previsto = cliente.previsto && buscarEntidade(cliente.previsto, e.id);
  expect(cliente.rejeitados).toBe(0);
  expect(e.movimentoClasse?.ancora).toMatchObject(alvo);
  expect(previsto?.movimentoClasse?.ancora).toEqual(e.movimentoClasse?.ancora);
  expect(e.movimentoClasse?.modo?.vooEstendido).toBe(true);
  expect(previsto?.movimentoClasse?.modo).toEqual(e.movimentoClasse?.modo);
  expect(e.px).toBeGreaterThan(6);
  expect(e.py).toBeGreaterThan(10);
  expect(previsto?.px).toBeCloseTo(e.px, 2);
  expect(previsto?.py).toBeCloseTo(e.py, 2);
});

it('D-253: o rumo do mouse durante a mira chega à sala e à predição, e o tiro sai por ele', () => {
  const { cliente, e, passo } = entrar('arqueiro');
  const previsto = () => cliente.previsto && buscarEntidade(cliente.previsto, e.id);
  const id = 'flecha_perfurante';
  if (!e.habilidades.includes(id)) e.habilidades.push(id);
  cliente.enviarComando({ t: 'usarHabilidade', id, pressao: 'iniciar' });
  for (let i = 0; i < 20; i++) passo();
  expect(e.miraPrecisao?.habilidadeId).toBe(id);
  cliente.enviarComando({ t: 'guiarMira', dx: 600, dy: -800 });
  for (let i = 0; i < 14; i++) passo();
  expect(cliente.rejeitados).toBe(0);
  for (const quem of [e, previsto()]) expect(quem?.miraPrecisao).toMatchObject({ guia: 'mouse', rumoX: 600, rumoY: -800 });
  cliente.enviarComando({ t: 'usarHabilidade', id, pressao: 'soltar' });
  for (let i = 0; i < 10 && !e.acao?.tiro; i++) passo();
  expect(e.acao?.tiro).toMatchObject({ rumoX: 600, rumoY: -800, alvoId: null });
});
