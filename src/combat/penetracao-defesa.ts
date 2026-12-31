import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { mudouDeFlanco, respostaAoGolpe } from '../entities/criaturas/leitura';
import { naFrente, NIVEL, sobControle, veterano } from '../entities/criaturas/postura';
import type { Impacto } from './golpe';
import { pecaDaSkill } from './artifice/estado';
import { rotacaoCheia } from './druida/rotacao';
import { chebyshev } from './geometria';

type Curva = ContextoSimulacao['balance']['veteranos']['penetracao'];
export type Preparo = 'parcial' | 'completo';
export interface DefesaDeNivel {
  pontos: number;
  limiteFixo: number;
  penetracao: number;
  classe: number;
  leitura?: 'defendeu' | 'rompeu';
}

/** Apenas o nível da criatura determina o reforço. A Defesa de catálogo e os saves ficam intactos. */
export function defesaExtra(nivel: number, chefe: boolean, r: Curva) {
  const niveis = Math.max(0,Math.min(nivel,r.nivelMax)-(NIVEL.leitura-1));
  return niveis * (chefe ? r.chefePorNivel : r.comumPorNivel);
}

function abertura(ctx: ContextoSimulacao, e: Entidade, tick: number, atacante: Entidade,
  costas: boolean, preparado: boolean, direto?: Impacto) {
  const c = e.criatura;
  // Um objetivo cumprido ou o flanco do arco azul são aberturas reais para todo o grupo.
  if ((c?.expostoAteTick ?? 0) > tick || ((c?.guardaAte ?? 0) > tick && !naFrente(e,atacante))) return true;
  if (preparado) {
    return costas || (c?.brechaAte ?? 0) > tick || sobControle(e,tick) ||
      e.efeitos.some(f => f.ateTick > tick && (f.tipo === 'exposto' || f.tipo === 'enraizado' || f.tipo === 'sem_movimento'));
  }
  if (!direto) return false;
  if (costas && mudouDeFlanco(e,atacante,direto.acaoId,tick,ctx.balance.veteranos.leitura)) return true;
  // Sem preparo, exigir uma técnica diferente para aproveitar o controle que o próprio jogador aplicou.
  return direto.hab.id !== atacante.ataqueBasico && e.efeitos.some(f =>
    f.ateTick > tick && f.origemId === atacante.id && f.habilidadeId && f.habilidadeId !== atacante.ataqueBasico &&
    f.habilidadeId !== direto.hab.id && ['exposto','enraizado','sem_movimento','congelado','petrificado',
      'atordoar','adormecido','aterrorizado','confuso'].includes(f.tipo));
}

/** Nunca interpretar dano de campo, servos ou ecos como uma nova decisão de ataque. */
export function acertoLegivel(a: Entidade, i: Impacto) {
  return !!a.bolsa && !a.invocacao && !i.deCampo && !i.deEncanto && !i.secundario && !i.saltoDeId;
}

