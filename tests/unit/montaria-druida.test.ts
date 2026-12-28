import { describe, expect, it } from 'vitest';
import { lerComando } from '../../src/arena/protocolo';
import { estadoPublico } from '../../src/arena/estado-publico';
import { aplicarPatch, GeradorDePatches } from '../../src/arena/patches';
import { aplicarForma } from '../../src/combat/druida/formas';
import { despertarPrimordial } from '../../src/combat/druida/gigante';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { aplicarBagagem, recolherBagagem } from '../../src/mundo/bagagem';
import { formaDaSkill, textoDaForma } from '../../src/ui/nome-da-forma';
import type { Comando } from '../../src/core/comandos';
import { criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import { montadoNoDruida, posicionar, type Entidade } from '../../src/entities/entidade';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { Camera } from '../../src/render/camera';
import { CorpoEmMovimento } from '../../src/render/movimento/corpo-movimento';
import { criarProjecao } from '../../src/render/projecao';
import { acaoMontaria, textoMontaria } from '../../src/ui/montaria-druida';
import { tocarViagem } from '../../src/ui/viagem-necro';
import { novoObjeto } from '../../src/world/objeto-novo';
import { comKit, CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function cena(mapa = SALA_ABERTA, desnivel?: 'subir' | 'descer') {
  const fase = faseDeTexto(mapa);
  const alturas = desnivel && new Uint8Array(fase.largura * fase.altura).map((_, i) =>
    (i % fase.largura >= 6) === (desnivel === 'subir') ? 4 : 0);
  const ctx = contexto(alturas ? { ...fase, alturas } : fase, undefined, 'cooperativo');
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

  it.each(['subir', 'descer'] as const)('mantém o passageiro ao %s um desnível na Corrida astral', tipo => {
    const { estado, druida, aliado, passo, interagir } = cena(SALA_ABERTA, tipo);
    const corpo = new CorpoEmMovimento({ tipoDe: () => null, posicao: e => ({ x: e.px, y: e.py }), chaoPx: () => 0 });
    interagir(aliado);
    interagir(druida);
    passo(druida, { t: 'movimentoClasse', botao: 0 });
    expect(druida.movimentoClasse?.modo?.astral).toBe('lobo');
    passo(druida, { t: 'mover', dir: 'E' });
    let atravessou = false;
    for (let i = 0; i < 120 && druida.px < 6; i++) {
      if (druida.escalada?.tipo === tipo) {
        atravessou = true;
        const ms = estado.tick * DT_MS;
        const borda = corpo.ajuste(druida, ms, estado)?.travessia;
        expect(borda).toBeDefined();
        expect(corpo.ajuste(aliado, ms, estado)?.sela?.posicao.x).toBe(borda?.x);
      }
      expect(montadoNoDruida(aliado)).toBe(true);
      expect(aliado.px).toBe(druida.px);
      passo();
    }
    expect(atravessou).toBe(true);
    expect(druida.px).toBeGreaterThanOrEqual(6);
    expect(montadoNoDruida(aliado)).toBe(true);
  });

  it('impede um novo embarque enquanto o Druida escala', () => {
    const { estado, ctx, druida, aliado, passo, pedir } = cena(SALA_ABERTA, 'subir');
    passo(druida, { t: 'mover', dir: 'E' });
    for (let i = 0; i < 30 && !druida.escalada; i++) passo();
    expect(druida.escalada?.tipo).toBe('subir');
    expect(acaoMontaria(estado, ctx, aliado)).toBeNull();
    passo(aliado, pedir);
    expect(aliado.montariaDruida).toBeUndefined();
  });

  it.each([['Salto duplo', 1], ['Travessia selvagem', 2]] as const)('%s leva o passageiro até o pouso', (_, botao) => {
    const { estado, ctx, druida, aliado, passo, interagir } = cena();
    const patches = new GeradorDePatches();
    let cliente = estadoPublico(estado);
    patches.gerar(cliente);
    interagir(aliado);
    interagir(druida);
    if (botao === 2) {
      const orc = CONTEUDO.presets.get('orc');
      if (!orc) throw Error('Orc ausente');
      estado.entidades.push(criarInimigo(orc, 'apoio', 7, 5, ctx.balance));
    }
    passo(druida, { t: 'movimentoClasse', botao, dx: 1, dy: 0 });
    if (botao === 1) {
      passo(druida, { t: 'movimentoClasse', botao, dx: 0, dy: 1 });
      expect(druida.movimentoClasse?.modo?.saltosV).toBe(2);
    } else expect(druida.movimentoClasse?.modo?.apoioId).toBe('apoio');
    for (let i = 0; i < 100; i++) {
      cliente = aplicarPatch(cliente, patches.gerar(estadoPublico(estado)));
      const passageiro = cliente.entidades.find(e => e.id === aliado.id);
      const montaria = cliente.entidades.find(e => e.id === druida.id);
      expect(passageiro?.montariaDruida).toMatchObject({ outroId: druida.id, pedidoAteTick: null });
      expect(passageiro?.px).toBe(montaria?.px);
      expect(passageiro?.py).toBe(montaria?.py);
      if (!druida.movimentoClasse?.modo) break;
      passo();
    }
    expect(druida.movimentoClasse?.modo).toBeFalsy();
    expect(montadoNoDruida(aliado)).toBe(true);
    expect(aliado.px).toBe(druida.px);
    expect(aliado.py).toBe(druida.py);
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

  it('pausa só durante a montaria e desconta o tempo a pé entre embarques e na viagem', () => {
    const { estado, ctx, druida, aliado, passo, interagir } = cena();
    const lobo = resolverHabilidade(ctx, 'forma_lobo');
    if (!lobo || !druida.formaAteTick) throw Error('Forma ausente');
    const fim = druida.formaAteTick;
    druida.quimerasSeguidas = ['lobo+urso', 'urso+lobo'];
    estado.tick = Math.floor(fim / 2) - 1;
    interagir(aliado);
    expect(druida.formaPausaTick).toBeUndefined();
    interagir(druida);
    const texto = textoDaForma(druida, estado.tick);
    expect(texto).toContain('pausa');
    expect(texto).toContain('Rotação cheia');
    const barra = formaDaSkill(ctx, druida, lobo, estado.tick);
    expect(barra.duracao).toBe(0.5);
    estado.tick = fim + 60;
    passo(druida, { t: 'movimentoClasse', botao: 0 });
    expect(montadoNoDruida(aliado)).toBe(true);
    interagir(aliado);
    expect(druida.formaPausaTick).toBeUndefined();
    const retomada = druida.formaAteTick;
    expect(retomada).toBe(estado.tick - 1 + fim / 2);
    estado.tick += 30;
    interagir(aliado);
    interagir(druida);
    expect(formaDaSkill(ctx, druida, lobo, estado.tick).duracao).toBeLessThan(barra.duracao ?? 1);
    const saldo = retomada - (druida.formaPausaTick ?? 0);
    estado.tick += 100;
    const destino = cena();
    aplicarBagagem(destino.estado, ctx, destino.druida, recolherBagagem(estado, druida), 120);
    expect(destino.druida.quimerasSeguidas).toEqual(druida.quimerasSeguidas);
    expect(destino.druida.formaPausaTick).toBeUndefined();
    expect(destino.druida.formaAteTick).toBe(destino.estado.tick + saldo - 120);
    interagir(aliado);
    estado.tick += saldo - 1;
    passo();
    expect(druida.formaCorpo).toBeNull();
  });

  it('a cura comum mantém a pausa no cliente e desfazer a forma limpa a pausa', () => {
    const { estado, druida, aliado, passo, interagir } = cena();
    comKit(druida, ['forma_lobo', 'forma_urso', 'curar']);
    druida.hp = Math.floor(druida.hpMax / 2);
    const patches = new GeradorDePatches();
    let cliente = estadoPublico(estado);
    patches.gerar(cliente);
    interagir(aliado);
    interagir(druida);
    const mana = druida.mana;
    passo(druida, { t: 'usarHabilidade', id: 'curar' });
    expect(druida.mana).toBeLessThan(mana);
    cliente = aplicarPatch(cliente, patches.gerar(estadoPublico(estado)));
    expect(cliente.entidades.find(e => e.id === druida.id)?.formaPausaTick).toBeDefined();
    expect(montadoNoDruida(aliado)).toBe(true);
    passo(druida, { t: 'usarHabilidade', id: 'forma_lobo' });
    cliente = aplicarPatch(cliente, patches.gerar(estadoPublico(estado)));
    const humano = cliente.entidades.find(e => e.id === druida.id);
    expect(humano?.formaCorpo).toBeNull();
    expect(humano?.formaPausaTick).toBeUndefined();
  });

  it('uma tentativa recusada mantém a pausa e a outra skill de classe inicia o prazo da quimera', () => {
    const { estado, druida, aliado, passo, interagir } = cena();
    interagir(aliado);
    interagir(druida);
    passo(druida, { t: 'movimentoClasse', botao: 1, dx: 1, dy: 0 });
    passo(druida, { t: 'usarHabilidade', id: 'forma_urso' });
    expect(druida.formaPausaTick).toBeDefined();
    expect(montadoNoDruida(aliado)).toBe(true);
    for (let i = 0; i < 100 && druida.movimentoClasse?.modo; i++) passo();
    passo(druida, { t: 'usarHabilidade', id: 'forma_urso' });
    expect(druida.formaDoador).toBe('urso');
    expect(druida.formaPausaTick).toBeUndefined();
    expect(montadoNoDruida(aliado)).toBe(false);
    if (!druida.formaAteTick) throw Error('Quimera sem prazo');
    estado.tick = druida.formaAteTick;
    passo();
    expect(druida.formaCorpo).toBe('urso');
    expect(druida.formaDoador).toBeNull();
  });

  it('a Forma Primordial desmonta e retoma o saldo sem exigir um golpe', () => {
    const { estado, ctx, druida, aliado, passo, interagir } = cena();
    interagir(aliado);
    const saldo = (druida.formaAteTick ?? 0) - estado.tick;
    interagir(druida);
    estado.tick += saldo + 100;
    despertarPrimordial(estado, ctx, druida, 2000, []);
    const agora = estado.tick;
    passo();
    expect(druida.formaPausaTick).toBeUndefined();
    passo(druida, { t: 'usarHabilidade', id: 'forma_urso', alvo: { x: 6, y: 5 } });
    expect(druida.formaPausaTick).toBeUndefined();
    expect(druida.formaAteTick).toBe(agora + saldo);
    expect(druida.formaCorpo).toBe('lobo');
  });

  it('um aceite no instante da expiração não recupera a forma', () => {
    const { estado, druida, aliado, passo, interagir, aceitar } = cena();
    interagir(aliado);
    druida.formaAteTick = estado.tick;
    passo(druida, aceitar);
    expect(druida.formaCorpo).toBeNull();
    expect(aliado.montariaDruida).toBeNull();
  });

  it.each(['fim', 'morte', 'desconexao', 'saida', 'equipe'])('desmonta na mudança de estado do Druida ou passageiro (%s)', causa => {
    const { estado, druida, aliado, passo, interagir } = cena();
    interagir(aliado);
    interagir(druida);
    if (causa === 'fim') passo(druida, { t: 'usarHabilidade', id: 'forma_lobo' });
    if (causa === 'morte') druida.hp = 0;
    if (causa === 'desconexao') aliado.desconectada = true;
    if (causa === 'saida') estado.entidades = estado.entidades.filter(e => e !== druida);
    if (causa === 'equipe') aliado.equipe = 'outra';
    passo();
    if (causa !== 'saida') expect(druida.formaPausaTick).toBeUndefined();
    expect(aliado.montariaDruida).toBeNull();
    if (causa !== 'saida') expect(druida.montariaDruida).toBeNull();
  });
});
