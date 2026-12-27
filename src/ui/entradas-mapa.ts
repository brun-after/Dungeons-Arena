import type { ContextoSimulacao } from '../core/contexto';
import { t } from '../i18n';
import type { AtlasDoCliente } from '../mundo/atlas-cliente';
import type { ProgressoMasmorras } from '../mundo/avisos';
import { nomeDaEntrada, portaDa, type EstruturaDoMundo, type Reino } from '../mundo/reino';
import { desenharMarco, type MarcoDoMapa } from './marcos-do-mapa';

export interface HistoricoMapa {
  descobertas: string[];
  masmorras: ProgressoMasmorras;
}

export type EstadoMasmorra = 'inexplorada' | ProgressoMasmorras[string];

export function estadoDaEntrada(e: EstruturaDoMundo, historico: HistoricoMapa): EstadoMasmorra | undefined {
  if (e.destino.tipo === 'masmorra') return historico.masmorras[e.destino.id] ?? 'inexplorada';
  return undefined;
}

/** O mapa e o minimapa usam a frente da mesma escadaria, inclusive nas regiões vizinhas. */
export function entradasDoMapa(ctx: ContextoSimulacao, reino: Reino, atlas: AtlasDoCliente | null, lugar: string, historico: HistoricoMapa): MarcoDoMapa[] {
  const entradas: MarcoDoMapa[] = [];
  for (const r of reino.regioes) {
    const reg = atlas?.regioes.get(r.id);
    if (atlas ? !reg : lugar !== 'regiao:' + r.id) continue;
    const e0 = r.estruturas[0], f0 = ctx.fase.estruturas?.[0];
    const dx = reg ? reg.area.x + reg.area.dx : e0 && f0 ? f0.x - e0.x : 0;
    const dy = reg ? reg.area.y + reg.area.dy : e0 && f0 ? f0.y - e0.y : 0;
    for (const e of r.estruturas) {
      if (e.escondida && !historico.descobertas.includes(e.destino.tipo + ':' + e.destino.id)) continue;
      const p = portaDa(e).frente;
      entradas.push({ tipo: 'masmorra', x: p.x + dx, y: p.y + dy, progresso: estadoDaEntrada(e, historico),
        rotulo: nomeDaEntrada(reino, e, ctx.conteudo.dimensoes) });
    }
  }
  return entradas;
}

/** A mesma marca do terreno com a descrição por extenso, sem mudar o nome usado na rota. */
export function mostrarProgresso(botao: HTMLButtonElement, estado: EstadoMasmorra | undefined): void {
  if (!estado) return;
  const linha = document.createElement('span');
  linha.dataset.masmorra = estado;
  const icone = document.createElement('canvas');
  icone.width = icone.height = 48;
  icone.setAttribute('aria-hidden', 'true');
  const g = icone.getContext('2d');
  if (g) desenharMarco(g, 'masmorra', 20, 28, 32, undefined, estado);
  linha.append(icone, t(`mundo.mapa.masmorra.${estado}`));
  botao.append(linha);
}
