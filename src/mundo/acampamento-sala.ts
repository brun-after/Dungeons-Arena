import { diaDoCiclo } from './ciclo';
import { type SeloAtivo, descricaoDaFila, seloAtual, opcoesDoAcampamento } from './selos';
import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { msDe, ticksDe } from '../core/tempo';
import { PREFIXO_ACAMPAMENTO } from '../world/fogo-aceso';
import { novoObjeto } from '../world/objeto-novo';
import { passavel } from '../world/fase';
import type { AvisoDoMundo, MotivoDoMundo } from './avisos';
import { guardarNoBanco, tirarDoBanco } from './banco';
import type { Balcao } from './balcao';
import type { AcaoDoMundo } from './acoes';
import type { FichaDoMundo } from './ficha-mundo';

export interface AcampamentoDaFicha {
  dropsNoChao?: import('./loot-de-selo').DropNoChao[];
  nivelFogueira?: number;
  simuladoAteMs?: number;
  xpAusente?: { instante: number; valor: number };
  posicaoTotem?: Celula;
  posicaoCaixa?: Celula; // Deslocamento a partir da fogueira.
  dia?: number;
  circulo?: number;
  grau?: number;
  selos?: SeloAtivo[];
  compartilhado?: { grupo: string; usuarios: string[]; bau: AcampamentoDaFicha['caixa'] };
  regiao: string;
  x: number;
  y: number;
  /** Até quando o acampamento vale (ms, relógio do servidor). */
  ateMs: number;
  /** Até quando a fogueira queima (ms). */
  acesoAteMs: number;
  caixa: { itens: FichaDoMundo['banco']['itens']; ouro: number };
}

/** O `ref` dos objetos do acampamento de `dono`. */
export const refDoAcampamento = (dono: string): string => `${PREFIXO_ACAMPAMENTO}${dono}`;

export function acampamentosValidos(f: FichaDoMundo, agora: number): AcampamentoDaFicha[] {
  const todos = [...(f.acampamento ? [f.acampamento] : []), ...(f.acampamentos ?? [])];
  const ativos = todos.filter(a => a.ateMs > agora || a.caixa.itens.length || a.caixa.ouro || a.compartilhado?.bau.itens.length);
  const [primeiro, ...outros] = ativos;
  if (primeiro) f.acampamento = primeiro;
  else delete f.acampamento;
  f.acampamentos = outros;
  return ativos;
}

export function acampamentoValido(f: FichaDoMundo, agora: number, regiao?: string): AcampamentoDaFicha | null {
  return acampamentosValidos(f, agora).find(a => !regiao || a.regiao === regiao) ?? null;
}

export function registrarAcampamentos(eventos: readonly EventoSimulacao[], regiao: string, ficha: (dono: string) => FichaDoMundo | undefined, agoraMs: number, tick: number, ctx: ContextoSimulacao): void {
  for (const ev of eventos) {
    if (ev.t !== 'acampamentoAceso' && ev.t !== 'fogueiraRecolhida' && ev.t !== 'acampamentoMontado') continue;
    const f = ficha(ev.dono);
    if (!f) continue;
    const ativos = acampamentosValidos(f, agoraMs);
    const a: AcampamentoDaFicha = ativos.find(x => x.regiao === regiao) ?? { regiao, nivelFogueira: f.personagem.nivel, simuladoAteMs: agoraMs, x: ev.x, y: ev.y, ateMs: 0, acesoAteMs: 0, caixa: { itens: [], ouro: 0 } };
    if (!a.ateMs) a.ateMs = agoraMs + ctx.balance.mundo.acampamento.duraMin * 60000;
    if (ev.t === 'acampamentoMontado' && ev.totemDx !== undefined && ev.totemDy !== undefined) a.posicaoTotem = { x: ev.totemDx, y: ev.totemDy };
    if (ev.t === 'acampamentoMontado') {
      a.nivelFogueira = ev.nivelFogueira ?? f.personagem.nivel;
      a.posicaoCaixa = { x: ev.caixaDx, y: ev.caixaDy };
    }
    if (ev.t === 'fogueiraRecolhida') a.acesoAteMs = 0;
    if (ev.t === 'acampamentoAceso') a.acesoAteMs = agoraMs + msDe(ev.ateTick - tick);
    f.acampamento = a;
    f.acampamentos = ativos.filter(x => x !== a);
  }
}

