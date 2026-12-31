import { sobZona, ZONA } from './influencia-zona';
import { servoDaHorda } from '../entities/dados-invocacao';
import { fatorCuraTerreno } from './selo-do-ocaso';
import { ajustarProtecao, lentoPeloVento, protegidoDeControle, protegidoDeDeslocamento, registrarControle, registrarDeslocamento } from './controle-jogador';
import { efeitoDoMago, perfuraPorEstado } from './perfuracao-placas';
import { imunePorPlacas } from '../entities/criaturas/placas-vida';
import { grauDoSelo } from '../progression/vestes';
import { resistenciaAoEstado } from '../progression/vestes';
import { posturaAcesa } from './guerreiro/estado';
import { interceptarAvanco } from './guerreiro/impacto';
import { ajustarGolpe } from './equilibrio-vias';
import { registrarPressao, veterano } from '../entities/criaturas/postura';
import { parcelaRunica } from './circulo-runico';
import { agradecerCuidado } from '../progression/presente-arvore';
import { retirarVida } from './reserva-necromante';
import { extraGuerreiro, protecaoInicial, pulsarAura } from './ajustes-classes';
import { imuneAoEstado } from './afinidade';
import { executarTatica, fato, muralhaEm, fluxoRestaurador } from './tatica';
import { passivasDaBolsa } from './perfil';
import { executarRitual } from './necromancia';
// Efeitos (§2.8): dispatcher único, consultas e processamento por tick. Marco 3 registrou os de
// controle; marco 8A (13/10/2026) liga os 20 tipos do registro (registro-efeitos.ts, D-048).
// Aplicar efeito acontece em um lugar só (`aplicarEfeito`); quem precisa saber se algo vale
// (movimento, ações, dano, colisão, projéteis) pergunta por estas consultas, que leem o registro.
// Marco 14 (14/10/2026), D-059: acúmulo, oposições, transformações, teto e imunidades em dados (acumulo.ts);
// lentidão, cura recebida, dano recebido e escudo; puxão, troca de lugar e dano direto.

import type { Celula, EntidadeId } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type Armadilha, type EstadoJogo } from '../core/estado';
import { mesmoGrupo } from '../modos/relacao';
import { passivosDe } from '../progression/ganchos-do-portador';
import { tenacidadeDaVontadePct } from '../progression/efeitos-atributo';
import { inamovivelPelaSintonia } from './sintonia-guerreiro';
import { mortoInamovivel } from './sintonia-necromante';
import { escudoNaFera } from './druida/sintonia';
import { magoInamovivel } from './encarnacao-efeitos';

