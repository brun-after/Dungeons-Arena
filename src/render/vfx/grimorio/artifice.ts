// Marco 63 (23/12/2026, D-237): o traço de cada golpe do Artífice. A matéria é a da runa que o acende (o estampido, a
// placa, o som, o vapor, o punho, os dentes, a luz) e o gesto é o da forma do golpe, lida dos dados. A peça em 3D já é o
// corpo do golpe, então aqui nada tem marca nem permanência.
import dados from '../../../data/artifice.json';
import { arte, type Arte, type Motivo, type Tinta } from './arte';
import type { Forma } from './formas';
import { receita } from './receita';

type Runa = 'disparo' | 'guarda' | 'ruido' | 'sopro' | 'impacto' | 'corte' | 'foco';
const MATERIA: Readonly<Record<Runa, { textura: Forma['textura']; tintas: readonly [Tinta, Tinta]; motivo: Motivo }>> = {
  disparo: { textura: 'brasa', tintas: ['fisico', 'fogo'], motivo: 'sinal' },
  guarda: { textura: 'hexagono', tintas: ['fisico', 'arco'], motivo: 'guarda' },
  ruido: { textura: 'onda_som', tintas: ['prata', 'raio'], motivo: 'onda' },
  sopro: { textura: 'fumaca2', tintas: ['vento', 'prata'], motivo: 'espiral' },
  impacto: { textura: 'engrenagem', tintas: ['arco', 'fisico'], motivo: 'fissura' },
  corte: { textura: 'lamina', tintas: ['prata', 'arco'], motivo: 'corte' },
  foco: { textura: 'cintilar', tintas: ['sagrado', 'prata'], motivo: 'raio' },
};
const traco = (figura: Arte['figura'], m: (typeof MATERIA)[Runa], ...mais: Motivo[]): Arte => arte(figura, m.tintas[0], m.tintas[1], m.motivo, ...mais);

/** O gesto pela forma do golpe: o tiro voa, o soco varre, a área abre em volta ou na mira. */
function doGolpe(g: { icone: string; politicaImpacto: string; tipoArea: string }): Forma {
  const m = MATERIA[g.icone.replace('hab_tec_', '') as Runa];
  if (g.politicaImpacto === 'projetil') return receita('mao', 'reta', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'medio', m.textura, traco('ponta', m));
  if (g.politicaImpacto === 'contato') return receita('mao', 'varredura', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'medio', m.textura, traco('arco', m));
  if (g.politicaImpacto === 'proprio') return receita('mao', 'radial', 'golpe', 'nenhuma', 'revestimento', 'ida', 'medio', m.textura, traco('casca', m), true);
  switch (g.tipoArea) {
    case 'cone': return receita('mao', 'reta', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'medio', m.textura, traco('cone', m));
    case 'linha': return receita('mao', 'reta', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'grande', m.textura, traco('linha', m));
    case 'quadrado': return receita('sob_alvo', 'radial', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'grande', m.textura, traco('area', m));
    default: return receita('chao', 'radial', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'medio', m.textura, traco('anel', m));
  }
}

const desmonte = (runa: Runa, trajetoria: Forma['trajetoria'] = 'radial'): Forma =>
  receita('chao', trajetoria, 'golpe', 'nenhuma', 'nenhuma', 'ida', 'medio', MATERIA[runa].textura, traco('onda', MATERIA[runa]));
/** O Núcleo vai girando e volta: um dardo com a matéria de cada um. */
const nucleo = (textura: Forma['textura'], a: Tinta, b: Tinta, ...motivos: Motivo[]): Forma =>
  receita('mao', 'reta', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'medio', textura, arte('ponta', a, b, ...motivos));
/** A Obra-prima monta em volta de quem a chamou: as peças vêm de fora e se fecham. */
const obra = (runa: Runa): Forma =>
  receita('mao', 'radial', 'golpe', 'nenhuma', 'revestimento', 'ida', 'grande', 'engrenagem', arte('casca', MATERIA[runa].tintas[0], MATERIA[runa].tintas[1], ...(runa === 'corte' ? [] : [MATERIA[runa].motivo])), true);

const DA_PECA: Readonly<Record<string, Runa>> = { canhao: 'disparo', barreira: 'guarda', bobina: 'ruido', fole: 'sopro', braco: 'impacto', serra: 'corte', lente: 'foco' };

