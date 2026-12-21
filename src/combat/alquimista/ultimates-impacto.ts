import { origemTracao, registrarTracao } from './tracao';
import type { Celula } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { vivo, type Entidade } from '../../entities/entidade';
import { podeFerir } from '../../modos/relacao';
import { passavel } from '../../world/fase';
import { aplicarEfeito } from '../efeitos';
import { aplicarImpacto } from '../golpe';
import type { Habilidade } from '../habilidades';
import { tiroLivre } from '../linha-de-tiro';
import { construirEfeito } from '../registro-efeitos';
import { muralhaEm } from '../tatica';
import { distanciaAoFio, quebrarNaDetonacao } from './cenario';
import { espalharEscombros } from './escombros';
import { contem } from './tipos';
import { projetar, type UltimateAlquimica } from './ultimates-tipos';

export interface Quadro {
  estado: EstadoJogo;
  ctx: ContextoSimulacao;
  ator: Entidade;
  u: UltimateAlquimica;
  hab: Habilidade;
  saida: EventoSimulacao[];
  /** Uma entidade recebe uma única colisão por etapa, mesmo quando várias faixas se cruzam. */
  tocados: Set<string>;
}
export const ponto = (p: Celula): Celula => ({ x: Math.round(p.x), y: Math.round(p.y) });
export const distancia = (a: Celula, b: Celula): number => Math.hypot(a.x - b.x, a.y - b.y);
export const rumo = (a: Celula, b: Celula): Celula => {
  const d = distancia(a, b);
  return d ? { x: (b.x - a.x) / d, y: (b.y - a.y) / d } : { x: 0, y: 1 };
};
type Terreno = Pick<Quadro, 'estado' | 'ctx'>;
export function aberto(q: Terreno, p: Celula): boolean {
  const { x, y } = ponto(p);
  return passavel(q.ctx.fase, x, y) && !muralhaEm(q.estado, x, y);
}
export function visivel(q: Terreno, a: Celula, b: Celula): boolean {
  return tiroLivre(q.estado, q.ctx, ponto(a), ponto(b));
}

/** Compartilhado pelo voo do frasco e pela simulação. Uma mira na parede
 * para do lado de cá, inclusive quando há uma muralha temporária. */
export function destinoDaUltimate(q: Terreno, origem: Celula, mira: Celula): Celula {
  const alvo = ponto(mira);
  if (aberto(q,alvo) && visivel(q,origem,alvo)) return alvo;
  let livre = ponto(origem);
  const passos = Math.ceil(distancia(mira,origem)*2);
  for (let i=1;i<=passos;i++) {
    const p = ponto({x:origem.x+(mira.x-origem.x)*i/passos, y:origem.y+(mira.y-origem.y)*i/passos});
    if (!aberto(q,p) || !visivel(q,origem,p)) break;
    livre = p;
  }
  return livre;
}
export const valido = (q: Quadro, e?: Entidade): e is Entidade =>
  !!e && vivo(e) && podeFerir(q.ator, e, q.ctx.modo);
