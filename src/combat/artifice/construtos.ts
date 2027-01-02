import { efeitosDeMaestria } from '../maestria-classe';
import { maestriaAtiva, fatorMaestria } from '../../progression/maestria-classe';
// Marco 63 (23/12/2026, D-239): o ciclo do construto (docs/ARTIFICE.md, "O ciclo"). A tecla da peça segue sempre o mesmo
// caminho: guardada, ela se veste; no corpo, vai para o chão; plantada, desmonta com um golpe em volta e deixa sucata.
// Pisar numa plantada veste de novo, sem recarga; um aliado do grupo veste a plantada com E e a mesma tecla devolve.
// Duas peças no mesmo corpo, ou plantadas lado a lado, se encaixam e dividem a integridade. A recarga só começa quando a
// peça sai do jogo. Puro.

import type { Celula, EntidadeId } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, novoId, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao, FaseDaTecnomagia, MotivoRecusa } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { criarEntidade, posicionar, vivo, type Entidade } from '../../entities/entidade';
import { podeFerir, relacao } from '../../modos/relacao';
import { fatorDeDominio, marcoDe } from '../../progression/dominio';
import { somaDeSintonia } from '../../progression/sintonia';
import { corpoCabe } from '../../world/corpo';
import { passavel } from '../../world/fase';
import { registrarRecarga } from '../cargas';
import { soltarDestrocos } from '../destrocos-soltos';
import { acaoBloqueada, aplicarEfeito, REGISTRO_EFEITOS } from '../efeitos';
import { tornarInvocacao } from '../efeitos-fluxo';
import { celulaOcupada, chebyshev } from '../geometria';
import { custoDaHabilidade, gastarMana, registrarMana } from '../mana';
import { habilidadeDoAtor, perfilPara } from '../perfil';
import { construirEfeito } from '../registro-efeitos';
import { runaDoAtor } from '../runas';
import { muralhaEm } from '../tatica';
import type { Peca } from './dados';
import {
  daqui, ehPlantado, encaixeDe, enxugarTecno, fimDaTroca, gastarIntegridade, integridadeDe, montagemDe, pecaDaSkill, pecasDoDono, regrasDe, tecnoDe, tempoDaPeca, type PecaMontada,
} from './estado';

const SEM_PRAZO_MS = 600000;
/** Quantas peças cabem num corpo (as duas da barra; o aliado leva as do mesmo encaixe). */
const MAX_NO_CORPO = 2;

export function avisar(
  estado: EstadoJogo, saida: EventoSimulacao[], fase: FaseDaTecnomagia, e: Entidade, donoId: EntidadeId,
  extra: { pecas?: readonly Peca[]; obra?: string; paraX?: number; paraY?: number; alvoId?: EntidadeId; n?: number; custoMana?: number } = {},
): void {
  saida.push({ t: 'tecnomagia', tick: estado.tick, id: e.id, donoId, fase, x: e.px, y: e.py, ...extra });
}

export const skillDaPeca = (ctx: Pick<ContextoSimulacao, 'conteudo'>, p: Peca): string => ctx.conteudo.artifice.pecas.get(p)?.skill ?? '';

/** Os aliados do mesmo grupo: só eles vestem o que é do Artífice. */
export function doGrupo(ctx: Pick<ContextoSimulacao, 'modo'>, dono: Entidade, e: Entidade): boolean {
  if (e.id === dono.id) return true;
  // Invocações, construtos e NPCs não vestem: só quem tem bolsa (uma pessoa, ou o companheiro que joga como ela).
  if (!e.bolsa || e.invocacao || relacao(dono, e, ctx.modo) !== 'aliado' || podeFerir(dono, e, ctx.modo)) return false;
  // No Mundo, a equipe é de todos os jogadores: o que conta é o grupo.
  return ctx.modo.id !== 'mundo' || (!!dono.grupo && dono.grupo === e.grupo);
}

