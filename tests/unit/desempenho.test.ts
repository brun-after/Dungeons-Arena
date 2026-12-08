// Relatório de desempenho (`?perf=1`). 07/12/2026, D-219: o medidor por fase, a validação e o resumo.
import { describe, expect, it } from 'vitest';
import { Histograma, MedidorDeDesempenho } from '../../src/pesquisa/medidor-desempenho';
import { lerRelatorioDesempenho, MAX_BYTES_DESEMPENHO, MAX_TRAVADAS, type Aparelho } from '../../src/pesquisa/relatorio-desempenho';
import { culpadasDasTravadas, faseMaisPesada, lerArquivos, resumoDaSessao } from '../../tools/relatorios/desempenho';

const aparelho: Aparelho = {
  gpu: 'Placa de teste',
  nucleos: 8,
  memoriaGb: 8,
  dpr: 1,
  tela: { largura: 1920, altura: 1080 },
  palco: { largura: 1920, altura: 1000, resolucao: 1 },
  navegador: 'Chrome 140 · Windows',
  toque: false,
  renderizador: 'webgl',
};

/** Um quadro: o laço começa, simula, e a cena mede as fases e fecha. */
function quadro(m: MedidorDeDesempenho, agoraMs: number, f: { sim?: number; ui?: number; ef?: number; cen?: number; gpu?: number; ticks?: number }): void {
  m.inicioDoQuadro(agoraMs);
  m.simulou(f.sim ?? 1, f.ticks ?? 1);
  m.fase('interface', f.ui ?? 1);
  m.fase('efeitos', f.ef ?? 1);
  m.fase('cenario', f.cen ?? 1);
  m.fase('gpu', f.gpu ?? 1);
  m.contextoDoQuadro(() => ({ entidades: 42, jogadores: 3, lugar: 'Vila @0,0' }));
}

const relatorio = (m: MedidorDeDesempenho, agoraMs: number) => m.relatorio({ conteudo: 'abc', modo: 'mundo', aparelho, agoraMs });

describe('histograma', () => {
  it('dá percentis pelo limite da faixa, sem passar do máximo visto', () => {
    const h = new Histograma();
    for (let i = 0; i < 99; i++) h.somar(16);
    h.somar(120);
    expect(h.percentil(0.5)).toBe(16.7);
    expect(h.percentil(0.99)).toBe(16.7);
    expect(h.percentil(1)).toBe(120);
    expect(h.max).toBe(120);
    expect(h.media).toBeCloseTo((99 * 16 + 120) / 100);
  });
});

