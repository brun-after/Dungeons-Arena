// Campanha e Arena mostram toda a fase. O Mundo usa a janela circular do atlas, com a
// mesma projeção do mapa ampliado. Posições atualizadas a cada 100 ms ou 333 ms no toque.

import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { vivo, type Entidade } from '../entities/entidade';
import { chefeVisivel } from './anuncio-chefe';
import { ehChefeDaFase } from '../render/marca-de-chefe';
import { relacao } from '../modos/relacao';
import { alfaNoEscuro } from './visao-no-escuro';
import { t } from '../i18n';
import { tipoEm, type Fase } from '../world/fase';
import { reinoDoConteudo } from '../mundo/reino';
import { entradasDoMapa } from './entradas-mapa';
import { ligarZoomMapa, ligarArrastoDoMapa } from './zoom-mapa';
import { criarFundoDoMapa, janelaDoMapa } from './terreno-mapa';
import { aliadoDaParty, cidadesDoMapa, referenciasVivas, type ReferenciasMapa } from './referencias-mapa';
import { desenharIndicador, indicadores, marcarJogador } from './indicadores-mapa';
import { desenharMarco, marcosDaFase, marcosDoEstado } from './marcos-do-mapa';

// Marco 29 (D-128): o exterior do Mundo (mato, estrada, água e fachadas).
const COR_TERRENO: Readonly<Record<string, string>> = { piso: '#3a3546', saida: '#c98a1a', parede: '#15131b', mato: '#3d5a2e', estrada: '#7a6448', agua: '#2b5f86', fachada: '#5a4a3c' };

export interface Minimapa {
  elemento: HTMLCanvasElement;
  atualizar: (estado: EstadoJogo, agoraMs: number) => void;
}

