import { aleatorio, criarRng, hashTexto, inteiro } from '../core/rng';
import { presets } from '../data/inimigos.json';
import type { InimigoPosicionado } from './fase';

// Índice estático para os dois geradores (inclusive a montagem do atlas no cliente).
// A criatura substituída determina a dimensão. Não se troca o chefe ou um guarda de missão.
const dimensoes = new Map(presets.filter(p => p.dimensao && !p.apoio && p.arquetipo !== 'boss').map(p => [p.id, p.dimensao]));
const especies = new Map(presets.filter(p => p.apoio).map(p => [String(p.dimensao) + '/' + String(p.apoio), p.id]));
const papeis = ['encantador', 'curandeiro', 'agoureiro'];

/** Uma rolagem por vaga, sem consumir o sorteio de mapa, loot ou atributos.
 * O nível é o do encontro compartilhado, sem consultar a ficha de quem chega. */
export function formarApoio(grupo: InimigoPosicionado[], semente: number): void {
  const centro = grupo[0];
  if (!centro || grupo.length < 3) return;
  const nivel = Math.floor(grupo.reduce((s, p) => s + (p.nivel ?? 1), 0) / grupo.length);
  if (nivel <= 20 && grupo.length < 4) return;
  const rng = criarRng(hashTexto([semente, centro.x, centro.y, 'apoios'].join(':')));
  const chances = [Math.min(0.95, 0.06 + 0.011 * nivel), Math.min(0.8, (nivel - 35) * 0.014), (nivel - 65) * 0.018];
  const disponiveis = [...papeis];
  // A primeira criatura é a âncora da horda. Mantenha pelo menos dois combatentes.
  const vagas = grupo.slice(1).filter(p => dimensoes.has(p.preset) && !p.afinidade?.extrema && !p.hpBase && !p.habilidades);
  for (const [i, chance] of chances.entries()) {
    if (!vagas.length || grupo.length < 3 + 2 * i || aleatorio(rng) >= chance) break;
    const pos = vagas.splice(inteiro(rng, 0, vagas.length - 1), 1)[0];
    const papel = disponiveis.splice(inteiro(rng, 0, disponiveis.length - 1), 1)[0];
    if (!pos || !papel) break;
    const id = especies.get(String(dimensoes.get(pos.preset)) + '/' + papel);
    if (id) pos.preset = id;
  }
}
