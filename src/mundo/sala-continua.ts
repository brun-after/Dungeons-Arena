import { partirMercador } from './partida-mercador';
import { locaisAcessiveis, daParty, type Hospedeiro } from './painel-acampamentos';
// Marco 54 (26/11/2026, D-207): a sala do Mundo contínuo. Um canal é o atlas inteiro numa sala só
// (mundo/mundo-continuo.ts); tudo o que a sala de uma região fazia pela região dela, esta faz pela zona onde cada um
// está (mundo/zonas.ts):
// - o aviso `lugar` (nome, perigo, PvP) e a descoberta vão quando a pessoa cruza para outra zona;
// - o PvP e o loot são da zona (modo.zonas, modos/regras-por-zona.ts), e os eventos (lua sangrenta, mercador
//   errante), a noite e os focos são conferidos por zona onde há alguém;
// - a viagem para uma região (pedra de save, portal, Pedra de retorno, renascer, saída de um interior) não troca de
//   sala: só leva a pessoa (e as invocações dela) ao ponto no atlas. A ficha guarda as posições na região (como
//   antes), e a sala converte;
// - o que está longe de todo jogador hiberna (mundo/hibernacao.ts).
// Os interiores (masmorras e covis) continuam salas próprias.

import type { Celula, EntidadeId } from '../core/comandos';
import type { Conteudo } from '../core/conteudo';
import { buscarEntidade } from '../core/estado';
import { celulaDeEntrada, colocarEm } from '../coop/sala-campanha';
import type { Entidade } from '../entities/entidade';
import type { Sessao } from '../arena/sala';
import { acampamentoValido, acampamentosValidos, garantirAcampamento, registrarAcampamentos } from './acampamento-sala';
import { doAtlas, paraOAtlas } from './atlas';
import { descobrir, type FichaDoMundo } from './ficha-mundo';
import { eventoDaRegiao, type EventoAtivo } from './eventos-mundo';
import { Hibernacao } from './hibernacao';
import { celulaDoMercador } from './sala-viagem';
import { apagarFoco, focoAceso } from './focos';
import { ID_LUGAR_MUNDO } from './lugares';
import type { MundoMontado } from './mundo-continuo';
import { conferirFocosENoite } from './noite';
import { novoObjeto } from '../world/objeto-novo';
import { passavel } from '../world/fase';
import { REF_ERRANTE } from './objetos-mundo';
import { celulaDoPortal, type PontaDoPortal } from './portais-temporarios';
import { territorioDoLugar, type Reino, type RegiaoDoMundo } from './reino';
import { SalaMundo, type OpcoesSalaMundo, type Presenca } from './sala-mundo';
import { regrasDasZonas, zonaEm } from './zonas';

const PREFIXO_MERCADOR = 'evento-mercador:';

export class SalaMundoContinuo extends SalaMundo {
  private readonly mundo: MundoMontado;
  private readonly hibernacao: Hibernacao;
  /** A última zona avisada a cada sessão (por entidade). */
  private readonly zonaAvisada = new Map<EntidadeId, string | null>();
  private readonly eventos = new Map<string, EventoAtivo | null>();

  constructor(reino: Reino, conteudo: Conteudo, mundo: MundoMontado, opcoes: OpcoesSalaMundo) {
    super(reino, { tipo: 'mundo' }, conteudo, { ...opcoes, molde: mundo });
    this.mundo = mundo;
    this.hibernacao = new Hibernacao(this.ctx.balance.mundo.hibernacao);
    this.aplicarRegrasDasZonas();
    this.hibernacao.conferir(this.estado, true);
  }

  /** Quantos dormem agora (as métricas e a carga). */
  dormindo(): ReturnType<Hibernacao['dormindo']> {
    return this.hibernacao.dormindo();
  }

  protected override populacoesAdormecidas() {
    return this.hibernacao.populacoes();
  }

  /** O PvP e o loot de cada zona no modo (o loot com a lua sangrenta da zona, se houver). */
  private aplicarRegrasDasZonas(): void {
    const zonas = regrasDasZonas(this.reino, this.mundo.zonas, (id) => this.eventos.get(id)?.evento === 'lua_sangrenta', this.ctx.balance.mundo.eventos.luaLootPct);
    this.ctx = { ...this.ctx, modo: { ...this.ctx.modo, fogoAmigo: false, zonas } };
  }

  protected override pontoSino(p:{regiao:string;x:number;y:number}):Celula|null {
    const area=this.mundo.atlas.areas.get(p.regiao);
    return area?paraOAtlas(area,p.x,p.y):null;
  }
  protected override regiaoDe(p: { x: number; y: number }): RegiaoDoMundo | null {
    const id = zonaEm(this.mundo.zonas, p.x, p.y);
    return id ? (this.mundo.regioesNoAtlas.get(id) ?? null) : null;
  }

