import { combate, perfis, type Cenario } from './vias';
import { relatorio, type Amostra } from './relatorio-vias';

const cenarios: Cenario[] = ['chefe', 'grupo', 'duelo'];
const fichas = [80, 100].map(perfis);
const amostras: Amostra[] = [];
for (let i = 0; i < 8; i++) {
  const semente = Math.imul(0x9e3779b1, i + 1) >>> 0;
  for (const p of fichas[i % 2] ?? []) {
    amostras.push({ p, dados: cenarios.map(c => combate(p, c, semente)) });
  }
}
relatorio(amostras, process.argv.includes('--registrar'));
