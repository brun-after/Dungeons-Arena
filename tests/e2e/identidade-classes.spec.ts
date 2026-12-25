// Marco 22 (23/10/2026, D-089): as classes mostram a sua identidade em jogo.
import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import type { RegistroProgresso } from '../../src/save/esquema';

test('o Arqueiro começa com a Mira firme no HUD', async ({ page }) => {
  await page.goto('/?jogo=campanha&slot=1&dificuldade=normal&classe=arqueiro');
  const barra = page.locator('.barra.classe[data-tipo="mira"]');
  await expect(barra).toBeVisible({ timeout: 30000 });
  await expect(barra).toHaveAttribute('data-cheia', 'true', { timeout: 15000 });
  await expect(barra).toHaveAttribute('aria-label', /Mira firme/);
});

test('o Mago inicia com o Ciclone e pode equipar e guiar a Lança aprendida', async ({ page, isMobile }) => {
  test.setTimeout(150000);
  await page.goto('/?jogo=campanha&slot=1&dificuldade=normal&classe=mago&diag=1');
  await expect(page.getByTestId('habilidade-forja_de_auras')).toBeVisible({ timeout:30000 });
  await expect(page.getByTestId('habilidade-olho_do_ciclone')).toBeVisible();
  await expect(page.locator('.botao-atributos')).toBeHidden();
  await page.getByRole('button', { name: 'Salvar e voltar aos slots' }).click();
  const download = page.waitForEvent('download');
  await page.locator('[data-slot="1"]').getByRole('button', { name:'Exportar' }).click();
  const salvo = JSON.parse(await readFile(await (await download).path(),'utf8')) as { registro: RegistroProgresso };
  const j = salvo.registro.estado.entidades.find(e => e.bolsa);
  if (!j?.bolsa) throw Error('Mago ausente');
  j.bolsa.conhecidas.push({ id:'lanca_errante', rank:1, caminhos:[] });
  j.habilidades[1] = j.bolsa.barra[1] = 'lanca_errante';
  j.nivel = 2;
  j.bolsa.pontosAtributo = 1;
  j.bolsa.pontosHabilidade = 1;
  await page.locator('[data-slot="2"] input[type="file"]').setInputFiles({
    name:'mago.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(salvo)),
  });
  await expect(page.locator('[data-slot="2"]').getByRole('button', { name:'Exportar' })).toBeVisible();
  await page.goto('/?jogo=campanha&slot=2&diag=1');
  const seta = page.getByRole('button', { name:'Abrir a ficha para distribuir pontos de atributo' });
  await expect(seta).toBeVisible({ timeout:30000 });
  await expect(page.locator('.preparando-cena')).toHaveCount(0, { timeout:30000 });
  await expect(seta).toBeInViewport();
  await expect(page.locator('.botao-atributos + .botao-mochila')).toBeVisible();
  if (isMobile) await seta.tap();
  else await seta.click();
  const ficha = page.locator('dialog.mochila[open]');
  await expect(ficha.locator('[data-pontos]')).toHaveAttribute('data-pontos','1');
  await ficha.locator('[data-chave="ponto-inteligencia"]').click();
  await ficha.locator('[data-chave="aplicar-todos"]').click();
  await expect(ficha.locator('[data-pontos]')).toHaveAttribute('data-pontos','0');
  await ficha.getByRole('button', { name: 'Fechar a mochila' }).click();
  await expect(page.locator('.botao-atributos')).toBeHidden();
  await expect(page.locator('.botao-mochila')).toBeVisible();
  const lanca = page.getByTestId('habilidade-lanca_errante');
  await expect(lanca).toBeVisible({ timeout: 30000 });
  const ativar = () => isMobile ? lanca.tap() : lanca.click();
  await ativar();
  await expect(lanca).toHaveAttribute('data-guia', /^Guiar [123]s$/);
  await ativar();
  await expect(lanca).toHaveAttribute('data-guia', /^Mire [123]s$/);
  await expect(lanca).toHaveAttribute('data-cargas', '5');
  await expect(lanca).not.toHaveAttribute('data-guia', /.+/, { timeout: 40000 });
});

