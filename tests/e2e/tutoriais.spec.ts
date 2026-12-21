import { expect, test } from '@playwright/test';

test('Necromante começa com Seta e Colheita, com alvos e simulador próprios', async ({ page, isMobile }) => {
  await page.goto('/?jogo=campanha&slot=0&classe=necromante');
  const guia = page.locator('.guia-partida');
  await expect(guia).toBeVisible({ timeout:45000 });
  const centroLivre = () => guia.evaluate(painel => !painel.contains(document.elementFromPoint(innerWidth / 2, innerHeight / 2)));
  expect(await centroLivre()).toBe(true);
  await guia.getByText('Tutorial de Necromante',{ exact:true }).click();
  expect(await centroLivre()).toBe(true);
  await expect(guia.locator('h3')).toHaveText('Seta de almas');
  if (isMobile) {
    const atalhos = page.locator('.atalhos-jornada');
    await atalhos.getByRole('button',{ name:'Expandir atalhos' }).tap();
    await expect(guia).toBeHidden();
    await atalhos.getByRole('button',{ name:'Habilidades' }).tap();
    await page.locator('dialog.mochila[open] .modal-fechar').tap();
    await expect(guia.locator('h3')).toBeVisible();
    await expect(guia.locator('h3')).toHaveText('Seta de almas');
  }
  await expect(page.getByTestId('habilidade-dardo_funesto')).toHaveClass(/guia-alvo/);
  if (isMobile) await page.getByTestId('alvo').tap();
  else await page.keyboard.press('q');
  await expect(guia).toContainText('Definhando');
  await guia.getByText('Próximo').click();
  await expect(guia.locator('h3')).toHaveText('Colheita');
  await expect(page.getByTestId('habilidade-ceifa_de_almas')).toHaveClass(/guia-alvo/);
  await guia.getByText('Simular').click();
  const treino = page.locator('dialog.previa-golpe[open]');
  await expect(treino.locator('.titulo-golpe')).toContainText('Colheita',{ timeout:45000 });
  await treino.locator('.modal-fechar').click();
  await expect(guia.locator('h3')).toHaveText('Colheita');
  await guia.getByText('Voltar').click();
  await expect(guia.locator('h3')).toHaveText('Seta de almas');
  await guia.getByText('Pular').click();
  await expect(page.locator('.guia-alvo')).toHaveCount(0);
});

test('Druida acompanha as duas transformações e a saída pelo estado da partida', async ({ page, isMobile }) => {
  await page.goto('/?jogo=campanha&slot=0&classe=aventureiro');
  const guia = page.locator('.guia-partida');
  await expect(guia).toBeVisible({ timeout:45000 });
  await guia.getByText('Tutorial de Druida',{ exact:true }).click();
  for (const animal of ['lobo','urso']) {
    if (animal === 'urso') await guia.getByText('Próximo').click();
    const forma = page.getByTestId('habilidade-forma_' + animal);
    await expect(forma).toHaveClass(/guia-alvo/);
    const usar = () => isMobile ? forma.tap() : forma.click();
    await usar();
    await expect(guia).toHaveAttribute('data-passo','3');
    await usar();
    await expect(guia).toHaveAttribute('data-passo','fim');
    await expect(guia.getByText('Repetir')).toBeVisible();
  }
});

test('arquivo no menu, links para aulas e simulação sem entrar na partida', async ({ page }) => {
  await page.goto('/?jogar=1');
  await page.getByRole('button',{ name:/Tutoriais e updates/ }).click();
  const central = page.locator('.central-guias[open]');
  await central.getByLabel('Filtrar updates').selectOption('mago');
  await expect(central.locator('[data-nota="mago-terrenos"]')).toBeVisible();
  await expect(central.locator('[data-nota="ficha-previa"]')).toHaveCount(0);
  await central.locator('[data-nota="mago-terrenos"] button').click();
  const forja = central.locator('[data-licao="forja"].em-foco');
  await expect(forja).toBeInViewport();
  await forja.getByText('Simular').click();
  const treino = page.locator('dialog.previa-golpe[open]');
  await expect(treino.locator('.titulo-golpe')).toContainText('Forja de Auras',{ timeout:45000 });
  await treino.locator('.modal-fechar').click();
  await forja.getByText('Voltar aos updates').click();
  await central.getByLabel('Filtrar updates').selectOption('jogo');
  await central.locator('[data-nota="ficha-previa"] button').click();
  await expect(central.locator('[data-licao="ficha"].em-foco')).toBeInViewport();
});

test('guia na partida, troca de classe, pular e desativar sem silenciar notas', async ({ page }) => {
  test.setTimeout(150000);
  const entrar = async (classe: string) => {
    await page.goto('/?jogo=campanha&slot=0&classe=' + classe);
    await expect(page.locator('.guia-partida')).toBeVisible({ timeout:45000 });
  };
  const guia = page.locator('.guia-partida');
  await entrar('mago');
  await expect(guia).toContainText('Global');
  await expect(guia).not.toContainText('Arqueiro');
  await guia.getByLabel('Recolher painel').click();
  await expect(guia.locator('.guia-resumo')).toBeHidden();
  await guia.getByLabel('Retomar').click();
  await guia.locator('.guia-nota').filter({ hasText:'Forja' }).click();
  await expect(page.getByTestId('habilidade-forja_de_auras')).toHaveClass(/guia-alvo/);
  await guia.getByText('Pular').click();
  await expect(page.locator('.guia-alvo')).toHaveCount(0);
  await entrar('arqueiro');
  await expect(guia).not.toContainText('Global');
  await expect(guia).not.toContainText('Mago');
  await guia.getByText('Tutorial do jogo').click();
  await expect(page.getByTestId('movimento-classe-0')).toHaveClass(/guia-alvo/);
  await guia.getByText('Próximo').click();
  await guia.getByText('Próximo').click();
  await page.locator('.botao-mochila.guia-alvo').click();
  await page.locator('[data-chave="aba-habilidades"].guia-alvo').click();
  await expect(page.locator('dialog.mochila[open] .guia-alvo')).toBeVisible();
  await page.locator('dialog.mochila[open] .modal-fechar').click();
  await guia.getByText('Não exibir mais tutoriais').click();
  await entrar('alquimista');
  await expect(guia).toContainText('Alquimista');
  await expect(guia).not.toContainText('Tutorial de Alquimista');
  await guia.getByText('Pular').click();
  await page.locator('.botao-pausa').click();
  await page.locator('.pausa [data-chave="tutoriais"]').click();
  const central = page.locator('.central-guias[open]');
  await central.getByText('Personagem',{ exact:true }).click();
  await expect(central.getByLabel('Escolher personagem')).toHaveValue('alquimista');
  await central.locator('[data-licao="mistura"]').getByText('Mostrar no jogo').click();
  await expect(page.getByTestId('habilidade-circulo_petrificacao')).toHaveClass(/guia-alvo/);
  await page.getByTestId('habilidade-circulo_petrificacao').click();
  await expect(page.getByTestId('habilidade-circulo_refracao')).toHaveClass(/guia-alvo/);
  await page.getByTestId('habilidade-circulo_refracao').click();
  await expect(page.getByTestId('habilidade-circulo_petrificacao')).toHaveClass(/guia-alvo/);
});
