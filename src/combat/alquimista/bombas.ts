import { tabelaDeCerco } from './oficio-comum';
import type { Celula } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, novoId, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import { somaDeSintonia } from '../../progression/sintonia';
import { podeFerir } from '../../modos/relacao';
import { atravessavelPorTiro } from '../../world/fase';
import { fonteDaHabilidade } from '../acao';
import { ehBasico } from '../basico';
import { tiroLivre } from '../linha-de-tiro';
import { fatorInstabilidade, raioDeRuptura } from './alcance';
import { habilidadeDoAtor } from '../perfil';
import { muralhaEm } from '../tatica';
import { atingirCampo, deixarResiduo } from './campos';
import { acompanharGrupo } from './aderencia';
import { imbuir } from './corpo';
import { podeTransportar, portadorEm } from './portadores';
import { deslocar, distancia, explosao, ferir, ponto, presa, propriedade, proximos } from './impactos';
import { acenderTrilha, emVoo, marcarTrilha, quicarHospedeiro } from './misturas';
import { aderir, amparar, onda, seguirCalor, toparComPedra } from './marcos';
import { caminhoFormula, resolverOficio, retortaDe } from './oficio';
import { comPavio, contem, controlavel, idFormula, LIMITE, livre, par, PAVIO_ALIADO_MS, retorta, type Bomba, type Formula } from './tipos';
import { colisaoDaVia } from './vias';
import { atravessouReagente, conduzir, decantar, reagir, registrarRumo } from './sequencias';

export function limiteDeBombas(ctx: ContextoSimulacao, e: Entidade) {
  return retortaDe(ctx,e) === 'multiplicacao' ? LIMITE.extras : LIMITE.bombas;
}

export function cabemBombas(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, reservadas = 0, limite = limiteDeBombas(ctx,e)) {
  let ocupadas = reservadas;
  for (const b of s.bombas ?? []) if (b.donoId === e.id && !b.fragmento) ocupadas++;
  return ocupadas < limite;
}
function apontar(b: Bomba, dx: number, dy: number, v: number) {
  const n = Math.hypot(dx, dy) || 1;
  b.vx = dx * v / n; b.vy = dy * v / n;
}

// O tempo para decidir em voo não enfraquece o impacto da manopla.
// Depois de um desvio ou quique volta a valer a velocidade física da carga.
function velocidadeDeImpacto(b: Bomba) {
  if (b.impulsoInicial !== undefined && !b.manipulada && !b.quicou && !b.presa && !b.fixada && !contem(b,'enxofre')) {
    return b.impulsoInicial;
  }
  return Math.hypot(b.vx,b.vy);
}

export function criarBomba(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, a: Formula, b: Formula | undefined, mira: Celula, limite = limiteDeBombas(ctx,e)): Bomba | undefined {
  const h = habilidadeDoAtor(ctx, e, idFormula(a), s.tick);
  if (!h || !cabemBombas(s, ctx, e, 0, limite)) return;
  const compressao = retortaDe(ctx, e) === 'compressao';
  const d = distancia(e,mira);
  const impulsoInicial = d / Math.max(6, Math.ceil(d / (compressao ? 0.28 : 0.205)));
  const duracao = Math.max(ticksDe(500), Math.ceil(d / (compressao ? 0.18 : 0.135)));
  const bomba: Bomba = { id: novoId(s), donoId: e.id, a, ...(b && { b }), x: e.x, y: e.y, alvoX: mira.x, alvoY: mira.y,
    desdeTick: s.tick, chegada: s.tick + duracao, ateTick: s.tick + ticksDe(9500 + somaDeSintonia(ctx, e, 'circuloDuracao', 'ms', s.tick)), quicou: 0,
    ajusteRaio: h.raioArea-2, rumoX: mira.x - e.x, rumoY: mira.y - e.y, impulsoInicial,
    vx: (mira.x - e.x) / duracao, vy: (mira.y - e.y) / duracao, chave: h.chave, fonte: fonteDaHabilidade(e, ctx, s.tick, h) };
  (s.bombas ??= []).push(bomba);
  return bomba;
}
/** O X pedido na conjuração só abre o frasco depois de ele aparecer em voo.
 * Um segundo X nunca adianta nem prorroga o pedido já registrado. */
