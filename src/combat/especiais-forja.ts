import { avancar, alternarResultado, desafio } from '../progression/desafios-oficios';
import { buscarEntidade } from '../core/estado';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { podeFerir } from '../modos/relacao';
import { aplicarEfeito, anotarDeslocamento, movimentoBloqueado } from './efeitos';
import { contarInvocacoes, invocar, limiteDeInvocacoes, vagasDeNpc } from './efeitos-fluxo';
import { livreParaDeslocamento, reposicionar, terrenoParaDeslocamento } from './efeitos-instantaneos';
import { memoria, usar, type Cena } from './memoria-obra';
import { agendar, distancia, sinal } from './pulsos-forja';
import { construirEfeito } from './registro-efeitos';
import { recolherDestrocos } from './telecinese';
import { tiroLivre } from './linha-de-tiro';

export function basicoEspecial(c: Cena, j: Entidade, a: Entidade, id: string, dano: number) {
  const {s,ctx,out} = c;
  const m = memoria(j);
  if (id==='F21' && distancia(j,a)===1 && !movimentoBloqueado(j,s.tick) && !j.movimentoClasse?.modo) {
    const dx = j.x-a.x, dy = j.y-a.y;
    const lados = [-1,1].map(k => ({x:a.x+dy*k,y:a.y-dx*k}));
    const parede = [...lados,{x:a.x-dx,y:a.y-dy}].some(p => !terrenoParaDeslocamento(s,ctx,j,p.x,p.y));
    const onde = lados.find(p => distancia(j,p)===1 && livreParaDeslocamento(s,ctx,j,p.x,p.y) && tiroLivre(s,ctx,j,p,j));
    if (!parede || !onde || !usar(j,id,s.tick)) return;
    const {x,y} = j;
    reposicionar(j,onde.x,onde.y);
    anotarDeslocamento(out,s.tick,j,x,y,j,'avanco',ctx);
    if (avancar(j,'F21')) aplicarEfeito(s,ctx,a,construirEfeito('resfriado',{pct:14,duracaoMs:1500}),j,null,out);
    sinal(s,out,j,21,[onde]);
  }
  if (id==='F24') {
    const pet = m.pet && m.pet.ate>s.tick && buscarEntidade(s,m.pet.alvo);
    if (pet && vivo(pet) && pet.invocacao?.donoId===j.id && vivo(a) && distancia(pet,a)<=5 && tiroLivre(s,ctx,pet,a,j)) {
      pet.formaCorpo = j.formaCorpo ?? null;
      agendar(s,j,150,6,a,0,Math.round(dano*0.3),{alvo:a.id});
      return;
    }
    m.cacada = {alvo:a.id,n:m.cacada?.alvo===a.id ? m.cacada.n+1 : 1};
    if (m.cacada.n<4 || !vagasDeNpc(s,ctx) || contarInvocacoes(s,j.id)>=limiteDeInvocacoes(ctx,j) || !usar(j,id,s.tick)) return;
    const inicio = s.entidades.length;
    invocar(s,ctx,j,construirEfeito('invocar',{ref:'lobo_espiritual',valor:1,duracaoMs:4000}),out,undefined,j);
    const lobo = s.entidades[inicio];
    if (!lobo?.invocacao) return;
    lobo.invocacao.comportamento = 'isca';
    lobo.formaCorpo = j.formaCorpo ?? null;
    m.pet = {alvo:lobo.id,ate:s.tick+ticksDe(4000)};
    delete m.cacada;
    if (avancar(j,'F24')) agendar(s,j,500,6,{x:a.x+Math.sign(a.x-j.x),y:a.y+Math.sign(a.y-j.y)},0,4);
    sinal(s,out,j,24,[lobo]);
  }
  if (id==='F25' && (j.recargasItens?.orvalho ?? 0)<=s.tick) {
    const p = [{x:a.x-1,y:a.y},{x:a.x+1,y:a.y},{x:a.x,y:a.y-1},{x:a.x,y:a.y+1}].find(q => livreParaDeslocamento(s,ctx,j,q.x,q.y) && tiroLivre(s,ctx,j,q,j));
    if (!p) return;
    (j.recargasItens ??= {}).orvalho = s.tick+ticksDe(4000);
    agendar(s,j,0,13,p,0,0,{tipo:'orvalho'});
    if (desafio(j.bolsa,'F25').concluido) agendar(s,j,100,13,j,0,0,{tipo:'orvalho'});
    sinal(s,out,j,25,[p]);
  }
  if (id==='F27' && m.replica && m.replica.ate>s.tick) {
    if (distancia(j,m.replica)<=6 && tiroLivre(s,ctx,j,m.replica,j)) agendar(s,j,240,3,m.replica,1,Math.round(dano*0.5),{obra:'F27'});
    delete m.replica;
  }
  if (id==='F28') {
    const toxina = a.efeitos.find(f => f.origemId===j.id && f.ateTick>s.tick && ['queimando','resfriado','envenenado','sangrando'].includes(f.tipo));
    if ((m.residuos?.length ?? 0)<3) {
      m.residuos = [...(m.residuos ?? []),toxina?.tipo ?? 'envenenado'];
    } else if (usar(j,id,s.tick)) {
      const fim = m.residuos?.at(-1);
      if (m.residuos?.every(r => r===fim)) agendar(s,j,100,3,a,2,Math.max(1,Math.round(dano*0.25)));
      else {
        const outro = s.entidades.find(e => e!==j && e!==a && vivo(e) && podeFerir(j,e,ctx.modo) && distancia(a,e)<=3 && tiroLivre(s,ctx,a,e,j));
        if (outro) {
          const tipo = fim==='queimando' || fim==='resfriado' || fim==='sangrando' ? fim : 'envenenado';
          aplicarEfeito(s,ctx,outro,construirEfeito(tipo,{duracaoMs:1600,valor:2,pct:12}),j,null,out);
          sinal(s,out,j,28,[outro]);
        }
      }
      const mistura=new Set(m.residuos).size;
    alternarResultado(j,'F28',mistura===1);
      if (mistura===3 && desafio(j.bolsa,'F28').concluido) agendar(s,j,0,7,j,2,0,{tipo:'reliquia'});
      delete m.residuos;
    }
  }
  if (id==='F30') {
    m.pulsos = (m.pulsos ?? 0)+1;
    if (m.pulsos>=3 && usar(j,id,s.tick)) {
      m.pulsos = 0;
      m.lente = s.tick+ticksDe(3000);
      sinal(s,out,j,30,[j]);
    }
  }
  if (id==='F32' && (j.recargasItens?.F32 ?? 0)<=s.tick) {
    const origens = (m.nucleo ?? 0)>=5 ? undefined : recolherDestrocos(s,ctx,j,a,id,{minimo:1,limite:5-(m.nucleo ?? 0)});
    m.nucleo = Math.min(5,(m.nucleo ?? 0)+(origens?.reduce((n,o) => n+o.quantidade,0) ?? 1));
    m.pulsosNucleo = (m.pulsosNucleo ?? 0)+1;
    if (origens) sinal(s,out,j,32,origens);
    if (m.pulsosNucleo>=5 && usar(j,id,s.tick)) {
      for (let i=0;i<m.nucleo;i++) agendar(s,j,140*i,32,a,1,4);
      if (m.nucleo===5 && avancar(j,'F32')) agendar(s,j,800,32,a,2,4,{tipo:'espinho'});
      m.nucleo = 0;
      m.pulsosNucleo = 0;
    }
  }
}
