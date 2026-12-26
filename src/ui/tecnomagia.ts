// A tecnomagia na interface (marco 63, 23/12/2026, D-239): o que cada tecla faz agora com o construto (vestir, plantar,
// desmontar, buscar com um aliado), os golpes, os saltos e o tempo de quem está na máquina, a tecla de interagir de quem
// está perto dela e os avisos. Só lê o estado; a regra é a de combat/artifice/, a mesma do servidor.

import { ehMaquinaVazia, encaixeDe, fimDaTroca, pecaDaSkill, pecasDoDono, portadorDaMaquina, regrasDe, tempoDaPeca } from '../combat/artifice/estado';
import { golpeDaTecla, opcaoDeInteragir } from '../combat/artifice/maquina';
import type { PecaMontada } from '../combat/artifice/tipos';
import { resolverHabilidade } from '../combat/compilar-habilidade';
import type { Habilidade } from '../combat/habilidades';
import type { InteracaoTecnomagia } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import type { EventosDaSimulacao } from '../core/eventos-simulacao';
import type { Barramento } from '../core/events';
import { msDe, ticksDe } from '../core/tempo';
import type { Entidade } from '../entities/entidade';
import { t } from '../i18n';
import { alvoDeInteracao } from '../world/interacao';
import type { EstadoBotao } from './habilidades';
import type { Fonte } from './gravuras/plano';

const nomeDe = (ctx: ContextoSimulacao, id: string): string => resolverHabilidade(ctx, id)?.nome ?? id;
const nomeDasPecas = (ctx: ContextoSimulacao, pecas: readonly PecaMontada[]): string =>
  encaixeDe(ctx, pecas)?.nome ?? pecas.map((p) => ctx.conteudo.artifice.pecas.get(p.peca)?.nome ?? p.peca).join(' e ');
const pct = (v: number, max: number): number => Math.max(0, Math.min(100, Math.ceil((v / Math.max(1, max)) * 100)));
const segundos = (ate: number, tick: number): number => Math.max(0, Math.ceil(msDe(ate - tick) / 1000));

/** A máquina do Artífice (com ele, com um aliado ou vazia) e quanto resta dela. */
function maquinaDele(estado: EstadoJogo, donoId: string) {
  const portador = portadorDaMaquina(estado, donoId), m = portador?.tecno?.maquina;
  return portador && m ? { portador, m, vida: ehMaquinaVazia(portador) ? portador.hp : m.vida } : null;
}

