import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo, ObjetoNoMundo } from '../core/estado';
import { aleatorio, criarRng, hashTexto, inteiro, type EstadoRng } from '../core/rng';
import { ticksDe } from '../core/tempo';
import dados from '../data/fontes.json';
import { vivo } from '../entities/entidade';
import { indiceDaZona } from '../modos/regras-por-zona';
import { linhaLivre } from '../world/corpo';
import { passoEm } from '../world/escadaria';
import { chaoAberto, tipoEm } from '../world/fase';
import { novoObjeto } from '../world/objeto-novo';
import { alturaEm } from '../world/relevo';

type Ponto = { x: number; y: number };
const chefes: Readonly<Record<string, string>> = dados.chefes;
const CHEFE = 'fonte_chefe:';
const EXTRA = 'fonte_extra:';

export function sortearMaterial(rng: EstadoRng, bioma?: string, dimensao?: string, chefe?: string): string {
  let soma = 0;
  const pesos = dados.recursos.map((r) => {
    const fator = r.dimensao === chefe ? dados.bonusChefe : r.dimensao === dimensao ? dados.bonusDimensao : 1;
    soma += r.peso * fator * (r.bioma === bioma ? dados.bonusBioma : 1);
    return soma;
  });
  const n = aleatorio(rng) * soma;
  return dados.recursos[pesos.findIndex((p) => n < p)]?.id ?? 'erva_curativa';
}

// Fluxo de sorte separado: a densidade de plantas não muda o próximo acerto ou drop.
function sorte(estado: EstadoJogo, id: string): EstadoRng {
  return criarRng(hashTexto([estado.faseId, estado.rng.d, estado.tick, id].join('/')));
}

function ponto(estado: EstadoJogo, ctx: ContextoSimulacao, rng: EstadoRng, base: Ponto, raio: number): Ponto | null {
  const { fase, modo: { zonas } } = ctx;
  const nivel = alturaEm(fase, base.x, base.y);
  const barra = (x: number, y: number) => !!fase.obstaculos?.[y * fase.largura + x] || alturaEm(fase, x, y) !== nivel;
  for (let i = 0; i < 48; i++) {
    const r = i < 24 ? raio : Math.min(raio, 4);
    const dx = inteiro(rng, -r, r), dy = inteiro(rng, -r, r);
    if (dx * dx + dy * dy > r * r || (!dx && !dy)) continue;
    const x = base.x + dx, y = base.y + dy;
    if (!chaoAberto(tipoEm(fase, x, y)) || barra(x, y)) continue;
    if (zonas && indiceDaZona(zonas, x, y) !== indiceDaZona(zonas, base.x, base.y)) continue;
    if (fase.escadarias?.some((e) => passoEm(e, x, y) !== null)) continue;
    const ocupa = (p: Ponto) => p.x === x && p.y === y;
    if (fase.spawns.some(ocupa) || estado.objetos.some(ocupa) || estado.entidades.some(ocupa)) continue;
    if (linhaLivre(fase, base, { x, y }, 0.35, barra)) return { x, y };
  }
  return null;
}

export function renovarFonte(estado: EstadoJogo, ctx: ContextoSimulacao, o: ObjetoNoMundo): void {
  if (o.itemId === 'lenha') return;
  const rng = sorte(estado, o.objetoId);
  // A fonte regional mantém o material das missões. As adicionais também sorteiam outro material.
  const chefe = o.ref?.startsWith(CHEFE) ? estado.entidades.find((e) => CHEFE + e.id === o.ref) : undefined;
  const p = ponto(estado, ctx, rng, chefe ?? o, chefe ? dados.raioChefe : dados.raioTroca);
  if (p) Object.assign(o, p);
  if (chefe || o.ref?.startsWith(EXTRA)) {
    o.itemId = sortearMaterial(rng, o.ref?.slice(EXTRA.length), ctx.fase.dimensaoDominante, chefe && chefes[chefe.preset]);
  }
}

/** Uma cota fixa por região, andar ou chefe vivo. O nó esgotado ainda conta até expirar. */
export function povoarFontes(estado: EstadoJogo, ctx: ContextoSimulacao): void {
  const { fase } = ctx;
  if ((!fase.exterior && !fase.andar) || (estado.tick > 1 && estado.tick % ticksDe(1000 * dados.intervaloS))) return;
  const vivos = new Map(estado.entidades.filter((e) => vivo(e) && e.arquetipo === 'boss' && chefes[e.preset]).map((e) => [CHEFE + e.id, e]));
  const ids = new Set<string>();
  const areas = new Map<string, ObjetoNoMundo[]>();
  let limpar = false;
  for (const o of estado.objetos) {
    if (o.tipo !== 'coleta') continue;
    ids.add(o.objetoId);
    if (o.ref?.startsWith(CHEFE) && !vivos.has(o.ref) && !o.abridorId) limpar = true;
    if (fase.exterior && !o.ref && o.itemId !== 'lenha') {
      const area = o.objetoId.split(':').slice(0, -1).join(':');
      const lista = areas.get(area) ?? [];
      lista.push(o);
      areas.set(area, lista);
    }
  }
  if (limpar) estado.objetos = estado.objetos.filter((o) => !o.ref?.startsWith(CHEFE) || vivos.has(o.ref) || o.abridorId);
  function distribuir(prefixo: string, bases: readonly Ponto[], quantidade: number, bioma?: string, afinidade?: string): void {
    if (!bases.length) return;
    for (let i = 0; i < quantidade; i++) {
      const id = prefixo + ':' + String(i);
      if (ids.has(id)) continue;
      const rng = sorte(estado, id);
      const base = bases[inteiro(rng, 0, bases.length - 1)];
      if (!base) continue;
      const p = ponto(estado, ctx, rng, base, afinidade ? dados.raioChefe : dados.raioTroca);
      if (!p) continue;
      const itemId = sortearMaterial(rng, bioma, fase.dimensaoDominante, afinidade);
      const ref = afinidade ? prefixo : EXTRA + (bioma ?? '');
      estado.objetos.push(novoObjeto(id, 'coleta', p.x, p.y, { itemId, ref, valor: 1 }));
    }
  }
  for (const [area, bases] of areas) distribuir(EXTRA + area, bases, 8, bases[0]?.biomaColeta ?? fase.bioma);
  if (fase.andar) distribuir(EXTRA + 'andar', [...fase.spawns, ...estado.entidades.filter(vivo)], 12);
  for (const [id, e] of vivos) distribuir(id, [e], dados.fontesChefe, fase.bioma, chefes[e.preset]);
}
