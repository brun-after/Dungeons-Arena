import type { Entidade } from '../entities/entidade';
import type { ContextoSimulacao } from '../core/contexto';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import { podeFerir } from '../modos/relacao';
import { aplicarEfeito, anotarDeslocamento } from './efeitos';
import { empurrar } from './efeitos-instantaneos';
import { construirEfeito } from './registro-efeitos';
import { vivo } from '../entities/entidade';

/** Executado só nos básicos que ferem. A contagem das mãos segue o básico selecionado em basicoDaVez. */
export function impactoDaForja(s: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, alvo: Entidade, golpe: string, saida: EventoSimulacao[]) {
  const equip = j.bolsa?.equipamento;
  if (!equip) return;
  const secundaria = golpe !== j.ataqueBasico && golpe === j.armas?.secundario;
  const inv = secundaria ? equip.arma_secundaria : equip.arma_principal;
  if (!inv || (!inv.itemId.includes('obra_') && !inv.itemId.includes('sig_'))) return;
  const p = ctx.conteudo.itens.get(inv.itemId);
  if (!p?.arma) return;
  const a = j.armas ??= { contador: 0, golpes: 0 };
  const chave = secundaria ? 'marcaSecundaria' : 'marcaPrincipal';
  const anterior = a[chave];
  const mesma = anterior?.item === inv.invId && anterior.peca === inv.itemId;
  const acertos = mesma ? anterior.acertos + 1 : 1;
  a[chave] = { item: inv.invId, peca: inv.itemId, alvo: alvo.id, acertos, x: alvo.x, y: alvo.y };
  if (p.obra === 'F01' && mesma && anterior.alvo !== alvo.id) {
    const outro = buscarEntidade(s, anterior.alvo);
    if (outro && vivo(outro) && podeFerir(j, outro, ctx.modo) && Math.max(Math.abs(j.x - outro.x), Math.abs(j.y - outro.y)) <= 3) {
      const { x, y } = outro;
      if (empurrar(s, ctx, outro, j, 1)) anotarDeslocamento(saida, s.tick, outro, x, y, j, 'empurrao', ctx);
    }
  }
  if (!p.inscricoes || !vivo(alvo)) return;
  for (const { familia, grau } of p.inscricoes) {
    const segundo = grau >= 2;
    const efeito = familia === 0 && acertos % 3 === 0 ? construirEfeito('queimando', { valor: segundo ? 3 : 1, duracaoMs: 2500 })
      : familia === 1 ? construirEfeito('resfriado', { pct: 10, duracaoMs: segundo && acertos % 2 === 0 ? 1800 : 900 })
      : familia === 2 ? construirEfeito('eletrizado', { duracaoMs: segundo ? 2500 : 1250 })
      : familia === 3 ? construirEfeito('envenenado', { valor: 1, pct: 10, duracaoMs: segundo ? 3500 : 2000 })
      : familia === 9 ? construirEfeito('sangrando', { valor: segundo && mesma && anterior.alvo === alvo.id && (anterior.x !== alvo.x || anterior.y !== alvo.y) ? 2 : 1, duracaoMs: 2000 })
      : null;
    if (efeito) aplicarEfeito(s, ctx, alvo, efeito, j, null, saida);
  }
}
