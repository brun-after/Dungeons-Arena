// O ensaio das posturas do Guerreiro no Mundo local (26/12/2026, D-254), para vê-las na luz e na escala do jogo:
//   ?bench=mundo&classe=guerreiro&postura=2[&aura=fogo]     o jogador na postura (0 ofensiva, 1 defensiva, 2 técnica)
//   `&anda=1` ele dá voltas (o rastro da técnica); `&para=N` para de andar depois de N tiques
//   `&auras=fisico,fogo,gelo`   um Guerreiro com cada elemento, na mesma postura
//   `&golpe=redemoinho,brado`   as habilidades de classe em sequência, com bonecos em volta; `&golpe=basico` só os básicos
//   `&alvo=goblin` troca os bonecos por esse inimigo parado, e `&vida=30` deixa os alvos com essa parte da vida (o Decreto)
//   `&apaga=1` o efeito da postura acaba em dois segundos; `&ira=1` com o Frenesi; `&impulso=8` com a carga da Marcha; `&congela=N` para a simulação N tiques depois do começo

import { marcarFrenesi } from '../combat/furia';
import { marcial, type Postura } from '../combat/guerreiro/estado';
import type { ComandoDoTick } from '../core/comandos';
import type { Conteudo } from '../core/conteudo';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import { criarInimigo, criarJogador } from '../entities/fabrica';
import type { PontaElemental } from '../progression/vinculo';
import { passavel } from '../world/fase';

/** O tamanho do ciclo de cada golpe e o de uma volta de quem anda, em tiques. */
const CICLO = 150, VOLTA = 330;

export interface EnsaioDoGuerreiro {
  comandos: () => ComandoDoTick[];
  /** A simulação está parada neste ponto (só o desenho anda)? */
  parado: () => boolean;
}

export function ensaioDoGuerreiro(estado: EstadoJogo, ctx: ContextoSimulacao, conteudo: Conteudo, jogador: Entidade, params: URLSearchParams): EnsaioDoGuerreiro | null {
  const lista = (nome: string) => (params.get(nome) ?? '').split(',').filter(Boolean);
  const classe = conteudo.classes.get('guerreiro'), boneco = conteudo.presets.get(params.get('alvo') ?? 'boneco');
  const golpes = lista('golpe'), n = Number(params.get('postura') ?? 0);
  if (!classe || !boneco || jogador.classeId !== 'guerreiro' || (!params.has('postura') && !golpes.length)) return null;
  const postura: Postura = n === 1 || n === 2 ? n : 0;
  const elemento = (id: string | null): PontaElemental => (id && conteudo.elementos.has(id as never) ? (id as PontaElemental) : 'fisico');
  const anda = params.get('anda') === '1', para = Number(params.get('para') ?? 0), congela = Number(params.get('congela') ?? 0);
  const impulso = Number(params.get('impulso') ?? 0), ira = params.get('ira') === '1', apaga = params.get('apaga') === '1', inicio = estado.tick, vida = Number(params.get('vida') ?? 100) / 100;
  const gente: { e: Entidade; aura: PontaElemental }[] = [{ e: jogador, aura: elemento(params.get('aura')) }];
  // Uma fila de lado na tela (a câmera olha a diagonal).
  for (const [i, id] of lista('auras').entries()) {
    const passo = (i % 2 ? 1 : -1) * (2 + 2 * Math.floor(i / 2)), x = jogador.x + passo, y = jogador.y - passo;
    if (!passavel(ctx.fase, x, y)) continue;
    const e = criarJogador(classe, `ensaio-postura-${id}`, x, y, ctx.balance);
    e.controlador = 'remoto';
    e.grupo = jogador.grupo = 'ensaio';
    estado.entidades.push(e);
    gente.push({ e, aura: elemento(id) });
  }
  const lugares: { m: Entidade; x: number; y: number }[] = [];
  if (golpes.length) for (const [k, { e }] of gente.entries()) for (const [i, [dx, dy]] of ([[1, 0], [2, 1], [0, 2]] as const).entries()) {
    const x = e.x + dx, y = e.y + dy;
    if ((k > 0 && i > 0) || !passavel(ctx.fase, x, y)) continue;
    const m = criarInimigo(boneco, `alvo-${k}-${i}`, x, y, ctx.balance, { nivel: 3 });
    m.controlador = 'remoto';
    m.hpMax = m.hp = 1_000_000;
    estado.entidades.push(m);
    lugares.push({ m, x, y });
  }
  for (const id of golpes) if (id !== 'basico') for (const { e } of gente) if (!e.habilidades.includes(id)) e.habilidades.push(id);
  const casa = gente.map(({ e }) => ({ x: e.x, y: e.y }));
  const manter = (t: number) => {
    for (const { m, x, y } of lugares) Object.assign(m, { x, y, px: x, py: y, hp: m.hpMax * vida, efeitos: [] });
    for (const { e, aura } of gente) {
      // O efeito fica aceso o ensaio inteiro (`&apaga=1` deixa acabar depois de dois segundos).
      Object.assign(marcial(e), { postura, aura, proxima: aura, efeitoDesde: inicio, efeitoAte: apaga ? inicio + 120 : estado.tick + 600 });
      Object.assign(e, { hpMax: 5000, hp: 5000, mana: e.manaMax });
      if (impulso) Object.assign(marcial(e), { impulso, desde: estado.tick, dx: Math.SQRT1_2, dy: -Math.SQRT1_2 });
      if (ira && t % CICLO === 0) marcarFrenesi(ctx, e, estado.tick);
    }
  };
  return {
    parado: () => congela > 0 && estado.tick - inicio >= congela,
    comandos: () => {
      const t = estado.tick - inicio, k = t % CICLO, golpe = golpes[Math.floor(t / CICLO) % (golpes.length || 1)];
      manter(t);
      const saida: ComandoDoTick[] = [];
      const manda = (cmd: ComandoDoTick['cmd'], e: Entidade) => saida.push({ tick: estado.tick, entidadeId: e.id, cmd });
      for (const [i, { e }] of gente.entries()) {
        const alvo = lugares.find(({ m }) => m.id === `alvo-${i}-0`)?.m;
        if (golpe === 'basico') { if (alvo && t % 6 === 5) manda({ t: 'ataqueBasico', alvo: alvo.id }, e); }
        else if (golpe && k === 1) {
          estado.recargas = {};
          const lar = casa[i];
          if (lar) Object.assign(e, { x: lar.x, y: lar.y, px: lar.x, py: lar.y });
          manda({ t: 'usarHabilidade', id: golpe, ...(alvo && { alvo: alvo.id }) }, e);
        }
        if (!anda || (para && t > para)) { if (anda && t === para + 1) manda({ t: 'mover', dir: 'parado' }, e); continue; }
        const a = (t / VOLTA) * Math.PI * 2 - Math.PI / 4;
        manda({ t: 'mover', dir: 'E', dx: Math.round(Math.cos(a) * 1000), dy: Math.round(Math.sin(a) * 1000) }, e);
      }
      return saida;
    },
  };
}
