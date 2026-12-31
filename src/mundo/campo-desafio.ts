// 16/12/2026. O terreno da região é compartilhado só para leitura. Cada campo tem sua própria
// simulação, bolsa, IA, objetos, relógio de combate e efeitos. Nada disso vai para a ficha do Mundo.
import { aplicarEfeito } from '../combat/efeitos';
import { limparProtecoesDeControle } from '../combat/controle-jogador';
import { construirEfeito } from '../combat/registro-efeitos';
import type { Celula, ComandoDoTick } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, criarEstado, type EstadoJogo, type ObjetoNoMundo, type RespawnPendente } from '../core/estado';
import { escolher, hashTexto, inteiro } from '../core/rng';
import { simular, type EventoSimulacao } from '../core/simulacao';
import { ticksDe } from '../core/tempo';
import { clonarEntidade, posicionar, vivo, type Entidade } from '../entities/entidade';
import { criarInimigo } from '../entities/fabrica';
import { criarEstadoIa } from '../entities/ia';
import { naMataFechada } from '../world/camuflagem';
import { chaoAberto, passavel, tipoEm } from '../world/fase';
import { OBSTACULO } from '../world/geografia';
import { pararMovimento, planejarIrPara } from '../world/movimento';
import { novoObjeto } from '../world/objeto-novo';
import { andavelEntre } from '../world/relevo';
import { temTronco } from '../world/troncos';
import { timeDe, type RegrasDesafio, type PlacarDesafio } from './desafio';
import { Hibernacao } from './hibernacao';
import { conferirNoite, conferirSonoDoCovil } from './noite';
import type { RegiaoDoMundo } from './reino';

export type Dentro = (p: Celula) => boolean;
export const distancia = (a: Celula, b: Celula) => Math.hypot(a.x - b.x, a.y - b.y);
const vizinhos = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

// Uma busca por sorteio coletivo, limitada à vizinhança jogável da região. Não aloca o atlas inteiro.
function candidatos(ctx: ContextoSimulacao, origem: Celula, dentro: Dentro, min: number, max: number): Celula[] {
  const f = ctx.fase, fila = [{ x: origem.x, y: origem.y, passos: 0 }];
  const vistos = new Set([origem.y * f.largura + origem.x]);
  const pontos: Celula[] = [];
  for (const p of fila) {
    if (p.passos >= max) continue;
    for (const [dx, dy] of vizinhos) {
      const x = p.x + dx, y = p.y + dy, k = y * f.largura + x;
      if (vistos.has(k) || !passavel(f, x, y) || !andavelEntre(f, p.x, p.y, x, y) || temTronco(f, x, y) || !dentro({ x, y })) continue;
      vistos.add(k);
      fila.push({ x, y, passos: p.passos + 1 });
      if (chaoAberto(tipoEm(f, x, y)) && distancia(origem, { x, y }) >= min) pontos.push({ x, y });
    }
  }
  return pontos;
}

function oculto(ctx: ContextoSimulacao, p: Celula): boolean {
  const f = ctx.fase;
  return f.obstaculos?.[p.y * f.largura + p.x] === OBSTACULO.arbusto ||
    naMataFechada(f, p.x, p.y, ctx.balance.mundo.noite.camuflagem);
}

export class CampoDesafio {
  readonly estado: EstadoJogo;
  readonly jogadores: Entidade[];
  readonly eventos: EventoSimulacao[] = [];
  readonly ctx: ContextoSimulacao;
  alvo?: Entidade;
  protegido?: Entidade;
  private movel = false;
  private proximaOnda = 0;
  private base?: Celula;
  private ultimoPontoAlvo?: Celula;
  private proximoPasso = 0;
  private onda = 0;
  private readonly ocultos = new Set<string>();
  private readonly hibernacao?: Hibernacao;

  constructor(ctx: ContextoSimulacao, tick: number, readonly regras: RegrasDesafio,
    originais: Entidade[], readonly dentro: Dentro, readonly chave: string) {
    const modo = { ...ctx.modo, fogoAmigo: false, acampamento: false, tumuloNaMorte: false,
      respawn: { ...ctx.modo.respawn, ativo: false }, loot: { ...ctx.modo.loot, itens: false },
      sobrevivencia: { ...ctx.modo.sobrevivencia, penalidadeMorte: null } };
    delete modo.zonas;
    this.ctx = { ...ctx, modo, fase: { ...ctx.fase, refugios: [], passagens: [] } };
    this.estado = criarEstado({ semente: hashTexto(chave), faseId: ctx.fase.id });
    if (ctx.modo.zonas) this.hibernacao = new Hibernacao(ctx.balance.mundo.hibernacao, chave + '-');
    this.estado.tick = tick;
    this.jogadores = originais.map(original => {
      const e = clonarEntidade(original);
      pararMovimento(e);
      e.acao = e.alvoSelecionado = e.interacao = null;
      delete e.seguindo;
      delete e.nascimentoNoPortao;
      e.efeitos = [];
      delete e.imuneTeiaAteTick;
      limparProtecoesDeControle(e);
      e.participacao = [];
      e.hp = e.hpMax;
      e.mana = e.manaMax;
      const time = timeDe(regras, e.id, originais[0]?.id ?? '');
      if (time) e.grupo = e.equipe = chave + '-' + time;
      return e;
    });
    this.estado.entidades = [...this.jogadores];
  }

