import { fatorCuraTerreno } from './selo-do-ocaso';
import { organizar } from './composicao-horda';
import { limitarVinculo, premiar, revisarDominio } from './dominio-mortos';
import { prepararReservas, retirarVida, trocarFuncaoDoMorto } from './reserva-necromante';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { posicionar, vivo, type Entidade } from '../entities/entidade';
import { podeAjudar, podeFerir } from '../modos/relacao';
import { contarInvocacoes, invocar, limiteDeInvocacoes, vagasDaHorda, vagasDeNpc } from './efeitos-fluxo';
import { chebyshev } from './geometria';
import { construirEfeito, type EfeitoCanonico } from './registro-efeitos';
import { fato, muralhaEm } from './tatica';
import { passavel } from '../world/fase';
import { reservaCelula } from '../world/colisao';
import { aoCairOMorto, retornoDoServo, vidaDoMorto } from './sintonia-necromante';
import { ehBasico } from './basico';
import { prepararPoderDoMorto } from './magias-horda';
import { fatorDeDominio, marcoDe } from '../progression/dominio';

const necromante = (e: Entidade) => vivo(e) && (e.classeId ?? e.bolsa?.classeId) === 'necromante';
export const chaveServo = (id: string) => `necromante:servo:${id}`;
/** A recarga do exército do necromante inimigo (entities/ia-mundo.ts). */
export const chaveDoExercito = (id: string) => `exercito-boss:${id}`;
const NECROMANTE_INIMIGO = 'necromante_ancestral';

/** Uma célula livre a 1 ou 2 células do dono (para erguer um morto ou trazê-lo de volta). */
function lugarPerto(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade): { x: number; y: number } | null {
  for (let raio = 1; raio <= 2; raio++) for (let dy = -raio; dy <= raio; dy++) for (let dx = -raio; dx <= raio; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== raio) continue;
    const x = dono.x + dx, y = dono.y + dy;
    if (passavel(ctx.fase, x, y) && !muralhaEm(estado, x, y) && !estado.entidades.some((e) => vivo(e) && reservaCelula(e, x, y))) return { x, y };
  }
  return null;
}

/** O corpo segue o orçamento do servo. A espécie e a forma de general definem o repertório do Caster. */
export function erguer(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, tipo: 'servo' | 'reanimado' | 'eco', fonte: Entidade | null, saida: EventoSimulacao[], duracaoMs?: number): boolean {
  const r = ctx.balance.necromancia;
  if (!vagasDaHorda(estado, ctx, dono, tipo === 'servo') || !vagasDeNpc(estado, ctx)) return false;
  const lugar = lugarPerto(estado, ctx, dono);
  if (!lugar) return false;
  const antes = estado.entidades.length;
  invocar(estado, ctx, dono, construirEfeito('invocar', { ref: 'servo_ossuario', valor: 1, duracaoMs: tipo === 'servo' ? 86_400_000 : (duracaoMs ?? r.duracaoMortoMs) }), saida);
  const morto = estado.entidades[antes];
  if (!morto?.invocacao) return false;
  posicionar(morto, lugar.x, lugar.y);
  morto.origemX = lugar.x;
  morto.origemY = lugar.y;
  morto.invocacao.necromancia = tipo;
  if (tipo === 'servo') morto.invocacao.expiraTick = Number.MAX_SAFE_INTEGER;
  const classe = fonte ? ctx.conteudo.classes.get(fonte.classeId ?? fonte.bolsa?.classeId ?? '') : undefined;
  const modelo = fonte ? fonte.invocacao?.modeloOriginal ?? (fonte.id.startsWith('encontro-') ? classe?.modelo : undefined) ?? ctx.conteudo.presets.get(fonte.preset)?.modelo ?? classe?.modelo : undefined;
  if (modelo) morto.invocacao.modeloOriginal = modelo;
  if (fonte && necromante(dono)) {
    const original = fonte.invocacao;
    if (tipo === 'eco' || original?.magiasDoEco) {
      morto.invocacao.magiasDoEco = [...(original?.magiasDoEco ?? fonte.habilidades)];
    } else {
      morto.invocacao.presetOriginal = original?.presetOriginal ?? fonte.preset;
      morto.invocacao.nivelOriginal = original?.nivelOriginal ?? fonte.nivel;
      if (original?.generalOriginal || fonte.arquetipo === 'boss') morto.invocacao.generalOriginal = true;
    }
  }
  morto.nome = tipo === 'servo' ? 'Servo do ossuário' : `${tipo === 'eco' ? 'Eco' : 'Reanimado'} de ${fonte?.nome ?? 'morto'}`;
  const servos = prepararPoderDoMorto(ctx, morto, dono);
  // Marco 24 (D-095): a sintonia da terra dá mais vida aos mortos.
  // Marco 39 (12/11/2026, D-154): a força das invocações dos estilos também vale na vida do morto (antes, o cálculo da
  // vida aqui apagava o que `invocar` tinha posto).
  const doEstilo = 1 + (morto.invocacao.estiloPct ?? 0) / 100;
  morto.hpMax = Math.max(1, Math.round(vidaDoMorto(ctx, dono, Math.round((r.vidaBase + dono.nivel * r.vidaPorNivel) * (tipo === 'servo' ? r.vidaServoPct / 100 : 1)), estado.tick) * servos * doEstilo));
  morto.hp = morto.hpMax;
  prepararReservas(morto, dono, ctx, estado);
  morto.aparencia = fonte?.aparencia ? { ...fonte.aparencia } : null;
  contarExercito(estado, ctx, dono);
  return true;
}

