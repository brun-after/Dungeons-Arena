import type { Entidade } from '../../entities/entidade';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { lancaDoMago } from '../../combat/mago';
import { celulaOcupada, chebyshev } from '../../combat/geometria';
import { formulaDe, idFormula } from '../../combat/alquimista/tipos';
import { recargaRestante } from '../../combat/acao';
import { ehPlantado, pecasDoDono } from '../../combat/artifice/estado';
import { ticksDe } from '../../core/tempo';
import { praticas, type Pratica } from './iniciais';

export interface Orientacao {
  indice: number;
  texto: string;
  controle: string | null;
  concluida: boolean;
  aviso?: string;
}

// Entrada por teclado, toque e mouse converge nos mesmos eventos. O guia nunca emite comandos.
export function criarPratica(id: Pratica, local: string) {
  const aula = praticas[id];
  const habilidade = aula.treino[0];
  let presa: { id: string; ate: number } | undefined;
  const acertos = new Set<number>();
  let ultimaAcao: number | undefined;
  let inicio = -1;
  let aviso = '';
  let ate = -1;
  let entrou = false;
  /** Quantas pontas a Flecha herdeira deixou na corda. */
  let cargas = 0;
  let viuBomba = false;
  let viuNucleo = false;
  let plantou = false;
  let terminou = '';

  function observar(e: EventoSimulacao) {
    if (id === 'emboscada' && inicio >= 0) {
      if (e.t === 'efeitoAplicado' && e.origemId === local && e.habilidadeId === habilidade && e.tipo === 'definhando') {
        presa = { id:e.alvoId, ate:e.ateTick };
      }
      if (e.t === 'impacto' && e.fonteId === local && e.habilidadeId === 'ceifa_de_almas' &&
          presa?.id === e.alvoId && e.tick < presa.ate && !e.falha && !e.imune && !e.absorveu) {
        terminou = aula.resultado;
      }
    }
    if (e.t === 'impacto' && e.fonteId === local && e.habilidadeId === habilidade && inicio >= 0) {
      if (!e.falha && !e.imune && !e.absorveu) acertos.add(e.acaoId);
      else {
        aviso = 'O alvo evitou o golpe. Tente outra vez quando a habilidade estiver pronta.';
        ate = e.tick + ticksDe(3000);
      }
    }
    if (e.t === 'acaoIniciada' && e.atorId === local && e.habilidadeId === habilidade) {
      ultimaAcao = e.acaoId;
      inicio = e.tick;
      aviso = '';
    }
    if (e.t === 'acaoCancelada' && e.atorId === local && e.acaoId === ultimaAcao) {
      aviso = 'O preparo foi interrompido. Tente de novo.';
      ate = e.tick + ticksDe(3000);
    }
    if (e.t === 'acaoRecusada' && e.atorId === local && (e.habilidadeId === habilidade || (id === 'emboscada' && e.habilidadeId === 'ceifa_de_almas'))) {
      aviso = e.motivo === 'recurso' ? 'Confira a vida e a mana antes de tentar de novo.'
        : e.motivo === 'recarga' ? 'Aguarde a recarga no botão.'
        : e.motivo === 'sem_alvo' || e.motivo === 'fora_de_alcance' ? 'Escolha um inimigo mais perto e sem obstáculos.'
        : 'Aguarde o fim da ação atual e tente de novo.';
      ate = e.tick + ticksDe(3000);
    }
  }

  function orientar(s: EstadoJogo, j: Entidade): Orientacao {
    const concluir = (texto: string = aula.resultado): Orientacao => {
      terminou = texto;
      return { indice:aula.passos.length, texto, controle:null, concluida:true };
    };
    if (terminou) return concluir(terminou);
    function passo(indice: number, controle: string | null = habilidade, dica = ''): Orientacao {
      const texto = aula.passos[indice];
      if (!texto) throw new Error('Passo inválido em ' + id);
      const nota = (ate >= s.tick ? aviso : '') || dica;
      return { indice, texto, controle, concluida:false, ...(nota && { aviso:nota }) };
    }
    const selecionado = j.alvoSelecionado && buscarEntidade(s,j.alvoSelecionado);
    const alvo = selecionado && !selecionado.morto ? selecionado : null;
    const distancia = alvo ? chebyshev(celulaOcupada(j),celulaOcupada(alvo)) : Infinity;
    const mira = alvo ? 1 : 0;
    const preparando = j.acao?.habilidadeId === habilidade;
    const recarga = recargaRestante(s,local,habilidade) > 0;
    const aguarde = preparando ? 'Aguarde o lançamento.' : recarga ? 'Aguarde a recarga ou use Simular.' : '';

    switch (id) {
      case 'emboscada': {
        const inimigo = presa && buscarEntidade(s,presa.id);
        if (inimigo && !inimigo.morto && inimigo.efeitos.some(e => e.tipo === 'definhando' && e.origemId === local && e.ateTick > s.tick)) {
          return passo(2,'ceifa_de_almas',alvo !== inimigo ? 'Volte a selecionar o inimigo atingido pela Seta.' : '');
        }
        if (inicio >= 0 && s.tick - inicio < ticksDe(3000)) return passo(1,null,'Aguarde o impacto.');
        return passo(mira,habilidade,aguarde || (presa ? 'A janela acabou. Tente novamente com uma nova Seta.' : ''));
      }
      case 'dardo_funesto':
        if (acertos.size >= 2) return concluir();
        if (ultimaAcao !== undefined && !acertos.has(ultimaAcao)) {
          if (s.tick - inicio < ticksDe(3000)) return passo(acertos.size ? 2 : 1, null, 'Aguarde o impacto.');
          return passo(acertos.size ? 2 : mira,id,recarga ? aguarde : 'A Seta não acertou. Se os servos derrubaram a presa, escolha outra com mais vida.');
        }
        return passo(acertos.size ? 2 : mira,id,aguarde || (distancia > 6 && alvo ? 'Chegue a até seis células antes de disparar.' : ''));
      case 'ceifa_de_almas':
      case 'redemoinho':
      case 'investida_de_escudo': {
        if (acertos.size) return concluir();
        const alcance = id === 'ceifa_de_almas' ? 4 : id === 'redemoinho' ? 1 : 2;
        return passo(distancia <= alcance || preparando ? 2 : mira, id, aguarde);
      }
      case 'forma_lobo':
      case 'forma_urso': {
        const animal = id === 'forma_lobo' ? 'lobo' : 'urso';
        if (j.formaCorpo === animal || j.formaDoador === animal) {
          entrou = true;
          return passo(2,id,j.formaDoador ? 'Na quimera, tocar de novo remove somente essa parte.' : '');
        }
        if (entrou) return concluir();
        return passo(mira,id,j.formaCorpo ? 'Você está em outra forma. Ativar esta cria uma quimera.' : aguarde);
      }
      case 'flecha_perfurante':
        if (j.miraPrecisao) return passo(2);
        if (j.flechasProntas?.some(f => f.id === id)) {
          entrou = true;
          return passo(3, j.autoAtaque ? null : 'basico', j.autoAtaque ? '' : 'Ligue o ataque básico no botão destacado.');
        }
        if (entrou || acertos.size) return concluir();
        return passo(mira,id,aguarde);
      case 'flecha_herdeira': {
        // 26/12/2026 (D-251): primeiro a skill que dá o elemento, depois a flecha que o copia.
        const pronta = j.flechasProntas?.find(f => f.id === id);
        if (pronta && (!entrou || pronta.restantes >= cargas)) {
          entrou = true;
          cargas = pronta.restantes;
          return passo(2, j.autoAtaque ? null : 'basico', j.autoAtaque ? '' : 'Ligue o ataque básico no botão destacado.');
        }
        if (entrou) return concluir();
        return acertos.size ? passo(1, id, j.miraPrecisao ? 'Solte para atirar.' : '') : passo(0, habilidade, aguarde);
      }
      case 'chuva_de_flechas':
        if (acertos.size) return concluir();
        if (j.miraChuva) return passo(2);
        if (inicio >= 0 && s.tick - inicio < ticksDe(1700)) return passo(2,null,'Aguarde a queda das flechas.');
        return passo(mira,id,aguarde);
      case 'forja_de_auras': {
        const forja = s.encantos?.find(c => c.tipo === 'forja' && c.donoId === local && c.ateTick > s.tick && c.chave.startsWith(id));
        if (forja?.tipo !== 'forja') return passo(mira,id,aguarde);
        if (forja.despertos.length) return concluir();
        if (Math.hypot(j.x-forja.x,j.y-forja.y) > forja.raio) return passo(2,null);
        const fogo = j.habilidades.find(h => h === 'projetil_fogo' || h === 'bola_de_fogo');
        return passo(3,fogo ?? 'projetil_fogo');
      }
      case 'olho_do_ciclone': {
        const meus = s.encantos?.filter(c => c.donoId === local && c.ateTick > s.tick && c.chave.startsWith(id));
        if (meus?.some(c => c.tipo === 'tornado')) return concluir();
        const olho = meus?.find(c => c.tipo === 'olho');
        if (!olho) return passo(mira,id,aguarde);
        if (Math.hypot(j.x-olho.x,j.y-olho.y) > olho.raio) return passo(2,null);
        const primeira = olho.marcas[0];
        if (!primeira) return passo(3,'forja_de_auras');
        return primeira.elemento === 'fogo' ? passo(3,'forja_de_auras') : passo(4,'projetil_fogo');
      }
      case 'lanca_errante': {
        const lanca = lancaDoMago(s,j);
        if (lanca?.manual && (lanca.fila.length || lanca.visitados.length)) return concluir();
        if (lanca?.manual) return passo(2,null);
        if (lanca && s.tick < lanca.disparo) return passo(1);
        if (lanca || acertos.size) return concluir('A Lança seguiu sozinha. Para escolher a ordem, repita a aula e toque em Guiar durante o preparo.');
        return passo(0,id,aguarde);
      }
      case 'circulo_petrificacao':
      case 'circulo_refracao': {
        const f = formulaDe(id);
        const p = j.retorta?.preparo;
        const bomba = s.bombas?.find(b => b.donoId === local && b.a === f && !b.b && !b.transportada);
        const nucleo = f === 'eter' && s.residuos?.some(r => r.donoId === local && r.a === f && !r.b && r.ateTick > s.tick);
        if (bomba) {
          viuBomba = true;
          return passo(2,'detonar');
        }
        if (nucleo) {
          viuNucleo = true;
          return passo(3,'detonar');
        }
        if (viuNucleo || viuBomba && f === 'resina') return concluir();
        if (preparando) return passo(1,null,'O frasco está saindo. Aguarde o lançamento.');
        if (p && (p.a !== f || p.b)) return passo(0,'cancelar','Use Cancelar para descartar o preparo anterior e recomeçar.');
        if (p) return passo(1,idFormula(p.a));
        return passo(0,id,aguarde);
      }
      // Marco 63 (D-239): a volta do construto, de guardado a vestido, plantado e desmontado.
      case 'construto_canhao':
      case 'construto_barreira': {
        const posta = pecasDoDono(s,local).find(p => 'construto_' + p.peca.peca === id);
        if (posta && ehPlantado(posta.portador)) {
          plantou = true;
          return passo(2);
        }
        if (posta?.portador === j) {
          if (plantou && id === 'construto_barreira') return concluir('Você vestiu a Barreira de volta, sem gastar recarga. Desmonte só quando ela estiver gasta ou quando o golpe em volta valer mais.');
          return passo(1);
        }
        if (posta) return passo(1,id,'A peça está com um aliado. Toque para trazê-la de volta.');
        return plantou ? concluir() : passo(0,id,aguarde);
      }
    }
  }
  return { observar, orientar, aula };
}
