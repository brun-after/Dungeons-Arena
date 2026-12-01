import type { Emissao } from '../../presets-particula';
import { em } from '../emissoes';

// A cada amostra da trajetória real o material tem sua própria queda, arrasto e tempo de dissipação.
const marca = (textura: Emissao['textura'], vida: number, escala: number, giro: number, gravidade: number, opcoes: Partial<Emissao> = {}) =>
  em({ textura, quantidade: 1, vidaMs: [vida*0.8,vida], velocidade: [-25,-9], direcao: 'orientada',
    escala: [escala,escala*0.21], alpha: [0.78,0], giro: [giro*0.7,giro], gravidade, ...opcoes });

export const RASTROS_DO_ARSENAL: Readonly<Record<string,readonly Emissao[]>> = {
  arma_espada:[marca('arco_golpe',185,0.46,-4,0)],
  arma_besta:[marca('lasca',105,0.22,1,32,{esticar:0.12})],
  arma_composto:[marca('onda_som',150,0.30,0,0,{escala:[0.13,0.34],aditivo:true})],
  arma_arcocurto:[marca('faisca',82,0.25,0,0,{abertura:0.28,quantidade:2})],
  arma_arco:[marca('flecha',155,0.43,0,0,{alpha:[0.40,0]})],
  arma_elfico:[marca('folha',390,0.28,5,46,{abertura:0.5})],
  arma_chifre:[marca('fumaca2',215,0.24,-3,25,{escala:[0.16,0.37]})],
  arma_arcoguerra:[marca('brasa',210,0.25,6,125,{quantidade:2,abertura:0.57})],
  arma_arcocaca:[marca('pena',275,0.27,-4,49)],
  arma_tomo:[marca('runa',240,0.32,4,-13,{aditivo:true})],
  arma_estelar:[marca('estrela',300,0.32,5,21,{aditivo:true,raio:3})],
  arma_espelhos:[marca('estilhaco',235,0.30,-7,20,{quantidade:2,abertura:0.72})],
  arma_orbital:[marca('elo',210,0.36,5,-12,{aditivo:true}),marca('cintilar',135,0.12,-2,0,{raio:4})],
  arma_vazio:[marca('fumaca2',350,0.32,-3,-34,{escala:[0.19,0.50],cor:0x4a395a})],
  arma_chakram:[marca('elo',190,0.38,8,0)],
  arma_adaga:[marca('corte',112,0.26,0,0,{esticar:0.15})],
  arma_machadinha:[marca('lasca',200,0.32,9,95,{abertura:0.34})],
  arma_shuriken:[marca('estrela',125,0.29,-13,0)],
  arma_duplo:[marca('arco_golpe',165,0.31,-7,0,{quantidade:2,abertura:0.66})],
  arma_arpeu:[marca('elo',260,0.30,0,28,{velocidade:[0,0],escala:[0.30,0.25]})],
  arma_falcoeiro:[marca('pena',320,0.35,6,48)],
  arma_serrilhado:[marca('estilhaco',150,0.32,12,86,{quantidade:2,abertura:0.44})],
  arma_bumerangue:[marca('arco_golpe',185,0.29,-4,12,{alpha:[0.45,0]})],
};