function novaPeca(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, peca: Peca): PecaMontada {
  const id = skillDaPeca(ctx, peca);
  const opcoes = maestriaAtiva(ctx, dono, id)?.efeitos;
  const rClasse = ctx.balance.maestriaClasse;
  const vida = fatorMaestria(ctx, dono, id) * (opcoes?.includes('integridade') ? 1 + rClasse.integridadePct / 100 : 1);
  const tempo = opcoes?.includes('duracao') ? 1 + rClasse.duracaoPecaPct / 100 : 1;
  const max = Math.max(1, Math.round((dono.hpMax * vida * regrasDe(ctx).integridadePct * fatorDeDominio(ctx, dono, 'integridadePct')) / 100));
  const r = runaDoAtor(ctx, dono, skillDaPeca(ctx, peca), estado.tick);
  const ms = tempo * regrasDe(ctx).duracaoPecaMs * (1 + somaDeSintonia(ctx, dono, 'construtoDura', 'pct', estado.tick) / 100);
  const corpoTicks = ticksDe(ms), chaoTicks = ticksDe(ms * fatorDeDominio(ctx, dono, 'plantadoDuraPct'));
  return { peca, donoId: dono.id, integridade: max, max, runa: r?.runa ?? 'psiquico', faixa: r?.faixa ?? 0, desdeTick: estado.tick,
    corpoTicks, chaoTicks, maxCorpoTicks: corpoTicks, maxChaoTicks: chaoTicks };
}

/** Põe as peças no corpo. A que já estava ali fica; passando de duas, a mais antiga cai. */
export function vestir(estado: EstadoJogo, ctx: ContextoSimulacao, quem: Entidade, pecas: readonly PecaMontada[], saida: EventoSimulacao[], custoMana?: number): void {
  const t = tecnoDe(quem);
  const lista = [...(t.pecas ?? []).filter((p) => !pecas.some((n) => n.peca === p.peca && n.donoId === p.donoId)), ...pecas.map((p) => ({ ...p, desdeTick: estado.tick }))];
  t.pecas = lista;
  const donoId = pecas[0]?.donoId ?? quem.id;
  if (pecas.length && donoId === quem.id) (quem.perfuracao ??= {}).janelaAte = estado.tick + ticksDe(2000);
  avisar(estado, saida, 'vestiu', quem, donoId, { pecas: pecas.map((p) => p.peca), ...(custoMana !== undefined && { custoMana }) });
  if (encaixeDe(ctx, lista)) avisar(estado, saida, 'encaixou', quem, donoId, { pecas: lista.map((p) => p.peca) });
  const escudo = somaDeSintonia(ctx, buscarEntidade(estado, donoId) ?? quem, 'vestirEscudo', 'pct', estado.tick);
  if (escudo > 0) aplicarEfeito(estado, ctx, quem, construirEfeito('escudo', { valor: Math.max(1, Math.round((quem.hpMax * escudo) / 100)), duracaoMs: 6000 }), quem, null, saida);
}

const cabe = (estado: EstadoJogo, ctx: ContextoSimulacao, x: number, y: number) =>
  passavel(ctx.fase, x, y) && corpoCabe(ctx.fase, x, y, ctx.balance.movimento.raioCorpo) && !muralhaEm(estado, x, y);

/** A célula onde a peça pousa: a mirada, puxada para o alcance e para o chão livre mais perto dela. */
function pouso(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, mira: Celula): Celula | null {
  const alcance = regrasDe(ctx).plantarAlcance;
  const de = celulaOcupada(e);
  const d = chebyshev(de, mira);
  const k = d > alcance ? alcance / d : 1;
  const c = { x: Math.round(de.x + (mira.x - de.x) * k), y: Math.round(de.y + (mira.y - de.y) * k) };
  for (let r = 0; r <= 2; r++) {
    for (let j = -r; j <= r; j++) {
      for (let i = -r; i <= r; i++) {
        if (Math.max(Math.abs(i), Math.abs(j)) === r && cabe(estado, ctx, c.x + i, c.y + j)) return { x: c.x + i, y: c.y + j };
      }
    }
  }
  return null;
}

const RUMOS: Record<NonNullable<Entidade['olhando']>, [number, number]> = { N: [0, -1], NE: [1, -1], E: [1, 0], SE: [1, 1], S: [0, 1], SO: [-1, 1], O: [-1, 0], NO: [-1, -1] };

