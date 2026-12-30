// 14/12/2026: o totem inscreve vários selos de uma vez com o material da mochila e depois do baú; a saúde real do
// acampamento separada do escudo atual; o resumo dos acampamentos para a tela de escolha; o aviso da câmera afastada.
import { describe, expect, it } from 'vitest';
import { modoPorId } from '../../src/core/conteudo';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import type { AcampamentoDaFicha } from '../../src/mundo/acampamento-sala';
import { lerAcaoDoMundo } from '../../src/mundo/acoes';
import { diaDoCiclo, duracaoDoCiclo } from '../../src/mundo/ciclo';
import { fichaNova } from '../../src/mundo/ficha-mundo';
import { lerLugar, montarLugar } from '../../src/mundo/lugares';
import { resumoDosAcampamentos } from '../../src/mundo/resumo-acampamentos';
import { MODO_MUNDO } from '../../src/mundo/sala-mundo';
import { estoqueDoMaterial, manterDefesa, opcoesDoAcampamento, saudeDoAcampamento } from '../../src/mundo/selos';
import { hostisNaVista } from '../../src/ui/aviso-zoom';
import { CONTEUDO } from '../apoio/fases';

function montar() {
  const reino = CONTEUDO.reinos.get('reino_central');
  const lugar = reino && lerLugar(reino, 'regiao:campos_do_oeste');
  const classe = CONTEUDO.classes.get('mago');
  if (!reino || !lugar || !classe) throw new Error('cena');
  const m = montarLugar(CONTEUDO, reino, lugar, modoPorId(CONTEUDO, MODO_MUNDO));
  const ctx = m.ctx;
  const eu = criarJogador(classe, 'p1', 40, 40, ctx.balance);
  const bolsa = eu.bolsa;
  const ficha = fichaNova(ctx, reino, 'mago', 'Teste', 'pers1');
  if (!bolsa || !ficha) throw new Error('personagem');
  bolsa.conhecidas = [{ id: 'bola_de_fogo', rank: 1, caminhos: [] }];
  const a: AcampamentoDaFicha = { regiao: 'campos_do_oeste', x: 40, y: 40, ateMs: 10_000_000, acesoAteMs: 0, caixa: { itens: [], ouro: 0 } };
  const b = { reino, ctx, ficha, e: eu, bolsa, agora: 100, vila: null, fonte: null, perto: () => true, avisar: () => {}, dar: () => {}, darXp: () => {} };
  return { ctx, estado: m.estado, eu, bolsa, ficha, a, b };
}

