import { pistas, aceitarResgate } from './resgate-saque';
import type { EstadoJogo } from '../core/estado';
import type { EncontrosDeMissao } from './encontros-de-missao';
import { fonteDeMissoesPerto } from './sala-viagem';
// O balcão da vila do Mundo (marco 30, 30/10/2026, D-129): o quadro de missões e o banco. A sala monta o balcão de
// quem pediu (a entidade, a ficha, onde está e o que tem perto) e estes atendimentos fazem o resto, respondendo por
// avisos. Tudo precisa do NPC perto (o banco abre em qualquer vila; o quadro só oferece as missões da sua vila,
// mas entrega as de qualquer uma). Puro.

import { regiaoDaMissao } from './reputacao';
import { gerarContratos, type PapelDeEncontro } from './gerar-missoes';
import type { RegiaoDoMundo } from './reino';
import { horaDoMundo } from './ciclo';
import type { ContextoSimulacao } from '../core/contexto';
import type { Bolsa, Entidade } from '../entities/entidade';
import type { AcaoDoMundo } from './acoes';
import type { AvisoDoMundo, MarcosDeClasse, MotivoDoMundo } from './avisos';
import { guardarItem } from '../progression/inventario';
import { kitDeClasse } from '../progression/kits-de-classe';
import { guardarNoBanco, moverOuro, slotsDoBanco, tirarDoBanco } from './banco';
import type { FichaDoMundo } from './ficha-mundo';
import { abandonarMissao, aceitarMissao, diaDe, entregarMissao, feitasNoDia, ofertasDoQuadro, type MissaoDoMundo } from './missoes-mundo';
import { territorioDoLugar, type PapelNpc, type Reino } from './reino';

export interface Balcao {
  ctx: ContextoSimulacao;
  reino: Reino;
  e: Entidade;
  bolsa: Bolsa;
  ficha: FichaDoMundo;
  /** A região com vila onde a sessão está (null fora delas). */
  vila: string | null;
  /**
   * Marco 38 (08/11/2026, D-142): de quem são as missões que a sessão vê: a vila (perto da balconista da taverna) ou
   * o andarilho (`npc:<id>`) perto dela; null longe de todos. O falante, quando é um andarilho.
   */
  fonte: string | null;
  regiao?: RegiaoDoMundo;
  encontro?: { papel: PapelDeEncontro; ate: number; vagas: number; janela: number; protegido?: Entidade; aceitar: () => void };
  falante?: { nome: string; fala: string };
  /** Relógio de parede do servidor (ms). */
  agora: number;
  perto: (papel: PapelNpc) => boolean;
  avisar: (a: AvisoDoMundo) => void;
  /** Põe o item na mochila (ou no chão, se não couber). */
  dar: (itemId: string) => void;
  darXp: (xp: number) => void;
}

const recusar = (b: Balcao, motivo: MotivoDoMundo): void => {
  b.avisar({ tipo: 'recusa', motivo });
};

/** As missões do reino por id (montado uma vez por reino). */
const PORID = new WeakMap<Reino, ReadonlyMap<string, MissaoDoMundo>>();
export function missoesPorId(reino: Reino): ReadonlyMap<string, MissaoDoMundo> {
  let m = PORID.get(reino);
  if (!m) {
    m = new Map(reino.missoes.map((x) => [x.id, x]));
    PORID.set(reino, m);
  }
  return m;
}

function contratos(b: Balcao): MissaoDoMundo[] {
  if (!b.regiao || !b.fonte || (b.encontro && (b.encontro.ate <= b.agora || b.encontro.vagas <= 0))) return [];
  const locais = gerarContratos({ reino: b.reino, conteudo: b.ctx.conteudo, regiao: b.regiao, fonte: b.fonte,
    janela: b.encontro?.janela ?? Math.floor(b.agora / 21_600_000), nivel: b.e.nivel,
    ...(b.encontro && { papel: b.encontro.papel }), ...(b.encontro?.protegido && { protegido: b.encontro.protegido.preset }) }, b.encontro ? 1 : 3);
  // É possível ganhar reputação antes de pagar pela primeira visita.
  if (b.fonte === b.reino.inicio && !b.encontro) {
    for (const regiao of b.reino.regioes) {
      if (!regiao.vila || regiao.id === b.reino.inicio) continue;
      const patrulha = gerarContratos({ reino: b.reino, regiao, conteudo: b.ctx.conteudo, fonte: b.fonte,
        janela: Math.floor(b.agora / 21_600_000), nivel: b.e.nivel }, 10)
        .find(m => m.alvo.tipo === 'cacar' && m.alvo.regiao === regiao.id);
      if (patrulha) locais.push({ ...patrulha, nome: 'Patrulha de ' + regiao.vila.nome });
    }
  }
  return locais;
}

function ofertas(b: Balcao, geradas: readonly MissaoDoMundo[]): string[] {
  const m = b.ctx.balance.mundo.missoes;
  const noite = horaDoMundo(b.agora, b.ctx.balance.mundo.ciclo).fase === 'noite';
  const antigas = b.fonte && !b.encontro ? ofertasDoQuadro(b.reino.missoes, b.fonte, diaDe(b.agora), m.ofertasPorQuadro, noite ? m.ofertasDaNoite : 0) : [];
  return [...geradas.map(x => x.id), ...antigas];
}

