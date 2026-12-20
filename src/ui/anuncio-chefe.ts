// O chefe que surge (marco 53, 22/11/2026, D-203). No Mundo, o registro lateral saiu da tela; o chefe que aparece
// por perto (o da noite, o que renasce, o encontro da região que entra na vista) vira uma faixa chamativa logo abaixo
// da do lugar, com o nome e o nível. Só lê o estado a cada quadro: o chefe da noite nasce fora da simulação (sem
// evento), e o que entra na área de interesse também é novidade para quem chega. Cada chefe avisa de novo só depois
// de `REPETIR_MS` longe da vista (sair e voltar à borda da área não repete a faixa).

import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import { vivo, type Entidade } from '../entities/entidade';
import { relacao } from '../modos/relacao';
import { sumidoPara } from '../render/movimento-visual';
import { ehChefeDaFase } from '../render/marca-de-chefe';
import { alfaNoEscuro } from './visao-no-escuro';
import { t } from '../i18n';

const DURACAO_MS = 6000;
const REPETIR_MS = 120_000;
/** Na chegada espera a faixa do lugar passar e confere de novo. */
const CHEGADA_MS = 2000;

export interface AnuncioDeChefe {
  elemento: HTMLElement;
  atualizar: (estado: EstadoJogo, agoraMs: number) => void;
  /** Chegou a outro lugar: esconde o aviso da região anterior. */
  chegou: () => void;
}

/** A sessão recebe também as vizinhanças da party. Só a visão local gera coroa e faixa. */
export function chefeVisivel(ctx: ContextoSimulacao, estado: EstadoJogo, eu: Entidade | undefined, e: Entidade, escuro?: number): boolean {
  if (!ehChefeDaFase(ctx, e) || !eu || !vivo(eu) || !vivo(e) || relacao(eu, e, ctx.modo) !== 'hostil') return false;
  const raio = ctx.modo.areaDeInteresse?.raio ?? Infinity;
  return Math.max(Math.abs(e.x - eu.x), Math.abs(e.y - eu.y)) <= raio && !sumidoPara(e, eu, estado.tick, ctx.modo)
    && alfaNoEscuro(ctx, estado, eu, e, escuro) >= 0.5;
}

/** Só grava a aparição quando o chefe realmente está à vista. */
export function chefesNovos(visiveis: readonly Entidade[], vistos: Map<string, number>, agoraMs: number): Entidade[] {
  const novos: Entidade[] = [];
  for (const e of visiveis) {
    const chave = `${e.id}/${e.geracao}`;
    const visto = vistos.get(chave);
    if (visto === undefined || agoraMs - visto > REPETIR_MS) novos.push(e);
    vistos.set(chave, agoraMs);
  }
  return novos;
}

export function criarAnuncioDeChefe(ctx: ContextoSimulacao, idLocal: string): AnuncioDeChefe {
  const el = document.createElement('div');
  el.className = 'faixa-chefe';
  el.hidden = true;
  el.setAttribute('role', 'alert');
  el.style.opacity = '0';
  const titulo = document.createElement('strong');
  const detalhe = document.createElement('span');
  el.append(titulo, detalhe);
  const vistos = new Map<string, number>();
  let chegada: number | null = null;
  let anunciado: string | null = null;
  const ocultar = () => {
    anunciado = null;
    el.hidden = true;
    el.getAnimations().forEach(a => { a.cancel(); });
    titulo.textContent = detalhe.textContent = '';
  };
  return {
    elemento: el,
    chegou: () => { chegada = null; ocultar(); },
    atualizar: (estado, agoraMs) => {
      chegada ??= agoraMs;
      if (agoraMs - chegada < CHEGADA_MS) return;
      const eu = buscarEntidade(estado, idLocal);
      const visiveis = estado.entidades.filter(e => chefeVisivel(ctx, estado, eu, e));
      if (anunciado && !visiveis.some(e => e.id === anunciado)) ocultar();
      const novos = chefesNovos(visiveis, vistos, agoraMs);
      const c = novos[0];
      if (!c) return;
      anunciado = c.id;
      titulo.textContent = t('chefe.surgiu', { nome: c.nome });
      detalhe.textContent = novos.length > 1 ? t('chefe.surgiramMais', { nivel: c.nivel, n: novos.length - 1 }) : t('chefe.surgiuNivel', { nivel: c.nivel });
      el.getAnimations().forEach((a) => { a.cancel(); });
      el.hidden = false;
      const animacao = el.animate([{ opacity: 0, scale: '0.92' }, { opacity: 1, scale: '1', offset: 0.06 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { duration: DURACAO_MS });
      animacao.onfinish = ocultar;
    },
  };
}
