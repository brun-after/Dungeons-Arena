import { perdaDeFamilia } from '../../progression/viagem';
import { fatorMaestria } from '../../progression/maestria-classe';
import { ocultoNaSaida } from '../pausa-automatica';
// Marco 63 (23/12/2026, D-239): os golpes da tecnomagia. Eles são habilidades internas do motor de sempre; aqui fica o
// que elas têm a mais (`tec`, em data/artifice.json): o básico que a peça ou a máquina troca, a força pela ficha do
// Artífice, as cargas, as séries, as zonas e o que acontece ao lançar e ao acertar. Puro.

import type { Celula, EntidadeId } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, novoId, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import { vizinhosDe } from '../../entities/vizinhanca';
import { podeAjudar, podeFerir } from '../../modos/relacao';
import { passivaSemArma } from '../../progression/armas';
import { fatorDeDominio, marcoDe } from '../../progression/dominio';
import { efeitosDeSintonia, somaDeSintonia } from '../../progression/sintonia';
import { passavel } from '../../world/fase';
import type { FonteDeDano } from '../dano';
import { comecarDeslize } from '../deslize';
import { aplicarEfeito } from '../efeitos';
import { avancar } from '../efeitos-instantaneos';
import { agendarFase } from '../fases';
import { celulaOcupada, chebyshev } from '../geometria';
import type { Habilidade } from '../habilidades';
import { chaveDoAtor, habilidadeDoAtor } from '../perfil';
import { construirEfeito } from '../registro-efeitos';
import type { Operacoes } from './dados';
import { avisar, limparUm, skillDaPeca, soltarSucata } from './construtos';
import {
  artificeDe, consertar, daqui, ehArtifice, ehGolpeTecno, ehPlantado, encaixeDe, montagemDe, obraDe, passivaDe, pecaDaSkill, pecasDoDono, pesoDoEstilo, regrasDe, somarCargaTecno, tecnoDe, type EstadoMaquina,
} from './estado';
import { tirarDestrocos } from './sucata';
import type { ZonaTecno } from './tipos';

type Ctx = Pick<ContextoSimulacao, 'conteudo' | 'balance'>;

export const operacoesDe = (ctx: Pick<ContextoSimulacao, 'conteudo'>, id: string): Operacoes | undefined => ctx.conteudo.artifice.operacoes.get(id);

/** O rank da máquina pelo nível do Artífice: 1 a 5 (balance.ultimate.nivelPorRank). */
export const rankDaMaquina = (ctx: Pick<ContextoSimulacao, 'balance'>, m: EstadoMaquina): number => ctx.balance.ultimate.nivelPorRank.filter((n) => m.nivel >= n).length;

/** Os golpes que saem no lugar do básico agora, em ciclo. Os que não ferem saem junto do Pulso do Núcleo. */
function golpesNoBasico(ctx: Ctx, e: Entidade): readonly string[] {
  const m = e.tecno?.maquina;
  if (m) return obraDe(ctx, m)?.basico ?? [];
  return montagemDe(ctx, e)?.golpes ?? [];
}

const fere = (ctx: Pick<ContextoSimulacao, 'conteudo'>, id: string): boolean => ctx.conteudo.definicoes.get(id)?.base.formulaDano !== null;

/** O golpe que troca o básico agora (null: segue o da arma). `golpes`: quantos básicos já saíram. */
export function golpeDaTecnomagia(ctx: Ctx, e: Entidade, golpes: number): string | null {
  if (!e.tecno) return null;
  const lista = golpesNoBasico(ctx, e).filter((id) => fere(ctx, id));
  return lista.length > 0 ? (lista[golpes % lista.length] ?? null) : null;
}

/** O golpe é um dos que este corpo pode dar agora? */
export function golpeDisponivel(ctx: Ctx, e: Entidade, id: string): boolean {
  const t = e.tecno;
  if (!t || !ehGolpeTecno(ctx, id)) return false;
  const obra = obraDe(ctx, t.maquina);
  if (obra) return obra.golpes.includes(id) || obra.basico.includes(id);
  const m = montagemDe(ctx, e);
  return !!m && (m.golpes.includes(id) || !!m.passiva.pulso?.golpes.includes(id) || m.passiva.vaiEVolta?.golpe === id);
}

