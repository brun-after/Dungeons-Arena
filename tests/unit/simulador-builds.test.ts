import { describe, expect, it } from 'vitest';
import { BotDeEstilo, CLASSES_COM_ESTILO } from '../../src/bench/bot-estilo';
import { Visao } from '../../src/bench/estilos/visao';
import { pontosAteONivel, tetoDoAtributo } from '../../src/progression/nivel';
import { caminhosDoRank } from '../../src/progression/habilidades-personagem';
import { runasDisponiveis } from '../../src/combat/runas';
import type { Atributos } from '../../src/entities/entidade';
import { contextoDoCenario, inimigo, mundo } from '../../tools/balanceamento/cenarios';
import { montarFicha, planos } from '../../tools/balanceamento/builds/fichas';
import { encontros, lutar } from '../../tools/balanceamento/builds/combate';
import { niveis, sementesTeste } from '../../tools/balanceamento/builds/busca';

const ctx = contextoDoCenario('mundo');

describe('Comparação de builds PvE', () => {
  it('inclui todas as exclusivas, pares e alternativas de evolução', () => {
    let total = 0;
    for (const classe of CLASSES_COM_ESTILO) {
      const def = ctx.conteudo.classes.get(classe);
      if (!def) throw Error(classe);
      const { pares } = planos(classe,30);
      const unicos = new Set(pares.map(p => [...p.par].sort().join('/')));
      expect(unicos.size).toBe(def.exclusivas.length * (def.exclusivas.length - 1) / 2);
      expect(pares.length).toBe(4 * unicos.size);
      total += unicos.size;
      const escolhas = new Map<string,Set<string>>();
      for (const p of pares) {
        const { j, ficha } = montarFicha(ctx,p);
        expect(j.habilidades).toEqual([...p.par,...p.comuns]);
        expect(ficha.ultimate).toBeTruthy();
        for (const h of ficha.habilidades) {
          const opcoes = escolhas.get(h.id) ?? new Set<string>();
          for (const x of h.caminhos) opcoes.add(x);
          escolhas.set(h.id,opcoes);
        }
      }
      for (const id of def.exclusivas) for (const rank of [3,5]) {
        for (const x of caminhosDoRank(ctx,id,rank)) expect(escolhas.get(id)?.has(x),id).toBe(true);
      }
    }
    expect(total).toBe(129);
  },60_000);

  it('respeita pontos, tetos, passivas e runas sem modificar a ficha entre as lutas', () => {
    for (const classe of CLASSES_COM_ESTILO) for (const nivel of niveis) {
      const def = ctx.conteudo.classes.get(classe);
      if (!def) throw Error(classe);
      const { inicial, focados, pares } = planos(classe,nivel);
      for (const plano of [inicial,...focados,...pares.slice(0,4)]) {
        const { j, ficha } = montarFicha(ctx,plano);
        const b = j.bolsa;
        if (!b) throw Error(classe);
        const chaves = Object.keys(ficha.atributos) as (keyof Atributos)[];
        expect(chaves.reduce((n,k) => n + ficha.atributos[k] - def.atributos[k],0)).toBe(pontosAteONivel(nivel,ctx.balance.xp));
        for (const k of chaves) expect(ficha.atributos[k]).toBeLessThanOrEqual(tetoDoAtributo(nivel,ctx.balance,def.atributos[k]));
        expect(b.passivasAtivas ?? []).toEqual(plano.passivas);
        const custo = b.conhecidas.reduce((n,h) => n + (def.exclusivas.includes(h.id) ? 0 : h.rank - Number(h.id === def.geralInicial)),0);
        expect(custo + ficha.pontosLivres).toBe((nivel - 1) * ctx.balance.habilidades.pontosPorNivel);
        expect(ficha.pontosLivres).toBeGreaterThanOrEqual(0);
        for (const [id,runa] of Object.entries(ficha.runas)) expect(runasDisponiveis(ctx,j,id,0)).toContain(runa);
      }
    }
  },60_000);

  it('ativa a ultimate de cada par com carga cheia em um ensaio separado dos resultados', () => {
    for (const classe of CLASSES_COM_ESTILO) {
      for (const plano of planos(classe,60).pares.filter(p => p.variante === 0)) {
        const { j, ficha } = montarFicha(ctx,plano);
        const m = mundo(ctx,1,[j,inimigo(ctx,'orc',75,'o',6,9)]);
        j.cargaUltimate = ctx.balance.ultimate.max;
        const u = new Visao(m.estado,ctx,j).ultimate();
        m.comandar(j.id,{ t: 'usarUltimate', alvo: u?.mira?.alvo ?? 'o' });
        m.rodar(6);
        expect(m.eventos.some(ev => ev.t === 'ultimateUsada' && ev.ultimateId === ficha.ultimate),ficha.ultimate).toBe(true);
      }
    }
  },60_000);

  it('recusa pares repetidos, passivas inválidas e skills de outra classe', () => {
    const { inicial } = planos('mago',30);
    expect(() => montarFicha(ctx,{...inicial,par:['olho_do_ciclone','olho_do_ciclone']})).toThrow();
    expect(() => montarFicha(ctx,{...inicial,passivas:['forma_lobo']})).toThrow();
    expect(() => montarFicha(ctx,{...inicial,par:['redemoinho','olho_do_ciclone']})).toThrow();
  });

  it('troca a preferência de alvo sem forçar uma perseguição fora de alcance', () => {
    const { j } = montarFicha(ctx,planos('mago',60).inicial);
    const frente = inimigo(ctx,'orc',75,'linha',7,9);
    const apoio = inimigo(ctx,'prisma_polar',75,'escudo',8,9);
    const m = mundo(ctx,42,[j,frente,apoio]);
    const alvo = (id: string) => new BotDeEstilo(j.id,e => e.id === id).agir(m.estado,ctx)
      .find(a => a.t === 'selecionarAlvo')?.alvo;
    expect(alvo(frente.id)).toBe(frente.id);
    expect(alvo(apoio.id)).toBe(apoio.id);
    apoio.x = apoio.px = 19;
    expect(alvo(apoio.id)).toBe(frente.id);
  });

  it('o Necromante sem Dardo Funesto não tenta lançá-lo', () => {
    const p = planos('necromante',40).inicial;
    const { j } = montarFicha(ctx,{...p,par:['ceifa_de_almas','levante_profano']});
    const m = mundo(ctx,42,[j,inimigo(ctx,'orc',40,'o',7,9)]);
    const cmds = new BotDeEstilo(j.id).agir(m.estado,ctx);
    expect(cmds.some(a => a.t === 'usarHabilidade' && a.id === 'dardo_funesto')).toBe(false);
  });

  it('repete a mesma luta, permite técnicas híbridas e mantém a amostra de teste isolada', () => {
    const p = planos('guerreiro',60).pares.find(x => montarFicha(ctx,x).ficha.parceiro);
    if (!p) throw Error('Sem híbrido');
    const a = lutar(p,encontros[6],sementesTeste[0]);
    expect(a).toEqual(lutar(p,encontros[6],sementesTeste[0]));
    expect(a.luta.hibrida).toBe(true);
    expect(a.luta.tecnicaUsada).toBe(true);
    expect(() => lutar(p,encontros[0],0)).toThrow();
  },30_000);
});
