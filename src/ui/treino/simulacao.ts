import { formulaDe } from '../../combat/alquimista/tipos';
import { defenderAcampamento } from '../../mundo/saques';
import { diaDoCiclo } from '../../mundo/ciclo';
import { SELOS, VIDA_DO_SELO, type Selo } from '../../mundo/selos';
import { novoObjeto } from '../../world/objeto-novo';
import { ticksDe } from '../../core/tempo';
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
  selo?: { tipo: Selo; grau: number };
  jogador: Entidade;
  criatura?: { preset: PresetInimigo; nivel: number };
}

export function contextoTreino({ balance, conteudo }: ContextoSimulacao): ContextoSimulacao {
  const mapa = ['############', ...Array<string>(10).fill('#..........#'), '############'];
  const fase = carregarFase({ id: 'treino', nome: 'Demonstração', ordem: 1, tipo: 'campanha', mapa, spawns: [{ x: 1, y: 1 }] });
  return { fase, balance, conteudo, modo: modoPorId(conteudo, 'campanha') };
}

/** Um combate descartável. Não usa o estado, o relógio, os comandos nem o barramento da partida. */
export function prepararGolpe(ctx: ContextoSimulacao, { id, jogador, criatura, selo }: Demonstracao) {
  const estado = criarEstado({ semente: 8, faseId: ctx.fase.id });
  // O Grimório também demonstra fórmulas que a ficha aberta não tem como equipar.
  const formula = !criatura && !selo && formulaDe(id);
  const classe = ctx.conteudo.classes.get(formula ? 'alquimista' : jogador.classeId ?? jogador.bolsa?.classeId ?? '');
  const boneco = ctx.conteudo.presets.get('espantalho');
  if (!classe || !boneco) throw new Error('Personagem indisponível.');
  const autor = criatura
    ? criarInimigo(criatura.preset, 'autor', 3, 6, ctx.balance, { nivel: criatura.nivel })
    : criarJogador(classe, 'autor', 3, 6, ctx.balance);
  if (!criatura) {
    const copia = clonarEntidade(jogador);
    if (!formula || copia.bolsa?.classeId === 'alquimista') autor.bolsa = copia.bolsa;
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
  if (selo) {
    const { tipo, grau } = selo;
    const def = SELOS[tipo];
    const alvo = criarInimigo(boneco, 'alvo', 8, 6, ctx.balance, { nivel: def.nivel });
    alvo.hpMax = alvo.hp = 200;
    autor.hpMax = 200;
    autor.hp = 100;
    if (autor.bolsa) autor.bolsa.personagemId = autor.id;
    estado.entidades.push(autor, alvo);
    const fogo = novoObjeto('treino', 'fogueira', 4, 6, { ref: 'acampamento:autor', protecao: { circulo: false, selos: [tipo] } });
    estado.objetos.push(fogo, novoObjeto('tenda', 'barraca_acampamento', 3, 4, { ref: fogo.ref ?? '' }));
    const protecao = { tipo, vida: VIDA_DO_SELO + grau, inicio: 0, ate: 60000 };
    const camp = { regiao: ctx.fase.id, x: 4, y: 6, ateMs: 60000, acesoAteMs: 0, caixa: { itens: [], ouro: 0 },
      selos: [protecao], dia: diaDoCiclo(0, ctx.balance.mundo.ciclo), circulo: 0, grau };
    const treino = { ...ctx, modo: { ...ctx.modo, acampamento: true } };
    const eventos: EventoSimulacao[] = [];
    const emSi = tipo === 'santuario' || tipo === 'eclipse';
    function avancar(ms: number, emitir: (e: EventoSimulacao) => void) {
      while (estado.tick < Math.round(ms / DT_MS)) {
        if (estado.tick % ticksDe(1000) === ticksDe(400)) {
          defenderAcampamento(estado, treino, fogo, camp, estado.tick * DT_MS, eventos);
          if (tipo === 'tempestade') iniciarAcao(estado, treino, autor, 'bola_de_fogo', alvo.id, eventos);
        }
        simular(estado, treino, [], eventos, DT_MS, true);
        for (const ev of eventos) emitir(ev);
        eventos.length = 0;
      }
      return { campos: [], circulos: [], solos: [], emArea: true, emSi, impacto: ms >= 400, recusada: false,
        efeitos: (emSi ? autor : alvo).efeitos.filter(f => f.ateTick > estado.tick), acabou: ms >= 5200 };
    }
    return { autor, alvo, estado, h: { id, nome: def.nome }, avancar, protecao };
  }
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
      if (estado.tick === Math.round(400 / DT_MS)) {
        recusada = !iniciarAcao(estado, ctx, autor, id, destino, eventos, ctx.conteudo.ultimates.has(id));
        if (autor.flechasProntas) recusada = !iniciarAcao(estado, ctx, autor, autor.ataqueBasico, alvo.id, eventos);
      }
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
    const frascos = estado.bombas ?? [];
    const residuos = estado.residuos ?? [];
    const fenomenos = estado.ultimatesAlquimicas ?? [];
    const emArea = campos.length + solos.length + circulos.length + estado.armadilhas.length +
      frascos.length + residuos.length + fenomenos.length > 0;
    const noAutor = emSi && alvo.hp === alvo.hpMax && !alvo.efeitos.length;
    const atingido = noAutor ? autor : alvo;
    const efeitos = atingido.efeitos.filter(e => e.ateTick > estado.tick);
    for (const e of [...campos, ...circulos, ...residuos, ...efeitos]) fim = Math.max(fim, e.ateTick * DT_MS + 700);
    if (frascos.length) fim = Math.max(fim,ms + 700);
    for (const u of fenomenos) fim = Math.max(fim,(u.repetir ?? u.fim)*DT_MS + 700);
    for (const solo of solos) fim = Math.max(fim, solo.proximoTick * DT_MS + 1200);
    return { campos, circulos, solos, emArea, efeitos, emSi: noAutor, impacto, recusada, acabou: recusada || ms >= Math.min(20000, fim) };
  }
  return { autor, alvo, estado, h, avancar };
}

export type Golpe = ReturnType<typeof prepararGolpe>;
