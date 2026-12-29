import { avancar, desafio } from '../progression/desafios-oficios';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { obraVestida } from '../progression/vestes';
import { podeAjudar, podeFerir } from '../modos/relacao';
import { revelarAoRedor } from '../world/armadilhas-ocultas';
import { resolverHabilidade } from './compilar-habilidade';
import { aplicarEfeito } from './efeitos';
import { linhaAte } from './efeitos-instantaneos';
import { memoria, usar, type Cena } from './memoria-obra';
import { tiroLivre } from './linha-de-tiro';
import { agendar, distancia, sinal } from './pulsos-forja';
import { construirEfeito } from './registro-efeitos';

export function varrer(c: Cena,j: Entidade) {
  const {s,ctx,out} = c;
  revelarAoRedor(s,ctx,j,j,5,out);
  // O elmo só denuncia criaturas comuns já ao alcance da linha de visão.
  for (const e of s.entidades) {
    if (e === j || !e.ia || e.bolsa || e.arquetipo === 'boss' || !vivo(e) || distancia(j,e)>5 || !podeFerir(j,e,ctx.modo) || !tiroLivre(s,ctx,j,e)) continue;
    if (e.invisivelAteTick > s.tick) {
      e.invisivelAteTick = s.tick;
      if (!j.guardia?.varreu && (j.guardia?.varredura??0)>s.tick && obraVestida(ctx,j.bolsa?.equipamento.cabeca)==='F38') {
        memoria(j).varreu=true;
        if (avancar(j,'F38')) sinal(s,out,j,38,[e]);
      }
    }
  }
  sinal(s,out,j,38,[j]);
}

export function registrarAlma(c: Cena, j: Entidade, chefe: boolean) {
  const {s,ctx,out} = c;
  const eq = j.bolsa?.equipamento;
  if (!eq || !vivo(j)) return;
  if (obraVestida(ctx,eq.cabeca) === 'F39' && (j.recargasItens?.F39 ?? 0)<=s.tick) {
    const m = memoria(j);
    m.coroa = (m.coroa ?? 0)+(chefe ? 1 : 3);
    if (m.coroa>=9 && usar(j,'F39',s.tick)) {
      m.coroa = 0;
      m.sentinelas = 2;
      m.rei = s.tick+ticksDe(5000);
      sinal(s,out,j,39,[j]);
    }
  }
  if (obraVestida(ctx,eq.arma_principal) === 'F16') {
    const m = memoria(j);
    m.cortejo = Math.min(12,(m.cortejo ?? 0)+(chefe ? 1 : 4));
  }
}

export function defenderComSentinela(s: EstadoJogo,ctx: ContextoSimulacao,j: Entidade,out: EventoSimulacao[]) {
  const m = j.guardia;
  if (!m?.sentinelas || m.vida !== j.geracao || (m.rei ?? 0)<=s.tick || obraVestida(ctx,j.bolsa?.equipamento.cabeca)!=='F39') return false;
  m.sentinelas--;
  if (avancar(j,'F39') && !m.sentinelas) {
    const aliado=s.entidades.filter(e=>e!==j && vivo(e) && podeAjudar(j,e,ctx.modo) && distancia(j,e)<=3 && tiroLivre(s,ctx,j,e)).sort((a,b)=>a.hp/a.hpMax-b.hp/b.hpMax)[0];
    if (aliado) aplicarEfeito(s,ctx,aliado,construirEfeito('escudo',{valor:7,duracaoMs:2500}),j,null,out);
  }
  sinal(s,out,j,39,[j]);
  return true;
}

export function disparoDaObra(c: Cena, j: Entidade, a: Entidade, ev: Extract<EventoSimulacao,{t:'impacto'}>) {
  const eq = j.bolsa?.equipamento;
  if (!eq || ev.dano<=0 || !vivo(j)) return;
  const {s,ctx,out} = c;
  if (a.arquetipo === 'boss') registrarAlma(c,j,true);
  const obra = obraVestida(ctx,eq.arma_principal);
  const aljava = obraVestida(ctx,eq.arma_secundaria) === 'F34';
  if (!aljava && obra !== 'F11' && obra !== 'F12') return;
  const h = resolverHabilidade(ctx,ev.chave);
  if (!h) return;
  const m = memoria(j);
  if (m.acao === ev.acaoId) return;
  m.acao = ev.acaoId;
  if (aljava && h.politicaImpacto === 'projetil') {
    m.tiros = (m.tiros ?? 0)+1;
    const de = m.anterior;
    if (de && m.tiros>=4 && distancia(de,a)<=10 && tiroLivre(s,ctx,de,a,j) && usar(j,'F34',s.tick)) {
      const trilha = [de,...linhaAte(de,a)];
      m.tiros = 0;
      sinal(s,out,j,34,trilha);
      for (let i=0; i<6; i++) agendar(s,j,500*i,34,a,0,0,{tipo:'ponte',trilha});
    }
    m.anterior = {x:a.x,y:a.y};
  }
  if (obra === 'F11') {
    if (m.movimento && m.movimento !== h.tipoAtaque) m.selo = true;
    m.movimento = h.tipoAtaque;
  }
  if (obra === 'F12' && h.tipoAtaque === 'magico' && !h.tags.includes('ultimate') && !h.tags.some(t => t.startsWith('invoca'))) {
    m.magias = (m.magias ?? 0)+1;
    if (m.magias>=3 && distancia(a,j)<=8 && usar(j,'F12',s.tick)) {
      m.magias = 0;
      const trilha = linhaAte(j,a);
      agendar(s,j,1000,12,a,0,Math.round((ev.danoEfetivo ?? ev.dano)*0.35),{trilha,obra:'F12'});
      sinal(s,out,j,112,[a]);
    }
  }
}

export function magiaNoBasico(c: Cena, j: Entidade, a: Entidade, id: string) {
  const {s,ctx,out} = c;
  if (id === 'F09' && (j.recargasItens?.lampada ?? 0)<=s.tick && vivo(a)) {
    (j.recargasItens ??= {}).lampada = s.tick + ticksDe(4000);
    revelarAoRedor(s,ctx,j,a,2,out);
    sinal(s,out,j,109,[a]);
    const m=memoria(j);
    if (!m.focos?.includes(a.id) && !desafio(j.bolsa,'F09').concluido) {
      m.focos=[...(m.focos??[]),a.id].slice(-20);
      avancar(j,'F09');
    }
    memoria(j).luz = {id:a.id,ate:s.tick+ticksDe(4000)};
  }
  if (id === 'F11' && j.guardia?.selo && usar(j,id,s.tick)) {
    j.guardia.selo = false;
    if (avancar(j,'F11') && j.guardia.alternou) agendar(s,j,600,11,a,1,4);
    j.guardia.alternou=!j.guardia.alternou;
    aplicarEfeito(s,ctx,a,construirEfeito('resfriado',{pct:25,duracaoMs:1800}),j,null,out);
    sinal(s,out,j,111,[a]);
  }
  if (id === 'F16' && j.guardia?.cortejo === 12 && distancia(a,j)<=9 && usar(j,id,s.tick)) {
    j.guardia.cortejo = 0;
    sinal(s,out,j,16,[a]);
    if (avancar(j,'F16')) agendar(s,j,600,6,a,1,0,{tipo:'reliquia'});
    const trilha = linhaAte(j,a);
    for (let i=0; i<3; i++) agendar(s,j,200*i,6,a,0,6,{trilha});
  }
}
