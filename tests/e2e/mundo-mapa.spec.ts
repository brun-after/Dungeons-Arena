// 02/11/2026: mapa do Mundo no desktop e no toque, com persistência e faixa temporária.
import { expect, test } from '@playwright/test';

test('expande pelo minimapa, marca lugares e pontos e apaga a faixa em cinco segundos', async ({ page }, testInfo) => {
  const erros: string[] = [];
  page.on('pageerror', e => erros.push(e.message));
  await page.clock.install();
  await page.goto('./?jogo=mundo');
  await page.locator('#mundo-nome-1').fill('Cartografo');
  await page.locator('#mundo-nome-1').locator('..').getByRole('button', { name: 'Começar' }).click();
  const mini = page.locator('.minimapa');
  await expect(mini).toBeVisible({ timeout: 30000 });
  await expect(page.locator('.faixa-lugar')).toBeAttached({ timeout: 30000 });
  await page.clock.fastForward(5100);
  await expect(page.locator('.faixa-lugar')).toHaveCSS('opacity', '0');
  await mini.click();
  const mapa = page.locator('.mapa-expandido');
  await expect(mapa).toBeVisible();
  const terreno = mapa.locator('.mapa-terreno');
  const orvalho = mapa.locator('.indice-cartografia button').filter({ hasText: 'Gruta do Orvalho' });
  await expect(orvalho.locator('[data-masmorra]')).toHaveText('Não visitada');
  const tamanho = await mini.boundingBox();
  expect(tamanho?.height).toEqual(tamanho?.width);
  await mapa.getByText('Setas e filtros', { exact: true }).click();
  const seta = mapa.getByRole('checkbox', { name: 'Seta no minimapa de Cidade mais próxima' });
  await seta.check();
  const cidades = mapa.getByRole('checkbox', { name: 'Mostrar no mapa · Cidade mais próxima' });
  await cidades.uncheck();
  await expect(mapa.getByRole('checkbox', { name: 'Mostrar no mapa · Aliados' })).toBeDisabled();
  await mapa.getByText('Setas e filtros', { exact: true }).click();
  if (testInfo.project.name === 'celular') {
    await terreno.evaluate(canvas => {
      const tocar = (id: number, x: number) => new Touch({ identifier: id, target: canvas, clientX: x });
      canvas.dispatchEvent(new TouchEvent('touchstart', { touches: [tocar(1, 20), tocar(2, 60)], cancelable: true }));
      canvas.dispatchEvent(new TouchEvent('touchmove', { touches: [tocar(1, 20), tocar(2, 100)], cancelable: true }));
      canvas.dispatchEvent(new TouchEvent('touchend'));
    });
  } else {
    await terreno.hover();
    await page.mouse.wheel(0, -120);
  }
  await expect.poll(() => terreno.evaluate(canvas => Number(canvas.getAttribute('data-escala')))).toBeGreaterThan(1);
  await mapa.getByRole('button', { name: 'Fechar', exact: true }).click();
  await mini.click();
  await mapa.getByText('Setas e filtros', { exact: true }).click();
  await expect(seta).toBeChecked();
  await expect(cidades).toBeChecked();
  await mapa.getByText('Setas e filtros', { exact: true }).click();
  await expect(mapa).toContainText('Você está em: Vila do Centro');
  await expect(mapa).toContainText('Reino do Eclipse');
  const busca = mapa.getByRole('searchbox', { name: 'Buscar região ou vila' });
  await busca.pressSequentially('pantano');
  await expect(mapa.getByText('Nenhuma região descoberta com esse nome.')).toBeVisible();
  await expect(mapa.locator('.resultados-regiao')).toBeHidden();
  await busca.fill('');
  await mapa.getByRole('button', { name: 'Geografia do reino', exact: true }).click();
  await page.screenshot({ path: testInfo.outputPath('atlas-reino.png') });
  await mapa.getByRole('button', { name: 'Lugares e entradas', exact: true }).click();
  await mapa.getByRole('button',{name:'Reino do Eclipse',exact:true}).click();
  await expect(mapa.locator('.regiao-mapa')).toHaveCount(12);
  await busca.fill('  VILA   do cén  ');
  const resultado = mapa.locator('.resultados-regiao').getByRole('button', { name: 'Vila do Centro · Reino Central' });
  await expect(resultado).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('busca-regiao.png') });
  await resultado.click();
  await expect(busca).toHaveValue('');
  await expect(terreno).toBeVisible();
  await mapa.getByRole('button', { name: 'Lugares e entradas', exact: true }).click();
  await expect(mapa.getByRole('button', { name: 'Reino Central', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(mapa.locator('.regiao-mapa')).toHaveCount(25);
  const lugar = mapa.locator('.mapa-reino').getByRole('button', { name: /^Marcar: Gruta do Orvalho\b/, includeHidden: true });
  await expect(lugar.locator('[data-masmorra]')).toHaveText('Não visitada');
  await lugar.click();
  await expect(lugar).toHaveAttribute('aria-pressed', 'true');
  await mapa.getByRole('button', { name: 'Fechar', exact: true }).click();
  await page.clock.fastForward(300);
  await expect(page.locator('.guia-mundo')).toContainText('Gruta do Orvalho');
  await mini.click();
  const marcarPonto = async () => {
    const canvas = mapa.locator('.mapa-terreno');
    // Centro do mapa: funciona no desktop, celular e em qualquer escala CSS.
    await canvas.click({ position: await canvas.evaluate(c => ({ x: c.getBoundingClientRect().width * .5, y: c.getBoundingClientRect().height * .5 })) });
  };
  await marcarPonto();
  const pontos = await page.evaluate(() => localStorage.getItem('mapa:pontos:regiao:vila_do_centro'));
  expect(JSON.parse(pontos ?? '[]')).toHaveLength(1);
  await mapa.getByRole('button', { name: 'Fechar', exact: true }).click();
  await mini.click();
  await expect(lugar).toHaveAttribute('aria-pressed', 'true');
  await marcarPonto();
  expect(JSON.parse(await page.evaluate(() => localStorage.getItem('mapa:pontos:regiao:vila_do_centro')) ?? '[]')).toHaveLength(0);
  await mapa.locator('.modal-corpo').evaluate(el => { el.scrollTop = 0; });
  await page.screenshot({ path: testInfo.outputPath('mapa-expandido.png') });
  await mapa.getByRole('button', { name: 'Lugares e entradas', exact: true }).click();
  await lugar.click();
  await expect(lugar).toHaveAttribute('aria-pressed', 'false');
  expect(erros).toEqual([]);
});
