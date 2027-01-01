// A saída do Mundo (23/12/2026, D-231). Até aqui, quem fechava o navegador ficava parado no mundo por 5 min: a reserva
// de reconexão (D-203) guardava a sessão e, com ela, o corpo. As duas coisas se separam:
// - a sessão caída segue reservada por `mundo.reconexaoS` (o notebook que dorme não perde o personagem);
// - o corpo sai do mundo depois de `mundo.corpoAusenteS`, com a comitiva, e volta para o mesmo lugar se a pessoa voltar.
// Quem sai de propósito (o botão Sair, a página fechada que avisou) deixa o mundo na hora. Nos dois casos os outros
// recebem o evento `desconectou`, e o cliente deles desenha o corpo se desfazendo (render/movimento/desconexao.ts).
// Aqui moram também as pendências e as reservas de entrada, porque o mercado pode entregar a quem está fora do mundo:
// o corpo guardado e a entrada ainda não confirmada recebem no banco. Puro.

import type { Sessao } from '../arena/sala';
import { aplicarEfeito } from '../combat/efeitos';
import { construirEfeito } from '../combat/registro-efeitos';
import { celulaDeEntrada } from '../coop/sala-campanha';
import type { Celula, EntidadeId } from '../core/comandos';
import { buscarEntidade } from '../core/estado';
import { ticksDe } from '../core/tempo';
import { naPassagem } from '../world/passagem';
import { posicionar, type Entidade } from '../entities/entidade';
import { guardarItem } from '../progression/inventario';
import { largarItem, largarPerto } from '../world/objetos';
import type { AvisoDoMundo } from './avisos';
import type { EstadoQueViaja } from './bagagem';
import { depositarNoBanco } from './banco';
import { recolherComitiva, retirarComitiva, soltarComitiva, type InvocacaoQueViaja } from './comitiva';
import { fichaAtualizada, type FichaDoMundo } from './ficha-mundo';
import type { PendenciaDoMundo, ResultadoDoMercado } from './pendencias';
import type { Presenca } from './sala-mundo';
import { PERGAMINHO_RETORNO, SalaDePortais } from './sala-de-portais';

export interface ReservaDeEntrada {
  ficha: FichaDoMundo;
  chegada: Celula | null;
  grupo: string | null;
  comitiva: readonly InvocacaoQueViaja[];
  viagem: EstadoQueViaja | null;
  decorridoTicks: number;
}

/** O corpo de quem caiu, fora do mundo. Os prazos nele são ticks da sala, então seguem contando. */
interface CorpoGuardado {
  corpo: Entidade;
  comitiva: InvocacaoQueViaja[];
  desdeTick: number;
}

export abstract class SalaDeSaidas extends SalaDePortais {
  protected readonly reservas = new Map<string, ReservaDeEntrada>();

  /** A saída de dungeon só evita detecção. A passagem entre regiões já tem trégua própria. */
  protected protegerViajante(e: Entidade, viagem: EstadoQueViaja | null, reconexao = false): void {
    const regras = this.ctx.balance.mundo;
    if (viagem?.saiuDaDungeon) e.saidaDungeonAteTick = this.estado.tick + ticksDe(regras.saidaDungeonProtecaoS * 1000);
    if (e.morto || (e.saidaDungeonAteTick ?? 0) > this.estado.tick || (!reconexao && naPassagem(this.ctx.fase, e))) return;
    const duracaoMs = regras.passagemProtecaoS * 1000;
    if (duracaoMs > 0) aplicarEfeito(this.estado, this.ctx, e, construirEfeito('imune_dano', { duracaoMs }),
      { id: e.id, x: e.x, y: e.y, habilidadeId: 'chegada_mundo' }, null, reconexao ? this.eventosDeFora : this.eventosDoTick);
  }
  protected readonly despedidos = new Set<string>();
  protected pendencias: PendenciaDoMundo[] = [];
  private readonly guardados = new Map<EntidadeId, CorpoGuardado>();

