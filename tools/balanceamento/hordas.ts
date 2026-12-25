// A luta que mais dá XP no Mundo é contra a horda, não o duelo (23/12/2026, D-237). Esta medida põe cada classe a céu
// aberto diante de hordas seguidas, como o gerador as espalha (raio 7, a duas células umas das outras, a batalha chamando
// quem está por perto), e conta os abates por minuto, as mortes, os movimentos de classe e as ultimates. O robô é o do
// estilo da classe (src/bench/bot-estilo.ts) ou o de duelo, para comparar. Não entra nas metas do `balancear`.

import { BotDeEstilo, type Robo } from '../../src/bench/bot-estilo';
import type { ContextoSimulacao } from '../../src/core/contexto';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { aleatorio, criarRng, inteiro, type EstadoRng } from '../../src/core/rng';
import type { Entidade } from '../../src/entities/entidade';
import { carregarFase } from '../../src/world/fase';
import { BotDeDuelo, contextoDoCenario, inimigo, jogadorTipico, mundo, TICKS_POR_S, type Mundo } from './cenarios';
import { equipar } from './simulador';

const COMUNS = ['goblin', 'esqueleto', 'lobo', 'cultista', 'slime', 'aranha'] as const;
/** O campo, em células, do tamanho de uma região aberta do Mundo: o kiting usa de 50 a 90 células numa luta só, e num
 *  campo de 44 por 30 o Arqueiro passava 40% dela encurralado. */
const CAMPO_PADRAO = { largura: 256, altura: 256 };
/** A esta distância da parede, o robô já não tem para onde recuar. */
const JUNTO_DA_PAREDE = 2;
/** O raio da horda e a distância mínima entre dois monstros dela, os do gerador do Mundo. */
const RAIO = 7;
const ENTRE_ELES = 2;
/** De onde o jogador chega: do centro da horda. */
const CHEGADA = 9;
const LIMITE_S = 180;
/** A caminhada até a horda seguinte: a vida volta (comida e poção fora da luta), a mana e as recargas seguem. */
const ENTRE_HORDAS_S = 6;

export type TipoDeRobo = 'estilo' | 'duelo';

export interface PedidoDeHordas {
  classe: string;
  nivel: number;
  tamanho: number;
  sementes: number;
  /** Hordas seguidas por semente. */
  seguidas: number;
  robo: TipoDeRobo;
  /** As skills comuns da barra (`barras.ts`); sem elas, entra a barra do jogador típico, com uma comum só. */
  comuns?: readonly string[];
  /** O tamanho do campo (padrão: `CAMPO_PADRAO`). */
  campo?: { largura: number; altura: number };
  /** Para diagnóstico: recebe cada evento da luta. */
  aoEvento?: (e: EventoSimulacao) => void;
}

export interface MedidaDeHordas {
  abatesPorMin: number;
  hordas: number;
  mortes: number;
  segundos: number;
  danoPorS: number;
  /** Quanto do dano veio das invocações, em %. */
  dosServosPct: number;
  recebidoPorS: number;
  movimentos: Record<string, number>;
  ultimates: number;
  /** Quanto da luta ele passou junto da parede, em %: alto, o campo é que está limitando o recuo. */
  naParedePct: number;
}

const campoAberto = (largura: number, altura: number) => ({
  ...carregarFase({
    id: 'horda', nome: 'Horda', ordem: 1, tipo: 'campanha',
    mapa: ['#'.repeat(largura), ...Array.from({ length: altura - 2 }, () => `#${'.'.repeat(largura - 2)}#`), '#'.repeat(largura)],
    spawns: [{ x: 2, y: 2 }],
  }),
  exterior: true,
});

const longe = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

function criarHorda(ctx: ContextoSimulacao, m: Mundo, j: Entidade, rng: EstadoRng, tamanho: number, nivel: number, h: number): Entidade[] {
  const { largura, altura } = ctx.fase;
  const cx = j.x < largura / 2 ? j.x + CHEGADA : j.x - CHEGADA;
  const cy = Math.max(RAIO + 1, Math.min(altura - RAIO - 2, j.y));
  const horda: Entidade[] = [];
  for (let t = 0; horda.length < tamanho && t < 4000; t++) {
    const c = { x: cx + inteiro(rng, -RAIO, RAIO), y: cy + inteiro(rng, -RAIO, RAIO) };
    const fora = c.x < 1 || c.y < 1 || c.x > largura - 2 || c.y > altura - 2;
    if (fora || longe(c, j) < 2 || horda.some((o) => longe(o, c) < ENTRE_ELES) || m.estado.entidades.some((o) => o.hp > 0 && longe(o, c) < 1)) continue;
    const e = inimigo(ctx, COMUNS[Math.floor(aleatorio(rng) * COMUNS.length)] ?? 'goblin', nivel, `h${h}_${horda.length}`, c.x, c.y);
    e.xpBase = 0;
    horda.push(e);
  }
  return horda;
}

