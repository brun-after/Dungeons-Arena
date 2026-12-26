// Marco 24 (24/10/2026, D-094): a ultimate do par das teclas 1 e 2, o medidor de carga e os ganhos de cada classe.
// Marco 40 (13/11/2026, D-160): a ultimate vem da família dos papéis das duas skills do par.
// Marco 59 (06/12/2026, D-214): cada classe tem uma ultimate própria por par de skills de classe (sem ordem), com o
// círculo de conjuração, no mínimo 2 s de espetáculo, 1 s sem levar dano, o tamanho pelo nível e a variação pelo estilo.
import { describe, expect, it } from 'vitest';
import { cargaDaClasse, cargaDe, somarCarga, ultimateDe } from '../../src/combat/carga-ultimate';
import { chaveDoPar, duracaoDaUltimate, rankDaUltimate } from '../../src/combat/ultimates';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { chaveDoAtor } from '../../src/combat/perfil';
import { lerComando } from '../../src/arena/protocolo';
import { criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular, type EventoSimulacao } from '../../src/core/simulacao';
import { ticksDe } from '../../src/core/tempo';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function obter<T>(v: T | undefined | null, nome = 'valor'): T {
  if (v === undefined || v === null) throw new Error(`${nome} ausente`);
  return v;
}

function cena(classe = 'guerreiro') {
  const ctx = contexto(faseDeTexto(SALA_ABERTA));
  const estado = criarEstado({ semente: 7, faseId: 'teste' });
  const j = criarJogador(obter(CONTEUDO.classes.get(classe)), 'j', 3, 5, ctx.balance);
  const b = criarInimigo(obter(CONTEUDO.presets.get('boneco')), 'b', 4, 5, ctx.balance);
  estado.entidades.push(j, b);
  const eventos: EventoSimulacao[] = [];
  const tick = (cmd?: Parameters<typeof lerComando>[0]) => {
    simular(estado, ctx, cmd ? [{ tick: estado.tick, entidadeId: 'j', cmd: obter(lerComando(cmd)) }] : [], eventos, DT_MS);
  };
  return { ctx, estado, j, eventos, tick };
}

