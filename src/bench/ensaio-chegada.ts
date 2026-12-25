// O ensaio da chegada (24/12/2026, D-240): alguém surge perto do jogador já com o efeito pesado da classe ligado, como no
// Mundo quando a pessoa entra na vista. Serve para medir a travada da primeira vez (programas de vídeo, modelos, placas):
//   ?bench=mundo&classe=guerreiro&chega=mago               o Mago tomado pelo elemento (`&dupla=1`: dois elementos)
//   ?bench=mundo&chega=necromante                          o Necromante com a horda inteira
//   `golem` (o golem sagrado da Forja), `guerreiro` (no Frenesi), `aventureiro` (na Disparada astral), `alquimista`
//   (com frascos no chão), `alvorada` (o emissário) e `chefe` completam a lista; vários separados por vírgula chegam em fila.
//   25/12/2026: o id de qualquer inimigo também serve (`&chega=sino_vaelthor,sino_raspa`), e `&antes=3000` o põe por
//   perto, fora da vista, esse tempo antes de chegar (o corpo deve vir pronto, D-244).
// `&em=` diz quando chega o primeiro e `&cada=` quanto dura cada um (ms). O pior quadro de cada chegada fica em
// `window.__chegadas`.

import type { Bomba } from '../combat/alquimista/tipos';
import type { FonteDeDano } from '../combat/dano';
import type { Golem } from '../combat/mago';
import { erguer } from '../combat/necromancia';
import type { Conteudo } from '../core/conteudo';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { ticksDe } from '../core/tempo';
import { posicionar, type Entidade } from '../entities/entidade';
import { criarInimigo, criarJogador } from '../entities/fabrica';
import { catalogoDeGeracao } from '../world/gerador';
import { passavel } from '../world/fase';

export const CHEGADAS = ['mago', 'golem', 'necromante', 'guerreiro', 'aventureiro', 'alquimista', 'alvorada', 'chefe'] as const;
export type Chegada = (typeof CHEGADAS)[number];
export const ehChegada = (v: string): v is Chegada => (CHEGADAS as readonly string[]).includes(v);

export interface MedidaDaChegada {
  quem: string;
  /** Quando chegou, no relógio da página (performance.now). */
  desdeMs: number;
  /** O maior intervalo entre dois quadros da página durante a visita. */
  piorQuadroMs: number;
  /** Quando esse quadro terminou, contado da chegada. */
  aosMs: number;
  /** Todos os intervalos acima de 100 ms. */
  longosMs: number[];
}

const PARA_SEMPRE = 10_000_000;
/** Quantos mortos o Necromante tenta trazer (o limite da horda corta o resto). */
const HORDA = 12;

/** O estado da classe que pesa no primeiro desenho. Chamado a cada tick: a medida é do desenho, não do combate. */
export function manter(quem: string, e: Entidade, estado: EstadoJogo, dupla: string | null): void {
  e.hp = e.hpMax;
  if (quem === 'mago') {
    e.encarnacao = 'fogo';
    e.encarnacaoAteTick = estado.tick + PARA_SEMPRE;
    e.sobrecarga = 100;
    // Sem o tick da carga cheia, ela não estoura sozinha no meio da medida.
    e.sobrecargaCheiaTick = null;
    if (dupla) {
      e.encarnacaoDupla = dupla;
      e.encarnacaoDuplaAteTick = estado.tick + PARA_SEMPRE;
    }
  } else if (quem === 'guerreiro' && e.furia) e.furia.frenesiAteTick = estado.tick + PARA_SEMPRE;
  else if (quem === 'aventureiro') {
    e.movimentoClasse = {
      ...(e.movimentoClasse ?? { ativo: 'disparada', cargas: 0 }),
      modo: { tipo: 'marcha', id: 'disparada', desdeTick: estado.tick, ateTick: estado.tick + PARA_SEMPRE, astral: 'lobo', atravessa: true },
    } as NonNullable<Entidade['movimentoClasse']>;
  }
}

const fonteDe = (e: Entidade): FonteDeDano => ({ id: e.id, equipe: e.equipe, bonusAtributo: 0, multRolagem: 1, potencia: 1, carisma: 0, multDano: 1, multCura: 1 });

function golemSagrado(dono: Entidade, estado: EstadoJogo): Golem {
  return {
    tipo: 'golem', id: estado.proximoId++, donoId: dono.id, acaoId: 0, chave: 'golem_ensaio', fonte: fonteDe(dono), elemento: 'sagrado',
    inicio: estado.tick, ateTick: estado.tick + PARA_SEMPRE, raio: 1, proximo: estado.tick + PARA_SEMPRE, x: dono.x + 1, y: dono.y,
    corpoId: `${dono.id}-golem`, nivelDono: 40, hp: 500, hpMax: 500, busca: estado.tick + PARA_SEMPRE,
  };
}

function frasco(dono: Entidade, estado: EstadoJogo, i: number): Bomba {
  const x = dono.x + 1 + i, y = dono.y + 1;
  return {
    id: estado.proximoId++, donoId: dono.id, a: i % 2 ? 'resina' : 'eter', b: 'fulminato', x, y, vx: 0, vy: 0, alvoX: x, alvoY: y,
    desdeTick: estado.tick, chegada: estado.tick, ateTick: estado.tick + PARA_SEMPRE, quicou: 0, fixada: true, fonte: fonteDe(dono), chave: 'frasco_ensaio',
  };
}

