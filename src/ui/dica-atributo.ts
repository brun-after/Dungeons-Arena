// Dica rápida dos atributos na aba Ficha (marco 18, 17/10/2026, D-068). Um "?" em cada linha abre um cartão com o
// que o atributo faz e os números do personagem agora (já com o equipamento): o multiplicador da rolagem, a potência
// dos efeitos, o estudo, a recarga do básico, as armadilhas, o d20, o desconto. Abre com clique, toque ou teclado e
// fecha com Esc, com outro toque fora ou ao trocar de aba. Mesmo padrão do cartão dos chips de efeito.

import { chanceDeVinte } from '../combat/critico';
import type { ContextoSimulacao } from '../core/contexto';
import type { Atributos, Entidade } from '../entities/entidade';
import { t, type ChaveTexto } from '../i18n';
import {
  chanceDeDesarmarPct,
  chanceDeRevelarPct,
  descontoNaLojaPct,
  mediaManaPorSegundo,
  perfilDestreza,
  raioDeRevelar,
  reducaoConjuracaoPct,
  reducaoEstudoPct,
  reducaoRecargaBasicoPct,
  tenacidadeDaVontadePct,
  vidaPorCelula,
} from '../progression/efeitos-atributo';
import type { NomeAtributo } from '../progression/itens';
import { velocidade } from '../world/movimento';
import { radarDe } from '../progression/estilos';

const fmt = (v: number, casas = 1) => v.toFixed(casas).replace('.', ',');

/** As linhas do cartão de um atributo, com os números do personagem. */
export function linhasDaDica(nome: NomeAtributo, a: Atributos, ctx: ContextoSimulacao, j: Entidade, hpMax: number, manaMax: number): string[] {
  const proprias = linhasProprias(nome, a, ctx, j, hpMax, manaMax);
  return [...proprias, ...linhasDosEstilos(nome, a, ctx, j)];
}

/**
 * Marco 39 (12/11/2026, D-148): os estilos da classe que o atributo enche, com o peso dele em cada um e quanto o estilo
 * está cheio agora. Os atributos não somam dano direto; é por aqui que eles pesam no combate.
 */
function linhasDosEstilos(nome: NomeAtributo, a: Atributos, ctx: ContextoSimulacao, j: Entidade): string[] {
  const bolsa = j.bolsa;
  const radar = bolsa ? radarDe(ctx, bolsa, a, j.nivel) : null;
  if (!radar) return [];
  const linhas: string[] = [];
  radar.estilos.forEach((e, k) => {
    const peso = e.pesos[nome];
    if (!peso) return;
    linhas.push(t('dica.estilo', { estilo: e.nome, peso: Math.round(peso * 100), pct: Math.round((radar.total[k] ?? 0) * 100) }));
  });
  return linhas.length > 0 ? [t('dica.estilosDoAtributo'), ...linhas] : [t('dica.semEstilo')];
}

function linhasProprias(nome: NomeAtributo, a: Atributos, ctx: ContextoSimulacao, j: Entidade, hpMax: number, manaMax: number): string[] {
  const b = ctx.balance;
  switch (nome) {
    // Marco 39 (D-148): os atributos não somam dano direto; enchem os estilos.
    case 'vontade':
      return [t('dica.vontade.1', { pct: fmt(tenacidadeDaVontadePct(a, b), 1) }), ...(j.bolsa?.classeId === 'arqueiro' ? [t('dica.vontade.torre')] : [])];
    case 'destreza': {
      const perfil = perfilDestreza(ctx, j);
      return [
        t('dica.destreza.1', { vel: fmt(velocidade(a.destreza, b.movimento.velocidadeBaseMs, false, b.movimento.velocidadeMaxMult)) }),
        t('dica.destreza.2', { pct: fmt(reducaoRecargaBasicoPct(a, b, perfil), 0), teto: perfil?.recargaBasicoMaxPct ?? b.atributos.efeitos.recargaBasicoMaxPct }),
        t('dica.destreza.3'),
      ];
    }
    case 'constituicao':
      return [t('dica.constituicao.1', { hp: hpMax }), t('dica.constituicao.2', { vida: vidaPorCelula(a, b) })];
    case 'inteligencia':
      return [
        t('dica.inteligencia.conjuracao', { pct: fmt(reducaoConjuracaoPct(a), 1), ult: fmt(reducaoConjuracaoPct(a, true), 1) }),
        t('dica.inteligencia.3', { pct: fmt(reducaoEstudoPct(a, b), 0) }),
        ...(j.bolsa?.classeId === 'necromante' ? [t('dica.inteligencia.mortos')] : []),
      ];
    case 'sabedoria': {
      const regen = mediaManaPorSegundo(a, b, j.bolsa?.classeId ?? j.classeId);
      return [
        t('dica.sabedoria.1', { mana: manaMax, regen: fmt(regen) }),
        t('dica.sabedoria.2', { raio: raioDeRevelar(a, b), revelar: fmt(chanceDeRevelarPct(a, b), 0), desarmar: fmt(chanceDeDesarmarPct(a, b), 0) }),
      ];
    }
    case 'carisma':
      return [
        t('dica.carisma.1', { d20: fmt(chanceDeVinte(a.carisma, b.combate) * 100), teto: b.combate.chanceMaxVintePct, pontos: b.combate.carismaTetoD20 }),
        t('dica.carisma.2'),
        t('dica.carisma.3', { desconto: descontoNaLojaPct(a, b) }),
      ];
  }
}