/** As células a mais da peça (a Lente) e do rank da máquina (os dois golpes). */
export function alcanceDaTecnomagia(ctx: Ctx, e: Entidade, id: string, basico: boolean): number {
  const t = e.tecno;
  if (!t) return 0;
  const obra = obraDe(ctx, t.maquina);
  if (t.maquina && obra) return obra.golpes.includes(id) && rankDaMaquina(ctx, t.maquina) >= 2 ? regrasDe(ctx).maquina.ranks.alcance : 0;
  return basico && !ehPlantado(e) ? (passivaDe(ctx, e)?.alcance ?? 0) : 0;
}

/** O número da obra que o estilo dá, se ele pesa na ficha (0 a 1). */
export function doEstilo(ctx: Ctx, m: EstadoMaquina | undefined): { peso: number; estilo: NonNullable<ReturnType<typeof obraDe>>['estilo'] } | undefined {
  const obra = obraDe(ctx, m);
  const peso = obra ? pesoDoEstilo(m, obra.estilo.id) : 0;
  return obra && peso > 0 ? { peso, estilo: obra.estilo } : undefined;
}

/** As zonas do Artífice que valem agora. */
export const zonasDe = (estado: EstadoJogo, dono: Entidade | undefined): ZonaTecno[] => (dono?.tecno?.zonas ?? []).filter((z) => z.ateTick > estado.tick);

/** O que a carga guardada soma ao golpe (1 = nada), sem gastar. */
function fatorDaCarga(ctx: Ctx, ator: Entidade, op: Operacoes): number {
  const usa = op.usa;
  if (!usa) return 1;
  const n = ator.tecno?.cargas?.[usa.carga] ?? 0;
  const estilo = doEstilo(ctx, ator.tecno?.maquina);
  const pct = usa.pct + (usa.carga === 'volta' ? (estilo?.estilo.cargaPct ?? 0) * (estilo?.peso ?? 0) : 0);
  if (usa.cheia !== undefined) return n >= usa.cheia ? 1 + pct / 100 : 1;
  return 1 + (pct * Math.min(n, usa.max ?? n)) / 100;
}

/**
 * A força do golpe vem sempre da ficha do Artífice, mesmo com um aliado dentro ou com a máquina vazia. `base` calcula a
 * fonte de quem for pedido (vem de acao.ts, para não haver volta entre os arquivos).
 */
export function fonteDaTecnomagia(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade, fonte: FonteDeDano, daFase: boolean, base: (quem: Entidade) => FonteDeDano): FonteDeDano {
  const peca = pecaDaSkill(ctx, hab.id);
  if (!peca && !ehGolpeTecno(ctx, hab.id)) return fonte;
  const dono = artificeDe(estado, ator) ?? ator;
  const f = dono === ator ? fonte : base(dono);
  const r = regrasDe(ctx);
  const op = operacoesDe(ctx, hab.id);
  const m = ator.tecno?.maquina;
  let mult = fatorDeDominio(ctx, dono, 'construtoDanoPct') * (1 + somaDeSintonia(ctx, dono, 'construtoDano', 'pct', estado.tick) / 100);
  if (m) {
    const obra = obraDe(ctx, m);
    mult = (r.maquina.danoPct / 100) * (1 + (r.maquina.estilos.danoPct * pesoDoEstilo(m, 'canhoneiro')) / 100);
    if (ator.invocacao) mult *= vazia(ctx, m) / 100;
    if (rankDaMaquina(ctx, m) >= 3) mult *= 1 + r.maquina.ranks.danoPct / 100;
    const est = doEstilo(ctx, m);
    if (est && obra?.golpes[1] === hab.id) mult *= 1 + ((est.estilo.golpeB ?? 0) * est.peso) / 100;
    if (est && daFase) mult *= 1 + ((est.estilo.serieMult ?? 1) - 1) * est.peso;
  } else {
    mult *= (peca ? r.desmontePct : ehPlantado(ator) ? r.danoPlantadoPct : r.danoConstrutoPct) / 100;
  }
  if (op?.danoPct !== undefined) mult *= op.danoPct / 100;
  if (op) mult *= fatorDaCarga(ctx, ator, op);
  if (op?.comZona && zonasDe(estado, dono).some((z) => z.tipo === op.comZona?.tipo)) mult *= op.comZona.danoPct / 100;
  const foco = ator.tecno?.foco;
  if (op?.cresce && foco) mult *= 1 + (op.cresce.pct * Math.min(op.cresce.max, foco.n)) / 100;
  // 29/12/2026. O disparo interno herda a maestria do dono uma única vez,
  // mesmo no encaixe. O desmonte já usa a própria skill e a máquina é ultimate.
  const montada = !m && !peca && ator.tecno?.pecas?.[0];
  const fator = montada ? fatorMaestria(ctx, dono, skillDaPeca(ctx, montada.peca)) : 1;
  return { ...f, id: ator.id, equipe: ator.equipe, potencia: f.potencia * fator,
    multDano: f.multDano * mult * fator, multCura: f.multCura * mult * fator };
}

