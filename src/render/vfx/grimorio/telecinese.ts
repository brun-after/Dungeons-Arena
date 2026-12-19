import { arte, type Figura } from './arte';
import type { Forma } from './formas';

function lascas(figura: Figura): Forma {
  return {
    origem: 'chao', trajetoria: 'convergente', cadencia: 'golpe', marca: 'nenhuma',
    permanencia: 'nenhuma', sentido: 'ida', corpo: 'medio', textura: 'rocha',
    visual: arte(figura, 'psiquico', 'fisico', 'fissura'),
  };
}

export const FORMAS_TELECINESE = {
  telecinese_redemoinho: lascas('anel'),
  telecinese_arremesso: lascas('linha'),
  telecinese_lanca: lascas('ponta'),
  telecinese_cerco: lascas('parede'),
  telecinese_trinca: lascas('pilar'),
  telecinese_rajada: lascas('mira'),
  telecinese_puxao: lascas('arco'),
  telecinese_chuva: lascas('area'),
  telecinese_leque: lascas('cone'),
  telecinese_prensa: lascas('duo'),
};
