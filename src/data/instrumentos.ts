export const instrumentosBasicos = ['aljava_do_batedor','astrolabio_de_palma','lanterna_das_animas','carretel_de_travessia'] as const;
export const habilidadesDosInstrumentos = {
  broquel_da_contramare: 'investida_de_escudo',
  paves_do_campanario: 'brado',
  aljava_da_urze: 'flecha_perfurante',
  aljava_do_eclipse: 'tiro_em_leque',
  diapasao_de_geada: 'raio_em_cadeia',
  ampulheta_da_imobilidade: 'lanca_de_gelo',
  turibulo_de_cicuta: 'dardo_funesto',
  regente_do_ossuario: 'comando_sepulcral',
  laco_das_tres_luas: 'forma_falcao', // Marco 61 (D-223): as formas do Druida no lugar das skills antigas.
  trompa_da_alvorada: 'forma_cervo',
} as const;
export type VarianteDeInstrumento = keyof typeof habilidadesDosInstrumentos;
export type Instrumento = typeof instrumentosBasicos[number] | VarianteDeInstrumento;
export function ehVariante(id: string): id is VarianteDeInstrumento {
  return Object.hasOwn(habilidadesDosInstrumentos,id);
}
export function tomoDeApoio(desenho?: string, modelo?: string | null): boolean {
  return desenho === 'arma-tomo' && !modelo;
}
export function desenhoDeAljava(desenho?: string): boolean {
  return !!desenho && (desenho.startsWith('aljava-') || desenho.startsWith('fixo-aljava_'));
}
export function instrumentoDoDesenho(desenho?: string): Instrumento | undefined {
  if (!desenho?.startsWith('fixo-')) return;
  const id = desenho.slice(5);
  return ehVariante(id) ? id : instrumentosBasicos.find(b => b === id);
}
