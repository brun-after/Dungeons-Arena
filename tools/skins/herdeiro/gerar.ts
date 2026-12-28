// Esculpe a skin Herdeiro Carmesim e grava o modelo (28/12/2026, D-260): `npm run herdeiro`. Cada peça sai num processo próprio
// (escultura é só conta) e os pacotes juntam todas em src/assets/modelos/herdeiro-<medida>.bin, na medida do esqueleto do Mago
// (repouso.json). `-- --so capa,cabelo` refaz só essas; o resto vem do rascunho da última vez.
// Há duas medidas de cada peça: `cheia`, a dos retratos, e `leve`, a do jogo andando.

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { empacotar } from './pacote';
import { esculpirPeca, PECAS } from './pecas';

const RASCUNHO = join(tmpdir(), 'dungeons-herdeiro'), SAIDA = 'src/assets/modelos', MEDIDAS = ['cheia', 'leve'] as const;
const arquivo = (peca: string, medida: string) => join(RASCUNHO, `${peca}-${medida}.bin`);
const opcao = (nome: string) => { const i = process.argv.indexOf(`--${nome}`); return i < 0 ? undefined : process.argv[i + 1]; };

async function principal(): Promise<void> {
  mkdirSync(RASCUNHO, { recursive: true });
  const uma = opcao('peca'), medida = opcao('medida');
  if (uma && medida) {
    writeFileSync(arquivo(uma, medida), empacotar(esculpirPeca(uma, medida === 'leve')));
    return;
  }
  const so = opcao('so')?.split(','), medidas = MEDIDAS.filter((m) => !opcao('medidas') || opcao('medidas') === m);
  const fila = Object.keys(PECAS).flatMap((p) => medidas.map((m) => [p, m] as const)).filter(([p, m]) => !so || so.includes(p) || !existsSync(arquivo(p, m)));
  const comeco = Date.now();
  await Promise.all(Array.from({ length: Math.max(1, Math.min(6, cpus().length - 2)) }, async () => {
    for (let vez = fila.shift(); vez; vez = fila.shift()) {
      const [p, m] = vez, t = Date.now();
      await new Promise<void>((pronto, falhou) => {
        const f = spawn(process.execPath, [...process.execArgv, process.argv[1] ?? '', '--peca', p, '--medida', m], { stdio: 'inherit' });
        f.on('exit', (c) => { if (c === 0) pronto(); else falhou(new Error(`${p} (${m}) não saiu`)); });
      });
      console.log(`  ${p} (${m}): ${((Date.now() - t) / 1000).toFixed(1)} s`);
    }
  }));
  // O arquivo de cada medida: o tamanho das partes e, depois, as peças.
  for (const m of medidas) {
    const nomes = Object.keys(PECAS), partes = nomes.map((p) => readFileSync(arquivo(p, m)));
    const cabeca = new TextEncoder().encode(JSON.stringify(nomes.map((p, k) => [p, partes[k]?.length ?? 0])).padEnd(4096));
    if (cabeca.length !== 4096) throw new Error('o índice não coube');
    const pacote = gzipSync(Buffer.concat([cabeca, ...partes]), { level: 9 });
    writeFileSync(join(SAIDA, `herdeiro-${m}.bin`), pacote);
    console.log(`herdeiro-${m}.bin: ${(pacote.length / 1e6).toFixed(2)} MB (${((Date.now() - comeco) / 1000).toFixed(0)} s)`);
  }
}
void principal();
