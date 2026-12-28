// As luzes das magias (marco 44, 15/11/2026, D-178). No escuro, a magia ilumina onde está e por onde passa, na cor do
// elemento: o projétil e o rastro curto que ele deixa, o solo e o terreno que a magia cria, e o clarão do impacto em
// quem é atingido. Só desenho: nada aqui muda a simulação.
// Marco 49 (21/11/2026, D-194): a entrega solta muitos projéteis e acertos de uma vez (os grãos do granizo, os pulsos
// do feixe). Somadas, as luzes estouravam num clarão branco. Agora o rastro sai em passos por qualidade (não a cada
// quadro), o grão ilumina pouco, o tiro que ainda não saiu não ilumina, o clarão do mesmo golpe no mesmo alvo se renova
// em vez de empilhar, e o chão da entrega ilumina menos (a matéria dele é que conta o elemento).

import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { Barramento } from '../core/events';
import type { EventosDaSimulacao } from '../core/eventos-simulacao';
import { resolverHabilidade } from '../combat/compilar-habilidade';
import { pontoEm } from '../combat/entrega/rota';
import type { PontoDeLuz } from '../render/luz';
import type { NivelQualidade } from '../plataforma/preferencias';
import { CORES_TERRENO_VIVO } from '../world/ambiente-tipos';
import { vooDeMateria } from '../render/materia-em-voo';

/** Quanto dura o rastro de luz do projétil e o clarão do impacto (ms). */
const RASTRO_MS = 320;
const CLARAO_MS = 380;
const LUZ_NEUTRA = 0xffd8a8;
/** Intervalo em ms e reserva de reflexos. O teto não afeta impactos, projéteis, solo ou partículas. */
export const RASTROS: Record<NivelQualidade, { passo: number; limite: number }> = {
  minimo: { passo: 120, limite: 16 },
  baixo: { passo: 96, limite: 32 },
  medio: { passo: 75, limite: 64 },
  alto: { passo: 60, limite: 96 },
};
/** A luz do grão, em fração da luz de um projétil comum. */
const LUZ_DO_GRAO = 0.2;

interface Grupo extends PontoDeLuz {
  intensidade: number;
  raio: number;
  maior: number;
  soma: number;
  rastro: boolean;
}

interface Marca {
  x: number;
  y: number;
  cor: number;
  raio: number;
  intensidade: number;
  ate: number;
  semente: number;
}

export interface LuzesDeMagia {
  /** As luzes de magia deste quadro. */
  pontos(estado: EstadoJogo, agoraMs: number, nivel?: NivelQualidade): PontoDeLuz[];
  ativar(ativa: boolean): void;
}

