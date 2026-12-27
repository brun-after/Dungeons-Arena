// Quem desenha cada pedaço de uma skill que voa (27/12/2026, D-255): a cena 3D (render/cena3d/voos3d.ts) ou o grimório do Pixi. As
// duas camadas perguntam aqui, para nada sair desenhado duas vezes nem ficar sem desenho. Sem three: o Pixi também a lê.

import { formulaDe } from '../combat/alquimista/tipos';
import { areaVoa } from '../combat/entrega/tipos';
import type { Habilidade } from '../combat/habilidades';
import { TELECINESE } from '../combat/telecinese-catalogo';
import type { ContextoSimulacao } from '../core/contexto';
import { ehArmadilhaDeLivro } from './armadilhas-visual';
import { ehFrasco } from './frasco-em-voo';
import { formaDe } from './vfx/grimorio/formas';

/** `preparo`: a conjuração; `voo`: o corpo no ar; `impacto`: o acerto do que voa. */
export type FaseDoVoo = 'preparo' | 'voo' | 'impacto';
type Regras = Pick<ContextoSimulacao, 'conteudo'>;

/** As que já têm desenho 3D próprio, ou que não atiram matéria. */
const temDesenhoProprio = (h: Habilidade): boolean =>
  !!h.passiva || !!h.arremesso || !!h.estouro || !!h.precisao || !!h.circulo || !!formulaDe(h.id) || ehFrasco(h.id) || TELECINESE.has(h.id) || ehArmadilhaDeLivro(h.id);

/** Esta skill atira algo (o projétil, ou a área que chega voando)? */
export const atira = (h: Habilidade): boolean => h.politicaImpacto === 'projetil' || (!!h.entrega && areaVoa(h.entrega));

/** O golpe da arma (a flecha, o raio do cajado) segue com o desenho dele. */
export const voaNo3d = (ctx: Regras, h: Habilidade): boolean => !temDesenhoProprio(h) && !ctx.conteudo.definicoes.get(h.id)?.basico;

/** A conjuração dela junta matéria na cena 3D: a estampa parada na mão do grimório não aparece. */
export function conjuraNo3d(ctx: Regras, h: Habilidade): boolean {
  if (!voaNo3d(ctx, h) || h.tags.includes('ultimate')) return false;
  const f = formaDe(h);
  return !f.identidade?.animal && !f.identidade?.fagulhas && f.trajetoria !== 'varredura' && !f.giro;
}

export function desenhaNo3d(ctx: Regras, h: Habilidade, fase: FaseDoVoo): boolean {
  if (fase === 'preparo') return conjuraNo3d(ctx, h);
  // A figura da fusão (pulsoAlquimico) continua no grimório: aqui só some a estampa do acerto.
  return voaNo3d(ctx, h) && (fase === 'voo' || h.politicaImpacto === 'projetil');
}
