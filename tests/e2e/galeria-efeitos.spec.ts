// Marco 26 (29/10/2026, D-124): a galeria das assinaturas abre e toca uma skill de cada família sem erro; a Corrente
// voa até o boneco e só então o puxa, deslizando (não teletransporta).
import { expect, test } from '@playwright/test';

interface Galeria {
  tocar: (id: string) => void;
  ids: string[];
  pausar: (sim: boolean) => void;
  avancar: (ms: number) => void;
  boneco: () => { x: number; y: number };
  animacoes: () => number;
  estados: () => string[];
  modeloEspectralPronto: () => boolean;
  pixelsDoModeloEspectral: () => number;
}

test('a galeria toca uma skill de cada família sem erro', async ({ page }) => {
  // Marco 27 (29/10/2026): no WebGL por software do CI, cada segundo avançado custa ~1 s de quadro; 13 skills passam de 90 s.
  test.setTimeout(240_000);
  const erros: string[] = [];
  page.on('pageerror', (e) => erros.push(e.message));
  await page.goto('./?galeria=efeitos');
  await expect(page.locator('body')).toHaveAttribute('data-galeria', 'pronta');
  expect(await page.evaluate(() => (window as unknown as { __galeria: Galeria }).__galeria.ids.length)).toBeGreaterThan(400);
  const amostra = ['corrente', 'bola_de_fogo', 'raio_em_cadeia', 'nova_glacial', 'abalo_sismico', 'dardo_toxico', 'garras_do_ossuario', 'orbe_instavel', 'barreira', 'golpe_atordoante', 'chuva_de_flechas', 'forma_falcao', 'ult_lanca_do_firmamento'];
  for (const id of amostra) {
    const previa = await page.evaluate((skill) => {
      const g = (window as unknown as { __galeria: Galeria }).__galeria;
      g.pausar(true);
      g.tocar(skill);
      const antes = g.estados();
      // 07/12/2026: o máximo de efeitos vivos ao longo da janela, não um instante só: no CI lento (WebGL por
      // software) a qualidade cai e a salva da Chuva de flechas chega em outro momento.
      const contar = () => g.animacoes() + Number(document.body.dataset.particulas ?? 0);
      let vivas = 0;
      for (let t = 0; t < 800; t += 100) { g.avancar(100); vivas = Math.max(vivas, contar()); }
      const durante = g.estados();
      for (let t = 0; t < 3000; t += 100) { g.avancar(100); vivas = Math.max(vivas, contar()); }
      return { vivas, antes, durante, depois: g.estados() };
    }, id);
    expect(previa.vivas, id).toBeGreaterThan(0);
    if (id === 'golpe_atordoante') {
      expect(previa.antes).toEqual([]);
      expect(previa.durante).toEqual(['estrelas']);
      expect(previa.depois).toEqual([]);
    }
  }
  expect(erros).toEqual([]);
});

test('Forma espectral transforma a figura equipada até o fim do efeito', async ({ page }) => {
  await page.goto('./?galeria=efeitos&visao=iso');
  await expect(page.locator('body')).toHaveAttribute('data-galeria', 'pronta');
  await page.evaluate(() => {
    const g = (window as unknown as { __galeria: Galeria }).__galeria;
    g.pausar(true);
    g.tocar('postura_trevas');
  });
  await page.waitForFunction(() => {
    const g = (window as unknown as { __galeria: Galeria }).__galeria;
    g.avancar(1);
    return g.modeloEspectralPronto();
  });
  const tela = page.locator('.galeria-palco canvas');
  const pixelsDoCorpo = () => page.evaluate(() => (window as unknown as { __galeria: Galeria }).__galeria.pixelsDoModeloEspectral());
  const estado = async (ms: number) => page.evaluate(dt => {
    const g = (window as unknown as { __galeria: Galeria }).__galeria;
    g.avancar(dt);
    return g.estados();
  }, ms);
  expect(await estado(3000)).toEqual(['forma_espectral']);
  const pixelsAtivos = await pixelsDoCorpo();
  const ativa = await tela.screenshot();
  expect(await estado(3000)).toEqual([]);
  const solida = await tela.screenshot();
  const pixelsSolidos = await pixelsDoCorpo();
  expect(pixelsSolidos).toBeGreaterThan(50);
  expect(pixelsAtivos).toBeGreaterThan(pixelsSolidos * 0.5);
  expect(ativa.equals(solida)).toBe(false);
});

test('a Corrente voa até o boneco e depois o puxa deslizando', async ({ page }) => {
  await page.goto('./?galeria=efeitos');
  await expect(page.locator('body')).toHaveAttribute('data-galeria', 'pronta');
  const posicoes = await page.evaluate(() => {
    const g = (window as unknown as { __galeria: Galeria }).__galeria;
    g.pausar(true);
    g.tocar('corrente');
    const xs: number[] = [];
    for (let i = 0; i < 50; i++) {
      g.avancar(16);
      xs.push(g.boneco().x);
    }
    return xs;
  });
  // Parado enquanto a corrente voa; depois anda em vários quadros intermediários até o lado de quem puxou.
  expect(posicoes[25]).toBe(8);
  const meio = posicoes.filter((x) => x > 4.05 && x < 7.95);
  expect(meio.length).toBeGreaterThan(3);
  expect(posicoes.at(-1)).toBeCloseTo(4, 1);
});

test('a galeria mostra só os contatos reais quando o alvo sai da marca', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./?galeria=efeitos&visao=iso&percurso=sair');
  await expect(page.locator('body')).toHaveAttribute('data-galeria', 'pronta');
  for (const [id, placar] of [['fragmentos_fogo', '0 de 3'], ['fragmentos_gelo', '4 de 6'], ['feixe_fogo', '3 de 6']] as const) {
    const pos = await page.evaluate(skill => {
      const g = (window as unknown as { __galeria: Galeria }).__galeria;
      g.pausar(true);
      g.tocar(skill);
      g.avancar(3300);
      return g.boneco();
    }, id);
    expect(pos.y).toBe(8);
    await expect(page.locator('.galeria-atual')).toContainText(placar);
  }
});