  // A flora segue o retângulo que gerou a mata, inclusive na borda ondulada entre zonas de PvP.
  protected override floraEm(p: Celula) {
    for (const [id, area] of this.mundo.atlas.areas) {
      if (p.x < area.x || p.y < area.y || p.x >= area.x + area.largura || p.y >= area.y + area.altura) continue;
      const r = this.mundo.regioesNoAtlas.get(id);
      if (r) return { bioma: r.bioma, nivel: r.nivel, origem: { x: area.x, y: area.y } };
    }
    return null;
  }

  protected override pontoDaParty(e: Entidade): Celula {
    const zona = zonaEm(this.mundo.zonas, e.x, e.y);
    const area = zona && this.mundo.atlas.areas.get(zona);
    return area ? doAtlas(area, e.x, e.y) : super.pontoDaParty(e);
  }

  protected override descreverLugar(e: Entidade | undefined): ReturnType<SalaMundo['descreverLugar']> {
    const r = e ? this.regiaoDe(e) : null;
    if (!r) return { lugar: ID_LUGAR_MUNDO, nome: this.reino.nome, perigo: 'normal', pvp: false };
    return { lugar: `regiao:${r.id}`, nome: r.nome, perigo: r.perigo, pvp: this.reino.perigos[r.perigo].pvp };
  }

  /** O acampamento fica na ficha em coordenadas da região; aqui, a fogueira vai ao atlas. */
  protected override garantirAcampamentoDe(ficha: FichaDoMundo, dono: string): void {
    const agora = this.opcoesMundo.agora();
    for (const a of acampamentosValidos(ficha, agora)) {
      const area = this.mundo.atlas.areas.get(a.regiao);
      if (area) garantirAcampamento(this.estado, this.ctx, { ...ficha, acampamentos: [], acampamento: { ...a, ...paraOAtlas(area, a.x, a.y) } }, a.regiao, dono, agora);
    }
  }

  protected override registrarMontagem(eventos: typeof this.eventosDoTick): void {
    for (const ev of eventos) {
      if (ev.t !== 'acampamentoAceso' && ev.t !== 'fogueiraRecolhida' && ev.t !== 'acampamentoMontado') continue;
      const zona = zonaEm(this.mundo.zonas, ev.x, ev.y);
      const area = zona ? this.mundo.atlas.areas.get(zona) : undefined;
      if (!zona || !area) continue;
      registrarAcampamentos([{ ...ev, ...doAtlas(area, ev.x, ev.y) }], zona, (d) => this.fichaDoDono(d), this.opcoesMundo.agora(), this.estado.tick, this.ctx);
    }
  }

  /**
   * Para uma região do atlas, a pessoa só é levada ao ponto (a chegada vem em coordenadas da região; sem ela, a pedra de
   * save dela). Para um interior, a troca de sala de sempre.
   */
  protected override trocar(s: Sessao, p: Presenca, destino: string, chegada: Celula | null, instancia: string | null): void {
    const id = destino.startsWith('regiao:') ? destino.slice('regiao:'.length) : null;
    const area = id ? this.mundo.atlas.areas.get(id) : undefined;
    const e = buscarEntidade(this.estado, s.entidadeId);
    if (!id || !area || !e) {
      super.trocar(s, p, destino, chegada, instancia);
      return;
    }
    const alvo = chegada ? paraOAtlas(area, chegada.x, chegada.y) : (this.pedraDe(id) ?? { x: area.x + (area.largura >> 1), y: area.y + (area.altura >> 1) });
    const chegadaPermitida = this.chegadaDaCidade(alvo, p.ficha, p.visita) ?? alvo;
    this.levar(e, chegadaPermitida);
    this.protegerChegada(e, chegadaPermitida);
  }