/** Põe quem chega (e o que vem com ele) no mundo. Devolve a pessoa, ou null para o emissário (que é um objeto). */
export function trazer(quem: string, estado: EstadoJogo, ctx: ContextoSimulacao, conteudo: Conteudo, x: number, y: number): Entidade | null {
  if (quem === 'alvorada') {
    estado.objetos.push({ objetoId: 'encontro_emissario_ensaio', tipo: 'npc', ref: 'andarilho:ensaio', x, y, valor: 0, modo: 'abs', geracao: 0, itemId: 'gente', efeito: null } as unknown as EstadoJogo['objetos'][number]);
    return null;
  }
  // O golem e o mago daqui são os das classes, mesmo que um inimigo tenha o mesmo id.
  const preset = quem === 'chefe' ? conteudo.presets.get('monarca_de_geodo') : ehChegada(quem) ? undefined : conteudo.presets.get(quem);
  if (preset) {
    const chefe = criarInimigo(preset, `chegada-${quem}`, x, y, ctx.balance, { nivel: 40 });
    estado.entidades.push(chefe);
    return chefe;
  }
  const classe = conteudo.classes.get(quem === 'golem' ? 'mago' : quem);
  if (!classe) return null;
  const e = criarJogador(classe, `chegada-${quem}`, x, y, ctx.balance, 'ensaio');
  e.controlador = 'remoto';
  e.nivel = 40;
  e.hpMax = e.hp = 900;
  estado.entidades.push(e);
  if (quem === 'golem') (estado.encantos ??= []).push(golemSagrado(e, estado));
  if (quem === 'alquimista') (estado.bombas ??= []).push(...[0, 1, 2].map((i) => frasco(e, estado, i)));
  if (quem === 'necromante') {
    // Cada morto lembra a espécie de onde veio: a horda traz vários corpos nunca vistos de uma vez.
    const especies = catalogoDeGeracao(conteudo, []).comuns;
    for (let i = 0; i < HORDA; i++) {
      const preset = conteudo.presets.get(especies[(i * 7) % especies.length] ?? 'goblin');
      const fonte = preset ? criarInimigo(preset, `chegada-fonte-${String(i)}`, x, y, ctx.balance, { nivel: 40 }) : null;
      erguer(estado, ctx, e, i === 0 ? 'servo' : 'reanimado', fonte, []);
    }
  }
  return e;
}

/** Null se a página não pediu o ensaio. O que volta roda uma vez por tick, antes da simulação. */
export function ensaioDaChegada(estado: EstadoJogo, ctx: ContextoSimulacao, conteudo: Conteudo, jogador: Entidade, params: URLSearchParams): (() => void) | null {
  const fila = (params.get('chega') ?? '').split(',').filter((v) => ehChegada(v) || conteudo.presets.has(v));
  if (fila.length === 0) return null;
  const em = Number(params.get('em') ?? 5000), cada = Number(params.get('cada') ?? 8000), antes = Number(params.get('antes') ?? 0);
  const dupla = params.get('dupla') === '1' ? conteudo.sintonia.encarnacoesDuplas.find((d) => d.elementos.includes('fogo'))?.id ?? null : null;
  const lugar = [[2, 0], [0, 2], [2, 2], [-2, 0], [0, -2], [3, 1]].map(([dx = 0, dy = 0]) => ({ x: jogador.x + dx, y: jogador.y + dy })).find((c) => passavel(ctx.fase, c.x, c.y)) ?? jogador;
  const medidas: MedidaDaChegada[] = [];
  (globalThis as { __chegadas?: MedidaDaChegada[] }).__chegadas = medidas;
  const inicio = estado.tick;
  let i = -1, desdeMs = 0, ultimoMs = 0, presente: Entidade | null = null;
  const vigiar = (agora: number) => {
    const m = medidas.at(-1);
    if (m) {
      const ms = Math.round(agora - ultimoMs);
      if (ms > 100) m.longosMs.push(ms);
      if (ms > m.piorQuadroMs) Object.assign(m, { piorQuadroMs: ms, aosMs: Math.round(agora - desdeMs) });
    }
    ultimoMs = agora;
    requestAnimationFrame(vigiar);
  };
  requestAnimationFrame(vigiar);
  const sair = () => {
    const id = presente?.id;
    estado.entidades = estado.entidades.filter((e) => e.id !== id && e.invocacao?.donoId !== id);
    estado.encantos = estado.encantos?.filter((c) => c.donoId !== id) ?? [];
    estado.bombas = estado.bombas?.filter((b) => b.donoId !== id) ?? [];
    estado.objetos = estado.objetos.filter((o) => o.objetoId !== 'encontro_emissario_ensaio');
    presente = null;
  };
  /** Quem já está por perto, fora da vista (17 células para o lado na tela, menos que o alcance de antecipar-corpo.ts). */
  let espera: { quem: string; e: Entidade | null } | null = null;
  return () => {
    const passou = estado.tick - inicio - ticksDe(em);
    const vez = Math.floor(passou / ticksDe(cada));
    const quem = fila[vez];
    const proximo = antes > 0 ? fila[Math.floor((passou + ticksDe(antes)) / ticksDe(cada))] : undefined;
    if (proximo && proximo !== quem && espera?.quem !== proximo) espera = { quem: proximo, e: trazer(proximo, estado, ctx, conteudo, jogador.x + 17, jogador.y - 17) };
    if (espera?.e && espera.quem !== quem) posicionar(espera.e, jogador.x + 17, jogador.y - 17);
    if (vez !== i && vez >= 0) {
      if (i >= 0) sair();
      i = vez;
      if (quem) {
        presente = espera?.quem === quem ? espera.e : trazer(quem, estado, ctx, conteudo, lugar.x, lugar.y);
        if (presente && presente === espera?.e) posicionar(presente, lugar.x, lugar.y);
        desdeMs = ultimoMs = performance.now();
        medidas.push({ quem, desdeMs: Math.round(desdeMs), piorQuadroMs: 0, aosMs: 0, longosMs: [] });
      }
    }
    if (quem && presente) manter(quem, presente, estado, dupla);
  };
}
