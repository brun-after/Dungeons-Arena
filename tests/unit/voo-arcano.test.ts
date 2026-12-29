import { magoComClipes } from '../apoio/mago-com-clipes';
import { AnimationMixer, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { FRACAO_PLANAR, quadroDoEstado } from '../../src/render/quadros-personagem';
import { adicionarVooArcano } from '../../src/render/vivos/voo-arcano';
import { CLIPES_DO_MOVIMENTO } from '../../src/render/vivos/clipes-de-combate';

it('mantém pernas estendidas e paralelas durante toda a braçada e ao planar', async () => {
  const { scene, animations } = await magoComClipes();
  const nado = animations.find(c => c.name === 'Swim_Fwd_Loop');
  if (!nado) throw new Error('Faltou o clipe de nado');
  const mixer = new AnimationMixer(scene);
  const posicao = (nome: string) => {
    const osso = scene.getObjectByName(nome);
    if (!osso) throw new Error(nome);
    return osso.getWorldPosition(new Vector3());
  };
  const clipeDeVoo = (modelo: string) => {
    const clipes = new Map([[nado.name, nado]]);
    adicionarVooArcano(modelo, clipes);
    const nome = CLIPES_DO_MOVIMENTO.voar?.find(c => clipes.has(c));
    const voo = nome && clipes.get(nome);
    if (!voo) throw new Error(modelo);
    return voo;
  };
  for (const modelo of ['mago', 'skin:mago-guia']) {
    const voo = clipeDeVoo(modelo);
    expect(voo).not.toBe(nado);
    mixer.clipAction(voo).play();
    mixer.setTime(0);
    const mao = posicao('hand_l');
    for (let i = 0; i <= 60; i++) {
      mixer.setTime(voo.duration * FRACAO_PLANAR * i / 60);
      for (const osso of ['calf', 'foot']) {
        const separacao = posicao(osso + '_l').x - posicao(osso + '_r').x;
        expect(separacao).toBeGreaterThan(.13);
        expect(separacao).toBeLessThan(.19);
      }
      for (const lado of ['l', 'r']) {
        const quadril = posicao('thigh_' + lado);
        const joelho = posicao('calf_' + lado);
        const pe = posicao('foot_' + lado);
        expect(quadril.z - pe.z).toBeGreaterThan(.79);
        expect(joelho.clone().sub(quadril).angleTo(pe.sub(joelho))).toBeLessThan(.1);
      }
    }
    expect(mao.distanceTo(posicao('hand_l'))).toBeGreaterThan(.5);
    mixer.stopAllAction();
  }
  expect(clipeDeVoo('skin:mago-sombra-rubra')).toBe(nado);
  expect(clipeDeVoo('aventureiro')).toBe(nado);
});

it('usa só a parte estendida do nado no atlas de reserva dos dois magos', () => {
  const quadros = (modelo: string) => [0, 250, 500, 1000, 5000].map(t => quadroDoEstado('voar', 6, t, null, modelo));
  expect(quadros('mago')).toEqual([1, 1, 2, 2, 2]);
  expect(quadros('skin:mago-guia')).toEqual(quadros('mago'));
  expect(quadros('aventureiro')).toEqual([0, 1, 3, 5, 5]);
});
