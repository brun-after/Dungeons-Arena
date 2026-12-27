import { diaDoCiclo } from './ciclo';
import { MAGIAS_DA_FOGUEIRA, type MagiaDaFogueira } from './magias-fogueira';
import { type SeloAtivo, estoqueDoMaterial, itensDaFila, saudeDoAcampamento, seloAtual, opcoesDoAcampamento } from './selos';
import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { msDe, ticksDe } from '../core/tempo';
import { PREFIXO_ACAMPAMENTO } from '../world/fogo-aceso';
import { barracasNoChao, raioDoAcampamento, membrosDoAcampamento, registrarEntrada, registrarSaida, slotsDoBauDaParty, type BarracaDoAcampamento } from './acampamento-party';
import { chaveDoDono } from './objetos-mundo';
import { novoObjeto } from '../world/objeto-novo';
import { bloqueada } from './barracas';
import { passavel } from '../world/fase';
import type { AvisoDoMundo, MotivoDoMundo } from './avisos';
import { moverOuro, guardarNoBanco, tirarDoBanco } from './banco';
import type { Balcao } from './balcao';
import type { AcaoDoMundo } from './acoes';
import type { FichaDoMundo } from './ficha-mundo';

export interface AcampamentoDaFicha {
  espalhados?: import('./saque-compartilhado').Espalhado[];
  dropsNoChao?: import('./loot-de-selo').DropNoChao[];
  nivelFogueira?: number;
  magiaFogueira?: MagiaDaFogueira;
  simuladoAteMs?: number;
  xpAusente?: { instante: number; valor: number };
  lonaDono?: BarracaDoAcampamento['estilo'];
  posicaoTotem?: Celula;
  posicaoCaixa?: Celula; // Deslocamento a partir da fogueira.
  dia?: number;
  circulo?: number;
  grau?: number;
  selos?: SeloAtivo[];
  /** 06/12/2026 (D-218): a investida de agora na defesa (mundo/painel-acampamentos.ts); não vai para o save. */
  ataque?: { inicioMs: number; ultimoMs: number; perda: number };
  /**
   * O baú e a gestão da party (D-217, mundo/acampamento-party.ts): os acessos que o dono liberou, as cotas de cada um
   * no baú, as barracas e os acampamentos mesclados neste.
   */
  compartilhado?: {
    grupo: string; usuarios: string[]; bau: AcampamentoDaFicha['caixa'];
    nomeParty?: string;
    contas?: Record<string, string>;
    acessos?: Record<string, 'bau' | 'gestao'>;
    cotas?: import('./acampamento-party').Cotas;
    barracas?: import('./acampamento-party').BarracaDoAcampamento[];
    mesclados?: string[];
  };
  /** D-217: guardado inteiro dentro do acampamento de outro membro da party (volta quando a party acaba). */
  mesclado?: import('./acampamento-party').Mescla;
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
  const ativos = todos.filter(a => a.ateMs > agora || a.caixa.itens.length || a.caixa.ouro || a.compartilhado?.bau.itens.length || a.compartilhado?.bau.ouro || a.mesclado || membrosDoAcampamento(a.compartilhado, '').length);
  const [primeiro, ...outros] = ativos;
  if (primeiro) f.acampamento = primeiro;
  else delete f.acampamento;
  f.acampamentos = outros;
  return ativos;
}

export function acampamentoValido(f: FichaDoMundo, agora: number, regiao?: string): AcampamentoDaFicha | null {
  // D-217: o acampamento guardado numa mescla não está no mapa (não se abre, não se defende).
  return acampamentosValidos(f, agora).find(a => !a.mesclado && (!regiao || a.regiao === regiao)) ?? null;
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
      // D-217: montar de novo um acampamento que já existe é mudá-lo de lugar (nada mais muda).
      a.x = ev.x;
      a.y = ev.y;
      a.nivelFogueira = ev.nivelFogueira ?? f.personagem.nivel;
      a.posicaoCaixa = { x: ev.caixaDx, y: ev.caixaDy };
    }
    if (ev.t !== 'acampamentoMontado') delete a.magiaFogueira;
    if (ev.t === 'fogueiraRecolhida') a.acesoAteMs = 0;
    if (ev.t === 'acampamentoAceso') a.acesoAteMs = agoraMs + msDe(ev.ateTick - tick);
    f.acampamento = a;
    f.acampamentos = ativos.filter(x => x !== a);
  }
}

