import type { Kit } from './armas3d';

type Ponto = [number, number];
type Desenho = (k: Kit) => void;

// Perfis locais no plano da face. O construtor de cada arma conserva o punho na origem.
// 14/12/2026: 3 cm de espessura (era 1,4 cm): com 1,4 cm o enfeite de perto lia como uma chapa recortada.
function chapa(k: Kit, pontos: Ponto[], material = k.enfeite(), z = 0): void {
  k.perfil(pontos, 0.03, material, z);
}
function nervura(k: Kit, pts: Ponto[], largura = 0.012, z = 0.023): void {
  const material = k.enfeite();
  for (let i = 1; i < pts.length; i++) {
    const anterior = pts[i - 1], atual = pts[i];
    if (!anterior || !atual) continue;
    const [x, y] = anterior, dx = atual[0] - x, dy = atual[1] - y;
    k.caixa(largura, Math.hypot(dx, dy), largura, material, x + dx / 2, y + dy / 2, z, -Math.atan2(dx, dy));
  }
}
function aro(k: Kit, x: number, y: number, r: number, esp = 0.009): void {
  k.curva(r, Math.PI * 2, esp, k.enfeite(), x, y, 0);
}
function lasca(k: Kit, x: number, y: number, l: number, h: number): void {
  chapa(k, [[x - l / 2, y], [x - l * 0.66, y + h * 0.52], [x + l * 0.21, y + h], [x + l / 2, y + h * 0.4], [x + l * 0.3, y]], k.aco(0x667586));
  nervura(k, [[x, y], [x - l * 0.17, y + h * 0.48], [x + l * 0.21, y + h]], 0.006);
}

// Cada livro usa a mesma dobradiça em ambas as poses. O fecho acompanha a borda da capa.
function bordaDoLivro(k: Kit, desenho: () => void): void {
  const inicio = k.g.children.length;
  desenho();
  for (const m of k.g.children.slice(inicio)) {
    if (k.fechado) { m.position.y -= 0.107; m.position.z += 0.039; }
    else { m.position.x += 0.056; m.position.y += 0.09; m.position.z += 0.025; m.rotateY(-0.4); }
  }
}

