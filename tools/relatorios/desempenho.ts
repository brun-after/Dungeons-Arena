// Resumo dos relatórios de desempenho (`?perf=1`). 07/12/2026, D-219.
//   npm run relatorios:desempenho -- desempenho.jsonl   (do servidor, `dados/desempenho.jsonl`)
//   npm run relatorios:desempenho -- desempenho-2026-12-07.json   (o "Baixar" do painel; vale mais de um arquivo)
// Imprime, em Markdown, cada sessão (aparelho, fps, tempo por fase, travadas e o que as causou) e onde otimizar:
// a fase que mais pesa no quadro médio e a que domina as travadas, com a pista do que olhar no código.

import { readFileSync } from 'node:fs';
import { FASES, lerRelatorioDesempenho, type Fase, type RelatorioDesempenho, type Travada } from '../../src/pesquisa/relatorio-desempenho';

export const PISTAS: Record<Fase, string> = {
  simulacao: 'simulação (IA, colisão, skills): ver `ticksPorQuadro` (acima de 1 é atraso acumulado) e o perfil de `core/`/`entities/`',
  rede: 'mensagens do servidor (o Mundo): o tamanho do estado enviado (`rede.kbPorS`, `maiorKb`), quantas entidades vão a cada um e o custo de aplicar (`net/cliente.ts → receber`)',
  interface: 'interface (HUD, barra, mochila, DOM): atualizar só quando o valor muda; evitar ler layout a cada quadro',
  efeitos: 'efeitos (partículas, VFX, telegrafia, números): teto de partículas, reaproveitar objetos, cortar o que está fora da vista',
  cenario: 'cenário (terreno, objetos, sprites, escuridão): recorte pela vista, cache em textura, menos objetos Pixi vivos',
  gpu: 'envio à GPU (`palco.renderizar`): resolução do palco, mapa de luz, filtros e número de desenhos por quadro',
  fora: 'fora do jogo (coleta de lixo, regiões chegando do trabalhador, compositor, outras abas): ver `coletas`, as anotações e os scripts longos; reduzir alocação por quadro',
};

export function lerArquivos(textos: readonly string[]): { relatorios: RelatorioDesempenho[]; invalidas: number } {
  const relatorios: RelatorioDesempenho[] = [];
  let invalidas = 0;
  const tentar = (bruto: unknown) => {
    const r = lerRelatorioDesempenho(bruto);
    if (r) relatorios.push(r);
    else invalidas++;
  };
  for (const texto of textos) {
    const inteiro = texto.trim();
    if (inteiro === '') continue;
    // Um arquivo baixado do painel é um JSON só (indentado); o do servidor, uma linha por relatório.
    try {
      tentar(JSON.parse(inteiro));
      continue;
    } catch {
      // segue para linhas
    }
    for (const linha of inteiro.split('\n')) {
      if (linha.trim() === '') continue;
      try {
        tentar(JSON.parse(linha));
      } catch {
        invalidas++;
      }
    }
  }
  return { relatorios, invalidas };
}

/** A fase que mais pesa no quadro médio (sem contar `fora` quando o fps está no teto: lá ela é só espera do vsync). */
export function faseMaisPesada(r: RelatorioDesempenho): Fase {
  const noTeto = r.travadas.acima50 === 0 && r.quadro.p95Ms <= 20;
  let melhor: Fase = 'simulacao';
  for (const f of FASES) {
    if (noTeto && f === 'fora') continue;
    if (r.fases[f].mediaMs > r.fases[melhor].mediaMs) melhor = f;
  }
  return melhor;
}

/** Em cada travada, a fase que mais durou; devolve a contagem por fase. */
export function culpadasDasTravadas(lista: readonly Travada[]): Record<Fase, number> {
  const conta = Object.fromEntries(FASES.map((f) => [f, 0])) as Record<Fase, number>;
  for (const t of lista) {
    let pior: Fase = 'simulacao';
    for (const f of FASES) if (t.fases[f] > t.fases[pior]) pior = f;
    conta[pior]++;
  }
  return conta;
}

const ms = (v: number) => `${v.toFixed(1)} ms`;

