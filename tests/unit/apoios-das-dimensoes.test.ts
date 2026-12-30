import { describe, expect, it } from 'vitest';
import { resistenciaPct } from '../../src/combat/elementos';
import { aplicarEfeito } from '../../src/combat/efeitos';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { clonarEstado } from '../../src/core/estado';
import { ticksDe } from '../../src/core/tempo';
import { observarDano, ritmoDeApoio } from '../../src/entities/criaturas/ameacas';
import { criaturasDaDimensao } from '../../src/entities/criaturas/dimensoes';
import { aoCair } from '../../src/entities/criaturas/morte';
import { comecarPerseguicao, criarEstadoIa } from '../../src/entities/ia';
import { concluirApoio, elementoMaisPerigoso, prioridadeDeCura, tentarApoio } from '../../src/entities/ia-apoio';
import { FUNCOES_DE_APOIO, type FuncaoDeApoio } from '../../src/entities/presets';
import { notasTaticas } from '../../src/ui/taticas-monstruario';
import { formarApoio } from '../../src/world/formacao-de-apoio';
import { gerarExterior } from '../../src/world/gerador-exterior';
import { reinoDoConteudo } from '../../src/mundo/reino';
import { contextoDoCenario, inimigo, jogadorTipico, mundo } from '../../tools/balanceamento/cenarios';

const ctx = contextoDoCenario('mundo');
const ids = { encantador: 'prisma_polar', curandeiro: 'fiandeira_de_neve', agoureiro: 'ferrugem_branca' };

function cena(papel: FuncaoDeApoio, nivel = 50) {
  const j = jogadorTipico(ctx, 'mago', 30, 'j', 4, 9);
  const e = inimigo(ctx, ids[papel], nivel, 'apoio', 9, 9);
  const a = inimigo(ctx, 'orc', nivel, 'aliado', 7, 9);
  const m = mundo(ctx, 3, [j, e, a]);
  const { estado, eventos } = m;
  const ia = e.ia = criarEstadoIa(estado, e, ctx.balance.ia);
  a.ia = criarEstadoIa(estado, a, ctx.balance.ia);
  comecarPerseguicao(estado, ctx, e, ia, j.id, eventos);
  const iniciar = () => {
    tentarApoio(estado, ctx, e, ia, papel, j, eventos);
    return e.criatura?.canal;
  };
  const finalizar = () => {
    const canal = e.criatura?.canal;
    if (!canal) throw Error('Sem preparo');
    estado.tick = canal.fim;
    concluirApoio(estado, ctx, e, canal, eventos);
  };
  return { j, e, a, estado, eventos, iniciar, finalizar, m };
}

