// O que cada círculo faz com o golpe que o alimenta e com o Liberar (marco 60, 05/12/2026, D-215). A regra é do tipo
// (`circulo.tipo` da skill), nunca do id. O Liberar lê a mistura: o elemento dominante é o do golpe final; os
// secundários (≥ `mistura.secundarioPct`) deixam o estado deles antes, na medida da proporção, e assim dois elementos
// fortes (≥ `mistura.parPct`) reagem no golpe como reagiriam em qualquer golpe. Puro e determinístico.

import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import { vizinhosDe } from '../../entities/vizinhanca';
import { podeAjudar, podeFerir } from '../../modos/relacao';
import { resolverHabilidade } from '../compilar-habilidade';
import { aplicarEfeito } from '../efeitos';
import { ehElemento, type Elemento } from '../elementos';
import { aplicarImpacto } from '../golpe';
import type { Habilidade } from '../habilidades';
import { construirEfeito, REGISTRO_EFEITOS } from '../registro-efeitos';
import { efeitosDeSintonia, somaDeSintonia } from '../../progression/sintonia';
import { circuloDe, eventoDoCirculo, marcoDaMelhoria as marcoDe, melhoria, regrasDosCirculos, removerCirculo } from './nucleo';
import { corpoNoCirculo, distanciaAoCentro, proporcoes, type AlimentacaoPendente, type CirculoAlquimico } from './tipos';
import { liberarUltimate } from './ultimate';
import { amaldicoarChao } from './chao';
import { seloImpedePasso } from '../../mundo/selos';

/** Os hostis (ao dono) dentro do círculo, mais `alem` células, do mais perto do centro ao mais longe. */
function hostisEm(estado: EstadoJogo, ctx: ContextoSimulacao, c: CirculoAlquimico, alem = 0): Entidade[] {
  const lado = { id: c.donoId, equipe: c.equipeDono };
  const raio = c.raio + alem;
  return vizinhosDe(estado, c.x, c.y, raio + 1)
    .filter((e) => vivo(e) && e.id !== c.donoId && e.invisivelAteTick <= estado.tick && podeFerir(lado, e, ctx.modo) && distanciaAoCentro(c, { x: e.px, y: e.py }) <= raio + 0.5)
    .sort((a, b) => distanciaAoCentro(c, a) - distanciaAoCentro(c, b) || (a.id < b.id ? -1 : 1));
}

/** Os aliados do dono (ele incluído) dentro do círculo. */
function aliadosEm(estado: EstadoJogo, ctx: ContextoSimulacao, c: CirculoAlquimico): Entidade[] {
  const dono = buscarEntidade(estado, c.donoId);
  if (!dono) return [];
  return vizinhosDe(estado, c.x, c.y, c.raio + 1)
    .filter((e) => vivo(e) && podeAjudar(dono, e, ctx.modo) && corpoNoCirculo(c, e))
    .sort((a, b) => (a.id < b.id ? -1 : 1));
}

/** A skill do círculo com o elemento da vez e sem os efeitos de lançamento (o golpe da resposta e do liberar). */
function habDoGolpe(ctx: ContextoSimulacao, c: CirculoAlquimico, elemento: Elemento | null, cura = false): Habilidade | null {
  const base = resolverHabilidade(ctx, c.chave);
  if (!base) return null;
  const hab: Habilidade = { ...base, elemento, efeitos: [], ...(cura ? { formulaDano: null, formulaCura: base.formulaCura ?? '1d6' } : { formulaCura: null }) };
  delete hab.fracaoElemental;
  return hab;
}

