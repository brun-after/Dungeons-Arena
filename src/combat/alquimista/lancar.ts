import { compreenderPorUso } from '../../progression/compreensao';
import { registrarUsoDaSkill } from '../../progression/vinculo';
import { habilidadeDoAtor } from '../perfil';
import type { ContextoSimulacao } from '../../core/contexto';
import type { Celula } from '../../core/comandos';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import { podeAjudar } from '../../modos/relacao';
import type { FonteDeDano } from '../dano';
import type { Habilidade } from '../habilidades';
import { criarBomba, detonarNoComando, manipular } from './bombas';
import { imbuir, beber } from './corpo';
import { explosao } from './impactos';
import { aplicarOficioNaBomba, retortaDe } from './oficio';
import { armarBombaDaVia, usoDaVia } from './vias';
import { alquimista, formulaDe, idFormula, PAVIO_ALIADO_MS, retorta, type Uso } from './tipos';

export function lancarFormula(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, h: Habilidade, fonte: FonteDeDano, mira: Celula, out: EventoSimulacao[], uso: Uso | undefined, combo: string | null) {
  const a = formulaDe(h.id);
  if (!a || !alquimista(e)) return false;
  const b = uso?.b;
  const aliado = uso?.aliado ? buscarEntidade(s, uso.aliado) : undefined;
  if (uso?.aliado && (!aliado || !vivo(aliado) || aliado === e || !podeAjudar(e, aliado, ctx.modo))) return true;
  // A confirmação conta uma ação. As duas fórmulas usadas avançam na progressão.
  if (b && e.bolsa) {
    const outra = habilidadeDoAtor(ctx,e,idFormula(b),s.tick);
    if (outra) {
      registrarUsoDaSkill(ctx,e.bolsa,outra,s.tick);
      compreenderPorUso(ctx,e,outra);
    }
  }
  const tanque = retorta(e);
  const modelo = retortaDe(ctx, e);
  const mult = (tanque.pressao >= 86 ? 1.25 : tanque.pressao >= 61 ? 1.12 : 1) * (b && modelo === 'destilacao' ? 1.16 : 1);
  const inicio = s.bombas?.length ?? 0;
  if (!usoDaVia(s, ctx, e, a, b, mira, aliado, !!uso?.beber, out, uso?.limiteBombas)) {
    if (uso?.beber) {
      delete tanque.mutacoes;
      beber(s, ctx, e, a, b, out);
    } else {
      const bomba = criarBomba(s, ctx, e, a, b, aliado ?? mira, uso?.limiteBombas);
      if (bomba) {
        bomba.fonte = { ...fonte, multDano: fonte.multDano * mult };
        if (combo) bomba.combo = combo;
        aplicarOficioNaBomba(s, ctx, e, bomba, combo);
        armarBombaDaVia(e,bomba);
        if (aliado) {
          imbuir(s, ctx, e, aliado, a, b);
          bomba.presa = aliado.id;
          bomba.aliadoXp = aliado.id;
          bomba.transportada = true;
          bomba.x = aliado.x;
          bomba.y = aliado.y;
          bomba.vx = bomba.vy = 0;
          bomba.chegada = s.tick;
          bomba.ateTick = s.tick + ticksDe(PAVIO_ALIADO_MS);
        }
      }
    }
  }
  if (uso?.comando === 'detonar') {
    for (const b of s.bombas?.slice(inicio) ?? []) if (b.donoId === e.id) detonarNoComando(s,b);
  } else if (uso?.comando) manipular(s,e,uso.comando === 'atrair',mira,inicio);
  tanque.pressao += Math.round((b ? 30 : 18) * (modelo === 'contencao' ? 0.75 : 1));
  if (tanque.pressao >= 100) {
    tanque.pressao = 0;
    tanque.rupturaAte = s.tick + ticksDe(1500);
    explosao(s, ctx, e, e, { a: 'fulminato' }, 2, 0.48, out);
  }
  return true;
}
