import { expect, test, type Page } from '@playwright/test';

async function entrar(page: Page, atalhos?: Record<string, string | null>) {
  test.setTimeout(180000);
  await page.addInitScript(teclas => {
    localStorage.setItem('dungeons-arena:preferencias', JSON.stringify({
      qualidade: 'minimo', resolucao: 'baixa', movimentoReduzido: 'sempre', mudo: true, atalhos: teclas,
    }));
  }, atalhos);
  await page.goto('./?jogo=mundo');
  const nome = page.locator('#mundo-nome-1');
  await nome.fill('Viajante');
  await nome.locator('..').getByRole('button', { name: 'Começar' }).click();
  await expect(page.locator('.minimapa')).toBeVisible({ timeout: 60000 });
  await expect(page.locator('.preparando-cena')).toHaveCount(0, { timeout: 30000 });
}

async function alternar(page: Page, tecla: string, seletor: string) {
  await test.step(tecla, async () => {
    await page.keyboard.down(tecla);
    await page.keyboard.down(tecla); // repetição do sistema ao segurar
    await page.keyboard.up(tecla);
    await expect(page.locator('dialog[open]' + seletor)).toBeVisible();
    await page.keyboard.press(tecla);
    await expect(page.locator('dialog[open]')).toHaveCount(0);
  });
}

test('a mesma tecla abre e fecha cada menu do Mundo e do personagem', async ({ page }) => {
  await entrar(page);
  await alternar(page, 'KeyO', '.painel-loot');
  await page.keyboard.press('KeyO');
  await page.locator('.painel-loot .grupo-loot summary').first().click();
  const opcao = page.locator('.painel-loot input[type=checkbox]').first();
  const original = await opcao.isChecked();
  await opcao.click();
  await expect(opcao).toBeChecked({ checked: !original });
  await page.keyboard.press('KeyO');
  await expect(page.locator('.painel-loot')).toHaveCount(0);
  await page.keyboard.press('KeyO');
  await expect(opcao).toBeChecked({ checked: original });
  await page.keyboard.press('KeyO');
  await expect(page.locator('.painel-loot')).toHaveCount(0);
  await alternar(page, 'KeyY', '.painel-acampamentos');
  await alternar(page, 'KeyN', '.painel-party');
  await alternar(page, 'KeyJ', '[aria-label="Missões em andamento"]');
  await alternar(page, 'KeyM', '.mapa-expandido');
  await alternar(page, 'KeyI', '.mochila');
  for (const [tecla, aba] of Object.entries({
    KeyG: 'ficha', KeyB: 'itens', KeyK: 'habilidades', KeyU: 'alquimia', KeyP: 'alquimia', KeyL: 'diario',
  })) await alternar(page, tecla, '.mochila[data-pagina="' + aba + '"]');
  await alternar(page, 'Escape', '.pausa');
});

test('atalhos personalizados respeitam a digitação e o painel ativo', async ({ page }) => {
  await entrar(page, { loot: 'KeyZ', alvoAnterior: 'KeyO', portal: 'KeyT', travarAlvo: null, pausar: 'KeyC', centralizar: null });
  await alternar(page, 'KeyZ', '.painel-loot');
  await alternar(page, 'KeyT', ':is(.aviso-pergaminho, .portal-fragmentos)');
  await alternar(page, 'KeyC', '.pausa');
  await page.keyboard.press('KeyN');
  const campo = page.locator('.painel-party input[required]');
  await campo.pressSequentially('nzo');
  await expect(campo).toHaveValue('nzo');
  await page.locator('.painel-party .modal-topo button').focus();
  await page.keyboard.press('KeyZ');
  await expect(page.locator('.painel-party')).toBeVisible();
  await page.keyboard.press('KeyN');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
});
