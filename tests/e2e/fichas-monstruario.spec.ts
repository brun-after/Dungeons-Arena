import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import type { RegistroProgresso } from '../../src/save/esquema';
import { novoObjeto } from '../../src/world/objeto-novo';

test('fichas do mercador e do inimigo por clique ou toque, sem perder a interação simples', async ({ page, hasTouch }) => {
  test.setTimeout(180_000);
  if (hasTouch) await page.setViewportSize({ width: 915, height: 412 });
  await page.clock.install({ time: new Date() });
  await page.goto('./?jogo=campanha&slot=1&diag=1&classe=mago');
  const diag = page.locator('#diag');
  await expect(diag).toHaveAttribute('data-celula', /^\d+,\d+$/, { timeout: 30_000 });
  await page.getByRole('button', { name: 'Salvar e voltar aos slots' }).click();
  const download = page.waitForEvent('download');
  await page.locator('[data-slot="1"]').getByRole('button', { name: 'Exportar' }).click();
  const caminho = await (await download).path();
  if (!caminho) throw new Error('Exportação ausente');
  const salvo = JSON.parse(await readFile(caminho, 'utf8')) as { registro: RegistroProgresso };
  const estado = salvo.registro.estado;
  const j = estado.entidades.find(e => e.bolsa);
  const inimigo = estado.entidades.find(e => e.preset === 'goblin');
  if (!j || !inimigo) throw new Error('Personagem ausente');
  j.autoAtaque = false;
  // No toque, exercita também a ficha de um encantador. Ambos ficam parados como no treino.
  if (hasTouch) {
    inimigo.preset = 'prisma_polar';
    inimigo.nome = 'Prisma Polar';
  }
  inimigo.arquetipo = 'boneco';
  inimigo.nivel = 50;
  inimigo.x = inimigo.px = j.x - 2;
  inimigo.y = inimigo.py = j.y + 2;
  inimigo.ia = null;
  inimigo.caminho = [];
  inimigo.waypoints = [];
  estado.entidades = [j, inimigo];
  estado.objetos = [novoObjeto('mercador-teste', 'loja', j.x + 1, j.y)];
  const slot = page.locator('[data-slot="2"]');
  await slot.locator('input[type="file"]').setInputFiles({
    name: 'mercador.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(salvo)),
  });
  await expect(slot.getByRole('link', { name: 'Continuar', exact: true })).toBeVisible();
  await page.goto('./?jogo=campanha&slot=2&diag=1');
  await expect(diag).toHaveAttribute('data-grade', /.+/, { timeout: 30_000 });
  await expect(page.locator('.preparando-cena')).toHaveCount(0, { timeout: 30_000 });

  // A banca está em +x. Mire o vendedor acima do botão da mão no celular.
  const clicar = async (goblin = false) => {
    const [x0, y0, x1, y1, x2, y2] = ((await diag.getAttribute('data-grade')) ?? '').split(',').map(Number);
    const canvas = await page.locator('canvas').first().boundingBox();
    if (!canvas || x0 === undefined || y0 === undefined || x1 === undefined || y1 === undefined || x2 === undefined || y2 === undefined) throw new Error('Grade ausente');
    const x = goblin ? x0 + 2 * (x2 - x1) : x1;
    const y = goblin ? y0 + 2 * (y2 - y1) - 8 : y1 - 28;
    if (hasTouch) await page.touchscreen.tap(canvas.x + x, canvas.y + y);
    else await page.mouse.click(canvas.x + x, canvas.y + y);
  };
  // WebGL por software pode gastar a janela inteira entre dois eventos reais do Playwright.
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await clicar();
  await page.clock.runFor(80);
  await clicar();
  await page.clock.resume();
  const mochila = page.locator('dialog.mochila[data-pagina="monstruario"]');
  const pagina = mochila.locator('.pagina-npc[data-entrada="npc:mercador"]');
  const loja = page.getByRole('dialog', { name: 'Loja' });
  await expect(pagina).toBeVisible();
  await expect(pagina.locator('.lore-monstro')).toContainText('primeiro alquimista');
  await expect(pagina.locator('.lore-monstro')).toContainText('rastro de mana');
  await expect(loja).toBeHidden();
  await mochila.getByRole('button', { name: 'Fechar a mochila' }).click();
  await expect(mochila).toBeHidden();
  // Duas atualizações do diagnóstico passam da janela e descartam uma interação adiada.
  for (let i = 0; i < 2; i++) {
    const tick = await diag.getAttribute('data-tick');
    await expect.poll(() => diag.getAttribute('data-tick')).not.toBe(tick);
  }
  await expect(loja).toBeHidden();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await clicar(true);
  await page.clock.runFor(80);
  await clicar(true);
  await page.clock.resume();
  const especie = mochila.locator(`.pagina-monstro[data-entrada="criatura:${inimigo.preset}"]`);
  await expect(especie.locator('.fraquezas')).toContainText(/\+\d+%/);
  await expect(especie.locator('.resistencias')).toContainText(/−\d+%/);
  const taticas = especie.locator('.taticas-monstro');
  if (hasTouch) await taticas.locator('summary').tap();
  else await taticas.locator('summary').click();
  await expect(taticas.getByText(/Defesa treinada · 6%/)).toBeVisible();
  if (hasTouch) {
    await expect(taticas.getByText(/Encantador · alcance/)).toBeVisible();
    await expect(taticas.getByText(/Escudo azul/)).toBeVisible();
  }
  await expect(taticas.getByText(/Derrote a espécie/)).toBeVisible();
  await mochila.getByRole('button', { name: 'Fechar a mochila' }).click();
  await clicar(true);
  const quadro = page.locator('.quadro-alvo');
  await expect(quadro).toHaveAttribute('data-travado', 'true');
  await quadro.getByRole('button', { name: /no Monstruário/ }).click();
  await expect(especie).toBeVisible();
  await mochila.getByRole('button', { name: 'Fechar a mochila' }).click();
  await clicar();
  await expect(loja).toBeVisible();
  await expect(mochila).toBeHidden();
});
