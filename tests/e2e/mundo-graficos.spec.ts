import { expect, test } from '@playwright/test';

test('recupera o mundo sem reconectar quando o navegador perde o contexto gráfico', async ({ page }) => {
  const erros: string[] = [];
  page.on('pageerror', e => erros.push(e.message));
  let conexoes = 0;
  page.on('websocket', () => { conexoes++; });
  await page.goto('./?jogo=mundo');
  const nome = page.locator('#mundo-nome-1');
  await nome.fill('Explorador');
  await nome.locator('..').getByRole('button', { name: 'Começar' }).click();
  const mapa = page.locator('.minimapa');
  await expect(mapa).toBeVisible({ timeout: 30000 });
  await expect(page.locator('.preparando-cena')).toHaveCount(0, { timeout: 30000 });
  const antes = conexoes;
  const canvas = page.locator('.palco canvas').first();
  const simulou = await canvas.evaluate((el: HTMLCanvasElement) => {
    const gl = el.getContext('webgl2') ?? el.getContext('webgl');
    const extensao = gl?.getExtension('WEBGL_lose_context');
    if (!extensao) return false;
    el.dataset.perdido = 'sim';
    extensao.loseContext();
    return true;
  });
  test.skip(!simulou, 'Navegador sem a extensão de simulação de perda.');
  await expect(page.locator('[data-perdido]')).toHaveCount(0);
  await expect(mapa).toBeVisible({ timeout: 30000 });
  await expect(page.locator('.preparando-cena')).toHaveCount(0, { timeout: 30000 });
  await expect(page.locator('.palco canvas')).toHaveCount(1);
  expect(await canvas.evaluate((el: HTMLCanvasElement) => {
    const gl = el.getContext('webgl2') ?? el.getContext('webgl');
    return gl && !gl.isContextLost() && gl.drawingBufferWidth > 0 && gl.drawingBufferHeight > 0;
  })).toBe(true);
  await mapa.click();
  await expect(page.locator('.mapa-expandido')).toBeVisible();
  expect(conexoes).toBe(antes);
  expect(erros).toEqual([]);
});
