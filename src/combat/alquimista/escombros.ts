import type { Celula } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { vivo, type Entidade } from '../../entities/entidade';
import { podeFerir } from '../../modos/relacao';
import { inicioDaVolta } from '../../world/reconstrucao';
import { atravessavelPorTiro } from '../../world/fase';
import { soltarDestrocos } from '../destrocos-soltos';
import { formaDoDestroco } from '../telecinese';
import { muralhaEm } from '../tatica';
import { aplicarEfeito } from '../efeitos';
import { tiroLivre } from '../linha-de-tiro';
import { construirEfeito } from '../registro-efeitos';
import { fatorDaMagia } from '../segredos-especie';
import { distanciaAoFio } from './cenario';
import { idFormula, registrarCaptura, type FocoDeCaptura } from './tipos';

const distancia = (a: Celula, b: Celula) => Math.hypot(a.x-b.x, a.y-b.y);

export function vagasDeEscombros(s: EstadoJogo, dono: Entidade) {
  let livres = 6;
  for (const r of s.residuos ?? []) if (r.donoId === dono.id) livres -= r.detritos ?? 0;
  for (const b of s.bombas ?? []) if (b.donoId === dono.id) livres -= b.detritos ?? 0;
  for (const d of dono.retorta?.mutacoes ?? []) livres -= (d.armadura ?? 0) + (d.detritos ?? 0);
  return Math.max(0,livres);
}

/** Assim como a tração das criaturas, o choque é resolvido no pulso que puxa a peça.
 * Uma peça só acerta uma vez. O limite por vítima vale também entre pulsos do mesmo polo. */
function colidir(s: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, foco: FocoDeCaptura,
  de: Celula, centro: Celula, quantidade: number, habilidadeId: string, out: EventoSimulacao[]) {
  if (distancia(de,centro) < .5) return;
  const alvos = s.entidades.filter(o => o !== dono && vivo(o) && podeFerir(dono,o,ctx.modo)
    && distanciaAoFio(o,de,centro) <= .6 && tiroLivre(s,ctx,de,o) && tiroLivre(s,ctx,centro,o))
    .sort((a,b) => distancia(de,a)-distancia(de,b) || (a.id<b.id ? -1 : 1));
  for (const alvo of alvos) {
    const choques = foco.choquesDePedra ??= [];
    const n = Math.min(quantidade, 2 - choques.filter(id => id === alvo.id).length);
    if (n <= 0) continue;
    for (let i=0; i<n; i++) choques.push(alvo.id);
    const valor = Math.round(ctx.balance.tatica.colisaoDano * n / 4) * fatorDaMagia(s, ctx, alvo, 'escombros');
    if (valor) aplicarEfeito(s,ctx,alvo,construirEfeito('dano_direto',{valor}),
      {id:dono.id, x:de.x, y:de.y, habilidadeId},null,out);
    quantidade -= n;
    if (!quantidade) break;
  }
}

/** A pilha é debitada uma única vez. A animação não decide quais peças causam dano. */
export function atrairEscombros(s: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, foco: FocoDeCaptura,
  destino: Celula, raio: number, vagas: number, out: EventoSimulacao[], habilidadeId = idFormula('eter'), pesadas = false) {
  if (vagas <= 0 || !s.objetos.length) return 0;
  const centro = { x: Math.round(destino.x), y: Math.round(destino.y) };
  const pilhas = s.objetos.filter(o => o.destrocos && o.abertoTick && s.tick < inicioDaVolta(o)
    && distancia(o,destino) <= raio && tiroLivre(s,ctx,centro,o) && tiroLivre(s,ctx,o,centro));
  pilhas.sort((a,b) => (pesadas ? (b.destrocos ?? 0)-(a.destrocos ?? 0) : 0)
    || distancia(a,destino)-distancia(b,destino) || a.y-b.y || a.x-b.x);
  let total = 0;
  for (const p of pilhas) {
    if (total >= vagas) break;
    if (!p.destrocos) continue;
    const n = Math.min(vagas-total,p.destrocos);
    p.destrocos -= n;
    total += n;
    for (let i=0; i<n; i++) registrarCaptura(foco,p,s.tick,'pedra');
    colidir(s,ctx,dono,foco,p,centro,n,habilidadeId,out);
  }
  return total;
}

/** A explosão lança até seis peças para fora, sem multiplicar a pilha. */
export function espalharEscombros(s: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, centro: Celula,
  area: number | readonly Celula[], out: EventoSimulacao[], habilidadeId: string) {
  const foco: FocoDeCaptura = {};
  const origem = {x:Math.round(centro.x), y:Math.round(centro.y)};
  const dentro = (p: Celula) => typeof area === 'number' ? distancia(p,centro) <= area
    : area.some(c => c.x === p.x && c.y === p.y);
  const pilhas = s.objetos.filter(p => p.destrocos && p.abertoTick && s.tick < inicioDaVolta(p)
    && dentro(p) && tiroLivre(s,ctx,origem,p) && p.dispersao?.tick !== s.tick)
    .sort((a,b) => distancia(a,centro)-distancia(b,centro) || a.y-b.y || a.x-b.x);
  let restantes = 6;
  for (const p of pilhas) {
    if (!p.destrocos || !restantes) break;
    const n = Math.min(restantes,p.destrocos);
    const central = p.x === origem.x && p.y === origem.y;
    const rumo = Math.atan2(p.y-centro.y,p.x-centro.x);
    for (let i=0; i<n; i++) {
      const angulo = central ? 2*Math.PI*i/n : rumo + (i-(n-1)/2)*.35;
      let fim: Celula = p;
      for (let d=1; d<=2; d++) {
        const q = {x:p.x+Math.round(d*Math.cos(angulo)),y:p.y+Math.round(d*Math.sin(angulo))};
        if (!atravessavelPorTiro(ctx.fase,q.x,q.y) || muralhaEm(s,q.x,q.y) || !tiroLivre(s,ctx,p,q)) break;
        fim = q;
      }
      if (fim === p) continue;
      p.destrocos--;
      restantes--;
      colidir(s,ctx,dono,foco,p,fim,1,habilidadeId,out);
      soltarDestrocos(s,fim,{x:p.x,y:p.y,quantidade:1,forma:formaDoDestroco(p),abertoTick:p.abertoTick,
        expiraEm:inicioDaVolta(p),...(p.reacao && {reacao:p.reacao})},true);
    }
  }
}
