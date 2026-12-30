// node --import tsx tools/balanceamento/apoios.ts <arquivo.jsonl> [sementes]
import { appendFileSync, writeFileSync } from 'node:fs';
import { CLASSES_COM_ESTILO } from '../../src/bench/bot-estilo';
import { comunsDaBarra } from './barras';
import { BotDeDuelo, contextoDoCenario, inimigo, jogadorTipico, mundo, TICKS_POR_S as hz } from './cenarios';
import { equipar } from './simulador';

const arquivo = process.argv[2];
const n = Number(process.argv[3] ?? 6);
if (!arquivo || !Number.isInteger(n) || n < 1) throw Error('Informe arquivo e número positivo de sementes');
writeFileSync(arquivo, '', { flag: 'wx' });
const ctx = contextoDoCenario('mundo');
// Mesma composição de Hiemália e mesmos comandos. Só muda o desempate de alvo.
const posicoes = [
  ['orc', 8, 8], ['silente', 8, 10], ['orc', 9, 9], ['escultor_de_geada', 10, 7],
  ['prisma_polar', 10, 10], ['fiandeira_de_neve', 11, 9], ['ferrugem_branca', 10, 11],
] as const;

for (const classe of CLASSES_COM_ESTILO) {
  for (let s = 0; s < n; s++) for (const foco of ['frente', 'apoio']) {
    const j = jogadorTipico(ctx, classe, 60, 'j1', 5, 9, comunsDaBarra(classe));
    equipar('raro')(j, ctx);
    j.hp = j.hpMax;
    j.mana = j.manaMax;
    const grupo = posicoes.map(([id, x, y], i) => inimigo(ctx, id, 75, 'h' + String(i), x, y));
    for (const a of grupo) a.xpBase = 0;
    const m = mundo(ctx, 1000 + s * 7919, [j, ...grupo]);
    m.bots.push(new BotDeDuelo(j.id, true, false, true, a => Number(!!ctx.conteudo.presets.get(a.preset)?.apoio !== (foco === 'apoio'))));
    let min = j.hpMax, encantos = 0, pragas = 0;
    m.rodar(45 * hz, () => {
      min = Math.min(min, j.hp);
      if (grupo.some(a => (a.criatura?.encanto?.ate ?? 0) > m.estado.tick)) encantos++;
      if (j.efeitos.some(f => f.origemId === 'h6' && ['exposto', 'resfriado', 'definhando'].includes(f.tipo))) pragas++;
      return j.hp <= 0 || grupo.every(a => a.hp <= 0);
    });
    const curas = m.eventos.filter(ev => ev.t === 'efeitoResultado' && ev.origemId === 'h5' && ev.cura > 0).length;
    const resultado = j.hp <= 0 ? 'morte' : grupo.every(a => a.hp <= 0) ? 'vitoria' : 'limite';
    const segundos = (t: number) => Math.round(t * 100 / hz) / 100;
    appendFileSync(arquivo, JSON.stringify({ classe, s, foco, resultado, tempo: segundos(m.estado.tick),
      vidaMinPct: Math.round(100 * Math.max(0, Math.min(j.hp, min)) / j.hpMax), curas,
      segundosEncanto: segundos(encantos), segundosPraga: segundos(pragas) }) + '\n');
  }
  console.log(classe);
}