  /**
   * Onde nasce quem entra no jogo. 14/12/2026 (D-229): `nascer` é a escolha da tela (`centro`, `vila` ou
   * `acampamento:<região>`); a que não vale (o acampamento que sumiu) cai no padrão: a vila salva, ou o primeiro
   * acampamento se a vila cobra entrada. A vila paga recebe no portão sul (`chegadaDaCidade`).
   */
  chegadaInicial(ficha: FichaDoMundo, nascer?: unknown, host?: Hospedeiro): Celula | null {
    const agora = this.opcoesMundo.agora();
    if (typeof nascer === 'string' && nascer.startsWith('barraca:')) {
      const camp = locaisAcessiveis(ficha, agora, host).find(o => o.info.destino === nascer)?.a;
      if (camp) return this.chegadaNoAtlas(camp.regiao, camp);
    }
    if (nascer === 'party') {
      const camp = daParty(ficha, agora, host)?.a;
      if (camp) return this.chegadaNoAtlas(camp.regiao, camp);
    }
    if (typeof nascer === 'string' && nascer.startsWith('acampamento:')) {
      const regiao = nascer.slice('acampamento:'.length);
      const escolhido = regiao && acampamentoValido(ficha, agora, regiao);
      if (escolhido) return this.chegadaNoAtlas(escolhido.regiao, escolhido);
    }
    if (nascer === 'centro') return this.chegadaNoAtlas(this.reino.inicio, null);
    if (nascer === 'vila') return this.chegadaNoAtlas(ficha.vilaSalva, null, ficha);
    const camp = this.cobraEntrada(ficha, ficha.vilaSalva) ? acampamentoValido(ficha, agora) : null;
    return camp ? this.chegadaNoAtlas(camp.regiao, camp) : this.chegadaNoAtlas(ficha.vilaSalva, null, ficha);
  }

  /** Onde chega quem vem de fora da sala para a região (a chegada dela, ou a pedra de save), no atlas. */
  chegadaNoAtlas(regiaoId: string, local: Celula | null, ficha?: FichaDoMundo): Celula | null {
    const area = this.mundo.atlas.areas.get(regiaoId);
    if (!area) return null;
    return local ? paraOAtlas(area, local.x, local.y) : (this.chegadaDaCidade(this.pedraDe(regiaoId), ficha) ?? { x: area.x + (area.largura >> 1), y: area.y + (area.altura >> 1) });
  }

  /** A célula ao lado da pedra de save da região (a vila, ou o abrigo do centro). */
  private pedraDe(regiaoId: string): Celula | null {
    for (const ponto of this.mundo.exterior?.pontos ?? []) {
      if (ponto.tipo === 'npc' && ponto.papel === 'save' && zonaEm(this.mundo.zonas, ponto.x, ponto.y) === regiaoId) return { x: ponto.x, y: ponto.y + 1 };
    }
    return null;
  }

  /** O mapa envia o ponto local da região. As duas pontas ficam na mesma sala e usam coordenadas do atlas. */
  protected override destinoDoPortal(destino: PontaDoPortal, p: Presenca): PontaDoPortal | null {
    const alvo = this.chegadaNoAtlas(destino.lugar.slice('regiao:'.length), destino);
    if (!alvo) return null;
    const livre = celulaDoPortal(this.ctx, alvo);
    // Com a vila fechada, a ponta de volta precisa ficar no portão, junto de quem chega.
    const ponto = this.chegadaDaCidade(livre, p.ficha, p.visita) ?? livre;
    return passavel(this.ctx.fase, ponto.x, ponto.y) ? { lugar: this.idLugar, ...ponto } : null;
  }

  /** Leva a entidade e as invocações dela ao ponto, e acorda o que está lá antes do próximo tique. */
  protected override levar(e: Entidade, alvo: Celula): void {
    super.levar(e, alvo);
    for (const x of this.estado.entidades) if (x.invocacao?.donoId === e.id) colocarEm(x, celulaDeEntrada(this.estado, this.ctx, x, { x: e.x, y: e.y + 1 }));
    this.hibernacao.conferir(this.estado, true);
  }

  /** Quem entra acorda o que está em volta antes do primeiro estado (a vila, a pedra, as lojas). */
  protected override aoEntrar(s: Sessao): void {
    this.hibernacao.conferir(this.estado, true);
    super.aoEntrar(s);
    const e = buscarEntidade(this.estado, s.entidadeId);
    const zona = e && zonaEm(this.mundo.zonas, e.x, e.y);
    if (zona) {
      this.zonaAvisada.set(s.entidadeId, zona);
      const ev = this.eventos.get(zona);
      if (ev && ev.fim > this.opcoesMundo.agora()) this.avisar(s, { tipo: 'evento', ...ev });
    }
  }

  protected override aoRemoverSessao(s: Sessao): void {
    this.zonaAvisada.delete(s.entidadeId);
    super.aoRemoverSessao(s);
  }

  protected override depoisDoTick(): void {
    super.depoisDoTick();
    this.hibernacao.conferir(this.estado);
    for (const s of this.sessoes.values()) {
      const e = buscarEntidade(this.estado, s.entidadeId);
      const p = this.presencas.get(s.entidadeId);
      if (!e || !p) continue;
      const zona = zonaEm(this.mundo.zonas, e.x, e.y);
      if (this.zonaAvisada.get(e.id) === zona) continue;
      const primeira = !this.zonaAvisada.has(e.id);
      this.zonaAvisada.set(e.id, zona);
      if (primeira || !zona) continue; // o aviso da entrada já foi pelo `aoEntrar`
      this.avisarZona(s, e, p, zona);
    }
  }