export function detonarNoComando(s: EstadoJogo, b: Bomba) {
  if (b.detonar || b.acionarEm !== undefined) return;
  if (!b.fragmento && s.tick-b.desdeTick < ticksDe(100)) b.acionarEm = b.desdeTick + ticksDe(200);
  else b.detonar = true;
}

function recolher(s: EstadoJogo, e: Entidade, b: Bomba) {
  const dx = e.x - b.x, dy = e.y - b.y;
  const d = Math.hypot(dx,dy);
  apontar(b,dx,dy,Math.min(0.25,d));
  b.chegada = s.tick + Math.ceil(d / 0.25);
}

function soltar(s: EstadoJogo, b: Bomba) {
  if (b.presa || b.fixada) {
    // A gota ligada ao frasco não pode continuar colando criaturas na posição anterior.
    const gota = s.residuos?.find(r => r.frascoId === b.id);
    if (gota) gota.ateTick = s.tick;
    delete b.presa;
    delete b.aderidos;
    delete b.arrastar;
    delete b.fixada;
    delete b.transportada;
    delete b.adesivo;
  }
}

/** A entrega direta e o contato no chão concedem o mesmo revestimento e prazo. */
export function transportar(s: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, b: Bomba, aliado: Entidade) {
  soltar(s, b);
  delete b.pousada;
  delete b.controle;
  imbuir(s, ctx, dono, aliado, b.a, b.b);
  b.presa = aliado.id;
  b.aliadoXp = aliado.invocacao?.necromancia === 'servo' ? aliado.invocacao.donoId : aliado.id;
  b.transportada = true;
  b.x = aliado.x;
  b.y = aliado.y;
  b.vx = b.vy = 0;
  b.chegada = s.tick;
  b.ateTick = s.tick + ticksDe(PAVIO_ALIADO_MS);
}

// O frasco para de simular o voo. Guardamos o último impulso para os efeitos
// direcionais (leque de Cristal, trilha de Óleo etc.) quando o dono usar Detonar.
function pousar(s: EstadoJogo, b: Bomba) {
  b.rumoX = b.vx; b.rumoY = b.vy;
  b.vx = b.vy = 0;
  b.chegada = s.tick;
  b.pousada = true;
  delete b.controle;
}