  povoar(monstros: readonly Entidade[], respawns: readonly RespawnPendente[], proximoId: number): void {
    this.estado.proximoId = proximoId;
    for (const original of monstros) {
      const e = clonarEntidade(original);
      // A IA volta a escolher um alvo entre os participantes. Ninguém de fora recebe crédito.
      e.ia = e.acao = e.alvoSelecionado = null;
      e.participacao = [];
      pararMovimento(e);
      this.estado.entidades.push(e);
    }
    this.estado.respawns = respawns.map(r => ({ ...r, habilidades: [...r.habilidades] }));
    this.hibernacao?.conferir(this.estado, true);
  }

  conferirNoite(mundo: ContextoSimulacao, regiao: RegiaoDoMundo, agoraMs: number): void {
    this.ctx.modo.escuro = mundo.modo.escuro ?? 0;
    this.ctx.modo.noite = mundo.modo.noite ?? 0;
    // As matas e a horda usam a posição dos jogadores na partida e os refúgios originais.
    conferirNoite(this.estado, mundo, regiao, this.ctx.modo.escuro, { naZona: this.dentro });
    conferirSonoDoCovil(this.estado, mundo, agoraMs, new Set(mundo.balance.mundo.noite.noturnos));
  }

  private ator(id: string, preset: string, p: Celula, nivel: number): Entidade | undefined {
    const tipo = this.ctx.conteudo.presets.get(preset);
    if (!tipo) return undefined;
    const e = criarInimigo(tipo, id, p.x, p.y, this.ctx.balance, { nivel });
    e.xpBase = 0;
    this.estado.entidades.push(e);
    return e;
  }

  preparar(): boolean {
    const r = this.regras, b = this.ctx.balance.mundo.desafios, j = this.jogadores[0];
    if (!j) return false;
    if (r.modo === 'baus') {
      const pontos = candidatos(this.ctx, j, this.dentro, b.distanciaBaus, b.busca);
      const cobertos = pontos.filter(p => oculto(this.ctx, p));
      // Alterna clareiras e moitas se houver mata. Nunca reduz o espaçamento para completar um lote.
      for (let i = 0; i < r.total; i++) {
        let ponto: Celula | undefined;
        for (const lista of i % 2 === 0 ? [cobertos, pontos] : [pontos]) {
          while (lista.length && !ponto) {
            const indice = inteiro(this.estado.rng, 0, lista.length - 1);
            const p = lista[indice];
            lista[indice] = lista[lista.length - 1] as Celula;
            lista.pop();
            if (p && this.estado.objetos.every(o => distancia(o, p) >= b.distanciaBaus)
              && this.jogadores.every(e => distancia(e, p) >= b.revelarBau)) ponto = p;
          }
          if (ponto) break;
        }
        if (!ponto) return false;
        const o = novoObjeto(this.chave + '-bau-' + String(i), 'bau', ponto.x, ponto.y);
        if (oculto(this.ctx, ponto)) this.ocultos.add(o.objetoId);
        this.estado.objetos.push(o);
      }
    } else if (r.modo === 'caca') {
      const pontos = this.livres(j, b.minAlvo, b.busca);
      if (!pontos.length) return false;
      const alvo = this.ator(this.chave + '-alvo', r.preset, escolher(this.estado.rng, pontos), j.nivel);
      if (!alvo) return false;
      this.alvo = alvo;
      this.ultimoPontoAlvo = { x: alvo.x, y: alvo.y };
    } else if (r.modo === 'npc' || r.modo === 'acampamento') {
      const pontos = this.livres(j, 1, b.renovarRaio);
      if (!pontos.length) return false;
      const nivel = Math.round(this.jogadores.reduce((n, e) => n + e.nivel, 0) / this.jogadores.length);
      const aliado = this.ator(this.chave + '-guarda', b.protegido, escolher(this.estado.rng, pontos), nivel);
      if (!aliado) return false;
      aliado.equipe = j.equipe;
      aliado.grupo = j.grupo ?? null;
      aliado.emDialogo = true; // movimento comandado pela escolta, sem IA ofensiva
      aliado.hp = aliado.hpMax *= this.jogadores.length;
      this.protegido = aliado;
      this.base = { x: aliado.x, y: aliado.y };
      this.movel = r.modo === 'npc' && inteiro(this.estado.rng, 0, 1) === 1;
      if (r.modo === 'acampamento') {
        const lateral = this.livres(aliado, 1, 2);
        const totem = lateral.shift(), barraca = lateral.pop();
        if (!totem || !barraca) return false;
        const ref = 'acampamento:' + this.chave;
        this.estado.objetos.push(novoObjeto(this.chave + '-totem', 'totem_acampamento', totem.x, totem.y, { ref }),
          novoObjeto(this.chave + '-barraca', 'barraca_acampamento', barraca.x, barraca.y, { ref }));
        this.estado.objetos.push(novoObjeto(this.chave + '-fogo', 'fogueira', aliado.x, aliado.y,
          { ref, valor: this.estado.tick + ticksDe(b.defesaS * 1000), protecao: { circulo: true, selos: [] } }));
        this.renovar(j);
      }
      if (!this.invadiu(aliado)) return false;
    }
    return true;
  }

