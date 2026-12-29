import { avancar, desafio } from '../progression/desafios-oficios';
import { memoria } from './memoria-obra';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import type { ContextoSimulacao } from '../core/contexto';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import type { Celula } from '../core/comandos';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { podeAjudar, podeFerir } from '../modos/relacao';
import { aplicarEfeito } from './efeitos';
import { construirEfeito } from './registro-efeitos';
import { linhaAte } from './efeitos-instantaneos';
import { tiroLivre } from './linha-de-tiro';

export interface PulsoDaForja {
  dono: string;
  tick: number;
  familia: number;
  x: number;
  y: number;
  raio: number;
  dano: number;
  obra?:string;
  inicio?:number;
  repetido?:boolean;
  alvo?: string;
  trilha?: Celula[];
  restante?: number;
  protegidos?: readonly string[];
  ocupantes?: readonly string[];
  tipo?: 'orvalho' | 'ponte' | 'fio' | 'raiz' | 'semente' | 'reliquia' | 'clima' | 'eco' | 'volta' | 'vapor' | 'espinho' | 'borra' | 'estouro' | 'corrente' | 'luz' | 'sombra';
}
export const distancia = (a: Celula, b: Celula) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const ponto = (p: Celula) => ({ x: p.x, y: p.y });
export function sinal(s: EstadoJogo, out: EventoSimulacao[], j: Entidade, familia: number, pontos: Celula[]) {
  if (pontos.length) out.push({ t: 'poderItem', tick: s.tick, id: j.id, familia, x: j.x, y: j.y, pontos: pontos.slice(0, 6).map(ponto) });
}

export function agendar(s: EstadoJogo, j: Entidade, ms: number, familia: number, centro: Celula, raio: number, dano: number, extras?: Pick<PulsoDaForja,'tipo' | 'alvo' | 'trilha' | 'obra' | 'inicio'>) {
  const fila = s.pulsosForja ??= [];
  if (fila.length >= 512) return;
  fila.push({ dono: j.id, tick: s.tick + ticksDe(ms), familia, x: centro.x, y: centro.y, raio, dano, ...extras });
}

