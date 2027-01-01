// 16/12/2026. Os convites e placares vivem na sala. Corridas de abate leem os eventos reais.
// Os outros jogos rodam em campos privados, usando os mesmos comandos e o terreno da região.
import { estadoPublico } from '../arena/estado-publico';
import type { Sessao } from '../arena/sala';
import type { Celula, ComandoDoTick } from '../core/comandos';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { emCombate } from '../progression/buffs';
import { pararMovimento } from '../world/movimento';
import type { MembroVisto } from './avisos';
import { CampoDesafio } from './campo-desafio';
import { isolado, pvp, type AcaoDesafio, type ErroDesafio, type FimDesafio, type PlacarDesafio } from './desafio';
import { idDoLugar } from './lugares';
import { SalaDeAcampamentos } from './sala-de-acampamentos';

interface Participante {
  s: Sessao;
  original: Entidade;
  placar: PlacarDesafio['membros'][number];
  campo?: CampoDesafio;
}

interface Desafio {
  grupo: string;
  regioes: ReadonlySet<string>;
  participantes: Participante[];
  placar: PlacarDesafio;
  campos: CampoDesafio[];
  prazo: number;
}

const jogador = (p: Participante) => p.campo?.jogador(p.original.id) ?? p.original;
const segundo = ticksDe(1000);

export abstract class SalaDeDesafios extends SalaDeAcampamentos {
  private proximoDesafio = 1;
  private readonly porMembro = new Map<string, Desafio>();
  protected emDesafio(id: string): boolean { return this.porMembro.has(id); }
  private readonly desafios = new Set<Desafio>();
  protected abstract ocupadoParaPartida(id: string): boolean;

  protected populacoesAdormecidas(): Iterable<Pick<EstadoJogo, 'entidades' | 'respawns'>> { return []; }

  protected pontoDaParty(e: Entidade): Celula { return { x: e.x, y: e.y }; }

  situacaoParty(identidade: string, observador = identidade): MembroVisto['atual'] {
    const s = this.sessaoDaIdentidade(identidade);
    if (!s?.conectada) return undefined;
    // O restante da party vê a posição real de quem está num campo privado, sem revelar a busca ou o PvP.
    const mesmaPartida = s.partida && this.sessaoDaIdentidade(observador)?.partida === s.partida;
    const e = buscarEntidade(mesmaPartida && s.partida ? s.partida : this.estado, s.entidadeId);
    if (!e) return undefined;
    const regiao = this.regiaoDe(e);
    return { id: e.id, hp: e.hp, hpMax: e.hpMax, nivel: e.nivel, ...this.pontoDaParty(e),
      lugar: regiao ? 'regiao:' + regiao.id : idDoLugar(this.lugar) };
  }

  private dentro(d: Desafio, ponto: Celula): boolean {
    const id = this.regiaoDe(ponto)?.id;
    return !!id && d.regioes.has(id);
  }

  private separados(d: Desafio): boolean {
    const limite = this.ctx.balance.mundo.desafios.distanciaPvp;
    const vivos = d.participantes.map(jogador).filter(vivo);
    return pvp(d.placar.regras) && vivos.some(a => vivos.some(b => Math.hypot(a.px - b.px, a.py - b.py) >= limite));
  }

  private conferir(d: Desafio): FimDesafio | undefined {
    for (const p of d.participantes) {
      if (!p.s.conectada || !this.sessoes.has(p.s.sessaoId) || this.presencas.get(p.original.id)?.grupo !== d.grupo) return 'cancelado';
      if (d.placar.fase === 'convite' && !vivo(p.original)) return 'cancelado';
      if (!this.dentro(d, jogador(p))) return 'regiao';
    }
    if (this.separados(d)) return 'distancia';
    return undefined;
  }

