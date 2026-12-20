import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import type { RegistroProgresso } from '../../src/save/esquema';

test.skip(({ isMobile }) => isMobile, 'só desktop');

test('Monstruário mostra as técnicas de Filo e o general só após derrotar a espécie', async ({ page }) => {
  await page.goto('./?jogo=campanha&slot=1&diag=1&classe=mago');
  await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/);
  await page.getByRole('button', { name: 'Salvar e voltar aos slots' }).click();
  const download = page.waitForEvent('download');
  await page.locator('[data-slot="1"]').getByRole('button', { name: 'Exportar' }).click();
  const salvo = JSON.parse(await readFile(await (await download).path(), 'utf8')) as { registro: RegistroProgresso };
  const bolsa = salvo.registro.estado.entidades.find(e => e.bolsa)?.bolsa;
  if (!bolsa) throw new Error('Personagem ausente');
  bolsa.encontros = { slime: { nivel: 20, general: 0, mortes: 2 } };
  const tecnicas = [
    ['ignarea', 'ticaozinho', '30%'], ['fulguria', 'bobinadora', '1,25 s'], ['umbralia', 'breuzinho', 'fragmento'],
    ['litia', 'obelisco_vigia', 'passagem verde'], ['halonia', 'candelinha', 'revelam teias'],
  ] as const;
  bolsa.diario = ['criatura:goblin', ...[...tecnicas.map(t => t[1]), 'slime'].flatMap(id => [`criatura:${id}`, `criatura:${id}:caiu`])];
  await page.locator('[data-slot="2"] input[type="file"]').setInputFiles({
    name: 'monstruario.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(salvo)),
  });
  await expect(page.locator('[data-slot="2"]').getByRole('button', { name: 'Exportar' })).toBeVisible();
  await page.goto('./?jogo=campanha&slot=2&diag=1');
  await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/);
  await page.keyboard.press('KeyI');
  const mochila = page.getByRole('dialog', { name: 'Mochila' });
  await mochila.getByRole('button', { name: 'Diário' }).click();
  await mochila.getByRole('button', { name: 'Monstruário', exact: true }).click();
  for (const [dimensao, id, texto] of tecnicas) {
    await mochila.locator(`.grupo-monstruario[data-dimensao="${dimensao}"] > summary`).click();
    const ficha = mochila.locator(`.pagina-monstro[data-entrada="criatura:${id}"]`);
    await expect(ficha.locator('.tecnica-monstro')).toContainText(texto);
    await expect(ficha.locator('.dica-monstro')).toBeVisible();
  }
  await expect(mochila.locator('.pagina-monstro[data-entrada="criatura:goblin"]')).toContainText('Derrote uma');
  await expect(mochila.locator('.pagina-monstro[data-entrada="criatura:goblin"] .general-monstro')).toHaveCount(0);
  await mochila.locator('.grupo-monstruario[data-dimensao="putrevia"] > summary').click();
  const slime = mochila.locator('.pagina-monstro[data-entrada="criatura:slime"]');
  await expect(slime.locator('.mortes-especie')).toHaveText('Mortes causadas por esta espécie · 2');
  await expect(slime.locator('.golpes-avistados')).toContainText('visto até o nível 20');
  await expect(slime.locator('[data-chave$="-campo_veneno"]')).toHaveCount(1);
  const general = mochila.locator('.pagina-monstro[data-entrada="criatura:slime"] .general-monstro');
  await expect(general.locator('summary')).toContainText('Gosma Colossal');
  await general.locator('summary').click();
  await expect(general).toContainText('Gruta das Três Luas');
});