/** O botão da skill: o golpe da máquina, para quem está nela, ou o passo seguinte do construto. */
export function botaoDaTecnomagia(estado: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, h: Habilidade): Partial<EstadoBotao> | undefined {
  const m = j.tecno?.maquina, golpe = m && golpeDaTecla(ctx, j, h.id);
  if (m && golpe) {
    const g = resolverHabilidade(ctx, golpe.golpe), falta = m.prontos[golpe.indice] - estado.tick;
    return { recarga: Math.max(0, falta) / Math.max(1, ticksDe(regrasDe(ctx).maquina.golpeMs)), semMana: false, mana: 0, economia: 0, maximo: false, ligada: falta <= 0,
      guia: t('tecno.guia.golpe'), dica: `${g?.nome ?? h.nome}. ${ctx.conteudo.artifice.obras.get(m.obra)?.textos[golpe.indice] ?? ''}`, ...(g && { outra: g }) };
  }
  const peca = pecaDaSkill(ctx, h.id);
  if (!peca) return undefined;
  if (maquinaDele(estado, j.id)) return { semMana: true, dica: t('tecno.naMaquina', { nome: h.nome }) };
  const posta = pecasDoDono(estado, j.id).find((p) => p.peca.peca === peca);
  const p = posta?.peca ?? j.tecno?.guardadas?.find((g) => g.item.peca === peca)?.item;
  if (!p) return { dica: `${h.nome}. ${t('tecno.tecla.vestir')}` };
  const portador = posta?.portador, plantada = portador?.invocacao?.tecno === 'peca';
  const corpo = portador && !plantada ? tempoDaPeca(p, false, estado.tick) : p.corpoTicks;
  const chao = plantada ? tempoDaPeca(p, true, estado.tick) : p.chaoTicks;
  const acao = !portador ? (corpo ? 'vestir' : 'plantar') : plantada ? 'desmontar' : portador !== j ? 'buscar' : p.chaoTicks ? 'plantar' : 'desmontar';
  const troca = portador ? 0 : fimDaTroca(ctx, p) - estado.tick;
  if (!portador && troca <= 0) return { recarga: 1, dica: h.nome };
  const s = segundos(troca, 0);
  const onde = !portador ? t('tecno.guardada', { s }) : plantada ? t('tecno.plantada') : portador === j ? t('tecno.vestida') : t('tecno.comAliado', { quem: portador.nome });
  const inteira = plantada ? pct(portador.hp, portador.hpMax) : pct(p.integridade, p.max);
  const tempos = t('tecno.tempos', { corpo: segundos(corpo, 0), chao: segundos(chao, 0) });
  const guia = t(`tecno.guia.${acao}`);
  return { ligada: !!portador, recarga: 0, semMana: false, guia: portador ? guia : `${guia} ${s}s`,
    ...(acao !== 'desmontar' && { mana: 0, economia: 0, maximo: false }),
    duracao: !portador ? troca / ticksDe(regrasDe(ctx).janelaTrocaPecaMs) : plantada ? chao / p.maxChaoTicks : corpo / p.maxCorpoTicks,
    dica: `${t('tecno.peca', { nome: h.nome, pct: inteira })}, ${onde}. ${tempos} ${t(`tecno.tecla.${acao}`, { quem: portador?.nome ?? '' })}` };
}

/** O botão da ultimate com a máquina em campo: sair dela, chamá-la de volta, e o tempo que resta. */
export function botaoDaObra(estado: EstadoJogo, ctx: ContextoSimulacao, j: Entidade): { fracao: number; rotulo: string; resta: string } | null {
  if (!ctx.conteudo.artifice.pecas.size) return null;
  const d = maquinaDele(estado, j.id);
  if (!d) return null;
  const nome = nomeDe(ctx, d.m.obra), chamada = !!d.m.reservada || d.m.saiEm !== undefined;
  return { fracao: Math.max(0, d.m.fimTick - estado.tick) / Math.max(1, d.m.fimTick - d.m.desdeTick), resta: String(segundos(d.m.fimTick, estado.tick)),
    rotulo: d.portador === j ? t('tecno.sair', { nome }) : chamada ? t('tecno.desistir', { nome }) : t('tecno.chamar', { nome }) };
}

/** O chip ao lado da vida: a máquina em que a pessoa está, ou as peças no corpo dela. */
export function textoDaTecnomagia(ctx: ContextoSimulacao, e: Entidade, tick: number): string | null {
  const m = e.tecno?.maquina, pecas = e.tecno?.pecas;
  if (m) return t('tecno.maquina', { nome: nomeDe(ctx, m.obra), vida: pct(m.vida, m.vidaMax), s: segundos(m.fimTick, tick) });
  if (!pecas?.length) return null;
  const tempos = pecas.map((p) => `${segundos(tempoDaPeca(p, false, tick), 0)}s`).join(' / ');
  return `${t('tecno.peca', { nome: nomeDasPecas(ctx, pecas), pct: pct(pecas.reduce((s, p) => s + p.integridade, 0), pecas.reduce((s, p) => s + p.max, 0)) })} · ${tempos}`;
}