/** Fere (ou cura) com a força congelada do círculo, em `pct` % da fórmula da skill. */
function golpe(estado: EstadoJogo, ctx: ContextoSimulacao, c: CirculoAlquimico, alvo: Entidade, pct: number, elemento: Elemento | null, indice: number, saida: EventoSimulacao[], cura = false): void {
  const hab = habDoGolpe(ctx, c, elemento, cura);
  if (!hab || pct <= 0) return;
  const dono = buscarEntidade(estado, c.donoId);
  const fonte = { id: c.donoId, equipe: dono?.equipe ?? c.equipeDono, ...c.fonte, multDano: (c.fonte.multDano * pct) / 100, multCura: (c.fonte.multCura * pct) / 100 };
  aplicarImpacto(estado, ctx, alvo, { acaoId: c.id, fonte, hab, indice, secundario: indice > 0, mira: { x: c.x, y: c.y } }, saida);
  // A sintonia (o fogo queima, o veneno envenena...): o estado vem junto de cada golpe do círculo.
  if (cura || !dono || !vivo(alvo)) return;
  for (const ef of efeitosDeSintonia(ctx, dono, 'circuloAplica', estado.tick)) if (ef.efeito) aplicarEfeito(estado, ctx, alvo, ef.efeito, { id: c.donoId, x: c.x, y: c.y, habilidadeId: c.habilidadeId }, null, saida);
}

/** O elemento de uma alimentação: o primeiro elemento das partes (o neutro só dilui) ou a runa do círculo. */
const elementoDe = (c: CirculoAlquimico, p: Pick<AlimentacaoPendente, 'partes'>): Elemento | null => p.partes.find(ehElemento) ?? c.runa;

const opostoDe = (ctx: ContextoSimulacao, e: Elemento | null): Elemento | null => (e ? (ctx.conteudo.afinidades.elementos.get(e)?.oposto ?? e) : null);

/** Resolve uma alimentação que chegou: soma a carga e a mistura, responde e, ligado pelo Caminho de Prata, divide. */
export function alimentar(estado: EstadoJogo, ctx: ContextoSimulacao, c: CirculoAlquimico, alimentacao: AlimentacaoPendente, saida: EventoSimulacao[], eco = false): void {
  // A sintonia técnica (e a Mercurial) faz cada golpe alimentar mais.
  const dono = buscarEntidade(estado, c.donoId);
  const p = eco || !dono ? alimentacao : { ...alimentacao, peso: alimentacao.peso * (1 + somaDeSintonia(ctx, dono, 'circuloPeso', 'pct', estado.tick) / 100) };
  c.carga = Math.min(c.cargaMax, c.carga + p.peso);
  // 06/12/2026: o círculo da ultimate só enche: fica no elemento dela e não responde (ultimate.ts).
  const u = c.ultimate;
  if (u) c.mistura = { [u.elemento ?? 'neutro']: Math.max(1, c.carga) };
  else for (const parte of p.partes) c.mistura[parte] = (c.mistura[parte] ?? 0) + p.peso / Math.max(1, p.partes.length);
  eventoDoCirculo(estado, c, 'alimentado', saida, { peso: p.peso, elemento: u ? u.elemento : elementoDe(c, p) });
  armarAliados(estado, ctx, c, p);
  if (!u) responder(estado, ctx, c, p, saida);
  if (!eco && c.ligadoA !== undefined && (c.ligadoAteTick ?? 0) > estado.tick) {
    const outro = circuloDe(estado, c.ligadoA);
    if (outro) alimentar(estado, ctx, outro, p, saida, true);
  }
}

/**
 * O Artífice (a magia dos mercadores, 05/12/2026): os aliados dentro do círculo levam na arma o elemento do frasco que
 * acabou de alimentá-lo (o básico deles sai com o elemento e o estado dele, movimento-extras.ts > basicoElemental).
 */
function armarAliados(estado: EstadoJogo, ctx: ContextoSimulacao, c: CirculoAlquimico, p: AlimentacaoPendente): void {
  const dono = buscarEntidade(estado, c.donoId);
  const elemento = p.partes.find(ehElemento);
  if (!dono || !elemento || melhoria(ctx, dono, 'aliadosNoCirculoPct') <= 0) return;
  const ateTick = estado.tick + ticksDe(regrasDosCirculos(ctx).artifice.armaMs);
  for (const a of aliadosEm(estado, ctx, c)) if (a.id !== dono.id) a.alquimia = { ...a.alquimia, armaAlquimica: { elemento, ateTick } };
}

