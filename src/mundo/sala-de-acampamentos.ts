import { SalaArena, type Sessao, type OpcoesSala } from '../arena/sala';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import type { Celula, EntidadeId } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { celulaDeEntrada, colocarEm } from '../coop/sala-campanha';
import { passavel } from '../world/fase';
import { pontoDoPortao } from '../world/refugio';
import { guardarItem } from '../progression/inventario';
import { chaveDoDono } from './objetos-mundo';
import { depositarNoBanco } from './banco';
import { destinarDropDoSelo, largarDropDoSelo } from './loot-de-selo';
import { calendarioDaVila } from './ciclo';
import { aliadoDoEscudo, manterDefesa, mexerNaFila, seloAtual } from './selos';
import { atingirDefesa, defenderAcampamento, simularAusencia } from './saques';
import { acenderAcampamento, montarAcampamento, donoDoAcampamento } from './acampamento';
import { acampamentoValido, acampamentosValidos, type CaixaAberta, avisoDaCaixa, garantirAcampamento, registrarAcampamentos } from './acampamento-sala';
import type { RegiaoDoMundo } from './reino';
import type { Balcao } from './balcao';
import type { AcaoDoMundo } from './acoes';
import type { AvisoDoMundo } from './avisos';
import type { Lugar } from './lugares';
import type { FichaDoMundo } from './ficha-mundo';
import type { Presenca, OpcoesSalaMundo } from './sala-mundo';

export interface RegistroDeAcampamentos {
  identidade: string;
  ficha: FichaDoMundo;
  salas: Map<string, symbol>;
  ultimoCheckpoint?: string;
}

export abstract class SalaDeAcampamentos extends SalaArena {
  protected proximoCheckpoint: number;
  private readonly chaveDaSala = Symbol();
  private readonly acampados: Map<string, RegistroDeAcampamentos>;
  protected readonly caixaSelecionada = new Map<string, { dono: string; objetoId: string; compartilhada: boolean }>();
  protected readonly presencas = new Map<EntidadeId, Presenca>();

  constructor(ctx: ContextoSimulacao, opcoes: OpcoesSala, estado: EstadoJogo, readonly lugar: Lugar, protected readonly opcoesMundo: OpcoesSalaMundo) {
    super(ctx, opcoes, estado);
    this.proximoCheckpoint = ticksDe(ctx.balance.mundo.checkpointS * 1000);
    this.acampados = opcoesMundo.acampados ?? new Map<string, RegistroDeAcampamentos>();
  }

  protected restaurarDoJogador(ficha: FichaDoMundo, e: Entidade, identidade: string): void {
    const dono = chaveDoDono(e), anterior = this.acampados.get(dono);
    if (anterior) {
      const ativos = acampamentosValidos(anterior.ficha, this.opcoesMundo.agora());
      delete ficha.acampamento;
      ficha.acampamentos = ativos;
    }
    const registro = { identidade, ficha, salas: anterior?.salas ?? new Map<string, symbol>() };
    for (const a of acampamentosValidos(ficha, this.opcoesMundo.agora())) {
      if (this.lugar.tipo === 'mundo' || (this.lugar.tipo === 'regiao' && this.lugar.regiao.id === a.regiao)) registro.salas.set(a.regiao, this.chaveDaSala);
    }
    if (ficha.acampamento) this.acampados.set(dono, registro);
    this.garantirAcampamentoDe(ficha, dono); // D-178
  }

  nivelAtual(identidade: string): number | undefined {
    const s = this.sessaoDaIdentidade(identidade);
    return s && buscarEntidade(this.estado, s.entidadeId)?.nivel;
  }

  private nivelDoAcampamento(identidade: string): number | undefined {
    if (this.opcoesMundo.nivelDoAcampamento) return this.opcoesMundo.nivelDoAcampamento(identidade);
    const sessao = this.sessaoDaIdentidade(identidade);
    const dono = sessao && buscarEntidade(this.estado, sessao.entidadeId);
    if (!dono?.grupo) return dono?.nivel;
    const membros = this.estado.entidades.filter(e => e.controlador !== 'ia' && e.grupo === dono.grupo);
    return membros.reduce((soma, e) => soma + e.nivel, 0) / membros.length;
  }