/** A força da máquina sem ninguém dentro, em %. */
export function vazia(ctx: Pick<ContextoSimulacao, 'balance'>, m: EstadoMaquina): number {
  const r = regrasDe(ctx).maquina;
  return r.vaziaPct + (r.estilos.vaziaPct - r.vaziaPct) * pesoDoEstilo(m, 'engenheiro_de_campo');
}

/** Quem o golpe de cura, conserto ou empurrão pega em volta. */
function emVolta(estado: EstadoJogo, ctx: ContextoSimulacao, centro: Entidade | Celula, raio: number, quem: Entidade, lado: 'aliados' | 'hostis'): Entidade[] {
  return vizinhosDe(estado, centro.x, centro.y, raio + 1).filter((e) => vivo(e) && Math.hypot(e.px - centro.x, e.py - centro.y) <= raio + 0.5
    && (lado === 'aliados' ? e.id === quem.id || podeAjudar(quem, e, ctx.modo) : podeFerir(quem, e, ctx.modo)));
}

const origemDe = (e: Entidade, habilidadeId?: string) => ({ id: e.id, x: e.x, y: e.y, ...(habilidadeId && { habilidadeId }) });

/** Conserta os construtos do Artífice (e a máquina) a até `raio` células, em % da integridade cheia. */
export function consertarPerto(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, centro: Entidade, raio: number, pct: number, saida: EventoSimulacao[]): number {
  let voltou = 0;
  for (const e of estado.entidades) {
    const t = e.tecno;
    if (!t || (t.maquina ? t.maquina.donoId !== dono.id : t.pecas?.[0]?.donoId !== dono.id)) continue;
    if (Math.hypot(e.px - centro.px, e.py - centro.py) > raio + 0.5) continue;
    if (t.maquina) voltou += curarMaquina(e, (t.maquina.vidaMax * pct) / 100);
    else if (ehPlantado(e)) {
      const antes = e.hp;
      e.hp = Math.min(e.hpMax, e.hp + Math.max(1, Math.round((e.hpMax * pct) / 100)));
      voltou += e.hp - antes;
    } else if (t.pecas) voltou += consertar(t.pecas, Math.max(1, (t.pecas.reduce((s, p) => s + p.max, 0) * pct) / 100));
  }
  if (voltou > 0) avisar(estado, saida, 'consertou', centro, dono.id, { n: voltou });
  return voltou;
}

export function curarMaquina(portador: Entidade, valor: number): number {
  const m = portador.tecno?.maquina;
  if (!m) return 0;
  const antes = m.vida;
  m.vida = Math.min(m.vidaMax, m.vida + Math.max(1, Math.round(valor)));
  if (portador.invocacao?.tecno === 'maquina') portador.hp = m.vida;
  return m.vida - antes;
}