export function resumoDaSessao(r: RelatorioDesempenho, i: number): string {
  const a = r.aparelho;
  const linhas: string[] = [];
  linhas.push(`### ${i + 1}. ${r.modo}, ${Math.round(r.duracaoS)} s, ${r.quadros} quadros`);
  linhas.push('');
  linhas.push(`- Aparelho: ${a.gpu} · ${a.nucleos} núcleos · ${a.memoriaGb ?? '?'} GB · ${a.navegador} · ${a.renderizador}`);
  linhas.push(`- Tela ${a.tela.largura}×${a.tela.altura} (DPR ${a.dpr}), palco ${a.palco.largura}×${a.palco.altura} na resolução ${a.palco.resolucao}`);
  linhas.push(`- fps médio ${r.fps.media.toFixed(0)}, 1% mais lento ${r.fps.baixo1.toFixed(0)} · quadro p95 ${ms(r.quadro.p95Ms)}, máx ${ms(r.quadro.maxMs)}`);
  linhas.push(`- Travadas: ${r.travadas.acima50} acima de 50 ms, ${r.travadas.acima100} acima de 100 ms · ticks por quadro ${r.ticksPorQuadro.media} (máx ${r.ticksPorQuadro.max})`);
  if (r.rede) linhas.push(`- Rede: ${r.rede.mensagens} mensagens, ${r.rede.kbPorS.toFixed(1)} KB/s, a maior de ${r.rede.maiorKb.toFixed(1)} KB`);
  if (r.memoria) linhas.push(`- Heap ${r.memoria.inicioMb.toFixed(0)} → ${r.memoria.fimMb.toFixed(0)} MB (máx ${r.memoria.maxMb.toFixed(0)}), ${r.memoria.coletas} coletas, a maior de ${r.memoria.maiorColetaMb.toFixed(0)} MB`);
  linhas.push(`- Qualidade ${r.qualidade.inicial} → ${r.qualidade.final}${r.qualidade.trocas.length > 0 ? ` (${r.qualidade.trocas.map((t) => `${Math.round(t.emS)} s: ${t.de}→${t.para}`).join(', ')})` : ''}`);
  if (r.comentario) linhas.push(`- Comentário: ${r.comentario.replace(/\s+/g, ' ')}`);
  linhas.push('');
  linhas.push('| Fase | Média | p50 | p95 | p99 | Máx |');
  linhas.push('|---|---|---|---|---|---|');
  for (const f of FASES) {
    const e = r.fases[f];
    linhas.push(`| ${f} | ${ms(e.mediaMs)} | ${ms(e.p50Ms)} | ${ms(e.p95Ms)} | ${ms(e.p99Ms)} | ${ms(e.maxMs)} |`);
  }
  const pesada = faseMaisPesada(r);
  linhas.push('');
  linhas.push(`**Mais pesada no quadro médio:** ${pesada}. ${PISTAS[pesada]}.`);
  if (r.travadas.lista.length > 0) {
    const culpa = culpadasDasTravadas(r.travadas.lista);
    const ordem = FASES.filter((f) => culpa[f] > 0).sort((x, y) => culpa[y] - culpa[x]);
    linhas.push('');
    linhas.push(`**Nas travadas, a fase que mais durou:** ${ordem.map((f) => `${f} ${culpa[f]}×`).join(', ')}.`);
    const primeira = ordem[0];
    if (primeira && primeira !== pesada) linhas.push(`${PISTAS[primeira]}.`);
    linhas.push('');
    linhas.push('| Em | Quadro | Pior fase | Ticks | Entidades | Jogadores | Qualidade | Lugar | Coleta | Anotações | Scripts |');
    linhas.push('|---|---|---|---|---|---|---|---|---|---|---|');
    const piores = [...r.travadas.lista].sort((x, y) => y.quadroMs - x.quadroMs).slice(0, 10);
    for (const t of piores) {
      let pior: Fase = 'simulacao';
      for (const f of FASES) if (t.fases[f] > t.fases[pior]) pior = f;
      linhas.push(`| ${t.emS.toFixed(0)} s | ${ms(t.quadroMs)} | ${pior} ${ms(t.fases[pior])} | ${t.ticks} | ${t.entidades} | ${t.jogadores} | ${t.qualidade} | ${t.lugar} | ${t.coletaMb === null ? '—' : `${t.coletaMb.toFixed(0)} MB`} | ${t.anotacoes.join('; ') || '—'} | ${t.scripts.slice(0, 3).join('; ') || '—'} |`);
    }
  }
  if (r.scriptsLongos.length > 0) {
    linhas.push('');
    linhas.push('Scripts que o navegador culpou pelos quadros longos:');
    linhas.push('');
    for (const s of r.scriptsLongos.slice(0, 10)) linhas.push(`- \`${s.origem}\`: ${s.vezes}×, ${ms(s.totalMs)} no total, pior ${ms(s.maxMs)}`);
  }
  return linhas.join('\n');
}

function principal(): void {
  const arquivos = process.argv.slice(2);
  if (arquivos.length === 0) {
    console.error('uso: npm run relatorios:desempenho -- desempenho.jsonl [outro.json ...]');
    process.exit(2);
  }
  const { relatorios, invalidas } = lerArquivos(arquivos.map((a) => readFileSync(a, 'utf8')));
  console.log(`## Desempenho (${relatorios.length} sessões${invalidas > 0 ? `, ${invalidas} inválida(s) ignorada(s)` : ''})\n`);
  relatorios.forEach((r, i) => {
    console.log(resumoDaSessao(r, i));
    console.log('');
  });
}

if (process.argv[1]?.includes('desempenho')) principal();