// Marco 18 (D-068, D-070): o "?" de cada atributo explica com os números do personagem; o diário lista o que falta.
test('ficha: a dica rápida do atributo e a aba Diário', async ({ page }) => {
  const erros: string[] = [];
  page.on('pageerror', (e) => erros.push(e.message));
  await page.goto('./?jogo=campanha&slot=1&diag=1&classe=aventureiro');
  await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/);
  await page.keyboard.press('KeyI');
  const mochila = page.getByRole('dialog', { name: 'Mochila' });
  await mochila.getByRole('button', { name: 'Ficha', exact: true }).click();
  await mochila.locator('[data-chave="dica-inteligencia"]').click();
  const dica = mochila.locator('.dica-atributo');
  await expect(dica).toBeVisible();
  // Marco 39 (D-148): a Inteligência enche os estilos (o dano vem do poder base); a ficha mostra os dois radares.
  await expect(dica).toContainText('pentagrama');
  await expect(mochila.locator('.radar-estilos')).toHaveCount(2);
  await expect(mochila.locator('.lista-estilos li[data-estilo]')).toHaveCount(5);
  await expect(dica).toContainText('Estudo de habilidades');
  await mochila.locator('[data-chave="dica-sabedoria"]').click();
  await expect(dica).toContainText('Armadilhas');
  await mochila.getByRole('button', { name: 'Diário' }).click();
  await expect(mochila.getByText(/Descobertas: \d+ de \d+/)).toBeVisible();
  await expect(mochila.locator('.missao')).toHaveCount(0);
  await mochila.getByRole('button', { name: 'Descobertas', exact: true }).click();
  await expect(mochila.locator('.grupo-diario[data-tipo="reacao"] summary')).toContainText('Reações');
  await mochila.getByRole('button', { name: 'Início', exact: true }).click();
  await mochila.getByRole('button', { name: 'Desafios do personagem' }).click();
  await expect(mochila.locator('.missao')).toHaveCount(4);
  expect(erros).toEqual([]);
});

