// O robô com estilo (23/12/2026, D-237): cada classe joga do jeito dela, usa os três movimentos e a ultimate.
import { trocarPostura } from '../../src/combat/guerreiro/estado';
import { describe, expect, it } from 'vitest';
import { BotDeEstilo, CLASSES_COM_ESTILO } from '../../src/bench/bot-estilo';
import { Visao } from '../../src/bench/estilos/visao';
import type { Comando } from '../../src/core/comandos';
import type { Entidade } from '../../src/entities/entidade';
import { movimentosDosBotoes } from '../../src/combat/movimento-classe';
import { comunsDaBarra } from '../../tools/balanceamento/barras';
import { contextoDoCenario, inimigo, jogadorTipico, mundo } from '../../tools/balanceamento/cenarios';
import { medirHordas } from '../../tools/balanceamento/hordas';

const NIVEL = 30;

/** Uma classe diante de inimigos parados nas posições dadas (o jogador fica em 10, 9). */
function cena(classe: string, inimigos: readonly [number, number][], ajustar: (j: Entidade) => void = () => undefined) {
  const ctx = contextoDoCenario('mundo');
  const j = jogadorTipico(ctx, classe, NIVEL, 'j1', 10, 9);
  const horda = inimigos.map(([x, y], i) => {
    const e = inimigo(ctx, 'goblin', NIVEL, `h${i}`, x, y);
    // Já vem atrás do jogador, como no meio da luta.
    e.ia = {
      modo: 'perseguindo', modoDesdeTick: 0, alvoId: j.id, hesitacaoAteTick: 0, detectados: [j.id], foraDaZonaTicks: 0,
      proximaAvaliacaoTick: 0, proximoPassoTick: 0,
    } as Entidade['ia'];
    return e;
  });
  ajustar(j);
  const m = mundo(ctx, 7, [j, ...horda]);
  const bot = new BotDeEstilo(j.id);
  return { ctx, j, m, bot, agir: () => bot.agir(m.estado, ctx) };
}

const botaoDe = (c: ReturnType<typeof cena>, id: string) => movimentosDosBotoes(c.ctx, c.j).findIndex((m) => m.id === id);
const movimento = (cmds: readonly Comando[]) => cmds.find((c) => c.t === 'movimentoClasse');
const skills = (cmds: readonly Comando[]) => cmds.flatMap((c) => (c.t === 'usarHabilidade' ? [c.id] : []));
/** Põe todas as skills da barra em recarga. */
const semSkills = (c: ReturnType<typeof cena>) => {
  for (const id of c.j.habilidades) c.m.estado.recargas[`${c.j.id}_${id}`] = c.m.estado.tick + 600;
};
/** O passo afasta do ponto? */
const afasta = (cmds: readonly Comando[], j: Entidade, de: { x: number; y: number }) => {
  const p = cmds.find((c) => c.t === 'mover');
  return p?.t === 'mover' && (p.dx ?? 0) * (j.x - de.x) + (p.dy ?? 0) * (j.y - de.y) > 0;
};

