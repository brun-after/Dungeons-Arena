import { expect, test } from '@playwright/test';

test('Próximo exige cada ação do menu e a bancada ensina as fusões sem gastar itens', async ({ page, isMobile }) => {
  test.setTimeout(180000);
  await page.goto('/?jogo=campanha&slot=0&classe=mago');
  const guia = page.locator('.guia-partida');
  const proximo = guia.getByText('Próximo',{ exact:true });
  const alerta = guia.locator('.guia-aviso');
  const legenda = page.locator('.guia-legenda');
  const mochila = page.locator('dialog.mochila[open]');
  const alvo = async (seletor: string) => {
    const b = page.locator(seletor + '.guia-alvo');
    await expect(b).toBeVisible();
    await expect(legenda).toBeVisible();
    if (isMobile) await b.tap();
    else await b.click();
  };
  const chave = (id: string) => alvo('[data-chave="' + id + '"]');
  const bloqueado = async (nome: string) => {
    await proximo.click();
    await expect(alerta).toContainText(nome);
    await expect(legenda).toBeVisible();
  };
  await guia.getByText('Tutorial do jogo',{ exact:true }).click({ timeout:45000 });
  await proximo.click();
  await proximo.click();
  await expect(guia).toContainText('Acerte a placa e o corpo');
  await proximo.click();
  await expect(guia).toContainText('Abra a guarda dos veteranos');
  await proximo.click();
  await bloqueado('Menu');
  await alvo('.botao-mochila');
  await bloqueado('Habilidades');
  await chave('aba-habilidades');
  await bloqueado('Abrir carta');
  await alvo('.abrir-carta');
  await bloqueado('Ver em ação');
  await alvo('.ver-golpe');
  await page.locator('dialog.previa-golpe[open] .modal-fechar').click();
  await proximo.click();
  await chave('aba-ficha');
  await bloqueado('?');
  await alvo('.botao-dica');
  await proximo.click();
  await expect(guia).toContainText('Maestria de Classe');
  await chave('aba-habilidades');
  if (!await mochila.locator('.maestria-classe').count()) await alvo('.abrir-carta');
  await expect(mochila.locator('.maestria-classe')).toBeVisible();
  await proximo.click();
  await chave('aba-itens');
  await bloqueado('Equipamentos');
  await chave('secao-equipamentos');
  await proximo.click();
  await chave('aba-alquimia');
  await bloqueado('Habilidade');
  await chave('criar-Magias');
  await proximo.click();
  const mesa = mochila.locator('.guia-bancada');
  await expect(mesa).toBeVisible();
  await expect(mochila.locator('.oficina')).toHaveCount(0);
  await expect(mochila.locator('[data-chave="transmutar"]:visible')).toHaveCount(0);
  await chave('orbe-projetil_fogo');
  await bloqueado('Filactério');
  await chave('peca-filacterio_rachado');
  await expect(mesa.locator('.nome-fusao')).toBeVisible();
  for (const id of ['orbe-explosao_raio','orbe-feixe_gelo','peca-runa_fogo','conferir-risco']) {
    await proximo.click();
    await chave(id);
  }
  await expect(guia).toContainText('dois ciclos');
  await proximo.click();
  await chave('trocar-objetivo');
  await chave('criar-Poções');
  await chave('filtro-preparo');
  await expect(mochila.locator('.oficina')).toHaveCount(0);
  await proximo.click();
  await expect(guia).toContainText('Volte quando quiser');
  await alvo('.modal-fechar');
  await guia.getByText('Pular').click();
  await expect(legenda).toHaveCount(0);
  await expect(page.locator('.guia-alvo')).toHaveCount(0);
});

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

test('o update do voo leva aos três controles de Descarga do Mago', async ({ page, isMobile }) => {
  await page.goto('/?jogo=campanha&slot=0&classe=mago');
  const guia = page.locator('.guia-partida');
  const nota = guia.locator('.guia-nota').filter({ hasText:'prolongar o voo' });
  await expect(nota).toBeVisible({ timeout:45000 });
  if (isMobile) await nota.tap();
  else await nota.click();
  for (const [indice, titulo, comando] of [
    [0,'Solte a Descarga no ar','Shift para decolar e Shift de novo com 100%'],
    [2,'Descarregue à distância','aperte X'],
    [1,'Mire a Descarga com o básico','V duas vezes, depois ataque básico'],
  ] as const) {
    await expect(guia.locator('h3')).toHaveText(titulo);
    await expect(guia).toContainText(comando);
    await expect(page.getByTestId('movimento-classe-' + String(indice))).toHaveClass(/guia-alvo/);
    if (indice !== 1) await guia.getByText('Próximo').click();
  }
  await expect(guia).toContainText('2,5 s');
  await guia.getByText('Próximo').click();
  await expect(guia).toContainText('V duas vezes, depois Shift duas vezes');
  await expect(page.getByTestId('movimento-classe-1')).toHaveClass(/guia-alvo/);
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
