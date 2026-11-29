// Marco 57 (29/11/2026, D-211): o aviso da saída trancada diz quem é o chefe e de que dimensão ele é (com a runa dela),
// em vez de só mandar derrotar "o chefe". O chefe é o que está vivo na fase e que a saída espera (render/marca-de-chefe.ts).

import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { vivo } from '../entities/entidade';
import { t, type ChaveTexto } from '../i18n';
import { dimensaoDoChefe, ehChefeDaFase } from '../render/marca-de-chefe';
import { caractereDaRuna } from './runa-texto';

/** O texto do chefe a derrotar ('log' no registro e no aviso; 'prompt' na dica sobre a escadaria); vazio sem chefe vivo. */
export function textoDoChefe(estado: EstadoJogo, ctx: ContextoSimulacao, onde: 'log' | 'prompt'): string {
  const chefe = estado.entidades.find((e) => vivo(e) && ehChefeDaFase(ctx, e));
  if (!chefe) return '';
  const dim = dimensaoDoChefe(ctx, chefe);
  if (!dim) return t(`mundo.chefe.${onde}` as ChaveTexto, { chefe: chefe.nome });
  return t(`mundo.chefe.${onde}Dim` as ChaveTexto, { chefe: chefe.nome, runa: caractereDaRuna(dim.sotaque), dimensao: t(`dimensao.${dim.id}.nome` as ChaveTexto) });
}
