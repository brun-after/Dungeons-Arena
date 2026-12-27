import { celulaDeEntrada, colocarEm } from '../coop/sala-campanha';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { vivo, type Entidade } from '../entities/entidade';
import { criarInimigo } from '../entities/fabrica';
import { acampamentosValidos, slotsDaCaixa, transferirNaCaixa, type AcampamentoDaFicha, type CaixaAberta } from './acampamento-sala';
import type { AcaoDoMundo } from './acoes';
import type { AvisoDoMundo, BauDoCargueiro, MotivoDoMundo } from './avisos';
import type { Balcao } from './balcao';
import { guardarNoBanco, slotsDoBanco, tirarDoBanco } from './banco';
import { chaveDoDono } from './objetos-mundo';
import type { RegistroDeAcampamentos } from './sala-mundo';
import { gastarMaterial } from './selos';

type Bau = AcampamentoDaFicha['caixa'];
type Visita = { id: string; chaves: Map<Bau, string> };
type Deposito = BauDoCargueiro & { bau: Bau; acesso?: CaixaAberta; registro?: RegistroDeAcampamentos };
type Pedido = Extract<AcaoDoMundo, { a: 'cargueiro' }>;

// Cada baú tem seu próprio b1, b2... O navegador só conhece uma chave local à visita.
// Recalcular a autorização em toda operação evita manter acesso depois de sair da party.
type Permissao = (e: Entidade, a: AcampamentoDaFicha, dono: string) => CaixaAberta | null;

function depositos(b: Balcao, visita: Visita, acampados: ReadonlyMap<string, RegistroDeAcampamentos>, permissao: Permissao): Deposito[] {
  const lista: Deposito[] = [];
  const dono = chaveDoDono(b.e);
  function incluir(bau: Bau, nome: string, acesso?: CaixaAberta, registro?: RegistroDeAcampamentos) {
    const id = visita.chaves.get(bau) ?? String(visita.chaves.size);
    visita.chaves.set(bau, id);
    const slots = acesso ? slotsDaCaixa(b, acesso) : slotsDoBanco(b.ctx.balance);
    lista.push({ id, nome, slots, itens: bau.itens, bau, ...(acesso && { acesso }), ...(registro && { registro }) });
  }
  function acampamento(a: AcampamentoDaFicha, chave: string, registro?: RegistroDeAcampamentos) {
    if (a.mesclado) return;
    const acesso = permissao(b.e, a, chave);
    if (!acesso) return;
    const regiao = b.reino.regioes.find(r => r.id === a.regiao)?.nome ?? a.regiao;
    const nome = registro ? regiao + ' · ' + registro.ficha.personagem.nome : regiao;
    if (acesso.propria) incluir(a.caixa, nome, acesso, registro);
    if (a.compartilhado) incluir(a.compartilhado.bau, nome + ' · Party', { ...acesso, compartilhada: true }, registro);
  }
  for (const a of acampamentosValidos({ ...b.ficha }, b.agora)) acampamento(a, dono);
  incluir(b.ficha.banco, 'Banco das vilas');
  for (const [id, registro] of acampados) {
    if (id === dono) continue;
    for (const a of acampamentosValidos({ ...registro.ficha }, b.agora)) acampamento(a, id, registro);
  }
  return lista;
}

function transferir(b: Balcao, destino: Deposito, pedido: Extract<Pedido, { op: 'guardar' | 'tirar' }>): MotivoDoMundo | null {
  const { op, invId, qtd } = pedido;
  if (destino.acesso) return transferirNaCaixa(b, { a: 'banco', op, invId, qtd }, destino.acesso);
  const origem = op === 'guardar' ? b.bolsa.mochila : destino.itens;
  const item = b.ctx.conteudo.itens.get(origem.find(i => i.invId === invId)?.itemId ?? '');
  if (!item) return 'sem_item';
  const regras = b.ctx.balance.inventario;
  return op === 'guardar' ? guardarNoBanco(destino.bau, b.bolsa, item, invId, qtd, destino.slots, regras.pilhaMax)
    : tirarDoBanco(destino.bau, b.bolsa, item, invId, qtd, regras);
}

