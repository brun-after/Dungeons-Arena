// Os marcos da cartografia do Mundo (marco 53, 22/11/2026, D-203): o que ajuda o jogador a se achar no minimapa e no
// mapa do lugar. Portões nas passagens para as outras regiões, casinhas onde há casa, o prédio de cada serviço da vila
// (taverna, banco, mercado, ferraria, botica) com a sua cor e o seu sinal, a entrada das dungeons, as pedras de save e
// de portal, as fogueiras, o vendedor da noite e os ninhos das criaturas que guardam receitas. Tudo vem da fase e do estado (nada fixo por região). Desenho em
// canvas 2D, em vetor, do tamanho pedido.
// D-205 (25/11/2026, entrega visual da VPS): a saída das masmorras e as áreas de caça (os pontos de nascimento de
// verdade, agrupados por setor, com a faixa de nível), em losango; o mapa grande tem um índice clicável deles.

import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { Fase, TipoPredio } from '../world/fase';
import { ehDeAcampamento } from '../world/fogo-aceso';
import { REF_NOTURNO } from '../mundo/vila-noite';
import { t, type ChaveTexto } from '../i18n';
import { FONTE_DO_JOGO } from './runa-texto';
import type { EstadoMasmorra } from './entradas-mapa';

export type TipoDeMarco = 'mercador' | 'portao' | 'casa' | TipoPredio | 'masmorra' | 'pedra_save' | 'pedra_portal' | 'fogueira' | 'acampamento' | 'noturno' | 'ninho' | 'chefe' | 'saida' | 'caca';

// Silhueta com entrada aberta, compartilhada pelo canvas do terreno e pelo atlas SVG.
export const TRACADO_BARRACA = 'M -10 8 L -2 -8 L 4 -9 L 11 6 L 5 9 L -2 -3 L -6 8 Z';
export const AZUL_BARRACA = '#58baff';

export interface MarcoDoMapa {
  tipo: TipoDeMarco;
  x: number;
  y: number;
  /** O nome que o mapa grande escreve ao lado (os prédios e os portões). */
  rotulo?: string;
  progresso?: EstadoMasmorra | undefined;
}

/** Os marcos fixos da fase (mudam só com a fase): calcule uma vez. */
export function marcosDaFase(fase: Fase, nomeDoDestino: (lugar: string) => string | null = () => null): MarcoDoMapa[] {
  const marcos: MarcoDoMapa[] = [];
  for (const p of fase.passagens ?? []) {
    const nome = p.destino ? nomeDoDestino(p.destino) : null;
    marcos.push({ tipo: 'portao', x: (p.x0 + p.x1) / 2, y: (p.y0 + p.y1) / 2, ...(nome && { rotulo: nome }) });
  }
  for (const c of fase.telhados ?? []) {
    const x = c.x + (c.largura - 1) / 2;
    const y = c.y + (c.altura - 1) / 2;
    marcos.push(c.predio ? { tipo: c.predio, x, y, rotulo: t(`mapa.predio.${c.predio}` as ChaveTexto) } : { tipo: 'casa', x, y });
  }
  for (const n of fase.ninhos ?? []) marcos.push({ tipo: 'ninho', x: n.x, y: n.y, rotulo: t('mapa.marco.ninho', { nome: n.nome }) });
  if (fase.portaSaida) marcos.push({ tipo: 'saida', x: fase.portaSaida.x, y: fase.portaSaida.y, rotulo: t('mapa.marco.saida') });
  if (fase.portaRetorno) marcos.push({ tipo: 'saida', x: fase.portaRetorno.x, y: fase.portaRetorno.y, rotulo: t('mapa.marco.retorno') });
  return marcos;
}

/**
 * D-205: as áreas de caça das regiões abertas, pelos pontos de nascimento de verdade: agrupados em setores (um quarto
 * da largura), os de mais de um ponto viram um marco no ponto mais central, com a faixa de nível. No máximo 8, os
 * maiores; os chefes ficam de fora.
 */
