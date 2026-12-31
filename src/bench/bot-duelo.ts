// Bot de duelo (marco 15/16, 15/10/2026): joga como uma pessoa razoável — mira o hostil mais próximo (marco 22: quem
// invoca antes das invocações), usa a barra
// quando pronta, deixa o ataque básico automático, anda até o alcance, sai das áreas telegrafadas, toma poção com a
// vida baixa e, atacando de longe, se afasta de quem só bate de perto. Usado pelo simulador de balanceamento
// (tools/balanceamento) e pelas cenas de benchmark (?bench=). Puro: devolve comandos.

import { chavePostura, posturaAcesa } from '../combat/guerreiro/estado';
import { temFuria } from '../combat/furia';
import { passavel } from '../world/fase';
import { miraPlena, precisaoDe } from '../combat/mira-de-precisao';
import { resistenciaPct } from '../combat/elementos';
import { alcanceDe, custoDaHabilidade, recargaRestante } from '../combat/acao';
import { celulasDaForma } from '../combat/formas';
import { celulaOcupada, chebyshev } from '../combat/geometria';
import { habilidadeDoAtor } from '../combat/perfil';
import type { Comando, Dir8 } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import { vivo, type Entidade } from '../entities/entidade';
import { podeFerir } from '../modos/relacao';
import { dizimoErgue, invocacaoParaDrenar, podeErguerNoDizimo } from '../combat/necromancia';
import { cabemBombas } from '../combat/alquimista/bombas';
import { equipadas } from '../combat/alquimista/comandos';
import { alquimista, formulaDe, idFormula } from '../combat/alquimista/tipos';
import { ehPlantado, pecaDaSkill, pecasDoDono } from '../combat/artifice/estado';
import type { Peca } from '../combat/artifice/dados';
import { ticksDe } from '../core/tempo';

/** Quanto tempo o bot espera antes de reavaliar o caminho (para não mandar `irPara` a cada tick). */
const REAVALIAR_CAMINHO_TICKS = 15;
/** Distância em que o atirador se afasta de um inimigo de corpo a corpo. */
const DISTANCIA_DE_KITE = 2;
/** Abaixo desta fração da vida, o bot toma uma poção (quando tem). */
const VIDA_PARA_POCAO = 0.35;
/**
 * Marco 61 (12/12/2026, D-223): quanto o Druida do bot fica numa forma antes de sair dela (a recarga começa ao sair, e
 * voltar dá o golpe de entrada de novo). Entra e monta a quimera como qualquer skill pronta; vestida, só sai depois disso.
 */
const FORMA_FICA_MS = 8000;
/** Marco 63 (D-239): abaixo desta fração, a peça vale mais no golpe de desmonte do que no corpo. */
const PECA_GASTA = 0.4;
/** Com o alvo a esta distância, vale preparar a luta (plantar um construto, acender a postura). */
const PLANTAR_ATE = 5;

const DIRECOES: Record<string, Dir8> = { '0,-1': 'N', '1,-1': 'NE', '1,0': 'E', '1,1': 'SE', '0,1': 'S', '-1,1': 'SO', '-1,0': 'O', '-1,-1': 'NO' };

/**
 * A célula do bot está na área de uma conjuração hostil em curso? Devolve para onde sair (a direção que afasta do
 * centro da mira), como uma pessoa faz ao ver a telegrafia.
 */
export function fugaDaArea(estado: EstadoJogo, ctx: ContextoSimulacao, eu: Entidade): Dir8 | null {
  const minha = celulaOcupada(eu);
  for (const outro of estado.entidades) {
    const acao = outro.acao;
    if (!acao || !vivo(outro) || !podeFerir(eu, outro, ctx.modo)) continue;
    const h = habilidadeDoAtor(ctx, outro, acao.habilidadeId);
    if (h?.politicaImpacto !== 'area') continue;
    const mira = { x: acao.alvoX, y: acao.alvoY };
    if (!celulasDaForma(h, celulaOcupada(outro), mira, ctx.fase).some((c) => c.x === minha.x && c.y === minha.y)) continue;
    const dx = Math.sign(minha.x - mira.x) || 1;
    const dy = Math.sign(minha.y - mira.y);
    return DIRECOES[`${dx},${dy}`] ?? 'E';
  }
  return null;
}

