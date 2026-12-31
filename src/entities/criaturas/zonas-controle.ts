import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, novoId, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { criarRng, hashTexto, inteiro } from '../../core/rng';
import { ticksDe } from '../../core/tempo';
import { perigoEm } from '../../modos/regras-por-zona';
import { celulaDeParada, pararMovimento } from '../../world/movimento';
import { passavel } from '../../world/fase';
import { aplicarEfeito, anotarDeslocamento, imuneADano } from '../../combat/efeitos';
import { arremessar, livreParaDeslocamento, reposicionar } from '../../combat/efeitos-instantaneos';
import { vinculoDaZona } from '../../progression/vinculo';
import type { Elemento } from '../../combat/elementos';
import { ZONA } from '../../combat/influencia-zona';
import { construirEfeito } from '../../combat/registro-efeitos';
import { erguerRelevo } from '../../combat/relevo-temporario';
import { emPasso, vivo, type Entidade } from '../entidade';
import { sobControle } from './postura';
import { corpoDeInimigo } from './placas-vida';
import { ANTECIPACAO, CICLO, dentro, desenhoZona, fantasma, forcaZona, naFaixa, ritmoZona, TERRA, trilha, VENTO, VOO, vigiaZona, type ZonaControle } from './zona-formas';

const SEGUNDO = ticksDe(1000);
const PAREDE = 'zona_litia';
const passos = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
const dist = (a: Entidade, x: number, y: number) => (a.px - x) ** 2 + (a.py - y) ** 2;
const elementos: Record<string, Elemento> = { ignarea: 'fogo', hiemalia: 'gelo', putrevia: 'veneno', umbralia: 'trevas',
  fulguria: 'raio', halonia: 'sagrado', oniria: 'psiquico', litia: 'terra', zefiria: 'vento' };

function rumo(e: Entidade) {
  const p = e.waypoints[0] ?? e.caminho[0];
  return p ? { x: p.x - e.px, y: p.y - e.py } : { x: e.rumoX, y: e.rumoY };
}

/** Passo de Fenda. Procura um corredor livre para escapar da aproximação, sem cruzar paredes. */
function passoDeFenda(s: EstadoJogo, ctx: ContextoSimulacao, z: ZonaControle, e: Entidade, alvo: Entidade, saida: EventoSimulacao[]) {
  if (s.tick < (z.saltoAte ?? 0) || e.acao || sobControle(e, s.tick) || e.efeitos.some(f =>
      f.ateTick > s.tick && ['silenciar', 'enraizado', 'sem_movimento'].includes(f.tipo))) return false;
  const d = dist(alvo, e.px, e.py);
  if (d > 25) return false;
  const r = rumo(alvo);
  if (d > 4 && r.x * (e.px - alvo.px) + r.y * (e.py - alvo.py) <= 0) return false;
  let melhor = d + 2, x = e.x, y = e.y;
  for (let i = 0; i < 8; i++) {
    const dx = Math.round(Math.cos(i * Math.PI / 4)), dy = Math.round(Math.sin(i * Math.PI / 4));
    for (let k = 1; k <= 4; k++) {
      const a = e.x + dx * k, b = e.y + dy * k;
      if (!dentro(z, a, b) || !livreParaDeslocamento(s, ctx, e, a, b)) break;
      const nota = dist(alvo, a, b);
      if (nota > melhor) { x = a; y = b; melhor = nota; }
    }
  }
  if (x === e.x && y === e.y) return false;
  const ox = e.x, oy = e.y;
  reposicionar(e, x, y);
  z.saltoAte = s.tick + ticksDe(5500 - 15 * Math.min(z.nivel, 100));
  anotarDeslocamento(saida, s.tick, e, ox, oy, { id: e.id, x: ox, y: oy }, 'recuo', ctx);
  return true;
}

/** O conjurador comum corre pela borda em vez de seguir o alvo para fora do círculo. */
function fugir(s: EstadoJogo, ctx: ContextoSimulacao, z: ZonaControle, e: Entidade, alvo: Entidade) {
  if (emPasso(e)) return;
  let melhor = -Infinity, destino = null;
  for (const [dx, dy] of passos) {
    const x = e.x + dx, y = e.y + dy;
    const r = Math.hypot(x - z.x, y - z.y);
    if (r > z.raio - 0.25 && r >= Math.hypot(e.x - z.x, e.y - z.y)) continue;
    if (!celulaDeParada(e, x, y, s, ctx)) continue;
    const lateral = ((x - z.x) * dy - (y - z.y) * dx) * (z.semente % 2 ? 1 : -1);
    const nota = Math.sqrt(dist(alvo, x, y)) + lateral * 0.12 - Math.max(0, r - z.raio + 2);
    if (nota > melhor) { melhor = nota; destino = { x, y }; }
  }
  if (destino) {
    e.direcao = 'parado';
    e.caminho = [destino];
  }
}

