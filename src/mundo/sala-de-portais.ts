// 17/12/2026. A sala valida o Portal temporário pela região do personagem. O registro e a
// sincronização no chão usam a sala de cada ponta, que no Mundo contínuo é o atlas inteiro.
import { celulaOcupada, chebyshev } from '../combat/geometria';
import { ALCANCE_GUARDA } from '../world/guardas';
import { distanciaAoMuro, pontoDoPortao, portoesFechados } from '../world/refugio';
import { pvpEm } from '../modos/regras-por-zona';
import { AJUDAS_POR_PONTO, entradaVila, vilaResponsavel } from './reputacao';
import { buscarEntidade } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { autorDaAjuda, npcDaReputacao } from '../entities/npc-aliado';
import { emCombate } from '../progression/buffs';
import { mediasRegionais, type MediaRegional } from './viagem-cidade';
import type { Sessao } from '../arena/sala';
import { celulaDeEntrada, colocarEm } from '../coop/sala-campanha';
import type { Celula } from '../core/comandos';
import { vivo, type Entidade } from '../entities/entidade';
import { RetornosDaSala } from './retorno';
import { resumoDosAcampamentos } from './painel-acampamentos';
import { descobrir, fichaAtualizada, type FichaDoMundo } from './ficha-mundo';
import { estruturaDoDestino, limitesDasCriaturas } from './reino';
import { niveisDoInterior } from './destinos-portais';
import { instanciaDaEntrada } from './escadas';
import { idDoLugar } from './lugares';
import { chaveDoDono } from './objetos-mundo';
import { celulaDoPortal, destinoDaPonta, gastarPortal, PortaisTemporarios, recusaDoPortal, sincronizarPortais, type PontaDoPortal } from './portais-temporarios';
import { SalaDeDesafios } from './sala-de-desafios';
import type { Presenca } from './sala-mundo';

export const PERGAMINHO_RETORNO = 'pergaminho_retorno';

export abstract class SalaDePortais extends SalaDeDesafios {
  protected readonly retornos = new RetornosDaSala();
  private readonly portais = this.opcoesMundo.portais ?? new PortaisTemporarios();
  private readonly curasNpc = new WeakMap<Entidade, Map<string, number>>();

  protected conferirAjudaNpc(ev: EventoSimulacao): void {
    if ((ev.t === 'impacto' || ev.t === 'efeitoResultado') && ev.cura > 0) {
      const npc = buscarEntidade(this.estado, ev.alvoId);
      if (!npc || !npcDaReputacao(this.estado, npc)) return;
      const jogador = autorDaAjuda(this.estado, ev.t === 'impacto' ? ev.fonteId : ev.origemId);
      if (!jogador || !emCombate(this.estado, this.ctx, npc)) return;
      const curas = this.curasNpc.get(npc) ?? new Map<string, number>();
      curas.set(jogador.id, ev.tick);
      this.curasNpc.set(npc, curas);
    }
    if (ev.t !== 'morreu' || !ev.ajuda) return;
    const npc = buscarEntidade(this.estado, ev.ajuda.npcId);
    if (!npc || !vivo(npc)) return;
    const regiao = this.regiaoDe(npc);
    const id = regiao && vilaResponsavel(this.reino, regiao.id);
    const vila = id && this.reino.regioes.find(r => r.id === id)?.vila;
    if (!id || !vila) return;
    const desde = ev.tick - ticksDe(this.ctx.balance.combate.janelaParticipacaoS * 1000);
    const autores = new Set(ev.ajuda.autores);
    for (const [autor, tick] of this.curasNpc.get(npc) ?? []) if (tick >= desde) autores.add(autor);
    for (const autor of autores) {
      const p = this.presencas.get(autor);
      if (!p || npc.participacao.some(g => g.tick >= desde && autorDaAjuda(this.estado, g.id)?.id === autor)) continue;
      const ajudas = p.ficha.ajudasNpc ??= {};
      ajudas[id] = (ajudas[id] ?? 0) + 1;
      npc.obrigadoAteTick = this.estado.tick + ticksDe(3000);
      const s = this.sessaoDaIdentidade(p.identidade);
      if (!s) continue;
      this.avisar(s, { tipo: 'ajudaNpc', vila: vila.nome, pontos: 1 / AJUDAS_POR_PONTO });
      this.informarVilas(s, p);
    }
  }

