import { describe, expect, it } from 'vitest';
import { respingarDaFera } from '../../src/combat/druida/respingo';
import { explosao } from '../../src/combat/alquimista/impactos';
import { criarBomba } from '../../src/combat/alquimista/bombas';
import { especialidadePve } from '../../src/combat/especialidades-pve';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { CLASSES_COM_ESTILO } from '../../src/bench/bot-estilo';
import { vidaDaPlaca } from '../../src/entities/criaturas/placas-vida';
import { contextoDoCenario, inimigo, jogadorTipico, mundo } from '../../tools/balanceamento/cenarios';

const ctx = contextoDoCenario('mundo');
function cena(classe: string, id: string, preset = 'orc') {
  const j = jogadorTipico(ctx,classe,30,'j',4,9);
  const e = inimigo(ctx,preset,50,'e',5,9);
  const m = mundo(ctx,17,[j,e]);
  const hab = resolverHabilidade(ctx,id);
  if (!hab) throw Error(id);
  const fator = (secundario = true) => especialidadePve(m.estado,ctx,j,e,hab,secundario);
  return { j,e,hab,fator,m };
}

describe('Especialidades contra veteranos', () => {
  it.each(CLASSES_COM_ESTILO)('%s preserva introdução, treino e jogadores', classe => {
    const { j,e,m,hab,fator } = cena(classe,'explosao_gelo');
    j.nivel = 20;
    expect(fator()).toBe(1);
    j.nivel = 30;
    e.nivel = 20;
    expect(fator()).toBe(1);
    e.nivel = 50;
    e.bonecoAte = 300;
    expect(fator()).toBe(1);
    const rival = jogadorTipico(ctx,'guerreiro',50,'outro');
    expect(especialidadePve(m.estado,ctx,j,rival,hab,true)).toBe(1);
    e.bonecoAte = 0;
    expect(especialidadePve(m.estado,contextoDoCenario('livre'),j,e,hab,true)).toBe(1);
  });

  it('o Guerreiro aproveita a brecha em contato e o Arqueiro preserva o dano no foco', () => {
    for (const classe of ['guerreiro','arqueiro']) {
      const { j,e,fator } = cena(classe,'explosao_gelo');
      expect(fator()).toBeLessThan(1);
      j.alvoSelecionado = e.id;
      expect(fator()).toBe(1);
      e.criatura = { brechaAte: 5 };
      expect(fator()).toBeGreaterThan(1);
    }
  });

  it('o Mago encadeia elementos observados, sem contar ameaças expiradas', () => {
    const { e,fator,m } = cena('mago','explosao_gelo');
    m.rodar(1);
    if (!e.ia) throw Error('Sem IA');
    expect(fator()).toBeLessThan(1);
    e.ia.ameacas = [{elemento:'fogo',tick:1,dano:1}];
    expect(fator()).toBeGreaterThan(1);
    m.estado.tick = 182;
    expect(fator()).toBeLessThan(1);
  });

  it('a quimera melhora o golpe da forma sem afetar o humano', () => {
    const { j,fator } = cena('aventureiro','nova_terra');
    expect(fator()).toBe(1);
    j.formaCorpo = 'lobo';
    const simples = fator();
    expect(simples).toBeGreaterThan(1);
    j.formaDoador = 'urso';
    expect(fator()).toBeGreaterThan(simples);
  });

  it('a nova borda da quimera protege o chefe e só alcança comuns veteranos', () => {
    const { j,e,m } = cena('aventureiro','nova_terra');
    const comum = inimigo(ctx,'orc',50,'comum',7,9);
    const semPlaca = inimigo(ctx,'orc',49,'semPlaca',7,10);
    const jovem = inimigo(ctx,'orc',20,'jovem',5,7);
    const rei = inimigo(ctx,'rei_goblin',50,'rei',5,11);
    const placaComum = vidaDaPlaca(comum);
    const placaRei = vidaDaPlaca(rei);
    m.estado.entidades.push(comum,semPlaca,jovem,rei);
    j.formaCorpo = 'lobo';
    j.formaDoador = 'urso';
    j.nivel = 29;
    respingarDaFera(m.estado,ctx,j,e,100,[]);
    expect(comum.hp).toBe(comum.hpMax);
    expect(vidaDaPlaca(comum)).toBe(placaComum);
    expect(semPlaca.hp).toBe(semPlaca.hpMax);
    j.nivel = 30;
    respingarDaFera(m.estado,ctx,j,e,100,[]);
    expect(semPlaca.hp).toBeLessThan(semPlaca.hpMax);
    expect(vidaDaPlaca(comum)).toBeLessThan(placaComum);
    expect(comum.hp).toBe(comum.hpMax);
    respingarDaFera(m.estado,ctx,j,e,100,[],true);
    expect(comum.hp).toBeLessThan(comum.hpMax);
    expect(jovem.hp).toBe(jovem.hpMax);
    expect(rei.hp).toBe(rei.hpMax);
    expect(vidaDaPlaca(rei)).toBe(placaRei);
  });

  it('a borda da bomba mista fere sem o deslocamento do Verniz', () => {
    const { j,e,m } = cena('alquimista','chuva_veneno');
    const centro = { x: 7, y: 9 };
    const b = criarBomba(m.estado,ctx,j,'resina','oleo',centro);
    if (!b) throw Error('Sem bomba');
    // Garante o acerto para testar o alcance independentemente da rolagem.
    b.fonte = { ...b.fonte, d20Minimo: 16 };
    const x = e.x, y = e.y;
    explosao(m.estado,ctx,j,centro,b,1.5,1,m.eventos,b);
    expect(e.hp).toBeLessThan(e.hpMax);
    expect([e.x,e.y]).toEqual([x,y]);
    explosao(m.estado,ctx,j,centro,b,2,1,m.eventos,b);
    expect(e.x).toBeLessThan(x);
  });

  it('o Alquimista, o Necromante e o Artífice têm incentivos distintos', () => {
    expect(cena('alquimista','chuva_veneno').fator()).toBeGreaterThan(1);
    expect(cena('necromante','detonar_trevas').fator()).toBeGreaterThan(1);
    const { j,e,fator } = cena('tecnoartifice','construto_bobina','rei_goblin');
    expect(fator()).toBeLessThan(1);
    j.alvoSelecionado = e.id;
    expect(fator()).toBeGreaterThan(1);
  });
});
