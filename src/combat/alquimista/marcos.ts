// Os marcos alteram a trajetória ou o contato do frasco já existente. Nenhum
// deles lança uma segunda habilidade ou reabre a cadeia de fragmentação.
import type { Celula } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import { vizinhosDe } from '../../entities/vizinhanca';
import { podeAjudar, podeFerir } from '../../modos/relacao';
import { somaDeSintonia } from '../../progression/sintonia';
import { atravessavelPorTiro } from '../../world/fase';
import { inicioDaVolta } from '../../world/reconstrucao';
import { aplicarEfeito } from '../efeitos';
import { tiroLivre } from '../linha-de-tiro';
import { quebrarEm } from '../quebraveis';
import { construirEfeito } from '../registro-efeitos';
import { erguerRelevo } from '../relevo-temporario';
import { muralhaEm } from '../tatica';
import { deslocar, distancia, ponto, presa, proximos } from './impactos';
import { caminhoFormula } from './oficio';
import { contem, idFormula, livre, registrarCaptura, type Bomba, type Residuo } from './tipos';

function livreParaTiro(s: EstadoJogo, ctx: ContextoSimulacao, de: Celula, alvo: Celula) {
  return atravessavelPorTiro(ctx.fase, alvo.x, alvo.y) && !muralhaEm(s, alvo.x, alvo.y) && tiroLivre(s, ctx, de, alvo);
}

/** Uma aplicação de suporte por frasco, inclusive se ele se dividir em cacos. */
export function amparar(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, b: Bomba, raio: number, out: EventoSimulacao[]) {
  const cura = somaDeSintonia(ctx, e, 'circuloCuraAliados', 'pct', s.tick);
  const escudo = somaDeSintonia(ctx, e, 'circuloEscudoAliados', 'pct', s.tick);
  if (!cura && !escudo) return;
  const origem = { id: e.id, ...ponto(b) };
  for (const o of vizinhosDe(s, origem.x, origem.y, Math.ceil(raio + 1))) {
    if (!vivo(o) || !podeAjudar(e, o, ctx.modo) || distancia(o, b) > raio || !tiroLivre(s, ctx, origem, o)) continue;
    const vida = (pct: number) => Math.max(1, Math.round(o.hpMax * pct / 100));
    if (cura) aplicarEfeito(s, ctx, o, construirEfeito('cura', { valor: vida(cura) }), origem, null, out);
    if (escudo) aplicarEfeito(s, ctx, o, construirEfeito('escudo', {
      valor: vida(escudo), duracaoMs: ctx.balance.circulosAlquimicos.escudo.duracaoMs,
    }), origem, null, out);
  }
}

export function onda(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, b: Bomba, raio: number, out: EventoSimulacao[]) {
  const id = idFormula('fulminato');
  if (b.fragmento || !caminhoFormula(e, id, 2)) return;
  const centro = ponto(b);
  const final = caminhoFormula(e, id, 5);
  const alvos = proximos(s, ctx, e, b, raio);
  const rumo = (p: Celula) => {
    const x = p.x - centro.x || (p.y === centro.y ? b.vx : 0);
    const y = p.y - centro.y || (p.x === centro.x ? b.vy : 0);
    const d = Math.max(Math.abs(x), Math.abs(y)) || 1;
    return { x: Math.round(x / d), y: Math.round(y / d) };
  };
  const celulas: Celula[] = [];
  for (const o of alvos) {
    const de = rumo(o);
    const atras = { x: o.x + de.x, y: o.y + de.y };
    if (tiroLivre(s, ctx, centro, atras)) celulas.push(atras);
  }
  if (final) {
    const de = rumo(centro);
    for (let i = 1; i <= Math.ceil(raio) + 1; i++) {
      const p = { x: centro.x + i * de.x, y: centro.y + i * de.y };
      const muro = muralhaEm(s, p.x, p.y);
      if (!livreParaTiro(s, ctx, centro, p)) {
        if (final === 'a' && muro?.elemento === 'terra') muro.ateTick = s.tick;
        if (final === 'b') for (const o of alvos) deslocar(s, ctx, o, p, 2);
        break;
      }
      if (final === 'a') celulas.push(p);
    }
  }
  quebrarEm(s, ctx, celulas, e, out, 'fogo');
  if (!caminhoFormula(e, id, 4)) return;
  // O cascalho projeta a onda até a primeira vítima além da área.
  let usados = 0;
  for (const o of s.objetos) {
    if (!o.destrocos || !o.abertoTick || s.tick >= inicioDaVolta(o) || distancia(o, b) > raio || !tiroLivre(s, ctx, centro, o)) continue;
    const de = rumo(o);
    const p = { x: o.x + de.x, y: o.y + de.y };
    if (!livreParaTiro(s, ctx, o, p)) continue;
    const vitima = proximos(s, ctx, e, p, 1.5).find(a => distancia(a, b) > raio);
    if (!vitima) continue;
    o.destrocos--;
    deslocar(s, ctx, vitima, centro, 2);
    if (++usados === 6) break;
  }
}

