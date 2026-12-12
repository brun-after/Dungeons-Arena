// A comparação da cena 2D (Pixi + palco vivo) com o jogo com o mundo em 3D (10/12/2026, D-221; o protótipo foi o
// D-220): a mesma cena do jogo (ui/cena.ts) com `&cena=2d` e com `&cena=3d`, na régua das fases do D-219 (`&perf=1`):
// o cenário e o envio à GPU, até a GPU terminar, nos dois canvas.
// `npm run bench:cena3d [-- --segundos 30 --repeticoes 3 --capturas --registrar]`.
// Serve o build (vite preview) e abre cada cenário nos dois modos no Chromium sem tela, mas com a GPU do aparelho
// (por padrão ele desenha o WebGL por software, e a cena 2D nem liga o palco vivo). Cada medida é a mediana
// das repetições; a régua é o desenho da cena até a GPU terminar (`&finish=1`, bench/medida-quadro.ts). O critério do
// protótipo: o p95 da 3D até 5% acima do da 2D em todos os cenários (empate) ou abaixo (ganho).
// `--capturas` grava as imagens lado a lado em docs/capturas/cena-3d/ (sem medir de novo); `--so <cenário>[,<cenário>]` faz só esses, sem regravar a tabela.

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

async function medir(navegador: Browser, c: Cenario, modo: '2d' | '3d', extra = ''): Promise<MedidaDaCena> {
  const contexto = await navegador.newContext({ viewport: { width: LARGURA, height: ALTURA } });
  const pagina = await contexto.newPage();
  const cena = modo === '3d' ? '&cena=3d&perf=1' : '&cena=2d&perf=1';
  await pagina.goto(`${BASE}?bench=mundo${cena}&${c.params}&hora=${horaPara(c.fase)}&segundos=${SEGUNDOS}&finish=1&qualidade=alto${extra}`);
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
    for (const modo of ['2d', '3d'] as const) {
      const contexto = await navegador.newContext({ viewport: { width: LARGURA, height: ALTURA } });
      const pagina = await contexto.newPage();
      // Sem passeio: a mesma vista nos dois modos.
      const params = c.params.replace('&passeio=1', '');
      await pagina.goto(`${BASE}?bench=mundo&cena=${modo}&${params}&hora=${horaPara(c.fase)}&segundos=3&qualidade=alto`);
      await pagina.waitForSelector('body[data-bench="pronto"]', { timeout: 120_000 });
      await pagina.evaluate(() => { document.querySelector('.resultado-bench')?.remove(); });
      await pagina.screenshot({ path: `docs/capturas/cena-3d/${c.nome}-${modo}.png` });
      await contexto.close();
      console.log(`captura ${c.nome} ${modo}`);
    }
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
    let passou = true;
    let gpu = '';
    for (const c of CENARIOS.filter((x) => !so || so.has(x.nome))) {
      const modos: { nome: string; modo: '2d' | '3d'; extra: string }[] = [
        { nome: '2D (Pixi + palco vivo)', modo: '2d', extra: '' },
        { nome: '3D com sombra', modo: '3d', extra: '' },
        { nome: '3D sem sombra', modo: '3d', extra: '&sombra=0' },
      ];
      const porModo = new Map<string, MedidaDaCena[]>();
      for (let i = 0; i < REPETICOES; i++) {
        for (const m of modos) {
          const r = await medir(navegador, c, m.modo, m.extra);
          gpu = r.gpu;
          if (/swiftshader|llvmpipe/i.test(r.gpu)) throw new Error(`a página não pegou a GPU (${r.gpu})`);
          porModo.set(m.nome, [...(porModo.get(m.nome) ?? []), r]);
          console.log(`${c.nome} ${m.nome} #${i + 1}: cena+GPU p50 ${r.cenaComGpuMs?.p50 ?? '—'} · p95 ${r.cenaComGpuMs?.p95 ?? '—'} ms · quadro p95 ${r.intervaloMs.p95} ms · ${r.fps} fps · ${JSON.stringify(r.contagens)}`);
        }
      }
      const p95 = (nome: string) => mediana((porModo.get(nome) ?? []).map((r) => r.cenaComGpuMs?.p95 ?? 0));
      const p50 = (nome: string) => mediana((porModo.get(nome) ?? []).map((r) => r.cenaComGpuMs?.p50 ?? 0));
      const fps = (nome: string) => mediana((porModo.get(nome) ?? []).map((r) => r.fps));
      const base = p95('2D (Pixi + palco vivo)');
      for (const m of modos) {
        const razao = base > 0 ? p95(m.nome) / base : 0;
        const veredito = m.modo === '2d' ? 'referência' : razao <= 0.95 ? `ganho (${br((1 - razao) * 100)}% menor)` : razao <= 1.05 ? `empate (${br((razao - 1) * 100)}%)` : `perda (${br((razao - 1) * 100)}% maior)`;
        if (m.nome === '3D com sombra' && razao > 1.05) passou = false;
        linhas.push(`| ${c.rotulo} | ${m.nome} | ${br(p50(m.nome))} | ${br(p95(m.nome))} | ${br(fps(m.nome))} | ${veredito} |`);
      }
    }
    await navegador.close();
    const tabela = [
      `GPU: ${gpu} · ${LARGURA}×${ALTURA} · ${SEGUNDOS} s por medida · mediana de ${REPETICOES} repetições · qualidade alta`,
      '',
      '| Cenário | Cena | Cena + GPU p50 (ms) | Cena + GPU p95 (ms) | fps | Veredito |',
      '|---|---|---|---|---|---|',
      ...linhas,
    ].join('\n');
    console.log(`\n${tabela}\n\nCritério (3D com sombra ≤ 2D + 5% em todos): ${passou ? 'ATINGIDO' : 'NÃO ATINGIDO'}`);
    if (!so) writeFileSync('docs/capturas/cena-3d-resultado.md', `${tabela}\n\nCritério: ${passou ? 'atingido' : 'não atingido'}\n`);
    else console.log(tabela);
    if (args.includes('--registrar')) {
      const data = new Date().toISOString().slice(0, 10);
      const doc = readFileSync('docs/BENCHMARKS.md', 'utf8');
      const linha = `| ${data} | D-221 | \`?bench=mundo&cena=3d\` contra \`&cena=2d\` (tools/bench/cena-3d.ts), ${CENARIOS.length} cenários, ${SEGUNDOS} s, mediana de ${REPETICOES}, Chromium com janela ${LARGURA}×${ALTURA}, ${gpu} | p95 da cena até a GPU terminar | 3D ≤ 2D + 5% em todos | ver D-220 em docs/DECISOES.md | ${passou ? 'atingido' : 'não atingido'} |`;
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