function terrenoEmCanvas(fase: Fase): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = fase.largura;
  c.height = fase.altura;
  const g = c.getContext('2d');
  if (!g) return c;
  for (let y = 0; y < fase.altura; y++) {
    for (let x = 0; x < fase.largura; x++) {
      const cor = COR_TERRENO[tipoEm(fase, x, y)];
      if (!cor) continue;
      g.fillStyle = cor;
      g.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

export function marcadorDaEntidade(ctx: ContextoSimulacao, idLocal: string, e: Entidade, eu: Entidade | undefined, estado?: EstadoJogo): { cor: string; r: number; chefe?: boolean } | null {
    if (!vivo(e) || (e.arvore && e.arvore.modo !== 'perseguindo')) return null;
    if (estado && ehChefeDaFase(ctx, e) && eu && relacao(eu, e, ctx.modo) === 'hostil') {
      return chefeVisivel(ctx, estado, eu, e) ? { cor: '#f1c40f', r: 4, chefe: true } : null;
    }
    // Marco 44 (D-178): o inimigo que o escuro esconde também some do mapa.
    if (estado && alfaNoEscuro(ctx, estado, eu, e) < 0.5) return null;
    if (e.id === idLocal) return { cor: '#ffffff', r: 3 };
    // Marco 30 (30/10/2026, D-129): os do meu grupo do Mundo, em azul e maiores.
    if (eu?.grupo && e.grupo === eu.grupo) return { cor: '#3fa9f5', r: 3 };
    const rel = eu ? relacao(eu, e, ctx.modo) : 'hostil';
    if (e.invocacao && rel !== 'hostil') return { cor: '#b07ef0', r: 2 };
    if (rel === 'aliado' || rel === 'proprio') return { cor: '#27ae60', r: 2 };
    const ativo = e.ia?.modo === 'perseguindo' || e.arvore?.modo === 'perseguindo' || e.controlador !== 'ia';
    return { cor: '#e74c3c', r: ativo ? 3 : 2 };
}

export function criarMinimapa(ctx: ContextoSimulacao, idLocal: string, toque: boolean, destino?: () => { x: number; y: number } | null, refs?: ReferenciasMapa): Minimapa {
  const mundo = ctx.modo.id === 'mundo';
  const lado = mundo ? 152 : toque ? 90 : 120;
  const intervalo = toque ? 333 : 100;
  const canvas = document.createElement('canvas');
  canvas.className = 'minimapa';
  canvas.classList.toggle('minimapa-mundo', mundo);
  canvas.width = canvas.height = mundo ? lado * 2 : lado;
  canvas.setAttribute('aria-label', t('minimapa.rotulo'));
  canvas.setAttribute('role', 'img');
  const g = canvas.getContext('2d');
  const fase = ctx.fase;
  const fundo = mundo ? null : terrenoEmCanvas(fase);
  const terreno = criarFundoDoMapa(fase);
  const reino = refs ? reinoDoConteudo(ctx.conteudo) : null;
  const cidades = refs && reino ? cidadesDoMapa(reino, refs) : [];
  const escala = Math.min(lado / fase.largura, lado / fase.altura);
  const ox = (lado - fase.largura * escala) / 2;
  const oy = (lado - fase.altura * escala) / 2;
  let ultimo = -Infinity, zoom = 1;
  let sinais: ReturnType<typeof indicadores> = [];
  const desvio = { x: 0, y: 0 };
  let pintadaCom: Fase['ambientes'] | null = null;
  let descobertas = -1, progresso: ReferenciasMapa['historico']['masmorras'] | undefined;
  let marcosFixos: ReturnType<typeof marcosDaFase> = [];
  const andarTexto = fase.andar && fase.andar.total > 1 ? t('mundo.andarCurto', { numero: fase.andar.numero, total: fase.andar.total }) : '';
  if (mundo) {
    g?.scale(2, 2);
    ligarZoomMapa(canvas, fator => {
      zoom = Math.max(1, Math.min(4, zoom * fator));
      if (zoom <= 1) desvio.x = desvio.y = 0;
      ultimo = -Infinity;
    });
    ligarArrastoDoMapa(canvas, () => zoom > 1, (dx, dy) => {
      const limite = lado * .42;
      desvio.x = Math.max(-limite, Math.min(limite, desvio.x - dx / 2));
      desvio.y = Math.max(-limite, Math.min(limite, desvio.y - dy / 2));
      ultimo = -Infinity;
    });
    canvas.title = t('minimapa.arrastar');
    canvas.addEventListener('click', ev => {
      const r = canvas.getBoundingClientRect();
      const x = (ev.clientX - r.left) * lado / r.width, y = (ev.clientY - r.top) * lado / r.height;
      const aliado = sinais.find(i => i.alvo.tipo === 'aliado' && i.alvo.abrir && Math.hypot(i.x - x, i.y - y) <= i.lado * .75);
      if (aliado) { ev.stopImmediatePropagation(); aliado.alvo.abrir?.(); }
    });
  }

  return {
    elemento: canvas,
    atualizar: (estado, agoraMs) => {
      if (!g || canvas.hidden || agoraMs - ultimo < intervalo) return;
      ultimo = agoraMs;
      g.clearRect(0, 0, lado, lado);
      const eu = estado.entidades.find(e => e.id === idLocal);
      const base = eu ?? { x: fase.largura / 2, y: fase.altura / 2 };
      const k = zoom * 1.45;
      const mapa = janelaDoMapa({ x: base.x + (desvio.y + desvio.x / 2) / k, y: base.y + (desvio.y - desvio.x / 2) / k }, lado, lado, k);
      const projetar = mundo ? mapa.ponto : (x: number, y: number) => ({ x: ox + (x + .5) * escala, y: oy + (y + .5) * escala });
      const meio = lado / 2;
      const dentro = (p: { x: number; y: number }) => !mundo || (p.x - meio) ** 2 + (p.y - meio) ** 2 < (meio - 3) ** 2;
      const ponto = (x: number, y: number, r: number, cor: string) => {
        const p = projetar(x, y);
        if (!dentro(p)) return;
        g.fillStyle = cor;
        g.beginPath(); g.arc(p.x, p.y, r, 0, Math.PI * 2); g.fill();
      };
      g.save();
      if (mundo) {
        g.beginPath(); g.arc(meio, meio, meio - 1, 0, Math.PI * 2); g.clip();
        terreno(g, mapa, lado, lado);
        if (pintadaCom !== fase.ambientes || descobertas !== (refs?.historico.descobertas.length ?? -1) || progresso !== refs?.historico.masmorras) {
          marcosFixos = marcosDaFase(fase);
          if (refs && reino) marcosFixos.push(...entradasDoMapa(ctx, reino, refs.atlas, refs.lugar(), refs.historico));
          descobertas = refs?.historico.descobertas.length ?? -1;
          progresso = refs?.historico.masmorras;
          pintadaCom = fase.ambientes;
        }
        for (const m of [...marcosFixos, ...marcosDoEstado(estado)]) {
          if (m.tipo === 'acampamento' || m.tipo === 'casa' || m.tipo === 'noturno' || m.tipo === 'mercador') continue;
          const p = projetar(m.x, m.y);
          if (dentro(p)) desenharMarco(g, m.tipo, p.x, p.y, m.progresso ? 14 : m.tipo === 'ninho' ? 11 : 8, undefined, m.progresso);
        }
      } else if (fundo) {
        g.imageSmoothingEnabled = false;
        g.drawImage(fundo, ox, oy, fase.largura * escala, fase.altura * escala);
      }
      const volta = fase.portaRetorno;
      if (volta) ponto(volta.x, volta.y, 2.5, '#65d7ee');
      for (const p of fase.portasInternas) {
        ponto(p.a.x, p.a.y, 1.5, '#bb8fce');
        ponto(p.b.x, p.b.y, 1.5, '#bb8fce');
      }
      const alvo = destino?.();
      if (alvo && eu) {
        const a = projetar(eu.x, eu.y), b = projetar(alvo.x, alvo.y);
        g.strokeStyle = '#ffdc73'; g.lineWidth = 1.5; g.setLineDash([3, 3]);
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
        g.setLineDash([]); ponto(alvo.x, alvo.y, 3, '#ffdc73');
      }
      for (const o of estado.objetos) if (o.tipo === 'bau' && o.abertoTick === 0) ponto(o.x, o.y, 2, '#d4a017');
      for (const a of estado.armadilhas) if (a.runa || a.reveladaPara.includes(idLocal)) ponto(a.x, a.y, 1.5, '#e67e22');
      const chefes: Entidade[] = [];
      for (const e of estado.entidades) {
        if (e.id === idLocal || (refs && aliadoDaParty(eu, e)) || !dentro(projetar(e.x, e.y))) continue;
        const c = marcadorDaEntidade(ctx, idLocal, e, eu, estado);
        if (mundo && c?.chefe) chefes.push(e);
        else if (c) ponto(e.x, e.y, c.r, c.cor);
      }
      for (const e of chefes) {
        const p = projetar(e.x, e.y);
        desenharMarco(g, 'chefe', p.x, p.y - 6, 14);
      }
      if (mundo) {
        const vinheta = g.createRadialGradient(meio, meio, meio * .55, meio, meio, meio);
        vinheta.addColorStop(0, '#150f0900'); vinheta.addColorStop(1, '#150f0999');
        g.fillStyle = vinheta; g.fillRect(0, 0, lado, lado);
        g.strokeStyle = '#e7c389'; g.lineWidth = 1;
        g.beginPath(); g.arc(meio, meio, meio - 2, 0, Math.PI * 2); g.stroke();
        if (refs && eu) {
          const pontos = referenciasVivas(refs, estado, eu, cidades);
          sinais = indicadores(pontos, projetar, eu, lado, lado, refs.setas);
          for (const i of sinais) desenharIndicador(g, i);
        }
      }
      if (eu && mundo) marcarJogador(g, projetar(eu.x, eu.y), 4);
      else if (eu && vivo(eu)) ponto(eu.x, eu.y, 3, '#fff');
      if (andarTexto) {
        g.font = '600 10px sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3;
        g.strokeStyle = '#171217'; g.strokeText(andarTexto, meio, lado - 16);
        g.fillStyle = '#ffe1a0'; g.fillText(andarTexto, meio, lado - 16);
      }
      g.restore();
      canvas.dataset.atualizado = String(estado.tick);
    },
  };
}
