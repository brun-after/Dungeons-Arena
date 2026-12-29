import { AnimationClip, Euler, Quaternion, QuaternionKeyframeTrack } from 'three';
import { vooDePernasJuntas } from '../quadros-personagem';

/** Mantém a braçada e o balanço da bacia. Só as pernas deixam de dar a pernada do nado. */
export function adicionarVooArcano(modelo: string, clipes: Map<string, AnimationClip>): void {
  const nado = clipes.get('Swim_Fwd_Loop');
  if (!nado || !vooDePernasJuntas(modelo)) return;
  const faixas = nado.tracks.map((faixa) => {
    const perna = /^(thigh|calf|foot)_([lr])\.quaternion$/.exec(faixa.name);
    if (!perna) return faixa;
    // Ângulos locais do esqueleto do mago, em radianos. A coxa converge um
    // pouco para dentro e a ponta da bota segue a linha da canela.
    const lado = perna[2] === 'l' ? 1 : -1;
    const rotacao = perna[1] === 'thigh' ? new Euler(2.78, 0, lado * .018)
      : perna[1] === 'calf' ? new Euler(.065, 0, 0) : new Euler(-.29, 0, 0);
    const q = new Quaternion().setFromEuler(rotacao);
    return new QuaternionKeyframeTrack(faixa.name, [0], q.toArray());
  });
  clipes.set('Voo_Arcano', new AnimationClip('Voo_Arcano', nado.duration, faixas));
}