  protected acaoDeAcampamento(s: Sessao, e: Entidade, p: Presenca, b: Balcao | null, acao: Extract<AcaoDoMundo, { a: 'acampar' | 'manter' | 'fila' }>): void {
    switch (acao.a) {
      case 'acampar': {
        const eventos: EventoSimulacao[] = [];
        if (!vivo(e) || !this.regiaoDe(e) || !montarAcampamento(this.estado, this.ctx, e, chaveDoDono(e), eventos, this.nivelDoAcampamento(p.identidade))) {
          this.avisar(s, { tipo: 'recusa', motivo: 'destino_invalido' });
          break;
        }
        this.registrarMontagem(eventos);
        const dono = chaveDoDono(e), regiao = this.regiaoDe(e);
        const salas = this.acampados.get(dono)?.salas ?? new Map<string, symbol>();
        if (regiao) salas.set(regiao.id, this.chaveDaSala);
        this.acampados.set(dono, { identidade: p.identidade, ficha: p.ficha, salas });
        this.avisarAcampamentos(s, p);
        break;
      }
      case 'manter': {
        const acesso = this.acessoCaixa(e);
        if (!acesso?.propria || !b) break;
        const trocaDeBau = acao.recurso === 'pessoal' || acao.recurso === 'party';
        if (acesso.totem ? trocaDeBau : !trocaDeBau) break;
        const a = acesso.a;
        if (acao.recurso === 'acender' || acao.recurso === 'recolher') {
          const fogo = this.estado.objetos.find(o => o.tipo === 'fogueira' && this.regiaoDe(o)?.id === a.regiao && donoDoAcampamento(o) === chaveDoDono(e));
          if (!fogo) break;
          const eventos: EventoSimulacao[] = [];
          if (acao.recurso === 'acender') {
            if (!acenderAcampamento(this.estado, this.ctx, fogo, eventos, e)) this.avisar(s, { tipo: 'recusa', motivo: 'sem_item' });
          } else if (fogo.valor !== 0 && fogo.valor <= this.estado.tick) {
            fogo.valor = 0;
            eventos.push({ t: 'fogueiraRecolhida', tick: this.estado.tick, dono: chaveDoDono(e), x: fogo.x, y: fogo.y });
          }
          this.registrarMontagem(eventos);
        } else if (acao.recurso === 'party' && (e.grupo || a.compartilhado)) {
          if (e.grupo && a.compartilhado?.grupo !== e.grupo && !a.compartilhado?.bau.itens.length) a.compartilhado = { grupo: e.grupo, usuarios: [chaveDoDono(e)], bau: { itens: [], ouro: 0 } };
          acesso.compartilhada = true;
        } else if (acao.recurso === 'pessoal') acesso.compartilhada = false;
        else if (!manterDefesa(b, a, acao.recurso)) this.avisar(s, { tipo: 'recusa', motivo: 'sem_item' });
        const selecao = this.caixaSelecionada.get(e.id);
        if (selecao) selecao.compartilhada = acesso.compartilhada;
        this.avisar(s, avisoDaCaixa(b, acesso));
        break;
      }
      // 04/12/2026: reordenar ou apagar um selo da fila, só pelo totem do próprio acampamento.
      case 'fila': {
        const acesso = this.acessoCaixa(e);
        if (!acesso?.propria || !acesso.totem || !b) break;
        if (!mexerNaFila(b, acesso.a, acao.i, acao.tipo, acao.op === 'mover' ? acao.para : 'remover')) this.avisar(s, { tipo: 'recusa', motivo: 'destino_invalido' });
        this.avisar(s, avisoDaCaixa(b, acesso));
        break;
      }
    }
  }