/** Quem entra na região do seu acampamento encontra a fogueira e a caixa (a sala pode ter sido refeita). */
export function garantirAcampamento(estado: EstadoJogo, ctx: ContextoSimulacao, ficha: FichaDoMundo, regiao: string, dono: string, agoraMs: number): void {
  const a = acampamentosValidos(ficha, agoraMs).find(x => x.regiao === regiao && !x.mesclado);
  const ref = `${PREFIXO_ACAMPAMENTO}${dono}`;
  if (a?.regiao !== regiao) return;
  if (estado.objetos.some((o) => o.ref === ref && o.x === a.x && o.y === a.y)) { sincronizarBarracas(estado, ctx, a, dono, ficha.personagem.nome); return; }
  const id = `acamp_${regiao}_${dono}`;
  const ateTick = a.acesoAteMs > agoraMs ? estado.tick + ticksDe(a.acesoAteMs - agoraMs) : a.acesoAteMs ? -1 : 0;
  const selo = seloAtual(a, agoraMs);
  estado.objetos.push(novoObjeto(id, 'fogueira', a.x, a.y, { ref, valor: ateTick, ...(ateTick > estado.tick && a.magiaFogueira && { magiaFogueira: a.magiaFogueira }), nivelFogueira: a.nivelFogueira ?? ficha.personagem.nivel, protecao: { circulo: a.dia !== diaDoCiclo(agoraMs, ctx.balance.mundo.ciclo) || (a.circulo ?? 12) > 0, selos: selo ? [selo.tipo] : [] } }));
  const caixa = [...(a.posicaoCaixa ? [a.posicaoCaixa] : []), { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }].map((d) => ({ x: a.x + d.x, y: a.y + d.y })).find((c) => passavel(ctx.fase, c.x, c.y));
  const totem = [...(a.posicaoTotem ? [a.posicaoTotem] : []), { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 0 }, { x: 0, y: -1 }].map(d => ({ x: a.x + d.x, y: a.y + d.y })).find(c => passavel(ctx.fase, c.x, c.y) && (c.x !== caixa?.x || c.y !== caixa.y));
  if (totem) estado.objetos.push(novoObjeto(`${id}_totem`, 'totem_acampamento', totem.x, totem.y, { ref }));
  if (caixa) estado.objetos.push(novoObjeto(`${id}_caixa`, 'caixa_acampamento', caixa.x, caixa.y, { ref }));
  sincronizarBarracas(estado, ctx, a, dono, ficha.personagem.nome);
}

/** As células em volta da fogueira para a barraca que não cabe no lugar dela (do anel de 2 ao de 8). */
const EM_VOLTA: readonly Celula[] = [2, 3, 4, 5, 6, 7, 8].flatMap(r => Array.from({ length: 8 * r }, (_, i) => {
  const lado = Math.floor(i / (2 * r)), passo = (i % (2 * r)) - r;
  return lado === 0 ? { x: passo, y: -r } : lado === 1 ? { x: r, y: passo } : lado === 2 ? { x: -passo, y: r } : { x: -r, y: -passo };
}));

