// Feedback de combate a partir dos eventos da simulação: números de dano, registro, último d20 e
// vibração. Só reage a eventos já publicados; nunca muda o estado (§3.3).
// Marco 6: coleta, uso e equipamento de itens, recusas da mochila e subida de nível.
// Marco 9A (14/10/2026): ouro, baú e loja.
// Marco 14 (14/10/2026): sinergias de elemento (texto no alvo e no registro), aviso ao ganhar um efeito (o que
// faz, no máximo um por tipo por segundo), habilidade aprendida ou com rank novo e recusas da aba Habilidades.

import { nomeDaQuimera } from './nome-da-forma';
import type { Elemento } from '../combat/elementos';
import type { Catalogo } from '../combat/habilidades';
import { elementoDoEstado } from '../combat/estado-do-golpe';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { Barramento } from '../core/events';
import type { EventosDaSimulacao } from '../core/eventos-simulacao';
import { REGISTRO_EFEITOS, type TipoEfeito } from '../combat/registro-efeitos';
import { DT_MS } from '../core/loop';
import { t, type ChaveTexto } from '../i18n';
import { duracaoLegivel } from './tempo';
import { descreverEfeito, nomeDoEfeito } from './descrever';
import { vibrar } from '../plataforma/dispositivo';
import type { Preferencias } from '../plataforma/preferencias';
import type { Item } from '../progression/itens';
import { ESCALONAMENTO_MS, type CamadaNumeros } from '../render/numeros';
import { faixaDoDado, type DadoD20 } from './dado';
import type { Hud } from './hud';

export interface OpcoesFeedback {
  preferencias: () => Pick<Preferencias, 'numerosDano' | 'numerosCriticos' | 'numerosCura'>;
  bus: Barramento<EventosDaSimulacao>;
  /** Função, porque na arena o estado é trocado a cada reconciliação. */
  estado: () => EstadoJogo;
  idLocal: string;
  numeros: Pick<CamadaNumeros, 'mostrar' | 'mostrarDado'>;
  hud: Pick<Hud, 'registrar'>;
  agora: () => number;
  itens: Catalogo<Item>;
  /** Aviso curto e não bloqueante (toast). */
  aviso: (texto: string) => void;
  /** Marco 18: nome de uma habilidade pelo id (o registro do estudo). */
  nomeHabilidade?: (id: string) => string;
  /** Marco 14: o nome de uma habilidade pelo id (catálogo ou gerada). */
  nomeDaHabilidade?: (id: string) => string;
  /** Ajuste de 15/10/2026: o d20 perto da barra. */
  dado?: DadoD20;
  /** Marco 23 (D-092): o elemento oposto (a fraqueza) de cada afinidade, para a dica. */
  opostoDe?: (e: Elemento) => Elemento | undefined;
  /** Marco 48 (D-193): a cor do número de um estado (a do elemento dele); null fica na cor padrão. */
  corDoEstado?: (tipo: TipoEfeito) => number | null;
  /** Marco 57 (D-211): o texto de quem derrotar para abrir a saída (vazio sem chefe). */
  textoDoChefe?: () => string;
}

/** Intervalo mínimo entre dois avisos do mesmo efeito (marco 14). */
const AVISO_EFEITO_MS = 1000;

