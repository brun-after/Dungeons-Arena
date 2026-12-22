import { expect, test } from '@playwright/test';

test('Alquimista mantém Atrair e Repelir com quatro bombas após a recarga até detonar', async ({ page, isMobile }) => {
  test.setTimeout(150_000);
  await page.goto('/?jogo=campanha&slot=1&dificuldade=normal&classe=alquimista');
  const resina = page.getByTestId('habilidade-circulo_petrificacao');
  const eter = page.getByTestId('habilidade-circulo_refracao');
  const detonar = page.getByTestId('movimento-classe-2');
  const painel = page.locator('.painel-retorta');
  const um = () => isMobile ? resina.tap() : page.keyboard.press('Digit1');
  await expect(resina).toBeVisible({ timeout: 30000 });
  for (let i = 0; i < 4; i++) {
    await expect(resina).toHaveAttribute('data-legenda', 'Resina', { timeout: 25000 });
    await um();
    await expect(resina).toHaveAttribute('data-legenda', 'Lançar');
    await um();
    await expect(resina).toHaveAttribute('data-legenda', 'Atrair');
  }
  await expect(painel).toContainText('Limite de bombas');
  await expect(resina).toHaveAttribute('data-tempo', '', { timeout: 25000 });
  await expect(resina).toHaveAttribute('data-legenda', 'Atrair');
  await expect(eter).toHaveAttribute('data-legenda', 'Repelir');
  await um();
  await expect(painel).toContainText('No chão');
  // O impulso dura só 12 ticks. Observe o painel antes do comando para registrar
  // a transição mesmo se o frasco pousar antes da próxima consulta do Playwright.
  await Promise.all([
    page.waitForFunction(() => document.querySelector('.painel-retorta')?.textContent?.includes('Repelida'), undefined, { polling:'raf', timeout:10000 }),
    isMobile ? eter.tap() : page.keyboard.press('Digit2'),
  ]);
  if (isMobile) await detonar.tap();
  else await page.keyboard.press('KeyX');
  await expect(resina).toHaveAttribute('data-legenda', 'Resina');
  await expect(eter).toHaveAttribute('data-legenda', 'Éter');
});
