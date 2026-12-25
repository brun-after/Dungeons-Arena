// 25/12/2026 (D-246): o bônus de dano do nível é uma reta por classe até o 100, com a razão mudando em certos níveis.
// Os mortos do Necromante crescem pela mesma reta, e a vida das criaturas acompanha sem frear depois do 30.
import { describe, expect, it } from 'vitest';
import { fonteDaHabilidade } from '../../src/combat/acao';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { prepararPoderDoMorto } from '../../src/combat/magias-horda';
import { bonusDaReta, poderBase } from '../../src/combat/poder-base';
import { atributosDoInimigo, criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { lerClasses } from '../../src/entities/presets';
import CLASSES from '../../src/data/classes.json';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
function obter<T>(v: T | null | undefined): T {
  if (v === null || v === undefined) throw Error('ausente');
  return v;
}
const classes = [...CONTEUDO.classes.values()];
const bonus = (classe: string, nivel: number) => poderBase(nivel, ctx, classe).bonus;

describe('a reta do bônus por classe', () => {
  it('dá o ponto de partida de cada classe nos níveis de referência', () => {
    const tabela = Object.fromEntries(classes.map((c) => [c.id, [1, 10, 30, 50, 100].map((n) => bonus(c.id, n))]));
    expect(tabela).toEqual({
      guerreiro: [14, 41, 63, 85, 130],
      mago: [14, 40, 58, 79, 139],
      arqueiro: [14, 46, 76, 102, 157],
      necromante: [14, 44, 84, 124, 224],
      aventureiro: [8, 26, 70, 98, 168],
      alquimista: [13, 40, 62, 84, 139],
      tecnoartifice: [13, 40, 59, 78, 125],
    });
  });

  it('todo nível até o 100 rende exatamente a razão do trecho', () => {
    for (const c of classes) {
      for (let n = 1; n < 100; n++) {
        const razao = obter(c.bonusDoNivel.porNivel.filter(([desde]) => desde <= n).at(-1))[1];
        expect(razao, `${c.id} ${String(n)}`).toBeGreaterThan(0);
        expect(bonusDaReta(c.bonusDoNivel, n + 1) - bonusDaReta(c.bonusDoNivel, n), `${c.id} ${String(n)}`).toBeCloseTo(razao);
        expect(bonus(c.id, n + 1)).toBeGreaterThanOrEqual(bonus(c.id, n));
      }
    }
  });

  it('entra no golpe de quem tem ficha', () => {
    for (const c of classes) {
      const j = criarJogador(c, 'j', 2, 5, ctx.balance);
      j.nivel = 60;
      const h = obter(resolverHabilidade(ctx, j.ataqueBasico));
      expect(fonteDaHabilidade(j, ctx, 0, h).bonusAtributo, c.id).toBe(bonus(c.id, 60));
    }
  });

  it('recusa trecho fora de ordem, sem começar no nível 1 ou com razão negativa', () => {
    const erros = (bonusDoNivel: unknown) => {
      const json = structuredClone(CLASSES) as unknown as { classes: Record<string, unknown>[] };
      obter(json.classes[0]).bonusDoNivel = bonusDoNivel;
      return lerClasses(json).erros.filter((e) => e.includes('bonusDoNivel'));
    };
    expect(erros({ inicio: 10, porNivel: [[1, 2], [30, 0.5]] })).toEqual([]);
    for (const ruim of [undefined, { inicio: 10, porNivel: [] }, { inicio: 10, porNivel: [[5, 2]] }, { inicio: 10, porNivel: [[1, 2], [1, 3]] }, { inicio: 10, porNivel: [[1, -1]] }]) {
      expect(erros(ruim).length, JSON.stringify(ruim)).toBeGreaterThan(0);
    }
  });
});

describe('o que acompanha a reta', () => {
  it('o morto do Necromante ganha a parte dele de cada trecho da reta do dono', () => {
    const dono = criarJogador(obter(CONTEUDO.classes.get('necromante')), 'j', 2, 5, ctx.balance);
    dono.atributos.inteligencia = 10;
    const morto = criarInimigo(obter(CONTEUDO.presets.get('servo_ossuario')), 'm', 3, 5, ctx.balance);
    const r = ctx.balance.necromancia;
    let antes = 0;
    for (const nivel of [1, 10, 30, 50, 100]) {
      dono.nivel = nivel;
      const servos = prepararPoderDoMorto(ctx, morto, dono);
      const ganho = bonusDaReta(obter(CONTEUDO.classes.get('necromante')).bonusDoNivel, nivel) - bonus('necromante', 1);
      expect(morto.atributos.vontade, String(nivel)).toBe(Math.round((r.poderInicial + Math.round((ganho * r.poderDaRetaPct) / 100)) * servos));
      expect(morto.atributos.vontade).toBeGreaterThan(antes);
      antes = morto.atributos.vontade;
    }
  });

  it('a vida da criatura cresce o mesmo tanto por nível do 16 ao 100, e o ataque segue com o rendimento de antes', () => {
    const goblin = obter(CONTEUDO.presets.get('goblin'));
    const vida = (nivel: number) => criarInimigo(goblin, 'g', 1, 1, ctx.balance, { nivel }).hpMax;
    const passo = (vida(100) - vida(16)) / 84;
    for (let n = 16; n < 100; n++) expect(Math.abs(vida(n + 1) - vida(n) - passo), String(n)).toBeLessThanOrEqual(1);
    expect(vida(100)).toBe(3151);
    const { aPartirDe, pct } = ctx.balance.atributos.rendimentoAcima;
    expect(atributosDoInimigo(100, ctx.balance).vontade).toBe(10 + aPartirDe - 1 + ((100 - aPartirDe) * pct) / 100);
  });
});
