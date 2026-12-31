import { describe, expect, it } from 'vitest';
import { registrarParticipacao } from '../../src/combat/participacao';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import { posicionar } from '../../src/entities/entidade';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { formaDeChefe } from '../../src/entities/criaturas/generais';
import { alertarNinhos, processarIa } from '../../src/entities/ia';
import { acenderFoco, apagarFoco, idDoChefeDoFoco } from '../../src/mundo/focos';
import { Hibernacao } from '../../src/mundo/hibernacao';
import { conferirNoite, conferirSonoDoCovil, ID_CHEFE_NOTURNO } from '../../src/mundo/noite';
import { reinoDoConteudo } from '../../src/mundo/reino';
import { processarMortes } from '../../src/progression/morte';
import { chefeVisivel } from '../../src/ui/anuncio-chefe';
import { marcosDaFase } from '../../src/ui/marcos-do-mapa';
import { marcadorDaEntidade } from '../../src/ui/minimapa';
import { CONTEUDO, contexto, faseDeTexto } from '../apoio/fases';

const ninho = { nome: 'Teia das tecelãs', preset: 'aranha', x: 40, y: 40, raio: BALANCE_PADRAO.engaste.ninho.raio };
const ctx = contexto({ ...faseDeTexto(Array.from({ length: 90 }, () => '.'.repeat(180))), exterior: true, ninhos: [ninho] }, BALANCE_PADRAO, 'mundo');
const reino = reinoDoConteudo(CONTEUDO);
function obter<T>(v: T | undefined): T {
  if (v === undefined) throw new Error('Dados ausentes');
  return v;
}
function criatura(preset: string, id: string, x: number) {
  return criarInimigo(obter(CONTEUDO.presets.get(preset)), id, x, 40, ctx.balance, { nivel: 9 });
}
function cenario() {
  const estado = criarEstado({ semente: 3, faseId: ctx.fase.id });
  const eu = criarJogador(obter(CONTEUDO.classes.get('guerreiro')), 'p1', 40, 40, ctx.balance);
  estado.entidades.push(eu);
  const eventos: EventoSimulacao[] = [];
  return { estado, eu, eventos };
}

describe('ninhos de criaturas', () => {
  it('de dia a sentinela do ninho continua de guarda enquanto o vampiro do ermo dorme', () => {
    const { estado } = cenario();
    const guarda = criatura('vampiro', 'g', 45), fora = criatura('vampiro', 'f', 65);
    estado.entidades.push(guarda, fora);
    const local = { ...ctx, fase: { ...ctx.fase, ninhos: [{ ...ninho, preset: 'vampiro' }] } };
    conferirSonoDoCovil(estado, local, 5 * 60_000, new Set(ctx.balance.mundo.noite.noturnos));
    expect(guarda.efeitos.some(f => f.tipo === 'adormecido')).toBe(false);
    expect(fora.efeitos.some(f => f.tipo === 'adormecido')).toBe(true);
  });

  it('a aproximação no ninho provoca perseguição e ataque além da detecção comum', () => {
    const { estado, eu, eventos } = cenario();
    const guarda = criatura('aranha', 'g', 46);
    estado.entidades.push(guarda);
    for (let i = 0; i < 150; i++) simular(estado, ctx, [], eventos, DT_MS);
    expect(eventos).toContainEqual(expect.objectContaining({ t: 'iaPerseguindo', id: guarda.id, alvoId: eu.id }));
    expect(eventos.some(ev => ev.t === 'acaoIniciada' && ev.atorId === guarda.id)).toBe(true);
    expect(marcosDaFase(ctx.fase)).toContainEqual(expect.objectContaining({ tipo: 'ninho', rotulo: 'Ninho · Teia das tecelãs' }));
  });

  it('até o golpe fatal alerta o ninho, sem envolver outra espécie, a horda de fora ou falsear dano', () => {
    const { estado, eu, eventos } = cenario();
    posicionar(eu, 29, 40);
    const vitima = criatura('aranha', 'a', 34), guarda = criatura('aranha', 'b', 46);
    const fora = criatura('aranha', 'c', 49), outro = criatura('lobo', 'd', 44);
    estado.entidades.push(vitima, guarda, fora, outro);
    vitima.hp = 0;
    eventos.push({ t: 'efeitoResultado', tick: estado.tick, alvoId: vitima.id, origemId: eu.id, tipo: 'dano_periodico', dano: 10, cura: 0, mana: 0 });
    alertarNinhos(estado, ctx, eventos, 0);
    expect(guarda.ia).toMatchObject({ modo: 'perseguindo', alvoId: eu.id });
    expect(guarda.participacao).toEqual([]);
    expect(fora.ia?.alvoId).toBeFalsy();
    expect(outro.ia?.alvoId).toBeFalsy();
  });

  it('não perde o primeiro golpe recebido antes da ativação', () => {
    const { estado, eu, eventos } = cenario();
    const guarda = criatura('aranha', 'a', 45);
    estado.entidades.push(guarda);
    registrarParticipacao(guarda, eu.id, estado.tick++, ctx);
    processarIa(estado, ctx, eventos);
    expect(guarda.ia).toMatchObject({ modo: 'perseguindo', alvoId: eu.id });
  });
});

