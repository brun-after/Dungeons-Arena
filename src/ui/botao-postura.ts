// 26/12/2026 (D-254): os botões das posturas do Guerreiro com o mesmo desenho das outras skills: a gravura (a espada, o
// escudo, a corrida) na tinta do elemento que a postura vai usar, a runa desse elemento e o nome. Enquanto o efeito
// dura, o botão principal veste a postura acesa e um aro na cor do elemento se fecha com o tempo.

import type { PontaElemental } from '../progression/vinculo';
import type { ContextoSimulacao } from '../core/contexto';
import { chavePostura, posturaAcesa, POSTURAS } from '../combat/guerreiro/estado';
import type { Entidade } from '../entities/entidade';
import { DT_MS } from '../core/loop';
import { t, type ChaveTexto } from '../i18n';
import { gravura } from './gravuras/icone';
import { caractereDaRuna } from './runa-texto';

interface Botao { botao: HTMLButtonElement; id: string; resta: HTMLSpanElement | null; tecla: HTMLSpanElement | null }

const FIGURAS = ['postura_ofensiva', 'postura_defensiva', 'postura_tecnica'] as const;
const FERRO = '#d0ad84';

const etiqueta = (classe: string, texto = '') => Object.assign(document.createElement('span'), { className: classe, textContent: texto });
const nomeDoElemento = (id: string) => t(`elemento.${id}` as ChaveTexto);
const segundos = (ticks: number) => Math.max(0, Math.ceil((ticks * DT_MS) / 1000));

function vestir(ctx: ContextoSimulacao, b: Botao, i: number, aura: PontaElemental, tecla: string | null): void {
  b.resta = etiqueta('resta');
  b.tecla = tecla === null ? null : etiqueta('tecla', tecla);
  const runa = etiqueta('runa', caractereDaRuna(aura));
  runa.setAttribute('aria-hidden', 'true');
  b.botao.hidden = false;
  b.botao.dataset.postura = FIGURAS[i] ?? '';
  b.botao.style.setProperty('--cor-movimento', (aura === 'fisico' ? undefined : ctx.conteudo.elementos.get(aura)?.cor) ?? FERRO);
  b.botao.replaceChildren(gravura({ id: FIGURAS[i] ?? '', icone: '', elemento: aura === 'fisico' ? null : aura }), runa, b.resta, ...(b.tecla ? [b.tecla] : []));
}

/** Um dos três botões da escolha: a postura `i`, com o elemento que ela vai vestir e a recarga dela. */
export function botaoDaEscolha(ctx: ContextoSimulacao, e: Entidade, b: Botao, i: number, tick: number, tecla: string | null): void {
  const aura = e.guerreiro?.proxima ?? 'fisico', nome = POSTURAS[i] ?? '';
  const id = `escolha-${String(i)}-${aura}-${tecla ?? ''}`;
  if (b.id !== id) {
    b.id = id;
    vestir(ctx, b, i, aura, tecla);
    b.botao.style.removeProperty('--acesa');
    delete b.botao.dataset.acesa;
    b.botao.append(etiqueta('nome', nome));
    b.botao.title = `${nome} · ${nomeDoElemento(aura)}`;
    b.botao.setAttribute('aria-description', b.botao.title);
  }
  const falta = segundos((e.movimentoClasse?.cargas[chavePostura(i)]?.[0] ?? 0) - tick);
  b.botao.setAttribute('aria-pressed', String(posturaAcesa(e, tick) === i));
  b.botao.setAttribute('aria-disabled', String(falta > 0));
  b.botao.setAttribute('aria-label', b.botao.title + (falta > 0 ? ` · ${String(falta)} s` : ''));
  b.botao.dataset.recarga = String(falta > 0);
  if (b.resta) b.resta.textContent = falta > 0 ? String(falta) : '';
}

/** O botão principal com o efeito valendo: a postura acesa, os segundos e o aro. Devolve false quando nada está aceso. */
export function botaoDaPosturaAcesa(ctx: ContextoSimulacao, e: Entidade, b: Botao, tick: number, tecla: string | null): boolean {
  const i = posturaAcesa(e, tick), g = e.guerreiro;
  if (i === null || !g) return false;
  const id = `acesa-${String(i)}-${g.aura}-${tecla ?? ''}`;
  if (b.id !== id) {
    b.id = id;
    vestir(ctx, b, i, g.aura, tecla);
    b.botao.dataset.acesa = 'true';
    b.botao.dataset.recarga = 'false';
    b.botao.removeAttribute('aria-disabled');
    b.botao.removeAttribute('aria-pressed');
    b.botao.title = `${t('movimento.posturas')}: ${t('movimento.posturas.texto')}`;
    b.botao.setAttribute('aria-description', b.botao.title);
    b.botao.setAttribute('aria-label', `${t('movimento.posturas')} · ${POSTURAS[i]} · ${nomeDoElemento(g.aura)}`);
  }
  const ate = g.efeitoAte ?? tick, desde = g.efeitoDesde ?? tick;
  const pct = String(Math.round((100 * (ate - tick)) / Math.max(1, ate - desde))) + '%';
  if (b.botao.style.getPropertyValue('--acesa') !== pct) b.botao.style.setProperty('--acesa', pct);
  const falta = String(segundos(ate - tick));
  if (b.resta && b.resta.textContent !== falta) b.resta.textContent = falta;
  return true;
}
