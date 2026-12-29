import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { vivo } from '../entities/entidade';
import { alcanceDe, alvoAtual, alvoOfensivoValido, iniciarAcao, recargaRestante } from './acao';
import { celulaOcupada, chebyshev } from './geometria';
import { acaoBloqueada } from './efeitos';
import { vizinhosDe } from '../entities/vizinhanca';
import { semLinha } from './linha-de-tiro';
import { habilidadeDoAtor } from './perfil';
import { ataqueAutomaticoPausado } from './pausa-automatica';

export function processarTirosDoBalanco(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  for (const e of estado.entidades) {
    if (e.movimentoClasse?.modo?.id !== 'chegada' || !vivo(e) || e.acao || e.miraChuva || e.miraPrecisao || e.canal ||
        !e.ataqueBasico || recargaRestante(estado, e.id, e.ataqueBasico) > 0 || ataqueAutomaticoPausado(estado, ctx, e)) continue;
    const hab = habilidadeDoAtor(ctx, e, e.ataqueBasico, estado.tick);
    if (!hab || acaoBloqueada(e, estado.tick, hab.tipoAtaque)) continue;
    const alcance = alcanceDe(ctx, e, hab, estado.tick);
    const origem = celulaOcupada(e);
    const atual = alvoAtual(estado, ctx, e);
    const podeMirar = (o: typeof e) => chebyshev(origem, celulaOcupada(o)) <= alcance && !semLinha(estado, ctx, e, hab, o, origem);
    const fixo = atual && podeMirar(atual) ? atual.id : null;
    if (!fixo && e.alvoTravado) continue;
    let melhor: { id: string; d: number } | null = null;
    for (const o of fixo ? [] : vizinhosDe(estado, origem.x, origem.y, alcance)) {
      if (o === e || !alvoOfensivoValido(estado, ctx, e, o)) continue;
      const d = chebyshev(origem, celulaOcupada(o));
      if ((!melhor || d < melhor.d || (d === melhor.d && o.id < melhor.id)) && podeMirar(o)) melhor = { id: o.id, d };
    }
    const alvo = fixo ?? melhor?.id;
    if (!alvo) continue;
    // Uma recusa automática não gera um aviso a cada tick.
    const tentativa: EventoSimulacao[] = [];
    if (iniciarAcao(estado, ctx, e, e.ataqueBasico, alvo, tentativa)) saida.push(...tentativa);
  }
}
