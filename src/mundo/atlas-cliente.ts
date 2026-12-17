// Marco 55 (26/11/2026, D-208): o Mundo contínuo no cliente. A fase do atlas nasce vazia (o vazio é sólido e não se
// desenha) e cada região gerada (no trabalhador, plataforma/gerador-remoto.ts) é carimbada nela; a predição anda nesta
// fase. Para o desenho, cada região guarda a fase dela (em coordenadas da área) e o contexto com o tema: a cena põe a
// região perto da câmera no lugar dela do atlas (render/camada-regiao.ts). Puro.

import type { Conteudo } from '../core/conteudo';
import { BALANCE_PADRAO, type ContextoSimulacao } from '../core/contexto';
import type { ModoDeJogo } from '../modos/modo';
import { contextoDaFase } from '../save/fases-campanha';
import { esquecerCopas } from '../world/camuflagem';
import type { Fase } from '../world/fase';
import type { ExteriorGerado, PontoDoExterior } from '../world/gerador-exterior';
import { montarAtlas, type AreaNoAtlas, type Atlas } from './atlas';
import { carimboDoCliente, faseVaziaDoAtlas } from './atlas-carimbo';
import { comMateriais } from './lugares';
import type { Reino } from './reino';
import { mapaDeZonas, regrasDasZonas, type MapaDeZonas } from './zonas';

/** Uma região já no cliente: a fase dela (coordenadas da área), o contexto do desenho (tema, paleta) e onde fica. */
export interface RegiaoNoCliente {
  regiaoId: string;
  area: AreaNoAtlas;
  ctx: ContextoSimulacao;
  ex: ExteriorGerado;
}

export interface AtlasDoCliente {
  readonly atlas: Atlas;
  readonly zonas: MapaDeZonas;
  /** O contexto da predição: a fase do atlas (o mesmo objeto do começo ao fim) e o modo com as regras das zonas. */
  readonly ctx: ContextoSimulacao;
  readonly regioes: ReadonlyMap<string, RegiaoNoCliente>;
  /** Os pontos do exterior das regiões que já chegaram, em coordenadas do atlas (NPCs, portas, pedras). */
  pontos(): readonly PontoDoExterior[];
  /** Carimba a região gerada; null se a fase dela não vale (fica vazia no atlas). */
  receber(regiaoId: string, ex: ExteriorGerado, preparada?: Fase): RegiaoNoCliente | null;
  /** Solta os dados fora da vizinhança, inclusive as células da predição. */
  manter(ids: ReadonlySet<string>): void;
  /** A região cuja área tem a célula (x, y), ou null fora de todas. */
  regiaoEm(x: number, y: number): RegiaoNoCliente | null;
  /** A id da área que tem a célula, já chegada ou não. */
  areaEm(x: number, y: number): string | null;
  /** As regiões na ordem de pedir: a do ponto e só as que encostam nela, pela distância. */
  ordemDePedido(x: number, y: number): string[];
}

