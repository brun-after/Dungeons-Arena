// Gera as skills do Druida no src/data/skills.json (marco 61, 12/12/2026, D-223): as sete skills de forma (o golpe de
// entrada de cada animal), os três golpes de cada animal (o básico em forma), os golpes das peças doadas (o 3º golpe da
// quimera) e os básicos das garras (a família de arma dele). Tira as antigas com os mesmos prefixos e põe as novas no
// fim. Uso: node tools/druida/main.mjs .
import { readFileSync, writeFileSync } from 'node:fs';

const raiz = process.argv[2] ?? '.';
const caminho = `${raiz}/src/data/skills.json`;
const PREFIXOS = ['forma_', 'fera_', 'peca_', 'garras_basico_'];

// --- Formas de golpe.
const contato = (alcance, dano, efeitos = []) => ({ politicaAlvo: 'hostil', politicaImpacto: 'contato', tipoArea: 'nenhuma', raioArea: 0, alcanceCelulas: alcance, formulaDano: dano, formulaCura: null, efeitos });
const emVolta = (raio, dano, efeitos = []) => ({ politicaAlvo: 'hostil', politicaImpacto: 'area', tipoArea: 'ao_redor', raioArea: raio, alcanceCelulas: 0, formulaDano: dano, formulaCura: null, efeitos });
const cone = (raio, dano, efeitos = []) => ({ politicaAlvo: 'hostil', politicaImpacto: 'area', tipoArea: 'cone', raioArea: raio, alcanceCelulas: raio, formulaDano: dano, formulaCura: null, efeitos });
const linha = (alcance, dano, efeitos = []) => ({ politicaAlvo: 'hostil', politicaImpacto: 'area', tipoArea: 'linha', raioArea: 0, alcanceCelulas: alcance, formulaDano: dano, formulaCura: null, efeitos });
const aliados = (raio, cura, efeitos = []) => ({ politicaAlvo: 'aliados', politicaImpacto: 'area', tipoArea: 'ao_redor', raioArea: raio, alcanceCelulas: 0, formulaDano: null, formulaCura: cura, efeitos });

const E = {
  atordoar: (ms) => ({ tipo: 'atordoar', duracaoMs: ms }),
  sangrando: (v, ms) => ({ tipo: 'sangrando', valor: v, duracaoMs: ms }),
  empurrao: (v) => ({ tipo: 'empurrao', valor: v }),
  puxao: (v) => ({ tipo: 'puxao', valor: v }),
  cego: (pct, ms) => ({ tipo: 'cego', pct, duracaoMs: ms }),
  avanco: (v) => ({ tipo: 'avanco', valor: v, em: 'conjurador' }),
  escudo: (v, ms) => ({ tipo: 'escudo', valor: v, duracaoMs: ms, em: 'conjurador' }),
  cura: (v) => ({ tipo: 'cura', valor: v, em: 'conjurador' }),
  acelerado: (pct, ms) => ({ tipo: 'acelerado', pct, duracaoMs: ms }),
  exposto: (pct, ms) => ({ tipo: 'exposto', pct, duracaoMs: ms }),
  preso: (ms) => ({ tipo: 'sem_movimento', duracaoMs: ms }),
  atolado: (pct, ms) => ({ tipo: 'atolado', pct, duracaoMs: ms }),
  silenciar: (ms) => ({ tipo: 'silenciar', duracaoMs: ms }),
};

const BASE = { interrupcao: 'interrompivel', velocidadeProjetil: 0, familiaEvolucao: 'tecnica', tipoAtaque: 'fisico', escalaCom: 'vontade' };

// --- As skills de forma: o golpe de entrada do animal (o fluxo normal lança; a transformação vem antes).
const FORMAS = [
  { a: 'falcao', nome: 'Forma do falcão', golpe: 'mergulha sobre o alvo', papel: 'dano', cor: '#7fbde8', impacto: 'farpas', recargaMs: 9000, corpo: contato(7, '2d6+1', [E.atordoar(300), E.avanco(6)]) },
  { a: 'lobo', nome: 'Forma do lobo', golpe: 'dá o bote no alvo', papel: 'dano', cor: '#a1887f', impacto: 'corte', recargaMs: 9000, corpo: contato(5, '2d6', [E.avanco(4), E.sangrando(3, 4000)]) },
  { a: 'urso', nome: 'Forma do urso', golpe: 'cai sobre os que estão em volta', papel: 'defesa', cor: '#6e4b3a', impacto: 'pedra', recargaMs: 11000, corpo: emVolta(1, '2d6+2', [E.atordoar(700), E.empurrao(1)]) },
  { a: 'sapo', nome: 'Forma do sapo', golpe: 'lança a língua e traz o alvo', papel: 'controle', cor: '#6aa84f', impacto: 'farpas', recargaMs: 10000, corpo: contato(6, '1d10+2', [E.puxao(3), E.atolado(40, 2000)]) },
  { a: 'tatu', nome: 'Forma do tatu', golpe: 'rola em linha atropelando', papel: 'mobilidade', cor: '#9c8463', impacto: 'pedra', recargaMs: 10000, corpo: linha(5, '2d6', [E.avanco(5), E.empurrao(1)]) },
  { a: 'revoada', nome: 'Forma da revoada', golpe: 'se desfaz em corvos que bicam em volta', papel: 'controle', cor: '#3b3a4a', impacto: 'farpas', recargaMs: 10000, corpo: emVolta(2, '1d8+2', [E.cego(40, 2000)]) },
  { a: 'cervo', nome: 'Forma do cervo', golpe: 'salta e floresce sob os aliados', papel: 'cura', cor: '#7fae6a', impacto: 'sagrado', recargaMs: 12000, corpo: aliados(2, '2d6+2', [E.acelerado(20, 3000)]) },
];

