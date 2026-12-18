// A paleta e a silhueta pertencem à ficha, sem acrescentar opções aos sete eixos.
// Os dois tons são a matéria e o reflexo da prévia (colors no palco do HTML).
export const PALETA = {
  fogo: [0xff6e38, 0xffcf59], gelo: [0x59d9ff, 0xcbfcff], raio: [0xa593ff, 0xf6e6ff],
  veneno: [0xbeee50, 0x62fbac], sagrado: [0xffcd53, 0xfff7b4], terra: [0xea9451, 0xffe1a0],
  psiquico: [0xff73cb, 0xbf9aff], trevas: [0xae6bff, 0xfc77dd], vento: [0x76f6df, 0xc7fffc],
  fisico: [0xbacce4, 0xffebbb], lua: [0x7a9fff, 0x71fcef], sangue: [0xf8445a, 0xffad75],
  verde: [0x51df92, 0xe4ed78], prata: [0xa3d6ff, 0xece6ff], arco: [0xe5af5a, 0xfff4be],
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
  runa?: Tinta;
  motivos?: readonly Motivo[];
}

export function arte(figura: Figura, tinta: Tinta, reflexo?: Tinta, ...motivos: Motivo[]): Arte {
  return { figura, tinta, ...(reflexo && { reflexo }), ...(motivos.length && { motivos }) };
}
