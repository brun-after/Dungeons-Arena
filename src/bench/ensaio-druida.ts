// O ensaio das formas do Druida no Mundo local (26/12/2026, D-248), para ver cada uma na luz, na escala e nos golpes do jogo:
//   ?bench=mundo&classe=aventureiro&forma=urso[,lobo][&gigante=1]   o jogador já na forma (ou quimera), sem prazo
//   ?bench=mundo&formas=1                                           um Druida em cada forma, o Homem-corvo e uma quimera
//   ?bench=mundo&classe=aventureiro&armas=espada,arco,tomo,cajado   um da classe com cada arma, atacando (D-248; qualquer classe)
//   `&golpes=1` dá a cada um um boneco para bater. `&skin=<id>` (só no servidor de desenvolvimento) veste a skin em todos.

import { ANIMAIS, type Animal } from '../combat/druida/dados';
import type { ComandoDoTick } from '../core/comandos';
import type { Conteudo } from '../core/conteudo';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import { criarInimigo, criarJogador } from '../entities/fabrica';
import { passavel } from '../world/fase';

const animal = (id: string | undefined): Animal | null => ANIMAIS.find((a) => a === id) ?? null;

function naForma(e: Entidade, corpo: Animal | null, doador: Animal | null, gigante: boolean): void {
  e.formaCorpo = corpo;
  e.formaDoador = doador;
  e.formaDesdeTick = 0;
  e.giganteAteTick = gigante ? 10_000_000 : null;
  e.hpMax = e.hp = 5000;
}

/** Null se a página não pediu o ensaio. O que volta dá os comandos de cada tick (o ataque básico de cada um). */
export function ensaioDoDruida(estado: EstadoJogo, ctx: ContextoSimulacao, conteudo: Conteudo, jogador: Entidade, params: URLSearchParams): (() => ComandoDoTick[]) | null {
  const classe = conteudo.classes.get('aventureiro'), daClasse = conteudo.classes.get(jogador.classeId ?? 'aventureiro'), boneco = conteudo.presets.get('boneco');
  const [corpo, doador] = (params.get('forma') ?? '').split(',').map(animal);
  const todas = params.get('formas') === '1', armas = (params.get('armas') ?? '').split(',').filter(Boolean);
  if (!classe || (!corpo && !todas && !armas.length)) return null;
  const druidas: Entidade[] = [];
  if (corpo && jogador.classeId === classe.id) {
    naForma(jogador, corpo, doador ?? null, params.get('gigante') === '1');
    druidas.push(jogador);
  }
  if (todas) {
    const pares: [Animal, Animal | null][] = [...ANIMAIS.map((a): [Animal, null] => [a, null]), ['revoada', 'falcao'], ['urso', 'cervo']];
    for (const [i, [c, d]] of pares.entries()) {
      // Três filas de três, de lado na tela (a câmera olha a diagonal).
      const x = jogador.x + (i % 3 - 1) * 3 + (Math.floor(i / 3) - 1) * 3, y = jogador.y - (i % 3 - 1) * 3 + (Math.floor(i / 3) - 1) * 3;
      if (!passavel(ctx.fase, x, y) || (x === jogador.x && y === jogador.y)) continue;
      const e = criarJogador(classe, `ensaio-${c}-${d ?? 'puro'}`, x, y, ctx.balance);
      e.controlador = 'remoto';
      e.grupo = jogador.grupo = 'ensaio';
      naForma(e, c, d, false);
      estado.entidades.push(e);
      druidas.push(e);
    }
  }
  // Gente da classe do jogador dos dois lados dele, cada um com a arma na mão e o básico que ela dá.
  for (const [i, arma] of armas.entries()) {
    const basico = conteudo.armas.armas.get(arma)?.basico;
    const passo = (i % 2 ? 1 : -1) * (2 + 3 * Math.floor(i / 2)), x = jogador.x + passo, y = jogador.y - passo;
    if (!basico || !daClasse || !passavel(ctx.fase, x, y)) continue;
    const e = criarJogador(daClasse, `ensaio-arma-${arma}`, x, y, ctx.balance);
    e.controlador = 'remoto';
    e.grupo = jogador.grupo = 'ensaio';
    // Sem bolsa, a aparência e o básico ficam os daqui.
    e.bolsa = null;
    e.ataqueBasico = basico;
    e.aparencia = { arma, secundaria: null, cabeca: null, corpo: null, capa: null, formaArma: null, elementoArma: null, formaMaxima: null };
    estado.entidades.push(e);
    druidas.push(e);
  }
  const alvos = new Map<string, Entidade>();
  if (boneco && (params.get('golpes') === '1' || armas.length)) for (const e of druidas) {
    if (!passavel(ctx.fase, e.x + 1, e.y)) continue;
    const m = criarInimigo(boneco, `alvo-${e.id}`, e.x + 1, e.y, ctx.balance, { nivel: 3 });
    m.controlador = 'remoto';
    m.hpMax = m.hp = 1_000_000;
    estado.entidades.push(m);
    alvos.set(e.id, m);
  }
  const lugares = [...alvos.values()].map((m) => ({ m, x: m.x, y: m.y }));
  return () => {
    // O golpe do urso empurra: o boneco volta ao lugar dele.
    for (const { m, x, y } of lugares) Object.assign(m, { x, y, px: x, py: y });
    return estado.tick % 6 === 5 ? [...alvos].map(([id, alvo]) => ({ tick: estado.tick, entidadeId: id, cmd: { t: 'ataqueBasico', alvo: alvo.id } })) : [];
  };
}