/** Marco 24 (D-095): a sintonia deixa inamovível o Guerreiro no Frenesi (terra), os mortos (terra) e o Mago em terra. */
export function inamovivelPelaSintoniaAgora(estado: EstadoJogo, ctx: ContextoSimulacao, alvo: Entidade): boolean {
  return (alvo.bastiaoAte ?? 0)>estado.tick || inamovivelPelaSintonia(ctx, alvo, estado.tick) || mortoInamovivel(estado, ctx, alvo) || magoInamovivel(ctx, alvo, estado.tick);
}
import type { CausaDeslocamento, EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { congelada, vivo, type EfeitoAtivo, type Entidade } from '../entities/entidade';
import { agendarAtrasado, armarArmadilha, dispararArmadilha, excedeLimite, invocar, processarFluxo, processarGatilhos } from './efeitos-fluxo';
import { fatorDoGolpe } from '../modos/dificuldade';
import { fatorDoNpcAliado } from '../entities/npc-aliado';
import { maestrias } from '../progression/maestria-classe';
import { efeitosDeMaestria } from './maestria-classe';
import { registrarEfeitoAtivo } from './acumulo';
import { efeitoDaPostura, janelasDaPostura } from './posturas-elementais';
import { avancar, empurrar, puxar, reposicionar, teleportar, trocarLugar } from './efeitos-instantaneos';
import { consumirFileira, linhaDeMinas } from './minas-riscador';
import { registrarParticipacao } from './participacao';
import { magiaAtivaDaTocha } from '../mundo/magias-fogueira';
import { sustentarLuzComMana } from './luz-propria';
import { comecarDeslize } from './deslize';
import { aplicarInstantaneoNovo } from './efeitos-novos';
import { agendarFase } from './fases';
import { repartirDano } from './artifice/defesa';
import { elementoDoEstado, fatorDoTique } from './estado-do-golpe';
import { observarDano } from '../entities/criaturas/ameacas';
import { dispararRessonancias } from './ressonancias';
import { aleatorio } from '../core/rng';
import { seloImpedePasso } from '../mundo/selos';
import { construirEfeito, REGISTRO_EFEITOS, type DefinicaoEfeito, type EfeitoCanonico } from './registro-efeitos';

export { REGISTRO_EFEITOS, TIPOS_EFEITO, type EfeitoCanonico, type TipoEfeito } from './registro-efeitos';

/** Quem originou o efeito e de onde (o empurrão afasta desta posição). */
export interface OrigemDoEfeito {
  deServoNecromante?: boolean;
  perfuraPlaca?: boolean;
  marcaRunica?: EfeitoAtivo['marcaRunica'];
  saltoDeId?: EntidadeId;
  invocadora?: import('./habilidades').Habilidade;
  presaDoDreno?: EntidadeId;
  raioCampo?: number;
  habilidadeId?: string;
  acaoId?: number;
  id: EntidadeId;
  x: number;
  y: number;
}

/**
 * Marco 26 (29/10/2026, D-124): avisa o deslocamento (só um evento; o estado já mudou). O desenho desliza o corpo em vez
 * de teletransportar, e a skill que puxou desenha o recolhimento.
 */
export function anotarDeslocamento(saida: EventoSimulacao[], tick: number, e: Entidade, deX: number, deY: number, origem: OrigemDoEfeito, causa: CausaDeslocamento, ctx?: Pick<ContextoSimulacao, 'balance'>): void {
  if (e.x === deX && e.y === deY) return;
  // 14/11/2026 (D-171): quem se move sozinho (avanço, teleporte curto) respeita o deslize até o fim.
  if (ctx && origem.id === e.id) comecarDeslize(ctx, e, tick, causa, deX, deY);
  saida.push({ t: 'deslocado', tick, id: e.id, deX, deY, paraX: e.x, paraY: e.y, origemId: origem.id, causa, ...(origem.habilidadeId && { habilidadeId: origem.habilidadeId }), ...(origem.acaoId === undefined ? {} : { acaoId: origem.acaoId }) });
}

const ativos = (e: Entidade, tick: number): EfeitoAtivo[] => e.efeitos.filter((f) => f.ateTick > tick);
const comDefinicao = (e: Entidade, tick: number): [EfeitoAtivo, DefinicaoEfeito][] =>
  ativos(e, tick).map((f) => [f, REGISTRO_EFEITOS[f.tipo]]);

export function efeitosAtivos(e: Entidade, tick: number): DefinicaoEfeito[] {
  return ativos(e, tick).map((f) => REGISTRO_EFEITOS[f.tipo]);
}

export function movimentoBloqueado(e: Entidade, tick: number): boolean {
  return congelada(e) || efeitosAtivos(e, tick).some((d) => d.bloqueiaMovimento);
}

/** A entidade pode começar (ou continuar) uma ação desse tipo? */
export function acaoBloqueada(e: Entidade, tick: number, tipoAtaque: 'fisico' | 'magico'): boolean {
  // Baú e loja congelam (marco 9A): nem ação nova nem a que estava em curso.
  if (congelada(e)) return true;
  return efeitosAtivos(e, tick).some(
    (d) => d.bloqueiaAcoes === 'todas' || (tipoAtaque === 'magico' ? d.bloqueiaAcoes === 'magicas' : d.bloqueiaAcoes === 'fisicas'),
  );
}

export function imuneADano(e: Entidade, tick: number): boolean {
  return imunePorPlacas(e, tick) || efeitosAtivos(e, tick).some((d) => d.imuneDano);
}

/** Multiplicador do dano causado: bônus somam, reduções somam, e os dois se multiplicam (D-048). */
export function multiplicadorDanoCausado(e: Entidade, tick: number, itensPct?: number): number {
  let mais = itensPct ?? 0;
  if (sobZona(e, ZONA.abrigo)) mais += e.abrigoZona?.danoPct ?? 0;
  let menos = sobZona(e, ZONA.maldita) ? 20 : 0;
  for (const [f, d] of comDefinicao(e, tick)) {
    // Quando a fonte já reuniu os itens, cada bônus temporário já entrou no teto da sua peça.
    if (itensPct !== undefined && f.tipo === 'bonus_dano' && f.ref?.startsWith('equip:')) continue;
    if (d.danoCausado > 0) mais += f.pct;
    else if (d.danoCausado < 0) menos += f.pct;
  }
  return (1 + mais / 100) * Math.max(0, 1 - menos / 100);
}

export interface BonusAtaqueBasico {
  dano: number;
  recargaPct: number;
  alcance: number;
  alvosExtras: number;
}

/** Os quatro `ab_*` (§2.8): dano extra, recarga, alcance e alvos adicionais do ataque básico. */
export function bonusAtaqueBasico(e: Entidade, tick: number): BonusAtaqueBasico {
  const b: BonusAtaqueBasico = { dano: 0, recargaPct: 0, alcance: 0, alvosExtras: 0 };
  for (const [f, d] of comDefinicao(e, tick)) {
    if (d.ataqueBasico === 'dano') b.dano += f.valor;
    else if (d.ataqueBasico === 'recarga') b.recargaPct += f.pct;
    else if (d.ataqueBasico === 'alcance') b.alcance += f.valor;
    else if (d.ataqueBasico === 'alvos') b.alvosExtras += f.valor;
  }
  b.recargaPct = Math.min(75, b.recargaPct);
  return b;
}

export function projeteisAtravessam(e: Entidade, tick: number): boolean {
  return efeitosAtivos(e, tick).some((d) => d.projeteisAtravessam);
}

/** Marco 14: lentidão somada (resfriado), em %, até 80. */
export function lentidaoPct(e: Entidade, tick: number): number {
  let soma = 0;
  for (const [f, d] of comDefinicao(e, tick)) {
    if (d.lentidao && (f.tipo !== 'arrastado' || lentoPeloVento(e, tick))) soma += f.pct;
  }
  return Math.min(80, soma);
}

/** Marco 14: o veneno reduz toda cura recebida (golpe, efeito e periódico). */
export function multiplicadorCuraRecebida(e: Entidade, tick: number): number {
  let menos = 0;
  for (const [f, d] of comDefinicao(e, tick)) if (d.curaRecebida < 0 && f.tipo !== 'maldicao_cura') menos += f.pct;
  return Math.max(0, 1 - menos / 100) * fatorCuraTerreno(e, tick);
}

/** Marco 14: exposto aumenta todo dano recebido. */
export function multiplicadorDanoRecebido(e: Entidade, tick: number): number {
  let mais = 0;
  for (const [f, d] of comDefinicao(e, tick)) if (d.danoRecebido !== 0) mais += d.danoRecebido * f.pct;
  // Marco 40 (D-157): cada marca da forma do estilo soma o seu `pct`.
  for (const [f, d] of comDefinicao(e, tick)) if (d.marcas) mais += f.valor * f.pct;
  return (e.posseId ? 0.8 : 1) * ((e.bastiaoAte ?? 0)>tick ? .8 : 1) * Math.max(0.1, 1 + mais / 100) * (1 - (e.invocacao?.reducaoDanoPct ?? 0) / 100);
}

/** Marco 14: o escudo absorve dano antes da vida e se gasta; devolve o dano que sobra. */
export function absorverEscudo(e: Entidade, dano: number, tick: number): number {
  if (imunePorPlacas(e,tick)) return 0;
  let resto = dano;
  if (sobZona(e, ZONA.abrigo) && e.abrigoZona && e.abrigoZona.escudo > 0) {
    const absorvido = Math.min(resto, e.abrigoZona.escudo);
    e.abrigoZona.escudo -= absorvido;
    resto -= absorvido;
  }
  for (const f of e.efeitos) {
    if (resto <= 0) break;
    if (f.ateTick <= tick || !REGISTRO_EFEITOS[f.tipo].escudo) continue;
    const absorvido = Math.min(f.valor, resto);
    f.valor -= absorvido;
    resto -= absorvido;
    // Marco 40 (13/11/2026, D-161): o escudo que quebra solta o efeito dele (a Mortalha do Ceifador vira sombra).
    if (f.valor <= 0 && f.interno) e.aoQuebrarEscudo = [...(e.aoQuebrarEscudo ?? []), f.interno];
  }
  // D-161: o que absorveu fica guardado para devolver (o Contragolpe).
  const guardado = dano - resto;
  const guarda = guardado > 0 ? e.efeitos.find((f) => f.tipo === 'guardar_absorvido' && f.ateTick > tick) : undefined;
  if (guarda) guarda.valor += guardado;
  e.efeitos = e.efeitos.filter((f) => !REGISTRO_EFEITOS[f.tipo].escudo || f.valor > 0);
  return resto;
}

/**
 * Dano que não passa pelo d20 (periódico e dano direto): exposto, escudo e o HP mínimo 0. `fator`: dificuldade e
 * grupo (marco 15), pelo lado de quem originou.
 */
export function sofrerDano(e: Entidade, valor: number, tick: number, fator = 1, ctx?: ContextoSimulacao, fonte?: Entidade, perfura = false, deServoNecromante = false): number {
  const bruto = Math.max(0, Math.round(valor * multiplicadorDanoRecebido(e, tick) * fator));
  let dano = absorverEscudo(e, ctx ? ajustarGolpe(ctx, fonte, e, tick, bruto) : bruto, tick);
  // Marco 63 (23/12/2026, D-239): quem veste a peça ou a máquina do Artífice divide o dano com ela.
  if (ctx && e.tecno) dano = repartirDano(ctx, e, dano);
  const efetivo = retirarVida(e, dano, tick, undefined, perfura, deServoNecromante || servoDaHorda(fonte));
  if (ctx && veterano(ctx, e)) registrarPressao(e, fonte, tick, efetivo);
  return efetivo;
}

function resultado(
  saida: EventoSimulacao[],
  tick: number,
  alvo: Entidade,
  origemId: EntidadeId,
  ef: { tipo: EfeitoAtivo['tipo'] },
  r: { dano?: number; cura?: number; mana?: number },
  habilidadeId?: string,
  presaDoDreno?: EntidadeId,
): void {
  saida.push({ t: 'efeitoResultado', tick, alvoId: alvo.id, origemId, ...(habilidadeId && { habilidadeId }), ...(presaDoDreno && { presaDoDreno }), tipo: ef.tipo, dano: r.dano ?? 0, cura: r.cura ?? 0, mana: r.mana ?? 0 });
}

/** Cura ou recurso de uma vez: `valor` fixo mais `pct` do máximo. A cura passa pelo veneno (marco 14). */
function restaurar(alvo: Entidade, recurso: 'cura' | 'recurso', valor: number, pct: number, tick: number): number {
  if (recurso === 'cura') {
    const antes = alvo.hp;
    const cura = Math.round((valor + (alvo.hpMax * pct) / 100) * multiplicadorCuraRecebida(alvo, tick));
    alvo.hp = Math.min(alvo.hpMax, alvo.hp + Math.max(0, cura));
    const reserva = alvo.guardia?.reserva;
    if (alvo.guardia && reserva?.id===13 && reserva.ate>tick && alvo.guardia.vida===alvo.geracao && antes+cura>alvo.hpMax) {
      alvo.guardia.reserva={...reserva,valor:Math.min(10,reserva.valor+Math.ceil((antes+cura-alvo.hpMax)/3))};
    }
    return alvo.hp - antes;
  }
  const antes = alvo.mana;
  alvo.mana = Math.min(alvo.manaMax, alvo.mana + Math.max(0, Math.round(valor + (alvo.manaMax * pct) / 100)));
  return alvo.mana - antes;
}

/**
 * Dispatcher único (§2.8). Instantâneos executam e não ficam no estado; os com duração entram em
 * `efeitos` (reaplicar o mesmo tipo estende a duração e fica com o maior valor, nunca encurta).
 * A interrupção da ação em curso acontece em combat/acao.ts, que consulta `acaoBloqueada`.
 */
export function aplicarEfeito(
  estado: EstadoJogo,
  ctx: ContextoSimulacao,
  alvo: Entidade,
  ef: EfeitoCanonico,
  origem: OrigemDoEfeito,
  mira: Celula | null,
  saida: EventoSimulacao[],
  /** Marco 19 (17/10/2026): zonas renovam um estado já visível sem repetir aviso a cada tick. */
  notificar = true,
): void {
  if (!vivo(alvo)) return;
  // Marco 23 (D-092): o estado do elemento afim não pega no inimigo afim (brasas não queimam o inimigo de fogo).
  if (imuneAoEstado(ctx, alvo, ef.tipo)) return;
  const def = REGISTRO_EFEITOS[ef.tipo];
  const tick = estado.tick;
  if (!def.positivo && ef.duracaoMs > 0 && sobZona(alvo, ZONA.resiste) && ef.tipo !== 'maldicao_cura') {
    ef = { ...ef, duracaoMs: Math.max(1, Math.round(ef.duracaoMs * 0.25)) };
  }
  if (ef.tipo === 'queimando' && sobZona(alvo, ZONA.absorve)) return;
  const protegido = protegidoDeControle(alvo, ef.tipo, tick);
  // Frio pode acumular até congelar, sem reiniciar a duração. O vento conserva seu dano.
  const frio = protegido && ef.tipo === 'resfriado' && alvo.efeitos.find(f => f.tipo === 'resfriado' && f.ateTick > tick);
  if (protegido && !frio && ef.tipo !== 'arrastado') return;
  if (protegido && ef.tipo === 'arrastado' && !alvo.efeitos.some(f => f.tipo === 'arrastado' && f.ateTick > tick)) {
    ef = { ...ef, pct: 0 };
  }
  if ((ef.tipo === 'empurrao' || ef.tipo === 'puxao' || ef.tipo === 'arremessar' || ef.tipo === 'trocar_lugar') &&
      protegidoDeDeslocamento(alvo, tick)) return;
  // Marco 24 (D-095): a sintonia do suporte do Aventureiro reforça os escudos recebidos.
  ef = escudoNaFera(ctx, alvo, ef, tick);
  if (ef.tipo === 'aparando') ef = { ...ef, duracaoMs: Math.min(ef.duracaoMs, ctx.balance.tatica.aparoJanelaMaxMs) };
  if (ef.tipo === 'veu_noturno') ef = { ...ef, duracaoMs: Math.min(ef.duracaoMs, ctx.balance.tatica.veuJanelaMaxMs) };
  // Marco 40 (13/11/2026, D-163): o firme (depois da Prisão dupla) encurta o controle que chega, em quem for.
  const firme = def.bloqueiaMovimento || def.bloqueiaAcoes !== 'nenhuma' ? alvo.efeitos.find((f) => f.tipo === 'firme' && f.ateTick > tick) : undefined;
  if (firme) ef = { ...ef, duracaoMs: Math.round(ef.duracaoMs * Math.max(0, 1 - firme.pct / 100)) };
  if (alvo.bolsa && (def.bloqueiaMovimento || def.bloqueiaAcoes !== 'nenhuma')) {
    // Marco 40 (13/11/2026, D-161): a Vontade também resiste ao controle.
    const vontade = tenacidadeDaVontadePct(alvo.atributos, ctx.balance);
    const pct = Math.min(ctx.balance.tatica.tenacidadeMaxPct, vontade + passivasDaBolsa(ctx, alvo.bolsa).reduce((s, p) => s + (p.tenacidadePct ?? 0), 0));
    if (pct > 0) ef = { ...ef, duracaoMs: Math.round(ef.duracaoMs * (1 - pct / 100)) };
  }
  // Marco 24 (D-095): as passivas gerais tiram estados (Mente blindada) e encurtam os que pegam (Sangue quente).
  if (alvo.bolsa && !def.positivo && ef.duracaoMs > 0 && ef.tipo !== 'maldicao_cura') {
    const passivas = passivasDaBolsa(ctx, alvo.bolsa);
    if (passivas.some((p) => p.imunes?.includes(ef.tipo))) return;
    // Marco 24 (D-096): e a ressonância Resiliente encurta todos.
    const pct = passivas.reduce((s, p) => s + (p.duracaoRecebidaPct?.[ef.tipo] ?? 0), 0) - passivosDe(ctx, alvo).negativosMenosPct - resistenciaAoEstado(alvo, ef.tipo, tick);
    if (pct !== 0) ef = { ...ef, duracaoMs: Math.max(0, Math.round(ef.duracaoMs * (1 + pct / 100))) };
  }
  // Marco 18 (ressonância Muralha): escudos recebidos duram e absorvem mais.
  if (def.escudo && alvo.bolsa) {
    const k = 1 + passivosDe(ctx, alvo).escudoPct / 100;
    if (k !== 1) ef = { ...ef, valor: Math.round(ef.valor * k), duracaoMs: Math.round(ef.duracaoMs * k) };
  }
  if (def.escudo && alvo.bolsa) {
    const tempo=grauDoSelo(alvo.bolsa.equipamento.corpo?.itemId,10);
    if (tempo) ef={...ef,duracaoMs:ef.duracaoMs+150*tempo};
  }
  if (def.escudo) ef = { ...ef, valor: Math.min(ef.valor, Math.max(1, Math.floor(alvo.hpMax * ctx.balance.tatica.escudoMaxHpPct / 100))) };
  const instantaneo = def.instantaneo ?? (ef.duracaoMs <= 0 && (def.periodico === 'cura' || def.periodico === 'recurso') ? def.periodico : null);
  if (instantaneo) {
    switch (instantaneo) {
      case 'drenar_invocacao': case 'comandar_mortos':
        executarRitual(estado, ctx, alvo, ef, origem.acaoId, multiplicadorCuraRecebida(alvo, tick), (destino, efeito) => {
          aplicarEfeito(estado, ctx, destino, efeito, origem, mira, saida);
        }, saida);
        break;
      case 'purificar': case 'passo_sombrio': case 'muralha_pedra': case 'campo_cura': case 'campo_veneno':
        {
          const antes = { x: alvo.x, y: alvo.y };
          const negativosAntes = alvo.efeitos.length;
          executarTatica(estado, ctx, alvo, ef, origem, mira);
          if (ef.tipo === 'passo_sombrio') anotarDeslocamento(saida, tick, alvo, antes.x, antes.y, origem, 'teleporte');
          if (ef.tipo === 'purificar' && negativosAntes === alvo.efeitos.length) return;
        }
        break;
      case 'cura': {
        const cura = restaurar(alvo, 'cura', ef.valor, ef.pct, tick);
        resultado(saida, tick, alvo, origem.id, ef, { cura }, origem.habilidadeId, origem.presaDoDreno);
        const ator = buscarEntidade(estado, origem.id);
        if (ator) fluxoRestaurador(estado, ctx, ator, alvo, cura, saida);
        if (alvo.arvore && (ef.valor > 0 || ef.pct > 0)) agradecerCuidado(estado, ctx, alvo, ator, saida);
        break;
      }
      case 'recurso':
        resultado(saida, tick, alvo, origem.id, ef, { mana: restaurar(alvo, 'recurso', ef.valor, ef.pct, tick) }, origem.habilidadeId);
        break;
      case 'teleporte': {
        const { x, y } = alvo;
        if (teleportar(estado, ctx, alvo, mira)) anotarDeslocamento(saida, tick, alvo, x, y, origem, 'teleporte', ctx);
        break;
      }
      case 'avanco': {
        const { x, y } = alvo;
        if (interceptarAvanco(estado,ctx,saida,alvo,mira,ef.valor)) break;
        if (avancar(estado, ctx, alvo, mira, ef.valor)) {
          fato(alvo, 'deslocou', undefined, origem.acaoId);
          anotarDeslocamento(saida, tick, alvo, x, y, origem, 'avanco', ctx);
        }
        break;
      }
      case 'empurrao':
        // Marco 18: quem é inamovível (ressonância, grevas, escudo Último) não sai do lugar.
        // Marco 24 (D-095): nem quem a sintonia deixa inamovível.
        if (!passivosDe(ctx, alvo).inamovivel && !inamovivelPelaSintoniaAgora(estado, ctx, alvo)) {
          const dx = Math.sign(alvo.x - origem.x), dy = Math.sign(alvo.y - origem.y);
          const { x, y } = alvo;
          const forca = Math.max(0,ef.valor-(posturaAcesa(alvo, tick) === 1 ? 1 : 0));
          if (forca && empurrar(estado, ctx, alvo, origem, forca)) anotarDeslocamento(saida, tick, alvo, x, y, origem, 'empurrao');
          if ((dx || dy) && muralhaEm(estado, alvo.x + dx, alvo.y + dy)) {
            const ator = buscarEntidade(estado, origem.id);
            if (ator) fato(ator, 'colidiu', alvo.id, origem.acaoId);
          }
        }
        break;
      case 'puxao': {
        const { x, y } = alvo;
        if (!passivosDe(ctx, alvo).inamovivel && !inamovivelPelaSintoniaAgora(estado, ctx, alvo) && puxar(estado, ctx, alvo, origem, ef.valor)) {
          const ator = buscarEntidade(estado, origem.id);
          if (ator) fato(ator, 'puxou', alvo.id, origem.acaoId);
          anotarDeslocamento(saida, tick, alvo, x, y, origem, 'puxao');
        }
        break;
      }
      case 'trocar': {
        const outro = buscarEntidade(estado, origem.id);
        const { x, y } = alvo;
        // 23/12/2026 (D-234): a troca não põe para dentro do acampamento quem a barreira barra.
        if (outro && ctx.modo.acampamento && (seloImpedePasso(estado, alvo, outro.x, outro.y, false) || seloImpedePasso(estado, outro, x, y, false))) break;
        if (outro && vivo(outro) && trocarLugar(alvo, outro)) {
          registrarDeslocamento(alvo, tick, true);
          fato(outro, 'trocou', undefined, origem.acaoId);
          anotarDeslocamento(saida, tick, alvo, x, y, origem, 'troca');
          anotarDeslocamento(saida, tick, outro, alvo.x, alvo.y, origem, 'troca');
        }
        break;
      }
      case 'dano': {
        if (imuneADano(alvo, tick)) break;
        const quem = buscarEntidade(estado, origem.id);
        if (quem && quem !== alvo && mesmoGrupo(quem, alvo)) break;
        const dano = sofrerDano(alvo, ef.valor, tick, (quem ? fatorDoGolpe(estado, ctx, quem, alvo) * fatorDoNpcAliado(estado, ctx, quem, alvo) * extraGuerreiro(ctx, quem, alvo) : 1) * protecaoInicial(estado, ctx, alvo, quem), ctx, quem,
          origem.perfuraPlaca || efeitoDoMago(ctx, quem, origem.habilidadeId) || perfuraPorEstado(estado, quem, alvo), origem.deServoNecromante);
        if (quem && !origem.habilidadeId?.startsWith('colisao_')) pulsarAura(estado, ctx, quem, alvo, dano, saida);
        if (dano > 0) registrarParticipacao(alvo, origem.id, tick, ctx);
        resultado(saida, tick, alvo, origem.id, ef, { dano }, origem.habilidadeId);
        break;
      }
      default:
        aplicarInstantaneoNovo(estado, ctx, alvo, ef, instantaneo, origem, saida);
    }
    if (instantaneo === 'purificar' || instantaneo === 'libertar') ajustarProtecao(alvo, tick);
    saida.push({ t: 'efeitoAplicado', tick, alvoId: alvo.id, origemId: origem.id, ...(origem.habilidadeId && { habilidadeId: origem.habilidadeId }), tipo: ef.tipo, ateTick: tick });
    return;
  }
  // Marco 8A-2: fluxos próprios de um disparo (efeitos-fluxo.ts).
  if (def.fluxo) {
    switch (def.fluxo) {
      case 'atrasado':
        agendarAtrasado(estado, alvo, ef, origem);
        break;
      case 'armadilha':
        if (origem.habilidadeId === 'runa_do_medroso' && alvo.preset === 'runista_medroso' && mira) {
          // Confere de novo no pouso. Uma interrupção, parede ou falta de espaço cancela o salto inteiro.
          const linha = linhaDeMinas(estado, ctx, alvo, mira);
          if (!linha || movimentoBloqueado(alvo, tick) || excedeLimite(estado, ctx, alvo, linha.map(() => ef))) return;
          const { x, y } = alvo;
          const fileira = estado.proximoId;
          reposicionar(alvo, mira.x, mira.y);
          anotarDeslocamento(saida, tick, alvo, x, y, origem, 'avanco', ctx);
          for (const c of linha) armarArmadilha(estado, ctx, alvo, ef, c, saida, origem.habilidadeId, fileira);
          break;
        }
        if (!excedeLimite(estado, ctx, alvo, [ef])) armarArmadilha(estado, ctx, alvo, ef, mira, saida, origem.habilidadeId);
        break;
      case 'invocar':
        if (!excedeLimite(estado, ctx, alvo, [ef])) {
          const antes = estado.entidades.length;
          invocar(estado, ctx, alvo, ef, saida, origem.habilidadeId);
          const servo = estado.entidades[antes];
          // O primeiro portador também chega aqui. Só depois de criar a horda se aplica a proteção.
          if (servo && origem.invocadora && maestrias.get(origem.invocadora.id)?.aoInvocar) {
            efeitosDeMaestria(estado, ctx, alvo, origem.invocadora.id, saida);
          }
          if (servo && origem.invocadora?.papel === 'invocacao') {
            dispararRessonancias(estado, ctx, alvo, servo, origem.invocadora, saida, 'invocacao');
          }
        }
        break;
      case 'fase':
        // Marco 24: a fase vinda de gancho ou de outro efeito sai de quem aplicou, na célula mirada.
        if (ef.ref) agendarFase(estado, alvo, ef.ref, mira, ef.duracaoMs);
        break;
    }
    saida.push({ t: 'efeitoAplicado', tick, alvoId: alvo.id, origemId: origem.id, ...(origem.habilidadeId && { habilidadeId: origem.habilidadeId }), tipo: ef.tipo, ateTick: tick });
    return;
  }
  // Marco 24 (D-094): o escudo de cada acerto soma ao que já existe, até o teto (`pct`).
  if (def.somaAteTeto) {
    const atual = alvo.efeitos.find((f) => f.tipo === ef.tipo && f.ateTick > tick);
    if (atual) {
      atual.valor = Math.min(Math.max(atual.valor, ef.pct), atual.valor + ef.valor);
      atual.ateTick = Math.max(atual.ateTick, tick + ticksDe(ef.duracaoMs));
      return;
    }
    ef = { ...ef, valor: Math.min(ef.valor, ef.pct) };
  }
  // Marco 40 (12/11/2026, D-157): as marcas da forma do estilo somam até o teto; a mais forte vale e a duração renova.
  if (def.marcas) {
    const atual = alvo.efeitos.find((f) => f.tipo === ef.tipo && f.ateTick > tick);
    const max = ctx.balance.habilidades.eixos.marca.max;
    if (atual) {
      atual.valor = Math.min(max, atual.valor + ef.valor);
      atual.pct = Math.max(atual.pct, ef.pct);
      atual.ateTick = Math.max(atual.ateTick, tick + ticksDe(ef.duracaoMs));
      return;
    }
    ef = { ...ef, valor: Math.min(max, ef.valor) };
  }
  // Marco 14: acúmulo, oposições, transformação, teto e imunidade vêm das interações (acumulo.ts).
  const fantasma = ef.tipo === 'fantasma' ? alvo.efeitos.find(f => f.tipo === 'fantasma' && f.ateTick > tick) : undefined;
  // Uma partida anterior pode ter apenas o ID da postura. Leia a janela antes de acumular outra fonte.
  const formaAnterior = fantasma?.formaEspectral ?? (fantasma?.habilidadeId === 'postura_trevas'
    ? { inicioTick: fantasma.inicioTick, ateTick: fantasma.ateTick } : undefined);
  const postura = origem.habilidadeId;
  const anterior = alvo.efeitos.find(f => f.tipo === ef.tipo && f.ateTick > tick);
  const janelas = janelasDaPostura(anterior);
  const fimFrio = frio && frio.ateTick;
  const ativo = registrarEfeitoAtivo(ctx, alvo, ef, origem.id, tick, (vira) => {
    aplicarEfeito(estado, ctx, alvo, vira, origem, mira, saida);
  }, origem.marcaRunica);
  if (ativo) {
    if (fimFrio) ativo.ateTick = fimFrio;
    if (!protegido && alvo.arquetipo === 'jogador' && !def.positivo) {
      const duelo = ctx.modo.id === 'livre' && origem.id !== alvo.id && buscarEntidade(estado, origem.id)?.arquetipo === 'jogador';
      registrarControle(alvo, ativo, tick, duelo);
    }
    if (efeitoDaPostura(postura, ef.tipo)) {
      ativo.posturasAte = { ...janelas, [postura]: Math.max(janelas?.[postura] ?? tick, tick + ticksDe(ef.duracaoMs)) };
    } else if (janelas) ativo.posturasAte = janelas;
    if (ef.tipo === 'fantasma' && origem.habilidadeId === 'postura_trevas') {
      const aindaEmForma = formaAnterior && formaAnterior.ateTick > tick;
      ativo.formaEspectral = {
        inicioTick: aindaEmForma ? formaAnterior.inicioTick : tick,
        ateTick: Math.max(aindaEmForma ? formaAnterior.ateTick : tick, tick + ticksDe(ef.duracaoMs)),
      };
    } else if (formaAnterior && formaAnterior.ateTick > tick) {
      ativo.formaEspectral = formaAnterior;
    }
    if (ef.tipo === 'sangrando' && origem.habilidadeId === 'armadilha_fisico') {
      ativo.feridaX = alvo.x;
      ativo.feridaY = alvo.y;
    }
    if (origem.deServoNecromante || servoDaHorda(buscarEntidade(estado, origem.id))) ativo.deServoNecromante = true;
    else delete ativo.deServoNecromante;
    if (origem.perfuraPlaca || (def.periodico === 'dano' && efeitoDoMago(ctx, buscarEntidade(estado, origem.id), origem.habilidadeId))) {
      ativo.perfuraPlaca = true;
    } else delete ativo.perfuraPlaca;
    if (origem.habilidadeId) ativo.habilidadeId = origem.habilidadeId;
    else delete ativo.habilidadeId;
  }
  if (ativo && notificar) saida.push({ t: 'efeitoAplicado', tick, alvoId: alvo.id, origemId: origem.id, ...(origem.habilidadeId && { habilidadeId: origem.habilidadeId }), ...(origem.saltoDeId && { saltoDeId: origem.saltoDeId }), tipo: ef.tipo, ateTick: ativo.ateTick });
}

/**
 * Etapa 4 do tick: periódicos (dano, cura, recurso a cada intervalo, inclusive no último tick
 * da duração) e depois a expiração. Dano periódico respeita imunidade e conta participação (XP).
 */
export function processarEfeitos(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  const tick = estado.tick;
  const intervalo = ticksDe(ctx.balance.efeitos.intervaloPeriodicoMs);
  for (const e of estado.entidades) {
    ajustarProtecao(e, tick);
    // Marco 40 (D-161): os escudos que quebraram soltam o que levavam.
    if (e.aoQuebrarEscudo && vivo(e)) {
      const fila = e.aoQuebrarEscudo;
      delete e.aoQuebrarEscudo;
      for (const ef of fila) aplicarEfeito(estado, ctx, e, ef, { id: e.id, x: e.x, y: e.y }, { x: e.x, y: e.y }, saida);
    }
    if (e.efeitos.length === 0) continue;
    if (vivo(e)) {
      for (const f of e.efeitos) {
        if (f.tipo === 'definhando' && f.origemId.startsWith('tocha:')) {
          const portador = buscarEntidade(estado, f.origemId.slice(6));
          if (!portador || !vivo(portador) || magiaAtivaDaTocha(estado, ctx, portador) !== 'enfraquecer') f.ateTick = tick;
        }
        const periodico = REGISTRO_EFEITOS[f.tipo].periodico;
        if (!periodico || f.proximoTick === 0 || tick < f.proximoTick) continue;
        const marca = f.marcaRunica;
        const pulso = marca ? parcelaRunica(marca.saldo, (f.proximoTick - f.inicioTick) / intervalo) : f.valor;
        f.proximoTick += intervalo;
        if (periodico === 'dano') {
          if (imuneADano(e, tick) || pulso <= 0) continue;
          const quem = buscarEntidade(estado, f.origemId);
          if (quem && quem !== e && mesmoGrupo(quem, e)) continue;
          // Marco 48 (20/11/2026, D-193): o tique passa pela resistência do alvo ao elemento do estado.
          let intensidade = pulso;
          if (f.tipo === 'sangrando' && f.habilidadeId === 'armadilha_fisico') {
            if (f.feridaX !== undefined && (f.feridaX !== e.x || f.feridaY !== e.y)) intensidade *= 3;
            f.feridaX = e.x;
            f.feridaY = e.y;
          }
          // A defesa, o crítico, o elemento e o ajuste PvP do círculo já entraram uma vez.
          // Cada pulso ainda respeita a imunidade e o escudo existentes na hora.
          const perfura = f.perfuraPlaca || perfuraPorEstado(estado, quem, e);
          const dano = marca ? retirarVida(e, absorverEscudo(e, intensidade, tick), tick, estado.rng, perfura, f.deServoNecromante || servoDaHorda(quem))
            : sofrerDano(e, intensidade, tick, (quem ? fatorDoGolpe(estado, ctx, quem, e) * fatorDoNpcAliado(estado, ctx, quem, e) * extraGuerreiro(ctx, quem, e) : 1) * protecaoInicial(estado, ctx, e, quem) * fatorDoTique(ctx, e, f.tipo, tick), ctx, quem, perfura, f.deServoNecromante);
          if (dano > 0 && (e.ia || quem?.ia)) observarDano(e, quem, tick, dano, elementoDoEstado(ctx, f.tipo));
          if (marca && dano > 0) e.ultimoGolpe = { fonteId: f.origemId, chave: marca.chave };
          // Espasmo da Praga. Uma tentativa por tique com canal ativo e
          // imunidade temporária compartilhada entre fontes de veneno.
          if (dano > 0 && f.tipo === 'envenenado' && f.habilidadeId === 'maldicao_veneno' && e.canal &&
              (e.reacoesAte?.espasmo ?? 0) <= tick && aleatorio(estado.rng) < 0.4) {
            (e.reacoesAte ??= {}).espasmo = tick + ticksDe(3000);
            aplicarEfeito(estado, ctx, e, construirEfeito('atordoar', { duracaoMs: 160 }),
              { id: f.origemId, x: e.x, y: e.y, habilidadeId: f.habilidadeId }, e, saida);
          }
          if (quem && !marca) pulsarAura(estado, ctx, quem, e, dano, saida);
          if (dano > 0) registrarParticipacao(e, f.origemId, tick, ctx);
          resultado(saida, tick, e, f.origemId, f, { dano }, f.habilidadeId);
          if (e.hp <= 0) {
            if (f.origemId.startsWith('selo:')) e.abatidoPorSelo = f.origemId.slice(5);
            break;
          }
        } else {
          const ganho = restaurar(e, periodico, f.valor, f.pct, tick);
          resultado(saida, tick, e, f.origemId, f, periodico === 'cura' ? { cura: ganho } : { mana: ganho }, f.habilidadeId);
          const ator = buscarEntidade(estado, f.origemId);
          if (periodico === 'cura' && ator) fluxoRestaurador(estado, ctx, ator, e, ganho, saida);
          if (periodico === 'cura' && e.arvore && (f.valor > 0 || f.pct > 0) && agradecerCuidado(estado, ctx, e, ator, saida)) break;
        }
      }
    }
    if (vivo(e)) sustentarLuzComMana(ctx, e, tick);
    e.efeitos = e.efeitos.filter((f) => f.ateTick > tick);
  }
  processarFluxo(estado, ctx, (alvo, ef, origem, mira) => {
    aplicarEfeito(estado, ctx, alvo, ef, origem, mira, saida);
  });
}

/** Etapa 7 (gatilhos por célula): rastros e armadilhas (marco 8A-2). */
/** Marco 18: a falha no desarme dispara a armadilha em quem tentou (e a tira, se não rearma). */
export function dispararArmadilhaEm(estado: EstadoJogo, ctx: ContextoSimulacao, a: Armadilha, alvo: Entidade, saida: EventoSimulacao[]): void {
  const some = dispararArmadilha(estado, ctx, a, alvo, (x, ef, origem, mira) => { aplicarEfeito(estado, ctx, x, ef, origem, mira, saida); }, saida);
  if (some) {
    const removidas = new Set([a.id]);
    consumirFileira(estado, a, alvo.id, removidas, saida);
    estado.armadilhas = estado.armadilhas.filter(x => !removidas.has(x.id));
  }
}

export function processarGatilhosDeEfeito(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  processarGatilhos(
    estado,
    ctx,
    (alvo, ef, origem, mira) => {
      aplicarEfeito(estado, ctx, alvo, ef, origem, mira, saida);
    },
    saida,
  );
}