  /** O servidor guarda a ficha de quem vai entrar por esta identidade (e onde chega, ou o spawn). */
  // Marco 41 (D-169): com o estado que viaja e o tempo da viagem (as contagens seguem correndo).
  reservar(identidade: string, ficha: FichaDoMundo, chegada: Celula | null = null, grupo: string | null = null, comitiva: readonly InvocacaoQueViaja[] = [], viagem: EstadoQueViaja | null = null, decorridoTicks = 0): void {
    this.reservas.set(identidade, { ficha, chegada, grupo, comitiva, viagem, decorridoTicks });
  }

  /** As pendências desde a última retirada (o servidor grava e troca as sessões de sala). */
  retirarPendencias(): PendenciaDoMundo[] {
    const p = this.pendencias;
    this.pendencias = [];
    return p;
  }

  /** Manda o aviso de troca de sala e tira a sessão daqui (a ficha já seguiu na pendência). */
  despedir(sessaoId: string, aviso: AvisoDoMundo): void {
    const s = this.sessoes.get(sessaoId);
    if (!s) return;
    this.enviarPara(s, { t: 'mundo', aviso });
    this.despedidos.add(sessaoId);
    retirarComitiva(this.estado, s.entidadeId); // D-144: as invocações seguiram com o dono
    this.removerSessao(s);
  }

  /** O servidor vai encerrar: a ficha de cada um, como está agora, entra nas pendências. */
  guardarTodos(): void {
    for (const [id, p] of this.presencas) {
      const e = this.corpoDe(id);
      if (e) this.gravarFicha(p, e);
    }
  }

  /** O corpo do personagem, no mundo ou guardado (quem caiu). */
  protected corpoDe(id: EntidadeId): Entidade | undefined {
    return buscarEntidade(this.estado, id) ?? this.guardados.get(id)?.corpo;
  }

  private gravarFicha(p: Presenca, e: Entidade): void {
    Object.assign(p.ficha, fichaAtualizada(p.ficha, e));
    this.pendencias.push({ tipo: 'gravar', identidade: p.identidade, ficha: p.ficha });
  }

  /** Caiu: grava já, sem esperar o checkpoint. */
  protected override aoCair(s: Sessao): void {
    const p = this.presencas.get(s.entidadeId), e = this.corpoDe(s.entidadeId);
    if (p) this.pedras.cancelar(p.ficha.personagem.bolsa.personagemId);
    if (p && e) this.gravarFicha(p, e);
  }

  /** Voltou dentro da reserva: o corpo guardado reaparece onde estava, com a comitiva e a proteção de quem chega. */
  protected override aoVoltar(s: Sessao): void {
    const g = this.guardados.get(s.entidadeId);
    if (!g) return;
    this.guardados.delete(s.entidadeId);
    const e = g.corpo;
    const c = celulaDeEntrada(this.estado, this.ctx, e, { x: e.x, y: e.y });
    posicionar(e, c.x, c.y);
    this.estado.entidades.push(e);
    const novos = soltarComitiva(this.estado, this.ctx, e, g.comitiva, this.eventosDeFora, this.estado.tick - g.desdeTick);
    for (const f of e.efeitos) f.origemId = novos.get(f.origemId) ?? f.origemId;
    this.protegerViajante(e, null, true);
    this.eventosDeFora.push({ t: 'reconectou', tick: this.estado.tick, id: e.id, x: e.px, y: e.py });
  }

