import { describe, expect, it } from 'vitest';
import { fonteDaHabilidade } from '../../src/combat/acao';
import { aplicarEfeito, imuneADano, processarEfeitos, sofrerDano } from '../../src/combat/efeitos';
import { aplicarImpacto } from '../../src/combat/golpe';
import { habilidadeDoAtor } from '../../src/combat/perfil';
import { tempoDePreparo } from '../../src/combat/preparo';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { retirarVida } from '../../src/combat/reserva-necromante';
import { ticksDe } from '../../src/core/tempo';
import { processarChefes, protecaoDoChefe } from '../../src/entities/criaturas/chefes';
import { formaDeChefe } from '../../src/entities/criaturas/generais';
import { placasPorNivel, placasRestantes, ritmoReforcos, capacidadeDaPlaca, vidaDaPlaca, totalPlacas } from '../../src/entities/criaturas/placas-vida';
import { criarInimigo } from '../../src/entities/fabrica';
import { comecarPerseguicao, criarEstadoIa } from '../../src/entities/ia';
import { processarMortes } from '../../src/progression/morte';
import { carregarFase } from '../../src/world/fase';
import { notasTaticas } from '../../src/ui/taticas-monstruario';
import { contextoDoCenario, inimigo, jogadorTipico, mundo } from '../../tools/balanceamento/cenarios';

const ctx = contextoDoCenario('mundo');
const chefes = [...ctx.conteudo.presets.values()].map(formaDeChefe).filter(p => p.arquetipo === 'boss');
const obter = <T>(valor: T | undefined) => {
  if (valor === undefined) throw Error('Dado ausente no cenário');
  return valor;
};

function arena(id: string, nivel = 100) {
  const j = jogadorTipico(ctx, 'guerreiro', nivel);
  const p = obter(ctx.conteudo.presets.get(id));
  const e = criarInimigo(formaDeChefe(p), 'chefe', 9, 9, ctx.balance, { nivel });
  const { estado, eventos } = mundo(ctx, 7, [j, e]);
  e.ia = criarEstadoIa(estado, e, ctx.balance.ia);
  comecarPerseguicao(estado, ctx, e, e.ia, j.id, eventos);
  const avancar = (tick = estado.tick) => {
    estado.tick = tick;
    processarChefes(estado, ctx, () => true, eventos);
  };
  const baixar = (a: typeof e) => {
    retirarVida(a, a.hpMax, estado.tick, estado.rng);
    processarMortes(estado, ctx, eventos);
  };
  const objetivos = () => estado.entidades.filter(o => o.criatura?.vinculo && o.hp > 0);
  const reforcos = () => estado.entidades.filter(o => o.criatura?.reforcoDoChefe && o.hp > 0);
  const atacar = (alvo = e) => {
    const hab = obter(habilidadeDoAtor(ctx, j, j.ataqueBasico));
    aplicarImpacto(estado, ctx, alvo, { hab, acaoId: 1, indice: 0,
      fonte: { ...fonteDaHabilidade(j, ctx, estado.tick, hab), d20Minimo: 20, bonusAtributo: 100000 } }, eventos);
  };
  return { j, e, estado, eventos, avancar, baixar, objetivos, reforcos, atacar };
}

