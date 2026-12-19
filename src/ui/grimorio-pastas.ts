import { lerOpcao, salvarOpcao } from '../plataforma/perfil-da-conta';
// As pastas, o agrupamento e a ordem do grimório na tela (04/12/2026). A barra fica acima das skills conhecidas:
// a busca, "agrupar por" e "ordenar por"; abaixo, as pastas como botões de filtro (clicar filtra, soltar uma skill
// arrastada põe nela) com criar, renomear, mover e apagar. Cada carta ganha a escolha da pasta. Tudo fica guardado
// por personagem neste aparelho (`localStorage`, opcional: sem ele, vale até fechar a página).

import { t, type ChaveTexto } from '../i18n';
import {
  AGRUPAMENTOS, MAX_NOME_PASTA, ORDENS, SEM_PASTA, apagarPasta, criarPasta, lerOrganizacao, moverPasta, organizacaoPadrao,
  porNaPasta, renomearPasta, type GrupoDoGrimorio, type OrganizacaoDoGrimorio,
} from './grimorio-organizacao';
import './gestao-mundo.css';

const PREFIXO = 'dungeons-arena:grimorio:';
const naMemoria = new Map<string, OrganizacaoDoGrimorio>();

export function carregarOrganizacao(personagem: string): OrganizacaoDoGrimorio {
  const guardada = naMemoria.get(personagem);
  if (guardada) return guardada;
  let o = organizacaoPadrao();
  try {
    const bruto = lerOpcao(PREFIXO + personagem);
    if (bruto) o = lerOrganizacao(JSON.parse(bruto));
  } catch { /* Sem armazenamento (ou estragado): começa do padrão. */ }
  naMemoria.set(personagem, o);
  return o;
}

export function gravarOrganizacao(personagem: string, o: OrganizacaoDoGrimorio): void {
  naMemoria.set(personagem, o);
  try { salvarOpcao(PREFIXO + personagem, JSON.stringify(o)); } catch { /* Armazenamento opcional. */ }
}