/** A passiva do Núcleo flutuante: o básico do Artífice que acerta conserta o que é dele. */
function consertoDoBasico(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, saida: EventoSimulacao[], semArma: boolean): void {
  const r = regrasDe(ctx);
  const meus = pecasDoDono(estado, ator.id);
  if (meus.length === 0) return;
  const pct = r.consertoPct * fatorDeDominio(ctx, ator, 'consertoPct') * (semArma ? 1 + perdaDeFamilia(ctx.modo.sobrevivencia.estudoAvanca, ator.bolsa, ctx.balance.armas.semFamiliaridade.consertoPct) / 100 : 1);
  consertarPerto(estado, ctx, ator, ator, r.consertoRaio, pct, saida);
  // O Fole vestido: o que conserta também cura.
  const cura = passivaDe(ctx, ator)?.curaAoConsertarPct ?? 0;
  const base = (ator.hpMax * r.integridadePct * pct) / 10000;
  if (cura > 0) aplicarEfeito(estado, ctx, ator, construirEfeito('cura', { valor: Math.max(1, Math.round((base * cura) / 100)) }), origemDe(ator), null, saida);
  const daSintonia = somaDeSintonia(ctx, ator, 'consertoCura', 'pct', estado.tick);
  const aosAliados = marcoDe(ctx, ator, 'consertoAliadosPct');
  if (daSintonia <= 0 && aosAliados <= 0) return;
  for (const e of emVolta(estado, ctx, ator, 3, ator, 'aliados')) {
    if (e.invocacao?.tecno) continue;
    const valor = Math.round((e.hpMax * daSintonia) / 100 + (base * aosAliados) / 100);
    if (valor > 0 && e.hp < e.hpMax) aplicarEfeito(estado, ctx, e, construirEfeito('cura', { valor }), origemDe(ator), null, saida);
  }
}

/** Abre uma zona do Artífice; do mesmo tipo, só a mais nova fica (o ruído soma até três). */
function abrirZona(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, ator: Entidade, op: NonNullable<Operacoes['zona']>, mira: Celula, runa: ZonaTecno['runa']): void {
  const est = doEstilo(ctx, ator.tecno?.maquina);
  const t = tecnoDe(dono);
  const ms = op.ms + (est?.estilo.zonaMs ?? 0) * (est?.peso ?? 0);
  const outras = (t.zonas ?? []).filter((z) => z.ateTick > estado.tick);
  const ficam = op.tipo === 'ruido' ? outras.filter((z) => z.tipo === 'ruido').slice(-2).concat(outras.filter((z) => z.tipo !== 'ruido')) : outras.filter((z) => z.tipo !== op.tipo);
  const z: ZonaTecno = { tipo: op.tipo, x: mira.x, y: mira.y, raio: op.raio, desdeTick: estado.tick, ateTick: daqui(estado, ms), runa, ...(ator.tecno?.maquina && { obra: ator.tecno.maquina.obra }) };
  if (op.linha) {
    const n = Math.hypot(mira.x - ator.px, mira.y - ator.py) || 1;
    const dx = (mira.x - ator.px) / n, dy = (mira.y - ator.py) / n;
    z.x = Math.round(ator.px + dx);
    z.y = Math.round(ator.py + dy);
    z.ateX = Math.round(ator.px + dx * op.linha);
    z.ateY = Math.round(ator.py + dy * op.linha);
  }
  t.zonas = [...ficam, z];
}

/** O golpe que a zona aberta troca: bate dentro dela, a qualquer distância, e a fecha. */
export function trocaPelaZona(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade): { hab: Habilidade; mira: Celula; pontos: Celula[] } | null {
  const op = operacoesDe(ctx, hab.id)?.naZona;
  const dono = op && artificeDe(estado, ator);
  const z = dono && zonasDe(estado, dono).find((q) => q.tipo === op.tipo);
  if (!op || !dono?.tecno?.zonas || !z) return null;
  const troca = op.golpe ? habilidadeDoAtor(ctx, ator, op.golpe, estado.tick) : hab;
  if (!troca) return null;
  dono.tecno.zonas = dono.tecno.zonas.filter((q) => q !== z);
  if (z.ateX === undefined || z.ateY === undefined) return { hab: troca, mira: { x: z.x, y: z.y }, pontos: [] };
  // O risco inteiro: um estouro a cada três células da linha.
  const n = Math.max(1, Math.round(Math.hypot(z.ateX - z.x, z.ateY - z.y) / 3));
  const pontos = Array.from({ length: n + 1 }, (_, i) => ({ x: Math.round(z.x + (((z.ateX ?? z.x) - z.x) * i) / n), y: Math.round(z.y + (((z.ateY ?? z.y) - z.y) * i) / n) }));
  return { hab: troca, mira: pontos[0] ?? { x: z.x, y: z.y }, pontos: pontos.slice(1) };
}

