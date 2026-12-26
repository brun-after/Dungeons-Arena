// A mira de precisão do Arqueiro (26/12/2026, D-251): a linha, o direcional durante ela, os tiros únicos, a absorção das
// pontas da corda e o elemento copiado pela Flecha herdeira.
import { describe, expect, it } from 'vitest';
import { lerComando } from '../../src/arena/protocolo';
import { recargaRestante } from '../../src/combat/acao';
import { prepararFlecha } from '../../src/combat/flechas';
import { aplicarEfeito } from '../../src/combat/efeitos';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { alcanceDaMira } from '../../src/combat/mira-de-precisao';
import { habilidadeDoAtor } from '../../src/combat/perfil';
import type { Comando } from '../../src/core/comandos';
import { clonarEstado, criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import { ticksDe } from '../../src/core/tempo';
import { posicionar } from '../../src/entities/entidade';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { comKit, CONTEUDO, contexto, faseDeTexto } from '../apoio/fases';

const ctx = contexto(faseDeTexto(Array<string>(41).fill('.'.repeat(41))));
const regras = ctx.balance.ajustesClasses.arqueiro.precisao;
const SKILLS = ['flecha_perfurante', 'flecha_herdeira', 'marca_do_cacador', 'olho_de_aguia', 'tiro_em_leque', 'flecha_explosiva', 'chuva_de_flechas', 'explosao_gelo'];

function cena(inimigos: [string, number, number][] = [['a', 25, 20]]) {
  const classe = CONTEUDO.classes.get('arqueiro'), boneco = CONTEUDO.presets.get('boneco');
  if (!classe || !boneco) throw Error('Faltam dados do arqueiro');
  const estado = criarEstado({ semente: 9, faseId: ctx.fase.id });
  const j = comKit(criarJogador(classe, 'j', 20, 20, ctx.balance), SKILLS);
  j.manaMax = j.mana = 1000;
  j.autoAtaque = false;
  estado.entidades.push(j);
  const alvos = inimigos.map(([id, x, y]) => criarInimigo(boneco, id, x, y, ctx.balance));
  estado.entidades.push(...alvos);
  const eventos: EventoSimulacao[] = [];
  // Os testes medem a forma do tiro, não a sorte: toda flecha acerta.
  const certeiro = () => { for (const p of estado.projeteis) for (const f of [p, p.pontaArqueiro?.tiro?.fonte, ...(p.pontaArqueiro?.pontas ?? []).map(x => x.fonte)]) if (f) f.d20Minimo = 15; };
  const tick = (...cmds: Comando[]) => { certeiro(); simular(estado, ctx, cmds.map(cmd => ({ tick: estado.tick, entidadeId: 'j', cmd })), eventos, DT_MS); };
  const correr = (ms: number) => { for (let i = 0; i < ticksDe(ms); i++) tick(); };
  const pressao = (id: string, p: 'iniciar' | 'soltar' | 'cancelar'): Comando => ({ t: 'usarHabilidade', id, pressao: p });
  const preparar = (id: string) => {
    const h = habilidadeDoAtor(ctx, j, id, estado.tick);
    if (!h) throw Error('Sem a skill ' + id);
    prepararFlecha(estado, ctx, j, h);
  };
  const feridos = (id: string) => new Set(eventos.flatMap(e => (e.t === 'impacto' && e.habilidadeId === id && e.alvoId !== 'j' ? [e.alvoId] : [])));
  return { estado, j, alvos, eventos, tick, correr, pressao, preparar, feridos };
}

const obter = <T,>(v: T | undefined | null): T => {
  if (v === undefined || v === null) throw new Error('faltou no teste');
  return v;
};

describe('Mira de precisão', () => {
  it('segurar estica a linha até o alvo e a mantém nele, sem gastar nada', () => {
    const { j, alvos: [a], tick, correr, pressao, estado } = cena();
    tick(pressao('flecha_perfurante', 'iniciar'));
    expect(j.miraPrecisao).toMatchObject({ guia: 'alvo', alvoId: 'a', rumoX: 1000, rumoY: 0 });
    const antes = alcanceDaMira(obter(j.miraPrecisao), estado.tick);
    if (a) posicionar(a, 20, 25);
    correr(700);
    expect(j.miraPrecisao).toMatchObject({ guia: 'alvo', rumoX: 0, rumoY: 1000 });
    expect(alcanceDaMira(obter(j.miraPrecisao), estado.tick)).toBeGreaterThan(antes);
    expect(j.mana).toBe(j.manaMax);
    expect(recargaRestante(estado, 'j', 'flecha_perfurante')).toBe(0);
    tick(pressao('flecha_perfurante', 'cancelar'));
    expect(j.miraPrecisao).toBeNull();
    expect(j.acao).toBeNull();
    expect(j.mana).toBe(j.manaMax);
  });

  it('quem segura continua andando como estava, sem lentidão, e o direcional move só a linha', () => {
    const livre = cena(), mirando = cena();
    const norte: Comando = { t: 'mover', dir: 'N' };
    for (const c of [livre, mirando]) { c.tick(norte); c.correr(200); }
    mirando.tick(mirando.pressao('flecha_perfurante', 'iniciar'));
    livre.tick();
    // O cliente reenvia o direcional preso: isso não toma a linha.
    mirando.tick(norte); livre.tick();
    expect(mirando.j.miraPrecisao?.guia).toBe('alvo');
    mirando.tick({ t: 'mover', dir: 'O' }); livre.tick();
    expect(mirando.j.miraPrecisao?.guia).toBe('mao');
    mirando.correr(1000); livre.correr(1000);
    expect(mirando.j.miraPrecisao).toMatchObject({ rumoX: -1000, rumoY: 0 });
    expect([mirando.j.px, mirando.j.py]).toEqual([livre.j.px, livre.j.py]);
    // Ao soltar a skill, o corpo volta a obedecer ao direcional que está preso.
    mirando.tick(mirando.pressao('flecha_perfurante', 'soltar'));
    expect(mirando.j.direcao).toBe('O');
  });

  it('soltar o direcional mantém o passo; soltar a skill para o corpo', () => {
    const { j, tick, correr, pressao } = cena();
    tick({ t: 'mover', dir: 'N' });
    correr(100);
    tick(pressao('flecha_perfurante', 'iniciar'));
    tick({ t: 'mover', dir: 'parado' });
    const y = j.py;
    correr(400);
    expect(j.py).toBeLessThan(y - 0.5);
    tick(pressao('flecha_perfurante', 'soltar'));
    expect(j.direcao).toBe('parado');
  });

  it('D-253: o mouse conduz a linha na hora, e ela fica onde ele aponta', () => {
    const { j, tick, correr, pressao } = cena([['a', 25, 20], ['b', 20, 15]]);
    tick(pressao('flecha_perfurante', 'iniciar'));
    correr(300);
    tick({ t: 'guiarMira', dx: 100, dy: -995 });
    expect(j.miraPrecisao).toMatchObject({ guia: 'mouse', alvoId: null, rumoX: 100, rumoY: -995 });
    // Perto do inimigo ela não gruda: quem mira é o jogador.
    correr(400);
    expect(j.miraPrecisao).toMatchObject({ guia: 'mouse', rumoX: 100, rumoY: -995 });
    tick(pressao('flecha_perfurante', 'soltar'));
    expect(j.acao?.tiro).toMatchObject({ rumoX: 100, rumoY: -995, alvoId: null });
  });

  it('D-253: o direcional em uso ganha do mouse; preso desde antes, só faz andar e não atrapalha', () => {
    const { j, tick, correr, pressao } = cena();
    const norte: Comando = { t: 'mover', dir: 'N' };
    tick(norte);
    correr(100);
    tick(pressao('flecha_perfurante', 'iniciar'));
    tick({ t: 'guiarMira', dx: 0, dy: 1000 }, norte);
    expect(j.miraPrecisao).toMatchObject({ guia: 'mouse', rumoX: 0, rumoY: 1000 });
    tick({ t: 'mover', dir: 'O' });
    tick({ t: 'guiarMira', dx: 1000, dy: 0 });
    expect(j.miraPrecisao?.guia).toBe('mao');
    correr(1000);
    expect(j.miraPrecisao).toMatchObject({ rumoX: -1000, rumoY: 0 });
    tick({ t: 'mover', dir: 'parado' });
    tick({ t: 'guiarMira', dx: 1000, dy: 0 });
    expect(j.miraPrecisao).toMatchObject({ guia: 'mouse', rumoX: 1000, rumoY: 0 });
    // Sem mira, o rumo do mouse não faz nada.
    tick(pressao('flecha_perfurante', 'cancelar'));
    tick({ t: 'guiarMira', dx: 0, dy: 1000 });
    expect(j.miraPrecisao).toBeNull();
  });

  it('a linha solta gruda em quem está perto dela', () => {
    const { j, tick, correr, pressao } = cena([['a', 25, 20], ['b', 20, 15]]);
    j.alvoSelecionado = 'a';
    tick(pressao('flecha_perfurante', 'iniciar'));
    tick({ t: 'mover', dir: 'N' });
    correr(600);
    tick({ t: 'mover', dir: 'parado' });
    tick();
    expect(j.miraPrecisao).toMatchObject({ guia: 'alvo', alvoId: 'b' });
  });

  it('o tiro segurado sai pela linha com lentidão leve, e só ele chega ao alcance inteiro', () => {
    const { j, tick, correr, pressao, estado } = cena([]);
    tick(pressao('flecha_perfurante', 'iniciar'));
    tick({ t: 'mover', dir: 'O' });
    correr(regras.cargaMs + 100);
    tick(pressao('flecha_perfurante', 'soltar'));
    expect(j.acao?.tiro).toMatchObject({ rumoX: -1000, rumoY: 0, pleno: true });
    expect(j.mana).toBeLessThan(j.manaMax);
    correr(regras.soltarMs + 50);
    expect(estado.projeteis[0]).toMatchObject({ dirX: -1, dirY: 0 });
    expect(j.flechasProntas).toMatchObject([{ id: 'flecha_perfurante' }]);
  });

  it('o toque atira no alvo na hora, como uma skill comum, mesmo se ele andar', () => {
    const { j, alvos: [a], tick, correr, pressao, feridos } = cena([['a', 24, 20]]);
    tick(pressao('flecha_perfurante', 'iniciar'));
    correr(60);
    tick(pressao('flecha_perfurante', 'soltar'));
    expect(j.acao?.tiro).toMatchObject({ alvoId: 'a', pleno: false });
    if (a) posicionar(a, 23, 22);
    correr(700);
    expect(feridos('flecha_perfurante')).toEqual(new Set(['a']));
  });

  it('atordoado, larga a linha sem custo; outra skill também a encerra', () => {
    const { j, tick, pressao, estado } = cena();
    tick(pressao('flecha_perfurante', 'iniciar'));
    tick(pressao('marca_do_cacador', 'iniciar'));
    expect(j.miraPrecisao?.habilidadeId).toBe('marca_do_cacador');
    aplicarEfeito(estado, ctx, j, construirEfeito('atordoar', { duracaoMs: 1000 }), { id: 'a', x: 25, y: 20 }, null, []);
    tick();
    expect(j.miraPrecisao).toBeNull();
    expect(j.mana).toBe(j.manaMax);
  });

  it('o protocolo aceita a pressão das skills e o núcleo recusa a das que não têm mira', () => {
    expect(lerComando({ t: 'usarHabilidade', id: 'flecha_herdeira', pressao: 'iniciar' })).toEqual({ t: 'usarHabilidade', id: 'flecha_herdeira', pressao: 'iniciar' });
    expect(lerComando({ t: 'usarHabilidade', id: 'flecha_herdeira', pressao: 'outra' })).toBeNull();
    const { j, tick, pressao } = cena();
    tick(pressao('explosao_gelo', 'iniciar'));
    expect(j.miraPrecisao ?? null).toBeNull();
    expect(j.acao).toBeNull();
  });
});

describe('Tiros de precisão', () => {
  const fila: [string, number, number][] = [['a', 23, 20], ['b', 25, 20], ['c', 25, 21]];
  const atirar = (id: string, inimigos = fila) => {
    const c = cena(inimigos);
    c.tick({ t: 'usarHabilidade', id, alvo: 'a' });
    return c;
  };

  it('o Tiro carregado para no primeiro e arremessa o corpo dele', () => {
    const c = atirar('flecha_perfurante');
    c.correr(700);
    expect(c.alvos[0]?.x).toBeGreaterThan(23);
    expect(c.feridos('flecha_perfurante')).toContain('b');
  });

  it('a Saraivada se abre em cone a partir de quem acertou', () => {
    const c = atirar('tiro_em_leque', [...fila, ['atras', 18, 20]]);
    c.correr(700);
    expect(c.feridos('tiro_em_leque')).toEqual(new Set(['a', 'b', 'c']));
  });

  it('o Olho da tempestade solta ondas pelo caminho e reforça quem atira uma vez só', () => {
    const c = atirar('olho_de_aguia', [['a', 25, 20], ['perto', 22, 21]]);
    c.correr(1200);
    expect(c.feridos('olho_de_aguia')).toEqual(new Set(['a', 'perto']));
    expect(c.j.efeitos.filter(f => f.tipo === 'ab_recarga')).toHaveLength(1);
    expect(c.j.hp).toBe(c.j.hpMax);
  });

  it('o Tiro de supressão gruda, queima o pavio e explode em volta', () => {
    const c = atirar('flecha_explosiva', [['a', 23, 20], ['b', 24, 21]]);
    c.correr(600);
    expect(c.estado.flechasCravadas?.some(f => f.alvoId === 'a' && !f.explodiu)).toBe(true);
    expect(c.feridos('flecha_explosiva')).toEqual(new Set(['a']));
    c.correr(1800);
    expect(c.feridos('flecha_explosiva')).toEqual(new Set(['a', 'b']));
  });

  it('a Flecha marcadora prende a presa e puxa a corrente até os vizinhos', () => {
    const c = atirar('marca_do_cacador');
    c.correr(500);
    for (const o of c.alvos) expect(o.efeitos.map(f => f.tipo), o.id).toEqual(expect.arrayContaining(['marca_cacador', 'enraizado']));
  });

  it('a Flecha herdeira atravessa a linha com o elemento da última skill elemental; depois do prazo, com o dela', () => {
    const c = cena([['a', 23, 20], ['b', 26, 20]]);
    const fogo = CONTEUDO.elementos.get('fogo')?.estado.tipo, raio = CONTEUDO.elementos.get('raio')?.estado.tipo;
    c.j.ultimoElemento = { elemento: 'fogo', tick: c.estado.tick };
    c.tick({ t: 'usarHabilidade', id: 'flecha_herdeira', alvo: 'a' });
    c.correr(700);
    for (const o of c.alvos) expect(o.efeitos.map(f => f.tipo), o.id).toContain(fogo);
    expect(c.j.flechasProntas?.[0]?.chave).toContain('fogo');
    c.correr(regras.herancaMs);
    expect(habilidadeDoAtor(ctx, c.j, 'flecha_herdeira', c.estado.tick)?.runa).toBe('raio');
    expect(raio).toBeDefined();
  });

  it('a skill comum elemental fica na memória; a de classe com a runa padrão, não', () => {
    const c = cena([['a', 23, 20]]);
    c.tick({ t: 'usarHabilidade', id: 'marca_do_cacador', alvo: 'a' });
    c.correr(500);
    expect(c.j.ultimoElemento).toBeUndefined();
    c.tick({ t: 'usarHabilidade', id: 'explosao_gelo', alvo: 'a' });
    c.correr(1000);
    expect(c.j.ultimoElemento?.elemento).toBe('gelo');
    expect(habilidadeDoAtor(ctx, c.j, 'flecha_herdeira', c.estado.tick)?.runa).toBe('gelo');
  });
});

describe('Feixe polar', () => {
  it('é a skill comum inicial: congela o primeiro da linha e resfria quem está em volta', () => {
    expect(CONTEUDO.classes.get('arqueiro')?.iniciais).toEqual(['flecha_perfurante', 'flecha_herdeira']);
    expect(CONTEUDO.classes.get('arqueiro')?.geralInicial).toBe('explosao_gelo');
    const c = cena([['a', 23, 20], ['b', 24, 21], ['longe', 26, 20]]);
    c.tick({ t: 'usarHabilidade', id: 'explosao_gelo', alvo: 'longe' });
    c.correr(900);
    const [a, b, longe] = c.alvos.map(o => o.efeitos.map(f => f.tipo));
    expect(a).toEqual(expect.arrayContaining(['congelado', 'resfriado']));
    expect(c.eventos.filter(e => e.t === 'impacto' && e.alvoId === 'a' && e.habilidadeId === 'explosao_gelo' && e.dano > 0)).toHaveLength(1);
    expect(b).toContain('resfriado');
    expect(b).not.toContain('congelado');
    expect(longe).toEqual([]);
  });

  it('se ninguém está na linha, a geada se abre uma vez onde o feixe acaba', () => {
    const c = cena([['a', 24, 20], ['vizinho', 25, 21]]);
    c.tick({ t: 'usarHabilidade', id: 'explosao_gelo', alvo: 'a' });
    if (c.alvos[0]) posicionar(c.alvos[0], 20, 28);
    while (!c.estado.projeteis.length) { c.tick(); if (c.alvos[0]) posicionar(c.alvos[0], 20, 28); }
    c.correr(600);
    const geada = c.eventos.filter(e => e.t === 'faseLancada' && e.habilidadeId === 'explosao_gelo');
    expect(geada).toHaveLength(1);
  });
});

describe('Absorção', () => {
  it('a skill usada com pontas na corda gasta uma carga de cada e leva o que elas fazem', () => {
    const c = cena([['a', 23, 20], ['b', 26, 20]]);
    c.preparar('marca_do_cacador');
    c.preparar('flecha_explosiva');
    c.tick({ t: 'usarHabilidade', id: 'flecha_herdeira', alvo: 'a' });
    c.correr(600);
    for (const o of c.alvos) {
      expect(o.efeitos.map(f => f.tipo), o.id).toEqual(expect.arrayContaining(['marca_cacador', 'enraizado']));
      expect(c.estado.flechasCravadas?.some(f => f.alvoId === o.id && !f.explodiu), o.id).toBe(true);
    }
    expect(c.j.flechasProntas?.map(f => [f.id, f.restantes])).toEqual([['marca_do_cacador', 2], ['flecha_explosiva', 2], ['flecha_herdeira', 3]]);
  });

  it('o leque absorvido abre o tiro da outra skill, e cada um recebe a mistura uma vez', () => {
    const c = cena([['a', 23, 20], ['b', 24, 20], ['c', 24, 21]]);
    c.preparar('tiro_em_leque');
    c.tick({ t: 'usarHabilidade', id: 'marca_do_cacador', alvo: 'a' });
    c.correr(500);
    expect(c.feridos('tiro_em_leque')).toEqual(new Set(['b', 'c']));
    expect(c.j.flechasProntas?.map(f => f.id)).toEqual(['marca_do_cacador']);
  });

  it('a Chuva de flechas também absorve e entrega na área', () => {
    const c = cena([['a', 22, 20], ['b', 23, 20]]);
    c.preparar('marca_do_cacador');
    c.tick({ t: 'usarHabilidade', id: 'chuva_de_flechas', alvo: 'a' });
    c.correr(2500);
    for (const o of c.alvos) expect(o.efeitos.map(f => f.tipo), o.id).toContain('marca_cacador');
    expect(c.j.flechasProntas).toMatchObject([{ id: 'marca_do_cacador', restantes: 2 }]);
  });

  it('o estado clonado no meio do voo segue igual ao original', () => {
    const c = cena([['a', 24, 20], ['b', 26, 20], ['c', 27, 21]]);
    c.preparar('olho_de_aguia');
    c.preparar('tiro_em_leque');
    c.tick({ t: 'usarHabilidade', id: 'flecha_herdeira', alvo: 'a' });
    while (!c.estado.projeteis.length) c.tick();
    const copia = clonarEstado(c.estado);
    for (let i = 0; i < 60; i++) { simular(c.estado, ctx, [], [], DT_MS); simular(copia, ctx, [], [], DT_MS); }
    expect(copia).toEqual(c.estado);
  });
});