export const FORMAS_ARTIFICE: Readonly<Record<string, Forma>> = {
  ...Object.fromEntries(dados.golpes.map((g) => [g.id, doGolpe(g)])),
  ...Object.fromEntries(dados.obras.flatMap((o) => {
    const f = obra(DA_PECA[o.id.split('_')[3] ?? ''] ?? 'impacto');
    return [[o.id, f], [`${o.id}_1`, f]];
  })),
  construto_canhao: desmonte('disparo'), construto_barreira: desmonte('guarda'), construto_bobina: desmonte('ruido', 'orbita'), construto_fole: desmonte('sopro', 'espiral'),
  construto_braco: desmonte('impacto'), construto_serra: desmonte('corte', 'orbita'), construto_lente: desmonte('foco'),
  nucleo_cobre: nucleo('cintilar', 'arco', 'fisico'), nucleo_ferro_velho: nucleo('engrenagem', 'fisico', 'terra'),
  nucleo_giroscopio: nucleo('fatia_aro', 'prata', 'arco', 'espiral'), nucleo_astrolabio: nucleo('cintilar', 'sagrado', 'lua', 'sinal'),
  nucleo_bobinado: nucleo('onda_som', 'raio', 'arco', 'onda'), nucleo_quartzo: nucleo('caco', 'gelo', 'prata'),
  nucleo_geodo: nucleo('rocha', 'terra', 'psiquico'), nucleo_relicario: nucleo('clarao', 'sagrado', 'cura', 'cura'), nucleo_fulguria: nucleo('cintilar', 'raio', 'prata', 'raio'),
  deslize_de_engate: receita('mao', 'reta', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'medio', 'cintilar', arte('linha', 'arco', 'raio', 'salto')),
  monorroda: receita('mao', 'orbita', 'golpe', 'nenhuma', 'revestimento', 'ida', 'medio', 'engrenagem', arte('anel', 'arco', 'prata', 'espiral')),
  remanejar: receita('sob_alvo', 'convergente', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'medio', 'elo', arte('duo', 'psiquico', 'arco', 'troca')),
};

const combo = (origem: Forma['origem'], trajetoria: Forma['trajetoria'], textura: Forma['textura'], visual: Arte, contrair = false): Forma =>
  receita(origem, trajetoria, 'golpe', 'nenhuma', 'nenhuma', 'ida', 'medio', textura, visual, contrair);
export const COMBOS_ARTIFICE: Readonly<Record<string, Forma>> = {
  salva_de_abertura: combo('chao', 'radial', 'hexagono', arte('onda', 'fisico', 'fogo', 'guarda', 'sinal')),
  polvora_solta: combo('sob_alvo', 'radial', 'brasa', arte('area', 'fogo', 'fisico', 'fissura')),
  estatica_no_cano: combo('mao', 'caotica', 'cintilar', arte('ponta', 'raio', 'prata', 'raio')),
  folego_longo: combo('mao', 'radial', 'fumaca2', arte('onda', 'cura', 'vento', 'cura')),
  trilho_de_dentes: combo('mao', 'reta', 'lamina', arte('linha', 'sangue', 'prata', 'corte', 'salto')),
  lamina_no_cano: combo('mao', 'varredura', 'lamina', arte('arco', 'prata', 'fogo', 'corte')),
  ponto_de_fogo: combo('sob_alvo', 'convergente', 'cintilar', arte('mira', 'sagrado', 'fogo', 'olho')),
  casa_de_maquinas: combo('mao', 'radial', 'hexagono', arte('casca', 'fisico', 'cura', 'guarda', 'cura'), true),
  quebra_de_mare: combo('sob_alvo', 'radial', 'hexagono', arte('prisao', 'prata', 'raio', 'prisao'), true),
  caldeira_cheia: combo('mao', 'reta', 'fumaca2', arte('cone', 'vento', 'fogo', 'salto')),
  moinho: combo('chao', 'orbita', 'lamina', arte('anel', 'prata', 'arco', 'espiral', 'corte')),
  luz_que_corta: combo('mao', 'reta', 'caco', arte('cone', 'sagrado', 'sangue', 'corte')),
  vidro_e_fio: combo('chao', 'radial', 'onda_som', arte('rede', 'prata', 'raio', 'onda')),
  sucata_em_voo: combo('mao', 'convergente', 'engrenagem', arte('linha', 'arco', 'fisico', 'troca')),
  parede_de_refugo: combo('chao', 'radial', 'engrenagem', arte('parede', 'fisico', 'terra', 'guarda')),
  alvo_na_bancada: combo('ceu', 'reta', 'engrenagem', arte('prisao', 'arco', 'fisico', 'elo', 'fissura')),
  campo_minado_de_latao: combo('chao', 'orbita', 'engrenagem', arte('area', 'arco', 'prata', 'corte')),
  tiro_pela_lente: combo('circulos_frente', 'reta', 'cintilar', arte('linha', 'sagrado', 'prata', 'raio')),
  couraca_dobrada: combo('mao', 'radial', 'hexagono', arte('casca', 'fisico', 'prata', 'guarda'), true),
  eco_do_ruido: combo('mao', 'radial', 'onda_som', arte('onda', 'prata', 'lua', 'onda')),
};
