import { buscarEntidade, type EstadoJogo } from '../core/estado';
import type { ContextoSimulacao } from '../core/contexto';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { podeAjudar, podeFerir } from '../modos/relacao';
import { celulaOcupada, chebyshev } from './geometria';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ataqueAutomaticoPausado } from './pausa-automatica';
import { executarOrdem, sobPressao, encurralado } from './ordens-horda';

export const FORMACOES = ['livre', 'mestre', 'aliado', 'alvo'] as const;
export type Formacao = typeof FORMACOES[number];
export const nomeFormacao = { livre: 'Ataque livre', mestre: 'Proteger o mestre', aliado: 'Proteger aliado', alvo: 'Só o meu alvo' };
export const ehFormacao = (x: unknown): x is Formacao => FORMACOES.some(f => f === x);
export const mestre = (e: Entidade) => !e.invocacao && (e.bolsa?.classeId ?? e.classeId) === 'necromante';
export const servoReal = (e: Entidade) => !!e.invocacao?.necromancia && !e.invocacao.copiaPostoDe && !e.invocacao.dominado;

type Motivo = 'dupla' | 'suporte' | 'ritual' | 'golpe' | 'abate' | 'posto' | 'nevoa' | 'ordem' | 'perda' | 'salvar' | 'interceptar' | 'cerco' | 'resgate' | 'esquiva';
export interface EstadoDominio {
  pontos: number;
  preparado?: { alvo: string; ate: number };
  ultimoGolpe?: { alvo: string; ate: number };
  ativoAte: number;
  participou: number;
  revisao: number;
  limites: Partial<Record<Motivo, number>>;
  guardaAte?: number;
  ordemAte?: number;
  direcionarAte?: number;
  direcionou?: boolean;
  focoDirigido?: { alvo: string; geracao: number; comandante: string };
  especialEm?: number;
  focoAte?: number;
  alertaCasterAte?: number;
  estatisticas?: Partial<Record<'trocas' | 'interceptacoes' | 'atrasos' | 'perdasCaster' | 'perdasFront' | 'cercos' | 'ordens' | 'esquivas',number>>;
  perda?: number;
  furorAte?: number;
  curaAte?: number;
  curado?: number;
  alertaAte?: number;
  ultimoPosto?: { x: number; y: number; tick: number; repeticoes: number };
  fuga?: { x: number; y: number; inicio: number };
}

const iniciar = (d: Entidade, tick: number): EstadoDominio =>
  d.dominioMortos ??= { pontos: 50, ativoAte: -1, participou: tick, revisao: tick, limites: {} };

export function contarHorda(d: Entidade, t: number, campo: keyof NonNullable<EstadoDominio['estatisticas']>) {
  const contadores = iniciar(d,t).estatisticas ??= {};
  contadores[campo] = (contadores[campo] ?? 0) + 1;
}

export function aliadoProximo(s: EstadoJogo, ctx: ContextoSimulacao, d: Entidade) {
  let melhor: Entidade | undefined;
  let alcance = 8;
  for (const a of s.entidades) {
    if (a === d || a.arquetipo !== 'jogador' || a.invocacao || a.desconectada || !vivo(a) || !podeAjudar(d, a, ctx.modo)) continue;
    const dist = chebyshev(d, a);
    if (dist < alcance || (dist === alcance && (!melhor || a.id < melhor.id))) {
      melhor = a;
      alcance = dist;
    }
  }
  return melhor;
}

export function mudarFormacao(s: EstadoJogo, ctx: ContextoSimulacao, d: Entidade, escolha: Formacao | 'alternar', saida: EventoSimulacao[] = []) {
  if (!mestre(d) || !vivo(d)) return;
  const antes = d.formacaoHorda ?? 'livre';
  const proxima = (f: Formacao) => FORMACOES[(FORMACOES.indexOf(f) + 1) % FORMACOES.length] ?? 'livre';
  let nova = escolha;
  if (nova === 'alternar') {
    nova = proxima(antes);
    if (nova === 'aliado' && !aliadoProximo(s, ctx, d)) nova = proxima(nova);
  }
  if (nova === antes || !ehFormacao(nova)) return;
  d.formacaoHorda = nova;
  const h = iniciar(d, s.tick);
  delete h.focoDirigido;
  delete h.direcionou;
  if (escolha === 'alternar') h.direcionarAte = s.tick + ticksDe(3000);
  else delete h.direcionarAte;
  // Só a execução da nova ordem em combate dá pontos. Alternar sozinho não dá nada.
  if (h.ativoAte >= s.tick || s.entidades.some(e => vivo(e) && e.ia?.alvoId === d.id)) h.ordemAte = s.tick + ticksDe(4000);
  if (nova === 'alvo') h.focoAte = s.tick + ticksDe(5000);
  contarHorda(d,s.tick,'ordens');
  executarOrdem(s,ctx,d,nova,h,saida);
}

