import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CLASSES_COM_ESTILO } from '../../../src/bench/bot-estilo';
import { comparar, niveis } from './busca';

const [pasta, ...classes] = process.argv.slice(2);
if (!pasta || classes.some(c => !CLASSES_COM_ESTILO.includes(c))) throw Error('Informe diretório novo e, opcionalmente, IDs de classes');
mkdirSync(pasta, { recursive: true });
for (const classe of classes.length ? classes : CLASSES_COM_ESTILO) {
  for (const nivel of niveis) {
    const resultado = comparar(classe,nivel);
    const arquivo = join(pasta, classe + '-' + String(nivel) + '.json');
    writeFileSync(arquivo, JSON.stringify(resultado) + '\n', { flag: 'wx' });
    console.log(arquivo, resultado.validacao.map(v => v.lutas.filter(l => l.resultado === 'vitoria').length));
  }
}
