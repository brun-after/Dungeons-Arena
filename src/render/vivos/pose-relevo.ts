import type { AnimationClip, AnimationMixer } from 'three';
import { CLASSE_DESCONEXAO } from '../movimento/desconexao';
import { rampa, type TravessiaVisual } from '../movimento/travessia-visual';

/** As fases de cada gesto seguem o percurso, inclusive quando os atributos
 * aceleram a subida. O clipe de salto não reinicia no meio do muro. */
export function posarNaBorda(mixer: AnimationMixer, clipes: Map<string, AnimationClip>, parado: string, v: TravessiaVisual): boolean {
  const base = clipes.get(parado);
  const salto = clipes.get('Jump_Loop');
  if (!base || !salto) return false;
  const t = v.t;
  const tocar = (clipe: AnimationClip, fracao: number, peso: number) => {
    if (peso <= 0) return;
    const acao = mixer.clipAction(clipe).reset().play();
    acao.time = clipe.duration * Math.min(.999, fracao);
    acao.setEffectiveWeight(peso);
  };
  mixer.stopAllAction();
  const peso = rampa(0, .13, t) * (1 - rampa(.84, 1, t));
  const duplo = v.classe === 'aventureiro' && v.percurso.tipo === 'subir';
  if (!duplo) tocar(base, t, 1 - peso);
  if (v.classe === 'arqueiro') {
    const arremesso = clipes.get('OverhandThrow') ?? salto;
    const puxar = rampa(.19, .37, t);
    tocar(arremesso, .08 + .66 * rampa(0, .31, t), peso * (1 - puxar));
    tocar(salto, .15 + .73 * rampa(.24, .93, t), peso * puxar);
  } else if (v.classe === 'mago' || v.classe === 'alquimista' || v.classe === 'necromante' || v.classe === CLASSE_DESCONEXAO) {
    const magia = clipes.get('Spell_Simple_Enter') ?? salto;
    tocar(magia, rampa(0, .37, Math.min(t, 1 - t)), peso);
  } else if (duplo) {
    const impulso = rampa(.26, .4, t);
    tocar(salto, .14 + .72 * (t < .34 ? t / .34 : (t - .34) / .66), peso * (.62 + .38 * impulso));
    tocar(base, t, 1 - peso * (.62 + .38 * impulso));
  } else {
    tocar(salto, t, peso);
  }
  mixer.update(0);
  return true;
}
