// Marco 45 (16/11/2026, D-182): os dragões de Filo, vestidos por dimensão. 27/12/2026 (D-256): refeitos no nível dos outros
// chefes. O corpo é uma pele contínua sobre um esqueleto (dragao/), e cada dimensão tem silhueta, pele e cor próprias
// (dragao/vestes.ts): a Fornalha, o Silêncio, a Tempestade Engrenada, o Fermentado e as Ruínas.

import { Esqueleto, pontosDe } from './dragao/esqueleto';
import { montarCorpo } from './dragao/corpo';
import { animarDragao } from './dragao/poses';
import { VESTES, type NomeDeDragao } from './dragao/vestes';
import { raizDe, type Fera } from './kit';

const dragao = (nome: NomeDeDragao) => (): Fera => {
  const v = VESTES[nome](), { grupo, raiz } = raizDe(), e = new Esqueleto(raiz, pontosDe(v.medidas));
  const c = montarCorpo(e, v.medidas, v.tecidos);
  v.vestir(c);
  c.pele.montar(grupo, e.ossos);
  return { grupo, animar: (estado, f) => { animarDragao(e, estado, f); } };
};

export const dragaoDaFornalha = dragao('fornalha');
export const dragaoDoSilencio = dragao('silencio');
export const dragaoEngrenado = dragao('engrenado');
export const dragaoFermentado = dragao('fermentado');
export const dragaoDasRuinas = dragao('ruinas');