/** Uma troca explícita pelo próximo alvo após alternar a formação. A seleção automática não passa aqui. */
export function direcionarHorda(s: EstadoJogo, ctx: ContextoSimulacao, d: Entidade, comandante: Entidade, alvo: Entidade) {
  const h = d.dominioMortos;
  if (!h || (h.direcionarAte ?? -1) < s.tick || !mestre(d) ||
      chebyshev(celulaOcupada(comandante), celulaOcupada(alvo)) > ctx.balance.combate.raioTrocaAlvo) return;
  if (!s.entidades.some(e => e.invocacao?.donoId === d.id && servoReal(e) && vivo(e) && e !== comandante &&
      !e.invocacao.posto && (e.invocacao.nevoaAteTick ?? 0) <= s.tick && !ataqueAutomaticoPausado(s, ctx, e, d) &&
      podeFerir(e, alvo, ctx.modo))) return;
  h.focoDirigido = { alvo: alvo.id, geracao: alvo.geracao, comandante: comandante.id };
  // Pode percorrer vários alvos com Q na mesma janela, mas recebe o bônus só pela primeira troca.
  if (h.direcionou) return;
  h.direcionou = true;
  delete h.ordemAte;
  h.participou = s.tick;
  somar(h, 20);
}

function somar(h: EstadoDominio, pontos: number) {
  h.pontos = Math.max(0, Math.min(100, h.pontos + pontos));
}
export function premiar(d: Entidade, t: number, motivo: Motivo, pontos: number, intervaloMs = 2000) {
  if (!mestre(d) || !vivo(d)) return;
  const h = iniciar(d, t);
  if (t > h.ativoAte || t < (h.limites[motivo] ?? 0)) return;
  h.limites[motivo] = t + ticksDe(intervaloMs);
  if (motivo !== 'perda') h.participou = t;
  // Acertar junto mantém a participação mesmo no limite, sem derrubar pontos táticos já ganhos.
  somar(h, motivo === 'dupla' ? Math.min(pontos, Math.max(0, 70 - h.pontos)) : pontos);
}

export function eficiencia(d: Entidade, cura = false) {
  const p = d.dominioMortos?.pontos ?? 50;
  const valor = p < 25 ? (cura ? 0.25 : 0.75) : p < 50 ? (cura ? 0.5 : 0.9)
    : p < 75 ? (cura ? 0.75 : 1) : p < 100 ? (cura ? 1 : 1.1) : 1.2;
  // A penalidade cresce do nível 21 ao 40. O bônus já pode ser aprendido no início.
  return valor >= 1 ? valor : 1 + (valor - 1) * Math.min(1, Math.max(0, (d.nivel - 20) / 20));
}

export function poderDoMorto(s: EstadoJogo, e: Entidade) {
  if (!servoReal(e) || !e.invocacao) return 1;
  const d = buscarEntidade(s, e.invocacao.donoId);
  if (!d || !mestre(d)) return 1;
  const bonus = d.posseId === e.id ? 1.25 : (d.dominioMortos?.furorAte ?? 0) > s.tick ? 1.15 : 1;
  return eficiencia(d) * bonus;
}

function combate(d: Entidade, t: number) {
  const h = iniciar(d, t);
  if (t > h.ativoAte) {
    h.participou = t;
    h.revisao = t + ticksDe(1000);
  }
  h.ativoAte = t + ticksDe(5000);
  return h;
}