/**
 * Marco 22 (23/10/2026, D-090): o morto que se afasta além de `distanciaRetorno` células do Necromante (perseguindo,
 * preso atrás de uma porta, esquecido numa sala) volta para o lado dele.
 */
function trazerDeVolta(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, saida: EventoSimulacao[]): void {
  for (const morto of estado.entidades) {
    // Marco 40 (D-164): o servo do Posto dos Mortos fica onde foi deixado.
    if (!vivo(morto) || morto.invocacao?.donoId !== dono.id || !morto.invocacao.necromancia || morto.invocacao.posto) continue;
    if (morto.id === dono.posseId || chebyshev(dono, morto) <= ctx.balance.necromancia.distanciaRetorno) continue;
    const lugar = lugarPerto(estado, ctx, dono);
    if (!lugar) return;
    const de = { x: morto.x, y: morto.y };
    Object.assign(morto, { x: lugar.x, y: lugar.y, px: lugar.x, py: lugar.y, origemX: lugar.x, origemY: lugar.y, caminho: [], waypoints: [] });
    saida.push({ t: 'invocacaoRetornou', tick: estado.tick, id: morto.id, donoId: dono.id, deX: de.x, deY: de.y, x: lugar.x, y: lugar.y });
  }
}

/** O reforço sofre a redução pelo grupo inteiro, sem enfraquecer a horda que já estava de pé. */
function contarExercito(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade): void {
  const mortos = estado.entidades.filter((e) => vivo(e) && e.invocacao?.donoId === dono.id && !!e.invocacao.necromancia);
  organizar(estado, ctx, dono, mortos);
  const regulares = mortos.reduce((n, m) => m.invocacao?.extra ? n : n + 1, 0);
  for (const m of mortos) if (m.invocacao) {
    const inv = m.invocacao;
    inv.exercito = inv.extra ? mortos.length : regulares;
    // Servos de partidas salvas antes da especialização das funções.
    if (inv.vidaBaseHorda === undefined && inv.resistenciaTotal !== undefined) trocarFuncaoDoMorto(ctx, m, inv.modo ?? 'front');
  }
}

/** Passiva de classe, sem depender das quatro habilidades equipadas. */
export function processarServosNecromantes(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  for (const dono of [...estado.entidades]) {
    if (necromante(dono)) {
      trazerDeVolta(estado, ctx, dono, saida);
      contarExercito(estado, ctx, dono);
      revisarDominio(estado, dono);
    }
    // Marco 28 (D-127): o Ritual permite até 2 e 3 servos da passiva.
    if (!necromante(dono) || servosDaPassiva(estado, dono) >= Math.max(1, marcoDe(ctx, dono, 'servosDaPassiva'))) continue;
    if ((estado.recargas[chaveServo(dono.id)] ?? 0) > estado.tick) continue;
    if (!erguer(estado, ctx, dono, 'servo', null, saida)) estado.recargas[chaveServo(dono.id)] = estado.tick + ticksDe(1000);
  }
}

