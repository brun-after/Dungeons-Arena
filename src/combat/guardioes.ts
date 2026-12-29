import { avancar, desafio } from '../progression/desafios-oficios';
import { amuletoReage } from './passivas-utilitarias';
import { detectarMarcas } from './passivas-defesa';
import { resolverReserva } from './ressonancias-forja';
import { renovarCampos } from './campos-forja';
import { varrer } from './vigia-forja';
import type { Celula } from '../core/comandos';
import { buscarEntidade } from '../core/estado';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { podeAjudar, podeFerir } from '../modos/relacao';
import { emCombate } from '../progression/buffs';
import { obraVestida } from '../progression/vestes';
import { memoria, usar, type Cena } from './memoria-obra';
import { aplicarEfeito, anotarDeslocamento, movimentoBloqueado } from './efeitos';
import { empurrar, linhaAte, livreParaDeslocamento, reposicionar, terrenoParaDeslocamento } from './efeitos-instantaneos';
import { tiroLivre } from './linha-de-tiro';
import { agendar, distancia, sinal } from './pulsos-forja';
import { construirEfeito } from './registro-efeitos';

const ponto = (p: Celula) => ({ x:p.x, y:p.y });

function proteger({s,ctx,out}: Cena, j: Entidade, alvo: Entidade, valor: number) {
  aplicarEfeito(s,ctx,alvo,construirEfeito('escudo',{valor,duracaoMs:2000}),j,null,out);
}

export function ativaDeApoio(c: Cena, j: Entidade, alvo: Entidade | undefined, familia: number, recarga: number) {
  const { s,ctx,out } = c;
  const b = j.bolsa;
  if (!b) return false;
  const m = memoria(j);
  const id = 'poder_' + String(familia);
  if (familia === 57) {
    const inv = b.equipamento.anel;
    if (!inv || movimentoBloqueado(j,s.tick) || j.movimentoClasse?.modo) return false;
    const onde = m.marca;
    if (onde && onde.ate > s.tick && onde.fase === s.faseId && onde.item === inv.invId) {
      if (distancia(j,onde) > 6 || !livreParaDeslocamento(s,ctx,j,onde.x,onde.y) || !tiroLivre(s,ctx,j,onde,j)) return false;
      const caminho = linhaAte(j,onde);
      if (!caminho.length || !caminho.every(p => terrenoParaDeslocamento(s,ctx,j,p.x,p.y))) return false;
      const {x,y} = j;
      sinal(s,out,j,57,caminho);
      reposicionar(j,onde.x,onde.y);
      anotarDeslocamento(out,s.tick,j,x,y,j,'teleporte',ctx);
      if (emCombate(s,ctx,j) && avancar(j,'F57')) proteger(c,j,j,5);
      delete m.marca;
      return true;
    }
    if ((j.recargasItens?.[id] ?? 0) > s.tick) return false;
    m.marca = { ...ponto(j), fase:s.faseId, ate:s.tick+ticksDe(4000), item: inv.invId };
    sinal(s,out,j,57,[j]);
  } else {
    if (familia !== 59 || !alvo || alvo === j || !vivo(alvo) || !podeAjudar(j,alvo,ctx.modo) || distancia(j,alvo)>4 || !tiroLivre(s,ctx,j,alvo)) return false;
    m.elo = {id:alvo.id,vida:alvo.geracao,ate:s.tick+ticksDe(4000)};
    sinal(s,out,j,59,[alvo]);
  }
  (j.recargasItens ??= {})[id] = s.tick+ticksDe(recarga);
  return true;
}

