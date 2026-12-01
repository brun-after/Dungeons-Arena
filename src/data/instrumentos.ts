export const instrumentosBasicos = ['astrolabio_de_palma','lanterna_das_animas','carretel_de_travessia'] as const;
export const habilidadesDosInstrumentos = {
  diapasao_de_geada: 'raio_em_cadeia',
  ampulheta_da_imobilidade: 'lanca_de_gelo',
  turibulo_de_cicuta: 'dardo_funesto',
  regente_do_ossuario: 'comando_sepulcral',
  laco_das_tres_luas: 'mergulho',
  trompa_da_alvorada: 'retorno_ao_punho',
} as const;
export type VarianteDeInstrumento = keyof typeof habilidadesDosInstrumentos;
export type Instrumento = typeof instrumentosBasicos[number] | VarianteDeInstrumento;
export function ehVariante(id: string): id is VarianteDeInstrumento {
  return Object.hasOwn(habilidadesDosInstrumentos,id);
}
export function instrumentoDoDesenho(desenho?: string): Instrumento | undefined {
  if (!desenho?.startsWith('fixo-')) return;
  const id = desenho.slice(5);
  return ehVariante(id) ? id : instrumentosBasicos.find(b => b === id);
}
