import { fatorDeClasseEntrePersonagens } from '../../modos/regras';
import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import type { Celula } from '../../core/comandos';
import { vivo, type Entidade } from '../../entities/entidade';
import { podeFerir } from '../../modos/relacao';
import { passivosDe } from '../../progression/ganchos-do-portador';
import type { PontaElemental } from '../../progression/vinculo';
import { aplicarEfeito, anotarDeslocamento, inamovivelPelaSintoniaAgora, imuneADano } from '../efeitos';
import { linhaAte, terrenoParaDeslocamento, reposicionar } from '../efeitos-instantaneos';
import { construirEfeito, type TipoEfeito } from '../registro-efeitos';
import { quebrarEm, quebravelEm } from '../quebraveis';
import { impulso, campo, trilha, faixa, posturaAcesa, type GolpeMarcial } from './estado';

export interface UsoMarcial {
  s: EstadoJogo;
  ctx: ContextoSimulacao;
  e: Entidade;
  out: EventoSimulacao[];
}
export function efeito(u: UsoMarcial, alvo: Entidade, tipo: TipoEfeito, ms = 0, valor = 0, pct = 0, habilidadeId?: string) {
  const { e, s, ctx, out } = u;
  aplicarEfeito(
    s,
    ctx,
    alvo,
    construirEfeito(tipo, { duracaoMs: ms, valor, pct }),
    { id: e.id, x: e.x, y: e.y, ...(habilidadeId && { habilidadeId }) },
    null,
    out,
  );
}
export function elemento(u: UsoMarcial, a: Entidade, aura: PontaElemental, piso = false) {
  if (!vivo(a) || !podeFerir(u.e, a, u.ctx.modo)) return;
  if (aura === 'fisico') {
    if (piso) efeito(u, a, 'atolado', 2000, 0, 20);
    else efeito(u, a, 'sangrando', 3000, 2);
    return;
  }
  const ef = u.ctx.conteudo.elementos.get(aura)?.estado;
  if (!ef) return;
  if (ef.tipo === 'enraizado') {
    if ((a.travaMarcial ?? 0) > u.s.tick) return;
    a.travaMarcial = u.s.tick + ticksDe(3000);
  }
  aplicarEfeito(u.s, u.ctx, a, ef, { id: u.e.id, x: u.e.x, y: u.e.y }, null, u.out);
}
/** Os campos e o avanço partem do dano bruto da classe. Bônus derivados do dano já recebido não passam de novo pela redução de PvP. */
export function danoDePostura(u: UsoMarcial, a: Entidade, valor: number) {
  const fator = u.e.bolsa && a.bolsa ? fatorDeClasseEntrePersonagens(u.ctx.modo) : 1;
  danoExtra(u, a, valor * fator);
}

