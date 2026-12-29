import type { Entidade } from '../entities/entidade';
import { vivo } from '../entities/entidade';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import type { ContextoSimulacao } from '../core/contexto';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { podeFerir } from '../modos/relacao';
import { acaoBloqueada, aplicarEfeito } from './efeitos';
import { construirEfeito } from './registro-efeitos';
import { tiroLivre } from './linha-de-tiro';
import { ativasEquipadas } from '../progression/ativas-equipamento';

const rumos: Record<NonNullable<Entidade['olhando']>, [number, number]> = {
  N: [0,-1], NE: [1,-1], E: [1,0], SE: [1,1], S: [0,1], SO: [-1,1], O: [-1,0], NO: [-1,-1],
};
const marcado = (e: Entidade, tipo: string, tick: number, origem: string) => e.efeitos.some(f => f.origemId === origem && f.tipo === tipo && f.ateTick > tick);
const dist = (a: Entidade, b: Entidade) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** Só o id do poder cruza a rede. A direção, os alvos e a recarga são determinados pelo servidor. */
export function ativarItem(s: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, id: string, out: EventoSimulacao[]) {
  if (!vivo(j) || j.acao || j.interacao || !j.bolsa || acaoBloqueada(j, s.tick, 'magico') || (j.recargasItens?.[id] ?? 0) > s.tick) return false;
  const poder = ativasEquipadas(j, ctx).find(p => p.id === id);
  if (!poder) return false;
  const alvo = j.alvoSelecionado ? buscarEntidade(s, j.alvoSelecionado) : undefined;
  const f = poder.familia;
  const marca = f === 1 ? 'resfriado' : f === 2 ? 'eletrizado' : f === 3 ? 'envenenado' : 'sangrando';
  const candidatos = s.entidades.filter(e => e !== j && vivo(e) && dist(j, e) <= 6 && podeFerir(j, e, ctx.modo) && tiroLivre(s, ctx, j, e));
  const pontos: { x: number; y: number }[] = [];
  if (f === 0) {
    const [dx, dy]: [number, number] = alvo && candidatos.includes(alvo) ? [Math.sign(alvo.x - j.x), Math.sign(alvo.y - j.y)] : rumos[j.olhando ?? 'S'];
    if (!dx && !dy) return false;
    for (let i = 1; i <= 6; i++) {
      const p = { x: j.x + i * dx, y: j.y + i * dy };
      if (!tiroLivre(s, ctx, j, p)) break;
      pontos.push(p);
    }
    if (!pontos.length) return false;
    for (const e of candidatos) {
      if (pontos.some(p => p.x === e.x && p.y === e.y)) aplicarEfeito(s, ctx, e, construirEfeito('queimando', { valor: 5, duracaoMs: 4000 }), j, null, out);
    }
  } else {
    const alvos = candidatos.filter(e => marcado(e, marca, s.tick, j.id)).sort((a, b) => dist(j, a) - dist(j, b)).slice(0, 3);
    if (!alvos.length) return false;
    const atingidos = new Set(alvos);
    for (const e of alvos) {
      pontos.push({ x: e.x, y: e.y });
      e.efeitos = e.efeitos.filter(x => x.tipo !== marca || x.origemId !== j.id);
      aplicarEfeito(s, ctx, e, construirEfeito('dano_direto', { valor: f === 2 ? 12 : 7 }), j, null, out);
      if (f === 9) aplicarEfeito(s, ctx, j, construirEfeito('cura', { valor: 4 }), j, null, out);
      if (f !== 3 && f !== 1) continue;
      for (const vizinho of candidatos) {
        if (atingidos.size >= 9 || atingidos.has(vizinho) || dist(e, vizinho) > 2 || !tiroLivre(s, ctx, e, vizinho)) continue;
        atingidos.add(vizinho);
        aplicarEfeito(s, ctx, vizinho, f === 3 ? construirEfeito('envenenado', { valor: 2, pct: 10, duracaoMs: 3000 })
          : construirEfeito('resfriado', { pct: 25, duracaoMs: 2000 }), j, null, out);
        if (atingidos.size >= 9) break;
      }
    }
  }
  (j.recargasItens ??= {})[id] = s.tick + ticksDe(poder.recarga);
  out.push({ t: 'poderItem', tick: s.tick, id: j.id, familia: f, x: j.x, y: j.y, pontos });
  return true;
}
