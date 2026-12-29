import { avancar, desafio } from '../progression/desafios-oficios';
import type { Celula } from '../core/comandos';
import { buscarEntidade } from '../core/estado';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { podeAjudar, podeFerir } from '../modos/relacao';
import { obraVestida } from '../progression/vestes';
import { aplicarEfeito, anotarDeslocamento, movimentoBloqueado } from './efeitos';
import { contarInvocacoes, invocar, limiteDeInvocacoes, vagasDeNpc } from './efeitos-fluxo';
import { linhaAte, livreParaDeslocamento, reposicionar, terrenoParaDeslocamento } from './efeitos-instantaneos';
import { memoria, type Cena } from './memoria-obra';
import { agendar, distancia, sinal, trilhaLivre } from './pulsos-forja';
import { tiroLivre } from './linha-de-tiro';
import { construirEfeito } from './registro-efeitos';

const especiais = new Set([107,114,20,23,27,31,35,36,53]);
export const campoDeItem = (id: number) => especiais.has(id);

export function chamariz(c: Cena,j: Entidade,onde: Celula,ms: number,escudo: boolean) {
  const {s,ctx,out} = c;
  if (!vagasDeNpc(s,ctx) || contarInvocacoes(s,j.id)>=limiteDeInvocacoes(ctx,j) || distancia(j,onde)>7 || !tiroLivre(s,ctx,j,onde,j)) return false;
  const inicio = s.entidades.length;
  invocar(s,ctx,j,construirEfeito('invocar',{ref:'eco_arcano',duracaoMs:ms,valor:1}),out,undefined,onde);
  const eco = s.entidades[inicio];
  if (!eco?.invocacao) return false;
  memoria(j).isca = eco.id;
  delete memoria(j).distracao;
  if (escudo) aplicarEfeito(s,ctx,eco,construirEfeito('intercepta',{valor:1,duracaoMs:ms}),j,null,out);
  sinal(s,out,j,6,[eco]);
  return true;
}

export function lancarCampo(c: Cena, j: Entidade, alvo: Entidade | undefined, f: number, [dx,dy]: [number,number]) {
  const {s,ctx,out} = c;
  const m = memoria(j);
  const lado = (d: number,k=0) => ({x:j.x+dx*d-dy*k,y:j.y+dy*d+dx*k});
  const livre = (p:Celula) => terrenoParaDeslocamento(s,ctx,j,p.x,p.y) && tiroLivre(s,ctx,j,p,j);
  const centro = (raio:number) => trilhaLivre(s,ctx,j,lado(raio),raio).at(-1);
  const ate = (ms:number) => s.tick+ticksDe(ms);
  let sinais: Celula[];
  if (f===107 || f===114 || f===31) {
    const alcance = f===107 ? 6 : f===31 ? 4 : 5;
    const p = centro(alcance);
    if (!p || !livre(p)) return false;
    if (f===107) m.lua = {...p,ate:ate(4000)};
    if (f===114) m.farol = {...p,ate:ate(3000)};
    if (f===31) m.satelite = {...p,ate:ate(5000),par:false};
    sinais = [p];
  } else if (f===36) {
    sinais = [-2,-1,0,1,2].map(k => lado(1,k)).filter(livre);
    if (!sinais.length) return false;
    if (desafio(j.bolsa,'F36').concluido) sinais.push(...[lado(0,2),lado(0,-2)].filter(livre));
    m.parede = {pontos:sinais,ate:ate(4000),cargas:5};
  } else if (f===20) {
    const discos = m.discos?.filter(t => t>s.tick);
    if (!discos?.length) return false;
    const onde = alvo && vivo(alvo) && distancia(j,alvo)<=6 && podeFerir(j,alvo,ctx.modo) && tiroLivre(s,ctx,j,alvo)
      ? alvo : centro(6);
    if (!onde) return false;
    for (let i=0;i<discos.length;i++) {
      const curva = lado(2,[1,-1,0][i] ?? 0);
      const trilha = livre(curva) && tiroLivre(s,ctx,curva,onde,j) ? [...linhaAte(j,curva),...linhaAte(curva,onde)] : linhaAte(j,onde);
      agendar(s,j,160*(i+1),20,onde,0,7,{trilha,...(discos.length===3 && {obra:'F20',inicio:s.tick})});
      if (desafio(j.bolsa,'F20').concluido) agendar(s,j,900+100*i,20,onde,0,3,{tipo:'volta'});
    }
    delete m.discos;
    sinais = [onde];
  } else if (f===27) {
    const p = centro(3);
    if (!p) return false;
    m.replica = {...p,ate:ate(8000)};
    sinais = [p];
  } else if (f===35) {
    if (!vagasDeNpc(s,ctx) || contarInvocacoes(s,j.id)>=limiteDeInvocacoes(ctx,j)) return false;
    const p = centro(5);
    if (!p || !livre(p)) return false;
    m.viuva = {...p,em:ate(1000)};
    sinais = [p];
  } else if (f===23 || f===53) {
    if (movimentoBloqueado(j,s.tick) || j.movimentoClasse?.modo) return false;
    const p = f===23 ? centro(3) : [lado(0,1),lado(0,-1)].find(livre);
    if (!p || !livreParaDeslocamento(s,ctx,j,p.x,p.y)) return false;
    const {x,y} = j;
    reposicionar(j,p.x,p.y);
    if (!chamariz(c,j,{x,y},3000,f===53)) { reposicionar(j,x,y); return false; }
    m.distracao=f===53?'F53':'F23';
    if (f===23 && desafio(j.bolsa,'F23').concluido) agendar(s,j,250,6,{x,y},0,5,{trilha:linhaAte({x,y},j)});
    anotarDeslocamento(out,s.tick,j,x,y,j,'avanco',ctx);
    sinais = [{x,y},p];
  } else return false;
  sinal(s,out,j,f,sinais);
  return true;
}

