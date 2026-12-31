import { FAMILIAS_DE_ARMA } from '../progression/armas';
import { familiasEmPortugues } from '../progression/origens-loot';
import { lerOpcao, salvarOpcao } from '../plataforma/perfil-da-conta';
// O « Loot » com a engrenagem, no cabeçalho do Mundo (06/12/2026, D-218): o jogador escolhe o que o personagem pega sozinho ao pisar
// (progression/filtro-loot.ts). Fica guardado por personagem neste aparelho (`localStorage`, opcional) e vai à sala
// pelo comando `filtroLoot`; a tela confere de tempos em tempos se a entidade do servidor tem o mesmo filtro (a
// entidade é refeita a cada sala) e reenvia quando não tem.
// 14/12/2026 (D-228): o menu em três grupos (equipamento, magias, mochila), o equipar automático no topo, a faixa de
// níveis dita em níveis de verdade, os números que não valem apagados, o resumo do que o filtro pega ao vivo e
// alvos maiores no toque.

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
  destaque?: () => string;
  filtro: () => FiltroDeLoot;
  /** Reenvia o filtro se a entidade não o tem (chame de tempos em tempos). */
  sincronizar: (e: Entidade | undefined) => void;
}

function carregar(personagem: string, regras: RegrasDaColetaDeLoot): FiltroDeLoot {
  try {
    const bruto = lerOpcao(PREFIXO + personagem);
    const lido = bruto ? lerFiltroDeLoot(JSON.parse(bruto)) : null;
    if (lido) return lido;
  } catch { /* Sem armazenamento (ou estragado): o padrão. */ }
  return filtroPadrao(regras);
}

function gravar(personagem: string, f: FiltroDeLoot): void {
  try { salvarOpcao(PREFIXO + personagem, JSON.stringify(f)); } catch { /* Armazenamento opcional. */ }
}

const iguais = (a: FiltroDeLoot | undefined, b: FiltroDeLoot): boolean => !!a && (Object.keys(b) as (keyof FiltroDeLoot)[]).every((k) => a[k] === b[k]);

interface Caixa { el: HTMLLabelElement; input: HTMLInputElement; valor: () => boolean }

/** Uma caixa de marcar com o rótulo e, se houver, a explicação curta embaixo. */
function caixa(rotulo: ChaveTexto, marcada: boolean, dica?: ChaveTexto): Caixa {
  const el = document.createElement('label');
  el.className = 'campo-mundo campo-marcar';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = marcada;
  const textos = document.createElement('span');
  textos.className = 'textos-marcar';
  const nome = document.createElement('span');
  nome.textContent = t(rotulo);
  textos.append(nome);
  if (dica) {
    const explica = document.createElement('span');
    explica.className = 'dica-loot';
    explica.textContent = t(dica);
    textos.append(explica);
  }
  el.append(input, textos);
  return { el, input, valor: () => input.checked };
}

interface Numero { el: HTMLLabelElement; input: HTMLInputElement; valor: () => number }

function numero(rotulo: ChaveTexto, inicial: number, min: number, max: number): Numero {
  const c = campoNumero(t(rotulo), inicial, min, max);
  const input = c.el.querySelector('input');
  if (!input) throw new Error('campoNumero sem input');
  input.inputMode = 'numeric'; // o teclado de números no celular
  return { ...c, input };
}

/** Um grupo do menu, com o título. */
function grupo(titulo: ChaveTexto, ...filhos: HTMLElement[]): HTMLDetailsElement {
  const f = document.createElement('details');
  f.className = 'grupo-loot';
  const legenda = document.createElement('summary');
  legenda.textContent = t(titulo);
  f.append(legenda, ...filhos);
  return f;
}

/** A frase do que o filtro faz, para o jogador conferir antes de salvar. */
export function resumoDoFiltro(f: FiltroDeLoot, nivel: number): string {
  const pega: string[] = [];
  if (f.magiasNovas) pega.push(t('loot.resumo.magias'));
  if (f.receitasNovas !== false) pega.push(t(f.aprenderReceitas !== false ? 'loot.resumo.aprender' : 'loot.resumo.receitas'));
  if (f.receitasConhecidas) pega.push(t('loot.resumo.conhecidas'));
  if (f.equipamentos) pega.push(t('loot.resumo.equipamentos', { de: Math.max(1, nivel - f.abaixo), ate: nivel + f.acima }));
  const mochila = [f.consumiveis && t('loot.resumo.consumiveis'), f.materiais && t('loot.resumo.materiais'), f.outros && t('loot.resumo.outros')].filter((x): x is string => !!x);
  if (f.umaPilha && (mochila.length || f.equipamentos)) pega.push(t('loot.umaPilha'));
  if (mochila.length && !f.umaPilha) pega.push(t('loot.resumo.mochila', { tipos: mochila.join(', '), n: f.limite }));
  if (f.materiais && !f.umaPilha) pega.push(t('loot.resumo.fragmentos', { n: f.limiteFragmento }));
  const coleta = pega.length ? t('loot.resumo.pega', { lista: pega.join('; ') }) : t('loot.resumo.nada');
  return `${coleta} ${t(f.equiparAuto ? 'loot.resumo.veste' : 'loot.resumo.naoVeste')}`;
}

