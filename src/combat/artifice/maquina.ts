// Marco 63 (23/12/2026, D-239): a máquina da ultimate do Artífice (docs/ARTIFICE.md, "As ultimates"). As duas peças
// voam para o círculo e viram uma obra que alguém veste. O Artífice manda nela: a tecla da ultimate entra, sai ou a
// chama de volta de qualquer distância, e um aliado que está dentro desce. O aliado do grupo entra na vazia com E, ou
// pede quando o Artífice está dentro. Um lugar só, um tempo só. No fim, ela desaba em sucata e devolve as peças. Puro.

import type { Celula, EntidadeId, InteracaoTecnomagia } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { posicionar, vivo, type Entidade } from '../../entities/entidade';
import { vizinhosDe } from '../../entities/vizinhanca';
import { podeFerir } from '../../modos/relacao';
import { formasDosEstilos } from '../../progression/estilos';
import { corpoCabe } from '../../world/corpo';
import { passavel } from '../../world/fase';
import { comecarDeslize } from '../deslize';
import { aplicarEfeito, movimentoBloqueado } from '../efeitos';
import { avancar } from '../efeitos-instantaneos';
import { agendarFase } from '../fases';
import type { Habilidade } from '../habilidades';
import { chaveDoAtor } from '../perfil';
import { construirEfeito } from '../registro-efeitos';
import { runaDoAtor } from '../runas';
import { parDaUltimate } from '../ultimate-do-par';
import type { DefinicaoObra, Peca } from './dados';
import { avisar, devolverAoChao, doGrupo, novoCorpo, podeVestirPlantado, recolherCorpo, skillDaPeca, soltarSucata, tirarPecas, vestirPlantado } from './construtos';
import { daqui, ehMaquinaVazia, ehPlantado, enxugarTecno, obraDe, pecaDaSkill, pecasDoDono, pesoDoEstilo, portadorDaMaquina, regrasDe, tecnoDe, venceu, type EstadoMaquina, type EstadoTecno } from './estado';
import { alvosPerto, rankDaMaquina } from './golpes';

/** A máquina nasce em volta de quem conjurou a ultimate. Devolve false se a habilidade não é uma obra. */
export function montarMaquina(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, hab: Habilidade, saida: EventoSimulacao[]): boolean {
  const obra = ctx.conteudo.artifice.obras.get(hab.id);
  if (!obra) return false;
  const r = regrasDe(ctx).maquina;
  for (const { portador } of pecasDoDono(estado, dono.id)) tirarPecas(estado, ctx, portador, (p) => p.donoId === dono.id);
  const estilos: Partial<Record<string, number>> = {};
  for (const f of formasDosEstilos(ctx, dono)) estilos[f.estilo.id] = f.faixa;
  const runa = runaDoAtor(ctx, dono, hab.id, estado.tick);
  const cor = (p: Peca) => runaDoAtor(ctx, dono, skillDaPeca(ctx, p), estado.tick)?.runa ?? 'psiquico';
  const m: EstadoMaquina = {
    cores: [cor(obra.pecas[0]), cor(obra.pecas[1])],
    obra: obra.id, donoId: dono.id, vida: 1, vidaMax: 1, desdeTick: estado.tick, fimTick: estado.tick, runa: runa?.runa ?? 'psiquico', faixa: runa?.faixa ?? 0,
    nivel: dono.nivel, estilos, saltos: [0, 0, 0], prontos: [0, 0],
  };
  m.vidaMax = Math.max(1, Math.round((dono.hpMax * r.vidaPct[obra.vida]) / 100 * (1 + (r.estilos.vidaPct * pesoDoEstilo(m, 'blindado')) / 100) * (rankDaMaquina(ctx, m) >= 3 ? 1 + r.ranks.danoPct / 100 : 1)));
  m.vida = m.vidaMax;
  m.fimTick = daqui(estado, r.duracaoMs + r.estilos.duracaoMs * pesoDoEstilo(m, 'engenheiro_de_campo'));
  const t = tecnoDe(dono);
  delete t.guardadas;
  t.maquina = m;
  delete t.cargas;
  avisar(estado, saida, 'montou', dono, dono.id, { obra: obra.id, pecas: obra.pecas });
  return true;
}

