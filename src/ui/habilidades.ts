import { formulaDe } from '../combat/alquimista/tipos';
import { corDaFormula, desenhoDaRetorta } from './vidraria';
// Barra de habilidades. No desktop, fila com as teclas 1–4; no toque, roda em quarto de
// círculo ao redor do botão de ataque (§4.6, versão simplificada: D-019). Cada botão mostra a
// recarga restante e a falta de mana. Dispara no pointerdown, como os botões de ação (D-014).
// Marco 14 (14/10/2026), D-059: a barra é a que o jogador escolheu (4 teclas) e se refaz quando muda; a borda
// tem a cor do elemento e os pontos mostram o rank. Com a barra escolhida, a roda nunca tem mais que 4 botões
// (a janela rotativa da §4.6 fica desnecessária; a lista completa está na aba Habilidades).
// Ajuste de 16/10/2026 (D-067): clique direito ou toque longo num botão pede a troca (`aoTrocar`); com tecla livre,
// um botão "+" no fim abre o mesmo seletor.

import type { Habilidade } from '../combat/habilidades';
import { retornoDisponivel } from '../combat/fusao/retorno';
import { precisaoDe } from '../combat/mira-de-precisao';
import type { ContextoSimulacao } from '../core/contexto';
import { ticksDe } from '../core/tempo';
import type { Entidade } from '../entities/entidade';
import type { Celula, Comando } from '../core/comandos';
import { t } from '../i18n';
import { icone } from './icones';
import { gravura } from './gravuras/icone';
import { acaoDoAtalho } from '../input/atalhos';
import { teclaDaAcao } from './nome-tecla';

export interface EstadoBotao {
  /** Fração da recarga que ainda falta, em [0, 1]. */
  recarga: number;
  /** Fração restante da forma ou do círculo ativo, independente da recarga. */
  duracao?: number;
  semMana: boolean;
  postura?: number;
  custoIra?: number;
  mana?: number;
  economia?: number;
  maximo?: boolean;
  /** Marco 22 (D-090): ícone de outro modo da habilidade (o Dízimo vital que ergue um morto); ausente, o próprio. */
  icone?: string;
  /** Marco 63 (D-239): a tecla faz outra habilidade agora (o golpe da máquina): a gravura é a dela. */
  outra?: Habilidade;
  /** O que a habilidade faz nesse outro modo (dica e leitor de tela). */
  dica?: string;
  guia?: string;
  legenda?: string;
  tempo?: string;
  /** 07/11/2026 (D-136): as cargas prontas (só nas skills com mais de uma). */
  cargas?: number;
  /** Marco 61 (D-223): a forma do Druida desta skill está vestida agora (a skill fica acesa na barra). */
  ligada?: boolean;
}

export function botaoDoRetorno(ctx: ContextoSimulacao, ator: Entidade, id: string, tick: number): EstadoBotao | undefined {
  const janela = retornoDisponivel(ator, id, tick);
  if (!janela) return undefined;
  return {
    recarga: 0, semMana: false, ligada: true, guia: 'Voltar',
    duracao: janela / ticksDe(ctx.balance.alquimia.extraordinarias.retorno.janelaMs),
    dica: 'Voltar ao eco sem gastar mana. A recarga original continua.',
  };
}

export interface BarraHabilidades {
  elemento: HTMLElement;
  soltar: () => void;
  /**
   * As habilidades da barra por tecla (compiladas: rank e caminhos); `livre` mostra o botão "+". Marco 24 (25/10/2026,
   * D-094): a posição é a tecla — null é tecla vazia (sem botão), para a 4 seguir sendo a 4 com a 3 vazia.
   */
  definir: (habilidades: readonly (Habilidade | null)[], livre?: number) => void;
  atualizar: (estado: (h: Habilidade) => EstadoBotao) => void;
}

/** Tempo do toque longo que abre o seletor (o iOS não dispara `contextmenu`). */
const TOQUE_LONGO_MS = 550;

/** As skills que se seguram para mirar: a Chuva (a marca corre o chão) e as da mira de precisão do Arqueiro (D-251). */
export const seSegura = (ctx: Pick<ContextoSimulacao, 'conteudo' | 'balance'>, e: Entidade | undefined, id: string): boolean =>
  id === 'chuva_de_flechas' || (!!e && !!precisaoDe(ctx, e, id));