  protected acaoDesafio(s: Sessao, acao: AcaoDesafio): void {
    const erro = (motivo: ErroDesafio) => { this.avisar(s, { tipo: 'erroDesafio', motivo }); };
    if (acao.op === 'convidar') {
      const grupo = this.presencas.get(s.entidadeId)?.grupo;
      if (!grupo || acao.convidados.includes(s.entidadeId)) { erro('indisponivel'); return; }
      const participantes: Participante[] = [];
      const ids = [s.entidadeId, ...acao.convidados];
      const sessoes = new Map([...this.sessoes.values()].map(m => [m.entidadeId, m]));
      for (const id of ids) {
        const sessao = sessoes.get(id), e = buscarEntidade(this.estado, id);
        if (!sessao?.conectada || !e || !vivo(e) || this.presencas.get(id)?.grupo !== grupo) { erro('indisponivel'); return; }
        if (this.porMembro.has(id)) { erro('ocupado'); return; }
        participantes.push({ s: sessao, original: e, placar: { id, nome: e.nome, vivo: true, aceitou: id === s.entidadeId, pontos: 0 } });
      }
      const autor = participantes[0];
      const regiao = autor && this.regiaoDe(autor.original);
      if (!regiao) { erro('indisponivel'); return; }
      const d: Desafio = { grupo, participantes, regioes: new Set([regiao.id]), campos: [],
        prazo: this.estado.tick + this.ctx.balance.mundo.grupo.conviteS * segundo,
        placar: { id: this.proximoDesafio++, regras: acao.regras, regiao: regiao.nome,
          membros: participantes.map(p => p.placar), fase: 'convite', vencedores: [] } };
      const fim = this.conferir(d);
      if (fim) { erro(fim === 'distancia' ? 'distancia' : 'indisponivel'); return; }
      for (const id of ids) this.porMembro.set(id, d);
      this.desafios.add(d);
      this.publicar(d);
      return;
    }
    const d = this.porMembro.get(s.entidadeId);
    const p = d?.participantes.find(x => x.s === s);
    if (!d || !p || d.placar.id !== acao.id) { erro('indisponivel'); return; }
    if (acao.op === 'sair') { this.encerrar(d, 'cancelado'); return; }
    if (acao.op === 'renovar') {
      if (!p.campo?.renovar(jogador(p))) { erro('longe'); return; }
      this.publicar(d);
      return;
    }
    if (d.placar.fase !== 'convite' || p.placar.aceitou) return;
    const fim = this.conferir(d);
    if (fim) { this.encerrar(d, fim); return; }
    p.placar.aceitou = true;
    if (d.participantes.every(x => x.placar.aceitou)) this.iniciar(d);
    else this.publicar(d);
  }

  private iniciar(d: Desafio): void {
    const r = d.placar.regras, agora = this.estado.tick;
    if (isolado(r)) {
      if (d.participantes.some(p => this.ocupadoParaPartida(p.original.id) || p.original.interacao ||
        emCombate(this.estado, this.ctx, p.original))) { this.encerrar(d, 'ocupado'); return; }
      const grupos = r.modo === 'caca' ? d.participantes.map(p => [p]) : [d.participantes];
      const dentro = (p: Celula) => this.dentro(d, p);
      const fontes = [this.estado, ...this.populacoesAdormecidas()];
      const monstros = fontes.flatMap(b => b.entidades.filter(e =>
        e.controlador === 'ia' && e.equipe === 'inimigos' && !e.invocacao && !e.criatura?.donoId && vivo(e) && dentro(e)));
      const respawns = fontes.flatMap(b => b.respawns.filter(dentro));
      // Prepara todos antes de mudar uma única sessão. A presa pertence só ao caçador.
      for (const grupo of grupos) {
        const chave = ['desafio', d.placar.id, agora, d.campos.length].join('-');
        const campo = new CampoDesafio(this.ctx, agora, r, grupo.map(p => p.original), dentro, chave);
        campo.povoar(monstros, respawns, this.estado.proximoId);
        if (!campo.preparar()) { this.encerrar(d, 'espaco'); return; }
        d.campos.push(campo);
        for (const p of grupo) p.campo = campo;
      }
      for (const p of d.participantes) {
        if (!p.campo) continue;
        pararMovimento(p.original);
        p.s.partida = p.campo.estado;
        this.mudarDePartida(p.s);
      }
    }
    d.placar.fase = 'jogando';
    const segundos = r.modo === 'tempo' ? r.segundos : r.modo === 'npc' || r.modo === 'acampamento'
      ? this.ctx.balance.mundo.desafios.defesaS : 0;
    d.prazo = segundos ? agora + segundos * segundo : Infinity;
    this.publicar(d);
  }

