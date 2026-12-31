import { ticksDe } from '../core/tempo';
import type { EfeitoAtivo, Entidade } from '../entities/entidade';
import { REGISTRO_EFEITOS, type TipoEfeito } from './registro-efeitos';

// Os prazos são do jogador, compartilhados por todas as fontes, inclusive áreas persistentes.
// reacoesAte já é copiado nos instantâneos de rede e na simulação.
const LIVRE = ticksDe(2000);
const BLOQUEIO_ARENA = ticksDe(1750);
const GRUPOS = ['cc:bloqueio', 'cc:mira', 'cc:lento', 'cc:maldicao'] as const;
type Grupo = (typeof GRUPOS)[number];
const FORCA = 'cc:deslocamento';

// Só o bloqueio de outro jogador no Livre tem janela curta. Uma purificação conserva a origem.
const DUELO = 'cc:duelo';

function grupo(tipo: TipoEfeito): Grupo | undefined {
  const d = REGISTRO_EFEITOS[tipo];
  if (d.positivo) return;
  if (d.bloqueiaMovimento || d.bloqueiaAcoes !== 'nenhuma') return 'cc:bloqueio';
  if (d.lentidao) return 'cc:lento';
  if (d.erroPct || d.semVisao || d.contraSi || tipo === 'enfeiticado' || tipo === 'desafiado') return 'cc:mira';
  if (tipo === 'maldicao_cura') return 'cc:maldicao';
  return undefined;
}

export function protegidoDeControle(e: Entidade, tipo: TipoEfeito, tick: number): boolean {
  if (e.arquetipo !== 'jogador' || !e.reacoesAte) return false;
  const chave = grupo(tipo);
  return !!chave && (e.reacoesAte[chave] ?? 0) > tick;
}

/** Conta a partir do fim real, já com Vontade, tenacidade e resistências. */
export function registrarControle(e: Entidade, f: EfeitoAtivo, tick: number, duelo = false): void {
  if (e.arquetipo !== 'jogador' || f.ateTick <= tick) return;
  const chave = grupo(f.tipo);
  if (!chave) return;
  const prazos = e.reacoesAte ??= {};
  const curto = chave === 'cc:bloqueio' && duelo;
  prazos[chave] = f.ateTick + (curto ? BLOQUEIO_ARENA : LIVRE);
  if (curto) prazos[DUELO] = prazos[chave];
  if (f.tipo === 'arrastado') (e.reacoesAte ??= {})['cc:vento'] = f.ateTick;
}

/** Purificar, acordar, quebrar gelo e prolongar um controle mudam o fim do efeito. */
export function ajustarProtecao(e: Entidade, tick: number): void {
  const r = e.reacoesAte;
  if (e.arquetipo !== 'jogador' || !r) return;
  for (const chave of GRUPOS) {
    const ate = r[chave] ?? 0;
    const curto = chave === 'cc:bloqueio' && r[DUELO] === ate;
    const prazo = curto ? BLOQUEIO_ARENA : LIVRE;
    if (ate <= tick + prazo) continue;
    const ativo = e.efeitos.find(f => f.ateTick > tick && grupo(f.tipo) === chave &&
      (f.tipo !== 'arrastado' || lentoPeloVento(e, tick)));
    const fim = ativo?.ateTick ?? tick;
    // O vento pode renovar o dano periódico, mas não a lentidão.
    if (ativo?.tipo === 'arrastado' && fim >= ate - prazo) continue;
    if (fim + prazo === ate) continue;
    r[chave] = fim + prazo;
    if (curto) r[DUELO] = r[chave];
    if (chave === 'cc:bloqueio' && e.imuneTeiaAteTick === ate) e.imuneTeiaAteTick = r[chave];
  }
}

export function lentoPeloVento(e: Entidade, tick: number): boolean {
  return e.reacoesAte?.['cc:lento'] === undefined || tick < (e.reacoesAte['cc:vento'] ?? 0);
}

export function protegidoDeDeslocamento(e: Entidade, tick: number): boolean {
  return e.arquetipo === 'jogador' && (e.reacoesAte?.[FORCA] ?? 0) > tick;
}

export function registrarDeslocamento(e: Entidade, tick: number, moveu: boolean): boolean {
  if (moveu && e.arquetipo === 'jogador') (e.reacoesAte ??= {})[FORCA] = tick + LIVRE;
  return moveu;
}

export function limparProtecoesDeControle(e: Entidade): void {
  delete e.zonaControle;
  delete e.abrigoZona;
  if (!e.reacoesAte) return;
  for (const chave of [...GRUPOS, FORCA, DUELO, 'cc:vento']) Reflect.deleteProperty(e.reacoesAte, chave);
}
