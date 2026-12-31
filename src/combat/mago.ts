// Encantamentos do Mago. A área de preparação e o que ela invoca têm vidas independentes.
// Só o impacto confirmado abre um terreno. Os pulsos passam pela defesa e pelas reações
// normais, mas nunca contam como mais uma magia lançada pelo jogador.
import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, novoId, type EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { DT_MS } from '../core/loop';
import { ticksDe } from '../core/tempo';
import { passavel } from '../world/fase';
import { vivo, type Entidade } from '../entities/entidade';
import { vizinhosDe } from '../entities/vizinhanca';
import { podeFerir } from '../modos/relacao';
import { ehDeAlgumaClasse } from '../progression/habilidades-classe';
import { pontasDaSkill } from '../progression/vinculo';
import { ehBasico } from './basico';
import { resolverHabilidade } from './compilar-habilidade';
import type { FonteDeDano } from './dano';
import { aplicarEfeito } from './efeitos';
import { ehElemento, type Elemento } from './elementos';
import { ehMago } from './encarnacao';
import { celulaOcupada } from './geometria';
import { aplicarImpacto } from './golpe';
import type { Habilidade } from './habilidades';
import { tiroLivre } from './linha-de-tiro';
import { construirEfeito } from './registro-efeitos';
import { runaDoAtor } from './runas';
import { alvoOfensivoValido } from './selecao-de-alvos';
import { animarGolem, erguerGolem } from './golens';

interface Base extends Celula {
  id: number;
  donoId: string;
  acaoId: number;
  chave: string;
  fonte: FonteDeDano;
  elemento: Elemento;
  inicio: number;
  ateTick: number;
  raio: number;
  proximo: number;
}
interface Marca { alvoId: string; elemento: Elemento; skill: string; acaoId: number }
export type Encanto = Base & (
  | { tipo: 'forja'; alvoId: string; despertos: (string | number)[] }
  | { tipo: 'olho'; marcas: Marca[] }
  | { tipo: 'golem'; corpoId: string; nivelDono: number; hp: number; hpMax: number; busca: number;
      direcao?: number; movimento?: number; ataque?: number;
      dash?: Celula & { tick: number; ateTick: number; fimX: number; fimY: number; alvoId: string; atingidos: string[] };
      visitados?: string[]; cadeia?: Celula[]; diretos?: number }
  | { tipo: 'chuva' | 'onda' | 'explosao' }
  | { tipo: 'tornado'; ultimaInfusao: number; buscarProximo?: boolean }
  | { tipo: 'elo'; alvoId: string; restantes: number; ultima: number }
  | { tipo: 'prisma'; restantes: number }
  | { tipo: 'lanca'; disparo: number; manual: boolean; limite: number; fila: string[]; visitados: string[] }
);
export type Lanca = Extract<Encanto, { tipo: 'lanca' }>;
export type Golem = Extract<Encanto, { tipo: 'golem' }>;
type Regras = ContextoSimulacao['balance']['mago'];
const distancia = (a: Celula, b: Celula) => Math.hypot(a.x - b.x, a.y - b.y);
const celula = (p: Celula) => ({ x: Math.round(p.x), y: Math.round(p.y) });
const ativo = (c: Encanto, j: Entidade, tick: number) => c.donoId === j.id && tick < c.ateTick;
const unico = (estado: EstadoJogo, c: Encanto) => {
  const todos = estado.encantos ??= [];
  const i = todos.findIndex(x => x.donoId === c.donoId && x.tipo === c.tipo);
  if (i < 0) todos.push(c);
  else todos[i] = c;
};

export function limiteDaLanca(r: Regras, nivel: number): number {
  return r.alvosIniciais + Math.floor((r.alvosFinais - r.alvosIniciais) * Math.max(0, Math.min(1, nivel / r.nivelMax)));
}

export function lancaDoMago(estado: EstadoJogo, j: Entidade): Lanca | undefined {
  return estado.encantos?.find((c): c is Lanca => c.tipo === 'lanca' && ativo(c, j, estado.tick) && c.chave.startsWith('lanca_errante'));
}

function perto(estado: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, p: Celula, raio: number) {
  return vizinhosDe(estado, p.x, p.y, raio).filter(e => e !== j && distancia(p, e) <= raio
    && alvoOfensivoValido(estado, ctx, j, e) && tiroLivre(estado, ctx, celula(p), celulaOcupada(e)));
}