export function danoExtra(u: UsoMarcial, a: Entidade, valor: number, causa?: string) {
  if (vivo(a) && valor > 0 && !imuneADano(a, u.s.tick) && podeFerir(u.e, a, u.ctx.modo))
    efeito(u, a, 'dano_direto', 0, Math.max(1, Math.round(valor)), 0, causa);
}
export function porte(u: UsoMarcial, a: Entidade) {
  if (
    u.ctx.conteudo.presets.get(a.preset)?.chefe ||
    a.arquetipo === 'boss' ||
    a.arquetipo === 'boneco' ||
    passivosDe(u.ctx, a).inamovivel ||
    inamovivelPelaSintoniaAgora(u.s, u.ctx, a)
  )
    return 0;
  if ((a.giganteAteTick && a.giganteAteTick > u.s.tick) || /gigante|dragao|golem/.test(a.preset)) return 0.3;
  if (/ogro|minotauro|troll|urso/.test(a.preset)) return 0.6;
  if (/rato|morcego|aranha/.test(a.preset)) return 1.5;
  return 1;
}
/** A guarda é contínua. Só uma aproximação hostil na linha do defensor pode ser interceptada. */
export function interceptarAvanco(
  s: EstadoJogo,
  ctx: ContextoSimulacao,
  out: EventoSimulacao[],
  agressor: Entidade,
  mira: Celula | null,
  casas: number,
  impulsoDaCarga = impulso(agressor, s.tick),
) {
  if (!mira || !s.entidades.some((a) => posturaAcesa(a, s.tick) === 1)) return false;
  for (const p of linhaAte(agressor, mira).slice(0, casas)) {
    if (!terrenoParaDeslocamento(s, ctx, agressor, p.x, p.y)) break;
    const e = s.entidades.find(
      (a) => a.x === p.x && a.y === p.y && posturaAcesa(a, s.tick) === 1 && vivo(a) && podeFerir(a, agressor, ctx.modo),
    );
    if (!e?.guerreiro) continue;
    const u = { s, ctx, out, e };
    const carga = impulso(e, s.tick);
    const mobilidade = porte(u, agressor);
    if (!mobilidade) return false;
    const defesa = (1 + faixa(carga)) / Math.max(0.1, porte(u, e));
    const ataque = (1 + faixa(impulsoDaCarga)) / mobilidade;
    const g = { postura: 1 as const, aura: e.guerreiro.aura, impulso: carga, salto: false, melee: false, frenesi: false };
    e.guerreiro.impulso = 0;
    const dir = sentido(e, agressor);
    const antes = { x: p.x + dir.x, y: p.y + dir.y };
    if (terrenoParaDeslocamento(s, ctx, agressor, antes.x, antes.y)) moverPorGolpe(u, agressor, antes, 'avanco');
    campo(e, p, s.tick, 'impacto', 420, g.aura, 1);
    if (defesa > ataque) arremesso(u, agressor, g, dir, 1, Math.max(5, casas * 3));
    else if (ataque > defesa) {
      const volta = { x: -dir.x, y: -dir.y };
      const atacante = { ...g, postura: agressor.guerreiro?.postura ?? 0, impulso: impulsoDaCarga };
      arremesso({ ...u, e: agressor }, e, atacante, volta, 2, Math.max(5, casas * 3));
      if (e.x !== p.x || e.y !== p.y) moverPorGolpe(u, agressor, p, 'avanco');
    }
    return true;
  }
  return false;
}
export function moverPorGolpe(u: UsoMarcial, a: Entidade, p: Celula, causa: 'avanco' | 'empurrao' | 'puxao') {
  const { x, y } = a;
  if (p.x === x && p.y === y) return;
  reposicionar(a, p.x, p.y);
  anotarDeslocamento(u.out, u.s.tick, a, x, y, { id: u.e.id, x: u.e.x, y: u.e.y }, causa, u.ctx);
}
export function sentido(de: Celula, para: Celula): Celula {
  return { x: Math.sign(para.x - de.x), y: Math.sign(para.y - de.y) };
}
export function arremesso(
  u: UsoMarcial,
  a: Entidade,
  g: GolpeMarcial,
  dir: Celula,
  base: number,
  dano: number,
  atingidos = new Set<string>(),
) {
  if (!dir.x && !dir.y) return;
  const { s, ctx, e } = u;
  let forca = base + Math.max(0, faixa(g.impulso) - 1) + (g.postura === 2 && g.impulso > 0 ? 1 : 0);
  const vistos = new Set<string>();
  const bater = (vitima: Entidade, resto: number, terreno = false) => {
    if (atingidos.has(vitima.id)) return;
    atingidos.add(vitima.id);
    const valor = dano * Math.min(0.48, resto * (g.postura === 0 ? 0.1 : 0.08));
    const hpAntes = vitima.hp;
    danoExtra(u, vitima, valor, terreno ? 'colisao_terreno' : 'colisao_corpo');
    if (g.postura === 1 && hpAntes > vitima.hp)
      efeito(u, e, 'escudo_acumulado', 4000, Math.round((hpAntes - vitima.hp) / 4), Math.ceil(e.hpMax * 0.15));
    if (g.postura === 0 && resto > 3) elemento(u, vitima, g.aura);
    if (resto > 1 && porte(u, vitima) > 0 && vivo(vitima)) efeito(u, vitima, 'atordoar', resto > 5 ? 1500 : resto > 3 ? 1000 : 500);
    campo(e, vitima, s.tick, 'impacto', 360, g.aura, 1, Math.round(valor));
  };
  for (let n = 0; n <= 4 && forca >= 1; n++) {
    if (vistos.has(a.id)) break;
    vistos.add(a.id);
    const fator = porte(u, a);
    if (posturaAcesa(a, s.tick) === 1) forca = Math.max(0, forca - 1);
    if (forca < 1) break;
    if (!fator) {
      bater(a, forca * 0.5);
      break;
    }
    const passos = Math.max(1, Math.round(forca * fator));
    let x = a.x,
      y = a.y,
      percorrido = 0;
    let outro: Entidade | undefined;
    for (; percorrido < passos; percorrido++) {
      const p = { x: x + dir.x, y: y + dir.y };
      if (quebravelEm(s, p.x, p.y, ctx, e)) {
        quebrarEm(s, ctx, [p], e, u.out, g.aura);
        break;
      }
      if (!terrenoParaDeslocamento(s, ctx, a, p.x, p.y)) break;
      outro = s.entidades.find((t) => t !== a && t.x === p.x && t.y === p.y && vivo(t) && podeFerir(e, t, ctx.modo));
      if (outro) break;
      x = p.x;
      y = p.y;
      if (g.postura === 2) trilha(e, p, s.tick, g.aura, 2000);
    }
    moverPorGolpe(u, a, { x, y }, 'empurrao');
    const resto = passos - percorrido;
    if (resto <= 0) {
      if (fator < 1) bater(a, forca * (1 - fator) * 0.5);
      break;
    }
    bater(a, resto, !outro);
    if (!outro || n === 4) break;
    bater(outro, resto);
    forca = resto * (g.postura === 2 ? 0.75 : 0.6);
    a = outro;
  }
}