export class BotDeDuelo {
  private ultimoCaminho = -Infinity;
  private ultimoToque = -Infinity;

  constructor(
    readonly id: string,
    /** Usa as habilidades da barra (o ataque básico é sempre automático). */
    private readonly usaHabilidades = true,
    /** Parado e sem atacar: para medir quanto o personagem aguenta. */
    private readonly passivo = false,
    /** Sai das áreas telegrafadas e toma poção com a vida baixa (o que o aviso existe para permitir). */
    private readonly defendeSe = true,
    /** Critério opcional de foco antes da distância, para comparar o mesmo robô em hordas. */
    private readonly prioridade?: (e: Entidade) => number,
  ) {}

  agir(estado: EstadoJogo, ctx: ContextoSimulacao): Comando[] {
    const eu = buscarEntidade(estado, this.id);
    if (!eu || !vivo(eu)) return [];
    if (this.passivo) {
      eu.autoAtaque = false;
      return [];
    }
    // Marco 22 (D-090): como uma pessoa, foca o jogador que invoca, não as invocações dele (o servo do Necromante volta
    // sempre). Os adds de um chefe continuam valendo como qualquer hostil.
    const invocada = (e: Entidade) => (e.invocacao && buscarEntidade(estado, e.invocacao.donoId)?.controlador !== 'ia' ? 1 : 0);
    const alvo = estado.entidades
      .filter((e) => vivo(e) && podeFerir(eu, e, ctx.modo))
      .sort((a, b) => invocada(a) - invocada(b) || (this.prioridade?.(a) ?? 0) - (this.prioridade?.(b) ?? 0)
        || chebyshev(celulaOcupada(eu), celulaOcupada(a)) - chebyshev(celulaOcupada(eu), celulaOcupada(b)) || (a.id < b.id ? -1 : 1))[0];
    if (eu.miraPrecisao) {
      const id = eu.miraPrecisao.habilidadeId;
      if (!alvo) return [{ t: 'usarHabilidade', id, pressao: 'cancelar' }];
      return miraPlena(eu.miraPrecisao, estado.tick) ? [{ t: 'usarHabilidade', id, pressao: 'soltar', alvo: alvo.id }] : [];
    }
    if (!alvo) return [];
    const cmds: Comando[] = [];
    if (this.defendeSe) {
      const pocao = eu.hp < eu.hpMax * VIDA_PARA_POCAO ? eu.bolsa?.mochila.find((i) => i.itemId === 'pocao_vida') : undefined;
      if (pocao) cmds.push({ t: 'usarItem', invId: pocao.invId });
      const fuga = fugaDaArea(estado, ctx, eu);
      if (fuga) {
        cmds.push({ t: 'mover', dir: fuga });
        this.ultimoCaminho = estado.tick;
        return cmds;
      }
    }
    if (eu.alvoSelecionado !== alvo.id) cmds.push({ t: 'selecionarAlvo', alvo: alvo.id });
    const distancia = chebyshev(celulaOcupada(eu), celulaOcupada(alvo));
    // 26/12/2026 (D-254): o Guerreiro reacende a postura em que está assim que o efeito acaba e ela volta.
    const postura = eu.guerreiro?.postura ?? 0;
    if (temFuria(eu) && distancia <= PLANTAR_ATE && posturaAcesa(eu, estado.tick) === null && (eu.movimentoClasse?.cargas[chavePostura(postura)]?.[0] ?? 0) <= estado.tick)
      cmds.push({ t: 'movimentoClasse', botao: 0, postura });
    const basico = habilidadeDoAtor(ctx, eu, eu.ataqueBasico);
    const alcanceBasico = basico ? alcanceDe(ctx, eu, basico, estado.tick) : 1;
    // Quem ataca de longe se afasta de quem só bate de perto (como faz uma pessoa com arco ou cajado).
    const basicoDoAlvo = habilidadeDoAtor(ctx, alvo, alvo.ataqueBasico);
    const alcanceDoAlvo = basicoDoAlvo ? alcanceDe(ctx, alvo, basicoDoAlvo, estado.tick) : 1;
    if (this.defendeSe && alcanceBasico >= DISTANCIA_DE_KITE + 2 && alcanceDoAlvo <= DISTANCIA_DE_KITE && distancia <= DISTANCIA_DE_KITE) {
      const dx = Math.sign(eu.x - alvo.x) || 1;
      const dy = Math.sign(eu.y - alvo.y);
      // Se o Mago ficou sem espaço para recuar e já perdeu metade da vida, use as habilidades
      // disponíveis em vez de insistir numa direção bloqueada.
      const encurralado = eu.bolsa?.classeId === 'mago' && eu.hp <= eu.hpMax / 2
        && !passavel(ctx.fase, eu.x + dx, eu.y + dy);
      if (!encurralado) {
        cmds.push({ t: 'mover', dir: DIRECOES[`${dx},${dy}`] ?? 'E' });
        this.ultimoCaminho = estado.tick;
        return cmds;
      }
    }
    // Habilidades: a primeira pronta da barra que alcança (só quando não está no meio de outra que não seja o básico).
    if (this.usaHabilidades && (!eu.acao || eu.acao.habilidadeId === eu.ataqueBasico)) {
      const retorta = alquimista(eu);
      const comando = retorta ? this.formula(estado,ctx,eu,alvo,distancia) : null;
      if (comando) cmds.push(comando);
      const ordem = comando ? [] : this.ordemDaBarra(estado, ctx, eu, alvo);
      // D-253: com todas as skills de classe à espera dos básicos (ou da recarga), a comum entra entre um e outro.
      const soComuns = ordem.every((id) => !precisaoDe(ctx, eu, id) || recargaRestante(estado, eu.id, id) > 0);
      for (const id of ordem) {
        if (retorta && formulaDe(id)) continue;
        // D-251: contra monstros, puxe a corda inteira e aproveite os básicos. Contra jogadores,
        // use o toque e absorva a ponta antes que o alvo saia da linha, sem cancelar um básico em curso.
        if (eu.flechasProntas?.length && distancia <= alcanceBasico) {
          if (alvo.arquetipo !== 'jogador' || eu.acao) break;
          if (!precisaoDe(ctx, eu, id) ? !soComuns : eu.flechasProntas.some(f => f.id === id)) continue;
        }
        const h = habilidadeDoAtor(ctx, eu, id);
        if (!h || h.passiva || recargaRestante(estado, eu.id, h.id) > 0 || eu.mana < custoDaHabilidade(ctx, eu, h).custoMana) continue;
        // As formas do Druida: a vestida só sai depois de um tempo nela (apertar de novo tira o animal).
        const animal = ctx.conteudo.druida.porSkill.get(h.id);
        if (animal && (eu.formaCorpo === animal || eu.formaDoador === animal)) {
          if (estado.tick - (eu.formaDesdeTick ?? estado.tick) < ticksDe(FORMA_FICA_MS)) continue;
          cmds.push({ t: 'usarHabilidade', id: h.id, alvo: alvo.id });
          break;
        }
        // Marco 63 (23/12/2026, D-239): os construtos do Artífice têm o ciclo deles (vestir, plantar, desmontar).
        const peca = pecaDaSkill(ctx, h.id);
        if (peca) {
          const alvoDaPeca = this.construto(estado, eu, alvo, peca, distancia);
          if (alvoDaPeca === null) continue;
          cmds.push({ t: 'usarHabilidade', id: h.id, alvo: alvoDaPeca });
          break;
        }
        // O Comando exige mortos perto. O Dízimo ergue um morto ou drena para curar.
        const ritual = ritualDoNecromante(estado, ctx, eu, h.efeitos.map((ef) => ef.tipo), distancia);
        if (ritual !== null) {
          if (!ritual) continue;
          cmds.push({ t: 'usarHabilidade', id: h.id, alvo: eu.id });
          break;
        }
        // A lança demora três segundos. Contra um inimigo frágil e sozinho,
        // prefira a magia imediata e guarde a mana para o próximo grupo.
        if (h.id === 'lanca_errante') {
          const raio = ctx.balance.mago.busca;
          if (distancia > raio) continue;
          const grupo = estado.entidades.some(e => e !== alvo && vivo(e) && podeFerir(eu,e,ctx.modo) && chebyshev(eu,e) <= raio);
          if (!grupo && alvo.hp < eu.hpMax) continue;
          cmds.push({ t: 'usarHabilidade', id: h.id, alvo: eu.id });
          break;
        }
        const ofensiva = h.politicaAlvo === 'hostil' || h.politicaAlvo === 'celula' || h.tipoArea === 'ao_redor';
        const alcance = alcanceDe(ctx, eu, h, estado.tick);
        // Marco 23 (D-092): nunca o elemento que o alvo absorve ou a que é imune (o afim se curaria).
        if (ofensiva && h.formulaDano && resistenciaPct(ctx, alvo, h.elemento) >= 100) continue;
        if (ofensiva && distancia > Math.max(1, h.tipoArea === 'ao_redor' ? h.raioArea : alcance)) continue;
        // Suporte (cura, escudo) só com a vida pela metade.
        if (!ofensiva && eu.hp > eu.hpMax / 2) continue;
        if (!eu.flechasProntas?.length && precisaoDe(ctx, eu, id)) return [...cmds, { t: 'usarHabilidade', id, pressao: 'iniciar', alvo: alvo.id }];
        cmds.push(h.politicaAlvo === 'celula' ? { t: 'usarHabilidade', id: h.id, alvo: celulaOcupada(alvo) } : { t: 'usarHabilidade', id: h.id, alvo: ofensiva ? alvo.id : eu.id });
        break;
      }
    }
    if (distancia > alcanceBasico) {
      if (estado.tick - this.ultimoCaminho >= REAVALIAR_CAMINHO_TICKS) {
        this.ultimoCaminho = estado.tick;
        const c = celulaOcupada(alvo);
        cmds.push({ t: 'irPara', x: c.x, y: c.y });
      }
    } else if (eu.direcao !== 'parado' || eu.caminho.length > 0) {
      cmds.push({ t: 'mover', dir: 'parado' });
    }
    return cmds;
  }

