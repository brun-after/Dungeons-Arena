import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao, MotivoHabilidade } from '../core/eventos-simulacao';
import { vivo, type Entidade } from '../entities/entidade';
import { emCombate } from './buffs';
import { daMaestria, maestrias, opcoesValidas } from './maestria-classe';

export function escolherMaestria(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, id: string, marco: number, opcao: number, saida: EventoSimulacao[]) {
  const recusar = (motivo: MotivoHabilidade) => {
    saida.push({ t: 'habilidadeRecusada', tick: estado.tick, id: e.id, habilidadeId: id, motivo });
    return false;
  };
  const c = daMaestria(ctx, e, id);
  if (!c || !maestrias.has(id)) return recusar('desconhecida');
  if (e.bolsa?.feridas?.[id]) return recusar('habilidade_ferida');
  const r = ctx.balance.maestriaClasse;
  const i = r.marcos.indexOf(marco);
  if (!ctx.modo.comandosDeRede.includes('escolherMaestria') || i < 0 || !Number.isInteger(opcao) || opcao < 1 || opcao > 3) return recusar('caminho_invalido');
  if (e.nivel < marco) return recusar('nivel_baixo');
  if (!vivo(e) || e.acao || e.canal || e.miraPrecisao || e.miraChuva || emCombate(estado, ctx, e)) return recusar('em_combate');
  c.maestria = opcoesValidas(r, e.nivel, c.maestria);
  c.maestria[i] = opcao;
  return true;
}