/** A resposta do tipo a uma alimentação (a força segue o peso: o frasco direto vale inteiro, o golpe que passa, metade). */
function responder(estado: EstadoJogo, ctx: ContextoSimulacao, c: CirculoAlquimico, p: AlimentacaoPendente, saida: EventoSimulacao[]): void {
  const def = resolverHabilidade(ctx, c.chave)?.circulo;
  if (!def) return;
  const r = regrasDosCirculos(ctx);
  const elemento = elementoDe(c, p);
  const pct = def.respostaPct * p.peso;
  const alvos: string[] = [];
  const chegaEm: number[] = [];
  const origem = { id: c.donoId, x: c.x, y: c.y, habilidadeId: c.habilidadeId, acaoId: c.id };
  switch (def.tipo) {
    case 'refracao': {
      // Os fragmentos saem aos hostis mais perto, um em cada (06/12/2026: o único hostil levava todos e a Refração
      // virava um golpe dobrado contra um alvo só; balanceamento do D-215).
      const perto = hostisEm(estado, ctx, c, def.busca);
      const n = Math.min(perto.length, Math.max(1, Math.round(def.quantidade * p.peso)));
      // Os fragmentos guardados têm o teto da carga cheia (05/12/2026): alimentar além dela não acumula mais.
      c.guardado = Math.min(r.refracao.guardadosPorCarga * c.cargaMax, c.guardado + r.refracao.guardadosPorCarga * p.peso);
      // 05/12/2026: cada fragmento é um respingo do golpe que voa do centro até o hostil e só fere quando chega.
      for (let i = 0; i < n && perto.length > 0; i++) {
        const alvo = perto[i] as Entidade;
        const tick = estado.tick + Math.max(1, ticksDe((distanciaAoCentro(c, alvo) / r.refracao.velocidadeRespingo) * 1000));
        (c.respingos ??= []).push({ alvoId: alvo.id, tick, pct, elemento, indice: i });
        alvos.push(alvo.id);
        chegaEm.push(tick);
      }
      break;
    }
    case 'condensacao':
      c.guardado += p.peso;
      break;
    case 'petrificacao':
      // A dose: lento a cada uma; com `quantidade` doses, preso no lugar. Não fere agora (05/12/2026): o dano das
      // doses fica guardado e sai no Liberar.
      hostisEm(estado, ctx, c).forEach((alvo) => {
        const dose = (c.doses[alvo.id] ?? 0) + p.peso;
        c.doses[alvo.id] = dose;
        aplicarEfeito(estado, ctx, alvo, construirEfeito(dose >= def.quantidade ? 'enraizado' : 'atolado', { duracaoMs: def.estadoMs }), origem, null, saida);
        alvos.push(alvo.id);
      });
      break;
    case 'inversao': {
      // O que entra sai do avesso: o golpe cura os aliados de dentro, e os hostis de dentro levam o elemento oposto.
      aliadosEm(estado, ctx, c).forEach((a, i) => { golpe(estado, ctx, c, a, pct, null, i, saida, true); });
      hostisEm(estado, ctx, c).forEach((alvo, i) => {
        golpe(estado, ctx, c, alvo, pct, opostoDe(ctx, elemento), i, saida);
        alvos.push(alvo.id);
      });
      break;
    }
    case 'transposicao': {
      // O que entra num sai pelo outro: os hostis no par levam o golpe.
      const par = circuloDe(estado, c.parId);
      if (!par) break;
      hostisEm(estado, ctx, par).forEach((alvo, i) => {
        golpe(estado, ctx, par, alvo, pct, elemento, i, saida);
        alvos.push(alvo.id);
      });
      if (alvos.length > 0) eventoDoCirculo(estado, par, 'resposta', saida, { elemento, alvos: [...alvos], deX: c.x, deY: c.y });
      return;
    }
    case 'espelho':
      c.guardado += p.peso;
      break;
    case 'natureza':
      // O hostil de dentro passa a ser da natureza do golpe: perde a resistência a ele e fica fraco (sem ferir agora).
      if (!elemento) break;
      hostisEm(estado, ctx, c).forEach((alvo) => {
        alvo.alquimia = { ...alvo.alquimia, natureza: { elemento, ateTick: estado.tick + ticksDe(def.estadoMs), pct: def.fraquezaPct } };
        alvos.push(alvo.id);
      });
      break;
  }
  if (alvos.length > 0 || c.tipo === 'condensacao' || c.tipo === 'espelho') eventoDoCirculo(estado, c, 'resposta', saida, { elemento, alvos, peso: p.peso, ...(chegaEm.length > 0 && { chegaEm }) });
}

