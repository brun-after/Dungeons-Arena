// O robô com estilo (23/12/2026, D-237): joga cada classe como quem a escolheu joga. O BotDeDuelo mede as metas (todas as
// classes do mesmo jeito, contra um inimigo); este mede a luta de verdade do Mundo, contra a horda, com os três movimentos
// da classe e a ultimate. O que é de todos fica aqui (a poção, sair da área telegrafada); o resto é do estilo da classe
// (src/bench/estilos). Puro: devolve comandos.

import type { Comando } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import { vivo, type Entidade } from '../entities/entidade';
import { andar, PARAR } from './estilos/rumos';
import { fugaDaArea } from './bot-duelo';
import { EstiloAlquimista } from './estilos/alquimista';
import { EstiloArqueiro } from './estilos/arqueiro';
import { EstiloArtifice } from './estilos/artifice';
import { EstiloDruida } from './estilos/druida';
import type { Estilo, Plano } from './estilos/estilo';
import { EstiloGuerreiro } from './estilos/guerreiro';
import { EstiloMago } from './estilos/mago';
import { EstiloNecromante } from './estilos/necromante';
import { Visao } from './estilos/visao';

const ESTILOS: Record<string, () => Estilo> = {
  guerreiro: () => new EstiloGuerreiro(),
  mago: () => new EstiloMago(),
  arqueiro: () => new EstiloArqueiro(),
  necromante: () => new EstiloNecromante(),
  alquimista: () => new EstiloAlquimista(),
  aventureiro: () => new EstiloDruida(),
  tecnoartifice: () => new EstiloArtifice(),
};

/** As classes que o robô sabe jogar. */
export const CLASSES_COM_ESTILO: readonly string[] = Object.keys(ESTILOS);

function criarEstilo(classe: string): Estilo {
  const criar = ESTILOS[classe];
  // Jogar uma classe com o estilo de outra daria uma medida errada com cara de certa.
  if (!criar) throw new Error(`O robô ainda não tem o estilo da classe "${classe}" (src/bench/estilos).`);
  return criar();
}

/** O que o simulador e as cenas pedem de um robô. */
export interface Robo {
  readonly id: string;
  agir(estado: EstadoJogo, ctx: ContextoSimulacao): Comando[];
}

/** Abaixo desta fração da vida, toma uma poção (quando tem). */
const VIDA_PARA_POCAO = 0.35;
/** O robô decide 15 vezes por segundo: mais rápido que uma pessoa, e a medida fica bem mais barata. */
const DECIDE_A_CADA_TICKS = 4;
/** De quanto em quanto tempo o caminho até um ponto é refeito. */
const REFAZER_CAMINHO_TICKS = 15;

export class BotDeEstilo implements Robo {
  private estilo: Estilo | null = null;
  private ultimoCaminho = -Infinity;

  constructor(readonly id: string, private readonly preferir?: (e: Entidade) => boolean) {}

  agir(estado: EstadoJogo, ctx: ContextoSimulacao): Comando[] {
    if (estado.tick % DECIDE_A_CADA_TICKS !== 0) return [];
    const eu = buscarEntidade(estado, this.id);
    if (!eu || !vivo(eu)) return [];
    this.estilo ??= criarEstilo(eu.bolsa?.classeId ?? eu.classeId ?? '');
    const v = new Visao(estado, ctx, eu, this.preferir);
    if (v.hostis.length === 0) {
      const segura = this.estilo.segurar?.(v);
      return segura ? [segura] : [];
    }
    // Sem um alvo vulnerável, conserva as cargas e o primeiro ataque. Continua saindo de áreas.
    const plano: Plano = v.alvos.length ? this.estilo.decidir(v) : {
      basico: false, passo: v.perto <= 2 && v.vida() < .6 ? andar(v.fuga()) : PARAR,
    };
    if (plano.movimento?.t === 'possuir') return [plano.movimento];
    const cmds: Comando[] = [];
    const pocao = v.vida() < VIDA_PARA_POCAO ? eu.bolsa?.mochila.find((i) => i.itemId === 'pocao_vida') : undefined;
    if (pocao) cmds.push({ t: 'usarItem', invId: pocao.invId });
    const basico = plano.basico ?? true;
    if (eu.autoAtaque !== basico) cmds.push({ t: 'autoAtaque', ligado: basico });
    if (plano.alvo && eu.alvoSelecionado !== plano.alvo.id) cmds.push({ t: 'selecionarAlvo', alvo: plano.alvo.id });
    if (plano.movimento) cmds.push(plano.movimento);
    if (plano.acao) cmds.push(plano.acao);
    const fuga = eu.posseId ? null : fugaDaArea(estado, ctx, eu);
    const passo: Comando | null | undefined = fuga ? { t: 'mover', dir: fuga } : plano.passo;
    if (passo && this.vale(passo, eu, estado.tick)) cmds.push(passo);
    return cmds;
  }

  /** O caminho só é refeito de tempos em tempos, e parado não precisa parar de novo. */
  private vale(passo: Comando, eu: Entidade, tick: number): boolean {
    if (passo.t === 'irPara') {
      if (tick - this.ultimoCaminho < REFAZER_CAMINHO_TICKS && eu.caminho.length > 0) return false;
      this.ultimoCaminho = tick;
      return true;
    }
    return passo.t !== 'mover' || passo.dir !== 'parado' || eu.direcao !== 'parado' || eu.caminho.length > 0;
  }
}