export function ligarFeedback(o: OpcoesFeedback): { impactos: () => number; conferirBasico: () => void } {
  const { bus, estado, idLocal, numeros, hud } = o;
  // Nomes guardados ao ver a entidade, para o registro não perder quem já saiu do mundo.
  const nomes = new Map<string, string>();
  const nome = (id: string | null) => {
    if (!id) return '?';
    const e = estado().entidades.find((x) => x.id === id);
    // Marco 26 (D-122): o registro só precisa dos nomes recentes (cada invocação nova tem um id).
    if (e && nomes.size > 256 && !nomes.has(id)) nomes.clear();
    if (e) nomes.set(id, e.id === idLocal ? 'Você' : e.nome);
    return nomes.get(id) ?? id;
  };
  const posicao = (id: string) => estado().entidades.find((x) => x.id === id) ?? null;
  let impactos = 0;
  // Marco 23 (D-092): a primeira absorção de cada elemento vira um aviso com a dica do oposto.
  const absorcoesAvisadas = new Set<string>();

  bus.on('impacto', (ev) => {
    impactos++;
    const prefs = o.preferencias();
    const alvo = posicao(ev.alvoId);
    const envolveLocal = ev.fonteId === idLocal || ev.alvoId === idLocal;
    const atraso = ev.indice * ESCALONAMENTO_MS;
    const af = alvo?.afinidade;
    if (ev.absorveu && af) {
      numeros.mostrar(t('numeros.absorveu'), 'cura', alvo.x, alvo.y - 0.4, o.agora(), atraso);
      if (ev.fonteId === idLocal && !absorcoesAvisadas.has(af.elemento)) {
        absorcoesAvisadas.add(af.elemento);
        const oposto = o.opostoDe?.(af.elemento);
        o.aviso(t('aviso.absorveu', { alvo: nome(ev.alvoId), elemento: t(`elemento.${af.elemento}`), oposto: oposto ? t(`elemento.${oposto}`) : '—' }));
      }
    }
    if (ev.cura > 0) {
      if (alvo && prefs.numerosCura) numeros.mostrar(`+${ev.cura}`, 'cura', alvo.x, alvo.y, o.agora(), atraso);
      if (envolveLocal) hud.registrar(t('log.curou', { alvo: nome(ev.alvoId), cura: ev.cura }));
    }
    if (ev.d20 > 0) {
      const tipo = ev.falha ? 'falha' : ev.critico ? 'critico' : 'dano';
      const pen = ev.penetracaoDefesa ?? 0;
      const local = pen>0 && (ev.fonteId === idLocal || posicao(ev.fonteId)?.invocacao?.donoId===idLocal);
      const mostrar = tipo === 'dano' ? prefs.numerosDano : prefs.numerosCriticos;
      if (mostrar && alvo && !ev.absorveu) {
        const texto = (ev.critico ? `${ev.dano}!` : String(ev.dano)) + (local ? ' PEN' : '');
        numeros.mostrar(texto, tipo, alvo.x, alvo.y, o.agora(), atraso);
      }
      // Ajuste de 15/10/2026 (D-060): o d20 perto da barra a cada rolagem sua; nos extremos que envolvem você, o
      // d20 também aparece sobre o alvo.
      if (ev.fonteId === idLocal) o.dado?.mostrar(ev.d20, o.agora());
      const faixa = faixaDoDado(ev.d20);
      const extremo = ev.d20 >= 16 ? 'bom' : faixa === 'falha' ? 'falha' : null;
      if (mostrar && extremo && envolveLocal && alvo) numeros.mostrarDado(ev.d20, extremo, alvo.x, alvo.y, o.agora());
      if (ev.alvoId === idLocal && ev.dano > 0) vibrar(30);
      if (envolveLocal) {
        const chave: ChaveTexto = ev.falha ? 'log.falha' : ev.critico ? 'log.critico' : 'log.acertou';
        const classe = ev.penetracaoClasse ?? 0;
        const motivo = classe === 0 ? 'abertura' : classe === pen ? 'classe' : 'abertura + classe';
        const detalhe = local ? ' · Penetração de Defesa ' + String(pen) + '% (' + motivo + ')' : '';
        const leitura = ev.respostaDefensiva === 'aviso' ? ' · Mude de ângulo ou prepare o golpe' :
          ev.respostaDefensiva === 'rompeu' ? ' · Brecha aberta' :
          ev.respostaDefensiva === 'defendeu' ? ' · Ataque previsto' : '';
        hud.registrar(t(chave, { fonte: nome(ev.fonteId), alvo: nome(ev.alvoId), dano: ev.dano }) + detalhe + leitura);
      }
    }
  });
  // Marco 14: sinergia de elemento disparada — o nome sobe do alvo e entra no registro.
  bus.on('impacto', (ev) => {
    if (ev.sinergias.length === 0) return;
    const alvo = posicao(ev.alvoId);
    for (const s of ev.sinergias) {
      const texto = t(`sinergia.${s}` as ChaveTexto);
      if (alvo) numeros.mostrar(texto, 'tecnica', alvo.x, alvo.y, o.agora(), ESCALONAMENTO_MS);
      if (ev.fonteId === idLocal || ev.alvoId === idLocal) hud.registrar(t('log.sinergia', { nome: texto, alvo: nome(ev.alvoId) }));
    }
  });
  bus.on('esquivou', (ev) => {
    const alvo = posicao(ev.alvoId);
    if (alvo) numeros.mostrar(t('numero.esquiva'), 'esquiva', alvo.x, alvo.y, o.agora());
    if (ev.atorId === idLocal || ev.alvoId === idLocal) {
      hud.registrar(t('log.esquivou', { alvo: nome(ev.alvoId), fonte: nome(ev.atorId) }));
    }
  });
  bus.on('acaoRecusada', (ev) => {
    if (ev.atorId !== idLocal && ev.atorId !== estado().entidades.find(e => e.id === idLocal)?.posseId) return;
    vibrar([50, 30, 50]);
    hud.registrar(t(`recusa.${ev.motivo}` as const), true);
  });
  // Marco 40 (13/11/2026, D-164): o movimento da classe (a troca no G e as recusas).
  bus.on('movimentoClasse', (ev) => {
    if (ev.id !== idLocal) return;
    const nomeMov = t(`movimento.${ev.mov}` as ChaveTexto);
    if (ev.fase === 'ativo') hud.registrar(t('movimento.log.ativo', { nome: nomeMov }));
    else if (ev.fase === 'perdeu') hud.registrar(t('movimento.log.perdeu', { nome: nomeMov }), true);
    else if (ev.fase === 'recusado') hud.registrar(t(`movimento.recusa.${ev.motivo ?? 'recarga'}` as ChaveTexto), true);
  });
  // Marco 61 (D-223): o Druida trocou de forma (o nome da forma ou da quimera no registro).
  bus.on('formaMudou', (ev) => {
    if (ev.id !== idLocal) return;
    const nomeDe = (a: string) => t(`druida.animal.${a}` as ChaveTexto);
    const texto = !ev.corpo ? t('druida.log.humano') : ev.doador ? t('druida.log.quimera', { nome: nomeDaQuimera(ev.corpo, ev.doador) }) : t('druida.log.forma', { animal: nomeDe(ev.corpo) });
    hud.registrar(texto, true);
  });
  bus.on('acaoCancelada', (ev) => {
    if (ev.motivo === 'interrompido') hud.registrar(t('log.interrompido', { ator: nome(ev.atorId) }), ev.atorId === idLocal);
  });
  // Marco 8A: todo status aplicado em você ou por você entra no registro; números vêm do resultado.
  const ultimoAviso = new Map<string, number>();
  bus.on('efeitoAplicado', (ev) => {
    const d = REGISTRO_EFEITOS[ev.tipo];
    if (!d.ehStatus || (ev.alvoId !== idLocal && ev.origemId !== idLocal)) return;
    hud.registrar(t('log.efeito', { alvo: nome(ev.alvoId), efeito: t(`efeito.${ev.tipo}` as ChaveTexto) }));
    // Marco 14: em você, o aviso diz o que o efeito faz (com os números e o tempo que falta).
    if (ev.alvoId !== idLocal) return;
    const agora = o.agora();
    if (agora - (ultimoAviso.get(ev.tipo) ?? -Infinity) < AVISO_EFEITO_MS) return;
    ultimoAviso.set(ev.tipo, agora);
    const f = estado().entidades.find((x) => x.id === idLocal)?.efeitos.find((x) => x.tipo === ev.tipo && (x.tipo !== 'marca_runica' || x.origemId === ev.origemId));
    if (!f) return;
    o.aviso(t('aviso.efeitoGanho', { nome: nomeDoEfeito(ev.tipo), desc: descreverEfeito({ ...f, duracaoMs: (f.ateTick - ev.tick) * DT_MS }) }));
  });
  // Marco 15: a dificuldade mudou.
  bus.on('dificuldadeMudou', (ev) => {
    const texto = t('log.dificuldade', { nome: t(`dificuldade.${ev.nivel}` as ChaveTexto) });
    hud.registrar(texto);
    o.aviso(texto);
  });
  // Marco 14: habilidades aprendidas e ranks novos.
  bus.on('habilidadeMudou', (ev) => {
    if (ev.id !== idLocal) return;
    const nomeHab = o.nomeDaHabilidade?.(ev.habilidadeId) ?? ev.habilidadeId;
    const texto = ev.rank === 1 ? t('log.habilidadeAprendida', { nome: nomeHab }) : t('log.habilidadeMudou', { nome: nomeHab, rank: ev.rank });
    hud.registrar(texto);
    o.aviso(texto);
  });
  bus.on('habilidadeRecusada', (ev) => {
    if (ev.id !== idLocal) return;
    hud.registrar(t(`habilidades.motivo.${ev.motivo}` as ChaveTexto, { nivel: '?' }), true);
  });
  // Marco 8A-2: invocação, dominação e armadilha.
  bus.on('invocou', (ev) => {
    hud.registrar(t('log.invocou', { dono: nome(ev.donoId), alvo: nome(ev.id) }));
  });
  // Marco 45 (16/11/2026, D-182): a regra que o chefe de Filo põe na tela (a máscara do Rei, o pecado do Hierofante).
  bus.on('regraDoChefe', (ev) => {
    const texto = t(`chefe.regra.${ev.regra}` as ChaveTexto, { nome: nome(ev.id) });
    hud.registrar(texto);
    o.aviso(texto);
  });
  bus.on('dominou', (ev) => {
    hud.registrar(t('log.dominou', { alvo: nome(ev.id), dono: nome(ev.donoId) }), ev.donoId === idLocal || ev.id === idLocal);
  });
  bus.on('armadilhaDisparou', (ev) => {
    if (ev.alvoId === idLocal || ev.donoId === idLocal) hud.registrar(t(ev.protegido ? 'log.armadilhaProtegida' : 'log.armadilha', { alvo: nome(ev.alvoId) }), true);
  });
  bus.on('efeitoResultado', (ev) => {
    const alvo = posicao(ev.alvoId);
    if (!alvo) return;
    // Marco 48 (20/11/2026, D-193): o dano do elemento além do golpe sai como reação; o tique, na cor do elemento.
    const prefs = o.preferencias();
    if (prefs.numerosDano && ev.dano > 0) {
      if (ev.tipo === 'dano_direto') numeros.mostrar(String(ev.dano), 'reacao', alvo.x, alvo.y, o.agora(), ESCALONAMENTO_MS);
      else numeros.mostrar(String(ev.dano), 'estado', alvo.x, alvo.y, o.agora(), 0, o.corDoEstado?.(ev.tipo) ?? undefined);
    }
    if (prefs.numerosCura && ev.cura > 0) numeros.mostrar(`+${ev.cura}`, 'cura', alvo.x, alvo.y, o.agora());
    if (ev.mana > 0) numeros.mostrar(`+${ev.mana}`, 'recurso', alvo.x, alvo.y, o.agora(), ESCALONAMENTO_MS);
  });
  bus.on('morreu', (ev) => {
    hud.registrar(t('log.morreu', { alvo: nome(ev.id) }));
    if (ev.id === idLocal) vibrar([100, 50, 100, 50, 100]);
  });
  bus.on('xpGanho', (ev) => {
    if (ev.id !== idLocal) return;
    hud.registrar(t('log.xp', { xp: ev.xp }));
    // Marco 53 (22/11/2026, D-203): o XP sobe do personagem ao pegar, como o ouro (antes, só no registro).
    const eu = posicao(ev.id);
    if (eu && ev.xp > 0) numeros.mostrar(t('numeros.xp', { xp: ev.xp }), 'xp', eu.x, eu.y - 0.3, o.agora(), ESCALONAMENTO_MS);
  });
  bus.on('surgiu', (ev) => {
    hud.registrar(t('log.surgiu', { alvo: nome(ev.id) }));
  });
  const nomeItem = (id: string | null) => (id ? (o.itens.get(id)?.nome ?? id) : '?');
  bus.on('coletou', (ev) => {
    // 16/11/2026 (D-184): a luz de XP já aparece no registro pelo `xpGanho`.
    if (ev.tipo === 'orbe_xp') return;
    if (ev.tipo === 'orbe_efeito') {
      if (ev.id === idLocal) hud.registrar(t('log.orbeEfeito'), true);
      return;
    }
    if (ev.tipo === 'item') {
      if (ev.id !== idLocal) return;
      if (ev.aprendeuReceita) return;
      const texto = t('log.pegouItem', { item: ev.ganho > 1 ? `${nomeItem(ev.itemId)} ×${ev.ganho}` : nomeItem(ev.itemId) });
      hud.registrar(texto);
      o.aviso(texto);
      return;
    }
    if (ev.tipo === 'ouro') {
      const quem = posicao(ev.id);
      if (quem) numeros.mostrar(`+${ev.ganho}`, 'ouro', quem.x, quem.y, o.agora());
      if (ev.id === idLocal) hud.registrar(t('log.ouro', { ouro: ev.ganho }));
      return;
    }
    const quem = posicao(ev.id);
    if (quem && (ev.tipo !== 'orbe_hp' || o.preferencias().numerosCura)) numeros.mostrar(`+${ev.ganho}`, ev.tipo === 'orbe_hp' ? 'cura' : 'recurso', quem.x, quem.y, o.agora());
    if (ev.id === idLocal) hud.registrar(t(ev.tipo === 'orbe_hp' ? 'log.orbeHp' : 'log.orbeRecurso', { ganho: ev.ganho }));
  });
  // Marco 23 (D-093): o básico muda com a arma (de outra família, o da arma; de volta, o da classe). Conferido a cada
  // quadro (desequipar não tem evento próprio): só avisa quando muda.
  let basicoAntes = estado().entidades.find((e) => e.id === idLocal)?.ataqueBasico;
  const avisarBasico = () => {
    const eu = estado().entidades.find((e) => e.id === idLocal);
    if (!eu || eu.ataqueBasico === basicoAntes) return;
    basicoAntes = eu.ataqueBasico;
    const texto = t('log.basicoDaArma', { nome: o.nomeDaHabilidade?.(eu.ataqueBasico) ?? eu.ataqueBasico });
    hud.registrar(texto);
    o.aviso(texto);
  };
  bus.on('equipou', (ev) => {
    if (ev.id === idLocal) hud.registrar(t('log.equipou', { item: nomeItem(ev.itemId) }));
  });
  // Os números da poção vêm do `efeitoResultado` (mesmo dispatcher, marco 8A).
  bus.on('receitaAprendida', (ev) => {
    if (ev.id !== idLocal) return;
    const texto = 'Receita aprendida · ' + nomeItem(ev.itemId);
    hud.registrar(texto, true);
    o.aviso(texto);
  });
  bus.on('coletado', (ev) => {
    if (ev.id === idLocal) o.aviso('+' + String(ev.qtd) + ' ' + nomeItem(ev.itemId));
  });
  bus.on('usouItem', (ev) => {
    if (ev.id === idLocal) hud.registrar(t('log.usou', { item: nomeItem(ev.itemId) }));
  });
  bus.on('itemRecusado', (ev) => {
    if (ev.id !== idLocal) return;
    vibrar([50, 30, 50]);
    const texto = t(`item.${ev.motivo}` as const);
    hud.registrar(texto);
    o.aviso(texto);
  });
  bus.on('interacaoIniciada', (ev) => {
    if (ev.id === idLocal && ev.tipo === 'bau') hud.registrar(t('log.bauAbrindo'), true);
    if (ev.id === idLocal && ev.tipo === 'desarme') hud.registrar(t('log.desarmando'), true);
  });
  // Marco 18 (D-068): o estudo de habilidades.
  const nomeHab = (id: string) => o.nomeHabilidade?.(id) ?? id;
  // Marco 52 (21/11/2026, D-198): o nível de raridade que a transmutação deu.
  bus.on('fusaoFalhou', (ev) => {
    if (ev.id !== idLocal) return;
    const texto = t('alquimia.falhou');
    hud.registrar(texto);
    o.aviso(texto);
  });
  bus.on('fusaoCriada', (ev) => {
    if (ev.id !== idLocal) return;
    hud.registrar(ev.melhorou ? t('log.fusaoRaridade', { nome: nomeHab(ev.habilidadeId), n: ev.raridade }) : t('log.fusaoSemMelhora', { nome: nomeHab(ev.habilidadeId), n: ev.raridade }), true);
  });
  bus.on('estudoIniciado', (ev) => {
    if (ev.id === idLocal) hud.registrar(t('log.estudoIniciado', { nome: nomeHab(ev.habilidadeId), tempo: duracaoLegivel(ev.totalTicks * DT_MS) }), true);
  });
  // Marco 24 (D-094): o livro de uma geral só libera; aprender custa um ponto.
  bus.on('habilidadeLiberada', (ev) => {
    if (ev.id === idLocal) hud.registrar(t('feedback.habilidadeLiberada', { nome: nomeHab(ev.habilidadeId) }), true);
  });
  bus.on('estudoAcelerado', (ev) => {
    if (ev.id === idLocal && ev.restanteTicks > 0) hud.registrar(t('log.estudoAcelerado', { tempo: duracaoLegivel(ev.restanteTicks * DT_MS) }), true);
  });
  bus.on('estudoConcluido', (ev) => {
    if (ev.id !== idLocal) return;
    const texto = t('log.estudoConcluido', { nome: nomeHab(ev.habilidadeId) });
    hud.registrar(texto);
    o.aviso(texto);
  });
  // Marco 18 (D-068): a Sabedoria revela e desarma armadilhas.
  bus.on('armadilhaRevelada', (ev) => {
    if (ev.id !== idLocal) return;
    hud.registrar(t('log.armadilhaRevelada'));
    o.aviso(t('log.armadilhaRevelada'));
  });
  bus.on('armadilhaDesarmada', (ev) => {
    if (ev.id !== idLocal) return;
    const texto = t(ev.sucesso ? 'log.armadilhaDesarmada' : 'log.armadilhaFalhou');
    hud.registrar(texto);
    o.aviso(texto);
  });
  bus.on('bauAberto', (ev) => {
    if (ev.id !== idLocal) return;
    const partes = ev.itens.map(nomeItem);
    if (ev.ouro > 0) partes.push(t('log.ouro', { ouro: ev.ouro }));
    const texto = partes.length > 0 ? t('log.bauAberto', { itens: partes.join(', ') }) : t('log.bauVazio');
    hud.registrar(texto);
    o.aviso(texto);
  });
  bus.on('comprou', (ev) => {
    if (ev.id === idLocal) hud.registrar(t('log.comprou', { item: nomeItem(ev.itemId), preco: ev.preco }));
  });
  bus.on('vendeu', (ev) => {
    if (ev.id === idLocal) hud.registrar(t('log.vendeu', { item: nomeItem(ev.itemId), preco: ev.preco }));
  });
  bus.on('vendaDesfeita', (ev) => {
    if (ev.id === idLocal) hud.registrar(t('log.vendaDesfeita', { item: nomeItem(ev.itemId), preco: ev.preco }));
  });
  bus.on('lojaFechada', (ev) => {
    if (ev.id !== idLocal) return;
    hud.registrar(t(ev.perigo ? 'log.lojaFechadaPerigo' : 'log.lojaFechada'));
    if (ev.perigo) o.aviso(t('log.lojaFechadaPerigo'));
  });
  // Ajuste de 16/10/2026 (D-067): buffs ofensivos armados e a carga de refúgio.
  bus.on('buffArmado', (ev) => {
    if (ev.id === idLocal) hud.registrar(t('log.buffArmado', { efeito: t(`efeito.${ev.tipo}` as ChaveTexto) }), true);
  });
  bus.on('buffAtivado', (ev) => {
    if (ev.id === idLocal) hud.registrar(t('log.buffAtivado', { efeito: t(`efeito.${ev.tipo}` as ChaveTexto) }), true);
  });
  bus.on('buffExpirou', (ev) => {
    if (ev.id === idLocal) hud.registrar(t('log.buffExpirou', { efeito: t(`efeito.${ev.tipo}` as ChaveTexto) }), true);
  });
  bus.on('refugioUsado', (ev) => {
    if (ev.id !== idLocal) return;
    hud.registrar(t('log.refugioUsado'));
    o.aviso(t('log.refugioUsado'));
  });
  // Marco 10A-3: invocações.
  bus.on('invocacaoCurou', (ev) => {
    if (ev.donoId !== idLocal || ev.cura <= 0) return;
    hud.registrar(t('log.invocacaoCurou', { alvo: nome(ev.id), cura: ev.cura }));
  });
  bus.on('explodiu', (ev) => {
    hud.registrar(t('log.explodiu', { alvo: nome(ev.id) }));
  });
  bus.on('dispensou', (ev) => {
    if (ev.id === idLocal) hud.registrar(t('log.dispensou', { n: ev.quantidade }));
  });
  // Marco 10A-2: penalidade de morte.
  bus.on('penalidadeMorte', (ev) => {
    if (ev.id !== idLocal) return;
    const texto = ev.niveis > 0 ? t('log.penalidadeNivel', { xp: ev.xp, niveis: ev.niveis, ouro: ev.ouro }) : t('log.penalidade', { xp: ev.xp, ouro: ev.ouro });
    hud.registrar(texto);
    o.aviso(texto);
  });
  // Marco 10A-1: portas.
  bus.on('saidaTrancada', (ev) => {
    if (ev.id !== idLocal) return;
    const texto = ev.motivo === 'chave' ? t('log.saidaChave') : (o.textoDoChefe?.() || t('log.saidaBoss'));
    hud.registrar(texto);
    o.aviso(texto);
  });
  bus.on('saidaDestrancada', () => {
    const texto = t('log.saidaAberta');
    hud.registrar(texto);
    o.aviso(texto);
  });
  bus.on('teleportou', (ev) => {
    if (ev.id === idLocal) hud.registrar(t('log.teleportou', { numero: ev.numero }), true);
  });
  bus.on('subiuNivel', (ev) => {
    if (ev.id !== idLocal) return;
    vibrar([60, 40, 120]);
    const texto = t('aviso.nivel', { nivel: ev.nivel });
    hud.registrar(texto);
    o.aviso(texto);
  });
  bus.on('iaNotou', (ev) => {
    if (ev.alvoId === idLocal) hud.registrar(t('log.notou', { inimigo: nome(ev.id) }));
  });
  bus.on('caminhoFalhou', (ev) => {
    if (ev.id === idLocal) vibrar([50, 30, 50]);
  });

  // Registra os nomes iniciais.
  for (const e of estado().entidades) nome(e.id);
  return { impactos: () => impactos, conferirBasico: avisarBasico };
}

/** Marco 48 (20/11/2026, D-193): o sangramento não tem elemento, mas tem cor. */
const COR_SANGRANDO = 0xe0524a;

/**
 * Marco 48 (20/11/2026, D-193): a cor do número do tique, a do elemento do estado (data/elementos.json), clareada
 * para ler sobre o chão escuro (as trevas, roxo fundo, sumiam).
 */
export function corDoNumeroDoEstado(ctx: Pick<ContextoSimulacao, 'conteudo'>, tipo: TipoEfeito): number | null {
  if (tipo === 'marca_runica') return Number.parseInt(REGISTRO_EFEITOS.marca_runica.cor.slice(1), 16);
  if (tipo === 'sangrando') return COR_SANGRANDO;
  const el = elementoDoEstado(ctx, tipo);
  const def = el ? ctx.conteudo.elementos.get(el) : undefined;
  if (!def) return null;
  const c = Number.parseInt(def.cor.slice(1), 16);
  const clarear = (v: number) => Math.round(v + (255 - v) * 0.3);
  return (clarear((c >> 16) & 0xff) << 16) | (clarear((c >> 8) & 0xff) << 8) | clarear(c & 0xff);
}
