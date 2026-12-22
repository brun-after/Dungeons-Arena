// A entidade recebe golpes e anda com a mesma navegação das outras invocações.
// O encanto guarda a magia original, os instantes dos ataques e o que a tela desenha.
import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, novoId, type EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { criarEntidade, posicionar, vivo, type Entidade } from '../entities/entidade';
import { vizinhosDe } from '../entities/vizinhanca';
import { podeFerir } from '../modos/relacao';
import { linhaLivre } from '../world/corpo';
import { pararMovimento, planejarCaminho } from '../world/movimento';
import { avancarCorrente, iniciarCorrente } from './corrente-golem';
import { acaoBloqueada, aplicarEfeito, movimentoBloqueado, REGISTRO_EFEITOS } from './efeitos';
import { tornarInvocacao } from './efeitos-fluxo';
import type { Elemento } from './elementos';
import { percentualDoGolem } from './escala-golem';
import { tiroLivre } from './linha-de-tiro';
import type { Golem } from './mago';
import { construirEfeito } from './registro-efeitos';
import { alvoDeSuporteValido, alvoOfensivoValido } from './selecao-de-alvos';
import { muralhaEm } from './tatica';

type Origem = Pick<Golem, 'donoId' | 'acaoId' | 'chave' | 'fonte'>;
type Pulso = (estado: EstadoJogo, ctx: ContextoSimulacao, c: Golem, alvos: Entidade[], pct: number, saida: EventoSimulacao[], passagem?: boolean) => void;
const distancia = (a: Celula, b: Celula) => Math.hypot(a.x - b.x, a.y - b.y);

function aoRedor(estado: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, corpo: Entidade, p: Celula, raio: number, aliados = false) {
  const centro = { x: Math.round(p.x), y: Math.round(p.y) };
  return vizinhosDe(estado, p.x, p.y, raio).filter(e => distancia(p, e) <= raio &&
    (aliados ? alvoDeSuporteValido(ctx,j,e) && !podeFerir(j,e,ctx.modo)
      : alvoOfensivoValido(estado,ctx,j,e) && podeFerir(corpo,e,ctx.modo)) &&
    tiroLivre(estado, ctx, centro, e))
    .sort((a,b) => distancia(p,a) - distancia(p,b) || (a.id < b.id ? -1 : 1));
}

function trevas(estado: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, g: Golem, corpo: Entidade, saida: EventoSimulacao[], nasce: boolean) {
  const r = ctx.balance.mago.forja;
  for (const e of aoRedor(estado,ctx,j,corpo,g,g.raio)) {
    if (nasce) aplicarEfeito(estado,ctx,e,construirEfeito('aterrorizado',{duracaoMs:r.panicoMs}),corpo,null,saida);
    const renovar = e.efeitos.some(f => f.tipo === 'silenciar' && f.ateTick > estado.tick);
    aplicarEfeito(estado,ctx,e,construirEfeito('silenciar',{duracaoMs:r.silencioMs}),corpo,null,saida,!renovar);
  }
}

export function erguerGolem(estado: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, origem: Origem,
  p: Celula, elemento: Elemento, saida: EventoSimulacao[], formar = false) {
  const { forja: r, golens, raioAura, pulsoMs } = ctx.balance.mago;
  const lista = estado.encantos ??= [];
  const inicio = estado.tick;
  const meus = lista.filter(c => c.tipo === 'golem' && c.donoId === j.id && c.ateTick > inicio &&
    (buscarEntidade(estado,c.corpoId)?.hp ?? 0) > 0);
  if (meus.length >= golens) return;
  const id = novoId(estado);
  const ateTick = inicio + ticksDe(elemento === 'terra' ? r.terraMs : r.duracaoMs);
  const hpMax = Math.max(1, Math.round(j.hpMax * r.vidaPct / 100));
  const corpo = criarEntidade({ id: 'golem-' + String(id), tipo: 'invocacao', nome: 'Golem de ' + elemento,
    x: p.x, y: p.y, hpMax, nivel: j.nivel, defesa: j.defesa });
  // A mira pode estar entre células. A busca de caminho exige a célula inteira
  // em x/y e a posição contínua do corpo em px/py.
  posicionar(corpo,p.x,p.y);
  tornarInvocacao(corpo,j,inicio,ateTick,0);
  if (!corpo.invocacao) return;
  corpo.invocacao.golem = elemento;
  corpo.invocacao.extra = true;
  if (elemento === 'terra') corpo.invocacao.reducaoDanoPct = r.terraReducaoPct;
  if (j.grupo) corpo.grupo = j.grupo;
  estado.entidades.push(corpo);
  const g: Golem = { ...origem, tipo: 'golem', id, corpoId: corpo.id, nivelDono: j.nivel, inicio, ateTick, hp: hpMax, hpMax,
    x: p.x, y: p.y, elemento, raio: raioAura, proximo: inicio + (formar ? ticksDe(pulsoMs) : 0), busca: inicio };
  lista.push(g);
  saida.push({ t: 'invocou', tick: inicio, donoId: j.id, id: corpo.id });
  if (elemento === 'trevas') trevas(estado,ctx,j,g,corpo,saida,true);
}