/** Para onde a tecla mira: o ponto, o caminho até o alvo (uma célula antes dele) ou duas células à frente. */
export function miraDe(estado: EstadoJogo, e: Entidade, alvo: EntidadeId | Celula | undefined): Celula {
  if (typeof alvo === 'object') return alvo;
  const outro = alvo === undefined ? undefined : buscarEntidade(estado, alvo);
  if (outro && outro !== e) {
    const d = Math.max(1, chebyshev(e, outro));
    const k = Math.max(0, d - 1) / d;
    return { x: Math.round(e.x + (outro.x - e.x) * k), y: Math.round(e.y + (outro.y - e.y) * k) };
  }
  const [dx, dy] = RUMOS[e.olhando ?? 'S'];
  return { x: e.x + dx * 2, y: e.y + dy * 2 };
}

/** O corpo de um construto ou de uma máquina: uma invocação aliada, que a IA das invocações não comanda. */
export function novoCorpo(estado: EstadoJogo, dono: Entidade, tipo: 'peca' | 'maquina', nome: string, lugar: Celula, vida: number, vidaMax: number, saida: EventoSimulacao[]): Entidade {
  const corpo = criarEntidade({ id: `${tipo === 'peca' ? 'construto' : 'maquina'}-${String(novoId(estado))}`, tipo: 'invocacao', nome, x: Math.round(lugar.x), y: Math.round(lugar.y), hpMax: Math.max(1, vidaMax), nivel: dono.nivel, defesa: dono.defesa });
  corpo.hp = Math.max(1, vida);
  posicionar(corpo, lugar.x, lugar.y);
  tornarInvocacao(corpo, dono, estado.tick, daqui(estado, SEM_PRAZO_MS), 0);
  if (corpo.invocacao) {
    corpo.invocacao.extra = true;
    corpo.invocacao.tecno = tipo;
  }
  if (dono.grupo) corpo.grupo = dono.grupo;
  estado.entidades.push(corpo);
  saida.push({ t: 'invocou', tick: estado.tick, donoId: dono.id, id: corpo.id });
  return corpo;
}

/** A parede da barreira plantada: três células de lado, no rumo de quem plantou. Os aliados passam por ela. */
function erguerParede(estado: EstadoJogo, ctx: ContextoSimulacao, corpo: Entidade, dono: Entidade): void {
  const largura = montagemDe(ctx, corpo)?.passiva.muralha ?? 0;
  derrubarParede(estado, corpo.id);
  if (largura <= 0) return;
  const rumo = tecnoDe(corpo).rumo ?? 0;
  const deitada = Math.abs(Math.sin(rumo)) >= Math.abs(Math.cos(rumo));
  const meio = Math.floor(largura / 2);
  for (let k = -meio; k <= meio; k++) {
    const x = corpo.x + (deitada ? k : 0), y = corpo.y + (deitada ? 0 : k);
    if (!passavel(ctx.fase, x, y)) continue;
    (estado.camposTaticos ??= []).push({
      id: novoId(estado), tipo: 'muralha', donoId: dono.id, equipe: dono.equipe, x, y, raio: 0, ateTick: daqui(estado, SEM_PRAZO_MS), proximoPulso: estado.tick, intervaloTicks: ticksDe(SEM_PRAZO_MS), efeito: null, construto: corpo.id,
    });
  }
}

export function derrubarParede(estado: EstadoJogo, corpoId: EntidadeId): void {
  if (!estado.camposTaticos?.some((c) => c.construto === corpoId)) return;
  estado.camposTaticos = estado.camposTaticos.filter((c) => c.construto !== corpoId);
  if (estado.camposTaticos.length === 0) delete estado.camposTaticos;
}

/** O nome que aparece sobre o corpo. */
function nomeDe(ctx: ContextoSimulacao, pecas: readonly PecaMontada[]): string {
  return encaixeDe(ctx, pecas)?.nome ?? ctx.conteudo.artifice.pecas.get(pecas[0]?.peca ?? 'canhao')?.nome ?? '';
}

