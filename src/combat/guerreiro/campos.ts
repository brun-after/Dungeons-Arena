import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo, type Projetil } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import type { Celula } from '../../core/comandos';
import { vivo, type Entidade } from '../../entities/entidade';
import { podeAjudar, podeFerir } from '../../modos/relacao';
import { VETOR_DIR } from '../../world/movimento';
import { chebyshev } from '../geometria';
import { puxar } from '../efeitos-instantaneos';
import { arremesso, danoDePostura, efeito, elemento, porte, sentido, type UsoMarcial } from './impacto';
import { campo, emSalto, trilha, type CampoMarcial } from './estado';

function novoAlvo(c: CampoMarcial, a: Entidade) {
  const lista = (c.atingidos ??= []);
  if (lista.includes(a.id)) return false;
  lista.push(a.id);
  return true;
}
function noArco(c: CampoMarcial, p: Celula) {
  const x = p.x - c.x,
    y = p.y - c.y;
  return x * (c.dx ?? 0) + y * (c.dy ?? 0) > 0 && chebyshev(c, p) <= c.raio;
}
function pulsar(u: UsoMarcial, c: CampoMarcial) {
  const { s, e, ctx } = u;
  if (c.tipo === 'decreto') {
    const a = c.alvo && buscarEntidade(s, c.alvo);
    if (!a || !vivo(a) || a.geracao !== c.geracao || !podeFerir(e, a, ctx.modo)) {
      c.ate = s.tick;
      return;
    }
    c.x = a.x;
    c.y = a.y;
    if (a.hp * 5 <= a.hpMax) {
      efeito(u, a, 'executar', 0, 0, 20);
      c.ate = s.tick;
    }
    return;
  }
  if (c.tipo === 'impacto' || c.tipo === 'reflexo' || c.tipo === 'pilar') return;
  if (c.tipo === 'giro') {
    c.x = e.x;
    c.y = e.y;
  }
  if ((c.proximo ?? 0) > s.tick) return;
  const g = c.golpe,
    p = g?.postura,
    forte = g?.frenesi,
    n = c.etapa ?? 0;
  const intervalo = c.tipo === 'onda' ? 340 : c.tipo === 'giro' ? 200 : c.tipo === 'abalo' ? 700 : c.tipo === 'fenda' ? 300 : 150;
  c.proximo = s.tick + ticksDe(intervalo);
  c.etapa = n + 1;
  const colisoes = new Set(c.colisoes);
  for (const a of s.entidades) {
    if (!vivo(a)) continue;
    const d = chebyshev(a, c);
    if (c.tipo === 'bastiao' || c.tipo === 'parede') {
      if (d > c.raio || !(a === e || podeAjudar(e, a, ctx.modo))) continue;
      if (c.tipo === 'bastiao') a.bastiaoAte = s.tick + ticksDe(250);
      else if (novoAlvo(c, a)) efeito(u, a, 'escudo', 4000, Math.ceil(e.hpMax * 0.08));
      continue;
    }
    if (!podeFerir(e, a, ctx.modo)) continue;
    if (c.tipo === 'trilha') {
      if (!d && novoAlvo(c, a)) elemento(u, a, c.aura, true);
      else if (d && c.atingidos?.includes(a.id)) c.atingidos = c.atingidos.filter((id) => id !== a.id);
      continue;
    }
    if (!g) continue;
    switch (c.tipo) {
      case 'giro':
        if (p === 0 && d <= c.raio + (forte ? Math.min(n, 2) : 0) && n < (forte ? 4 : 2)) {
          danoDePostura(u, a, c.dano * (forte ? 0.24 : 0.2));
          if (novoAlvo(c, a)) elemento(u, a, c.aura);
        }
        if (p === 0 && forte && n === 4 && d > c.raio && d <= c.raio + 3) {
          danoDePostura(u, a, c.dano * 0.4);
          elemento(u, a, c.aura);
        }
        if (p === 2 && d <= c.raio + 2 && porte(u, a) > 0) {
          if (forte && n === 4) {
            const [x, y] = VETOR_DIR[e.olhando ?? 'S'];
            arremesso(u, a, g, { x, y }, 4, c.dano, colisoes);
          } else if (n < 4) puxar(s, ctx, a, e, 1);
        }
        break;
      case 'corte':
        if (p === 1 && forte && noArco(c, a) && novoAlvo(c, a)) efeito(u, a, 'modificar_dano', 2500, 0, 25);
        if (p === 2 && forte && n === 2 && c.atingidos?.includes(a.id) && d < c.raio + 6)
          arremesso(u, a, g, sentido(a, c), 3, c.dano, colisoes);
        break;
      case 'onda':
        if (n >= (p === 2 && forte ? 3 : 1) || d > c.raio + n) break;
        if (novoAlvo(c, a)) {
          danoDePostura(u, a, c.dano * 0.3);
          if (p === 2 && n > 0) {
            efeito(u, a, 'silenciar', 900);
            elemento(u, a, c.aura);
          }
        }
        if (p !== 1) arremesso(u, a, g, sentido(c, a), forte ? 2 : 1, c.dano, colisoes);
        break;
      case 'abalo':
        if (n === 1 && forte && d <= c.raio + 1) {
          arremesso(u, a, g, sentido(c, a), 3, c.dano, colisoes);
          danoDePostura(u, a, c.dano * 0.4);
        }
        break;
      case 'fenda':
        if (
          d <= Math.min(c.raio + 1, n + 1) &&
          (a.x === c.x || a.y === c.y || Math.abs(c.x - a.x) === Math.abs(c.y - a.y)) &&
          novoAlvo(c, a)
        ) {
          danoDePostura(u, a, c.dano * (forte ? 0.65 : 0.3));
          if (forte) elemento(u, a, c.aura);
          campo(e, a, s.tick, 'impacto', 300, c.aura, 1);
        }
        break;
    }
  }
  if (colisoes.size) c.colisoes = [...colisoes];
  if (c.tipo === 'abalo' && n === 1 && forte)
    for (const [dx, dy] of Object.values(VETOR_DIR)) {
      for (let i = 1; i <= c.raio + 1; i++) trilha(e, { x: c.x + dx * i, y: c.y + dy * i }, s.tick, c.aura, 2000);
    }
}

