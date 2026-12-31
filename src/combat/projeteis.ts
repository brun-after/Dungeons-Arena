import { autoriaInvocacao } from '../entities/dados-invocacao';
import { aplicarEfeito } from './efeitos';
import { construirEfeito } from './registro-efeitos';
import { ladoDoDono, podeFerir } from '../modos/relacao';
import { avancar } from '../progression/desafios-oficios';
import { armaDoTiro, bloquearTiro, defesaAtiva, guardarDisco, rebater, tiroEmCampo } from './tiros-forja';
import { interceptarMarcial } from './guerreiro/campos';
import { atravessarCampos, camposDeTiro, freioDoTiro } from './artifice/defesa';
import { impactoDaPonta } from './flechas';
import { habDoArremesso, plantarSolo } from './arremesso';
import { estourarNoFim } from './estouro';
import { dobrarNoEspelho, espelhosNoAr, seguirOEmpurrado } from './linha-do-espelho';
import { alvoNaLinha, aoAcertarTiro, aoFimDoTiro, habDoTiro, noVooDoTiro, seguePelaLinha, troncoNoCaminho } from './tiros-de-precisao';
import { moldarTerra } from './relevo-temporario';
import { interagirComBomba } from './alquimista/bombas';
import { conduzirPavio, guiarPeloEnxofre, prepararTiroAlquimico } from './alquimista/oficio-comum';
import { muralhaPara } from './artifice/parede';
import { marcarTrajeto } from '../entities/criaturas/trilhas';
// Projéteis (§2.7, etapa 4): ação pendente da simulação. Seguem em linha reta a partir do
// lançamento; colidem durante a viagem com o primeiro hostil (pela relação do lançador),
// param em parede e expiram ao passar do ponto mirado. Continuam se o lançador morrer.
// Marco 14 (14/10/2026): resolvem a habilidade pela chave; `perfura` (modificador atravessar) e saltos no
// primeiro acerto (encadear, raio sobre eletrizado).
// Marco 27 (29/10/2026, D-126): as variações do básico das armas de classe (vários projéteis, bumerangue, ricochetes,
// tabela, teleguiada, órbita, estilhaço, cravar, rastro) entram pelos ganchos de projeteis-variacoes.ts.

import { tiroPassaEntre } from '../world/relevo';
import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, novoId, type EstadoJogo, type Projetil } from '../core/estado';
import { barreiraBarraTiro } from '../mundo/selos';
import { ticksDe } from '../core/tempo';
import { resolverHabilidade } from './compilar-habilidade';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { vivo, type Entidade } from '../entities/entidade';
import { podeAtingir } from '../modos/relacao';
import { atravessavelPorTiro } from '../world/fase';
import type { FonteDeDano } from './dano';
import { projeteisAtravessam, REGISTRO_EFEITOS } from './efeitos';
import { celulaOcupada } from './geometria';
import { aplicarImpacto } from './golpe';
import type { Habilidade } from './habilidades';
import { quantidadeDeSaltos, saltar } from './saltos';
import { aoAcertarTiroCheio, aoFimDoTiroCheio, noCaminhoDoTiroCheio } from './sintonia-arqueiro';
import { elementoDoCenario, quebrar, quebraQuem, quebravelEm, restaurarEm } from './quebraveis';
import { aindaNoAr, aoAcertarVariacao, aoChegarNaMao, FOLGA, fonteDoProjetil, guiar, iniciarVolta, naParede, orbitar, prepararVariacao } from './projeteis-variacoes';
import { aoPararOTiroCarregado, cacadaEmCadeia } from './marcos-arqueiro';
import { alvoDoPortador } from './entrega/portador';
import { alvoPerto, andarNaRota, antesDoAcerto, chegar, depoisDoAcerto, noArDaEntrega, passaPorCima, permanecer, toqueDaEntrega, trilhar } from './entrega/no-alvo';

/** Sub-passo máximo da integração, em células: nenhum alvo é atravessado sem teste. */
const SUBPASSO = 0.25;

