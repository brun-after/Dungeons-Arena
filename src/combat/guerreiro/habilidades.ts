import type { Celula } from '../../core/comandos';
import type { EstadoJogo } from '../../core/estado';
import type { ContextoSimulacao } from '../../core/contexto';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import { podeAjudar, podeFerir } from '../../modos/relacao';
import { VETOR_DIR } from '../../world/movimento';
import type { FonteDeDano } from '../dano';
import { ehBasico } from '../basico';
import { chebyshev } from '../geometria';
import type { Habilidade } from '../habilidades';
import { terrenoParaDeslocamento, puxar } from '../efeitos-instantaneos';
import { aplicarEfeito } from '../efeitos';
import { construirEfeito } from '../registro-efeitos';
import { interceptarAvanco, arremesso, danoDePostura, danoExtra, efeito, elemento, moverPorGolpe, sentido, porte, type UsoMarcial } from './impacto';
import { bonusImpulso, campo, faixa, marcial, posturaAcesa, type GolpeMarcial } from './estado';

export function adaptarGolpe(h: Habilidade, g: GolpeMarcial): Habilidade {
  const bonus = faixa(g.impulso);
  const ofensiva = g.postura === 0;
  const raio =
    h.id === 'salto_esmagador'
      ? (g.salto ? 1 : 0) + (bonus >= 3 ? 1 : 0)
      : h.id === 'lamina_em_brasa'
        ? (bonus >= 2 ? 1 : 0) + (ofensiva && g.frenesi ? 3 : 0)
        : h.id === 'redemoinho' && g.salto
          ? 1
          : 0;
  const efeitos = h.efeitos.filter((f) => {
    if (h.id === 'investida_de_escudo' && (f.tipo === 'avanco' || f.tipo === 'empurrao')) return false;
    if (h.id === 'desafio' && (f.tipo === 'executar' || f.tipo === 'desafiado')) return false;
    if (h.id === 'redemoinho' && f.tipo === 'puxao') return false;
    if (h.id === 'brado' && (f.ref === 'brado_onda' || f.ref === 'brado_onda_frenesi')) return false;
    return true;
  });
  return { ...h, efeitos, raioArea: h.raioArea + raio, alcanceCelulas: h.alcanceCelulas + raio };
}

function frente(e: Entidade, mira: Celula) {
  const d = sentido(e, mira);
  const [x, y] = VETOR_DIR[e.olhando ?? 'S'];
  return d.x || d.y ? d : { x, y };
}
export function investida(u: UsoMarcial, g: GolpeMarcial, mira: Celula, fonte: FonteDeDano) {
  const dir = frente(u.e, mira);
  const dano = Math.max(2, Math.round((6 + fonte.bonusAtributo) * fonte.multDano));
  const { s, ctx, e } = u;
  const passos = (g.frenesi ? 4 : 2) + Math.max(0, faixa(g.impulso) - 1);
  const inicio = { x: e.x, y: e.y },
    destino = { ...inicio };
  if (interceptarAvanco(s, ctx, u.out, e, { x: inicio.x + dir.x * passos, y: inicio.y + dir.y * passos }, passos, g.impulso)) return;
  const presas = new Set<Entidade>();
  for (let i = 1; i <= passos; i++) {
    const p = { x: inicio.x + dir.x * i, y: inicio.y + dir.y * i };
    if (!terrenoParaDeslocamento(s, ctx, e, p.x, p.y)) break;
    Object.assign(destino, p);
    for (const a of s.entidades) {
      if (!vivo(a) || !podeFerir(e, a, ctx.modo) || chebyshev(a, p) > (g.postura === 1 || (g.postura === 2 && g.frenesi) ? 1 : 0)) continue;
      if (g.postura === 2 && !g.frenesi && presas.size > 0) continue;
      presas.add(a);
    }
  }
  const atingidos = new Set<string>();
  for (const a of presas) {
    const distancia = chebyshev(inicio, a);
    const resto = Math.max(0, passos - distancia);
    if (g.postura === 2) arremesso(u, a, g, dir, resto + (g.frenesi ? 3 : 0), dano, atingidos);
    else arremesso(u, a, g, dir, g.postura === 1 ? 2 : 1, dano, atingidos);
    if (g.postura === 0) danoDePostura(u, a, dano * 0.06 * distancia);
  }
  if (g.postura === 1) {
    const escudo = campo(e, destino, s.tick, 'corte', 600, g.aura, 2, dano);
    escudo.golpe = g;
    escudo.bloqueia = true;
    escudo.dx = dir.x;
    escudo.dy = dir.y;
  }
  moverPorGolpe(u, e, destino, 'avanco');
  if (!g.frenesi) return;
  if (g.postura === 0) {
    campo(e, destino, s.tick, 'impacto', 450, g.aura, 2);
    for (const a of s.entidades)
      if (vivo(a) && podeFerir(e, a, ctx.modo) && chebyshev(a, destino) <= 2) {
        elemento(u, a, g.aura);
        danoDePostura(u, a, dano * 0.45);
      }
  }
  if (g.postura === 1) {
    // A frente de cada placa olha para onde ele avançou.
    for (let k = -1; k <= 1; k++) Object.assign(campo(e, { x: e.x + k * dir.y, y: e.y - k * dir.x }, s.tick, 'parede', 4000, g.aura), { dx: dir.x, dy: dir.y });
  }
}