export function curaDeApoio(c: Cena, j: Entidade, valor: number, externa: boolean) {
  const eq = j.bolsa?.equipamento;
  if (!eq || !vivo(j)) return;
  const {s,ctx,out} = c;
  const amuleto = obraVestida(ctx,eq.amuleto);
  if (amuleto === 'F60') {
    const m = memoria(j);
    m.sol = Math.min(3,(m.sol ?? 0)+1);
  }
  if (valor <= 0) return;
  if (eq.amuleto?.itemId.includes('sig_')) amuletoReage(c,j);
  if (amuleto === 'F59') {
    const elo = memoria(j).elo;
    if (elo && elo.ate > s.tick) {
      const a = buscarEntidade(s,elo.id);
      if (a && a.geracao === elo.vida && vivo(a) && distancia(j,a) <= 6 && podeAjudar(j,a,ctx.modo) && tiroLivre(s,ctx,j,a)) {
        aplicarEfeito(s,ctx,a,construirEfeito('cura',{valor:Math.max(1,Math.floor(valor/3))}),j,null,out);
        avancar(j,'F59');
        sinal(s,out,j,59,[a]);
      }
    }
  }
  if (!externa || obraVestida(ctx,eq.anel) !== 'F55') return;
  const aliado = s.entidades.filter(e => e !== j && vivo(e) && e.hp<e.hpMax && distancia(j,e)<=5 && podeAjudar(j,e,ctx.modo) && tiroLivre(s,ctx,j,e))
    .sort((a,b) => a.hp/a.hpMax-b.hp/b.hpMax)[0];
  if (!aliado || !usar(j,'F55',s.tick)) return;
  const m = memoria(j);
  m.alvoCura = aliado.id;
  m.vento = s.tick + ticksDe(3500);
  avancar(j,'F55');
  sinal(s,out,j,55,[aliado]);
}

export function sofrerNaArmadura(c: Cena, j: Entidade, valor: number) {
  const eq = j.bolsa?.equipamento;
  if (!eq || !vivo(j) || valor <= 0) return;
  const { s,ctx,out } = c;
  if (j.guardia?.placas && obraVestida(ctx,eq.corpo)==='F41') {
    j.guardia.placas--;
    if (avancar(j,'F41') && !j.guardia.placas) agendar(s,j,150,4,j,1,4);
  }
  if (obraVestida(ctx,eq.corpo) === 'F42') {
    const m = memoria(j);
    const recentes = (m.impactos ?? []).filter(a => a.tick > s.tick - ticksDe(5000));
    recentes.push({tick:s.tick,valor});
    if (recentes.reduce((n,a) => n+a.valor,0) >= j.hpMax/4 && usar(j,'F42',s.tick)) {
      m.frontal = s.tick+ticksDe(4000);
      sinal(s,out,j,42,[j]);
      recentes.length = 0;
    }
    m.impactos = recentes;
  }
  if (obraVestida(ctx,eq.capa) === 'F54' && j.hp<j.hpMax/4 && j.hp+valor>=j.hpMax/4 && usar(j,'F54',s.tick)) {
    memoria(j).aposCombate=true;
    memoria(j).espiritos = s.tick+ticksDe(4000);
    sinal(s,out,j,54,[j]);
  }
}

export function golpeDeApoio(c: Cena, j: Entidade, alvo: Entidade) {
  const eq = j.bolsa?.equipamento;
  if (!eq) return;
  const {s,ctx,out} = c;
  const luvas = obraVestida(ctx,eq.maos);
  if (j.guardia && j.guardia.vida !== j.geracao) delete j.guardia;
  if (luvas === 'F44' && j.guardia?.empurrao && vivo(alvo) && usar(j,'F44',s.tick)) {
    j.guardia.empurrao = false;
    const {x,y} = alvo;
    if (empurrar(s,ctx,alvo,j,1)) anotarDeslocamento(out,s.tick,alvo,x,y,j,'empurrao',ctx);
    else if (!terrenoParaDeslocamento(s,ctx,alvo,x+Math.sign(x-j.x),y+Math.sign(y-j.y)) && avancar(j,'F44')) agendar(s,j,180,2,alvo,1,3);
  }
  if (luvas === 'F43' && j.guardia?.raiz && !j.efeitos.some(e => e.tipo === 'enraizado' && e.ateTick > s.tick) && usar(j,'F43',s.tick)) {
    j.guardia.raiz = false;
    const alcance=avancar(j,'F43')?3:1;
    const amigo = s.entidades.find(e => e !== j && vivo(e) && distancia(j,e)<=alcance && tiroLivre(s,ctx,j,e) && podeAjudar(j,e,ctx.modo)
      && e.efeitos.some(f => f.tipo === 'enraizado' && f.ateTick > s.tick));
    if (amigo) amigo.efeitos = amigo.efeitos.filter(e => e.tipo !== 'enraizado');
    else aplicarEfeito(s,ctx,j,construirEfeito('acelerado',{pct:20,duracaoMs:1400}),j,null,out);
    sinal(s,out,j,43,[amigo ?? j]);
  }
  if (obraVestida(ctx,eq.amuleto) === 'F60' && j.guardia?.sol === 3 && usar(j,'F60',s.tick)) {
    j.guardia.sol = 0;
    const aliados = s.entidades.filter(e => vivo(e) && distancia(j,e)<=3 && podeAjudar(j,e,ctx.modo) && tiroLivre(s,ctx,j,e)).slice(0,6);
    const purifica=avancar(j,'F60',aliados.length);
    for (const a of aliados) {
      proteger(c,j,a,9);
      const b=purifica && a.efeitos.find(e=>e.ateTick>s.tick && ['envenenado','queimando','sangrando','resfriado','cego','confuso'].includes(e.tipo));
      if (b) b.ateTick=s.tick;
    }
    sinal(s,out,j,60,aliados);
  }
  if (obraVestida(ctx,eq.anel) === 'F56') {
    const m = memoria(j);
    const pontos = (m.trinca ?? []).filter(p => p.alvo !== alvo.id);
    pontos.push({...ponto(alvo),alvo:alvo.id});
    if (pontos.length<3 || !usar(j,'F56',s.tick)) { m.trinca = pontos.slice(-2); return; }
    delete m.trinca;
    const trilha: Celula[] = [];
    for (const [i,p] of pontos.entries()) {
      const q = pontos[(i+1)%3];
      if (!q || distancia(p,q)>10 || !tiroLivre(s,ctx,p,q,j)) return;
      trilha.push(...linhaAte(p,q));
    }
    if (avancar(j,'F56')) agendar(s,j,1200,56,j,0,4,{trilha});
    sinal(s,out,j,56,trilha);
    agendar(s,j,0,56,alvo,0,0,{tipo:'fio',trilha});
  }
}