/** A parede que a Muralha Viva ergue: as células de lado, no rumo do golpe. */
function erguer(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, dono: Entidade, mira: Celula, largura: number, ms: number): void {
  const n = Math.hypot(mira.x - ator.px, mira.y - ator.py);
  const [dx, dy] = n > 0.2 ? [(mira.x - ator.px) / n, (mira.y - ator.py) / n] : [Math.cos(ator.tecno?.rumo ?? 0), Math.sin(ator.tecno?.rumo ?? 0)];
  const cx = Math.round(ator.px + dx * 2), cy = Math.round(ator.py + dy * 2);
  const deitada = Math.abs(dy) >= Math.abs(dx);
  const meio = Math.floor(largura / 2);
  for (let k = -meio; k <= meio; k++) {
    const x = cx + (deitada ? k : 0), y = cy + (deitada ? 0 : k);
    if (!passavel(ctx.fase, x, y)) continue;
    (estado.camposTaticos ??= []).push({ id: novoId(estado), tipo: 'muralha', habilidadeId: 'muralha_de_pedra', elemento: 'terra', donoId: dono.id, equipe: dono.equipe, x, y, raio: 0, ateTick: daqui(estado, ms), proximoPulso: estado.tick, intervaloTicks: ticksDe(ms), efeito: null, construto: ator.id });
  }
}

function agendarSerie(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, s: NonNullable<Operacoes['serie']>, mira: Celula, alvo: Entidade | null): void {
  const est = doEstilo(ctx, ator.tecno?.maquina);
  const chave = chaveDoAtor(ctx, ator, s.golpe, estado.tick);
  let t = (est?.estilo.serieAtrasoMs ?? 0) * (est?.peso ?? 0), passo = s.intervaloMs;
  for (let i = 0; i < s.vezes; i++) {
    t += passo;
    passo *= s.acelera ?? 1;
    agendarFase(estado, ator, chave, s.noAlvo && alvo ? alvo : s.naMira || s.noAlvo ? mira : null, t);
  }
}

/** Ao sair, o golpe faz o que só a tecnomagia faz. `daFase`: saiu sozinho (a série, a peça plantada), sem a mudança do estilo. */
export function aoLancarTecnomagia(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade, mira: Celula, alvo: Entidade | null, saida: EventoSimulacao[], daFase: boolean): void {
  if (!ehGolpeTecno(ctx, hab.id)) return;
  const op = operacoesDe(ctx, hab.id);
  const dono = artificeDe(estado, ator) ?? ator;
  const m = ator.tecno?.maquina;
  const est = doEstilo(ctx, m);
  if (ator.tecno && (mira.x !== ator.x || mira.y !== ator.y)) ator.tecno.rumo = Math.atan2(mira.y - ator.py, mira.x - ator.px);
  if (op?.usa && ator.tecno?.cargas) ator.tecno.cargas[op.usa.carga] = 0;
  if (op?.da && !op.serie?.noAlvo) somarCargaTecno(ator, op.da.carga, op.da.carga === 'vapor' ? 0 : 1, op.da.max);
  if (op?.conserta) consertarPerto(estado, ctx, dono, ator, op.conserta.raio, op.conserta.pct, saida);
  if (op?.zona) abrirZona(estado, ctx, dono, ator, op.zona, mira, hab.runa ?? 'psiquico');
  if (op?.avanca) {
    const { x, y } = ator;
    if (avancar(estado, ctx, ator, mira, op.avanca.celulas)) {
      comecarDeslize(ctx, ator, estado.tick, 'avanco', x, y);
      saida.push({ t: 'deslocado', tick: estado.tick, id: ator.id, deX: x, deY: y, paraX: ator.x, paraY: ator.y, origemId: ator.id, causa: 'avanco' });
    }
  }
  if (op?.postura) {
    tecnoDe(ator).posturaAteTick = daqui(estado, op.postura.ms);
    const dentro = op.postura.raio > 0 ? emVolta(estado, ctx, ator, op.postura.raio, ator, 'aliados') : [ator];
    for (const e of dentro) aplicarEfeito(estado, ctx, e, construirEfeito('imune_dano', { duracaoMs: op.postura.ms }), origemDe(ator, hab.id), null, saida);
  }
  if (op?.muralha) erguer(estado, ctx, ator, dono, mira, op.muralha.largura, op.muralha.ms + (est?.estilo.muralhaMs ?? 0) * (est?.peso ?? 0));
  if (op?.engole) {
    const n = tirarDestrocos(estado, ator, op.engole.raio, op.engole.max);
    if (n > 0) {
      somarCargaTecno(ator, 'sucata', n, op.engole.max);
      if (m) curarMaquina(ator, (m.vidaMax * op.engole.reparoPct * n) / 100);
      avisar(estado, saida, 'triturou', ator, dono.id, { n });
    }
  }
  if (op?.purifica || est?.estilo.purifica) limparAliados(estado, ctx, ator, hab, op?.purifica?.raio, est, daFase);
  if (op?.empurra) for (const e of emVolta(estado, ctx, ator, op.empurra.raio, ator, 'hostis')) aplicarEfeito(estado, ctx, e, construirEfeito('empurrao', { valor: op.empurra.celulas }), origemDe(ator, hab.id), null, saida);
  if (op?.serie) agendarSerie(estado, ctx, ator, op.serie, mira, alvo);
  if (op?.solda) soldar(estado, ctx, ator, dono, op.solda, saida);
  if (m && !daFase) daObraAoLancar(estado, ctx, ator, m, hab, mira, saida);
}