export function registrarGolpeDaHorda(s: EstadoJogo, ctx: ContextoSimulacao, atacante: Entidade | undefined, alvo: Entidade) {
  if (!atacante || !podeFerir(atacante, alvo, ctx.modo)) return;
  const t = s.tick;
  if (mestre(alvo)) combate(alvo, t);
  if (servoReal(alvo) && alvo.invocacao) {
    const dono = buscarEntidade(s, alvo.invocacao.donoId);
    if (dono && mestre(dono)) {
      combate(dono, t);
      if (sobPressao(alvo, t)) contarHorda(dono,t,'atrasos');
    }
  }
  if (mestre(atacante)) {
    const h = combate(atacante, t);
    if (h.ultimoGolpe?.alvo === alvo.id && h.ultimoGolpe.ate >= t) premiar(atacante, t, 'dupla', 5);
    h.preparado = { alvo: alvo.id, ate: t + ticksDe(3000) };
    return;
  }
  if (!servoReal(atacante) || !atacante.invocacao) return;
  const d = buscarEntidade(s, atacante.invocacao.donoId);
  if (!d || !mestre(d)) return;
  const h = combate(d, t);
  h.ultimoGolpe = { alvo: alvo.id, ate: t + ticksDe(3000) };
  if (d.posseId === atacante.id) premiar(d, t, 'golpe', 5, 1000);
  if (atacante.invocacao.modo === 'caster') {
    if (encurralado(s, alvo, d.id)) {
      contarHorda(d,t,'cercos');
      premiar(d, t, 'cerco', 8, 3000);
    }
  } else if (alvo.ia && !alvo.invocacao && alvo.controlador === 'ia') {
    alvo.ia.ameacaFront = atacante.id;
    alvo.ia.ameacaFrontAte = t + ticksDe(1200);
  }
  if ((h.ordemAte ?? -1) >= t && !d.posseId) {
    const f = d.formacaoHorda;
    const protegido = f === 'aliado' ? aliadoProximo(s, ctx, d) : d;
    if (f === 'livre' || (f === 'alvo' ? d.alvoSelecionado === alvo.id :
      protegido && (alvo.ia?.alvoId === protegido.id || chebyshev(protegido, alvo) <= 3))) {
      premiar(d, t, 'ordem', 8, 6000);
      delete h.ordemAte;
    }
  }
}

export function morteNaHorda(s: EstadoJogo, vitima: Entidade, autor?: Entidade, ctx?: ContextoSimulacao) {
  if (autor && ctx?.conteudo.presets.get(vitima.preset)?.apoio) {
    const dono = autor.invocacao ? buscarEntidade(s, autor.invocacao.donoId) : autor;
    if (dono?.formacaoHorda === 'alvo' && dono.alvoSelecionado === vitima.id && (dono.dominioMortos?.focoAte ?? -1) >= s.tick) {
      premiar(dono, s.tick, 'suporte', 15, 4000);
    }
  }
  if (autor?.invocacao && servoReal(autor)) {
    const d = buscarEntidade(s, autor.invocacao.donoId);
    if (d && mestre(d) && d.posseId === autor.id && d !== vitima && vitima.invocacao?.donoId !== d.id) {
      combate(d, s.tick).furorAte = s.tick + ticksDe(4000);
      premiar(d, s.tick, 'abate', 15, 1000);
    }
  }
  const inv = vitima.invocacao;
  if (!autor || !inv || !servoReal(vitima) || autor.id === inv.donoId || autor.invocacao?.donoId === inv.donoId ||
    vitima.efeitos.some(f => f.tipo === 'explodir_ao_cair' && f.ateTick > s.tick)) return;
  const d = buscarEntidade(s, inv.donoId);
  if (!d || !mestre(d)) return;
  const h = iniciar(d, s.tick);
  contarHorda(d,s.tick,inv.modo === 'caster' ? 'perdasCaster' : 'perdasFront');
  if (h.perda !== undefined && s.tick - h.perda <= ticksDe(4000)) premiar(d, s.tick, 'perda', -10);
  h.perda = s.tick;
}

