// Marco 61 (12/12/2026, D-223): o nome da forma do Druida na tela. O animal puro leva o nome dele; a quimera, o nome do
// corpo (Lobisomem, Harpia...) com o epíteto da peça doada (alado, de crina...); na Forma Primordial, o "primordial".

import type { EstadoBotao } from './habilidades';
import { duracaoNaBarra } from './duracao-skill';
import { DT_MS } from '../core/loop';
import type { Animal } from '../combat/druida/dados';
import { rotacaoCheia } from '../combat/druida/rotacao';
import type { Habilidade } from '../combat/habilidades';
import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';
import { t, type ChaveTexto } from '../i18n';

export function nomeDaQuimera(corpo: Animal, doador: Animal): string {
  const feminino = t(`druida.quimera.${corpo}.genero` as ChaveTexto) === 'f';
  const epiteto = t(`druida.epiteto.${doador}${feminino ? '.f' : ''}` as ChaveTexto);
  return t('druida.quimera.nome', { corpo: t(`druida.quimera.${corpo}` as ChaveTexto), epiteto });
}

/** O nome da forma em que `e` está (null em forma humana). */
export function nomeDaForma(e: Entidade, tick: number): string | null {
  const corpo = e.formaCorpo;
  if (!corpo) return null;
  const doador = e.formaDoador ?? null;
  const gigante = (e.giganteAteTick ?? 0) > tick;
  const base = doador ? nomeDaQuimera(corpo, doador) : gigante ? t(`druida.quimera.${corpo}` as ChaveTexto) : t(`druida.animal.${corpo}` as ChaveTexto);
  return gigante ? t('druida.primordial', { nome: base }) : base;
}

/** 12/12/2026 (D-223): o nome da forma com os segundos que restam dela (o chip da HUD). */
export function textoDaForma(e: Entidade, tick: number): string | null {
  const nome = nomeDaForma(e, tick);
  if (!nome || e.formaAteTick == null) return nome;
  const s = Math.max(0, Math.ceil(((e.formaAteTick - (e.formaPausaTick ?? tick)) * DT_MS) / 1000));
  if (e.formaPausaTick !== undefined) return t(rotacaoCheia(e) ? 'druida.formaPausadaCheia' : 'druida.formaPausada', { nome, s });
  return t(rotacaoCheia(e) ? 'druida.formaRestaCheia' : 'druida.formaResta', { nome, s });
}

/** A skill de forma do Druida está acesa na barra quando o animal dela é o corpo ou o doador da forma atual. */
export function formaDaSkill(ctx: ContextoSimulacao, j: Entidade, h: Habilidade, tick: number): Pick<EstadoBotao, 'ligada' | 'dica' | 'duracao'> {
  const a = ctx.conteudo.druida.porSkill.get(h.id);
  if (!a || (j.formaCorpo !== a && j.formaDoador !== a)) return {};
  const desde = j.formaPrazoDesdeTick ?? j.formaDesdeTick;
  if (desde === undefined || j.formaAteTick == null) return { ligada: true };
  return { ligada: true, ...duracaoNaBarra(desde, j.formaAteTick, j.formaPausaTick ?? tick, h.nome) };
}
