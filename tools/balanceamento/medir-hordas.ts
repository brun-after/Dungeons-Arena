// `npm run balancear:hordas -- --classes mago,arqueiro --niveis 10,30 --tamanhos 5,7 --sementes 4 --seguidas 3 --robo estilo
// --campo 44x30` (23/12/2026, D-237): imprime a medida de hordas por classe, nível e tamanho. Uma linha por combinação.
// Sem `--campo`, o campo tem o tamanho de uma região do Mundo; "na parede" alto quer dizer que ele está pequeno.

import { medirHordas, type TipoDeRobo } from './hordas';
import { CLASSES } from './simulador';

const args = process.argv.slice(2);
const opcao = (nome: string, padrao: string) => {
  const i = args.indexOf(`--${nome}`);
  return (i >= 0 ? args[i + 1] : undefined) ?? padrao;
};
const lista = (nome: string, padrao: string) => opcao(nome, padrao).split(',');

const [largura, altura] = opcao('campo', '').split('x').map(Number);
const campo = largura && altura ? { largura, altura } : undefined;
const robo: TipoDeRobo = opcao('robo', 'estilo') === 'duelo' ? 'duelo' : 'estilo';
for (const classe of lista('classes', CLASSES.join(','))) {
  for (const nivel of lista('niveis', '10,30,50,70').map(Number)) {
    for (const tamanho of lista('tamanhos', '5,7').map(Number)) {
      const m = medirHordas({ classe, nivel, tamanho, robo, ...(campo && { campo }), sementes: Number(opcao('sementes', '4')), seguidas: Number(opcao('seguidas', '3')) });
      const usos = Object.entries(m.movimentos).map(([id, n]) => `${id} ${((60 * n) / m.segundos).toFixed(1)}`).join(', ');
      console.log([
        robo, classe, `nível ${nivel}`, `horda ${tamanho}`, `${m.abatesPorMin.toFixed(1)} abates/min`, `${m.mortes}/${m.hordas} mortes`,
        `dano/s ${m.danoPorS.toFixed(0)}`, `servos ${m.dosServosPct.toFixed(0)}%`, `recebido/s ${m.recebidoPorS.toFixed(0)}`, `na parede ${m.naParedePct.toFixed(0)}%`,
        `por minuto: ultimate ${((60 * m.ultimates) / m.segundos).toFixed(1)}, ${usos || 'nenhum movimento'}`,
      ].join('\t'));
    }
  }
}