/** O golpe da máquina que esta tecla dá: a tecla da peça, para o Artífice; as duas primeiras da barra, para o aliado. */
export function golpeDaTecla(ctx: ContextoSimulacao, e: Entidade, habilidadeId: string): { golpe: string; indice: 0 | 1 } | null {
  const m = e.tecno?.maquina;
  const obra = obraDe(ctx, m);
  if (!m || !obra) return null;
  const peca = m.donoId === e.id ? pecaDaSkill(ctx, habilidadeId) : undefined;
  const i = peca ? obra.pecas.indexOf(peca) : (parDaUltimate(e)?.indexOf(habilidadeId) ?? -1);
  return i === 0 || i === 1 ? { golpe: obra.golpes[i], indice: i } : null;
}

/** Os dois golpes: a recarga fica na máquina e continua com quem entrar. */
export function aoIniciarGolpeDaMaquina(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, golpe: string): void {
  const m = e.tecno?.maquina;
  const i = obraDe(ctx, m)?.golpes.indexOf(golpe) ?? -1;
  if (!m || (i !== 0 && i !== 1)) return;
  m.prontos[i] = daqui(estado, regrasDe(ctx).maquina.golpeMs);
  m.ultimo = i;
}

const livre = (e: Entidade, tick: number): boolean => vivo(e) && !e.sono && !e.quedaPortal && !e.bonecoAte && !e.interacao && !e.emDialogo && !e.escalada
  && !e.montariaDruida && !e.movimentoClasse?.passageiroDe && !e.movimentoClasse?.modo && (e.giganteAteTick ?? 0) <= tick;

const perto = (ctx: ContextoSimulacao, a: Entidade, b: Entidade, raio = regrasDe(ctx).aliadoRaio): boolean => Math.hypot(a.px - b.px, a.py - b.py) <= raio;

/** Um aliado do grupo pode entrar na máquina vazia agora? */
export function podeEntrar(estado: EstadoJogo, ctx: ContextoSimulacao, quem: Entidade, corpo: Entidade): boolean {
  const m = corpo.tecno?.maquina;
  const dono = m && buscarEntidade(estado, m.donoId);
  return !!m && !!dono && ehMaquinaVazia(corpo) && corpo.hp > 0 && !m.reservada && !quem.tecno?.maquina && livre(quem, estado.tick) && doGrupo(ctx, dono, quem) && perto(ctx, quem, corpo);
}

/** Um aliado do grupo pode pedir a vez ao Artífice que está dentro? */
export function podePedirMaquina(estado: EstadoJogo, ctx: ContextoSimulacao, quem: Entidade, piloto: Entidade): boolean {
  const m = piloto.tecno?.maquina;
  return !!m && m.donoId === piloto.id && quem !== piloto && !quem.tecno?.maquina && livre(quem, estado.tick) && doGrupo(ctx, piloto, quem) && perto(ctx, quem, piloto, regrasDe(ctx).maquina.pedidoRaio);
}

/** Veste a máquina vazia. */
export function entrar(estado: EstadoJogo, ctx: ContextoSimulacao, quem: Entidade, corpo: Entidade, saida: EventoSimulacao[]): void {
  const m = corpo.tecno?.maquina;
  if (!m) return;
  if (quem.tecno?.pecas) devolverAoChao(estado, ctx, quem, saida);
  // As zonas, as peças e os pulsos são do corpo vazio: ficam para trás.
  const resto: EstadoTecno = { ...corpo.tecno };
  delete resto.zonas;
  delete resto.pecas;
  delete resto.pulsos;
  m.vida = Math.max(1, Math.min(m.vidaMax, corpo.hp));
  limparPedidos(m);
  Object.assign(tecnoDe(quem), resto, { maquina: m });
  recolherCorpo(estado, corpo);
  avisar(estado, saida, 'entrou', quem, m.donoId, { obra: m.obra });
}

