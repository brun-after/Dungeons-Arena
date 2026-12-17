// Mede o mundo 3D com a sombra do sol ligada e desligada. A qualidade fica em alta.
// npm run bench:cena3d [-- --segundos 30 --repeticoes 3 --capturas --registrar]
// --so <cenário>[,<cenário>] restringe a seleção sem regravar a tabela.
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium, type Browser } from '@playwright/test';
import BALANCE from '../../src/data/balance.json' with { type: 'json' };
import { horaDoMundo, type FaseDoDia, type RegrasDoCiclo } from '../../src/mundo/ciclo';
import type { MedidaDaCena } from '../../src/bench/medida-quadro';

const args = process.argv.slice(2);
const valor = (nome: string, padrao: string) => {
  const i = args.indexOf(`--${nome}`);
  return i >= 0 ? (args[i + 1] ?? padrao) : padrao;
};
const SEGUNDOS = Number(valor('segundos', '30'));
const REPETICOES = Number(valor('repeticoes', '3'));
const PORTA = 4176;
/** `--dev`: usa o servidor de desenvolvimento que já está no ar (as capturas enquanto se mexe na cena). */
const DEV = args.includes('--dev');
const BASE = DEV ? 'http://localhost:5173/' : `http://localhost:${PORTA}/`;
const LARGURA = 1280;
const ALTURA = 720;
const CICLO: RegrasDoCiclo = BALANCE.mundo.ciclo;

interface Cenario {
  nome: string;
  rotulo: string;
  params: string;
  fase: FaseDoDia;
}

const CENARIOS: Cenario[] = [
  { nome: 'vila-dia', rotulo: 'Vila do Centro, dia', params: 'regiao=vila_do_centro&passeio=1', fase: 'dia' },
  { nome: 'floresta-dia', rotulo: 'Floresta Antiga, dia', params: 'regiao=floresta_antiga&passeio=1', fase: 'dia' },
  { nome: 'vila-noite', rotulo: 'Vila do Centro, noite com tocha', params: 'regiao=vila_do_centro&passeio=1&tocha=1', fase: 'noite' },
  { nome: 'vila-longe', rotulo: 'Vila do Centro, dia, zoom 0,6', params: 'regiao=vila_do_centro&passeio=1&zoom=0.6', fase: 'dia' },
  // D-221: a cena cheia (60 monstros comuns em volta do jogador).
  { nome: 'vila-cheia', rotulo: 'Vila do Centro, dia, 60 monstros', params: 'regiao=vila_do_centro&passeio=1&monstros=60', fase: 'dia' },
];

/** Os minutos de `?hora=` que põem o relógio do Mundo no meio da `fase` agora. */
function horaPara(fase: FaseDoDia): number {
  const agora = Date.now();
  for (let min = 0; min < 24 * 60; min++) {
    const h = horaDoMundo(agora + min * 60_000, CICLO);
    if (h.fase === fase && h.progresso > 0.3 && h.progresso < 0.6) return min;
  }
  return 0;
}