export function passoGuardiao(c: Cena, j: Entidade) {
  const eq = j.bolsa?.equipamento;
  if (!eq) return;
  const {s,ctx,out} = c;
  const pernas = obraVestida(ctx,eq.pernas);
  const luvas = obraVestida(ctx,eq.maos);
  const pes = obraVestida(ctx,eq.pes);
  if (pernas === 'F46' || luvas === 'F44') {
    const m = memoria(j);
    const rumo = String(Math.sign(j.rumoX)) + ',' + String(Math.sign(j.rumoY));
    if (m.rumo !== rumo) {
      if (pernas==='F46' && m.rumo && emCombate(s,ctx,j) && avancar(j,'F46') && usar(j,'F46',s.tick)) {
        for (const e of s.entidades) if (e.ia?.alvoId===j.id && e.arquetipo!=='boss' && distancia(e,j)<=4 && tiroLivre(s,ctx,j,e)) e.ia.alvoId=null;
      }
      if (pernas === 'F46' && (m.passos ?? 0)>=5) m.botina = s.tick+ticksDe(2000);
      m.passos = 0;
      m.linhaReta = 0;
      m.rumo = rumo;
    }
    m.passos = Math.min(5,(m.passos ?? 0)+1);
    if (luvas === 'F44') {
      m.linhaReta = (m.linhaReta ?? 0)+1;
      if (m.linhaReta >= 4) { m.empurrao = true; m.linhaReta = 0; }
    }
  }
  if (pes === 'F50') {
    const m = memoria(j);
    const passos = m.rastro ?? [];
    if (passos.length>=8 && emCombate(s,ctx,j) && usar(j,'F50',s.tick)) {
      const trilha = passos.slice(desafio(j.bolsa,'F50').concluido?-5:-3);
      sinal(s,out,j,50,trilha);
      agendar(s,j,700,50,j,0,9,{trilha});
      delete m.rastro;
    } else m.rastro = [...passos,ponto(j)].slice(-8);
  }
  if (obraVestida(ctx,eq.anel) === 'F55' && (j.guardia?.vento ?? 0)>s.tick && j.guardia?.alvoCura) {
    const a = buscarEntidade(s,j.guardia.alvoCura);
    if (a && vivo(a) && distancia(j,a)<=1 && podeAjudar(j,a,ctx.modo) && desafio(j.bolsa,'F55').concluido) {
      proteger(c,j,a,4);
      proteger(c,j,j,4);
      delete j.guardia.vento;
    }
    if (a && vivo(a) && (a.x-j.x)*j.rumoX+(a.y-j.y)*j.rumoY>0) aplicarEfeito(s,ctx,j,construirEfeito('acelerado',{pct:15,duracaoMs:600}),j,null,out,false);
  }
  if (j.guardia) {
    j.guardia.imovel = s.tick;
    if (j.guardia.placas) j.guardia.placas--;
  }
}

