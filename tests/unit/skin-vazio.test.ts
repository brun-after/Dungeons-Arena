import { Container } from 'pixi.js';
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
import { cinzasDoPasso, noCaixao, VAZIO, type Cinzas } from '../../src/render/skin-vazio';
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

describe('Vazio', () => {
  it('mantém as duas correntes suspensas ao abaixar as mãos, inclusive com o ator girado', () => {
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
    expect(malha.count).toBe(18);
    const matriz = new Matrix4(), v = new Vector3();
    const pos = malha.geometry.getAttribute('position');
    for (const ms of [0, 190, 380, 570]) {
      correntes.posar(pedidoVivo('n', 'skin:' + VAZIO, null, null, 'andar', ms, 0, 0));
      let minimo = Infinity;
      for (let i=0; i<malha.count; i++) {
        malha.getMatrixAt(i, matriz);
        expect(Math.sign(v.setFromMatrixPosition(matriz).x)).toBe(i<9 ? 1 : -1);
        for (let j=0; j<pos.count; j++) minimo = Math.min(minimo, v.fromBufferAttribute(pos,j).applyMatrix4(matriz).y);
      }
      expect(minimo).toBeGreaterThan(.04);
    }
    correntes.destruir();
    expect(malha.parent).toBeNull();
    esqueleto.dispose();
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

  it('emite cinzas só ao andar, sem unir teleportes nem deixar resíduos depois da troca', () => {
    const m: { raiz: Container; cinzas?: Cinzas } = { raiz: new Container() };
    m.raiz.addChild(new Container());
    const andar = (x: number, ms: number) => { cinzasDoPasso(m, true, { x, y: 1 }, ms, false); };
    andar(0, 0);
    andar(0, 100);
    andar(160, 150);
    expect(m.cinzas?.flocos).toHaveLength(0);
    expect(m.cinzas?.trevas).toHaveLength(0);
    andar(165, 210);
    expect(m.cinzas?.flocos.length).toBeGreaterThan(0);
    expect(m.cinzas?.trevas).toHaveLength(3);
    expect(m.cinzas?.trevas.every(t => t.x < 165)).toBe(true);
    andar(165, 420);
    expect(m.cinzas?.trevas).toHaveLength(0);
    expect(m.cinzas?.flocos.length).toBeGreaterThan(0);
    andar(165, 1200);
    expect(m.cinzas?.flocos).toHaveLength(0);
    cinzasDoPasso(m, false, { x: 165, y: 1 }, 1300, false);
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
