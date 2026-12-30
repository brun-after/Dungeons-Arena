import { alcanceDe, fonteDaHabilidade } from '../combat/acao';
import { multiplicadorDireto } from '../combat/ajustes-classes';
import { multiplicadorArma } from '../combat/basico';
import { estenderNoClima, multiplicadorClima } from '../combat/clima';
import { faixaDaFormula } from '../combat/dados';
import { multiplicadorDasPecas } from '../combat/efeitos-de-peca';
import { raioAreaDaEncarnacao } from '../combat/encarnacao-efeitos';
import { espacarSalva, ritmoDoCanal } from '../combat/entrega/cadencias';
import { fatorDaEntrega, planejarTiros } from '../combat/entrega/projetil';
import { areaVoa } from '../combat/entrega/tipos';
import { comPotencia } from '../combat/golpe';
import { reforcarEstado } from '../combat/modificadores-golpe';
import type { Habilidade } from '../combat/habilidades';
import { REGISTRO_EFEITOS } from '../combat/registro-efeitos';
import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';

export function alvoDaHabilidade(h: Habilidade) {
  if (h.passiva) return 'Passiva';
  const campo = h.efeitos.some(e => e.tipo === 'campo_veneno' || e.tipo === 'campo_cura' || e.tipo === 'rastro_dano'
    || (e.tipo === 'armadilha' && (e.lado ?? 1) > 1));
  if (campo || h.raioArea > 0 || h.tipoArea === 'linha' || h.entrega?.cadencia === 'feixe'
    || h.entrega?.marca === 'chao' || h.entrega?.permanencia === 'erupcao' || h.politicaAlvo === 'aliados') return 'Área';
  if (h.perfura || h.saltos?.quantidade || h.precisao?.forma === 'heranca' || h.precisao?.forma === 'corrente') return 'Vários alvos';
  if (h.politicaAlvo === 'proprio') return 'Em você';
  if (h.politicaAlvo === 'celula' && h.politicaImpacto === 'proprio') return 'No chão';
  return 'Alvo único';
}

// Um acerto normal, sem crítico, defesa, resistências, combos ou condições do alvo.
// Uma salva divide a rolagem entre os tiros. Nos canais, a referência é o primeiro pulso.
function parcela(ctx: ContextoSimulacao, h: Habilidade): number {
  const e = h.entrega;
  if (!e) return 1;
  const r = ctx.balance.entrega;
  if (e.cadencia === 'feixe') return r.feixe.pulsoPct / 100 * (e.sentido === 'volta' ? r.volta.danoPct / 100 : 1);
  const fator = fatorDaEntrega(e, r);
  if (e.cadencia === 'rajada') return fator * (ritmoDoCanal(h, r)?.partes?.[0] ?? r.rajada.pulsoPct) / 100;
  if (e.sentido === 'volta' || (h.politicaImpacto === 'area' && !areaVoa(e))) return fator;
  // A fração não depende da posição nem da dispersão do tiro.
  const tiros = planejarTiros(e, r, { x: 0, y: 0 }, { x: 1, y: 0 }, 0, h.raioArea);
  espacarSalva(h.id, tiros);
  return fator * (tiros[0]?.mult ?? 1);
}

function danoDaHabilidade(ctx: ContextoSimulacao, j: Entidade, h: Habilidade, f: ReturnType<typeof fonteDaHabilidade>): string {
  const formula = h.precisao?.toque ?? h.formulaDano;
  if (formula) {
    const fator = f.multDano * parcela(ctx, h) * multiplicadorArma(ctx, j, h) * multiplicadorClima(ctx, h.elemento)
      * multiplicadorDireto(ctx, j, h, false) * multiplicadorDasPecas(ctx, j, h);
    const dano = (n: number) => Math.max(1, Math.round((n * f.multRolagem + f.bonusAtributo) * fator));
    const faixa = faixaDaFormula(formula);
    const min = dano(faixa.min);
    const max = dano(faixa.max);
    const unidade = ritmoDoCanal(h, ctx.balance.entrega) ? 'no 1º pulso' : 'por acerto';
    return 'Dano ' + (min === max ? String(min) : `${min}–${max}`) + ' ' + unidade;
  }
  for (const e of h.efeitos) {
    const campo = e.tipo === 'campo_veneno';
    const efeito = campo && e.interno ? e.interno : e;
    const periodico = REGISTRO_EFEITOS[efeito.tipo].periodico === 'dano' || (campo && !e.interno);
    if (!periodico && efeito.tipo !== 'dano_direto' && efeito.tipo !== 'armadilha' && efeito.tipo !== 'rastro_dano') continue;
    if (!efeito.valor) continue;
    return 'Dano ' + String(efeito.valor) + (periodico ? ' por pulso' : efeito.tipo === 'armadilha' ? ' por ativação' : ' por acerto');
  }
  return 'Sem dano direto';
}

/** O mesmo raio no grimório e na barra, sem calcular dano a cada quadro da prévia. */
export function alcanceDaPrevia(ctx: ContextoSimulacao, j: Entidade, h: Habilidade, tick: number) {
  if (h.passiva) return 0;
  if (h.tipoArea === 'ao_redor' || h.tipoArea === 'cone') return raioAreaDaEncarnacao(ctx, j, h, tick).raioArea;
  return alvoDaHabilidade(h) === 'Em você' ? 0 : Math.floor(alcanceDe(ctx, j, h, tick));
}

export function resumoHabilidade(ctx: ContextoSimulacao, j: Entidade, h: Habilidade, tick: number) {
  const forma = h.politicaImpacto === 'area' ? raioAreaDaEncarnacao(ctx, j, h, tick) : h;
  const alvo = alvoDaHabilidade(forma);
  if (h.passiva) return { alvo, alcance: 0, distancia: '', dano: '', previa: h };
  const alcance = alcanceDaPrevia(ctx, j, h, tick);
  const distancia = alcance ? 'Alcance ' + String(alcance) + (alcance === 1 ? ' célula' : ' células') : 'Alcance pessoal';
  const fonte = fonteDaHabilidade(j, ctx, tick, h);
  const efeitos = h.efeitos.map(e => estenderNoClima(ctx, h, reforcarEstado(ctx, j, comPotencia(e, fonte.potencia))));
  const previa = { ...forma, alcanceCelulas: alcance, efeitos };
  return { alvo, alcance, distancia, dano: danoDaHabilidade(ctx, j, previa, fonte), previa };
}
export type ResumoHabilidade = ReturnType<typeof resumoHabilidade>;
