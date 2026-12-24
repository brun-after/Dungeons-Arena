import { describe, expect, it } from 'vitest';
import { conferirPersonagem } from '../../src/coop/personagem';
import { criarJogador } from '../../src/entities/fabrica';
import { lerAcaoDoMundo } from '../../src/mundo/acoes';
import type { AvisoDoMundo } from '../../src/mundo/avisos';
import { atenderMissao, avisoDoQuadro, type Balcao } from '../../src/mundo/balcao';
import { fichaAtualizada, fichaNova, lerFichaDoMundo } from '../../src/mundo/ficha-mundo';
import { reinoDoConteudo } from '../../src/mundo/reino';
import { temFamiliaridade } from '../../src/progression/armas';
import { PECAS_DE_ARMADURA } from '../../src/progression/graus';
import { equipar } from '../../src/progression/inventario';
import { kitDeClasse } from '../../src/progression/kits-de-classe';
import { propositoDaClasse } from '../../src/progression/pecas';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const reino = reinoDoConteudo(CONTEUDO);
const ctx = contexto(faseDeTexto(SALA_ABERTA), undefined, 'mundo');
function dado<T>(v: T | null | undefined): T {
  if (v == null) throw Error('Dado do kit ausente');
  return v;
}
function preparar(classe: string, nivel: number) {
  const e = criarJogador(dado(CONTEUDO.classes.get(classe)), 'p', 2, 2, ctx.balance);
  e.nivel = nivel;
  const ficha = dado(fichaNova(ctx, reino, classe, 'Iara', 'teste-kit'));
  const avisos: AvisoDoMundo[] = [];
  const b: Balcao = {
    ctx, e, reino, ficha, bolsa: dado(e.bolsa), vila: null, fonte: null, agora: 1000,
    perto: () => false, avisar: a => { avisos.push(a); },
    dar: () => { throw Error('Nenhuma peça pode cair no chão'); },
    darXp: () => { throw Error('O kit não concede XP'); },
  };
  const resgatar = (n: number) => atenderMissao(b, { a: 'missao', op: 'resgatarKit', nivel: n });
  return { b, avisos, resgatar };
}

describe('missão fixa de evolução de classe', () => {
  it.each([...CONTEUDO.classes.keys()])('%s veste os dez kits com a mesma identidade e a arma natural', classe => {
    const primeiro = dado(kitDeClasse(classe, 10));
    for (let nivel = 10; nivel <= 100; nivel += 10) {
      const { b, resgatar } = preparar(classe, nivel);
      resgatar(nivel);
      const kit = dado(kitDeClasse(classe, nivel));
      const slots = new Set<string>();
      for (const [i, id] of kit.itens.entries()) {
        const item = dado(CONTEUDO.itens.get(id));
        const modelo = dado(CONTEUDO.itens.get(dado(primeiro.itens[i])));
        expect(item.nivelMinimo).toBe(nivel);
        expect(item.base).toBe(modelo.base);
        expect(item.peca).toEqual(modelo.peca);
        const slot = dado(item.slotPadrao);
        if (slot === 'maos') {
          const magia = CONTEUDO.classes.get(classe)?.classe === 'conjurador';
          expect(item.bonusAtributos).toHaveProperty(magia ? 'inteligencia' : 'vontade');
        }
        if (slot !== 'arma_principal') expect(item.peca?.proposito).toBe(propositoDaClasse(CONTEUDO.pecas, classe));
        slots.add(slot);
        const entrada = dado(b.bolsa.mochila.find(x => x.itemId === id));
        equipar(b.e, ctx, entrada.invId, slot, 0, []);
        expect(b.bolsa.equipamento[slot]?.itemId).toBe(id);
      }
      expect(slots).toEqual(new Set(['arma_principal', ...PECAS_DE_ARMADURA]));
      expect(temFamiliaridade(ctx, b.e)).toBe(true);
    }
  });

  it('permite escolher marcos antigos, mantém vagas e bloqueia duplicatas mesmo após recarregar', () => {
    const { b, resgatar, avisos } = preparar('mago', 31);
    const vagas = ctx.balance.mundo.missoes.ativasMax;
    b.ficha.missoes.ativas = reino.missoes.slice(0, vagas).map(m => ({ id: m.id, progresso: 0, dia: 1 }));
    const antes = b.bolsa.mochila.length;
    resgatar(30);
    expect(avisoDoQuadro(b)).toMatchObject({ marcos: { classe: 'mago', recebidos: [30], nivel: 31 } });
    b.ficha = dado(lerFichaDoMundo(JSON.parse(JSON.stringify(fichaAtualizada(b.ficha, b.e))), reino));
    b.e = dado(conferirPersonagem(b.ficha.personagem, ctx, 'p', 'teste-kit')).entidade;
    b.bolsa = dado(b.e.bolsa);
    expect(b.bolsa.mochila).toHaveLength(antes + 7);
    b.agora += 86_400_000;
    resgatar(30);
    resgatar(10);
    expect(b.ficha.missoes.kitsRecebidos).toEqual([30, 10]);
    expect(b.bolsa.mochila).toHaveLength(antes + 14);
    expect(avisos.filter(a => a.tipo === 'recompensa')).toHaveLength(2);
    expect(b.ficha.missoes.ativas).toHaveLength(vagas);
  });

  it('não entrega frações nem consome o marco quando faltam espaços', () => {
    const { b, resgatar, avisos } = preparar('guerreiro', 10);
    b.bolsa.mochila = Array.from({ length: ctx.balance.inventario.capacidade - 6 }, (_, i) => ({
      invId: `ocupa${i}`, itemId: 'espada_curta', qtd: 1, ref: null,
    }));
    const antes = structuredClone(b.bolsa);
    resgatar(10);
    expect(avisos).toContainEqual({ tipo: 'recusa', motivo: 'mochila_cheia' });
    expect(b.bolsa).toEqual(antes);
    expect(b.ficha.missoes.kitsRecebidos).toBeUndefined();
    b.bolsa.mochila.pop();
    resgatar(10);
    expect(b.bolsa.mochila).toHaveLength(ctx.balance.inventario.capacidade);
    expect(b.ficha.missoes.kitsRecebidos).toEqual([10]);
  });

  it('valida o pedido na sala e não deixa abandonar nem antecipar o marco', () => {
    const { b, resgatar, avisos } = preparar('arqueiro', 9);
    const pedido = { a: 'missao', op: 'resgatarKit', nivel: 10 };
    expect(lerAcaoDoMundo({ ...pedido, classe: 'mago' })).toEqual(pedido);
    expect(lerAcaoDoMundo({ ...pedido, nivel: 1.5 })).toBeNull();
    resgatar(9);
    resgatar(10);
    expect(avisos).toContainEqual({ tipo: 'recusa', motivo: 'missao_incompleta' });
    expect(avisos.some(a => a.tipo === 'recompensa')).toBe(false);
    b.fonte = reino.inicio;
    atenderMissao(b, { a: 'missao', op: 'abandonar', id: 'kit_10' });
    expect(avisos.at(-1)).toMatchObject({ tipo: 'quadro', marcos: { recebidos: [] } });
    expect(CONTEUDO.itens.has('kit_arqueiro_espada_10')).toBe(false);
  });
});
