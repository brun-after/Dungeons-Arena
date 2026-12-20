// Combos de ofício. A comum deixa um retrato do alvo e do elemento no frasco
// lançado. Um frasco em voo não pode ler os dados de outra conjuração.
import type { Celula } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo, type Projetil } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { vivo, type Entidade } from '../../entities/entidade';
import { vizinhosDe } from '../../entities/vizinhanca';
import { podeFerir } from '../../modos/relacao';
import { aplicarEfeito } from '../efeitos';
import type { Elemento } from '../elementos';
import { chebyshev } from '../geometria';
import type { Habilidade } from '../habilidades';
import { tiroLivre } from '../linha-de-tiro';
import { construirEfeito } from '../registro-efeitos';
import { ligarOleo } from './campos';
import { contem, livre, retorta, type Bomba } from './tipos';

export interface OficioNaBomba extends Celula {
  id: string;
  alvo?: string;
  atingidos: readonly string[];
  elemento?: Elemento;
}
const ANTES = new Set(['gotas_de_ambar', 'tabela_de_cerco', 'faro_marcado', 'carcere_de_vidro', 'veio_condutor']);
const ponto = (c: Celula): Celula => ({ x: Math.round(c.x), y: Math.round(c.y) });

function emVolta(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, c: Celula, raio: number) {
  const centro = ponto(c);
  return vizinhosDe(s, centro.x, centro.y, raio)
    .filter(o => vivo(o) && podeFerir(e, o, ctx.modo) && chebyshev(o, centro) <= raio && tiroLivre(s, ctx, centro, o))
    .sort((a, b) => chebyshev(centro, a) - chebyshev(centro, b) || (a.id < b.id ? -1 : 1));
}

function aplicarElemento(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, ponto: Celula,
                         elemento: Elemento | undefined, raio: number, out: EventoSimulacao[]) {
  const estado = elemento && ctx.conteudo.elementos.get(elemento)?.estado;
  if (!estado) return;
  for (const alvo of emVolta(s, ctx, e, ponto, raio)) {
    aplicarEfeito(s, ctx, alvo, estado, { id: e.id, x: ponto.x, y: ponto.y }, null, out);
  }
}

/** Executado somente na confirmação do segundo lançamento, antes de substituir ultimaDePapel. */
export function comboDeOficio(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, id: string, h: Habilidade,
                               alvo: Entidade | null, mira: Celula, out: EventoSimulacao[]) {
  const u = e.ultimaDePapel;
  if (!u) return;
  const r = retorta(e);
  if (ANTES.has(id)) {
    const elemento = ctx.conteudo.habilidades.get(u.id)?.elemento;
    r.oficio = { id, x: u.miraX, y: u.miraY, atingidos: u.alvos.slice(), ...(u.alvoId && { alvo: u.alvoId }), ...(elemento && { elemento }) };
    return;
  }
  const centro = { x: u.miraX, y: u.miraY };
  const residuos = s.residuos?.filter(item => item.donoId === e.id && item.ateTick > s.tick && chebyshev(item, centro) <= item.raio) ?? [];
  if (id === 'armadura_de_cacos') {
    const caco = s.bombas?.find(b => b.donoId === e.id && b.fragmento && livre(b));
    if (!caco) return;
    s.bombas = s.bombas?.filter(b => b !== caco) ?? [];
    aplicarEfeito(s, ctx, alvo && !podeFerir(e, alvo, ctx.modo) ? alvo : e, construirEfeito('intercepta', { valor: 1 }),
      { id: e.id, habilidadeId: h.id, x: e.x, y: e.y }, mira, out);
  } else if (id === 'pavio_liquido') {
    r.pavio = { id: h.id, tick: s.tick };
  } else if (id === 'circuito_de_resina') {
    r.circuito = { id: h.id, tick: s.tick };
  } else if (id === 'queda_de_detritos') {
    const fonte = residuos.find(item => contem(item, 'eter') && item.detritos);
    if (!fonte || !fonte.detritos) return;
    // Os detritos saem do vórtice e acompanham a descida. Não voltam a contar na implosão.
    h.efeitos = [...h.efeitos, construirEfeito('dano_direto', { valor: fonte.detritos })];
    out.push({ t: 'pulsoAlquimico', tick: s.tick, fonteId: e.id, chave: h.chave, x: mira.x, y: mira.y,
      deX: fonte.x, deY: fonte.y, figura: 'miolo', raio: 1 });
    fonte.detritos = 0;
  } else if (id === 'segunda_frente') {
    const brasas = residuos.find(item => contem(item, 'fulminato'));
    if (!brasas) return;
    const de = ponto(brasas);
    const dx = Math.sign(mira.x - de.x), dy = Math.sign(mira.y - de.y);
    if (!dx && !dy) return;
    const tocados = new Set<string>();
    for (let passo = 1; passo <= 3; passo++) {
      const c = { x: de.x + dx * passo, y: de.y + dy * passo };
      if (!tiroLivre(s, ctx, de, c)) break;
      for (const o of emVolta(s, ctx, e, c, 1)) {
        if (tocados.has(o.id)) continue;
        tocados.add(o.id);
        const efeito = h.elemento && ctx.conteudo.elementos.get(h.elemento)?.estado;
        aplicarEfeito(s, ctx, o, efeito || construirEfeito('empurrao'), { id: e.id, ...de }, c, out);
      }
    }
    brasas.ateTick = s.tick;
  }
}

