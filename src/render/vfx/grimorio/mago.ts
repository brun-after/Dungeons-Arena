import { arte } from './arte';
import { receita } from './receita';

export const FORMAS_MAGO = {
  forja_de_auras: receita('circulos_frente', 'reta', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'grande', 'rocha', arte('linha', 'gelo', 'terra', 'fissura')),
  lanca_errante: receita('circulos_atras', 'reta', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'medio', 'cintilar', arte('ponta', 'raio', 'lua', 'sinal')),
  olho_do_ciclone: receita('mao', 'espiral', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'graos', 'runa2', arte('anel', 'vento', 'psiquico', 'olho')),
  prisma_de_eco: receita('chao', 'orbita', 'golpe', 'nenhuma', 'revestimento', 'ida', 'grande', 'runa3', arte('casca', 'sagrado', 'lua')),
  moncao_arcana: receita('ceu', 'parabola', 'salva', 'nenhuma', 'nenhuma', 'ida', 'graos', 'chama4', arte('area', 'fogo', 'raio', 'chuva')),
  elo_dos_astros: receita('mao', 'convergente', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'medio', 'gelo', arte('ponta', 'gelo', 'lua', 'sinal')),
};