export function capturar(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, r: Residuo, b: Bomba) {
  const id = idFormula('eter');
  r.rumoX = b.vx || b.alvoX - e.x;
  r.rumoY = b.vy || b.alvoY - e.y;
  const usado = s.residuos?.reduce((n, o) => n + (o.donoId === e.id ? o.detritos ?? 0 : 0), 0) ?? 0;
  const caminho = caminhoFormula(e, id, 3);
  const raio = caminhoFormula(e, id, 2) ? r.raio + 1 : r.raio;
  const armadura = e.retorta?.mutacoes?.reduce((n, d) => n + (d.armadura ?? 0), 0) ?? 0;
  let vagas = 6 - usado - armadura;
  if (caminho === 'b') {
    const capturas = proximos(s, ctx, e, r, raio).filter(o => o.id !== r.presa && o.arquetipo !== 'boss').slice(0, 6);
    for (const o of capturas) if (deslocar(s, ctx, o, r, -1)) vagas--;
  }
  if (vagas <= 0) return;
  // Lastro preserva a coleta de pilhas pesadas até cinco casas sem alargar o puxão de criaturas.
  const coleta = caminho === 'a' && !r.caco ? Math.max(raio,5) : raio;
  const pilhas = s.objetos.filter(o => o.destrocos && o.abertoTick && s.tick < inicioDaVolta(o)
    && distancia(o, r) <= coleta && tiroLivre(s, ctx, r, o));
  pilhas.sort((a, b) => (caminho === 'a' ? (b.destrocos ?? 0) - (a.destrocos ?? 0) : 0)
    || distancia(a, r) - distancia(b, r) || a.y - b.y || a.x - b.x);
  for (const p of pilhas) {
    if (!p.destrocos || vagas <= 0) break;
    const n = Math.min(vagas, p.destrocos);
    for (let i=0; i<n; i++) registrarCaptura(r,p,s.tick,'pedra');
    p.destrocos -= n;
    vagas -= n;
    r.detritos = (r.detritos ?? 0) + n;
  }
}

export function compactar(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, r: Residuo) {
  const final = caminhoFormula(e, idFormula('eter'), 5);
  if (final === 'a' && r.detritos) erguerRelevo(s, ctx, e, idFormula('eter'), r.id, [ponto(r)]);
  if (final !== 'b' && !contem(r, 'fulminato')) return;
  for (const o of proximos(s, ctx, e, r, 3)) {
    const de = final === 'b' ? { x: o.x - Math.sign(r.rumoX ?? 0), y: o.y - Math.sign(r.rumoY ?? 0) } : r;
    deslocar(s, ctx, o, de, 3);
  }
}

/** A gota só encontra um hospedeiro. Uma carga que tocou a resina segue o
 * mesmo vínculo, sem poder capturar outras cargas em série. */
export function aderir(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, b: Bomba) {
  if (!contem(b, 'resina') || b.adesivo !== undefined) return;
  const id = idFormula('resina');
  if (b.fixada && caminhoFormula(e, id, 2)) {
    const o = proximos(s, ctx, e, b, 0.8)[0];
    if (o) {
      delete b.fixada;
      b.presa = o.id;
      b.ateTick = Math.min(b.ateTick, s.tick + ticksDe(2600));
      const gota = s.residuos?.find(r => r.donoId === e.id && r.a === 'resina' && !r.b && !r.presa && distancia(r, b) < 0.8);
      if (gota) gota.presa = o.id;
    }
  }
  if (!b.presa && !b.fixada) return;
  for (const outra of s.bombas ?? []) {
    if (outra === b || outra.donoId !== e.id || !livre(outra) || distancia(outra, b) >= 0.7) continue;
    // Misturas e sequências têm reação própria no contato com a resina.
    if (outra.b || outra.sequencia || outra.combo || outra.oficio || contem(outra, 'eter')) continue;
    outra.vx = outra.vy = 0;
    outra.adesivo = b.id;
    outra.ateTick = Math.min(outra.ateTick, b.ateTick);
    if (b.presa && caminhoFormula(e, id, 4)) outra.presa = b.presa;
    else outra.fixada = true;
  }
}