/** Lança o projétil (ou os vários, na variação `multiplos`) e devolve os criados. */
export function lancarProjetil(
  estado: EstadoJogo,
  ator: Entidade,
  hab: Habilidade,
  acaoId: number,
  fonte: FonteDeDano,
  mira: Celula,
  saida: EventoSimulacao[],
  // Marco 22 (D-089): as habilidades do Aventureiro partem do falcão.
  origem: Celula = celulaOcupada(ator),
  // Marco 22 (D-089): o tiro carregado do Arqueiro atravessa todos e vai até o alcance máximo (em células).
  carregado: { alcance: number } | null = null,
  // Marco 27 (D-126): o Tomo orbital solta os dardos acumulados de uma vez, em leque.
  multiplos = hab.variacao?.multiplos,
): Projetil[] {
  const dx = mira.x - origem.x;
  const dy = mira.y - origem.y;
  const distancia = Math.hypot(dx, dy);
  const dirX = distancia > 0 ? dx / distancia : 0;
  const dirY = distancia > 0 ? dy / distancia : 0;
  const quantidade = multiplos?.quantidade ?? 1;
  const criados: Projetil[] = [];
  const elemento = hab.runa ?? hab.elemento;
  for (let i = 0; i < quantidade; i++) {
    // O leque abre simétrico; a salva e a imagem saem em sequência, cada uma `recuo` células depois da anterior.
    const graus = quantidade > 1 && multiplos ? -multiplos.aberturaGraus / 2 + (multiplos.aberturaGraus * i) / (quantidade - 1) : 0;
    const recuo = (multiplos?.recuo ?? 0) * i;
    const esperaAte = recuo > 0 && hab.velocidadeProjetil > 0 ? estado.tick + ticksDe((recuo / hab.velocidadeProjetil) * 1000) : 0;
    const p: Projetil = {
      ...(hab.saltosExtrasCombo ? { saltosExtrasCombo: hab.saltosExtrasCombo } : {}),
      id: novoId(estado),
      acaoId,
      ...(elemento && elemento !== 'fisico' && { elementoCenario: elemento }),
      donoId: ator.id,
      equipeDono: ator.equipe,
      habilidadeId: hab.id,
    ...(hab.efeitosDoCombo && { efeitosDoCombo: hab.efeitosDoCombo }),
      chave: hab.chave,
      x: origem.x,
      y: origem.y,
      dirX,
      dirY,
      restante: Math.max(distancia, carregado?.alcance ?? 0) + FOLGA,
      velocidade: hab.velocidadeProjetil,
      ...(fonte.varianteEstilo && { varianteEstilo: fonte.varianteEstilo }), ...(fonte.poderesEstilo && { poderesEstilo: fonte.poderesEstilo }),
      ...(fonte.marcial && { marcial: fonte.marcial }),
      bonusAtributo: fonte.bonusAtributo,
      carisma: fonte.carisma,
      multRolagem: fonte.multRolagem,
      potencia: fonte.potencia,
      multDano: i > 0 && multiplos ? (fonte.multDano * multiplos.pctExtras) / 100 : fonte.multDano,
      multCura: fonte.multCura,
      atravessa: !!carregado || hab.perfura || projeteisAtravessam(ator, estado.tick),
      ...autoriaInvocacao(ator),
      ...(fonte.perfuraPlaca !== undefined && { perfuraPlaca: fonte.perfuraPlaca }),
      ...(fonte.d20Minimo ? { d20Minimo: fonte.d20Minimo } : {}),
      // Marco 39 (D-156): a forma gradual do atravessar passa por tantos alvos.
      ...(hab.perfuraAlvos ? { perfuraExtra: hab.perfuraAlvos } : {}),
      atingidos: [],
    };
    prepararVariacao(p, hab, mira, graus, esperaAte);
    if (ator.retorta) prepararTiroAlquimico(estado, ator, p, mira);
    estado.projeteis.push(p);
    criados.push(p);
    saida.push({ t: 'projetilLancado', tick: estado.tick, projetilId: p.id, acaoId, donoId: ator.id, habilidadeId: hab.id, chave: hab.chave });
  }
  return criados;
}

function alvoNaCelula(estado: EstadoJogo, ctx: ContextoSimulacao, p: Projetil, cx: number, cy: number): Entidade | null {
  const dono = ladoDoDono(estado, p);
  let escolhido: Entidade | null = null;
  for (const e of estado.entidades) {
    const c = celulaOcupada(e);
    if (c.x !== cx || c.y !== cy) continue;
    if (e.id === p.donoId || !vivo(e) || !podeAtingir(dono, e, ctx.modo) || p.atingidos.includes(e.id) || troncoNoCaminho(ctx, p, dono, e)) continue;
    if (!escolhido || e.id < escolhido.id) escolhido = e;
  }
  return escolhido;
}

