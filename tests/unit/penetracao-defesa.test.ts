import { describe, expect, it } from 'vitest';
import { fonteDaHabilidade } from '../../src/combat/acao';
import { danoAposDefesa } from '../../src/combat/dano';
import { aplicarImpacto, type Impacto } from '../../src/combat/golpe';
import { defesaExtra, defesaNoImpacto } from '../../src/combat/penetracao-defesa';
import { habilidadeDoAtor } from '../../src/combat/perfil';
import { lancarProjetil } from '../../src/combat/projeteis';
import { prepararTiroCheio } from '../../src/combat/sintonia-arqueiro';
import { ticksDe } from '../../src/core/tempo';
import { observarDano } from '../../src/entities/criaturas/ameacas';
import { criarEstadoIa } from '../../src/entities/ia';
import { defesaDaCriatura, dicaPenetracao } from '../../src/ui/defesa';
import { contextoDoCenario, inimigo, jogadorTipico, mundo } from '../../tools/balanceamento/cenarios';

function cena(classe = 'guerreiro') {
  const ctx = contextoDoCenario('mundo');
  const j = jogadorTipico(ctx, classe, 30);
  const e = inimigo(ctx, 'orc', 50);
  const { estado, eventos } = mundo(ctx, 7, [j, e]);
  e.ia = criarEstadoIa(estado, e, ctx.balance.ia);
  const impacto = (id = j.ataqueBasico): Impacto => {
    const hab = habilidadeDoAtor(ctx, j, id);
    if (!hab) throw Error('habilidade ausente');
    return { acaoId: 1, hab, indice: 0, fonte: { ...fonteDaHabilidade(j, ctx, 0, hab), d20Minimo: 20, bonusAtributo: 100 } };
  };
  const avaliar = (i?: Impacto, costas = false) => defesaNoImpacto(estado, ctx, j, e, i, costas);
  return { ctx, j, e, estado, eventos, impacto, avaliar };
}

