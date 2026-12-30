// Comparação pareada. Execute com node --import tsx tools/balanceamento/encontros.ts <arquivo.jsonl> [sementes].
import { appendFileSync, writeFileSync } from 'node:fs';
import { BotDeEstilo, CLASSES_COM_ESTILO } from '../../src/bench/bot-estilo';
import { criarRng, inteiro } from '../../src/core/rng';
import type { Entidade } from '../../src/entities/entidade';
import { carregarFase } from '../../src/world/fase';
import { comunsDaBarra } from './barras';
import { BotDeDuelo, contextoDoCenario, inimigo, jogadorTipico, mundo, TICKS_POR_S as hz } from './cenarios';
import { equipar } from './simulador';

const arquivo = process.argv[2];
const n = Number(process.argv[3] ?? 6);
if (!arquivo || !Number.isInteger(n) || n < 1) throw Error('Informe arquivo e número positivo de sementes');
writeFileSync(arquivo, '', { flag: 'wx' });
const largura = 112;
const borda = '#'.repeat(largura);
const campo = carregarFase({ id: 'horda', nome: 'Horda', ordem: 1, tipo: 'campanha',
  mapa: [borda, ...Array<string>(largura - 2).fill('#' + '.'.repeat(largura - 2) + '#'), borda], spawns: [{ x: 2, y: 2 }] });
const fauna = ['troll', 'arremessador', 'obelisco_vigia', 'orc', 'esqueleto', 'cultista', 'vampiro'];
function medir(classe: string, s: number, alvo: string, nivel: number, adversario: number, estilo: boolean) {
  const horda = alvo === 'horda';
  const base = contextoDoCenario('mundo');
  const ctx = horda ? { ...base, fase: { ...campo, exterior: true } } : base;
  const j = jogadorTipico(ctx, classe, nivel, 'j1', horda ? 56 : 4, horda ? 56 : 9, comunsDaBarra(classe));
  equipar('raro')(j, ctx);
  j.hp = j.hpMax;
  j.mana = j.manaMax;
  const rng = criarRng(84 + s * 131);
  const grupo: Entidade[] = [];
  if (horda) for (let i = 0; i < 7; i++) {
    let x: number, y: number;
    do {
      x = 65 + inteiro(rng, -7, 7);
      y = 56 + inteiro(rng, -7, 7);
    } while (grupo.some(o => Math.max(Math.abs(o.x - x), Math.abs(o.y - y)) < 2));
    const especie = fauna[inteiro(rng, 0, fauna.length - 1)];
    if (!especie) throw Error('Fauna vazia');
    grupo.push(inimigo(ctx, especie, adversario, 'h' + String(i), x, y));
  } else grupo.push(inimigo(ctx, alvo, adversario, 'i1', 9, 9));
  for (const e of grupo) e.xpBase = 0;
  const m = mundo(ctx, 1000 + s * 7919, [j, ...grupo]);
  m.bots.push(estilo ? new BotDeEstilo(j.id) : new BotDeDuelo(j.id, true, false, false));
  let menor = j.hpMax;
  const chefe = horda ? undefined : grupo[0];
  let inicio: number | undefined, primeiroSegundo = 0, maiorPico = 0;
  let anterior = chefe?.hpMax ?? 0;
  m.rodar(45 * hz, () => {
    if (chefe && chefe.hp < anterior) {
      inicio ??= m.estado.tick;
      maiorPico = Math.max(maiorPico, anterior - Math.max(0, chefe.hp));
      if (m.estado.tick - inicio < hz) primeiroSegundo += anterior - Math.max(0, chefe.hp);
    }
    if (chefe) anterior = chefe.hp;
    menor = Math.min(menor, j.hp);
    return j.hp <= 0 || grupo.every(e => e.hp <= 0);
  });
  const ids = new Set(grupo.map(e => e.id));
  const primeiro = m.eventos.find(e => (e.t === 'impacto' || e.t === 'efeitoResultado') && ids.has(e.alvoId) && e.dano > 0);
  const abates = grupo.filter(e => e.hp <= 0).length;
  const resultado = j.hp <= 0 ? 'morte' : abates === grupo.length ? 'vitoria' : 'limite';
  const segundos = (t: number) => Math.round(t * 100 / hz) / 100;
  return { classe, s, alvo, nivel, adversario, robo: estilo ? 'estilo' : 'direto', resultado, abates,
    tempo: segundos(m.estado.tick), combate: primeiro ? segundos(m.estado.tick - primeiro.tick) : null,
    vidaMinPct: Math.round(100 * Math.max(0, Math.min(j.hp, menor)) / j.hpMax),
    manaFinalPct: Math.round(100 * j.mana / Math.max(1, j.manaMax)),
    perda1s: chefe ? Math.round(100 * primeiroSegundo / chefe.hpMax) : null,
    picoTick: chefe ? Math.round(100 * maiorPico / chefe.hpMax) : null,
    acoesChefe: chefe ? m.eventos.filter(e => e.t === 'acaoIniciada' && e.atorId === chefe.id).length : null,
    zona: m.eventos.some(e => e.t === 'zonaDoChefe'),
    acoes: m.eventos.filter(e => e.t === 'acaoIniciada' && e.atorId === j.id).length };
}
for (let s = 0; s < n; s++) for (const c of CLASSES_COM_ESTILO) {
  for (const r of [
    medir(c, s, 'horda', 30, 50, false), medir(c, s, 'horda', 30, 50, true),
    medir(c, s, 'horda', 30, 30, true), medir(c, s, 'rei_goblin', 40, 40, true),
    medir(c, s, 'rei_goblin', 40, 60, true), medir(c, s, 'dragao_gelo', 40, 60, true),
    medir(c, s, 'rei_goblin', 40, 60, false), medir(c, s, 'dragao_gelo', 40, 60, false),
  ]) appendFileSync(arquivo, JSON.stringify(r) + '\n');
  console.log(s, c);
}