export function revisarDominio(s: EstadoJogo, d: Entidade) {
  if (!mestre(d)) return;
  const t = s.tick;
  const h = d.dominioMortos;
  if (!h || t > h.ativoAte || t < h.revisao) return;
  h.revisao = t + ticksDe(1000);
  let longe = false, cobrindo = false, cercado = 0;
  for (const e of s.entidades) {
    if (!vivo(e)) continue;
    if (servoReal(e) && e.invocacao?.donoId === d.id) {
      if (chebyshev(d, e) > 9 && e.ia?.alvoId) longe = true;
      if (chebyshev(d, e) <= 4) cobrindo = true;
    } else if (e.ia?.alvoId === d.id && chebyshev(d, e) <= 3) cercado++;
  }
  if (t - h.participou >= ticksDe(4000)) somar(h, -5);
  if (longe) somar(h, -3);
  if (cercado >= 2 && !cobrindo) somar(h, -5);
}

export function limitarVinculo(d: Entidade, tick: number, quantidade: number) {
  const h = iniciar(d, tick);
  if ((h.curaAte ?? 0) <= tick) {
    h.curaAte = tick + ticksDe(1000);
    h.curado = 0;
  }
  const recebido = Math.min(quantidade * eficiencia(d, true), Math.max(0, d.hpMax * 0.12 - (h.curado ?? 0)));
  h.curado = (h.curado ?? 0) + Math.min(recebido, d.hpMax - d.hp);
  return recebido;
}

export function prepararFuga(s: EstadoJogo, d: Entidade) {
  if (s.entidades.some(e => vivo(e) && e.invocacao?.donoId === d.id && servoReal(e) &&
    s.entidades.some(a => vivo(a) && a.ia?.alvoId === e.id))) {
    combate(d, s.tick).fuga = { x: d.x, y: d.y, inicio: s.tick };
  }
}
export function conferirFuga(s: EstadoJogo, d: Entidade) {
  const h = d.dominioMortos;
  if (!h?.fuga) return;
  if (chebyshev(h.fuga, d) >= 3 && s.tick > h.fuga.inicio && !d.movimentoClasse?.modo?.semBuff)
    premiar(d, s.tick, 'nevoa', 10, 5000);
  delete h.fuga;
}

/** A cópia fica no lugar abandonado só quando há perseguidores. Nunca vira um novo posto. */
export function trocarIsco(s: EstadoJogo, d: Entidade, copia: Entidade, x: number, y: number) {
  if (!copia.invocacao) return false;
  const perseguidores = s.entidades.filter(a => vivo(a) && a.ia?.alvoId === d.id && !a.invocacao && a.equipe !== d.equipe);
  if (!perseguidores.length) return false;
  const h = combate(d, s.tick);
  const antes = h.ultimoPosto;
  const repeticoes = antes && s.tick - antes.tick < ticksDe(30000) && chebyshev(d, antes) <= 2 ? antes.repeticoes + 1 : 0;
  h.ultimoPosto = { x: d.x, y: d.y, tick: s.tick, repeticoes };
  let fim = s.tick;
  let iminente = false;
  for (const a of perseguidores) {
    const ia = a.ia;
    if (!ia || chebyshev(a, d) <= chebyshev(a, { x, y }) || a.efeitos.some(f => f.tipo === 'desafiado' && f.ateTick > s.tick)) continue;
    const ms = Math.max(350, 2500 - a.nivel * 17 - repeticoes * 450);
    const ataque = a.acao;
    if (ataque?.alvoId === d.id && ataque.lancamentoTick >= s.tick && ataque.lancamentoTick - s.tick <= ticksDe(600)) {
      ataque.alvoId = copia.id;
      ataque.alvoX = x;
      ataque.alvoY = y;
      iminente = true;
    }
    ia.alvoId = copia.id;
    ia.focoAte = s.tick + ticksDe(ms);
    ia.enganoAte = ia.focoAte;
    ia.alvoCacheX = -1;
    ia.alvoCacheY = -1;
    fim = Math.max(fim, ia.focoAte);
  }
  if (iminente) premiar(d, s.tick, 'posto', 20, 4000);
  copia.invocacao.expiraTick = fim + 1;
  return fim > s.tick;
}

export function avisarMestre(d: Entidade, tick: number, ate: number) {
  const h = iniciar(d, tick);
  h.alertaAte = Math.max(h.alertaAte ?? 0, ate);
}