describe('o estilo de cada classe', () => {
  it('Guerreiro: salta para o meio do bolo', () => {
    const bolo: [number, number][] = [[14, 9], [15, 10], [15, 8]];
    // D-254: o efeito da postura tem fim, então ele a acende primeiro e só depois salta.
    expect(movimento(cena('guerreiro', bolo).agir())).toMatchObject({ botao: 0, postura: 0 });
    const c = cena('guerreiro', bolo);
    trocarPostura(c.ctx, c.j, 0, c.m.estado.tick);
    expect(movimento(c.agir())).toMatchObject({ botao: botaoDe(c, 'salto_de_guerra') });
  });

  it('Mago: finca o totem e avança com as skills prontas; sem elas, recua', () => {
    const c = cena('mago', [[15, 9], [16, 10]]);
    expect(movimento(c.agir())).toMatchObject({ botao: botaoDe(c, 'ancora_runica') });
    const r = cena('mago', [[13, 9], [13, 10]]);
    semSkills(r);
    const cmds = r.agir();
    expect(skills(cmds)).toEqual([]);
    expect(afasta(cmds, r.j, { x: 13, y: 9 })).toBe(true);
  });

  it('Arqueiro: salta para trás de quem encosta e se afasta entre os tiros', () => {
    const c = cena('arqueiro', [[11, 9]]);
    expect(movimento(c.agir())).toMatchObject({ botao: botaoDe(c, 'salto_atras') });
    const d = cena('arqueiro', [[13, 9]]);
    expect(afasta(d.agir(), d.j, { x: 13, y: 9 })).toBe(true);
  });

  it('Arqueiro: recua em curva, sem largar a horda para trás', () => {
    const c = cena('arqueiro', [[13, 9], [22, 5], [22, 6], [22, 7]]);
    const v = new Visao(c.m.estado, c.ctx, c.j);
    const centro = v.centro(v.hostis) ?? { x: 0, y: 0 };
    const depois = (r: { dx: number; dy: number }) => Math.hypot(c.j.px + r.dx - centro.x, c.j.py + r.dy - centro.y);
    const antes = Math.hypot(c.j.px - centro.x, c.j.py - centro.y);
    expect(depois(v.fuga())).toBeGreaterThan(antes + 0.5);
    expect(depois(v.recuo(8))).toBeLessThan(depois(v.fuga()) - 0.3);
  });

  it('Necromante: guarda a mana da Seta de almas em vez de gastá-la numa skill que pega um só', () => {
    const seta = 'dardo_funesto';
    const com = (sobra: number) => {
      const c = cena('necromante', [[13, 9]]);
      const v = new Visao(c.m.estado, c.ctx, c.j);
      const outras = c.j.habilidades.filter((id) => id !== seta && v.temOfensiva(id)).map((id) => v.custo(id));
      c.j.mana = v.custo(seta) + Math.min(...outras) + sobra;
      c.m.estado.recargas[`${c.j.id}_${seta}`] = 600;
      return skills(c.agir());
    };
    expect(com(-1)).toEqual([]);
    expect(com(0)).not.toEqual([]);
  });

  it('Alquimista: com as fórmulas em recarga, guarda Vestir Filo para quando fica cercado', () => {
    const longe = cena('alquimista', [[14, 9], [15, 9]]);
    const perto = cena('alquimista', [[11, 9], [9, 9]]);
    semSkills(longe);
    semSkills(perto);
    expect(movimento(longe.agir())?.botao).not.toBe(botaoDe(longe, 'vestir_filo'));
    expect(movimento(perto.agir())).toMatchObject({ botao: botaoDe(perto, 'vestir_filo') });
  });

  it('Alquimista: circunda a horda com os movimentos e bebe quando ferido', () => {
    const c = cena('alquimista', [[14, 9], [15, 9]], (j) => { j.hp = Math.round(j.hpMax * 0.4); });
    // Aqui a luta roda: cada monstro cria a própria perseguição.
    for (const e of c.m.estado.entidades) e.ia = null;
    const vistos: Comando[] = [];
    c.m.bots.push(c.bot);
    const agir = c.bot.agir.bind(c.bot);
    c.bot.agir = (estado, ctx) => {
      const cmds = agir(estado, ctx);
      vistos.push(...cmds);
      return cmds;
    };
    c.m.rodar(240);
    expect(c.j.retorta?.curas?.length ?? 0).toBeGreaterThan(0);
    expect(c.m.eventos.some((e) => e.t === 'movimentoClasse' && e.id === 'j1' && e.fase === 'inicio')).toBe(true);
    // Dá a volta: anda de lado, não em linha reta para longe.
    const lados = vistos.flatMap((x) => (x.t === 'mover' && x.dy !== undefined ? [Math.abs(x.dy)] : []));
    expect(Math.max(...lados)).toBeGreaterThan(600);
  });

  it('o Druida encadeia o X com a transformação e guarda o Shift para a perseguição', () => {
    const c = cena('aventureiro', [[11, 9], [12, 9]]);
    const inicio = c.agir();
    expect(movimento(inicio)?.botao).toBe(botaoDe(c, 'esquiva'));
    expect(skills(inicio)).toEqual([]);
    c.j.movimentoClasse = { ativo: 'esquiva', cargas: {}, marcasTravessia: [{ alvoId: 'h0', ateTick: 100 }] };
    expect(skills(c.agir())[0]).toMatch(/^forma_/);
    const r = cena('aventureiro', [[11, 9], [12, 9]]);
    semSkills(r);
    const fuga = r.agir();
    expect(movimento(fuga)?.botao).toBe(botaoDe(r, 'disparada'));
    expect(skills(fuga)).toEqual([]);
    r.j.movimentoClasse = { ativo: 'disparada', cargas: {}, modo: { id: 'disparada', tipo: 'marcha', desdeTick: 0, astral: 'lobo' } };
    r.m.estado.tick += 4;
    r.m.estado.recargas = {};
    expect(skills(r.agir())).toEqual([]);
  });

  it('Druida: guarda a ultimate para quando a cura dela serve', () => {
    const com = (vida: number) => cena('aventureiro', [[11, 9]], (j) => { j.cargaUltimate = 100; j.hp = Math.round(j.hpMax * vida); }).agir();
    expect(com(1).some((c) => c.t === 'usarUltimate')).toBe(false);
    expect(com(0.5).some((c) => c.t === 'usarUltimate')).toBe(true);
  });
});