/** Quem entra na região do seu acampamento encontra a fogueira e a caixa (a sala pode ter sido refeita). */
export function garantirAcampamento(estado: EstadoJogo, ctx: ContextoSimulacao, ficha: FichaDoMundo, regiao: string, dono: string, agoraMs: number): void {
  const a = acampamentoValido(ficha, agoraMs, regiao);
  const ref = `${PREFIXO_ACAMPAMENTO}${dono}`;
  if (a?.regiao !== regiao || estado.objetos.some((o) => o.ref === ref && o.x === a.x && o.y === a.y)) return;
  const id = `acamp_${regiao}_${dono}`;
  const ateTick = a.acesoAteMs > agoraMs ? estado.tick + ticksDe(a.acesoAteMs - agoraMs) : a.acesoAteMs ? -1 : 0;
  const selo = seloAtual(a, agoraMs);
  estado.objetos.push(novoObjeto(id, 'fogueira', a.x, a.y, { ref, valor: ateTick, nivelFogueira: a.nivelFogueira ?? ficha.personagem.nivel, protecao: { circulo: a.dia !== diaDoCiclo(agoraMs, ctx.balance.mundo.ciclo) || (a.circulo ?? 12) > 0, selos: selo ? [selo.tipo] : [] } }));
  const caixa = [...(a.posicaoCaixa ? [a.posicaoCaixa] : []), { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }].map((d) => ({ x: a.x + d.x, y: a.y + d.y })).find((c) => passavel(ctx.fase, c.x, c.y));
  const totem = [...(a.posicaoTotem ? [a.posicaoTotem] : []), { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 0 }, { x: 0, y: -1 }].map(d => ({ x: a.x + d.x, y: a.y + d.y })).find(c => passavel(ctx.fase, c.x, c.y) && (c.x !== caixa?.x || c.y !== caixa.y));
  if (totem) estado.objetos.push(novoObjeto(`${id}_totem`, 'totem_acampamento', totem.x, totem.y, { ref }));
  if (caixa) estado.objetos.push(novoObjeto(`${id}_caixa`, 'caixa_acampamento', caixa.x, caixa.y, { ref }));
}

/** Onde renasce quem morreu: o acampamento que vale, ou null (a vila). */
export function renascerNoAcampamento(ficha: FichaDoMundo, agoraMs: number): (Celula & { regiao: string }) | null {
  const a = acampamentoValido(ficha, agoraMs);
  return a ? { regiao: a.regiao, x: a.x, y: a.y } : null;
}

export interface CaixaAberta {
  totem?: boolean;
  a: AcampamentoDaFicha;
  compartilhada: boolean;
  propria: boolean;
}

function slots(b: Balcao, acesso: CaixaAberta): number {
  const pessoas = acesso.compartilhada ? acesso.a.compartilhado?.usuarios.length ?? 1 : 1;
  return b.ctx.balance.inventario.capacidade * 2 * pessoas;
}

export function avisoDaCaixa(b: Balcao, acesso: CaixaAberta): AvisoDoMundo {
  const { a, propria, compartilhada } = acesso;
  const opcoes = opcoesDoAcampamento(b, a, propria, compartilhada);
  const bau = compartilhada && a.compartilhado ? a.compartilhado.bau : a.caixa;
  if (acesso.totem) return { tipo: 'banco', caixa: true, itens: [], ouro: 0, slots: 0, titulo: 'Totem do acampamento',
    gestao: { nivelFogueira: a.nivelFogueira ?? 1, fogoMs: Math.max(0, a.acesoAteMs - b.agora), circulo: a.circulo ?? 12, grau: a.grau ?? 0, fila: descricaoDaFila(a, b.agora) },
    opcoes: [...(a.acesoAteMs && a.acesoAteMs <= b.agora ? [{ chave: 'recolher', nome: 'Recolher as brasas' }] : []), ...opcoes.filter(op => op.chave !== 'party' && op.chave !== 'pessoal')] };
  return { tipo: 'banco', itens: bau.itens.map(i => ({ ...i })), ouro: 0, slots: slots(b, acesso), caixa: true,
    titulo: compartilhada ? 'Baú da party' : 'Meu baú pessoal', opcoes: opcoes.filter(op => op.chave === 'party' || op.chave === 'pessoal') };
}

export function atenderCaixa(b: Balcao, acao: Extract<AcaoDoMundo, { a: 'banco' }>, acesso: CaixaAberta): void {
  if (acesso.totem) return;
  const { a, compartilhada } = acesso;
  const bau = compartilhada && a.compartilhado ? a.compartilhado.bau : a.caixa;
  const lista = acao.op === 'guardar' ? b.bolsa.mochila : bau.itens;
  const item = b.ctx.conteudo.itens.get(lista.find(i => i.invId === acao.invId)?.itemId ?? '');
  const regras = b.ctx.balance.inventario;
  const motivo: MotivoDoMundo | null = !item ? 'sem_item' : acao.op === 'guardar'
    ? guardarNoBanco(bau, b.bolsa, item, acao.invId, acao.qtd, slots(b, acesso), regras.pilhaMax)
    : tirarDoBanco(bau, b.bolsa, item, acao.invId, acao.qtd, regras);
  if (motivo) b.avisar({ tipo: 'recusa', motivo });
  else a.ateMs = b.agora + b.ctx.balance.mundo.acampamento.duraMin * 60000;
  b.avisar(avisoDaCaixa(b, acesso));
}
