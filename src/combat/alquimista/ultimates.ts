import type { Celula } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, novoId, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import { resolverHabilidade } from '../compilar-habilidade';
import type { FonteDeDano } from '../dano';
import type { Habilidade } from '../habilidades';
import { formulaDe } from './tipos';
import { singularidadeNoNivel } from './alcance';
import { capturar, colapsar, soltarBombas } from './ultimates-eter';
import { aberto, ponto, proximos, rumo, visivel, type Quadro } from './ultimates-impacto';
import { abrirPar, acompanharPar, fecharPar } from './ultimates-pares';
import { eter, fenomenoDe, type UltimateAlquimica } from './ultimates-tipos';
import { fimDaVia } from './vias';

/** A ultimate não consome o frasco em preparo e não passa pelo agendador dos antigos círculos. */
export function iniciarUltimateAlquimica(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade,
  hab: Habilidade, fonte: FonteDeDano, mira: Celula, saida: EventoSimulacao[]): boolean {
  if (!hab.tags.includes('ultimate')) return false;
  const tipo = fenomenoDe(hab.id);
  const par = ctx.conteudo.ultimates.get(hab.id)?.par;
  if (!tipo || !par) return false;
  const a = formulaDe(par[0]), b = formulaDe(par[1]);
  if (!a || !b) return false;
  const lista = estado.ultimatesAlquimicas ??= [];
  const anterior = lista.findIndex(u => u.fonte.id === ator.id);
  if (anterior >= 0) {
    const removida = lista.splice(anterior,1)[0];
    if (removida) soltarBombas(estado,removida);
  }
  const tempos = hab.efeitos.filter(e=>e.tipo === 'fase').map(e=>ticksDe(e.duracaoMs)).sort((x,y)=>x-y);
  const fim = hab.rank === 5 ? tempos.at(-2) : tempos.at(-1);
  const origem = ponto(ator);
  const dir = rumo(origem,mira);
  const u: UltimateAlquimica = {
    id:novoId(estado), tipo, a,b, chave:hab.chave, fonte, inicio:estado.tick, fim:estado.tick + (fim ?? ticksDe(2100)),
    ...(hab.rank === 5 && { repetir:estado.tick + (tempos.at(-1) ?? ticksDe(2800)) }),
    ...(a==='eter' || b==='eter' ? singularidadeNoNivel(ator.nivel) : { raio:hab.raioArea }),
    origem, mira:ponto(mira), ...ponto(mira), rumo:dir, dir:{...dir},
    detritos:0, tiros:0, capturados:[], pontos:[], nos:[], abertos:[], atingidos:[],
  };
  const q: Quadro = { estado, ctx, ator, u, hab, saida, tocados:new Set() };
  // Uma mira na parede para do lado de cá, nunca nasce atrás da cobertura.
  if (!aberto(q,u) || !visivel(q,origem,u)) {
    let p = origem;
    const passos = Math.ceil(Math.hypot(mira.x-ator.x,mira.y-ator.y)*2);
    for (let i=1;i<=passos;i++) {
      const destino = ponto({ x:origem.x+(mira.x-origem.x)*i/passos, y:origem.y+(mira.y-origem.y)*i/passos });
      if (!aberto(q,destino) || !visivel(q,origem,destino)) break;
      p=destino;
    }
    u.mira = p; u.x = p.x; u.y = p.y;
  }
  const alvos = proximos(q,u,tipo === 'horizonte' ? 0.71 : u.raio);
  const alvo = alvos.find(e=>e.id===ator.alvoSelecionado && e.x===u.x && e.y===u.y) ?? alvos[0];
  if (alvo) u.hospedeiro = alvo.id;
  if (!eter(u)) abrirPar(q);
  lista.push(u);
  saida.push({ t:'faseLancada',tick:estado.tick,acaoId:u.id,fonteId:ator.id,habilidadeId:hab.id,chave:hab.chave,origem,mira:u.mira,celulas:[] });
  return true;
}

function processar(q: Quadro, ocupados: Set<string>): boolean {
  const { u, estado } = q;
  if (u.ultimoTick === estado.tick) return true;
  u.ultimoTick = estado.tick;
  const eco = !!u.repetida;
  if (!eco) {
    if (eter(u)) {
      capturar(q,ocupados);
      if ((u.tipo === 'supernova' || u.tipo === 'orbita') && estado.tick === u.inicio + ticksDe(1150)) colapsar(q,'abertura',true);
    } else acompanharPar(q);
  }
  if (estado.tick < (eco ? u.repetir ?? u.fim : u.fim)) return true;
  const etapa = eco ? 'eco' : 'fim';
  if (eter(u)) {
    colapsar(q,etapa,false);
    soltarBombas(estado,u);
  } else fecharPar(q,etapa);
  if (!eco && u.repetir !== undefined) {
    u.repetida = true;
    return true;
  }
  fimDaVia(estado,q.ctx,q.ator,ponto(u),u.a,u.b,q.saida);
  return false;
}

/** O núcleo mais antigo tem precedência no cruzamento. Sem ultimates, o tick não aloca nada. */
export function processarUltimatesAlquimicas(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  const lista = estado.ultimatesAlquimicas;
  if (!lista?.length) return;
  const ocupados = new Set<string>();
  let i = 0;
  for (const u of lista) {
    const ator = buscarEntidade(estado,u.fonte.id);
    const hab = ator && vivo(ator) ? resolverHabilidade(ctx,u.chave) : undefined;
    if (!ator || !hab) { soltarBombas(estado,u); continue; }
    if (processar({ estado,ctx,ator,u,hab,saida,tocados:new Set() },ocupados)) lista[i++] = u;
  }
  lista.length = i;
  if (i === 0) delete estado.ultimatesAlquimicas;
}