// No cervo (que só mira aliados), o Implacável é a casca nos aliados: o eco de dano não cabe numa skill de aliados.
const LEITURAS = (golpe, aliados = false) => ({
  mestre_de_feras: { eixo: 'invocacao', texto: 'A fera chega mais forte: você bate 15% mais por 4 s.', efeitos: [{ tipo: 'bonus_dano', pct: 15, duracaoMs: 4000, em: 'conjurador' }] },
  batedor: { eixo: 'perfuracao', texto: 'A transformação alcança mais longe.', ajustes: { alcance: 2 } },
  implacavel: aliados
    ? { eixo: 'eco', texto: 'A galhada floresce de novo e cobre os aliados de casca.', efeitos: [{ tipo: 'escudo', valor: 4, duracaoMs: 3000 }] }
    : { eixo: 'eco', texto: `Um instante depois, a fera ${golpe} de novo.`, efeitos: [{ tipo: 'efeito_atrasado', duracaoMs: 500, interno: { tipo: 'dano_direto', valor: 5 } }] },
  sobrevivente: { eixo: 'sustento', texto: 'Mudar de corpo fecha as feridas.', efeitos: [{ tipo: 'cura', valor: 4, em: 'conjurador' }] },
  pergaminhista: { eixo: 'area', texto: 'O espírito do animal estoura em área com o elemento da runa.', efeitos: [{ tipo: 'fase', ref: 'leitura_estouro', duracaoMs: 0, desde: 4 }] },
});

const formas = FORMAS.map((f) => ({
  ...BASE,
  id: `forma_${f.a}`,
  nome: f.nome,
  grau: 'B',
  nivelMinimo: 1,
  icone: `hab_forma_${f.a}`,
  tags: ['forma'],
  custoRecurso: 3,
  recargaMs: f.recargaMs,
  conjuracaoMs: 250,
  ...f.corpo,
  visual: { cor: f.cor, impacto: f.impacto, som: 'golpe', assinatura: `forma_${f.a}` },
  marcos: { 2: { texto: '+1 de alcance', alcance: 1 }, 4: { texto: 'Expõe quem a entrada atinge (+10%)', efeitos: [E.exposto(10, 3000)] } },
  evolucoes: { 3: ['brutal', 'eficiente'], 5: ['eco', 'longo_alcance'] },
  papel: f.papel,
  leituras: LEITURAS(f.golpe, f.corpo.politicaAlvo === 'aliados'),
}));

// --- Os golpes dos animais (o básico em forma): três por animal, alternados.
const basico = (id, nome, a, n, corpo, recargaMs = 1300, conjuracaoMs = 420) => ({
  ...BASE, id, nome, grau: 'B', icone: `hab_fera_${a}_${n}`, custoRecurso: 0, recargaMs, conjuracaoMs, ...corpo,
  visual: { impacto: 'corte', som: 'golpe', assinatura: `fera_${a}_${n}` }, basico: true, mobilidade: 'livre',
});
const GOLPES = {
  falcao: [['Bicada', contato(3, '1d8')], ['Garras do falcão', contato(3, '1d8', [E.sangrando(1, 2000)])], ['Rasante', contato(3, '1d10')]],
  lobo: [['Mordida em bote', contato(2, '1d8')], ['Patada', contato(2, '1d8')], ['Mordida sacudida', contato(2, '1d10', [E.sangrando(2, 3000)])]],
  urso: [['Patada de pé', contato(2, '1d12')], ['Gancho', contato(2, '1d10', [E.empurrao(1)])], ['Golpe das duas patas', contato(2, '1d12', [E.atordoar(250)])]],
  sapo: [['Língua', contato(4, '1d8')], ['Cabeçada', contato(2, '1d8')], ['Língua que puxa', contato(4, '1d8', [E.puxao(1)])]],
  tatu: [['Garra de cavar', contato(2, '1d8')], ['Casco', contato(2, '1d8', [E.escudo(4, 2000)])], ['Rolada curta', contato(2, '1d10', [E.empurrao(1)])]],
  revoada: [['Bicadas', contato(3, '1d6')], ['Revoada curta', emVolta(1, '1d6')], ['Olhos furados', contato(3, '1d6', [E.cego(20, 1500)])]],
  cervo: [['Chifrada', contato(2, '1d8', [E.empurrao(1)])], ['Coice', contato(2, '1d8')], ['Galhada florida', contato(2, '1d8', [E.cura(2)])]],
};
const RITMO = { falcao: [1100, 380], lobo: [1050, 360], urso: [1600, 520], sapo: [1400, 460], tatu: [1500, 480], revoada: [1100, 380], cervo: [1300, 420] };
const golpes = Object.entries(GOLPES).flatMap(([a, lista]) => lista.map(([nome, corpo], i) => basico(`fera_${a}_${i + 1}`, nome, a, i + 1, corpo, ...RITMO[a])));