  /** Cruzou para outra zona: o aviso do lugar, a descoberta e o evento dela. */
  private avisarZona(s: Sessao, e: Entidade, p: Presenca, zona: string): void {
    const aqui = this.descreverLugar(e);
    if (descobrir(p.ficha, aqui.lugar)) this.avisar(s, { tipo: 'descoberta', lugar: aqui.lugar, nome: aqui.nome });
    this.avisar(s, { tipo: 'lugar', ...aqui, canal: this.canal, vilaSalva: p.ficha.vilaSalva, descobertas: [...p.ficha.descobertas] });
    const ev = this.eventos.get(zona);
    if (ev) this.avisar(s, { tipo: 'evento', ...ev });
  }

  /** As zonas onde há alguém agora. */
  private zonasComGente(): Map<string, Entidade[]> {
    const m = new Map<string, Entidade[]>();
    for (const s of this.sessoes.values()) {
      const e = buscarEntidade(this.estado, s.entidadeId);
      const z = e ? zonaEm(this.mundo.zonas, e.x, e.y) : null;
      if (e && z) m.set(z, [...(m.get(z) ?? []), e]);
    }
    return m;
  }

  /** Os eventos por zona (a lua muda o loot dela; o mercador aparece ao lado da pedra de save dela). */
  protected override conferirEvento(): void {
    let mudou = false;
    for (const r of this.reino.regioes) {
      let agora = eventoDaRegiao(r.id, r.perigo, this.opcoesMundo.agora(), this.ctx.balance.mundo.eventos);
      const antes = this.eventos.get(r.id) ?? null;
      if (agora?.evento === antes?.evento && agora?.fim === antes?.fim) continue;
      const idMercador = `${PREFIXO_MERCADOR}${r.id}`;
      if (antes?.mercador) partirMercador(this.estado, this.ctx, idMercador);
      if (agora?.evento === 'mercador_errante') {
        // As regiões sem vila têm um abrigo central, sem NPC de save.
        const origem = this.pedraDe(r.id) ?? this.ctx.fase.spawns.find(p => zonaEm(this.mundo.zonas, p.x, p.y) === r.id);
        const area = this.mundo.atlas.areas.get(r.id);
        const c = celulaDoMercador(this.estado, this.ctx, this.chegadaDaCidade(origem ?? null));
        if (c && area && zonaEm(this.mundo.zonas, c.x, c.y) === r.id) {
          agora.mercador = { x: c.x - area.x, y: c.y - area.y };
          this.estado.objetos.push(novoObjeto(idMercador, 'loja', c.x, c.y, { ref: REF_ERRANTE, fimVisita: agora.fim, itens: [...territorioDoLugar(this.reino, r.id).mercadorErrante] }));
        } else agora = null;
      }
      if (!antes && !agora) continue;
      mudou = true;
      this.eventos.set(r.id, agora);
      for (const s of this.sessoes.values()) {
        const e = buscarEntidade(this.estado, s.entidadeId);
        if (e && this.zonaAvisada.get(e.id) === r.id && zonaEm(this.mundo.zonas, e.x, e.y) === r.id) {
          this.avisar(s, { tipo: 'evento', ...(agora ?? { evento: null, fim: 0 }) });
        }
      }
    }
    if (mudou) this.aplicarRegrasDasZonas();
  }

  /** A noite e os focos, por zona onde há alguém (o acampamento, uma vez só). */
  protected override conferirFocos(): void {
    let primeira = true;
    const zonas = new Set(this.zonasComGente().keys());
    for (const o of this.estado.objetos) {
      if (o.tipo !== 'fogueira' || !o.ref?.startsWith('acampamento:')) continue;
      const id = zonaEm(this.mundo.zonas, o.x, o.y);
      if (id) zonas.add(id);
    }
    const agora = this.opcoesMundo.agora();
    // O prazo continua correndo quando o último jogador sai da zona.
    for (const r of this.reino.regioes) {
      if (zonas.has(r.id)) continue;
      for (const foco of r.focos ?? []) if (!focoAceso(r.id, foco, agora)) apagarFoco(this.estado, r.id, foco);
    }
    for (const zona of zonas) {
      const r = this.mundo.regioesNoAtlas.get(zona);
      const area = this.mundo.atlas.areas.get(zona);
      if (!r || !area) continue;
      const naZona = (c: { x: number; y: number }) => zonaEm(this.mundo.zonas, c.x, c.y) === zona;
      this.ctx = conferirFocosENoite(this.estado, this.ctx, r, agora, { naZona, area, semRotinasGlobais: !primeira });
      primeira = false;
    }
  }
}
