// 17/12/2026. Dois jogadores reais. Os atalhos funcionam sem digitar o nome novamente.
import { expect, test, type Page } from '@playwright/test';

async function entrar(p: Page, nome: string) {
  await p.goto('./?jogo=mundo');
  const campo = p.locator('#mundo-nome-1');
  await campo.fill(nome);
  await campo.locator('..').getByRole('button', { name: 'Começar' }).click();
  const painel = p.locator('.painel-social');
  await expect(painel).toBeVisible({ timeout: 60000 });
  await painel.locator(':scope > button').click();
  return painel;
}

test('amigos, guilda, chat privado e party sem comprimir nomes', async ({ page, browser }, info) => {
  test.setTimeout(240000);
  const outro = await browser.newContext();
  try {
    const bia = await outro.newPage();
    const nome = 'BeatrizDosCamposDoOeste';
    const a = await entrar(page, 'AnaDosVales');
    const b = await entrar(bia, nome);
    const guilda = 'Guardiões ' + info.project.name;
    await a.locator('.abas-social').getByText('Guilda').click();
    await a.getByPlaceholder('Nome da guilda').fill(guilda);
    await a.getByText('Criar guilda', { exact: true }).click();
    await expect(a.locator('.contatos-social')).toContainText(guilda);
    await a.locator('.abas-social').getByText('Chat e party').click();
    await b.locator('.form-chat select').selectOption('regiao');
    await b.locator('.form-chat input').fill('Vamos jogar?');
    await b.locator('.form-chat button').click();
    await a.locator('.nome-chat').filter({ hasText: nome }).click();
    await a.getByText('+ Amigo', { exact: true }).click();
    await expect(a.locator('.menu-chat')).toHaveCount(0);
    await b.locator('.abas-social').getByText(/Amigos \(1\)/).click();
    await b.getByText('Aceitar', { exact: true }).click();
    await a.locator(':scope > button').click();
    await page.getByRole('button', { name: 'Jornada', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Party', exact: true }).click();
    await page.getByRole('button', { name: 'Chamar amigos', exact: true }).click();
    await expect(a).toHaveAttribute('data-aba', 'amigos');
    const amiga = a.locator('.contato-social').filter({ hasText: nome });
    await expect(amiga).toContainText('Online');
    await a.screenshot({ path: info.outputPath('amigos.png') });
    await amiga.getByText('Convidar para a guilda').click();
    await b.locator('.abas-social').getByText(/Guilda \(1\)/).click();
    await b.locator('.contatos-social').getByText('Entrar', { exact: true }).click();
    await expect(b.locator('.contatos-social')).toContainText('2 de 2 online');
    await b.getByText('Falar com a guilda').click();
    await expect(b.locator('.form-chat select')).toHaveValue('guilda');
    await b.locator('.form-chat input').fill('Vamos até a vila');
    await b.locator('.form-chat button').click();
    await amiga.getByText('Chamar para a party').click();
    await bia.getByRole('button', { name: 'Entrar no grupo', exact: true }).click();
    await expect(amiga).toContainText('Na party');
    await a.locator('.abas-social').getByText('Guilda').click();
    await expect(a.locator('.contatos-social')).toContainText('2 de 2 online');
    await a.screenshot({ path: info.outputPath('guilda.png') });
    await a.locator('.abas-social').getByText('Chat e party').click();
    await expect(a.locator('[data-canal="guilda"]')).toContainText('Vamos até a vila');
    const membro = a.locator('.lista-grupo li').filter({ hasText: nome });
    await expect(membro.getByText('Seguir', { exact: true })).toBeVisible();
    await expect(membro.getByText('Tirar', { exact: true })).toBeVisible();
    await page.setViewportSize({ width: 360, height: 740 });
    await membro.scrollIntoViewIfNeeded();
    await expect(membro.locator('strong')).toHaveText(nome);
    expect(await membro.locator('strong').evaluate(el =>
      el.clientHeight <= Math.ceil(parseFloat(getComputedStyle(el).lineHeight)) && el.clientWidth > 180)).toBe(true);
    expect(await a.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await a.screenshot({ path: info.outputPath('party-celular.png') });
    await page.setViewportSize({ width: 740, height: 360 });
    await membro.scrollIntoViewIfNeeded();
    await expect(membro.getByText('Tirar', { exact: true })).toBeInViewport();
    expect(await a.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  } finally {
    await outro.close();
  }
});