function marcosDeClasse(b: Balcao): MarcosDeClasse {
  return {
    classe: b.bolsa.classeId, nivel: b.e.nivel, recebidos: [...(b.ficha.missoes.kitsRecebidos ?? [])],
    livres: Math.max(0, b.ctx.balance.inventario.capacidade - b.bolsa.mochila.length),
  };
}

function resgatarKit(b: Balcao, nivel: number): MotivoDoMundo | null {
  const kit = kitDeClasse(b.bolsa.classeId, nivel);
  const missoes = b.ficha.missoes;
  if (!kit || nivel > b.ctx.balance.xp.nivelMax || missoes.kitsRecebidos?.includes(nivel)) return 'missao_invalida';
  if (nivel > b.e.nivel) return 'missao_incompleta';

  // Só transfere as entradas e avança o contador depois que o kit inteiro couber.
  const bolsa = { ...b.bolsa, mochila: [...b.bolsa.mochila] };
  for (const id of kit.itens) {
    const item = b.ctx.conteudo.itens.get(id);
    if (item?.tipo !== 'equipamento') return 'sem_item';
    if (!guardarItem(bolsa, item, 1, b.ctx.balance.inventario)) return 'mochila_cheia';
  }
  b.bolsa.mochila = bolsa.mochila;
  b.bolsa.proximoInv = bolsa.proximoInv;
  (missoes.kitsRecebidos ??= []).push(nivel);
  b.avisar({ tipo: 'recompensa', nome: kit.nome, itens: kit.itens, ouro: 0, xp: 0 });
  return null;
}

/** O quadro da vila (ou do andarilho): as ofertas do dia, as aceitas e as já entregues hoje. */
export function avisoDoQuadro(b: Balcao): AvisoDoMundo {
  const geradas = contratos(b);
  const encomenda = b.ficha.missoes.ativas.find(a => a.contrato?.alvo.tipo === 'entregar' && a.contrato.alvo.comprador === b.fonte)?.contrato;
  const falante = b.falante && encomenda ? { ...b.falante, fala: 'Veio pela encomenda? Ponha a mercadoria aqui para eu conferir e pagar.' } : b.falante;
  return {
    tipo: 'quadro',
    ...(b.vila && b.fonte === b.vila && { resgates: pistas(b.ficha, b.reino, b.ctx.conteudo, b.agora) }),
    ...(b.vila && b.fonte === b.vila && territorioDoLugar(b.reino, b.vila).id === 'reino_central' && { nivelSino: b.e.nivel }),
    marcos: marcosDeClasse(b),
    ...(b.fonte && { fonte: b.fonte }),
    contratos: geradas,
    ...(b.encontro && { encontro: { ate: b.encontro.ate, vagas: b.encontro.vagas } }),
    ofertas: ofertas(b, geradas),
    ativas: b.ficha.missoes.ativas.map((a) => ({ ...a })),
    feitasHoje: feitasNoDia(b.ficha, diaDe(b.agora)),
    ...(falante && { falante }),
  };
}

export function avisoDoBanco(b: Balcao): AvisoDoMundo {
  const r = b.ficha.bauResgate;
  return { tipo: 'banco', ...(r && { bauResgate: { itens: r.itens, ouro: r.ouro } }), itens: b.ficha.banco.itens.map((i) => ({ ...i })), ouro: b.ficha.banco.ouro, slots: slotsDoBanco(b.ctx.balance) };
}

