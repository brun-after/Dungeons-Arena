import { expect, test } from '@playwright/test';

test('troca de bancada, fechamento e retomada dos três trabalhos', async ({ page }, info) => {
  test.setTimeout(150_000);
  const erros: string[] = [];
  page.on('pageerror', e => erros.push(e.message));
  await page.goto('./?jogo=campanha&slot=1&diag=1&classe=guerreiro&cena=2d');
  await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/, { timeout: 40_000 });
  const d = page.locator('dialog.mochila[open]');
  const entrar = async (nome: string) => {
    await d.getByRole('button',{ name:nome, exact:true }).click();
    await expect(d.locator('.oficina canvas')).toBeVisible();
  };
  const trocar = async () => {
    await d.getByRole('button',{ name:'Trocar objetivo' }).click();
    await expect(d.locator('.oficina')).toHaveCount(0);
  };
  await page.keyboard.press('KeyU');
  await entrar('Habilidade');
  await d.locator('.orbe-skill').first().click();
  await expect(d.locator('.vertice-alquimia.ocupado')).toHaveCount(1);
  await trocar();
  await entrar('Poção');
  const filtro = d.getByLabel('Filtrar por alvo');
  await filtro.selectOption('proprio');
  await trocar();
  await entrar('Forja');
  const busca = d.getByLabel('Buscar na bigorna');
  await busca.fill('fole');
  await d.locator('.modal-fechar').click();
  await expect(d).toHaveCount(0);
  await page.keyboard.press('KeyU');
  await entrar('Forja');
  await expect(busca).toHaveValue('fole');
  await trocar();
  await entrar('Poção');
  await expect(filtro).toHaveValue('proprio');
  await trocar();
  await entrar('Habilidade');
  await expect(d.locator('.vertice-alquimia.ocupado')).toHaveCount(1);
  await page.screenshot({path:info.outputPath('bancada.png')});
  await d.getByRole('button',{ name:'Itens', exact:true }).click();
  await expect(d.locator('.oficina')).toHaveCount(0);
  expect(erros).toEqual([]);
});
