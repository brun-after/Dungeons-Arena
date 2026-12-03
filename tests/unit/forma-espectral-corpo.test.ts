import { Container, Filter } from 'pixi.js';
import { afterEach, expect, it, vi } from 'vitest';
import { fonteDaHabilidade } from '../../src/combat/acao';
import { aplicarEfeito } from '../../src/combat/efeitos';
import { aplicarImpacto, comPotencia } from '../../src/combat/golpe';
import type { Comando } from '../../src/core/comandos';
import { criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { criarRng } from '../../src/core/rng';
import { simular, type EventoSimulacao } from '../../src/core/simulacao';
import { ticksDe } from '../../src/core/tempo';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { FormaEspectral, formaEspectralAtiva } from '../../src/render/forma-espectral';
import { criarProjecao } from '../../src/render/projecao';
import { CamadaEntidades } from '../../src/render/sprites';
import { comKit, CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const fantasma = { tipo: 'fantasma', habilidadeId: 'postura_trevas', inicioTick: 10, ateTick: 310 } as const;
const ativo = { morto: false, efeitos: [fantasma] };
const parado = { x: 200, y: 200 };

afterEach(() => vi.unstubAllGlobals());

function simularCanvas() {
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) });
}

function presente<T>(valor: T | null | undefined): T {
  if (valor == null) throw new Error('Componente do corpo ausente');
  return valor;
}

function uniformeDe(corpo: Container) {
  const filtro = corpo.filters.at(-1);
  if (!filtro) throw new Error('Filtro do corpo ausente');
  return (filtro.resources.espectro as { uniforms: { uForca: number; uEco: Float32Array } }).uniforms;
}

it('exige o fantasma desta postura e o tempo vigente do portador vivo', () => {
  expect(formaEspectralAtiva(ativo, 9.99)).toBe(false);
  expect(formaEspectralAtiva(ativo, 10)).toBe(true);
  expect(formaEspectralAtiva(ativo, 309.99)).toBe(true);
  expect(formaEspectralAtiva(ativo, 310)).toBe(false);
  expect(formaEspectralAtiva({ ...ativo, morto: true }, 20)).toBe(false);
  expect(formaEspectralAtiva({ morto: false, efeitos: [{ ...fantasma, habilidadeId: 'outra' }] }, 20)).toBe(false);
  expect(formaEspectralAtiva({ morto: false, efeitos: [{ tipo: 'fantasma', inicioTick: 10, ateTick: 310 }] }, 20)).toBe(false);
  expect(formaEspectralAtiva({ morto: false, efeitos: [{ ...fantasma, tipo: 'esquiva' }] }, 20)).toBe(false);
});

