import { BotDeEstilo } from '../../../src/bench/bot-estilo';
import type { Comando } from '../../../src/core/comandos';
import { criarRng, inteiro } from '../../../src/core/rng';
import type { Entidade } from '../../../src/entities/entidade';
import { subclasseDe } from '../../../src/progression/subclasses';
import type { AcaoTecnica } from '../../../src/progression/tecnicas';
import { carregarFase } from '../../../src/world/fase';
import { BotDeDuelo, contextoDoCenario, inimigo, mundo, TICKS_POR_S as hz } from '../cenarios';
import { montarFicha, type Plano } from './fichas';

export const encontros = [
  { id: 'horda30', nivel: 30, inimigos: 30 },
  { id: 'horda50', nivel: 30, inimigos: 50 },
  { id: 'rei40', nivel: 40, inimigos: 40 },
  { id: 'rei60', nivel: 40, inimigos: 60 },
  { id: 'dragao60', nivel: 40, inimigos: 60 },
  { id: 'frente75', nivel: 60, inimigos: 75 },
  { id: 'apoio75', nivel: 60, inimigos: 75 },
] as const;
export type Encontro = (typeof encontros)[number];
const base = contextoDoCenario('mundo');
const borda = '#'.repeat(112);
const campo = carregarFase({ id: 'horda', nome: 'Horda', ordem: 1, tipo: 'campanha',
  mapa: [borda, ...Array<string>(110).fill('#' + '.'.repeat(110) + '#'), borda], spawns: [{ x: 2, y: 2 }] });
const exterior = { ...base, fase: { ...campo, exterior: true } };
const fauna = ['troll', 'arremessador', 'obelisco_vigia', 'orc', 'esqueleto', 'cultista', 'vampiro'];
const hiemalia = [
  ['orc', 8, 8], ['silente', 8, 10], ['orc', 9, 9], ['escultor_de_geada', 10, 7],
  ['prisma_polar', 10, 10], ['fiandeira_de_neve', 11, 9], ['ferrugem_branca', 10, 11],
] as const;

// Mesmas posições, sorteios e distâncias dos ensaios encontros.ts e apoios.ts.
export interface Variacao {
  inimigos: number;
  direto?: boolean;
  formacao?: 'compacta' | 'aberta' | 'flancos';
}
const posicoes = {
  aberta: [[8,7],[8,11],[9,9],[10,6],[12,7],[12,10],[10,12]],
  flancos: [[8,8],[8,10],[10,9],[11,11],[9,6],[12,8],[9,12]],
} as const;
function adversarios(c: Encontro, s: number, nivel: number, formacao: Variacao['formacao']) {
  if (c.nivel === 60) return hiemalia.map(([id,x,y],i) => {
    const [a,b] = formacao && formacao !== 'compacta' ? posicoes[formacao][i] ?? [x,y] : [x,y];
    return inimigo(base,id,nivel,'h' + String(i),a,b);
  });
  if (c.nivel === 40) return [inimigo(base, c.id === 'dragao60' ? 'dragao_gelo' : 'rei_goblin', nivel,'i1',9,9)];
  const rng = criarRng(84 + s * 131);
  const grupo: Entidade[] = [];
  for (let i = 0; i < 7; i++) {
    let x: number, y: number;
    do {
      x = 65 + inteiro(rng,-7,7);
      y = 56 + inteiro(rng,-7,7);
    } while (grupo.some(o => Math.max(Math.abs(o.x - x), Math.abs(o.y - y)) < 2));
    const id = fauna[inteiro(rng,0,fauna.length - 1)];
    if (!id) throw Error('Fauna vazia');
    grupo.push(inimigo(exterior,id,nivel,'h' + String(i),x,y));
  }
  return grupo;
}

// As decisões entram como comandos normais, sujeitos a bloqueios e recargas.
function tecnica(j: Entidade, via: string, tick: number): AcaoTecnica | undefined {
  const t = j.tecnica;
  if (!t || tick >= t.pronta) {
    if (via === 'pacto_de_sangue' && j.mana === j.manaMax) return;
    if (j.hp < j.hpMax / 2 && ['mestre_de_elite','senhor_da_horda','comandante'].includes(via)) return 'segunda';
    if (['mestre_de_elite','senhor_da_horda'].includes(via) && j.mana < j.manaMax / 3) return 'terceira';
    return 'principal';
  }
  if (tick >= t.ate) return;
  if (['condensador','guardiao','ocultista'].includes(via) && t.ate - tick <= 3 * hz) return 'principal';
  return (t.carga ?? 0) >= hz ? 'principal' : undefined;
}