function limparPedidos(m: EstadoMaquina): void {
  delete m.reservada;
  delete m.pedidoDe;
  delete m.pedidoAteTick;
  delete m.saiEm;
  delete m.salto;
}

/** Uma célula livre ao lado, para a máquina (ou quem desce) não ficar em cima do outro. */
function aoLado(ctx: ContextoSimulacao, e: Entidade): Celula {
  for (let r = 1; r <= 2; r++) {
    for (let j = -r; j <= r; j++) {
      for (let i = -r; i <= r; i++) {
        const x = e.x + i, y = e.y + j;
        if (Math.max(Math.abs(i), Math.abs(j)) === r && passavel(ctx.fase, x, y) && corpoCabe(ctx.fase, x, y, ctx.balance.movimento.raioCorpo)) return { x, y };
      }
    }
  }
  return { x: e.x, y: e.y };
}

/** Quem está dentro desce, e a máquina passa a lutar sozinha no lugar onde ele estava. */
export function sair(estado: EstadoJogo, ctx: ContextoSimulacao, piloto: Entidade, saida: EventoSimulacao[], reservada = false): Entidade | null {
  const t = piloto.tecno;
  const m = t?.maquina;
  if (!t || !m) return null;
  const dono = buscarEntidade(estado, m.donoId);
  delete t.maquina;
  const cargas = t.cargas;
  delete t.cargas;
  enxugarTecno(piloto);
  if (!dono) return null;
  limparPedidos(m);
  const lugar = { x: piloto.px, y: piloto.py };
  if (vivo(piloto)) {
    const c = aoLado(ctx, piloto);
    posicionar(piloto, c.x, c.y);
  }
  const corpo = novoCorpo(estado, dono, 'maquina', obraDe(ctx, m)?.nome ?? '', lugar, m.vida, m.vidaMax, saida);
  if (reservada) m.reservada = true;
  corpo.tecno = { maquina: m, ...(cargas && { cargas }) };
  avisar(estado, saida, 'saiu', piloto, m.donoId, { obra: m.obra, alvoId: corpo.id });
  return corpo;
}

/**
 * A tecla da ultimate do Artífice que já tem uma máquina: sai dela, a chama de volta ou desiste. Devolve true quando a
 * tecla foi resolvida aqui (a ultimate comum não sai).
 */
export function teclaDaUltimate(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, saida: EventoSimulacao[]): boolean {
  const portador = portadorDaMaquina(estado, ator.id);
  const m = portador?.tecno?.maquina;
  if (!portador || !m) return false;
  if (portador === ator) {
    sair(estado, ctx, ator, saida);
    return true;
  }
  // Dentro da máquina de outro Artífice, a dele espera.
  if (m.reservada || m.saiEm !== undefined) {
    delete m.reservada;
    delete m.saiEm;
    return true;
  }
  if (ehMaquinaVazia(portador)) m.reservada = true;
  else m.saiEm = daqui(estado, regrasDe(ctx).maquina.chamadoAvisoMs);
  avisar(estado, saida, 'chamou', portador, ator.id, { obra: m.obra, alvoId: ator.id });
  return true;
}

/** O aliado que usa a própria ultimate desce antes. */
export function descerAntesDaUltimate(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, saida: EventoSimulacao[]): void {
  const m = ator.tecno?.maquina;
  if (m && m.donoId !== ator.id) sair(estado, ctx, ator, saida);
}

