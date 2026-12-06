// Ajudantes do gerador das ultimates do marco 59 (D-214). Cada ultimate é descrita em poucas linhas nos arquivos das
// classes; daqui saem as definições completas (principal + etapas), os marcos por rank e as leituras por estilo.

export const ULTS = [];

const BASE = {
  custoRecurso: 0, recargaMs: 0, interrupcao: 'ininterrupta', velocidadeProjetil: 0, grau: 'S',
};

// --- Formas de golpe (o que cada etapa faz).
export const naMira = (raio, dano, efeitos = [], o = {}) => ({ politicaAlvo: 'celula', politicaImpacto: 'area', tipoArea: o.tipo ?? 'quadrado', raioArea: raio, alcanceCelulas: o.alcance ?? 7, formulaDano: dano, formulaCura: o.cura ?? null, efeitos });
export const emVolta = (raio, dano, efeitos = [], o = {}) => ({ politicaAlvo: 'hostil', politicaImpacto: 'area', tipoArea: 'ao_redor', raioArea: raio, alcanceCelulas: 0, formulaDano: dano, formulaCura: o.cura ?? null, efeitos });
export const linha = (alcance, dano, efeitos = [], o = {}) => ({ politicaAlvo: o.alvo ?? 'hostil', politicaImpacto: 'area', tipoArea: 'linha', raioArea: o.largura ?? 0, alcanceCelulas: alcance, formulaDano: dano, formulaCura: null, efeitos });
export const cone = (raio, dano, efeitos = [], o = {}) => ({ politicaAlvo: 'hostil', politicaImpacto: 'area', tipoArea: 'cone', raioArea: raio, alcanceCelulas: o.alcance ?? raio, formulaDano: dano, formulaCura: null, efeitos });
export const contato = (alcance, dano, efeitos = []) => ({ politicaAlvo: 'hostil', politicaImpacto: 'contato', tipoArea: 'nenhuma', raioArea: 0, alcanceCelulas: alcance, formulaDano: dano, formulaCura: null, efeitos });
export const aliados = (raio, efeitos = [], cura = null) => ({ politicaAlvo: 'aliados', politicaImpacto: 'area', tipoArea: 'ao_redor', raioArea: raio, alcanceCelulas: 0, formulaDano: null, formulaCura: cura, efeitos });
export const si = (efeitos = [], cura = null) => ({ politicaAlvo: 'proprio', politicaImpacto: 'proprio', tipoArea: 'nenhuma', raioArea: 0, alcanceCelulas: 0, formulaDano: null, formulaCura: cura, efeitos });