/** `antesDeSoltar`: o último rumo do mouse sai junto com o tiro (guia-da-mira.ts, D-253). */
export function controlesDeSkill(emitir: (cmd: Comando) => void, alvoPara: (id: string) => string | Celula | null | undefined, segura: (id: string) => boolean, antesDeSoltar?: () => void) {
  type Soltar = (cancelar?: boolean) => void;
  let ativa: Soltar | undefined;
  function usar(id: string): Soltar | undefined {
    if (!segura(id)) {
      const alvo = alvoPara(id);
      emitir({ t: 'usarHabilidade', id, ...(alvo && { alvo }) });
      return undefined;
    }
    if (ativa) return undefined;
    emitir({ t: 'usarHabilidade', id, pressao: 'iniciar' });
    const soltar: Soltar = (cancelar) => {
      if (ativa !== soltar) return;
      ativa = undefined;
      if (!cancelar) antesDeSoltar?.();
      emitir({ t: 'usarHabilidade', id, pressao: cancelar ? 'cancelar' : 'soltar' });
    };
    ativa = soltar;
    return soltar;
  }
  return { usar, cancelar: () => { if (!ativa) return false; ativa(true); return true; } };
}

export function criarBarraHabilidades(
  aoUsar: (id: string) => undefined | ((cancelar?: boolean) => void),
  corDo: (h: Habilidade) => string | null = () => null,
  /** D-067: pede o seletor para a tecla do botão (o índice da tecla, inclusive no "+"). */
  aoTrocar?: (slot: number, ancora: HTMLElement) => void,
  segura: (id: string) => boolean = (id) => id === 'chuva_de_flechas',
): BarraHabilidades {
  const barra = document.createElement('div');
  barra.className = 'barra-habilidades';
  barra.setAttribute('role', 'group');
  barra.setAttribute('aria-label', t('controles.habilidades'));
  let botoes: { h: Habilidade; b: HTMLButtonElement; ultimo: string; duracao: number }[] = [];
  let soltarMantida: (() => void) | undefined;

  const pedirTroca = (b: HTMLButtonElement, slot: number, usaPressao: boolean) => {
    if (!aoTrocar) return;
    b.addEventListener('contextmenu', (ev) => {
      ev.preventDefault();
      if (usaPressao && soltarMantida) return;
      aoTrocar(slot, b);
    });
    if (usaPressao) return;
    let timer = 0;
    const cancelar = () => { window.clearTimeout(timer); };
    b.addEventListener('pointerdown', (ev) => {
      if (ev.pointerType !== 'touch') return;
      cancelar();
      timer = window.setTimeout(() => { aoTrocar(slot, b); }, TOQUE_LONGO_MS);
    });
    b.addEventListener('pointerup', cancelar);
    b.addEventListener('pointercancel', cancelar);
    b.addEventListener('pointerleave', cancelar);
  };

  const definir = (habilidades: readonly (Habilidade | null)[], livre = -1) => {
    soltarMantida?.();
    barra.textContent = '';
    botoes = [];
    habilidades.forEach((h, i) => {
      if (!h) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'botao-habilidade';
      b.dataset.testid = `habilidade-${h.id}`;
      b.dataset.rank = String(h.rank);
      // Marco 24 (D-094, 25/10/2026): no toque, as gerais (3 a 6) ficam na roda e as de classe (1 e 2) à esquerda
      // da 3 e da 4 (o mesmo ângulo, deslocadas pelo CSS).
      b.style.setProperty('--angulo', `${180 + (i < 2 ? i : i - 2) * 30}deg`);
      b.dataset.posicao = String(i); // D-259: o lugar no arco
      if (i < 2) b.classList.add('de-classe');
      const cor = corDo(h);
      if (cor) b.style.setProperty('--cor-elemento', cor);
      // D-187: a tecla da posição vem das Configurações (1 a 6 por padrão).
      const nomeTecla = teclaDaAcao(acaoDoAtalho(i));
      b.setAttribute('aria-label', nomeTecla ? t('controles.habilidade', { nome: h.nome, tecla: nomeTecla }) : h.nome);
      const simbolo = document.createElement('span');
      simbolo.className = 'icone';
      simbolo.append(gravura(h));
      const tecla = document.createElement('span');
      tecla.className = 'tecla';
      tecla.textContent = nomeTecla;
      const mana = document.createElement('span');
      mana.className = 'mana-skill';
      b.append(simbolo, tecla, mana);
      if (h.rank > 1) {
        const rank = document.createElement('span');
        rank.className = 'rank';
        rank.textContent = '•'.repeat(h.rank);
        rank.setAttribute('aria-hidden', 'true');
        b.append(rank);
      }
      const iniciarPressao = (ev: PointerEvent | KeyboardEvent) => {
        const soltar = aoUsar(h.id);
        if (typeof soltar !== 'function') return;
        const ouvintes = new AbortController();
        const opcoes = { signal: ouvintes.signal };
        const encerrar = (cancelar: boolean) => {
          ouvintes.abort();
          soltarMantida = undefined;
          soltar(cancelar);
        };
        const abandonar = () => { encerrar(true); };
        soltarMantida = abandonar;
        window.addEventListener('blur', abandonar, opcoes);
        document.addEventListener('visibilitychange', () => { if (document.hidden) abandonar(); }, opcoes);
        if (ev instanceof KeyboardEvent) {
          b.addEventListener('blur', abandonar, opcoes);
          b.addEventListener('keyup', (fim) => {
            if (fim.code !== ev.code) return;
            fim.preventDefault();
            encerrar(false);
          }, opcoes);
        } else {
          b.setPointerCapture(ev.pointerId);
          const fimDoPonteiro = (fim: PointerEvent) => { if (fim.pointerId === ev.pointerId) encerrar(fim.type !== 'pointerup'); };
          b.addEventListener('pointerup', fimDoPonteiro, opcoes);
          b.addEventListener('pointercancel', fimDoPonteiro, opcoes);
          b.addEventListener('lostpointercapture', fimDoPonteiro, opcoes);
        }
      };
      b.addEventListener('pointerdown', (ev) => {
        if (ev.button !== 0 || soltarMantida && segura(h.id)) return;
        ev.preventDefault();
        iniciarPressao(ev);
      });
      b.addEventListener('keydown', (ev) => {
        if (!segura(h.id) || (ev.key !== 'Enter' && ev.key !== ' ')) return;
        ev.preventDefault();
        ev.stopPropagation();
        if (!ev.repeat && !soltarMantida) iniciarPressao(ev);
      });
      b.addEventListener('click', (ev) => {
        if (ev.detail === 0) aoUsar(h.id)?.();
      });
      pedirTroca(b, i, segura(h.id));
      barra.append(b);
      botoes.push({ h, b, ultimo: '', duracao: 0 });
    });
    if (livre >= 0 && aoTrocar) {
      const mais = document.createElement('button');
      mais.type = 'button';
      mais.className = 'botao-habilidade vazio';
      mais.dataset.testid = 'habilidade-livre';
      const slot = livre;
      mais.dataset.posicao = String(slot);
      if (slot < 2) mais.classList.add('de-classe');
      mais.style.setProperty('--angulo', `${180 + (slot < 2 ? slot : slot - 2) * 30}deg`);
      mais.setAttribute('aria-label', t('habilidades.escolherNaBarra', { n: slot + 1 }));
      const simbolo = document.createElement('span');
      simbolo.className = 'icone';
      simbolo.append(icone('mais'));
      mais.append(simbolo);
      mais.addEventListener('click', () => { aoTrocar(slot, mais); });
      barra.append(mais);
    }
  };

  return {
    elemento: barra,
    soltar: () => soltarMantida?.(),
    definir,
    atualizar: (estado) => {
      for (const item of botoes) {
        const s = estado(item.h);
        // Só a borda muda a cada tick. Ícone, dica e atributos continuam no ritmo da barra.
        const duracao = s.duracao ?? 0;
        if (duracao !== item.duracao) {
          if (duracao > 0) item.b.style.setProperty('--duracao', duracao.toFixed(4));
          else item.b.style.removeProperty('--duracao');
          if (!duracao || !item.duracao) item.b.classList.toggle('com-duracao', duracao > 0);
          item.duracao = duracao;
        }
        // 05/12/2026 (D-215): a dica entra na chave (a do círculo no chão muda com a carga, sem trocar o ícone).
        const chave = `${s.recarga.toFixed(2)}/${s.semMana}/${s.outra?.id ?? s.icone ?? ''}/${s.cargas ?? ''}/${s.dica ?? ''}/${s.ligada === true}/${s.guia ?? ''}/${s.legenda ?? ''}/${s.tempo ?? ''}/${s.mana ?? 0}/${s.economia ?? 0}/${s.maximo === true}/${s.custoIra ?? ''}/${s.postura ?? ''}`;
        if (chave === item.ultimo) continue;
        const [, , iconeAntes = ''] = item.ultimo.split('/');
        item.ultimo = chave;
        item.b.dataset.skill = (s.outra ?? item.h).id;
        if (s.guia || item.b.dataset.guia) {
          if (s.guia) item.b.dataset.guia = s.guia;
          else delete item.b.dataset.guia;
        }
        if (s.postura!==undefined) item.b.dataset.marcial=String(s.postura);
        else delete item.b.dataset.marcial;
        const ira = item.b.querySelector('.custo-ira');
        if (s.custoIra !== undefined) {
          const etiqueta = ira ?? item.b.appendChild(document.createElement('span'));
          etiqueta.className = 'custo-ira';
          etiqueta.textContent = String(s.custoIra);
        } else ira?.remove();
        const f = s.legenda && formulaDe(item.h.id);
        if (f && s.legenda) {
          if (item.b.dataset.legenda !== s.legenda) {
            item.b.dataset.legenda = s.legenda;
            item.b.dataset.modo = s.icone ?? '';
            item.b.style.setProperty('--reagente',corDaFormula(f));
            const tecla = item.b.querySelector('.tecla')?.textContent;
            item.b.setAttribute('aria-label',[tecla,s.legenda,item.h.nome].filter(Boolean).join(' · '));
            item.b.querySelector('.icone')?.replaceChildren(desenhoDaRetorta({a:f},s.legenda));
          }
          item.b.dataset.tempo = s.tempo ?? '';
        } else if ((s.outra?.id ?? s.icone ?? '') !== iconeAntes) {
          item.b.querySelector('.icone')?.replaceChildren(s.outra ? gravura(s.outra) : s.icone ? gravura({ id: s.icone.replace(/^hab_/, ''), icone: s.icone }) : gravura(item.h));
          item.b.dataset.modo = s.icone ?? '';
        }
        const mana = item.b.querySelector<HTMLElement>('.mana-skill');
        if (mana) {
          const valor = s.mana ? String(s.mana) : '';
          if (mana.textContent !== valor) mana.textContent = valor;
          mana.classList.toggle('com-desconto', !!s.economia);
          mana.classList.toggle('desconto-maximo', !!s.maximo);
        }
        const dica = [s.dica, s.custoIra!==undefined && (String(s.custoIra)+' de vida · consome o Frenesi'), s.mana && String(s.mana) + ' de mana', s.economia && 'Variedade · economia de ' + String(s.economia)].filter(Boolean).join(' · ');
        if (item.b.title !== dica) {
          item.b.title = dica;
          if (dica) item.b.setAttribute('aria-description', dica);
          else item.b.removeAttribute('aria-description');
        }
        item.b.style.setProperty('--recarga', s.recarga.toFixed(3));
        // D-259: os segundos que faltam, mostrados no meio do botão pela interface em arco.
        const simbolo = item.b.querySelector<HTMLElement>('.icone');
        const resta = s.recarga > 0 && !s.cargas ? String(Math.ceil(s.recarga * (s.outra ?? item.h).recargaMs / 1000)) : '';
        if (simbolo && simbolo.dataset.resta !== resta) simbolo.dataset.resta = resta;
        // 07/11/2026 (D-136): com carga pronta, a skill sai mesmo com a próxima recarregando.
        item.b.classList.toggle('em-recarga', s.recarga > 0 && !(s.cargas !== undefined && s.cargas > 0));
        if (s.cargas !== undefined) {
          let n = item.b.querySelector<HTMLElement>('.cargas');
          if (!n) {
            n = document.createElement('span');
            n.className = 'cargas';
            item.b.append(n);
          }
          n.textContent = String(s.cargas);
          item.b.dataset.cargas = String(s.cargas);
        } else if (item.b.dataset.cargas !== undefined) {
          item.b.querySelector('.cargas')?.remove();
          delete item.b.dataset.cargas;
        }
        item.b.classList.toggle('sem-mana', s.semMana);
        item.b.classList.toggle('ligada', s.ligada === true);
        item.b.setAttribute('aria-pressed', String(s.ligada === true));
      }
    },
  };
}