describe('Artífice', () => {
  it('veste uma peça assim que a luta começa e escorrega para longe quando cercado', () => {
    const c = cena('tecnoartifice', [[13, 9], [14, 10]]);
    expect(skills(c.agir())[0]).toMatch(/^construto_/);
    const cercado = cena('tecnoartifice', [[11, 9], [11, 10]]);
    expect(movimento(cercado.agir())).toMatchObject({ botao: botaoDe(cercado, 'deslize_de_engate') });
  });
});

describe('barra cheia', () => {
  it('toda classe com estilo tem a dela, com seis skills aprendidas', () => {
    for (const classe of CLASSES_COM_ESTILO) {
      const j = jogadorTipico(contextoDoCenario('mundo'), classe, NIVEL, 'j1', 10, 9, comunsDaBarra(classe));
      expect(j.habilidades.length).toBeGreaterThanOrEqual(6);
      expect(j.bolsa?.conhecidas.every((s) => s.rank > 0)).toBe(true);
    }
  });
});

describe('classe sem estilo', () => {
  it('o robô recusa, em vez de jogar com o estilo de outra', () => {
    const c = cena('mago', [[13, 9]], (j) => { if (j.bolsa) j.bolsa.classeId = 'classe_nova'; });
    expect(() => c.agir()).toThrow(/classe_nova/);
  });
});


describe('contra hordas, toda classe usa os movimentos dela e a ultimate', () => {
  for (const classe of CLASSES_COM_ESTILO) {
    // Remanejar exige uma peça isolada. As oito sementes do Artífice cobrem 24 hordas.
    // Nas primeiras três hordas o Alquimista mantém distância. A segunda semente também exige Vestir Filo.
    // Com a percepção ampliada, a segunda semente exige Forma de Névoa do Necromante.
    const sementes = classe === 'tecnoartifice' ? 8 : classe === 'alquimista' || classe === 'necromante' ? 2 : 1;
    it(classe, { timeout: sementes > 1 ? 240_000 : 60_000 }, () => {
      const m = medirHordas({ classe, nivel: NIVEL, tamanho: 7, sementes, seguidas: 3, robo: 'estilo' });
      expect(Object.keys(m.movimentos)).toHaveLength(3);
      expect(m.ultimates).toBeGreaterThan(0);
      expect(m.abatesPorMin).toBeGreaterThan(5);
      // O campo tem espaço para recuar: ninguém luta encurralado na parede.
      expect(m.naParedePct).toBeLessThan(5);
    });
  }
});