describe('selos em lote', () => {
  it('aceita cada elemento da fusão conhecida e preserva o material de um elemento desconhecido', () => {
    const { bolsa, a, b } = montar();
    bolsa.conhecidas = [{ id: 'f__projetil_fogo__feixe_gelo__explosao_raio', rank: 1, caminhos: [] }];
    bolsa.mochila = ['pano_cultista', 'cristal_de_gelo', 'escama_trovejante', 'madeira_antiga'].map(itemId => ({ itemId, invId: itemId, qtd: 1, ref: null }));
    const opcoes = opcoesDoAcampamento(b, a, true);
    for (const tipo of ['brasa', 'geada', 'trovao']) {
      expect(opcoes.find(o => o.chave === tipo)?.indisponivel).toBe(false);
      expect(manterDefesa(b, a, tipo)).toBe(true);
    }
    for (const tipo of ['estaca', 'raizes']) {
      expect(opcoes.some(o => o.chave === tipo)).toBe(false);
      expect(manterDefesa(b, a, tipo)).toBe(false);
    }
    expect(a.selos?.map(s => s.tipo)).toEqual(['brasa', 'geada', 'trovao']);
    expect(bolsa.mochila).toMatchObject([{ itemId: 'madeira_antiga', qtd: 1 }]);
  });

  it('reconhece a magia da ultimate do gestor só enquanto o par aprendido está ativo', () => {
    const { bolsa, a, b } = montar();
    // As habilidades são de terra e psíquico. O Bastião da Tormenta usa a runa de fogo do mago.
    bolsa.conhecidas = ['forja_de_auras', 'olho_do_ciclone'].map(id => ({ id, rank: 1, caminhos: [] }));
    bolsa.barra = ['forja_de_auras', 'olho_do_ciclone', null, null, null, null];
    bolsa.mochila = [{ itemId: 'pano_cultista', invId: 'pano', qtd: 3, ref: null }];
    const opcoes = () => opcoesDoAcampamento(b, a, false, true).map(o => o.chave);
    expect(opcoes()).toContain('brasa');
    expect(opcoes()).not.toContain('incendio');
    expect(manterDefesa(b, a, 'brasa', 1, false)).toBe(true);
    expect(manterDefesa(b, a, 'incendio', 1, false)).toBe(false);
    bolsa.barra[1] = null;
    expect(opcoes()).not.toContain('brasa');
    expect(manterDefesa(b, a, 'incendio', 1, false)).toBe(false);
    expect(bolsa.mochila[0]?.qtd).toBe(2);
  });

  it('sem habilidade aprendida só oferece reforços e mantém os selos já inscritos', () => {
    const { bolsa, a, b } = montar();
    bolsa.conhecidas = [];
    a.selos = [{ tipo: 'brasa', vida: 60, inicio: 100, ate: 1000 }];
    expect(opcoesDoAcampamento(b, a, true).map(o => o.chave)).toEqual(['madeira_antiga', 'minerio_ferro', 'cristal_arcano']);
    expect(a.selos[0]?.tipo).toBe('brasa');
  });

  it('conta o estoque da mochila e dos baús e gasta primeiro a mochila', () => {
    const { bolsa, a, b } = montar();
    bolsa.mochila = [{ itemId: 'pano_cultista', invId: 'm1', qtd: 2, ref: null }];
    a.caixa.itens = [{ itemId: 'pano_cultista', invId: 'c1', qtd: 3, ref: null }];
    a.compartilhado = { grupo: 'g', usuarios: ['pers1'], bau: { itens: [{ itemId: 'pano_cultista', invId: 'p1', qtd: 1, ref: null }], ouro: 0 } };
    expect(estoqueDoMaterial(bolsa, a, 'pano_cultista', true)).toEqual({ mochila: 2, bau: 3, total: 5 });
    const op = opcoesDoAcampamento(b, a, true).find((o) => o.chave === 'brasa');
    expect(op).toMatchObject({ indisponivel: false, estoque: { mochila: 2, bau: 3 } });

    expect(manterDefesa(b, a, 'brasa', 7)).toBe(false);
    expect(estoqueDoMaterial(bolsa, a, 'pano_cultista', true).total).toBe(5);
    expect(manterDefesa(b, a, 'brasa', 4)).toBe(true);
    expect(bolsa.mochila).toHaveLength(0);
    expect(a.caixa.itens[0]?.qtd).toBe(1);
    expect(a.compartilhado.bau?.itens[0]?.qtd).toBe(1);
    const dia = duracaoDoCiclo(b.ctx.balance.mundo.ciclo);
    expect(a.selos).toHaveLength(4);
    expect(a.selos?.[3]).toMatchObject({ tipo: 'brasa', inicio: b.agora + 3 * dia, ate: b.agora + 4 * dia, vida: 60 });
    expect(manterDefesa(b, a, 'brasa', 2)).toBe(false);
    expect(manterDefesa(b, a, 'brasa', 1)).toBe(true);
    expect(a.caixa.itens).toHaveLength(0);
    expect(a.compartilhado.bau?.itens).toHaveLength(1);
  });

  it('o membro que gere não gasta do baú pessoal do dono nem do antigo baú da party', () => {
    const { bolsa, a, b } = montar();
    a.caixa.itens = [{ itemId: 'pano_cultista', invId: 'c1', qtd: 3, ref: null }];
    a.compartilhado = { grupo: 'g', usuarios: ['pers1'], bau: { itens: [{ itemId: 'pano_cultista', invId: 'p1', qtd: 1, ref: null }], ouro: 0 } };
    expect(estoqueDoMaterial(bolsa, a, 'pano_cultista', false)).toEqual({ mochila: 0, bau: 0, total: 0 });
    expect(manterDefesa(b, a, 'brasa', 2, false)).toBe(false);
    expect(manterDefesa(b, a, 'brasa', 1, false)).toBe(false);
    expect(a.caixa.itens[0]?.qtd).toBe(3);
    expect(a.compartilhado.bau?.itens).toHaveLength(1);
  });

  it('recusa quantidade fora do teto e reforça várias vezes de uma vez', () => {
    const { ctx, bolsa, a, b } = montar();
    bolsa.mochila = [{ itemId: 'madeira_antiga', invId: 'm1', qtd: 1, ref: null }];
    a.caixa.itens = [{ itemId: 'madeira_antiga', invId: 'c1', qtd: 2, ref: null }];
    expect(manterDefesa(b, a, 'madeira_antiga', 0)).toBe(false);
    expect(manterDefesa(b, a, 'madeira_antiga', ctx.balance.mundo.acampamento.inscricaoMax + 1)).toBe(false);
    expect(manterDefesa(b, a, 'madeira_antiga', 3)).toBe(true);
    expect(a.grau).toBe(12);
  });

  it('lê a quantidade da ação manter', () => {
    expect(lerAcaoDoMundo({ a: 'manter', recurso: 'brasa' })).toEqual({ a: 'manter', recurso: 'brasa' });
    expect(lerAcaoDoMundo({ a: 'manter', recurso: 'brasa', qtd: 5 })).toEqual({ a: 'manter', recurso: 'brasa', qtd: 5 });
    expect(lerAcaoDoMundo({ a: 'manter', recurso: 'brasa', qtd: 0 })).toBeNull();
    expect(lerAcaoDoMundo({ a: 'manter', recurso: 'brasa', qtd: 1.5 })).toBeNull();
  });
});