  protected cobraEntrada(ficha: FichaDoMundo, regiao: string): boolean {
    return entradaVila(this.reino, regiao, ficha, this.opcoesMundo.agora(), this.ctx.balance.mundo).ouro > 0;
  }

  protected chegadaDaCidade(ponto: Celula | null, ficha?: FichaDoMundo, visita?: string): Celula | null {
    if (!ponto) return ponto;
    const v = this.ctx.fase.refugios?.find(r => r.vila && Math.hypot(r.x - ponto.x, r.y - ponto.y) <= r.raio);
    if (!v?.regiao || v.regiao === visita) return ponto;
    return (ficha ? this.cobraEntrada(ficha, v.regiao) : portoesFechados(this.ctx, v)) ? pontoDoPortao(v) : ponto;
  }

  protected protegerChegada(e: Entidade, c: Celula): void {
    delete e.nascimentoNoPortao;
    if (this.ctx.fase.refugios?.some(r => r.vila && portoesFechados(this.ctx, r) && pontoDoPortao(r).x === c.x && pontoDoPortao(r).y === c.y)) e.nascimentoNoPortao = { ...c };
  }

  protected registrarMorteNpc(npc: { autor: string; x: number; y: number }): void {
    if (!pvpEm(this.ctx.modo, npc)) return;
    const r = this.regiaoDe(npc);
    const p = this.presencas.get(npc.autor);
    if (!r || !p || !this.reino.perigos[r.perigo].pvp) return;
    const dividas = p.ficha.penalidadesNpc ??= {};
    dividas[r.id] = (dividas[r.id] ?? 0) + 1;
    const s = this.sessaoDaIdentidade(p.identidade);
    if (!s) return;
    const id = vilaResponsavel(this.reino, r.id);
    const vila = this.reino.regioes.find(g => g.id === id)?.vila?.nome;
    this.avisar(s, { tipo: 'perdaReputacao', regiao: r.nome, ...(vila && { vila }) });
    this.informarVilas(s, p);
  }

  protected informarVilas(s: Sessao, p: Presenca): void {
    const agora = this.opcoesMundo.agora();
    const entradas = this.reino.regioes.filter(r => r.vila).map(r =>
      entradaVila(this.reino, r.id, p.ficha, agora, this.ctx.balance.mundo, p.visita));
    this.portoesPorJogador.set(s.entidadeId, entradas.filter(a => a.ouro > 0).map(a => a.regiao));
    p.proximoVencimento = Math.min(...entradas.flatMap(a => a.passeAte ? [a.passeAte] : []));
    p.passes = p.ficha.passesReais;
    this.avisar(s, { tipo: 'acessoVilas', entradas });
  }

  private juntoDoGuarda(e: Entidade, regiao: string): boolean {
    const pos = celulaOcupada(e);
    return vivo(e) && this.estado.objetos.some(o => o.tipo === 'npc' && o.ref === 'guarda' &&
      o.itemId === regiao && chebyshev(pos, o) <= ALCANCE_GUARDA);
  }

  protected falarComGuarda(s: Sessao, e: Entidade, p: Presenca, regiao: string): void {
    if (!this.juntoDoGuarda(e, regiao)) return;
    const entrada = entradaVila(this.reino, regiao, p.ficha, this.opcoesMundo.agora(), this.ctx.balance.mundo, p.visita);
    this.avisar(s, { tipo: 'guarda', entrada });
  }

  protected pagarEntrada(s: Sessao, e: Entidade, p: Presenca, regiao: string, oferta: number): void {
    if (!e.bolsa || !this.juntoDoGuarda(e, regiao)) {
      this.avisar(s, { tipo: 'recusa', motivo: 'longe' });
      return;
    }
    const { ouro } = entradaVila(this.reino, regiao, p.ficha, this.opcoesMundo.agora(), this.ctx.balance.mundo, p.visita);
    if (ouro !== oferta || !ouro) {
      this.informarVilas(s, p);
      if (ouro) this.falarComGuarda(s, e, p, regiao);
      return;
    }
    if (e.bolsa.ouro < ouro) { this.avisar(s, { tipo: 'recusa', motivo: 'sem_ouro' }); return; }
    e.bolsa.ouro -= ouro;
    p.visita = regiao;
    this.informarVilas(s, p);
  }

