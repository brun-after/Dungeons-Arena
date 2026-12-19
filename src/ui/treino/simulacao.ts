import type { ContextoSimulacao } from '../../core/contexto';
import { modoPorId } from '../../core/conteudo';
import { criarEstado } from '../../core/estado';
import { DT_MS } from '../../core/loop';
import { simular, type EventoSimulacao } from '../../core/simulacao';
import { criarInimigo, criarJogador } from '../../entities/fabrica';
import { clonarEntidade, type Entidade } from '../../entities/entidade';
import type { PresetInimigo } from '../../entities/presets';
import { erguer } from '../../combat/necromancia';
import { iniciarAcao } from '../../combat/acao';
import { habilidadeDoAtor } from '../../combat/perfil';
import { carregarFase } from '../../world/fase';

export interface Demonstracao {
  id: string;
  jogador: Entidade;
  criatura?: { preset: PresetInimigo; nivel: number };
}

export function contextoTreino({ balance, conteudo }: ContextoSimulacao): ContextoSimulacao {
  const mapa = ['############', ...Array<string>(10).fill('#..........#'), '############'];
  const fase = carregarFase({ id: 'treino', nome: 'Demonstração', ordem: 1, tipo: 'campanha', mapa, spawns: [{ x: 1, y: 1 }] });
  return { fase, balance, conteudo, modo: modoPorId(conteudo, 'campanha') };
}

/** Um combate descartável. Não usa o estado, o relógio, os comandos nem o barramento da partida. */
export function prepararGolpe(ctx: ContextoSimulacao, { id, jogador, criatura }: Demonstracao) {
  const estado = criarEstado({ semente: 8, faseId: ctx.fase.id });
  const classe = ctx.conteudo.classes.get(jogador.classeId ?? jogador.bolsa?.classeId ?? '');
  const boneco = ctx.conteudo.presets.get('espantalho');
  if (!classe || !boneco) throw new Error('Personagem indisponível.');
  const autor = criatura
    ? criarInimigo(criatura.preset, 'autor', 3, 6, ctx.balance, { nivel: criatura.nivel })
    : criarJogador(classe, 'autor', 3, 6, ctx.balance);
  if (!criatura) {
    const copia = clonarEntidade(jogador);
    autor.bolsa = copia.bolsa;
    autor.atributos = copia.atributos;
    autor.aparencia = copia.aparencia;
    autor.nivel = jogador.nivel;
    autor.habilidades = [id];
    if (autor.bolsa) {
      const b = autor.bolsa;
      if (!b.conhecidas.some(c => c.id === id)) b.conhecidas.push({ id, rank: 1, caminhos: [] });
      b.estudo = null;
    }
  }
  autor.autoAtaque = false;
  autor.hpMax = autor.manaMax = autor.mana = 10000;
  autor.hp = 7500;
  const h = habilidadeDoAtor(ctx, autor, id, 0);
  if (!h || h.passiva) throw new Error('Esta habilidade não tem um lançamento ativo.');
  const alcance = h.tipoArea === 'ao_redor' ? h.raioArea : h.alcanceCelulas;
  const distancia = Math.max(1, Math.min(alcance || 2, h.variacao?.multiplos ? 2 : 4));
  autor.x = autor.px = 7 - distancia;
  const alvo = criarInimigo(boneco, 'alvo', 7, 6, ctx.balance);
  if (criatura) alvo.equipe = 'jogadores';
  alvo.hpMax = alvo.hp = 100000;
  estado.entidades.push(autor, alvo);
  // As lanças partem do servo, inclusive quando a habilidade veio de um livro.
  if (h.lanca && !h.lanca.junto) erguer(estado, ctx, autor, 'servo', null, []);
  const emSi = !h.lanca && ['aliado', 'aliados', 'proprio'].includes(h.politicaAlvo);
  const destino = h.politicaAlvo === 'celula' ? { x: alvo.x, y: alvo.y } : emSi || h.lanca ? autor.id : alvo.id;
  const eventos: EventoSimulacao[] = [];
  let fim = Math.max(3400, h.conjuracaoMs + 2400 + (h.entrega?.duracaoMs ?? 0));
  let recusada = false;
  let impacto = false;
  function avancar(ms: number, emitir: (e: EventoSimulacao) => void) {
    while (estado.tick < Math.round(ms / DT_MS)) {
      if (estado.tick === Math.round(400 / DT_MS)) recusada = !iniciarAcao(estado, ctx, autor, id, destino, eventos, ctx.conteudo.ultimates.has(id));
      simular(estado, ctx, [], eventos, DT_MS, true);
      for (const e of eventos) {
        if (e.t === 'impacto' || e.t === 'efeitoAplicado') impacto = true;
        emitir(e);
      }
      eventos.length = 0;
    }
    // O veneno e a queimadura podem sobreviver à poça. Acompanhar ambos até acabarem.
    const campos = estado.camposTaticos ?? [];
    const circulos = estado.circulos ?? [];
    const solos = estado.solos ?? [];
    const emArea = campos.length + solos.length + circulos.length + estado.armadilhas.length > 0;
    const noAutor = emSi && alvo.hp === alvo.hpMax && !alvo.efeitos.length;
    const atingido = noAutor ? autor : alvo;
    const efeitos = atingido.efeitos.filter(e => e.ateTick > estado.tick);
    for (const e of [...campos, ...circulos, ...efeitos]) fim = Math.max(fim, e.ateTick * DT_MS + 700);
    for (const solo of solos) fim = Math.max(fim, solo.proximoTick * DT_MS + 1200);
    return { campos, circulos, solos, emArea, efeitos, emSi: noAutor, impacto, recusada, acabou: recusada || ms >= Math.min(20000, fim) };
  }
  return { autor, alvo, estado, h, avancar };
}

export type Golpe = ReturnType<typeof prepararGolpe>;