export function repouso(c: Cena) {
  const {s,ctx,out} = c;
  if (s.tick%ticksDe(500)) return;
  for (const j of s.entidades) {
    if (!j.bolsa || !vivo(j)) continue;
    const eq = j.bolsa.equipamento;
    if (eq.cabeca?.itemId.includes('sig_')) detectarMarcas(c,j);
    if (j.guardia) renovarCampos(c,j);
    const g=j.guardia;
    if (g && g.vida===j.geracao) {
      if (g.estaca) {
        const a=s.entidades.find(e=>e!==j && !!e.bolsa && vivo(e) && distancia(j,e)<=1 && podeAjudar(j,e,ctx.modo));
        if (a && g.estaca>=s.tick) memoria(a).apoioEstaca=s.tick+ticksDe(3000);
        delete g.estaca;
      }
      if (g.frontal && g.frontal<=s.tick) {
        if (avancar(j,'F42')) {
          const amigo=s.entidades.find(e=>e!==j && vivo(e) && distancia(j,e)<=1 && podeAjudar(j,e,ctx.modo));
          if (amigo) proteger(c,j,amigo,6);
        }
        delete g.frontal;
      }
      if (g.aposCombate && !emCombate(s,ctx,j)) {
        if (avancar(j,'F54')) {
          const amigo=s.entidades.find(e=>e!==j && e.hp<e.hpMax && vivo(e) && distancia(j,e)<=5 && podeAjudar(j,e,ctx.modo) && tiroLivre(s,ctx,j,e));
          if (amigo) proteger(c,j,amigo,7);
        }
        delete g.aposCombate;
      }
      if (g.elo && g.elo.ate<=s.tick) {
        const a=buscarEntidade(s,g.elo.id);
        if (a && a.geracao===g.elo.vida && vivo(a) && distancia(j,a)<=6 && podeAjudar(j,a,ctx.modo) && desafio(j.bolsa,'F59').concluido) {
          for (const e of [j,a]) for (const ef of e.efeitos) if (ef.tipo==='resfriado' && ef.ateTick>s.tick) ef.ateTick=s.tick;
        }
        delete g.elo;
      }
    }
    if (j.guardia?.reserva) resolverReserva(c,j);
    if (j.guardia?.luz && j.guardia.luz.ate>s.tick && j.guardia.vida === j.geracao) {
      const alvo = buscarEntidade(s,j.guardia.luz.id);
      if (alvo && vivo(alvo) && alvo.invisivelAteTick<=s.tick && distancia(j,alvo)<=9 && tiroLivre(s,ctx,j,alvo)) sinal(s,out,j,7,[alvo]);
    }
    if ((j.guardia?.varredura ?? 0)>s.tick && obraVestida(ctx,eq.cabeca) === 'F38') varrer(c,j);
    const a = obraVestida(ctx,eq.corpo) === 'F41';
    const b = obraVestida(ctx,eq.amuleto) === 'F58';
    const elmo = obraVestida(ctx,eq.cabeca) === 'F37';
    if (!a && !b && !elmo) continue;
    const m = memoria(j);
    m.imovel ??= s.tick;
    if (s.tick-m.imovel < ticksDe(2000)) continue;
    if (a && (m.placas ?? 0)<3 && emCombate(s,ctx,j)) {
      m.placas = (m.placas ?? 0)+1;
      sinal(s,out,j,41,[j]);
    }
    if (b && !j.efeitos.some(e => e.tipo === 'escudo' && e.valor>0 && e.ateTick>s.tick) && (s.entidades.some(e => e !== j && vivo(e) && distancia(j,e)<=1 && podeAjudar(j,e,ctx.modo)) ||
      s.objetos.some(o => o.tipo === 'fogueira' && distancia(j,o)<=1))) proteger(c,j,j,4);
    if (elmo) {
      const inimigos = s.entidades.filter(e => e.ia && e.arquetipo !== 'boss' && (e.rumoX || e.rumoY) && distancia(j,e)<=6 &&
        vivo(e) && podeFerir(j,e,ctx.modo) && tiroLivre(s,ctx,j,e)).sort((x,y) => distancia(j,x)-distancia(j,y));
      const alvo=inimigos[0]?.id;
      if (alvo && alvo!==m.aproximacao) avancar(j,'F37');
      m.aproximacao=alvo??'';
      if (alvo) sinal(s,out,j,37,inimigos.slice(0,desafio(j.bolsa,'F37').concluido?2:1).map(e=>({x:j.x+Math.sign(e.x-j.x),y:j.y+Math.sign(e.y-j.y)})));
    }
  }
}