/** O segundo toque só muda o modo. A fila aceita alvos distintos antes e durante o voo manual. */
export function comandarLanca(estado: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, pedido?: string | Celula): boolean {
  const c = lancaDoMago(estado, j);
  if (!c) return false;
  if (!c.manual) {
    if (estado.tick >= c.disparo) return false;
    c.manual = true;
    c.ateTick = c.disparo + ticksDe(ctx.balance.mago.manualMs);
    return true;
  }
  if (!pedido || c.fila.length + c.visitados.length >= c.limite) return true;
  const alvos = perto(estado, ctx, j, j, ctx.balance.mago.busca)
    .filter(e => !c.visitados.includes(e.id) && !c.fila.includes(e.id));
  const alvo = typeof pedido === 'string' ? alvos.find(e => e.id === pedido)
    : alvos.filter(e => distancia(e, pedido) <= 1).sort((a,b) => distancia(a, pedido) - distancia(b, pedido))[0];
  if (alvo) c.fila.push(alvo.id);
  return true;
}

function base(estado: EstadoJogo, j: Entidade, h: Habilidade, acaoId: number, fonte: FonteDeDano, p: Celula, elemento: Elemento, raio: number, ms: number): Base {
  return { id: novoId(estado), donoId: j.id, acaoId, chave: h.chave, fonte, x: p.x, y: p.y,
    elemento, raio, inicio: estado.tick, ateTick: estado.tick + ticksDe(ms), proximo: estado.tick };
}

function comum(ctx: ContextoSimulacao, j: Entidade, h: Habilidade): Elemento[] {
  if (ehBasico(j, h.id) || h.tags.includes('ultimate') || ehDeAlgumaClasse(ctx, h.id)
    || ctx.conteudo.definicoes.get(h.id)?.interna || !j.habilidades.includes(h.id) && !j.bolsa?.conhecidas.some(k => k.id === h.id)) return [];
  return pontasDaSkill(h).filter(ehElemento);
}

// Leva só os dados do golpe original. As filas e marcas continuam no terreno.
function origemDoPulso({ donoId, acaoId, chave, fonte }: Base) {
  return { donoId, acaoId, chave, fonte };
}

function tornado(estado: EstadoJogo, r: Regras, origem: Base, p: Celula) {
  (estado.encantos ??= []).push({ ...origemDoPulso(origem), tipo: 'tornado', ultimaInfusao: -1, id: novoId(estado), inicio: estado.tick, ateTick: estado.tick + ticksDe(r.duracaoMs),
    x: p.x, y: p.y, elemento: 'vento', raio: r.raioAura, proximo: estado.tick });
}

/** O primeiro acerto de classe abre o terreno após a rolagem e a defesa. */
export function acertoDoMago(estado: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, alvo: Entidade, h: Habilidade, acaoId: number, fonte: FonteDeDano, saida: EventoSimulacao[]): void {
  if (!ehMago(j) || !vivo(j) || !podeFerir(j, alvo, ctx.modo)) return;
  const r = ctx.balance.mago;
  const p = celulaOcupada(alvo);
  if (h.id === 'forja_de_auras' || h.id === 'olho_do_ciclone' || h.id === 'elo_dos_astros') {
    if (estado.encantos?.some(c => c.donoId === j.id && c.acaoId === acaoId)) return;
    const b = base(estado, j, h, acaoId, fonte, p, h.elemento ?? 'vento', r.raioTerreno, r.terrenoMs);
    if (h.id === 'forja_de_auras') unico(estado, { ...b, tipo: 'forja', alvoId: alvo.id, despertos: [] });
    else if (h.id === 'olho_do_ciclone') (estado.encantos ??= []).push({ ...b, tipo: 'olho', marcas: [], ateTick: estado.tick + ticksDe(r.olhoMs) });
    else unico(estado, { ...b, tipo: 'elo', alvoId: alvo.id, restantes: r.saltos, ultima: acaoId, ateTick: estado.tick + ticksDe(r.vinculoMs) });
    return;
  }
  if (!estado.encantos) return;
  combinarComum(estado, ctx, j, alvo, h, acaoId, saida);
}

/** Com o Mago no chão encantado o lançamento vale por si. Fora dele
 * é preciso acertar alguém na área. A mesma ação não se combina consigo. */