const SALTOS = [
  { qual: 'frente', id: 'salto_a_frente', icone: 'hab_salto_de_guerra' }, { qual: 'tras', id: 'salto_para_tras', icone: 'hab_salto_de_guerra' }, { qual: 'parado', id: 'salto_da_maquina', icone: 'tec_impacto' },
] as const;
/** Shift, V e X de quem está numa máquina: os três saltos dela no lugar dos movimentos da classe. */
export function saltoDaMaquina(e: Entidade | undefined, i: number, tick: number): { fonte: Fonte; nome: string; falta: number } | null {
  const m = e?.tecno?.maquina, s = SALTOS[i];
  if (!m || !s) return null;
  return { fonte: { id: s.id, icone: s.icone }, nome: t(`tecno.salto.${s.qual}`), falta: segundos(m.saltos[i] ?? 0, tick) };
}

/** O mesmo alvo para a legenda, o botão de toque e a tecla de interagir. */
export function acaoTecnomagia(estado: EstadoJogo, ctx: ContextoSimulacao, eu: Entidade): InteracaoTecnomagia | null {
  const o = opcaoDeInteragir(estado, ctx, eu);
  if (!o) return null;
  // Um baú, um NPC ou um portal sob os pés vem antes de devolver a peça que já está no corpo.
  if (o.tecno === 'devolver' && alvoDeInteracao(estado, ctx, eu)) return null;
  return { t: 'interagir', tecno: o.tecno, alvo: o.alvo };
}

export function textoTecnomagia(estado: EstadoJogo, ctx: ContextoSimulacao, eu: Entidade, tecla: string): string {
  const cmd = acaoTecnomagia(estado, ctx, eu);
  if (!cmd) return '';
  const alvo = buscarEntidade(estado, cmd.alvo), m = alvo?.tecno?.maquina ?? eu.tecno?.maquina;
  const pecas = cmd.tecno === 'devolver' ? eu.tecno?.pecas : alvo?.tecno?.pecas;
  const nome = cmd.tecno === 'vestir' || cmd.tecno === 'devolver' ? nomeDasPecas(ctx, pecas ?? []) : m ? nomeDe(ctx, m.obra) : '';
  return `${tecla} · ${t(`tecno.${cmd.tecno}`, { nome, quem: alvo?.nome ?? '' })}`;
}

export interface OpcoesAvisosTecnomagia {
  bus: Barramento<EventosDaSimulacao>;
  ctx: ContextoSimulacao;
  estado: () => EstadoJogo;
  idLocal: string;
  registrar: (texto: string) => void;
  aviso: (texto: string) => void;
  tecla: () => string;
}

/** Os avisos: o que é seu e o que muda para você (o pedido, a chamada de volta, a peça que quebrou). */
export function ligarAvisosDaTecnomagia({ bus, ctx, estado, idLocal, registrar, aviso, tecla }: OpcoesAvisosTecnomagia): void {
  bus.on('tecnomagia', (ev) => {
    const meu = ev.donoId === idLocal, nome = ev.obra ? nomeDe(ctx, ev.obra) : (ev.pecas ?? []).map((p) => ctx.conteudo.artifice.pecas.get(p)?.nome ?? p).join(' e ');
    const quem = buscarEntidade(estado(), ev.fase === 'pediu' ? ev.id : ev.donoId)?.nome ?? '';
    switch (ev.fase) {
      case 'montou': if (meu) registrar(t('tecno.chegou', { nome })); return;
      case 'encaixou': {
        const e = buscarEntidade(estado(), ev.id), unida = e && encaixeDe(ctx, e.tecno?.pecas)?.nome;
        if (meu && unida) registrar(t('tecno.encaixou', { nome: unida }));
        return;
      }
      case 'guardou': case 'quebrou': case 'venceu': case 'desabou': if (meu || ev.id === idLocal) registrar(t(`tecno.${ev.fase}`, { nome })); return;
      case 'pediu':
        if (meu) aviso(t('tecno.pediu', { quem, nome, tecla: tecla() }));
        else if (ev.id === idLocal) registrar(t('tecno.pedido', { quem: buscarEntidade(estado(), ev.donoId)?.nome ?? '' }));
        return;
      case 'chamou': if (ev.id === idLocal && !meu) aviso(t('tecno.vaiDescer', { quem, nome })); return;
      default: return;
    }
  });
}
