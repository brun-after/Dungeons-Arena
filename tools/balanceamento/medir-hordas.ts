// `npm run balancear:hordas -- --classes mago,arqueiro --niveis 10,30 --tamanhos 5,7 --sementes 8 --seguidas 3 --robo estilo
// --barra cheia --campo 256x256 --chefe 64` (23/12/2026, D-237): a medida de hordas por classe, nível e tamanho, uma linha
// por combinação, e no fim o resumo de cada classe (a média dos níveis, as mortes e as horas de combate do 1 ao 100).
// O teste do balanceamento (25/12/2026): barra cheia, 8 sementes e 3 hordas seguidas, 24 hordas por ponto; `--seguidas 9`
// para julgar o que mexe na ultimate, que mal enche em 3 hordas. `--barra tipica` põe a barra das metas, com uma comum só.
// `--chefe 64` mede também o primeiro chefe (jogador no 2, chefe no 1), sempre com o robô de duelo e a barra típica.
// Sem `--campo`, o campo tem o tamanho de uma região do Mundo; "na parede" alto quer dizer que ele está pequeno.

import { CLASSES_COM_ESTILO } from '../../src/bench/bot-estilo';
import { abatesParaProximo, curvaDeXp } from '../../src/progression/curva-xp';
import { comunsDaBarra } from './barras';
import { contextoDoCenario } from './cenarios';
import { medirHordas, type MedidaDeHordas, type TipoDeRobo } from './hordas';
import { chefe, CLASSES, mediana } from './simulador';

const NIVEL_FINAL = 100;

const args = process.argv.slice(2);
const opcao = (nome: string, padrao: string) => {
  const i = args.indexOf(`--${nome}`);
  return (i >= 0 ? args[i + 1] : undefined) ?? padrao;
};
const lista = (nome: string, padrao: string) => opcao(nome, padrao).split(',');

const [largura, altura] = opcao('campo', '').split('x').map(Number);
const campo = largura && altura ? { largura, altura } : undefined;
const robo: TipoDeRobo = opcao('robo', 'estilo') === 'duelo' ? 'duelo' : 'estilo';
const cheia = opcao('barra', 'cheia') !== 'tipica';
const niveis = lista('niveis', '10,30,50,70').map(Number);
const tamanhos = lista('tamanhos', '5,7').map(Number);
const lutasDeChefe = Number(opcao('chefe', '0'));

/** As horas de luta do nível 1 ao 100, só com comuns do próprio nível, no ritmo medido (em linha reta entre os níveis). */
function horasAteOFim(ritmo: readonly { nivel: number; porMin: number }[]): number {
  const pontos = [...ritmo].sort((a, b) => a.nivel - b.nivel);
  const em = (nivel: number) => {
    const acima = pontos.findIndex((p) => p.nivel >= nivel);
    const b = pontos[acima < 0 ? pontos.length - 1 : acima];
    const a = pontos[acima <= 0 ? (acima < 0 ? pontos.length - 1 : 0) : acima - 1];
    if (!a || !b) return NaN;
    return a === b ? a.porMin : a.porMin + ((b.porMin - a.porMin) * (nivel - a.nivel)) / (b.nivel - a.nivel);
  };
  const curva = curvaDeXp(contextoDoCenario('mundo'));
  let minutos = 0;
  for (let n = 1; n < NIVEL_FINAL; n++) minutos += abatesParaProximo(n, curva) / em(n);
  return minutos / 60;
}

function linhaDoChefe(classe: string): string {
  const lutas = Array.from({ length: lutasDeChefe }, (_, i) => chefe(classe, 2, 1000 + i * 7919, 1, 'normal', 1));
  const ganhas = lutas.filter((l) => l.venceu);
  return `primeiro chefe ${mediana(ganhas.map((l) => l.tempoS)).toFixed(1)} s, ${lutas.length - ganhas.length}/${lutas.length} derrotas`;
}

const resumo: string[] = [];
for (const classe of lista('classes', (robo === 'estilo' ? CLASSES_COM_ESTILO : CLASSES).join(','))) {
  const comuns = cheia ? comunsDaBarra(classe) : undefined;
  const medidas: { nivel: number; tamanho: number; m: MedidaDeHordas }[] = [];
  for (const nivel of niveis) {
    for (const tamanho of tamanhos) {
      const m = medirHordas({ classe, nivel, tamanho, robo, ...(campo && { campo }), ...(comuns && { comuns }), sementes: Number(opcao('sementes', '8')), seguidas: Number(opcao('seguidas', '3')) });
      medidas.push({ nivel, tamanho, m });
      const usos = Object.entries(m.movimentos).map(([id, n]) => `${id} ${((60 * n) / m.segundos).toFixed(1)}`).join(', ');
      console.log([
        robo, classe, `nível ${nivel}`, `horda ${tamanho}`, `${m.abatesPorMin.toFixed(1)} abates/min`, `${m.mortes}/${m.hordas} mortes`,
        `dano/s ${m.danoPorS.toFixed(0)}`, `servos ${m.dosServosPct.toFixed(0)}%`, `recebido/s ${m.recebidoPorS.toFixed(0)}`, `na parede ${m.naParedePct.toFixed(0)}%`,
        `por minuto: ultimate ${((60 * m.ultimates) / m.segundos).toFixed(1)}, ${usos || 'nenhum movimento'}`,
      ].join('\t'));
    }
  }
  const porTamanho = tamanhos.map((t) => {
    const ritmo = medidas.filter((x) => x.tamanho === t).map((x) => ({ nivel: x.nivel, porMin: x.m.abatesPorMin }));
    return `horda ${t}: ${(ritmo.reduce((s, x) => s + x.porMin, 0) / ritmo.length).toFixed(1)} abates/min, ${horasAteOFim(ritmo).toFixed(0)} h`;
  });
  const mortes = medidas.reduce((s, x) => s + x.m.mortes, 0);
  const hordas = medidas.reduce((s, x) => s + x.m.hordas, 0);
  resumo.push(['resumo', classe, ...porTamanho, `${mortes}/${hordas} mortes`, ...(lutasDeChefe > 0 ? [linhaDoChefe(classe)] : [])].join('\t'));
}
console.log(resumo.join('\n'));