export function marcosDeCaca(ctx: Pick<ContextoSimulacao, 'fase' | 'conteudo'>): MarcoDoMapa[] {
  if (!ctx.fase.exterior) return [];
  const setores = new Map<string, { x: number; y: number; nivel: number }[]>();
  const passo = Math.max(24, Math.ceil(ctx.fase.largura / 4));
  for (const p of ctx.fase.inimigos) {
    if (p.nivel === undefined || ctx.conteudo.presets.get(p.preset)?.arquetipo === 'boss') continue;
    const chave = `${String(Math.floor(p.x / passo))}:${String(Math.floor(p.y / passo))}`;
    const grupo = setores.get(chave) ?? [];
    grupo.push({ x: p.x, y: p.y, nivel: p.nivel });
    setores.set(chave, grupo);
  }
  return [...setores.values()].filter((g) => g.length > 1).sort((a, b) => b.length - a.length).slice(0, 8).map((grupo) => {
    const min = Math.min(...grupo.map((p) => p.nivel));
    const max = Math.max(...grupo.map((p) => p.nivel));
    const x = grupo.reduce((s, p) => s + p.x, 0) / grupo.length;
    const y = grupo.reduce((s, p) => s + p.y, 0) / grupo.length;
    const ponto = grupo.reduce((a, b) => (Math.hypot(a.x - x, a.y - y) <= Math.hypot(b.x - x, b.y - y) ? a : b));
    const faixa = min === max ? String(min) : `${String(min)}–${String(max)}`;
    return { tipo: 'caca', x: ponto.x, y: ponto.y, rotulo: t('mapa.marco.caca', { faixa }) };
  });
}

/** Os marcos que dependem do estado (as pedras, as fogueiras acesas, o vendedor que só vem à noite). */
export function marcosDoEstado(estado: EstadoJogo): MarcoDoMapa[] {
  const marcos: MarcoDoMapa[] = [];
  for (const o of estado.objetos) {
    if (o.tipo === 'fogueira' && ehDeAcampamento(o)) marcos.push({ tipo: 'acampamento', x: o.x, y: o.y, rotulo: t('mapa.marco.acampamento') });
    else if (o.tipo === 'pedra_save' || o.tipo === 'pedra_portal' || o.tipo === 'fogueira') marcos.push({ tipo: o.tipo, x: o.x, y: o.y });
    else if (o.tipo === 'loja' && o.ref === 'errante') marcos.push({ tipo:'mercador', x:o.x,y:o.y,rotulo:'Mercador ambulante' });
    else if (o.tipo === 'loja' && o.ref === REF_NOTURNO) marcos.push({ tipo: 'noturno', x: o.x, y: o.y, rotulo: t('mapa.predio.noturno') });
  }
  return marcos;
}

const COR_PREDIO: Readonly<Record<TipoPredio, string>> = {
  taverna: '#d98b3a',
  banco: '#9fb4c8',
  mercado: '#d65c5c',
  ferreiro: '#b0b0b0',
  alquimista: '#4fbf9f',
};

/** A cor do rótulo do marco no mapa grande. */
export function corDoMarco(tipo: TipoDeMarco): string {
  if (tipo in COR_PREDIO) return COR_PREDIO[tipo as TipoPredio];
  if (tipo === 'acampamento') return AZUL_BARRACA;
  if (tipo === 'portao') return '#ffd77a';
  if (tipo === 'noturno') return '#c9a0ff';
  if (tipo === 'ninho') return '#f3c598';
  if (tipo === 'chefe') return '#ffdc58';
  if (tipo === 'saida') return '#9af1d4';
  if (tipo === 'caca') return '#f0cc8c';
  return '#e6dccb';
}