describe('Defesa e penetração por impacto no PvE', () => {
  it('reforça até espécies sem Defesa, só do 21 em diante e com teto no nível 100', () => {
    const { ctx, estado, j, e, avaliar } = cena();
    const regra = ctx.balance.veteranos.penetracao;
    expect([1,20,21,50,100,120].map(n => defesaExtra(n,false,regra))).toEqual([0,0,0.4,12,32,32]);
    expect(defesaExtra(100,true,regra)).toBe(40);
    e.defesa = 0;
    expect(avaliar()?.pontos).toBe(12);
    expect(defesaDaCriatura(ctx,0,50,false)).toContain('0 base + 12 de nível');
    expect(defesaNoImpacto(estado, ctx, j, inimigo(ctx,'rei_goblin',50))?.pontos).toBe(15);
    expect(defesaNoImpacto(estado, ctx, e, j)).toBeUndefined();
    expect(defesaNoImpacto(estado, contextoDoCenario('campanha'), j, e)?.pontos).toBe(12);
    expect(defesaNoImpacto(estado, contextoDoCenario('livre'), j, e)).toBeUndefined();
    e.nivel = 20;
    expect(avaliar(undefined,true)).toBeUndefined();
    e.nivel = 50;
    e.criatura = { donoId: 'chefe' };
    expect(avaliar()).toBeUndefined();
    e.criatura = {};
    e.bonecoAte = 100;
    expect(avaliar()).toBeUndefined();
  });

  it('limita só a parcela fixa extra e reduz as duas partes da Defesa uma única vez', () => {
    const { ctx, avaliar } = cena();
    const b = ctx.balance.combate;
    const r = avaliar();
    if (!r) throw Error('sem reforço');
    expect(danoAposDefesa(5,2,b,r)).toBeCloseTo(2.7*100/114);
    expect(danoAposDefesa(1,2,b,r)).toBe(0);
    expect(danoAposDefesa(100,2,b,r)).toBeCloseTo(88.2*100/114);
    expect(danoAposDefesa(200,2,b,r)).toBeCloseTo(186*100/114);
    expect(danoAposDefesa(100,2,b,{...r,penetracao:95})).toBeCloseTo(99.4005*100/100.7);
    expect(danoAposDefesa(100,2,b)).toBeCloseTo(98*100/102);
  });

  it('combina uma só abertura com o preparo marcial e informa o golpe sem alterar a ficha', () => {
    const { ctx, j, e, estado, eventos, avaliar, impacto } = cena();
    const base = e.defesa;
    expect(avaliar()?.penetracao).toBe(0);
    expect(avaliar(undefined,true)?.penetracao).toBe(35);
    e.criatura = { brechaAte: 10, expostoAteTick: 10 };
    expect(avaliar(undefined,true)?.penetracao).toBe(35);
    const i = impacto();
    i.fonte.marcial = { postura: 0, aura: 'fisico', frenesi: false, impulso: 4, salto: false, melee: true };
    expect(avaliar(i)?.penetracao).toBe(95);
    aplicarImpacto(estado, ctx, e, i, eventos);
    expect(eventos.find(v => v.t === 'impacto' && v.acaoId === 1)).toMatchObject({
      defesaExtra: 12, penetracaoDefesa: 95, penetracaoClasse: 60, fonteId: j.id,
    });
    expect(e.defesa).toBe(base);
    estado.tick = 10;
    expect(avaliar()?.penetracao).toBe(0);
  });

  it('não concede ao Mago o elemento de outro jogador nem deixa o aliado interromper a sequência', () => {
    const { ctx, estado, e, j, impacto, avaliar } = cena('mago');
    const i = impacto('lanca_de_gelo');
    const outro = jogadorTipico(ctx, 'mago', 30, 'j2');
    observarDano(e,outro,0,100,'fogo');
    expect(avaliar(i)?.classe).toBe(0);
    observarDano(e,j,0,50,'fogo');
    observarDano(e,outro,0,50,'gelo');
    expect(avaliar(i)?.classe).toBe(35);
    estado.tick = ticksDe(3000) + 1;
    expect(avaliar(i)?.classe).toBe(0);
    i.fonte.preparoDefesa = 'completo';
    expect(avaliar(i)?.classe).toBe(60);
  });

  it('absorção elemental não vira dano e não cura mais com penetração', () => {
    const atingir = (preparo: boolean) => {
      const { ctx, e, estado, eventos, impacto } = cena('mago');
      const i = impacto('lanca_de_gelo');
      if (preparo) i.fonte.preparoDefesa = 'completo';
      e.afinidade = { elemento: 'gelo', extrema: false };
      e.hp = 1;
      aplicarImpacto(estado, ctx, e, i, eventos);
      const ev = eventos.find(v => v.t === 'impacto' && v.acaoId === 1);
      expect(ev).toMatchObject({ dano: 0, absorveu: true });
      expect(ev).not.toHaveProperty('penetracaoDefesa');
      expect(e.hp).toBeGreaterThan(1);
      return e.hp;
    };
    expect(atingir(true)).toBe(atingir(false));
  });

  it.each(['alquimista','arqueiro'])('conserva o preparo de %s na fonte do disparo', classe => {
    const { avaliar, impacto } = cena(classe);
    const i = impacto();
    i.fonte.preparoDefesa = 'parcial';
    expect(avaliar(i,true)?.penetracao).toBe(70);
    i.fonte.preparoDefesa = 'completo';
    expect(avaliar(i)?.penetracao).toBe(60);
    expect(avaliar()?.penetracao).toBe(0);
  });

  it('reconhece a Mira Firme sem ponta e o disparo espelhado', () => {
    const { ctx, j, estado, eventos, e, impacto, avaliar } = cena('arqueiro');
    const i = impacto();
    const [tiro] = lancarProjetil(estado, j, i.hab, 1, i.fonte, e, eventos);
    if (!tiro) throw Error('faltou o disparo');
    expect(tiro.pontaArqueiro).toBeUndefined();
    expect(avaliar({ ...i, projetil: tiro })?.classe).toBe(0);
    expect(avaliar({ ...i, projetil: { ...tiro, espelhado: 1 } })?.classe).toBe(60);
    prepararTiroCheio(ctx,j,tiro,estado.tick);
    expect(avaliar({ ...i, projetil: tiro })?.classe).toBe(60);
  });

  it('recompensa a entrada do Druida, a rotação e a detonação de marcas', () => {
    const { j, estado, impacto, avaliar } = cena('aventureiro');
    const i = impacto();
    j.formaDesdeTick = 0;
    j.formaCorpo = 'lobo';
    expect(avaliar()?.classe).toBe(35);
    j.formaDoador = 'urso';
    expect(avaliar()?.classe).toBe(60);
    estado.tick = ticksDe(2000);
    expect(avaliar()?.classe).toBe(0);
    j.quimerasSeguidas = ['lobo+urso','urso+lobo'];
    expect(avaliar()?.classe).toBe(35);
    i.fonte.preparoDefesa = 'completo';
    expect(avaliar(i)?.classe).toBe(60);
  });

  it('considera as ordens do dono da invocação só enquanto estiverem válidas', () => {
    const { ctx, j, e, estado } = cena('necromante');
    const servo = inimigo(ctx,'esqueleto',30,'servo');
    servo.equipe = j.equipe;
    servo.invocacao = { donoId: j.id, expiraTick: 100, dominado: false, comportamento: 'agressivo', avatar: false, golpesRestantes: 1, abates: 0, criadoTick: 0, nivelDominacao: 0 };
    const pct = () => defesaNoImpacto(estado,ctx,servo,e)?.classe;
    j.formacaoHorda = 'alvo';
    j.alvoSelecionado = e.id;
    j.dominioMortos = { pontos: 20, ativoAte: 0, participou: 0, revisao: 0, limites: {}, focoAte: 5 };
    expect(pct()).toBe(35);
    j.dominioMortos.pontos = 75;
    expect(pct()).toBe(60);
    estado.tick = 5;
    expect(pct()).toBe(0);
    j.posseId = servo.id;
    expect(pct()).toBe(60);
  });

  it('exige que a peça do Artífice seja dele e premia cercar o alvo', () => {
    const { ctx, j, e, estado, avaliar } = cena('tecnoartifice');
    const p = inimigo(ctx, 'esqueleto', 30, 'peca');
    estado.entidades.push(p);
    p.invocacao = { tecno: 'peca', donoId: 'outro', expiraTick: 100, dominado: false, comportamento: 'agressivo', avatar: false, golpesRestantes: 0, abates: 0, criadoTick: 0, nivelDominacao: 0 };
    j.x = e.x - 2;
    p.y = j.y = e.y;
    p.x = e.x - 1;
    expect(avaliar()?.classe).toBe(0);
    p.invocacao.donoId = j.id;
    expect(avaliar()?.classe).toBe(35);
    p.x = e.x + 3;
    expect(avaliar()?.classe).toBe(60);
    p.x = e.x + 5;
    expect(avaliar()?.classe).toBe(0);
    expect(dicaPenetracao(ctx,'tecnoartifice')).toContain('desmontagem');
  });
});