describe('saúde do acampamento', () => {
  it('soma o círculo e todos os selos; o escudo é a camada que apanha agora', () => {
    const { ctx, a } = montar();
    const ciclo = ctx.balance.mundo.ciclo;
    a.dia = diaDoCiclo(100, ciclo);
    a.grau = 4;
    a.circulo = 10;
    a.selos = [{ tipo: 'fortaleza', vida: 50, inicio: 0, ate: 1000 }, { tipo: 'brasa', vida: 64, inicio: 1000, ate: 2000 }];
    const s = saudeDoAcampamento(a, 100, ciclo);
    expect(s).toEqual({ atual: 124, max: 16 + 64 * 2, escudo: { camada: 'circulo', vida: 10, max: 16 } });
    a.circulo = 0;
    expect(saudeDoAcampamento(a, 100, ciclo).escudo).toEqual({ camada: 'selo', tipo: 'fortaleza', vida: 50, max: 64 });
    a.selos = [];
    expect(saudeDoAcampamento(a, 100, ciclo)).toMatchObject({ atual: 0, escudo: { camada: 'nenhuma' } });
  });

  it('o resumo da tela de escolha não muda a ficha', () => {
    const { ctx, ficha, a } = montar();
    a.selos = [{ tipo: 'fortaleza', vida: 50, inicio: 0, ate: 50 }, { tipo: 'brasa', vida: 60, inicio: 50, ate: 5000 }];
    a.caixa.itens = [{ itemId: 'lenha', invId: 'c1', qtd: 3, ref: null }];
    ficha.acampamento = a;
    const resumo = resumoDosAcampamentos(ficha, 100, ctx.balance);
    expect(resumo).toHaveLength(1);
    expect(resumo[0]).toMatchObject({ regiao: 'campos_do_oeste', estado: 'ativo', fogoAceso: false, selos: 1, protegidoMs: 4900, itensNoBau: 1 });
    expect(a.selos).toHaveLength(2);
  });
});

describe('aviso da câmera afastada', () => {
  it('conta só os hostis vivos dentro da vista', () => {
    const { ctx, estado, eu } = montar();
    const preset = CONTEUDO.presets.get('goblin');
    if (!preset) throw new Error('goblin');
    const perto = criarInimigo(preset, 'g1', 42, 41, ctx.balance);
    const longe = criarInimigo(preset, 'g2', 200, 200, ctx.balance);
    const morto = criarInimigo(preset, 'g3', 41, 41, ctx.balance);
    morto.hp = 0;
    estado.entidades = [eu, perto, longe, morto];
    expect(hostisNaVista(estado, eu.id, ctx.modo, [30, 30, 50, 50])).toBe(1);
  });
});