/** Uma morte confirmada cria no máximo um eco aliado; nunca consome o personagem original. */
export function colherMorto(estado: EstadoJogo, ctx: ContextoSimulacao, morto: Entidade, matador: Entidade | undefined, saida: EventoSimulacao[]): void {
  if (morto.invocacao?.copiaPostoDe) return;
  if (morto.invocacao) {
    // Marco 24 (D-095): o que a sintonia faz quando um morto cai; o Pastor das almas traz o servo mais cedo.
    aoCairOMorto(estado, ctx, morto, saida);
    const dono = buscarEntidade(estado, morto.invocacao.donoId);
    const retorno = tempoDeRetorno(ctx, dono, retornoDoServo(ctx, dono, estado.tick) ?? ctx.balance.necromancia.retornoServoMs);
    if (morto.invocacao.necromancia === 'servo') estado.recargas[chaveServo(morto.invocacao.donoId)] = estado.tick + ticksDe(retorno);
    roubarMorto(estado, ctx, morto, matador, saida);
    return;
  }
  const r = ctx.balance.necromancia;
  // Marco 27 (D-126): quem caiu no solo da Colheita se ergue como morto de quem lançou, longe ou perto.
  const colheu = morto.colhidoPor ? buscarEntidade(estado, morto.colhidoPor) : undefined;
  delete morto.colhidoPor;
  if (colheu && vivo(colheu) && morto.controlador === 'ia' && erguer(estado, ctx, colheu, 'reanimado', morto, saida)) return;
  if (morto.controlador === 'ia') {
    const dono = matador?.invocacao ? buscarEntidade(estado, matador.invocacao.donoId) : matador;
    if (dono && necromante(dono) && podeFerir(dono, morto, ctx.modo) && chebyshev(dono, morto) <= r.raioColheita) erguer(estado, ctx, dono, 'reanimado', morto, saida);
    return;
  }
  const chave = `necromante:eco:${morto.id}`;
  if ((estado.recargas[chave] ?? 0) > estado.tick) return;
  const candidatos = estado.entidades.filter((e) => e.id !== morto.id && necromante(e) && podeAjudar(e, morto, ctx.modo) && chebyshev(e, morto) <= r.raioColheita)
    .sort((a, b) => chebyshev(a, morto) - chebyshev(b, morto) || a.id.localeCompare(b.id));
  for (const dono of candidatos) if (erguer(estado, ctx, dono, 'eco', morto, saida)) {
    estado.recargas[chave] = estado.tick + ticksDe(r.ecoRecargaMs);
    break;
  }
}

/**
 * 15/11/2026 (D-179): os necromantes roubam os mortos uns dos outros. O morto de um necromante (o servo, um reanimado,
 * um eco ou o exército do necromante inimigo) abatido por um necromante hostil, ou por um morto dele, a até
 * `raioColheita` células, se ergue como reanimado de quem o abateu. O necromante inimigo não ergue reanimados: o roubo
 * dele adianta a próxima invocação do exército (dentro do limite pelo nível).
 */
function roubarMorto(estado: EstadoJogo, ctx: ContextoSimulacao, morto: Entidade, matador: Entidade | undefined, saida: EventoSimulacao[]): void {
  const inv = morto.invocacao;
  if (!inv || (!inv.necromancia && !inv.exercitoBoss)) return;
  const ladrao = matador?.invocacao ? buscarEntidade(estado, matador.invocacao.donoId) : matador;
  if (!ladrao || !vivo(ladrao) || ladrao.invocacao || ladrao.id === inv.donoId || !podeFerir(ladrao, morto, ctx.modo)) return;
  if (chebyshev(ladrao, morto) > ctx.balance.necromancia.raioColheita) return;
  if (necromante(ladrao)) erguer(estado, ctx, ladrao, 'reanimado', morto, saida);
  else if (ladrao.preset === NECROMANTE_INIMIGO) estado.recargas[chaveDoExercito(ladrao.id)] = estado.tick;
}