/** `personagem` é lido só no primeiro uso (a tela cria o botão antes de a entidade estar à mão). */
export function criarConfiguracaoDeLoot(o: { personagem: () => string; nivel: () => number; regras: RegrasDaColetaDeLoot; emitir: (c: Comando) => void; raiz: () => HTMLElement }): ConfiguracaoDeLoot {
  let lido: FiltroDeLoot | null = null;
  const filtro = (): FiltroDeLoot => (lido ??= carregar(o.personagem(), o.regras));
  let favorito:string|undefined;
  const chaveDestaque=()=>PREFIXO+o.personagem()+':familia';
  const destaque=()=>{
    if(favorito!==undefined) return favorito;
    try { favorito=lerOpcao(chaveDestaque()) ?? ''; } catch { favorito=''; }
    return favorito;
  };
  let enviadoEm = -Infinity;
  const enviar = () => {
    enviadoEm = Date.now();
    o.emitir({ t: 'filtroLoot', filtro: { ...filtro() } });
  };
  const abrir = () => {
    const d = dialogo(t('loot.titulo'), undefined, 'loot');
    d.el.classList.add('painel-loot');
    const montar = (f: FiltroDeLoot) => {
      const equiparAuto = caixa('loot.equiparAuto', f.equiparAuto, 'loot.equiparAutoDica');
      const equipamentos = caixa('loot.equipamentos', f.equipamentos);
      const abaixo = numero('loot.abaixo', f.abaixo, 0, 100);
      const acima = numero('loot.acima', f.acima, 0, 100);
      const faixa = document.createElement('div');
      faixa.className = 'faixa-loot';
      faixa.append(abaixo.el, acima.el);
      const familia=document.createElement('select');
      familia.setAttribute('aria-label','Destacar família sem coletar');
      familia.add(new Option('Sem destaque extra',''));
      for (const id of FAMILIAS_DE_ARMA) familia.add(new Option(familiasEmPortugues[id],id));
      familia.value=destaque();
      const magias = caixa('loot.magias', f.magiasNovas);
      const novas = caixa('loot.receitasNovas', f.receitasNovas !== false);
      const aprender = caixa('loot.aprenderReceitas', f.aprenderReceitas !== false, 'loot.aprenderDica');
      const conhecidas = caixa('loot.receitasConhecidas', !!f.receitasConhecidas);
      const consumiveis = caixa('loot.consumiveis', f.consumiveis);
      const materiais = caixa('loot.materiais', f.materiais);
      const outros = caixa('loot.outros', f.outros);
      const umaPilha = caixa('loot.umaPilha', !!f.umaPilha);
      const limite = numero('loot.limite', f.limite, 1, 999);
      const limiteFragmento = numero('loot.limiteFragmento', f.limiteFragmento, 1, 999);
      const limites = document.createElement('div');
      limites.className = 'faixa-loot';
      limites.append(limite.el, limiteFragmento.el);
      const resumo = paragrafo('', 'resumo-loot');
      resumo.setAttribute('aria-live', 'polite');
      const ler = (): FiltroDeLoot => ({
        receitasNovas: novas.valor(), aprenderReceitas: aprender.valor(), receitasConhecidas: conhecidas.valor(),
        magiasNovas: magias.valor(), equipamentos: equipamentos.valor(), abaixo: abaixo.valor(), acima: acima.valor(),
        consumiveis: consumiveis.valor(), materiais: materiais.valor(), outros: outros.valor(), limite: limite.valor(),
        umaPilha: umaPilha.valor(), limiteFragmento: limiteFragmento.valor(), equiparAuto: equiparAuto.valor(),
      });
      // O número que não vale com a caixa desmarcada fica apagado (e o resumo acompanha cada mudança).
      const atualizar = () => {
        const atual = ler();
        abaixo.input.disabled = acima.input.disabled = !atual.equipamentos;
        limite.input.disabled = !!atual.umaPilha || (!atual.consumiveis && !atual.materiais && !atual.outros && !atual.receitasConhecidas && !(atual.receitasNovas && !atual.aprenderReceitas));
        limiteFragmento.input.disabled = !!atual.umaPilha || !atual.materiais;
        resumo.textContent = resumoDoFiltro(atual, o.nivel());
      };
      const salvar = botao(t('loot.salvar'), () => {
        lido = ler();
        gravar(o.personagem(), lido);
        favorito=familia.value;
        try { salvarOpcao(chaveDestaque(),favorito); } catch { /* Só nesta sessão. */ }
        enviar();
        d.fechar();
        mostrarAviso(o.raiz(), t('loot.salvo'), 2000);
      }, false, 'botao-menu salvar-loot');
      const padrao = botao(t('loot.padrao'), () => { montar(filtroPadrao(o.regras)); });
      padrao.title = t('loot.padraoDica');
      const cancelar = botao(t('loot.cancelar'), d.fechar);
      d.corpo.replaceChildren(
        paragrafo(t('loot.explica'), 'detalhe-acampamento'),
        paragrafo('Destacar família sem alterar coleta ou equipar automaticamente','detalhe-acampamento'),familia,
        resumo,
        grupo('loot.grupoEquipamento', equiparAuto.el, equipamentos.el, faixa),
        grupo('loot.grupoMagias', magias.el),
        grupo('loot.grupoReceitas', novas.el, aprender.el, conhecidas.el),
        grupo('loot.grupoMochila', consumiveis.el, materiais.el, outros.el, umaPilha.el, limites),
        linhaDeAcoes(salvar, padrao, cancelar),
      );
      d.corpo.oninput = atualizar;
      d.corpo.onchange = atualizar;
      atualizar();
    };
    montar(filtro());
  };
  const b = botao(t('loot.botao'), abrir, false, 'botao-cabecalho');
  b.prepend(icone('engrenagem'), ' ');
  b.title = t('loot.dica');
  return {
    botao: b,
    filtro,destaque,
    sincronizar: (e) => {
      if (!e?.bolsa || iguais(e.filtroLoot, filtro()) || Date.now() - enviadoEm < REENVIO_MS) return;
      enviar();
    },
  };
}