/** Os respingos da Refração que chegaram (todos, com `todos`: o círculo vai sair do chão) ferem quem ainda está vivo. */
export function chegarRespingos(estado: EstadoJogo, ctx: ContextoSimulacao, c: CirculoAlquimico, saida: EventoSimulacao[], todos = false): void {
  if (!c.respingos?.length) return;
  const chegam = todos ? c.respingos : c.respingos.filter((r) => r.tick <= estado.tick);
  if (chegam.length === 0) return;
  c.respingos = todos ? [] : c.respingos.filter((r) => r.tick > estado.tick);
  for (const r of chegam) {
    const alvo = buscarEntidade(estado, r.alvoId);
    if (alvo && vivo(alvo)) golpe(estado, ctx, c, alvo, r.pct, r.elemento, r.indice, saida);
  }
  if (c.respingos.length === 0) delete c.respingos;
}

/** A mistura no Liberar: o dominante, os secundários (com a proporção) e as partes para o desenho. */
function misturaDoLiberar(ctx: ContextoSimulacao, c: CirculoAlquimico): { dominante: Elemento | null; secundarios: { elemento: Elemento; pct: number }[]; partes: ReturnType<typeof proporcoes> } {
  const m = regrasDosCirculos(ctx).mistura;
  const partes = proporcoes(c);
  const elementos = partes.filter((x): x is { parte: Elemento; pct: number } => x.parte !== 'neutro').slice(0, m.maxElementos);
  const dominante = elementos[0]?.parte ?? c.runa;
  const secundarios = elementos.slice(1).filter((x) => x.pct * 100 >= m.secundarioPct).map((x) => ({ elemento: x.parte, pct: x.pct }));
  return { dominante, secundarios, partes };
}

/**
 * Libera o círculo: os secundários deixam o estado deles nos atingidos, o golpe final sai com o dominante, quem
 * inscreveu ganha escudo pela carga, e a recarga cheia começa. O efeito final é do tipo.
 */