const PERFIS: Readonly<Record<string, Desenho>> = {
  espada: k => { // cesta assimétrica que protege os dedos
    nervura(k, [[-0.095, 0.05], [-0.078, -0.037], [-0.039, -0.109], [0, -0.13]], 0.016);
  },
  adaga: k => { chapa(k, [[-0.05, 0.045], [-0.083, 0.098], [-0.054, 0.089], [-0.026, 0.052], [0.031, 0.046], [0.06, 0.069], [0.05, 0.031]]); },
  clava: k => { // cabeça de maça em gomos
    for (let i = 0; i < 5; i++) {
      const a = i * 2 * Math.PI / 5;
      const placa = k.perfil([[0, 0.32], [0.085, 0.31], [0.118, 0.405], [0.058, 0.48], [0, 0.49]], 0.014, k.aco());
      placa.rotation.y = a;
    }
  },
  machado: k => { chapa(k, [[-0.005, 0.44], [-0.15, 0.52], [-0.104, 0.43], [-0.04, 0.416], [-0.024, 0.38]], k.aco()); aro(k, 0.025, 0.40, 0.035); },
  lanca: k => { for (const s of [-1, 1]) nervura(k, [[0, 0.84], [s * 0.072, 0.75], [s * 0.065, 0.87]], 0.012); },
  mangual: k => { nervura(k, [[0, 0.23], [-0.06, 0.26], [-0.09, 0.33]], 0.009); k.bola(0.042, k.aco(), -0.095, 0.35); },
  foice: k => { nervura(k, [[0, 0.54], [0.065, 0.60], [0.14, 0.65]], 0.014); chapa(k, [[-0.01, 0.66], [-0.09, 0.74], [-0.12, 0.71], [-0.066, 0.66], [0, 0.63]], k.aco()); },
  arco: k => { chapa(k, [[0.11, -0.13], [0.19, -0.08], [0.19, 0.075], [0.11, 0.15], [0.148, 0.055], [0.148, -0.04]], k.mat(0x714934)); },
  arco_longo: k => { for (const s of [-1, 1]) nervura(k, [[0.144, s * 0.055], [0.195, s * 0.185], [0.113, s * 0.302], [0.04, s * 0.38]]); },
  besta: k => { // estribo frontal e coronha vazada
    nervura(k, [[-0.045, 0.265], [-0.062, 0.37], [0.062, 0.37], [0.045, 0.265]]);
    chapa(k, [[-0.018, -0.05], [-0.10, -0.17], [-0.09, -0.215], [0.025, -0.14], [0.03, -0.07]], k.mat(0x885532));
  },
  composto: k => { for (const s of [-1, 1]) { aro(k, 0.014, s * 0.31, 0.051); nervura(k, [[-0.03, s * 0.31], [0.085, 0], [0.05, -s * 0.29]], 0.005); } },
  arcocurto: k => { chapa(k, [[0.11, -0.16], [0.18, -0.19], [0.15, -0.08], [0.104, 0], [0.133, -0.102]], k.mat(0x7f593a)); aro(k, 0.137, 0.072, 0.025); },
  chifre: k => { for (const s of [-1, 1]) chapa(k, [[0.073, s * 0.23], [-0.027, s * 0.32], [-0.105, s * 0.324], [-0.068, s * 0.283], [0.037, s * 0.249]], k.mat(0xe4c99c)); },
  arcoguerra: k => { for (const s of [-1, 1]) chapa(k, [[0.148, s * 0.06], [0.23, s * 0.17], [0.21, s * 0.295], [0.17, s * 0.20], [0.1, s * 0.24]], k.aco()); },
  arcocaca: k => { nervura(k, [[0.13, 0.04], [0.195, 0.095], [0.16, 0.16]]); aro(k, 0.186, 0.145, 0.036); },
  tomo: k => { bordaDoLivro(k, () => { nervura(k, [[-0.08, -0.09], [-0.08, 0.05], [0, 0.155], [0.08, 0.05], [0.08, -0.09]]); aro(k, 0, 0.032, 0.035); }); },
  codice: k => { bordaDoLivro(k, () => { for (const y of [-0.086, -0.015, 0.062]) chapa(k, [[0.06, y], [0.139, y + 0.008], [0.15, y + 0.043], [0.062, y + 0.035]]); }); },
  mares: k => { bordaDoLivro(k, () => { chapa(k, [[-0.095, -0.095], [-0.125, 0.02], [-0.15, 0.13], [-0.073, 0.10], [-0.034, 0.16], [0, 0.115], [0.058, 0.15], [0.09, 0.08], [0.01, 0.05]], k.mat(0x327790)); }); },
  estelar: k => { bordaDoLivro(k, () => { aro(k, 0, 0.081, 0.079); nervura(k, [[-0.074, 0.058], [0.019, 0.107], [0.056, 0.035]]); }); },
  prisma: k => { bordaDoLivro(k, () => { lasca(k, -0.04, 0.084, 0.047, 0.086); lasca(k, 0.025, 0.069, 0.055, 0.129); }); },
  espelhos: k => { bordaDoLivro(k, () => { for (const s of [-1, 1]) chapa(k, [[s * 0.025, -0.05], [s * 0.119, -0.021], [s * 0.139, 0.076], [s * 0.086, 0.121], [s * 0.026, 0.068]], k.aco(0xc6d9d6)); }); },
  orbital: k => { bordaDoLivro(k, () => { aro(k, -0.018, 0.01, 0.119, 0.007); aro(k, 0.082, 0.091, 0.024); }); },
  vazio: k => { bordaDoLivro(k, () => { for (const s of [-1, 1]) chapa(k, [[s * 0.069, -0.085], [s * 0.127, -0.04], [s * 0.154, 0.128], [s * 0.098, 0.088], [s * 0.08, 0.024]], k.aco(0x47434d)); }); },
  cajado: k => { nervura(k, [[0, 0.49], [-0.114, 0.64], [-0.089, 0.79], [0, 0.845], [0.083, 0.755]]); },
  praga: k => { for (const [x, y, r] of [[-0.09, 0.68, 0.044], [0.071, 0.795, 0.052]] as const) { nervura(k, [[0, 0.55], [x, y]]); k.bola(r, k.mat(0x83844c), x, y).scale.y = 0.55; } },
  cova: k => { for (const s of [-1, 1]) nervura(k, [[0, 0.47], [s * 0.117, 0.66], [s * 0.145, 0.80], [s * 0.19, 0.85]], 0.022); },
  cetro: k => { aro(k, 0, 0.65, 0.127); nervura(k, [[-0.122, 0.65], [0, 0.845], [0.122, 0.65]], 0.014); },
  sanguineo: k => { for (const s of [-1, 1]) chapa(k, [[0, 0.53], [s * 0.13, 0.64], [s * 0.106, 0.83], [s * 0.06, 0.69]], k.aco(0x6c4449)); },
  espectro: k => { for (const s of [-1, 1]) k.curva(0.14, Math.PI * 1.25, 0.009, k.brilho(0x8bd2cf), s * 0.044, 0.69, s * 0.63); },
  gadanha: k => { chapa(k, [[0.015, 0.727], [-0.143, 0.79], [-0.227, 0.728], [-0.123, 0.739], [-0.042, 0.667]], k.aco()); },
  bumerangue: k => { chapa(k, [[-0.012, -0.079], [-0.083, 0.015], [-0.145, 0.048], [-0.083, 0.063], [0.018, 0.003]], k.mat(0x865936)); },
  chakram: k => { for (let i = 0; i < 3; i++) { const blade = k.perfil([[0.107, 0.01], [0.193, 0.057], [0.171, 0.124], [0.151, 0.074], [0.107, 0.053]], 0.009, k.aco()); blade.rotation.z = i * 2 * Math.PI / 3; blade.position.y = 0.13; } },
  machadinha: k => { aro(k, 0, 0.014, 0.046); chapa(k, [[0, 0.22], [-0.094, 0.29], [-0.073, 0.256], [-0.082, 0.226], [0, 0.20]], k.aco()); },
  shuriken: k => { aro(k, 0, 0.13, 0.069, 0.008); for (const s of [-1, 1]) chapa(k, [[s * 0.04, 0.151], [s * 0.135, 0.21], [s * 0.068, 0.128]], k.aco()); },
  duplo: k => { nervura(k, [[0.01, -0.065], [0.084, -0.012], [0.067, 0.087]]); aro(k, 0.082, 0.002, 0.027); },
  arpeu: k => { for (const s of [-1, 1]) nervura(k, [[0, 0.23], [s * 0.09, 0.215], [s * 0.15, 0.29], [s * 0.119, 0.35]], 0.017); },
  falcoeiro: k => { nervura(k, [[-0.031, -0.066], [0.019, 0.061], [0.111, 0.123], [0.233, 0.139]], 0.007, 0.013); },
  serrilhado: k => { nervura(k, [[-0.087, -0.089], [-0.02, -0.119], [0.081, -0.09], [0.161, -0.001], [0.187, 0.088]], 0.009, 0.016); },
  escudo: k => { // O reforço é estrutural: travessa, contrafortes ou lajes sobrepostas.
    if (k.n < 2) nervura(k, [[-0.14, 0.086], [0, 0.13], [0.14, 0.086]], 0.026, 0.074);
    else if (k.n < 4) for (const s of [-1, 1]) chapa(k, [[s * 0.06, 0.12], [s * 0.163, 0.236], [s * 0.196, 0.204], [s * 0.173, 0.118], [s * 0.12, 0.066]], k.enfeite(), 0.034);
    else for (const s of [-1, 1]) chapa(k, [[s * 0.019, -0.22], [s * 0.151, -0.106], [s * 0.188, 0.113], [s * 0.115, 0.045], [s * 0.044, -0.07]], k.aco(), 0.057);
  },
};

export function construirPerfil(nome: string, kit: Kit): void {
  PERFIS[nome]?.(kit);
}