export function manipular(s: EstadoJogo, e: Entidade, atrair: boolean, mira?: Celula, desdeIndice = 0) {
  const bombas = s.bombas ?? [];
  let orientou = false;
  for (let i = desdeIndice; i < bombas.length; i++) {
    const b = bombas[i];
    if (!b || b.donoId !== e.id || !controlavel(b)) continue;
    // A força do comando permite reposicionar a carga, sem renovar o alcance a cada toque.
    const passos=Math.min(12,Math.floor((10-distancia(e,b))/.36));
    if (!atrair && passos<=0) continue;
    if (!b.presa) soltar(s,b);
    delete b.pousada;
    delete b.ultimo;
    delete b.polo;
    delete b.orbita;
    delete b.trilha;
    b.manipulada = true;
    b.impulsoPendente = true;
    b.controle = atrair ? 'atrair' : 'repelir';
    b.controleAte = s.tick + ticksDe(800);
    const dx = b.x - e.x, dy = b.y - e.y;
    if (atrair) {
      if (Math.hypot(dx,dy) > 0.01) { b.rumoX = dx; b.rumoY = dy; }
      recolher(s,e,b);
    } else {
      // No mesmo ponto, a direção anterior sobrevive ao recolhimento. Um eixo nulo
      // é válido (tiro vertical) e não deve ser substituído por uma diagonal.
      if (Math.hypot(dx,dy) > 0.01) apontar(b, dx, dy, 0.36);
      else if (mira && distancia(mira,e)>0.01) apontar(b,mira.x-e.x,mira.y-e.y,0.36);
      else if (b.rumoX || b.rumoY) apontar(b,b.rumoX ?? 0,b.rumoY ?? 0,0.36);
      else if (e.rumoX || e.rumoY) apontar(b,e.rumoX,e.rumoY,0.36);
      else apontar(b,1,0,0.36);
      b.chegada = s.tick + passos;
    }
    // 21/12/2026: um gesto por comando, mesmo se o frasco pousar entre dois
    // quadros. Não inicia ação nem interfere na mira ou na passada do personagem.
    if (!orientou) {
      const angulo = atrair ? Math.atan2(b.rumoY ?? e.rumoY,b.rumoX ?? e.rumoX) : Math.atan2(b.vy,b.vx);
      retorta(e).gesto = { tipo:b.controle, inicio:s.tick, fim:s.tick+ticksDe(420), angulo };
      orientou = true;
    }
    if (b.presa) {
      b.arrastar = b.controle;
      b.vx = b.vy = 0;
      b.chegada = s.tick;
    }
  }
}
export function interagirComBomba(s: EstadoJogo, ctx: ContextoSimulacao, p: { x: number; y: number; dirX: number; dirY: number; donoId: string; habilidadeId: string }) {
  if (!s.bombas) return;
  const e = buscarEntidade(s, p.donoId);
  if (!e) return;
  for (const b of s.bombas) {
    if (b.donoId !== e.id || b.transportada || distancia(b, p) > 0.48 || b.desdeTick >= s.tick - 1 || b.detonar) continue;
    if (ehBasico(e, p.habilidadeId)) {
      if (!livre(b) || b.acionarEm !== undefined || (b.controleAte ?? 0) > s.tick) continue;
      apontar(b, p.dirX, p.dirY, 0.32 * (1 + somaDeSintonia(ctx, e, 'circuloPeso', 'pct', s.tick) / 100));
      delete b.pousada;
      b.chegada = Math.min(b.desdeTick+ticksDe(b.fragmento?370:680),s.tick + 18); b.manipulada = true;
    } else if (comPavio(b) && habilidadeDoAtor(ctx, e, p.habilidadeId, s.tick)?.tipoAtaque === 'magico') detonarNoComando(s,b);
  }
}

