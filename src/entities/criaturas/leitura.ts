import type { ContextoSimulacao } from '../../core/contexto';
import { ticksDe } from '../../core/tempo';
import type { Entidade } from '../entidade';
import { guardaDoChefe, NIVEL, sobControle, veterano } from './postura';

export type RespostaDefensiva = 'aviso' | 'defendeu' | 'rompeu';
type Acerto = NonNullable<NonNullable<Entidade['ia']>['acertoVisto']>;
type Regra = ContextoSimulacao['balance']['veteranos']['leitura'];

/** O setor tem 120 graus. Não gira com a mira nem cobre a própria célula. */
function noSetor(setor: { dx: number; dy: number }, alvo: Entidade, fonte: Entidade) {
  const dx = fonte.px - alvo.px, dy = fonte.py - alvo.py;
  const produto = dx * setor.dx + dy * setor.dy;
  return produto > 0 && 4 * produto * produto >= (dx * dx + dy * dy) * (setor.dx * setor.dx + setor.dy * setor.dy);
}

function recente(a: Acerto | undefined, fonte: Entidade, acao: number, tick: number, r: Regra): a is Acerto {
  return !!a && a.autor === fonte.id && a.geracao === fonte.geracao && a.acao !== acao &&
    tick > a.tick && tick - a.tick <= ticksDe(r.memoriaMs);
}

/** Virar de costas sozinho não dá penetração a quem ficou parado. */
export function mudouDeFlanco(alvo: Entidade, fonte: Entidade, acao: number, tick: number, regra: Regra) {
  const a = alvo.ia?.acertoVisto;
  return recente(a, fonte, acao, tick, regra) && Math.hypot(fonte.px - a.x, fonte.py - a.y) >= 1 &&
    (fonte.px - alvo.px) * a.dx + (fonte.py - alvo.py) * a.dy < 0;
}

function indisponivel(e: Entidade, t: number) {
  const c = e.criatura;
  return (c?.guardaAte ?? 0) > t || (c?.brechaAte ?? 0) > t || (c?.moralAte ?? 0) > t ||
    (c?.expostoAteTick ?? 0) > t || (c?.coberturaAte ?? 0) > t || !!c?.canal ||
    (e.arquetipo === 'boss' && e.hp <= e.hpMax / 4) || sobControle(e,t) ||
    e.efeitos.some(f => f.ateTick > t && (f.tipo === 'exposto' || f.tipo === 'enraizado' || f.tipo === 'sem_movimento'));
}

export function encerrarLeitura(e: Entidade) {
  if (e.criatura) delete e.criatura.leitura;
  if (e.ia) delete e.ia.lendoGolpe;
}

export function revisarLeitura(e: Entidade, t: number) {
  const aviso = e.criatura?.leitura;
  if (aviso && (t >= aviso.ate || indisponivel(e,t))) encerrarLeitura(e);
}

/** Só responde a outra ação do atacante observado. Parceiros, ecos e servos não pagam por ela. */
export function respostaAoGolpe(alvo: Entidade, fonte: Entidade, acao: number, tick: number,
  preparado: boolean): 'rompeu' | 'defendeu' | undefined {
  const a = alvo.ia?.lendoGolpe, arco = alvo.criatura?.leitura;
  if (!a || !arco || a.autor !== fonte.id || a.geracao !== fonte.geracao || a.acao === acao ||
      tick >= arco.ate || indisponivel(alvo,tick)) return;
  if (preparado || !noSetor(arco,alvo,fonte)) return 'rompeu';
  return tick >= arco.ativaEm ? 'defendeu' : undefined;
}

/** Chamado apenas após perda de vida. Uma ação de vários impactos só ensina uma vez. */
export function aprenderComAcerto(ctx: ContextoSimulacao, alvo: Entidade, fonte: Entidade, acao: number,
  tick: number, preparado: boolean, resposta?: 'rompeu' | 'defendeu'): RespostaDefensiva | undefined {
  const ia = alvo.ia;
  if (!ia || !fonte.bolsa || fonte.invocacao || !veterano(ctx,alvo) || alvo.hp <= 0) return resposta;
  const r = ctx.balance.veteranos.leitura;
  const anterior = ia.acertoVisto;
  if (anterior?.autor === fonte.id && anterior.geracao === fonte.geracao && anterior.acao === acao) return resposta;
  const dx = fonte.px - alvo.px, dy = fonte.py - alvo.py;
  ia.acertoVisto = { autor: fonte.id, geracao: fonte.geracao, acao, tick, x: fonte.px, y: fonte.py, dx, dy, preparado };
  if (resposta === 'rompeu') {
    encerrarLeitura(alvo);
    const c = alvo.criatura ??= {};
    c.brechaAte = Math.max(c.brechaAte ?? 0, tick + ticksDe(r.brechaMs));
    return resposta;
  }
  const chefe = alvo.arquetipo === 'boss';
  if (resposta || preparado || !recente(anterior,fonte,acao,tick,r) || anterior.preparado ||
      (ia.novaLeituraEm ?? 0) > tick || !noSetor(anterior,alvo,fonte) || indisponivel(alvo,tick) ||
      (!chefe && alvo.nivel < NIVEL.formacao) ||
      (chefe && !guardaDoChefe(ctx.conteudo.presets.get(alvo.preset)?.chefe?.mecanica))) return resposta;
  const grau = Math.min(1, (alvo.nivel - NIVEL.leitura) / (NIVEL.mestre - NIVEL.leitura));
  const ativaEm = tick + ticksDe(r.avisoMs - (r.avisoMs - r.avisoMinMs) * grau);
  (alvo.criatura ??= {}).leitura = { dx, dy, ativaEm, ate: ativaEm + ticksDe(r.duracaoMs) };
  ia.lendoGolpe = { autor: fonte.id, geracao: fonte.geracao, acao };
  ia.novaLeituraEm = tick + ticksDe(r.intervaloMs);
  return 'aviso';
}