  /** Um toque de cada vez pelo protocolo do jogador. Só combina diante de um grupo e se
   * puder pagar as duas fórmulas. O ataque básico e as comuns continuam com a regra geral. */
  private formula(estado: EstadoJogo, ctx: ContextoSimulacao, eu: Entidade, alvo: Entidade, distancia: number): Comando | null {
    if (estado.tick - this.ultimoToque < ticksDe(100)) return null;
    const cabe = cabemBombas(estado,ctx,eu);
    // X preserva o preparo e libera espaço se os alvos já saíram da área.
    const detonar = estado.bombas?.some(b => {
      if (b.donoId !== eu.id || b.detonar || b.acionarEm !== undefined) return false;
      const pousou = b.presa || b.fixada || (!b.vx && !b.vy);
      return pousou && (!cabe || b.presa === alvo.id || chebyshev(b,alvo) <= 1);
    });
    if (detonar) {
      this.ultimoToque=estado.tick;
      return { t:'movimentoClasse',botao:2 };
    }
    if (!cabe || (eu.retorta?.rupturaAte ?? 0)>estado.tick) return null;
    const preparo = eu.retorta?.preparo;
    const prontas = equipadas(eu).flatMap(id=>{
      if (!id || !formulaDe(id) || !eu.habilidades.includes(id) || recargaRestante(estado,eu.id,id)>0) return [];
      const h = habilidadeDoAtor(ctx,eu,id,estado.tick);
      if (!h || distancia>alcanceDe(ctx,eu,h,estado.tick) || resistenciaPct(ctx,alvo,h.elemento)>=100) return [];
      const custo = custoDaHabilidade(ctx,eu,h).custoMana;
      return custo<=eu.mana ? [{id,custo}] : [];
    });
    const primeira = preparo ? prontas.find(h=>h.id===idFormula(preparo.a)) : prontas[0];
    if (!primeira) return null;
    const outra = prontas.find(h=>h!==primeira && primeira.custo+h.custo<=eu.mana);
    if (preparo?.b && !outra) return null;
    const combinar = preparo && !preparo.b && outra && estado.entidades.some(e=>
      e!==alvo && vivo(e) && podeFerir(eu,e,ctx.modo) && chebyshev(e,alvo)<=2);
    this.ultimoToque=estado.tick;
    return { t:'usarHabilidade',id:combinar ? outra.id : primeira.id,alvo:celulaOcupada(alvo) };
  }