export function elo(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, r: Residuo, host: Entidade) {
  if (!contem(r, 'resina') || caminhoFormula(e, idFormula('resina'), 3) !== 'b') return;
  if (!r.elo) {
    const tocou = proximos(s, ctx, e, host, 1.5).find(o => o !== host);
    if (tocou) r.elo = tocou.id;
  }
  if (!r.elo || distancia(r, host) < 1) return;
  const o = buscarEntidade(s, r.elo);
  if (o && vivo(o) && podeFerir(e, o, ctx.modo) && distancia(o, host) > 1.5 && tiroLivre(s, ctx, o, host)) deslocar(s, ctx, o, host, -1);
}

export function toparComPedra(s: EstadoJogo, e: Entidade, b: Bomba) {
  if (!contem(b, 'mercurio') || !caminhoFormula(e, idFormula('mercurio'), 4)) return false;
  const p = ponto(b);
  if (p.x === b.pedraX && p.y === b.pedraY) return false;
  b.pedraX = p.x;
  b.pedraY = p.y;
  return s.objetos.some(o => o.x === p.x && o.y === p.y && o.destrocos && o.abertoTick && s.tick < inicioDaVolta(o));
}

function desvio(s: EstadoJogo, ctx: ContextoSimulacao, de: Celula, ate: Celula) {
  const x = Math.sign(ate.x - de.x), y = Math.sign(ate.y - de.y);
  for (const lado of [1, -1, 2, -2]) {
    const via = { x: de.x - lado * y, y: de.y + lado * x };
    if (livreParaTiro(s, ctx, de, via) && tiroLivre(s, ctx, via, ate)) return via;
  }
  return null;
}

export function seguirCalor(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, b: Bomba) {
  const id = idFormula('enxofre');
  const anterior = b.alvo ? buscarEntidade(s, b.alvo) : undefined;
  const atual = anterior && vivo(anterior) && podeFerir(e, anterior, ctx.modo) ? anterior : null;
  const final = caminhoFormula(e, id, 5);
  const outras = final ? s.bombas?.filter(c => c.id !== b.id && c.donoId === e.id && contem(c, 'enxofre') && livre(c)) ?? [] : [];
  let alvo = atual ?? presa(s, ctx, e, b, b.ultimo);
  if (b.oficio?.id !== 'faro_marcado') {
    if (!atual && b.alvo && caminhoFormula(e, id, 2)) {
      alvo = proximos(s, ctx, e, b, 8).find(o => (o.x - b.x) * b.vx + (o.y - b.y) * b.vy > 0) ?? alvo;
    }
    if (final === 'a' && outras.some(c => c.id < b.id && c.alvo === alvo?.id)) {
      alvo = proximos(s, ctx, e, b, 8).find(o => !outras.some(c => c.alvo === o.id)) ?? alvo;
    }
    if (final === 'b') {
      const primeira = outras.find(c => c.id < b.id && c.alvo);
      const presaComum = primeira?.alvo && buscarEntidade(s, primeira.alvo);
      if (presaComum && vivo(presaComum) && podeFerir(e, presaComum, ctx.modo)) alvo = presaComum;
    }
  }
  if (!alvo) return;
  b.alvo = alvo.id;
  const origem = ponto(b);
  if (caminhoFormula(e, id, 4) && !tiroLivre(s, ctx, origem, alvo)) return desvio(s, ctx, origem, alvo) ?? alvo;
  if (final === 'b' && outras.length && distancia(alvo, b) > 2 && s.tick - b.desdeTick < 18) {
    const lado = outras.filter(c => c.id < b.id).length % 2 ? 1 : -1;
    const via = { x: origem.x - lado * Math.sign(alvo.y - origem.y), y: origem.y + lado * Math.sign(alvo.x - origem.x) };
    if (livreParaTiro(s, ctx, origem, via)) return via;
  }
  return alvo;
}