// --- Efeitos (o formato do skills.json).
export const E = {
  exposto: (pct = 15, ms = 4000) => ({ tipo: 'exposto', pct, duracaoMs: ms }),
  resfriado: (pct = 35, ms = 2500) => ({ tipo: 'resfriado', pct, duracaoMs: ms }),
  atordoar: (ms = 800) => ({ tipo: 'atordoar', duracaoMs: ms }),
  enraizado: (ms = 1500) => ({ tipo: 'enraizado', duracaoMs: ms }),
  preso: (ms = 1200) => ({ tipo: 'sem_movimento', duracaoMs: ms }),
  silenciar: (ms = 1500) => ({ tipo: 'silenciar', duracaoMs: ms }),
  puxao: (v = 1) => ({ tipo: 'puxao', valor: v }),
  empurrao: (v = 2) => ({ tipo: 'empurrao', valor: v }),
  escudo: (v = 10, ms = 5000, em = undefined) => ({ tipo: 'escudo', valor: v, duracaoMs: ms, ...(em && { em }) }),
  cura: (v = 6, em = undefined) => ({ tipo: 'cura', valor: v, ...(em && { em }) }),
  curaTempo: (v = 3, ms = 5000) => ({ tipo: 'cura_periodica', valor: v, duracaoMs: ms }),
  bonus: (pct = 20, ms = 6000, em = undefined) => ({ tipo: 'bonus_dano', pct, duracaoMs: ms, ...(em && { em }) }),
  acelerado: (pct = 30, ms = 4000, em = undefined) => ({ tipo: 'acelerado', pct, duracaoMs: ms, ...(em && { em }) }),
  definhando: (pct = 25, ms = 4000) => ({ tipo: 'definhando', pct, duracaoMs: ms }),
  executar: (pct = 20) => ({ tipo: 'executar', pct }),
  invocar: (ref, n = 2, ms = 10000, copia = false) => ({ tipo: 'invocar_temporario', ref, valor: n, duracaoMs: ms, ...(copia && { copiaDoPet: true }) }),
  avanco: (v = 4) => ({ tipo: 'avanco', valor: v, em: 'conjurador' }),
  imune: (ms = 1000) => ({ tipo: 'imune_dano', duracaoMs: ms, em: 'conjurador' }),
  imuneSi: (ms = 1000) => ({ tipo: 'imune_dano', duracaoMs: ms }),
  critico: (ms = 4000) => ({ tipo: 'critico_garantido', duracaoMs: ms }),
  recarga: (pct = 30, ms = 5000) => ({ tipo: 'ab_recarga', pct, duracaoMs: ms }),
  marca: (pct = 20, ms = 6000) => ({ tipo: 'marca_cacador', pct, duracaoMs: ms }),
  desafiado: (pct = 15, ms = 3000) => ({ tipo: 'desafiado', pct, duracaoMs: ms }),
  comandar: (pct = 30, ms = 5000) => ({ tipo: 'comandar_mortos', pct, duracaoMs: ms }),
  intercepta: (v = 5, ms = 5000) => ({ tipo: 'intercepta', valor: v, duracaoMs: ms }),
  eco: (v = 6, ms = 900) => ({ tipo: 'efeito_atrasado', duracaoMs: ms, interno: { tipo: 'dano_direto', valor: v } }),
  armadilha: (v = 6, ms = 20000, raizMs = 1500) => ({ tipo: 'armadilha', valor: v, duracaoMs: ms, efeito: { enraizado: raizMs } }),
};

// --- Leituras por estilo: o molde de cada eixo, com o texto escrito a partir da imagem da ultimate (`img`) e da voz
// do estilo. A ultimate pode trocar o texto ou o efeito de qualquer estilo (`estilos` na descrição).
const MOLDES = {
  area: (u, voz) => ({ eixo: 'area', texto: `${voz}: ${u.img} se espalha (+1 de raio) e deixa os atingidos expostos.`, efeitos: [{ ...E.exposto(10, 3000) }], ajustes: { raio: 1, desde: 4 } }),
  alvos: (u, voz) => ({ eixo: 'alvos', texto: `${voz}: ${u.img} salta para mais dois inimigos fora do alcance.`, efeitos: [], ajustes: { saltos: 2, saltoPct: 40, desde: 3 } }),
  eco: (u, voz) => ({ eixo: 'eco', texto: `${voz}: ${u.img} ecoa; um instante depois, o golpe volta sobre os mesmos.`, efeitos: [E.eco(8, 900)] }),
  controle: (u, voz) => ({ eixo: 'controle', texto: `${voz}: ${u.img} pesa sobre quem atinge (lentos e, no auge, presos).`, efeitos: [E.resfriado(40, 3000), { ...E.enraizado(1000), desde: 7 }] }),
  sustento: (u, voz) => ({ eixo: 'sustento', texto: `${voz}: cada inimigo que ${u.img} atinge devolve vida a você.`, efeitos: [E.cura(5, 'conjurador')] }),
  grupo: (u, voz) => ({ eixo: 'grupo', texto: `${voz}: ${u.img} cobre os aliados em volta com um escudo.`, efeitos: [E.escudo(10, 5000, 'aliados')] }),
  marca: (u, voz) => ({ eixo: 'marca', texto: `${voz}: quem ${u.img} atinge fica marcado e leva mais dano de você.`, efeitos: [E.marca(15, 6000)] }),
  perfuracao: (u, voz) => ({ eixo: 'perfuracao', texto: `${voz}: ${u.img} fura defesas e sai mais forte (+20% de dano).`, efeitos: [], ajustes: { danoPct: 120, desde: 3 } }),
  invocacao: (u, voz) => ({ eixo: 'invocacao', texto: `${voz}: ${u.img} chama mais um servo (e o que já vinha dura mais).`, efeitos: [], ajustes: { invocacoes: 1, desde: 3 } }),
};

