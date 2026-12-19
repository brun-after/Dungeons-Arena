// 17/12/2026. A sala valida o Portal temporário pela região do personagem. O registro e a
// sincronização no chão usam a sala de cada ponta, que no Mundo contínuo é o atlas inteiro.
import { mediasRegionais, type MediaRegional } from './viagem-cidade';
import type { Sessao } from '../arena/sala';
import { celulaDeEntrada, colocarEm } from '../coop/sala-campanha';
import type { Celula } from '../core/comandos';
import { vivo, type Entidade } from '../entities/entidade';
import { RetornosDaSala } from './retorno';
import { resumoDosAcampamentos } from './painel-acampamentos';
import { descobrir, fichaAtualizada } from './ficha-mundo';
import { estruturaDoDestino } from './reino';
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
  protected destinoDoPortal(destino: PontaDoPortal): PontaDoPortal | null {
    return destino;
  }

  protected abrirPortal(s: Sessao, e: Entidade, p: Presenca, destino: PontaDoPortal): void {
    const regiao = this.regiaoDe(e);
    const lugar = regiao ? 'regiao:' + regiao.id : this.idLugar;
    const motivo = vivo(e) ? recusaDoPortal({ reino: this.reino, lugar, e, ficha: p.ficha, destino }) : 'destino_invalido';
    if (motivo) { this.avisar(s, { tipo: 'recusa', motivo }); return; }
    const entrada = destino.lugar.startsWith('regiao:') ? null : estruturaDoDestino(this.reino, destino.lugar.split(':')[1] ?? '');
    if (!entrada && !destino.lugar.startsWith('regiao:')) { this.avisar(s, { tipo: 'recusa', motivo: 'destino_invalido' }); return; }
    const instancia = entrada && instanciaDaEntrada(entrada.estrutura, p, this.estado.tick);
    const ponta = entrada ? { ...destino, entrada: true, ...(instancia && { instancia }) } : this.destinoDoPortal(destino);
    if (!ponta) { this.avisar(s, { tipo: 'recusa', motivo: 'destino_invalido' }); return; }
    gastarPortal(e);
    const fim = this.opcoesMundo.agora() + this.ctx.balance.mundo.portalTemporario.duracaoS * 1000;
    this.portais.abrir(p.identidade, p.grupo, [{ lugar: this.idLugar, x: e.x, y: e.y }, ponta], fim, chaveDoDono(e));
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
      const chegada = this.chegadaDaCidade(ponto) ?? ponto;
      this.levar(e, chegada);
      this.protegerChegada(e, chegada);
      return;
    }
    p.ficha = fichaAtualizada(p.ficha, e);
    this.trocar(s, p, alvo.lugar, alvo.entrada ? null : { x: alvo.x, y: alvo.y }, alvo.instancia ?? null);
  }
}
