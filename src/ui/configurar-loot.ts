// O « Loot » com a engrenagem, no cabeçalho do Mundo (06/12/2026, D-218): o jogador escolhe o que o personagem pega sozinho ao pisar
// (progression/filtro-loot.ts). Fica guardado por personagem neste aparelho (`localStorage`, opcional) e vai à sala
// pelo comando `filtroLoot`; a tela confere de tempos em tempos se a entidade do servidor tem o mesmo filtro (a
// entidade é refeita a cada sala) e reenvia quando não tem.

import type { Comando } from '../core/comandos';
import type { RegrasDaColetaDeLoot } from '../core/regras-loot';
import type { Entidade } from '../entities/entidade';
import { t, type ChaveTexto } from '../i18n';
import { filtroPadrao, lerFiltroDeLoot, type FiltroDeLoot } from '../progression/filtro-loot';
import { botao, campoNumero, dialogo, linhaDeAcoes, paragrafo } from './mundo-dialogos';
import { mostrarAviso } from './aviso';
import { icone } from './icones';

const PREFIXO = 'dungeons-arena:filtro-loot:';
/** Quanto esperar entre dois reenvios do mesmo filtro (a resposta da sala leva alguns tiques). */
const REENVIO_MS = 3000;

export interface ConfiguracaoDeLoot {
  botao: HTMLButtonElement;
  filtro: () => FiltroDeLoot;
  /** Reenvia o filtro se a entidade não o tem (chame de tempos em tempos). */
  sincronizar: (e: Entidade | undefined) => void;
}

function carregar(personagem: string, regras: RegrasDaColetaDeLoot): FiltroDeLoot {
  try {
    const bruto = localStorage.getItem(PREFIXO + personagem);
    const lido = bruto ? lerFiltroDeLoot(JSON.parse(bruto)) : null;
    if (lido) return lido;
  } catch { /* Sem armazenamento (ou estragado): o padrão. */ }
  return filtroPadrao(regras);
}

function gravar(personagem: string, f: FiltroDeLoot): void {
  try { localStorage.setItem(PREFIXO + personagem, JSON.stringify(f)); } catch { /* Armazenamento opcional. */ }
}

const iguais = (a: FiltroDeLoot | undefined, b: FiltroDeLoot): boolean => !!a && (Object.keys(b) as (keyof FiltroDeLoot)[]).every((k) => a[k] === b[k]);

function caixa(rotulo: ChaveTexto, marcada: boolean): { el: HTMLLabelElement; valor: () => boolean } {
  const el = document.createElement('label');
  el.className = 'campo-mundo campo-marcar';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = marcada;
  el.append(input, document.createTextNode(` ${t(rotulo)}`));
  return { el, valor: () => input.checked };
}

/** `personagem` é lido só no primeiro uso (a tela cria o botão antes de a entidade estar à mão). */
export function criarConfiguracaoDeLoot(o: { personagem: () => string; regras: RegrasDaColetaDeLoot; emitir: (c: Comando) => void; raiz: () => HTMLElement }): ConfiguracaoDeLoot {
  let lido: FiltroDeLoot | null = null;
  const filtro = (): FiltroDeLoot => (lido ??= carregar(o.personagem(), o.regras));
  let enviadoEm = -Infinity;
  const enviar = () => {
    enviadoEm = Date.now();
    o.emitir({ t: 'filtroLoot', filtro: { ...filtro() } });
  };
  const abrir = () => {
    const d = dialogo(t('loot.titulo'));
    d.el.classList.add('painel-loot');
    const montar = (f: FiltroDeLoot) => {
      const magias = caixa('loot.magias', f.magiasNovas);
      const equipamentos = caixa('loot.equipamentos', f.equipamentos);
      const abaixo = campoNumero(t('loot.abaixo'), f.abaixo, 0, 100);
      const acima = campoNumero(t('loot.acima'), f.acima, 0, 100);
      const consumiveis = caixa('loot.consumiveis', f.consumiveis);
      const materiais = caixa('loot.materiais', f.materiais);
      const outros = caixa('loot.outros', f.outros);
      const limite = campoNumero(t('loot.limite'), f.limite, 1, 999);
      const limiteFragmento = campoNumero(t('loot.limiteFragmento'), f.limiteFragmento, 1, 999);
      const salvar = botao(t('loot.salvar'), () => {
        lido = {
          magiasNovas: magias.valor(), equipamentos: equipamentos.valor(), abaixo: abaixo.valor(), acima: acima.valor(),
          consumiveis: consumiveis.valor(), materiais: materiais.valor(), outros: outros.valor(), limite: limite.valor(), limiteFragmento: limiteFragmento.valor(),
        };
        gravar(o.personagem(), lido);
        enviar();
        d.fechar();
        mostrarAviso(o.raiz(), t('loot.salvo'), 2000);
      });
      const padrao = botao(t('loot.padrao'), () => { montar(filtroPadrao(o.regras)); });
      d.corpo.replaceChildren(
        paragrafo(t('loot.explica'), 'detalhe-acampamento'),
        magias.el, equipamentos.el, abaixo.el, acima.el, consumiveis.el, materiais.el, outros.el, limite.el, limiteFragmento.el,
        linhaDeAcoes(salvar, padrao),
      );
    };
    montar(filtro());
  };
  const b = botao(t('loot.botao'), abrir, false, 'botao-cabecalho');
  b.prepend(icone('engrenagem'), ' ');
  b.title = t('loot.dica');
  return {
    botao: b,
    filtro,
    sincronizar: (e) => {
      if (!e?.bolsa || iguais(e.filtroLoot, filtro()) || Date.now() - enviadoEm < REENVIO_MS) return;
      enviar();
    },
  };
}