test('o Mago encarna o elemento da magia lançada', async ({ page }) => {
  await page.goto('/?jogo=campanha&slot=2&dificuldade=normal&classe=mago');
  // Marco 40 (D-158): a geral inicial é a Bola de fogo de núcleo (projétil): o Q escolhe o boneco antes.
  await expect(page.getByTestId('habilidade-projetil_fogo')).toBeVisible({ timeout: 30000 });
  const chip = page.locator('.chip-encarnacao');
  await expect(chip).toBeHidden();
  await page.keyboard.press('KeyQ');
  await page.getByTestId('habilidade-projetil_fogo').click();
  await expect(chip).toBeVisible({ timeout: 10000 });
  await expect(chip).toHaveAttribute('data-elemento', 'fogo');
});

// Marco 61 (12/12/2026, D-223): o Aventureiro virou o Druida; o kit inicial são as formas do lobo (tecla 1) e do urso.
test('o Druida chega com as formas do lobo e do urso', async ({ page }) => {
  await page.goto('/?jogo=campanha&slot=3&dificuldade=normal&classe=aventureiro');
  await expect(page.getByTestId('habilidade-forma_lobo')).toBeVisible({ timeout: 30000 });
  await expect(page.getByTestId('habilidade-forma_urso')).toBeVisible();
  await expect(page.locator('.barra.classe')).toBeHidden();
});

test('Alquimista ainda pode atrair a Resina depois que ela gruda e detonar no momento escolhido', async ({ page, isMobile }) => {
  await page.goto('/?jogo=campanha&slot=1&dificuldade=normal&classe=alquimista');
  const resina = page.getByTestId('habilidade-circulo_petrificacao');
  const detonar = page.getByTestId('movimento-classe-2');
  const painel = page.locator('.painel-retorta');
  const usar = () => isMobile ? resina.tap() : page.keyboard.press('Digit1');
  await expect(resina).toBeVisible({ timeout: 30000 });
  await usar();
  await expect(resina).toHaveAttribute('data-legenda','Lançar');
  await usar();
  await expect(painel).toContainText(/Fixada no cenário|Presa em/);
  await expect(resina).toHaveAttribute('data-legenda','Atrair');
  await usar();
  await expect(painel).toContainText(/No chão|Presa em .+Atraída/);
  await expect(detonar).toHaveAttribute('data-retorta','Detonar');
  if (isMobile) await detonar.tap();
  else await page.keyboard.press('KeyX');
  await expect(detonar).toHaveAttribute('data-retorta','');
  await expect(resina).not.toHaveAttribute('data-legenda','Atrair');
});

test('Alquimista prepara o Núcleo Gravitacional e só aquece a Retorta ao beber', async ({ page, isMobile }) => {
  await page.goto('/?jogo=campanha&slot=1&dificuldade=normal&classe=alquimista');
  const barra = page.locator('.barra.classe[data-tipo="pressao"]');
  await expect(barra).toBeVisible({ timeout: 30000 });
  const resina = page.getByTestId('habilidade-circulo_petrificacao');
  const eter = page.getByTestId('habilidade-circulo_refracao');
  const painel = page.locator('.painel-retorta');
  if (isMobile) await resina.tap();
  else await page.keyboard.press('Digit1');
  await expect(resina).toHaveAttribute('data-legenda','Lançar');
  await expect(eter).toHaveAttribute('data-legenda','Misturar');
  await expect(page.getByTestId('movimento-classe-0')).toHaveAttribute('data-retorta','Cancelar');
  if (isMobile) await eter.tap();
  else await page.keyboard.press('Digit2');
  await expect(eter).toHaveAttribute('data-legenda','Lançar');
  await expect(painel).toContainText('Núcleo Gravitacional');
  const v = page.getByTestId('movimento-classe-1');
  await expect(v).toHaveAttribute('data-retorta', 'Beber');
  await expect(barra).toHaveAttribute('data-valor', 'Núcleo Gravitacional · 0%');
  if (isMobile) await v.tap();
  else await page.keyboard.press('KeyV');
  await expect(barra).toHaveAttribute('data-valor', 'Núcleo Gravitacional · 30%', { timeout: 10000 });
  await expect(v).toHaveAttribute('data-retorta', '');
});