/** As peças vão para o chão. Ao lado de outra do mesmo dono, encaixam nela. */
export function plantar(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, de: Entidade, pecas: PecaMontada[], lugar: Celula, saida: EventoSimulacao[]): Entidade {
  const perto = pecas.length === 1
    ? estado.entidades.find((e) => ehPlantado(e) && vivo(e) && e.invocacao?.donoId === dono.id && (e.tecno?.pecas?.length ?? 0) === 1 && Math.max(Math.abs(e.x - lugar.x), Math.abs(e.y - lugar.y)) <= regrasDe(ctx).encaixeRaio)
    : undefined;
  if (pecas.length && !ehPlantado(de)) (dono.perfuracao ??= {}).janelaAte = estado.tick + ticksDe(2000);
  const vindas = pecas.map((p) => ({ ...p, desdeTick: estado.tick }));
  const vida = integridadeDe(vindas), max = vindas.reduce((s, p) => s + p.max, 0);
  let corpo = perto;
  if (corpo) {
    sincronizar(corpo);
    const t = tecnoDe(corpo);
    t.pecas = [...(t.pecas ?? []), ...vindas];
    corpo.hpMax += max;
    corpo.hp += vida;
    corpo.nome = nomeDe(ctx, t.pecas);
  } else {
    corpo = novoCorpo(estado, dono, 'peca', nomeDe(ctx, vindas), lugar, vida, max, saida);
    tecnoDe(corpo).pecas = vindas;
  }
  const t = tecnoDe(corpo);
  t.rumo = Math.atan2(corpo.py - de.py, corpo.px - de.px);
  t.solto = Math.hypot(corpo.px - dono.px, corpo.py - dono.py) > 1;
  erguerParede(estado, ctx, corpo, dono);
  avisar(estado, saida, 'plantou', de, dono.id, { pecas: pecas.map((p) => p.peca), paraX: corpo.px, paraY: corpo.py, alvoId: corpo.id });
  if (perto && t.pecas) avisar(estado, saida, 'encaixou', corpo, dono.id, { pecas: t.pecas.map((p) => p.peca) });
  return corpo;
}

/** A vida do corpo plantado é a soma das peças: traz de volta para elas o que ele perdeu. */
export function sincronizar(corpo: Entidade): void {
  const pecas = corpo.tecno?.pecas;
  if (!pecas || !ehPlantado(corpo)) return;
  const falta = integridadeDe(pecas) - Math.max(0, corpo.hp);
  if (falta > 0) gastarIntegridade(pecas, falta);
  else if (falta < 0 && pecas[0]) pecas[0].integridade = Math.min(pecas[0].max, pecas[0].integridade - falta);
}

/** Tira o corpo do mundo sem morte, corpo nem saque. */
export function recolherCorpo(estado: EstadoJogo, corpo: Entidade): void {
  derrubarParede(estado, corpo.id);
  estado.entidades = estado.entidades.filter((e) => e !== corpo);
}

/** Tira uma peça (ou todas) de onde ela está e devolve o que saiu. */
export function tirarPecas(estado: EstadoJogo, ctx: ContextoSimulacao, portador: Entidade, quais: (p: PecaMontada) => boolean): PecaMontada[] {
  const t = portador.tecno;
  if (!t?.pecas) return [];
  sincronizar(portador);
  const saem = t.pecas.filter(quais);
  if (saem.length === 0) return [];
  // Toda troca passa aqui, inclusive o empréstimo e o Remanejar.
  const plantada = ehPlantado(portador);
  for (const p of saem) {
    p[plantada ? 'chaoTicks' : 'corpoTicks'] = tempoDaPeca(p, plantada, estado.tick);
    p.desdeTick = estado.tick;
  }
  t.pecas = t.pecas.filter((p) => !saem.includes(p));
  if (ehPlantado(portador)) {
    if (t.pecas.length === 0) recolherCorpo(estado, portador);
    else {
      portador.hpMax = t.pecas.reduce((s, p) => s + p.max, 0);
      portador.hp = Math.max(1, integridadeDe(t.pecas));
      portador.nome = nomeDe(ctx, t.pecas);
      const dono = buscarEntidade(estado, t.pecas[0]?.donoId ?? '');
      if (dono) erguerParede(estado, ctx, portador, dono);
    }
  }
  enxugarTecno(portador);
  return saem;
}