describe('Placas de vida', () => {
  it('separa a vida do corpo e acelera cada preparo até a última placa', () => {
    expect([1,25,50,75,100,125].map(n => placasPorNivel(n, true))).toEqual([2,4,6,8,10,10]);
    expect([1,49,50,99,100,125].map(n => placasPorNivel(n, false))).toEqual([1,1,2,2,3,3]);
    const { e, estado, j } = arena('rei_goblin');
    e.hp = e.hpMax = 101;
    const golpe = { ...obter(habilidadeDoAtor(ctx, e, e.ataqueBasico)), conjuracaoMs: 1000 };
    let tempo = Infinity, t = 0, soma = 0;
    const sorteios = new Set<number>();
    for (let i = 10; i > 0; i--) {
      expect(placasRestantes(e)).toBe(i);
      const ms = tempoDePreparo(ctx, e, golpe);
      expect(ms).toBeLessThan(tempo);
      tempo = ms;
      expect(imuneADano(e, t)).toBe(false);
      soma += retirarVida(e, 99999, t, estado.rng);
      if (i === 1) break;
      const fim = obter(e.criatura?.imunePlacaAte);
      expect(fim - t).toBeGreaterThanOrEqual(ticksDe(1000));
      expect(fim - t).toBeLessThanOrEqual(ticksDe(3000));
      sorteios.add(fim - t);
      expect(retirarVida(e, 99999, t, estado.rng)).toBe(0);
      expect(sofrerDano(e, 99999, fim - 1)).toBe(0);
      t = fim;
    }
    expect(sorteios.size).toBeGreaterThan(1);
    expect(tempo).toBeCloseTo(550);
    expect(soma).toBe(200);
    expect(e.hp).toBe(101);
    expect(placasRestantes(e)).toBe(0);
    expect(retirarVida(e, 9999, t)).toBe(101);
    expect(e.hp).toBe(0);
    expect(totalPlacas(j)).toBe(1);
  });

  it('impõe um segundo ao comum e cura só a vida sem regenerar placas', () => {
    const { j, estado, eventos } = arena('rei_goblin');
    const e = inimigo(ctx, 'orc', 100);
    estado.entidades.push(e);
    e.hp = e.hpMax = 101;
    expect(retirarVida(e, 2000, 3)).toBe(20);
    expect(e.criatura?.imunePlacaAte).toBe(63);
    expect(sofrerDano(e, 2000, 62)).toBe(0);
    expect(retirarVida(e, 999, 62, estado.rng, true)).toBe(0);
    expect(retirarVida(e, 10, 63, estado.rng, true)).toBe(10);
    expect(e.hp).toBe(91);
    expect(vidaDaPlaca(e)).toBe(10);
    estado.tick = 63;
    aplicarEfeito(estado, ctx, e, construirEfeito('cura', { valor: 500 }), j, null, eventos);
    expect(e.hp).toBe(101);
    expect(vidaDaPlaca(e)).toBe(10);
    expect(retirarVida(e, 9999, 63)).toBe(10);
    expect(retirarVida(e, 9999, 123)).toBe(20);
    expect(retirarVida(e, 9999, 124)).toBe(101);
    expect(e.hp).toBe(0);
  });

  it('calcula a reserva pelo nível e pode matar antes de quebrar todas as placas', () => {
    for (const nivel of [1, 25, 40, 50, 75, 100]) {
      const { e, estado } = arena('rei_goblin', nivel);
      e.hp = e.hpMax = 10000;
      expect(capacidadeDaPlaca(e)).toBe(nivel * 20);
      const antes = placasRestantes(e);
      expect(retirarVida(e, 10, 0, estado.rng, true)).toBe(10);
      expect(vidaDaPlaca(e)).toBe(nivel * 20 - 10);
      expect(e.hp).toBe(9990);
      expect(placasRestantes(e)).toBe(antes);
      retirarVida(e, 9990, 1, estado.rng, true);
      expect(e.hp).toBe(0);
      expect(e.criatura?.placasQuebradas).toBe(1);
    }
  });

  it.each(chefes.map(p => p.id))('%s chama novas ondas sem multiplicar objetivos ou recompensas', id => {
    const { e, avancar, reforcos, baixar, estado } = arena(id);
    expect(totalPlacas(e)).toBe(10);
    avancar();
    expect(reforcos()).toHaveLength(0);
    avancar(ticksDe(3000));
    expect(reforcos()).toHaveLength(3);
    const ativos = reforcos();
    expect(new Set(ativos.map(a => [a.x, a.y].join(','))).size).toBe(3);
    for (const a of ativos) {
      expect(a.ia?.alvoId).toBe(e.ia?.alvoId);
      expect(a.xpBase).toBe(0);
      expect(totalPlacas(a)).toBe(1);
      expect(e.criatura?.objetos ?? []).not.toContain(a.id);
    }
    avancar(ticksDe(11000));
    expect(reforcos()).toHaveLength(4);
    const vinculos = e.criatura?.vinculosVivos;
    const baixado = obter(ativos[0]);
    baixar(baixado);
    expect(estado.respawns.some(r => r.id === baixado.id)).toBe(false);
    expect(e.criatura?.vinculosVivos).toBe(vinculos);
    avancar(ticksDe(19000));
    expect(reforcos()).toHaveLength(4);
    // O general de osso desmonta em vez de morrer se o golpe final não for sagrado ou em área.
    (e.criatura ??= {}).golpeFinal = { area: true, sagrado: false };
    e.hp = 0;
    processarMortes(estado, ctx, []);
    expect(reforcos()).toHaveLength(0);
  });

  it('aumenta o tamanho e a frequência das ondas sem ignorar silêncio', () => {
    const { e, avancar, reforcos, estado, j, eventos } = arena('rei_goblin', 1);
    expect(ritmoReforcos(1)).toEqual({ primeiraMs: 7500, intervaloMs: 18000, limite: 2, quantidade: 1 });
    avancar();
    estado.tick = ticksDe(7500);
    aplicarEfeito(estado, ctx, e, construirEfeito('silenciar', { duracaoMs: 1000 }), j, null, eventos);
    avancar();
    expect(reforcos()).toHaveLength(0);
    avancar(ticksDe(8500));
    expect(reforcos()).toHaveLength(1);
  });
});