function apontar(b: Bomba, alvo: Entidade) {
  b.alvo = alvo.id;
  b.alvoX = alvo.x;
  b.alvoY = alvo.y;
  const dx = alvo.x - b.x, dy = alvo.y - b.y;
  const k = Math.hypot(b.vx, b.vy) / (Math.hypot(dx, dy) || 1);
  b.vx = dx * k;
  b.vy = dy * k;
}

export function aplicarOficioNaBomba(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, b: Bomba, combo?: string | null) {
  const r = e.retorta;
  const oficio = r?.oficio;
  if (!oficio) return;
  delete r.oficio;
  if (combo !== oficio.id) return;
  b.oficio = oficio;
  const id = oficio.alvo ?? oficio.atingidos[0];
  const alvo = id && buscarEntidade(s, id);
  if (alvo && vivo(alvo) && podeFerir(e, alvo, ctx.modo)
    && (combo === 'faro_marcado' || combo === 'carcere_de_vidro')) apontar(b, alvo);
}

export function resolverOficio(s: EstadoJogo, ctx: ContextoSimulacao, b: Bomba, out: EventoSimulacao[]) {
  const f = b.oficio;
  const e = f && buscarEntidade(s, b.donoId);
  if (!e || b.fragmento) return;
  delete b.oficio;
  const perto = emVolta(s, ctx, e, b, 2);
  const origem = { id: e.id, ...ponto(b) };
  if (f.id === 'gotas_de_ambar') {
    const alvos = perto.filter(o => f.atingidos.includes(o.id));
    for (const alvo of alvos) {
      const vizinho = alvos.find(o => o !== alvo && chebyshev(o, alvo) <= 1);
      aplicarEfeito(s, ctx, alvo, construirEfeito(vizinho ? 'sem_movimento' : 'resfriado'), origem, null, out);
    }
  } else if (f.id === 'carcere_de_vidro') {
    const preso = perto.find(o => o.id === f.alvo || f.atingidos.includes(o.id));
    if (!preso) return;
    b.x = preso.x;
    b.y = preso.y;
    for (const o of perto) if (o !== preso) aplicarEfeito(s, ctx, o, construirEfeito('empurrao'), origem, null, out);
  } else if (f.id === 'veio_condutor') {
    const dx = Math.sign(b.x - f.x), dy = Math.sign(b.y - f.y);
    const extremo = { x: origem.x + dx, y: origem.y + dy };
    aplicarElemento(s, ctx, e, extremo, f.elemento, 2, out);
  }
}

