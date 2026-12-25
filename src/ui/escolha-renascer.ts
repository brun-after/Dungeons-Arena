import type { AcaoDoMundo } from '../mundo/acoes';
import type { LugarDeRenascer } from '../mundo/renascer';
import { t } from '../i18n';

export interface EscolhaDeRenascer {
  /** O jogador morreu: mostra as opções. */
  abrir: () => void;
  /** A cada quadro: vivo de novo, some. */
  atualizar: (morto: boolean) => void;
}

export function criarEscolhaDeRenascer(raiz: HTMLElement, enviar: (a: AcaoDoMundo) => void, nomes: () => { save: string; acampamentos: { id: string; nome: string }[]; dungeon?: string }): EscolhaDeRenascer {
  const el = document.createElement('div');
  el.className = 'escolha-renascer';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', t('renascer.titulo'));
  el.hidden = true;
  const titulo = document.createElement('strong');
  titulo.textContent = t('renascer.titulo');
  const escolhido = document.createElement('span');
  escolhido.className = 'detalhe-item';
  escolhido.setAttribute('role', 'status');
  const botoes = document.createElement('div');
  botoes.className = 'acoes-slot';
  const criarBotao = (onde: LugarDeRenascer, nome: string) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'botao-menu';
    b.dataset.chave = `renascer-${onde}`;
    b.textContent = nome;
    b.addEventListener('click', () => {
      enviar({ a: 'renascer', onde });
      for (const x of botoes.querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === b));
      escolhido.textContent = t('renascer.escolhido', { nome: b.textContent });
    });

    botoes.append(b);
  };
  el.append(titulo, botoes, escolhido);
  raiz.append(el);
  let aberto = false;
  const abrir = () => {
      aberto = true;
      el.hidden = false;
      escolhido.textContent = t('renascer.padrao');
      botoes.replaceChildren();
      const n = nomes();
      // 13/12/2026: morto numa masmorra, renascer dentro dela (no começo do andar) vem primeiro.
      if (n.dungeon) criarBotao('dungeon', t('renascer.dungeon', { nome: n.dungeon }));
      for (const a of n.acampamentos) criarBotao(a.id as LugarDeRenascer, `Acampamento · ${a.nome}`);
      criarBotao('save', t('renascer.save', { nome: n.save }));
      botoes.scrollTop = 0;
    };
  return { abrir,
    atualizar: (morto) => {
      if (!aberto && morto) abrir();
      if (aberto && !morto) {
        aberto = false;
        el.hidden = true;
      }
    },
  };
}
