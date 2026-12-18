// A paleta e a silhueta pertencem à ficha, sem acrescentar opções aos sete eixos.
// Tons separados para não confundir metal, magia arcana e gelo.
export const PALETA = {
  fogo: [0xff6e38, 0xffcf59], gelo: [0x59d9ff, 0xcbfcff], raio: [0xffd21a, 0xfff69a],
  veneno: [0xbeee50, 0x62fbac], sagrado: [0xffaf56, 0xffffe4], terra: [0xea9451, 0xffe1a0],
  psiquico: [0xff73cb, 0xbf9aff], trevas: [0xae6bff, 0xfc77dd], vento: [0x76f6df, 0xc7fffc],
  fisico: [0xe5c397, 0xfff0d1], lua: [0x9966ff, 0xff9cfe], sangue: [0xf8445a, 0xffad75],
  verde: [0x51df92, 0xe4ed78], prata: [0xcebfb5, 0xffeee2], arco: [0xe5af5a, 0xfff4be],
  osso: [0xdbcba7, 0x92ffc7], cura: [0x50f1b6, 0xfbffa4],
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