function limparAliados(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade, raioDaPeca: number | undefined, est: ReturnType<typeof doEstilo>, daFase: boolean): void {
  const deCura = hab.formulaCura !== null;
  const raio = raioDaPeca ?? (deCura ? est?.estilo.purifica : undefined);
  if (!raio) return;
  let resta = raioDaPeca || !daFase ? 99 : 1;
  for (const e of emVolta(estado, ctx, ator, raio, ator, 'aliados')) if (resta > 0 && limparUm(estado, e)) resta--;
}

/** O Canhão de Solda também cura o aliado mais ferido e conserta o que estiver perto. */
function soldar(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, dono: Entidade, s: NonNullable<Operacoes['solda']>, saida: EventoSimulacao[]): void {
  const feridos = emVolta(estado, ctx, ator, 7, ator, 'aliados').filter((e) => !e.invocacao?.tecno && e.hp * 100 < e.hpMax * s.abaixoPct).sort((a, b) => a.hp / a.hpMax - b.hp / b.hpMax || (a.id < b.id ? -1 : 1));
  if (feridos[0]) agendarFase(estado, ator, chaveDoAtor(ctx, ator, s.golpe, estado.tick), feridos[0], 120);
  consertarPerto(estado, ctx, dono, ator, 7, s.consertaPct, saida);
}

/** O que o estilo dá a mais aos dois golpes da máquina. */
function daObraAoLancar(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, m: EstadoMaquina, hab: Habilidade, mira: Celula, saida: EventoSimulacao[]): void {
  const obra = obraDe(ctx, m);
  const qual = obra ? obra.golpes.indexOf(hab.id) : -1;
  if (!obra || qual < 0) return;
  const r = regrasDe(ctx).maquina;
  const est = doEstilo(ctx, m);
  if (est && qual === 1 && est.estilo.escudoB) for (const e of emVolta(estado, ctx, ator, 4, ator, 'aliados')) aplicarEfeito(estado, ctx, e, construirEfeito('escudo', { valor: Math.round(est.estilo.escudoB * (1 + m.nivel / 10) * est.peso), duracaoMs: 5000 }), origemDe(ator, hab.id), null, saida);
  if (est && qual === 0 && est.estilo.curaA) for (const e of emVolta(estado, ctx, ator, 5, ator, 'aliados')) aplicarEfeito(estado, ctx, e, construirEfeito('cura_periodica', { valor: Math.max(1, Math.round(est.estilo.curaA * (1 + m.nivel / 10) * est.peso)), duracaoMs: 5000 }), origemDe(ator, hab.id), null, saida);
  if (est && qual === 1 && est.estilo.repeteB) agendarFase(estado, ator, chaveDoAtor(ctx, ator, hab.id, estado.tick), mira, 450);
  // O Mecânico: os golpes da máquina também amparam o grupo.
  const mecanico = pesoDoEstilo(m, 'mecanico');
  if (mecanico <= 0) return;
  for (const e of emVolta(estado, ctx, ator, r.estilos.curaGrupoRaio, ator, 'aliados')) {
    if (!e.invocacao?.tecno && e.hp < e.hpMax) aplicarEfeito(estado, ctx, e, construirEfeito('cura', { valor: Math.max(1, Math.round((e.hpMax * r.estilos.curaGrupo * mecanico) / 100)) }), origemDe(ator, hab.id), null, saida);
  }
}