/** A tecla de interagir de quem tem tecnomagia por perto (o Artífice aceita; o aliado veste, devolve, entra, pede ou sai). */
export function interagirTecnomagia(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, cmd: InteracaoTecnomagia, saida: EventoSimulacao[]): void {
  const alvo = buscarEntidade(estado, cmd.alvo);
  switch (cmd.tecno) {
    case 'vestir':
      if (alvo && ehPlantado(alvo) && podeVestirPlantado(estado, ctx, ator, alvo)) vestirPlantado(estado, ctx, ator, alvo, saida);
      return;
    case 'devolver':
      if (ator.tecno?.pecas && ator.tecno.pecas[0]?.donoId !== ator.id) devolverAoChao(estado, ctx, ator, saida);
      return;
    case 'sair':
      if (ator.tecno?.maquina) sair(estado, ctx, ator, saida);
      return;
    case 'entrar': {
      const m = alvo?.tecno?.maquina;
      if (!alvo || !m || !podeEntrar(estado, ctx, ator, alvo)) return;
      // Dois pedidos no mesmo tick: fica o do mais perto. A troca acontece no processamento do tick, depois do Artífice.
      const outro = m.pedidoDe && m.pedidoAteTick === estado.tick ? buscarEntidade(estado, m.pedidoDe) : undefined;
      const longe = (e: Entidade) => Math.hypot(e.px - alvo.px, e.py - alvo.py);
      if (outro && longe(outro) <= longe(ator)) return;
      m.pedidoDe = ator.id;
      m.pedidoAteTick = estado.tick;
      return;
    }
    case 'pedir': {
      const m = alvo?.tecno?.maquina;
      if (!alvo || !m || !podePedirMaquina(estado, ctx, ator, alvo) || (m.pedidoDe && !venceu(estado.tick, m.pedidoAteTick))) return;
      m.pedidoDe = ator.id;
      m.pedidoAteTick = daqui(estado, regrasDe(ctx).maquina.pedidoMs);
      avisar(estado, saida, 'pediu', ator, m.donoId, { obra: m.obra, alvoId: alvo.id });
      return;
    }
    case 'aceitar': {
      const m = ator.tecno?.maquina;
      if (!m || m.donoId !== ator.id || m.pedidoDe !== cmd.alvo || venceu(estado.tick, m.pedidoAteTick) || !alvo || !podePedirMaquina(estado, ctx, alvo, ator)) return;
      const corpo = sair(estado, ctx, ator, saida);
      if (corpo) entrar(estado, ctx, alvo, corpo, saida);
    }
  }
}

/** Empurra quem está em volta (o Salto parado, ao cair). */
function empurrarEmVolta(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, raio: number, celulas: number, saida: EventoSimulacao[]): void {
  for (const h of vizinhosDe(estado, e.x, e.y, raio + 1)) {
    if (vivo(h) && podeFerir(e, h, ctx.modo) && Math.hypot(h.px - e.px, h.py - e.py) <= raio + 0.5) aplicarEfeito(estado, ctx, h, construirEfeito('empurrao', { valor: celulas }), { id: e.id, x: e.x, y: e.y }, null, saida);
  }
}

/** Um dos três saltos. `rumo`: para onde vai (o de trás já vem invertido). Devolve se saiu. */
export function saltar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, tipo: 0 | 1 | 2, rumo: { dx: number; dy: number }, saida: EventoSimulacao[], semRecarga = false): boolean {
  const m = e.tecno?.maquina;
  if (!m || (m.salto && m.salto.ateTick > estado.tick) || movimentoBloqueado(e, estado.tick)) return false;
  if (!semRecarga && m.saltos[tipo] > estado.tick) return false;
  const s = regrasDe(ctx).saltos;
  const { x, y, px, py } = e;
  const def = tipo === 0 ? s.frente : tipo === 1 ? s.tras : s.parado;
  if (tipo !== 2) {
    const n = tipo === 0 ? s.frente.celulas : s.tras.celulas;
    if (!avancar(estado, ctx, e, { x: Math.round(x + rumo.dx * n), y: Math.round(y + rumo.dy * n) }, n)) return false;
    comecarDeslize(ctx, e, estado.tick, tipo === 0 ? 'avanco' : 'recuo', x, y);
    saida.push({ t: 'deslocado', tick: estado.tick, id: e.id, deX: x, deY: y, paraX: e.x, paraY: e.y, origemId: e.id, causa: tipo === 0 ? 'avanco' : 'recuo' });
  }
  if (!semRecarga) m.saltos[tipo] = daqui(estado, def.recargaMs * (rankDaMaquina(ctx, m) >= 4 ? regrasDe(ctx).maquina.ranks.saltoMult : 1));
  m.salto = { tipo, deX: px, deY: py, desdeTick: estado.tick, ateTick: daqui(estado, def.ms) };
  saida.push({ t: 'tecnomagia', tick: estado.tick, id: e.id, donoId: m.donoId, fase: 'saltou', x: px, y: py, paraX: e.px, paraY: e.py, obra: m.obra, n: tipo });
  return true;
}

