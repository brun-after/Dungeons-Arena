// A galeria usa um combate isolado para comparar as cadências em condições iguais.
// O boneco obedece ao percurso mesmo sob lentidão. A rolagem de acerto é fixa
// para que uma esquiva aleatória não esconda a diferença entre as trajetórias.
import { fonteDaHabilidade } from './combat/acao';
import { processarCanais } from './combat/entrega/canal';
import { lancarEntrega } from './combat/entrega/lancar';
import type { Habilidade } from './combat/habilidades';
import { moverProjeteis } from './combat/projeteis';
import { conteudoOficial, modoPorId } from './core/conteudo';
import { BALANCE_PADRAO as balance } from './core/contexto';
import { criarEstado } from './core/estado';
import type { EventoSimulacao } from './core/eventos-simulacao';
import { DT_MS } from './core/loop';
import { msDe } from './core/tempo';
import { posicionar } from './entities/entidade';
import { criarInimigo, criarJogador } from './entities/fabrica';
import { carregarFase } from './world/fase';

export function ensaioDeCadencia(hab: Habilidade, origem: { x: number; y: number }, percurso: string) {
  const salva = hab.id === 'fragmentos_fogo';
  if (!salva && hab.id !== 'fragmentos_gelo' && hab.id !== 'feixe_fogo') return null;
  const conteudo = conteudoOficial();
  const mago = conteudo.classes.get('mago');
  const goblin = conteudo.presets.get('goblin');
  if (!mago || !goblin) return null;
  const mapa = Array.from({ length: 10 }, () => '.'.repeat(14));
  const fase = carregarFase({ id: 'galeria', nome: 'Galeria', ordem: 1, tipo: 'campanha', mapa, spawns: [origem] });
  const ctx = { conteudo, balance, fase, modo: modoPorId(conteudo, 'campanha') };
  const estado = criarEstado({ semente: 3, faseId: fase.id });
  const ator = criarJogador(mago, 'conjurador', origem.x, origem.y, balance);
  const mira = { x: origem.x + Math.min(5, hab.alcanceCelulas), y: origem.y };
  const alvo = criarInimigo(goblin, 'boneco', mira.x, mira.y, balance);
  ator.mana = ator.manaMax = 200;
  alvo.hp = alvo.hpMax = 5000;
  estado.entidades.push(ator, alvo);
  const fonte = { ...fonteDaHabilidade(ator, ctx, 0, hab), d20Minimo: 20 };
  const eventos: EventoSimulacao[] = [];
  lancarEntrega(estado, ctx, ator, hab, { hab, fonte, acaoId: 1, mira }, origem, salva ? null : alvo, mira, eventos);
  let acertos = 0;
  const total = salva ? 3 : 6;
  function avancar(ms: number) {
    const impactos = [];
    while (msDe(estado.tick) <= Math.min(2500, ms)) {
      const t = msDe(estado.tick) / 1000;
      const dy = percurso === 'sair' ? Math.min(3, t * 4)
        : percurso === 'voltar' ? Math.min(2, Math.max(-2, Math.min(t, 1 - t) * 4)) : 0;
      posicionar(alvo, mira.x, mira.y + dy);
      eventos.length = 0;
      processarCanais(estado, ctx, eventos);
      moverProjeteis(estado, ctx, eventos, DT_MS);
      const tocou = eventos.some(e => e.t === 'impacto' && e.habilidadeId === hab.id && e.alvoId === alvo.id);
      if (tocou) acertos++;
      if (salva ? eventos.some(e => e.t === 'projetilFim') : tocou) {
        impactos.push({ ponto: salva ? mira : { x: alvo.px, y: alvo.py }, tocou });
      }
      estado.tick++;
    }
    return { boneco: { x: alvo.px, y: alvo.py }, impactos, acertos, total };
  }
  return { estado, mira, avancar };
}