/** O nome do atributo para quem vê. Marco 39 (12/11/2026, D-155): o atributo de classe saiu; a classe vive nos estilos. */
export function nomeDoAtributo(nome: NomeAtributo, _classeId?: string, curto = false): string {
  return t(`${curto ? 'atributoCurto' : 'atributo'}.${nome}` as ChaveTexto);
}

export interface DicaAtributo {
  /** O botão "?" da linha (abre e fecha o cartão). */
  botao: (nome: NomeAtributo, linhas: () => string[], rotulo?: string) => HTMLButtonElement;
  fechar: () => void;
  destruir: () => void;
}

let proximoId = 1;

/** O cartão (um só por aba), preso logo abaixo do botão que o abriu. */
export function criarDicaAtributo(raiz: HTMLElement): DicaAtributo {
  const cartao = document.createElement('div');
  cartao.className = 'cartao-efeito dica-atributo';
  cartao.id = `dica-atributo-${proximoId++}`;
  cartao.setAttribute('role', 'tooltip');
  cartao.hidden = true;
  raiz.append(cartao);
  let aberto: HTMLButtonElement | null = null;

  const fechar = () => {
    cartao.hidden = true;
    aberto?.setAttribute('aria-expanded', 'false');
    aberto = null;
  };
  const aoTecla = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape' && aberto) {
      ev.stopPropagation();
      const b = aberto;
      fechar();
      b.focus();
    }
  };
  const aoTocarFora = (ev: PointerEvent) => {
    if (aberto && ev.target instanceof Node && !cartao.contains(ev.target) && !aberto.contains(ev.target)) fechar();
  };
  document.addEventListener('keydown', aoTecla, true);
  document.addEventListener('pointerdown', aoTocarFora, true);

  const abrir = (b: HTMLButtonElement, rotulo: string, linhas: string[]) => {
    cartao.textContent = '';
    const titulo = document.createElement('strong');
    titulo.textContent = rotulo;
    cartao.append(titulo);
    const ul = document.createElement('ul');
    for (const l of linhas) {
      const li = document.createElement('li');
      li.textContent = l;
      ul.append(li);
    }
    cartao.append(ul);
    cartao.hidden = false;
    const r = b.getBoundingClientRect();
    const base = raiz.getBoundingClientRect();
    cartao.style.left = `${Math.max(4, Math.min(r.left - base.left, base.width - cartao.offsetWidth - 4))}px`;
    cartao.style.top = `${r.bottom - base.top + 4 + raiz.scrollTop}px`;
    aberto?.setAttribute('aria-expanded', 'false');
    aberto = b;
    b.setAttribute('aria-expanded', 'true');
  };

  return {
    botao: (nome, linhas, rotulo = t(`atributo.${nome}` as ChaveTexto)) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'botao-dica';
      b.textContent = '?';
      b.dataset.chave = `dica-${nome}`;
      b.setAttribute('aria-label', t('dica.abrir', { atributo: rotulo }));
      b.setAttribute('aria-expanded', 'false');
      b.setAttribute('aria-describedby', cartao.id);
      b.addEventListener('click', () => {
        if (aberto === b) fechar();
        else abrir(b, rotulo, linhas());
      });
      return b;
    },
    fechar,
    destruir: () => {
      document.removeEventListener('keydown', aoTecla, true);
      document.removeEventListener('pointerdown', aoTocarFora, true);
      cartao.remove();
    },
  };
}
