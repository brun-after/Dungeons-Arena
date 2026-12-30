import { expect, test, type Locator } from '@playwright/test';

test.skip(({ isMobile }) => !isMobile, 'Rolagem no celular');

async function deslizar(lista: Locator) {
  await expect(lista).toBeVisible();
  const area = await lista.boundingBox();
  if (!area) throw Error('Área de rolagem ausente');
  const sessao = await lista.page().context().newCDPSession(lista.page());
  try {
    const ponto = (fracao: number) => [{ x: area.x + area.width / 2, y: area.y + fracao * area.height }];
    await sessao.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: ponto(.9) });
    for (const f of [.7, .5, .3, .1]) await sessao.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: ponto(f) });
    await sessao.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(() => lista.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  } finally {
    await sessao.detach();
  }
}

async function rolarAteOFim(lista: Locator) {
  const deslocamento = await lista.evaluate(el => {
    el.scrollTop = el.scrollHeight;
    return el.scrollTop;
  });
  expect(deslocamento).toBeGreaterThan(0);
}

for (const tela of [{ width: 568, height: 320 }, { width: 360, height: 740 }]) {
  test('renascimento e loot acessíveis em ' + String(tela.width) + 'px', async ({ page }) => {
    await page.setViewportSize(tela);
    await page.goto('./?teste-rolagem=morte');
    const escolha = page.locator('.escolha-renascer');
    await rolarAteOFim(escolha.locator('.acoes-slot'));
    const save = escolha.locator('[data-chave="renascer-save"]');
    await expect(save).toBeInViewport({ ratio: 0.99 });
    await expect(escolha.locator('strong')).toBeInViewport();
    await save.tap();
    await expect(page.locator('#app')).toHaveAttribute('data-destino', 'save');
    // Testar o gesto sem misturar o impulso do dedo com o toque no destino.
    await escolha.locator('.acoes-slot').evaluate(el => { el.scrollTop = 0; });
    await deslizar(escolha.locator('.acoes-slot'));

    await page.goto('./?teste-rolagem=loot');
    const lista = page.locator('.loot-proximo');
    const resumo = page.getByRole('button', { name: 'Ver loot (11)' });
    await expect(resumo).toBeVisible();
    await expect(lista).toBeHidden();
    const topo = page.locator('.centro-topo');
    expect(await topo.evaluate(el => el.clientHeight)).toBeLessThanOrEqual(tela.height * .3);
    const interacao = page.locator('.prompt-interacao button');
    await expect(interacao).toBeInViewport({ ratio: .95 });
    await interacao.tap();
    await expect(page.locator('#app')).toHaveAttribute('data-interacao', 'sim');
    await resumo.tap();
    const itens = lista.locator('.linha-loot');
    await expect(itens).toHaveCount(11);
    await expect(itens.first()).toContainText('fora do filtro');
    await expect(itens.first()).toBeInViewport({ ratio: 0.95 });
    await itens.first().tap();
    await expect(itens).toHaveCount(10);
    await page.getByRole('button', { name: 'Fechar (10)' }).tap();
    await expect(lista).toBeHidden();
    for (const [nome, id] of [['Baú', 'base_caixa'], ['Gerenciar acampamento', 'base']] as const) {
      await page.getByRole('button', { name: nome, exact: true }).tap();
      await expect(page.locator('#app')).toHaveAttribute('data-objeto', id);
    }
    await page.getByRole('button', { name: 'Ver loot (10)' }).tap();
    await rolarAteOFim(lista);
    const todos = lista.getByText(/Pegar todos/);
    await expect(todos).toBeInViewport({ ratio: 0.99 });
    await todos.tap();
    await expect(lista).toBeHidden();
    await expect(page.locator('.alternar-loot')).toBeHidden();
    await expect(interacao).toBeInViewport({ ratio: .95 });

    // Testa o gesto separadamente para que a inércia não consuma o toque em Pegar todos.
    await page.reload();
    await resumo.tap();
    await deslizar(lista);
  });
}

test('a navegação da mochila rola com as habilidades e deixa o botão de fechar', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 320 });
  await page.goto('./?jogo=campanha&slot=1&classe=mago');
  await page.locator('.botao-mochila').tap({ timeout: 45000 });
  const mochila = page.getByRole('dialog', { name: 'Mochila', exact: true });
  await mochila.getByRole('button', { name: 'Habilidades', exact: true }).tap();
  const corpo = mochila.locator('.modal-corpo');
  await expect(corpo).toHaveJSProperty('scrollTop', 0);
  await deslizar(corpo);
  await rolarAteOFim(corpo);
  await expect(mochila.locator('.navegacao-mochila')).not.toBeInViewport();
  await expect(mochila.locator('.modal-fechar')).toBeInViewport();
  await mochila.locator('.modal-fechar').tap();
  await expect(mochila).toBeHidden();
});
