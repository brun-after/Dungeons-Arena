import { describe, expect, it, vi } from 'vitest';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao, EventosDaSimulacao } from '../../src/core/eventos-simulacao';
import { Barramento } from '../../src/core/events';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { emissorDaHabilidade } from '../../src/combat/acao';
import { companheiroDe, processarCompanheiros } from '../../src/combat/companheiro';
import { aplicarImpacto } from '../../src/combat/golpe';
import { ligarResultadosDoBestiario } from '../../src/render/vfx/resultados-bestiario';
import type { DiretorVfx } from '../../src/render/vfx/diretor';
import { posicionar } from '../../src/entities/entidade';
import { aplicarEfeito, processarEfeitos, processarGatilhosDeEfeito } from '../../src/combat/efeitos';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { lancarSolo, processarSolos } from '../../src/combat/solos';
import { lancarProjetil } from '../../src/combat/projeteis';
import { naParede } from '../../src/combat/projeteis-variacoes';
import { teiaNaLuz } from '../../src/combat/visibilidade-teia';
import { impactoEmArea } from '../../src/combat/impacto-area';
import { aposGolpeDaCriatura } from '../../src/entities/criaturas/golpes';
import { sinalDoEstado } from '../../src/render/estados-bestiario';
import { crescimentoDoFungo } from '../../src/render/bestiario-chao';
import { BESTIARIO } from '../../src/render/vfx/familias/bestiario';
import type { CenaVfx } from '../../src/render/vfx/cena';
import type { Animacao, Pincel } from '../../src/render/vfx/pincel';
import { CONTEUDO, contexto, faseDeTexto } from '../apoio/fases';

function obter<T>(v: T | null | undefined): T {
  if (v == null) throw Error('Valor de teste ausente');
  return v;
}
const habilidade = (id: string) => obter(CONTEUDO.habilidades.get(id));
function cenario() {
  const ctx = contexto(faseDeTexto(['#########', '#.......#', '#.......#', '#.......#', '#.......#', '#########']));
  const estado = criarEstado({ semente: 4, faseId: 'teste' });
  const ator = criarInimigo(obter(CONTEUDO.presets.get('vidraceiro')), 'dono', 2, 2, ctx.balance);
  const alvo = criarInimigo(obter(CONTEUDO.presets.get('goblin')), 'alvo', 4, 2, ctx.balance);
  alvo.equipe = 'outro';
  estado.entidades.push(ator, alvo);
  const eventos: EventoSimulacao[] = [];
  const fonte = { id: ator.id, equipe: ator.equipe, carisma: 10, bonusAtributo: 0, multRolagem: 1, potencia: 1, multDano: 1, multCura: 1 };
  return { ctx, estado, ator, alvo, eventos, fonte };
}

