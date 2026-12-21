import { processarMortes } from '../../src/progression/morte';
import { corposEmCena } from '../../src/render/vfx/deslizes';
import { processarFlechasCravadas, PAVIO_MS } from '../../src/combat/flechas-impacto';
import { CARGAS_FLECHA } from '../../src/combat/flechas';
import { posicionar } from '../../src/entities/entidade';
import { aplicarPatch, GeradorDePatches } from '../../src/arena/patches';
import { describe, expect, it } from 'vitest';
import { iniciarAcao, processarAcoes, processarAutoAtaque, recargaRestante } from '../../src/combat/acao';
import { moverProjeteis } from '../../src/combat/projeteis';
import { usarMovimento } from '../../src/combat/movimento-classe';
import { processarTirosDoBalanco } from '../../src/combat/movimento-tiros';
import { fracaoMira } from '../../src/combat/mira';
import { criarEstado, clonarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { ticksDe } from '../../src/core/tempo';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA, comKit } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const pontas = ['flecha_perfurante', 'marca_do_cacador', 'olho_de_aguia', 'tiro_em_leque', 'flecha_explosiva'];

function cena() {
  const classe = CONTEUDO.classes.get('arqueiro'), boneco = CONTEUDO.presets.get('boneco');
  if (!classe || !boneco) throw Error('Faltam dados do arqueiro');
  const estado = criarEstado({ semente: 9, faseId: ctx.fase.id });
  const j = comKit(criarJogador(classe, 'j', 2, 5, ctx.balance), [...pontas, 'chuva_de_flechas']);
  j.manaMax = j.mana = 1000;
  const a = criarInimigo(boneco, 'a', 4, 5, ctx.balance);
  const b = criarInimigo(boneco, 'b', 6, 5, ctx.balance);
  estado.entidades.push(j, a, b);
  const eventos: EventoSimulacao[] = [];
  const usar = (id: string, alvo?: string) => iniciarAcao(estado, ctx, j, id, alvo, eventos);
  const soltar = () => {
    if (!j.acao) throw Error('Faltou puxar o arco');
    estado.tick = j.acao.lancamentoTick;
    processarAcoes(estado, ctx, eventos);
    return estado.projeteis[0];
  };
  const acertar = () => { moverProjeteis(estado, ctx, eventos, 1000); };
  return { j, a, b, estado, usar, eventos, soltar, acertar };
}

