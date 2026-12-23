// 20/12/2026. Só a sala sorteia. As clareiras recebem exemplares temporários do próprio
// talhão, sem alterar o mapa compartilhado, seus troncos, as fontes de lenha ou os lotes 3D.
import { chebyshev } from '../combat/geometria';
import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { aleatorio, criarRng, escolher, hashTexto, inteiro, type EstadoRng } from '../core/rng';
import { ticksDe } from '../core/tempo';
import CENARIO from '../data/mundo/cenario.json';
import { hpDoInimigo } from '../entities/fabrica';
import { crescimentoDoXp } from '../progression/curva-xp';
import type { TipoArvore } from '../entities/arvore';
import { criarEntidade, type Entidade } from '../entities/entidade';
import { tipoEm, type Fase } from '../world/fase';
import { chaoAVista, OBSTACULO } from '../world/geografia';
import { arvoreDoTalhao } from '../world/itens-do-cenario';
import { emRefugio } from '../world/refugio';
import type { RegiaoDoMundo } from './reino';

const regras = CENARIO.arvoresVivas;
const intervalo = ticksDe(regras.intervaloMs);
const COMBATENTES: readonly TipoArvore[] = ['raivosa', 'cacadora', 'pacifica'];
const SOLITARIAS: readonly TipoArvore[] = [...COMBATENTES, 'fujona'];

export type FloraDoLugar = Pick<RegiaoDoMundo, 'bioma' | 'nivel'> & { origem?: Celula };
type FloraEm = (p: Celula) => FloraDoLugar | null;

/** A procura só visita um pequeno quadrado ao redor do ponto sorteado. */
function orla(f: Fase, x: number, y: number): boolean {
  const r = regras.raioMata;
  for (let j = Math.max(0, y - r); j <= Math.min(f.altura - 1, y + r); j++) {
    for (let i = Math.max(0, x - r); i <= Math.min(f.largura - 1, x + r); i++) {
      if (f.obstaculos?.[j * f.largura + i] === OBSTACULO.arvore) return true;
    }
  }
  return false;
}

function clareira(estado: EstadoJogo, ctx: ContextoSimulacao, rng: EstadoRng, jogadores: readonly Entidade[],
  flora: FloraEm, jogador: Entidade, centro?: Celula) {
  const f = ctx.fase;
  for (let i = 0; i < regras.tentativas; i++) {
    // Um lado aleatório da faixa em torno do jogador. Os acompanhantes ficam junto da primeira árvore.
    const r = centro ? regras.raioGrupo : inteiro(rng, regras.distanciaMin, regras.distanciaMax);
    const a = centro ? inteiro(rng, -r, r) : (inteiro(rng, 0, 1) ? r : -r);
    const b = inteiro(rng, -r, r);
    const horizontal = inteiro(rng, 0, 1);
    const x = (centro ?? jogador).x + (horizontal ? a : b);
    const y = (centro ?? jogador).y + (horizontal ? b : a);
    const p = { x, y };
    if (!chaoAVista(f, x, y) || !['mato', 'piso'].includes(tipoEm(f, x, y)) || emRefugio(f, x, y)) continue;
    if (jogadores.some(j => chebyshev(p, j) < regras.distanciaMin) || !orla(f, x, y)) continue;
    if (estado.entidades.some(e => chebyshev(p, e) <= 1) || estado.objetos.some(o => chebyshev(p, o) <= 1)) continue;
    const regiao = flora(p);
    if (!regiao) continue;
    const visual = arvoreDoTalhao(f, x, y, regiao.bioma, regiao.origem);
    if (!visual || visual.nome.startsWith('cacto_')) continue;
    return { p, visual, nivel: inteiro(rng, regiao.nivel[0], regiao.nivel[1]) };
  }
  return null;
}

function formarGrupo(estado: EstadoJogo, ctx: ContextoSimulacao, rng: EstadoRng, jogadores: readonly Entidade[],
  jogador: Entidade, flora: FloraEm, vagas: number): Entidade[] {
  const grupo: Entidade[] = [];
  const especie = ctx.conteudo.presets.get('arvore_viva');
  if (!especie) return grupo;
  const quantidade = Math.min(vagas, aleatorio(rng) * 100 < regras.grupoPct ? inteiro(rng, 2, 3) : 1);
  const tipos = [...(quantidade === 1 ? SOLITARIAS : COMBATENTES)];
  const { repousoMinMs, repousoMaxMs } = ctx.balance.ia.arvores;
  for (let i = 0; i < quantidade; i++) {
    const local = clareira(estado, ctx, rng, jogadores, flora, jogador, grupo[0]);
    if (!local) break;
    const { p, visual, nivel } = local;
    const tipo = escolher(rng, tipos);
    tipos.splice(tipos.indexOf(tipo), 1);
    const e = criarEntidade({
      ...p, id: `arvore-${estado.proximoId++}`, preset: especie.id, nome: especie.nome, tipo: 'inimigo', equipe: 'arvores',
      nivel, hpMax: hpDoInimigo(especie.hpBase, nivel, ctx.balance), xpBase: Math.round(especie.xp * crescimentoDoXp(nivel, ctx.balance.xp.curva)),
      ataqueBasico: especie.ataqueBasico, habilidades: [especie.ataqueBasico, ...especie.habilidades],
    });
    e.arvore = {
      tipo, modo: 'dormindo', visual,
      proximoTick: estado.tick + ticksDe(inteiro(rng, repousoMinMs, repousoMaxMs)),
      expiraTick: estado.tick + ticksDe(regras.duracaoMs),
    };
    estado.entidades.push(e);
    grupo.push(e);
  }
  return grupo;
}

/** Sorteio separado do combate. Uma party próxima compartilha uma chance, sem multiplicá-la pelo tamanho. */
export function conferirArvores(estado: EstadoJogo, ctx: ContextoSimulacao, jogadores: readonly Entidade[],
  semente: number, flora: FloraEm): void {
  if (!ctx.fase.exterior || !ctx.fase.obstaculos || estado.tick % intervalo !== 0) return;
  const raio = ctx.modo.areaDeInteresse?.raio ?? regras.distanciaMax;
  const presentes: Entidade[] = [];
  // Mesmo vencida, a árvore não desaparece diante de ninguém nem durante um ataque.
  for (let i = estado.entidades.length - 1; i >= 0; i--) {
    const e = estado.entidades[i];
    if (!e?.arvore || e.invocacao || e.arvore.plantada) continue;
    if (estado.tick >= e.arvore.expiraTick && !e.acao && !jogadores.some(j => chebyshev(e, j) <= raio)) {
      estado.entidades.splice(i, 1);
    } else presentes.push(e);
  }
  const visitados: Entidade[] = [];
  for (const j of jogadores) {
    if (presentes.length >= regras.limiteSala) break;
    if (emRefugio(ctx.fase, j.x, j.y) || visitados.some(p => chebyshev(p, j) <= raio)) continue;
    visitados.push(j);
    if (presentes.some(p => chebyshev(p, j) <= 2 * raio)) continue;
    const rng = criarRng(hashTexto(`${semente}/${estado.faseId}/arvores/${estado.tick}/${j.id}`));
    if (aleatorio(rng) * 100 >= regras.chancePct) continue;
    presentes.push(...formarGrupo(estado, ctx, rng, jogadores, j, flora, regras.limiteSala - presentes.length));
  }
}