it('a postura lançada conserva a colisão da parede e pode receber um ataque direto mesmo com a esquiva ativa', () => {
  const ctx = contexto(faseDeTexto(SALA_ABERTA));
  const estado = criarEstado({ semente: 9, faseId: ctx.fase.id });
  const ator = comKit(criarJogador(presente(CONTEUDO.classes.get('guerreiro')), 'portador', 9, 5, ctx.balance), ['postura_trevas']);
  estado.entidades.push(ator);
  const eventos: EventoSimulacao[] = [];
  const passo = (cmd?: Comando) => {
    simular(estado, ctx, cmd ? [{ tick: estado.tick, entidadeId: ator.id, cmd }] : [], eventos, DT_MS);
  };
  passo({ t: 'usarHabilidade', id: 'postura_trevas' });
  for (let i = 0; i < 90 && !formaEspectralAtiva(ator, estado.tick); i++) passo();
  const fantasmaReal = presente(ator.efeitos.find(f => f.tipo === 'fantasma'));
  const postura = presente(CONTEUDO.habilidades.get('postura_trevas'));
  const efeitoBase = presente(postura.efeitos.find(f => f.tipo === 'fantasma'));
  const potencia = fonteDaHabilidade(ator, ctx, fantasmaReal.inicioTick, postura).potencia;
  expect(efeitoBase.duracaoMs).toBe(5000);
  expect(fantasmaReal.ateTick - fantasmaReal.inicioTick).toBe(ticksDe(comPotencia(efeitoBase, potencia).duracaoMs));
  expect(formaEspectralAtiva(ator, fantasmaReal.ateTick - 0.1)).toBe(true);
  expect(formaEspectralAtiva(ator, fantasmaReal.ateTick)).toBe(false);
  passo({ t: 'mover', dir: 'E' });
  for (let i = 0; i < 75; i++) passo();
  // O centro da parede está em x=11. O corpo para tangente à borda em x=10,5.
  expect(ator.px).toBeCloseTo(10.5 - ctx.balance.movimento.raioCorpo, 3);
  expect(ator.py).toBe(5);
  expect(formaEspectralAtiva(ator, estado.tick)).toBe(true);
  expect(ator.efeitos.find(f => f.tipo === 'esquiva' && f.ateTick > estado.tick)?.pct).toBe(20);

  const atacante = criarInimigo(presente(CONTEUDO.presets.get('goblin')), 'agressor', 9, 5, ctx.balance);
  estado.entidades.push(atacante);
  const hab = presente(CONTEUDO.habilidades.get('ataque_basico'));
  const hp = ator.hp;
  estado.rng = criarRng(153);
  aplicarImpacto(estado, ctx, ator, { acaoId: 43, hab, fonte: fonteDaHabilidade(atacante, ctx, estado.tick, hab), indice: 0 }, eventos);
  const impacto = presente(eventos.find(e => e.t === 'impacto' && e.acaoId === 43));
  expect(impacto).toMatchObject({ alvoId: ator.id, falha: false, imune: false });
  expect(ator.hp).toBeLessThan(hp);
  expect(formaEspectralAtiva(ator, estado.tick)).toBe(true);
});

it('segue a posição projetada a curta distância e recompõe até o último tick', () => {
  simularCanvas();
  const corpo = new Container();
  const original = new Filter({});
  corpo.filters = original;
  const material = new FormaEspectral(corpo);
  try {
    material.atualizar(ativo, 10, parado, 0, false);
    const u = uniformeDe(corpo);
    const xNeutro = presente(u.uEco[0]);
    expect(u.uForca).toBeLessThan(1);
    material.atualizar(ativo, 110, parado, 1667, false);
    expect(u.uForca).toBe(1);
    material.atualizar(ativo, 111, { x: 205, y: 200 }, 1684, false);
    expect(u.uEco[0]).toBeLessThan(xNeutro);
    material.atualizar(ativo, 112, { x: 900, y: 10 }, 1700, false);
    expect(u.uEco[0]).toBe(xNeutro);
    material.atualizar(ativo, 309.9, parado, 4999, false);
    expect(u.uForca).toBeLessThan(0.01);
    material.atualizar(ativo, 310, parado, 5000, false);
    expect(corpo.filters).toEqual([original]);
  } finally {
    material.destruir();
    original.destroy();
    corpo.destroy();
  }
});

it('isola a janela da postura quando outra fonte renova ou limita o mesmo fantasma', () => {
  simularCanvas();
  const corpo = new Container();
  const material = new FormaEspectral(corpo);
  const origem = { inicioTick: 10, ateTick: 310 };
  const renovado = { ...fantasma, inicioTick: 200, ateTick: 500, habilidadeId: 'outra', formaEspectral: origem };
  const misto = { morto: false, efeitos: [renovado] };
  try {
    material.atualizar(misto, 200, parado, 2000, false);
    expect(uniformeDe(corpo).uForca).toBe(1);
    expect(formaEspectralAtiva(misto, 309)).toBe(true);
    expect(formaEspectralAtiva(misto, 310)).toBe(false);
    expect(formaEspectralAtiva({ morto: false, efeitos: [{ ...renovado, habilidadeId: 'postura_trevas' }] }, 400)).toBe(false);
    const encurtado = { morto: false, efeitos: [{ ...renovado, ateTick: 250 }] };
    material.atualizar(encurtado, 249.9, parado, 3000, false);
    expect(uniformeDe(corpo).uForca).toBeLessThan(0.01);
    expect(formaEspectralAtiva(encurtado, 250)).toBe(false);
  } finally {
    material.destruir();
    corpo.destroy();
  }
});

