import type { Celula } from '../core/comandos';
import type { Projetil, EstadoJogo } from '../core/estado';
import type { ContextoSimulacao } from '../core/contexto';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { podeFerir } from '../modos/relacao';
import { entraNoFiltro, quantidadeAutomatica, receberLoot } from '../progression/filtro-loot';
import { obraVestida } from '../progression/vestes';
import { ehBasico } from './basico';
import { linhaAte } from './efeitos-instantaneos';
import { memoria, usar, type Cena } from './memoria-obra';
import { agendar, distancia, sinal } from './pulsos-forja';
import { tiroLivre } from './linha-de-tiro';

export function defesaAtiva(j: Entidade) {
  return !!(j.guardia?.parede || j.guardia?.lente);
}

export function bloquearTiro(c: Cena, defensores: Entidade[], p: Projetil, x: number, y: number) {
  const {s,ctx,out} = c;
  for (const j of defensores) {
    const m = j.guardia;
    if (!m || m.vida !== j.geracao || !vivo(j) || !podeFerir({id:p.donoId,equipe:p.equipeDono},j,ctx.modo)) continue;
    const pos = {x,y};
    const parede = m.parede;
    if (parede && parede.ate>s.tick && parede.cargas>0 && parede.pontos.some(q => q.x===x && q.y===y)) {
      if (parede.cargas === 1) delete m.parede;
      else m.parede = {...parede,cargas:parede.cargas-1};
      sinal(s,out,j,36,[pos]);
      return j.id;
    }
    if (m.lente && m.lente>s.tick && distancia(j,pos)<=1) {
      const dir = j.olhando ?? 'S';
      const dx = Number(dir.includes('E'))-Number(dir.includes('O'));
      const dy = Number(dir.includes('S'))-Number(dir.includes('N'));
      if (dx*p.dirX+dy*p.dirY>=0 || (x-j.x)*dx+(y-j.y)*dy<0) continue;
      delete m.lente;
      sinal(s,out,j,30,[pos]);
      return j.id;
    }
  }
  return null;
}

export function armaDoTiro(ctx: ContextoSimulacao,j: Entidade | undefined,p: Projetil) {
  const item = j?.bolsa?.equipamento.arma_principal;
  if (!j || !item?.itemId.includes('obra_') || !vivo(j) || !ehBasico(j,p.habilidadeId)) return;
  return obraVestida(ctx,item);
}

export function tiroEmCampo(s: EstadoJogo,ctx: ContextoSimulacao,j: Entidade,obra: string,p: Projetil,x: number,y: number,out: EventoSimulacao[]) {
  if (p.ativouObra) return;
  if (obra === 'F17' && p.var?.fase==='volta' && ctx.modo.objetosDeFase) {
    const o = s.objetos.find(a => a.x===x && a.y===y && a.tipo==='item' && a.autorDoDrop===j.id && !a.soPara && a.ref===null && a.valor>0);
    const item = o?.itemId && ctx.conteudo.itens.get(o.itemId);
    if (!o || !item || item.tipo!=='material' || !entraNoFiltro(ctx,j,item,null) || !quantidadeAutomatica(ctx,j,item,null,o.valor)) return;
    if (!receberLoot(ctx,j,item,1,null,s.tick,out,o.objetoId)) return;
    if (--o.valor===0) s.objetos.splice(s.objetos.indexOf(o),1);
    p.ativouObra = true;
    sinal(s,out,j,17,[o]);
  } else if (obra==='F07') {
    const lua = j.guardia?.lua;
    if (!lua || lua.ate<=s.tick || lua.x!==x || lua.y!==y) return;
    p.ativouObra = true;
    const fim = {x:x+Math.round(p.dirX*Math.min(4,p.restante)),y:y+Math.round(p.dirY*Math.min(4,p.restante))};
    if (!tiroLivre(s,ctx,lua,fim,j)) return;
    for (const k of [-1,1]) {
      const meio = {x:x+Math.round(1.5*p.dirX+k*p.dirY),y:y+Math.round(1.5*p.dirY-k*p.dirX)};
      if (!tiroLivre(s,ctx,lua,meio,j) || !tiroLivre(s,ctx,meio,fim,j)) continue;
      agendar(s,j,160,107,fim,0,4,{trilha:[...linhaAte(lua,meio),...linhaAte(meio,fim)]});
    }
  }
}

export function rebater(c: Cena,j: Entidade,p: Projetil,antes: Celula) {
  if (p.ativouObra || p.rota || p.perm) return false;
  const {s,ctx,out} = c;
  const alvo = s.entidades.filter(e => e!==j && vivo(e) && !p.atingidos.includes(e.id) && distancia(e,antes)<=3 &&
    distancia(e,antes)>0 && podeFerir(j,e,ctx.modo) && tiroLivre(s,ctx,antes,e,j)).sort((a,b) => distancia(a,antes)-distancia(b,antes))[0];
  if (!alvo || !usar(j,'F18',s.tick)) return false;
  const d = Math.hypot(alvo.x-antes.x,alvo.y-antes.y);
  p.x = antes.x;
  p.y = antes.y;
  p.dirX = (alvo.x-p.x)/d;
  p.dirY = (alvo.y-p.y)/d;
  p.restante = d;
  p.ativouObra = true;
  sinal(s,out,j,18,[antes,alvo]);
  return true;
}

export function guardarDisco(c: Cena,j: Entidade) {
  const m = memoria(j);
  const discos = (m.discos ?? []).filter(t => t>c.s.tick);
  m.discos = [...discos,c.s.tick+ticksDe(6000)].slice(-3);
  sinal(c.s,c.out,j,20,[j]);
}
