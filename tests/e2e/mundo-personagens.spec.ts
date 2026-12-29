import { expect, test } from '@playwright/test';

test('arrasta entre ocupados e vazios sem trocar o último jogado nem perder o rascunho', async ({ page }, info) => {
  const base = { classeId: 'mago', nivel: 1, vilaSalva: 'vila_do_centro' };
  const personagens = [
    { ...base, nome: 'Sol', slot: 1, jogadoEm: 100 },
    { ...base, nome: 'Lua', slot: 3, jogadoEm: 300 },
    { ...base, nome: 'Mar', slot: 5, jogadoEm: 200 },
  ];
  await page.route('**/mundo/personagens', route => route.fulfill({ json: { personagens, limiteSlots: 10 } }));
  await page.goto('./?jogo=mundo');
  const slots = page.locator('.mundo-slot-seletor');
  const escolhido = page.locator('.mundo-palco h2');
  await expect(escolhido).toHaveText('Lua');
  await slots.nth(1).click();
  await page.locator('#mundo-nome-2').fill('Rascunho');
  async function mover(de: number, para: number) {
    const origem = slots.nth(de - 1), destino = slots.nth(para - 1);
    await page.locator('.mundo-selecao-slots').scrollIntoViewIfNeeded();
    if (info.project.name === 'desktop') return origem.dragTo(destino);
    const sessao = await page.context().newCDPSession(page);
    for (const alvo of [origem, destino]) {
      const ponto = await alvo.evaluate(el => {
        const r = el.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      });
      await sessao.send('Input.dispatchTouchEvent', { type: alvo === origem ? 'touchStart' : 'touchMove', touchPoints: [ponto] });
    }
    await sessao.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sessao.detach();
  }
  await mover(3, 1);
  await expect(slots.first()).toContainText('Lua');
  await expect(slots.nth(2)).toContainText('Sol');
  await mover(1, 2);
  await expect(slots.nth(1)).toContainText('Lua');
  await expect(slots.first()).toHaveAccessibleName('Criar personagem no espaço 1');
  await expect(page.locator('#mundo-nome-2')).toHaveValue('Rascunho');
  await slots.nth(4).click();
  await expect(escolhido).toHaveText('Mar');
  await page.reload();
  await expect(escolhido).toHaveText('Lua');
  await expect(slots.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.resumo-slot')).toContainText('Personagem 2');
  await slots.nth(1).press('Alt+ArrowRight');
  await expect(slots.nth(2)).toContainText('Lua');
  await expect(page.locator('.resumo-slot')).toContainText('Personagem 3');
});

test('a seleção oferece o décimo espaço quando a conta tem a ampliação', async ({ page }) => {
  await page.route('**/mundo/personagens', route => route.fulfill({ json: { ok: true, personagens: [], limiteSlots: 10 } }));
  await page.goto('./?jogo=mundo');
  await expect(page.locator('.mundo-slot-seletor')).toHaveCount(10);
  await page.getByRole('button', { name: 'Criar personagem no espaço 10', exact: true }).click();
  await page.locator('#mundo-nome-10').fill('Decimo');
  await page.getByRole('button', { name: 'Criar personagem no espaço 1', exact: true }).click();
  await page.getByRole('button', { name: 'Criar personagem no espaço 10', exact: true }).click();
  await expect(page.locator('#mundo-nome-10')).toHaveValue('Decimo');
});

test('o status deixa o mapa livre e a Jornada continua clicável em diferentes escalas', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'O celular organiza os controles em outra faixa.');
  await page.goto('./?jogo=mundo');
  const nome = page.locator('#mundo-nome-1');
  await nome.fill('Viajante');
  await nome.locator('..').getByRole('button', { name: 'Começar' }).click();
  const mapa = page.locator('.minimapa');
  await expect(mapa).toBeVisible({ timeout: 30000 });
  await expect(page.locator('.preparando-cena')).toHaveCount(0, { timeout: 30000 });
  const relogio = page.locator('.relogio-mundo');
  const jornada = page.getByRole('button', { name: 'Jornada', exact: true });
  const limites = (seletor: string) => page.locator(seletor).evaluate(el => {
    const { top, bottom } = el.getBoundingClientRect();
    return { top, bottom };
  });
  for (const escala of [1, 1.5]) {
    await page.evaluate(valor => { document.documentElement.style.setProperty('--escala-ui', String(valor)); }, escala);
    await expect(relogio).toBeVisible();
    const [status, mini, chat, botoes, hora] = await Promise.all([
      limites('.status-jogador'), limites('.minimapa'), limites('.painel-social'),
      limites('.acoes-cabecalho'), limites('.relogio-mundo'),
    ]);
    expect(mini.top).toBeGreaterThan(status.bottom);
    expect(chat.top).toBeGreaterThan(mini.bottom);
    expect(hora.top).toBeGreaterThan(botoes.bottom);
    // A área clicável do mostrador é circular. Exercita a borda superior junto ao status.
    await mapa.click({ position: { x: ((await mapa.boundingBox())?.width ?? 0) / 2, y: 8 } });
    await page.locator('dialog.mapa-expandido').getByRole('button', { name: 'Fechar', exact: true }).click();
    await jornada.click();
    await expect(relogio).toBeHidden();
    const missoes = page.getByRole('menuitem', { name: 'Missões', exact: true });
    // Trajeto diagonal até a esquerda da primeira opção, passando pela borda do botão.
    const alvo = await missoes.evaluate(el => {
      const { x, y } = el.getBoundingClientRect();
      return { x: x + 12, y: y + 12 };
    });
    await page.mouse.move(alvo.x, alvo.y, { steps: 8 });
    await page.mouse.click(alvo.x, alvo.y);
    const diario = page.getByRole('dialog', { name: 'Missões em andamento' });
    await diario.getByRole('button', { name: 'Fechar', exact: true }).click();
    await expect(diario).toBeHidden();
    await expect(relogio).toBeVisible();
  }
});

