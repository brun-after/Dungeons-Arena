// Seguir alvo (marco 26, 28/10/2026, D-121). Com a opção ligada, o alvo selecionado e o básico automático, o
// personagem do jogador anda sozinho para manter o alvo no alcance do ataque básico:
// - o raio a partir do jogador vale inclusive entre abates. Só uma habilidade manual renova o centro na luta;
// - fora do alcance, mas dentro da folga (à distância, mais 1/3 do alcance; corpo a corpo, mais 100%), segue o alvo;
//   além da folga, para e não persegue;
// - morto o alvo seguido, escolhe o hostil mais perto (à distância, no alcance; corpo a corpo, em até 4×) e segue;
// - o direcional manual tem a vez enquanto dura; na direção contrária à do alvo (mais de 120°), ou com um `irPara`,
//   cancela a automação para aquele alvo até outro ser escolhido.
// Números em `balance.seguirAlvo`. Só a ficha do jogador (quem manda o comando `seguirAlvo`); a IA não usa.
// Marco 26 (29/10/2026, D-121): para onde anda é o alcance da skill ofensiva PRONTA de menor alcance (o básico, se
// nenhuma da barra estiver pronta): o Guerreiro com o Redemoinho pronto chega a 1 célula sem assumir o controle. A folga
// para seguir quem foge e a troca depois do abate continuam medidas pelo básico.

import { basicoDaPosse } from './posse';
import { emViagem } from './posto-dos-mortos';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { vivo, type Entidade } from '../entities/entidade';
import { dentroDoAcampamento } from '../mundo/selos';
import { celulaDeParada, distanciaDeSeguimento, pararMovimento, planejarCaminho } from '../world/movimento';
import { alcanceDe, alvoAtual, autoAlvo, custoDaHabilidade, podePagar, recargaRestante } from './acao';
import { basicoDeAgora } from './artifice/teclas';
import { celulaOcupada } from './geometria';
import type { Habilidade } from './habilidades';
import { habilidadeDoAtor } from './perfil';
import { semLinha } from './linha-de-tiro';

const chebyshev = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** O alcance do básico agora e se a arma é de ataque à distância (o básico sai em projétil: arco, cajado…). */
function alcanceDoBasico(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade): { alcance: number; distancia: boolean; hab: Habilidade } | null {
  const hab = habilidadeDoAtor(ctx, e, e.invocacao ? basicoDaPosse(estado, ctx, e) : basicoDeAgora(ctx, e), estado.tick);
  if (!hab) return null;
  return { alcance: alcanceDe(ctx, e, hab, estado.tick), distancia: hab.politicaImpacto === 'projetil', hab };
}

/** O alcance que vale para usar a skill: o da mira, ou o raio dela quando a área é em volta de quem conjura. */
function alcanceDeUso(ctx: ContextoSimulacao, e: Entidade, hab: Habilidade, tick: number): number {
  const alcance = alcanceDe(ctx, e, hab, tick);
  return Math.max(1, hab.tipoArea === 'ao_redor' ? Math.max(alcance, hab.raioArea) : alcance);
}

/** A distância a que a automação aproxima: o menor alcance entre o básico e as skills ofensivas prontas da barra. */
export function alcanceDeAproximar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, alcanceBasico: number): number {
  let menor = alcanceBasico;
  for (const id of e.bolsa?.barra ?? []) {
    if (!id || id === e.ataqueBasico) continue;
    const hab = habilidadeDoAtor(ctx, e, id, estado.tick);
    if (!hab || hab.passiva || hab.politicaAlvo !== 'hostil' || recargaRestante(estado, e.id, hab.id) > 0) continue;
    const { custoMana, custoVida } = custoDaHabilidade(ctx, e, hab);
    if (!podePagar(e, custoMana, custoVida)) continue;
    menor = Math.min(menor, alcanceDeUso(ctx, e, hab, estado.tick));
  }
  return menor;
}

/** Até onde segue quem saiu do alcance (o alcance mais a folga do tipo de arma). */
export function limiteDeSeguir(ctx: ContextoSimulacao, alcance: number, distancia: boolean): number {
  const r = ctx.balance.seguirAlvo;
  return alcance * (1 + (distancia ? r.folgaDistancia : r.folgaCorpoACorpo));
}

/** Até onde procura o próximo depois do abate. */
export function raioDeTroca(ctx: ContextoSimulacao, alcance: number, distancia: boolean): number {
  const r = ctx.balance.seguirAlvo;
  return alcance * (distancia ? r.trocaDistancia : r.trocaCorpoACorpo);
}

/**
 * O comando de movimento manual (`mover` com direção, `irPara`) diante da automação: o contrário cancela; o resto só
 * pausa (o `mover` já descarta o caminho). `dx`, `dy` é o rumo pedido; null no `irPara` (sempre cancela).
 */