it('em movimento reduzido mantém a imagem estática durante o estado e limpa ao dissipar', () => {
  simularCanvas();
  const corpo = new Container();
  const material = new FormaEspectral(corpo);
  try {
    material.atualizar(ativo, 10, parado, 0, true);
    const u = uniformeDe(corpo);
    const separacao = [...u.uEco];
    for (const [tick, x] of [[11, 205], [160, 190], [309.99, 185]] as const) {
      material.atualizar(ativo, tick, { x, y: 210 }, tick * 16, true);
      expect(u.uForca).toBe(1);
      expect([...u.uEco]).toEqual(separacao);
    }
    material.atualizar({ morto: false, efeitos: [] }, 100, parado, 1700, true);
    expect(corpo.filters).toEqual([]);
  } finally {
    material.destruir();
    corpo.destroy();
  }
});

it.each(['cima', 'iso'] as const)('na cena %s o estado real pertence apenas ao grupo do corpo', vista => {
  simularCanvas();
  const ctx = contexto(faseDeTexto(SALA_ABERTA));
  const estado = criarEstado({ semente: 1, faseId: ctx.fase.id });
  const classe = CONTEUDO.classes.get('guerreiro');
  const efeito = CONTEUDO.habilidades.get('postura_trevas')?.efeitos.find(e => e.tipo === 'fantasma');
  if (!classe || !efeito) throw new Error('Conteúdo da postura ausente');
  const ator = criarJogador(classe, 'jogador', 3, 3, ctx.balance);
  const outro = criarJogador(classe, 'aliado', 4, 3, ctx.balance);
  estado.entidades.push(ator, outro);
  ator.alvoSelecionado = outro.id;
  ator.alvoTravado = true;
  aplicarEfeito(estado, ctx, outro, efeito, { id: outro.id, x: 4, y: 3, habilidadeId: 'postura_trevas' }, null, []);
  const mundo = new Container();
  const rotulos = new Container();
  const projecao = criarProjecao(vista, 12, 12);
  const camada = new CamadaEntidades(mundo, {
    idLocal: ator.id, rotulos, projecao: () => projecao, biblioteca: () => null, tokenProprio: () => null,
    reduzido: () => false, usarTiras: () => false, aparencia: () => ({ tamanho: 1, imagemOlhaEsquerda: false }),
  });
  try {
    const quadro = () => { camada.desenhar(estado, ctx, e => ({ x: e.x, y: e.y }), 0, 500); };
    quadro();
    const raiz = presente(mundo.getChildByLabel(outro.id));
    const corpo = presente(raiz.getChildByLabel(outro.id + ':corpo'));
    const hud = presente(rotulos.getChildByLabel(outro.id + ':rotulos'));
    expect(corpo.filters).toHaveLength(1);
    expect(corpo.children.some(filho => filho.visible)).toBe(true);
    expect(raiz.filters).toBeUndefined();
    expect(raiz.children[0]?.filters).toBeUndefined();
    expect(hud.filters).toBeUndefined();
    expect(hud.alpha).toBe(1);
    for (const filho of hud.children) expect(filho.filters).toBeUndefined();
    expect(mundo.getChildByLabel(ator.id + ':corpo', true)?.filters).toBeUndefined();
    expect(ator.alvoSelecionado).toBe(outro.id);
    expect(ator.alvoTravado).toBe(true);
    outro.morto = true;
    quadro();
    expect(corpo.filters).toEqual([]);
  } finally {
    camada.destruir();
    mundo.destroy();
    rotulos.destroy();
  }
});
