// 17/10/2026: leitura dos consumíveis e espaço dos controles em desktop e celular.
import { expect, test } from '@playwright/test';

test('consumíveis mostram recurso, potência e estoque nos dois dispositivos', async ({ page }) => {
  await page.goto('./?jogo=campanha&slot=1&diag=1&classe=aventureiro');
  await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/);
  const barra = page.locator('.barra-consumiveis');
  const vida = barra.locator('[data-item="pocao_vida"]');
  await expect(vida.locator('.nome')).toHaveText(/^Vida \+\d+$/);
  await expect(vida.locator('.nome')).toBeVisible();
  await expect(vida).toHaveAttribute('aria-label', /Usar Poção de vida/);
  const nomes = await barra.locator('.nome').allTextContents();
  expect(nomes.every((n) => !n.includes('Pergaminho') && !n.includes('Poção'))).toBe(true);
  for (const nome of await barra.locator('.nome').all()) {
    expect(await nome.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
  }
});

test('P abre as quatro receitas iniciais dentro de Criar', async ({ page }) => {
  await page.goto('./?jogo=campanha&slot=1&diag=1&classe=aventureiro');
  await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/);
  await page.keyboard.press('p');
  const modal = page.locator('dialog.mochila[open]');
  await expect(modal.locator('.abas-modal [aria-pressed=true]')).toHaveText('Criar');
  await expect(modal.locator('.abas-modal').getByText('Poções', { exact: true })).toHaveCount(0);
  await expect(modal.locator('.escolha-alquimia [aria-pressed=true]')).toHaveText('Poções');
  const cards = modal.locator('[data-pocao]');
  await expect(cards).toHaveCount(4);
  expect(await cards.evaluateAll((els) => els.map((e) => e.getAttribute('data-pocao')))).toEqual([
    'pocao_vida', 'pocao_mana', 'pocao_vida_maior', 'pocao_mana_maior',
  ]);
  // As quatro variantes compartilham o símbolo "pocao", mas a arte acompanha cada item.
  const frascos = cards.locator('h4 .miniatura-loot');
  await expect(frascos).toHaveCount(4);
  const posicoes = await frascos.evaluateAll(els => els.map(el => getComputedStyle(el).backgroundPosition));
  expect(new Set(posicoes).size).toBe(4);
  await expect(frascos.nth(1)).toHaveCSS('filter', 'none');
  const vida = page.locator('.barra-consumiveis [data-item="pocao_vida"] .miniatura-loot');
  expect(await vida.evaluate(el => getComputedStyle(el).backgroundPosition)).toBe(posicoes[0]);
  await expect(vida).toHaveCSS('background-image', /^url\(/);
  await page.keyboard.press('p');
  await expect(modal).toHaveCount(0);
});

test('interação e alvo mantêm folga da roda e dos movimentos de classe', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'controles de toque');
  test.setTimeout(150000);
  for (const largura of [915, 568, 393]) {
    await page.setViewportSize({ width: largura, height: largura === 393 ? 851 : 412 });
    await page.goto('./?jogo=campanha&slot=1&diag=1&classe=aventureiro');
    await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/);
    const interagir = await page.getByTestId('interagir').boundingBox();
    const alvo = await page.getByTestId('alvo').boundingBox();
    expect(interagir).not.toBeNull();
    expect(alvo).not.toBeNull();
    if (!interagir || !alvo) throw new Error('Controles sem caixa');
    if (largura !== 393) {
      const skill = await page.locator('.botao-habilidade').first().boundingBox();
      if (!skill) throw new Error('Skill sem caixa');
      expect(skill.x - alvo.x - alvo.width).toBeCloseTo(15, 1);
    }
    if (largura === 568) {
      // Em uma coluna, o alvo fica acima de interagir.
      expect(alvo.y + alvo.height).toBeLessThan(interagir.y);
    } else {
      expect(Math.abs(interagir.y + interagir.height / 2 - alvo.y - alvo.height / 2)).toBeLessThan(1);
      expect(alvo.x).toBeGreaterThan(interagir.x + interagir.width);
    }
    if (largura >= 900) expect(interagir.x + interagir.width / 2).toBeGreaterThan(largura / 2);
    for (const botao of await page.locator('.botao-habilidade, .joystick, .botao-ultimate, .movimento-classe:visible').all()) {
      const caixa = await botao.boundingBox();
      if (!caixa) continue;
      for (const controle of [interagir, alvo]) {
        const sobrepoe = controle.x < caixa.x + caixa.width && controle.x + controle.width > caixa.x && controle.y < caixa.y + caixa.height && controle.y + controle.height > caixa.y;
        expect(sobrepoe, JSON.stringify({ largura, controle, caixa, classe: await botao.getAttribute('class') })).toBe(false);
      }
    }
  }
});