  private publicar(d: Desafio): void {
    const segundos = Math.max(0, Math.ceil((d.prazo - this.estado.tick) / segundo));
    for (const p of d.participantes) {
      const e = jogador(p), defesa = p.campo?.defesa(e), alvo = p.campo?.alvo ?? p.campo?.protegido;
      const pista = alvo && vivo(alvo) && { dx: alvo.x - e.x, dy: alvo.y - e.y };
      this.avisar(p.s, { tipo: 'desafio', placar: { ...d.placar, ...(Number.isFinite(segundos) && { segundos }),
        ...(defesa && { defesa }), ...(pista && { pista }) } });
    }
  }

  protected interromperDesafio(id: string): void {
    const d = this.porMembro.get(id);
    if (d) this.encerrar(d, 'cancelado');
  }

  private encerrar(d: Desafio, fim: FimDesafio, vencedores: string[] = []): void {
    d.placar.fase = 'fim';
    d.placar.fim = fim;
    d.placar.vencedores = vencedores;
    this.publicar(d);
    this.desafios.delete(d);
    for (const p of d.participantes) {
      this.porMembro.delete(p.original.id);
      if (p.s.partida) {
        delete p.s.partida;
        this.mudarDePartida(p.s);
      }
    }
  }

  private classificar(d: Desafio): void {
    const pontos = Math.max(...d.placar.membros.map(m => m.pontos));
    const lideres = d.placar.membros.filter(m => m.pontos === pontos).map(m => m.id);
    this.encerrar(d, lideres.length === 1 ? 'vitoria' : 'empate', lideres);
  }

  private apurar(d: Desafio): void {
    const r = d.placar.regras;
    const fim = this.conferir(d);
    if (fim) { this.encerrar(d, fim); return; }
    if (d.placar.fase === 'convite') {
      if (this.estado.tick >= d.prazo) { this.encerrar(d, 'expirou'); return; }
      if (this.estado.tick % segundo === 0) this.publicar(d);
      return;
    }
    let mudou = false;
    for (const p of d.participantes) {
      const e = jogador(p), m = p.placar;
      if (m.vivo !== vivo(e)) { m.vivo = vivo(e); mudou = true; }
      for (const ev of p.campo?.eventos ?? this.eventosDoTick) {
        if (ev.t === 'bauAberto' && r.modo === 'baus' && ev.id === e.id &&
          p.campo && ev.objetoId.startsWith(p.campo.chave + '-bau-')) {
          m.pontos++;
          mudou = true;
        }
        if (r.modo === 'baus' || pvp(r)) continue;
        if (ev.t !== 'morreu' || !ev.preset || ev.creditado !== e.id || ev.x === undefined || ev.y === undefined ||
          !this.dentro(d, { x: ev.x, y: ev.y })) continue;
        if (r.modo === 'caca' && ev.id !== p.campo?.alvo?.id) continue;
        m.pontos++;
        mudou = true;
      }
    }
    const vivos = d.participantes.filter(p => p.placar.vivo);
    if (pvp(r)) {
      const times = new Set(vivos.map(p => jogador(p).equipe));
      if (times.size === 0) { this.encerrar(d, 'empate'); return; }
      if (times.size === 1) { this.encerrar(d, 'vitoria', d.participantes.filter(p => times.has(jogador(p).equipe)).map(p => p.original.id)); return; }
    } else if (r.modo === 'npc' || r.modo === 'acampamento') {
      const a = d.campos[0]?.protegido;
      if (!a || !vivo(a) || !vivos.length || !this.dentro(d, a)) { this.encerrar(d, 'derrota'); return; }
      if (this.estado.tick >= d.prazo) { this.encerrar(d, 'vitoria', d.placar.membros.map(m => m.id)); return; }
    } else if (r.modo === 'tempo') {
      if (this.estado.tick >= d.prazo) { this.classificar(d); return; }
    } else {
      const meta = 'meta' in r ? r.meta : 1;
      if (d.placar.membros.some(m => m.pontos >= meta)) { this.classificar(d); return; }
      if (r.modo === 'baus' && d.placar.membros.reduce((n, m) => n + m.pontos, 0) >= r.total) { this.classificar(d); return; }
      if (r.modo === 'baus' && !vivos.length) { this.encerrar(d, 'derrota'); return; }
      if (r.modo === 'caca' && !vivos.some(p => p.campo?.alvo && vivo(p.campo.alvo))) { this.encerrar(d, 'derrota'); return; }
    }
    if (mudou || this.estado.tick % segundo === 0) this.publicar(d);
  }

