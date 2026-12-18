// A paleta e a silhueta pertencem à ficha, sem acrescentar opções aos sete eixos.
// Tons separados para não confundir metal, magia arcana e gelo.
export const PALETA = {
  fogo: [0xe18b56, 0xffdda0], gelo: [0x8ec1d4, 0xe2f3f8], raio: [0xefd16a, 0xf8eab1],
  veneno: [0x87aa59, 0xcadc8d], sagrado: [0xf3d8a0, 0xfff9e8], terra: [0xb68c63, 0xd9bd98],
  psiquico: [0xb399c0, 0xdcd1ea], trevas: [0x8966ab, 0xc4a5de], vento: [0x97cfc5, 0xd8ebea],
  fisico: [0xc6af93, 0xf3e8d6], lua: [0x9985c2, 0xdec8e9], sangue: [0xc15b5d, 0xe29c81],
  verde: [0x77b392, 0xd1d590], prata: [0xbbb5ad, 0xefeae4], arco: [0xc5a976, 0xede4cc],
  osso: [0xc9bfa9, 0x9bd1b0], cura: [0x74c3a2, 0xd2eed6],
} as const;

export type Tinta = keyof typeof PALETA;
export type Figura = 'arco' | 'ponta' | 'area' | 'pilar' | 'prisao' | 'bicho' | 'arm' | 'linha' | 'anel'
  | 'casca' | 'cone' | 'mira' | 'onda' | 'parede' | 'duo' | 'rede';
export type Motivo = 'asas' | 'elo' | 'fissura' | 'corte' | 'olho' | 'onda' | 'guarda' | 'raio' | 'cura'
  | 'espiral' | 'chuva' | 'salto' | 'flores' | 'costelas' | 'chifre' | 'troca' | 'prisao' | 'sinal' | 'vigia';
export interface Arte {
  figura: Figura;
  tinta: Tinta;
  reflexo?: Tinta;
  motivos?: readonly Motivo[];
}

export function arte(figura: Figura, tinta: Tinta, reflexo?: Tinta, ...motivos: Motivo[]): Arte {
  return { figura, tinta, ...(reflexo && { reflexo }), ...(motivos.length && { motivos }) };
}