// --- As peças doadas: o 3º golpe da quimera vem do animal que doa.
const PECAS = {
  falcao: ['Batida de asa', cone(2, '1d8', [E.empurrao(1)])],
  lobo: ['Crina eriçada', contato(2, '1d8', [E.sangrando(2, 3000)])],
  urso: ['Braço de urso', contato(2, '1d12', [E.empurrao(2)])],
  sapo: ['Língua de sapo', contato(4, '1d8', [E.puxao(2)])],
  tatu: ['Placas', contato(2, '1d8', [E.escudo(6, 3000)])],
  revoada: ['Manto de corvos', emVolta(1, '1d8', [E.cego(25, 1500)])],
  cervo: ['Galhada', contato(2, '1d8', [E.empurrao(1), E.cura(3)])],
};
const pecas = Object.entries(PECAS).map(([a, [nome, corpo]]) => ({ ...basico(`peca_${a}`, nome, a, 'peca', corpo, 1400, 440), visual: { impacto: 'corte', som: 'golpe', assinatura: `peca_${a}` } }));

// --- As garras: a família de arma do Druida (corpo a corpo, mesmo em humano), uma por desenho.
const garra = (id, nome, dano, efeitos = [], extra = {}) => ({
  ...BASE, id, nome, grau: 'B', icone: `hab_${id}`, custoRecurso: 0, recargaMs: 1300, conjuracaoMs: 400, ...contato(2, dano, efeitos),
  visual: { impacto: 'corte', som: 'golpe', assinatura: `arma_${id.replace('basico_', '')}` }, escalaRolagem: ['vontade', 'destreza'], basico: true, mobilidade: 'livre', ...extra,
});
const garras = [
  garra('garras_basico_ferro', 'Rasgo das garras', '1d8'),
  garra('garras_basico_serrilhadas', 'Garras serrilhadas', '1d8', [E.sangrando(2, 3000)]),
  garra('garras_basico_osso', 'Garras de osso em giro', '1d8', [], { variacao: { giroACada: 3 } }),
  garra('garras_basico_espinho', 'Garras de espinho', '1d8', [], { variacao: { cravarMs: 800 } }),
  garra('garras_basico_gemeas', 'Garras gêmeas', '1d6', [], { recargaMs: 1100, variacao: { ripostaMs: 1000 } }),
  garra('garras_basico_raiz', 'Garras de raiz', '1d8', [{ tipo: 'enraizado', duracaoMs: 400 }]),
  garra('garras_basico_presa', 'Garras de presa', '1d8', [], { variacao: { implosao: 1 } }),
  garra('garras_basico_pedra', 'Garras de pedra', '1d12', [E.atordoar(200)], { recargaMs: 1700, conjuracaoMs: 520 }),
  garra('garras_basico_vento', 'Garras de vento', '1d6', [], { alcanceCelulas: 3, recargaMs: 1200 }),
];

const novas = [...formas, ...golpes, ...pecas, ...garras];

// O skills.json tem linhas escritas à mão (a `entrega` numa linha só): em vez de reescrever o arquivo todo, separa os
// elementos da lista pelo texto (a profundidade das chaves), tira os do Druida e põe os novos no fim.
const texto = readFileSync(caminho, 'utf8');
const abre = texto.indexOf('[', texto.indexOf('"habilidades"'));
const fecha = texto.lastIndexOf(']');
const elementos = [];
let prof = 0;
let inicio = -1;
let emTexto = false;
for (let i = abre + 1; i < fecha; i++) {
  const c = texto[i];
  if (emTexto) {
    if (c === '\\') i++;
    else if (c === '"') emTexto = false;
    continue;
  }
  if (c === '"') emTexto = true;
  else if (c === '{') {
    if (prof === 0) inicio = i;
    prof++;
  } else if (c === '}') {
    prof--;
    if (prof === 0) elementos.push(texto.slice(inicio, i + 1));
  }
}
const ficam = elementos.filter((t) => !PREFIXOS.some((p) => JSON.parse(t).id.startsWith(p)));
const recuo = (t) => t.split('\n').map((l, i) => (i === 0 ? l : `    ${l}`)).join('\n');
const lista = [...ficam, ...novas.map((h) => recuo(JSON.stringify(h, null, 2)))].join(',\n    ');
writeFileSync(caminho, `${texto.slice(0, abre + 1)}\n    ${lista}\n  ${texto.slice(fecha)}`);
console.log(`${String(novas.length)} skills do Druida: ${String(formas.length)} formas, ${String(golpes.length)} golpes, ${String(pecas.length)} peças, ${String(garras.length)} garras`);