export function lancarMarcial(
  s: EstadoJogo,
  ctx: ContextoSimulacao,
  e: Entidade,
  h: Habilidade,
  f: FonteDeDano,
  mira: Celula,
  g: GolpeMarcial,
  out: EventoSimulacao[],
) {
  const u = { s, ctx, e, out };
  const p = g.postura,
    forte = g.frenesi,
    dir = frente(e, mira);
  f.multDano *= (1 + bonusImpulso(g.impulso)) * (forte ? 1 + ctx.balance.ajustesClasses.guerreiro.furia.frenesi.danoPct / 100 : 1);
  const dano = Math.max(2, Math.round((6 + f.bonusAtributo) * f.multDano));
  const fim = ticksDe(h.id === 'redemoinho' ? 1100 : 650);
  marcial(e).visual = { ...g, id: h.id, inicio: s.tick, ate: s.tick + fim, x: mira.x, y: mira.y };
  if (ehBasico(e, h.id)) return;
  switch (h.id) {
    case 'redemoinho': {
      const c = campo(e, e, s.tick, 'giro', 1100, g.aura, h.raioArea, dano);
      c.golpe = g;
      // Separa o primeiro pulso ofensivo do impacto inicial. O último com Frenesi ainda cabe nos 1.100 ms.
      c.proximo = s.tick + ticksDe(p === 0 ? 250 : 200);
      if (p === 0) f.multDano *= 0.55;
      break;
    }
    case 'brado': {
      const raio = h.raioArea + Math.floor(faixa(g.impulso) / 2);
      for (const a of s.entidades) {
        if (!vivo(a) || chebyshev(e, a) > raio) continue;
        if (a === e || podeAjudar(e, a, ctx.modo)) {
          if (p === 0 && forte) a.ordemMarcial = { ate: s.tick + ticksDe(6000), elemento: g.aura };
          if (p === 1) {
            if (a === e) e.bastiaoAte = s.tick + ticksDe(3000);
            efeito(u, a, 'escudo', 4000, Math.max(3, Math.round(e.hpMax * 0.08)));
            if (forte) a.protecaoMarcial = { ate: s.tick + ticksDe(4000), elemento: g.aura };
          }
        } else if (podeFerir(e, a, ctx.modo)) {
          if (p === 0) a.vulneravelMarcial = { ate: s.tick + ticksDe(4000), origem: e.id };
          if (p === 1) efeito(u, a, 'desafiado', 3000, 0, 10);
          if (p === 2) {
            elemento(u, a, g.aura);
            efeito(u, a, 'silenciar', 900);
            if (a.acao && ctx.conteudo.definicoes.get(a.acao.habilidadeId)?.base.interrupcao === 'interrompivel') a.acao = null;
          }
        }
      }
      const c = campo(e, e, s.tick, 'onda', forte && p === 2 ? 1050 : 400, g.aura, raio, dano);
      c.golpe = g;
      break;
    }
    case 'lamina_em_brasa': {
      const c = campo(e, e, s.tick, 'corte', p === 1 && forte ? 3500 : 700, g.aura, h.raioArea, dano);
      c.dx = dir.x;
      c.dy = dir.y;
      c.golpe = g;
      c.bloqueia = p === 1 && forte;
      if (g.salto)
        for (let i = 1; i <= h.alcanceCelulas; i++) {
          const ponto = { x: e.x + dir.x * i, y: e.y + dir.y * i };
          if (!terrenoParaDeslocamento(s, ctx, e, ponto.x, ponto.y)) break;
          campo(e, ponto, s.tick, 'trilha', 2000, g.aura);
        }
      break;
    }
    case 'salto_esmagador': {
      const raio = h.raioArea;
      const c = campo(e, mira, s.tick, p === 0 ? 'fenda' : p === 1 ? 'bastiao' : 'abalo', p === 1 ? 4500 : 1400, g.aura, raio, dano);
      c.golpe = g;
      if (p === 1 && forte) {
        aplicarEfeito(
          s,
          ctx,
          e,
          construirEfeito('muralha_pedra', { valor: Math.max(2, raio), duracaoMs: 4000 }),
          { id: e.id, x: e.x, y: e.y, habilidadeId: 'salto_esmagador' },
          mira,
          out,
        );
      }
      break;
    }
  }
}