function combinarNoTerreno(estado: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, c: Encanto,
  h: Habilidade, elementos: Elemento[], acaoId: number, mira: Celula, saida: EventoSimulacao[], vitima?: Entidade) {
  const r = ctx.balance.mago;
  const p = celulaOcupada(vitima ?? j);
  if (!ativo(c, j, estado.tick) || distancia(c,p) > c.raio) return;
  if (c.tipo === 'olho') {
    // A marca do próprio Mago serve para qualquer alvo e vice-versa.
    // Duas vítimas diferentes, sem o Mago no círculo, continuam independentes.
    const id = vitima?.id ?? j.id;
    if (c.marcas.some(m => m.alvoId === j.id && m.acaoId === acaoId)) return;
    const par = c.marcas.find(m => (id === j.id || m.alvoId === j.id || m.alvoId === id)
      && m.skill !== h.id && m.acaoId !== acaoId && elementos.some(el => el !== m.elemento));
    if (par) {
      c.ateTick = estado.tick;
      tornado(estado, r, c, p);
    } else if (elementos[0] && !c.marcas.some(m => m.alvoId === id)) {
      c.marcas.push({ alvoId: id, elemento: elementos[0], acaoId, skill: h.id });
    }
    return;
  }
  // Dentro da Forja vale inclusive o gelo da runa inicial. De fora ainda é preciso combinar elementos.
  const outro = c.tipo === 'forja' && !vitima ? elementos[0] : elementos.find(e => e !== c.elemento);
  if (!outro) return;
  if (c.tipo === 'forja') {
    if (c.despertos.includes(acaoId)) return;
    if (vitima && (c.alvoId === vitima.id || c.despertos.includes(vitima.id))) return;
    // ID numérico para um lançamento dentro da área, textual para uma vítima.
    c.despertos.push(vitima?.id ?? acaoId);
    erguerGolem(estado, ctx, j, origemDoPulso(c), vitima ? p : aoLadoDoMago(estado,ctx,c,p,mira), outro, saida, !vitima);
  } else if (c.tipo === 'chuva' && acaoId > c.acaoId) {
    c.elemento = outro;
    c.acaoId = acaoId;
  } else if (c.tipo === 'elo' && c.ultima < acaoId && c.alvoId !== vitima?.id) {
    const proximo = vitima ?? perto(estado,ctx,j,j,r.busca).find(e => e.id !== c.alvoId && distancia(e,mira) < 1);
    estado.encantos?.push({ ...origemDoPulso(c), x: c.x, y: c.y, id: novoId(estado), tipo: 'explosao', elemento: outro, inicio: estado.tick, proximo: estado.tick, ateTick: estado.tick + ticksDe(r.pulsoMs), raio: r.raioAura });
    c.ultima = acaoId;
    if (proximo) {
      c.alvoId = proximo.id;
      c.x = proximo.x;
      c.y = proximo.y;
    }
    c.elemento = outro;
    if (--c.restantes <= 0) c.ateTick = estado.tick;
  }
}

/** O golem fica dentro da Forja, no flanco do Mago, sem cobrir o conjurador. */
function aoLadoDoMago(estado: EstadoJogo, ctx: ContextoSimulacao, c: Encanto, p: Celula, mira: Celula) {
  const a = Math.atan2(mira.y - p.y, mira.x - p.x);
  // Tenta primeiro os flancos, a um raio de aura do Mago. Junto à parede, aproxima.
  for (const raio of [ctx.balance.mago.raioAura,1]) for (const i of [3,-3,4,2,-2,1,-1,0]) {
    const d = a + i * Math.PI / 4;
    const v = celula({ x: p.x + raio*Math.cos(d), y: p.y + raio*Math.sin(d) });
    if (distancia(c,v) > c.raio || !passavel(ctx.fase, v.x, v.y) || !tiroLivre(estado,ctx,p,v)) continue;
    if (estado.entidades.some(e => vivo(e) && e.x === v.x && e.y === v.y)) continue;
    if (!estado.encantos?.some(e => e.tipo === 'golem' && e.x === v.x && e.y === v.y)) return v;
  }
  return p;
}