/** O eixo principal e a voz de cada estilo (como o texto da leitura começa). */
export const ESTILOS = {
  mago: { artilheiro: ['area', 'Artilharia'], ocultista: ['eco', 'Ocultismo'], encantador: ['controle', 'Encanto'], guardiao: ['grupo', 'Guarda arcana'], lamina_runica: ['alvos', 'Lâmina rúnica'] },
  guerreiro: { carniceiro: ['sustento', 'Carnificina'], duelista: ['eco', 'Duelo'], runico: ['alvos', 'Runas de guerra'], comandante: ['grupo', 'Comando'], baluarte: ['controle', 'Baluarte'] },
  arqueiro: { atirador: ['alvos', 'Tiro rápido'], mira_firme: ['perfuracao', 'Mira firme'], inabalavel: ['controle', 'Inabalável'], cacador: ['marca', 'Caça'], flecheiro_arcano: ['area', 'Flecha arcana'] },
  necromante: { senhor_da_horda: ['invocacao', 'Horda'], mestre_de_elite: ['marca', 'Elite'], pestilento: ['area', 'Pestilência'], pacto_de_sangue: ['sustento', 'Pacto de sangue'], ceifador: ['eco', 'Ceifa'] },
  aventureiro: { mestre_de_feras: ['invocacao', 'Feras'], batedor: ['perfuracao', 'Batedor'], implacavel: ['eco', 'Implacável'], sobrevivente: ['sustento', 'Sobrevivência'], pergaminhista: ['area', 'Xamã'] },
  alquimista: { prismatico: ['area', 'Prisma'], hermetico: ['controle', 'Hermetismo'], artifice: ['grupo', 'Artifício'], condensador: ['eco', 'Condensação'], andarilho_de_prata: ['alvos', 'Caminho de Prata'] },
};

/** A invocação que o estilo de invocação traz quando a ultimate não tem servo próprio. */
const SERVO_DO_ESTILO = { necromante: 'esqueleto_profano', aventureiro: 'lobo_espiritual' };

function leiturasDe(u) {
  const saida = {};
  for (const [estilo, [eixo, voz]] of Object.entries(ESTILOS[u.classe])) {
    let l = MOLDES[eixo](u, voz);
    // Sem invocação na ultimate, o estilo de invocação traz um servo próprio por pouco tempo.
    if (eixo === 'invocacao' && !u.invoca) l = { eixo, texto: `${voz}: ${u.img} traz um servo que luta ao seu lado por um tempo.`, efeitos: [{ ...E.invocar(SERVO_DO_ESTILO[u.classe], 1, 6000, u.classe === 'aventureiro'), em: 'conjurador' }] };
    // Na ultimate que só cura ou protege, os estilos de golpe viram proteção (a forma do golpe não cabe nela).
    const extra = u.estilos?.[estilo];
    if (extra) l = { ...l, ...extra, eixo: extra.eixo ?? l.eixo };
    if (l.ajustes && !u.area && (l.ajustes.raio || l.ajustes.saltos)) delete l.ajustes;
    if (l.ajustes === undefined) delete l.ajustes;
    saida[estilo] = l;
  }
  return saida;
}

