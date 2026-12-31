import { moldarTerra } from '../relevo-temporario';
// 02/12/2026. A reação tem uma única ação e uma única fonte de poder. As fases guardam a
// célula real e a fonte do lançamento para replay, reconexão e impactos que ainda podem ser esquivados.
import type { Celula } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo, type FaseAgendada } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { msDe, ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import { vizinhosDe } from '../../entities/vizinhanca';
import { podeAjudar, podeFerir } from '../../modos/relacao';
import { passavel } from '../../world/fase';
import { refugioProtege } from '../../world/refugio';
import type { FonteDeDano } from '../dano';
import { faixaDaFormula } from '../dados';
import { anotarDeslocamento, aplicarEfeito } from '../efeitos';
import { avancar } from '../efeitos-instantaneos';
import { alvosDaForma, bresenham } from '../formas';
import { celulaOcupada, chebyshev } from '../geometria';
import { aplicarImpacto, type Impacto } from '../golpe';
import type { Habilidade } from '../habilidades';
import { elementoDoCenario, quebrarEm } from '../quebraveis';
import { construirEfeito } from '../registro-efeitos';
import { saltar } from '../saltos';
import { tiroLivre } from '../linha-de-tiro';
import { domDe } from './dons';
import { sinalExtraordinario } from './extraordinarias';
import { celulasDoFenomeno } from './figura';
import type { Fenomeno } from './fenomenos';
import { iniciarFortaleza } from './fortaleza';
import { acompanharRaiz, alcanceDaRaiz, romperRaiz } from './raiz-ritual';
import type { Ritual } from './rituais';
import { abrirRetorno } from './retorno';
import { fixarCoroa, iniciarPacto, ramificarFloresta } from './vinculos-extraordinarios';

export interface PulsoAlquimico {
  fonte: FonteDeDano;
  geracao: number;
  geracaoPresa?: number;
  /** Saldo do enxerto até o pulso anterior. A Sinapse é a definição imutável da runa ainda disponível. */
  danoRaiz?: number;
  curaRaiz?: number;
  sinapse?: Ritual;
  ventoPreso?: boolean;
  vagem?: number;
  presaX?: number;
  presaY?: number;
  inicio: number;
  indice: number;
  total: number;
  raio: number;
  intervalo: number;
  /** Até este tick o corpo de quem lançou é a matéria em trânsito. */
  chegada: number;
  alcance: number;
}

const viaja = (f: Fenomeno) => f.ancora === 'travessia' || f.eco === 'passo';

export function iniciarFenomeno(st: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, h: Habilidade, base: Omit<Impacto, 'indice'>, alvo: Entidade | null, mira: Celula, alcance: number, saida: EventoSimulacao[]): void {
  const f = h.fenomeno;
  if (!f) return;
  const r = ctx.balance.alquimia.fenomeno;
  const de = celulaOcupada(ator);
  let em = mira;
  let chegada = 0;
  if (viaja(f)) {
    if (avancar(st, ctx, ator, mira, alcance)) {
      anotarDeslocamento(saida, st.tick, ator, de.x, de.y, { id: ator.id, ...de, acaoId: base.acaoId }, 'avanco', ctx);
      chegada = ator.deslize?.ateTick ?? st.tick;
    }
    em = celulaOcupada(ator);
  }
  // Os materiais voltados a quem lança se aplicam uma vez mesmo que a área não contenha ninguém.
  for (const ef of h.efeitos) if (ef.em === 'conjurador') aplicarEfeito(st, ctx, ator, ef, ator, em, saida);
  const entrega = h.entrega;
  const cadencia = entrega?.cadencia;
  const dom = domDe(f.dom);
  const intervaloMs = cadencia === 'salva' ? ctx.balance.entrega.salva.intervaloMs
    : cadencia === 'rajada' ? ctx.balance.entrega.rajada.intervaloMs : r.pulsoMs;
  const pulsosMaterial = entrega?.cadencia === 'salva' ? entrega.quantidade
    : entrega?.cadencia === 'rajada' ? Math.ceil(entrega.duracaoMs / intervaloMs)
    : entrega?.permanencia === 'pulsa' || entrega?.origem === 'circulos_atras' ? 2 : entrega?.corpo === 'graos' ? 3 : 1;
  const pulso: PulsoAlquimico = {
    fonte: base.fonte, geracao: ator.geracao, inicio: st.tick, indice: 0, raio: h.raioArea + (f.eco === 'passo' && f.ancora === 'travessia' && chegada ? 1 : 0),
    alcance, total: Math.max(f.figuras.length, dom?.pulsos ?? 1, pulsosMaterial, f.operacao === 'bastiao' ? chebyshev(de, em) : 1), intervalo: Math.max(1, ticksDe(dom?.intervaloMs ?? intervaloMs)), chegada,
  };
  const presa = alvo ?? (f.ancora === 'presa' ? presaPerto(st, ctx, ator, mira, h.raioArea) : undefined);
  if ((h.extraordinaria === 'floresta' || h.ritual?.raiz) && presa) pulso.geracaoPresa = presa.geracao;
  const aviso = f.traco === 'queda' ? ticksDe(ctx.balance.entrega.ceu.quedaMs) : 0;
  const fase = { atorId: ator.id, acaoId: base.acaoId, chave: h.chave, alvoId: presa?.id ?? null, x: em.x, y: em.y, origemX: de.x, origemY: de.y, tick: Math.max(chegada, st.tick + aviso), pulso };
  if (fase.tick <= st.tick) pulsarFenomeno(st, ctx, ator, h, fase, pulso, saida);
  else (st.fases ??= []).push(fase);
}

function presaPerto(st: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, em: Celula, raio: number): Entidade | undefined {
  return vizinhosDe(st, em.x, em.y, raio).filter(e => vivo(e) && e.invisivelAteTick <= st.tick && podeFerir(ator, e, ctx.modo)
    && !refugioProtege(st, ctx, ator, e) && chebyshev(em, celulaOcupada(e)) <= raio)
    .sort((a, b) => chebyshev(em, a) - chebyshev(em, b) || (a.id < b.id ? -1 : 1))[0];
}

/** Um selo fixo pode ficar vazio. Um caçador escolhe de novo. Uma órbita acompanha o dono vivo. */
function centroDoPulso(st: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, f: Fenomeno, fase: FaseAgendada, p: PulsoAlquimico): Celula | null {
  const mira = { x: fase.x, y: fase.y };
  const raio = ctx.balance.alquimia.fenomeno.raioBusca;
  if (f.operacao === 'bastiao') return bresenham({ x: fase.origemX ?? ator.x, y: fase.origemY ?? ator.y }, mira)[p.indice] ?? mira;
  if (f.dom === 'perseguir' && p.indice > 0) {
    const proximo = presaPerto(st, ctx, ator, mira, Math.min(2, raio));
    if (proximo && tiroLivre(st, ctx, mira, proximo)) return celulaOcupada(proximo);
    return mira;
  }
  switch (f.ancora) {
    case 'corpo': return celulaOcupada(ator);
    case 'caça': {
      const presa = presaPerto(st, ctx, ator, mira, raio);
      return presa ? celulaOcupada(presa) : mira;
    }
    case 'presa': {
      const alvo = fase.alvoId ? buscarEntidade(st, fase.alvoId) : presaPerto(st, ctx, ator, mira, p.raio);
      if (alvo && vivo(alvo) && podeFerir(ator, alvo, ctx.modo) && chebyshev(mira, alvo) <= raio && !refugioProtege(st, ctx, ator, alvo)) return celulaOcupada(alvo);
      return mira;
    }
    case 'servo': {
      const servos = vizinhosDe(st, mira.x, mira.y, raio).filter(e => vivo(e) && !e.invocacao?.copiaPostoDe && e.invocacao?.donoId === ator.id && chebyshev(mira, e) <= raio);
      const servo = servos.sort((a, b) => chebyshev(mira, a) - chebyshev(mira, b) || (a.id < b.id ? -1 : 1))[0];
      return servo ? celulaOcupada(servo) : mira;
    }
    case 'vigia': return p.indice || presaPerto(st, ctx, ator, mira, p.raio) ? mira : null;
    default: return mira;
  }
}

function gravarChao(st: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, h: Habilidade, fonte: FonteDeDano, celulas: Celula[], atingidos: string[]): void {
  if (!h.formulaDano) return;
  const r = ctx.balance.entrega.trilha;
  const f = faixaDaFormula(h.formulaDano);
  const valor = Math.max(1, Math.round((f.min + f.max) / 2 * fonte.multRolagem * fonte.multDano * r.pctDoGolpe / 100));
  for (const c of celulas) if (passavel(ctx.fase, c.x, c.y)) st.rastros.push({
    ...c, donoId: ator.id, equipeDono: ator.equipe, tipo: 'rastro_dano', valor, interno: null,
    ateTick: st.tick + ticksDe(r.duracaoMs), atingidos: [...atingidos],
  });
}

export function pulsarFenomeno(st: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, h: Habilidade, fase: FaseAgendada, p: PulsoAlquimico, saida: EventoSimulacao[]): void {
  const f = h.fenomeno;
  if (!f || fase.acaoId === undefined || ator.geracao !== p.geracao || !vivo(ator)) return;
  const r = ctx.balance.alquimia.fenomeno;
  const preso = fase.alvoId ? buscarEntidade(st, fase.alvoId) : null;
  const raiz = h.ritual?.raiz ? h.ritual : undefined;
  // Todas as variações da Raiz acompanham a presa original até a última batida ou a ruptura.
  if (f.operacao === 'enxerto') {
    const floresta = h.extraordinaria === 'floresta';
    const alcance = raiz ? alcanceDaRaiz(ctx, raiz, p) : p.alcance;
    if (!preso || !vivo(preso) || chebyshev(ator, preso) > alcance || !tiroLivre(st, ctx, ator, preso)
      || ((floresta || raiz) && (p.geracaoPresa !== preso.geracao || !podeFerir(ator, preso, ctx.modo) || refugioProtege(st, ctx, ator, preso)))) {
      if (raiz && preso && p.indice > 0 && p.geracaoPresa === preso.geracao) romperRaiz(st, ctx, ator, preso, raiz, fase.acaoId, p, saida);
      if (floresta && p.indice > 0) sinalExtraordinario(saida, st.tick, ator, 'floresta', 'fim', ator, preso ?? fase, r.pulsoMs);
      return;
    }
    if (floresta && p.indice === 0) sinalExtraordinario(saida, st.tick, ator, 'floresta', 'inicio', ator, preso,
      msDe(p.total * p.intervalo), ctx.balance.alquimia.extraordinarias.floresta.raio);
  }
  const centro = (h.extraordinaria === 'floresta' || raiz) && preso ? celulaOcupada(preso) : centroDoPulso(st, ctx, ator, f, fase, p);
  if (!centro) {
    if (st.tick < p.inicio + ticksDe(r.vigiaMs)) (st.fases ??= []).push({ ...fase, tick: st.tick + 1 });
    return;
  }
  const de = { x: fase.origemX ?? ator.x, y: fase.origemY ?? ator.y };
  if (h.extraordinaria === 'retorno' && p.indice === 0 && p.chegada && chebyshev(de, centro) > 0) abrirRetorno(st, ctx, ator, h, de, saida);
  const figura = f.figuras[p.indice % f.figuras.length] ?? 'disco';
  const ultimo = p.indice + 1 === p.total;
  const raio = f.operacao === 'moinho' ? Math.min(r.raioMax, p.indice + 1) : p.raio + (f.traco === 'dilatacao' && ultimo ? 1 : 0);
  if (h.raioArea !== raio) h = { ...h, raioArea: raio };
  const celulas = celulasDoFenomeno(h, figura, de, centro).filter(c => passavel(ctx.fase, c.x, c.y));
  const mostrar = (em: Celula) => saida.push({ t: 'pulsoAlquimico', tick: st.tick, fonteId: ator.id, chave: h.chave, x: em.x, y: em.y, deX: de.x, deY: de.y, raio, figura });
  mostrar(centro);
  const fonte = { ...p.fonte, multDano: p.fonte.multDano / p.total, multCura: p.fonte.multCura / p.total };
  const hostil: Habilidade = { ...h, politicaAlvo: 'celula', formulaCura: null, efeitos: h.efeitos.filter(e => e.em !== 'conjurador') };
  const apoio: Habilidade = { ...h, politicaAlvo: 'aliados', formulaDano: null, efeitos: [] };
  let zona = celulas;
  if (f.operacao === 'quarentena') {
    zona = [];
    for (const aliado of alvosDaForma(st, ctx, ator, apoio, celulas)) {
      if (!aliado.efeitos.some(e => e.tipo === 'envenenado' && e.ateTick > st.tick)) continue;
      aliado.efeitos = aliado.efeitos.filter(e => e.tipo !== 'envenenado');
      const ponto = celulaOcupada(aliado);
      zona.push(...celulasDoFenomeno(h, 'disco', ponto, ponto));
      mostrar(ponto);
    }
  }
  let atingidos = h.formulaDano ? alvosDaForma(st, ctx, ator, hostil, zona) : [];
  if (f.operacao === 'sutura') {
    atingidos = atingidos.sort((a,b) => chebyshev(de,a) - chebyshev(de,b)).slice(0,1);
  } else if (f.operacao === 'enxerto') atingidos = atingidos.filter(e => e === preso);
  const deCampo = f.operacao === 'enxerto' || f.ancora === 'vigia' || h.entrega?.permanencia === 'pulsa'
    || (f.ancora === 'mira' && p.total > 1);
  const impacto = { acaoId: fase.acaoId, fonte, hab: hostil, mira: centro, deCampo };
  let ceifado = 0;
  let primeiroFerido: Entidade | undefined;
  atingidos.forEach((e, indice) => {
    const hp = e.hp;
    const detona = f.traco === 'detonacao' && e.efeitos.some(ef => ef.tipo === 'marcado' && ef.ateTick > st.tick);
    const golpe = detona ? { ...impacto, fonte: { ...fonte, multDano: fonte.multDano * (1 + r.detonacaoPct / 100) } } : impacto;
    aplicarImpacto(st, ctx, e, { ...golpe, indice, secundario: indice > 0 }, saida);
    if (e.hp < hp && vivo(e)) primeiroFerido ??= e;
    ceifado += Math.max(0, hp - e.hp);
  });
  if (h.extraordinaria === 'floresta' && preso) {
    if (ceifado > 0) ramificarFloresta(st, ctx, ator, preso, fase.acaoId, ceifado, saida);
    if (ultimo) sinalExtraordinario(saida, st.tick, ator, 'floresta', 'fim', ator, preso, r.pulsoMs);
  }
  if (h.extraordinaria === 'coroa' && ultimo) fixarCoroa(st, ctx, ator, centro, raio, saida);
  const presente = ultimo ? domDe(f.dom)?.efeito : undefined;
  const destino = presente?.em === 'conjurador' ? ator : primeiroFerido;
  if (destino && presente && vivo(destino)) {
    aplicarEfeito(st, ctx, destino, presente, { id: ator.id, x: ator.x, y: ator.y, habilidadeId: h.id, acaoId: fase.acaoId }, centro, saida);
  }
  if (elementoDoCenario(ctx, hostil) === 'terra') moldarTerra(st, ctx, ator, h.id, fase.acaoId, centro);
  if (hostil.formulaDano) quebrarEm(st, ctx, celulas, ator, saida, elementoDoCenario(ctx, hostil));
  if (atingidos[0] && h.saltos) saltar(st, ctx, ator, hostil, atingidos[0], h.saltos.quantidade, impacto, atingidos.map(e => e.id), saida);
  if (ceifado > 0 && (f.dom === 'dreno' || f.efeito === 'roubo_de_vida' || f.eco === 'espirito' || f.traco === 'sifao' || f.operacao === 'enxerto') && vivo(ator)) {
    const fontes = f.eco === 'espirito' && (f.efeito === 'roubo_de_vida' || f.traco === 'sifao' || f.operacao === 'enxerto') ? 2 : 1;
    const antes = ator.hp;
    aplicarEfeito(st, ctx, ator, construirEfeito('cura', { valor: Math.max(1, Math.round(ceifado * fontes * r.sifaoPct / 100)) }), ator, null, saida);
    if (raiz?.runa === 'sagrado') p.curaRaiz = (p.curaRaiz ?? 0) + ator.hp - antes;
  }
  if (raiz && preso) acompanharRaiz(st, ctx, ator, preso, raiz, fase.acaoId, p, ceifado, saida);
  if (f.operacao === 'sutura' && atingidos[0] && ceifado > 0) {
    const vitima = celulaOcupada(atingidos[0]);
    const rumo = { x: centro.x - de.x, y: centro.y - de.y };
    const escala = p.alcance / Math.max(1, chebyshev(de, centro));
    const fim = { x: de.x + Math.round(rumo.x * escala), y: de.y + Math.round(rumo.y * escala) };
    const linha = bresenham(de, fim).filter(c => chebyshev(de,c) > chebyshev(de,vitima) && tiroLivre(st, ctx, vitima, c));
    const aliado = alvosDaForma(st, ctx, ator, apoio, linha).filter(e => e.hp < e.hpMax && podeAjudar(ator, e, ctx.modo))
      .sort((a,b) => chebyshev(vitima,a) - chebyshev(vitima,b))[0];
    if (aliado) {
      const antes = aliado.hp;
      aplicarEfeito(st, ctx, aliado, construirEfeito('cura', { valor: Math.max(1, Math.round(ceifado * r.suturaPct / 100)) }), ator, null, saida);
      if (h.extraordinaria === 'pacto' && aliado.hp > antes) iniciarPacto(st, ctx, ator, atingidos[0], aliado, saida);
      saida.push({ t: 'pulsoAlquimico', tick: st.tick, fonteId: ator.id, chave: h.chave, x: aliado.x, y: aliado.y, deX: vitima.x, deY: vitima.y, raio: 0, figura: 'trilho' });
    }
  }
  if (f.eco === 'guarda' || (f.operacao !== 'sutura' && (f.sustento || h.formulaCura))) {
    if (f.operacao === 'sutura') apoio.formulaCura = null;
    const valor = Math.max(1, Math.round(r.escudo * fonte.multCura * (f.eco === 'guarda' && f.sustento ? 2 : 1)));
    if (!apoio.formulaCura || f.eco === 'guarda') apoio.efeitos = [construirEfeito('escudo', { valor, duracaoMs: r.escudoMs })];
    alvosDaForma(st, ctx, ator, apoio, celulas).forEach((e, indice) => { aplicarImpacto(st, ctx, e, { ...impacto, hab: apoio, indice }, saida); });
  }
  const parou = f.operacao === 'bastiao' && (atingidos.length > 0 || !passavel(ctx.fase, centro.x, centro.y));
  if ((ultimo || parou) && (f.operacao === 'bastiao' || f.operacao === 'prisma' || f.traco === 'parede')) {
    const antes = st.camposTaticos?.length ?? 0;
    aplicarEfeito(st, ctx, ator, construirEfeito('muralha_pedra'), ator, centro, saida);
    if (h.extraordinaria === 'fortaleza' && (st.camposTaticos?.length ?? 0) > antes) iniciarFortaleza(st, ctx, ator, h.id, centro, saida);
  }
  if (!ultimo && !parou) {
    (st.fases ??= []).push({ ...fase, tick: st.tick + p.intervalo, pulso: { ...p, indice: p.indice + 1 } });
  } else if (f.dom === 'sulco' || f.eco === 'terreno' || f.traco === 'sulco' || h.entrega?.marca === 'chao' || h.entrega?.marca === 'trilha') {
    const chao = h.entrega?.marca === 'trilha' ? bresenham(de, centro) : celulas;
    gravarChao(st, ctx, ator, h, fonte, chao, atingidos.map(e => e.id));
  }
}