/** D-217: as barracas da party em volta da fogueira, como estão no acampamento (sai a de quem saiu, entra a nova). */
export function sincronizarBarracas(estado: EstadoJogo, ctx: ContextoSimulacao, a: AcampamentoDaFicha, dono: string, nomeDono = '', nestaRegiao?: (o: Celula) => boolean): void {
  const ref = `${PREFIXO_ACAMPAMENTO}${dono}`;
  const fogo = estado.objetos.find(o => o.tipo === 'fogueira' && o.ref === ref &&
    (nestaRegiao ? nestaRegiao(o) : o.x === a.x && o.y === a.y));
  if (!fogo) return;
  const raio = raioDoAcampamento(a, ctx.balance.mundo.acampamento.party);
  if (fogo.protecao) fogo.protecao.raio = raio;
  const prefixo = 'acamp_' + a.regiao + '_' + dono + '_barraca_';
  const barracas = barracasNoChao(a, dono, nomeDono); // D-218: a do dono existe mesmo sem party
  const lugar = (b: BarracaDoAcampamento) => ({ x: fogo.x + b.dx, y: fogo.y + b.dy });
  estado.objetos = estado.objetos.filter(o => o.tipo !== 'barraca_acampamento' || !o.objetoId.startsWith(prefixo) || barracas.some(b => b.dono === o.inquilino));
  for (const b of barracas) {
    const atual = estado.objetos.find(o => o.objetoId === prefixo + b.dono);
    if (atual && Math.hypot(atual.x-fogo.x,atual.y-fogo.y)<raio) continue;
    if (atual) estado.objetos = estado.objetos.filter(o => o !== atual);
    // O lugar dela; se for árvore, rocha ou já tiver objeto, a célula livre mais perto em volta da fogueira.
    const ocupada = (x: number, y: number) => Math.hypot(fogo.x - x, fogo.y - y) >= raio ||
      (nestaRegiao && !nestaRegiao({ x, y })) || bloqueada(estado.objetos,ctx,{ x,y });
    const base = lugar(b);
    const c = !ocupada(base.x, base.y) ? base : EM_VOLTA.map(d => ({ x: fogo.x + d.x, y: fogo.y + d.y })).find(p => !ocupada(p.x, p.y));
    if (!c) continue;
    estado.objetos.push(novoObjeto(`acamp_${a.regiao}_${dono}_barraca_${b.dono}`, 'barraca_acampamento', c.x, c.y, { ref, inquilino: b.dono, nomeInquilino: b.nome, ...(b.estilo && { lona: { formato: b.estilo.formato, cor: b.estilo.cor, aberta: b.estilo.aberta } }) }));
  }
}

/** Onde renasce quem morreu: o acampamento que vale, ou null (a vila). */
export function renascerNoAcampamento(ficha: FichaDoMundo, agoraMs: number): (Celula & { regiao: string }) | null {
  // Uma barraca na ficha é só uma referência. O anfitrião precisa confirmar o acesso.
  const a = acampamentoValido(ficha, agoraMs);
  return a ? { regiao: a.regiao, x: a.x, y: a.y } : null;
}

export interface CaixaAberta {
  totem?: boolean;
  a: AcampamentoDaFicha;
  compartilhada: boolean;
  propria: boolean;
  /** D-217: o dono do acampamento e se quem abriu pode gerir (o dono, ou o membro com a gestão liberada). */
  dono: string;
  gere: boolean;
  /** D-218: quem abriu é outro personagem da conta do dono (usa e gere sem permissão). */
  participante?: string;
}

export function slotsDaCaixa(b: Balcao, acesso: CaixaAberta): number {
  // D-217: o baú da party cresce uma mochila por barraca.
  const capacidade = b.ctx.balance.inventario.capacidade;
  return acesso.compartilhada ? slotsDoBauDaParty(acesso.a, capacidade) : capacidade * 2;
}