export function aoMovimentoManual(estado: EstadoJogo, e: Entidade, rumo: { dx: number; dy: number } | null, anguloCancelaGraus: number): void {
  const s = e.seguindo;
  if (!s) {
    // Quem saiu da luta e foi a outro lugar a pé começa a próxima perseguição de lá.
    delete e.origemSeguimento;
    return;
  }
  s.andando = false;
  const alvo = buscarEntidade(estado, s.id);
  if (!alvo) return;
  if (rumo) {
    const vx = alvo.px - e.px;
    const vy = alvo.py - e.py;
    const n = Math.hypot(vx, vy) * Math.hypot(rumo.dx, rumo.dy);
    if (n === 0) return;
    const cos = (vx * rumo.dx + vy * rumo.dy) / n;
    if (cos > Math.cos((anguloCancelaGraus * Math.PI) / 180)) return;
  }
  e.seguirCanceladoDe = s.id;
}

/** Prefere o lado de aproximação. Se ele estiver ocupado ou isolado, tenta os flancos. */
function aproximar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, alvo: Entidade, saida: EventoSimulacao[]): boolean {
  const cel = celulaOcupada(alvo);
  const opcoes = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const x = cel.x + dx, y = cel.y + dy;
    if (Math.hypot(x - alvo.px, y - alvo.py) < distanciaDeSeguimento(ctx)) continue;
    opcoes.push({ x, y, custo: (x - e.px) ** 2 + (y - e.py) ** 2 });
  }
  const falhas: EventoSimulacao[] = [];
  for (const p of opcoes.sort((a, b) => a.custo - b.custo)) {
    if (estado.entidades.some(o => o !== e && vivo(o) && o.x === p.x && o.y === p.y)) continue;
    if (!celulaDeParada(e, p.x, p.y, estado, ctx)) continue;
    if (planejarCaminho(e, p, ctx, estado.tick, falhas)) return true;
  }
  if (falhas[0]) saida.push(falhas[0]);
  return false;
}

export function processarSeguirAlvo(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  for (const e of estado.entidades) {
    if (e.origemSeguimento && !vivo(e)) delete e.origemSeguimento;
    const modo = e.movimentoClasse?.modo;
    if (e.posseId || emViagem(e, estado.tick) || modo?.astral || modo?.saltosV !== undefined || modo?.trampolim !== undefined || e.miraPrecisao || !e.seguirAlvo || !vivo(e)) continue;
    if (ctx.modo.acampamento && dentroDoAcampamento(estado, e)) {
      if (e.seguindo?.andando) pararMovimento(e);
      delete e.seguindo;
      continue;
    }
    const basico = alcanceDoBasico(estado, ctx, e);
    if (!basico) continue;
    const anterior = e.seguindo ? buscarEntidade(estado, e.seguindo.id) : undefined;
    let alvo = alvoAtual(estado, ctx, e);
    // Morto o seguido (e nada escolhido no lugar): o mais perto pela regra de troca.
    if (!alvo && e.seguindo && (!anterior || !vivo(anterior)) && e.autoAtaque) {
      alvo = autoAlvo(estado, ctx, e, raioDeTroca(ctx, basico.alcance, basico.distancia));
      if (alvo) {
        e.alvoSelecionado = alvo.id;
        e.alvoTravado = false;
      }
    }
    if (!alvo || !e.autoAtaque) {
      if (e.seguindo?.andando) pararMovimento(e);
      delete e.seguindo;
      continue;
    }
    const cel = celulaOcupada(alvo);
    if (e.seguindo?.andando && e.seguindo.id !== alvo.id) pararMovimento(e);
    const s = e.seguindo?.id === alvo.id ? e.seguindo : (e.seguindo = { id: alvo.id, x: cel.x, y: cel.y, andando: false });
    // O direcional manual tem a vez; e o alvo cancelado não é mais seguido.
    if (e.direcao !== 'parado' || e.seguirCanceladoDe === alvo.id) continue;
    // A posição contínua evita ganhar distância pelo arredondamento da célula.
    e.origemSeguimento ??= { x: e.px, y: e.py };
    const d = chebyshev(celulaOcupada(e), cel);
    // 06/11/2026 (D-135): atrás da parede, o alvo do básico de projétil não está "no alcance": segue andando até ele.
    const perto = d <= alcanceDeAproximar(estado, ctx, e, basico.alcance) && !semLinha(estado, ctx, e, basico.hab, alvo);
    if (perto || d > limiteDeSeguir(ctx, basico.alcance, basico.distancia)) {
      if (s.andando) pararMovimento(e);
      s.andando = false;
      continue;
    }
    // Replaneja quando ainda não anda atrás dele ou quando ele se afastou do ponto planejado.
    const moveu = cel.x !== s.x || cel.y !== s.y;
    // Cercado ou isolado: não refaz até oito buscas de rota a cada tick.
    if (!moveu && (s.novaBuscaTick ?? 0) > estado.tick) continue;
    if (s.andando && !moveu && (e.caminho.length > 0 || e.waypoints.length > 0)) continue;
    s.x = cel.x;
    s.y = cel.y;
    if (s.andando) pararMovimento(e);
    s.andando = aproximar(estado, ctx, e, alvo, saida);
    if (s.andando) delete s.novaBuscaTick;
    else s.novaBuscaTick = estado.tick + 5;
  }
}
