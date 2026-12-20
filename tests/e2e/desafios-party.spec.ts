// 16/12/2026. Dois clientes do Mundo pelo menu da Jornada, do código ao resultado.
import { test, expect, type Page } from '@playwright/test';

async function abrirParty(p: Page, nome: string) {
  await p.goto('./?jogo=mundo');
  const campo = p.locator('#mundo-nome-1');
  await campo.fill(nome);
  await campo.locator('..').getByRole('button', { name: 'Começar' }).click();
  await p.getByRole('button', { name: 'Jornada', exact: true }).click({ timeout: 60000 });
  await p.getByRole('menuitem', { name: 'Party', exact: true }).click();
  return p.getByRole('dialog', { name: 'Party', exact: true });
}

test('Jornada mostra vida e localização, envia duelo e aceita a saída de qualquer lado', async ({ page, browser }, info) => {
  test.setTimeout(230000);
  const outro = await browser.newPage({ viewport: { width: 412, height: 846 }, isMobile: true, hasTouch: true });
  try {
    const a = await abrirParty(page, 'LiaLuz');
    await a.getByRole('button', { name: 'Criar party por código' }).click();
    await expect(a).toContainText('Código da party');
    const codigo = (await a.innerText()).match(/Código da party: ([A-Z0-9]{12})/i)?.[1];
    if (!codigo) throw new Error('Código não exibido');
    const b = await abrirParty(outro, 'CaioSol');
    await b.getByRole('textbox', { name: 'Código da party' }).fill(codigo);
    await b.getByRole('button', { name: 'Entrar na party' }).click();
    await expect(a.getByRole('progressbar')).toHaveCount(2);
    await expect(a.locator('.party-fichas')).toContainText(/\d+, \d+/);
    await expect(b.getByRole('progressbar')).toHaveCount(2);
    await outro.screenshot({ path: info.outputPath('party-celular.png') });
    await b.getByRole('button', { name: 'Fechar' }).click();
    await a.getByRole('button', { name: 'PvP amistoso' }).click();
    await a.getByRole('radio', { name: 'CaioSol' }).check();
    // Tocar outra vez no modo já selecionado deve manter o participante no pedido.
    await a.getByRole('button', { name: 'PvP amistoso' }).click();
    await expect(a.getByRole('radio', { name: 'CaioSol' })).toBeChecked();
    await page.screenshot({ path: info.outputPath('jornada-party.png') });
    await a.getByRole('button', { name: 'Enviar desafio' }).click();
    const placar = outro.locator('.party-placar');
    const aceitar = placar.getByRole('button', { name: 'Aceitar' });
    await aceitar.focus();
    const titulo = placar.locator('h3');
    const antes = await titulo.innerText();
    await expect(titulo).not.toHaveText(antes);
    await expect(aceitar).toBeFocused();
    await aceitar.click();
    await expect(a).toHaveCount(0);
    await expect(page.locator('.party-placar')).toContainText('Encerrar');
    await outro.locator('.party-placar').getByRole('button', { name: 'Encerrar' }).click();
    await expect(page.locator('.party-placar')).toContainText('Desafio cancelado');
    await expect(page.locator('dialog[open]')).toHaveCount(0);
  } finally { await outro.close(); }
});