export function processarMarciais(
  s: EstadoJogo,
  ctx: ContextoSimulacao,
  out: EventoSimulacao[],
  usar: (e: Entidade, id: string, alvo?: string | Celula) => boolean,
) {
  for (const e of s.entidades) {
    const g = e.guerreiro;
    if (!g) continue;
    if (!vivo(e)) {
      delete e.guerreiro;
      continue;
    }
    if (g.fila && !emSalto(e)) {
      const f = g.fila;
      delete g.fila;
      if (g.pousou === s.tick) usar(e, f.id, f.id === 'salto_esmagador' ? { x: e.x, y: e.y } : f.alvo);
    }
    if (g.visual && g.visual.ate <= s.tick) delete g.visual;
    if (!g.campos?.length) continue;
    const u = { e, s, ctx, out };
    for (const c of g.campos) if (c.ate > s.tick) pulsar(u, c);
    g.campos = g.campos.filter((c) => c.ate > s.tick);
  }
}

export function interceptarMarcial(
  s: EstadoJogo,
  ctx: ContextoSimulacao,
  out: EventoSimulacao[],
  proj: Projetil,
  x: number,
  y: number,
  guardas: Entidade[],
) {
  const dono = buscarEntidade(s, proj.donoId);
  if (!dono || !vivo(dono)) return;
  for (const e of guardas) {
    if (!e.guerreiro?.campos?.length || !vivo(e) || !podeFerir(e, dono, ctx.modo)) continue;
    for (const c of e.guerreiro.campos) {
      if (c.ate <= s.tick) continue;
      if (
        (c.tipo === 'parede' && c.x === x && c.y === y) ||
        (c.tipo === 'corte' && c.golpe?.postura === 1 && c.bloqueia && noArco(c, { x, y }))
      )
        return e;
      if (c.tipo === 'giro' && c.golpe?.postura === 1 && chebyshev(c, { x, y }) <= c.raio) {
        if (c.golpe.frenesi) {
          const retorno = campo(e, { x, y }, s.tick, 'reflexo', 300, c.aura);
          retorno.dx = dono.x - x;
          retorno.dy = dono.y - y;
          danoDePostura({ s, ctx, e, out }, dono, Math.max(1, proj.bonusAtributo + 4));
        }
        const valor = Math.max(1, Math.round(e.hpMax * 0.02));
        for (const a of s.entidades)
          if (vivo(a) && (a === e || (c.golpe.frenesi && podeAjudar(e, a, ctx.modo) && chebyshev(e, a) <= 3)))
            efeito({ s, ctx, e, out }, a, 'escudo_acumulado', 3000, a === e ? valor : Math.ceil(valor / 2), valor * 5);
        return e;
      }
    }
  }
  return undefined;
}