function dividir(s: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, b: Bomba) {
  const vagas = LIMITE.cacos - (s.bombas?.filter(c => c.fragmento && c.donoId === b.donoId).length ?? 0);
  const n = Math.min(vagas, 8);
  const leque = b.combo === 'estilhaco_de_retorno' || b.combo !== 'carcere_de_vidro' && caminhoFormula(dono, idFormula('cristal'), 3) === 'a';
  const convergir = caminhoFormula(dono, idFormula('cristal'), 5);
  const livreAoAbrir = caminhoFormula(dono, idFormula('cristal'), 2);
  const herdar = b.b && caminhoFormula(dono, idFormula('cristal'), 4);
  const distribuir = caminhoFormula(dono, idFormula('enxofre'), 5) !== 'b';
  const presas = contem(b, 'enxofre') ? proximos(s, ctx, dono, b, 8) : [];
  const rumo = b.vx || b.vy ? Math.atan2(b.vy,b.vx) : Math.atan2(b.rumoY ?? 0,b.rumoX ?? 0);
  for (let i = 0; i < n; i++) {
    const ang = leque ? rumo + (i / Math.max(1, n - 1) - 0.5) * 1.9 : rumo + i * Math.PI * 2 / n;
    const c: Bomba = { id: novoId(s), origem: b.id, donoId: b.donoId, a: b.a, ...(b.instabilidade && { instabilidade: b.instabilidade }), ...(b.b && { b: b.b }),
      x: b.x, y: b.y, vx: Math.cos(ang) * 0.155, vy: Math.sin(ang) * 0.155, quicou: 0,
      alvoX: b.alvoX, alvoY: b.alvoY, chave: b.chave, fonte: { ...b.fonte }, fragmento: true, desdeTick: s.tick, chegada: s.tick + 22, ateTick: s.tick + ticksDe(8000) };
    c.rumoX = c.vx; c.rumoY = c.vy;
    if (b.aliadoXp) c.aliadoXp = b.aliadoXp;
    if (livreAoAbrir) {
      // O lado que bateu na superfície não consome os cacos no instante da abertura.
      const fecha = (dx: number, dy: number) => {
        const x = Math.round(b.x + dx), y = Math.round(b.y + dy);
        return !atravessavelPorTiro(ctx.fase,x,y) || !!muralhaEm(s,x,y);
      };
      if (fecha(Math.cos(ang),0)) c.vx *= -1;
      if (fecha(0,Math.sin(ang))) c.vy *= -1;
    }
    // Antes do IV a mistura define a trajetória. No IV os filhos conservam também a matéria no impacto.
    if (herdar) c.herdou = true;
    if (contem(c, 'fulminato')) c.ateTick = c.chegada + i * 4;
    const alvo = presas[distribuir && presas.length ? i % presas.length : 0];
    if (alvo) c.alvo = alvo.id;
    if (convergir === 'a') c.combo = 'convergencia';
    if (convergir === 'b' && i >= n - 2) {
      c.combo = 'guarda';
      const lado = i === n - 1 ? 0.55 : -0.55;
      c.alvoX = dono.x - Math.cos(rumo) + lado * Math.sin(rumo);
      c.alvoY = dono.y - Math.sin(rumo) - lado * Math.cos(rumo);
      apontar(c, c.alvoX - b.x, c.alvoY - b.y, 0.36);
      c.chegada = s.tick + Math.ceil(Math.hypot(c.alvoX - b.x,c.alvoY - b.y)/0.36);
    }
    (s.bombas ??= []).push(c);
  }
  return n > 0;
}
function impulso(s: EstadoJogo, ctx: ContextoSimulacao, b: Bomba) {
  for (const o of s.bombas ?? []) {
    if (o.donoId !== b.donoId || o === b || o.transportada || o.detonar || o.origem === b.id || distancia(o, b) > 2.4 || !tiroLivre(s,ctx,ponto(b),ponto(o))) continue;
    if (comPavio(o) && (o.fixada || o.presa) && (b.geracao ?? 0) < LIMITE.cadeia && (b.secundarias ?? 0) < LIMITE.secundarias) {
      b.fila ??= b.id;
      b.secundarias = (b.secundarias ?? 0) + 1;
      o.detonar = true; o.geracao = (b.geracao ?? 0) + 1; o.fila = b.fila;
    } else if (livre(o) && (o.controleAte ?? 0) <= s.tick) {
      apontar(o, o.x - b.x, o.y - b.y, 0.34);
      delete o.pousada;
      o.chegada = s.tick + 19; o.manipulada = true;
    }
  }
}
function detonar(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, b: Bomba, out: EventoSimulacao[]) {
  // X e a fila de reações podem resolver antes do passo de movimento da carga.
  const alvo = b.presa && buscarEntidade(s,b.presa);
  if (alvo && vivo(alvo)) { b.x = alvo.x; b.y = alvo.y; }
  if (b.pousada && !b.vx && !b.vy) { b.vx = b.rumoX ?? 0; b.vy = b.rumoY ?? 0; }
  decantar(s,ctx,e,b,out,dividir);
  reagir(s,ctx,e,b,out);
  colisaoDaVia(s, ctx, e, b, out);
  resolverOficio(s, ctx, b, out);
  const r = raioDeRuptura(b);
  const potencia = fatorInstabilidade(b);
  if (!b.fragmento) amparar(s, ctx, e, b, r, out);
  if (!b.fragmento && contem(b, 'cristal') && dividir(s, ctx, e, b)) {
    // Os oito cacos começam a colidir depois de saírem do centro. A fratura em si
    // atinge quem recebeu o frasco, sem aplicar oito vezes o segundo reagente.
    explosao(s,ctx,e,b,{a:'cristal'},r,potencia * (b.b ? .81 : .68),out,b);
    return;
  }
  acenderTrilha(s,b);
  if (contem(b, 'fulminato')) { impulso(s, ctx, b); onda(s, ctx, e, b, r, out); }
  if (!b.fragmento || b.herdou || contem(b, 'eter') || contem(b, 'oleo')) atingirCampo(s, ctx, e, b, out);
  const v = velocidadeDeImpacto(b);
  const mult = (b.fragmento ? 0.31 : b.b ? 1.56 : 1) * (1 + b.quicou * 0.14 + Math.max(0, v - 0.18));
  explosao(s, ctx, e, b, b, r, mult * potencia, out, b);
  if (b.fragmento && b.origem!==undefined && b.impactosIrmaos) {
    for (const outra of s.bombas??[]) if(outra.fragmento && outra.origem===b.origem) {
      outra.impactosIrmaos=b.impactosIrmaos.slice();
    }
  }
  // Só as cargas que aguardam a vez conservam o histórico da cadeia, inclusive entre passos.
  if (b.fila !== undefined) for (const outra of s.bombas ?? []) if (outra.fila === b.fila) {
    outra.secundarias = b.secundarias ?? 0;
    if (b.alvos) outra.alvos = b.alvos.slice();
  }
}