export function atenderMissao(b: Balcao, acao: Extract<AcaoDoMundo, { a: 'missao' }>): boolean {
  if (acao.op === 'listar' || acao.op === 'resgatarKit') {
    if (acao.op === 'resgatarKit') {
      const motivo = resgatarKit(b, acao.nivel);
      if (motivo) recusar(b, motivo);
    }
    b.avisar({ tipo: 'missoes', resgates: pistas(b.ficha, b.reino, b.ctx.conteudo, b.agora).filter(r => r.aceita), marcos: marcosDeClasse(b), ativas: b.ficha.missoes.ativas.map((a) => ({ ...a })), ativasMax: b.ctx.balance.mundo.missoes.ativasMax });
    return false;
  }
  if (!b.fonte) {
    recusar(b, 'longe');
    return false;
  }
  if (acao.op === 'aceitar' && acao.id.startsWith('saque-')) {
    if (b.fonte !== b.vila || !aceitarResgate(b.ficha.resgates ?? [], acao.id, b.agora)) recusar(b, 'missao_invalida');
    b.avisar(avisoDoQuadro(b));
    return false;
  }
  let aceitou = false;
  const dia = diaDe(b.agora);
  if (acao.op === 'aceitar') {
    const geradas = contratos(b);
    const motivo = aceitarMissao(b.ficha, ofertas(b, geradas), acao.id, dia, b.ctx.balance.mundo.missoes.ativasMax);
    if (motivo) recusar(b, motivo);
    else {
      aceitou = true;
      const contrato = geradas.find(m => m.id === acao.id);
      const ativa = b.ficha.missoes.ativas.at(-1);
      const missao = contrato ?? missoesPorId(b.reino).get(acao.id);
      const regiao = missao && regiaoDaMissao(b.reino, missao, b.regiao?.id);
      if (ativa && regiao) ativa.regiao = regiao;
      if (contrato && ativa) {
        Object.assign(ativa, { contrato, inicio: b.agora, quedas: 0 });
        b.encontro?.aceitar();
        if (b.encontro) b.encontro.vagas = 0;
      }
    }
  } else if (acao.op === 'abandonar') {
    const motivo = abandonarMissao(b.ficha, acao.id);
    if (motivo) recusar(b, motivo);
  } else {
    const origem = b.ficha.missoes.ativas.find(a => a.id === acao.id)?.regiao;
    const r = entregarMissao(b.ficha, missoesPorId(b.reino), b.bolsa.mochila, acao.id, dia, b.fonte, b.agora);
    if (typeof r === 'string') {
      recusar(b, r);
    } else {
      const regiao = regiaoDaMissao(b.reino, r, origem);
      if (regiao) {
        const reputacao = b.ficha.reputacao ??= {};
        reputacao[regiao] = (reputacao[regiao] ?? 0) + 1;
        // Fora de uma vila, a missão local pode reparar uma morte sem conceder desconto em dobro.
        const dividas = b.ficha.penalidadesNpc;
        if (dividas?.[regiao] && !b.reino.regioes.find(r => r.id === regiao)?.vila) {
          dividas[regiao]--;
        }
      }
      b.bolsa.ouro += r.recompensa.ouro;
      if (r.recompensa.xp > 0) b.darXp(r.recompensa.xp);
      for (const itemId of r.recompensa.itens) b.dar(itemId);
      b.avisar({ tipo: 'recompensa', nome: r.nome, ...(regiao && { reputacao: b.reino.regioes.find(x => x.id === regiao)?.nome ?? regiao }), itens: [...r.recompensa.itens], ouro: r.recompensa.ouro, xp: r.recompensa.xp });
    }
  }
  b.avisar(avisoDoQuadro(b));
  return aceitou;
}

export function atenderBanco(b: Balcao, acao: Extract<AcaoDoMundo, { a: 'banco' | 'bancoOuro' }>): void {
  if (!b.perto('banco')) {
    recusar(b, 'longe');
    return;
  }
  let motivo: MotivoDoMundo | null;
  if (acao.a === 'bancoOuro') {
    motivo = moverOuro(b.ficha.banco, b.bolsa, acao.op, acao.valor, b.ctx.balance.economia.ouroMax);
  } else {
    const lista = acao.op === 'guardar' ? b.bolsa.mochila : b.ficha.banco.itens;
    const item = b.ctx.conteudo.itens.get(lista.find((i) => i.invId === acao.invId)?.itemId ?? '');
    const regras = b.ctx.balance.inventario;
    motivo = !item
      ? 'sem_item'
      : acao.op === 'guardar'
        ? guardarNoBanco(b.ficha.banco, b.bolsa, item, acao.invId, acao.qtd, slotsDoBanco(b.ctx.balance), regras.pilhaMax)
        : tirarDoBanco(b.ficha.banco, b.bolsa, item, acao.invId, acao.qtd, regras);
  }
  if (motivo) recusar(b, motivo);
  b.avisar(avisoDoBanco(b));
}

function horaDaTaverna(agora: number): string {
  const falas = ['Puxe uma cadeira. A caravana chegou cedo e deixou alguns pedidos.', 'A sopa ainda está quente. Quer ouvir o que se anda pedindo por aqui?', 'Deixaram estas encomendas comigo. Leia os detalhes antes de dar sua palavra.'];
  return falas[Math.floor(agora / 21_600_000) % falas.length] ?? falas[0] ?? '';
}

export function interlocutorDoBalcao(estado: EstadoJogo, e: Entidade, alcance: number, rz: RegiaoDoMundo | null,
  regiao: RegiaoDoMundo | null, encontros: EncontrosDeMissao, identidade: string, agora: number, ref?: string) {
  const vila = rz?.vila ? rz.id : null;
  const fonte = fonteDeMissoesPerto(estado, e, alcance, vila, ref);
  const evento = fonte?.andarilho ? encontros.oferta(estado, fonte.andarilho, identidade, agora) : null;
  const andarilho = fonte?.andarilho ? rz?.andarilhos?.find((a) => a.id === fonte.andarilho) : undefined;
  const fonteId = fonte?.andarilho?.startsWith('encontro_') && !evento ? null : fonte?.fonte ?? null;
  return { vila, fonte: fonteId,
    ...(regiao && { regiao }), ...(evento ?? {}),
    ...(fonteId === vila && rz?.vila && { falante: { nome: `Taverneira de ${rz.vila.nome}`, fala: horaDaTaverna(agora) } }),
    ...(andarilho ? { falante: { nome: andarilho.nome, fala: andarilho.fala } } : {}),
  };
}
