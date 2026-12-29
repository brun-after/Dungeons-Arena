import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { vivo, type Entidade } from '../entities/entidade';
import type { Inscricao } from '../progression/obras-forja';
import { aplicarEfeito } from './efeitos';
import { construirEfeito } from './registro-efeitos';
import { tiroLivre } from './linha-de-tiro';
import { linhaAte } from './efeitos-instantaneos';
import { agendar, distancia, sinal } from './pulsos-forja';

interface Ultimo { alvo: string; x: number; y: number }
export function marcaNoBasico(s: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, a: Entidade, anterior: Ultimo | undefined, n: number, selo: Inscricao, out: EventoSimulacao[]) {
  const { familia: f, grau: g } = selo;
  const terceiro = n % 3 === 0;
  const mudou = !!anterior && anterior.alvo !== a.id;
  const aplicar = (ef: ReturnType<typeof construirEfeito>) => { if (vivo(a)) aplicarEfeito(s, ctx, a, ef, j, null, out); };
  const marcar = (pct: number) => { aplicar(construirEfeito('marcado', { pct, duracaoMs: 1800 })); };
  const ferir = (valor: number) => { aplicar(construirEfeito('dano_direto', { valor })); };
  if (f === 4) {
    marcar(g > 1 && terceiro ? 7 : 3);
    if (g >= 3 && terceiro) agendar(s, j, 220, f, a, g > 3 ? 2 : 1, 3);
  } else if (f === 5) {
    sinal(s, out, j, f, [a]);
    const dir = a.olhando ?? 'S';
    const lateral = (Number(dir.includes('E')) - Number(dir.includes('O'))) * (j.x - a.x)
      + (Number(dir.includes('S')) - Number(dir.includes('N'))) * (j.y - a.y) === 0;
    if (g > 1 && lateral) aplicarEfeito(s, ctx, j, construirEfeito('acelerado', { pct: 8, duracaoMs: 850 }), j, null, out, false);
    if (g >= 3 && terceiro) {
      const trilha = linhaAte(j, a);
      const q = { x: a.x + Math.sign(a.x - j.x), y: a.y + Math.sign(a.y - j.y) };
      if (g > 3 && tiroLivre(s, ctx, a, q, j)) trilha.push(q);
      agendar(s, j, 170, f, a, 0, 3, { trilha });
    }
  } else if (f === 6) {
    marcar(g > 1 && mudou ? 7 : 3);
    if (g > 2 && terceiro) {
      agendar(s, j, 280, f, a, 0, 4, { tipo: 'sombra', alvo: a.id });
      if (g > 3 && a.ia) aplicar(construirEfeito('cego', { pct: 10, duracaoMs: 1100 }));
    }
  } else if (f === 7) {
    if (g > 1 && terceiro) aplicar(construirEfeito('exposto', { pct: 7, duracaoMs: 1500 }));
    else marcar(2);
    if (g >= 3 && !vivo(a)) agendar(s, j, 100, f, a, g > 3 ? 3 : 1, 0, { tipo: 'luz' });
  } else if (f === 8) {
    if (a.ia) aplicar(construirEfeito('cego', { pct: 6, duracaoMs: 750 }));
    if (g >= 2) marcar(3);
    if (g > 2 && mudou && distancia(j, anterior) <= 6 && tiroLivre(s, ctx, j, anterior, j)) {
      agendar(s, j, 250, f, anterior, 1, 3);
      if (g >= 4 && a.ia && a.arquetipo !== 'boss') aplicar(construirEfeito('confuso', { duracaoMs: 320 }));
    }
  } else if (f === 10) {
    if (mudou || (g >= 2 && terceiro)) marcar(5);
    if (g > 2 && terceiro) agendar(s, j, 1000, f, a, 0, 4, g >= 4 ? { tipo: 'eco' } : {});
  } else if (f === 11) {
    marcar(3);
    if (g > 1 && anterior && distancia(a, anterior) <= 6 && tiroLivre(s, ctx, a, anterior, j)) {
      const trilha = linhaAte(anterior, a);
      sinal(s, out, j, f, trilha);
      if (g > 2 && trilha.length) agendar(s, j, 150, f, a, 0, 3, { trilha, ...(g > 3 && { tipo: 'vapor' as const }) });
    }
  } else if (f === 12) {
    marcar(3);
    if (g > 1 && n % 2 === 0) aplicar(construirEfeito('sangrando', { valor: 1, duracaoMs: 1600 }));
    if (g > 2 && terceiro) {
      if (g > 3) {
        const escudo = a.efeitos.find(e => e.tipo === 'escudo' && e.ateTick > s.tick);
        if (escudo) escudo.valor = Math.max(0, escudo.valor - 4);
      }
      ferir(4);
    }
  } else if (f === 13) {
    marcar(g > 1 && n % 2 === 0 ? 5 : 2);
    if (g > 2 && terceiro) aplicar(construirEfeito('enraizado', { duracaoMs: 400 }));
    if (g > 3 && !vivo(a)) agendar(s, j, 200, f, a, 2, 0, { tipo: 'luz' });
  } else if (f === 14) {
    sinal(s, out, j, f, [a]);
    if (g >= 2 && terceiro) marcar(6);
    if (g >= 3 && n > 1 && n % 3 === 1) agendar(s, j, 170, f, a, g >= 4 ? 2 : 0, 3);
  } else if (f === 15) {
    marcar(3);
    if (g > 1 && n % 2 === 0) sinal(s, out, j, f, linhaAte(j, a));
    if (g > 2 && terceiro) agendar(s, j, 400, f, a, g >= 4 ? 1 : 0, 4);
  }
}