/** Um único preparo por classe. Os projéteis e as reações conservam o preparo do lançamento. */
function preparo(s: EstadoJogo, ctx: ContextoSimulacao, d: Entidade, a: Entidade, alvo: Entidade, i: Impacto | undefined, resposta: boolean,
  cerco: boolean, regra: Curva): Preparo | undefined {
  const tick = s.tick;
  const h = i?.hab;
  const marcado = (tipo: string) => alvo.efeitos.some(f=>f.origemId===d.id && f.ateTick>tick && f.tipo===tipo);
  switch (d.bolsa?.classeId) {
    case 'guerreiro': {
      const golpe = i?.fonte.marcial ?? i?.projetil?.marcial;
      if (resposta && d.tatica?.aparou?.atacante===alvo.id) return 'completo';
      if (golpe && (golpe.salto || golpe.impulso>=4)) return 'completo';
      if ((d.guerreiro?.efeitoAte ?? 0)>tick && chebyshev(d,alvo)<=1) return 'parcial';
      return;
    }
    case 'mago': {
      if (i?.fonte.preparoDefesa==='completo') return 'completo';
      const anteriores = alvo.ia?.ameacas;
      if (!h?.elemento || !anteriores) return;
      for (let k = anteriores.length - 1; k >= 0; k--) {
        const ultimo = anteriores[k];
        if (!ultimo || tick - ultimo.tick > ticksDe(regra.encadearMs)) break;
        if (ultimo.fonteId !== d.id) continue;
        return ultimo.elemento && ultimo.elemento !== h.elemento ? 'parcial' : undefined;
      }
      return;
    }
    case 'arqueiro': {
      const p = i?.projetil?.pontaArqueiro;
      if (p?.cheia || i?.projetil?.carregado || i?.projetil?.espelhado!==undefined || i?.fonte.preparoDefesa==='completo') return 'completo';
      if (marcado('marca_cacador') || marcado('marcado') || (p?.pontas.length ?? 0)>=2 ||
          i?.fonte.preparoDefesa==='parcial') return 'parcial';
      return;
    }
    case 'necromante': {
      const f = d.formacaoHorda;
      const dom = d.dominioMortos;
      if (d.posseId===a.id) return 'completo';
      const foco = f==='alvo' && d.alvoSelecionado===alvo.id && (dom?.focoAte ?? 0)>tick;
      const proteger = (f==='mestre' || f==='aliado') && (dom?.guardaAte ?? 0)>tick;
      if (!foco && !proteger) return;
      const assistido = dom?.ultimoGolpe?.alvo===alvo.id && dom.ultimoGolpe.ate>=tick;
      if (a===d && !assistido) return;
      return cerco || (dom?.pontos ?? 0)>=75 ? 'completo' : 'parcial';
    }
    case 'alquimista': return i?.fonte.preparoDefesa;
    case 'aventureiro':
      if (i?.fonte.preparoDefesa==='completo') return 'completo';
      if (d.formaCorpo && d.formaDesdeTick!==undefined && tick-d.formaDesdeTick<ticksDe(regra.formaMs))
        return d.formaDoador ? 'completo' : 'parcial';
      return rotacaoCheia(d) ? 'parcial' : undefined;
    case 'tecnoartifice': {
      if (h && pecaDaSkill(ctx,h.id)) return 'completo';
      const maquina = d.tecno?.maquina;
      if (maquina && maquina.vida>0 && !maquina.caiu) return 'completo';
      const zona = d.tecno?.zonas?.some(z=>z.ateTick>tick && Math.hypot(alvo.px-z.x,alvo.py-z.y)<=z.raio+.5);
      if (zona) return 'completo';
      let perto = false;
      for (const p of s.entidades) {
        if (p.invocacao?.tecno!=='peca' || p.invocacao.donoId!==d.id || !vivo(p)) continue;
        const distancia = chebyshev(p,alvo);
        if (distancia<=4 && (p.x-alvo.x)*(d.x-alvo.x)+(p.y-alvo.y)*(d.y-alvo.y)<0) return 'completo';
        if (distancia<=2) perto = true;
      }
      if (perto || d.tecno?.foco?.alvoId===alvo.id ||
          (a.invocacao?.tecno==='peca' && d.alvoSelecionado===alvo.id)) return 'parcial';
      return;
    }
    default: return;
  }
}

/** Efeito exclusivo do impacto atual. Não remove guarda, proteção de objetivo, imunidade ou resistência elemental. */
export function defesaNoImpacto(s: EstadoJogo,ctx: ContextoSimulacao,atacante: Entidade | undefined,alvo: Entidade,
  impacto?: Impacto, costas=false, resposta=false, cerco=false): DefesaDeNivel | undefined {
  if (!atacante || !veterano(ctx,alvo)) return;
  const d = atacante.invocacao ? buscarEntidade(s,atacante.invocacao.donoId) : atacante;
  if (!d?.bolsa || d.equipe===alvo.equipe) return;
  const r=ctx.balance.veteranos.penetracao;
  const pontos=defesaExtra(alvo.nivel,alvo.arquetipo==='boss',r);
  if (pontos<=0) return;
  const grau=preparo(s,ctx,d,atacante,alvo,impacto,resposta,cerco,r);
  const classe=grau==='completo' ? r.completoPct : grau==='parcial' ? r.parcialPct : 0;
  const direto = impacto && acertoLegivel(atacante,impacto) ? impacto : undefined;
  const eco = d.bolsa.classeId === 'aventureiro' && impacto?.fonte.preparoDefesa === 'completo';
  const abriu = eco || abertura(ctx,alvo,s.tick,atacante,costas,!!grau,direto);
  const leitura = direto && respostaAoGolpe(alvo,atacante,direto.acaoId,s.tick,!!grau || abriu);
  const posicao = abriu || leitura === 'rompeu' ? r.aberturaPct : 0;
  return { pontos, limiteFixo:r.limiteFixoPct/100, classe:Math.min(r.maxPct,classe),
    ...(leitura && { leitura }), penetracao:Math.min(r.maxPct,classe+posicao) };
}