  private livres(p: Celula, min: number, max: number): Celula[] {
    return candidatos(this.ctx, p, this.dentro, min, max).filter(q =>
      !this.estado.entidades.some(e => e.x === q.x && e.y === q.y));
  }

  private invadiu(alvo: Entidade): boolean {
    const b = this.ctx.balance.mundo.desafios;
    this.proximaOnda = this.estado.tick + ticksDe(b.ondaS * 1000);
    this.onda++;
    const pontos = this.livres(alvo, 4, 8);
    const total = Math.min(pontos.length, this.jogadores.length + Math.floor(this.onda / 3),
      b.invasoresMax - this.estado.entidades.filter(e => e.id.startsWith(this.chave + '-onda-')).length);
    for (let i = 0; i < total; i++) {
      const p = pontos.splice(inteiro(this.estado.rng, 0, pontos.length - 1), 1)[0];
      if (!p) continue;
      const e = this.ator(this.chave + '-onda-' + String(this.estado.proximoId++), b.invasor, p, alvo.nivel);
      if (!e) return false;
      e.ia = criarEstadoIa(this.estado, e, this.ctx.balance.ia);
      e.ia.modo = 'perseguindo';
      e.ia.alvoId = alvo.id;
      e.ia.proximaChecagemDesistenciaTick = this.proximaOnda;
    }
    return total > 0;
  }

  renovar(j: Entidade): boolean {
    const a = this.protegido, b = this.ctx.balance.mundo.desafios;
    if (!a || !vivo(j) || this.regras.modo !== 'acampamento' || distancia(a, j) > b.renovarRaio) return false;
    a.efeitos = a.efeitos.filter(f => f.tipo !== 'escudo' || f.origemId !== a.id);
    aplicarEfeito(this.estado, this.ctx, a, construirEfeito('escudo', {
      duracaoMs: b.escudoS * 1000, valor: Math.ceil(a.hpMax * b.escudoPct / 100),
    }), a, null, []);
    return true;
  }

  defesa(j: Entidade): PlacarDesafio['defesa'] {
    const a = this.protegido;
    if (!a) return undefined;
    const escudo = a.efeitos.find(f => f.tipo === 'escudo' && f.origemId === a.id);
    return { hp: a.hp, max: a.hpMax, movel: this.movel, onda: this.onda,
      escudoS: Math.max(0, Math.ceil(((escudo?.ateTick ?? 0) - this.estado.tick) / ticksDe(1000))),
      perto: vivo(j) && distancia(j, a) <= this.ctx.balance.mundo.desafios.renovarRaio };
  }

  visivel(j: Entidade, o: ObjetoNoMundo): boolean {
    return !this.ocultos.has(o.objetoId) || distancia(j, o) <= this.ctx.balance.mundo.desafios.revelarBau;
  }

  tick(comandos: ComandoDoTick[], dtMs: number): void {
    const a = this.protegido;
    this.eventos.length = 0;
    if (a && vivo(a)) {
      if (this.estado.tick >= this.proximaOnda) this.invadiu(a);
      if (this.movel && this.estado.tick >= this.proximoPasso) {
        this.proximoPasso = this.estado.tick + ticksDe(4000);
        const pontos = this.livres(a, 3, 6);
        if (pontos.length) planejarIrPara(a, escolher(this.estado.rng, pontos), this.ctx, this.estado.tick, this.eventos);
      }
    }
    simular(this.estado, this.ctx, comandos, this.eventos, dtMs);
    // Só os atores exclusivos da partida ficam fora do ciclo normal de renascimento.
    if (this.estado.respawns.length) this.estado.respawns = this.estado.respawns.filter(r => !r.id.startsWith(this.chave + '-'));
    this.hibernacao?.conferir(this.estado);
    const fogo = this.estado.objetos.find(o => o.tipo === 'fogueira');
    if (fogo?.protecao && a) fogo.protecao.circulo = !!this.defesa(a)?.escudoS;
    if (a && !this.movel && this.base) posicionar(a, this.base.x, this.base.y);
    // Impede que um passo da IA deixe o caçador sem objetivo na região da partida.
    const alvo = this.alvo;
    if (alvo && this.ultimoPontoAlvo) {
      if (!this.dentro(alvo)) {
        posicionar(alvo, this.ultimoPontoAlvo.x, this.ultimoPontoAlvo.y);
        pararMovimento(alvo);
      } else if (alvo.x !== this.ultimoPontoAlvo.x || alvo.y !== this.ultimoPontoAlvo.y) {
        this.ultimoPontoAlvo = { x: alvo.x, y: alvo.y };
      }
    }
  }

  jogador(id: string): Entidade | undefined { return buscarEntidade(this.estado, id); }
}