function rebater(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, b: Bomba, vitima: Entidade | undefined, out: EventoSimulacao[], pedra: boolean) {
  // A parede ou criatura redireciona o Mercúrio. Reaplicar a atração no
  // próximo passo gastaria todos os ricochetes no mesmo obstáculo.
  delete b.controle;
  const teto = b.fragmento ? 2 : LIMITE.quicar;
  const volta = caminhoFormula(e, idFormula('mercurio'), 5);
  if (b.quicou >= teto) {
    if (volta === 'b' && vitima && s.tick < b.chegada) {
      b.ultimo = vitima.id;
      ferir(s, ctx, e, vitima, 'mercurio', 0.35, out, b, 1);
    } else if (b.fragmento) b.detonar = true;
    else pousar(s,b);
    return;
  }
  colisaoDaVia(s, ctx, e, b, out);
  // Acertar uma criatura não pode depender de ela também estar na explosão do fim do voo.
  if (vitima && !b.fragmento) ferir(s,ctx,e,vitima,'mercurio',b.quicou===0 ? .62 : .26,out,b,1);
  if (contem(b, 'fulminato')) explosao(s, ctx, e, b, b, 1.9 * Math.sqrt(fatorInstabilidade(b)), 0.55 * fatorInstabilidade(b), out, b);
  if (vitima && contem(b, 'oleo')) deslocar(s,ctx,vitima,{x:vitima.x-Math.sign(b.vx),y:vitima.y-Math.sign(b.vy)},2);
  if (contem(b, 'enxofre')) delete b.alvo;
  const v = Math.min(0.43, Math.max(0.2, velocidadeDeImpacto(b)) * 1.15);
  const tabela = caminhoFormula(e, idFormula('mercurio'), 3) === 'a';
  const preservar = b.quicou === 0 && b.manipulada && caminhoFormula(e, idFormula('mercurio'), 2);
  const proxima = b.quicou === teto - 1 && volta ? (volta === 'a' ? e : null)
    : !tabela && !preservar ? presa(s, ctx, e, b, vitima?.id) : null;
  if (proxima) apontar(b, proxima.x - b.x, proxima.y - b.y, v);
  else if (volta !== 'b' || b.quicou < teto - 1) {
    const x = Math.round(b.x + b.vx), y = Math.round(b.y);
    const paredeX = !atravessavelPorTiro(ctx.fase, x, y) || !!muralhaEm(s, x, y);
    if (preservar && vitima) apontar(b, b.vx, b.vy, v);
    else apontar(b, paredeX || vitima || pedra ? -b.vx : b.vx, paredeX && !vitima ? b.vy : -b.vy, v);
  }
  if (vitima) b.ultimo = vitima.id;
  b.quicou++; b.chegada = s.tick + 25;
}

