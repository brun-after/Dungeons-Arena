// 26/12/2026 (D-251): as formas do Arqueiro que chegaram com a Flecha herdeira, o Feixe polar e a Linha do Espelho.
import { arte } from './arte';
import { receita } from './receita';

export const FORMAS_ARQUEIRO = {
  flecha_herdeira: receita('mao', 'reta', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'medio', 'pena', arte('linha', 'arco', 'raio')),
  explosao_gelo: receita('mao', 'reta', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'medio', 'gelo', arte('area', 'gelo')),
  linha_do_espelho: receita('mao', 'reta', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'medio', 'caco', arte('duo', 'arco', 'vento')),
  // Última Vontade: a linha que passa por todos e a volta carregada.
  ult_ultima_vontade: receita('mao', 'reta', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'medio', 'pena', arte('linha', 'arco', 'sagrado')),
  ult_ultima_vontade_1: receita('mao', 'reta', 'golpe', 'nenhuma', 'nenhuma', 'volta', 'grande', 'lamina', arte('linha', 'arco', 'raio')),
  // Dilúvio Herdado: o leito, a cheia e o transbordo.
  ult_diluvio_herdado: receita('mao', 'reta', 'golpe', 'trilha', 'nenhuma', 'ida', 'medio', 'pena', arte('linha', 'arco', 'vento')),
  ult_diluvio_herdado_1: receita('ceu', 'reta', 'salva', 'nenhuma', 'nenhuma', 'ida', 'graos', 'pena', arte('area', 'arco', 'fisico', 'chuva')),
  ult_diluvio_herdado_2: receita('ceu', 'reta', 'rajada', 'nenhuma', 'nenhuma', 'ida', 'graos', 'lamina', arte('area', 'arco', 'vento', 'onda')),
  // Árvore Genealógica: o tronco, os galhos e a copa.
  ult_arvore_genealogica: receita('mao', 'reta', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'medio', 'pena', arte('linha', 'arco', 'verde')),
  ult_arvore_genealogica_1: receita('circulos_frente', 'varredura', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'graos', 'pena', arte('cone', 'arco', 'verde')),
  ult_arvore_genealogica_2: receita('circulos_frente', 'varredura', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'graos', 'folha', arte('cone', 'arco', 'vento')),
  // Olhar Ancestral: o foco e as duas ondas na mesma faixa.
  ult_olhar_ancestral: receita('mao', 'reta', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'medio', 'olho', arte('linha', 'arco', 'raio')),
  ult_olhar_ancestral_1: receita('mao', 'radial', 'golpe', 'nenhuma', 'revestimento', 'ida', 'medio', 'olho', arte('mira', 'arco', 'raio'), true),
  ult_olhar_ancestral_2: receita('circulos_frente', 'reta', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'graos', 'cintilar', arte('linha', 'raio', 'arco', 'onda')),
  ult_olhar_ancestral_3: receita('circulos_frente', 'reta', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'medio', 'cintilar', arte('linha', 'raio', 'vento', 'onda')),
  // Estopim: a linha no chão, a faísca que corre por ela e a carga.
  ult_estopim: receita('mao', 'reta', 'golpe', 'trilha', 'nenhuma', 'ida', 'medio', 'pena', arte('linha', 'arco', 'fogo')),
  ult_estopim_1: receita('chao', 'reta', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'graos', 'brasa', arte('linha', 'fogo', 'arco')),
  ult_estopim_2: receita('chao', 'radial', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'grande', 'brasa', arte('area', 'fogo', 'psiquico', 'onda')),
  // Corrente de Família: a costura, o tranco e o último elo.
  ult_corrente_de_familia: receita('mao', 'reta', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'medio', 'elo', arte('linha', 'arco', 'fisico')),
  ult_corrente_de_familia_1: receita('mao', 'reta', 'golpe', 'nenhuma', 'nenhuma', 'volta', 'medio', 'elo', arte('linha', 'fisico', 'arco', 'elo')),
  ult_corrente_de_familia_2: receita('mao', 'reta', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'grande', 'elo', arte('linha', 'arco', 'sangue', 'elo')),
};
