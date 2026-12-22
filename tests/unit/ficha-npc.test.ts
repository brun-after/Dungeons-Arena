import { describe, expect, it } from 'vitest';
import { criarEntidade, criarEstado } from '../../src/core/estado';
import { criarJogador } from '../../src/entities/fabrica';
import { PAPEIS_NPC } from '../../src/mundo/reino';
import { catalogoNpcs, fichaDoAliado, fichaDoNpc } from '../../src/ui/ficha-npc';
import { novoObjeto } from '../../src/world/objeto-novo';
import { contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const catalogo = catalogoNpcs(ctx);

describe('Fichas dos habitantes de Filo', () => {
  it('liga os atendentes e os andarilhos de todos os reinos a fichas distintas do catálogo', () => {
    expect(new Set(catalogo.map(f => f.id)).size).toBe(catalogo.length);
    for (const ref of PAPEIS_NPC) {
      if (ref === 'save' || ref === 'portal') continue;
      const tipo = ref === 'banco' || ref === 'missoes' ? 'npc' : 'loja';
      expect(fichaDoNpc(novoObjeto('m1', tipo, 3, 4, { ref }), ctx)?.id).toBe(ref);
    }
    for (const reino of ctx.conteudo.reinos.values()) {
      for (const regiao of reino.regioes) {
        for (const a of regiao.andarilhos ?? []) {
          const npc = novoObjeto('m2', 'npc', 3, 4, { ref: 'andarilho:' + a.id, itemId: a.aparencia });
          const ficha = fichaDoNpc(npc, ctx);
          expect(ficha?.nome).toBe(a.nome);
          expect(ficha?.oficio).toContain(regiao.nome);
          expect(ficha?.lore).not.toBe(a.fala);
          expect(catalogo).toContainEqual(ficha);
        }
      }
    }
    expect(fichaDoNpc(novoObjeto('b', 'bau', 1, 2, {}), ctx)).toBeNull();
  });

  it('conta a origem da poção nas lojas de campanha, no mercado e nas bancas itinerantes', () => {
    for (const ref of [null, 'mercado', 'errante', 'noturno']) {
      const ficha = fichaDoNpc(novoObjeto('l', 'loja', 1, 2, { ref }), ctx);
      expect(ficha?.lore).toContain('primeiro alquimista');
      expect(ficha?.lore).toContain('rastro de mana');
      expect(ficha?.lore).toMatch(/invisíve(l|is)/i);
    }
    const saindo = novoObjeto('vendedor_noturno:vila-partida-10', 'npc', 1, 2, { ref: 'saida_mercador' });
    expect(fichaDoNpc(saindo, ctx)?.id).toBe('noturno');
    expect(fichaDoNpc(saindo, ctx)?.servico).toContain('fechou');
    expect(fichaDoNpc({ ...saindo, tipo: 'portal_temporario' }, ctx)).toBeNull();
  });

  it('distingue o papel dos encontros do modelo da criatura e usa o nome da pessoa certa', () => {
    const estado = criarEstado({ faseId: ctx.fase.id, semente: 1 });
    const classe = ctx.conteudo.classes.get('mago');
    if (!classe) throw new Error('Classe ausente');
    const eu = criarJogador(classe, 'eu', 1, 1, ctx.balance);
    const outro = criarEntidade({ id: 'outro', tipo: 'inimigo', x: 4, y: 4, preset: 'peregrino' });
    const aliado = criarEntidade({ id: 'encontro-2', tipo: 'inimigo', nome: 'Iara', preset: 'peregrino', equipe: eu.equipe, x: 4, y: 4 });
    estado.entidades.push(eu, outro, aliado);
    for (const papel of ['viajante', 'emissario', 'pacto', 'refugiado']) {
      const id = 'encontro_' + papel + '_abc_42';
      const o = novoObjeto(id, 'npc', 4, 4, { ref: 'andarilho:' + id, itemId: papel === 'refugiado' ? 'peregrino' : 'mago' });
      expect(fichaDoNpc(o, ctx, estado)?.id).toBe(papel);
      if (papel === 'refugiado') estado.objetos.push(o);
    }
    expect(fichaDoAliado(aliado, ctx, estado)).toMatchObject({ id: 'refugiado', nome: 'Iara' });
    expect(fichaDoAliado(outro, ctx, estado)).toBeNull();
    expect(fichaDoAliado(eu, ctx, estado)).toBeNull();
    estado.objetos = [];
    aliado.invocacao = {
      donoId: eu.id, expiraTick: 100, dominado: false, comportamento: 'escoltado',
      avatar: false, golpesRestantes: 0, abates: 0, criadoTick: 0, nivelDominacao: 0,
    };
    expect(fichaDoAliado(aliado, ctx, estado)).toMatchObject({ id: 'escolta', nome: 'Iara' });
    const guarda = criarEntidade({ id: 'desafio-guarda', tipo: 'inimigo', preset: ctx.balance.mundo.desafios.protegido, equipe: eu.equipe, x: 4, y: 3 });
    expect(fichaDoAliado(guarda, ctx, estado)?.id).toBe('defesa');
  });
});