function andar(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, b: Bomba, out: EventoSimulacao[]) {
  // A carga no aliado não aplica aderência, impulso nem troca de hospedeiro da Resina.
  if (b.transportada && b.presa) {
    const aliado = buscarEntidade(s, b.presa);
    const carregando = aliado && podeTransportar(s, ctx, e, aliado);
    if (carregando) { b.x = aliado.x; b.y = aliado.y; }
    if (!carregando || s.tick >= b.ateTick) { soltar(s,b); pousar(s,b); }
    return;
  }
  if (b.detonar || b.captura !== undefined) return;
  if (!comPavio(b) && b.fixada && !b.presa && s.tick >= b.ateTick) {
    soltar(s,b);
    pousar(s,b);
    return;
  }
  // Uma carga já entregue cai de vez no fim do prazo, mesmo com o portador parado sobre ela.
  if ((b.fixada || b.pousada) && !b.aliadoXp && !b.presa && !comPavio(b) && !b.vx && !b.vy &&
      b.acionarEm === undefined && s.tick < b.ateTick) {
    const aliado = portadorEm(s, ctx, e, b, b);
    if (aliado) { transportar(s, ctx, e, b, aliado); return; }
  }
  if (b.fragmento && b.fixada && contem(b,'resina')) {
    const alvo = proximos(s,ctx,e,b,0.8)[0];
    if (alvo) { delete b.fixada; b.presa = alvo.id; }
  }
  if (b.fixada || b.presa) aderir(s, ctx, e, b);
  if (b.presa) {
    const alvo = buscarEntidade(s, b.presa);
    if (alvo && vivo(alvo) && podeFerir(e,alvo,ctx.modo)) {
      quicarHospedeiro(s,ctx,b,alvo,out);
      b.x = alvo.x; b.y = alvo.y;
    }
    else {
      const restante = b.aderidos?.map(a=>buscarEntidade(s,a.id)).find(o=>o && vivo(o) && podeFerir(e,o,ctx.modo));
      const outra = restante || (!b.movida && contem(b, 'resina') && caminhoFormula(e, idFormula('resina'), 5) === 'a' && presa(s, ctx, e, b));
      if (outra) {
        b.presa = outra.id;
        if (!restante) { delete b.aderidos; b.movida = true; }
        else b.aderidos = b.aderidos?.filter(a=>a.id!==outra.id) ?? [];
        const gota = s.residuos?.find(r => r.frascoId === b.id);
        if (gota) gota.presa = outra.id;
      }
      else if (b.fragmento) b.detonar = true;
      else { soltar(s,b); pousar(s,b); }
    }
    return;
  }
  if (b.fixada || b.desdeTick === s.tick) return;
  const idade = s.tick - b.desdeTick;
  if (b.pousada) {
    if (!b.vx && !b.vy) return;
    delete b.pousada;
  }
  if (b.controle === 'atrair') {
    if (distancia(b,e)<0.01 || s.tick >= (b.controleAte ?? 0)) {
      if (distancia(b,e)<0.01) { b.x = e.x; b.y = e.y; }
      b.vx = b.vy = 0;
      delete b.controle;
      return;
    }
    recolher(s,e,b);
  } else if (b.controle && s.tick >= (b.controleAte ?? 0)) delete b.controle;
  if (!b.controle && conduzir(s,ctx,e,b,out)) return;
  emVoo(s,ctx,e,b,idade,out);
  if (s.tick < b.chegada && b.combo !== 'guarda' && contem(b, 'enxofre') && !b.manipulada && b.trilha === undefined && idade % 3 === 1) {
    const alvo = idade<=ticksDe(b.fragmento?210:540) ? seguirCalor(s, ctx, e, b) : undefined;
    if (alvo) {
      const vel = Math.min(0.2,distancia(b,alvo)/Math.max(1,ticksDe(350)-idade+1));
      apontar(b, alvo.x - b.x, alvo.y - b.y, vel);
      b.chegada = s.tick + 18;
    }
  }
  if (b.combo === 'convergencia' && idade === 14 && !b.manipulada) apontar(b, b.alvoX - b.x, b.alvoY - b.y, 0.24);
  if (b.combo === 'guarda') {
    if (s.tick >= b.chegada && !b.manipulada) { b.vx = 0; b.vy = 0; }
    const i = s.projeteis.findIndex(p => distancia(p,b) < 0.8 && !p.habilidadeId.startsWith('ult_') &&
      !ctx.conteudo.definicoes.get(p.habilidadeId)?.base.tags.includes('ultimate') && tiroLivre(s,ctx,ponto(b),ponto(p)) &&
      podeFerir(buscarEntidade(s,p.donoId) ?? {id:p.donoId,equipe:p.equipeDono}, e, ctx.modo));
    const tiro = s.projeteis[i];
    if (tiro) {
      s.projeteis.splice(i,1);
      out.push({t:'projetilFim',tick:s.tick,projetilId:tiro.id,interceptadoPor:e.id,defesa:'guarda',motivo:'acertou'});
      b.detonar = true;
      return;
    }
    if (!b.vx && !b.vy) return;
  }
  if (!b.vx && !b.vy && (b.manipulada || b.fragmento) && !atravessouReagente(s,ctx,b)) return;
  const x = b.x + b.vx, y = b.y + b.vy;
  const parede = !atravessavelPorTiro(ctx.fase, Math.round(x), Math.round(y)) || !!muralhaEm(s, Math.round(x), Math.round(y));
  if (!parede) { b.x = x; b.y = y; }
  const chegada = s.tick >= b.chegada;
  const pertoDaMira = Math.hypot(b.x-b.alvoX,b.y-b.alvoY) < 0.9;
  const abrindo = !chegada && !b.manipulada && !b.fragmento && idade < ticksDe(350) && pertoDaMira;
  if (abrindo && !parede) return;
  const viva = contem(b, 'enxofre') || contem(b, 'mercurio') || contem(b, 'resina');
  // Ao soltar uma carga, o primeiro passo ainda está dentro da vítima.
  // O comando vence a aderência até o fim do deslocamento, nunca uma parede.
  const emControle = b.controle && (!chegada || b.controle === 'atrair');
  const atingido = !emControle && (viva || b.fragmento || chegada || b.manipulada) && (!b.fragmento || idade > 5 && b.combo !== 'guarda') ? proximos(s, ctx, e, b, 0.65)[0] : undefined;
  if (!atingido) delete b.ultimo;
  if (atingido && atingido.id === b.ultimo && !parede) return;
  if (contem(b, 'oleo') && !b.sequencia && idade % (b.b ? 5 : 9) === 0) {
    const r = deixarResiduo(s, e, b, 'oleo');
    r.trilhaDe=b.origem??b.id;
    r.rumoX = b.vx; r.rumoY = b.vy;
    marcarTrilha(s,b,r);
  }
  if (emControle && !parede) return;
  const pedra = !parede && !atingido && toparComPedra(s, e, b);
  if (!atingido && !parede && !chegada && !pedra && !atravessouReagente(s,ctx,b)) return;
  if (!chegada && !b.fragmento && !b.controle && idade < ticksDe(200)) {
    // Um alvo colado ao lançador intercepta a trajetória, mas não apaga o
    // frasco no mesmo quadro em que ele saiu da mão.
    if (!parede) { b.x -= b.vx; b.y -= b.vy; }
    return;
  }
  if (b.sequencia || (!b.fragmento && contem(b,'cristal'))) { pousar(s,b); return; }
  if (reagir(s,ctx,e,b,out)) return;
  if (contem(b, 'resina') && !contem(b, 'eter') && !contem(b,'oleo') && (!contem(b,'mercurio') || atingido)
      && b.combo !== 'massa_compacta' && b.combo !== 'chuva_de_piche') {
    if (atingido && contem(b,'fulminato')) propriedade(s,ctx,e,atingido,b,b,out);
    if (atingido) {
      b.presa = atingido.id;
      if (b.fragmento) b.ateTick = Math.min(b.ateTick, s.tick + ticksDe(2600));
    }
    else b.fixada = true;
    b.vx = 0; b.vy = 0;
    if (!b.fragmento) {
      const r = deixarResiduo(s, e, b, 'resina');
      r.frascoId = b.id;
      if (atingido) { r.presa = atingido.id; b.x = atingido.x; b.y = atingido.y; }
    }
    colisaoDaVia(s,ctx,e,b,out);
    resolverOficio(s, ctx, b, out);
    return;
  }
  if (parede && tabelaDeCerco(s, ctx, e, b, ponto({ x, y }))) return;
  if (contem(b, 'mercurio') && (parede || atingido || pedra)) {
    rebater(s, ctx, e, b, atingido, out, pedra);
    if (!b.fragmento && !b.b) registrarRumo(s,ctx,e,b,deixarResiduo(s,e,b,'mercurio'));
    return;
  }
  if (contem(b, 'mercurio') && !b.manipulada && b.quicou < 1) { b.chegada = s.tick + 20; b.quicou++; return; }
  if (b.fragmento) {
    if (!parede && !atingido && !contem(b,'eter')) { b.vx = 0; b.vy = 0; }
    else b.detonar = true;
    return;
  }
  if (par(b, 'resina', 'eter') && atingido) { b.x = atingido.x; b.y = atingido.y; }
  pousar(s,b);
}

