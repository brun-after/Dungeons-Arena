// Geometria e proteções das vias. A simulação conserva uma guarda e uma esteira por dono.
import type { Celula } from '../../core/comandos';
import { buscarEntidade, type Projetil } from '../../core/estado';
import { ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import { vizinhosDe } from '../../entities/vizinhanca';
import { podeAjudar, podeFerir } from '../../modos/relacao';
import { marcoDe } from '../../progression/dominio';
import type { EstadoTecnica } from '../../progression/tecnicas';
import { aplicarEfeito } from '../efeitos';
import { avancar, linhaAte } from '../efeitos-instantaneos';
import { celulaOcupada, chebyshev } from '../geometria';
import { tiroLivre } from '../linha-de-tiro';
import { construirEfeito } from '../registro-efeitos';
import { alvoOfensivoValido } from '../selecao-de-alvos';
import { aplicar, escudo, type Uso } from '../subclasses';
import { aplicarFormula } from './impactos';
import { idFormula, type Formula } from './tipos';
import { dados, type EstadoDaVia, type Esteira, type Guarda } from './vias-estado';

export const ponto = (c: Celula): Celula => ({ x: Math.round(c.x), y: Math.round(c.y) });
export const potencia = (e: Entidade) => 3 + Math.ceil(e.nivel / 3);
export const visivel = (u: Uso, de: Celula, fim: Celula) => tiroLivre(u.estado, u.ctx, ponto(de), ponto(fim));
export const hostis = (u: Uso, centro: Celula, raio: number) => vizinhosDe(u.estado,Math.round(centro.x),Math.round(centro.y),raio+1).filter(a =>
  chebyshev(a, centro) <= raio && alvoOfensivoValido(u.estado, u.ctx, u.e, a) && visivel(u, centro, a));
export const apoiar = (u: Uso, a: Entidade) => vivo(a) && podeAjudar(u.e, a, u.ctx.modo) && !podeFerir(u.e, a, u.ctx.modo);
export const amigos = (u: Uso, centro: Celula, raio: number) => vizinhosDe(u.estado,Math.round(centro.x),Math.round(centro.y),raio+1).filter(a =>
  chebyshev(a, centro) <= raio && apoiar(u, a) && visivel(u, centro, a));

export function presa(u: Uso, centro: Celula, id?: string | null) {
  const alvos = hostis(u, centro, 6);
  return alvos.find(a => a.id === id) ?? alvos.sort((a,b) => chebyshev(a, centro) - chebyshev(b, centro))[0];
}

export function adiante(de: Celula, ate: Celula, distancia: number) {
  const n = chebyshev(de, ate);
  return n ? ponto({ x: de.x + (ate.x - de.x) * distancia / n, y: de.y + (ate.y - de.y) * distancia / n }) :
    { x: de.x + distancia, y: de.y };
}

export function miraMovel(e: Entidade) {
  const rumo = { x: e.x + e.rumoX, y: e.y + e.rumoY };
  return adiante(e, rumo, 4);
}

export function empurrarDaVia(u: Uso, de: Celula, a: Entidade, puxar = false) {
  if (a.arquetipo === 'boss') return;
  const tipo = puxar ? 'puxao' : 'empurrao';
  aplicarEfeito(u.estado, u.ctx, a, construirEfeito(tipo, { valor: 2 }),
    { id: u.e.id, x: de.x, y: de.y, acaoId: u.acaoId }, celulaOcupada(a), u.saida);
}

export function saltar(u: Uso, destino: Celula) {
  const { e, estado, ctx } = u;
  const { x, y } = e;
  if (avancar(estado, ctx, e, destino, 4)) {
    u.saida.push({ t: 'deslocado', id: e.id, origemId: e.id, tick: estado.tick, deX: x, deY: y, paraX: e.x, paraY: e.y, causa: 'avanco' });
  }
}

function trajetoria(u: Uso, de: Celula, ate: Celula, f: Formula) {
  const id = idFormula(f);
  u.saida.push({ t: 'faseLancada', acaoId: u.acaoId, tick: u.estado.tick, fonteId: u.e.id, habilidadeId: id, chave: id,
    origem: ponto(de), mira: ponto(ate), celulas: linhaAte(ponto(de), ponto(ate)) });
}

function cruza(p: Celula, de: Celula, ate: Celula, largura = 0.8) {
  const dx = ate.x - de.x, dy = ate.y - de.y;
  const t = Math.max(0, Math.min(1, ((p.x - de.x) * dx + (p.y - de.y) * dy) / (dx*dx + dy*dy || 1)));
  return Math.hypot(p.x - de.x - dx*t, p.y - de.y - dy*t) <= largura;
}

// Fratura, Pavio, Carne de Cerco e a descarga não criam projéteis recursivos.
export function fenda(u: Uso, de: Celula, ate: Celula, larga = false, atingidos = new Set<string>()) {
  trajetoria(u, de, ate, 'cristal');
  for (const a of hostis(u, de, chebyshev(de, ate) + 2)) {
    if (!cruza(a, de, ate, larga ? 1.5 : 0.8) || atingidos.has(a.id)) continue;
    atingidos.add(a.id);
    aplicar(u, a, 'dano_direto', 0, 0, potencia(u.e));
  }
}

export function estilhacos(u: Uso, de: Celula, impacto: Celula) {
  const n = 3 + marcoDe(u.ctx, u.e, 'fragmentos');
  const fim = adiante(de, impacto, chebyshev(de, impacto) + n);
  fenda(u, impacto, fim, true);
}

export function proteger(u: Uso, v: EstadoDaVia, em: Celula, opcoes: Partial<Guarda> = {}) {
  const ms = 4000 + marcoDe(u.ctx, u.e, 'veuMs');
  v.guarda = { ...ponto(em), ate: u.estado.tick + ticksDe(ms), ...opcoes };
  trajetoria(u, u.e, em, 'cristal');
}

export function vapor(u: Uso, t: EstadoTecnica, de: Celula, ate: Celula, opcoes: Partial<Esteira> = {}) {
  const ms = 3000 + marcoDe(u.ctx, u.e, 'posCirculoMs');
  dados(t).esteira = { de: ponto(de), ate: ponto(ate), fim: u.estado.tick + ticksDe(ms), atingidos: [], ...opcoes };
  trajetoria(u, de, ate, 'oleo');
}

function hostil(u: Uso, p: Projetil) {
  if ((p.saiEm ?? 0) > u.estado.tick || p.chegada === 'visual' || p.traz) return false;
  const dono = buscarEntidade(u.estado, p.donoId) ?? { id: p.donoId, equipe: p.equipeDono };
  return podeFerir(dono, u.e, u.ctx.modo) && !p.habilidadeId.startsWith('ult_');
}

function interceptar(u: Uso, p: Projetil, defesa: string) {
  const i = u.estado.projeteis.indexOf(p);
  if (i < 0) return;
  u.estado.projeteis.splice(i, 1);
  u.saida.push({ t: 'projetilFim', tick: u.estado.tick, projetilId: p.id, motivo: 'acertou', interceptadoPor: u.e.id, defesa });
}

function vigiar(u: Uso, v: EstadoDaVia, g: Guarda) {
  const alvo = g.acompanhar ? buscarEntidade(u.estado, g.acompanhar) : undefined;
  if (g.ate <= u.estado.tick || (g.acompanhar && (!alvo || !apoiar(u, alvo)))) { delete v.guarda; return; }
  if (alvo) Object.assign(g, ponto(alvo));
  const tiro = u.estado.projeteis.find(p => chebyshev(p,g) <= 1.25 && hostil(u,p) && visivel(u, g, p));
  if (!tiro) return;
  interceptar(u, tiro, 'carapaca');
  delete v.guarda;
  if (g.onda) for (const a of amigos(u, g, 3)) escudo(u, a, 8, 4000);
  if (g.devolver) {
    const inimigo = presa(u, g, v.alvo ?? tiro.donoId);
    if (inimigo) {
      trajetoria(u, g, inimigo, 'fulminato');
      aplicar(u, inimigo, 'dano_direto', 0, 0, potencia(u.e));
    }
  }
}

function cruzarVapor(u: Uso, v: EstadoDaVia, z: Esteira) {
  const m = u.e.movimentoClasse?.modo;
  if (m?.tipo === 'tirolesa' && m.prata && m.id === 'solve_et_coagula') z.ate = ponto(u.e);
  if (z.fim <= u.estado.tick) {
    if (z.repele) for (const a of hostis(u, z.de, 3)) empurrarDaVia(u, z.de, a);
    delete v.esteira;
    return;
  }
  if (z.desvia || z.escolta) {
    for (let i = u.estado.projeteis.length - 1; i >= 0; i--) {
      const p = u.estado.projeteis[i];
      if (!p || !cruza(p, z.de, z.ate, 1) || !hostil(u, p)) continue;
      if (z.escolta) { interceptar(u,p,'escolta'); continue; }
      const chave = 'tiro:' + String(p.id);
      if (z.atingidos.includes(chave) || z.atingidos.length >= 32) continue;
      z.atingidos.push(chave);
      const dx = p.dirX;
      p.dirX = -p.dirY;
      p.dirY = dx;
      delete p.perseguirId;
      delete p.rota;
    }
  }
  for (const a of u.estado.entidades) {
    if (z.atingidos.length >= 32 || !cruza(a, z.de, z.ate, 1) || z.atingidos.includes(a.id)) continue;
    if (apoiar(u,a)) {
      if (!z.escolta && !marcoDe(u.ctx, u.e, 'solveAlimenta')) continue;
      aplicar(u, a, 'acelerado', 1500, 25);
    } else if (alvoOfensivoValido(u.estado, u.ctx, u.e, a)) {
      if (z.formula) aplicarFormula(u.estado,u.ctx,u.e,a,z.formula,z.outra,u.saida);
      else aplicar(u, a, 'resfriado', 2000, 30);
    } else continue;
    z.atingidos.push(a.id);
  }
}

export function processarCampoDaVia(u: Uso, v: EstadoDaVia) {
  if (v.guarda) vigiar(u,v,v.guarda);
  if (v.esteira) cruzarVapor(u,v,v.esteira);
  if (v.abrigo) {
    const a = v.abrigo;
    if (a.ate <= u.estado.tick) delete v.abrigo;
    else if (u.estado.tick % ticksDe(1000) === 0) for (const aliado of amigos(u,a,2)) escudo(u, aliado, 8, 1500);
  }
}
