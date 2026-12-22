import { Container, Texture } from 'pixi.js';
import { afterEach, expect, it, vi } from 'vitest';
import { estadoPublico } from '../../src/arena/estado-publico';
import { recortarPorInteresse } from '../../src/arena/interesse';
import { GeradorDePatches } from '../../src/arena/patches';
import type { MensagemServidor } from '../../src/arena/protocolo';
import { previaDoPersonagem } from '../../src/coop/personagem';
import { criarEstado } from '../../src/core/estado';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { posicaoNoPasso } from '../../src/entities/entidade';
import { ClienteArena } from '../../src/net/cliente';
import { RedeLocal, REDE_PERFEITA } from '../../src/net/rede-local';
import { normalizarPreferencias } from '../../src/plataforma/preferencias';
import { ArvoresNaCena } from '../../src/render/arvores-iso';
import { centroDaCelula, criarProjecao } from '../../src/render/projecao';
import { CamadaEntidades } from '../../src/render/sprites';
import { contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

afterEach(() => vi.unstubAllGlobals());

function preparar(cena3d = false, modo = 'campanha') {
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) });
  vi.stubGlobal('location', { search: '' });
  const ctx = contexto(faseDeTexto(SALA_ABERTA), undefined, modo);
  const estado = criarEstado({ semente: 3, faseId: ctx.fase.id });
  const classe = ctx.conteudo.classes.get('mago'), preset = ctx.conteudo.presets.get('goblin');
  if (!classe || !preset) throw new Error('Faltou o conteúdo de teste');
  const heroi = criarJogador(classe, 'heroi', 1, 1, ctx.balance);
  const inimigo = criarInimigo(preset, 'primeiro', 5, 4, ctx.balance);
  estado.entidades.push(heroi, inimigo);
  const mundo = new Container();
  const palco = { entidades: new Container(), rotulos: new Container(), terreno: new Container() };
  mundo.addChild(palco.entidades, palco.rotulos);
  mundo.position.set(-14, 81);
  mundo.scale.set(1.5);
  const proj = criarProjecao('iso', 12, 12, () => 19);
  let oculto = false;
  const opcoes = { iconeMonstruario: true };
  const camada = new CamadaEntidades(palco.entidades, {
    idLocal: heroi.id, rotulos: palco.rotulos, projecao: () => proj, reduzido: () => false,
    arvores: new ArvoresNaCena(palco, cena3d),
    oculto: () => oculto,
    iconeMonstruario: () => opcoes.iconeMonstruario,
    vivos: cena3d ? {
      suporta: () => true, desenhar: () => undefined, aparencia: () => undefined,
      pedir: () => ({ textura: Texture.EMPTY, topo: 57, ancoraX: 0.5, ancoraY: 1, escala: 1 }),
    } : null,
  });
  const quadro = (esconder = false) => {
    oculto = esconder;
    camada.desenhar(estado, ctx, posicaoNoPasso, 0, 600);
  };
  const tela = (dx = 0, dy = 0) => {
    const c = centroDaCelula(inimigo.px, inimigo.py);
    const p = proj.projetar(c.x, c.y);
    return mundo.toGlobal({ x: p.x + dx, y: p.y + dy });
  };
  const pontos = () => palco.rotulos.children.filter(g => g.visible && g.label === 'inspecionar-criatura');
  return { quadro, tela, camada, inimigo, heroi, pontos, estado, mundo, ctx, opcoes };
}

it.each([false, true])('o ícone começa desligado e só responde enquanto estiver visível (3D: %s)', tres => {
  const { quadro, tela, camada, inimigo, pontos, opcoes } = preparar(tres);
  opcoes.iconeMonstruario = normalizarPreferencias({}).iconeMonstruario;
  quadro();
  expect(pontos()).toHaveLength(0);
  const corpo = tela(0, -10);
  expect(camada.inspecionar(corpo)).toMatchObject({ id: inimigo.id, ponto: false });
  opcoes.iconeMonstruario = normalizarPreferencias({ iconeMonstruario: true }).iconeMonstruario;
  quadro();
  const g = pontos()[0];
  if (!g) throw new Error('Faltou o ícone ativado');
  const icone = g.toGlobal({ x: 0, y: 0 });
  expect(camada.inspecionar(icone)?.ponto).toBe(true);
  opcoes.iconeMonstruario = false;
  quadro();
  expect(pontos()).toHaveLength(0);
  expect(camada.inspecionar(icone)).toBeNull();
  expect(camada.inspecionar(corpo)).toMatchObject({ id: inimigo.id, ponto: false });
  opcoes.iconeMonstruario = true;
  quadro();
  expect(pontos()).toEqual([g]);
  expect(camada.inspecionar(icone)?.ponto).toBe(true);
  camada.destruir();
});

