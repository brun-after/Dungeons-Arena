// Marco 63 (23/12/2026, D-236): o que a tecnomagia segura. A peça vestida fica com parte do dano de quem a veste; quem
// está na máquina leva 10%, e o resto sai da vida dela. A barreira e as placas param o tiro que chega pelo lado delas;
// os domos param os tiros no ar, que caem como destroços; o ruído os deixa lentos; a Lente plantada divide os aliados.
// O que passou do limite cai no processamento do tique (combat/artifice/tick.ts). Puro.

import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, novoId, type EstadoJogo, type Projetil } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import { podeFerir } from '../../modos/relacao';
import { marcoDe } from '../../progression/dominio';
import { soltarDestrocos } from '../destrocos-soltos';
import { retirarVida } from '../reserva-necromante';
import { agendarFase } from '../fases';
import { chaveDoAtor } from '../perfil';
import type { Bloqueio } from './dados';
import { avisar } from './construtos';
import { artificeDe, daqui, ehPlantado, gastarIntegridade, integridadeDe, montagemDe, passivaDe, regrasDe, somarCargaTecno, tecnoDe } from './estado';
import { doEstilo, zonasDe } from './golpes';

/** Quanto do dano do tiro bloqueado a peça ou a máquina sente. */
const PCT_DO_BLOQUEIO = 40;

const RUMOS: Record<NonNullable<Entidade['olhando']>, number> = { E: 0, SE: Math.PI / 4, S: Math.PI / 2, SO: (3 * Math.PI) / 4, O: Math.PI, NO: (-3 * Math.PI) / 4, N: -Math.PI / 2, NE: -Math.PI / 4 };
const rumoDe = (e: Entidade): number => (ehPlantado(e) ? (e.tecno?.rumo ?? 0) : RUMOS[e.olhando ?? 'S']);

/** O tiro chega pelo lado que a barreira cobre? */
function cobre(estado: EstadoJogo, e: Entidade, b: Bloqueio, p: Pick<Projetil, 'dirX' | 'dirY'>): boolean {
  if (b === 'volta') return true;
  if (b === 'um_por_segundo') return (e.tecno?.barrouTick ?? -Infinity) + ticksDe(1000) <= estado.tick;
  // O ângulo entre para onde ele olha e de onde o tiro vem.
  const vem = Math.atan2(-p.dirY, -p.dirX);
  const d = Math.abs(Math.atan2(Math.sin(vem - rumoDe(e)), Math.cos(vem - rumoDe(e))));
  return b === 'frente' ? d <= Math.PI / 3 : d > Math.PI / 3;
}

/** Quem está encostado por fora na Fortaleza (o estilo dela) também fica coberto. */
function cobertura(estado: EstadoJogo, ctx: ContextoSimulacao, alvo: Entidade): Entidade | undefined {
  return estado.entidades.find((e) => {
    const est = e !== alvo && e.tecno?.maquina ? doEstilo(ctx, e.tecno.maquina) : undefined;
    return !!est?.estilo.cobre && Math.hypot(e.px - alvo.px, e.py - alvo.py) <= 1.6 && !podeFerir(e, alvo, ctx.modo);
  });
}

/** O tiro que a barreira parou devolve, carrega ou só gasta a peça. */
function aoBloquear(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, dano: number, atacante: Entidade | undefined, saida: EventoSimulacao[]): void {
  const t = tecnoDe(e);
  t.barrouTick = estado.tick;
  gastar(estado, ctx, e, (dano * PCT_DO_BLOQUEIO) / 100);
  const passiva = passivaDe(ctx, e);
  if (passiva?.carrega) somarCargaTecno(e, passiva.carrega.carga, 1, passiva.carrega.max);
  if (passiva?.devolve && atacante && vivo(atacante)) agendarFase(estado, e, chaveDoAtor(ctx, e, passiva.devolve.golpe, estado.tick), atacante, 60);
  avisar(estado, saida, 'bloqueou', e, artificeDe(estado, e)?.id ?? e.id);
}

/** Tira da máquina, das peças vestidas ou do corpo plantado. */
function gastar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, valor: number): void {
  const t = e.tecno;
  const v = Math.max(0, Math.round(valor));
  if (!t || v <= 0) return;
  if (e.invocacao?.tecno) {
    retirarVida(e, v);
    if (t.maquina) t.maquina.vida = e.hp;
  } else if (t.maquina) t.maquina.vida = Math.max(0, t.maquina.vida - v);
  else if (t.pecas) gastarIntegridade(t.pecas, v);
}