function executar(u: UsoMarcial, a: Entidade, g: GolpeMarcial, dano: number, rank: number) {
  const { e, s, ctx } = u;
  const pode = (alvo: Entidade) =>
    alvo.arquetipo !== 'boss' && alvo.arquetipo !== 'boneco' && !ctx.conteudo.presets.get(alvo.preset)?.chefe;
  const limite = g.frenesi && g.postura === 0 ? 30 : 20;
  if (vivo(a) && pode(a)) efeito(u, a, 'executar', 0, 0, limite);
  if (g.postura === 2) {
    for (const b of s.entidades)
      if (vivo(b) && pode(b) && podeFerir(e, b, ctx.modo) && (b === a || (g.frenesi && chebyshev(a, b) <= 2))) {
        const c = campo(e, b, s.tick, 'decreto', rank >= 2 ? 6500 : 5000, g.aura);
        c.alvo = b.id;
        c.geracao = b.geracao;
      }
  }
  if (g.postura === 1) {
    if (vivo(a)) efeito(u, a, 'modificar_dano', rank >= 2 ? 5200 : 4000, 0, 25);
    else {
      for (const b of s.entidades)
        if (b === e || (g.frenesi && vivo(b) && podeAjudar(e, b, ctx.modo) && chebyshev(e, b) <= 3))
          efeito(u, b, 'escudo', 5000, Math.ceil(Math.min(a.hpMax * 0.2, e.hpMax * 0.2)));
      if (g.frenesi) efeito(u, e, 'purificar');
    }
  }
  if (vivo(a)) return;
  if (g.postura === 0) {
    let ultimo = a;
    for (let n = 0; n < (g.frenesi ? 2 : 1); n++) {
      const b = s.entidades.find(
        (t) =>
          vivo(t) && podeFerir(e, t, ctx.modo) && chebyshev(ultimo, t) <= 2 && (!g.frenesi || (pode(t) && t.hp * 100 <= t.hpMax * limite)),
      );
      if (!b) break;
      if (g.frenesi) efeito(u, b, 'executar', 0, 0, limite);
      else danoExtra(u, b, dano * 0.5);
      if (vivo(b)) break;
      ultimo = b;
    }
  }
  if (g.impulso) arremesso(u, a, g, sentido(e, a), 2, dano);
}

export function acertouMarcial(
  s: EstadoJogo,
  ctx: ContextoSimulacao,
  e: Entidade,
  a: Entidade,
  h: Habilidade,
  g: GolpeMarcial | undefined,
  basico: boolean,
  dano: number,
  i: number,
  out: EventoSimulacao[],
) {
  const u = { s, ctx, e, out };
  if (basico) {
    const ordem = e.ordemMarcial;
    const ofensiva = posturaAcesa(e, s.tick) === 0;
    if (g?.melee && ofensiva) elemento(u, a, g.aura);
    if (g?.melee && a.vulneravelMarcial?.origem === e.id && a.vulneravelMarcial.ate > s.tick) danoExtra(u, a, dano * 0.15);
    if (
      ordem &&
      ordem.ate > s.tick &&
      (g
        ? g.melee && (!ofensiva || ordem.elemento !== g.aura)
        : ['lamina', 'garras'].includes(ctx.conteudo.armas.familiaDoBasico.get(h.id) ?? ''))
    )
      elemento(u, a, ordem.elemento);
    if (g?.impulso && e.guerreiro) {
      e.guerreiro.impulso = 0;
      if (g.melee && faixa(g.impulso) > 1) arremesso(u, a, g, sentido(e, a), 0, dano);
    }
    return;
  }
  if (!g) return;
  const p = g.postura;
  if (h.id === 'desafio') executar(u, a, g, dano, h.rank);
  if (h.id === 'redemoinho' && p === 0) elemento(u, a, g.aura);
  if (h.id === 'lamina_em_brasa') {
    if (p === 0) {
      if (i > 0) danoExtra(u, a, dano * 0.08 * Math.min(i, 4));
      if (g.frenesi) elemento(u, a, g.aura);
    } else if (p === 1) {
      efeito(u, a, 'modificar_dano', 3000, 0, 20);
      efeito(u, e, 'escudo_acumulado', 4000, 3, 15);
    } else {
      const d = sentido(e, a);
      const lateral = i % 2 === 0 ? 1 : -1;
      arremesso(u, a, g, { x: d.y * lateral, y: -d.x * lateral }, 2, dano);
      const c = e.guerreiro?.campos?.findLast((x) => x.tipo === 'corte');
      if (c && g.frenesi) (c.atingidos ??= []).push(a.id);
    }
  }
  if (h.id === 'salto_esmagador' && p === 2 && porte(u, a) > 0) {
    const c = e.guerreiro?.campos?.findLast((x) => x.tipo === 'abalo');
    if (c) puxar(s, ctx, a, c, 2);
    efeito(u, a, 'enraizado', 650);
  }
}
