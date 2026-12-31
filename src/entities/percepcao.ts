import { CONJURADORES } from './criaturas/zona-formas';
import type { PresetInimigo } from './presets';
import type { Entidade } from './entidade';

export function percepcao(p: PresetInimigo, nivel: number) {
  const base = p.deteccao;
  const chefe = p.arquetipo === 'boss';
  const vigia = !!p.dimensao && (chefe ? nivel >= 15 : nivel >= 25 && CONJURADORES.has(p.id));
  const treino = Math.floor(Math.min(80, Math.max(0, nivel - 20)) / 10);
  const minimo = nivel > 20 ? 6 + treino : 0;
  const extra = vigia ? Math.max(5, Math.ceil(base * 0.5)) : 0;
  return { base, treino, minimo, extra, total: Math.max(base, Math.min(30, Math.max(minimo, base + treino) + extra)) };
}

export function raioDaEspecie(e: Entidade, p: PresetInimigo): number {
  return e.equipe === 'inimigos' && !e.invocacao && !e.bolsa && !e.arvore && !e.bonecoAte
    ? percepcao(p, e.nivel).total : p.deteccao;
}

export function leituraPercepcao(p: PresetInimigo, nivel: number): string {
  const r = percepcao(p, nivel);
  const observado = nivel ? ' · no nível ' + String(nivel) + ', percebe a ' + String(r.total) + ' células' : '';
  const extra = r.extra ? ' Inclui +' + String(r.extra) + ' pela Zona de Controle.' : '';
  return 'Percepção em células · base ' + String(r.base) + observado + '. Após o nível 20, o mínimo sobe para 6. A base e o mínimo ganham 1 a cada 10 níveis do 30 ao 100. Limite de 30.' + extra +
    ' A escuridão reduz o alcance. Luz, ninhos e lutas próximas podem ampliá-lo.';
}