describe('chefes no mapa e nos eventos', () => {
  it('todas as espécies têm marcas de classe, uma progressão fixa e uma forma de general', () => {
    const encontros = new Set([...reino.regioes.flatMap(r => r.bosses?.presets ?? []), ...[...reino.masmorras, ...reino.covis].map(d => d.boss)]);
    const marcas = new Set<string>();
    for (const p of CONTEUDO.presets.values()) {
      if (!p.dimensao) continue;
      const chefe = formaDeChefe(p);
      expect(chefe.arquetipo, p.id).toBe('boss');
      expect(chefe.habilidades.length, p.id).toBeGreaterThanOrEqual(1);
      expect(chefe.habilidades.length, p.id).toBeLessThanOrEqual(3);
      for (const id of chefe.habilidades) expect(obter(CONTEUDO.definicoes.get(id)).nucleo, id).toBeUndefined();
      if (p.arquetipo === 'boss') expect(encontros.has(p.id), p.id).toBe(true);
      else {
        expect(p.habilidades, p.id).toHaveLength(1);
        marcas.add(obter(p.habilidades[0]));
        expect(chefe.nome).not.toBe(p.nome);
        expect(chefe.hpBase).toBeGreaterThan(p.hpBase);
        expect(chefe.habilidades).toHaveLength(2);
      }
      for (const forma of [p, chefe]) {
        for (const h of forma.habilidadesPorNivel) {
          expect(obter(CONTEUDO.definicoes.get(h.id)).nucleo, h.id).toBeDefined();
          const antes = criarInimigo(forma, 'a', 1, 1, ctx.balance, { nivel: h.aPartirDoNivel - 1 });
          const depois = criarInimigo(forma, 'b', 2, 2, ctx.balance, { nivel: h.aPartirDoNivel });
          expect(antes.habilidades).not.toContain(h.id);
          expect(depois.habilidades).toEqual([...antes.habilidades, h.id]);
        }
      }
    }
    expect(marcas.has('selo_do_ocaso')).toBe(true);
    expect(marcas.size).toBe(37);
  });

  it('a Gosma Colossal invoca duas crias e cospe gosma durante a perseguição', () => {
    const { estado, eu, eventos } = cenario();
    const p = formaDeChefe(obter(CONTEUDO.presets.get('slime')));
    const chefe = criarInimigo(p, 'general', 44, 40, ctx.balance, { nivel: 5 });
    eu.hp = eu.hpMax = 10000;
    estado.entidades.push(chefe);
    for (let i = 0; i < Math.ceil(13_000 / DT_MS); i++) simular(estado, ctx, [], eventos, DT_MS);
    expect(eventos).toContainEqual(expect.objectContaining({ t: 'projetilLancado', donoId: chefe.id, habilidadeId: 'cuspe_de_gosma' }));
    const crias = estado.entidades.filter(e => e.invocacao?.donoId === chefe.id);
    expect(crias).toHaveLength(2);
    for (const e of crias) {
      expect(e.preset).toBe('slime');
      expect(e.hpMax).toBeLessThan(chefe.hpMax);
      expect(e.arquetipo).not.toBe('boss');
      expect(e.habilidades).not.toContain('ninhada_viscosa');
      expect(e.criatura?.dividiu).toBe(true);
    }
  });

  it('só a morte do general soma vitória contra a espécie, mesmo após a remoção da sala', () => {
    const { estado, eu, eventos } = cenario();
    const base = obter(CONTEUDO.presets.get('slime'));
    for (const forma of [base, formaDeChefe(base), base]) {
      const e = criarInimigo(forma, String(estado.tick), 43, 40, ctx.balance);
      estado.entidades.push(e);
      registrarParticipacao(e, eu.id, estado.tick, ctx);
      e.hp = 0;
      simular(estado, ctx, [], eventos, DT_MS);
      expect(estado.entidades).not.toContain(e);
    }
    expect(eu.bolsa?.diario).toContain('criatura:slime:caiu');
    expect(eu.bolsa?.vitorias?.slime).toBe(1);
  });

  it('a faixa e a coroa ignoram visão remota da party, invisibilidade, escuridão e morte', () => {
    const { estado, eu } = cenario();
    const chefe = criatura('necromante_ancestral', 'b', 100);
    estado.entidades.push(chefe);
    const marca = () => marcadorDaEntidade(ctx, eu.id, chefe, eu, estado);
    expect(chefeVisivel(ctx, estado, eu, chefe, 0)).toBe(false);
    expect(marca()).toBeNull();
    posicionar(chefe, 53, 40);
    expect(chefeVisivel(ctx, estado, eu, chefe, 1)).toBe(false);
    expect(chefeVisivel(ctx, estado, eu, chefe, 0)).toBe(true);
    posicionar(chefe, 42, 40);
    expect(marca()?.chefe).toBe(true);
    chefe.invisivelAteTick = 10;
    expect(marca()).toBeNull();
    chefe.invisivelAteTick = 0;
    chefe.hp = 0;
    expect(marca()).toBeNull();
    expect(chefeVisivel(ctx, estado, eu, chefe)).toBe(false);
  });

  it('dois focos com o mesmo nome são independentes, expiram longe do jogador e não têm respawn comum', () => {
    const { estado, eventos } = cenario();
    const r = obter(reino.regioes.find(x => x.id === 'ruinas_do_norte'));
    const foco = { ...obter(r.focos?.[0]), perto: 'livre' as const, boss: { preset: 'necromante_ancestral', chancePct: 100 } };
    const acender = (id: string, x: number) => {
      acenderFoco(estado, ctx, { ...r, id }, foco, { inicio: 0, fim: 60_000 }, 0,
        p => p.x >= x && p.x < x + 90, { x, y: 0, largura: 90, altura: 90, dx: 0, dy: 0 });
    };
    acender('oeste', 0);
    acender('leste', 90);
    acender('leste', 90);
    const chefes = () => estado.entidades.filter(e => e.arquetipo === 'boss');
    expect(chefes()).toHaveLength(2);
    new Hibernacao(ctx.balance.mundo.hibernacao).conferir(estado, true);
    expect(chefes()).toHaveLength(2);
    apagarFoco(estado, 'leste', foco);
    expect(chefes().map(e => e.id)).toEqual([idDoChefeDoFoco('oeste', foco)]);
    obter(chefes()[0]).hp = 0;
    processarMortes(estado, ctx, eventos);
    expect(estado.respawns).toEqual([]);
    acender('oeste', 0);
    expect(chefes()).toHaveLength(0);
  });

  it('cada zona pode ter um chefe noturno de verdade, no alcance local, mesmo em nível baixo', () => {
    const { estado, eu } = cenario();
    const r = obter(reino.regioes.find(x => x.id === 'campos_do_oeste'));
    const noite = { ...ctx.balance.mundo.noite, chefeChancePorMinPct: 6000 };
    const local = { ...ctx, balance: { ...ctx.balance, mundo: { ...ctx.balance.mundo, noite } } };
    for (const x of [40, 130]) {
      posicionar(eu, x, 40);
      const regiao = { ...r, id: String(x), vila: null };
      const zona = { naZona: (p: { x: number }) => Math.abs(p.x - x) < 40 };
      for (let i = 0; i < 2; i++) conferirNoite(estado, local, regiao, 1, zona);
      const chefe = obter(estado.entidades.find(e => e.id === `${ID_CHEFE_NOTURNO}@${regiao.id}`));
      expect(chefe.arquetipo).toBe('boss');
      expect(chefeVisivel(local, estado, eu, chefe, 0)).toBe(true);
    }
    expect(estado.entidades.filter(e => e.arquetipo === 'boss')).toHaveLength(2);
  });
});
