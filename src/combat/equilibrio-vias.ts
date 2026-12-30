import { ajusteDePressao, amortecerSequencia, fatorPostura, veterano } from '../entities/criaturas/postura';
import { protecaoDeObra } from '../progression/vestes';
import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';
import { AJUSTES_DUPLAS, AJUSTES_VIAS } from '../progression/ajustes-vias';
import { subclasseDe } from '../progression/subclasses';

function postura(e: Entidade, tick: number) {
  const t = e.tecnica;
  if (t?.par && (t.parAte ?? 0) > tick) return AJUSTES_DUPLAS[t.par];
  return t && (t.posturaAte ?? 0) > tick ? AJUSTES_VIAS[t.id] : undefined;
}

// Em confrontos equivalentes, o excesso de um pico tem retorno decrescente.
// O primeiro trecho é integral. A curva é contínua, crescente e sem degraus de dano.
export function ajustarGolpe(ctx: ContextoSimulacao, fonte: Entidade | null | undefined, alvo: Entidade, tick: number, valor: number) {
  if (!fonte || fonte === alvo || valor <= 0) return valor;
  const ofensiva = postura(fonte, tick);
  const defensiva = postura(alvo, tick);
  const ataque = ofensiva?.dano ?? 0;
  const defesa = (defensiva?.protecao ?? 0) + (alvo.guardia ? protecaoDeObra(ctx,alvo,fonte,tick) : 0);
  let dano = valor * (1 + ataque / 100) * (1 - defesa / 100);
  const m=alvo.guardia;
  const b=m?.couraca;
  if (m && b?.f===10 && m.vida===alvo.geracao && b.ate>tick) {
    const adiado=Math.min(40-b.carga,Math.floor(dano/3));
    if (adiado>0) {
      m.couraca={...b,carga:b.carga+adiado};
      dano-=adiado;
    }
  }
  const chefe = alvo.arquetipo === 'boss';
  const pve = veterano(ctx, alvo) && !!(fonte.bolsa || fonte.invocacao);
  const aberto = pve && chefe && ((alvo.criatura?.brechaAte ?? 0) > tick || (alvo.criatura?.expostoAteTick ?? 0) > tick);
  if (pve) dano = ajusteDePressao(alvo, tick, dano * fatorPostura(alvo, fonte, tick));
  // Para um chefe veterano superior a proteção não desaparece aos dez níveis.
  // Mantenha intactos o PvP e a vantagem de revisitar um chefe inferior.
  const distancia = chefe && pve ? Math.max(0, fonte.nivel - alvo.nivel) : Math.abs(fonte.nivel - alvo.nivel);
  if ((!fonte.bolsa && !(chefe && pve)) || (!chefe && !alvo.bolsa) || distancia >= 10) return Math.round(dano);
  // A brecha libera o combo e amplia a margem por golpe. Um único pico
  // ainda tem retorno decrescente para não apagar a mecânica inteira.
  const base = alvo.hpMax * (aberto ? 0.20 : chefe ? 0.10 : 0.16);
  const finalizar = (n: number) => chefe && pve ? amortecerSequencia(ctx, alvo, fonte, tick, Math.round(n)) : Math.round(n);
  if (dano <= base) return finalizar(dano);
  // No PvP ambos ficam sujeitos à mesma curva, mesmo se apenas um se especializou.
  // Contra um chefe importa a via do atacante. Entre jogadores, proteger os
  // dois durante a técnica ou, fora dela, conforme o domínio comum aos dois.
  const origem = fonte.bolsa ? subclasseDe(ctx, fonte)?.grau ?? 0 : 0;
  const destino = chefe ? origem : subclasseDe(ctx, alvo)?.grau ?? 0;
  const grau = ofensiva || defensiva ? Math.max(origem, destino) : Math.min(origem, destino);
  const dominio = chefe && pve ? 1 : (grau - 45) / 20;
  const peso = Math.max(0, Math.min(1, dominio, (10 - distancia) / 10));
  const excesso = dano - base;
  const margem = alvo.hpMax * (aberto ? 0.28 : chefe ? 0.16 : 0.23);
  return finalizar(dano - peso * excesso * excesso / (margem + excesso));
}