export function criarLuzesDeMagia(ctx: ContextoSimulacao, bus: Barramento<EventosDaSimulacao>, estado: () => EstadoJogo, corDoElemento: (el: string | null | undefined) => number | null, raioMagia: number): LuzesDeMagia {
  const rastros: Marca[] = [];
  const claroes = new Map<string, Marca>();
  let ativa = true;
  // Uma fonte por célula de luz. A mais forte dá a cor e posição. As outras
  // reforçam o halo até um limite, sem somar dezenas de discos brancos.
  const grupos = new Map<number, Grupo>();
  const perfis = new Map<string, { cor: number; grao: boolean; luminoso: boolean }>();
  const perfil = (chave: string) => {
    const anterior = perfis.get(chave);
    if (anterior) return anterior;
    const h = resolverHabilidade(ctx, chave);
    const elemento = h?.runa ?? h?.elemento;
    const luz = { cor: corDoElemento(elemento) ?? LUZ_NEUTRA, grao: h?.entrega?.corpo === 'graos',
      luminoso: elemento === 'fogo' || elemento === 'raio' || elemento === 'sagrado' || elemento === 'psiquico' };
    perfis.set(chave, luz);
    return luz;
  };
  const ultimoRastro = new Map<number, number>();
  bus.on('impacto', (ev) => {
    if (!ativa) return;
    const alvo = estado().entidades.find((e) => e.id === ev.alvoId);
    if (!alvo) return;
    const chave = `${ev.chave}|${ev.alvoId}`;
    const ate = performance.now() + CLARAO_MS;
    const viva = claroes.get(chave);
    if (viva) {
      viva.ate = ate;
      viva.x = alvo.x;
      viva.y = alvo.y;
      return;
    }
    claroes.set(chave, { x: alvo.x, y: alvo.y, cor: perfil(ev.chave).cor, ate, raio: 2.2, intensidade: 0.8, semente: ev.acaoId });
  });
  return {
    ativar(ligada) {
      if (ativa === ligada) return;
      ativa = ligada;
      rastros.length = 0;
      claroes.clear();
      ultimoRastro.clear();
      grupos.clear();
    },
    pontos: (est, agoraMs, nivel = 'alto') => {
      const pontos: PontoDeLuz[] = [];
      if (!ativa) return pontos;
      const { limite, passo } = RASTROS[nivel];
      grupos.clear();
      const iluminar = (x: number, y: number, cor: number, semente: number, intensidade: number, raio: number) => {
        // Coordenadas contínuas, sem encaixar o desenho na grade. Só a chave é arredondada.
        const chave = Math.round(x) * 65536 + Math.round(y);
        const g = grupos.get(chave);
        if (!g) {
          const ponto = { x, y, cor, semente, intensidade, raio, maior: intensidade, soma: intensidade, rastro: false };
          grupos.set(chave, ponto);
          pontos.push(ponto);
          return ponto;
        }
        g.soma += intensidade;
        if (intensidade > g.maior) {
          g.maior = intensidade;
          g.x = x;
          g.y = y;
          g.cor = cor;
          g.semente = semente;
        }
        g.raio = Math.max(g.raio, raio);
        g.intensidade = Math.min(0.85, g.maior + (g.soma - g.maior) * 0.15);
        return g;
      };
      for (const [chave, m] of claroes) {
        if (m.ate <= agoraMs) claroes.delete(chave);
        else iluminar(m.x, m.y, m.cor, m.semente, m.intensidade * Math.min(1, (m.ate - agoraMs) / CLARAO_MS), m.raio);
      }
      for (const p of est.projeteis) {
        if ((p.saiEm ?? 0) > est.tick) continue;
        const luz = perfil(p.chave);
        if (!p.traz && vooDeMateria(p) && !luz.luminoso) continue;
        const c = luz.cor;
        if (p.habilidadeId === 'chuva_de_flechas' && p.rota?.tipo === 'queda') {
          // As flechas rúnicas caem na mesma célula. O chão só reflete a ponta quando ela se aproxima.
          const altura = pontoEm(p.rota, p.t ?? 0).z;
          if (altura < 0.75) pontos.push({ x: p.x, y: p.y, cor: c, semente: p.id,
            intensidade: 0.13 * (1 - altura / 0.75), raio: 0.8 });
          continue;
        }
        const f = luz.grao || p.traz ? LUZ_DO_GRAO : 1;
        const grupo = iluminar(p.x, p.y, c, p.id, 0.6 * f, raioMagia * (f < 1 ? 0.6 : 1));
        const ultimo = ultimoRastro.get(p.id);
        if (f === 1 && (ultimo === undefined || agoraMs - ultimo >= passo)) {
          ultimoRastro.set(p.id, agoraMs);
          // Vários tiros saindo do mesmo ponto não consomem a reserva de uma rajada inteira.
          if (grupo.rastro) continue;
          grupo.rastro = true;
          rastros.push({ x: p.x, y: p.y, cor: c, ate: agoraMs + RASTRO_MS, raio: raioMagia * 0.6, intensidade: 0.35, semente: p.id });
        }
      }
      if (ultimoRastro.size > 256) {
        for (const [id, instante] of ultimoRastro) if (agoraMs - instante >= passo) ultimoRastro.delete(id);
      }
      for (const s of est.solos ?? []) pontos.push({ x: s.x, y: s.y, cor: perfil(s.chave).cor, semente: s.id, intensidade: s.entrega ? 0.2 : 0.45, raio: s.raio + (s.entrega ? 0.6 : 1.2) });
      for (const t of est.terrenos ?? []) pontos.push({ x: t.x, y: t.y, cor: CORES_TERRENO_VIVO[t.tipo], semente: t.id, intensidade: 0.35, raio: t.raio + 1 });
      // Corte antes de produzir pontos, inclusive no próprio quadro da rajada.
      let inicio = Math.max(0, rastros.length - limite);
      while ((rastros[inicio]?.ate ?? Infinity) <= agoraMs) inicio++;
      if (inicio) rastros.splice(0, inicio);
      for (const m of rastros) iluminar(m.x, m.y, m.cor, m.semente, m.intensidade * (m.ate - agoraMs) / RASTRO_MS, m.raio);
      return pontos;
    },
  };
}