/** Uma só face da muralha pode servir de tabela. A nova trajetória respeita cobertura. */
export function tabelaDeCerco(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, b: Bomba, obstaculo: Celula): boolean {
  if (b.oficio?.id !== 'tabela_de_cerco' || !s.camposTaticos?.some(c => c.donoId === e.id && c.tipo === 'muralha' && c.ateTick > s.tick && chebyshev(c, obstaculo) < 1)) return false;
  const alvo = emVolta(s, ctx, e, obstaculo, 6).find(o => tiroLivre(s, ctx, ponto(b), o) && o.id !== b.ultimo);
  if (!alvo) return false;
  delete b.oficio;
  apontar(b, alvo);
  return true;
}

export function conduzirPavio(s: EstadoJogo, ctx: ContextoSimulacao, p: Projetil, out: EventoSimulacao[]) {
  const oleo = s.residuos?.find(r => r.donoId === p.donoId && r.ateTick > s.tick && contem(r, 'oleo') && chebyshev(p, r) <= r.raio);
  if (!oleo) return;
  delete p.pavioLiquido;
  const e = buscarEntidade(s, p.donoId);
  if (!e) return;
  const elemento = p.elementoCenario;
  aplicarElemento(s, ctx, e, oleo, elemento, oleo.raio, out);
  if (elemento === 'fogo') ligarOleo(s, ctx, e, oleo);
  out.push({ t: 'pulsoAlquimico', tick: s.tick, fonteId: e.id, chave: p.chave,
    ...ponto(oleo), deX: p.x, deY: p.y, figura: 'trilho', raio: oleo.raio });
}

export function prioridadeDaResina(s: EstadoJogo, e: Entidade, id: string): boolean {
  return !!s.residuos?.some(r => r.donoId === id && r.ateTick > s.tick && contem(r, 'resina') && (r.presa === e.id || chebyshev(r, e) <= r.raio))
    || !!s.bombas?.some(b => b.donoId === id && b.presa === e.id && contem(b, 'resina'));
}

/** O revestimento vale no lançamento. Não consome outra carga para cada flecha da mesma ação. */
export function prepararTiroAlquimico(s: EstadoJogo, e: Entidade, p: Projetil, mira: Celula): void {
  const r = e.retorta;
  if (r?.pavio?.id === p.habilidadeId && r.pavio.tick === s.tick) p.pavioLiquido = true;
  const dose = r?.imbuida;
  if (!dose || dose.ateTick <= s.tick || (dose.cargas <= 0 && dose.acao !== p.acaoId)) return;
  if (contem(dose, 'mercurio')) p.saltosExtrasCombo = (p.saltosExtrasCombo ?? 0) + 1;
  if (!contem(dose, 'enxofre') || (p.rota && p.rota.tipo !== 'reta')) return;
  const escolhido = e.alvoSelecionado && buscarEntidade(s, e.alvoSelecionado);
  const alvo = escolhido && vivo(escolhido) && chebyshev(mira, escolhido) <= 1 ? escolhido
    : s.entidades.find(o => o !== e && vivo(o) && chebyshev(mira, o) < 1);
  if (alvo) p.faroAlquimico = alvo.id;
}

export function guiarPeloEnxofre(s: EstadoJogo, ctx: ContextoSimulacao, p: Projetil, dtMs: number) {
  if (!p.faroAlquimico) return;
  const alvo = buscarEntidade(s, p.faroAlquimico);
  const e = buscarEntidade(s, p.donoId);
  if (!alvo || !e || !vivo(alvo) || alvo.invisivelAteTick > s.tick || !podeFerir(e, alvo, ctx.modo)) {
    delete p.faroAlquimico;
    return;
  }
  const dx = alvo.px - p.x, dy = alvo.py - p.y;
  const angulo = Math.atan2(p.dirX * dy - p.dirY * dx, p.dirX * dx + p.dirY * dy);
  const max = dtMs * Math.PI / 1000;
  const a = Math.atan2(p.dirY, p.dirX) + Math.max(-max, Math.min(max, angulo));
  p.dirX = Math.cos(a);
  p.dirY = Math.sin(a);
  if (p.rota) p.perseguirId = alvo.id;
}