describe('medidor de desempenho', () => {
  it('fecha a conta de cada quadro no começo do próximo e põe o resto em "fora"', () => {
    const m = new MedidorDeDesempenho();
    let t = 0;
    for (let i = 0; i < 60; i++, t += 16) quadro(m, t, {});
    quadro(m, t, {});
    const r = relatorio(m, t);
    expect(r.quadros).toBe(60);
    expect(r.quadro.mediaMs).toBeCloseTo(16);
    expect(r.fases.simulacao.mediaMs).toBeCloseTo(1);
    expect(r.fases.fora.mediaMs).toBeCloseTo(11);
    expect(r.rede).toBeNull();
    expect(r.fps.media).toBeCloseTo(62.5, 0);
    expect(r.travadas.acima50).toBe(0);
  });

  it('registra a travada com a fase culpada, o contexto, a coleta e as anotações', () => {
    const m = new MedidorDeDesempenho();
    m.qualidade(0, 'alto');
    quadro(m, 0, {});
    m.heapMb(100);
    quadro(m, 16, { gpu: 70, ticks: 3 });
    m.anotar(20, 'troca de região');
    m.heapMb(90);
    quadro(m, 16 + 120, {});
    const r = relatorio(m, 200);
    expect(r.travadas.acima50).toBe(1);
    expect(r.travadas.acima100).toBe(1);
    const t = r.travadas.lista[0];
    expect(t?.quadroMs).toBe(120);
    expect(t?.fases.gpu).toBe(70);
    expect(t?.ticks).toBe(3);
    expect(t?.entidades).toBe(42);
    expect(t?.jogadores).toBe(3);
    expect(t?.coletaMb).toBe(10);
    expect(t?.anotacoes).toEqual(['troca de região']);
    expect(r.memoria?.coletas).toBe(1);
    expect(culpadasDasTravadas(r.travadas.lista).gpu).toBe(1);
  });

  it('liga os scripts dos quadros longos do navegador à travada da mesma hora', () => {
    const m = new MedidorDeDesempenho();
    quadro(m, 0, {});
    quadro(m, 16, {});
    quadro(m, 216, {});
    m.quadroLongo(20, 180, [{ origem: 'carimbar @ src/mundo/atlas-carimbo.ts:10', ms: 150 }]);
    const r = relatorio(m, 300);
    expect(r.travadas.lista[0]?.scripts[0]).toContain('carimbar');
    expect(r.scriptsLongos[0]).toMatchObject({ origem: 'carimbar @ src/mundo/atlas-carimbo.ts:10', vezes: 1, totalMs: 150 });
  });

  it('ignora a pausa da aba escondida e guarda só as piores travadas', () => {
    const m = new MedidorDeDesempenho();
    let t = 0;
    quadro(m, t, {});
    t += 10_000;
    quadro(m, t, {});
    for (let i = 0; i < MAX_TRAVADAS + 10; i++) {
      t += 60 + i;
      quadro(m, t, {});
    }
    const r = relatorio(m, t);
    expect(r.quadro.maxMs).toBeLessThan(200);
    expect(r.travadas.acima50).toBe(MAX_TRAVADAS + 10);
    expect(r.travadas.lista).toHaveLength(MAX_TRAVADAS);
    expect(Math.min(...r.travadas.lista.map((x) => x.quadroMs))).toBeGreaterThan(60 + 9);
  });

  it('conta as mensagens do servidor na fase rede, fora do resto que ficou fora do jogo (o Mundo, D-219)', () => {
    const m = new MedidorDeDesempenho();
    quadro(m, 0, {});
    m.rede(60, 200 * 1024);
    quadro(m, 80, {});
    m.rede(2, 1024);
    quadro(m, 96, {});
    const r = relatorio(m, 1000);
    expect(r.travadas.lista[0]?.fases.rede).toBe(60);
    expect(r.travadas.lista[0]?.fases.fora).toBe(80 - 60 - 5);
    expect(r.rede).toMatchObject({ mensagens: 2, maiorKb: 200 });
    expect(r.rede?.kbPorS).toBeCloseTo(201, 0);
    expect(culpadasDasTravadas(r.travadas.lista).rede).toBe(1);
  });

  it('anota as trocas de qualidade', () => {
    const m = new MedidorDeDesempenho();
    m.qualidade(0, 'alto');
    m.qualidade(5000, 'medio');
    const r = relatorio(m, 6000);
    expect(r.qualidade).toMatchObject({ inicial: 'alto', final: 'medio' });
    expect(r.qualidade.trocas).toHaveLength(1);
  });
});

describe('relatório de desempenho', () => {
  const cheio = () => {
    const m = new MedidorDeDesempenho();
    let t = 0;
    // A cada 20 quadros, um com o cenário pesado; o intervalo até o próximo é o que trava.
    for (let i = 0; i < 200; i++) {
      const pesado = i % 20 === 0;
      quadro(m, t, { cen: pesado ? 60 : 4 });
      t += pesado ? 90 : 16;
    }
    m.quadroLongo(0, 1e6, [{ origem: 'x', ms: 80 }]);
    m.rede(1, 4096);
    return relatorio(m, t);
  };

  it('passa pela validação ida e volta e cabe no teto do servidor', () => {
    const r = cheio();
    const texto = JSON.stringify(r);
    expect(texto.length).toBeLessThan(MAX_BYTES_DESEMPENHO);
    expect(lerRelatorioDesempenho(JSON.parse(texto))).toEqual(r);
  });

  it('recusa o malformado e descarta campos estranhos', () => {
    const r = cheio();
    expect(lerRelatorioDesempenho({ ...r, versao: 2 })).toBeNull();
    expect(lerRelatorioDesempenho({ ...r, fases: { ...r.fases, gpu: null } })).toBeNull();
    expect(lerRelatorioDesempenho({ ...r, aparelho: { ...r.aparelho, gpu: 'x'.repeat(500) } })).toBeNull();
    expect(lerRelatorioDesempenho({ ...r, ip: '1.2.3.4' })).not.toHaveProperty('ip');
  });

  it('o resumo lê o arquivo baixado e o .jsonl do servidor e aponta a fase', () => {
    const r = cheio();
    const { relatorios, invalidas } = lerArquivos([JSON.stringify(r, null, 1), `${JSON.stringify(r)}\nlixo\n`]);
    expect(relatorios).toHaveLength(2);
    expect(invalidas).toBe(1);
    expect(faseMaisPesada(r)).toBe('fora');
    expect(r.travadas.lista.every((x) => x.fases.cenario === 60)).toBe(true);
    const texto = resumoDaSessao(r, 0);
    expect(texto).toContain('Placa de teste');
    expect(texto).toContain('Rede: 1 mensagens');
    expect(texto).toContain('Nas travadas, a fase que mais durou:** cenario');
  });
});