  protected conferirVilas(s: Sessao, e: Entidade, p: Presenca): void {
    const visita = p.visita;
    const venceu = p.proximoVencimento !== Infinity && (p.proximoVencimento ?? 0) <= this.opcoesMundo.agora();
    const recebeu = p.passes !== p.ficha.passesReais;
    if (recebeu) this.avisar(s, { tipo: 'recompensa', nome: 'Passe livre no reino por 365 dias do jogo', itens: [] });
    for (const v of this.ctx.fase.refugios ?? []) {
      if (!v.vila || !v.regiao) continue;
      if (visita === v.regiao && (e.morto || distanciaAoMuro(v, e.px, e.py) > 5)) delete p.visita;
      if (Math.abs(e.px - v.x) > v.raio || Math.abs(e.py - v.y) > v.raio || e.morto) continue;
      if (distanciaAoMuro(v, e.px, e.py) >= -1.5) continue;
      // Quem já entrou pode terminar a visita. Saltos e deslocamentos instantâneos também respeitam o muro.
      if (venceu && !this.portoesPorJogador.get(e.id)?.includes(v.regiao) && this.cobraEntrada(p.ficha, v.regiao)) p.visita = v.regiao;
      if (!recebeu && this.portoesPorJogador.get(e.id)?.includes(v.regiao)) this.levar(e, pontoDoPortao(v));
    }
    if (visita !== p.visita || venceu || recebeu) this.informarVilas(s, p);
  }

  private ultimaConsulta: { ate: number; medias: MediaRegional[] } | undefined;

  /** A leitura é compartilhada pela sala, sem recalcular por jogador ou a cada tique. */
  protected informarNiveis(s: Sessao) {
    const agora = this.opcoesMundo.agora();
    if (!this.ultimaConsulta || agora >= this.ultimaConsulta.ate) {
      const medias = mediasRegionais([this.estado, ...this.populacoesAdormecidas()], e => this.regiaoDe(e));
      this.ultimaConsulta = { ate:agora + 5000, medias };
    }
    this.avisar(s, { tipo:'niveisCidades', medias:this.ultimaConsulta.medias });
  }

  protected cidadeDeRetorno(p: Presenca, destino: string): boolean {
    return destino === this.reino.inicio || destino === p.ficha.vilaSalva;
  }

  protected acampamentosDeRetorno(p: Presenca) {
    return resumoDosAcampamentos(p.ficha, this.opcoesMundo.agora(), this.ctx, this.hospedeiro(p.ficha))
      .map(({ regiao, x, y, barraca, destino, criador, nomeParty }) => ({
        destino: destino ?? (barraca ? 'barraca:' : 'acampamento:') + regiao, regiao, x, y, party: !!barraca, nome: [nomeParty, criador].filter(Boolean).join(' · '),
      }));
  }

  protected entradaDoDestino(destino: string) {
    const [tipo, id] = destino.split(':');
    if (!id || (tipo !== 'masmorra' && tipo !== 'covil')) return null;
    const entrada = estruturaDoDestino(this.reino, id);
    return entrada && destino === entrada.estrutura.destino.tipo + ':' + entrada.estrutura.destino.id ? entrada : null;
  }

  protected chegarPeloPortal(s: Sessao, p: Presenca, destino: string): void {
    const entrada = this.entradaDoDestino(destino);
    if (entrada) {
      descobrir(p.ficha, destino);
      this.trocar(s, p, destino, null, instanciaDaEntrada(entrada.estrutura, p, this.estado.tick));
    } else this.trocar(s, p, 'regiao:' + destino, null, null);
  }

  protected informarRetornos(s: Sessao, e: Entidade, p: Presenca): void {
    if (!vivo(e) || this.retornos.conjurando(e.id)) return;
    if (!e.bolsa?.mochila.some(m => m.itemId === PERGAMINHO_RETORNO && m.qtd > 0)) {
      this.avisar(s, { tipo: 'recusa', motivo: 'sem_item' });
      return;
    }
    const acampamentos = this.acampamentosDeRetorno(p).map(({ destino, regiao, party, nome }) => ({ destino, regiao, party, nome }));
    this.avisar(s, { tipo: 'destinosRetorno', central: this.reino.inicio, salva: p.ficha.vilaSalva, acampamentos });
  }