/**
 * O quebrável na célula do projétil, fora da célula de quem atirou (quem atira de cima de um barril). Devolve se ele segura o
 * tiro. D-253 (26/12/2026): a flecha com ponta de skill (o tiro da mira ou o básico modificado) quebra e colhe o que há no
 * caminho e segue; só o escudo de um acampamento a segura.
 */
function quebrouNoCaminho(estado: EstadoJogo, ctx: ContextoSimulacao, p: Projetil, cx: number, cy: number, saida: EventoSimulacao[]): boolean {
  const dono = buscarEntidade(estado, p.donoId);
  if (dono && p.elementoCenario === 'sagrado' && restaurarEm(estado, cx, cy)) return !p.pontaArqueiro;
  const o = quebravelEm(estado, cx, cy, ctx, dono);
  if (!o) return false;
  if (!dono || !quebraQuem(estado, dono)) return false;
  const daqui = celulaOcupada(dono);
  if (daqui.x === cx && daqui.y === cy) return false;
  quebrar(estado, ctx, o, dono.id, saida, p.elementoCenario);
  return !p.pontaArqueiro || o.tipo === 'fogueira';
}

/** Corrige até 150 graus/s na primeira metade, sem ganhar alcance nem trocar de presa. */
function conduzirAgulha(estado: EstadoJogo, p: Projetil, dtMs: number): void {
  if (!p.perseguirId || !p.rota || (p.t ?? 0) >= 0.5) return;
  const alvo = buscarEntidade(estado, p.perseguirId);
  if (!alvo || !vivo(alvo) || alvo.invisivelAteTick > estado.tick) return;
  const dx = alvo.px - p.x, dy = alvo.py - p.y;
  const angulo = Math.atan2(p.dirX * dy - p.dirY * dx, p.dirX * dx + p.dirY * dy);
  const ms = Math.min(dtMs, (p.restante - p.rota.comp / 2) * 1000 / p.velocidade);
  const max = Math.max(0, ms * Math.PI / 1200);
  const a = Math.atan2(p.dirY, p.dirX) + Math.max(-max, Math.min(max, angulo));
  p.dirX = Math.cos(a);
  p.dirY = Math.sin(a);
}

/** Marco 63 (23/12/2026, D-239): o tiro inimigo que para na parede plantada fere o construto. */
function ferirParede(estado: EstadoJogo, ctx: ContextoSimulacao, p: Projetil, hab: Habilidade, corpoId: string, saida: EventoSimulacao[]): void {
  const corpo = buscarEntidade(estado, corpoId);
  if (!corpo || !vivo(corpo) || p.atingidos.includes(corpo.id)) return;
  p.atingidos.push(corpo.id);
  const fonte: FonteDeDano = { ...(p.origemInvocacao && { origemInvocacao: p.origemInvocacao }), id: p.donoId, equipe: p.equipeDono, bonusAtributo: p.bonusAtributo, carisma: p.carisma, multRolagem: p.multRolagem, potencia: p.potencia, multDano: p.multDano, multCura: p.multCura };
  aplicarImpacto(estado, ctx, corpo, { acaoId: p.acaoId, fonte, hab, projetil: p, indice: p.atingidos.length - 1 }, saida);
}

/** 25/12/2026 (D-247): o tiro cheio da Mira vira para onde o alvo está agora, até alcançá-lo. */
function corrigirRumo(p: Projetil, alvo: Entidade): void {
  if (!vivo(alvo) || p.atingidos.includes(alvo.id)) return;
  const dx = alvo.px - p.x, dy = alvo.py - p.y;
  const d = Math.hypot(dx, dy);
  if (d <= 0.3) return;
  p.dirX = dx / d;
  p.dirY = dy / d;
  p.restante = Math.max(p.restante, d);
}