  /**
   * Com a vida pela metade, o Dízimo que drena vem antes das outras (como faz quem precisa se curar). Marco 23 (D-092):
   * as ofensivas vão na ordem da resistência do alvo (a fraqueza dele primeiro).
   */
  private ordemDaBarra(estado: EstadoJogo, ctx: ContextoSimulacao, eu: Entidade, alvo: Entidade): readonly string[] {
    const resistencia = (id: string) => {
      const h = habilidadeDoAtor(ctx, eu, id);
      return h?.formulaDano ? resistenciaPct(ctx, alvo, h.elemento) : 0;
    };
    let barra = alvo.afinidade ? [...eu.habilidades].sort((a, b) => resistencia(a) - resistencia(b)) : eu.habilidades;
    // Com pouca mana, desempata ataques prontos pelo custo. Em duelos contra personagens, o Mago
    // preserva mana desde a abertura, pois depende das magias. No Livre a ficha não tem bolsa.
    // Mantém as prioridades de fraqueza elemental, cura e suporte.
    const dueloDoMago = !eu.invocacao && (eu.bolsa?.classeId ?? eu.classeId) === 'mago'
      && alvo.arquetipo === 'jogador' && !alvo.invocacao;
    if (!alvo.afinidade && eu.mana > 0 && (dueloDoMago || (eu.bolsa && eu.mana <= eu.manaMax / 2))) {
      const ataques = barra.flatMap((id, posicao) => {
        if (recargaRestante(estado, eu.id, id)) return [];
        const h = habilidadeDoAtor(ctx, eu, id, estado.tick);
        return h?.formulaDano ? [{ id, posicao, custo: custoDaHabilidade(ctx, eu, h).custoMana }] : [];
      });
      if (ataques.length > 1) {
        const ordem = [...ataques].sort((a, b) => a.custo - b.custo);
        barra = [...barra];
        ataques.forEach(({ posicao, id }, i) => { barra[posicao] = ordem[i]?.id ?? id; });
      }
    }
    if (eu.hp > eu.hpMax / 2) return barra;
    const drena = (id: string) => !!habilidadeDoAtor(ctx, eu, id)?.efeitos.some((ef) => ef.tipo === 'drenar_invocacao') && !dizimoErgue(estado, ctx, eu);
    return [...barra.filter(drena), ...barra.filter((id) => !drena(id))];
  }