/** O salto chegou ao fim: o parado empurra. */
export function pousarDoSalto(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, m: EstadoMaquina, saida: EventoSimulacao[]): void {
  if (!m.salto || m.salto.ateTick > estado.tick) return;
  const p = regrasDe(ctx).saltos.parado;
  if (m.salto.tipo === 2) empurrarEmVolta(estado, ctx, e, p.raio, p.empurra, saida);
  delete m.salto;
}

/** Shift, V e X de quem está na máquina. Devolve false quando o movimento é o da classe. */
export function saltoDoPiloto(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, botao: number | undefined, rumo: { dx: number; dy: number }, saida: EventoSimulacao[]): boolean {
  if (!e.tecno?.maquina) return false;
  const tipo = botao === 1 ? 1 : botao === 2 ? 2 : 0;
  // Para trás: longe de onde ele olha (a mira), sem virar o corpo.
  const r = tipo === 1 ? { dx: -rumo.dx, dy: -rumo.dy } : rumo;
  const olhando = e.olhando;
  if (saltar(estado, ctx, e, tipo, r, saida)) {
    if (tipo === 1 && olhando) e.olhando = olhando;
  } else saida.push({ t: 'movimentoClasse', tick: estado.tick, id: e.id, mov: 'salto_da_maquina', fase: 'recusado', motivo: 'recarga' });
  return true;
}

/** No fim: sucata dos dois elementos no chão, a queda do Sucateiro e as duas peças de volta, sem recarga. */
export function desabar(estado: EstadoJogo, ctx: ContextoSimulacao, portador: Entidade, saida: EventoSimulacao[]): void {
  const m = portador.tecno?.maquina;
  const obra = obraDe(ctx, m);
  if (!portador.tecno || !m || !obra) return;
  const dono = buscarEntidade(estado, m.donoId);
  // Rank 5: o último golpe sai de novo antes da queda.
  if (dono && m.ultimo !== undefined && rankDaMaquina(ctx, m) >= 5 && m.ecoAte === undefined && (vivo(portador) || ehMaquinaVazia(portador))) {
    if (portador.hp <= 0) portador.hp = 1;
    m.vida = Math.max(1, m.vida);
    m.ecoAte = daqui(estado, 650);
    delete m.caiu;
    const alvo = alvosPerto(estado, ctx, portador, 6)[0] ?? null;
    agendarFase(estado, portador, chaveDoAtor(ctx, portador, obra.golpes[m.ultimo], estado.tick), alvo, 0);
    return;
  }
  const lugar = { x: portador.px, y: portador.py };
  derramar(estado, ctx, dono, m, obra, lugar);
  saida.push({ t: 'tecnomagia', tick: estado.tick, id: portador.id, donoId: m.donoId, fase: 'desabou', x: lugar.x, y: lugar.y, obra: m.obra, pecas: obra.pecas });
  if (ehMaquinaVazia(portador)) recolherCorpo(estado, portador);
  else {
    delete portador.tecno.maquina;
    delete portador.tecno.cargas;
    enxugarTecno(portador);
  }
}

function derramar(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade | undefined, m: EstadoMaquina, obra: DefinicaoObra, lugar: Celula): void {
  const cada = regrasDe(ctx).maquina.destrocos / 2;
  for (const p of obra.pecas) soltarSucata(estado, ctx, lugar, { runa: (dono && runaDoAtor(ctx, dono, skillDaPeca(ctx, p), estado.tick)?.runa) ?? m.runa }, cada, undefined);
  if (!dono) return;
  for (const p of obra.pecas) estado.recargas[`${dono.id}_${skillDaPeca(ctx, p)}`] = estado.tick;
  if (vivo(dono) && pesoDoEstilo(m, 'sucateiro') >= 0.3) {
    const centro = { x: Math.round(lugar.x), y: Math.round(lugar.y) };
    obra.pecas.forEach((p, i) => { agendarFase(estado, dono, chaveDoAtor(ctx, dono, skillDaPeca(ctx, p), estado.tick), centro, i * 260); });
  }
}