/** Desenha o ícone com o centro em (x, y), cabendo num quadrado de lado `l` (px da tela). */
export function desenharMarco(g: CanvasRenderingContext2D, tipo: TipoDeMarco, x: number, y: number, l: number, corCamp?: string, progresso?: EstadoMasmorra): void {
  const h = l / 2;
  g.save();
  g.lineJoin = 'round';
  g.lineWidth = Math.max(1, l / 9);
  g.strokeStyle = '#12100c';
  if (tipo === 'saida' || tipo === 'caca') {
    // D-205: o losango com a seta (saída) ou o x (caça).
    g.fillStyle = corDoMarco(tipo);
    g.beginPath();
    g.moveTo(x, y - h); g.lineTo(x + h, y); g.lineTo(x, y + h); g.lineTo(x - h, y);
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#241719';
    if (tipo === 'saida') {
      // 26/11/2026 (D-067): a seta da saída em traços, sem pictograma.
      const s = h * 0.42;
      g.strokeStyle = '#241719';
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x - s, y + s); g.lineTo(x + s, y - s);
      g.moveTo(x - s * 0.1, y - s); g.lineTo(x + s, y - s); g.lineTo(x + s, y + s * 0.1);
      g.stroke();
    } else {
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${String(l * 0.67)}px "${FONTE_DO_JOGO}", Georgia, serif`;
      g.fillText('×', x, y);
    }
  } else if (tipo === 'portao') {
    // Dois pilares e o arco, em dourado.
    g.fillStyle = '#ffd77a';
    g.beginPath();
    g.moveTo(x - h, y + h);
    g.lineTo(x - h, y - h * 0.1);
    g.arc(x, y - h * 0.1, h, Math.PI, 0);
    g.lineTo(x + h, y + h);
    g.lineTo(x + h * 0.45, y + h);
    g.lineTo(x + h * 0.45, y);
    g.arc(x, y, h * 0.45, 0, Math.PI, true);
    g.lineTo(x - h * 0.45, y + h);
    g.closePath();
    g.fill();
    g.stroke();
  } else if (tipo in COR_PREDIO) {
    g.fillStyle = COR_PREDIO[tipo as TipoPredio];
    g.beginPath(); g.arc(x, y, h, 0, Math.PI * 2); g.fill(); g.stroke();
    sinalDoPredio(g, tipo as TipoPredio, x, y, h * .84);
  } else if (tipo === 'masmorra') {
    g.translate(x, y); g.scale(l / 20, l / 20);
    const montanha = new Path2D('M-11 8 L-6 -3 L-4 -2 L1 -10 L5 -4 L7 -5 L11 8 H5 Q0 -5 -5 8 Z');
    g.fillStyle = '#f8d49c'; g.stroke(montanha); g.fill(montanha);
    g.fillStyle = '#3c2a24';
    g.fill(new Path2D('M1 -7 L5 2 L1 0 Z'));
    if (progresso) {
      // Anel vazio, ponto cheio e visto continuam distintos mesmo sem cor.
      g.fillStyle = '#121b22';
      g.beginPath(); g.arc(9, -9, 7.5, 0, Math.PI * 2); g.fill();
      g.lineWidth = 2.5;
      if (progresso === 'vencida') {
        g.strokeStyle = '#77ffc1';
        g.lineCap = 'round';
        g.stroke(new Path2D('M5 -9 L8 -6 L13 -12'));
      } else {
        g.beginPath(); g.arc(9, -9, progresso === 'visitada' ? 5 : 4, 0, Math.PI * 2);
        if (progresso === 'visitada') { g.fillStyle = '#ffbe52'; g.fill(); }
        else { g.strokeStyle = '#d4e0ee'; g.stroke(); }
      }
    }
  } else if (tipo === 'pedra_save' || tipo === 'pedra_portal') {
    // O cristal: azul no save, violeta no portal.
    g.fillStyle = tipo === 'pedra_save' ? '#5cc8ff' : '#b77cff';
    g.beginPath();
    g.moveTo(x, y - h);
    g.lineTo(x + h * 0.6, y);
    g.lineTo(x, y + h);
    g.lineTo(x - h * 0.6, y);
    g.closePath();
    g.fill();
    g.stroke();
  } else if (tipo === 'acampamento') {
    g.translate(x, y);
    g.scale(l / 21, l / 21);
    const barraca = new Path2D(TRACADO_BARRACA);
    g.fillStyle = corCamp ?? AZUL_BARRACA;
    g.lineWidth = 2;
    g.stroke(barraca);
    g.fill(barraca);
  } else if (tipo === 'fogueira' || tipo === 'noturno') {
    // A chama (a lanterna do vendedor da noite, em lilás).
    g.fillStyle = tipo === 'fogueira' ? '#ff9a3c' : '#c9a0ff';
    g.beginPath();
    g.moveTo(x, y - h);
    g.quadraticCurveTo(x + h * 0.8, y, x, y + h * 0.8);
    g.quadraticCurveTo(x - h * 0.8, y, x, y - h);
    g.fill();
    g.stroke();
  } else if (tipo === 'chefe') {
    g.fillStyle = corDoMarco(tipo);
    g.beginPath();
    g.moveTo(x - h, y - h * .6);
    g.lineTo(x - h * .4, y - h * .12);
    g.lineTo(x, y - h);
    g.lineTo(x + h * .4, y - h * .12);
    g.lineTo(x + h, y - h * .6);
    g.lineTo(x + h * .72, y + h * .8);
    g.lineTo(x - h * .72, y + h * .8);
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#9b3020';
    g.beginPath(); g.arc(x, y + h * .33, h * .18, 0, Math.PI * 2); g.fill();
  } else if (tipo === 'ninho') {
    // O cesto e os ovos identificam um lugar fixo mesmo quando está desocupado.
    g.lineWidth = Math.max(1, l / 13);
    g.fillStyle = '#fff1cf';
    for (const dx of [-.35, .35]) {
      g.beginPath(); g.ellipse(x + dx * h, y - h * .2, h * .36, h * .55, dx, 0, Math.PI * 2);
      g.fill(); g.stroke();
    }
    g.fillStyle = '#bc7542';
    g.beginPath(); g.moveTo(x - h, y);
    g.quadraticCurveTo(x, y + .4 * h, x + h, y);
    g.bezierCurveTo(x + h * .85, y + h, x - h * .85, y + h, x - h, y);
    g.fill(); g.stroke();
  }
  g.restore();
}

/** O sinal de cada serviço na parede da casinha. */
function sinalDoPredio(g: CanvasRenderingContext2D, tipo: TipoPredio, x: number, y: number, r: number): void {
  g.fillStyle = '#2a1e14';
  g.strokeStyle = '#2a1e14';
  g.lineWidth = Math.max(1, r / 3);
  g.beginPath();
  if (tipo === 'taverna') {
    // A caneca.
    g.rect(x - r * 0.5, y - r * 0.6, r * 0.8, r * 1.1);
    g.fill();
    g.beginPath();
    g.arc(x + r * 0.35, y - r * 0.05, r * 0.35, -Math.PI / 2, Math.PI / 2);
    g.stroke();
  } else if (tipo === 'banco') {
    // A moeda.
    g.fillStyle = '#49331f';
    g.beginPath();
    g.arc(x, y, r * 0.6, 0, Math.PI * 2);
    g.fill();
  } else if (tipo === 'mercado') {
    // A balança.
    g.moveTo(x, y - r * 0.7);
    g.lineTo(x, y + r * 0.6);
    g.moveTo(x - r * 0.7, y - r * 0.4);
    g.lineTo(x + r * 0.7, y - r * 0.4);
    g.stroke();
  } else if (tipo === 'ferreiro') {
    // A bigorna.
    g.moveTo(x - r * 0.8, y - r * 0.4);
    g.lineTo(x + r * 0.8, y - r * 0.4);
    g.lineTo(x + r * 0.3, y + r * 0.1);
    g.lineTo(x + r * 0.4, y + r * 0.6);
    g.lineTo(x - r * 0.4, y + r * 0.6);
    g.lineTo(x - r * 0.3, y + r * 0.1);
    g.closePath();
    g.fill();
  } else {
    // O frasco.
    g.fillStyle = '#2f8f74';
    g.arc(x, y + r * 0.15, r * 0.55, 0, Math.PI * 2);
    g.fill();
    g.fillRect(x - r * 0.18, y - r * 0.75, r * 0.36, r * 0.5);
  }
}