  /**
   * Veste a peça guardada; gasta, planta no inimigo; plantada, desmonta quando ele encosta ou quando ela está no fim. O
   * alvo da tecla, ou null para deixar como está.
   */
  private construto(estado: EstadoJogo, eu: Entidade, alvo: Entidade, peca: Peca, distancia: number): string | { x: number; y: number } | null {
    const posta = pecasDoDono(estado, eu.id).find((p) => p.peca.peca === peca);
    if (!posta) return eu.id;
    const { portador } = posta;
    if (ehPlantado(portador)) return chebyshev(portador, alvo) <= 1 || portador.hp < portador.hpMax * PECA_GASTA ? eu.id : null;
    return portador === eu && distancia <= PLANTAR_ATE && posta.peca.integridade < posta.peca.max * PECA_GASTA ? celulaOcupada(alvo) : null;
  }
}

/** null: não é ritual; true/false: usar agora ou não. */
export function ritualDoNecromante(estado: EstadoJogo, ctx: ContextoSimulacao, eu: Entidade, tipos: readonly string[], distanciaDoAlvo: number): boolean | null {
  const alcance = ctx.balance.necromancia.alcanceRitual;
  if (tipos.includes('comandar_mortos')) {
    const perto = estado.entidades.filter((e) => vivo(e) && e.invocacao?.donoId === eu.id && !e.invocacao.copiaPostoDe && chebyshev(celulaOcupada(eu), celulaOcupada(e)) <= alcance);
    return perto.length > 0 && distanciaDoAlvo <= alcance + 2;
  }
  if (tipos.includes('drenar_invocacao')) {
    if (dizimoErgue(estado, ctx, eu)) return podeErguerNoDizimo(estado, ctx, eu);
    return eu.hp <= eu.hpMax / 2 && !!invocacaoParaDrenar(estado, ctx, eu);
  }
  return null;
}
