// D-075: estoque garantido, preço crescente e consumo pela mochila em desktop/celular.
import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import type { RegistroProgresso } from '../../src/save/esquema';
import { novoObjeto } from '../../src/world/objeto-novo';

test('loja mantém tomo a preço fixo e mochila permanece aberta ao trocar equipamentos', async ({ page, isMobile }) => {
  // Duas reaberturas esperam a recarga em tempo de simulação no WebGL por software.
  test.slow();
  await page.goto('./?jogo=campanha&slot=1&diag=1&classe=mago');
  await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/, { timeout: 30000 });
  await page.getByRole('button', { name: 'Salvar e voltar aos slots' }).click();
  const download = page.waitForEvent('download');
  await page.locator('[data-slot="1"]').getByRole('button', { name: 'Exportar' }).click();
  const caminho = await (await download).path();
  if (!caminho) throw new Error('Exportação ausente');
  const salvo = JSON.parse(await readFile(caminho, 'utf8')) as { registro: RegistroProgresso };
  const j = salvo.registro.estado.entidades.find((e) => e.bolsa);
  if (!j?.bolsa) throw new Error('Personagem ausente');
  j.nivel = 2;
  j.bolsa.ouro = 100000;
  j.bolsa.mochila.push({ invId: 'teste-elmo', itemId: 'elmo_ferro', qtd: 1, ref: null }, { invId: 'teste-escudo', itemId: 'escudo_madeira', qtd: 1, ref: null });
  j.bolsa.mochila.push({ invId: 'teste-erva', itemId: 'erva_lunar', qtd: 3, ref: null });
  j.bolsa.proximoInv = 1000;
  salvo.registro.estado.entidades = [j];
  salvo.registro.estado.objetos = [novoObjeto('loja-progresso', 'loja', j.x, j.y, { itens: ['escudo_madeira', 'paves_do_campanario', 'livro_ceifa_de_almas'] })];
  await page.locator('[data-slot="2"] input[type="file"]').setInputFiles({ name: 'loja.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(salvo)) });
  // O change grava no IndexedDB e redesenha o slot de forma assíncrona.
  await expect(page.locator('[data-slot="2"]').getByRole('link', { name: 'Continuar', exact: true })).toBeVisible();
  await page.goto('./?jogo=campanha&slot=2&diag=1');
  await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/, { timeout: 30000 });
  if (isMobile) await page.getByTestId('interagir').click();
  else await page.keyboard.press('KeyE');
  const loja = page.getByRole('dialog', { name: 'Loja' });
  await expect(loja.locator('[data-chave="comprar-aceleracao_mente_comum"]')).toBeVisible();
  // O nível limita o uso, sem impedir a compra antecipada. A vitrine gerada exibe o nível uma só vez.
  const estoque = loja.locator('.estoque-loja');
  await expect(estoque.locator('[data-chave="comprar-escudo_madeira"]')).toHaveAccessibleName(/Requer nível 1$/);
  await expect(estoque.locator('[data-chave="comprar-livro_ceifa_de_almas"]')).toHaveAccessibleName(/Requer nível 5$/);
  await expect(estoque.locator('[data-chave="comprar-paves_do_campanario"]')).toHaveCount(0);
  const escudo = estoque.locator('.linha-item').filter({ has: page.locator('[data-chave="comprar-escudo_madeira"]') });
  await expect(escudo.locator('.nome-item')).toContainText('Requer nível 1');
  await expect(escudo.locator('.nome-item [role="img"]')).toBeVisible();
  await expect(escudo.getByRole('button')).toBeEnabled();
  const peca = loja.locator('.vitrine-loja .nome-item').first();
  await expect(peca).toContainText(/Requer nível \d+/);
  await expect(peca).not.toContainText(' · nv ');
  const tomo = loja.locator('[data-chave="comprar-tomo_potencial"]');
  await expect(tomo).toContainText('10000');
  const arteLoja = loja.locator('.linha-item:has([data-chave="comprar-tomo_potencial"]) .miniatura-loot');
  await expect(arteLoja).toBeVisible();
  const recorte = await arteLoja.evaluate(el => getComputedStyle(el).backgroundPosition);
  await tomo.click();
  await expect(tomo).toContainText('10000');
  await expect(loja.locator('[data-ouro]')).toHaveAttribute('data-ouro', '90000');
  await tomo.click();
  await expect(tomo).toContainText('10000');
  await expect(loja.locator('[data-ouro]')).toHaveAttribute('data-ouro', '80000');
  await loja.getByRole('button', { name: 'Fechar a loja' }).click();
  // A loja não tem prazo: todas as aberturas têm o mesmo ateTick. Cada sessão deve reabrir.
  for (let abertura = 0; abertura < 2; abertura++) {
    await expect(async () => {
      if (isMobile) await page.getByTestId('interagir').click();
      else await page.keyboard.press('KeyE');
      await expect(loja).toBeVisible({ timeout: 500 });
    }).toPass({ intervals: [1000], timeout: 60000 });
    await expect(loja.locator('[data-chave="comprar-tomo_potencial"]')).toBeVisible();
    if (!isMobile && abertura === 0) await page.keyboard.press('Escape');
    else await loja.getByRole('button', { name: 'Fechar a loja' }).click();
    await expect(loja).not.toBeVisible();
  }
  await page.getByRole('button', { name: /Abrir a mochila/ }).click();
  const mochila = page.getByRole('dialog', { name: 'Mochila' });
  await mochila.getByRole('button', { name: 'Itens', exact: true }).click();
  const usarTomo = page.getByRole('button', { name: 'Usar: Tomo do potencial', exact: true });
  const arteMochila = mochila.locator('.linha-item').filter({ has: usarTomo }).locator('.miniatura-loot');
  await expect(arteMochila).toBeVisible();
  await expect(arteMochila).toHaveCSS('background-position', recorte);
  await usarTomo.click();
  if (isMobile) await page.getByRole('button', { name: /Abrir a mochila/ }).click();
  await mochila.getByRole('button', { name: /^Habilidades/ }).click();
  await expect(mochila.locator('[data-pontos-habilidade]')).toHaveAttribute('data-pontos-habilidade', '1');
  await expect(page.locator('.barra-consumiveis [data-item="tomo_potencial"]')).toHaveCount(0);
  await mochila.getByRole('button', { name: 'Itens', exact: true }).click();
  // Soltar fica disponível ao entrar em Itens, sem abrir os controles de ordenação.
  await expect(mochila.locator('.ordem-item')).toHaveCount(0);
  const erva = mochila.locator('.linha-item').filter({ has: page.locator('[data-chave="soltar-teste-erva"]') });
  await expect(erva.locator('.qtd-item')).toHaveText('×3');
  await expect(erva.locator('.comparacao-equipamento')).toHaveCount(0);
  await erva.getByRole('button', { name: /^Soltar 1:/ }).click();
  await expect(erva.locator('.qtd-item')).toHaveText('×2');
  await erva.getByRole('button', { name: /^Soltar pilha:/ }).click();
  await expect(erva).toHaveCount(0);
  await expect(mochila.locator('[data-chave="inv-teste-elmo"]')).toBeEnabled();
  const linha = (id: string) => mochila.locator('.linha-item').filter({ has: page.locator(`[data-chave="inv-teste-${id}"]`) });
  await expect(linha('elmo').getByRole('img', { name: 'Melhor que o equipado' })).toBeVisible();
  await mochila.locator('[data-chave="inv-teste-elmo"]').click();
  await expect(mochila).toBeVisible();
  await mochila.getByRole('button', { name: 'Equipamentos', exact: true }).click();
  await expect(mochila.locator('[data-chave="slot-cabeca"]')).toBeVisible();
  await expect(linha('escudo').getByRole('img', { name: 'Melhor que o equipado' })).toBeVisible();
  await expect(mochila.locator('.slots .comparacao-equipamento')).toHaveCount(0);
  await mochila.locator('[data-chave="inv-teste-escudo"]').click();
  await expect(mochila).toBeVisible();
  await expect(mochila.locator('[data-chave="slot-arma_secundaria"]')).toBeVisible();
  await mochila.locator('[data-chave="slot-cabeca"]').click();
  await expect(mochila).toBeVisible();
  await expect(mochila.getByRole('button', { name: 'Equipar: Elmo de ferro', exact: true })).toBeVisible();
  await expect(mochila.getByRole('button', { name: /^Soltar pilha: Elmo de ferro/ })).toHaveCount(0);
  await mochila.getByRole('button', { name: 'Soltar 1: Elmo de ferro', exact: true }).click();
  await expect(mochila).toBeVisible();
  await expect(mochila.getByRole('button', { name: 'Equipar: Elmo de ferro', exact: true })).toHaveCount(0);
  // O item não volta automaticamente enquanto o dono está parado, e é persistido no chão.
  await mochila.getByRole('button', { name: 'Fechar a mochila' }).click();
  await page.getByRole('button', { name: 'Salvar e voltar aos slots' }).click();
  const exportado = page.waitForEvent('download');
  await page.locator('[data-slot="2"]').getByRole('button', { name: 'Exportar' }).click();
  const arquivo = await (await exportado).path();
  if (!arquivo) throw new Error('Exportação ausente');
  const registro = JSON.parse(await readFile(arquivo, 'utf8')) as { registro: RegistroProgresso };
  expect(registro.registro.estado.objetos.filter(o => o.itemId === 'erva_lunar').map(o => o.valor).sort()).toEqual([1, 2]);
  expect(registro.registro.estado.objetos.some((o) => o.itemId === 'elmo_ferro' && o.valor === 1)).toBe(true);
});