function perseguir(estado: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, g: Golem, corpo: Entidade) {
  const r = ctx.balance.mago.forja;
  const candidatos = aoRedor(estado,ctx,j,corpo,g,ctx.balance.mago.busca);
  const alvo = candidatos[0];
  const destino = alvo ?? j;
  const d = distancia(g,destino);
  if (d > 0) g.direcao = Math.atan2(destino.y-g.y,destino.x-g.x);
  const perto = alvo ? r.distanciaGolpe : r.distanciaDono;
  if (movimentoBloqueado(corpo,estado.tick)) return;
  if (g.elemento === 'raio' && iniciarCorrente(estado,ctx,g,corpo,candidatos)) return;
  // Invocações aliadas atravessam umas às outras. Distribua as posições no
  // perímetro para que dez corpos não acabem ocupando o mesmo ponto.
  let indice = 0, total = 0;
  for (const c of estado.encantos ?? []) {
    if (c.tipo !== 'golem' || c.donoId !== j.id || c.ateTick <= estado.tick) continue;
    if (c === g) indice = total;
    total++;
  }
  if (total > 1 || d < ctx.balance.movimento.raioCorpo) {
    const rumo = alvo ? Math.atan2(j.y-alvo.y,j.x-alvo.x) : 0;
    const a = rumo + Math.PI * (2*indice-1)/total;
    const flanco = { x: destino.x + perto*Math.cos(a), y: destino.y + perto*Math.sin(a) };
    if (linhaLivre(ctx.fase,destino,flanco,ctx.balance.movimento.raioCorpo,(x,y) => !!muralhaEm(estado,x,y))) {
      if (distancia(g,flanco) < ctx.balance.movimento.raioCorpo) { pararMovimento(corpo); return; }
      if (planejarCaminho(corpo,flanco,ctx,estado.tick,[])) return;
    }
  }
  if (distancia(g,destino) <= perto) pararMovimento(corpo);
  else planejarCaminho(corpo,destino,ctx,estado.tick,[]);
}

function amparar(estado: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, corpo: Entidade, g: Golem, saida: EventoSimulacao[]) {
  const r = ctx.balance.mago.forja;
  for (const aliado of aoRedor(estado,ctx,j,corpo,g,g.raio,true)) {
    if (aliado.hp < aliado.hpMax) aplicarEfeito(estado,ctx,aliado,construirEfeito('cura',{valor:0,pct:r.curaPct}),j,null,saida);
    for (const efeito of aliado.efeitos) {
      if (efeito.ateTick > estado.tick && !REGISTRO_EFEITOS[efeito.tipo].positivo) {
        efeito.ateTick = Math.max(estado.tick, efeito.ateTick - ticksDe(r.purificarMs));
      }
    }
  }
}

function encadear(estado: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, corpo: Entidade, cadeia: Entidade[], ultimo: Entidade) {
  const r = ctx.balance.mago.forja;
  let anterior = ultimo;
  for (let i=cadeia.length; i<=r.saltos; i++) {
    const proximo = aoRedor(estado,ctx,j,corpo,anterior,r.alcanceSalto).find(e => !cadeia.includes(e));
    if (!proximo) break;
    cadeia.push(proximo);
    anterior = proximo;
  }
}

export function animarGolem(estado: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, g: Golem, saida: EventoSimulacao[], atingir: Pulso) {
  const corpo = buscarEntidade(estado,g.corpoId);
  if (!corpo || !vivo(corpo)) { g.ateTick = estado.tick; return; }
  corpo.grupo = j.grupo ?? null;
  if (corpo.px !== g.x || corpo.py !== g.y) g.movimento = estado.tick;
  g.x = corpo.px;
  g.y = corpo.py;
  g.hp = corpo.hp;
  const r = ctx.balance.mago;
  if (estado.tick >= g.busca) {
    g.busca = estado.tick + ticksDe(r.forja.buscaMs);
    if (!g.dash || estado.tick >= g.dash.ateTick) perseguir(estado,ctx,j,g,corpo);
    if (g.elemento === 'trevas' && estado.tick > g.inicio) trevas(estado,ctx,j,g,corpo,saida,false);
  }
  if (g.dash && estado.tick < g.dash.ateTick) {
    // A busca inclui a margem de arredondamento das células e o avanço de um tick.
    const proximos = aoRedor(estado,ctx,j,corpo,g,2+r.forja.raioCorrente);
    const tocados = avancarCorrente(estado,ctx,g,corpo,proximos);
    if (tocados.length) atingir(estado,ctx,g,tocados,percentualDoGolem(g,r)*r.forja.passagemPct/100,saida,true);
    return;
  }
  if (estado.tick < g.proximo || acaoBloqueada(corpo,estado.tick,'magico')) return;
  g.proximo = estado.tick + ticksDe(r.pulsoMs);
  if (g.elemento === 'sagrado') amparar(estado,ctx,j,corpo,g,saida);
  let alvos = aoRedor(estado,ctx,j,corpo,g,g.raio);
  const alvo = alvos[0];
  if (!alvo) return;
  g.ataque = estado.tick;
  g.direcao = Math.atan2(alvo.y-g.y,alvo.x-g.x);
  if (g.elemento === 'raio') {
    g.diretos = alvos.length;
    encadear(estado,ctx,j,corpo,alvos,alvos.at(-1) ?? alvo);
  }
  if (g.elemento === 'sagrado') {
    // A lâmina varre o semicírculo voltado para o inimigo mais próximo.
    alvos = alvos.filter(e => (e.x-g.x)*(alvo.x-g.x) + (e.y-g.y)*(alvo.y-g.y) >= 0);
  }
  atingir(estado,ctx,g,alvos,percentualDoGolem(g,r),saida);
}