export function moverProjeteis(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[], dtMs: number): void {
  const restantes: Projetil[] = [];
  const comArmas = estado.projeteis.length && estado.entidades.some(e => e.bolsa?.equipamento.arma_principal?.itemId.includes('obra_'));
  const defesas = estado.projeteis.length && estado.entidades.some(defesaAtiva) ? estado.entidades.filter(defesaAtiva) : null;
  const campos = camposDeTiro(estado, ctx); // Marco 63 (D-239): o ruído, os domos e as lentes do Artífice.
  const espelhos = espelhosNoAr(estado); // D-251: a Linha do Espelho do Arqueiro.
  // Os criados no meio do passo (ricochetes, o irmão do divisor, os estilhaços) entram no fim e andam no mesmo tick.
  const barreiras = estado.projeteis.length && estado.entidades.filter(e => e.guerreiro?.campos?.some(c =>
    c.tipo === 'parede' || ((c.tipo === 'giro' || c.tipo === 'corte') && c.golpe?.postura === 1)));
  for (const p of estado.projeteis) {
    let distancia = (p.velocidade * dtMs * (campos ? freioDoTiro(estado, ctx, campos, p) : 1)) / 1000;
    let interceptacao: { interceptadoPor: string; defesa?: string } | undefined;
    let fim: 'acertou' | 'parede' | 'expirou' | null = null;
    const portador = comArmas ? buscarEntidade(estado,p.donoId) : undefined;
    const obra = portador && armaDoTiro(ctx,portador,p);
    if (obra === 'F31' && portador?.guardia?.satelite && !p.ativouObra) {
      p.ativouObra = true;
      const sat = portador.guardia.satelite;
      if (sat.ate>estado.tick) {
        portador.guardia.satelite = {...sat,par:!sat.par};
        if (sat.par) { p.desafioTiro='F31'; p.x = sat.x; p.y = sat.y; p.restante = Math.min(4,p.restante); }
      }
    }
    const original = resolverHabilidade(ctx, p.chave);
    const resolvida = original && p.efeitosDoCombo ? { ...original, efeitos: p.efeitosDoCombo } : original;
    const base = resolvida && p.magico ? { ...resolvida, tipoAtaque: 'magico' as const } : resolvida;
    const comSaltos = base && p.saltosExtrasCombo ? { ...base, saltos: { quantidade: (base.saltos?.quantidade ?? 0) + p.saltosExtrasCombo, raio: base.saltos?.raio ?? 3, pct: base.saltos?.pct ?? 60 } } : base;
    // 29/11/2026: o tiro de uma emissão da fusão anda e impacta pela forma dela, não pela principal da skill.
    // D-251: o toque do pavio e o giro da arma arremessada.
    const hab = habDoArremesso(habDoTiro(comSaltos && p.entrega ? { ...comSaltos, entrega: p.entrega } : comSaltos, p), p);
    // Marco 27 (D-126): a variação vale só para quem nasceu com ela (o estilhaço é um projétil simples).
    const elemento = hab && elementoDoCenario(ctx, hab);
    if (elemento && elemento !== 'fisico') p.elementoCenario ??= elemento;
    const variacao = p.var ? hab?.variacao : undefined;
    // Marco 27 (D-126): a flecha da salva que ainda espera na mão fica onde está.
    if ((p.var?.esperaAte ?? 0) > estado.tick) {
      restantes.push(p);
      continue;
    }
    // Marco 49 (21/11/2026, D-194): a salva e os grãos esperam a vez; o que gira ou pulsa no alvo fica nele.
    if ((p.saiEm ?? 0) > estado.tick || (p.perm && permanecer(estado, ctx, p, hab, saida) === 'segue')) {
      restantes.push(p);
      continue;
    }
    if (p.faroAlquimico) guiarPeloEnxofre(estado, ctx, p, dtMs);
    else if (p.perseguirId) conduzirAgulha(estado, p, dtMs);
    if (p.perm) fim = 'expirou';
    if (p.var?.fase === 'orbita' && orbitar(estado, ctx, p, hab, saida) === 'fim') fim = 'expirou';
    const guia = p.guiadoPara ? buscarEntidade(estado, p.guiadoPara) : undefined;
    if (espelhos && !fim && p.var?.fase !== 'orbita') dobrarNoEspelho(estado, ctx, espelhos, p, Math.min(distancia, p.restante), saida);
    let ultimoPasso = 0;
    // Marco 42 (15/11/2026, D-176): a parede do relevo que sobe além do muro baixo para o tiro.
    let antes = { x: Math.round(p.x), y: Math.round(p.y) };
    while (!fim && p.var?.fase !== 'orbita') {
      const cx = Math.round(p.x);
      const cy = Math.round(p.y);
      const subiuDemais = !tiroPassaEntre(ctx.fase, antes, { x: cx, y: cy });
      const anterior = antes;
      antes = { x: cx, y: cy };
      // O bumerangue volta à mão por cima de tudo; a tabela quica.
      // D-194: a parábola no alto, a queda e a coluna passam por cima das paredes.
      // 13/12/2026: a barreira do acampamento para o tiro de quem está fora dela (nem por cima ele entra).
      if (ctx.modo.acampamento && estado.objetos.some((o) => o.protecao) && barreiraBarraTiro(estado, buscarEntidade(estado, p.donoId), p.x, p.y)) {
        fim = 'parede';
        break;
      }
      if (campos && atravessarCampos(estado, ctx, campos, p, saida)) {
        fim = 'parede';
        break;
      }
      const muralha = muralhaPara(estado, ctx, cx, cy, buscarEntidade(estado, p.donoId));
      if (p.var?.fase !== 'volta' && !passaPorCima(p) && (!atravessavelPorTiro(ctx.fase, cx, cy) || muralha || subiuDemais)) {
        if (portador && obra==='F18' && !muralha && !subiuDemais && rebater({s:estado,ctx, out:saida},portador,p,anterior)) continue;
        // D-239: a parede do construto sente o tiro.
        if (muralha?.construto && hab) ferirParede(estado, ctx, p, hab, muralha.construto, saida);
        if (variacao && naParede(estado, ctx, p, variacao, ultimoPasso, saida)) {
          ultimoPasso = 0;
          continue;
        }
        if (!subiuDemais && !muralha) quebrouNoCaminho(estado, ctx, p, cx, cy, saida);
        fim = 'parede';
        break;
      }
      // Marco 24 (D-095): o tiro cheio do Arqueiro deixa fogo e cura aliados no caminho, conforme a sintonia.
      if (p.carregado) noCaminhoDoTiroCheio(estado, ctx, p, cx, cy, saida);
      const noAr = (!!variacao && aindaNoAr(p, variacao)) || noArDaEntrega(ctx, p, hab);
      if (portador && (obra==='F07' || obra==='F17')) tiroEmCampo(estado,ctx,portador,obra,p,cx,cy,saida);
      if (defesas && !noAr && hab && !hab.tags.includes('ultimate') && !p.traz && p.var?.fase!=='volta') {
        const bloqueou = bloquearTiro({s:estado,ctx,out:saida},defesas,p,cx,cy);
        if (bloqueou) { interceptacao={interceptadoPor:bloqueou}; fim='parede'; break; }
      }
      const barreiraMarcial = !noAr && barreiras && barreiras.length && interceptarMarcial(estado,ctx,saida,p,cx,cy,barreiras);
      if (barreiraMarcial) {
        interceptacao={interceptadoPor:barreiraMarcial.id};
        fim='parede';
        break;
      }

      // Marco 26 (D-113): o tiro do lado do jogador quebra o quebrável no caminho e para nele (o que atravessa segue).
      if (!noAr && quebrouNoCaminho(estado, ctx, p, cx, cy, saida) && !p.atravessa && !variacao?.retorna) {
        fim = 'acertou';
        break;
      }
      if (estado.bombas?.length && !p.chegada) interagirComBomba(estado, ctx, p);
      if (p.pavioLiquido && !noAr) conduzirPavio(estado, ctx, p, saida);
      if (!noAr) marcarTrajeto(estado, ctx, p, cx, cy);
      // Marco 27 (D-126): o tiro parabólico passa por cima de quem está no caminho.
      // D-194: a espiral e o corpo grande tocam quem está perto da linha.
      const toque = p.rota ? toqueDaEntrega(ctx, hab) : 0;
      // Marco 58 (D-212): o portador do contato só acerta o alvo dele.
      const alvo = noAr ? null : p.portaAlvoId ? alvoDoPortador(estado, p, toque) : p.pontaArqueiro?.tiro ? alvoNaLinha(estado, ctx, p) : toque > 0.5 ? alvoPerto(estado, ctx, p, toque) : alvoNaCelula(estado, ctx, p, cx, cy);
      // Marco 24 (D-094): quem intercepta (Vigia, Investida de escudo) gasta uma carga e o projétil para nele.
      const escudo = alvo?.efeitos.find((f) => f.ateTick > estado.tick && f.valor > 0 && REGISTRO_EFEITOS[f.tipo].intercepta);
      if (alvo && escudo) {
        if (alvo.invocacao) {
          const j=buscarEntidade(estado,alvo.invocacao.donoId);
          if (j?.guardia?.isca===alvo.id && j.guardia.distracao==='F53' && avancar(j,'F53')) {
            j.guardia.anteparo={f:6,cargas:1,pontos:[{x:j.x,y:j.y}],ate:estado.tick+ticksDe(1000),lenta:false};
          }
        }
        interceptacao = { interceptadoPor: alvo.id, ...(escudo.habilidadeId && { defesa: escudo.habilidadeId }) };
        escudo.valor -= 1;
        if (escudo.valor <= 0) alvo.efeitos = alvo.efeitos.filter((f) => f !== escudo);
        fim = 'parede';
        break;
      }
      const esquiva = p.esquivaRecuo;
      if (!noAr && esquiva && esquiva.x === cx && esquiva.y === cy && estado.tick <= esquiva.ate) {
        const arqueiro = buscarEntidade(estado, esquiva.alvo);
        if (arqueiro && alvo !== arqueiro && vivo(arqueiro) && (arqueiro.x !== cx || arqueiro.y !== cy)) {
          (arqueiro.perfuracao ??= {}).aposEsquiva = true;
        }
        delete p.esquivaRecuo;
      }
      if (alvo && hab) {
        const dono = buscarEntidade(estado, p.donoId);
        // O encontro das curvas precisa ajustar a força antes da cópia do impacto.
        if (p.rota) antesDoAcerto(ctx, estado, p, alvo);
        const fonte: FonteDeDano = {
          id: p.donoId,
          ...(p.origemInvocacao && { origemInvocacao: p.origemInvocacao }),
          equipe: dono?.equipe ?? p.equipeDono,
          ...(p.varianteEstilo && { varianteEstilo: p.varianteEstilo }), ...(p.poderesEstilo && { poderesEstilo: p.poderesEstilo }),
          bonusAtributo: p.bonusAtributo,
          carisma: p.carisma,
          multRolagem: p.multRolagem,
          potencia: p.potencia,
          multDano: p.multDano,
          multCura: p.multCura,
          ...(p.perfuraPlaca !== undefined && { perfuraPlaca: p.perfuraPlaca }),
          ...(p.d20Minimo ? { d20Minimo: p.d20Minimo } : {}),
        };
        const volta = p.var?.fase === 'volta';
        const saltos = p.atingidos.length === 0 && !volta ? quantidadeDeSaltos(hab, alvo, estado.tick, dono, ctx) : 0;
        // O próprio dano do básico pode interromper a ação que deu o bônus da supressão.
        const emAcao = !!(alvo.acao || alvo.canal);
        const onde = { x: alvo.px, y: alvo.py };
        // D-251: o cajado arremessado se crava no primeiro, e quem fere é o solo; o que atravessa também fere no caminho.
        const soCrava = p.planta && !p.atravessa;
        const bloqueio = soCrava ? null : aplicarImpacto(estado, ctx, alvo, { acaoId: p.acaoId, fonte, hab, projetil: p, indice: p.atingidos.length, ...(volta && { secundario: true }) }, saida);
        if (bloqueio) {
          interceptacao = bloqueio;
          fim = 'parede';
          break;
        }
        if (p.pontaArqueiro && dono && !volta) {
          if (p.espelhado !== undefined) for (const ponta of p.pontaArqueiro.pontas) ponta.fonte.perfuraPlaca = true;
          impactoDaPonta(estado, ctx, dono, alvo, p.pontaArqueiro, p.atingidos.length, saida, emAcao);
          aoAcertarTiro(estado, ctx, dono, alvo, p.pontaArqueiro, p.atingidos.length, saida);
          if (!p.pontaArqueiro.cheia && !p.pontaArqueiro.tiro && !seguePelaLinha(p.pontaArqueiro)) delete p.pontaArqueiro;
        }
        if (dono && p.desafioTiro && podeFerir(dono,alvo,ctx.modo)) {
          if (avancar(dono,p.desafioTiro) && p.desafioTiro==='F18') aplicarEfeito(estado,ctx,alvo,construirEfeito('exposto',{pct:10,duracaoMs:2000}),dono,null,saida);
          delete p.desafioTiro;
        }
        p.atingidos.push(alvo.id);
        if (p.espelhado !== undefined) seguirOEmpurrado(estado, p, alvo, onde);
        if (p.carregado) aoAcertarTiroCheio(estado, ctx, p, alvo, saida);
        // Marco 28 (D-127): o Instinto do Arqueiro faz o tiro carregado que abate saltar (Caçada em cadeia).
        if (p.carregado) cacadaEmCadeia(estado, ctx, p, alvo, saida);
        // Marco 14: o primeiro acerto salta (os alvos do salto entram em `atingidos`).
        if (saltos > 0) saltar(estado, ctx, ladoDoDono(estado, p), hab, alvo, saltos, { acaoId: p.acaoId, fonte, hab }, p.atingidos, saida);
        // D-194: o encontro do par, o corpo grande, o chão e o que fica no alvo (girando ou pulsando: o projétil segue nele).
        if (p.rota && depoisDoAcerto(estado, ctx, p, alvo, hab, saida) === 'continua') break;
        // Marco 27 (D-126): a variação decide se o projétil segue (ricochete, órbita, volta do bumerangue).
        if (variacao && aoAcertarVariacao(estado, ctx, p, alvo, hab, saida) === 'continua') continue;
        // `atravessar` (§2.8): segue em frente e pode acertar o próximo da linha.
        if (p.atravessa) continue;
        if ((p.perfuraExtra ?? 0) > 0) {
          p.perfuraExtra = (p.perfuraExtra ?? 0) - 1;
          continue;
        }
        fim = 'acertou';
        break;
      }
      if (variacao && guiar(estado, ctx, p, variacao, SUBPASSO) === 'chegou') {
        if (obra==='F20' && portador) guardarDisco({s:estado,ctx,out:saida},portador);
        aoChegarNaMao(estado, ctx, p, hab, saida);
        fim = 'expirou';
        break;
      }
      if (p.restante <= 1e-9) {
        // O bumerangue que chegou ao fim da ida vira e volta.
        if (variacao && iniciarVolta(estado, p, variacao, saida)) continue;
        // D-194: o fim da rota (a área que cai, o retorno que traz, o chão que fica).
        if (p.rota) chegar(estado, ctx, p, hab, saida);
        fim = 'expirou';
        break;
      }
      if (distancia <= 1e-9) break;
      const passo = Math.min(SUBPASSO, distancia, p.restante);
      // D-194: o projétil da entrega anda pela rota (a curva, a altura); o comum, em linha reta.
      if (p.rota) {
        andarNaRota(p, passo);
        trilhar(estado, ctx, p, hab);
      } else {
        if (guia) corrigirRumo(p, guia);
        p.x += p.dirX * passo;
        p.y += p.dirY * passo;
        p.restante -= passo;
        if (p.pontaArqueiro?.tiro) noVooDoTiro(estado, ctx, p, saida);
      }
      distancia -= passo;
      ultimoPasso = passo;
    }
    if (fim && p.elementoCenario === 'terra' && !interceptacao) {
      const dono = buscarEntidade(estado, p.donoId);
      if (dono) moldarTerra(estado, ctx, dono, p.habilidadeId, p.acaoId, { x: Math.round(p.x), y: Math.round(p.y) });
    }
    if (fim && p.pontaArqueiro?.tiro && !interceptacao) aoFimDoTiro(estado, ctx, p, saida);
    if (fim && p.planta && hab && !interceptacao) plantarSolo(estado, p, hab, saida);
    if (fim && hab?.estouro && !p.traz && !interceptacao) estourarNoFim(estado, ctx, p, hab, fonteDoProjetil(estado, p), saida);
    if (fim) saida.push({ t: 'projetilFim', tick: estado.tick, projetilId: p.id, motivo: fim, ...interceptacao });
    else restantes.push(p);
    if (fim && p.carregado) aoFimDoTiroCheio(estado, ctx, p, saida);
    if (fim && p.carregado) aoPararOTiroCarregado(estado, ctx, p, saida);
  }
  estado.projeteis = restantes;
}