export function inimigo(q: Quadro, id?: string): Entidade | undefined {
  const e = id ? buscarEntidade(q.estado, id) : undefined;
  return valido(q, e) ? e : undefined;
}
export function proximos(q: Quadro, centro: Celula = q.u, raio = q.u.raio): Entidade[] {
  return q.estado.entidades.filter(e => valido(q, e) && distancia(e, centro) <= raio && visivel(q, centro, e))
    .sort((a,b) => distancia(a, centro) - distancia(b, centro) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
export const calor = (q: Quadro, e: Entidade): number =>
  e.efeitos.reduce((n,f) => f.tipo === 'queimando' && f.ateTick > q.estado.tick ? n + 1 + f.valor : n, 0)
    + (e.encarnacao === 'fogo' || e.afinidade?.elemento === 'fogo' ? 1 : 0);
export function quente(q: Quadro, centro: Celula): Entidade | undefined {
  const candidatos = proximos(q, centro, q.u.raio + 3);
  const fogo = candidatos.filter(e => calor(q, e) > 0).sort((a,b) => calor(q,b) - calor(q,a));
  const original = inimigo(q, q.u.hospedeiro);
  return fogo[0] ?? (original && candidatos.includes(original) ? original : candidatos[0]);
}

export function atingir(q: Quadro, alvo: Entidade, etapa: string, bonusPct = 0): void {
  const { estado, ctx, u, hab, saida } = q;
  const id = etapa + ':' + alvo.id;
  if (!valido(q, alvo) || q.tocados.has(alvo.id) || u.atingidos.includes(id)) return;
  q.tocados.add(alvo.id);
  u.atingidos.push(id);
  const fonte = bonusPct ? { ...u.fonte, multDano: u.fonte.multDano * (1 + bonusPct / 100) } : u.fonte;
  aplicarImpacto(estado, ctx, alvo, { acaoId: u.id, fonte, hab, indice: q.tocados.size - 1,
    mira: ponto(alvo), secundario: true }, saida);
}

export function mover(q: Quadro, e: Entidade, destino: Celula, passos = 1, atrair = false): void {
  // A defesa de inamovível, imunidades, o relevo e a colisão ficam a cargo do fluxo comum.
  if (!valido(q,e) || e.arquetipo === 'boss' || e.efeitos.some(f=>f.ateTick>q.estado.tick && (f.tipo==='firme' || f.tipo==='imune_dano'))) return;
  const d = rumo(e, destino);
  const dx = Math.round(d.x), dy = Math.round(d.y);
  if (distancia(e, destino) < 0.5) return;
  const de = atrair && origemTracao(e,q.estado.tick);
  const x = e.x, y = e.y;
  aplicarEfeito(q.estado, q.ctx, e, construirEfeito('empurrao', { valor: passos }),
    { id: q.ator.id, x: e.x - dx, y: e.y - dy, habilidadeId: q.hab.id, acaoId: q.u.id }, null, q.saida);
  if (x === e.x && y === e.y) return;
  if (de) registrarTracao(e,q.estado.tick,de,q.u,8);
  else delete e.tracao;
}
export function prender(q: Quadro, alvo: Entidade, duracaoMs: number): void {
  if (!valido(q,alvo) || alvo.arquetipo === 'boss') return;
  aplicarEfeito(q.estado, q.ctx, alvo, construirEfeito('enraizado', { duracaoMs }),
    { id: q.ator.id, ...ponto(q.u), habilidadeId: q.hab.id, acaoId: q.u.id }, null, q.saida);
}

export function fio(q: Quadro, a: Celula, b: Celula, etapa: string, largura = 0.9): void {
  if (etapa === 'fim' || etapa === 'eco' || etapa === 'abertura' || etapa === 'fogo') {
    quebrarNaDetonacao(q.estado, q.ctx, q.ator, q.u, a, largura, q.saida, b);
  }
  for (const e of q.estado.entidades) {
    if (valido(q,e) && distanciaAoFio(e, a, b) <= largura && visivel(q, a, e)) atingir(q, e, etapa);
  }
}
export function onda(q: Quadro, p: Celula, r: number, etapa: string): void {
  quebrarNaDetonacao(q.estado, q.ctx, q.ator, q.u, p, r, q.saida);
  if (contem(q.u,'fulminato') || contem(q.u,'cristal')) espalharEscombros(q.estado,q.ctx,q.ator,p,r,q.saida,q.hab.id);
  for (const e of proximos(q,p,r)) atingir(q,e,etapa);
}
export function apontar(u: UltimateAlquimica, p: Celula): void { u.x = p.x; u.y = p.y; }
/** Marcha em subpassos. A reflexão inverte a normal da face, não a tangente. */
export function deslizar(q: Quadro, percurso: number, rebater = false): void {
  const { u } = q;
  for (let resta = percurso; resta > 0; resta -= 0.25) {
    const p = projetar(u, u.dir, Math.min(0.25, resta));
    if (aberto(q,p) && visivel(q,u,p)) { apontar(u,p); continue; }
    if (rebater) {
      const x = !aberto(q, {x:p.x,y:u.y}), y = !aberto(q, {x:u.x,y:p.y});
      if (x || !y) u.dir.x *= -1;
      if (y || !x) u.dir.y *= -1;
      u.volta = true;
    }
    break;
  }
}
