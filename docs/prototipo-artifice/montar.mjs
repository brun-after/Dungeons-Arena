import { build } from 'esbuild';
import path from 'node:path';
const S = import.meta.dirname, R = path.resolve(S, '../..');
await build({ entryPoints: [path.join(S, 'src/pagina.ts')], bundle: true, format: 'esm', target: 'es2022', outfile: path.join(S, 'site/construtos.js'), external: ['three', 'three/addons/*'], charset: 'utf8', minify: true, legalComments: 'none',
  define: { 'import.meta.env.DEV': 'false' }, alias: { '@vivos': path.join(R, 'src/render/vivos'), '@render': path.join(R, 'src/render') }, logLevel: 'info', tsconfigRaw: '{}' });
