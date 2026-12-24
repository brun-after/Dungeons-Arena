import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { soltarDestrocos } from './destrocos-soltos';
import { autoAlvo } from './selecao-de-alvos';
import { msDe, ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { inicioDaVolta } from '../world/reconstrucao';
import { resolverHabilidade } from './compilar-habilidade';
import { processarArremesso, voosDoArremesso, type ChoqueDeDestroco } from './arremesso-em-massa';
import { hash01 } from './entrega/rota';
import type { FonteDeDano } from './dano';
import { alvosDaForma } from './formas';
import { celulaOcupada } from './geometria';
import { aplicarImpacto } from './golpe';
import type { Habilidade } from './habilidades';
import { tiroLivre } from './linha-de-tiro';
import { anelDePedra, erguerRelevo } from './relevo-temporario';
import { muralhaEm } from './tatica';
import { RAIO_DESTROCOS, REUNIR_MS, VORTICE_MS } from './telecinese-catalogo';

export { REUNIR_MS };

export interface OrigemDeDestrocos extends Celula {
  quantidade: number;
  /** A reserva retira as últimas peças. A pilha pode até se regenerar durante o voo. */
  primeira?: number;
  forma?: string;
  reacao?: import('./elementos').Elemento;
  abertoTick?: number;
  expiraEm?: number;
}

export function formaDoDestroco(o: Pick<import('../core/estado').ObjetoNoMundo, 'ref' | 'itemId'>): string {
  if (o.ref !== 'fonte_natural') return o.ref ?? 'pedra';
  return o.itemId === 'erva_lunar' ? 'arbusto' : o.itemId === 'minerio_ferro' ? 'minerio' : 'madeira';
}

export interface Telecinese extends Celula {
  id: string;
  chave: string;
  acaoId: number;
  fonte: FonteDeDano;
  origens: readonly OrigemDeDestrocos[];
  quantidade: number;
  mira: Celula;
  inicio: number;
  esperaAte?: number;
  alcanceBusca?: number;
  suspensaDesde?: number;
  atingidos: string[];
  choques?: ChoqueDeDestroco[];
  /** Marco 63 (23/12/2026, D-236): o arremesso cheio num alvo só já deu a carga da ultimate do Artífice. */
  cheio?: boolean;
}

/** O servidor escolhe as pilhas e reserva todas de uma vez, antes de cobrar mana. */
export function recolherDestrocos(estado: EstadoJogo, ctx: ContextoSimulacao, de: Celula, mira: Celula, id: string,
  regra: { minimo: number; limite: number }): OrigemDeDestrocos[] | undefined {
  const perto = id === 'telecinese_puxao' ? mira : de;
  const distancia = (o: Celula) => Math.hypot(o.x - perto.x, o.y - perto.y);
  const pilhas = estado.objetos.filter(o => o.destrocos && o.abertoTick && estado.tick < inicioDaVolta(o)
    && Math.hypot(o.x - de.x, o.y - de.y) <= RAIO_DESTROCOS && tiroLivre(estado, ctx, o, de))
    .sort((a, b) => distancia(a) - distancia(b) || a.y - b.y || a.x - b.x);
  if (pilhas.reduce((n, o) => n + (o.destrocos ?? 0), 0) < regra.minimo) return;
  let resta = regra.limite;
  const origens: OrigemDeDestrocos[] = [];
  for (const o of pilhas) {
    if (!o.destrocos || resta <= 0) break;
    const quantidade = Math.min(resta, o.destrocos);
    o.destrocos -= quantidade;
    origens.push({ x: o.x, y: o.y, quantidade, primeira: o.destrocos, forma: formaDoDestroco(o),
      abertoTick: o.abertoTick, expiraEm: inicioDaVolta(o), ...(o.reacao && { reacao: o.reacao }) });
    resta -= quantidade;
  }
  return origens;
}

export function lancarDestrocos(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade, acaoId: number, fonte: FonteDeDano,
  mira: Celula, origens: readonly OrigemDeDestrocos[], alcance: number): void {
  const quantidade = origens.reduce((n, o) => n + o.quantidade, 0);
  const origem = celulaOcupada(ator);
  const busca = hab.id === 'telecinese_redemoinho' ? 3 : alcance;
  const alvo = alvoDoVortice(estado,ctx,ator,origem,busca);
  const esperar = !alvo;
  (estado.telecineses ??= []).push({ id: hab.id, chave: hab.chave, acaoId, fonte, ...origem, origens, quantidade,
    mira: alvo && mira.x === origem.x && mira.y === origem.y && hab.tipoArea !== 'ao_redor' ? celulaOcupada(alvo) : mira,
    ...(esperar && {esperaAte: estado.tick + ticksDe(VORTICE_MS), alcanceBusca: busca}),
    inicio: estado.tick, atingidos: [] });
}

function alvoDoVortice(s: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, centro: Celula, alcance: number) {
  return autoAlvo(s,ctx,ator,alcance,e => Math.hypot(e.x-centro.x,e.y-centro.y) <= alcance
    && !muralhaEm(s,e.x,e.y) && tiroLivre(s,ctx,centro,celulaOcupada(e)),centro);
}

export const raioDoCerco = (n: number) => Math.min(4, 1 + Math.floor(n / 6));
export const porteDaLanca = (n: number) => Math.sqrt(n);

export interface Voo extends Celula {
  /** Mantém a identidade mesmo quando outra peça já saiu da trajetória. */
  indice: number;
  partida: number;
  altura: number;
  onda: number;
  angulo: number;
  raio: number;
  /** Ponto onde o rastro muda de direção ao ricochetear. */
  desvio?: { x: number; y: number; altura: number; ms: number };
}

/** O cliente amostra a mesma trajetória do impacto. Somente o servidor registra acertos. */
export function voos(t: Telecinese, ms: number, incluirEmEspera = false): Voo[] {
  if (t.esperaAte !== undefined) return [];
  if (!incluirEmEspera && ms < REUNIR_MS) return [];
  if (t.id === 'telecinese_arremesso') return voosDoArremesso(t, ms, incluirEmEspera);
  const tempo = Math.max(0, ms - REUNIR_MS);
  const semente = t.inicio + 31 * t.acaoId;
  const variar = (i: number, canal: number) => hash01(semente, 4 * i + canal) * 2 - 1;
  const lista: Voo[] = [];
  const rumo = Math.atan2(t.mira.y - t.y, t.mira.x - t.x);
  const raio = Math.min(2.2, 1.3 + 0.1 * t.quantidade);
  const escrever = (x: number, y: number, angulo: number, altura = 0.55, onda = 0, r = 0.56, indice = lista.length, atraso = 0) => {
    lista.push({ x, y, angulo, altura, onda, raio: r, indice, partida: REUNIR_MS + atraso });
  };
  const disparar = (angulo: number, distancia: number, lateral = 0, onda = 0, largura = 0.56, indice = lista.length, atraso = 0) => {
    if ((!incluirEmEspera && distancia < 0) || distancia > 7.5) return;
    distancia = Math.max(0, distancia);
    const dx = Math.cos(angulo), dy = Math.sin(angulo);
    escrever(t.x + dx * distancia - dy * lateral, t.y + dy * distancia + dx * lateral, angulo, 0.63, onda, largura, indice, atraso);
  };
  switch (t.id) {
    case 'telecinese_redemoinho': {
      if (tempo >= 2100) break;
      const fase = tempo / 700;
      const n = Math.min(12, t.quantidade);
      for (let i = 0; i < n; i++) {
        const a = (fase + (i + variar(i, 0) * 0.33) / n) * Math.PI * 2;
        const oscilacao = a * 2 + variar(i, 1) * Math.PI;
        const r = raio + 0.26 * Math.cos(oscilacao);
        escrever(t.x + r * Math.cos(a), t.y + r * Math.sin(a), a + Math.PI / 2, 0.65 + Math.sin(oscilacao) * 0.3, Math.floor(fase), 0.8);
      }
      break;
    }
    case 'telecinese_lanca':
      disparar(rumo, Math.max(0, tempo - 220) / 78, 0, 0, 0.48 + porteDaLanca(t.quantidade) * 0.1, 0, 220);
      break;
    case 'telecinese_trinca':
    case 'telecinese_rajada': {
      const forte = t.id === 'telecinese_trinca';
      for (let i = 0; i < t.quantidade; i++) {
        const atraso = i * (forte ? 420 : 125);
        const distancia = (tempo - atraso) / (forte ? 102 : 56);
        const lateral = 0.38 * variar(i, 0) * Math.sin(Math.max(0, distancia) * 0.93 + variar(i, 1) * Math.PI);
        disparar(rumo, distancia, lateral, i, 0.56, i, atraso);
      }
      break;
    }
    case 'telecinese_leque': {
      const n = Math.min(3,t.quantidade);
      for (let i = 0; i < n; i++) {
        const atraso = i === Math.floor(n/2) ? 0 : 53 + 40 * variar(i, 0);
        const angulo = rumo + (i - Math.floor(n/2)) * 0.43 + 0.05 * variar(i, 1);
        disparar(angulo, (tempo - atraso) / (82 + 9 * variar(i, 2)), 0, 0, 0.56, i, atraso);
      }
      break;
    }
    case 'telecinese_puxao': {
      const de = t.suspensaDesde === undefined ? t.origens[0] : t;
      const ate = t.suspensaDesde === undefined ? t : t.mira;
      if (de && tempo <= 500) escrever(de.x + (ate.x - de.x) * tempo / 500, de.y + (ate.y - de.y) * tempo / 500,
        Math.atan2(ate.y - de.y, ate.x - de.x));
      break;
    }
    case 'telecinese_prensa': {
      if (tempo > 460) break;
      if (t.quantidade === 1) {
        escrever(t.mira.x - 2 * (1 - tempo / 460), t.mira.y, 0);
        break;
      }
      for (const lado of [-1, 1]) {
        const d = lado * 2 * (1 - tempo / 460);
        for (let i = -1; i <= 1; i++) escrever(t.mira.x + d, t.mira.y + i, lado === 1 ? Math.PI : 0);
      }
      break;
    }
    case 'telecinese_chuva': {
      for (let i = 0; i < Math.min(16, t.quantidade); i++) {
        const q = (tempo - i * 45) / 440;
        if ((!incluirEmEspera && q < 0) || q > 1.08) continue;
        const d = i === 0 ? 0 : 1.32 + 0.55 * variar(i, 0);
        const a = i * 2.4 + variar(i, 1) * 0.72;
        const altura = (4 + variar(i, 2) * 0.9) * (1 - Math.max(0, q) ** 2);
        escrever(t.mira.x + d * Math.cos(a), t.mira.y + d * Math.sin(a), a, Math.max(0, altura), 0, 1, i, i * 45);
      }
      break;
    }
  }
  return lista;
}

function multiplicador(t: Telecinese): number {
  if (t.id === 'telecinese_rajada') return 0.32;
  if (t.id === 'telecinese_trinca') return 0.6;
  if (t.id === 'telecinese_redemoinho') return 0.48;
  return 1 + Math.min(0.8, (t.quantidade - 1) * 0.06);
}

export function processarTelecineses(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  if (!estado.telecineses) return;
  estado.telecineses = estado.telecineses.filter(t => {
    const ator = buscarEntidade(estado, t.fonte.id);
    if (t.esperaAte !== undefined) {
      // Só a órbita acompanha o conjurador. Ao disparar, a origem do voo fica fixa.
      if (ator && vivo(ator)) {
        t.x = ator.x;
        t.y = ator.y;
      }
      if (!ator || !vivo(ator) || estado.tick >= t.esperaAte) {
        for (const o of t.origens) soltarDestrocos(estado,t,o);
        return false;
      }
      if (estado.tick-t.inicio < ticksDe(REUNIR_MS)) return true;
      const alvo = alvoDoVortice(estado,ctx,ator,t,t.alcanceBusca ?? 0);
      if (!alvo) return true;
      t.mira = celulaOcupada(alvo);
      t.suspensaDesde = t.inicio;
      t.inicio = estado.tick - ticksDe(REUNIR_MS);
      delete t.esperaAte;
      delete t.alcanceBusca;
    }
    if (!ator || !vivo(ator)) return false;
    const ms = msDe(estado.tick - t.inicio);
    if (ms < REUNIR_MS) return true;
    if (t.id === 'telecinese_cerco') {
      erguerRelevo(estado, ctx, ator, t.id, t.acaoId, anelDePedra(t.mira, raioDoCerco(t.quantidade)), true);
      return false;
    }
    const hab = resolverHabilidade(ctx, t.chave);
    if (!hab) return false;
    if (t.id === 'telecinese_arremesso') return processarArremesso(estado, ctx, ator, hab, t, ms, saida);
    const trajetos = voos(t, ms);
    if (!trajetos.length) return false;
    const fonte = { ...t.fonte, multDano: t.fonte.multDano * multiplicador(t) };
    const ondas = new Map<number, Celula[]>();
    for (const p of trajetos) {
      if (p.altura > 1 || (t.id === 'telecinese_lanca' && ms < REUNIR_MS + 220)) continue;
      const celulas = ondas.get(p.onda) ?? [];
      const raio = p.raio + 0.15;
      for (let y = Math.ceil(p.y - raio); y <= p.y + raio; y++) for (let x = Math.ceil(p.x - raio); x <= p.x + raio; x++) {
        if (Math.hypot(x - p.x, y - p.y) <= raio) celulas.push({ x, y });
      }
      ondas.set(p.onda, celulas);
    }
    for (const [onda, celulas] of ondas) {
      for (const alvo of alvosDaForma(estado, ctx, ator, hab, celulas)) {
        const chave = String(onda) + '/' + alvo.id;
        const pos = celulaOcupada(alvo);
        if (t.atingidos.includes(chave) || muralhaEm(estado, pos.x, pos.y) || !tiroLivre(estado, ctx, t, pos)) continue;
        t.atingidos.push(chave);
        aplicarImpacto(estado, ctx, alvo, { fonte, hab, acaoId: t.acaoId, indice: t.atingidos.length - 1, mira: t.mira }, saida);
      }
    }
    return true;
  });
  if (!estado.telecineses.length) delete estado.telecineses;
}