/** Um campo comum também conta quando aplica o elemento a um inimigo. */
export function combinarComum(estado: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, alvo: Entidade, h: Habilidade, acaoId: number, saida: EventoSimulacao[]) {
  if (!estado.encantos || !ehMago(j) || !vivo(j)) return;
  const elementos = comum(ctx, j, h);
  if (!elementos.length) return;
  for (const c of estado.encantos) combinarNoTerreno(estado, ctx, j, c, h, elementos, acaoId, alvo, saida, alvo);
}

export function lancamentoDoMago(estado: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, h: Habilidade, acaoId: number, fonte: FonteDeDano, mira: Celula, saida: EventoSimulacao[]): void {
  if (!ehMago(j)) return;
  const r = ctx.balance.mago;
  const par = ctx.conteudo.ultimates.get(h.id)?.par;
  // No kit inicial a Forja fornece o segundo elemento se lançada de dentro do Olho.
  // Continua sendo de classe para os demais encantamentos e para os acertos de fora.
  if (h.id === 'forja_de_auras' && h.elemento) {
    for (const c of estado.encantos ?? []) {
      if (c.tipo === 'olho') combinarNoTerreno(estado, ctx, j, c, h, [h.elemento], acaoId, mira, saida);
    }
  }
  const elementos = estado.encantos && !par ? comum(ctx, j, h) : [];
  // O tornado recém-criado não absorve automaticamente o elemento que fechou o par.
  if (elementos.length) for (const c of estado.encantos?.slice() ?? []) {
    if (!ativo(c, j, estado.tick)) continue;
    const outro = elementos.find(e => e !== c.elemento);
    combinarNoTerreno(estado, ctx, j, c, h, elementos, acaoId, mira, saida);
    if (c.tipo === 'tornado' && (distancia(c,j) <= c.raio ||
        (ctx.conteudo.definicoes.get(h.id)?.nucleo === 'chuva' && distancia(c,mira) <= h.raioArea))) {
      infundir(c, acaoId, outro ?? h.elemento);
    }
    if (!outro) continue;
    if (c.tipo === 'lanca' && estado.tick < c.disparo) c.elemento = outro;
    if (c.tipo === 'prisma') {
      const b = base(estado, j, h, acaoId, c.fonte, j, outro, r.raioOnda, r.pulsoMs);
      estado.encantos?.push({ ...b, chave: c.chave, tipo: 'onda' });
      aplicarEfeito(estado, ctx, j, construirEfeito('escudo', { valor: r.escudo, duracaoMs: r.escudoMs }), j, null, saida);
      if (--c.restantes <= 0) c.ateTick = estado.tick;
    }
  }
  // A ultimate mantém suas fases e aciona imediatamente as duas assinaturas do par, cada uma com sua runa.
  for (const id of par ?? [h.id]) {
    const runa = par ? runaDoAtor(ctx, j, id, estado.tick)?.runa : h.elemento;
    const el = ehElemento(runa) ? runa : ctx.conteudo.definicoes.get(id)?.base.elemento ?? 'vento';
    const criar = (p: Celula, raio: number, ms: number) => base(estado, j, h, acaoId, fonte, p, el, raio, ms);
    if (id === 'lanca_errante') {
      const ms = par ? 0 : r.invocacaoMs;
      const b = criar(j, r.busca, ms + r.vooMs);
      const l: Lanca = { ...b, tipo: 'lanca', disparo: estado.tick + ticksDe(ms), manual: false, limite: limiteDaLanca(r, j.nivel), fila: [], visitados: [] };
      if (par) (estado.encantos ??= []).push(l);
      else {
        const anterior = lancaDoMago(estado, j);
        if (anterior) anterior.ateTick = estado.tick;
        (estado.encantos ??= []).push(l);
      }
    } else if (id === 'moncao_arcana') {
      const b = criar(mira, par ? r.raioTerreno : h.raioArea, r.duracaoMs);
      unico(estado, { ...b, tipo: 'chuva', proximo: estado.tick + ticksDe(r.pulsoMs) });
    } else if (id === 'prisma_de_eco') {
      unico(estado, { ...criar(j, r.raioOnda, r.vinculoMs), tipo: 'prisma', restantes: r.ondas });
    } else if (par && id === 'forja_de_auras') erguerGolem(estado, ctx, j, { donoId: j.id, acaoId, chave: h.chave, fonte }, mira, el, saida);
    else if (par && id === 'olho_do_ciclone') tornado(estado, r, criar(mira, r.raioAura, r.duracaoMs), mira);
    else if (par && id === 'elo_dos_astros') {
      const alvo = perto(estado, ctx, j, mira, r.raioTerreno).sort((a,b) => distancia(a,mira) - distancia(b,mira))[0];
      if (alvo) unico(estado, { ...criar(alvo, r.raioTerreno, r.vinculoMs), tipo: 'elo', alvoId: alvo.id, restantes: r.saltos, ultima: acaoId });
    }
  }
}

