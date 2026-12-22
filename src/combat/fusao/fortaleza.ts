// 22/12/2026. A muralha fica na grade. A resistência das três placas acompanha
// o olhar atual do conjurador e só entra no cálculo dos impactos de projétil.
import type { Celula } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo, Projetil } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import { celulaOcupada } from '../geometria';
import { vetorDoOlhar } from '../orientacao';
import { sinalExtraordinario } from './extraordinarias';

function encerrar(st: EstadoJogo, ator: Entidade, saida: EventoSimulacao[]): void {
  delete ator.fortaleza;
  const centro = celulaOcupada(ator);
  sinalExtraordinario(saida, st.tick, ator, 'fortaleza', 'fim', centro, centro, 0);
}

export function iniciarFortaleza(st: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, habilidadeId: string, muralha: Celula, saida: EventoSimulacao[]): void {
  const r = ctx.balance.alquimia.extraordinarias.fortaleza;
  if (ator.fortaleza) encerrar(st, ator, saida);
  ator.fortaleza = {
    ateTick: st.tick + ticksDe(r.duracaoMs), habilidadeId, placas: r.placas,
    resistencia: Math.max(1, Math.round(ator.hpMax * r.vidaPct / 100)),
  };
  sinalExtraordinario(saida, st.tick, ator, 'fortaleza', 'inicio', celulaOcupada(ator), muralha, r.duracaoMs);
}

export function processarFortaleza(st: EstadoJogo, ator: Entidade, saida: EventoSimulacao[]): void {
  if (ator.fortaleza && (st.tick >= ator.fortaleza.ateTick || !vivo(ator))) encerrar(st, ator, saida);
}

/** Retorna o excesso que atravessou a guarda. Um impacto consome exatamente uma placa. */
export function absorverFortaleza(st: EstadoJogo, ctx: ContextoSimulacao, alvo: Entidade, p: Projetil, dano: number, saida: EventoSimulacao[]): number {
  const guarda = alvo.fortaleza;
  if (!guarda || guarda.ateTick <= st.tick || dano <= 0) return dano;
  const [ox, oy] = vetorDoOlhar(alvo);
  // Conta a direção de chegada da flecha, inclusive depois de um ricochete.
  const modulo = Math.hypot(p.dirX, p.dirY);
  if (!modulo) return dano;
  const cos = -(p.dirX * ox + p.dirY * oy) / (modulo * Math.hypot(ox, oy));
  const abertura = ctx.balance.alquimia.extraordinarias.fortaleza.anguloGraus;
  if (cos < Math.cos(abertura * Math.PI / 360) - 1e-9) return dano;
  const defendido = Math.min(dano, guarda.resistencia);
  guarda.resistencia -= defendido;
  guarda.placas--;
  const de = celulaOcupada(alvo);
  const direcao = { x: de.x - Math.round(p.dirX / modulo), y: de.y - Math.round(p.dirY / modulo) };
  sinalExtraordinario(saida, st.tick, alvo, 'fortaleza', 'impacto', de, direcao, 0);
  if (guarda.resistencia <= 0 || guarda.placas <= 0) encerrar(st, alvo, saida);
  return dano - defendido;
}
