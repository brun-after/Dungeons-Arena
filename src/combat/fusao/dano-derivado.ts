import { perfuraPorEstado } from '../perfuracao-placas';
import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { vivo, type Entidade } from '../../entities/entidade';
import { podeFerir } from '../../modos/relacao';
import { protecaoInicial } from '../ajustes-classes';
import { absorverEscudo, imuneADano, multiplicadorDanoRecebido } from '../efeitos';
import { registrarParticipacao } from '../participacao';
import { retirarVida } from '../reserva-necromante';

/** A fração do golpe já inclui os bônus do autor. Aplica as defesas do novo alvo
 * sem repetir crítico, estados, roubo de vida ou ganchos de um segundo golpe. */
export function aplicarDanoDerivado(st: EstadoJogo, ctx: ContextoSimulacao, atacante: Entidade, alvo: Entidade, dano: number, saida: EventoSimulacao[], limite = Infinity): number {
  const tick = st.tick;
  if (!vivo(alvo) || !podeFerir(atacante, alvo, ctx.modo) || imuneADano(alvo, tick)) return 0;
  const bruto = Math.min(limite, Math.round(dano * multiplicadorDanoRecebido(alvo, tick) * protecaoInicial(st, ctx, alvo, atacante)));
  if (bruto <= 0) return 0;
  const efetivo = retirarVida(alvo, absorverEscudo(alvo, bruto, tick), tick, st.rng, perfuraPorEstado(st, atacante, alvo), !!atacante.invocacao);
  if (efetivo > 0) {
    registrarParticipacao(alvo, atacante.id, tick, ctx);
    alvo.ultimoGolpe = null;
    saida.push({ t: 'efeitoResultado', tick, alvoId: alvo.id, origemId: atacante.id, tipo: 'dano_direto', dano: efetivo, cura: 0, mana: 0 });
  }
  return efetivo;
}