/**
 * O golpe vai tirar `dano` da vida de `alvo`: quanto sobra para ele, depois da peça e da máquina. `bloqueado`: o tiro
 * parou na barreira (sem os efeitos do acerto).
 */
export function desviarDano(estado: EstadoJogo, ctx: ContextoSimulacao, alvo: Entidade, dano: number, projetil: Pick<Projetil, 'dirX' | 'dirY'> | undefined, atacante: Entidade | undefined, saida: EventoSimulacao[]): { dano: number; bloqueado: boolean } {
  if (dano <= 0) return { dano, bloqueado: false };
  const hostil = !atacante || podeFerir(atacante, alvo, ctx.modo);
  if (projetil && hostil && estado.entidades.some((e) => e.tecno?.maquina)) {
    const fora = !alvo.tecno?.maquina && cobertura(estado, ctx, alvo);
    if (fora) {
      aoBloquear(estado, ctx, fora, dano, atacante, saida);
      return { dano: 0, bloqueado: true };
    }
  }
  const t = alvo.tecno;
  if (!t) return { dano, bloqueado: false };
  const bloqueia = passivaDe(ctx, alvo)?.bloqueia;
  if (projetil && hostil && bloqueia && cobre(estado, alvo, bloqueia, projetil)) {
    aoBloquear(estado, ctx, alvo, dano, atacante, saida);
    return { dano: 0, bloqueado: true };
  }
  if (alvo.invocacao?.tecno) return { dano, bloqueado: false };
  const r = regrasDe(ctx);
  if (t.maquina) {
    const piloto = Math.max(1, Math.round((dano * r.maquina.pilotoRecebePct) / 100));
    gastar(estado, ctx, alvo, dano - piloto);
    const est = doEstilo(ctx, t.maquina);
    if (est?.estilo.devolvePct && atacante && atacante !== alvo && hostil) retirarVida(atacante, Math.min(atacante.hp - 1, Math.round((dano * est.estilo.devolvePct * est.peso) / 100)));
    return { dano: piloto, bloqueado: false };
  }
  const dono = t.pecas && artificeDe(estado, alvo);
  return { dano: repartirDano(ctx, alvo, dano, dono ? marcoDe(ctx, dono, 'vestidoAbsorvePct') : 0), bloqueado: false };
}

/** O dano que não vem de um golpe (o tique e o dano direto) também se divide com a máquina ou com a peça vestida. */
export function repartirDano(ctx: ContextoSimulacao, e: Entidade, dano: number, extraPct = 0): number {
  const t = e.tecno;
  if (!t || dano <= 0 || e.invocacao?.tecno) return dano;
  const r = regrasDe(ctx);
  if (t.maquina) {
    const piloto = Math.max(1, Math.round((dano * r.maquina.pilotoRecebePct) / 100));
    t.maquina.vida = Math.max(0, t.maquina.vida - (dano - piloto));
    return piloto;
  }
  if (!t.pecas || integridadeDe(t.pecas) <= 0) return dano;
  const daPeca = Math.min(integridadeDe(t.pecas), Math.round((dano * Math.min(60, r.absorveVestidaPct + extraPct)) / 100));
  gastarIntegridade(t.pecas, daPeca);
  return dano - daPeca;
}

interface Campo { x: number; y: number; raio: number; dono: Entidade; corpo?: Entidade }
export interface CamposDeTiro {
  domos: (Campo & { zona: boolean; destrocos: number })[];
  ruidos: (Campo & { pct: number })[];
  lentes: (Campo & { partes: number; pct: number })[];
}