it.each([false, true])('com a Resina preparada o corpo do aliado recebe o toque sem abrir a ficha (3D: %s)', tres => {
  const { quadro, tela, camada, inimigo, heroi, pontos, estado, ctx } = preparar(tres);
  const classe = ctx.conteudo.classes.get('guerreiro');
  if (!classe) throw new Error('Faltou a classe do aliado');
  const aliado = criarJogador(classe, 'aliado', inimigo.x, inimigo.y, ctx.balance);
  aliado.equipe = heroi.equipe;
  aliado.controlador = 'remoto';
  estado.entidades.splice(1, 1, aliado);
  quadro();
  expect(camada.inspecionar(tela(0, -10))).toBeNull();
  heroi.retorta = { pressao: 0, preparo: { a: 'resina' } };
  quadro();
  expect(camada.inspecionar(tela(0, -10))).toMatchObject({ id: aliado.id, ponto: false });
  expect(pontos()).toHaveLength(0);
  camada.destruir();
});

it.each(['mundo', 'cooperativo', 'livre'])('o ponto acompanha o monstro no estado e no patch do cliente em %s', modo => {
  const { ctx, estado, heroi, inimigo, camada, pontos } = preparar(true, modo);
  heroi.controlador = 'remoto';
  const rede = new RedeLocal(REDE_PERFEITA);
  const { cliente, servidor } = rede.conectar();
  const eu = new ClienteArena({ ctx, transporte: cliente, nome: 'A', pedidoFicha: {}, agoraMs: () => 0 });
  const publicar = (msg: MensagemServidor) => { servidor.enviar(JSON.stringify(msg)); };
  const publico = () => ctx.modo.areaDeInteresse
    ? recortarPorInteresse(estadoPublico(estado), heroi.id, ctx.modo.areaDeInteresse.raio)
    : estadoPublico(estado);
  const inicial = publico();
  const patches = new GeradorDePatches();
  patches.gerar(inicial);
  publicar({ t: 'bemVindo', sessaoId: 's', entidadeId: heroi.id, epocaSala: 1, tick: estado.tick, faseId: ctx.fase.id,
    modoId: modo, previa: previaDoPersonagem(heroi, [], modo, ctx.balance.versao), estado: inicial });
  if (modo !== 'livre') publicar({ t: 'privado', bolsa: heroi.bolsa, anfitriao: true, anfitriaoId: heroi.id });
  const conferir = () => {
    rede.bombear(0);
    if (!eu.previsto) throw new Error('Faltou o estado previsto');
    expect(eu.previsto.entidades.find(e => e.id === inimigo.id)?.controlador).toBe('ia');
    camada.desenhar(eu.previsto, ctx, posicaoNoPasso, 0, 0);
    const g = pontos()[0];
    if (!g) throw new Error('Faltou o ponto do inimigo');
    const tela = g.toGlobal({ x: 0, y: 0 });
    expect(camada.inspecionar(tela)).toEqual({ id: inimigo.id, preset: inimigo.preset, ponto: true });
    return tela;
  };
  const antes = conferir();
  estado.tick += 3;
  inimigo.x = inimigo.px = 6;
  publicar({ t: 'patch', epocaSala: 1, tick: estado.tick, ackSeq: 0, patch: patches.gerar(publico()) });
  expect(conferir().x).toBeGreaterThan(antes.x);
  camada.destruir();
});