/** A sucata que o construto deixa: guarda o elemento da runa dele por 20 s. */
export function soltarSucata(estado: EstadoJogo, ctx: ContextoSimulacao, lugar: Celula, peca: Pick<PecaMontada, 'runa'>, quantidade: number, dono?: Entidade): void {
  const d = regrasDe(ctx).destrocos;
  const total = quantidade + (dono ? Math.round(marcoDe(ctx, dono, 'destrocosExtras')) : 0);
  const x = Math.round(lugar.x), y = Math.round(lugar.y);
  soltarDestrocos(estado, { x, y }, { x, y, quantidade: total, forma: 'engrenagem', abertoTick: Math.max(1, estado.tick), expiraEm: daqui(estado, d.duracaoMs), ...(peca.runa !== 'fisico' && { reacao: peca.runa }) }, true);
}

/** A recarga da peça que saiu do jogo começa agora. */
export function recarregar(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade | undefined, peca: Peca, ms?: number): void {
  if (!dono) return;
  const id = skillDaPeca(ctx, peca);
  const hab = habilidadeDoAtor(ctx, dono, id, estado.tick);
  if (hab) registrarRecarga(estado, `${dono.id}_${id}`, (ms ?? hab.recargaMs) * (1 + perfilPara(ctx, dono, hab).recargaPct / 100), hab);
}

/** A peça quebrou ou esgotou os dois prazos. */
export function quebrarPecas(estado: EstadoJogo, ctx: ContextoSimulacao, portador: Entidade, causa: 'quebrou' | 'venceu', saida: EventoSimulacao[], quais: (p: PecaMontada) => boolean = () => true): void {
  const saem = tirarPecas(estado, ctx, portador, quais);
  finalizarPecas(estado, ctx, portador, { x: portador.px, y: portador.py }, saem, causa, saida);
}

function finalizarPecas(estado: EstadoJogo, ctx: ContextoSimulacao, portador: Entidade, lugar: Celula, saem: PecaMontada[], causa: 'quebrou' | 'venceu', saida: EventoSimulacao[]): void {
  if (saem.length === 0) return;
  const d = regrasDe(ctx).destrocos;
  const dono = buscarEntidade(estado, saem[0]?.donoId ?? '');
  const cada = causa === 'venceu' ? d.prazo : saem.length > 1 ? d.encaixe / 2 : d.destruido;
  for (const p of saem) {
    soltarSucata(estado, ctx, lugar, p, cada, dono);
    recarregar(estado, ctx, dono, p.peca, causa === 'quebrou' ? regrasDe(ctx).recargaAoQuebrarMs : undefined);
  }
  saida.push({ t: 'tecnomagia', tick: estado.tick, id: portador.id, donoId: saem[0]?.donoId ?? portador.id, fase: causa, x: lugar.x, y: lugar.y, pecas: saem.map((p) => p.peca) });
}

export function guardarParaTroca(dono: Entidade, portador: Entidade, p: PecaMontada): void {
  (tecnoDe(dono).guardadas ??= []).push({ item: p, x: portador.px, y: portador.py });
}

export function processarGuardadas(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, saida: EventoSimulacao[]): void {
  const lista = dono.tecno?.guardadas;
  if (!lista) return;
  for (let i = lista.length - 1; i >= 0; i--) {
    const guardada = lista[i];
    if (!guardada) continue;
    const p = guardada.item;
    if (vivo(dono) && dono.habilidades.includes(skillDaPeca(ctx, p.peca)) && estado.tick < fimDaTroca(ctx, p)) continue;
    lista.splice(i, 1);
    finalizarPecas(estado, ctx, dono, guardada, [p], 'venceu', saida);
  }
  if (!lista.length) enxugarTecno(dono);
}

function retirarGuardada(dono: Entidade, p: PecaMontada): void {
  const t = dono.tecno;
  if (!t?.guardadas) return;
  t.guardadas = t.guardadas.filter((g) => g.item !== p);
  enxugarTecno(dono);
}