  // O atlas contínuo resolve a região pela posição.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected regiaoDe(_p: { x: number; y: number }): RegiaoDoMundo | null {
    return this.lugar.tipo === 'regiao' ? this.lugar.regiao : null;
  }

  /** D-178: quem entra encontra a fogueira do acampamento dele, se for aqui. */
  protected garantirAcampamentoDe(ficha: FichaDoMundo, dono: string): void {
    if (this.lugar.tipo === 'regiao') garantirAcampamento(this.estado, this.ctx, ficha, this.lugar.regiao.id, dono, this.opcoesMundo.agora());
  }

  /** D-178: a fogueira acesa neste tique vai para a ficha do dono. */
  restaurarAcampamentosDaSala(): void {
    for (const [dono, registro] of this.acampados) {
      const ativos = acampamentosValidos(registro.ficha, this.opcoesMundo.agora());
      const locais = ativos.filter(a => !registro.salas.has(a.regiao) && (this.lugar.tipo === 'mundo' || (this.lugar.tipo === 'regiao' && this.lugar.regiao.id === a.regiao)));
      for (const a of locais) registro.salas.set(a.regiao, this.chaveDaSala);
      if (locais[0]) this.garantirAcampamentoDe({ ...registro.ficha, acampamento: locais[0], acampamentos: locais.slice(1) }, dono);
    }
  }

  liberarAcampamentosDaSala(): void {
    for (const registro of this.acampados.values()) {
      let mudou = false;
      for (const [regiao, sala] of registro.salas) {
        if (sala !== this.chaveDaSala) continue;
        registro.salas.delete(regiao);
        mudou = true;
      }
      if (mudou) this.opcoesMundo.gravarAcampamentosAusentes?.(registro);
    }
  }

  protected registrarAcampamentosDoTick(): void { this.registrarMontagem(this.eventosDoTick); }

  protected override transmitirEventos(lista: EventoSimulacao[]): void {
    if (!lista.some(ev => ev.t === 'itemDoSelo')) {
      super.transmitirEventos(lista);
      return;
    }
    const publicos: EventoSimulacao[] = [];
    const agora = this.opcoesMundo.agora();
    for (const ev of lista) {
      if (ev.t !== 'itemDoSelo') { publicos.push(ev); continue; }
      const fogo = this.estado.objetos.find(o => o.objetoId === ev.objetoId && o.tipo === 'fogueira');
      const regiao = fogo && this.regiaoDe(fogo);
      const registro = fogo && this.acampados.get(donoDoAcampamento(fogo));
      const a = registro && regiao && registro.salas.get(regiao.id) === this.chaveDaSala ? acampamentoValido(registro.ficha, agora, regiao.id) : null;
      const sobra = a ? destinarDropDoSelo(a, this.ctx, ev, agora) : { ...ev, ateMs: null };
      if (sobra && !largarDropDoSelo(this.estado, this.ctx, ev, sobra, agora, publicos) && a) (a.dropsNoChao ??= []).push(sobra);
    }
    if (publicos.length) super.transmitirEventos(publicos);
  }

  protected registrarMontagem(eventos: typeof this.eventosDoTick): void {
    if (this.lugar.tipo === 'regiao') registrarAcampamentos(eventos, this.lugar.regiao.id, (d) => this.fichaDoDono(d), this.opcoesMundo.agora(), this.estado.tick, this.ctx);
  }

  protected avisarAcampamentos(s: Sessao, p: Presenca): void {
    const pontos = acampamentosValidos(p.ficha, this.opcoesMundo.agora()).map(({ regiao, x, y }) => ({ regiao, x, y }));
    this.avisar(s, { tipo: 'acampamentos', regioes: pontos.map(a => a.regiao), pontos });
  }

  protected acessoCaixa(e: Entidade): CaixaAberta | null {
    const sel = this.caixaSelecionada.get(e.id);
    if (!vivo(e) || !sel) return null;
    const caixa = this.estado.objetos.find(o => o.objetoId === sel.objetoId && (o.tipo === 'caixa_acampamento' || o.tipo === 'totem_acampamento'));
    if (!caixa || Math.max(Math.abs(e.x - caixa.x), Math.abs(e.y - caixa.y)) > this.ctx.balance.economia.alcanceInteracao) return null;
    const regiao = this.regiaoDe(caixa);
    if (!regiao) return null;
    const f = this.fichaDoDono(sel.dono);
    const a = f && acampamentoValido(f, this.opcoesMundo.agora(), regiao.id);
    if (!a) return null;
    const registro = this.acampados.get(sel.dono);
    if (registro?.salas.get(regiao.id) !== this.chaveDaSala) return null;
    const propria = sel.dono === chaveDoDono(e);
    if (!propria && caixa.tipo === 'totem_acampamento') return null;
    if (!propria && (!sel.compartilhada || !e.grupo || a.compartilhado?.grupo !== e.grupo)) return null;
    if (sel.compartilhada && !a.compartilhado) return null;
    if (sel.compartilhada && a.compartilhado && !a.compartilhado.usuarios.includes(chaveDoDono(e))) a.compartilhado.usuarios.push(chaveDoDono(e));
    return { a, propria, compartilhada: sel.compartilhada, totem: caixa.tipo === 'totem_acampamento' };
  }

  protected chegadaDaCidade(ponto: Celula | null): Celula | null {
    if (!ponto || !this.ctx.modo.vilasFechadas) return ponto;
    const v = this.ctx.fase.refugios?.find(r => r.vila && Math.hypot(r.x - ponto.x, r.y - ponto.y) <= r.raio);
    return v ? pontoDoPortao(v) : ponto;
  }

  protected protegerChegada(e: Entidade, c: Celula): void {
    delete e.nascimentoNoPortao;
    if (this.ctx.modo.vilasFechadas && this.ctx.fase.refugios?.some(r => r.vila && pontoDoPortao(r).x === c.x && pontoDoPortao(r).y === c.y)) e.nascimentoNoPortao = { ...c };
  }

  protected sincronizarCalendario(): void {
    const agora = this.opcoesMundo.agora(), c = calendarioDaVila(agora, this.ctx.balance.mundo.ciclo);
    const fechando = c.fechada && !this.ctx.modo.vilasFechadas;
    this.ctx = { ...this.ctx, modo: { ...this.ctx.modo, vilasFechadas: c.fechada, amanhecerTick: this.estado.tick + ticksDe(c.amanhecer - agora) } };
    for (const v of this.ctx.fase.refugios ?? []) {
      if (!v.vila) continue;
      const portao = pontoDoPortao(v);
      for (const e of this.estado.entidades) {
        if (!vivo(e)) continue;
        if (e.controlador !== 'ia' || e.invocacao) {
          if (fechando && Math.hypot(v.x - e.x, v.y - e.y) <= v.raio) colocarEm(e, celulaDeEntrada(this.estado, this.ctx, e, portao));
          continue;
        }
        if (Math.abs(e.x - portao.x) > 8 || Math.hypot(e.px - portao.x, e.py - portao.y) > 8) continue;
        for (let i = 0; i < 32; i++) {
          const ang = i * Math.PI / 16;
          const x = portao.x + Math.round(10 * Math.sin(ang)), y = portao.y + Math.round(10 * Math.cos(ang));
          if (!passavel(this.ctx.fase, x, y) || Math.hypot(x - v.x, y - v.y) <= v.raio) continue;
          colocarEm(e, { x, y });
          break;
        }
      }
    }
  }

  protected pedraDaAbertura(e: Entidade, f: FichaDoMundo): void {
    const c = calendarioDaVila(this.opcoesMundo.agora(), this.ctx.balance.mundo.ciclo);
    if (f.ultimaAbertura === undefined && c.fechada) { f.ultimaAbertura = c.abertura; return; }
    if (f.ultimaAbertura !== undefined && f.ultimaAbertura >= c.abertura) return;
    const item = this.ctx.conteudo.itens.get('pergaminho_retorno');
    if (!item || !e.bolsa) return;
    const quantidade = Math.max(1, c.abertura - (f.ultimaAbertura ?? c.abertura));
    if (!guardarItem(e.bolsa, item, quantidade, this.ctx.balance.inventario)) {
      depositarNoBanco(f.banco, [{ invId: '', itemId: item.id, qtd: quantidade, ref: null }], 0);
    }
    f.ultimaAbertura = c.abertura;
  }

  protected golpearEscudo(objetoId: string, porId: string): void {
    const fogo = this.estado.objetos.find(o => o.objetoId === objetoId && o.tipo === 'fogueira');
    const ator = buscarEntidade(this.estado, porId);
    if (!fogo || !ator || ator.controlador === 'ia' || aliadoDoEscudo(this.estado, fogo, ator)) return;
    const regiao = this.regiaoDe(fogo);
    const registro = this.acampados.get(donoDoAcampamento(fogo));
    if (!regiao || !registro || registro.salas.get(regiao.id) !== this.chaveDaSala) return;
    const agora = this.opcoesMundo.agora();
    const a = acampamentoValido(registro.ficha, agora, regiao.id);
    if (!a || !fogo.protecao) return;
    const selo = seloAtual(a, agora);
    a.circulo ??= fogo.protecao.circulo ? 12 : 0;
    if (!atingirDefesa(a, selo, ator.nivel, true)) return;
    fogo.impactoRunicoTick = this.estado.tick;
    ator.agressaoAcampamento = { objetoId, tick: this.estado.tick };
    const ativo = seloAtual(a, agora);
    fogo.protecao.circulo = a.circulo > 0;
    fogo.protecao.selos = ativo ? [ativo.tipo] : [];
  }

  protected conferirDefesas(): void {
    const pulsos: typeof this.eventosDoTick = [];
    const agora = this.opcoesMundo.agora();
    for (const fogo of this.estado.objetos.filter(o => o.tipo === 'fogueira' && o.ref?.startsWith('acampamento:'))) {
      const f = this.fichaDoDono(donoDoAcampamento(fogo)), r = this.regiaoDe(fogo);
      if (!r) continue;
      const registro = this.acampados.get(donoDoAcampamento(fogo));
      const a = f && registro?.salas.get(r.id) === this.chaveDaSala && acampamentoValido(f, agora, r.id);
      if (a) {
        a.nivelFogueira ??= f.personagem.nivel;
        if (a.simuladoAteMs !== undefined && agora - a.simuladoAteMs > 2000) simularAusencia(a, agora, donoDoAcampamento(fogo), r, this.ctx, fogo);
        if (fogo.valor > this.estado.tick && a.acesoAteMs <= agora) fogo.valor = -1;
        a.nivelFogueira = this.nivelDoAcampamento(registro.identidade) ?? a.nivelFogueira;
        defenderAcampamento(this.estado, this.ctx, fogo, a, agora, pulsos, this.opcoesMundo.grupoDoAcampado?.(registro.identidade));
        if (this.estado.tick >= this.proximoCheckpoint && !this.sessaoDaIdentidade(registro.identidade)) {
          const versao = JSON.stringify([registro.ficha.acampamento, registro.ficha.acampamentos]);
          if (registro.ultimoCheckpoint !== versao) {
            registro.ultimoCheckpoint = versao;
            this.opcoesMundo.gravarAcampamentosAusentes?.(registro);
          }
        }
      }
      else this.estado.objetos = this.estado.objetos.filter(o => o.ref !== fogo.ref || this.regiaoDe(o)?.id !== r.id);
    }
    if (pulsos.length) this.transmitirEventos(pulsos);
  }

  protected fichaDoDono(dono: string): FichaDoMundo | undefined {
    return [...this.presencas].find(([id]) => { const x = buscarEntidade(this.estado, id); return x && chaveDoDono(x) === dono; })?.[1].ficha ?? this.acampados.get(dono)?.ficha;
  }

  protected avisar(s: Sessao, aviso: AvisoDoMundo): void {
    this.enviarPara(s, { t: 'mundo', aviso });
  }


  protected sessaoDaIdentidade(identidade: string): Sessao | undefined {
    for (const s of this.sessoes.values()) if (this.presencas.get(s.entidadeId)?.identidade === identidade) return s;
    return undefined;
  }
}