export class Cargueiros {
  private readonly visitas = new Map<string, Visita>();

  constructor(private readonly acampados: ReadonlyMap<string, RegistroDeAcampamentos>,
    private readonly permissao: Permissao,
    private readonly salvar?: (registro: RegistroDeAcampamentos) => void) {}

  atender(estado: EstadoJogo, b: Balcao, pedido: Pedido): void {
    const { e, bolsa, ctx } = b;
    let visita = this.visitas.get(e.id);
    if (pedido.op !== 'chamar' && visita?.id !== pedido.visita) return;
    if (pedido.op === 'fechar') { this.dispensar(estado, e.id); return; }
    if (!vivo(e)) return;
    if (!visita) {
      const regra = ctx.balance.mundo.cargueiro;
      const preset = ctx.conteudo.presets.get('goblin');
      if (!preset) return;
      if (bolsa.ouro < regra.ouro) { b.avisar({ tipo: 'recusa', motivo: 'sem_ouro' }); return; }
      if (!gastarMaterial(bolsa, regra.material, regra.quantidade)) { b.avisar({ tipo: 'recusa', motivo: 'sem_item' }); return; }
      bolsa.ouro -= regra.ouro;
      const g = criarInimigo(preset, `carg${estado.proximoId++}`, e.x, e.y, ctx.balance, { nivel: e.nivel });
      g.nome = 'Cargueiro';
      g.tipo = 'invocacao';
      g.equipe = e.equipe;
      g.xpBase = 0;
      g.invocacao = { cargueiro: true, extra: true, donoId: e.id, comportamento: 'escoltado', expiraTick: Number.MAX_SAFE_INTEGER,
        dominado: false, avatar: false, golpesRestantes: 0, abates: 0, criadoTick: estado.tick, nivelDominacao: 0 };
      colocarEm(g, celulaDeEntrada(estado, ctx, g, { x: e.x, y: e.y + 1 }));
      estado.entidades.push(g);
      visita = { id: g.id, chaves: new Map() };
      this.visitas.set(e.id, visita);
    }
    const lista = depositos(b, visita, this.acampados, this.permissao);
    let erro: MotivoDoMundo | null = null;
    if ('bau' in pedido) {
      const destino = lista.find(d => d.id === pedido.bau);
      erro = destino ? transferir(b, destino, pedido) : 'destino_invalido';
      if (!erro && destino?.registro) this.salvar?.(destino.registro);
    }
    const baus = lista.map(({ id, nome, itens, slots }) => ({ id, nome, itens, slots }));
    b.avisar({ tipo: 'cargueiro', visita: visita.id, inicio: pedido.op === 'chamar', baus, mochila: bolsa.mochila, ouro: bolsa.ouro, ...(erro && { erro }) });
  }

  dispensar(estado: EstadoJogo, dono: string): void {
    const visita = this.visitas.get(dono);
    if (!visita) return;
    this.visitas.delete(dono);
    estado.entidades = estado.entidades.filter(x => x.id !== visita.id);
  }

  conferir(estado: EstadoJogo, eventos: readonly EventoSimulacao[], taxa: number, avisar: (id: string, a: AvisoDoMundo) => void): void {
    for (const [id, visita] of this.visitas) {
      const e = buscarEntidade(estado, id);
      const g = buscarEntidade(estado, visita.id);
      const ferido = eventos.some(ev => (ev.t === 'impacto' || ev.t === 'efeitoResultado') &&
        ev.alvoId === visita.id && (ev.t === 'impacto' ? ev.danoEfetivo ?? ev.dano : ev.dano) > 0);
      if (!ferido && e && vivo(e) && g && vivo(g)) continue;
      this.dispensar(estado, id);
      if (!e?.bolsa) continue;
      const custo = ferido ? taxa : 0;
      e.bolsa.ouro -= custo;
      avisar(id, { tipo: 'cargueiroSaiu', visita: visita.id, taxa: custo, saldo: e.bolsa.ouro });
    }
  }
}