describe('ultimate do par (D-094)', () => {
  it('as duas skills iniciais formam a ultimate da classe, em qualquer ordem', () => {
    for (const c of CONTEUDO.classes.values()) {
      const { ctx, j } = cena(c.id);
      const [a, b] = c.iniciais.map((id) => obter(id));
      const u = obter(ultimateDe(ctx, j), c.id);
      expect(u.classe).toBe(c.id);
      // Marco 61 (D-223): o Druida tem a ultimate única (a Forma Primordial), com qualquer par.
      if (u.par) expect(chaveDoPar(u.par[0], u.par[1])).toBe(chaveDoPar(obter(b), obter(a)));
      const bolsa = obter(j.bolsa);
      [bolsa.barra[0], bolsa.barra[1]] = [bolsa.barra[1] ?? null, bolsa.barra[0] ?? null];
      expect(ultimateDe(ctx, j)?.id).toBe(u.id);
    }
  });

  it('cada classe tem uma ultimate por par das suas skills de classe, ou a única (o Druida): 109 ao todo (marco 63: as 21 Obras-primas; D-251: as 6 da Flecha herdeira)', () => {
    let total = 0;
    for (const c of CONTEUDO.classes.values()) {
      const n = c.exclusivas.length;
      const minhas = [...CONTEUDO.ultimates.values()].filter((u) => u.classe === c.id);
      total += minhas.length;
      if (minhas.some((u) => !u.par)) {
        expect(minhas.length, c.id).toBe(1);
        continue;
      }
      expect(minhas.length, c.id).toBe((n * (n - 1)) / 2);
      expect(new Set(minhas.map((u) => chaveDoPar(u.par?.[0] ?? '', u.par?.[1] ?? ''))).size, c.id).toBe(minhas.length);
      for (const u of minhas) for (const s of u.par ?? []) expect(c.exclusivas, u.id).toContain(s);
    }
    expect(total).toBe(109);
  });

  it('o espetáculo dura no mínimo 2 s e as etapas são internas', () => {
    const { ctx } = cena();
    for (const u of CONTEUDO.ultimates.values()) {
      const def = obter(CONTEUDO.definicoes.get(u.id), u.id);
      expect(duracaoDaUltimate(def), u.id).toBeGreaterThanOrEqual(ctx.balance.ultimate.duracaoMinMs);
      for (const e of def.base.efeitos) if (e.tipo === 'fase') expect(CONTEUDO.definicoes.get(obter(e.ref))?.interna, obter(e.ref)).toBe(true);
    }
  });

  it('cada ultimate tem uma leitura para cada estilo da sua classe', () => {
    for (const u of CONTEUDO.ultimates.values()) {
      const estilos = (CONTEUDO.estilos.get(u.classe) ?? []).map((e) => e.id).sort();
      const def = obter(CONTEUDO.definicoes.get(u.id));
      expect(Object.keys(def.leituras ?? {}).sort(), u.id).toEqual(estilos);
    }
  });

  it('o nível sobe o rank da ultimate: maior e mais forte', () => {
    const { ctx, j } = cena('mago');
    const u = obter(ultimateDe(ctx, j));
    const r = ctx.balance.ultimate.nivelPorRank;
    expect(rankDaUltimate(r, 1)).toBe(1);
    expect(rankDaUltimate(r, obter(r.at(-1)))).toBe(r.length);
    j.nivel = 1;
    const baixa = obter(resolverHabilidade(ctx, chaveDoAtor(ctx, j, u.id, 0)));
    j.nivel = obter(r.at(-1));
    const alta = obter(resolverHabilidade(ctx, chaveDoAtor(ctx, j, u.id, 0)));
    expect(baixa.rank).toBe(1);
    expect(alta.rank).toBe(r.length);
    expect(alta.raioArea).toBeGreaterThan(baixa.raioArea);
  });

  it('sem par nas teclas 1 e 2, ou com o medidor vazio, recusa', () => {
    const { j, eventos, tick } = cena();
    tick({ t: 'usarUltimate' });
    expect(eventos.find((e) => e.t === 'acaoRecusada')).toMatchObject({ motivo: 'sem_carga' });
    obter(j.bolsa).barra[1] = null;
    j.cargaUltimate = 100;
    tick({ t: 'usarUltimate' });
    expect(eventos.filter((e) => e.t === 'acaoRecusada').at(-1)).toMatchObject({ motivo: 'sem_ultimate' });
    expect(j.cargaUltimate).toBe(100);
  });

  it('com o medidor cheio, a ultimate sai, zera o medidor, dá 1 s sem dano e não enche com o próprio golpe', () => {
    const { ctx, estado, j, eventos, tick } = cena();
    const u = obter(ultimateDe(ctx, j));
    j.cargaUltimate = ctx.balance.ultimate.max;
    j.autoAtaque = false;
    tick({ t: 'usarUltimate', alvo: 'b' });
    expect(eventos.find((e) => e.t === 'acaoIniciada')).toMatchObject({ habilidadeId: u.id });
    expect(eventos.find((e) => e.t === 'ultimateUsada')).toMatchObject({ id: 'j', ultimateId: u.id });
    expect(cargaDe(j)).toBe(0);
    // Marco 59: o primeiro segundo é sem dano.
    const imune = obter(j.efeitos.find((e) => e.tipo === 'imune_dano'));
    expect((imune.ateTick - estado.tick) * DT_MS).toBeGreaterThanOrEqual(ctx.balance.ultimate.imuneMs - DT_MS);
    for (let i = 0; i < 200; i++) tick();
    expect(eventos.some((e) => e.t === 'impacto' && e.habilidadeId.startsWith(u.id))).toBe(true);
    expect(cargaDe(j)).toBe(0);
    // A ultimate não fica na barra: pedi-la como habilidade comum é recusado.
    tick({ t: 'usarHabilidade', id: u.id });
    expect(eventos.filter((e) => e.t === 'acaoRecusada').at(-1)).toMatchObject({ motivo: 'sem_habilidade' });
  });

  it('o medidor enche até o máximo e avisa uma vez', () => {
    const { ctx, estado, j } = cena();
    const saida: EventoSimulacao[] = [];
    somarCarga(ctx, j, 60, estado.tick, saida);
    somarCarga(ctx, j, 60, estado.tick, saida);
    somarCarga(ctx, j, 60, estado.tick, saida);
    expect(cargaDe(j)).toBe(ctx.balance.ultimate.max);
    expect(saida.filter((e) => e.t === 'ultimateCheia')).toHaveLength(1);
  });

  it('o ganho da classe respeita o intervalo mínimo do balance', () => {
    const { ctx, j } = cena('aventureiro');
    const r = ctx.balance.ultimate.classe.fera;
    const saida: EventoSimulacao[] = [];
    cargaDaClasse(ctx, j, 'fera', 10, saida);
    cargaDaClasse(ctx, j, 'fera', 11, saida);
    expect(cargaDe(j)).toBe(r.valor);
    cargaDaClasse(ctx, j, 'fera', 10 + ticksDe(r.intervaloMs), saida);
    expect(cargaDe(j)).toBe(2 * r.valor);
  });

  it('a fúria cheia do Guerreiro enche a ultimate', () => {
    const { ctx, j, tick } = cena();
    j.furia = { valor: ctx.balance.ajustesClasses.guerreiro.furia.max - 1, ultimoTick: 0 };
    tick({ t: 'selecionarAlvo', alvo: 'b' });
    for (let i = 0; i < 200 && cargaDe(j) < ctx.balance.ultimate.classe.furiaCheia.valor; i++) tick();
    expect(cargaDe(j)).toBeGreaterThanOrEqual(ctx.balance.ultimate.classe.furiaCheia.valor);
  });

  it('cada uma das 103 ultimates sai e acerta (ou age) sem quebrar a simulação', () => {
    const falhas: string[] = [];
    for (const u of CONTEUDO.ultimates.values()) {
      const { ctx, j, eventos, tick } = cena(u.classe);
      const bolsa = obter(j.bolsa);
      const par = u.par ?? [obter(ctx.conteudo.classes.get(u.classe)).iniciais[0] ?? '', obter(ctx.conteudo.classes.get(u.classe)).iniciais[1] ?? ''];
      bolsa.barra[0] = par[1];
      bolsa.barra[1] = par[0];
      if (ultimateDe(ctx, j)?.id !== u.id) {
        falhas.push(`${u.id}: o par não forma a ultimate`);
        continue;
      }
      j.cargaUltimate = ctx.balance.ultimate.max;
      j.mana = j.manaMax = 999;
      j.hp = j.hpMax = 999;
      j.autoAtaque = false;
      tick({ t: 'usarUltimate', alvo: 'b' });
      if (!eventos.some((e) => e.t === 'ultimateUsada')) {
        falhas.push(`${u.id}: ${JSON.stringify(eventos.find((e) => e.t === 'acaoRecusada'))}`);
        continue;
      }
      // Marco 63 (D-239): dentro da máquina, as teclas do par são os dois golpes dela; sem apertar, ela só anda.
      const maquina = u.classe === 'tecnoartifice';
      for (let i = 0; i < 600; i++) {
        if (maquina && i > 60 && i % 30 === 0) tick({ t: 'usarHabilidade', id: par[(i / 30) % 2] ?? '', alvo: 'b' });
        else tick();
      }
      const agiu = eventos.some((e) => (e.t === 'impacto' || e.t === 'efeitoAplicado' || e.t === 'invocou') && e.tick > 0);
      if (!agiu) falhas.push(`${u.id}: sem impacto nem efeito`);
    }
    expect(falhas).toEqual([]);
  });

  it('a rede aceita o comando com e sem alvo', () => {
    expect(lerComando({ t: 'usarUltimate' })).toEqual({ t: 'usarUltimate' });
    expect(lerComando({ t: 'usarUltimate', alvo: { x: 2, y: 3 } })).toEqual({ t: 'usarUltimate', alvo: { x: 2, y: 3 } });
    expect(lerComando({ t: 'usarUltimate', alvo: 5 })).toBeNull();
  });
});