/** Atrasa o próximo ataque de alguém (o ruído e a estática). */
export function atrasarAtaque(estado: EstadoJogo, e: Entidade, ms: number): void {
  const t = ticksDe(ms);
  if (e.ia) e.ia.proximoAtaqueTick = Math.max(e.ia.proximoAtaqueTick, estado.tick) + t;
  const chave = `${e.id}_${e.ataqueBasico}`;
  const pronta = estado.recargas[chave];
  if (pronta !== undefined && pronta > estado.tick) estado.recargas[chave] = pronta + t;
}

/** Antes do golpe: a marca da Lente, a execução nos rolos e a cura em dobro de quem está por um fio. */
export function forcaNoAlvo(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade | undefined, alvo: Entidade, hab: Habilidade, fonte: FonteDeDano): FonteDeDano {
  if (!ator || !ehGolpeTecno(ctx, hab.id)) return fonte;
  const op = operacoesDe(ctx, hab.id);
  let { multDano, multCura } = fonte;
  const donoId = artificeDe(estado, ator)?.id ?? ator.id;
  const marca = alvo.efeitos.find((f) => f.tipo === 'marca_cacador' && f.habilidadeId === 'construto_lente' && f.origemId === donoId && f.ateTick > estado.tick);
  if (marca && marca.origemId !== ator.id) multDano *= 1 + marca.pct / 100;
  if (op?.dobraAbaixoPct && alvo.hp * 100 < alvo.hpMax * op.dobraAbaixoPct) multCura *= 2;
  const est = doEstilo(ctx, ator.tecno?.maquina);
  if (est?.estilo.executaPct && obraDe(ctx, ator.tecno?.maquina)?.basico.includes(hab.id) && !alvo.bolsa && alvo.arquetipo !== 'boss' && alvo.hp * 100 < alvo.hpMax * est.estilo.executaPct * est.peso) multDano *= 20;
  return multDano === fonte.multDano && multCura === fonte.multCura ? fonte : { ...fonte, multDano, multCura };
}