/** O que a barra lembra entre os redesenhos (a busca e a pasta em edição). */
export interface EstadoDoOrganizador {
  busca: string;
  /** 'nova': criando; o id de uma pasta: renomeando; null: nada. */
  editando: string | null;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe?: string, texto?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

function botao(texto: string, chave: string, aoClicar: () => void, classe = 'botao-cabecalho'): HTMLButtonElement {
  const b = el('button', classe, texto);
  b.type = 'button';
  b.dataset.chave = chave;
  b.addEventListener('click', aoClicar);
  return b;
}

function seletor<T extends string>(rotulo: string, chave: string, valores: readonly T[], atual: T, texto: (v: T) => string, aoMudar: (v: T) => void): HTMLLabelElement {
  const label = el('label', undefined, rotulo);
  const s = el('select');
  s.dataset.chave = chave;
  for (const v of valores) {
    const op = el('option', undefined, texto(v));
    op.value = v;
    op.selected = v === atual;
    s.append(op);
  }
  s.addEventListener('change', () => { aoMudar(s.value as T); });
  label.append(s);
  return label;
}

export interface OpcoesDoOrganizador {
  org: OrganizacaoDoGrimorio;
  estado: EstadoDoOrganizador;
  total: number;
  contagem: Map<string, number>;
  /** As skills conhecidas (para aceitar só elas no soltar). */
  conhecidas: ReadonlySet<string>;
  /** Grava e redesenha. */
  mudou: () => void;
  /** Só redesenha (a edição de pasta não se grava até confirmar). */
  redesenhar: () => void;
  /** Esconde as cartas que não batem com a busca. */
  filtrar: (termo: string) => void;
}

export function desenharOrganizador(o: OpcoesDoOrganizador): HTMLElement {
  const { org, estado } = o;
  const caixa = el('section', 'grimorio-organizar');
  caixa.setAttribute('aria-label', t('grimorio.organizar'));

  const linha = el('div', 'linha-organizar');
  const busca = el('input');
  busca.type = 'search';
  busca.maxLength = 40;
  busca.value = estado.busca;
  busca.placeholder = t('grimorio.buscar');
  busca.setAttribute('aria-label', t('grimorio.buscar'));
  busca.dataset.chave = 'grimorio-busca';
  // A busca filtra as cartas já desenhadas (redesenhar tiraria o foco do campo a cada letra).
  busca.addEventListener('input', () => {
    estado.busca = busca.value;
    o.filtrar(busca.value);
  });
  linha.append(
    busca,
    seletor(t('grimorio.agrupar'), 'grimorio-agrupar', AGRUPAMENTOS, org.agrupar, (v) => t(`grimorio.agrupar.${v}` as ChaveTexto), (v) => { org.agrupar = v; o.mudou(); }),
    seletor(t('grimorio.ordenar'), 'grimorio-ordenar', ORDENS, org.ordem, (v) => t(`grimorio.ordem.${v}` as ChaveTexto), (v) => { org.ordem = v; o.mudou(); }),
  );

  // As pastas: filtro, destino do arrastar e edição.
  const pastas = el('div', 'pastas-grimorio');
  pastas.setAttribute('role', 'group');
  pastas.setAttribute('aria-label', t('grimorio.pastas'));
  const chip = (rotulo: string, chave: string, filtro: string | null, n: number, destino: string | null | undefined) => {
    const b = botao('', chave, () => { org.filtro = org.filtro === filtro ? null : filtro; o.mudou(); }, 'pasta-grimorio');
    b.append(el('span', undefined, rotulo), el('span', 'contagem', String(n)));
    b.setAttribute('aria-pressed', String(org.filtro === filtro));
    if (destino !== undefined) {
      b.addEventListener('dragover', (ev) => { ev.preventDefault(); b.classList.add('destino-skill'); });
      b.addEventListener('dragleave', () => { b.classList.remove('destino-skill'); });
      b.addEventListener('drop', (ev) => {
        ev.preventDefault();
        b.classList.remove('destino-skill');
        const skill = ev.dataTransfer?.getData('text/plain') ?? '';
        if (!o.conhecidas.has(skill)) return;
        porNaPasta(org, skill, destino);
        o.mudou();
      });
    }
    return b;
  };
  pastas.append(chip(t('grimorio.todas'), 'pasta-todas', null, o.total, undefined));
  for (const p of org.pastas) pastas.append(chip(p.nome, `pasta-${p.id}`, p.id, o.contagem.get(p.id) ?? 0, p.id));
  if (org.pastas.length > 0) pastas.append(chip(t('grimorio.semPasta'), 'pasta-sem', SEM_PASTA, o.contagem.get(SEM_PASTA) ?? 0, null));

  const edicao = el('div', 'linha-organizar');
  const selecionada = org.pastas.find((p) => p.id === org.filtro);
  if (estado.editando) {
    const renomeando = org.pastas.find((p) => p.id === estado.editando);
    const form = el('form', 'linha-organizar');
    const nome = el('input');
    nome.type = 'text';
    nome.maxLength = MAX_NOME_PASTA;
    nome.value = renomeando?.nome ?? '';
    nome.placeholder = t('grimorio.nomePasta');
    nome.setAttribute('aria-label', t('grimorio.nomePasta'));
    nome.dataset.chave = 'grimorio-nome-pasta';
    const ok = el('button', 'botao-cabecalho', renomeando ? t('grimorio.salvarNome') : t('grimorio.criar'));
    ok.type = 'submit';
    const aviso = el('span', 'detalhe-item');
    aviso.setAttribute('role', 'status');
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const feito = renomeando ? renomearPasta(org, renomeando.id, nome.value) : criarPasta(org, nome.value) !== null;
      if (!feito) { aviso.textContent = t('grimorio.nomeInvalido'); return; }
      estado.editando = null;
      o.mudou();
    });
    form.append(nome, ok, botao(t('grimorio.cancelar'), 'pasta-cancelar', () => { estado.editando = null; o.redesenhar(); }), aviso);
    edicao.append(form);
    queueMicrotask(() => { if (nome.isConnected) nome.focus(); });
  } else {
    edicao.append(botao(t('grimorio.novaPasta'), 'pasta-nova', () => { estado.editando = 'nova'; o.redesenhar(); }));
    if (selecionada) {
      const i = org.pastas.indexOf(selecionada);
      const mover = (passo: -1 | 1, texto: string, chave: string) => {
        const b = botao(texto, chave, () => { moverPasta(org, selecionada.id, passo); o.mudou(); });
        b.disabled = passo < 0 ? i === 0 : i === org.pastas.length - 1;
        return b;
      };
      edicao.append(
        botao(t('grimorio.renomear'), 'pasta-renomear', () => { estado.editando = selecionada.id; o.redesenhar(); }),
        mover(-1, t('grimorio.moverEsquerda'), 'pasta-esquerda'),
        mover(1, t('grimorio.moverDireita'), 'pasta-direita'),
        botao(t('grimorio.apagarPasta', { nome: selecionada.nome }), 'pasta-apagar', () => { apagarPasta(org, selecionada.id); o.mudou(); }),
      );
    }
    if (org.pastas.length > 0) edicao.append(el('span', 'detalhe-item', t('grimorio.dicaArrastar')));
  }
  caixa.append(linha, pastas, edicao);
  return caixa;
}

/** A escolha da pasta na carta de uma skill conhecida. */
export function seletorDePasta(org: OrganizacaoDoGrimorio, skill: string, nome: string, mudou: () => void): HTMLElement | null {
  if (org.pastas.length === 0) return null;
  const label = el('label', 'pasta-da-carta', t('grimorio.pasta'));
  const s = el('select');
  s.dataset.chave = `pasta-de-${skill}`;
  s.setAttribute('aria-label', t('grimorio.pastaDe', { nome }));
  const nenhuma = el('option', undefined, t('grimorio.semPasta'));
  nenhuma.value = '';
  s.append(nenhuma);
  for (const p of org.pastas) {
    const op = el('option', undefined, p.nome);
    op.value = p.id;
    s.append(op);
  }
  s.value = org.daSkill[skill] ?? '';
  s.addEventListener('change', () => { porNaPasta(org, skill, s.value || null); mudou(); });
  label.append(s);
  return label;
}

export function rotuloDoGrupo(g: GrupoDoGrimorio): string {
  if ('texto' in g.rotulo) return g.rotulo.texto;
  return t(g.rotulo.chave as ChaveTexto, g.rotulo.grau ? { grau: g.rotulo.grau } : {});
}
