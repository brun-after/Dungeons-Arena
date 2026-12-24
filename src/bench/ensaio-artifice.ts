// O ensaio do Artífice no Mundo local (marco 63, 23/12/2026, D-239), para ver a classe na cena do jogo e medir os quadros:
//   ?bench=mundo&classe=tecnoartifice&par=canhao,braco     o jogador faz o ciclo inteiro sozinho (`&manual=1`: só com as teclas)
//   ?bench=mundo&artifices=6                               seis Artífices em volta, cada um com um par, fora de compasso
//   `&usa=1` faz o jogador de outra classe usar as duas primeiras skills e a ultimate dela no mesmo compasso.
//   `&quem=mago` troca a classe dos outros (as duas primeiras skills e a ultimate dela): a régua de comparação.
//   `&grupo=1` põe todos no grupo do jogador (o aliado pode vestir a peça plantada e entrar na máquina vazia com E).
//   `&juntos=1` põe todos no mesmo compasso; `&de=` e `&ate=` (ms) começam adiante no ciclo (negativo: espera) e param nele.
// O ciclo: veste as duas peças, planta, desloca-se, desmonta, conjura a máquina, usa os golpes dela, desce (ela luta
// sozinha), volta e a deixa desabar. As recargas e a vida se refazem a cada volta: a medida é do desenho.

import { PECAS, ehPeca, type Peca } from '../combat/artifice/dados';
import type { Comando, ComandoDoTick } from '../core/comandos';
import type { Conteudo } from '../core/conteudo';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { ticksDe } from '../core/tempo';
import type { Entidade } from '../entities/entidade';
import { criarInimigo, criarJogador } from '../entities/fabrica';
import { passavel } from '../world/fase';

export const CICLO_MS = 27_000;
type Passo = readonly [ms: number, cmd: (a: string, b: string, alvo: { x: number; y: number }) => Comando];
const ROTEIRO: readonly Passo[] = [
  [300, (a) => ({ t: 'usarHabilidade', id: a })],
  [1100, (_, b) => ({ t: 'usarHabilidade', id: b })],
  [3600, (a, _, alvo) => ({ t: 'usarHabilidade', id: a, alvo })],
  [4300, (_, b, alvo) => ({ t: 'usarHabilidade', id: b, alvo: { x: alvo.x + 1, y: alvo.y } })],
  [6500, () => ({ t: 'movimentoClasse', dx: 0, dy: 1000, botao: 0 })],
  [8500, (a) => ({ t: 'usarHabilidade', id: a })],
  [9300, (_, b) => ({ t: 'usarHabilidade', id: b })],
  [11_000, () => ({ t: 'usarUltimate' })],
  [13_600, (a) => ({ t: 'usarHabilidade', id: a })],
  [15_400, (_, b) => ({ t: 'usarHabilidade', id: b })],
  [17_000, () => ({ t: 'movimentoClasse', dx: 1000, dy: 0, botao: 0 })],
  [18_000, () => ({ t: 'usarUltimate' })],
  [20_500, () => ({ t: 'usarUltimate' })],
  [22_000, (a) => ({ t: 'usarHabilidade', id: a })],
];

interface Ator { e: Entidade; teclas: readonly [string, string]; atraso: number }

/** Todos os pares, para cada Artífice levar o seu. */
const PARES = PECAS.flatMap((a, i) => PECAS.slice(i + 1).map((b) => [a, b] as const));

const skills = (conteudo: Conteudo, p: readonly [Peca, Peca]): [string, string] => [conteudo.artifice.pecas.get(p[0])?.skill ?? '', conteudo.artifice.pecas.get(p[1])?.skill ?? ''];
function preparar(e: Entidade, ids: readonly [string, string]): void {
  if (e.bolsa) {
    for (const id of ids) if (!e.bolsa.conhecidas.some((c) => c.id === id)) e.bolsa.conhecidas.push({ id, rank: 1, caminhos: [] });
    e.bolsa.barra = Array.from({ length: 6 }, (_, i) => ids[i] ?? e.bolsa?.barra[i] ?? null);
  }
  e.habilidades = [...new Set([...ids, ...e.habilidades])];
  e.nivel = 40;
  e.hpMax = e.hp = 900;
  e.manaMax = e.mana = 900;
}