export function processarPulsos(s: EstadoJogo, ctx: ContextoSimulacao, out: EventoSimulacao[]) {
  const fila = s.pulsosForja;
  if (!fila) return;
  let n = 0;
  for (const p of fila) {
    if (p.tick > s.tick) { fila[n++] = p; continue; }
    const j = buscarEntidade(s, p.dono);
    if (!j || !vivo(j)) continue;
    if (p.tipo === 'orvalho') {
      const e = s.entidades.find(a => a.bolsa && vivo(a) && a.x === p.x && a.y === p.y && podeAjudar(j,a,ctx.modo));
      if (e) {
        avancar(j,'F25');
        memoria(e).gotas = s.tick+ticksDe(5000);
        sinal(s,out,e,13,[e]);
      } else {
        p.restante = (p.restante ?? 15)-1;
        if (p.restante>0) { p.tick = s.tick+ticksDe(200); fila[n++] = p; }
      }
      continue;
    }
    if (p.tipo === 'fio' || p.tipo === 'raiz' || p.tipo === 'semente') {
      if (!p.restante && p.tipo === 'fio') {
        // Não aprisiona imediatamente uma criatura que já ocupava a linha quando o fio surgiu.
        p.ocupantes = s.entidades.filter(e => p.trilha?.some(q => q.x === e.x && q.y === e.y)).map(e => e.id);
      }
      let atingiu = false;
      for (const e of s.entidades) {
        if (e === j || !vivo(e) || !podeFerir(j,e,ctx.modo)) continue;
        if (p.trilha ? !p.trilha.some(q => q.x === e.x && q.y === e.y) : distancia(e,p) > p.raio) continue;
        if (p.ocupantes?.includes(e.id) || !tiroLivre(s,ctx,p,e,j)) continue;
        if (p.tipo === 'semente' && e.ia?.alvoId !== j.id && e.alvoSelecionado !== j.id) continue;
        const efeito = p.tipo === 'semente' ? construirEfeito('dano_direto',{valor:p.dano})
          : p.tipo === 'raiz' ? construirEfeito('enraizado',{duracaoMs:800})
          : construirEfeito('resfriado',{pct:25,duracaoMs:1600});
        aplicarEfeito(s,ctx,e,efeito,j,null,out);
        sinal(s,out,j,p.familia,[e]);
        if (p.obra && avancar(j,p.obra)) {
          if (p.obra==='F15') aplicarEfeito(s,ctx,e,construirEfeito('enraizado',{duracaoMs:600}),j,null,out);
          if (p.obra==='F06') sinal(s,out,j,13,[e,j]);
          if (p.obra==='F22') agendar(s,j,200,13,j,1,0,{tipo:'raiz'});
          if (p.obra==='F05' && !p.repetido) {
            p.repetido=true;
            p.ocupantes=[...(p.ocupantes??[]),e.id];
            break;
          }
        }
        atingiu = true;
        break;
      }
      if (!atingiu) {
        if (p.ocupantes?.length) p.ocupantes = p.ocupantes.filter(id => {
          const e = buscarEntidade(s,id);
          return e && p.trilha?.some(q => q.x === e.x && q.y === e.y);
        });
        p.restante = (p.restante ?? ticksDe(3000)) - 1;
        if (p.restante > 0) { p.tick = s.tick + 1; fila[n++] = p; }
      }
      continue;
    }
    if (p.tipo === 'reliquia') {
      const alvo = s.entidades.find(e => vivo(e) && !p.protegidos?.includes(e.id) && distancia(p,e) <= p.raio && podeAjudar(j,e,ctx.modo) && tiroLivre(s,ctx,p,e,j));
      if (alvo) {
        aplicarEfeito(s,ctx,alvo,construirEfeito('escudo',{ valor: 6, duracaoMs: 2000 }),j,null,out);
        if (p.obra && !p.protegidos?.length) avancar(j,p.obra);
        p.protegidos = [...(p.protegidos ?? []), alvo.id];
        sinal(s,out,j,p.familia,[alvo]);
      }
      if (!alvo || (p.familia===6 && (!p.obra || desafio(j.bolsa,p.obra).concluido)) || (p.obra==='F29' && desafio(j.bolsa,'F29').concluido)) {
        p.restante = (p.restante ?? 16) - 1;
        if (p.restante > 0) { p.tick = s.tick + ticksDe(250); fila[n++] = p; }
      }
      continue;
    }
    const a = p.alvo ? buscarEntidade(s, p.alvo) : undefined;
    if (p.alvo && (!a || !vivo(a) || distancia(a, j) > 8 || !tiroLivre(s, ctx, j, a, j))) continue;
    const centro = a ?? p;
    if (p.tipo === 'volta' && (distancia(j, p) > 9 || !tiroLivre(s, ctx, p, j, j))) continue;
    const linha = p.tipo === 'volta' ? [ponto(p), ...linhaAte(p, j)] : p.trilha;
    sinal(s, out, j, p.familia, linha ?? [centro]);
    let atingidos=0;
    let limite = 6;
    const elegiveis = p.tipo === 'espinho'
      ? s.entidades.filter(e => vivo(e) && podeFerir(j, e, ctx.modo) && distancia(centro,e) <= p.raio).sort((u,v) => distancia(centro,u) - distancia(centro,v))
      : s.entidades;
    for (const e of elegiveis) {
      if (!vivo(e) || (a && e !== a)) continue;
      if (linha ? !linha.some(q => distancia(q, e) <= p.raio) : distancia(centro, e) > p.raio) continue;
      if (!tiroLivre(s, ctx, centro, e, j)) continue;
      if (p.tipo === 'corrente' && (e.rumoX * (p.x - j.x) + e.rumoY * (p.y - j.y)) <= 0) continue;
      if (p.tipo === 'ponte' || p.tipo === 'corrente' || p.tipo === 'luz') {
        if (podeAjudar(j, e, ctx.modo)) {
          if (p.familia===110 && e===j && avancar(j,'F10')) for (const b of j.efeitos) if (b.tipo==='resfriado' && b.ateTick>s.tick) b.ateTick=s.tick;
          if (p.familia===34 && e!==j && avancar(j,'F34')) agendar(s,j,2600,5,p,0,0,{tipo:'ponte',...(linha && {trilha:linha})});
          const b = p.tipo === 'luz' ? construirEfeito('cura', { valor: 4 }) : construirEfeito('acelerado', { pct: 16, duracaoMs: 750 });
          aplicarEfeito(s, ctx, e, b, j, null, out);
          if (--limite <= 0) break;
          continue;
        }
        if (p.tipo === 'corrente' || p.tipo === 'ponte') continue;
      }
      if (j === e || !podeFerir(j, e, ctx.modo)) continue;
      atingidos++;
      if (p.obra==='F02' && avancar(j,'F02')) aplicarEfeito(s,ctx,e,construirEfeito('puxao',{valor:1}),j,null,out);
      if (p.familia===50) avancar(j,'F50');
      if (p.dano) aplicarEfeito(s, ctx, e, construirEfeito('dano_direto', { valor: p.dano }), j, null, out);
      if (p.tipo === 'clima') {
        const efeito = p.familia === 0 ? construirEfeito('queimando', { valor: 2, duracaoMs: 2000 })
          : p.familia === 1 ? construirEfeito('resfriado', { pct: 15, duracaoMs: 1800 }) : construirEfeito('eletrizado', { duracaoMs: 2100 });
        aplicarEfeito(s, ctx, e, efeito, j, null, out);
      }
      if (p.tipo === 'vapor') aplicarEfeito(s, ctx, e, construirEfeito('exposto', { pct: 10, duracaoMs: 2000 }), j, null, out);
      if (p.tipo === 'borra') aplicarEfeito(s, ctx, e, construirEfeito('envenenado', { valor: 2, pct: 10, duracaoMs: 1800 }), j, null, out);
      if (p.familia === 15 || p.tipo === 'eco') aplicarEfeito(s, ctx, e, construirEfeito('resfriado', { pct: 18, duracaoMs: 1300 }), j, null, out);
      if (p.tipo === 'espinho' || --limite <= 0) break;
    }
    if (p.obra==='F04' && atingidos>=3 && avancar(j,'F04')) {
      for (const ms of [500,1000,1500,2000]) agendar(s,j,ms,15,p,0,3);
    }
    if (p.obra==='F12') {
      if (atingidos) avancar(j,'F12');
      else if (desafio(j.bolsa,'F12').concluido && (p.restante??4)>0) {
        p.restante=(p.restante??4)-1;
        p.tick=s.tick+ticksDe(500);
        fila[n++]=p;
      }
    }
    if (p.obra==='F27' && atingidos>=2 && avancar(j,'F27')) agendar(s,j,200,3,p,2,2,{tipo:'borra'});
    if (atingidos && p.inicio!==undefined && (p.obra==='F20' || p.obra==='F03' || p.obra==='F45')) {
      const m=memoria(j);
      const anterior=m.sequencia;
      const pontos=(anterior && anterior.id===p.obra && anterior.tick===p.inicio ? anterior.n:0)+(p.obra==='F45'?atingidos:1);
      const fim=p.obra==='F03'?2:3;
      if (pontos>=fim && pontos-(p.obra==='F45'?atingidos:1)<fim) {
        if (avancar(j,p.obra) && p.obra!=='F20') agendar(s,j,400,p.familia,p,1,4);
      }
      m.sequencia={tick:p.inicio,n:pontos,id:p.obra};
    }
  }
  fila.length = n;
  if (!n) delete s.pulsosForja;
}