// D-075: fluxo público de importação, consumo na mochila, escolha de evolução e persistência.
test('progressão: acelerar estudo por item, consumir tomo e escolher evolução por essência', async ({ page }) => {
  test.setTimeout(150000);
  const erros: string[] = [];
  page.on('pageerror', (e) => erros.push(e.message));
  await page.goto('./?jogo=campanha&slot=1&diag=1&classe=mago');
  await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/);
  await page.getByRole('button', { name: 'Salvar e voltar aos slots' }).click();
  const download = page.waitForEvent('download');
  await page.locator('[data-slot="1"]').getByRole('button', { name: 'Exportar' }).click();
  const arquivo = await (await download).path();
  if (!arquivo) throw new Error('save não exportado');
  const salvo = JSON.parse(await readFile(arquivo, 'utf8')) as { formato: string; registro: RegistroProgresso };
  const j = salvo.registro.estado.entidades.find(e => e.bolsa);
  if (!j?.bolsa) throw new Error('personagem ausente');
  j.nivel = 20;
  j.bolsa.pontosHabilidade = 3;
  // Estudo curto para testar conclusão sem aguardar minutos de tempo real.
  // Marco 24 (D-094): a Seta arcana (marco 40: o Dardo voltaico) é geral; o estudo só aparece para a geral que um livro liberou.
  j.bolsa.liberadas = [...(j.bolsa.liberadas ?? []), 'projetil_raio'];
  j.bolsa.estudo = { id: 'projetil_raio', totalTicks: 18000, restanteTicks: 18000, aceleracoes: 0, velocidade12: 12, fracao12: 0 };
  const bola = j.bolsa.conhecidas.find(h => h.id === 'projetil_fogo');
  if (!bola) throw new Error('Bola de fogo ausente');
  bola.rank = 2;
  j.bolsa.mochila.push(
    { invId: 'teste-acelerador', itemId: 'aceleracao_mente_rara', qtd: 2, ref: null },
    { invId: 'teste-tomo', itemId: 'tomo_potencial', qtd: 1, ref: null },
    { invId: 'teste-essencia', itemId: 'essencia_fogo', qtd: 1, ref: null },
  );
  j.bolsa.proximoInv = 100;
  await page.locator('[data-slot="2"] input[type="file"]').setInputFiles({
    name: 'personagem-progressao.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(salvo)),
  });
  await expect(page.locator('[data-slot="2"]').getByRole('button', { name: 'Exportar' })).toBeVisible();
  await page.goto('./?jogo=campanha&slot=2&diag=1');
  await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/);
  await page.keyboard.press('KeyI');
  const mochila = page.getByRole('dialog', { name: 'Mochila' });
  await mochila.getByRole('button', { name: 'Itens', exact: true }).click();
  // Marco 25 (D-103): a rara corta metade do tempo total do estudo (sobra uma; a segunda concluiria).
  await mochila.locator('[data-chave="inv-teste-acelerador"]').click();
  await mochila.locator('[data-chave="inv-teste-tomo"]').click();
  await mochila.getByRole('button', { name: /^Habilidades/ }).click();
  await expect(mochila.getByText(/cortar o tempo do estudo/)).toBeVisible();
  await expect(mochila.locator('[data-pontos-habilidade]')).toHaveAttribute('data-pontos-habilidade', '4');
  await expect(mochila.locator('[data-chave^="acelerar-"]')).toHaveCount(0);
  await mochila.getByRole('button', { name: 'Itens', exact: true }).click();
  await mochila.locator('[data-chave="inv-teste-essencia"]').click();
  await expect(mochila.getByText('Escolha uma habilidade compatível', { exact: false })).toBeVisible();
  const escolha = mochila.locator('[data-habilidade="projetil_fogo"]');
  if (await escolha.locator('.abrir-carta').getAttribute('aria-expanded') === 'false') await escolha.locator('.abrir-carta').click();
  await mochila.locator('[data-chave="caminho-projetil_fogo-eficiente-teste-essencia"]').click();
  await mochila.locator('[data-chave="confirmar-eficiente"]').click();
  await expect(mochila.locator('[data-habilidade="projetil_fogo"]')).toContainText('Eficiente');
  await expect(mochila.locator('[data-pontos-habilidade]')).toHaveAttribute('data-pontos-habilidade', '4');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Salvar e voltar aos slots' }).click();
  const downloadFinal = page.waitForEvent('download');
  await page.locator('[data-slot="2"]').getByRole('button', { name: 'Exportar' }).click();
  const caminhoFinal = await (await downloadFinal).path();
  if (!caminhoFinal) throw new Error('save não exportado');
  const final = JSON.parse(await readFile(caminhoFinal, 'utf8')) as typeof salvo;
  const b = final.registro.estado.entidades.find(e => e.bolsa)?.bolsa;
  if (!b?.estudo) throw new Error('estudo não persistido');
  // Metade das 18 000 cortada; o estudo seguiu andando enquanto se jogava.
  expect(b.estudo.restanteTicks).toBeLessThanOrEqual(9000);
  expect(b.estudo.restanteTicks).toBeGreaterThan(7000);
  expect(b.estudo.velocidade12).toBe(12);
  expect(b.pontosHabilidade).toBe(4);
  expect(b.ranksPorItens).toBe(1);
  expect(b.conhecidas.find(h => h.id === 'projetil_fogo')?.caminhos).toContain('eficiente');
  b.estudo.restanteTicks = 60;
  await page.locator('[data-slot="3"] input[type="file"]').setInputFiles({
    name: 'estudo-curto.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(final)),
  });
  await expect(page.locator('[data-slot="3"]').getByRole('button', { name: 'Exportar' })).toBeVisible();
  await page.goto('./?jogo=campanha&slot=3&diag=1');
  await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/);
  await page.keyboard.press('KeyI');
  await mochila.getByRole('button', { name: /^Habilidades/ }).click();
  await expect(mochila.locator('[data-habilidade="projetil_fogo"]')).toContainText('Eficiente');
  await expect(mochila.locator('[data-estudo-restante="projetil_raio"]')).toHaveCount(0, { timeout: 30000 });
  // As teclas 1 e 2 são de classe: a geral estudada entra na primeira geral livre (a 4) e o botão a leva para a 5.
  await expect(mochila.locator('[data-tecla="4"]')).toContainText('Dardo voltaico');
  await mochila.locator('[data-chave="abrir-projetil_raio"]').click();
  await mochila.locator('[data-chave="tecla-projetil_raio-4"]').click();
  await expect(mochila.locator('[data-tecla="5"]')).toContainText('Dardo voltaico');
  expect(erros).toEqual([]);
});

