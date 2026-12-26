import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { hashTexto } from '../core/rng';
import { ticksDe } from '../core/tempo';
import { posicionar, vivo, type Entidade } from '../entities/entidade';
import { aplicarEfeito } from '../combat/efeitos';
import { indiceDaZona } from '../modos/regras-por-zona';
import { podeFerir, relacao } from '../modos/relacao';
import { celulaDeParada, pararMovimento } from '../world/movimento';
import { emPassagem } from '../world/passagem';
import { emRefugio } from '../world/refugio';
import { tipoEm } from '../world/fase';
import { ajustarArvoreArtificial, arvoreElixir } from './arvore-elixir';
import { elixires, SEIVA_SAGRADA } from './elixires';
import { agradecerCuidado } from './presente-arvore';
import { arvoreNatural } from '../entities/arvore';
import { celulaOcupada } from '../combat/geometria';
import type { Item } from './itens';

const distancia = (a: Celula,b: Celula) => Math.hypot(a.x-b.x,a.y-b.y);
const zona = (ctx: ContextoSimulacao,p: Celula) => ctx.modo.zonas ? indiceDaZona(ctx.modo.zonas,p.x,p.y) : 0;

// Sorteio uniforme por rejeição. Em regiões pequenas, varrer as células garante o destino mais distante.
function destino(estado: EstadoJogo,ctx: ContextoSimulacao,e: Entidade,preferido?: Celula) {
  const { largura,altura } = ctx.fase;
  const regiao = zona(ctx,e);
  const seguro = (p: Celula) => zona(ctx,p) === regiao && tipoEm(ctx.fase,p.x,p.y) !== 'agua' &&
    !emRefugio(ctx.fase,p.x,p.y) && !emPassagem(ctx.fase,p.x,p.y) && celulaDeParada(e,p.x,p.y,estado,ctx) &&
    !estado.objetos.some(o => o.x === p.x && o.y === p.y) && !estado.entidades.some(a => vivo(a) && a.x === p.x && a.y === p.y);
  if (preferido) for (let r=0;r<=5;r++) for (let dx=-r;dx<=r;dx++) for (let dy=-r;dy<=r;dy++) {
    if (Math.max(Math.abs(dx),Math.abs(dy)) !== r) continue;
    const p = { x:preferido.x+dx,y:preferido.y+dy };
    if (distancia(e,p) >= 20 && seguro(p)) return p;
  }
  const semente = e.id+'/'+String(estado.tick);
  for (let i=0;i<512;i++) {
    const n = hashTexto(semente+'/'+String(i))%(largura*altura);
    const p = { x:n%largura,y:Math.floor(n/largura) };
    if (distancia(e,p) >= 20 && seguro(p)) return p;
  }
  let longe: Celula | undefined, max = 0;
  for (let y=0;y<altura;y++) for (let x=0;x<largura;x++) {
    const p = {x,y}, d = distancia(e,p);
    if (d <= max || !seguro(p)) continue;
    if (d >= 20) return p;
    longe = p;
    max = d;
  }
  return longe;
}

function suspender(e: Entidade) {
  pararMovimento(e);
  e.acao = null;
  e.alvoSelecionado = null;
  e.alvoTravado = false;
  delete e.seguindo;
  delete e.paralelo;
  delete e.miraChuva;
  delete e.miraPrecisao;
  delete e.canal;
}

export function usarElixir(estado: EstadoJogo,ctx: ContextoSimulacao,e: Entidade,item: Item,alvo: string | Celula | undefined,saida: EventoSimulacao[]) {
  const f = elixires.get(item.id);
  if (!f || e.sono || !vivo(e)) return false;
  const regiao = zona(ctx,e);
  const perto = (p: Celula) => distancia(p,e)<=10 && regiao >= 0 && zona(ctx,p) === regiao;
  if (item.id === SEIVA_SAGRADA) {
    if (!alvo) return false;
    const arvore = estado.entidades.find(a => {
      if (!arvoreNatural(a) || !vivo(a)) return false;
      if (typeof alvo === 'string') return a.id === alvo;
      const c = celulaOcupada(a);
      return c.x === alvo.x && c.y === alvo.y;
    });
    return !!arvore && perto(arvore) && agradecerCuidado(estado, ctx, arvore, e, saida);
  }
  if (f.alvo === 'arvore' || f.alvo === 'chao') {
    return !!alvo && typeof alvo !== 'string' && perto(alvo) && arvoreElixir(estado,ctx,e,alvo,f.alvo === 'chao');
  }
  if (item.id === 'elixir_rebobinar') {
    for (const id of [e.ataqueBasico,...e.habilidades]) {
      const chave = e.id+'_'+id;
      if (estado.recargas[chave]) estado.recargas[chave] = estado.tick;
    }
    e.mana = e.manaMax;
    return true;
  }
  const inimigo = (a: Entidade) => a !== e && a.invisivelAteTick <= estado.tick && podeFerir(e,a,ctx.modo);
  const amigo = (a: Entidade) => a === e || a.invocacao?.donoId === e.id ||
    (!!e.grupo && e.grupo === a.grupo && relacao(e,a,ctx.modo) === 'aliado');
  const mira = f.alvo === 'inimigo' || f.alvo === 'portal' ? estado.entidades.find(a => a.id === alvo) : e;
  if (!mira || !vivo(mira) || !perto(mira) || (mira !== e && !inimigo(mira)) || (mira === e && f.alvo === 'inimigo')) return false;
  const alvos = estado.entidades.filter(a => vivo(a) && !a.sono && !a.quedaPortal && zona(ctx,a) === regiao &&
    distancia(a,mira) <= (f.alvo === 'grupo' ? 6 : 3) &&
    (f.alvo === 'grupo' ? amigo(a) : f.alvo === 'proprio' ? a === e : inimigo(a) || (f.alvo === 'portal' && amigo(a))));
  if (!alvos.length) return false;
  if (f.alvo === 'portal') {
    const centro = destino(estado,ctx,mira);
    if (!centro) return false;
    const fim = estado.tick+ticksDe(3000);
    for (const a of alvos) {
      suspender(a);
      a.quedaPortal = { ...centro,fim };
    }
  } else if (item.id === 'elixir_palha') {
    for (const a of alvos) {
      suspender(a);
      a.bonecoAte = estado.tick+ticksDe(20_000);
    }
  } else for (const a of alvos) for (const ef of item.efeitos) aplicarEfeito(estado,ctx,a,ef,{id:e.id,x:e.x,y:e.y},null,saida);
  return true;
}

export function processarElixires(estado: EstadoJogo,ctx: ContextoSimulacao) {
  for (let i=estado.entidades.length-1;i>=0;i--) {
    const e = estado.entidades[i];
    if (!e) continue;
    if (e.arvore) ajustarArvoreArtificial(estado, e);
    if (e.arvore?.plantada && e.arvore.expiraTick <= estado.tick) { estado.entidades.splice(i,1); continue; }
    if (e.bonecoAte && (e.bonecoAte <= estado.tick || !vivo(e))) delete e.bonecoAte;
    const portal = e.quedaPortal;
    if (!portal || (vivo(e) && portal.fim > estado.tick)) continue;
    delete e.quedaPortal;
    if (!vivo(e)) continue;
    const ponto = destino(estado,ctx,e,portal);
    if (ponto) {
      posicionar(e,ponto.x,ponto.y);
      if (e.controlador === 'ia') { e.origemX = ponto.x; e.origemY = ponto.y; e.ia = null; }
    }
  }
}