async function esperarServidor(): Promise<void> {
  for (let i = 0; i < 150; i++) {
    try {
      if ((await fetch(BASE)).ok) return;
    } catch {
      // Ainda subindo.
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('vite preview não respondeu');
}

async function medir(navegador: Browser, c: Cenario, extra: string): Promise<MedidaDaCena> {
  const contexto = await navegador.newContext({ viewport: { width: LARGURA, height: ALTURA } });
  const pagina = await contexto.newPage();
  await pagina.goto(`${BASE}?bench=mundo&perf=1&${c.params}&hora=${horaPara(c.fase)}&segundos=${SEGUNDOS}&finish=1&qualidade=alto${extra}`);
  await pagina.waitForSelector('body[data-bench="pronto"]', { timeout: (SEGUNDOS + 120) * 1000 });
  const r = JSON.parse((await pagina.locator('#resultado-bench').textContent()) ?? '{}') as MedidaDaCena;
  await contexto.close();
  return r;
}

const mediana = (v: number[]) => {
  const o = [...v].sort((a, b) => a - b);
  return o[Math.floor(o.length / 2)] ?? 0;
};
// 12/12/2026: `--so a,b` faz só esses cenários (e não regrava a tabela inteira).
const so = args.includes('--so') ? new Set(valor('so', '').split(',')) : null;
const br = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

async function capturar(navegador: Browser): Promise<void> {
  mkdirSync('docs/capturas/cena-3d', { recursive: true });
  for (const c of CENARIOS.filter((x) => !so || so.has(x.nome))) {
    const contexto = await navegador.newContext({ viewport: { width: LARGURA, height: ALTURA } });
    const pagina = await contexto.newPage();
    const params = c.params.replace('&passeio=1', '');
    await pagina.goto(`${BASE}?bench=mundo&${params}&hora=${horaPara(c.fase)}&segundos=3&qualidade=alto`);
    await pagina.waitForSelector('body[data-bench="pronto"]', { timeout: 120_000 });
    await pagina.evaluate(() => { document.querySelector('.resultado-bench')?.remove(); });
    await pagina.screenshot({ path: `docs/capturas/cena-3d/${c.nome}-3d.png` });
    await contexto.close();
    console.log(`captura ${c.nome} 3D`);
  }
}

let servidor: ChildProcess | null = null;
try {
  if (!DEV) servidor = spawn('npx', ['vite', 'preview', '--port', String(PORTA), '--strictPort'], { stdio: 'ignore', shell: true });
  await esperarServidor();
  // Sem janela, mas com a GPU de verdade: o Chromium sem tela usa o SwiftShader (WebGL por software) por padrão; com
  // o ANGLE no D3D11 e a GPU ligada, desenha na placa do aparelho (a página confere: `gpu` sai na medida).
  const navegador = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  if (args.includes('--capturas')) {
    await capturar(navegador);
    await navegador.close();
  } else {
    const linhas: string[] = [];
    let gpu = '';
    for (const c of CENARIOS.filter((x) => !so || so.has(x.nome))) {
      const modos = [
        { nome: '3D com sombra', extra: '' },
        { nome: '3D sem sombra', extra: '&sombra=0' },
      ];
      const porModo = new Map<string, MedidaDaCena[]>();
      for (let i = 0; i < REPETICOES; i++) {
        for (const m of modos) {
          const r = await medir(navegador, c, m.extra);
          gpu = r.gpu;
          if (/swiftshader|llvmpipe/i.test(r.gpu)) throw new Error(`a página não pegou a GPU (${r.gpu})`);
          porModo.set(m.nome, [...(porModo.get(m.nome) ?? []), r]);
          console.log(`${c.nome} ${m.nome} #${i + 1}: cena+GPU p50 ${r.cenaComGpuMs?.p50 ?? '—'} · p95 ${r.cenaComGpuMs?.p95 ?? '—'} ms · quadro p95 ${r.intervaloMs.p95} ms · ${r.fps} fps · ${JSON.stringify(r.contagens)}`);
        }
      }
      const p95 = (nome: string) => mediana((porModo.get(nome) ?? []).map((r) => r.cenaComGpuMs?.p95 ?? 0));
      const p50 = (nome: string) => mediana((porModo.get(nome) ?? []).map((r) => r.cenaComGpuMs?.p50 ?? 0));
      const fps = (nome: string) => mediana((porModo.get(nome) ?? []).map((r) => r.fps));
      for (const m of modos) {
        const intervalo = mediana((porModo.get(m.nome) ?? []).map(r => r.intervaloMs.p95));
        linhas.push(`| ${c.rotulo} | ${m.nome} | ${br(p50(m.nome))} | ${br(p95(m.nome))} | ${br(fps(m.nome))} | ${br(intervalo)} |`);
      }
    }
    await navegador.close();
    const tabela = [
      `GPU: ${gpu} · ${LARGURA}×${ALTURA} · ${SEGUNDOS} s por medida · mediana de ${REPETICOES} repetições · qualidade alta`,
      '',
      '| Cenário | Cena | Cena + GPU p50 (ms) | Cena + GPU p95 (ms) | fps | Quadro p95 (ms) |',
      '|---|---|---|---|---|---|',
      ...linhas,
    ].join('\n');
    console.log(tabela);
    if (!so) writeFileSync('docs/capturas/cena-3d-resultado.md', `${tabela}\n`);
    if (args.includes('--registrar')) {
      const data = new Date().toISOString().slice(0, 10);
      const doc = readFileSync('docs/BENCHMARKS.md', 'utf8');
      const linha = `| ${data} | D-221 | Mundo 3D com e sem sombra, ${linhas.length / 2} cenários, ${SEGUNDOS} s, mediana de ${REPETICOES}, ${LARGURA}×${ALTURA}, ${gpu} | p95 da cena e do quadro | comparação | sombra do sol | ${so ? 'execução parcial' : 'docs/capturas/cena-3d-resultado.md'} |`;
      const marcador = '## Medições';
      const inicio = doc.indexOf(marcador);
      const fimTabela = doc.indexOf('\n\n', doc.indexOf('|---', inicio));
      const novo = fimTabela < 0 ? `${doc.trimEnd()}\n${linha}\n` : `${doc.slice(0, fimTabela)}\n${linha}${doc.slice(fimTabela)}`;
      writeFileSync('docs/BENCHMARKS.md', novo);
      console.log('Registrado em docs/BENCHMARKS.md');
    }
  }
} finally {
  servidor?.kill();
}