// Apenas campos ativos. As ilusões seguem as regras usuais de invocação e expiração.
export function renovarCampos(c: Cena,j: Entidade) {
  const {s,ctx,out} = c;
  const m = j.guardia;
  if (!m || m.vida!==j.geracao) return;
  if (m.anteparo && m.anteparo.ate<=s.tick) delete m.anteparo;
  if (m.couraca && m.couraca.ate<=s.tick) {
    const {f,carga}=m.couraca;
    delete m.couraca;
    if (f===2 && carga) agendar(s,j,0,2,j,2,carga,{tipo:'clima'});
    if (f===10 && carga) {
      // O dano suspenso volta em parcelas sem reativar a proteção.
      m.parcelas={n:4,valor:carga};
    }
  }
  if (m.parcelas) {
    const {n,valor}=m.parcelas;
    const parcela=Math.ceil(valor/n);
    if (n>1 && valor>parcela) m.parcelas={n:n-1,valor:valor-parcela};
    else delete m.parcelas;
    aplicarEfeito(s,ctx,j,construirEfeito('dano_direto',{valor:parcela}),j,null,out);
  }
  if (m.espelho && m.espelho.ate<=s.tick) delete m.espelho;
  if (m.mascaras) {
    const restantes = m.mascaras.filter(id => {
      const eco = buscarEntidade(s,id);
      return eco && vivo(eco) && eco.invocacao?.donoId===j.id;
    });
    if (restantes.length<m.mascaras.length) aplicarEfeito(s,ctx,j,construirEfeito('cura',{valor:2*(m.mascaras.length-restantes.length)}),j,null,out);
    if (!restantes.length) delete m.mascaras;
    else m.mascaras=restantes;
  }
  if (m.lente && m.lente<=s.tick) delete m.lente;
  if (m.parede && m.parede.ate<=s.tick) delete m.parede;
  if (m.viuva && s.tick>=m.viuva.em) {
    if (chamariz(c,j,m.viuva,4000,false)) m.distracao='F35';
    delete m.viuva;
  }
  if (m.isca) {
    const eco = buscarEntidade(s,m.isca);
    if (!eco || !vivo(eco) || eco.invocacao?.donoId!==j.id) delete m.isca;
    else for (const e of s.entidades) {
      if (!e.ia || e.bolsa || e.invocacao || e.arquetipo==='boss' || !vivo(e) || distancia(e,eco)>4 || !podeFerir(e,eco,ctx.modo) || !tiroLivre(s,ctx,e,eco)) continue;
      if (e.ia.alvoId!==eco.id && (m.distracao==='F23'||m.distracao==='F35')) {
        if (avancar(j,m.distracao) && m.distracao==='F35') agendar(s,j,600,6,eco,1,3,{tipo:'vapor'});
      }
      e.ia.alvoId = eco.id;
    }
  }
  const eq = j.bolsa?.equipamento;
  if (!eq) return;
  if (m.parede && m.parede.ate>s.tick && m.parede.cargas>0) sinal(s,out,j,36,m.parede.pontos);
  if (m.lua && m.lua.ate>s.tick) sinal(s,out,j,107,[m.lua]);
  if (m.satelite && m.satelite.ate<=s.tick) {
    if (desafio(j.bolsa,'F31').concluido) agendar(s,j,0,14,j,0,0,{tipo:'reliquia'});
    delete m.satelite;
  }
  if (m.satelite && m.satelite.ate>s.tick) sinal(s,out,j,31,[m.satelite]);
  const farol = m.farol;
  if (farol && farol.ate<=s.tick) {
    if (desafio(j.bolsa,'F14').concluido) for (const a of s.entidades) {
      if (a.ia && a.arquetipo!=='boss' && distancia(a,farol)<=2 && vivo(a) && podeFerir(j,a,ctx.modo) && tiroLivre(s,ctx,farol,a,j)) aplicarEfeito(s,ctx,a,construirEfeito('empurrao',{valor:1}),{id:j.id,x:farol.x,y:farol.y},null,out);
    }
    delete m.farol;
  }
  if (farol && farol.ate>s.tick && obraVestida(ctx,eq.arma_principal)==='F14') {
    sinal(s,out,j,114,[farol]);
    for (const a of s.entidades) {
      if (vivo(a) && distancia(a,farol)<=1 && podeAjudar(j,a,ctx.modo) && tiroLivre(s,ctx,farol,a,j)) {
        if (!a.efeitos.some(b=>b.tipo==='escudo' && b.ateTick>s.tick)) avancar(j,'F14');
        aplicarEfeito(s,ctx,a,construirEfeito('escudo',{valor:4,duracaoMs:900}),j,null,out,false);
      }
    }
  }
}
