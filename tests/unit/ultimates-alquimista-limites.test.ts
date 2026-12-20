import { describe, expect, it } from 'vitest';
import { fonteDaHabilidade } from '../../src/combat/acao';
import { iniciarUltimateAlquimica, processarUltimatesAlquimicas } from '../../src/combat/alquimista/ultimates';
import { colapsar } from '../../src/combat/alquimista/ultimates-eter';
import { habilidadeDoAtor } from '../../src/combat/perfil';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { posicionar } from '../../src/entities/entidade';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function cena(id: string) {
  const ctx = contexto(faseDeTexto(SALA_ABERTA));
  const estado = criarEstado({ semente: 7, faseId: 'teste' });
  const classe = ctx.conteudo.classes.get('alquimista');
  const boneco = ctx.conteudo.presets.get('boneco');
  if (!classe || !boneco) throw new Error('Conteúdo de teste ausente');
  const ator = criarJogador(classe, 'jogador', 2, 5, ctx.balance);
  const a = criarInimigo(boneco, 'a', 5, 5, ctx.balance);
  const b = criarInimigo(boneco, 'b', 8, 5, ctx.balance);
  estado.entidades.push(ator, a, b);
  const saida: EventoSimulacao[] = [];
  const hab = habilidadeDoAtor(ctx, ator, id, estado.tick);
  if (!hab) throw new Error(id);
  const fonte = fonteDaHabilidade(ator, ctx, estado.tick, hab);
  iniciarUltimateAlquimica(estado, ctx, ator, hab, fonte, a, saida);
  const u = estado.ultimatesAlquimicas?.[0];
  if (!u) throw new Error(id);
  function basico(alvoId: string, acaoId: number) {
    estado.tick++;
    saida.push({ t: 'impacto', tick: estado.tick, acaoId, fonteId: ator.id, alvoId,
      habilidadeId: ator.ataqueBasico, chave: ator.ataqueBasico, dano: 1, cura: 0,
      d20: 10, mult: 1, falha: false, critico: false, imune: false, indice: 0, sinergias: [] });
    processarUltimatesAlquimicas(estado, ctx, saida);
  }
  return { ctx, estado, ator, a, b, u, hab, saida, basico };
}

describe('Travessias por ataque básico', () => {
  it.each(['ult_mar_de_mercurio', 'ult_essencia_pura'])('%s só reage a duas mudanças reais de presa', id => {
    const { u, basico } = cena(id);
    basico('a', 101);
    basico('a', 102);
    expect(u.atingidos).toEqual([]);
    basico('b', 103);
    basico('a', 103); // Outro impacto do mesmo básico.
    basico('b', 104);
    expect(u.nos).toEqual(['b']);
    basico('a', 105);
    basico('b', 106);
    expect(u.nos).toEqual(['b', 'a']);
    expect(u.alvo).toBe('a');
    expect(u.atingidos).toEqual(['troca103:a', 'troca103:b', 'troca105:a', 'troca105:b']);
  });

  it('a Fornalha já considera a presa que seguiu pelo calor', () => {
    const { u, estado, ctx, saida, b, basico } = cena('ult_essencia_pura');
    b.encarnacao = 'fogo';
    processarUltimatesAlquimicas(estado, ctx, saida);
    expect(u.x).toBe(b.x);
    basico('b', 101);
    expect(u.nos).toEqual([]);
    expect(u.atingidos).toEqual([]);
  });
});

describe('Colapso do Éter', () => {
  it.each(['ult_luz_invertida', 'ult_galeria_de_espelhos', 'ult_estilhaco_errante', 'ult_espectro_das_naturezas'])(
    '%s prioriza capturados sobre fios, sem duplicar dano nem estender o bônus ao resto do fio', id => {
      function colapso(detritos: number, tiros: number) {
        const q = cena(id);
        const { a, b, u, saida } = q;
        if (u.tipo === 'errante') posicionar(b, 5, 8);
        if (u.tipo === 'orbita') u.pontos = [{ x: b.x, y: b.y }];
        if (u.tipo === 'eclipse') b.encarnacao = 'fogo';
        u.capturados = [a.id];
        u.detritos = detritos;
        u.tiros = tiros;
        u.fonte = { ...u.fonte, d20Minimo: 20, bonusAtributo: 100 };
        const original = u.fonte.multDano;
        colapsar({ ...q, tocados: new Set() }, 'fim', false);
        const impactos = saida.filter(ev => ev.t === 'impacto');
        expect(impactos.map(ev => ev.alvoId)).toEqual([a.id, b.id]);
        expect(u.fonte.multDano).toBe(original);
        return { centro: impactos[0]?.dano ?? 0, fio: impactos[1]?.dano };
      }
      const vazio = colapso(0, 0);
      const parcial = colapso(3, 2);
      const cheio = colapso(8, 6);
      expect(vazio.centro).toBeGreaterThan(0);
      expect(Math.abs(parcial.centro - vazio.centro * 1.10)).toBeLessThanOrEqual(1);
      expect(Math.abs(cheio.centro - vazio.centro * 1.28)).toBeLessThanOrEqual(1);
      expect(cheio.fio).toBe(vazio.fio);
      expect(colapso(9, 7)).toEqual(cheio);
    });
});