export function liberar(estado: EstadoJogo, ctx: ContextoSimulacao, c: CirculoAlquimico, saida: EventoSimulacao[]): void {
  chegarRespingos(estado, ctx, c, saida, true);
  if (c.ultimate) {
    liberarUltimate(estado, ctx, c, saida);
    return;
  }
  const def = resolverHabilidade(ctx, c.chave)?.circulo;
  const dono = buscarEntidade(estado, c.donoId);
  if (!def || !dono) {
    removerCirculo(estado, c);
    return;
  }
  const r = regrasDosCirculos(ctx);
  const { dominante, secundarios, partes } = misturaDoLiberar(ctx, c);
  // 05/12/2026: a força cresce com a carga: vazio, só `liberar.vazioPct` % da base; cheio, o dobro dela.
  const cheio = Math.min(1, c.carga / Math.max(1, c.cargaMax));
  const vazio = r.liberar.vazioPct / 100;
  const alimentado = c.carga > 0;
  const pct = def.liberarPct * (vazio + (2 - vazio) * cheio) * (1 + melhoria(ctx, dono, 'liberarPct') / 100);
  const origem = { id: c.donoId, x: c.x, y: c.y, habilidadeId: c.habilidadeId, acaoId: c.id };
  const secundar = (alvo: Entidade) => {
    for (const s of secundarios) {
      const est = ctx.conteudo.elementos.get(s.elemento)?.estado;
      if (est) aplicarEfeito(estado, ctx, alvo, { ...est, duracaoMs: Math.round(r.liberar.estadoSecundarioMs * s.pct * 2) }, origem, null, saida);
    }
  };
  const ferir = (alvos: readonly Entidade[], forca: number, elemento = dominante) => { alvos.forEach((a, i) => {
    secundar(a);
    golpe(estado, ctx, c, a, forca, elemento, i, saida);
  }); };
  const atingidos: Entidade[] = [];
  const par = circuloDe(estado, c.parId);
  switch (def.tipo) {
    case 'refracao': {
      const perto = hostisEm(estado, ctx, c, def.busca);
      const n = Math.round(c.guardado) + (alimentado ? def.quantidade : 1) + marcoDe(ctx, dono, 'fragmentos');
      // 06/12/2026 (balanceamento do D-215): um fragmento por hostil; os que sobram (menos hostis que fragmentos)
      // reforçam o golpe em `refracao.sobraPct` % cada (até `sobraMaxPct`), em vez de cair todos no mesmo (o único alvo levava o círculo inteiro).
      const alvosDoLiberar = perto.slice(0, Math.min(n, perto.length));
      const forca = pct * (1 + Math.min(r.refracao.sobraMaxPct, Math.max(0, n - alvosDoLiberar.length) * r.refracao.sobraPct) / 100);
      alvosDoLiberar.forEach((alvo, i) => {
        secundar(alvo);
        golpe(estado, ctx, c, alvo, forca, dominante, i, saida);
        atingidos.push(alvo);
      });
      break;
    }
    case 'condensacao': {
      // Um golpe só, concentrado, no hostil mais forte em volta.
      const forte = hostisEm(estado, ctx, c, def.busca).sort((a, b) => b.hpMax - a.hpMax || b.hp - a.hp || (a.id < b.id ? -1 : 1))[0];
      if (forte) ferir([forte], pct * (1 + (c.guardado * r.condensacao.porDosePct) / 100));
      if (forte) atingidos.push(forte);
      break;
    }
    case 'petrificacao': {
      const dentro = hostisEm(estado, ctx, c);
      dentro.forEach((alvo) => { aplicarEfeito(estado, ctx, alvo, construirEfeito('petrificado', { duracaoMs: def.estadoMs }), origem, null, saida); });
      dentro.forEach((alvo, i) => {
        secundar(alvo);
        golpe(estado, ctx, c, alvo, pct * (1 + (c.doses[alvo.id] ?? 0) / Math.max(1, def.quantidade)), dominante, i, saida);
      });
      atingidos.push(...dentro);
      break;
    }
    case 'inversao': {
      // Os aliados perdem os estados ruins; os hostis, os bons.
      for (const a of aliadosEm(estado, ctx, c)) {
        a.efeitos = a.efeitos.filter((f) => f.ateTick <= estado.tick || REGISTRO_EFEITOS[f.tipo].positivo);
        golpe(estado, ctx, c, a, pct, null, 0, saida, true);
      }
      const dentro = hostisEm(estado, ctx, c);
      for (const h of dentro) h.efeitos = h.efeitos.filter((f) => f.ateTick <= estado.tick || !REGISTRO_EFEITOS[f.tipo].positivo);
      ferir(dentro, pct, opostoDe(ctx, dominante));
      atingidos.push(...dentro);
      break;
    }
    case 'transposicao': {
      // Troca tudo o que está nos dois círculos de lugar (cada um vai à mesma posição relativa no outro).
      if (!par) break;
      const daqui = [...hostisEm(estado, ctx, c), ...aliadosEm(estado, ctx, c)];
      const dali = [...hostisEm(estado, ctx, par), ...aliadosEm(estado, ctx, par)];
      // 23/12/2026 (D-234): quem a barreira de um acampamento barra não é trocado para dentro dele.
      const levar = (e: Entidade, x: number, y: number) => {
        if (!(ctx.modo.acampamento && seloImpedePasso(estado, e, x, y, false))) Object.assign(e, { x, y, caminho: [] });
      };
      for (const e of daqui) levar(e, e.x - c.x + par.x, e.y - c.y + par.y);
      for (const e of dali) levar(e, e.x - par.x + c.x, e.y - par.y + c.y);
      eventoDoCirculo(estado, c, 'trocou', saida, { deX: par.x, deY: par.y, alvos: [...daqui, ...dali].map((e) => e.id) });
      const hostis = [...hostisEm(estado, ctx, c), ...hostisEm(estado, ctx, par)];
      ferir(hostis, (alimentado ? Math.max(pct, def.respostaPct) : pct));
      atingidos.push(...hostis);
      break;
    }
    case 'espelho': {
      // O espelho desaba para fora: fere e empurra quem está dentro, mais forte quanto mais grosso.
      const dentro = hostisEm(estado, ctx, c, def.busca);
      ferir(dentro, pct * (1 + c.guardado / 4));
      for (const alvo of dentro) aplicarEfeito(estado, ctx, alvo, construirEfeito('empurrao', { valor: r.espelho.empurrao }), origem, { x: c.x, y: c.y }, saida);
      atingidos.push(...dentro);
      break;
    }
    case 'natureza': {
      // A natureza trocada fica por muito tempo.
      const dentro = hostisEm(estado, ctx, c);
      if (dominante) for (const alvo of dentro) alvo.alquimia = { ...alvo.alquimia, natureza: { elemento: dominante, ateTick: estado.tick + ticksDe(def.fixarMs), pct: def.fraquezaPct } };
      ferir(dentro, (alimentado ? Math.max(pct, def.respostaPct) : pct));
      atingidos.push(...dentro);
      break;
    }
  }
  // A sintonia de suporte e a sagrada: Liberar cura e protege os aliados de dentro.
  const curaPct = somaDeSintonia(ctx, dono, 'circuloCuraAliados', 'pct', estado.tick);
  const escudoPct = somaDeSintonia(ctx, dono, 'circuloEscudoAliados', 'pct', estado.tick);
  if (curaPct > 0 || escudoPct > 0) {
    for (const a of [...aliadosEm(estado, ctx, c), ...(par ? aliadosEm(estado, ctx, par) : [])]) {
      if (curaPct > 0) aplicarEfeito(estado, ctx, a, construirEfeito('cura', { valor: Math.max(1, Math.round((a.hpMax * curaPct) / 100)) }), origem, null, saida);
      if (escudoPct > 0) aplicarEfeito(estado, ctx, a, construirEfeito('escudo', { duracaoMs: r.escudo.duracaoMs, valor: Math.max(1, Math.round((a.hpMax * escudoPct) / 100)) }), origem, null, saida);
    }
  }
  // O escudo pela carga (o Condensador guarda mais).
  const escudo = Math.round((dono.hpMax * r.escudo.porCargaPct * c.carga * (1 + melhoria(ctx, dono, 'escudoLiberarPct') / 100)) / 100);
  if (escudo > 0 && vivo(dono)) aplicarEfeito(estado, ctx, dono, construirEfeito('escudo', { duracaoMs: r.escudo.duracaoMs, valor: escudo }), origem, null, saida);
  eventoDoCirculo(estado, c, 'liberado', saida, { elemento: dominante, partes, peso: c.carga, alvos: atingidos.map((e) => e.id), ...(par && { deX: par.x, deY: par.y }) });
  // 13/12/2026 (D-226): o chão fica amaldiçoado pelo elemento dominante, tanto mais quanto mais cheio.
  amaldicoarChao(estado, ctx, c, dominante);
  removerCirculo(estado, c);
}

/**
 * O círculo de quem morreu (ou saiu) some sem o efeito final; a recarga cheia começa. 12/12/2026: o fim do tempo não
 * apaga mais: libera sozinho (index.ts).
 */
export function apagar(estado: EstadoJogo, ctx: ContextoSimulacao, c: CirculoAlquimico, saida: EventoSimulacao[]): void {
  chegarRespingos(estado, ctx, c, saida, true);
  eventoDoCirculo(estado, c, 'sumiu', saida);
  removerCirculo(estado, c);
}