export function lutar(p: Plano, c: Encontro, s: number, op?: Variacao) {
  if (!op && p.nivel !== c.nivel) throw Error('Nível incompatível');
  const ctx = c.nivel === 30 ? exterior : base;
  const { j, ficha } = montarFicha(ctx, p, c.nivel === 30 ? 56 : c.nivel === 40 ? 4 : 5, c.nivel === 30 ? 56 : 9);
  const grupo = adversarios(c,s,op?.inimigos ?? c.inimigos,op?.formacao);
  for (const e of grupo) e.xpBase = 0;
  const m = mundo(ctx, 1000 + s * 7919, [j,...grupo]);
  const preferir = (e: Entidade) => !!ctx.conteudo.presets.get(e.preset)?.apoio === (c.id === 'apoio75');
  const bot = op?.direto ? new BotDeDuelo(j.id, true, false, false)
    : new BotDeEstilo(j.id, c.nivel === 60 ? preferir : undefined);
  const esp = subclasseDe(ctx, j);
  if (esp) for (const habilidade of j.habilidades) {
    if (esp.grau >= 65) m.comandar(j.id, { t: 'tecnicaEstilo', acao: 'variante', habilidade });
    if (esp.estilo.id === 'pergaminhista') m.comandar(j.id, { t: 'tecnicaEstilo', acao: 'gravar', habilidade });
  }
  m.bots.push({ id: j.id, agir(estado, contexto) {
    const cmds: Comando[] = bot.agir(estado,contexto);
    if (esp && esp.grau >= 45 && estado.tick % (hz / 4) === 0) {
      const acao = tecnica(j,esp.estilo.id,estado.tick);
      if (acao) cmds.push({ t: 'tecnicaEstilo', acao });
      if (esp.parceiro && estado.tick >= (j.tecnica?.dupla ?? 0)) cmds.push({ t: 'tecnicaEstilo', acao: 'hibrido' });
    }
    return cmds;
  } });
  let minimo = j.hp, tecnicaUsada = false, hibrida = false;
  let guarda = false, canal = false, encanto = false, praga = false, brecha = false;
  let inicio: number | undefined;
  let perda = 0;
  const chefe = c.nivel === 40 ? grupo[0] : undefined;
  const acabou = () => {
    if (op) {
      const t = m.estado.tick;
      if (chefe && chefe.hp < chefe.hpMax) {
        inicio ??= t;
        if (t - inicio < hz) perda = Math.max(perda, 1 - Math.max(0,chefe.hp) / chefe.hpMax);
      }
      guarda ||= grupo.some(e => (e.criatura?.guardaAte ?? 0) > t);
      brecha ||= grupo.some(e => (e.criatura?.brechaAte ?? 0) > t);
      if (c.nivel === 60) {
        canal ||= grupo.some(e => e.criatura?.canal);
        encanto ||= grupo.some(e => (e.criatura?.encanto?.ate ?? 0) > t);
        praga ||= j.efeitos.some(f => f.origemId === 'h6' && f.ateTick > t);
      }
    }
    minimo = Math.min(minimo, j.hp);
    tecnicaUsada ||= (j.tecnica?.pronta ?? 0) > 0;
    hibrida ||= (j.tecnica?.dupla ?? 0) > 0;
    return j.hp <= 0 || grupo.every(a => a.hp <= 0);
  };
  m.rodar(45 * hz, acabou);
  acabou();
  const abates = grupo.filter(a => a.hp <= 0).length;
  const resultado = j.hp <= 0 ? 'morte' : abates === grupo.length ? 'vitoria' : 'limite';
  const tempo = m.estado.tick / hz;
  const vidaMin = Math.max(0, minimo / j.hpMax);
  const dano = grupo.reduce((n,e) => n + 1 - Math.max(0,e.hp) / e.hpMax, 0) / grupo.length;
  const pontos = resultado === 'vitoria' ? 100 + 20 * vidaMin + 20 * (1 - tempo / 45)
    : 60 * dano + 20 * abates / grupo.length + 10 * vidaMin;
  const movimentos = new Set<string>(), usadas = new Set<string>();
  let ultimates = 0, curas = 0;
  for (const ev of m.eventos) {
    if (ev.t === 'movimentoClasse' && ev.id === j.id && ev.fase === 'inicio') movimentos.add(ev.mov);
    if (ev.t === 'acaoIniciada' && ev.atorId === j.id && j.habilidades.includes(ev.habilidadeId)) usadas.add(ev.habilidadeId);
    if (ev.t === 'ultimateUsada' && ev.id === j.id) ultimates++;
    if (c.nivel === 60 && ev.t === 'efeitoResultado' && ev.origemId === 'h5' && ev.cura > 0) curas++;
  }
  const medidas = op && {
    guarda, brecha, canal, encanto, praga, perda, mana: j.mana / Math.max(1,j.manaMax),
    zona: m.eventos.some(ev => ev.t === 'zonaDoChefe'),
    acao: m.eventos.some(ev => ev.t === 'acaoIniciada' && grupo.some(e => e.id === ev.atorId)),
  };
  return { ficha, medidas, luta: { classe: p.classe, nivel: p.nivel, encontro: c.id, s, resultado, abates, tempo, vidaMin,
    dano, pontos, movimentos: [...movimentos], usadas: [...usadas], ultimates, tecnicaUsada, hibrida, curas } };
}
export type Luta = ReturnType<typeof lutar>['luta'];
