import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, novoId, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { fonteDaHabilidade } from '../../combat/acao';
import { acaoBloqueada } from '../../combat/efeitos';
import { chebyshev } from '../../combat/geometria';
import { habilidadeDoAtor } from '../../combat/perfil';
import { lancarProjetil } from '../../combat/projeteis';
import { celulaDeParada, pararMovimento } from '../../world/movimento';
import { emRefugio } from '../../world/refugio';
import { vivo, type Entidade } from '../entidade';
import { tracoDe } from './terreno';

/** Uma célula livre a um passo do dono da tocha. Ficar parado não recupera o fragmento por acidente. */
export function soltarFragmento(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, alvo: Entidade): void {
  if (e.preset !== 'breuzinho' || !vivo(e) || !vivo(alvo) || e.criatura?.fragmento
    || !alvo.efeitos.some(f => f.tipo === 'tocha' && f.ateTick > estado.tick)) return;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const x = alvo.x + dx, y = alvo.y + dy;
    if (e.x === x && e.y === y) continue;
    if (emRefugio(ctx.fase, x, y) || !celulaDeParada(alvo, x, y, estado, ctx) || !celulaDeParada(e, x, y, estado, ctx)) continue;
    (e.criatura ??= {}).fragmento = { x, y, alvoId: alvo.id, disputaTick: estado.tick + ticksDe(800), ateTick: estado.tick + ticksDe(5000) };
    pararMovimento(e);
    return;
  }
}

function disputarFragmento(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[]): void {
  const c = e.criatura, f = c?.fragmento;
  if (!c || !f) return;
  const alvo = buscarEntidade(estado, f.alvoId);
  const tocha = alvo?.efeitos.find(ef => ef.tipo === 'tocha' && ef.ateTick > estado.tick);
  const recuperado = !alvo || !vivo(alvo) || !tocha || estado.tick >= f.ateTick || chebyshev(alvo, f) === 0;
  if (!recuperado) {
    if (estado.tick < f.disputaTick || chebyshev(e, f) !== 0 || acaoBloqueada(e, estado.tick, 'magico')) return;
    const t = tracoDe(ctx, e, 'ladraoDeLuz');
    if (t) {
      tocha.ateTick = Math.max(estado.tick + 1, tocha.ateTick - ticksDe(t.roubaMs));
      saida.push({ t: 'efeitoResultado', tick: estado.tick, alvoId: alvo.id, origemId: e.id, tipo: 'apagar_luz', dano: 0, cura: 0, mana: 0 });
    }
  }
  delete c.fragmento;
  c.proximoFoleTick = estado.tick + ticksDe(4000);
  pararMovimento(e);
}

/** A segunda descarga usa a mira congelada do primeiro tiro e as colisões normais dos projéteis. */
export function atualizarDisputas(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[]): void {
  const c = e.criatura;
  if (!c) return;
  if (c.trilha?.some(p => p.ateTick <= estado.tick)) {
    c.trilha = c.trilha.filter(p => p.ateTick > estado.tick);
    if (!c.trilha.length) delete c.trilha;
  }
  if (c.fragmento) disputarFragmento(estado, ctx, e, saida);
  const r = c.repeticao;
  if (!r) return;
  if (!c.plantada || chebyshev(e, r.origem) > 0 || acaoBloqueada(e, estado.tick, 'magico')) {
    delete c.repeticao;
    c.plantada = false;
    c.proximoFoleTick = estado.tick + ticksDe(2000);
    return;
  }
  if (estado.tick < r.tick) return;
  delete c.repeticao;
  if (estado.tick !== r.tick) return;
  const hab = habilidadeDoAtor(ctx, e, 'raio_em_cadeia', estado.tick);
  if (!hab) return;
  const fonte = fonteDaHabilidade(e, ctx, estado.tick, hab);
  lancarProjetil(estado, e, hab, novoId(estado), { ...fonte, multDano: fonte.multDano * 1.5 }, r.mira, saida, r.origem);
}