export function avisoDaCaixa(b: Balcao, acesso: CaixaAberta): AvisoDoMundo {
  const { a, propria, compartilhada } = acesso;
  const opcoes = opcoesDoAcampamento(b, a, propria, compartilhada, acesso.gere);
  // O combustível só é oferecido no totem. A lista de selos e reforços independe dele.
  if (acesso.totem && acesso.gere) {
    for (const [chave, { madeira }] of Object.entries(MAGIAS_DA_FOGUEIRA)) {
      const { mochila, bau, total } = estoqueDoMaterial(b.bolsa, a, madeira, propria);
      const nome = b.ctx.conteudo.itens.get(madeira)?.nome ?? madeira;
      opcoes.push({ chave, nome, estoque: { mochila, bau }, indisponivel: !total });
    }
  }
  const bau = compartilhada && a.compartilhado ? a.compartilhado.bau : a.caixa;
  if (acesso.totem) return { tipo: 'banco', caixa: true, itens: [], ouro: 0, slots: 0, titulo: 'Totem do acampamento',
    gestao: { ...(a.acesoAteMs > b.agora && a.magiaFogueira && { magiaFogueira: a.magiaFogueira }), nivelFogueira: a.nivelFogueira ?? 1, fogoMs: Math.max(0, a.acesoAteMs - b.agora), circulo: a.circulo ?? 12, grau: a.grau ?? 0, fila: itensDaFila(a, b.agora), saude: saudeDoAcampamento(a, b.agora, b.ctx.balance.mundo.ciclo) },
    opcoes: [...(a.acesoAteMs && a.acesoAteMs <= b.agora ? [{ chave: 'recolher', nome: 'Recolher as brasas' }] : []), ...opcoes.filter(op => op.chave !== 'party' && op.chave !== 'pessoal')] };
  return { tipo: 'banco', itens: bau.itens.map(i => ({ ...i })), ouro: bau.ouro, slots: slotsDaCaixa(b, acesso), caixa: true,
    titulo: compartilhada ? 'Baú da party' : 'Meu baú pessoal', opcoes: opcoes.filter(op => op.chave === 'party' || op.chave === 'pessoal') };
}

export function atenderCaixa(b: Balcao, acao: Extract<AcaoDoMundo, { a: 'banco' | 'bancoOuro' }>, acesso: CaixaAberta): void {
  if (acesso.totem) return;
  const { a, compartilhada } = acesso;
  const bau = compartilhada && a.compartilhado ? a.compartilhado.bau : a.caixa;
  if (acao.a === 'bancoOuro') {
    const motivo = moverOuro(bau, b.bolsa, acao.op, acao.valor, b.ctx.balance.economia.ouroMax);
    if (motivo) b.avisar({ tipo: 'recusa', motivo });
    else a.ateMs = b.agora + b.ctx.balance.mundo.acampamento.duraMin * 60000;
    b.avisar(avisoDaCaixa(b, acesso));
    return;
  }
  const motivo = transferirNaCaixa(b, acao, acesso);
  if (motivo) b.avisar({ tipo: 'recusa', motivo });
  b.avisar(avisoDaCaixa(b, acesso));
}

export function transferirNaCaixa(b: Balcao, acao: Extract<AcaoDoMundo, { a: 'banco' }>, acesso: CaixaAberta): MotivoDoMundo | null {
  const { a, compartilhada } = acesso;
  const bau = compartilhada && a.compartilhado ? a.compartilhado.bau : a.caixa;
  const lista = acao.op === 'guardar' ? b.bolsa.mochila : bau.itens;
  const pilha = lista.find(i => i.invId === acao.invId);
  const refDaPilha = pilha?.ref ?? null;
  const item = b.ctx.conteudo.itens.get(pilha?.itemId ?? '');
  const regras = b.ctx.balance.inventario;
  const motivo: MotivoDoMundo | null = !item ? 'sem_item' : acao.op === 'guardar'
    ? guardarNoBanco(bau, b.bolsa, item, acao.invId, acao.qtd, slotsDaCaixa(b, acesso), regras.pilhaMax)
    : tirarDoBanco(bau, b.bolsa, item, acao.invId, acao.qtd, regras);
  if (!motivo) {
    a.ateMs = b.agora + b.ctx.balance.mundo.acampamento.duraMin * 60000;
    // D-217: no baú da party, cada um tem a sua cota (o que guardou volta para ele quando a party acaba).
    if (compartilhada && a.compartilhado && item) {
      const registro = { itemId: item.id, ref: refDaPilha };
      if (acao.op === 'guardar') registrarEntrada(a.compartilhado, acesso.participante ?? chaveDoDono(b.e), registro, acao.qtd);
      else registrarSaida(a.compartilhado, acesso.participante ?? chaveDoDono(b.e), registro, acao.qtd);
    }
  }
  return motivo;
}