/** Null se a página não pediu o ensaio. O que volta dá os comandos de cada tick. */
export function ensaioDoArtifice(estado: EstadoJogo, ctx: ContextoSimulacao, conteudo: Conteudo, jogador: Entidade, params: URLSearchParams): (() => ComandoDoTick[]) | null {
  const n = Math.min(20, Math.max(0, Number(params.get('artifices') ?? 0))), artifice = jogador.classeId === 'tecnoartifice', local = artifice || params.get('usa') === '1', classe = conteudo.classes.get('tecnoartifice');
  if ((!n && !local) || !classe) return null;
  const outra = conteudo.classes.get(params.get('quem') ?? '') ?? classe;
  const pedido = (params.get('par') ?? 'canhao,barreira').split(','), par: readonly [Peca, Peca] = [ehPeca(pedido[0]) ? pedido[0] : 'canhao', ehPeca(pedido[1]) ? pedido[1] : 'barreira'];
  const atores: Ator[] = [], livre = (x: number, y: number) => passavel(ctx.fase, x, y) && !estado.entidades.some((e) => e.x === x && e.y === y);
  if (local) {
    const [k0 = '', k1 = ''] = jogador.habilidades, teclas = artifice ? skills(conteudo, par) : [k0, k1] as [string, string];
    preparar(jogador, teclas);
    if (params.get('manual') !== '1') atores.push({ e: jogador, teclas, atraso: 0 });
  }
  const grupo = params.get('grupo') === '1';
  for (let i = 0, t = 0; i < n && t < 400; t++) {
    const a = t * 2.39996, r = (grupo ? 1.4 : 2.5) + Math.sqrt(t) * 0.75, x = Math.round(jogador.x + Math.cos(a) * r), y = Math.round(jogador.y + Math.sin(a) * r);
    if (!livre(x, y)) continue;
    const e = criarJogador(outra, `artifice-${String(i)}`, x, y, ctx.balance), [k0 = '', k1 = ''] = e.habilidades;
    const teclas: readonly [string, string] = outra === classe ? skills(conteudo, PARES[(i * 8 + 3) % PARES.length] ?? par) : [k0, k1];
    e.controlador = 'remoto';
    if (grupo) e.grupo = jogador.grupo = 'ensaio';
    preparar(e, teclas);
    estado.entidades.push(e);
    atores.push({ e, teclas, atraso: ((i + 1) * CICLO_MS) / (n + 1) });
    i++;
  }
  // Um alvo que não cai, para o básico, os construtos e as máquinas terem em quem bater.
  const preset = conteudo.presets.get('boneco') ?? conteudo.presets.get('goblin'), alvos: Entidade[] = [];
  if (preset && params.get('alvo') !== '0') for (const [dx, dy] of [[4, 0], [0, 5], [-5, 1]] as const) {
    if (!livre(jogador.x + dx, jogador.y + dy)) continue;
    const m = criarInimigo(preset, `ensaio-alvo-${String(dx)}`, jogador.x + dx, jogador.y + dy, ctx.balance, { nivel: 3 });
    m.controlador = 'remoto';
    alvos.push(m);
    estado.entidades.push(m);
  }
  const juntos = params.get('juntos') === '1', de = ticksDe(Number(params.get('de') ?? 0));
  const inicio = estado.tick - de, ciclo = ticksDe(CICLO_MS), pausa = params.get('ate'), ate = pausa ? ticksDe(Number(pausa)) : Infinity;
  return () => {
    const saida: ComandoDoTick[] = [];
    for (const m of alvos) { m.hp = m.hpMax = 1e6; m.morto = false; }
    for (const { e, teclas: [a, b], atraso } of atores) {
      const corrido = estado.tick - inicio + ticksDe(juntos ? 0 : atraso);
      if (corrido < 0 || corrido > ate) continue;
      const t = corrido % ciclo;
      e.hp = e.hpMax;
      e.mana = e.manaMax;
      if (t === 0) for (const k of Object.keys(estado.recargas)) if (k.startsWith(`${e.id}_`)) estado.recargas[k] = 0;
      e.cargaUltimate = 100;
      for (const [ms, cmd] of ROTEIRO) if (t === ticksDe(ms)) saida.push({ tick: estado.tick, entidadeId: e.id, cmd: cmd(a, b, grupo ? { x: jogador.x - 1, y: jogador.y } : { x: e.x + 2, y: e.y + 1 }) });
    }
    return saida;
  };
}