/** O golpe acertou: as marcas, a interrupção, as cargas, o conserto e o que o estilo deixa em quem cai. */
export function aoAcertarTecnomagia(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, alvo: Entidade, hab: Habilidade, impacto: { indice: number; dano: number; basico: boolean }, saida: EventoSimulacao[]): void {
  const tecno = ehGolpeTecno(ctx, hab.id);
  const daPeca = !!pecaDaSkill(ctx, hab.id);
  if (!tecno && !daPeca && !(impacto.basico && (ator.tecno || ehArtifice(ator)))) return;
  const dono = artificeDe(estado, ator) ?? ator;
  const op = operacoesDe(ctx, hab.id);
  const m = ator.tecno?.maquina;
  const est = doEstilo(ctx, m);
  const hostil = impacto.dano > 0 && podeFerir(ator, alvo, ctx.modo);
  if (hostil && (tecno || daPeca)) {
    for (const ef of efeitosDeSintonia(ctx, dono, 'construtoAplica', estado.tick)) if (ef.efeito) aplicarEfeito(estado, ctx, alvo, ef.efeito, origemDe(dono, hab.id), null, saida);
    if (daPeca) {
      const ms = somaDeSintonia(ctx, dono, 'desmonteSilencia', 'ms', estado.tick);
      if (ms > 0) aplicarEfeito(estado, ctx, alvo, construirEfeito('silenciar', { duracaoMs: ms }), origemDe(dono, hab.id), null, saida);
    }
  }
  if (hostil && op) {
    if (op.atrasaMs) atrasarAtaque(estado, alvo, op.atrasaMs);
    if (op.noPrimeiro && impacto.indice === 0) for (const ef of op.noPrimeiro) aplicarEfeito(estado, ctx, alvo, ef, origemDe(dono, hab.id), null, saida);
    if (op.da?.carga === 'vapor') somarCargaTecno(ator, 'vapor', 1, op.da.max);
    if (op.curaAoAcertar && impacto.indice === 0) {
      for (const e of emVolta(estado, ctx, ator, op.curaAoAcertar.raio, ator, 'aliados')) {
        if (!e.invocacao?.tecno && e.hp < e.hpMax) aplicarEfeito(estado, ctx, e, construirEfeito('cura', { valor: Math.max(1, Math.round(op.curaAoAcertar.valor * (1 + dono.nivel / 12))) }), origemDe(ator, hab.id), null, saida);
      }
    }
    if (op.cresce) {
      const t = tecnoDe(ator);
      t.foco = t.foco?.alvoId === alvo.id ? { alvoId: alvo.id, n: Math.min(op.cresce.max, t.foco.n + 1) } : { alvoId: alvo.id, n: 1 };
    }
  }
  if (hostil && est?.estilo.destrocosAoMatar && !vivo(alvo) && m) soltarSucata(estado, ctx, { x: alvo.px, y: alvo.py }, { runa: m.runa }, Math.max(1, Math.round(est.estilo.destrocosAoMatar * est.peso)));
  if (hostil && est?.estilo.aoSair && op?.zona) for (const ef of est.estilo.aoSair) aplicarEfeito(estado, ctx, alvo, ef, origemDe(dono, hab.id), null, saida);
  const basico = impacto.basico || !!obraDe(ctx, m)?.basico.includes(hab.id);
  if (!basico || impacto.indice > 0 || !hostil) return;
  if (m) {
    curarMaquina(ator, (m.vidaMax * regrasDe(ctx).maquina.consertoPct) / 100);
    return;
  }
  const passiva = passivaDe(ctx, ator);
  if (passiva?.marcaPct) aplicarEfeito(estado, ctx, alvo, construirEfeito('marca_cacador', { pct: passiva.marcaPct, duracaoMs: 4000 }), origemDe(dono, 'construto_lente'), null, saida, false);
  if (passiva?.interrompeACada) {
    const t = tecnoDe(ator);
    t.contador = (t.contador ?? 0) + 1;
    if (t.contador >= passiva.interrompeACada) {
      t.contador = 0;
      aplicarEfeito(estado, ctx, alvo, construirEfeito('silenciar', { duracaoMs: 500 }), origemDe(dono, 'construto_bobina'), null, saida);
    }
  }
  if (ehArtifice(ator)) consertoDoBasico(estado, ctx, ator, saida, passivaSemArma(ctx, ator, 'conserto'));
}

/** O alvo que o golpe solto (o pulso, a serra, a torre) procura: o inimigo mais perto no alcance. */
export function alvosPerto(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, raio: number): Entidade[] {
  return vizinhosDe(estado, e.x, e.y, raio).filter((o) => vivo(o) && podeFerir(e, o, ctx.modo) && !ocultoNaSaida(estado, o) && o.invisivelAteTick <= estado.tick && chebyshev(celulaOcupada(e), celulaOcupada(o)) <= raio)
    .sort((a, b) => Math.hypot(a.px - e.px, a.py - e.py) - Math.hypot(b.px - e.px, b.py - e.py) || (a.id < b.id ? -1 : 1));
}

/** O básico com peça que não fere (o Abrigo, o Estabilizador, a Lente Vital): sai junto do Pulso do Núcleo. */
export function golpesDeApoio(ctx: Ctx, e: Entidade): readonly string[] {
  return e.tecno?.maquina ? [] : (montagemDe(ctx, e)?.golpes ?? []).filter((id) => !fere(ctx, id));
}

export const estaEncaixado = (ctx: Ctx, e: Entidade): boolean => !!encaixeDe(ctx, e.tecno?.pecas);
export const donoDoCorpo = (estado: EstadoJogo, id: EntidadeId | undefined): Entidade | undefined => (id ? buscarEntidade(estado, id) : undefined);