describe('Flechas preparadas do Arqueiro', () => {
  it.each(pontas)('%s arma sem alvo, não substitui o básico e só cobra uma vez', id => {
    const { j, estado, usar, soltar, eventos } = cena();
    expect(usar(id)).toBe(true);
    expect(j.acao).toBeNull();
    expect(estado.projeteis).toHaveLength(0);
    expect(eventos.some(e => e.t === 'impacto')).toBe(false);
    expect(j.efeitos).toHaveLength(0);
    const mana = j.mana;
    expect(mana).toBeLessThan(j.manaMax);
    expect(usar(id)).toBe(false);
    expect(j.flechasProntas?.[0]?.id).toBe(id);
    expect(recargaRestante(estado, j.id, j.ataqueBasico)).toBe(0);
    j.alvoSelecionado = 'a';
    j.autoAtaque = true;
    processarAutoAtaque(estado, ctx, eventos);
    expect(soltar()?.habilidadeId).toBe(j.ataqueBasico);
    expect(j.flechasProntas?.[0]?.restantes ?? 0).toBe((CARGAS_FLECHA.get(id) ?? 1) - 1);
    expect(j.armas?.golpes).toBe(1);
    expect(j.mana).toBe(mana);
    expect(recargaRestante(estado, j.id, id)).toBeGreaterThan(0);
    expect(recargaRestante(estado, j.id, j.ataqueBasico)).toBeGreaterThan(0);
  });

  it('o Olho dá crítico apenas se encaixado na puxada, sem reiniciar a ação', () => {
    for (const durante of [false, true]) {
      const { j, usar, soltar } = cena();
      if (!durante) usar('olho_de_aguia');
      usar(j.ataqueBasico, 'a');
      const puxada = j.acao;
      if (durante) expect(usar('olho_de_aguia')).toBe(true);
      expect(j.acao).toBe(puxada);
      expect(soltar()?.d20Minimo === 20).toBe(durante);
      expect(j.efeitos.some(f => f.tipo === 'ab_recarga')).toBe(true);
      expect(j.efeitos.some(f => f.tipo === 'critico_garantido')).toBe(false);
    }
  });

  it('o carregado atravessa até a segunda vítima com uma única flecha', () => {
    const { j, a, b, usar, soltar, acertar, estado } = cena();
    usar('flecha_perfurante');
    usar(j.ataqueBasico, 'a');
    expect(soltar()?.atravessa).toBe(true);
    expect(estado.projeteis).toHaveLength(1);
    expect(a.hp).toBe(a.hpMax);
    acertar();
    expect(a.hp).toBeLessThan(a.hpMax);
    expect(b.hp).toBeLessThan(b.hpMax);
  });

  it('uma presa na frente intercepta a marca da presa travada e não recebe a duração extra', () => {
    const duracoes = [false, true].map(intercepta => {
      const { j, a, usar, soltar, acertar } = cena();
      j.alvoTravado = true;
      j.alvoSelecionado = intercepta ? 'b' : 'a';
      usar('marca_do_cacador');
      usar(j.ataqueBasico, j.alvoSelecionado);
      soltar();
      expect(a.efeitos).toHaveLength(0);
      acertar();
      return a.efeitos.find(f => f.tipo === 'marca_cacador')?.ateTick ?? 0;
    });
    expect(duracoes[1]).toBeGreaterThan(0);
    expect(duracoes[0]).toBeGreaterThan(duracoes[1] ?? 0);
  });

  it('a supressão gruda no primeiro contato e ganha área contra quem conjura', () => {
    for (const conjura of [false, true]) {
      const { j, a, usar, eventos, soltar, acertar, estado } = cena();
      usar('flecha_explosiva');
      usar(j.ataqueBasico, 'b');
      if (conjura && j.acao) a.acao = { ...j.acao, alvoId: j.id, lancamentoTick: j.acao.lancamentoTick + ticksDe(1200) };
      soltar();
      expect(eventos.some(e => e.t === 'faseLancada')).toBe(false);
      acertar();
      expect(estado.flechasCravadas?.[0]?.alvoId).toBe(a.id);
      estado.tick += ticksDe(PAVIO_MS) - 1;
      processarFlechasCravadas(estado, ctx, eventos);
      expect(eventos.some(e => e.t === 'faseLancada')).toBe(false);
      estado.tick++;
      processarFlechasCravadas(estado, ctx, eventos);
      const area = eventos.filter(e => e.t === 'faseLancada' && e.habilidadeId === 'flecha_explosiva');
      expect(area).toHaveLength(1);
      expect(area[0]).toMatchObject({ mira: { x: 4, y: 5 } });
      const fase = eventos.find(e => e.t === 'faseLancada');
      expect(fase?.celulas.some(c => c.x === 6 && c.y === 5)).toBe(conjura);
    }
  });

  it('o combo Olho no alvo viaja na flecha e só aplica as marcas ao acertar', () => {
    const { estado, j, a, usar, soltar, acertar } = cena();
    usar('olho_de_aguia');
    usar(j.ataqueBasico, a.id);
    soltar();
    acertar();
    estado.tick += recargaRestante(estado, j.id, j.ataqueBasico);
    usar('marca_do_cacador');
    usar(j.ataqueBasico, a.id);
    const tiro = soltar();
    expect(tiro?.pontaArqueiro?.pontas.find(p => p.id === 'marca_do_cacador')?.efeitos).toContainEqual(expect.objectContaining({ tipo: 'marca_estilo', valor: 3 }));
    expect(a.efeitos.some(f => f.tipo === 'marca_cacador')).toBe(false);
    acertar();
    expect(a.efeitos.some(f => f.tipo === 'marca_cacador')).toBe(true);
  });

  it('a Chuva mantém a própria mira e não consome nem apaga as cargas preparadas', () => {
    const { estado, j, usar, eventos } = cena();
    usar('tiro_em_leque');
    expect(iniciarAcao(estado, ctx, j, 'chuva_de_flechas', undefined, eventos, false, 'iniciar')).toBe(true);
    expect(j.miraChuva).toBeTruthy();
    expect(j.flechasProntas).toHaveLength(1);
    estado.tick = ticksDe(5000);
    processarAcoes(estado, ctx, eventos);
    expect(j.flechasProntas).toHaveLength(1);
    expect(j.miraChuva).toBeTruthy();
  });

  it('três básicos misturam grilhões e adesivos, o quarto fica livre, sem custo repetido', () => {
    const { estado, j, a, usar, soltar, acertar } = cena();
    usar('marca_do_cacador');
    usar('flecha_explosiva');
    const mana = j.mana;
    for (let i = 0; i < 4; i++) {
      expect(usar(j.ataqueBasico, a.id)).toBe(true);
      const tiro = soltar();
      expect(tiro?.pontaArqueiro?.pontas.length ?? 0).toBe(i < 3 ? 2 : 0);
      acertar();
      expect(estado.flechasCravadas).toHaveLength(Math.min(i + 1, 3));
      if (i < 3) expect(a.efeitos.some(f => f.tipo === 'enraizado' && f.ateTick > estado.tick)).toBe(true);
      estado.tick += recargaRestante(estado, j.id, j.ataqueBasico);
    }
    expect(j.mana).toBe(mana);
    expect(j.flechasProntas).toBeUndefined();
  });

  it('o pavio segue a vítima e usa a posição do arqueiro na detonação, inclusive após restaurar o estado', () => {
    const { estado, j, a, usar, soltar, acertar, eventos } = cena();
    const rede = new GeradorDePatches();
    const antes = clonarEstado(estado);
    rede.gerar(antes);
    usar('flecha_explosiva');
    usar(j.ataqueBasico, a.id);
    soltar();
    acertar();
    const copia = clonarEstado(estado);
    posicionar(a, 5, 7);
    posicionar(j, 8, 7);
    estado.tick += ticksDe(PAVIO_MS);
    processarFlechasCravadas(estado, ctx, eventos);
    expect(a.x).toBe(4);
    expect(estado.flechasCravadas?.[0]).toMatchObject({ x: 5, y: 7, explodiu: true });
    expect(copia.flechasCravadas?.[0]?.explodiu).toBe(false);
    expect(aplicarPatch(antes, rede.gerar(estado)).flechasCravadas).toEqual(estado.flechasCravadas);
    estado.tick += ticksDe(500);
    processarFlechasCravadas(estado, ctx, eventos);
    expect(estado.flechasCravadas).toBeUndefined();
  });

  it.each([1, 10000])('arremessa com %i de vida, acerta o vizinho uma vez e leva o pavio ao destino', hp => {
    const { estado, j, a, b, usar, soltar, acertar, eventos } = cena();
    a.hp = hp;
    usar('flecha_explosiva');
    usar('flecha_perfurante');
    usar(j.ataqueBasico, a.id);
    const tiro = soltar();
    if (tiro) tiro.d20Minimo = 20;
    acertar();
    expect(a.hp === 0).toBe(hp === 1);
    expect(a.x).toBe(8);
    expect(b.x).toBe(9);
    expect(b.hp).toBeLessThan(b.hpMax);
    expect(eventos.filter(e => e.t === 'impacto' && e.alvoId === b.id && e.habilidadeId === 'flecha_perfurante')).toHaveLength(1);
    expect(eventos).toContainEqual(expect.objectContaining({ t: 'deslocado', id: a.id, causa: 'arremesso', deX: 4, paraX: 8 }));
    expect(estado.flechasCravadas?.find(f => !f.explodiu)?.x).toBe(8);
  });

  it('toda exclusiva salvo Chuva tem preparo, em qualquer ordem de combinação', () => {
    const exclusivas = CONTEUDO.classes.get('arqueiro')?.exclusivas.filter(id => id !== 'chuva_de_flechas');
    expect(new Set(exclusivas)).toEqual(new Set(CARGAS_FLECHA.keys()));
    for (const primeira of pontas) for (const segunda of pontas) {
      if (primeira === segunda) continue;
      const { estado, j, a, b, usar, soltar, acertar, eventos } = cena();
      posicionar(b, 4, 6);
      estado.tick = ticksDe(9000);
      const dupla = [primeira, segunda];
      for (const id of dupla) expect(usar(id)).toBe(true);
      usar(j.ataqueBasico, a.id);
      soltar();
      acertar();
      for (const id of dupla) {
        expect(j.flechasProntas?.find(f => f.id === id)?.restantes ?? 0).toBe((CARGAS_FLECHA.get(id) ?? 0) - 1);
        if (id === 'marca_do_cacador') expect(a.efeitos.some(f => f.tipo === 'enraizado')).toBe(true);
        if (id === 'flecha_explosiva') expect(estado.flechasCravadas?.filter(f => f.alvoId === a.id)).toHaveLength(1);
        if (id === 'flecha_perfurante') expect(a.x).toBe(10);
        if (id === 'olho_de_aguia') expect(estado.flechasCravadas?.some(f => f.ponta.elemento && f.raio === 3)).toBe(true);
        if (id === 'tiro_em_leque') expect(eventos.some(e => e.t === 'impacto' && e.habilidadeId === id && e.alvoId === b.id)).toBe(true);
      }
    }
  });

  it('o arremesso para quando a fila encosta na parede, sem sobrepor os corpos', () => {
    const { j, a, b, usar, soltar, acertar } = cena();
    posicionar(j, 6, 5);
    posicionar(a, 8, 5);
    posicionar(b, 9, 5);
    usar('flecha_perfurante');
    usar(j.ataqueBasico, a.id);
    soltar();
    acertar();
    expect([a.x, b.x]).toEqual([9, 10]);
    expect(b.hp).toBeLessThan(b.hpMax);
  });

  it('a morte sai da simulação uma só vez e o modelo acompanha o voo até desaparecer', () => {
    const { estado, j, a, usar, soltar, acertar, eventos } = cena();
    const marcadores = new Map([[a.id, { anterior: { ...a } }]]);
    a.hp = 1;
    usar('flecha_perfurante');
    usar(j.ataqueBasico, a.id);
    const tiro = soltar();
    if (tiro) tiro.d20Minimo = 20;
    acertar();
    processarMortes(estado, ctx, eventos);
    expect(corposEmCena(estado, marcadores).find(o => o.id === a.id)).toMatchObject({ morto: true, x: 8, hp: 0 });
    expect(estado.entidades.some(o => o.id === a.id)).toBe(false);
    estado.tick += ticksDe(500);
    processarFlechasCravadas(estado, ctx, eventos);
    processarMortes(estado, ctx, eventos);
    expect(corposEmCena(estado, marcadores).some(o => o.id === a.id)).toBe(false);
    expect(eventos.filter(e => e.t === 'morreu' && e.id === a.id)).toHaveLength(1);
  });

  it('a Mira cheia reforça os efeitos em cada alvo da linha e só gasta uma carga de cada', () => {
    const { estado, j, a, b, usar, soltar, acertar } = cena();
    estado.tick = ticksDe(9000);
    usar('marca_do_cacador');
    usar('olho_de_aguia');
    usar(j.ataqueBasico, a.id);
    const tiro = soltar();
    expect(tiro?.pontaArqueiro?.cheia).toBe(true);
    expect(fracaoMira(ctx, j, estado.tick)).toBe(0);
    acertar();
    for (const o of [a,b]) {
      expect(o.efeitos.some(f => f.tipo === 'enraizado' && f.ateTick > estado.tick + ticksDe(1100))).toBe(true);
      expect(o.hp).toBeLessThan(o.hpMax);
    }
    expect(estado.flechasCravadas?.map(f => f.raio)).toEqual([3,3]);
    expect(j.flechasProntas?.map(f => f.restantes)).toEqual([2,1]);
  });

  it('a onda fere e aplica o elemento da flecha em um inimigo fora da trajetória', () => {
    const { estado, j, a, b, usar, soltar, acertar } = cena();
    posicionar(b, 4, 7);
    usar('olho_de_aguia');
    usar(j.ataqueBasico, a.id);
    const tiro = soltar();
    const ponta = tiro?.pontaArqueiro?.pontas[0];
    if (!ponta?.elemento) throw Error('Sem elemento');
    const tipo = ctx.conteudo.elementos.get(ponta.elemento)?.estado.tipo;
    ponta.fonte.d20Minimo = 20;
    acertar();
    expect(b.hp).toBeLessThan(b.hpMax);
    expect(b.efeitos.some(f => f.tipo === tipo)).toBe(true);
    expect(estado.flechasCravadas?.[0]).toMatchObject({ x: 4, y: 5, raio: 2 });
  });

  it('o leque espalha as cargas para alvos laterais sem cobrar novamente', () => {
    const { j, a, b, usar, soltar, acertar, estado } = cena();
    posicionar(b, 4, 6);
    usar('tiro_em_leque');
    usar('flecha_explosiva');
    usar(j.ataqueBasico, a.id);
    soltar();
    acertar();
    expect(estado.flechasCravadas?.map(f => f.alvoId).sort()).toEqual(['a', 'b']);
    expect(j.flechasProntas?.[0]?.restantes).toBe(2);
  });

  it('a corda respeita a trava e soltar no meio ganha Mira sem devolver a carga', () => {
    const { estado, j, eventos } = cena();
    j.alvoSelecionado = 'b';
    j.alvoTravado = true;
    usarMovimento(estado, ctx, j, eventos, 1000, 0);
    processarTirosDoBalanco(estado, ctx, eventos);
    expect(j.acao?.alvoId).toBe('b');
    const m = j.movimentoClasse?.modo;
    if (!m) throw Error('Sem corda');
    m.restante = (m.restante ?? 0) - 2.5;
    usarMovimento(estado, ctx, j, eventos);
    expect(j.movimentoClasse?.modo).toBeUndefined();
    expect(fracaoMira(ctx, j, estado.tick)).toBeCloseTo(0.3, 2);
    usarMovimento(estado, ctx, j, eventos);
    expect(j.movimentoClasse?.modo).toBeUndefined();
  });
});