it.each([false, true])('a mesma ficha no corpo e à esquerda da vida, com relevo, interpolação e zoom (3D: %s)', tres => {
  const { quadro, tela, camada, inimigo, pontos, mundo } = preparar(tres);
  inimigo.px += 0.45;
  const altura = tres ? 57 * 1.02 : 48 * 0.32;
  const alvo = { id: inimigo.id, preset: inimigo.preset };
  quadro();
  expect(camada.inspecionar(tela(0, -altura / 2))).toEqual({ ...alvo, ponto: false });
  expect(camada.inspecionar(tela(0, -altura - 20))).toBeNull();
  expect(camada.inspecionar(tela(27, -altura - 6))).toBeNull();
  expect(camada.inspecionar(tela(-29, -altura - 6))).toEqual({ ...alvo, ponto: true });
  const g = pontos()[0];
  if (!g) throw new Error('Faltou o botão');
  const anterior = g.toGlobal({ x: 0, y: 0 });
  mundo.scale.set(0.5);
  quadro();
  expect(pontos()).toEqual([g]);
  expect(camada.inspecionar(anterior)).toBeNull();
  expect(camada.inspecionar(g.toGlobal({ x: 0, y: 0 }))).toEqual({ ...alvo, ponto: true });
  quadro(true);
  expect(pontos()).toHaveLength(0);
  expect(camada.inspecionar(tela())).toBeNull();
  inimigo.invisivelAteTick = 120;
  quadro();
  expect(pontos()).toHaveLength(0);
  expect(camada.inspecionar(tela())).toBeNull();
  inimigo.invisivelAteTick = 0;
  inimigo.morto = true;
  quadro();
  expect(pontos()).toHaveLength(0);
  expect(camada.inspecionar(tela())).toBeNull();
  camada.destruir();
  expect(g.destroyed).toBe(true);
});

it.each(['sombra_roubada', 'reflexo_do_sonho'])('a criatura %s de um chefe conserva a ficha', preset => {
  const { quadro, tela, camada, inimigo, pontos } = preparar();
  inimigo.preset = preset;
  inimigo.criatura = { donoId: 'chefe', nascidoTick: 0 };
  quadro();
  expect(pontos()).toHaveLength(1);
  expect(camada.inspecionar(tela())).toEqual({ id: inimigo.id, preset, ponto: false });
  camada.destruir();
});

it('a frente da cena tem prioridade e um NPC aliado não ganha a ficha do monstro cuja aparência usa', () => {
  const { quadro, tela, camada, inimigo, heroi, pontos, estado } = preparar(true);
  const aliado = { ...inimigo, id: 'viajante', equipe: heroi.equipe, px: 5.1, py: 4.1 };
  estado.entidades.unshift(aliado);
  quadro();
  expect(pontos()).toHaveLength(1);
  expect(camada.npcEm(tela())).toBe(aliado);
  expect(camada.inspecionar(tela())).toBeNull();
  aliado.controlador = 'remoto';
  inimigo.bonecoAte = 150;
  quadro();
  expect(camada.npcEm(tela())).toBeNull();
  expect(camada.inspecionar(tela())).toBeNull();
  expect(pontos()).toHaveLength(0);
  camada.destruir();
});

it('a árvore só oferece inspeção depois de despertar e só mostra o ponto quando tem barra', () => {
  const { quadro, tela, camada, inimigo, pontos, opcoes } = preparar(true);
  inimigo.preset = 'arvore_viva';
  inimigo.arvore = {
    tipo: 'raivosa', modo: 'dormindo', proximoTick: 90, expiraTick: 900,
    visual: { x: 5, y: 4, nome: 'carvalho_1', escala: 1 },
  };
  quadro();
  expect(pontos()).toHaveLength(0);
  expect(camada.inspecionar(tela())).toBeNull();
  inimigo.arvore.modo = 'andando';
  quadro();
  expect(pontos()).toHaveLength(0);
  expect(camada.inspecionar(tela(0, -24))?.preset).toBe('arvore_viva');
  inimigo.arvore.modo = 'perseguindo';
  quadro();
  expect(pontos()).toHaveLength(1);
  expect(camada.inspecionar(tela(-29, 19))?.ponto).toBe(true);
  opcoes.iconeMonstruario = false;
  quadro();
  expect(pontos()).toHaveLength(0);
  expect(camada.inspecionar(tela(-29, 19))).toBeNull();
  expect(camada.inspecionar(tela(0, -24))?.preset).toBe('arvore_viva');
  opcoes.iconeMonstruario = true;
  inimigo.arvore.modo = 'dormindo';
  quadro();
  expect(camada.inspecionar(tela(-29, 19))).toBeNull();
  expect(pontos()).toHaveLength(0);
  camada.destruir();
});
