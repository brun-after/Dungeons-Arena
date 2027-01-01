import { Container, Graphics } from 'pixi.js';
import { Bone, Group, Matrix4, Skeleton, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { movimentosDosBotoes, usarMovimento } from '../../src/combat/movimento-classe';
import { erguer } from '../../src/combat/necromancia';
import { criarEstado } from '../../src/core/estado';
import { criarJogador } from '../../src/entities/fabrica';
import { atras } from '../../src/render/movimento/almas-do-vazio';
import { NuvemDaNevoa } from '../../src/render/movimento/nuvem-nevoa';
import { modeloVivoDe } from '../../src/render/preparar-personagens';
import { pedidoVivo } from '../../src/render/vivos/pedido-vivo';
import { CLASSES } from '../../src/render/vivos/classes-vivas';
import { SKINS_VIVAS } from '../../src/render/vivos/skins-vivas';
import { CorrentesDoVazio } from '../../src/render/vivos/vazio/correntes';
import { atlasDe } from '../../src/render/personagens-3d';
import { anelDeVida, correnteDeVida } from '../../src/render/anel-invocacao';
import { poseDoBebedor } from '../../src/render/vivos/vazio/pose';
import { deslocarDesfoque, quadroDoDesfoque, type Desfoque } from '../../src/render/desfoque-vazio';
import { noCaixao, VAZIO } from '../../src/render/skin-vazio';
import { contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function cena() {
  const ctx = contexto(faseDeTexto(SALA_ABERTA));
  const estado = criarEstado({ semente: 5, faseId: ctx.fase.id });
  const classe = ctx.conteudo.classes.get('necromante');
  if (!classe) throw Error('Necromante ausente');
  const dono = criarJogador(classe, 'n', 2, 6, ctx.balance);
  dono.aparencia = { arma: null, secundaria: null, cabeca: null, corpo: null, capa: null, formaArma: null, elementoArma: null, formaMaxima: null, skin: VAZIO };
  estado.entidades.push(dono);
  erguer(estado, ctx, dono, 'servo', null, []);
  const servo = estado.entidades.at(-1);
  if (!servo?.invocacao) throw Error('Servo ausente');
  return { ctx, estado, dono, servo };
}

describe('Espetro', () => {
  it('arrasta os dois extremos pelo chão sem atravessá-lo, inclusive com o ator girado', () => {
    const raiz = new Group();
    raiz.position.set(12, 0, -10);
    raiz.rotation.y = 1.8;
    raiz.scale.set(.8, .9, .8);
    const ossos = ['l', 'r'].flatMap((lado, indice) => {
      const mao = new Bone(), cotovelo = new Bone();
      mao.name = 'hand_' + lado;
      cotovelo.name = 'lowerarm_' + lado;
      mao.position.set(indice ? -.3 : .3, indice ? .08 : .7, 0);
      cotovelo.position.copy(mao.position);
      cotovelo.position.y += .24;
      raiz.add(mao, cotovelo);
      return [mao, cotovelo];
    });
    const esqueleto = new Skeleton(ossos);
    const correntes = new CorrentesDoVazio(raiz, esqueleto);
    const { malha } = correntes;
    expect(malha.count).toBe(42);
    const matriz = new Matrix4(), v = new Vector3();
    const pos = malha.geometry.getAttribute('position');
    for (const ms of [0, 190, 380, 570]) {
      correntes.posar(pedidoVivo('n', 'skin:' + VAZIO, null, null, 'andar', ms, 0, 0));
      const apoiados = [0,0];
      for (let i=0; i<malha.count; i++) {
        malha.getMatrixAt(i, matriz);
        const lado = i<21 ? 0 : 1;
        if (i%21 === 0) expect(Math.sign(v.setFromMatrixPosition(matriz).x)).toBe(lado ? -1 : 1);
        let minimo = Infinity;
        for (let j=0; j<pos.count; j++) minimo = Math.min(minimo, v.fromBufferAttribute(pos,j).applyMatrix4(matriz).y);
        expect(minimo).toBeGreaterThanOrEqual(0);
        if (minimo < .004) apoiados[lado] = (apoiados[lado] ?? 0)+1;
        if (i%21 === 20) expect(minimo).toBeLessThan(.004);
      }
      expect(Math.min(...apoiados)).toBeGreaterThan(2);
    }
    correntes.destruir();
    expect(malha.parent).toBeNull();
    esqueleto.dispose();
  });

  it('usa o porte do Ceifador compensando a curvatura da postura de repouso', () => {
    const altura = SKINS_VIVAS[VAZIO]?.altura;
    expect(altura).toBeCloseTo((SKINS_VIVAS['necromante-ceifador']?.altura ?? 0) * 1.468/1.306,3);
    expect(atlasDe(VAZIO)?.altura).toBe(altura);
  });

  it('somente as invocações do dono com Espetro têm corrente de vida, inclusive ao trocar de skin', () => {
    const { estado, dono, servo } = cena();
    servo.hpMax = 100;
    const g = new Graphics();
    for (const hp of [100,65,1,85,0]) {
      servo.hp = hp;
      const anel = anelDeVida(servo, estado);
      if (!anel) throw Error('Sem anel de vida');
      expect(anel.corrente).toBe(true);
      expect(anel.fracao).toBe(hp/100);
      correnteDeVida(g.clear(),20,.5,anel);
      expect(g.context.instructions.length > 0).toBe(hp > 0);
    }
    const visual = dono.aparencia;
    dono.aparencia = null;
    expect(anelDeVida(servo, estado)?.corrente).toBeUndefined();
    dono.aparencia = visual;
    expect(anelDeVida(servo, estado)?.corrente).toBe(true);
    g.destroy();
  });

  it('tem corpo, postura e atlas próprios e deixa as duas mãos livres', () => {
    const skin = SKINS_VIVAS[VAZIO];
    expect(skin?.veste).toBeTypeOf('function');
    expect(skin?.postura).toBeUndefined();
    expect(CLASSES['skin:' + VAZIO]?.clipes).toEqual({
      parado:'Zombie_Idle_Loop', andar:'Zombie_Walk_Fwd_Loop', golpe:'Zombie_Scratch',
      conjurar:'Spell_Simple_Shoot', morte:'Death01',
    });
    const p = pedidoVivo('n', 'skin:' + VAZIO, null, null, 'andar', 200, 0, 0);
    expect(p.arma).toBeFalsy();
    expect(atlasDe(VAZIO)?.estados.andar?.n).toBe(8);
  });

  it('mantém a garra do Bebedor mesmo no ataque da mão secundária', () => {
    const p = pedidoVivo('n', 'skin:' + VAZIO, null, null, 'andarGolpe', 190, .38, 0,
      { preparo: null, desdeMs: 0, comPreparo: true, variacao: 1, esquerda: true });
    expect(p).toMatchObject({ estado: 'andarGolpe', tempoMs: 190, fracao: .38, secundaria: null });
    expect(p.golpe).toBeUndefined();
    expect(p.manejo).toBeUndefined();
  });

  it('mantém cada pose do Bebedor até a troca de quadro, inclusive na garra em movimento', () => {
    for (const [estado, n, ms] of [['andar',8,95], ['parado',4,220], ['conjurar',6,110], ['andarConjurar',6,110]] as const) {
      expect(atlasDe('bebedor')?.estados[estado]?.n).toBe(n);
      for (let i=0; i<n; i++) for (const t of [0, .5, .999]) {
        expect(poseDoBebedor({ estado, tempoMs:(i+t)*ms, fracao:0 })).toEqual({ passo:i/n, clipe:i/n });
      }
      expect(poseDoBebedor({ estado, tempoMs:n*ms, fracao:0 })?.clipe).toBe(0);
    }
    expect(poseDoBebedor({ estado:'andarGolpe', tempoMs:43, fracao:.99 })).toEqual({ passo:5/6, clipe:1 });
    expect(poseDoBebedor({ estado:'morte', tempoMs:561, fracao:0 })?.clipe).toBe(1);
    expect(pedidoVivo('n','skin:'+VAZIO,null,null,'andar',110,0,.9).angulo).toBe(Math.PI/4);
  });

  it('usa só um desfoque de até 2,5 px atrás da pose, sem unir teleportes ou deixar resíduos', () => {
    const m: { raiz: Container; desfoque?: Desfoque } = { raiz: new Container() };
    m.raiz.addChild(new Container());
    const andar = (x: number, ms: number) => { deslocarDesfoque(m, true, { x, y: 1 }, ms); };
    andar(0, 0);
    andar(0, 100);
    andar(160, 150);
    expect(m.desfoque?.imagem.x).toBe(0);
    andar(165, 210);
    expect(m.desfoque?.imagem.x).toBe(-2.5);
    andar(163, 230);
    expect(m.desfoque?.imagem.x).toBe(2.5);
    andar(163, 320);
    expect(m.desfoque?.imagem.x).toBe(0);
    expect(m.raiz.children).toHaveLength(2);
    expect(quadroDoDesfoque('andar', 190, 0, 0)).toBe(2);
    expect(quadroDoDesfoque('andarGolpe', 190, .99, 0)).toBe(13);
    expect(quadroDoDesfoque('andarConjurar', 110, 0, Math.PI/4)).toBe(35);
    expect(quadroDoDesfoque('parado', 0, 0, 0)).toBe(-1);
    deslocarDesfoque(m, false, { x: 163, y: 1 }, 330);
    expect(m.raiz.children).toHaveLength(1);
  });

  it('usa um modelo próprio e conserva o servo para a troca do posto', () => {
    const { estado, ctx, dono, servo } = cena();
    expect(modeloVivoDe(dono, 'necromante', 0)).toBe('skin:necromante-vazio');
    expect(modeloVivoDe(dono, 'mago', 0)).toBe('mago');
    expect(movimentosDosBotoes(ctx, dono).map(m => m.tipo)).toEqual(['troca', 'posto', 'nevoa']);
    expect(noCaixao(servo, estado)).toBe(false);
    const posto = () => { usarMovimento(estado, ctx, dono, [], undefined, undefined, { x: 8, y: 4 }, 1); };
    posto();
    const guarda = estado.entidades.find(e => e.invocacao?.posto);
    if (!guarda) throw Error('Posto ausente');
    expect(guarda.invocacao?.copiaPostoDe).toBe(servo.id);
    expect(noCaixao(servo, estado)).toBe(false);
    expect(noCaixao(guarda, estado)).toBe(true);
    const aparencia = dono.aparencia;
    dono.aparencia = null;
    expect(noCaixao(guarda, estado)).toBe(false);
    dono.aparencia = aparencia;
    posto();
    expect(dono).toMatchObject({ x: 8, y: 4 });
    expect(noCaixao(guarda, estado)).toBe(false);
  });

  it('mantém as almas dentro da névoa ao mudar de direção e as dissolve ao sair', () => {
    expect(atras([{ x: 80, y: 30 }, { x: 80, y: 0 }, { x: 0, y: 0 }], 70)).toEqual({ x: 40, y: 0 });
    const palco = new Container();
    const nevoa = new NuvemDaNevoa(palco);
    const quadro = (ms: number, vazio: boolean, reduzido = false) => {
      nevoa.quadro([{ id: 'n', membros: [{ x: ms/5, y: 0 }], vazio, cor: 0 }], ms, reduzido);
    };
    const almas = () => palco.children.filter(g => g.label === 'alma');
    quadro(0, false);
    expect(almas()).toHaveLength(0);
    quadro(80, true);
    expect(almas()).toHaveLength(3);
    const primeira = almas()[0];
    if (!primeira) throw Error('Alma ausente');
    const corpo = primeira.getChildAt(0);
    const altura = corpo.y;
    const x = almas()[0]?.x;
    quadro(160, true);
    expect(almas()[0]?.x).not.toBe(x);
    expect(corpo.y).not.toBe(altura);
    for (const [x, y, ms] of [[32, 40, 170], [-7, 40, 180], [210, 0, 190]] as const) {
      nevoa.quadro([{ id: 'n', membros: [{ x, y }], vazio: true, cor: 0 }], ms, false);
      for (const alma of almas()) {
        expect(Math.hypot(alma.x - x, alma.y - (y - 22))).toBeLessThan(22);
        expect(Math.abs(alma.getChildAt(0).rotation)).toBeLessThan(Math.PI/4);
      }
    }
    quadro(240, true, true);
    expect(almas()).toHaveLength(2);
    const parada = corpo.y;
    quadro(300, true, true);
    expect(corpo.y).toBe(parada);
    nevoa.quadro([], 320, false);
    expect(almas()).toHaveLength(0);
    expect(corpo.destroyed).toBe(true);
    nevoa.destruir();
    expect(palco.children).toHaveLength(0);
  });
});