/** O que há no ar contra (ou a favor de) os tiros neste tique; null sem tecnomagia nenhuma perto deles. */
export function camposDeTiro(estado: EstadoJogo, ctx: ContextoSimulacao): CamposDeTiro | null {
  if (estado.projeteis.length === 0) return null;
  const c: CamposDeTiro = { domos: [], ruidos: [], lentes: [] };
  for (const e of estado.entidades) {
    if (!e.tecno) continue;
    for (const z of zonasDe(estado, e)) {
      if (z.tipo === 'domo') {
        const obra = z.obra ? ctx.conteudo.artifice.obras.get(z.obra) : undefined;
        c.domos.push({ x: z.x, y: z.y, raio: z.raio, dono: e, zona: true, destrocos: obra?.estilo.destrocosNoDomo ?? 0 });
      } else if (z.tipo === 'ruido') c.ruidos.push({ x: z.x, y: z.y, raio: z.raio, dono: e, pct: 50 });
    }
    if (!e.tecno.pecas || !vivo(e)) continue;
    const p = montagemDe(ctx, e)?.passiva;
    const dono = artificeDe(estado, e) ?? e;
    if (p?.domo) {
      const d = (e.tecno.domo ??= { restam: p.domo.max, renovaTick: 0 });
      if (d.restam <= 0 && estado.tick >= d.renovaTick) d.restam = p.domo.max;
      if (d.restam > 0) c.domos.push({ x: e.px, y: e.py, raio: p.domo.raio, dono, corpo: e, zona: false, destrocos: 1 });
    }
    if (p?.ruido && ehPlantado(e)) c.ruidos.push({ x: e.px, y: e.py, raio: p.ruido.raio, dono, corpo: e, pct: p.ruido.tiroPct });
    if (p?.divide && ehPlantado(e)) c.lentes.push({ x: e.px, y: e.py, raio: p.divide.raio, dono, corpo: e, partes: p.divide.partes, pct: p.divide.pct });
  }
  return c.domos.length + c.ruidos.length + c.lentes.length > 0 ? c : null;
}

const dentro = (p: Projetil, c: Campo) => Math.hypot(p.x - c.x, p.y - c.y) <= c.raio + 0.5;
const contra = (estado: EstadoJogo, ctx: ContextoSimulacao, p: Projetil, dono: Entidade): boolean => {
  const quem = buscarEntidade(estado, p.donoId);
  return quem ? podeFerir(quem, dono, ctx.modo) : p.equipeDono !== dono.equipe;
};

/** O ruído segura o tiro inimigo: quanto da velocidade sobra. */
export function freioDoTiro(estado: EstadoJogo, ctx: ContextoSimulacao, c: CamposDeTiro, p: Projetil): number {
  const r = c.ruidos.find((q) => dentro(p, q) && contra(estado, ctx, p, q.dono));
  return r ? 1 - r.pct / 100 : 1;
}

/** O tiro entrou num domo (cai no chão) ou passou por uma Lente (sai em três). Devolve se ele parou. */
export function atravessarCampos(estado: EstadoJogo, ctx: ContextoSimulacao, c: CamposDeTiro, p: Projetil, saida: EventoSimulacao[]): boolean {
  const domo = c.domos.find((q) => dentro(p, q) && contra(estado, ctx, p, q.dono));
  if (domo) {
    const d = domo.corpo?.tecno?.domo;
    if (d) {
      if (d.restam <= 0) return false;
      d.restam--;
      if (d.restam === 0) d.renovaTick = daqui(estado, montagemDe(ctx, domo.corpo as Entidade)?.passiva.domo?.renovaMs ?? 9000);
    }
    if (domo.destrocos > 0) {
      const x = Math.round(p.x), y = Math.round(p.y);
      soltarDestrocos(estado, { x, y }, { x: p.x, y: p.y, quantidade: 1, forma: 'engrenagem', abertoTick: Math.max(1, estado.tick), expiraEm: daqui(estado, regrasDe(ctx).destrocos.duracaoMs) });
      if (domo.zona) domo.destrocos--;
    }
    saida.push({ t: 'tecnomagia', tick: estado.tick, id: domo.corpo?.id ?? domo.dono.id, donoId: domo.dono.id, fase: 'segurou', x: p.x, y: p.y });
    return true;
  }
  if (p.dividido) return false;
  const lente = c.lentes.find((q) => dentro(p, q) && p.donoId !== q.corpo?.id && !contra(estado, ctx, p, q.dono));
  if (!lente || p.rota) return false;
  p.dividido = true;
  p.multDano *= lente.pct / 100;
  for (let i = 1; i < lente.partes; i++) {
    const a = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.24;
    const cos = Math.cos(a), sen = Math.sin(a);
    const irmao: Projetil = { ...p, id: novoId(estado), dirX: p.dirX * cos - p.dirY * sen, dirY: p.dirX * sen + p.dirY * cos, atingidos: [...p.atingidos], ...(p.var && { var: { ...p.var } }) };
    estado.projeteis.push(irmao);
    saida.push({ t: 'projetilLancado', tick: estado.tick, projetilId: irmao.id, acaoId: irmao.acaoId, donoId: irmao.donoId, habilidadeId: irmao.habilidadeId, chave: irmao.chave });
  }
  return false;
}
