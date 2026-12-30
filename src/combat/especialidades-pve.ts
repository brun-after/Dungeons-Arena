import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import { ticksDe } from '../core/tempo';
import { sobControle, veterano } from '../entities/criaturas/postura';
import type { Entidade } from '../entities/entidade';
import { chebyshev } from './geometria';
import type { Habilidade } from './habilidades';

/** 30/12/2026. Só afeta impactos de jogadores contra veteranos em campanha e no mundo.
 * Não altera a ficha, os efeitos periódicos ou a curva de dano entre personagens.
 * Valores plenos no 30. Servos precisam de um dono presente e identificado. */
export function especialidadePve(estado: EstadoJogo, ctx: ContextoSimulacao, atacante: Entidade,
  alvo: Entidade, hab: Habilidade, secundario: boolean): number {
  if (!veterano(ctx,alvo)) return 1;
  const dono = atacante.invocacao ? buscarEntidade(estado,atacante.invocacao.donoId) : atacante;
  if (!dono?.bolsa || dono.nivel <= 20 || dono.equipe === alvo.equipe) return 1;
  const t = estado.tick;
  const chefe = alvo.arquetipo === 'boss';
  const abertura = (alvo.criatura?.brechaAte ?? 0) > t || (alvo.criatura?.expostoAteTick ?? 0) > t;
  const foco = dono.alvoSelecionado === alvo.id;
  const area = secundario || hab.raioArea > 0 || hab.politicaImpacto === 'area';
  const r = ctx.balance.veteranos.classes;
  const fator = (pct: number) => 1 + pct * Math.min(1,(dono.nivel-20)/r.rampaNiveis) / 100;
  const classe = dono.bolsa.classeId;
  if (atacante.invocacao && classe !== 'necromante' && classe !== 'tecnoartifice') return 1;
  switch (classe) {
    case 'guerreiro': {
      const perto = chebyshev(atacante,alvo) <= 1;
      if (perto && (abertura || (foco && sobControle(alvo,t)))) return fator(r.guerreiro.contatoPct);
      return area && !foco && !abertura ? fator(perto ? r.guerreiro.areaPertoPct : r.guerreiro.areaLongePct) : 1;
    }
    case 'mago': {
      if (abertura || sobControle(alvo,t)) return fator(r.mago.controlePct);
      // O último elemento que realmente feriu o alvo permite preparar a próxima magia.
      const ultimo = alvo.ia?.ameacas?.at(-1);
      if (ultimo?.elemento && hab.elemento && ultimo.elemento !== hab.elemento && t - ultimo.tick <= ticksDe(r.mago.janelaMs)) return fator(r.mago.alternanciaPct);
      return area && alvo.hp >= alvo.hpMax * r.mago.vidaAbertura ? fator(r.mago.aberturaPct) : 1;
    }
    case 'arqueiro':
      if (abertura || alvo.efeitos.some(f => f.tipo === 'marcado' && f.ateTick > t && f.origemId === dono.id)) return fator(r.arqueiro.marcaPct);
      if (hab.id === 'olho_de_aguia' || (area && !foco)) return fator(r.arqueiro.dispersaoPct);
      return 1;
    case 'necromante': {
      // O servo ganha ao seguir o foco. O mestre ganha ao continuar a ofensiva do seu servo.
      if (atacante.invocacao) return fator(foco ? r.necromante.servoFocoPct : r.necromante.servoPct);
      const assistido = alvo.participacao.some(p => p.id !== dono.id && t - p.tick < ticksDe(r.necromante.janelaMs)
        && buscarEntidade(estado,p.id)?.invocacao?.donoId === dono.id);
      if (assistido || abertura) return fator(r.necromante.assistenciaPct);
      return !chefe && hab.elemento === 'trevas' ? fator(r.necromante.trevasPct) : 1;
    }
    case 'alquimista':
      if (hab.tags.includes('reacao_retorta')) return fator(chefe ? r.alquimista.retortaChefePct : r.alquimista.retortaPct);
      return !chefe && hab.elemento === 'veneno' ? fator(r.alquimista.venenoPct) : 1;
    case 'aventureiro':
      if (!dono.formaCorpo) return 1;
      return fator(dono.formaDoador ? r.druida.quimeraPct : r.druida.formaPct);
    case 'tecnoartifice':
      if (chefe && (foco || atacante.invocacao?.tecno)) return fator(r.artifice.chefePct);
      return hab.id === 'construto_bobina' && !foco && !abertura ? fator(r.artifice.bobinaPct) : 1;
    default: return 1;
  }
}
