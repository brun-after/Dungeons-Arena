import { describe, expect, it } from 'vitest';
import { aplicarPatch, GeradorDePatches } from '../../src/arena/patches';
import { aplicarEfeito, absorverEscudo, multiplicadorCuraRecebida, multiplicadorDanoCausado } from '../../src/combat/efeitos';
import { passoNaZona, sobZona, ZONA } from '../../src/combat/influencia-zona';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { clonarEstado } from '../../src/core/estado';
import { ticksDe } from '../../src/core/tempo';
import { criaturasDaDimensao } from '../../src/entities/criaturas/dimensoes';
import { alvoDaZona, conduzirZona, processarZonas } from '../../src/entities/criaturas/zonas-controle';
import { CICLO, CONJURADORES, desenhoZona, fantasma, ritmoZona, trilha, VOO, type ZonaControle } from '../../src/entities/criaturas/zona-formas';
import { posicionar } from '../../src/entities/entidade';
import { comecarPerseguicao, criarEstadoIa } from '../../src/entities/ia';
import { leituraPercepcao, percepcao } from '../../src/entities/percepcao';
import { notasTaticas } from '../../src/ui/taticas-monstruario';
import { contextoDoCenario, inimigo, jogadorTipico, mundo } from '../../tools/balanceamento/cenarios';

const ctx = contextoDoCenario('mundo'), seg = ticksDe(1000);
function cena(dim: string, nivel = 50, chefe = false) {
  const grupo = criaturasDaDimensao(ctx.conteudo.presets, dim);
  const especie = chefe ? grupo.chefes[0] : grupo.comuns.find(o => CONJURADORES.has(o.id));
  if (!especie) throw Error(dim);
  const j = jogadorTipico(ctx, 'guerreiro', 50, 'j1', 10, 9);
  const e = inimigo(ctx, especie.id, nivel, 'i1', 12, 9);
  const m = mundo(ctx, 20, [j, e]);
  const { estado, eventos } = m;
  const ia = e.ia = criarEstadoIa(estado, e, ctx.balance.ia);
  comecarPerseguicao(estado, ctx, e, ia, j.id, eventos);
  const iniciar = () => conduzirZona(estado, ctx, e, j, false, eventos);
  const z: ZonaControle = { x: 12, y: 9, dono: e.id, inicio: 0, fim: 20 * seg, dimensao: dim, raio: 10, semente: 912, hostil: false, nivel };
  const passo = (t: number) => {
    estado.tick = t;
    processarZonas(estado, ctx, eventos);
  };
  return { ...m, z, e, j, iniciar, passo, grupo, especie };
}