  get idLugar(): string {
    return idDoLugar(this.lugar);
  }

  protected sincronizarPortais(): void {
    sincronizarPortais(this.estado, this.ctx, this.portais, this.idLugar, this.opcoesMundo.agora(), this.opcoesMundo.instancia);
  }

  /** A ponta fica nas coordenadas da sala que a recebe. No Mundo contínuo, essa sala é o atlas inteiro. */
  protected destinoDoPortal(destino: PontaDoPortal, p: Presenca): PontaDoPortal | null {
    if (destino.lugar !== this.idLugar) return destino;
    return { ...destino, ...this.chegadaDaCidade(destino, p.ficha, p.visita) };
  }

  protected abrirPortal(s: Sessao, e: Entidade, p: Presenca, destino: PontaDoPortal): void {
    const regiao = this.regiaoDe(e);
    const lugar = regiao ? 'regiao:' + regiao.id : this.idLugar;
    const motivo = vivo(e) ? recusaDoPortal({ reino: this.reino, lugar, e, ficha: p.ficha, destino }) : 'destino_invalido';
    if (motivo) { this.avisar(s, { tipo: 'recusa', motivo }); return; }
    const entrada = destino.lugar.startsWith('regiao:') ? null : estruturaDoDestino(this.reino, destino.lugar.split(':')[1] ?? '');
    if (!entrada && !destino.lugar.startsWith('regiao:')) { this.avisar(s, { tipo: 'recusa', motivo: 'destino_invalido' }); return; }
    const instancia = entrada && instanciaDaEntrada(entrada.estrutura, p, this.estado.tick);
    const ponta = entrada ? { ...destino, entrada: true, ...(instancia && { instancia }) } : this.destinoDoPortal(destino, p);
    if (!ponta) { this.avisar(s, { tipo: 'recusa', motivo: 'destino_invalido' }); return; }
    // No atlas ambas as pontas passam a ter o mesmo id de lugar.
    const alvo = entrada ? null : this.reino.regioes.find(r => 'regiao:' + r.id === destino.lugar);
    const niveis = entrada ? niveisDoInterior(this.reino, entrada.estrutura.destino) : alvo && limitesDasCriaturas(this.reino, alvo);
    if (!regiao || !niveis) { this.avisar(s, { tipo: 'recusa', motivo: 'destino_invalido' }); return; }
    const origem = { lugar: this.idLugar, x: e.x, y: e.y, niveis: limitesDasCriaturas(this.reino, regiao) };
    gastarPortal(e);
    const fim = this.opcoesMundo.agora() + this.ctx.balance.mundo.portalTemporario.duracaoS * 1000;
    this.portais.abrir(p.identidade, p.grupo, [origem, { ...ponta, niveis }], fim, chaveDoDono(e));
    this.sincronizarPortais();
    this.avisar(s, { tipo: 'portalAberto', destino: destino.lugar, fim });
  }

  protected levar(e: Entidade, alvo: Celula): void {
    colocarEm(e, celulaDeEntrada(this.estado, this.ctx, e, alvo));
  }

  /** Na mesma sala, leva à outra ponta. Entre salas, pede a troca. */
  protected atravessar(s: Sessao, e: Entidade, p: Presenca, ref: string): void {
    const alvo = destinoDaPonta(this.portais, ref, p.identidade, p.grupo, this.opcoesMundo.agora());
    if (typeof alvo === 'string') { this.avisar(s, { tipo: 'recusa', motivo: alvo }); return; }
    if (alvo.lugar === this.idLugar) {
      const ponto = celulaDoPortal(this.ctx, alvo);
      const chegada = this.chegadaDaCidade(ponto, p.ficha, p.visita) ?? ponto;
      this.levar(e, chegada);
      this.protegerChegada(e, chegada);
      return;
    }
    p.ficha = fichaAtualizada(p.ficha, e);
    this.trocar(s, p, alvo.lugar, alvo.entrada ? null : { x: alvo.x, y: alvo.y }, alvo.instancia ?? null);
  }
}
