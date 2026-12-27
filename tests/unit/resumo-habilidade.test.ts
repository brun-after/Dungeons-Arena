import { describe, expect, it } from 'vitest';
import { criarJogador } from '../../src/entities/fabrica';
import { habilidadeDoAtor } from '../../src/combat/perfil';
import { alcanceDe } from '../../src/combat/alcance';
import { resumoHabilidade } from '../../src/ui/resumo-habilidade';
import { contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
function personagem() {
  const classe = ctx.conteudo.classes.get('mago');
  if (!classe) throw new Error('Mago ausente');
  return criarJogador(classe, 'p1', 5, 5, ctx.balance);
}
function habilidade(id: string, j = personagem()) {
  const h = habilidadeDoAtor(ctx, j, id);
  if (!h) throw new Error(id);
  return h;
}

describe('Resumo de combate do grimório', () => {
  it('mostra a faixa por acerto, com o equipamento e o alcance do conjurador', () => {
    const j = personagem();
    const h = habilidade('dardo_toxico', j);
    const base = resumoHabilidade(ctx, j, h, 0);
    expect(base.alvo).toBe('Alvo único');
    expect(base.dano).toMatch(/^Dano \d+–\d+ por acerto$/);
    expect(base.alcance).toBe(Math.floor(alcanceDe(ctx, j, h, 0)));
    const equipado = resumoHabilidade(ctx, { ...j, danoItensPct: 100 }, h, 0);
    expect(equipado.dano).not.toBe(base.dano);
    expect(resumoHabilidade(ctx, j, { ...h, multDano: 3 }, 0).dano).not.toBe(base.dano);
  });

  it('distingue campos, pulsos, área centrada e suporte', () => {
    const j = personagem();
    const ver = (id: string) => resumoHabilidade(ctx, j, habilidade(id, j), 0);
    const nevoa = ver('nevoa_venenosa');
    expect(nevoa.alvo).toBe('Área');
    expect(nevoa.dano).toBe(`Dano ${nevoa.previa.efeitos[0]?.valor} por pulso`);
    expect(ver('redemoinho')).toMatchObject({ alvo: 'Área', alcance: habilidade('redemoinho').raioArea });
    expect(ver('curar')).toMatchObject({ alvo: 'Alvo único', dano: 'Sem dano direto' });
    expect(ver('feixe_fogo').dano).toContain('1º pulso');
    expect(ver('flecha_explosiva').alvo).toBe('Área');
    expect(ver('agulha_mental').dano).toMatch(/^Dano \d+ por acerto$/);
  });
});
