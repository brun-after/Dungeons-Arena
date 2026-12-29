import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import type { RegistroProgresso } from '../../src/save/esquema';

test('maestria no grimório permite escolher e trocar gratuitamente', async ({ page }, info) => {
  test.setTimeout(150000);
  const erros: string[] = [];
  page.on('pageerror', e => { erros.push(e.message); });
  await page.goto('./?jogo=campanha&slot=1&diag=1&classe=guerreiro');
  await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/, { timeout: 40000 });
  await page.getByRole('button', { name: 'Salvar e voltar aos slots' }).click();
  const download = page.waitForEvent('download');
  await page.locator('[data-slot="1"]').getByRole('button', { name: 'Exportar' }).click();
  const salvo = JSON.parse(await readFile(await (await download).path(), 'utf8')) as { registro: RegistroProgresso };
  const j = salvo.registro.estado.entidades.find(e => e.bolsa);
  if (!j?.bolsa) throw Error('Personagem ausente');
  j.nivel = 100;
  const id = j.bolsa.conhecidas.find(c => c.id === 'redemoinho')?.id;
  if (!id) throw Error('Redemoinho ausente');
  await page.locator('[data-slot="2"] input[type="file"]').setInputFiles({
    name: 'maestria.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(salvo)),
  });
  await expect(page.locator('[data-slot="2"]').getByRole('button', { name: 'Exportar' })).toBeVisible();
  await page.goto('./?jogo=campanha&slot=2&diag=1');
  await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/, { timeout: 40000 });
  await page.keyboard.press('KeyK');
  const m = page.locator('dialog.mochila[open]');
  const cartao = m.locator('li[data-habilidade="redemoinho"]').first();
  const abrir = cartao.locator('[data-chave="abrir-redemoinho"]');
  if (await abrir.getAttribute('aria-expanded') !== 'true') await abrir.click();
  const painel = cartao.locator('.maestria-classe');
  await expect(painel).toContainText('Furacão de Aço');
  await expect(painel).toContainText('+100%');
  const botao = (marco: number, n: number) => painel.locator('[data-chave="maestria-redemoinho-' + String(marco) + '-' + String(n) + '"]');
  for (const [marco, n] of [[80, 3], [40, 1], [60, 2], [40, 2]] as const) {
    await botao(marco, n).click();
    await expect(botao(marco, n)).toHaveAttribute('aria-pressed', 'true');
  }
  await expect(painel.locator('button[aria-pressed="true"]')).toHaveCount(3);
  expect(await painel.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await painel.screenshot({ path: info.outputPath('maestria.png') });
  expect(erros).toEqual([]);
});