describe('Escudo de arena antes das placas', () => {
  it.each([['dragao_raio', 3], ['monarca_de_geodo', 4], ['necromante_ancestral', 2]] as const)(
    '%s bloqueia o primeiro golpe, os pulsos e o dano direto até o último objetivo', (id, quantidade) => {
      const { e, j, estado, eventos, atacar, avancar, baixar, objetivos, reforcos } = arena(id);
      atacar();
      expect(e.hp).toBe(e.hpMax);
      expect(e.criatura?.imunePlacaAte).toBeUndefined();
      avancar();
      expect(objetivos()).toHaveLength(quantidade);
      for (const tipo of ['sangrando', 'queimando', 'envenenado'] as const) {
        aplicarEfeito(estado, ctx, e, construirEfeito(tipo, { valor: 999999, duracaoMs: 5000 }), j, null, eventos);
      }
      const efeito = obter(e.efeitos.find(f => f.valor === 999999 && f.proximoTick > 0));
      avancar(efeito.proximoTick);
      processarEfeitos(estado, ctx, eventos);
      expect(e.hp).toBe(e.hpMax);
      avancar(ticksDe(3000));
      expect(reforcos().length).toBeGreaterThan(0);
      expect(notasTaticas(obter(ctx.conteudo.presets.get(id)), 100, false).sinais.join(' ')).toContain('Barra violeta');
      for (const a of objetivos()) {
        expect(protecaoDoChefe(estado, ctx, e)).toBe(0);
        expect(sofrerDano(e, 999999, estado.tick)).toBe(0);
        expect(retirarVida(e, 999999, estado.tick, estado.rng, true)).toBe(0);
        expect(e.hp).toBe(e.hpMax);
        baixar(a);
      }
      expect(objetivos()).toHaveLength(0);
      expect(estado.respawns).toHaveLength(0);
      expect(reforcos().length).toBeGreaterThan(0);
      expect(imuneADano(e, estado.tick)).toBe(false);
      atacar();
      // A postura do chefe pode amortecer o primeiro golpe mesmo depois de o escudo cair.
      if (placasRestantes(e) === 10) {
        expect(vidaDaPlaca(e)).toBeLessThan(capacidadeDaPlaca(e));
        retirarVida(e, vidaDaPlaca(e), estado.tick, estado.rng);
      }
      expect(placasRestantes(e)).toBe(9);
      expect(e.hp).toBe(e.hpMax);
      expect(imuneADano(e, estado.tick)).toBe(true);
    });

  it('regenera estruturas livres, repara só parte do dano solo e corta o reparo sob pressão simultânea', () => {
    const { avancar, objetivos, baixar, estado } = arena('dragao_raio');
    avancar();
    const a = obter(objetivos()[0]);
    retirarVida(a, 100, 0);
    avancar(15);
    expect(a.hp).toBe(a.hpMax - 75);
    for (const o of objetivos()) retirarVida(o, 100, estado.tick);
    avancar(30);
    expect(a.hp).toBe(a.hpMax - 175);
    avancar(89);
    expect(a.hp).toBe(a.hpMax - 175);
    avancar(90);
    expect(a.hp).toBeGreaterThan(a.hpMax - 175);
    baixar(a);
    for (let t = 105; t <= 450; t += 15) avancar(t);
    expect(objetivos()).toHaveLength(2);
    expect(objetivos().every(o => o.hp === o.hpMax)).toBe(true);
  });

  it('com o mesmo dano total, três frentes derrubam as torres mais cedo e uma também conclui', () => {
    function pulsos(frentes: number) {
      const { objetivos, e, avancar, baixar, estado } = arena('dragao_raio');
      avancar();
      for (const torre of objetivos()) torre.hp = torre.hpMax = 1200;
      for (let n = 1; n <= 50; n++) {
        const alvos = objetivos().slice(0, frentes);
        for (const a of alvos) {
          retirarVida(a, 120 / alvos.length, estado.tick, estado.rng);
          if (a.hp === 0) baixar(a);
        }
        avancar(n * ticksDe(250));
        if (!imuneADano(e, estado.tick)) return n;
      }
      throw Error('Objetivos não caíram');
    }
    // As duas primeiras torres recebem apoio das outras se atacadas em série.
    expect(pulsos(1)).toBe(36);
    expect(pulsos(3)).toBe(30);
  });

  it('mantém os objetivos do lado acessível de uma parede que atravessa o anel', () => {
    const { estado, eventos, objetivos } = arena('dragao_raio');
    const mapa = Array<string>(20).fill('#' + '.'.repeat(18) + '#');
    mapa[0] = mapa[5] = mapa[19] = '#'.repeat(20);
    const fase = carregarFase({ id: 'muro', nome: 'Muro', ordem: 1, tipo: 'campanha', mapa, spawns: [{ x: 4, y: 9 }] });
    processarChefes(estado, { ...ctx, fase }, () => true, eventos);
    expect(objetivos()).toHaveLength(3);
    expect(objetivos().every(o => o.y > 5)).toBe(true);
  });

  it('abre a defesa mesmo quando não há vaga para instalar um único objetivo', () => {
    const { e, estado, eventos } = arena('necromante_ancestral');
    const lotado = { ...ctx, modo: { ...ctx.modo, limites: { ...ctx.modo.limites, npcs: 1 } } };
    processarChefes(estado, lotado, () => true, eventos);
    expect(imuneADano(e, estado.tick)).toBe(false);
  });

  it('o geodo volta a fechar depois de 15 s e preserva os PV e placas já removidos', () => {
    const { e, objetivos, avancar, baixar, estado } = arena('monarca_de_geodo');
    avancar();
    for (const a of objetivos()) baixar(a);
    avancar(1);
    retirarVida(e, 99999999, estado.tick);
    const vida = e.hp;
    avancar(ticksDe(15000) + 2);
    expect(objetivos()).toHaveLength(4);
    expect(imuneADano(e, estado.tick)).toBe(true);
    expect(e.hp).toBe(vida);
    expect(placasRestantes(e)).toBe(9);
  });
});