const novoRobo = (tipo: TipoDeRobo): Robo => (tipo === 'estilo' ? new BotDeEstilo('j1') : new BotDeDuelo('j1'));

export function medirHordas(p: PedidoDeHordas): MedidaDeHordas {
  const soma = { ticks: 0, abates: 0, hordas: 0, mortes: 0, dano: 0, servos: 0, recebido: 0, ultimates: 0, naParede: 0 };
  const { largura, altura } = p.campo ?? CAMPO_PADRAO;
  const campo = campoAberto(largura, altura);
  const naParede = (j: Entidade) => Math.min(j.px, j.py, largura - 1 - j.px, altura - 1 - j.py) <= JUNTO_DA_PAREDE;
  const movimentos: Record<string, number> = {};
  for (let s = 0; s < p.sementes; s++) {
    const rng = criarRng(77 + s * 131 + p.tamanho);
    let cena: { ctx: ContextoSimulacao; j: Entidade; m: Mundo } | null = null;
    for (let h = 0; h < p.seguidas; h++) {
      if (!cena || cena.j.hp <= 0) {
        const ctx: ContextoSimulacao = { ...contextoDoCenario('mundo'), fase: campo };
        const j = jogadorTipico(ctx, p.classe, p.nivel, 'j1', Math.round(largura / 2), Math.round(altura / 2), p.comuns);
        equipar('raro')(j, ctx);
        j.mana = j.manaMax;
        cena = { ctx, j, m: mundo(ctx, 1000 + s * 7919 + h, [j]) };
        cena.m.bots.push(novoRobo(p.robo));
      }
      const { ctx, j, m } = cena;
      j.hp = j.hpMax;
      const horda = criarHorda(ctx, m, j, rng, p.tamanho, p.nivel, h);
      const ids = new Set(horda.map((e) => e.id));
      m.estado.entidades.push(...horda);
      const inicio = m.estado.tick;
      m.eventos.length = 0;
      m.rodar(LIMITE_S * TICKS_POR_S, () => {
        if (naParede(j)) soma.naParede++;
        return j.hp <= 0 || horda.every((e) => e.hp <= 0);
      });
      for (const e of m.eventos) {
        p.aoEvento?.(e);
        if (e.t === 'movimentoClasse' && e.id === 'j1' && e.fase === 'inicio') movimentos[e.mov] = (movimentos[e.mov] ?? 0) + 1;
        if (e.t === 'ultimateUsada' && e.id === 'j1') soma.ultimates++;
        if ((e.t !== 'impacto' && e.t !== 'efeitoResultado') || e.dano <= 0) continue;
        const de = e.t === 'impacto' ? e.fonteId : e.origemId;
        const dano = (e.t === 'impacto' ? e.danoEfetivo : undefined) ?? e.dano;
        if (e.alvoId === 'j1') soma.recebido += dano;
        else if (ids.has(e.alvoId) && !(de && ids.has(de))) {
          soma.dano += dano;
          if (de !== 'j1') soma.servos += dano;
        }
      }
      soma.ticks += m.estado.tick - inicio;
      soma.hordas++;
      soma.abates += horda.filter((e) => e.hp <= 0).length;
      if (j.hp <= 0) soma.mortes++;
      m.estado.entidades = m.estado.entidades.filter((e) => !ids.has(e.id));
      m.estado.respawns = [];
      if (j.hp > 0) m.rodar(ENTRE_HORDAS_S * TICKS_POR_S);
    }
  }
  const segundos = soma.ticks / TICKS_POR_S;
  return {
    abatesPorMin: (60 * soma.abates) / segundos, hordas: soma.hordas, mortes: soma.mortes, segundos,
    danoPorS: soma.dano / segundos, dosServosPct: (100 * soma.servos) / Math.max(1, soma.dano), recebidoPorS: soma.recebido / segundos,
    movimentos, ultimates: soma.ultimates, naParedePct: (100 * soma.naParede) / soma.ticks,
  };
}
