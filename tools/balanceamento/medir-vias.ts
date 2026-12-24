import { combate, perfis, type Cenario } from './vias';
import { recorteDaClasse, relatorio, type Amostra } from './relatorio-vias';

const cenarios: Cenario[] = ['chefe', 'grupo', 'duelo'];
const smoke = process.argv.indexOf('--smoke');
const classe = smoke < 0 ? undefined : process.argv[smoke+1];
// 23/12/2026 (D-239): `--classe <id>` joga as lutas inteiras de uma classe só e mostra os índices dela, sem o relatório.
const recorte = process.argv.indexOf('--classe'), so = recorte < 0 ? undefined : process.argv[recorte+1];
if (smoke >= 0 && (!classe || process.argv.includes('--registrar'))) throw Error('Use --smoke <classe> sem --registrar.');
const fichas = (classe ? [80] : [80, 100]).map(nivel => perfis(nivel).filter(p=>(!classe || p.classe===classe) && (!so || p.classe===so)));
if (!fichas[0]?.length) throw Error('Nenhum perfil para a classe solicitada.');
const amostras: Amostra[] = [];
for (let i = 0; i < (classe ? 1 : 8); i++) {
  const semente = Math.imul(0x9e3779b1, i + 1) >>> 0;
  for (const p of fichas[i % 2] ?? []) {
    amostras.push({ p, dados: cenarios.map(c => combate(p, c, semente)) });
  }
}
if (classe) {
  // Um recorte de execução não emite o relatório de metas das 105 vias nem troca a referência.
  for (const {p,dados} of amostras) for (const [i,r] of dados.entries()) {
    if (!Number.isFinite(r.saldo) || !r.usou || (p.outra && !r.dupla)) throw Error(
      'Falhou ' + p.nome + ' (' + p.via + ') em ' + String(cenarios[i]) + ' ' + JSON.stringify(r));
  }
  console.log('%s, nível 80, %d perfis, %d encontros. Apenas execução das técnicas e híbridas.',classe,amostras.length,amostras.length*cenarios.length);
} else if (so) recorteDaClasse(amostras);
else relatorio(amostras, process.argv.includes('--registrar'));