export function trilhaLivre(s: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, destino: Celula, alcance: number) {
  const linha: Celula[] = [];
  for (const c of linhaAte(j, destino).slice(0, alcance)) {
    if (c.x < 0 || c.y < 0 || c.x >= ctx.fase.largura || c.y >= ctx.fase.altura || !tiroLivre(s, ctx, j, c, j)) break;
    linha.push(c);
  }
  return linha;
}

export function soltarPoder(s: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, f: number, alvo: Entidade | undefined, rumo: [number, number], out: EventoSimulacao[]) {
  const alcance = f === 103 || f === 45 ? 4 : 5;
  const escolhido = alvo && alvo !== j && vivo(alvo) && distancia(alvo, j) <= alcance && podeFerir(j, alvo, ctx.modo) && tiroLivre(s, ctx, j, alvo, j) ? alvo : null;
  const mira = escolhido ?? { x: j.x + alcance * rumo[0], y: j.y + alcance * rumo[1] };
  const trilha = trilhaLivre(s, ctx, j, mira, alcance);
  const centro = trilha.at(-1);
  if (!centro) return false;
  const dx = Math.sign(centro.x - j.x);
  const dy = Math.sign(centro.y - j.y);
  const lados = (a: Celula, k: number) => ({ x: a.x - k * dy, y: a.y + k * dx });
  const vizinhos = [-1,0,1].map(k => lados(centro,k)).filter(p => tiroLivre(s, ctx, j, p, j));
  switch (f) {
    case 103:
      for (const p of vizinhos) agendar(s, j, 1000, f, p, 0, 6, { tipo: 'volta',obra:'F03',inicio:s.tick });
      sinal(s, out, j, f, vizinhos);
      return true;
    case 110:
      for (let i = 0; i < 6; i++) agendar(s, j, i * 500, f, centro, 0, 0, { tipo: 'corrente', trilha });
      break;
    case 45:
      for (const [i, p] of trilha.slice(0,4).entries()) agendar(s, j, 800 + i * 100, f, p, i < 2 ? 0 : 1, 5,{obra:'F45',inicio:s.tick});
      break;
    case 4:
      for (let i = 0; i < 3; i++) agendar(s, j, i * 280, f, centro, 0, 5, { trilha });
      break;
    case 5:
      for (const k of [-1,1]) {
        const inicio = lados(j,k);
        if (tiroLivre(s, ctx, j, inicio, j) && tiroLivre(s, ctx, inicio, centro, j)) agendar(s, j, 180, f, centro, 0, 8, { trilha: linhaAte(inicio, centro) });
      }
      break;
    case 6:
    case 10:
      if (!escolhido) return false;
      for (let i = 1; i <= (f === 6 ? 3 : 2); i++) agendar(s, j, (f === 6 ? 950 : 400) * i, f, centro, 0, 5, { alvo: escolhido.id, tipo: f === 6 ? 'sombra' : 'eco' });
      break;
    case 7:
      agendar(s, j, 350, f, centro, 2, 10, { tipo: 'luz' });
      break;
    case 8:
      for (const e of s.entidades) {
        if (e === j || !vivo(e) || distancia(e, centro) > 2 || !podeFerir(j, e, ctx.modo) || !tiroLivre(s, ctx, centro, e, j)) continue;
        const medo = e.ia && e.arquetipo !== 'boss';
        aplicarEfeito(s, ctx, e, medo ? construirEfeito('aterrorizado', { duracaoMs: 900 }) : construirEfeito('exposto', { pct: 12, duracaoMs: 3000 }), j, null, out);
      }
      break;
    case 11:
      agendar(s, j, 200, f, centro, 1, 14);
      break;
    case 12:
    case 15:
      agendar(s, j, 1000, f, centro, 2, f === 12 ? 18 : 14);
      break;
    case 13:
      for (const p of vizinhos) agendar(s, j, 650, f, p, 3, 6, { tipo: 'espinho' });
      break;
    case 14:
      for (let i = 0; i < 4; i++) agendar(s, j, i * 160, f, centro, 0, 4, { trilha });
      break;
    default: return false;
  }
  sinal(s, out, j, f, [centro]);
  return true;
}