/** O chefe mantém os demais ataques. A ameaça tem um aviso próprio e pode ser interrompida. */
export function conduzirZona(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, alvo: Entidade, escondido: boolean, saida: EventoSimulacao[]): boolean {
  const chefe = e.arquetipo === 'boss';
  if (!vigiaZona(e) || !corpoDeInimigo(e)) return false;
  const t = s.tick, atual = s.zonasControle?.find(z => z.dono === e.id && z.fim > t);
  if (atual) {
    if (t < atual.inicio) { pararMovimento(e); return true; }
    if (!chefe && !passoDeFenda(s, ctx, atual, e, alvo, saida)) fugir(s, ctx, atual, e, alvo);
    return !chefe;
  }
  if (!e.ia || escondido || e.acao || (e.criatura?.proximaZona ?? 0) > t || t - e.ia.modoDesdeTick < ticksDe(400)
      || dist(alvo, e.px, e.py) > 100 || sobControle(e, t) || e.efeitos.some(f => f.tipo === 'silenciar' && f.ateTick > t)) return false;
  const dimensao = ctx.conteudo.presets.get(e.preset)?.dimensao;
  if (!dimensao) return false;
  const c = e.criatura ??= {};
  // Evita que uma horda sobreponha a mesma ameaça dezenas de vezes no mesmo espaço.
  if (s.zonasControle?.some(z => z.dimensao === dimensao && z.fim > t && dist(e, z.x, z.y) < (z.raio * 1.5) ** 2)) {
    c.proximaZona = t + SEGUNDO;
    return false;
  }
  const r = ritmoZona(e.nivel, chefe);
  const inicio = t + ANTECIPACAO;
  const fim = inicio + ticksDe(r.duracao);
  c.proximaZona = Math.max(inicio + ticksDe(r.recarga), fim + SEGUNDO);
  const semente = hashTexto([e.id, t, s.rng.a, e.x, e.y].join('/'));
  (s.zonasControle ??= []).push({ dono: e.id, dimensao, x: e.x, y: e.y, raio: r.raio, semente, inicio, fim,
    nivel: e.nivel, hostil: perigoEm(ctx.modo, e.x, e.y) === 'perigoso' });
  pararMovimento(e);
  return true;
}

function protegido(z: ZonaControle, ctx: ContextoSimulacao, e: Entidade, tick: number): boolean {
  if (e.id === z.dono) return true;
  if (e.equipe === 'inimigos' && !e.bolsa) return ctx.conteudo.presets.get(e.preset)?.dimensao === z.dimensao;
  const elemento = elementos[z.dimensao];
  return !!elemento && (e.afinidade?.elemento === elemento || vinculoDaZona(ctx, e, elemento, tick) >= 0.6);
}

export function alvoDaZona(z: ZonaControle, ctx: ContextoSimulacao, e: Entidade, tick: number): boolean {
  return (z.hostil || e.equipe !== 'inimigos' || e.arquetipo === 'jogador') && !protegido(z, ctx, e, tick);
}

function vooForcado(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, dono: Entidade, a: number, n: number, saida: EventoSimulacao[]) {
  const x = e.x, y = e.y;
  arremessar(s, ctx, e, { x: x - Math.round(Math.cos(a)), y: y - Math.round(Math.sin(a)) }, n);
  if (e.x !== x || e.y !== y) anotarDeslocamento(saida, s.tick, e, x, y, dono, 'arremesso');
}

function terra(s: EstadoJogo, ctx: ContextoSimulacao, z: ZonaControle, dono: Entidade, t: number, saida: EventoSimulacao[]) {
  if (t % TERRA !== SEGUNDO) return;
  const rodada = Math.floor(t / TERRA);
  const rng = criarRng(z.semente ^ rodada);
  const pontos = desenhoZona(z, rodada).paredes.filter(p => passavel(ctx.fase, p.x, p.y)
    && !ctx.fase.spawns.some(q => q.x === p.x && q.y === p.y)
    && !ctx.fase.portasInternas.some(q => (q.a.x === p.x && q.a.y === p.y) || (q.b.x === p.x && q.b.y === p.y))
    && !s.objetos.some(o => o.x === p.x && o.y === p.y && o.tipo !== 'quebravel' && o.tipo !== 'coleta'));
  for (const e of s.entidades) {
    if (!vivo(e) || !alvoDaZona(z, ctx, e, s.tick) || !pontos.some(p => p.x === e.x && p.y === e.y)) continue;
    aplicarEfeito(s, ctx, e, construirEfeito('dano_direto', { valor: Math.max(1, Math.round(e.hpMax * 0.03 * forcaZona(z))) }), dono, null, saida);
    vooForcado(s, ctx, e, dono, inteiro(rng, 0, 7) * Math.PI / 4, 5, saida);
  }
  const acao = novoId(s);
  erguerRelevo(s, ctx, dono, PAREDE, acao, pontos, true);
  for (const c of s.camposTaticos ?? []) if (c.acaoId === acao && c.habilidadeId === PAREDE) {
    c.ateTick = Math.min(z.fim, s.tick + TERRA - SEGUNDO);
  }
}