/** Só efetiva a recarga quando há uma peça para desmontar no fim da conjuração. */
export function aoDesmontar(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, peca: Peca, mira: Celula, saida: EventoSimulacao[]): boolean {
  const onde = pecasDoDono(estado, dono.id).find((p) => p.peca.peca === peca);
  // Se o primeiro prazo acabou durante a conjuração, o desmonte ainda sai na célula marcada.
  const p = onde?.peca ?? dono.tecno?.guardadas?.find((g) => g.item.peca === peca)?.item;
  if (!p) return false;
  if (onde) tirarPecas(estado, ctx, onde.portador, (q) => q === p);
  else retirarGuardada(dono, p);
  recarregar(estado, ctx, dono, peca);
  soltarSucata(estado, ctx, mira, p, regrasDe(ctx).destrocos.desmonte, dono);
  saida.push({ t: 'tecnomagia', tick: estado.tick, id: onde?.portador.id ?? dono.id, donoId: dono.id, fase: 'desmontou', x: mira.x, y: mira.y, pecas: [peca] });
  return true;
}

/**
 * A tecla do construto. Devolve a célula da peça plantada quando ela deve desmontar (o golpe segue pelo motor de
 * sempre, a qualquer distância); nos outros casos resolve tudo aqui e diz se deu certo.
 */
export function usarConstruto(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, id: string, alvo: EntidadeId | Celula | undefined, saida: EventoSimulacao[], recargaRestante: number): boolean | Celula {
  const recusar = (motivo: MotivoRecusa) => {
    saida.push({ t: 'acaoRecusada', tick: estado.tick, atorId: ator.id, habilidadeId: id, motivo });
    return false;
  };
  const peca = pecaDaSkill(ctx, id);
  if (!peca || !ator.habilidades.includes(id)) return recusar('sem_habilidade');
  const hab = habilidadeDoAtor(ctx, ator, id, estado.tick);
  if (!hab) return recusar('sem_habilidade');
  if (acaoBloqueada(ator, estado.tick, hab.tipoAtaque)) return recusar('bloqueado');
  // Enquanto a máquina existe, as duas peças estão nela.
  if (estado.entidades.some((e) => e.tecno?.maquina?.donoId === ator.id)) return recusar('ocupado');
  const onde = pecasDoDono(estado, ator.id).find((p) => p.peca.peca === peca);
  if (onde && ehPlantado(onde.portador)) return { x: onde.portador.x, y: onde.portador.y };
  if (onde && onde.portador !== ator) {
    // Com um aliado: volta para o corpo do Artífice, de qualquer distância.
    vestir(estado, ctx, ator, tirarPecas(estado, ctx, onde.portador, (p) => p.donoId === ator.id && p.peca === peca), saida);
    return true;
  }
  if (onde) {
    if (onde.peca.chaoTicks === 0) return celulaOcupada(ator);
    const lugar = pouso(estado, ctx, ator, miraDe(estado, ator, alvo));
    if (!lugar) return recusar('bloqueado');
    plantar(estado, ctx, ator, ator, tirarPecas(estado, ctx, ator, (p) => p.donoId === ator.id && p.peca === peca), lugar, saida);
    return true;
  }
  if (recargaRestante > 0) return recusar('recarga');
  const guardada = ator.tecno?.guardadas?.find((g) => g.item.peca === peca)?.item;
  if (guardada) {
    // Os comandos chegam antes do processamento dos prazos no mesmo tick.
    if (estado.tick >= fimDaTroca(ctx, guardada)) return recusar('recarga');
    if (guardada.corpoTicks > 0) vestir(estado, ctx, ator, [guardada], saida);
    else {
      const lugar = pouso(estado, ctx, ator, miraDe(estado, ator, alvo));
      if (!lugar) return recusar('bloqueado');
      plantar(estado, ctx, ator, ator, [guardada], lugar, saida);
    }
    retirarGuardada(ator, guardada);
    return true;
  }
  // A mesma conta das outras skills (combat/mana.ts), que é a que o botão mostra.
  const custo = custoDaHabilidade(ctx, ator, hab);
  if (ator.mana < custo.custoMana) return recusar('recurso');
  gastarMana(ator, custo.custoMana);
  registrarMana(estado, ator, [custo]);
  if (custo.semMana) delete ator.classeSemMana;
  vestir(estado, ctx, ator, [novaPeca(estado, ctx, ator, peca)], saida, custo.custoMana);
  efeitosDeMaestria(estado, ctx, ator, id, saida);
  return true;
}