test('ficha guarda prévias por linha, cancela ou confirma o conjunto e inicia estudo pela mochila', async ({ page }) => {
  test.setTimeout(150000);
  await page.goto('./?jogo=campanha&slot=1&diag=1&classe=mago');
  await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/, { timeout:30000 });
  await page.getByRole('button',{name:'Salvar e voltar aos slots'}).click();
  const download = page.waitForEvent('download');
  await page.locator('[data-slot="1"]').getByRole('button',{name:'Exportar'}).click();
  const salvo = JSON.parse(await readFile(await (await download).path(),'utf8')) as { registro: RegistroProgresso };
  const j = salvo.registro.estado.entidades.find(e=>e.bolsa);
  if (!j?.bolsa) throw new Error('Personagem ausente');
  j.nivel = 20;
  j.bolsa.pontosAtributo = 4;
  j.bolsa.pontosHabilidade = 2;
  j.bolsa.mochila.push({ invId:'livro-teste', itemId:'livro_raro', qtd:1, ref:'projetil_raio' });
  await page.locator('[data-slot="2"] input[type="file"]').setInputFiles({
    name:'livro.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(salvo)),
  });
  await expect(page.locator('[data-slot="2"]').getByRole('button',{name:'Exportar'})).toBeVisible();
  await page.goto('./?jogo=campanha&slot=2&diag=1');
  await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/, { timeout:30000 });
  await page.keyboard.press('KeyG');
  const m = page.locator('dialog.mochila[open]');
  const botao = (chave:string)=>m.locator('[data-chave="' + chave + '"]');
  const pontos = m.locator('[data-pontos]');
  // Leia na mesma tarefa do clique, antes do próximo tick da campanha.
  const confirmar = (chave: string) => botao(chave).evaluate(el => {
    if (!(el instanceof HTMLButtonElement)) throw new Error('Botão de confirmação ausente');
    const ficha = el.closest('dialog');
    el.click();
    return {
      saldo: ficha?.querySelector('[data-pontos]')?.textContent,
      bloqueado: ficha?.querySelector<HTMLButtonElement>('[data-chave="ponto-destreza"]')?.disabled,
    };
  });
  await botao('ponto-inteligencia').click();
  await botao('ponto-inteligencia').click();
  await botao('ponto-destreza').click();
  await botao('ponto-destreza').click();
  await expect(pontos).toHaveAttribute('data-pontos','4');
  await expect(botao('ponto-destreza')).toBeDisabled();
  await botao('cancelar-destreza').click();
  await expect(botao('aplicar-todos')).toHaveText('Confirmar tudo (2)');
  await botao('ponto-destreza').click();
  expect(await confirmar('confirmar-inteligencia')).toEqual({ saldo: '1 ponto livre · Confirmando…', bloqueado: true });
  await expect(pontos).toHaveAttribute('data-pontos','2');
  await expect(botao('aplicar-todos')).toHaveText('Confirmar tudo (1)');
  await botao('cancelar-todos').click();
  await botao('ponto-inteligencia').click();
  await botao('ponto-destreza').click();
  expect(await confirmar('aplicar-todos')).toEqual({ saldo: '0 pontos livres · Confirmando…', bloqueado: true });
  await expect(pontos).toHaveAttribute('data-pontos','0');
  await page.keyboard.press('KeyB');
  await expect(botao('inv-livro-teste-extra')).toHaveText('Liberar para depois');
  await botao('inv-livro-teste').click();
  await expect(m.locator('[data-estudo-restante="projetil_raio"]')).toBeVisible();
  await expect(botao('inv-livro-teste')).toHaveCount(0);
});