describe('Apoios das dimensões', () => {
  it('tem três funções, modelos e nomes próprios em cada uma das nove dimensões', () => {
    const nomes = new Set<string>(), modelos = new Set<string>();
    for (const dim of ctx.conteudo.dimensoes.keys()) {
      const { apoios, comuns } = criaturasDaDimensao(ctx.conteudo.presets, dim);
      expect(comuns).toHaveLength(4);
      expect(apoios.map(p => p.apoio)).toEqual(FUNCOES_DE_APOIO);
      for (const p of apoios) {
        expect(FUNCOES_DE_APOIO).not.toContain(p.nome.toLowerCase());
        expect(notasTaticas(p, 1, false).sinais.join()).toContain('preparo');
        expect(notasTaticas(p, 1, false).respostas).toEqual([]);
        expect(notasTaticas(p, 1, true).respostas.join()).toContain('Silencie');
        nomes.add(p.nome);
        modelos.add(p.modelo);
      }
    }
    expect(nomes.size).toBe(27);
    expect(modelos.size).toBe(27);
  });

  it('forma apoios no exterior do Reino Central e mantém os materiais regionais', () => {
    const reino = reinoDoConteudo(ctx.conteudo);
    const regiao = [...reino.regioes].sort((a, b) => b.nivel[0] - a.nivel[0])[0];
    if (!regiao) throw Error('Região ausente');
    const { fase } = gerarExterior(reino, regiao);
    const papeis = new Set((fase.inimigos ?? []).map(i => ctx.conteudo.presets.get(i.preset)?.apoio));
    for (const papel of FUNCOES_DE_APOIO) expect(papeis.has(papel)).toBe(true);
    for (const p of ctx.conteudo.presets.values()) if (p.apoio) {
      expect(reino.materiais[p.id]).toContainEqual({ itemId: 'pergaminho_retorno', chancePct: 6 });
      expect(reino.materiais[p.id]).toHaveLength(2);
    }
  }, 60_000);

  it('escalona o preparo, a reação e o reposicionamento, sempre com aviso', () => {
    const baixo = ritmoDeApoio(1), alto = ritmoDeApoio(100);
    for (const k of ['preparo', 'pensar', 'recarga', 'manobra'] as const) expect(alto[k]).toBeLessThan(baixo[k]);
    expect(alto.preparo).toBeGreaterThanOrEqual(750);
  });

  it('forma grupos reproduzíveis sem duplicar função, inflar população ou mudar dimensão', () => {
    const montar = (nivel: number, s: number, n = 7) => {
      const grupo = Array.from({ length: n }, (_, x) => ({ preset: 'orc', nivel, x, y: 2 }));
      formarApoio(grupo, s);
      return grupo.map(a => ctx.conteudo.presets.get(a.preset));
    };
    const medias = [1, 30, 60, 100].map(nivel => {
      let total = 0;
      for (let s = 0; s < 200; s++) {
        const grupo = montar(nivel, s);
        const papeis = grupo.flatMap(p => p?.apoio ? [p.apoio] : []);
        expect(grupo).toHaveLength(7);
        expect(grupo.every(p => p?.dimensao === 'hiemalia')).toBe(true);
        expect(new Set(papeis).size).toBe(papeis.length);
        expect(papeis.length).toBeLessThanOrEqual(nivel < 36 ? 1 : nivel < 66 ? 2 : 3);
        total += papeis.length;
      }
      return total / 200;
    });
    expect(medias[0]).toBeGreaterThan(0);
    expect(medias).toEqual([...medias].sort((a, b) => a - b));
    expect(medias[3]).toBeGreaterThan(2);
    expect(montar(100, 4)).toEqual(montar(100, 4));
    expect(montar(100, 4, 2).some(p => p?.apoio)).toBe(false);
  });

  it('aprende desde o primeiro nível e troca de elemento conforme o dano efetivo recente', () => {
    const { a, j, e, iniciar, finalizar, estado, eventos } = cena('encantador', 1);
    const base = resistenciaPct(ctx, a, 'fogo', 0);
    observarDano(a, j, 0, 4, 'fogo');
    observarDano(a, j, 0, 0, 'raio');
    expect(iniciar()?.elemento).toBe('fogo');
    expect(resistenciaPct(ctx, a, 'fogo', 0)).toBe(base);
    const copia = clonarEstado(estado);
    finalizar();
    expect(copia.entidades[1]?.criatura?.canal).toBeTruthy();
    expect(resistenciaPct(ctx, a, 'fogo', estado.tick)).toBe(base + 18);
    expect(resistenciaPct(ctx, a, 'raio', estado.tick)).toBe(resistenciaPct(ctx, a, 'raio', 0));
    expect(e.criatura?.encanto).toBeUndefined();
    observarDano(a, j, estado.tick, 12, 'raio');
    expect(elementoMaisPerigoso([a], estado.tick)).toBe('raio');
    expect(elementoMaisPerigoso([a], estado.tick + ticksDe(6000))).toBeNull();
    e.hp = 0;
    aoCair(estado, ctx, e, eventos);
    expect(resistenciaPct(ctx, a, 'fogo', estado.tick)).toBe(base);
  });

  it('não inventa proteção elemental contra dano físico nem protege o jogador', () => {
    const { a, j, iniciar } = cena('encantador');
    observarDano(a, j, 0, 70, null);
    expect(iniciar()).toBeFalsy();
    expect(j.criatura?.encanto).toBeUndefined();
  });

  it('cura apenas um aliado ferido, sem ultrapassar a vida máxima ou apagar o risco', () => {
    const { a, e, j, iniciar, finalizar, estado } = cena('curandeiro', 1);
    a.hp = Math.floor(a.hpMax / 2);
    e.hp = 1;
    j.hp = 1;
    const antes = a.hp;
    expect(iniciar()?.alvo).toBe(a.id);
    finalizar();
    expect(a.hp).toBe(antes + Math.round(a.hpMax * 0.16));
    expect([e.hp, j.hp]).toEqual([1, 1]);
    expect(prioridadeDeCura(a, estado.tick, 1)).toBe(0);
    expect(prioridadeDeCura(a, estado.tick + ticksDe(3700), 1)).toBeGreaterThan(0);
  });

  it('o curandeiro experiente prioriza um aliado que está decidindo a luta', () => {
    for (const nivel of [1, 100]) {
      const { a, j, iniciar, estado } = cena('curandeiro', nivel);
      const b = inimigo(ctx, 'orc', nivel, 'outro', 8, 8);
      b.ia = criarEstadoIa(estado, b, ctx.balance.ia);
      estado.entidades.push(b);
      a.hp = Math.floor(a.hpMax * 0.55);
      b.hp = Math.floor(b.hpMax * 0.72);
      observarDano(j, b, 0, j.hpMax / 4, null);
      expect(iniciar()?.alvo).toBe(nivel === 1 ? a.id : b.id);
    }
  });

  it('o agoureiro reage à pressão com definhamento e à imobilidade com exposição', () => {
    for (const perigo of [false, true]) {
      const { a, j, iniciar, finalizar } = cena('agoureiro');
      if (perigo) observarDano(a, j, 0, a.hpMax / 5, 'terra');
      const tipo = perigo ? 'definhando' : 'exposto';
      expect(iniciar()?.praga).toBe(tipo);
      expect(j.efeitos.some(f => f.tipo === tipo)).toBe(false);
      finalizar();
      expect(j.efeitos.some(f => f.tipo === tipo)).toBe(true);
    }
  });

  it('interrompe o preparo se houver silêncio, deslocamento, morte, fuga ou troca de geração', () => {
    for (const motivo of ['silencio', 'empurrao', 'morte', 'fuga', 'geracao']) {
      const { e, j, iniciar, finalizar, estado, eventos } = cena('agoureiro');
      iniciar();
      if (motivo === 'silencio') aplicarEfeito(estado, ctx, e, construirEfeito('silenciar', { duracaoMs: 3000 }), { id: j.id, x: j.x, y: j.y }, null, eventos);
      if (motivo === 'empurrao') e.x++;
      if (motivo === 'morte') e.hp = 0;
      if (motivo === 'fuga') j.x = 1;
      if (motivo === 'geracao') j.geracao++;
      finalizar();
      expect(e.criatura?.canal).toBeNull();
      expect(j.efeitos.some(f => f.origemId === e.id)).toBe(false);
    }
  });

  it('usa o canal no laço da IA, mesmo abaixo do nível 20', () => {
    const { a, m, j, e } = cena('curandeiro', 10);
    j.autoAtaque = false;
    a.hp = Math.floor(a.hpMax / 2);
    m.rodar(ticksDe(1800));
    expect(m.eventos.some(ev => ev.t === 'efeitoResultado' && ev.origemId === e.id && ev.alvoId === a.id && ev.cura > 0)).toBe(true);
  });
});