  protected override simularTick(comandos: ComandoDoTick[], dtMs: number): void {
    if (!this.desafios.size) { super.simularTick(comandos, dtMs); return; }
    const privados = new Set<string>();
    for (const d of this.desafios) {
      for (const campo of d.campos) {
        const ids = new Set(campo.jogadores.map(e => e.id));
        for (const id of ids) privados.add(id);
        if (this.estado.tick % segundo === 0 && campo.jogadores[0]) {
          const regiao = this.regiaoDe(campo.jogadores[0]);
          if (regiao) campo.conferirNoite(this.ctx, regiao, this.opcoesMundo.agora());
        }
        campo.ctx.modo.dia = this.ctx.modo.dia ?? false;
        campo.tick(comandos.filter(c => ids.has(c.entidadeId)), dtMs);
        // Derrotas no campo não disparam a tela de renascimento do Mundo.
        const eventos = campo.eventos.filter(ev => ev.t !== 'morreu' || !ids.has(ev.id));
        if (eventos.length) for (const p of d.participantes) if (p.campo === campo)
          this.enviarPara(p.s, { t: 'eventos', tick: campo.estado.tick, eventos });
      }
    }
    if (privados.size) {
      // Os originais ficam reservados para os checkpoints, fora de IA, colisão, dano e coleta.
      const suspensos = this.estado.entidades.filter(e => privados.has(e.id) || (e.invocacao && privados.has(e.invocacao.donoId)));
      const fora = new Set(suspensos);
      this.estado.entidades = this.estado.entidades.filter(e => !fora.has(e));
      try { super.simularTick(comandos.filter(c => !privados.has(c.entidadeId)), dtMs); }
      finally {
        // A magia do jogador ausente acaba nesse tick. Só restaure o corpo se a Forja ainda o mantiver.
        for (const e of suspensos) {
          if (e.invocacao?.golem && !this.estado.encantos?.some(c => c.tipo === 'golem' && c.corpoId === e.id)) continue;
          this.estado.entidades.push(e);
        }
      }
    } else super.simularTick(comandos, dtMs);
    for (const d of this.desafios) this.apurar(d);
  }

  protected override visaoDe(s: Sessao, publico: EstadoJogo): EstadoJogo {
    if (s.partida) {
      const campo = this.porMembro.get(s.entidadeId)?.participantes.find(p => p.s === s)?.campo;
      const e = buscarEntidade(s.partida, s.entidadeId);
      const visao = super.visaoDe(s, estadoPublico(s.partida));
      visao.objetos = visao.objetos.filter(o => campo && e && campo.visivel(e, o));
      return visao;
    }
    if (!this.desafios.size) return super.visaoDe(s, publico);
    const participa = (id: string) => !!this.porMembro.get(id)?.campos.length;
    return super.visaoDe(s, { ...publico, entidades: publico.entidades.filter(e => !participa(e.invocacao?.donoId ?? e.id)) });
  }
}