export function processarBombas(s: EstadoJogo, ctx: ContextoSimulacao, out: EventoSimulacao[]) {
  if (!s.bombas?.length) return;
  const ativas = s.bombas;
  const movidos = new Set<string>();
  const pendentes = new Map<string, Bomba[]>();
  for (const b of [...ativas]) {
    const e = buscarEntidade(s, b.donoId);
    if (!e || !vivo(e)) { ativas.splice(ativas.indexOf(b), 1); continue; }
    if ((comPavio(b) && b.ateTick <= s.tick) || (b.acionarEm !== undefined && b.acionarEm <= s.tick)) b.detonar = true;
    const { x, y } = b;
    andar(s, ctx, e, b, out);
    if (b.presa) acompanharGrupo(s,ctx,e,b,out,movidos);
    if (b.impulsoPendente && (b.x !== x || b.y !== y || !b.controle || b.presa)) {
      if (b.x !== x || b.y !== y) b.instabilidade = Math.min(3, (b.instabilidade ?? 0) + 1);
      delete b.impulsoPendente;
    }
    if (!b.detonar) continue;
    let fila = pendentes.get(e.id);
    if (!fila) { fila = []; pendentes.set(e.id, fila); }
    if (b.fila === undefined) {
      const secundaria = fila.findIndex(c => c.fila !== undefined);
      if (secundaria >= 0) { fila.splice(secundaria, 0, b); continue; }
    }
    fila.push(b);
  }
  let total = 0;
  const donos = [...pendentes.keys()].sort();
  for (let i = 0; i < LIMITE.detonar; i++) for (let j = 0; j < donos.length; j++) {
    const id = donos[(s.tick + j) % donos.length];
    if (id === undefined) continue;
    const b = pendentes.get(id)?.[i];
    if (!b) continue;
    if (total++ >= LIMITE.porPasso) return;
    const e = buscarEntidade(s, id);
    ativas.splice(ativas.indexOf(b), 1);
    if (e && vivo(e)) detonar(s, ctx, e, b, out);
  }
  if (!ativas.length) delete s.bombas;
}
