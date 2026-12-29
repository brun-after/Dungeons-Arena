import { linhaAte } from './efeitos-instantaneos';
import { avancar, alternarResultado, desafio } from '../progression/desafios-oficios';
import { poderUtilitario } from './utilitarios-gravados';
import { alcanceDoSelo, erguerDefesa } from './defesa-gravada';
import { campoDeItem, lancarCampo } from './campos-forja';
import { varrer } from './vigia-forja';
import { memoria } from './memoria-obra';
import { ativaDeApoio } from './guardioes';
import { agendar, soltarPoder } from './pulsos-forja';
import type { Entidade } from '../entities/entidade';
import { vivo } from '../entities/entidade';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import type { ContextoSimulacao } from '../core/contexto';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { podeFerir } from '../modos/relacao';
import { empurrar, livreParaDeslocamento, puxar, reposicionar, terrenoParaDeslocamento } from './efeitos-instantaneos';
import { acaoBloqueada, aplicarEfeito, anotarDeslocamento, movimentoBloqueado } from './efeitos';
import { construirEfeito } from './registro-efeitos';
import { tiroLivre } from './linha-de-tiro';
import { ativasEquipadas } from '../progression/ativas-equipamento';

const rumos: Record<NonNullable<Entidade['olhando']>, [number, number]> = {
  N: [0,-1], NE: [1,-1], E: [1,0], SE: [1,1], S: [0,1], SO: [-1,1], O: [-1,0], NO: [-1,-1],
};
const corresponde = (tipo: string, marca: string) => tipo === marca || (marca === 'resfriado' && tipo === 'congelado');
const marcado = (e: Entidade, tipo: string, tick: number, origem: string) => e.efeitos.some(f => f.origemId === origem && corresponde(f.tipo, tipo) && f.ateTick > tick);
const dist = (a: Entidade, b: Entidade) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** Só o id do poder cruza a rede. A direção, os alvos e a recarga são determinados pelo servidor. */
export function ativarItem(s: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, id: string, out: EventoSimulacao[]) {
  if (!vivo(j) || j.acao || j.interacao || !j.bolsa || acaoBloqueada(j, s.tick, 'magico') || (id !== 'poder_57' && (j.recargasItens?.[id] ?? 0) > s.tick)) return false;
  const poder = ativasEquipadas(j, ctx).find(p => p.id === id);
  if (!poder) return false;
  const alvo = j.alvoSelecionado ? buscarEntidade(s, j.alvoSelecionado) : undefined;
  const f = poder.familia;
  if (f>=216) {
    const linha=Math.floor((f-200)/16);
    const a=alcanceDoSelo({s,ctx,out},j,(f-200)%16,alvo,rumos[j.olhando ?? 'S']);
    if (!(linha<=3 ? erguerDefesa(a,linha) : poderUtilitario(a,linha))) return false;
    (j.recargasItens ??= {})[id]=s.tick+ticksDe(poder.recarga);
    return true;
  }
  if (campoDeItem(f)) {
    if (!lancarCampo({s,ctx,out},j,alvo,f,rumos[j.olhando ?? 'S'])) return false;
    (j.recargasItens ??= {})[id] = s.tick+ticksDe(poder.recarga);
    return true;
  }
  if (f === 38) {
    delete memoria(j).varreu;
    memoria(j).varredura = s.tick+ticksDe(3000);
    varrer({s,ctx,out},j);
    (j.recargasItens ??= {})[id] = s.tick+ticksDe(poder.recarga);
    return true;
  }
  if (f === 57 || f === 59) return ativaDeApoio({s,ctx,out},j,alvo,f,poder.recarga);
  const marca = f === 1 ? 'resfriado' : f === 2 ? 'eletrizado' : f === 3 ? 'envenenado' : 'sangrando';
  const candidatos = s.entidades.filter(e => e !== j && vivo(e) && dist(j, e) <= 6 && podeFerir(j, e, ctx.modo) && tiroLivre(s, ctx, j, e));
  const pontos: { x: number; y: number }[] = [];
  const x = j.x;
  const y = j.y;
  if ((f >= 4 && f <= 15 && f !== 9) || f === 103 || f === 110 || f === 45) {
    if (!soltarPoder(s, ctx, j, f, alvo, rumos[j.olhando ?? 'S'], out)) return false;
    (j.recargasItens ??= {})[id] = s.tick + ticksDe(poder.recarga);
    return true;
  }
  if (f === 19) {
    if (!alvo || !candidatos.includes(alvo) || dist(j, alvo) > 5) return false;
    const pesado = alvo.arquetipo === 'boss' || (alvo.giganteAteTick ?? 0) > s.tick;
    const movido = pesado ? j : alvo;
    const origem = pesado ? alvo : j;
    if (movimentoBloqueado(movido, s.tick)) return false;
    const deX = movido.x;
    const deY = movido.y;
    if (!puxar(s, ctx, movido, origem, pesado ? 5 : 2)) return false;
    anotarDeslocamento(out, s.tick, movido, deX, deY, j, 'puxao', ctx);
    alternarResultado(j,'F19',pesado);
    if (desafio(j.bolsa,'F19').concluido) aplicarEfeito(s,ctx,j,construirEfeito('escudo',{valor:6,duracaoMs:1600}),j,null,out);
    pontos.push({ x: movido.x, y: movido.y });
  } else if (f === 48 || f === 51) {
    if (movimentoBloqueado(j, s.tick) || j.movimentoClasse?.modo) return false;
    const [dx, dy] = rumos[j.olhando ?? 'S'];
    const alcance = f === 48 ? 4 : 5;
    for (let i = 1; i <= alcance; i++) {
      const p = { x: j.x + dx * i, y: j.y + dy * i };
      if (!terrenoParaDeslocamento(s, ctx, j, p.x, p.y) || !tiroLivre(s, ctx, j, p, j)) break;
      if (livreParaDeslocamento(s, ctx, j, p.x, p.y)) pontos.push(p);
    }
    const destino = pontos.at(-1);
    if (!destino) return false;
    reposicionar(j, destino.x, destino.y);
    anotarDeslocamento(out, s.tick, j, x, y, j, 'avanco', ctx);
    if (f===48) {
      const caminho=linhaAte({x,y},destino);
      const n=candidatos.filter(e=>caminho.some(p=>p.x===e.x && p.y===e.y)).length;
      if (avancar(j,'F48',n)) for (const ms of [0,500,1000,1500]) agendar(s,j,ms,48,{x,y},0,0,{tipo:'ponte',trilha:caminho});
    }
    if (f === 51) {
      if (candidatos.filter(e=>dist(j,e)<=1).length>=3 && avancar(j,'F51')) agendar(s,j,400,51,{x,y},1,6);
      for (const e of candidatos) {
        if (!e.ia || e.arquetipo === 'boss' || dist(j, e) > 1 || !tiroLivre(s, ctx, j, e)) continue;
        const deX = e.x;
        const deY = e.y;
        if (empurrar(s, ctx, e, j, 1)) anotarDeslocamento(out, s.tick, e, deX, deY, j, 'empurrao', ctx);
      }
    }
  } else if (f === 0) {
    const [dx, dy]: [number, number] = alvo && candidatos.includes(alvo) ? [Math.sign(alvo.x - j.x), Math.sign(alvo.y - j.y)] : rumos[j.olhando ?? 'S'];
    if (!dx && !dy) return false;
    for (let i = 1; i <= 6; i++) {
      const p = { x: j.x + i * dx, y: j.y + i * dy };
      if (!tiroLivre(s, ctx, j, p)) break;
      pontos.push(p);
    }
    if (!pontos.length) return false;
    for (const e of candidatos) {
      if (pontos.some(p => p.x === e.x && p.y === e.y)) aplicarEfeito(s, ctx, e, construirEfeito('queimando', { valor: 5, duracaoMs: 4000 }), j, null, out);
    }
  } else {
    const alvos = candidatos.filter(e => marcado(e, marca, s.tick, j.id)).sort((a, b) => dist(j, a) - dist(j, b)).slice(0, 3);
    if (!alvos.length) return false;
    const atingidos = new Set(alvos);
    for (const e of alvos) {
      pontos.push({ x: e.x, y: e.y });
      e.efeitos = e.efeitos.filter(x => !corresponde(x.tipo, marca) || x.origemId !== j.id);
      aplicarEfeito(s, ctx, e, construirEfeito('dano_direto', { valor: f === 2 ? 12 : 7 }), j, null, out);
      if (f === 3) for (let i = 1; i <= 3; i++) agendar(s, j, i * 1000, f, e, 1, 0, { tipo: 'borra' });
      if (f === 9) aplicarEfeito(s, ctx, j, construirEfeito('cura', { valor: 4 }), j, null, out);
      if (f !== 3 && f !== 1) continue;
      for (const vizinho of candidatos) {
        if (atingidos.size >= 9 || atingidos.has(vizinho) || dist(e, vizinho) > 2 || !tiroLivre(s, ctx, e, vizinho)) continue;
        atingidos.add(vizinho);
        aplicarEfeito(s, ctx, vizinho, f === 3 ? construirEfeito('envenenado', { valor: 2, pct: 10, duracaoMs: 3000 })
          : construirEfeito('resfriado', { pct: 25, duracaoMs: 2000 }), j, null, out);
        if (atingidos.size >= 9) break;
      }
    }
  }
  (j.recargasItens ??= {})[id] = s.tick + ticksDe(poder.recarga);
  out.push({ t: 'poderItem', tick: s.tick, id: j.id, familia: f, x, y, pontos });
  return true;
}
