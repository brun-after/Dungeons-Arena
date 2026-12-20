// Marco 17 (15/10/2026, D-063): no navegador — o personagem do slot entra na arena online (o servidor local do
// playwright.config.ts certifica), joga e volta para o slot com "Salvar e sair"; e a nuvem (falsa, `?nuvem=falsa`) na
// tela de slots: entrar, enviar, apagar o local e baixar de volta.

import { expect, test, type Page } from '@playwright/test';

async function personagemNoSlot(page: Page, classe: string): Promise<void> {
  await page.goto(`./?jogo=campanha&slot=1&diag=1&classe=${classe}`);
  await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/);
  await page.getByRole('button', { name: 'Salvar e voltar aos slots' }).click();
  await expect(page.locator('[data-slot="1"]')).toContainText('nível 1');
}

test.describe('arena com o personagem e a nuvem', () => {
  test.skip(({ isMobile }) => isMobile, 'só desktop');

  test('o personagem do slot entra inteiro na arena e volta para o slot ao sair', async ({ page }) => {
    const erros: string[] = [];
    page.on('pageerror', (e) => erros.push(e.message));
    await personagemNoSlot(page, 'arqueiro');
    await page.goto('./?arena=online&diag=1');
    const escolha = page.locator('.escolha-personagem');
    await expect(escolha).toHaveValue('1');
    await expect(escolha.locator('option:checked')).toContainText(/\d+ descobertas/);
    await expect(page.locator('.salas-da-faixa h2')).toHaveText('Salas da faixa 1-5');
    await page.getByRole('button', { name: 'Criar sala' }).click();
    await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/, { timeout: 20_000 });
    // A bolsa privada pode chegar depois do primeiro quadro da arena.
    await expect(page.locator('.botao-mochila[aria-label]')).toBeVisible();
    await page.keyboard.press('KeyI');
    const mochila = page.getByRole('dialog', { name: 'Mochila' });
    await mochila.getByRole('button', { name: 'Itens', exact: true }).click();
    await expect(mochila).toContainText('Poção');
    // A bolsa certificada permite consultar e usar itens, mas segue as permissões da sala.
    await page.keyboard.press('KeyK');
    await expect(mochila).toContainText('Para mudar a barra, volte à campanha.');
    await mochila.locator('[data-chave="abrir-flecha_perfurante"]').click();
    await expect(mochila.locator('[data-chave="simular-flecha_perfurante"]')).toBeVisible();
    await expect(mochila.locator('.botao-tecla, [data-chave^="limpar-"], [data-chave^="subir-"], [data-chave^="caminho-"]')).toHaveCount(0);
    await page.keyboard.press('KeyP');
    const vida = mochila.locator('[data-pocao="pocao_vida"]');
    await expect(vida.getByRole('button', { name: 'Beber' })).toBeEnabled();
    await expect(vida.getByRole('button', { name: 'Preparo indisponível' })).toBeDisabled();
    await mochila.locator('[data-chave="trocar-objetivo"]').click();
    await mochila.locator('[data-chave="criar-Magias"]').click();
    await expect(mochila).toContainText('Faça a transmutação na campanha.');
    await expect(mochila.locator('[data-chave="transmutar"]')).toBeDisabled();
    await page.keyboard.press('Escape');
    await page.getByTestId('habilidade-flecha_perfurante').click({ button: 'right' });
    await expect(page.locator('.seletor-barra')).toBeHidden();
    await expect(page.getByTestId('habilidade-livre')).toHaveCount(0);
    await page.getByRole('button', { name: 'Gravar o personagem no slot e sair da arena' }).click();
    await expect(page.getByText('Personagem salvo no slot 1.')).toBeVisible({ timeout: 10_000 });
    await expect(page).toHaveURL(/arena=online/);
    expect(erros).toEqual([]);
  });

  test('no treino sem bolsa, os atalhos não abrem uma mochila vazia', async ({ page }) => {
    await page.goto('./?arena=loopback&diag=1');
    await expect(page.locator('#diag')).toHaveAttribute('data-rtt', /^\d+$/, { timeout: 20_000 });
    await expect(page.locator('.botao-mochila')).toBeHidden();
    for (const tecla of ['KeyI', 'KeyP', 'KeyG', 'KeyB', 'KeyK', 'KeyU', 'KeyL']) {
      await page.keyboard.press(tecla);
      await expect(page.locator('dialog.mochila[open]')).toHaveCount(0);
    }
  });

  test('nuvem: entrar, enviar o slot, apagar o local e baixar de volta', async ({ page }) => {
    const erros: string[] = [];
    page.on('pageerror', (e) => erros.push(e.message));
    await personagemNoSlot(page, 'mago');
    await page.goto('./?jogo=campanha&nuvem=falsa');
    await page.getByRole('button', { name: 'Entrar com Google' }).click();
    await expect(page.getByText('Nuvem: Pessoa de teste')).toBeVisible();
    const slot1 = page.locator('[data-slot="1"]');
    await expect(slot1).toContainText('Na nuvem: vazio');
    await slot1.getByRole('button', { name: 'Enviar para a nuvem' }).click();
    await expect(slot1).toContainText('Na nuvem: nível 1');
    // Apaga o local (dois toques) e baixa da nuvem.
    await slot1.getByRole('button', { name: 'Excluir' }).click();
    await slot1.getByRole('button', { name: /Confirmar/ }).click();
    await expect(slot1).toContainText('Vazio');
    await slot1.getByRole('button', { name: 'Baixar da nuvem' }).click();
    await expect(slot1).toContainText('nível 1');
    expect(erros).toEqual([]);
  });
});