/** O que a máquina com alguém dentro faz a cada tick: as trocas de lugar e o fim. Devolve false quando ela saiu daqui. */
export function cuidarDoPiloto(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, m: EstadoMaquina, saida: EventoSimulacao[]): boolean {
  const dono = buscarEntidade(estado, m.donoId);
  if (m.pedidoDe && venceu(estado.tick, m.pedidoAteTick)) {
    delete m.pedidoDe;
    delete m.pedidoAteTick;
  }
  if (m.ecoAte !== undefined ? estado.tick >= m.ecoAte : !dono || m.vida <= 0 || estado.tick >= m.fimTick) {
    desabar(estado, ctx, e, saida);
    return false;
  }
  if (!vivo(e) || (dono && dono !== e && !doGrupo(ctx, dono, e))) {
    sair(estado, ctx, e, saida);
    return false;
  }
  if (m.saiEm !== undefined && estado.tick >= m.saiEm) {
    sair(estado, ctx, e, saida, true);
    return false;
  }
  return true;
}

/** Quem a vazia tem para receber neste tick: primeiro o Artífice que a chamou, depois o aliado que pediu. */
export function receberPiloto(estado: EstadoJogo, ctx: ContextoSimulacao, corpo: Entidade, m: EstadoMaquina, saida: EventoSimulacao[]): boolean {
  const dono = buscarEntidade(estado, m.donoId);
  if (m.reservada && dono) {
    if (!vivo(dono) || dono.tecno?.maquina) delete m.reservada;
    else if (perto(ctx, dono, corpo) && livre(dono, estado.tick)) {
      entrar(estado, ctx, dono, corpo, saida);
      return true;
    }
    return false;
  }
  const quem = m.pedidoDe ? buscarEntidade(estado, m.pedidoDe) : undefined;
  delete m.pedidoDe;
  delete m.pedidoAteTick;
  if (!quem || !podeEntrar(estado, ctx, quem, corpo)) return false;
  entrar(estado, ctx, quem, corpo, saida);
  return true;
}

export type OpcaoTecnomagia = { tecno: InteracaoTecnomagia['tecno']; alvo: EntidadeId };

/** O que a tecla de interagir faz agora para `e`, se houver tecnomagia por perto (a mesma regra da tela e do servidor). */
export function opcaoDeInteragir(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade): OpcaoTecnomagia | null {
  const m = e.tecno?.maquina;
  if (m?.donoId === e.id) {
    const quem = m.pedidoDe && !venceu(estado.tick, m.pedidoAteTick) ? buscarEntidade(estado, m.pedidoDe) : undefined;
    return quem && podePedirMaquina(estado, ctx, quem, e) ? { tecno: 'aceitar', alvo: quem.id } : null;
  }
  if (m) return { tecno: 'sair', alvo: m.donoId };
  let melhor: OpcaoTecnomagia | null = null;
  let menor = Infinity;
  for (const o of estado.entidades) {
    if (!o.tecno || o === e) continue;
    const d = Math.hypot(o.px - e.px, o.py - e.py);
    if (d >= menor || d > regrasDe(ctx).maquina.pedidoRaio) continue;
    // O Artífice veste o plantado dele pisando nele, sem tecla.
    const opcao = podeEntrar(estado, ctx, e, o) ? 'entrar' : podePedirMaquina(estado, ctx, e, o) && !o.tecno.maquina?.pedidoDe ? 'pedir'
      : o.invocacao?.donoId !== e.id && podeVestirPlantado(estado, ctx, e, o) ? 'vestir' : null;
    if (!opcao) continue;
    menor = d;
    melhor = { tecno: opcao, alvo: o.id };
  }
  if (melhor) return melhor;
  const dono = e.tecno?.pecas?.[0]?.donoId;
  return dono && dono !== e.id ? { tecno: 'devolver', alvo: dono } : null;
}
