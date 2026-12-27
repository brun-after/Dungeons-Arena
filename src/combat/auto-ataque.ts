// O básico automático e a ultimate do par. Saiu de acao.ts em 26/12/2026 (D-251), pelo teto de linhas.

import { emMarcha } from './guerreiro/estado';
import { dentroDoAcampamento } from '../mundo/selos';
import type { Celula, EntidadeId } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { ordemRotativa } from '../world/colisao';
import { iniciarAcao, nadando, recargaRestante } from './acao';
import { alcanceDe } from './alcance';
import { descerAntesDaUltimate, teclaDaUltimate } from './artifice/maquina';
import { basicoDeAgora } from './artifice/teclas';
import { medidorCheio, ultimateDe } from './carga-ultimate';
import { celulaDoCirculoMirado } from './circulos';
import { acaoBloqueada, aplicarEfeito } from './efeitos';
import { celulaOcupada, chebyshev } from './geometria';
import { semLinha } from './linha-de-tiro';
import { motivoDoMovimento } from './movimento-classe';
import { habilidadeDoAtor } from './perfil';
import { basicoDaPosse } from './posse';
import { emViagem } from './posto-dos-mortos';
import { construirEfeito } from './registro-efeitos';
import { alvoAtual, autoAlvo } from './selecao-de-alvos';
import { simultaneo } from './tecnicas';

/**
 * Básico automático (§2.7) a cada 250 ms contra o alvo selecionado no alcance ou o perseguidor mais próximo.
 * Ajuste de 15/10/2026 (D-065): o alvo escolhido fica selecionado (não troca a cada golpe); travado, só ele —
 * fora do alcance, o automático espera em vez de bater em outro.
 */
export function processarAutoAtaque(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  if (estado.tick % Math.max(1, ticksDe(ctx.balance.combate.autoAtaqueMs)) !== 0) return;
  for (const ator of ordemRotativa(estado.entidades, estado.tick)) {
    if (emMarcha(ator) || ator.bonecoAte || ator.quedaPortal || ator.sono || emViagem(ator, estado.tick) || ator.movimentoClasse?.modo?.astral || (!ator.autoAtaque && !ator.posseId) || !vivo(ator) || ator.paralelo || (ator.acao && !simultaneo(ator, estado.tick)) || ator.canal || ator.miraChuva || ator.miraPrecisao || nadando(ctx, ator)) continue;
    if (ctx.modo.acampamento && dentroDoAcampamento(estado, ator)) continue;
    const basico = ator.invocacao ? basicoDaPosse(estado, ctx, ator) : ator.ataqueBasico;
    const hab = habilidadeDoAtor(ctx, ator, ator.invocacao ? basico : basicoDeAgora(ctx, ator));
    if (!hab || motivoDoMovimento(ator) || recargaRestante(estado, ator.id, basico) > 0 || acaoBloqueada(ator, estado.tick, hab.tipoAtaque)) {
      continue;
    }
    const alcance = alcanceDe(ctx, ator, hab, estado.tick);
    if (ator.posseId) {
      const perto = autoAlvo(estado, ctx, ator, alcance, e => !semLinha(estado, ctx, ator, hab, e));
      if (perto) iniciarAcao(estado, ctx, ator, basico, perto.id, saida);
      continue;
    }
    const circulo = celulaDoCirculoMirado(estado, ctx, ator); if (circulo) { if (chebyshev(celulaOcupada(ator), circulo) <= alcance) iniciarAcao(estado, ctx, ator, basico, circulo, saida); continue; } // D-215
    const atual = alvoAtual(estado, ctx, ator);
    // 06/11/2026 (D-135): atrás da parede, o alvo do básico de projétil está fora do alcance.
    const noAlcance = !!atual && chebyshev(celulaOcupada(ator), celulaOcupada(atual)) <= alcance && !semLinha(estado, ctx, ator, hab, atual);
    if (ator.alvoTravado && ator.alvoSelecionado) {
      if (atual && noAlcance) iniciarAcao(estado, ctx, ator, basico, atual.id, saida);
      continue;
    }
    const alvo = atual && noAlcance ? atual : autoAlvo(estado, ctx, ator, alcance, (e) => e.ia?.modo === 'perseguindo' && e.ia.alvoId === ator.id && !semLinha(estado, ctx, ator, hab, e));
    if (!alvo) continue;
    ator.alvoSelecionado = alvo.id;
    iniciarAcao(estado, ctx, ator, basico, alvo.id, saida);
  }
}
/**
 * Marco 24 (24/10/2026, D-094): a ultimate do par nas teclas 1 e 2. Recusada sem par ou com o medidor abaixo do
 * máximo; no mais, segue as regras de qualquer habilidade (alvo, alcance, ocupado). Começar zera o medidor.
 */
export function usarUltimate(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, alvo: EntidadeId | Celula | undefined, saida: EventoSimulacao[]): boolean {
  if (teclaDaUltimate(estado, ctx, ator, saida)) return false; // D-239: a máquina que já existe (sair, chamar, desistir).
  const u = ultimateDe(ctx, ator);
  const recusa = !u ? 'sem_ultimate' : !medidorCheio(ctx, ator) ? 'sem_carga' : null;
  if (recusa || !u) {
    saida.push({ t: 'acaoRecusada', tick: estado.tick, atorId: ator.id, habilidadeId: u?.id ?? '', motivo: recusa ?? 'sem_ultimate' });
    return false;
  }
  descerAntesDaUltimate(estado, ctx, ator, saida);
  if (!iniciarAcao(estado, ctx, ator, u.id, alvo, saida, true) || !ator.acao) return false;
  ator.cargaUltimate = 0;
  // Marco 59 (05/12/2026, D-214): o círculo abre e quem conjura não leva dano no primeiro segundo da ultimate.
  aplicarEfeito(estado, ctx, ator, construirEfeito('imune_dano', { duracaoMs: ctx.balance.ultimate.imuneMs }), { id: ator.id, x: ator.x, y: ator.y, habilidadeId: u.id }, null, saida);
  saida.push({ t: 'ultimateUsada', tick: estado.tick, id: ator.id, ultimateId: u.id, acaoId: ator.acao.acaoId });
  return true;
}