describe('Percepção de ameaça e Zona de Controle', () => {
  it('o alcance lido no Monstruário é o que a IA realmente usa, inclusive para a visão curta', () => {
    const perceber = (id: string, nivel: number, distancia: number) => {
      const j = jogadorTipico(ctx, 'guerreiro', 50, 'j', 1, 9);
      const e = inimigo(ctx, id, nivel, 'i', 1 + distancia, 9);
      const m = mundo(ctx, 20, [j, e]);
      m.rodar(1);
      return e.ia?.alvoId === j.id;
    };
    expect(perceber('ticaozinho', 20, 4)).toBe(true);
    expect(perceber('ticaozinho', 20, 5)).toBe(false);
    expect(perceber('ticaozinho', 50, 9)).toBe(true);
    expect(perceber('ticaozinho', 50, 10)).toBe(false);
    const { especie } = cena('ignarea');
    const r = percepcao(especie, 50).total;
    expect(perceber(especie.id, 50, r)).toBe(true);
    expect(perceber(especie.id, 50, r + 1)).toBe(false);
  });

  it('interromper o aviso cancela a zona e os efeitos posteriores', () => {
    const { estado, iniciar, eventos, e, j, passo } = cena('putrevia');
    estado.tick = seg;
    expect(iniciar()).toBe(true);
    aplicarEfeito(estado, ctx, e, construirEfeito('silenciar', { duracaoMs: 3000 }), j, null, eventos);
    passo(seg + 1);
    expect(estado.zonasControle).toBeUndefined();
    expect(multiplicadorCuraRecebida(j, estado.tick)).toBe(1);
  });

  it('o dano e o escudo escalam com o nível do conjurador', () => {
    const provar = (nivel: number) => {
      const { j, e, estado, passo, z } = cena('putrevia', nivel);
      estado.zonasControle = [z];
      const hp = j.hp;
      passo(seg);
      return { dano: hp - j.hp, escudo: (e.abrigoZona?.escudo ?? 0) / e.hpMax };
    };
    const inicial = provar(25), final = provar(100);
    expect(final.dano).toBeGreaterThan(inicial.dano);
    expect(final.escudo).toBeGreaterThan(inicial.escudo);
  });
  it('mantém uma espécie por dimensão e diminui distância e recarga a cada nível até 100', () => {
    expect(CONJURADORES.size).toBe(9);
    for (const chefe of [false, true]) {
      const minimo = chefe ? 15 : 25;
      let anterior = ritmoZona(minimo, chefe);
      expect(anterior).toMatchObject({ distanciaMinima: 20, recarga: chefe ? 30000 : 45000 });
      for (let nivel = minimo + 1; nivel <= 100; nivel++) {
        const atual = ritmoZona(nivel, chefe);
        expect(atual.distanciaMinima).toBeLessThan(anterior.distanciaMinima);
        expect(atual.recarga).toBeLessThan(anterior.recarga);
        expect(atual.raio).toBe(10);
        anterior = atual;
      }
      expect(ritmoZona(120, chefe)).toEqual(anterior);
    }
    expect(ritmoZona(50, false)).toMatchObject({ distanciaMinima: 14.3, recarga: 36667 });
    expect(ritmoZona(50, true)).toMatchObject({ distanciaMinima: 13, recarga: 25882 });
  });

  it.each([...ctx.conteudo.dimensoes.keys()])('uma espécie elegível, níveis, visão e duração em %s', dim => {
    const { grupo, especie } = cena(dim);
    expect(grupo.comuns.filter(p => CONJURADORES.has(p.id))).toHaveLength(1);
    for (const p of grupo.comuns) {
      expect(percepcao(p, 50).total).toBeGreaterThan(percepcao(p, 20).total);
      if (p.id === especie.id) continue;
      expect(percepcao(p, 100).extra).toBe(0);
      expect(notasTaticas(p, 100, true).sinais.join()).not.toContain('Zona de Controle');
    }
    expect(percepcao(especie, 50).extra).toBeGreaterThanOrEqual(5);
    expect(leituraPercepcao(especie, 50)).toContain(String(percepcao(especie, 50).total));
    for (const chefe of [true, false]) {
      const minimo = chefe ? 15 : 25;
      const a = cena(dim, minimo - 1, chefe);
      expect(notasTaticas(a.especie, minimo - 1, true).sinais.join()).not.toContain('Zona de Controle');
      expect(notasTaticas(a.especie, minimo, false).sinais.join()).toContain('Zona de Controle');
      expect(notasTaticas(a.especie, minimo, false).respostas).toEqual([]);
      a.estado.tick = 3 * seg;
      expect(a.iniciar()).toBe(false);
      const b = cena(dim, minimo, chefe);
      b.estado.tick = 3 * seg;
      expect(b.iniciar()).toBe(true);
      const zona = b.estado.zonasControle?.[0];
      expect(zona).toMatchObject({ raio: 10, inicio: 4 * seg, fim: 14 * seg });
      const recarga = chefe ? 30 : 45;
      expect(notasTaticas(b.especie, minimo, true).sinais.join()).toContain('recarga de ' + String(recarga) + ' s');
      const proxima = (3 + recarga) * seg;
      expect(b.e.criatura?.proximaZona).toBe(proxima);
      expect(ritmoZona(100, chefe)).toMatchObject({ duracao: 16000, recarga: 20000, distanciaMinima: 3 });
      b.passo(14 * seg);
      expect(b.estado.zonasControle).toBeUndefined();
      b.estado.tick = proxima - 1;
      expect(b.iniciar()).toBe(false);
      b.estado.tick++;
      expect(b.iniciar()).toBe(true);
    }
  });

  it.each([false, true])('exige 20 células entre bordas no primeiro nível desde o aviso até o fim, inclusive entre dimensões (chefe %s)', chefe => {
    for (const dimensao of ['ignarea', 'oniria']) {
      for (const distancia of [39, 40]) {
        const { estado, z, e, iniciar } = cena('ignarea', chefe ? 15 : 25, chefe);
        estado.tick = 3 * seg;
        const outra = { ...z, dono: 'outro', nivel: 100, x: e.x + distancia, dimensao, inicio: 4 * seg };
        estado.zonasControle = [outra];
        expect(iniciar()).toBe(distancia === 40);
        if (distancia === 40) continue;
        estado.tick = 6 * seg;
        expect(iniciar()).toBe(false);
        estado.tick = outra.fim;
        expect(iniciar()).toBe(true);
      }
    }
  });

  it.each([19, 20, 22, 23])('no nível 100 exige 3 células livres com centros a %i células', distancia => {
    const { estado, z, e, iniciar } = cena('ignarea', 100);
    estado.tick = 3 * seg;
    estado.zonasControle = [{ ...z, dono: 'outro', x: e.x + distancia }];
    expect(iniciar()).toBe(distancia === 23);
  });

  it('soma os dois raios à distância de 14,3 células do conjurador de nível 50', () => {
    const { estado, z, e, iniciar } = cena('ignarea', 50);
    estado.tick = 3 * seg;
    const outra = { ...z, dono: 'outro', raio: 8, x: e.x + 32 };
    estado.zonasControle = [outra];
    expect(iniciar()).toBe(false);
    outra.x++;
    estado.tick += seg;
    expect(iniciar()).toBe(true);
  });

  it.each([false, true])('no nível 100 mede 3 células entre bordas e 20 s desde o aviso (chefe %s)', chefe => {
    const { estado, z, e, iniciar, especie, passo } = cena('ignarea', 100, chefe);
    const sinais = notasTaticas(especie, 100, true).sinais.join();
    expect(sinais).toContain('recarga de 20 s desde o início da conjuração');
    expect(sinais).toContain('distância mínima entre bordas de 3 células');
    estado.tick = 3 * seg;
    const outra = { ...z, dono: 'outro', nivel: 25, x: e.x + 23, dimensao: 'oniria' };
    const perto = { ...outra, dono: 'terceiro', x: e.x - 10, y: e.y + 20, inicio: 4 * seg };
    estado.zonasControle = [outra, perto];
    expect(iniciar()).toBe(false);
    estado.zonasControle.pop();
    estado.tick += seg;
    expect(iniciar()).toBe(true);
    expect(estado.zonasControle.at(-1)).toMatchObject({ inicio: 5 * seg, fim: 21 * seg, raio: 10 });
    passo(21 * seg);
    estado.tick = 24 * seg - 1;
    expect(iniciar()).toBe(false);
    estado.tick++;
    expect(iniciar()).toBe(true);
  });

  it('a IA prepara, recua dentro da zona e não atravessa o próprio limite', () => {
    const { e, j, estado, rodar } = cena('hiemalia');
    rodar(5 * seg, () => !!estado.zonasControle?.length);
    const z = estado.zonasControle?.[0];
    if (!z) throw Error('sem zona');
    posicionar(j, e.x - 1, e.y);
    rodar(seg + 3);
    expect(z.saltoAte).toBeGreaterThan(estado.tick);
    expect(Math.hypot(e.px - z.x, e.py - z.y)).toBeLessThanOrEqual(10);
    expect(Math.hypot(e.px - j.px, e.py - j.py)).toBeGreaterThan(1);
  });

  it('gelo exige 1 s parado, sincroniza pela rede e acaba ao matar o dono', () => {
    const { e, j, estado, passo, z } = cena('hiemalia');
    const base = clonarEstado(estado), gerador = new GeradorDePatches();
    gerador.gerar(base);
    estado.zonasControle = [z];
    const hp = j.hp;
    passo(0);
    expect(passoNaZona(j)).toBeCloseTo(0.7);
    const copia = clonarEstado(estado);
    posicionar(j, 11, 8);
    passo(seg - 1);
    passo(seg);
    expect(j.hp).toBe(hp);
    passo(seg * 2 - 1);
    expect(j.hp).toBeLessThan(hp);
    expect(copia.zonasControle?.[0]?.gelo?.[j.id]?.desde).toBe(0);
    const cliente = aplicarPatch(base, gerador.gerar(estado));
    expect(cliente.zonasControle).toEqual(estado.zonasControle);
    e.hp = 0;
    passo(2 * seg);
    expect(passoNaZona(j)).toBe(1);
    expect(aplicarPatch(cliente, gerador.gerar(estado)).zonasControle).toBeUndefined();
  });

  it('os jatos têm aberturas fixas, dessincronizadas e reproduzíveis por lançamento', () => {
    const { j, e, estado, passo, z } = cena('ignarea');
    estado.zonasControle = [z];
    const a = desenhoZona(z).jatos;
    expect(new Set(a.map(o => o.atraso)).size).toBe(6);
    expect(desenhoZona({ ...z }).jatos).toEqual(a);
    expect(desenhoZona({ ...z, semente: 913 }).jatos).not.toEqual(a);
    const par = a[0];
    if (!par) throw Error();
    j.px = par.b.x;
    j.py = par.b.y;
    const hp = j.hp;
    passo(par.atraso + VOO);
    expect(j.hp).toBeLessThan(hp);
    expect(sobZona(e, ZONA.absorve)).toBe(true);
    const resto = j.hp;
    passo(par.atraso + VOO + CICLO);
    expect(j.hp).toBeLessThan(resto);
  });

  it('o abrigo da dimensão protege, cura e reforça, sem recarregar o escudo ao reentrar', () => {
    const { j, e, estado, passo, z } = cena('putrevia');
    estado.zonasControle = [z];
    e.hp -= 10;
    const vida = e.hp;
    passo(0);
    expect(multiplicadorCuraRecebida(j, 0)).toBeCloseTo(0.2);
    expect(multiplicadorDanoCausado(e, 0)).toBeGreaterThan(1);
    expect(absorverEscudo(e, 1, 0)).toBe(0);
    const resto = e.abrigoZona?.escudo;
    posicionar(e, 1, 9);
    passo(1);
    expect(multiplicadorDanoCausado(e, 1)).toBe(1);
    posicionar(e, 12, 9);
    passo(seg);
    expect(e.abrigoZona?.escudo).toBe(resto);
    expect(e.hp).toBeGreaterThan(vida);
    expect(j.hp).toBeLessThan(j.hpMax);
    e.hp = 0;
    passo(seg + 1);
    expect(multiplicadorCuraRecebida(j, seg + 1)).toBe(1);
    expect(e.abrigoZona).toBeUndefined();
  });

  it('não causa dano sagrado e distingue neutros, jogadores, aliados e rivais', () => {
    const { j, e, z, passo, estado } = cena('halonia');
    const rival = inimigo(ctx, 'orc', 50, 'rival', 10, 8);
    const neutro = inimigo(ctx, 'orc', 50, 'npc', 10, 7);
    neutro.equipe = 'neutros';
    rival.hp -= 10;
    estado.entidades.push(rival, neutro);
    estado.zonasControle = [z];
    const vida = rival.hp, hp = j.hp;
    passo(seg);
    expect(rival.hp).toBeGreaterThan(vida);
    expect(j.hp).toBe(hp);
    expect(alvoDaZona(z, ctx, rival, seg)).toBe(false);
    expect(alvoDaZona(z, ctx, neutro, seg)).toBe(true);
    z.hostil = true;
    expect(alvoDaZona(z, ctx, rival, seg)).toBe(true);
    expect(alvoDaZona(z, ctx, e, seg)).toBe(false);
  });

  it('a maldição das trevas, fantasmas e redução de duração de efeitos negativos', () => {
    const { j, e, eventos, estado, z, passo } = cena('umbralia');
    estado.zonasControle = [z];
    const f = fantasma(z, seg, 0);
    j.px = f.x;
    j.py = f.y;
    const mana = j.mana, hp = j.hp;
    passo(seg);
    expect(j.mana).toBeLessThan(mana);
    expect(j.hp).toBeLessThan(hp);
    expect(multiplicadorCuraRecebida(j, seg)).toBe(0.8);
    aplicarEfeito(estado, ctx, e, construirEfeito('silenciar', { duracaoMs: 4000 }), j, null, eventos);
    expect(e.efeitos.find(x => x.tipo === 'silenciar')?.ateTick).toBe(2 * seg);
  });

  it('na espiral, os corredores têm largura de duas células e só o lento fere', () => {
    const { j, estado, z, passo } = cena('oniria');
    estado.zonasControle = [z];
    const hp = j.hp;
    for (const [i, linha] of desenhoZona(z).trilhas.entries()) {
      const p = linha[60];
      if (!p) throw Error();
      expect(trilha(z, p.x, p.y)).toBe(i ? -40 : 40);
      j.px = p.x;
      j.py = p.y;
      passo((i + 1) * seg);
      expect(passoNaZona(j)).toBe(i ? 0.6 : 1.4);
      if (!i) expect(j.hp).toBe(hp);
    }
    expect(j.hp).toBeLessThan(hp);
  });

  it('o raio acelera inimigos e a descarga no anel fere quem ficar', () => {
    const { j, e, estado, z, passo } = cena('fulguria');
    estado.zonasControle = [z];
    posicionar(j, 7, 9);
    const hp = j.hp;
    passo(CICLO);
    expect(passoNaZona(e)).toBe(1.3);
    expect(j.hp).toBeLessThan(hp);
  });

  it('a terra lança quem estava sobre o bloco e remove a parede com a fonte', () => {
    const { j, e, estado, z, passo } = cena('litia');
    estado.zonasControle = [z];
    const p = desenhoZona(z).paredes.find(p => Math.hypot(p.x - e.x, p.y - e.y) > 2 && p.y > 5 && p.y < 12);
    if (!p) throw Error();
    posicionar(j, p.x, p.y);
    passo(seg);
    expect(Math.max(Math.abs(j.x - p.x), Math.abs(j.y - p.y))).toBe(5);
    expect(estado.camposTaticos?.some(c => c.tipo === 'muralha')).toBe(true);
    e.hp = 0;
    passo(seg + 1);
    expect(estado.camposTaticos).toHaveLength(0);
  });

  it('o vento empurra, acelera a favor e pune a resistência continuada', () => {
    const { j, estado, z, passo } = cena('zefiria');
    estado.zonasControle = [z];
    const c = desenhoZona(z).ventos[0];
    if (!c) throw Error();
    j.px = c.a.x * 0.7 + c.b.x * 0.3;
    j.py = c.a.y * 0.7 + c.b.y * 0.3;
    j.x = Math.round(j.px); j.y = Math.round(j.py);
    const hp = j.hp;
    j.rumoX = c.dx * 1000; j.rumoY = c.dy * 1000;
    passo(c.atraso + 2);
    expect(passoNaZona(j)).toBeGreaterThan(1);
    j.rumoX *= -1; j.rumoY *= -1;
    passo(c.atraso + seg);
    expect(j.hp).toBeLessThan(hp);
    const antes = [j.x, j.y];
    passo(c.atraso + ticksDe(2100));
    expect([j.x, j.y]).not.toEqual(antes);
  });

  it('um especialista no elemento recebe abrigo em vez de sofrer a zona', () => {
    const { j, estado, z, passo } = cena('ignarea');
    if (!j.bolsa) throw Error();
    j.bolsa.barra = ['projetil_fogo'];
    j.bolsa.vinculoUso = { fogo: { valor: 12, tick: 0 } };
    estado.zonasControle = [z];
    const hp = j.hp;
    passo(seg);
    expect(j.hp).toBe(hp);
    expect(sobZona(j, ZONA.abrigo)).toBe(true);
    expect(j.abrigoZona?.escudo).toBeGreaterThan(0);
  });
});