function mover(c: Celula, alvo: Celula, velocidade: number): boolean {
  const d = distancia(c, alvo);
  const f = d === 0 ? 1 : Math.min(1, velocidade * DT_MS / (1000 * d));
  c.x += (alvo.x - c.x) * f;
  c.y += (alvo.y - c.y) * f;
  return f === 1;
}

function atingir(estado: EstadoJogo, ctx: ContextoSimulacao, c: Encanto, alvos: Entidade[], pct: number, saida: EventoSimulacao[], passagem = false) {
  const base = resolverHabilidade(ctx, c.chave);
  const efeito = ctx.conteudo.elementos.get(c.elemento)?.estado;
  if (!base || !efeito) return;
  const lanca = c.tipo === 'lanca';
  const ultima = base.tags.includes('ultimate');
  const hab: Habilidade = { ...base, elemento: c.elemento, politicaAlvo: 'hostil', politicaImpacto: lanca ? 'projetil' : 'area',
    formulaDano: ultima || c.tipo === 'onda' ? '1d6' : base.formulaDano, formulaCura: null, efeitos: passagem ? [] : [efeito] };
  // O golpe parte do próprio golem. Ele herda a potência da magia, sem voltar
  // a disparar as reações do equipamento e do estilo do Mago a cada pulso.
  const id = c.tipo === 'golem' ? c.corpoId : c.fonte.id;
  const fonte = { ...c.fonte, id, perfuraPlaca: true, multDano: c.fonte.multDano * pct / 100 * (ultima ? ctx.balance.mago.ultimatePct / 100 : 1) };
  if (c.tipo === 'golem') {
    delete fonte.poderesEstilo;
    delete fonte.varianteEstilo;
  }
  const acaoId = novoId(estado);
  const raio = !passagem && c.tipo === 'golem' && c.elemento === 'raio' ? c : undefined;
  if (raio) raio.cadeia = [];
  for (const [i, alvo] of alvos.entries()) {
    const antes = alvo.hp;
    aplicarImpacto(estado, ctx, alvo, {
      hab, fonte, acaoId, indice: lanca ? c.visitados.length : i + 1, secundario: true, deEncanto: true,
    }, saida);
    if (raio?.cadeia) {
      raio.cadeia.push(celulaOcupada(alvo));
      // Os disparos que saem do corpo são independentes. Só um salto depende do acerto anterior.
      if (i + 1 >= (raio.diretos ?? 1) && alvo.hp >= antes) break;
    }
  }
}

function voar(estado: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, c: Lanca, saida: EventoSimulacao[]) {
  if (estado.tick < c.disparo) {
    c.x = j.x;
    c.y = j.y;
    return;
  }
  if (c.manual && !c.fila.length) return;
  const r = ctx.balance.mago;
  const disponiveis = perto(estado,ctx,j,c,r.busca).filter(e => !c.visitados.includes(e.id) && distancia(e,j) <= r.busca);
  while (c.fila.length && !disponiveis.some(e => e.id === c.fila[0])) c.fila.shift();
  if (!c.manual && !c.fila.length) {
    const proximo = disponiveis.sort((a,b) => distancia(c,a) - distancia(c,b) || (a.id < b.id ? -1 : 1))[0];
    if (proximo) c.fila.push(proximo.id);
  }
  const alvo = disponiveis.find(e => e.id === c.fila[0]);
  if (!alvo || !mover(c, alvo, r.velocidadeLanca)) return;
  c.fila.shift();
  c.visitados.push(alvo.id);
  // O voo é a própria entrega do dano da Lança, mesmo ocorrendo após a conjuração.
  atingir(estado, ctx, c, [alvo], r.danoDiretoPct, saida);
  if (c.visitados.length >= c.limite) c.ateTick = estado.tick;
}

type Tornado = Extract<Encanto, { tipo: 'tornado' }>;