function influencia(z: ZonaControle, e: Entidade, hostil: boolean): number {
  if (!hostil) {
    if (z.dimensao === 'fulguria') return ZONA.raio;
    if (z.dimensao === 'ignarea') return ZONA.absorve;
    if (z.dimensao === 'umbralia') return ZONA.resiste;
  } else {
    if (z.dimensao === 'hiemalia') return ZONA.gelo;
    if (z.dimensao === 'umbralia') return ZONA.maldita;
    if (z.dimensao === 'putrevia') return ZONA.veneno;
    if (z.dimensao === 'oniria') {
      const v = trilha(z, e.px, e.py);
      return v === 0 ? 0 : v > 0 ? ZONA.rapida : ZONA.lenta;
    }
  }
  return 0;
}

function pulsar(s: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, z: ZonaControle, e: Entidade, t: number, hostil: boolean, beneficia: boolean, saida: EventoSimulacao[]) {
  const pulso = t > 0 && t % SEGUNDO === 0;
  const origem = { id: dono.id, x: z.x, y: z.y, habilidadeId: 'zona_' + z.dimensao };
  const aplicar = (tipo: 'dano_direto' | 'cura', pct: number) => {
    const valor = Math.max(1, Math.round(e.hpMax * pct * forcaZona(z) / 100));
    aplicarEfeito(s, ctx, e, construirEfeito(tipo, { valor, duracaoMs: 0 }), origem, null, saida);
  };
  if (!hostil) {
    if (pulso && e.hp < e.hpMax && (beneficia || z.dimensao === 'halonia')) aplicar('cura', (beneficia ? 0.6 : 0) + (z.dimensao === 'halonia' ? 2 : 0));
    return;
  }
  switch (z.dimensao) {
    case 'hiemalia': {
      const gelo = z.gelo ??= {};
      const p = gelo[e.id];
      if (!p || (e.px - p.x) ** 2 + (e.py - p.y) ** 2 > 0.04) {
        gelo[e.id] = { x: e.px, y: e.py, desde: s.tick };
      } else if (s.tick - p.desde >= SEGUNDO) {
        aplicar('dano_direto', 4);
        p.desde = s.tick;
        p.atingiu = true;
      }
      break;
    }
    case 'putrevia': if (pulso) aplicar('dano_direto', 2); break;
    case 'oniria': if (pulso && trilha(z, e.px, e.py) < 0) aplicar('dano_direto', 1.8); break;
    case 'fulguria': if (t > 0 && t % CICLO === 0 && Math.abs(Math.hypot(e.px - z.x, e.py - z.y) - 5) <= 1.5) aplicar('dano_direto', 4); break;
    case 'ignarea': {
      if (pulso) aplicar('dano_direto', 1.5);
      for (const j of desenhoZona(z).jatos) {
        const fase = t - j.atraso;
        if (fase < 0) continue;
        const pos = fase % CICLO;
        if ((pos === 0 && dist(e, j.a.x, j.a.y) <= 1.21) || (pos === VOO && dist(e, j.b.x, j.b.y) <= 1.96)) {
          aplicar('dano_direto', 4);
          break;
        }
      }
      break;
    }
    case 'umbralia':
      if (t % ticksDe(250) === 0 && !imuneADano(e, s.tick)) for (let i = 0; i < 3; i++) {
        const f = fantasma(z, t, i);
        if (dist(e, f.x, f.y) > 2.25) continue;
        const mana = Math.min(e.mana, Math.max(1, Math.ceil(e.manaMax * 0.04 * forcaZona(z))));
        aplicar('dano_direto', 1);
        e.mana -= mana;
        saida.push({ t: 'efeitoResultado', tick: s.tick, alvoId: e.id, origemId: dono.id, tipo: 'recuperar_recurso', dano: 0, cura: 0, mana: -mana });
        break;
      }
      break;
    case 'zefiria':
      for (const v of desenhoZona(z, Math.floor(t / VENTO)).ventos) {
        const idade = t % VENTO - v.atraso;
        if (idade < 0 || idade > ticksDe(2100) || !naFaixa(v.a, v.b, e.px, e.py)) continue;
        const r = rumo(e), sentido = (r.x * v.dx + r.y * v.dy) / (Math.hypot(r.x, r.y) || 1);
        if (sentido < -0.25 && idade > 0 && idade % ticksDe(500) === 0) aplicar('dano_direto', 0.4 + idade / ticksDe(2100));
        if (idade === ticksDe(2100)) {
          vooForcado(s, ctx, e, dono, Math.atan2(v.dy, v.dx), 4, saida);
          break;
        }
      }
      break;
  }
}