/** O aliado que pode vestir este construto plantado agora (perto, do grupo, sem outra tecnomagia no corpo). */
export function podeVestirPlantado(estado: EstadoJogo, ctx: ContextoSimulacao, quem: Entidade, corpo: Entidade): boolean {
  const dono = corpo.invocacao && buscarEntidade(estado, corpo.invocacao.donoId);
  return quem.movimentoClasse?.modo?.jetpack !== 'alto' && !!dono && ehPlantado(corpo) && vivo(corpo) && vivo(quem) && !quem.tecno?.maquina && doGrupo(ctx, dono, quem)
    && !!corpo.tecno?.pecas?.some((p) => p.corpoTicks > 0)
    && (quem.tecno?.pecas ?? []).length + corpo.tecno.pecas.filter((p) => p.corpoTicks > 0).length <= MAX_NO_CORPO
    && (quem.tecno?.pecas ?? []).every((p) => p.donoId === dono.id)
    && Math.hypot(quem.px - corpo.px, quem.py - corpo.py) <= regrasDe(ctx).aliadoRaio;
}

export function vestirPlantado(estado: EstadoJogo, ctx: ContextoSimulacao, quem: Entidade, corpo: Entidade, saida: EventoSimulacao[]): void {
  const pecas = tirarPecas(estado, ctx, corpo, (p) => p.corpoTicks > 0);
  if (pecas.length) vestir(estado, ctx, quem, pecas, saida);
}

/** O aliado devolve o que veste ao chão, ali mesmo. */
export function devolverAoChao(estado: EstadoJogo, ctx: ContextoSimulacao, quem: Entidade, saida: EventoSimulacao[]): void {
  const dono = buscarEntidade(estado, quem.tecno?.pecas?.[0]?.donoId ?? '');
  const lugar = pouso(estado, ctx, quem, miraDe(estado, quem, undefined));
  if (!dono || !lugar) return;
  const pecas = tirarPecas(estado, ctx, quem, (p) => p.chaoTicks > 0);
  if (pecas.length) plantar(estado, ctx, dono, quem, pecas, lugar, saida);
  // Ao entrar numa máquina, uma peça que só funciona no corpo fica à espera do piloto.
  const restantes = tirarPecas(estado, ctx, quem, () => true);
  for (const p of restantes) guardarParaTroca(dono, quem, p);
}

/** Depois de todos andarem: o Artífice que pisa no construto plantado o veste de novo. */
export function pisarNosConstrutos(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  const r = regrasDe(ctx);
  for (const corpo of [...estado.entidades]) {
    if (!ehPlantado(corpo) || !vivo(corpo)) continue;
    const dono = buscarEntidade(estado, corpo.invocacao?.donoId ?? '');
    if (!dono || !vivo(dono) || dono.tecno?.maquina) continue;
    const d = Math.hypot(corpo.px - dono.px, corpo.py - dono.py);
    if (!corpo.tecno?.solto) {
      if (d > 1 && corpo.tecno) corpo.tecno.solto = true;
      continue;
    }
    const modo = dono.movimentoClasse?.modo;
    if (modo?.jetpack === 'alto' || modo?.tipo === 'vortice') continue;
    const deslizando = dono.movimentoClasse?.modo?.tipo === 'marcha' || (dono.deslize?.ateTick ?? 0) > estado.tick;
    if (d <= (deslizando ? r.pisarRaio * 2 : r.pisarRaio)) vestirPlantado(estado, ctx, dono, corpo, saida);
  }
}

/** Tira um estado ruim de alguém (o mais novo). */
export function limparUm(estado: EstadoJogo, e: Entidade): boolean {
  for (let i = e.efeitos.length - 1; i >= 0; i--) {
    const f = e.efeitos[i];
    if (!f || f.ateTick <= estado.tick || REGISTRO_EFEITOS[f.tipo].positivo) continue;
    e.efeitos = e.efeitos.filter((x) => x !== f);
    return true;
  }
  return false;
}