function perseguir(estado: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, c: Tornado) {
  const r = ctx.balance.mago;
  // O primeiro grupo é caçado por vida. Ao voltar para o Mago, passa a caçar por proximidade.
  const alvo = perto(estado, ctx, j, c, r.busca).sort((a,b) => (c.buscarProximo ? 0 : a.hp - b.hp)
    || distancia(c,a) - distancia(c,b) || (a.id < b.id ? -1 : 1))[0];
  if (!alvo) c.buscarProximo = true;
  const centro = alvo ?? j;
  // Funis simultâneos flanqueiam o mesmo alvo, mantendo-o dentro do raio dos dois.
  let n = 0, indice = 0;
  for (const outro of estado.encantos ?? []) {
    if (outro.tipo !== 'tornado' || !ativo(outro,j,estado.tick)) continue;
    if (outro === c) indice = n;
    n++;
  }
  if (n > 1 || !alvo) {
    const a = indice * Math.PI * 2 / n - Math.PI / 4;
    const v = { x: centro.x + Math.cos(a), y: centro.y + Math.sin(a) };
    const p = celula(v);
    if (passavel(ctx.fase,p.x,p.y) && tiroLivre(estado,ctx,celula(c),p)) {
      mover(c, v, r.velocidadeTornado);
      return;
    }
  }
  mover(c, centro, r.velocidadeTornado);
}

// A ordem é a da conjuração. Brasas e pulsos atrasados de uma magia anterior
// não podem desfazer a chuva que acabou de mudar o elemento do tornado.
function infundir(c: Tornado, acaoId: number, elemento: Elemento | null | undefined) {
  if (!elemento || acaoId < c.ultimaInfusao) return;
  c.ultimaInfusao = acaoId;
  c.elemento = elemento;
}

function imbuir(estado: EstadoJogo, ctx: ContextoSimulacao, c: Tornado) {
  for (const f of estado.camposTaticos ?? []) {
    if (f.donoId !== c.donoId || f.tipo === 'muralha' || f.tipo === 'cura' || f.ateTick <= estado.tick || distancia(c,f) > f.raio) continue;
    infundir(c, f.acaoId ?? f.id, f.elemento ?? (f.habilidadeId ? ctx.conteudo.definicoes.get(f.habilidadeId)?.base.elemento : null));
  }
  for (const s of estado.solos ?? []) {
    if (s.donoId !== c.donoId || !s.entrega || s.acaoId < c.ultimaInfusao || s.pulsosRestantes <= 0 || distancia(c,s) > s.raio) continue;
    infundir(c, s.acaoId, resolverHabilidade(ctx, s.chave)?.elemento);
  }
  for (const f of estado.encantos ?? []) {
    if (f.tipo === 'chuva' && f.donoId === c.donoId && f.ateTick > estado.tick && distancia(c,f) <= f.raio) infundir(c, f.acaoId, f.elemento);
  }
}

export function processarEncantos(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  if (!estado.encantos) return;
  const r = ctx.balance.mago;
  for (const c of estado.encantos) {
    const j = buscarEntidade(estado, c.donoId);
    if (!j || !vivo(j)) c.ateTick = estado.tick;
    if (!j || c.ateTick <= estado.tick) continue;
    if (c.tipo === 'lanca') { voar(estado, ctx, j, c, saida); continue; }
    if (c.tipo === 'golem') { animarGolem(estado, ctx, j, c, saida, atingir); continue; }
    if (c.tipo === 'forja' || c.tipo === 'olho') continue;
    if (c.tipo === 'elo' || c.tipo === 'prisma') {
      const p = c.tipo === 'elo' ? buscarEntidade(estado, c.alvoId) : j;
      if (!p || !vivo(p)) c.ateTick = estado.tick;
      else { c.x = p.x; c.y = p.y; }
      continue;
    }
    if (c.tipo === 'tornado') {
      imbuir(estado, ctx, c);
      perseguir(estado, ctx, j, c);
    }
    if (estado.tick < c.proximo) continue;
    c.proximo = estado.tick + ticksDe(r.pulsoMs);
    const pct = { tornado: r.tornadoPct, chuva: r.chuvaPct, onda: 100, explosao: r.eloPct }[c.tipo];
    atingir(estado,ctx,c,perto(estado, ctx, j, c, c.raio),pct,saida);
  }
  estado.encantos = estado.encantos.filter(c => c.ateTick > estado.tick);
  if (!estado.encantos.length) delete estado.encantos;
}