/**
 * Marco 22 (D-090): sem um morto ao alcance do ritual, o Dízimo vital ergue um (o servo, se ele caiu; senão, um
 * reanimado), desde que haja vaga. A barra troca o ícone quando o Dízimo está nesse modo.
 */
export function dizimoErgue(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade): boolean {
  return !invocacaoParaDrenar(estado, ctx, dono);
}

export function podeErguerNoDizimo(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade): boolean {
  return contarInvocacoes(estado, dono.id) < limiteDeInvocacoes(ctx, dono);
}

/** O alvo nunca é um jogador, um avatar ou uma invocação de outro dono. */
export function invocacaoParaDrenar(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade): Entidade | undefined {
  return estado.entidades.filter((e) => vivo(e) && e.invocacao?.donoId === dono.id && !e.invocacao.copiaPostoDe && !e.invocacao.avatar && chebyshev(dono, e) <= ctx.balance.necromancia.alcanceRitual)
    .sort((a, b) => chebyshev(a, dono) - chebyshev(b, dono) || a.id.localeCompare(b.id))[0];
}

export function executarRitual(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, ef: EfeitoCanonico, acaoId: number | undefined, fatorCura: number, aplicar: (alvo: Entidade, efeito: EfeitoCanonico) => void, saida: EventoSimulacao[]): void {
  if (ef.tipo === 'drenar_invocacao') {
    const alvo = invocacaoParaDrenar(estado, ctx, dono);
    if (!alvo) {
      const temServo = estado.entidades.some((e) => vivo(e) && e.invocacao?.donoId === dono.id && e.invocacao.necromancia === 'servo');
      if (erguer(estado, ctx, dono, temServo ? 'reanimado' : 'servo', null, saida) && !temServo) estado.recargas[chaveServo(dono.id)] = estado.tick;
      return;
    }
    if (dono.hp >= dono.hpMax || fatorCura <= 0) return;
    const gasto = Math.max(0, Math.min(alvo.hp, ef.valor, Math.ceil((dono.hpMax - dono.hp) / fatorCura)));
    if (gasto <= 0) return;
    retirarVida(alvo, gasto, estado.tick, estado.rng);
    premiar(dono, estado.tick, 'ritual', 10, 4000);
    aplicar(dono, construirEfeito('cura', { valor: gasto }));
    fato(dono, 'drenou', alvo.id, acaoId);
    saida.push({ t: 'efeitoResultado', tick: estado.tick, alvoId: alvo.id, origemId: dono.id, tipo: ef.tipo, dano: gasto, cura: 0, mana: 0 });
  } else if (ef.tipo === 'comandar_mortos') {
    for (const alvo of estado.entidades) {
      if (!vivo(alvo) || alvo.invocacao?.donoId !== dono.id || alvo.invocacao.copiaPostoDe || chebyshev(dono, alvo) > ctx.balance.necromancia.alcanceRitual) continue;
      aplicar(alvo, construirEfeito('bonus_dano', { pct: ef.pct, duracaoMs: ef.duracaoMs }));
      aplicar(alvo, construirEfeito('ab_recarga', { pct: 20, duracaoMs: ef.duracaoMs }));
      if (alvo.ia?.alvoId) premiar(dono, estado.tick, 'ritual', 10, 4000);
      fato(dono, 'comandou', alvo.id, acaoId);
    }
  }
}

/**
 * Marco 27 (29/10/2026, D-126): a fração da passiva do Necromante que o cajado dá a outra classe. O abatido se ergue
 * como aliado de quem o derrubou, por menos tempo que os mortos do Necromante.
 */
export function erguerEmprestado(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, morto: Entidade, duracaoMs: number, saida: EventoSimulacao[]): boolean {
  return erguer(estado, ctx, dono, 'reanimado', morto, saida, duracaoMs);
}

function servosDaPassiva(estado: EstadoJogo, dono: Entidade): number {
  return estado.entidades.filter((e) => vivo(e) && e.invocacao?.donoId === dono.id && e.invocacao.necromancia === 'servo').length;
}