describe('animação e resultado no bestiário', () => {
  it.each(['raio_vampirico', 'cura_trevas'])('%s devolve sangue da presa ao portador apenas quando ele recupera vida', id => {
    for (const falta of [0, 1]) {
      const { estado, ctx, ator, alvo, eventos, fonte } = cenario();
      ator.hp = ator.hpMax - falta;
      aplicarImpacto(estado, ctx, alvo, { hab: habilidade(id), fonte, acaoId: 1, indice: 0 }, eventos);
      const retorno = eventos.find(e => e.t === 'efeitoResultado' && e.tipo === 'cura');
      expect(retorno).toMatchObject({ habilidadeId: id, alvoId: ator.id, presaDoDreno: alvo.id, cura: falta });
      const tocar = vi.fn();
      const bus = new Barramento<EventosDaSimulacao>();
      ligarResultadosDoBestiario(bus, { cena: () => ({ tocar }) } as unknown as DiretorVfx, () => estado, ref => estado.entidades.find(e => e.id === ref) ?? null, habilidade);
      if (retorno?.t === 'efeitoResultado') bus.emitir('efeitoResultado', retorno);
      expect(tocar).toHaveBeenCalledTimes(falta ? 4 : 0);
    }
  });

  it('ancora a postura no Aventureiro e o disparo no companheiro', () => {
    const { estado, ctx, eventos } = cenario();
    const dono = criarJogador(obter(CONTEUDO.classes.get('aventureiro')), 'dono-do-falcao', 3, 2, ctx.balance);
    estado.entidades.push(dono);
    processarCompanheiros(estado, ctx, eventos);
    const fera = obter(companheiroDe(estado, dono));
    for (const id of ['postura_fogo', 'postura_trevas', 'postura_raio', 'postura_sagrado', 'retorno_ao_punho']) {
      expect(emissorDaHabilidade(estado, dono, habilidade(id)), id).toBe(dono);
    }
    expect(emissorDaHabilidade(estado, dono, habilidade('projetil_fogo'))).toBe(fera);
    expect(emissorDaHabilidade(estado, dono, habilidade('tempestade_de_penas'))).toBe(fera);
    fera.hp = 0;
    expect(emissorDaHabilidade(estado, dono, habilidade('projetil_fogo'))).toBe(dono);
  });

  // Marco 59 (06/12/2026, D-214): a borda que prendia saiu com as famílias; a segunda etapa do Cerco prende igual.
  it('a etapa do Cerco prende no centro e na borda do quadrado', () => {
    const { estado, ctx, ator, alvo, eventos, fonte } = cenario();
    const h = habilidade('ult_cerco_2');
    const boneco = obter(CONTEUDO.presets.get('boneco'));
    const borda = criarInimigo(boneco, 'borda', 5, 2, ctx.balance);
    const fora = criarInimigo(boneco, 'fora', 6, 2, ctx.balance);
    borda.equipe = fora.equipe = alvo.equipe;
    estado.entidades.push(borda, fora);
    impactoEmArea(estado, ctx, ator, h, { hab: h, fonte, acaoId: 9 }, ator, alvo, eventos);
    const presos = eventos.filter(e => e.t === 'efeitoAplicado' && e.habilidadeId === h.id && e.tipo === 'enraizado');
    expect(presos.map(e => 'alvoId' in e ? e.alvoId : '')).toEqual(expect.arrayContaining([alvo.id, borda.id]));
    expect(presos).not.toContainEqual(expect.objectContaining({ alvoId: fora.id }));
  });
  it.each([['cogumelo_bomba', 2000], ['cogumelo_bomba_rapido', 800]] as const)('o chapéu de %s infla até o pulso e estoura na célula vazia', (id, atraso) => {
    const { estado, ator, alvo, ctx, eventos, fonte } = cenario();
    lancarSolo(estado, ator, habilidade(id), 8, fonte, alvo, alvo, eventos);
    const solo = obter(estado.solos?.[0]);
    expect(crescimentoDoFungo(solo.proximoTick, estado.tick, atraso)).toBe(0);
    posicionar(alvo, 7, 4);
    estado.tick = solo.proximoTick - 1;
    processarSolos(estado, ctx, eventos);
    expect(eventos.some(e => e.t === 'soloPulsou')).toBe(false);
    expect(crescimentoDoFungo(solo.proximoTick, estado.tick, atraso)).toBeGreaterThan(0.9);
    estado.tick++;
    processarSolos(estado, ctx, eventos);
    expect(eventos).toContainEqual(expect.objectContaining({ t: 'soloPulsou', habilidadeId: id, x: 4, y: 2, raio: 1, atingidos: 0 }));
    expect(estado.solos).toHaveLength(0);
  });

  it('só o quique permitido do vidro acende a aresta na posição da reflexão', () => {
    const { estado, ctx, ator, fonte, eventos } = cenario();
    const h = habilidade('caco_de_vidro');
    const [p] = lancarProjetil(estado, ator, h, 12, fonte, { x: 4, y: 2 }, eventos);
    expect(eventos.some(ev => ev.t === 'vidroRefletiu')).toBe(false);
    if (!p || !h.variacao) throw Error('projétil sem variação');
    for (const paredesRestantes of [1, 0]) {
      p.x = p.dirX > 0 ? 7.6 : 0.4;
      expect(naParede(estado, ctx, p, h.variacao, 0.2, eventos)).toBe(true);
      expect(p.var?.paredes).toBe(paredesRestantes);
      expect(eventos.at(-1)).toMatchObject({ t: 'vidroRefletiu', x: p.x, y: p.y, dirX: p.dirX, dirY: p.dirY });
    }
    expect(naParede(estado, ctx, p, h.variacao, 0.2, eventos)).toBe(false);
    expect(eventos.filter(ev => ev.t === 'vidroRefletiu')).toHaveLength(2);
  });

  it('a cinza sai da borda real da inspiração e chega ao conjurador', () => {
    const { estado, ctx, ator, eventos, fonte } = cenario();
    const h = habilidade('inspirar_fornalha');
    impactoEmArea(estado, ctx, ator, h, { hab: h, fonte, acaoId: 9 }, ator, ator, eventos);
    const ev = eventos.find(e => e.t === 'faseLancada');
    if (!ev) throw Error('área sem lançamento');
    const animacoes: Animacao[] = [];
    const c = { reduzido: true, tocar: (a: Animacao) => animacoes.push(a), tela: (p: { x: number; y: number }) => p } as unknown as CenaVfx;
    BESTIARIO.inspiracao_de_cinzas.naArea(c, { chave: h.chave, atorId: ator.id, origem: ev.origem, centro: ev.origem, mira: ev.mira, celulas: ev.celulas, cor: 0xffffff, raio: h.raioArea, escala: 1, tipoArea: h.tipoArea });
    expect(animacoes.length).toBeGreaterThan(0);
    for (const animacao of animacoes) {
      const desenhar = vi.fn<Pincel['desenhar']>();
      animacao.desenhar(0, 0, { desenhar } as unknown as Pincel);
      animacao.desenhar(1, animacao.ms, { desenhar } as unknown as Pincel);
      expect(ev.celulas).toContainEqual({ x: desenhar.mock.calls[0]?.[1], y: desenhar.mock.calls[0]?.[2] });
      expect(desenhar.mock.calls[1]?.slice(1,3)).toEqual([ev.origem.x,ev.origem.y-6]);
    }
  });

  it('o golpe demoníaco espera a aplicação do atordoamento e conserva a origem', () => {
    const { estado, ctx, ator, alvo, eventos } = cenario();
    const id = 'golpe_demoniaco';
    aplicarEfeito(estado, ctx, alvo, obter(habilidade(id).efeitos[0]), { id: ator.id, x: ator.x, y: ator.y, habilidadeId: id }, alvo, eventos);
    expect(alvo.efeitos.map(sinalDoEstado)).not.toContain('estrelas');
    estado.tick = obter(estado.atrasados[0]).disparaTick;
    processarEfeitos(estado, ctx, eventos);
    expect(alvo.efeitos.map(sinalDoEstado)).toContain('estrelas');
    expect(eventos).toContainEqual(expect.objectContaining({ t: 'efeitoAplicado', habilidadeId: id, tipo: 'atordoar', tick: estado.tick }));
  });

  it('a teia recém-armada só ganha luz com uma fonte próxima e desaparece ao disparar', () => {
    const { estado, ctx, ator, alvo, eventos } = cenario();
    const id = 'armar_teia';
    aplicarEfeito(estado, ctx, ator, obter(habilidade(id).efeitos[0]), { id: ator.id, x: ator.x, y: ator.y, habilidadeId: id }, { x: 5, y: 2 }, eventos);
    const teia = obter(estado.armadilhas[0]);
    expect(teia).toMatchObject({ x: 5, y: 2, habilidadeId: id });
    const escuro = { ...ctx, fase: { ...ctx.fase, exterior: false } };
    expect(teiaNaLuz(estado, escuro, teia)).toBe(false);
    aplicarEfeito(estado, ctx, alvo, construirEfeito('tocha', { duracaoMs: 2000 }), alvo, null, eventos);
    expect(teiaNaLuz(estado, escuro, teia)).toBe(true);
    alvo.efeitos = [];
    expect(teiaNaLuz(estado, escuro, teia)).toBe(false);
    expect(eventos).toContainEqual(expect.objectContaining({ t: 'armadilhaArmada', habilidadeId: id, x: 5, y: 2 }));
    posicionar(alvo, 5, 2);
    processarGatilhosDeEfeito(estado, ctx, eventos);
    expect(eventos).toContainEqual(expect.objectContaining({ t: 'armadilhaDisparou', habilidadeId: id, alvoId: alvo.id }));
    expect(estado.armadilhas).toHaveLength(0);
  });

  it('as facetas da estátua nascem na célula ocupada pela nova entidade', () => {
    const { estado, ctx, ator, eventos } = cenario();
    const id = 'erguer_estatua';
    aplicarEfeito(estado, ctx, ator, obter(habilidade(id).efeitos[0]), { id: ator.id, x: ator.x, y: ator.y, habilidadeId: id }, ator, eventos);
    const ev = eventos.find(e => e.t === 'invocou');
    if (!ev) throw Error('estátua ausente');
    const estatua = obter(estado.entidades.find(e => e.id === ev.id));
    expect(ev).toMatchObject({ x: estatua.x, y: estatua.y, habilidadeId: id });
    expect([estatua.x, estatua.y]).not.toEqual([ator.x, ator.y]);
  });

  it('o Bebedor devolve somente a vida efetivamente recuperada da própria presa', () => {
    const { estado, ctx, ator, alvo, eventos } = cenario();
    const preset = obter([...CONTEUDO.presets.values()].find(p => p.tracos.some(t => t.tipo === 'bebe')));
    const bebe = criarInimigo(preset, 'bebe', 3, 2, ctx.balance);
    estado.entidades.push(bebe);
    const marca = construirEfeito('marcado', { duracaoMs: 2000, pct: 10 });
    const golpe = habilidade('golpe');
    bebe.hp--;
    aplicarEfeito(estado, ctx, alvo, marca, ator, alvo, eventos);
    aposGolpeDaCriatura(estado, ctx, alvo, bebe, golpe, 100, eventos);
    expect(eventos.some(e => e.t === 'efeitoResultado' && e.presaDaSeiva)).toBe(false);
    alvo.efeitos = [];
    aplicarEfeito(estado, ctx, alvo, marca, bebe, alvo, eventos);
    aposGolpeDaCriatura(estado, ctx, alvo, bebe, golpe, 0, eventos);
    aposGolpeDaCriatura(estado, ctx, alvo, bebe, golpe, 100, eventos);
    aposGolpeDaCriatura(estado, ctx, alvo, bebe, golpe, 100, eventos);
    const retornos = eventos.filter(e => e.t === 'efeitoResultado' && e.presaDaSeiva);
    expect(retornos).toHaveLength(1);
    expect(retornos[0]).toMatchObject({ alvoId: bebe.id, presaDaSeiva: alvo.id, cura: 1 });
  });
});