function aplicarZonas(s: EstadoJogo, ctx: ContextoSimulacao, saida?: EventoSimulacao[]) {
  for (const e of s.entidades) {
    let mascara = 0;
    for (const z of s.zonasControle ?? []) {
      const t = s.tick - z.inicio;
      if (t < 0 || s.tick >= z.fim) continue;
      if (!dentro(z, e.px, e.py) || !vivo(e) || e.arquetipo === 'boneco') {
        if (z.gelo?.[e.id]) Reflect.deleteProperty(z.gelo, e.id);
        continue;
      }
      const dono = buscarEntidade(s, z.dono);
      if (!dono || !vivo(dono) || dono.expedicaoSino !== e.expedicaoSino) continue;
      const beneficia = protegido(z, ctx, e, s.tick);
      const hostil = !beneficia && (z.hostil || e.equipe !== 'inimigos' || e.arquetipo === 'jogador');
      if (beneficia && !(mascara & ZONA.abrigo)) {
        mascara |= ZONA.abrigo;
        if (e.abrigoZona?.fonte !== z.semente) {
          e.abrigoZona = { fonte: z.semente, escudo: Math.ceil(e.hpMax * 0.05 * forcaZona(z)), danoPct: Math.round(10 * forcaZona(z)) };
        }
      }
      if (beneficia && z.gelo?.[e.id]) Reflect.deleteProperty(z.gelo, e.id);
      if (hostil && z.dimensao === 'zefiria') {
        for (const v of desenhoZona(z, Math.floor(t / VENTO)).ventos) {
          const idade = t % VENTO - v.atraso;
          if (idade < 0 || idade > ticksDe(2100) || !naFaixa(v.a, v.b, e.px, e.py)) continue;
          const r = rumo(e);
          if (r.x * v.dx + r.y * v.dy > Math.hypot(r.x, r.y) * 0.25) {
            mascara |= idade > ticksDe(1400) ? ZONA.rajada : idade > ticksDe(700) ? ZONA.vento : ZONA.brisa;
          }
        }
      }
      mascara |= influencia(z, e, hostil);
      if (saida) pulsar(s, ctx, dono, z, e, t, hostil, beneficia, saida);
    }
    if (mascara) e.zonaControle = mascara;
    else if (e.zonaControle) delete e.zonaControle;
    if (e.abrigoZona && !s.zonasControle?.some(z => z.semente === e.abrigoZona?.fonte)) delete e.abrigoZona;
  }
}

export function removerZonasEncerradas(s: EstadoJogo, ctx: ContextoSimulacao): void {
  const zonas = s.zonasControle;
  if (!zonas) return;
  let mudou = false;
  for (let i = zonas.length - 1; i >= 0; i--) {
    const z = zonas[i];
    if (!z) continue;
    const dono = buscarEntidade(s, z.dono);
    if (dono && vivo(dono) && s.tick < z.fim && (s.tick > z.inicio || (!sobControle(dono, s.tick)
        && !dono.efeitos.some(f => f.tipo === 'silenciar' && f.ateTick > s.tick)))) continue;
    zonas.splice(i, 1);
    mudou = true;
    if (z.dimensao === 'litia' && s.camposTaticos) s.camposTaticos = s.camposTaticos.filter(c => c.habilidadeId !== PAREDE || c.donoId !== z.dono);
  }
  if (mudou) {
    aplicarZonas(s, ctx);
    if (!zonas.length) delete s.zonasControle;
  }
}

export function processarZonas(s: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  removerZonasEncerradas(s, ctx);
  if (!s.zonasControle) return;
  for (const z of s.zonasControle) {
    if (z.dimensao !== 'litia' || s.tick < z.inicio) continue;
    const dono = buscarEntidade(s, z.dono);
    if (dono) terra(s, ctx, z, dono, s.tick - z.inicio, saida);
  }
  aplicarZonas(s, ctx, saida);
}
