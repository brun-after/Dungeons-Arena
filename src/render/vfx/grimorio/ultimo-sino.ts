import { arte } from './arte';
import { receita } from './receita';

export const FORMAS_SINO = {
  sino_raspa_magia: receita('sob_alvo', 'radial', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'medio', 'mira_alvo', arte('area', 'veneno', 'terra', 'sinal'), true),
  sino_estalo_magia: receita('mao', 'varredura', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'grande', 'rocha', arte('onda', 'fisico', 'raio', 'fissura')),
  sino_mariposa_magia: receita('circulos_frente', 'reta', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'graos', 'pena', arte('ponta', 'lua', 'psiquico', 'asas')),
  sino_relicario_magia: receita('chao', 'radial', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'medio', 'gota_viva', arte('anel', 'osso', 'verde', 'vigia')),
  sino_agulhao_magia: receita('mao', 'reta', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'medio', 'gelo', arte('linha', 'gelo', 'prata', 'espiral')),
  sino_ceifaluz_magia: receita('mao', 'varredura', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'medio', 'lamina', arte('arco', 'sangue', 'trevas', 'corte')),
  sino_escrivao_magia: receita('ceu', 'radial', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'graos', 'pena', arte('area', 'terra', 'fogo', 'chuva')),
  sino_haldora_magia: receita('circulos_frente', 'reta', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'graos', 'gelo', arte('ponta', 'gelo', 'lua', 'chuva')),
  sino_carcereiro_magia: receita('mao', 'varredura', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'medio', 'osso', arte('prisao', 'fisico', 'fogo', 'elo')),
  sino_voraz_magia: receita('sob_alvo', 'radial', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'grande', 'olho', arte('anel', 'trevas', 'psiquico', 'olho'), true),
  sino_fundidor_magia: receita('mao', 'reta', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'grande', 'brasa', arte('ponta', 'fogo', 'terra', 'flores')),
  sino_estandarte_magia: receita('mao', 'varredura', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'medio', 'lamina', arte('cone', 'prata', 'fisico', 'onda')),
  sino_barqueira_magia: receita('chao', 'radial', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'graos', 'osso', arte('onda', 'osso', 'verde', 'costelas')),
  sino_astrolabio_magia: receita('circulos_frente', 'reta', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'medio', 'cintilar', arte('ponta', 'psiquico', 'lua', 'espiral')),
  sino_cerva_magia: receita('mao', 'varredura', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'medio', 'garra', arte('arco', 'sagrado', 'osso', 'chifre')),
  sino_vaelthor_magia: receita('sob_alvo', 'radial', 'golpe', 'nenhuma', 'nenhuma', 'ida', 'grande', 'runa2', arte('pilar', 'sagrado', 'trevas', 'onda')),
};