test('cinco slots, confirmação de exclusão e recriação pelo menu do Mundo', async ({ page }, testInfo) => {
  await page.goto('./?jogo=mundo');
  await expect(page.locator('.mundo-slot-seletor')).toHaveCount(5);
  await page.getByRole('button', { name: 'Criar personagem no espaço 5', exact: true }).click();
  const corDoTexto = await page.locator('.tela-menu').evaluate(el => getComputedStyle(el).color);
  await expect(page.getByRole('link', { name: 'Voltar ao menu' })).toHaveCSS('color', corDoTexto);
  await page.locator('#mundo-nome-5').fill('Quinta');
  await page.locator('#mundo-nome-5').locator('..').getByRole('button', { name: 'Começar' }).click();
  await expect(page.locator('.minimapa')).toBeVisible({ timeout: 30000 });
  if (testInfo.project.name === 'desktop') {
    await expect(page.locator('.preparando-cena')).toHaveCount(0, { timeout: 30000 });
    const acoes = page.locator('.acoes-cabecalho');
    const relogio = page.locator('.relogio-mundo');
    await expect(relogio).toBeVisible();
    expect(await relogio.evaluate(el => el.getBoundingClientRect().top))
      .toBeGreaterThanOrEqual(await acoes.evaluate(el => el.getBoundingClientRect().bottom));
    await acoes.getByRole('button', { name: /Abrir.*mochila/i }).click();
    await page.getByRole('button', { name: 'Ficha', exact: true }).click();
    await expect(page.locator('.tabela-ficha')).toBeVisible();
    // A tecla do mapa só deve ser consumida na cena, sem outro diálogo e sem repetição.
    const enviarM = (repeat = false) => page.evaluate(repetida =>
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyM', cancelable: true, repeat: repetida })), repeat);
    expect(await enviarM()).toBe(true);
    await page.keyboard.press('Escape');
    expect(await enviarM(true)).toBe(true);
    await page.keyboard.press('KeyM');
    await expect(page.locator('dialog.mapa-expandido')).toBeVisible();
    await expect(page.locator('dialog[open]')).toHaveCount(1);
    await page.keyboard.press('Escape');
  }
  await page.getByRole('button', { name: /^Sair do Mundo/ }).click();
  await page.getByRole('button', { name: 'Renomear Quinta' }).click();
  const novoNome = page.getByLabel('Novo nome', { exact: true });
  await expect(novoNome).toHaveValue('Quinta');
  await novoNome.fill('   ');
  await expect(page.getByRole('button', { name: 'Salvar nome' })).toBeDisabled();
  await novoNome.fill('Aurora');
  await novoNome.press('Enter');
  await expect(page.getByRole('button', { name: 'Escolher Aurora' })).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.locator('.mundo-palco h2')).toHaveText('Aurora');
  await page.getByRole('button', { name: 'Renomear Aurora' }).click();
  await novoNome.fill('Quinta');
  await page.getByRole('button', { name: 'Salvar nome' }).click();
  const excluir = page.getByRole('button', { name: 'Excluir Quinta', exact: true });
  await expect(excluir).toBeVisible();
  const cartao = page.locator('.cartao-slot').filter({ has: excluir });
  await expect(cartao.locator('select')).toHaveCount(0);
  await cartao.getByRole('button', { name: 'Jogar com Quinta' }).click();
  const destino = page.locator('[data-destino="centro"]');
  await expect(destino).toContainText('Cidade central');
  await expect(destino).toContainText('Portões sempre abertos · Entrada grátis');
  await page.screenshot({ path: testInfo.outputPath('destinos.png') });
  await page.keyboard.press('Escape');
  await expect(destino).toHaveCount(0);
  await cartao.getByRole('button', { name: 'Jogar com Quinta' }).click();
  await destino.click();
  await expect(page.locator('.minimapa')).toBeVisible({ timeout: 30000 });
  await page.getByRole('button', { name: /^Sair do Mundo/ }).click();
  await expect(excluir).toBeVisible();
  await cartao.getByText('Ficha e aparência', { exact: true }).click();
  await expect(cartao.getByRole('heading', { name: 'Atributos', exact: true })).toBeVisible();
  await expect(cartao.getByText('Recurso máximo', { exact: true })).toBeVisible();
  await expect(cartao.getByText('XP', { exact: true })).toBeVisible();
  await expect(page.locator('.mundo-palco .retrato-personagem')).toHaveAttribute('data-pronto', '1');

  await page.screenshot({ path: testInfo.outputPath('cinco-personagens.png'), fullPage: true });
  await excluir.click();
  const confirmar = page.getByRole('button', { name: 'Excluir permanentemente', exact: true });
  await expect(confirmar).toBeDisabled();
  await page.getByLabel('Nome do personagem', { exact: true }).fill('Outro');
  await expect(confirmar).toBeDisabled();
  await page.getByRole('button', { name: 'Fechar', exact: true }).click();
  await expect(excluir).toBeVisible();
  await excluir.click();
  await page.getByLabel('Nome do personagem', { exact: true }).fill('Quinta');
  await expect(confirmar).toBeEnabled();
  await confirmar.click();
  await expect(page.locator('.mundo-slot-seletor')).toHaveCount(5);
  await page.getByRole('button', { name: 'Criar personagem no espaço 5', exact: true }).click();
  await expect(page.locator('#mundo-nome-5')).toBeVisible();
});
