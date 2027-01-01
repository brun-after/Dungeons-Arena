// O diálogo do Portal temporário (09/11/2026, D-143): escolher a região (das descobertas; abre na da lápide, se ela
// ainda estiver marcada) e tocar no mapa do terreno o ponto da outra ponta; confirmar abre o portal. A sala confere
// tudo de novo (o item, a região, dungeon).

import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { t } from '../i18n';
import type { Reino } from '../mundo/reino';
import { destinosDosPortais } from '../mundo/destinos-portais';
import { buscaRegiao } from './busca-regiao';
import { mapaDoLugar } from './mapa-lugar';
import { botao, dialogo, paragrafo } from './mundo-dialogos';
import { lapideAtiva, type OrientacaoMundo } from './orientacao-mundo';
import { janelaComZoom } from './zoom-mapa';
import { niveisDoPortal } from './niveis-portal';

export interface OpcoesDoPortal {
  reino: Reino;
  lugar: string;
  historico: import('./entradas-mapa').HistoricoMapa;
  orientacao: OrientacaoMundo;
  idLocal: string;
  estado: () => EstadoJogo | null;
  /** Quantos Portais temporários há na mochila. */
  quantos: number;
  vilasFechadas?: readonly string[];
  /** O contexto (o terreno) de uma região; null se não der para montar. */
  ctxDe: (lugar: string) => Promise<ContextoSimulacao | null>;
  abrir: (lugar: string, x: number, y: number) => void;
}

export function abrirPortalTemporario(o: OpcoesDoPortal): void {
  if (document.querySelector('.mapa-expandido, .aviso-pergaminho')) return;
  const d = dialogo(t('mundo.portalT.titulo'), undefined, 'portal');
  // D-205 (25/11/2026): sem o item (ou fora de uma região), um aviso compacto em pergaminho, não o mapa inteiro.
  if (o.quantos <= 0 || !o.lugar.startsWith('regiao:')) {
    d.el.classList.add('aviso-pergaminho');
    d.corpo.append(paragrafo(t(o.quantos <= 0 ? 'mundo.portalT.semItem' : 'mundo.recusa.portal_dungeon')));
    return;
  }
  d.el.classList.add('mapa-expandido', 'portal-fragmentos');
  const ajuda = document.createElement('details');
  ajuda.className = 'ajuda-mapa';
  const resumo = document.createElement('summary');
  resumo.textContent = t('mundo.portalT.resumo', { n: o.quantos });
  ajuda.append(resumo, paragrafo(t('mundo.portalT.instrucoes')));
  const destinos = destinosDosPortais(o.reino, undefined, o.historico.descobertas, o.vilasFechadas ?? [], () => 0);
  const lapide = lapideAtiva(o.orientacao, Date.now());
  const rotulo = document.createElement('label');
  rotulo.className = 'campo-mundo';
  rotulo.textContent = t('mundo.portalT.regiao');
  const escolha = document.createElement('select');
  const resultados = document.createElement('div');
  resultados.className = 'resultados-regiao';
  resultados.hidden = true;
  const linhas: { nome: string; el: HTMLButtonElement }[] = [];
  for (const destino of destinos) {
    const op = document.createElement('option');
    op.value = destino.regiao.includes(':') ? destino.regiao : 'regiao:' + destino.regiao;
    op.textContent = (destino.preferida ? 'Preferencial · ' : '') + destino.nome + (lapide?.lugar === op.value ? ' · ' + t('mundo.lapide.nome') : '');
    if (destino.niveis) op.textContent += ' · ' + niveisDoPortal(destino.niveis);
    escolha.append(op);
    const el = botao(op.textContent, () => {
      campo.value = '';
      campo.dispatchEvent(new Event('input'));
      escolha.value = op.value;
      escolha.focus({ preventScroll: true });
      void montar();
    }, false, 'botao-cabecalho');
    resultados.append(el);
    linhas.push({ nome: destino.nome, el });
  }
  const { campo, vazio } = buscaRegiao(linhas, resultados);
  escolha.value = lapide && Array.from(escolha.options).some(op => op.value === lapide.lugar) ? lapide.lugar : o.lugar;
  rotulo.append(escolha);
  const status = paragrafo('', 'destino-mapa');
  status.setAttribute('role', 'status');
  const confirmar = document.createElement('button');
  confirmar.type = 'button';
  confirmar.className = 'botao-menu';
  confirmar.textContent = t('mundo.portalT.confirmar');
  const area = document.createElement('section');
  area.className = 'painel-cartografia';
  let ponto: { x: number; y: number } | null = null;
  const atualizar = () => {
    confirmar.disabled = !ponto;
    const nome = escolha.selectedOptions[0]?.textContent ?? '';
    const niveis = destinos[escolha.selectedIndex]?.niveis;
    status.textContent = ponto ? t('mundo.portalT.destino', { nome, x: ponto.x, y: ponto.y })
      : (niveis ? niveisDoPortal(niveis) + ' · ' : '') + t('mundo.portalT.toque');
  };
  let versao = 0;
  const montar = async () => {
    const pedido = ++versao;
    const lugar = escolha.value;
    ponto = lapide?.lugar === lugar ? { ...lapide.ponto } : null;
    atualizar();
    confirmar.disabled = true;
    area.replaceChildren();
    if (!lugar.startsWith('regiao:')) {
      ponto = { x: 0, y: 0 };
      confirmar.disabled = false;
      status.textContent = 'Destino: entrada de ' + (escolha.selectedOptions[0]?.textContent ?? lugar);
      return;
    }
    const ctx = await o.ctxDe(lugar);
    if (pedido !== versao || !area.isConnected) return;
    area.textContent = '';
    if (!ctx) {
      area.append(paragrafo(t('mundo.portalT.semMapa')));
    } else {
      const canvas = mapaDoLugar(ctx, lugar === o.lugar ? o.estado : () => null, o.idLocal, lugar, o.historico, o.orientacao, {
        escolher: (c) => { ponto = c; atualizar(); },
        escolhido: () => ponto,
      });
      const { janela, zoom } = janelaComZoom(canvas, d.el, { reduzir: t('mundo.mapa.reduzir'), ampliar: t('mundo.mapa.ampliar') });
      area.append(zoom, janela);
    }
    atualizar();
  };
  // A busca não altera o mapa nem gasta o portal. Só a escolha troca o destino.
  campo.addEventListener('input', () => {
    rotulo.hidden = status.hidden = area.hidden = confirmar.hidden = !!campo.value.trim();
  });
  campo.addEventListener('keydown', ev => {
    if (ev.key !== 'Enter' || ev.isComposing || resultados.hidden) return;
    ev.preventDefault();
    const opcoes = linhas.filter(linha => !linha.el.hidden);
    if (opcoes.length === 1) opcoes[0]?.el.click();
    else opcoes[0]?.el.focus();
  });
  escolha.addEventListener('change', () => { void montar(); });
  confirmar.addEventListener('click', () => {
    if (!ponto || campo.value.trim()) return;
    o.abrir(escolha.value, ponto.x, ponto.y);
    d.fechar();
  });
  d.corpo.append(ajuda, campo, vazio, resultados, rotulo, status, area, confirmar);
  void montar();
}
