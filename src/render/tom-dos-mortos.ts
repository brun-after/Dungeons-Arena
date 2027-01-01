// 15/11/2026 (D-179): o tom único dos mortos do Necromante jogador. O `tint` do Pixi multiplica a cor original, então
// um modelo escuro saía vinho e um claro saía vermelho vivo, e os dois se confundiam com os demais. Este filtro tira a
// cor de baixo e conserva a luminosidade das dobras, dentes e articulações dentro do vermelho de facção. Um filtro só,
// compartilhado por todos os mortos. Só apresentação.

import { ColorMatrixFilter, defaultFilterVert, Filter, GlProgram, type Container } from 'pixi.js';
import { TOM_DOS_MORTOS, TOM_DO_OSSUARIO } from './cores-necromancia';

const filtros = new Map<number, ColorMatrixFilter>();
/** D-215 (05/12/2026): o "tom" da estátua: o corpo de quem foi petrificado vira pedra cinza (a luz das dobras fica). */
export const TOM_DA_PEDRA = -1;

function filtroDosMortos(tom: number): ColorMatrixFilter {
  const pronto = filtros.get(tom);
  if (pronto) return pronto;
  const f = new ColorMatrixFilter();
  const k = (sombra: number, luz: number) => {
    const faixa = luz - sombra;
    return { r: faixa * .299, g: faixa * .587, b: faixa * .114, o: sombra };
  };
  if (tom === TOM_DA_PEDRA) {
    // Cinza de pedra: só a luminosidade, num cinza levemente quente.
    const r = k(0.12, 0.8), g = k(0.12, 0.78), b = k(0.11, 0.74);
    f.matrix = [r.r, r.g, r.b, 0, r.o, g.r, g.g, g.b, 0, g.o, b.r, b.g, b.b, 0, b.o, 0, 0, 0, 1, 0];
    filtros.set(tom, f);
    return f;
  }
  const ossuario = tom === TOM_DO_OSSUARIO;
  // Osso chamuscado: órbitas de carvão e relevos cinza-lilás recortam a testa e as costelas.
  const r = ossuario ? k(.035, .73) : k(.22, 1);
  const g = ossuario ? k(.025, .69) : k(.027, .48);
  const b = ossuario ? k(.048, .75) : k(.035, .37);
  f.matrix = [r.r, r.g, r.b, 0, r.o, g.r, g.g, g.b, 0, g.o, b.r, b.g, b.b, 0, b.o, 0, 0, 0, 1, 0];
  filtros.set(tom, f);
  return f;
}

let trevas: Filter | undefined;
function filtroDeTrevas() {
  return trevas ??= new Filter({
    glProgram: GlProgram.from({
      name: 'trevas-horda', vertex: defaultFilterVert,
      fragment: `
        in vec2 vTextureCoord;
        out vec4 finalColor;
        uniform sampler2D uTexture;
        uniform highp vec4 uInputSize;
        uniform vec4 uInputClamp;
        float alfa(vec2 d) {
          return texture(uTexture, clamp(vTextureCoord + d * uInputSize.zw, uInputClamp.xy, uInputClamp.zw)).a;
        }
        void main() {
          vec4 corpo = texture(uTexture, vTextureCoord);
          float perto = 0.0, longe = 0.0;
          for (int i = 0; i < 8; i++) {
            float a = float(i) * 0.78539816;
            vec2 d = vec2(cos(a), sin(a));
            perto = max(perto, alfa(2.0*d));
            longe = max(longe, alfa(3.2*d));
          }
          vec3 cor = mix(vec3(0.46,0.23,0.76), vec3(0.08,0.035,0.14), perto);
          finalColor = corpo + vec4(cor,1.0) * (1.0 - corpo.a) * max(perto,longe);
        }`,
    }),
    padding: 5,
  });
}

// Antes do primeiro filtro o getter do Pixi pode devolver undefined.
function filtrosAtuais(obj: { readonly filters?: readonly Filter[] }) {
  return obj.filters;
}

function aplicarTom(obj: Container, tom: number | null, contorno: boolean): void {
  const ativo = tom === null ? null : filtroDosMortos(tom);
  const sombra = contorno ? filtroDeTrevas() : null;
  const filtros = filtrosAtuais(obj);
  if ((filtros?.[0] ?? null) === (ativo ?? sombra) && (filtros?.[1] ?? null) === (ativo && sombra)) return;
  obj.filters = ativo ? (sombra ? [ativo, sombra] : [ativo]) : sombra ? [sombra] : [];
}

/** A cor da invocação no corpo: o tom único dos mortos (filtro) ou a tinta comum. */
export function pintarInvocacao(partes: readonly (Container | null | undefined)[], tinta: number | null, ossuario = false, pedra = false, contorno = false): void {
  // D-215: a estátua vale sobre qualquer outra cor (é o estado da vez).
  const tom = pedra ? TOM_DA_PEDRA : tinta === TOM_DOS_MORTOS || (ossuario && tinta === TOM_DO_OSSUARIO) ? tinta : null;
  const comum = tom !== null ? null : tinta;
  for (const p of partes) {
    if (!p) continue;
    p.tint = comum ?? 0xffffff;
    aplicarTom(p, tom, contorno && p.visible);
  }
}
