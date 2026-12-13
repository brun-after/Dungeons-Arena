// Frenesi do Guerreiro (marco 24, 24/10/2026, D-094): a fúria cheia liga, por 6 s, +20% de dano, +15% de velocidade do
// básico e a variante `frenesi` das skills de classe; a resistência contra grupos vai a zero. Encher a fúria também
// enche a ultimate. Números em balance.ajustesClasses.guerreiro.furia.frenesi.
// 13/12/2026 (D-224): a aura de ira. Cheia a barra, o Frenesi dura no mínimo `duracaoMs` e segue enquanto o Guerreiro
// está em combate; só termina `foraDeCombateMs` depois de ele sair (`sustentarFrenesi`, uma etapa do tick).

import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { emCombate } from '../progression/buffs';
import { cargaDaClasse } from './carga-ultimate';
import { aplicarEfeito, type OrigemDoEfeito } from './efeitos';
import { emFrenesi, marcarFrenesi } from './furia';
import { construirEfeito } from './registro-efeitos';
import { armarCostas } from './sintonia-guerreiro';

/** A barra acabou de encher: Frenesi e carga da ultimate. */
export function encherFuria(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, origem: OrigemDoEfeito, saida: EventoSimulacao[]): void {
  const r = ctx.balance.ajustesClasses.guerreiro.furia.frenesi;
  marcarFrenesi(ctx, e, estado.tick);
  aplicarEfeito(estado, ctx, e, construirEfeito('frenesi', { duracaoMs: r.duracaoMs, pct: r.danoPct }), origem, null, saida);
  cargaDaClasse(ctx, e, 'furiaCheia', estado.tick, saida);
  // Marco 24 (D-095): a sintonia da sombra deixa o próximo golpe como pelas costas.
  armarCostas(ctx, e, estado.tick);
}

/** 13/12/2026 (D-224): etapa do tick. Em combate, o Frenesi (a aura de ira) não acaba: o fim fica sempre adiante. */
export function sustentarFrenesi(estado: EstadoJogo, ctx: ContextoSimulacao): void {
  const resto = ticksDe(ctx.balance.ajustesClasses.guerreiro.furia.frenesi.foraDeCombateMs);
  for (const e of estado.entidades) {
    const f = e.furia;
    if (!f?.frenesiAteTick || !vivo(e) || !emFrenesi(e, estado.tick) || !emCombate(estado, ctx, e)) continue;
    const ate = estado.tick + resto;
    if (f.frenesiAteTick >= ate) continue;
    f.frenesiAteTick = ate;
    for (const x of e.efeitos) if (x.tipo === 'frenesi' && x.ateTick < ate) x.ateTick = ate;
  }
}