export function criarAtlasDoCliente(conteudo: Conteudo, reino: Reino, modoBase: ModoDeJogo): AtlasDoCliente {
  const atlas = montarAtlas(reino);
  const zonas = mapaDeZonas(reino, atlas);
  const fase: Fase = faseVaziaDoAtlas(reino, atlas);
  const modo: ModoDeJogo = { ...comMateriais(modoBase, reino), fogoAmigo: false, zonas: regrasDasZonas(reino, zonas, () => false, BALANCE_PADRAO.mundo.eventos.luaLootPct) };
  const ctx: ContextoSimulacao = { fase, balance: BALANCE_PADRAO, conteudo, modo };
  const regioes = new Map<string, RegiaoNoCliente>();
  const carimbo = carimboDoCliente(reino, fase);
  const areas = [...atlas.areas.entries()];
  const areaEm = (x: number, y: number): string | null => {
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    for (const [id, a] of areas) if (cx >= a.x && cy >= a.y && cx < a.x + a.largura && cy < a.y + a.altura) return id;
    return null;
  };
  const centro = (a: AreaNoAtlas) => ({ x: a.x + a.largura / 2, y: a.y + a.altura / 2 });
  return {
    atlas,
    zonas,
    ctx,
    regioes,
    pontos: () => carimbo.pontos,
    manter(ids) {
      for (const [id, r] of regioes) {
        if (ids.has(id)) continue;
        carimbo.remover(id, r.area);
        regioes.delete(id);
        if (fase.obstaculos) esquecerCopas(fase.obstaculos);
      }
    },
    receber(regiaoId, ex, preparada) {
      const area = atlas.areas.get(regiaoId);
      if (!area || regioes.has(regiaoId)) return regioes.get(regiaoId) ?? null;
      if (!preparada) {
        const r = contextoDaFase(conteudo, ex.fase, modoBase);
        if (!r.ok) return null;
        preparada = r.ctx.fase;
      }
      if (preparada.largura !== area.largura || preparada.altura !== area.altura) return null;
      // A fase da região como a sala por região a montava (mundo/lugares.ts), em coordenadas da área: o desenho lê as
      // alturas, os obstáculos, o bioma, as estruturas e os telhados dela.
      const regiao = reino.regioes.find((x) => x.id === regiaoId);
      const local: Fase = {
        ...preparada,
        exterior: true,
        fronteiras: atlas.costuras.filter(c => c.a === regiaoId || c.b === regiaoId).map(c => {
          const desloc = c.vertical ? area.y : area.x;
          const lado = c.a === regiaoId ? c.lado : c.vertical ? 'oeste' : 'norte';
          return { lado, inicio: c.inicio - desloc, fim: c.fim - desloc };
        }),
        alturas: ex.alturas,
        obstaculos: ex.obstaculos,
        cenario: ex.pecas,
        ninhos: ex.ninhos,
        escadarias: ex.escadarias,
        telhados: ex.fase.telhados ?? [],
        estruturas: (regiao?.estruturas ?? []).map((e) => ({ x: e.x + area.dx, y: e.y + area.dy, tipo: e.tipo })),
        refugios: [...(ex.vila ? [{ x: ex.vila.x, y: ex.vila.y, vila: true, raio: ex.vila.raio + 0.5, regiao: regiaoId }] : []), ...(ex.abrigo ? [{ x: ex.abrigo.x, y: ex.abrigo.y, raio: ex.abrigo.raio + 0.5 }] : [])],
        ...(regiao?.bioma && { bioma: regiao.bioma }),
        escuroBase: regiao?.escuroBase ?? 0,
        ...(regiao?.matas && { matas: regiao.matas.map((m) => ({ ...m, x: m.x + area.dx, y: m.y + area.dy })) }),
      };
      carimbo.inserir({ regiaoId, area, fase: local, ex });
      if (fase.obstaculos) esquecerCopas(fase.obstaculos);
      const nova: RegiaoNoCliente = { regiaoId, area, ctx: { conteudo, balance: BALANCE_PADRAO, modo: modoBase, fase: local }, ex };
      regioes.set(regiaoId, nova);
      return nova;
    },
    regiaoEm(x, y) {
      const id = areaEm(x, y);
      return id ? (regioes.get(id) ?? null) : null;
    },
    areaEm,
    ordemDePedido(x, y) {
      const aqui = areaEm(x, y);
      const encostam = (a: AreaNoAtlas, b: AreaNoAtlas) => a.x <= b.x + b.largura && b.x <= a.x + a.largura && a.y <= b.y + b.altura && b.y <= a.y + a.altura;
      const daqui = aqui ? atlas.areas.get(aqui) : undefined;
      if (!daqui) return [];
      return areas
        .filter(([, a]) => encostam(a, daqui))
        .map(([id, a]) => {
          const c = centro(a);
          const d = Math.hypot(c.x - x, c.y - y);
          return { id, peso: id === aqui ? -1 : d };
        })
        .sort((p, q) => p.peso - q.peso)
        .map((p) => p.id);
    },
  };
}
