// Assinaturas visuais das skills (marco 26, 29/10/2026, D-124). Só os nomes: a lista fechada que o campo
// `visual.assinatura` aceita (o parser confere) e os toques de `visual.variante`. O desenho de cada uma fica no render
// (render/vfx/assinaturas.ts), que precisa cobrir todos os nomes daqui.

import { ASSINATURAS_CRIATURAS } from './assinaturas-criaturas';

export const ASSINATURAS_VISUAIS = [
  'cataclismo', 'salva_de_flechas', 'golpe_de_execucao', 'tiro_de_supressao',
  ...ASSINATURAS_CRIATURAS,
  // Fogo.
  'bola_de_fogo', 'bola_de_fogo_projetil', 'explosao_de_fogo', 'lamina_em_brasa', 'ciclone_de_fogo', 'anel_de_chamas',
  'pilar_de_fogo', 'incinerar', 'rastro_de_fogo', 'meteoro', 'chuva_de_brasas', 'lanca_chamas', 'risco_de_fogo', 'mao_em_chamas',
  'chamas_sombrias',
  // Corrente.
  'corrente', 'corrente_sombria', 'grilhoes', 'turbilhao_de_correntes', 'ariete', 'laco',
  // Raio.
  'relampago', 'raio_em_cadeia', 'feixe_eletrico', 'esfera_de_plasma', 'tempestade_de_raios', 'toque_eletrico',
  'cone_eletrico', 'mergulho_do_trovao',
  // Marco 42 (15/11/2026, D-176): o vento.
  'lamina_de_ar', 'lufada', 'corrente_de_ar', 'vendaval', 'tapa_de_ar', 'rajada', 'manto_de_vento',
  // Gelo.
  'lanca_de_gelo', 'nova_glacial', 'chao_congelado', 'cometa_de_gelo', 'estilhaco_de_gelo', 'cone_de_gelo', 'feixe_polar',
  'toque_de_gelo', 'tempestade_de_gelo',
  // Terra.
  'pedregulho', 'estaca_de_pedra', 'abalo_sismico', 'muralha_de_pedra', 'salto_esmagador', 'pele_de_pedra',
  'queda_de_aco', 'golpe_pesado',
  // Veneno.
  'dardo_toxico', 'nevoa_venenosa', 'seiva_corrosiva', 'golpe_viscoso', 'cone_toxico', 'poca_toxica',
  // Trevas e necromancia.
  'cranio', 'garras_do_ossuario', 'ceifa_de_almas', 'mortalha', 'explosao_cadaverica', 'levante_profano', 'fios_de_vida',
  // 07/11/2026 (D-136): a lança de osso que sai do peito do morto.
  'lanca_de_osso',
  'juizo_das_trevas',
  'comando_sepulcral', 'golpe_sombrio', 'raio_vampirico', 'dardo_de_sangue', 'passo_sombrio', 'veu_da_noite', 'forma_espectral', 'troca_sombria', 'invocacao',
  'campo_de_ossos', 'hoste_espectral', 'marca_sombria', 'peste',
  // Arcano e psíquico.
  'dardo_arcano', 'seta_arcana', 'flecha_arcana', 'orbe_instavel', 'piscar', 'mente_partida', 'agulha_mental',
  'telecinese', 'onda_de_repulsao', 'sobrecarga_arcana', 'runa_amplificadora', 'dissipar', 'afinidade_elemental',
  'singularidade', 'supernova', 'pressagio', 'impulso', 'eco_arcano', 'prisma',
  // Luz e suporte.
  'cura', 'barreira', 'purificacao', 'circulo_de_amparo', 'lanca_radiante', 'asas_da_aurora', 'chuva_de_estrelas',
  'bencao', 'retorno',
  // Físico e guerreiro.
  'golpe', 'golpe_atordoante', 'investida', 'investida_de_escudo', 'redemoinho', 'brado', 'onda_de_brado', 'desafio',
  'contragolpe', 'contragolpe_arco', 'corte_dilacerante', 'postura_de_aparo', 'muralha_de_aco', 'chuva_de_laminas',
  // Arqueiro.
  'flecha', 'flecha_perfurante', 'flecha_herdeira', 'chuva_de_flechas', 'leque_de_flechas', 'armadilha_de_caca', 'marca_do_cacador',
  'rolamento', 'olho_de_aguia', 'teia', 'armar_teia', 'campo_minado', 'rede_de_caca', 'flecha_explosiva',
  // Falcão e vento (marco 61, D-223: as do falcão do Aventureiro saíram; as formas do Druida vêm de druida.json).
  'presa_dupla', 'furacao', 'revoada',
  // Marco 27 (29/10/2026, D-126): o básico de cada arma de classe (render/vfx/familias/armas.ts).
  'arma_machado', 'arma_lanca', 'arma_montante', 'arma_espada', 'arma_maca', 'arma_sabre', 'arma_mangual', 'arma_rapieira',
  'arma_besta', 'arma_composto', 'arma_arcocurto', 'arma_arco', 'arma_elfico', 'arma_chifre', 'arma_arcoguerra', 'arma_arcocaca',
  'arma_tomo', 'arma_codice', 'arma_mares', 'arma_estelar', 'arma_prisma', 'arma_espelhos', 'arma_orbital', 'arma_vazio',
  'arma_cajado', 'arma_praga', 'arma_foice', 'arma_cova', 'arma_lamento', 'arma_sanguineo', 'arma_espectro', 'arma_colheita',
  'arma_chakram', 'arma_adaga', 'arma_machadinha', 'arma_shuriken', 'arma_duplo', 'arma_arpeu', 'arma_falcoeiro', 'arma_serrilhado',
  'arma_solo_amaldicoado', 'arma_bumerangue',
  // Marco 61 (12/12/2026, D-223): o Druida — as entradas das formas, os golpes dos animais, as peças e as garras.
  'forma_falcao', 'forma_lobo', 'forma_urso', 'forma_sapo', 'forma_tatu', 'forma_revoada', 'forma_cervo', 'fera_falcao_1', 'fera_falcao_2', 'fera_falcao_3', 'fera_lobo_1', 'fera_lobo_2', 'fera_lobo_3', 'fera_urso_1', 'fera_urso_2', 'fera_urso_3', 'fera_sapo_1', 'fera_sapo_2', 'fera_sapo_3', 'fera_tatu_1', 'fera_tatu_2', 'fera_tatu_3', 'fera_revoada_1', 'fera_revoada_2', 'fera_revoada_3', 'fera_cervo_1', 'fera_cervo_2', 'fera_cervo_3', 'peca_falcao', 'peca_lobo', 'peca_urso', 'peca_sapo', 'peca_tatu', 'peca_revoada', 'peca_cervo', 'arma_garras_ferro', 'arma_garras_serrilhadas', 'arma_garras_osso', 'arma_garras_espinho', 'arma_garras_gemeas', 'arma_garras_raiz', 'arma_garras_presa', 'arma_garras_pedra', 'arma_garras_vento',
  // Marco 59 (05/12/2026, D-214): a matéria dos acertos das ultimates de cada classe. O espetáculo de cada ultimate
  // (o círculo de conjuração e o roteiro dela) fica em render/vfx/ultimates/.
  'ult_mago', 'ult_guerreiro', 'ult_arqueiro', 'ult_necromante', 'ult_aventureiro', 'ult_alquimista', 'ult_tecnoartifice',
  // Marco 63 (23/12/2026, D-239): o Artífice: as sete runas da tecnomagia (todo golpe de construto e de máquina), o desmonte
  // de cada peça e os nove Núcleos.
  'tec_disparo', 'tec_guarda', 'tec_ruido', 'tec_sopro', 'tec_impacto', 'tec_corte', 'tec_foco',
  'construto_canhao', 'construto_barreira', 'construto_bobina', 'construto_fole', 'construto_braco', 'construto_serra', 'construto_lente',
  'arma_nucleo_cobre', 'arma_nucleo_ferro_velho', 'arma_nucleo_giroscopio', 'arma_nucleo_astrolabio', 'arma_nucleo_bobinado', 'arma_nucleo_quartzo', 'arma_nucleo_geodo', 'arma_nucleo_relicario', 'arma_nucleo_fulguria',
  // Marco 60 (05/12/2026, D-215): o Alquimista: os sete círculos e os oito frascos.
  'circulo_refracao', 'circulo_condensacao', 'circulo_petrificacao', 'circulo_inversao', 'circulo_transposicao', 'circulo_espelho', 'circulo_natureza',
  'arma_frasco_essencia', 'arma_frasco_latao', 'arma_frasco_cobre', 'arma_frasco_prata', 'arma_frasco_oricalco', 'arma_frasco_bandoleira', 'arma_frasco_cinto', 'arma_frasco_alforje',
] as const;
export type AssinaturaVisual = (typeof ASSINATURAS_VISUAIS)[number];

/**
 * O toque que a variante acrescenta à assinatura (D-124): a matéria que se soma no acerto e na área. Duas ultimates da
 * mesma classe com a mesma assinatura se distinguem pelo toque (e pela cor).
 */
export const VARIANTES_VISUAIS = ['brasas', 'faiscas', 'penas', 'ossos', 'gelo', 'sangue', 'estrelas', 'runas', 'pedras', 'almas', 'laminas', 'folhas', 'bolhas', 'som'] as const;
export type VarianteVisual = (typeof VARIANTES_VISUAIS)[number];
