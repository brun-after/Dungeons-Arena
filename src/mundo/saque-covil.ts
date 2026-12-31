import type { EventoSimulacao } from '../core/eventos-simulacao';
import type { EntidadeId } from '../core/comandos';
import type { EstadoJogo } from '../core/estado';
import { buscarEntidade } from '../core/estado';
import { ticksDe } from '../core/tempo';
import { aleatorio, criarRng, hashTexto } from '../core/rng';
import type { Entidade } from '../entities/entidade';
import type { CovilDoMundo } from './reino';

// O dano mínimo é calculado sobre o combate inteiro, inclusive os participantes que saíram.
export function saqueDoCovil<S>(
  estado:EstadoJogo, covil:CovilDoMundo, chefeId:EntidadeId, contribuicaoMinPct:number,
  mapa:Map<EntidadeId,number>, falhas:ReadonlySet<EntidadeId>,
  sessao:(id:EntidadeId)=>S|undefined|null,
  conceder:(s:S, e:Entidade, desafio:boolean, exclusivo:boolean)=>void,
) {
  const total = [...mapa.values()].reduce((a,b)=>a+b,0);
  const minimo = total*contribuicaoMinPct/100;
  const grupoCaiu = [...mapa.keys()].some(k=>falhas.has(k));
  for (const [id,dano] of mapa) {
    const e=buscarEntidade(estado,id);
    const s=sessao(id);
    if (!e?.bolsa || !s || dano<minimo) continue;
    const rng=criarRng(hashTexto([covil.id,chefeId,id,estado.tick].join(':')));
    const desafio=!e.bolsa.desafiosCovil?.includes(covil.id) &&
      (covil.boss==='rei_goblin' ? !grupoCaiu : !falhas.has(id));
    if (desafio) (e.bolsa.desafiosCovil ??= []).push(covil.id);
    const trofeus=e.bolsa.trofeus ??= {};
    const exclusivo=aleatorio(rng)*100<covil.chanceDropPct;
    if (exclusivo) Reflect.deleteProperty(trofeus,covil.dropExclusivo);
    else trofeus[covil.dropExclusivo]=Math.min(6,(trofeus[covil.dropExclusivo] ?? 0)+(desafio?2:1));
    conceder(s,e,desafio,exclusivo);
  }
  const renascer=estado.tick+ticksDe(covil.renascerMin*60_000);
  for (const r of estado.respawns) if (r.id===chefeId) r.noTick=Math.max(r.noTick,renascer);
}

export function falhaNoDesafio(chefe:string, ev:EventoSimulacao, doChefe:(id:EntidadeId)=>boolean) {
  if (chefe==='bruxa_do_pantano') {
    return ev.t==='usouItem' && /^(pocao|elixir)_/.test(ev.itemId) ? ev.id : null;
  }
  if (chefe==='dragao_das_ruinas') {
    return ev.t==='impacto' && doChefe(ev.fonteId) && ev.habilidadeId==='chamar_pedras' && ev.dano>0 ? ev.alvoId : null;
  }
  return ev.t==='morreu' ? ev.id : null;
}
