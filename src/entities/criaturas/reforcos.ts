import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { vagasDeNpc, vizinhasLivres } from '../../combat/efeitos-fluxo';
import { celulaOcupada } from '../../combat/geometria';
import { podeFerir } from '../../modos/relacao';
import { reservaCelula } from '../../world/colisao';
import { posicionar, vivo, type Entidade } from '../entidade';
import { criarInimigo } from '../fabrica';
import { comecarPerseguicao, criarEstadoIa } from '../ia';
import { corpoDeInimigo, ritmoReforcos } from './placas-vida';
import { sobControle } from './postura';

// Criaturas móveis da mesma dimensão. Nunca chamar geradores de outras criaturas ou objetos de fase.
const escoltas: Record<string, readonly string[]> = {
  ignarea: ['goblin', 'vidraceiro'], umbralia: ['aranha', 'breuzinho'],
  hiemalia: ['orc', 'silente'], litia: ['arremessador', 'troll'],
  putrevia: ['vampiro', 'esporeiro'], halonia: ['cultista', 'penitente'],
  zefiria: ['lobo', 'velejador'], oniria: ['espelhante', 'runista_medroso'],
  fulguria: ['duende_saltador', 'zunzum'], sino: ['sino_raspa', 'sino_estalo'],
};

/** A escolta não integra a lista dos pilares, reféns e outros objetivos do chefe. */
export function chamarReforcos(estado: EstadoJogo, ctx: ContextoSimulacao, chefe: Entidade, saida: EventoSimulacao[]): void {
  if (!corpoDeInimigo(chefe) || chefe.arquetipo !== 'boss' || !vivo(chefe)) return;
  const c = chefe.criatura ??= {};
  const t = estado.tick;
  if (chefe.ia?.modo !== 'perseguindo' || !chefe.ia.alvoId) {
    delete c.proximoReforco;
    return;
  }
  if (c.proximoReforco !== undefined && t < c.proximoReforco) return;
  const ritmo = ritmoReforcos(chefe.nivel);
  if (c.proximoReforco === undefined) {
    c.proximoReforco = t + ticksDe(ritmo.primeiraMs);
    return;
  }
  const alvo = buscarEntidade(estado, chefe.ia.alvoId);
  c.proximoReforco = t + ticksDe(1000);
  if (!alvo || !vivo(alvo) || !podeFerir(chefe,alvo,ctx.modo) || sobControle(chefe,t) ||
      chefe.efeitos.some(f => f.tipo === 'silenciar' && f.ateTick > t)) return;
  const ativos = estado.entidades.filter(o => o.criatura?.reforcoDoChefe && o.criatura.donoId === chefe.id && vivo(o));
  const vagas = Math.min(ritmo.quantidade, ritmo.limite - ativos.length, vagasDeNpc(estado,ctx));
  if (vagas <= 0) return;
  const dimensao = ctx.conteudo.presets.get(chefe.preset)?.dimensao;
  const sino = chefe.id.startsWith('sino-') || chefe.preset.startsWith('sino_');
  const grupo = escoltas[sino ? 'sino' : dimensao ?? ''] ?? ['goblin'];
  const onda = c.ondasDeReforco ?? 0;
  const bruxo = !sino && dimensao && 'bruxo_' + dimensao;
  const chamarBruxo = bruxo && onda % 2 === 0 && ctx.conteudo.presets.has(bruxo) && !ativos.some(o => o.preset === bruxo);
  for (let i = 0; i < vagas; i++) {
    const especial = i === 0 && chamarBruxo;
    const id = especial ? bruxo : grupo[(c.reforcosChamados ?? 0) % grupo.length];
    const preset = id && ctx.conteudo.presets.get(id);
    if (!preset || preset.arquetipo === 'boss') break;
    const o = criarInimigo(preset, (sino ? 'sino-r' : 'ref-') + String(estado.proximoId++),
      chefe.x, chefe.y, ctx.balance, { nivel: chefe.nivel });
    o.equipe = chefe.equipe;
    if (chefe.expedicaoSino !== undefined) o.expedicaoSino = chefe.expedicaoSino;
    const lugar = vizinhasLivres(estado,ctx,o,celulaOcupada(chefe),chefe)
      .find(p => !estado.entidades.some(a => vivo(a) && reservaCelula(a,p.x,p.y)));
    if (!lugar) break;
    posicionar(o,lugar.x,lugar.y);
    o.xpBase = 0;
    o.criatura = { donoId: chefe.id, reforcoDoChefe: true, nascidoTick: t, someTick: t + ticksDe(24000) };
    estado.entidades.push(o);
    o.ia = criarEstadoIa(estado,o,ctx.balance.ia);
    comecarPerseguicao(estado,ctx,o,o.ia,alvo.id,saida);
    saida.push({ t: 'invocou', tick: t, donoId: chefe.id, id: o.id, x: o.x, y: o.y });
    if (!especial) c.reforcosChamados = (c.reforcosChamados ?? 0) + 1;
    c.ondasDeReforco = onda + 1;
    c.proximoReforco = t + ticksDe(ritmo.intervaloMs);
  }
}