/** Marco 28 (30/10/2026, D-127): o Ritual traz o servo da passiva mais cedo (por ponto e no 1º marco). */
function tempoDeRetorno(ctx: ContextoSimulacao, dono: Entidade | undefined, ms: number): number {
  if (!dono) return ms;
  return (ms / fatorDeDominio(ctx, dono, 'retornoServo')) * (1 - marcoDe(ctx, dono, 'retornoServoPct') / 100);
}

/**
 * 06/11/2026 (D-135): o vínculo dos mortos. O Necromante se cura com `vinculoCausadoPct` do dano que um morto dele
 * causa e `vinculoLevadoPct` do dano que um morto dele leva (o que sobra de fração fica guardado para o próximo).
 */
export function vinculoDosMortos(estado: EstadoJogo, ctx: ContextoSimulacao, atacante: Entidade | undefined, alvo: Entidade, dano: number, saida: EventoSimulacao[]): void {
  if (dano <= 0) return;
  const r = ctx.balance.ajustesClasses.necromante;
  const curar = (servo: Entidade, pct: number) => {
    const inv = servo.invocacao;
    const dono = inv ? buscarEntidade(estado, inv.donoId) : undefined;
    if (!dono || !necromante(dono) || dono.invocacao || pct <= 0) return;
    if (inv?.copiaPostoDe) return;
    const preparado = dono.dominioMortos?.preparado;
    const foco = servo === atacante && preparado?.alvo === alvo.id && preparado.ate >= estado.tick;
    const posse = servo === atacante && dono.posseId === servo.id;
    const total = pct + (foco ? 5 : 0) + (posse ? 8 : 0);
    curarPeloVinculo(estado, dono, servo.id, limitarVinculo(dono, estado.tick, dano * total / 100), saida);
  };
  if (atacante && atacante !== alvo) curar(atacante, r.vinculoCausadoPct);
  curar(alvo, r.vinculoLevadoPct);
}

/** A cura fracionária do vínculo: a fração que sobra fica em `vinculoResto` para a próxima. */
function curarPeloVinculo(estado: EstadoJogo, dono: Entidade, origemId: string, valor: number, saida: EventoSimulacao[]): void {
  const bruto = (dono.vinculoResto ?? 0) + valor * fatorCuraTerreno(dono, estado.tick);
  const inteiro = Math.floor(bruto);
  dono.vinculoResto = bruto - inteiro;
  const cura = Math.min(dono.hpMax - dono.hp, inteiro);
  if (cura <= 0) return;
  dono.hp += cura;
  saida.push({ t: 'efeitoResultado', tick: estado.tick, alvoId: dono.id, origemId, tipo: 'cura', dano: 0, cura, mana: 0 });
}

/** Quantos mortos (servo, reanimados, ecos) do Necromante estão de pé. */
const mortosDe = (estado: EstadoJogo, dono: Entidade): number =>
  estado.entidades.filter((e) => vivo(e) && e.invocacao?.donoId === dono.id && !!e.invocacao.necromancia).length;

/**
 * 15/11/2026 (D-179): o básico do Necromante também o cura. Com 1 morto de pé, `curaBasico.pct` do dano que o
 * básico tirou; cada morto além do 1º tira `curaBasico.perdaPorServoPct` e, sem nenhum, soma o mesmo (nunca abaixo
 * de 0). Usa o mesmo resto do
 * vínculo para as frações.
 */
export function curaDoBasico(estado: EstadoJogo, ctx: ContextoSimulacao, atacante: Entidade | undefined, alvo: Entidade, habilidadeId: string, dano: number, saida: EventoSimulacao[]): void {
  if (dano <= 0 || !atacante || atacante === alvo || atacante.invocacao || !necromante(atacante) || !ehBasico(atacante, habilidadeId)) return;
  const r = ctx.balance.ajustesClasses.necromante.curaBasico;
  const pct = Math.max(0, r.pct - r.perdaPorServoPct * (mortosDe(estado, atacante) - 1));
  if (pct > 0) curarPeloVinculo(estado, atacante, atacante.id, (dano * pct) / 100, saida);
}