/** O crescimento pelo nível: o rank 2 e o 4 alargam; o 3 aprofunda; o 5 abre o círculo uma segunda vez. */
function marcosDe(u, principal, etapas) {
  const area = principal.politicaImpacto === 'area' && principal.tipoArea !== 'nenhuma';
  const m = {
    2: { texto: u.nivel?.[2] ?? (area ? 'O círculo cresce: +1 de raio.' : 'O círculo cresce e a magia pesa mais (+10%).'), ...(area ? { raio: 1 } : { danoPct: 10 }) },
    3: { texto: u.nivel?.[3] ?? 'Mais funda: +15% de dano e cura.', danoPct: 15 },
    4: { texto: u.nivel?.[4] ?? (area ? 'O segundo anel do círculo abre: +1 de raio.' : 'O segundo anel do círculo abre: +15%.'), ...(area ? { raio: 1 } : { danoPct: 15 }) },
  };
  const ultima = etapas.at(-1);
  if (ultima) m[5] = { texto: u.nivel?.[5] ?? 'O círculo se abre uma segunda vez: a última etapa volta.', efeitos: [{ tipo: 'fase', ref: ultima.id, duracaoMs: ultima.apos + 700, ...(ultima.emSi && { em: 'conjurador' }) }] };
  else m[5] = { texto: u.nivel?.[5] ?? 'O círculo se abre por inteiro: +20%.', danoPct: 20 };
  return m;
}

function marcosDaEtapa(e) {
  const area = e.politicaImpacto === 'area' && e.tipoArea !== 'nenhuma' && e.tipoArea !== 'linha';
  if (!area) return undefined;
  return { 2: { texto: '+1 de raio', raio: 1 }, 4: { texto: '+1 de raio', raio: 1 } };
}

/**
 * Uma ultimate. `principal` é o golpe da abertura (no fim da conjuração); `etapas` saem depois, cada uma `apos` ms
 * depois do lançamento (`emSi`: no lugar de quem conjura, não na mira).
 */
export function ult(classe, par, d) {
  const id = `ult_${d.id}`;
  const visual = (cor, som = 'nivel') => ({ cor, impacto: 'runas', camera: 'forte', som, assinatura: `ult_${classe}` });
  const tags = ['ultimate', ...(d.tags ?? [])];
  const etapas = (d.etapas ?? []).map((e, i) => ({ ...e, id: `${id}_${i + 1}` }));
  // O espetáculo inteiro (a conjuração e a última etapa) tem no mínimo 2 s: a conjuração alonga o que faltar.
  const ultimaEtapa = Math.max(0, ...etapas.map((e) => e.apos));
  const conj = Math.max(d.conjuracaoMs ?? 1100, 2000 - ultimaEtapa);
  const principal = {
    ...BASE, ...d.principal, conjuracaoMs: conj, icone: `sig_ult_${d.glifo}`, tipoAtaque: d.ataque ?? ataqueDa(classe), tags, id, nome: d.nome, papel: d.papel ?? 'dano',
    efeitos: [...d.principal.efeitos, ...etapas.map((e) => ({ tipo: 'fase', ref: e.id, duracaoMs: e.apos, ...(e.emSi && { em: 'conjurador' }) }))],
    visual: visual(d.cor),
  };
  const u = { ...d, classe, invoca: [d.principal, ...etapas].some((x) => x.efeitos.some((e) => e.tipo === 'invocar_temporario')), area: principal.politicaImpacto === 'area' };
  principal.marcos = marcosDe(u, principal, etapas);
  principal.leituras = leiturasDe(u);
  const defsEtapas = etapas.map((e) => {
    const { apos, emSi, nome, ...resto } = e;
    void apos; void emSi;
    const marcos = marcosDaEtapa(resto);
    return { ...BASE, conjuracaoMs: 0, ...resto, icone: `sig_ult_${d.glifo}`, tipoAtaque: d.ataque ?? ataqueDa(classe), tags, nome: `${d.nome} (${nome})`, papel: e.papel ?? 'dano', visual: visual(d.cor, 'golpe'), interna: true, ...(marcos && { marcos }) };
  });
  ULTS.push({
    meta: { id, classe, par, nome: d.nome, texto: d.texto, circulo: { plano: d.plano, onde: d.onde } },
    defs: [principal, ...defsEtapas],
    textos: { narrativa: d.narrativa, visual: d.visual, doa: d.doa },
  });
}

const ataqueDa = (classe) => (classe === 'mago' || classe === 'necromante' || classe === 'alquimista' ? 'magico' : 'fisico');