  /** Quem caiu há mais de `mundo.corpoAusenteS` sai do mundo; a sessão segue reservada. */
  protected recolherAusentes(): void {
    const prazo = ticksDe(this.ctx.balance.mundo.corpoAusenteS * 1000);
    for (const s of this.sessoes.values()) {
      if (s.conectada || s.partida || this.estado.tick - s.desconectadaEmTick < prazo) continue;
      const e = buscarEntidade(this.estado, s.entidadeId), p = this.presencas.get(s.entidadeId);
      if (!e || !p) continue;
      this.devolverPergaminho(e);
      e.acao = null;
      // O protegido de uma escolta não espera: a missão continua aceita e quem a deu o chama de novo (escoltas.ts).
      const comitiva = recolherComitiva(this.estado, e.id).filter(v => v.invocacao.comportamento !== 'escoltado');
      this.gravarFicha(p, e);
      this.tirarDoMundo(e);
      this.estado.entidades = this.estado.entidades.filter(x => x !== e);
      this.guardados.set(e.id, { corpo: e, comitiva, desdeTick: this.estado.tick });
    }
  }

  /** O evento da desconexão e as invocações, que saem com o dono (antes ficavam sem ele até vencer). */
  private tirarDoMundo(e: Entidade): void {
    const junto = this.estado.entidades.filter(x => x.invocacao?.donoId === e.id && !x.morto).map(x => x.id);
    retirarComitiva(this.estado, e.id);
    this.eventosDeFora.push({ t: 'desconectou', tick: this.estado.tick, id: e.id, x: e.px, y: e.py, ...(junto.length > 0 && { junto }) });
  }

  /** A conjuração do retorno acaba com a saída, e o pergaminho volta para a mochila. */
  private devolverPergaminho(e: Entidade): void {
    if (!this.retornos.conjurando(e.id)) return;
    this.retornos.esquecer(this.estado, e.id);
    const item = this.ctx.conteudo.itens.get(PERGAMINHO_RETORNO);
    if (item && e.bolsa) guardarItem(e.bolsa, item, 1, this.ctx.balance.inventario);
  }

  protected override removerSessao(s: Sessao): void {
    const p = this.presencas.get(s.entidadeId), e = this.corpoDe(s.entidadeId);
    if (p && e && !this.despedidos.has(s.sessaoId)) {
      this.devolverPergaminho(e);
      // O último tick antes da saída também conta (a ficha era a do fim do tick anterior).
      Object.assign(p.ficha, fichaAtualizada(p.ficha, e));
      if (!this.guardados.has(e.id)) this.tirarDoMundo(e);
    }
    this.guardados.delete(s.entidadeId);
    super.removerSessao(s);
  }

  /** Aplica o resultado de um pedido do mercado (a devolução, a compra, as vendas recebidas). false = não está aqui. */
  concluirMercado(identidade: string, r: ResultadoDoMercado): boolean {
    const s = this.sessaoDaIdentidade(identidade);
    const p = s ? this.presencas.get(s.entidadeId) : undefined;
    const e = s ? buscarEntidade(this.estado, s.entidadeId) : undefined;
    if (!e?.bolsa || !p) {
      // 23/12/2026: caiu e o corpo está guardado, ou acabou de chegar e a entrada ainda não foi confirmada.
      const ficha = p?.ficha ?? this.reservas.get(identidade)?.ficha;
      if (!ficha) return false;
      depositarNoBanco(ficha.banco, r.itens, r.ouro + r.ouroNoBanco);
      this.pendencias.push({ tipo: 'gravar', identidade, ficha });
      return true;
    }
    e.bolsa.ouro += r.ouro;
    p.ficha.banco.ouro += r.ouroNoBanco;
    for (const m of r.itens) {
      const item = this.ctx.conteudo.itens.get(m.itemId);
      if (!item || !guardarItem(e.bolsa, item, m.qtd, this.ctx.balance.inventario, m.ref)) {
        if (this.opcoesMundo.registrarTroca) depositarNoBanco(p.ficha.banco,[m],0);
        else if (item) largarPerto(this.ctx, e.x, e.y, (x, y) => largarItem(this.estado, m.itemId, x, y, [], m.qtd, undefined, m.ref));
      }
    }
    p.ficha = fichaAtualizada(p.ficha, e);
    return true;
  }
}
