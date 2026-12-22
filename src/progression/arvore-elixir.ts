import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { ticksDe } from '../core/tempo';
import { buscarEntidade } from '../core/estado';
import { criarEntidade, vivo, type Entidade } from '../entities/entidade';
import { quebravelEm } from '../combat/quebraveis';
import { arvoreDoTalhao } from '../world/itens-do-cenario';
import { celulaDeParada } from '../world/movimento';
import { tipoEm } from '../world/fase';
import { emRefugio } from '../world/refugio';
import { emPassagem } from '../world/passagem';
import CENARIO from '../data/mundo/cenario.json';

function vidaArtificial(nivel: number) {
  const r = CENARIO.arvoresVivas;
  return r.hpBaseArtificial + (nivel - 1) * r.hpPorNivelArtificial;
}

// Acompanha o dono inclusive ao trocar de sala. Preserva o dano já recebido.
export function ajustarArvoreArtificial(estado: EstadoJogo, e: Entidade) {
  const id = e.invocacao?.donoId ?? e.arvore?.plantadorId;
  if (!id || !vivo(e)) return;
  const dono = buscarEntidade(estado, id);
  if (!dono || e.nivel === dono.nivel) return;
  const hpMax = vidaArtificial(dono.nivel);
  e.nivel = dono.nivel;
  e.hp = Math.max(1, hpMax - (e.hpMax - e.hp));
  e.hpMax = hpMax;
}

function visualLocal(ctx: ContextoSimulacao, p: Celula) {
  const bioma = ctx.fase.bioma;
  const tipo = (Object.keys(CENARIO.arvores) as (keyof typeof CENARIO.arvores)[]).find(k => k === bioma);
  return arvoreDoTalhao(ctx.fase,p.x,p.y,tipo ?? 'campo');
}

export function arvoreElixir(estado: EstadoJogo,ctx: ContextoSimulacao,dono: Entidade,p: Celula,plantar: boolean) {
  const arvore = estado.entidades.find(e => e.arvore && vivo(e) && !e.invocacao && e.x === p.x && e.y === p.y);
  const fonte = quebravelEm(estado,p.x,p.y,ctx,dono);
  const natural = fonte?.tipo === 'coleta' && fonte.itemId === 'lenha';
  const visual = arvore?.arvore?.visual ?? visualLocal(ctx,p);
  if (!visual) return false;
  const livre = (x: number,y: number) => celulaDeParada(dono,x,y,estado,ctx) && tipoEm(ctx.fase,x,y) !== 'agua' &&
    !estado.objetos.some(o => o.x === x && o.y === y) && !estado.entidades.some(e => vivo(e) && e.x === x && e.y === y);
  if (plantar) {
    if (natural || arvore || !livre(p.x,p.y) || emRefugio(ctx.fase,p.x,p.y) || emPassagem(ctx.fase,p.x,p.y)) return false;
    const e = criarEntidade({ id:'muda-'+String(estado.proximoId++),tipo:'inimigo',x:p.x,y:p.y,equipe:'arvores',
      nome:'Árvore de bolso',arquetipo:'boneco',nivel:dono.nivel,hpMax:vidaArtificial(dono.nivel) });
    e.arvore = { tipo:'pacifica',modo:'dormindo',visual,proximoTick:Number.MAX_SAFE_INTEGER,expiraTick:estado.tick+ticksDe(300_000),plantada:true,plantadorId:dono.id };
    estado.entidades.push(e);
    return true;
  }
  const especie = ctx.conteudo.presets.get('arvore_viva');
  if (!especie || (!arvore && !natural)) return false;
  const vizinho = arvore ?? [{ x:p.x,y:p.y+1 },{ x:p.x-1,y:p.y },{ x:p.x+1,y:p.y },{ x:p.x,y:p.y-1 },
    { x:p.x+1,y:p.y+1 },{ x:p.x-1,y:p.y+1 },{ x:p.x+1,y:p.y-1 },{ x:p.x-1,y:p.y-1 }].find(c => livre(c.x,c.y));
  if (!vizinho) return false;
  if (arvore) estado.entidades = estado.entidades.filter(e => e !== arvore);
  else if (fonte) {
    fonte.abertoTick = Math.max(1,estado.tick);
    if (fonte.ref === 'fonte_natural') estado.objetos.push(fonte);
  }
  const e = criarEntidade({ id:'guardia-'+String(estado.proximoId++),tipo:'invocacao',x:vizinho.x,y:vizinho.y,
    nome:especie.nome,equipe:dono.equipe,nivel:dono.nivel,preset:especie.id,
    hpMax:vidaArtificial(dono.nivel),
    ataqueBasico:'cabecada_arvore',habilidades:['cabecada_arvore','folhas_arvore'] });
  e.arvore = { tipo:'raivosa',modo:'andando',visual,proximoTick:0,expiraTick:Number.MAX_SAFE_INTEGER };
  e.invocacao = { donoId:dono.id,comportamento:'agressivo',criadoTick:estado.tick,expiraTick:Number.MAX_SAFE_INTEGER,
    dominado:false,avatar:false,golpesRestantes:0,abates:0,nivelDominacao:0 };
  estado.entidades.push(e);
  return true;
}
