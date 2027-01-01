import { readFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { pararNaPorta, usarPorta } from './porta';

async function abrir(page: Page) {
  const erros: string[] = [];
  page.on('pageerror', (e) => erros.push(e.message));
  await page.goto('./?jogo=campanha&slot=1&diag=1&classe=aventureiro');
  const diag = page.locator('#diag');
  await expect(diag).toHaveAttribute('data-celula', /^\d+,\d+$/, { timeout: 30000 });
  return { diag, erros };
}

async function ler(diag: Locator, atributo: 'celula' | 'tela' | 'pos'): Promise<[number, number]> {
  const valor = (await diag.getAttribute(`data-${atributo}`)) ?? '0,0';
  const [a = 0, b = 0] = valor.split(',').map(Number);
  return [a, b];
}

/**
 * Marco 31 (31/10/2026, D-130): o ponto da tela no centro da célula (x, y), no isométrico com zoom 1, a partir do centro
 * da célula do jogador na tela (`data-grade`).
 */
async function telaDaCelula(diag: Locator, x: number, y: number): Promise<{ x: number; y: number }> {
  const [cx, cy] = await ler(diag, 'celula');
  const [gx = 0, gy = 0] = ((await diag.getAttribute('data-grade')) ?? '').split(',').map(Number);
  const k = 48 * Math.SQRT1_2;
  const dx = x - cx;
  const dy = y - cy;
  return { x: gx + (dx - dy) * k, y: gy + ((dx + dy) * k) / 2 };
}

/** Clica no centro da célula (x, y) do mapa. */
async function clicarCelula(page: Page, diag: Locator, x: number, y: number): Promise<void> {
  const p = await telaDaCelula(diag, x, y);
  await page.mouse.click(p.x, p.y);
}

/** Espera o jogador e a câmera pararem (célula e posição na tela iguais em duas leituras), ou `ou` acontecer. */
async function esperarParado(page: Page, diag: Locator, ou: () => Promise<boolean> = () => Promise.resolve(false)) {
  // O diagnóstico já tem coordenadas enquanto a entrada ainda pode interceptar o clique no mapa.
  await expect(page.locator('.preparando-cena')).toHaveCount(0, { timeout: 30_000 });
  await expect
    .poll(
      async () => {
        const antes = `${await diag.getAttribute('data-celula')}|${await diag.getAttribute('data-tela')}`;
        await page.waitForTimeout(400);
        const depois = `${await diag.getAttribute('data-celula')}|${await diag.getAttribute('data-tela')}`;
        return antes === depois || (await ou());
      },
      { timeout: 15_000 },
    )
    .toBe(true);
}

async function centro(locator: Locator) {
  const caixa = await locator.boundingBox();
  if (!caixa) throw new Error('elemento sem caixa');
  return { x: caixa.x + caixa.width / 2, y: caixa.y + caixa.height / 2 };
}

test.describe('desktop', () => {
  test.skip(({ isMobile }) => isMobile, 'só desktop');

  test('teclado move o jogador e o clique no mapa leva até a célula', async ({ page }) => {
    const { diag, erros } = await abrir(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Salões da entrada');
    const [x0] = await ler(diag, 'celula');

    // Segura D até o jogador andar (sem prazo fixo: o navegador de teste pode estar lento).
    // Checa a cada 50 ms para soltar a tecla logo depois do primeiro passo.
    await page.keyboard.down('d');
    await expect.poll(async () => (await ler(diag, 'celula'))[0], { timeout: 15_000, intervals: [50] }).toBeGreaterThan(x0);
    await page.keyboard.up('d');
    await esperarParado(page, diag);

    const [px, py] = await ler(diag, 'pos');
    // Zoom inicial 1. Clica no centro da célula (3,3) da sala inicial: livre (longe do boneco de treino, que
    // seleciona alvo em vez de andar) e alcançável de onde o jogador estiver.
    await clicarCelula(page, diag, 3, 3);
    // Marco 26 (D-104): o caminho é uma reta, sem escadinha — toda posição no trajeto fica rente à linha.
    const trajeto: [number, number][] = [];
    const amostrar = async () => (trajeto.push(await ler(diag, 'pos')), ler(diag, 'celula'));
    await expect.poll(amostrar, { timeout: 15_000, intervals: [30] }).toEqual([3, 3]);
    const desvio = (x: number, y: number) => Math.abs((x - px) * (3 - py) - (y - py) * (3 - px)) / Math.hypot(3 - px, 3 - py);
    expect(Math.max(...trajeto.map(([x, y]) => desvio(x, y)))).toBeLessThan(0.1);
    expect(erros).toEqual([]);
  });

  test('combate: selecionar o boneco, atacar sozinho e lançar habilidade', async ({ page }) => {
    const { diag, erros } = await abrir(page);
    // Anda até (7,8), duas células à esquerda do boneco de treino em (9,8).
    await esperarParado(page, diag);
    await clicarCelula(page, diag, 7, 8);
    await expect.poll(async () => ler(diag, 'celula'), { timeout: 20_000 }).toEqual([7, 8]);
    await esperarParado(page, diag);
    await clicarCelula(page, diag, 9, 8);
    await expect.poll(async () => Number(await diag.getAttribute('data-impactos')), { timeout: 15_000 }).toBeGreaterThan(0);
    await page.keyboard.press('Digit1');
    await expect(page.locator('.log-combate li').first()).toBeVisible();
    expect(erros).toEqual([]);
  });

  test('inimigos da sala B notam o jogador, perseguem e atacam', async ({ page }) => {
    const { diag, erros } = await abrir(page);
    // 25/12/2026: o registro mostra só as últimas seis linhas, e com os quadros lentos do CI uma frase some entre duas
    // leituras. Aqui ele se guarda inteiro. O sinal é a frase, não o nome: o goblin desta fase se chama Fagulheiro.
    const log = page.locator('.log-combate');
    await log.evaluate((el) => {
      new MutationObserver((mudancas) => {
        for (const m of mudancas) for (const linha of m.addedNodes) el.dataset.historico = `${el.dataset.historico ?? ''}\n${linha.textContent ?? ''}`;
      }).observe(el, { childList: true });
    });
    const consta = async (frase: RegExp) => frase.test((await log.getAttribute('data-historico')) ?? '');
    const notou = () => consta(/notou você/);
    // Vai até (16,3) e depois (19,3), perto dos goblins. Eles andam pela sala: conforme o instante do clique, um deles já
    // está no caminho, e o herói o segue até (17,3) depois de menos de 1 s em (16,3), ou sem nem pisar lá.
    await esperarParado(page, diag);
    await clicarCelula(page, diag, 16, 3);
    await expect
      .poll(async () => (await ler(diag, 'celula')).join(',') === '16,3' || (await notou()), { timeout: 20_000, intervals: [50] })
      .toBe(true);
    // Em luta a tela não para, e o clique em (19,3) já não é preciso.
    await esperarParado(page, diag, notou);
    if (!(await notou())) await clicarCelula(page, diag, 19, 3);
    await expect.poll(notou, { timeout: 40_000 }).toBe(true);
    await expect.poll(() => consta(/(acerta|contra) Você/), { timeout: 40_000 }).toBe(true);
    expect(erros).toEqual([]);
  });

  test('mochila: tirar e pôr de volta a arma inicial; Esc fecha e o jogo segue', async ({ page }) => {
    const { diag, erros } = await abrir(page);
    await page.keyboard.press('KeyI');
    const mochila = page.getByRole('dialog', { name: 'Mochila' });
    await expect(mochila).toBeVisible();
    await mochila.getByRole('button', { name: 'Itens', exact: true }).click();
    await mochila.getByRole('button', { name: 'Equipamentos', exact: true }).click();
    await mochila.getByRole('button', { name: /^Tirar: Arma: .*Viagem/ }).click();
    await mochila.getByRole('button', { name: /^Equipar: .*Viagem/ }).click();
    await expect(diag).toHaveAttribute('data-equipados', '1');
    await mochila.getByRole('button', { name: 'Ficha' }).click();
    // Marco 18: o aventureiro começa com Vontade (antes, Força) 13 (a arma de partida não dá atributo).
    await expect(mochila.locator('tr[data-atributo="vontade"]')).toHaveAttribute('data-efetivo', '13');
    await page.keyboard.press('Escape');
    await expect(mochila).toBeHidden();
    // Com o modal fechado, o teclado volta a mover o jogador.
    const [x0] = await ler(diag, 'celula');
    await page.keyboard.down('d');
    await expect.poll(async () => (await ler(diag, 'celula'))[0], { timeout: 15_000, intervals: [50] }).not.toBe(x0);
    await page.keyboard.up('d');
    expect(erros).toEqual([]);
  });

  test('save: tirar a arma, sair pelo Menu, continuar do slot e exportar', async ({ page }) => {
    const { diag, erros } = await abrir(page);
    await page.keyboard.press('KeyI');
    const mochila = page.getByRole('dialog', { name: 'Mochila' });
    await mochila.getByRole('button', { name: 'Itens', exact: true }).click();
    await mochila.getByRole('button', { name: 'Equipamentos', exact: true }).click();
    await mochila.getByRole('button', { name: /^Tirar: Arma: .*Viagem/ }).click();
    await expect(diag).toHaveAttribute('data-equipados', '0');
    await page.keyboard.press('Escape');
    // "Menu" grava e volta para a tela de slots.
    await page.getByRole('button', { name: 'Salvar e voltar aos slots' }).click();
    const slot1 = page.locator('[data-slot="1"]');
    await expect(slot1).toContainText('nível 1 · Salões da entrada');
    const download = page.waitForEvent('download');
    await slot1.getByRole('button', { name: 'Exportar' }).click();
    expect((await download).suggestedFilename()).toBe('dungeons-arena-slot1.json');
    await page.goto('./?jogo=campanha&slot=1&diag=1&classe=aventureiro');
    await expect(page.locator('#diag')).toHaveAttribute('data-equipados', '0');
    expect(erros).toEqual([]);
  });

  test('pesquisa: jogar, terminar o teste, responder e enviar o relatório anônimo', async ({ page }) => {
    const erros: string[] = [];
    page.on('pageerror', (e) => erros.push(e.message));
    await page.goto('./?pesquisa=1&diag=1');
    await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/);
    await page.keyboard.press('KeyQ');
    await page.getByRole('button', { name: 'Terminar teste' }).click();
    const dialogo = page.getByRole('dialog', { name: 'Como foi?' });
    await dialogo.getByRole('button', { name: 'Enviar relatório' }).click();
    await expect(dialogo.getByRole('alert')).toContainText('Responda');
    for (const grupo of ['Quadrado vermelho', 'Linha vermelha', 'Bolinha vermelha']) {
      await dialogo.getByRole('group', { name: new RegExp(grupo) }).getByLabel('Reconheci e tentei desviar').check();
    }
    await dialogo.getByRole('group', { name: /pegar e equipar/ }).getByLabel('Sim').check();
    await dialogo.getByRole('button', { name: 'Enviar relatório' }).click();
    await expect(dialogo.getByRole('alert')).toContainText('consentimento');
    await dialogo.getByRole('checkbox').check();
    await dialogo.getByRole('button', { name: 'Enviar relatório' }).click();
    await expect(dialogo.getByRole('status')).toHaveText('Relatório enviado. Muito obrigado pela ajuda!');
    expect(erros).toEqual([]);
  });

  // Ajuste de 16/10/2026 (D-067): o ofensivo chega armado (chip com o prazo) e só começa em combate.
  test('orbe de efeito: pisar no orbe da sala inicial arma o buff no HUD', async ({ page }) => {
    const { diag, erros } = await abrir(page);
    await esperarParado(page, diag);
    // Orbe de "Fúria" (bonus_dano) em (3,8) na fase 1. 13/12/2026: o clique sai pela projeção (a vista é isométrica).
    await clicarCelula(page, diag, 3, 8);
    await expect(page.locator('.chip-pendente[data-armado="bonus_dano"]')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('.log-combate')).toContainText('Orbe de efeito');
    await expect(page.locator('.log-combate')).toContainText('armado');
    expect(erros).toEqual([]);
  });

  // Marco 9A: loja e baú da sala inicial da fase 1.
  async function irPara(page: Page, diag: Locator, x: number, y: number) {
    await esperarParado(page, diag);
    await clicarCelula(page, diag, x, y);
    await expect.poll(async () => ler(diag, 'celula'), { timeout: 15_000 }).toEqual([x, y]);
  }

  test('loja: comprar uma poção desconta o ouro; reabre na hora; a tecla 7 usa a poção', async ({ page }) => {
    const { diag, erros } = await abrir(page);
    // 17/10/2026: a loja permanece aberta até o jogador fechar; falhas no clique não podem ser ignoradas.
    const mochila = page.getByRole('dialog', { name: 'Mochila' });
    const ouroNaMochila = async (ouro: string) => {
      await page.keyboard.press('KeyI');
      await expect(mochila.locator('.saldo-menu')).toHaveText(ouro + ' de ouro');
      await page.keyboard.press('Escape');
      await expect(mochila).toBeHidden();
    };
    // Loja em (8,3); (7,3) fica ao lado.
    await irPara(page, diag, 7, 3);
    await ouroNaMochila('15');
    await page.keyboard.press('KeyE');
    const loja = page.getByRole('dialog', { name: 'Loja' });
    await loja.getByRole('button', { name: 'Comprar (10): Poção de vida' }).click();
    const log = page.locator('.log-combate');
    await expect(log).toContainText('Comprou Poção de vida por 10 de ouro');
    const fechar = loja.getByRole('button', { name: 'Fechar a loja' });
    await fechar.click();
    await expect(loja).toBeHidden();
    await ouroNaMochila('5');
    // 09/11/2026 (D-144): sem recarga, a loja reabre na hora.
    await page.keyboard.press('KeyE');
    await expect(loja).toBeVisible();
    await fechar.click();
    await expect(loja).toBeHidden();
    // Vida cheia: a poção do atalho 7 (marco 24) é recusada sem gastar (prova que a tecla chegou ao item).
    await page.keyboard.press('Digit7');
    await expect(log).toContainText('Não teria efeito agora');
    expect(erros).toEqual([]);
  });

  test('baú: abrir o baú da sala inicial congela, entrega itens e ouro', async ({ page }) => {
    const { diag, erros } = await abrir(page);
    // Baú em (11,2); (10,2) fica ao lado.
    await irPara(page, diag, 10, 2);
    await page.keyboard.press('KeyE');
    const log = page.locator('.log-combate');
    await expect(log).toContainText('Abrindo o baú');
    await expect(log).toContainText('Baú: Poção de vida, Poção de mana, +25 de ouro', { timeout: 10_000 });
    await page.keyboard.press('KeyI');
    const mochila = page.getByRole('dialog', { name: 'Mochila' });
    await mochila.getByRole('button', { name: 'Itens', exact: true }).click();
    await expect(mochila.locator('.saldo-loja')).toHaveAttribute('data-ouro', '40');
    await expect(mochila.getByText('Poção de mana')).toBeVisible();
    expect(erros).toEqual([]);
  });

  test('invocação: o boss chama lacaios (fase montada no editor)', async ({ page }) => {
    test.setTimeout(150_000);
    const erros: string[] = [];
    page.on('pageerror', (e) => erros.push(e.message));
    await page.goto('./?editor');
    await page.getByRole('button', { name: 'Criar e editar' }).click();
    await expect(page.locator('.status-editor')).toHaveText('1 aviso(s)');
    const caixa = await page.locator('.editor canvas').boundingBox();
    if (!caixa) throw new Error('canvas sem caixa');
    // Mesmo enquadramento do "ajustar" do editor: fase 24×16 centrada, célula de 48 px × zoom.
    const zoom = Math.min(caixa.width / (24 * 48), (caixa.height - 120) / (16 * 48)) * 0.95;
    const tela = (x: number, y: number) => ({
      x: caixa.x + caixa.width / 2 + ((x + 0.5) * 48 - 12 * 48) * zoom,
      y: caixa.y + caixa.height / 2 + ((y + 0.5) * 48 - 8 * 48) * zoom,
    });
    await page.getByRole('button', { name: 'Início do jogador' }).click();
    await page.mouse.click(tela(9, 8).x, tela(9, 8).y);
    await page.getByRole('button', { name: 'Inimigo', exact: true }).click();
    await page.getByLabel('Tipo de inimigo').selectOption('boss');
    await page.mouse.click(tela(13, 8).x, tela(13, 8).y);
    await expect(page.locator('.status-editor')).toHaveText('pronta');
    await page.getByRole('button', { name: 'Testar esta fase' }).click();
    await expect(page).toHaveURL(/jogo=teste/);
    await page.goto(`${page.url()}&diag=1`);
    const diag = page.locator('#diag');
    // Você + o boss + 1 lacaio (marco 15: um por invocação, D-061).
    await expect
      .poll(async () => Number(/entidades (\d+)/.exec((await diag.textContent()) ?? '')?.[1] ?? 0), { timeout: 90_000 })
      .toBeGreaterThanOrEqual(3);
    await expect(page.locator('.log-combate')).toContainText('invocou');
    expect(erros).toEqual([]);
  });

  // Marco 10A-1: porta de saída e troca de fase.
  test('saída: numa fase do editor, pisar na saída conclui a fase e volta ao editor', async ({ page }) => {
    const erros: string[] = [];
    page.on('pageerror', (e) => erros.push(e.message));
    await page.goto('./?editor');
    await page.getByRole('button', { name: 'Criar e editar' }).click();
    const caixa = await page.locator('.editor canvas').boundingBox();
    if (!caixa) throw new Error('canvas sem caixa');
    const zoom = Math.min(caixa.width / (24 * 48), (caixa.height - 120) / (16 * 48)) * 0.95;
    const tela = (x: number, y: number) => ({
      x: caixa.x + caixa.width / 2 + ((x + 0.5) * 48 - 12 * 48) * zoom,
      y: caixa.y + caixa.height / 2 + ((y + 0.5) * 48 - 8 * 48) * zoom,
    });
    await page.getByRole('button', { name: 'Início do jogador' }).click();
    await page.mouse.click(tela(9, 8).x, tela(9, 8).y);
    await page.getByRole('button', { name: 'Saída', exact: true }).click();
    await page.mouse.click(tela(11, 8).x, tela(11, 8).y);
    await page.getByRole('button', { name: 'Testar esta fase' }).click();
    await expect(page).toHaveURL(/jogo=teste/);
    await page.goto(`${page.url()}&diag=1`);
    await expect(page.locator('#diag')).toHaveAttribute('data-celula', '9,8');
    await pararNaPorta(page, '11,8');
    await expect(page.getByText('Fase concluída! Voltando ao editor…')).toBeVisible({ timeout: 20_000 });
    await expect(page).toHaveURL(/editor=/, { timeout: 10_000 });
    expect(erros).toEqual([]);
  });

  test('campanha: a saída da fase 1 leva às Catacumbas, e a das Catacumbas a uma fase gerada', async ({ page }) => {
    test.setTimeout(150_000);
    const { erros } = await abrir(page);
    await page.getByRole('button', { name: 'Salvar e voltar aos slots' }).click();
    const slot1 = page.locator('[data-slot="1"]');
    await expect(slot1).toContainText('Salões da entrada');
    const download = page.waitForEvent('download');
    await slot1.getByRole('button', { name: 'Exportar' }).click();
    const caminho = await (await download).path();
    // Save preparado: boss fora do mundo, saída aberta e o jogador já no S (36,24), onde usa a porta com o E (D-138).
    type Ent = { bolsa: unknown; preset: string; x: number; y: number };
    const arquivo = JSON.parse(await readFile(caminho, 'utf8')) as { registro: { estado: { saidaAberta: boolean; entidades: Ent[] } } };
    const estado = arquivo.registro.estado;
    estado.saidaAberta = true;
    estado.entidades = estado.entidades.filter((e) => e.bolsa || e.preset !== 'boss');
    const j = estado.entidades.find((e) => e.bolsa);
    Object.assign(j ?? {}, { x: 36, y: 24, origemX: 36, origemY: 24 });
    await page.locator('[data-slot="2"] input[type=file]').setInputFiles({ name: 'save.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(arquivo)) });
    await expect(page.locator('[data-slot="2"]')).toContainText('Salões da entrada');
    await page.goto('./?jogo=campanha&slot=2&diag=1');
    await expect(page.locator('#diag')).toHaveAttribute('data-celula', '36,24');
    await usarPorta(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Catacumbas', { timeout: 30_000 });
    await expect(page.locator('#diag')).toHaveAttribute('data-celula', '4,4');

    // Marco 10A-2: depois da última fase oficial vem uma gerada. Mesmo truque, agora nas Catacumbas.
    await page.getByRole('button', { name: 'Salvar e voltar aos slots' }).click();
    const slot2 = page.locator('[data-slot="2"]');
    await expect(slot2).toContainText('Catacumbas');
    const download2 = page.waitForEvent('download');
    await slot2.getByRole('button', { name: 'Exportar' }).click();
    const arquivo2 = JSON.parse(await readFile(await (await download2).path(), 'utf8')) as typeof arquivo;
    const estado2 = arquivo2.registro.estado;
    estado2.saidaAberta = true;
    estado2.entidades = estado2.entidades.filter((e) => e.bolsa);
    Object.assign(estado2.entidades[0] ?? {}, { x: 36, y: 26, origemX: 36, origemY: 26 });
    await page.locator('[data-slot="3"] input[type=file]').setInputFiles({ name: 'save.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(arquivo2)) });
    await expect(page.locator('[data-slot="3"]')).toContainText('Catacumbas');
    await page.goto('./?jogo=campanha&slot=3&diag=1');
    await expect(page.locator('#diag')).toHaveAttribute('data-celula', '36,26');
    await usarPorta(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Profundezas 1(?: · .+)?$/, { timeout: 30_000 });
    expect(erros).toEqual([]);
  });

  test('invocação: um pergaminho na mochila, usado pela tecla 8, chama o lobo espiritual', async ({ page }) => {
    const { erros } = await abrir(page);
    await page.getByRole('button', { name: 'Salvar e voltar aos slots' }).click();
    const slot1 = page.locator('[data-slot="1"]');
    await expect(slot1).toContainText('Salões da entrada');
    const download = page.waitForEvent('download');
    await slot1.getByRole('button', { name: 'Exportar' }).click();
    type Ent = { bolsa: { mochila: { invId: string; itemId: string; qtd: number }[]; proximoInv: number } | null };
    const arquivo = JSON.parse(await readFile(await (await download).path(), 'utf8')) as { registro: { estado: { entidades: Ent[] } } };
    const bolsa = arquivo.registro.estado.entidades.find((e) => e.bolsa)?.bolsa;
    if (!bolsa) throw new Error('save sem jogador');
    bolsa.mochila.push({ invId: `i${bolsa.proximoInv++}`, itemId: 'pergaminho_lobo', qtd: 1 });
    await page.locator('[data-slot="2"] input[type=file]').setInputFiles({ name: 'save.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(arquivo)) });
    await expect(page.locator('[data-slot="2"]')).toContainText('Salões da entrada');
    await page.goto('./?jogo=campanha&slot=2&diag=1');
    await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/);
    // Consumíveis na ordem da mochila: a poção é a tecla 7, o pergaminho a 8 (marco 24).
    await page.keyboard.press('Digit8');
    await expect(page.locator('.log-combate')).toContainText('invocou Lobo espiritual', { timeout: 10_000 });
    expect(erros).toEqual([]);
  });

  // Marco 12: pausa, configurações, guia, minimapa, prompt, áudio e qualidade.
  test('pausa: Esc pausa a campanha (o tick para) e Continuar retoma', async ({ page }) => {
    const { diag, erros } = await abrir(page);
    const tick = async () => Number(await diag.getAttribute('data-tick'));
    await expect.poll(tick, { timeout: 15_000 }).toBeGreaterThan(30);
    await page.keyboard.press('Escape');
    const pausa = page.getByRole('dialog', { name: 'Jogo pausado' });
    await expect(pausa).toBeVisible();
    await expect(pausa.getByRole('button', { name: 'Continuar' })).toBeFocused();
    await page.waitForTimeout(600);
    const parado = await tick();
    await page.waitForTimeout(1200);
    expect(await tick()).toBe(parado);
    await pausa.getByRole('button', { name: 'Continuar' }).click();
    await expect(pausa).toBeHidden();
    await expect.poll(tick, { timeout: 10_000 }).toBeGreaterThan(parado + 20);
    expect(erros).toEqual([]);
  });

  test('configurações: qualidade, tamanho da interface e ícone do Monstruário persistem depois de recarregar', async ({ page }) => {
    const { erros } = await abrir(page);
    await page.getByRole('button', { name: 'Pausar (Esc)' }).click();
    await page.getByRole('dialog', { name: 'Jogo pausado' }).getByRole('button', { name: 'Configurações' }).click();
    const config = page.getByRole('dialog', { name: 'Configurações' });
    const icone = config.getByRole('checkbox', { name: 'Ícone do Monstruário sobre os inimigos' });
    const dano = config.getByLabel('Dano comum e contínuo');
    const criticos = config.getByLabel('Acertos e falhas críticas');
    const cura = config.getByLabel('Curas', { exact: true });
    await expect(dano).not.toBeChecked();
    await expect(criticos).toBeChecked();
    await expect(cura).toBeChecked();
    await dano.check();
    await criticos.uncheck();
    await cura.uncheck();
    await expect(icone).not.toBeChecked();
    await icone.check();
    await config.getByLabel('Qualidade').selectOption('minimo');
    await config.getByLabel('Tamanho da interface (%)').fill('120');
    await expect(page.locator('body')).toHaveAttribute('data-qualidade', 'minimo');
    await config.getByRole('button', { name: 'Fechar as configurações' }).click();
    await page.reload();
    await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/);
    await expect(page.locator('body')).toHaveAttribute('data-qualidade', 'minimo');
    await expect(page.locator('body')).toHaveAttribute('data-particulas', '0');
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--escala-ui').trim())).toBe('1.2');
    await page.getByRole('button', { name: 'Pausar (Esc)' }).click();
    await page.getByRole('dialog', { name: 'Jogo pausado' }).getByRole('button', { name: 'Configurações' }).click();
    await expect(icone).toBeChecked();
    await expect(dano).toBeChecked();
    await expect(criticos).not.toBeChecked();
    await expect(cura).not.toBeChecked();
    await icone.uncheck();
    await expect(icone).not.toBeChecked();
    expect(erros).toEqual([]);
  });

  test('guia: abre pela pausa, só com o teclado, e fecha com Esc', async ({ page }) => {
    const { erros } = await abrir(page);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Jogo pausado' })).toBeVisible();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Guia do jogador' })).toBeFocused();
    await page.keyboard.press('Enter');
    const guia = page.getByRole('dialog', { name: 'Guia do jogador' });
    await expect(guia).toBeVisible();
    await expect(guia).toContainText('Invocações');
    await page.keyboard.press('Escape');
    await expect(guia).toBeHidden();
    expect(erros).toEqual([]);
  });

  test('minimapa aparece, e perto do baú o prompt mostra "E: abrir baú"', async ({ page }) => {
    const { diag, erros } = await abrir(page);
    await expect(page.locator('canvas.minimapa')).toBeVisible();
    await expect(page.locator('canvas.minimapa')).toHaveAttribute('data-atualizado', /^\d+$/);
    await irPara(page, diag, 10, 2);
    // Marco 53 (D-203): a tecla fica num selo à parte do texto.
    await expect(page.locator('.prompt-interacao')).toContainText('abrir baú');
    await expect(page.locator('.prompt-interacao .tecla-prompt')).toHaveText('E');
    expect(erros).toEqual([]);
  });

  test('áudio: liga no primeiro gesto; mudo nas configurações', async ({ page }) => {
    const { erros } = await abrir(page);
    await page.keyboard.press('KeyD');
    await expect(page.locator('body')).toHaveAttribute('data-audio', 'ativo');
    await page.getByRole('button', { name: 'Pausar (Esc)' }).click();
    await page.getByRole('dialog', { name: 'Jogo pausado' }).getByRole('button', { name: 'Configurações' }).click();
    await page.getByRole('dialog', { name: 'Configurações' }).getByLabel('Sem som').check();
    await page.getByRole('dialog', { name: 'Configurações' }).getByRole('button', { name: 'Fechar as configurações' }).click();
    await page.reload();
    await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/);
    await page.getByRole('button', { name: 'Pausar (Esc)' }).click();
    await page.getByRole('dialog', { name: 'Jogo pausado' }).getByRole('button', { name: 'Configurações' }).click();
    await expect(page.getByRole('dialog', { name: 'Configurações' }).getByLabel('Sem som')).toBeChecked();
    expect(erros).toEqual([]);
  });

  test('isométrico: o teclado anda pela tela e o clique leva até a célula', async ({ page }) => {
    const { diag, erros } = await abrir(page);
    await expect(page.locator('body')).toHaveAttribute('data-visao', 'iso');
    // D é "para a direita na tela": no isométrico, NE na grade (x cresce, y não cresce).
    const [x0, y0] = await ler(diag, 'celula');
    await page.keyboard.down('d');
    await expect.poll(async () => (await ler(diag, 'celula'))[0], { timeout: 15_000, intervals: [50] }).toBeGreaterThan(x0);
    await page.keyboard.up('d');
    expect((await ler(diag, 'celula'))[1]).toBeLessThanOrEqual(y0);
    await esperarParado(page, diag);

    // Zoom 1: a célula (3, 3) fica no losango projetado (marco 26: o jogador anda livre e pode parar fora do centro).
    await clicarCelula(page, diag, 3, 3);
    await expect.poll(async () => ler(diag, 'celula'), { timeout: 15_000 }).toEqual([3, 3]);
    expect(erros).toEqual([]);
  });

  // Marco 24 (25/10/2026, D-094): 1 e 2 são de classe; a geral inicial do Necromante começa na 3 e vai para a 4.
  // 07/11/2026 (D-135): a geral inicial passou de Barreira a Dissipar; marco 40 (D-158), à Maldição (skill de núcleo).
  test('habilidades: escolher o necromante, pôr a Maldição na tecla 4 e ler o cartão', async ({ page }) => {
    const erros: string[] = [];
    page.on('pageerror', (e) => erros.push(e.message));
    await page.goto('./?jogo=campanha&slot=1&diag=1');
    await expect(page.getByRole('heading', { name: 'Escolha a classe' })).toBeVisible();
    await page.getByRole('link', { name: 'Jogar de Necromante' }).click();
    await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/);
    await expect(page.getByTestId('habilidade-maldicao_trevas')).toBeVisible();

    await page.keyboard.press('KeyI');
    const mochila = page.getByRole('dialog', { name: 'Mochila' });
    await mochila.getByRole('button', { name: 'Habilidades' }).click();
    // D-205 (25/11/2026): a ultimate, a sintonia e os combos ficam recolhidos; abre a seção antes.
    await mochila.getByText('Ultimate, sintonia e combos', { exact: true }).click();
    await expect(mochila.getByTestId('painel-sintonia')).toBeVisible();
    // Ajuste de 16/10/2026 (D-067): o botão da carta põe direto na tecla (aqui, a 4).
    await mochila.locator('[data-chave="abrir-maldicao_trevas"]').click();
    await mochila.locator('[data-chave="tecla-maldicao_trevas-3"]').click();
    await expect(mochila.locator('[data-tecla="4"]')).toContainText('Maldição');
    await page.keyboard.press('Escape');
    // A barra é posicional: com a 3 vazia, a Maldição segue na tecla 4.
    await expect(page.getByTestId('habilidade-maldicao_trevas').locator('.tecla')).toHaveText('4');
    // 07/11/2026 (D-136): o Dardo funesto mostra as cargas prontas.
    await expect(page.getByTestId('habilidade-dardo_funesto').locator('.cargas')).toHaveText('2');
    expect(erros).toEqual([]);
  });

  test('teclado numérico lança habilidades e o d20 aparece perto da barra', async ({ page }) => {
    const erros: string[] = [];
    page.on('pageerror', (e) => erros.push(e.message));
    await page.goto('./?jogo=campanha&slot=1&diag=1&classe=necromante');
    await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/);
    // 07/11/2026 (D-136): Numpad1 = tecla 1 do necromante (o Dardo funesto): sai uma carga, a outra fica pronta.
    await page.keyboard.press('Numpad1');
    await expect(page.getByTestId('habilidade-dardo_funesto').locator('.cargas')).toHaveText('1', { timeout: 10_000 });
    // A recarga usa a cortina do botão. A gravura e o atalho continuam visíveis.
    await expect(page.getByTestId('habilidade-dardo_funesto').locator('.gravura-pronta canvas')).toHaveAttribute('width', '64');
    await expect(page.getByTestId('ultimate').locator('.gravura-pronta canvas')).toHaveCount(1);
    // O dardo básico no boneco rola o d20: o dado ao lado da barra mostra o número (D-185: o Espaço não ataca mais;
    // o Q seleciona o boneco e o básico automático o ataca).
    await page.keyboard.press('KeyQ');
    await expect(page.locator('.dado-d20')).toHaveAttribute('data-valor', /^\d+$/, { timeout: 10_000 });
    await expect(page.locator('.chip-d20')).toHaveCount(0);
    expect(erros).toEqual([]);
  });

  test('controles de toque ficam escondidos no desktop', async ({ page }) => {
    await abrir(page);
    await expect(page.getByTestId('joystick')).toBeHidden();
  });
});

test.describe('arena em loopback', () => {
  test.skip(({ isMobile }) => isMobile, 'só desktop');

  test('abre, o jogador anda com predição, o bot entra e o indicador de rede aparece', async ({ page }) => {
    const erros: string[] = [];
    page.on('pageerror', (e) => erros.push(e.message));
    await page.goto('./?arena=loopback&latencia=40&jitter=10&diag=1');
    const diag = page.locator('#diag');
    await expect(diag).toHaveAttribute('data-rtt', /^\d+$/, { timeout: 20_000 });
    // Você + o bot + os NPCs da arena.
    await expect.poll(async () => Number(/entidades (\d+)/.exec((await diag.textContent()) ?? '')?.[1] ?? 0), { timeout: 20_000 }).toBeGreaterThanOrEqual(2);
    const [x0] = await ler(diag, 'celula');
    await page.keyboard.down('d');
    await expect.poll(async () => (await ler(diag, 'celula'))[0], { timeout: 15_000 }).not.toBe(x0);
    await page.keyboard.up('d');
    await expect(page.locator('.chip-rede')).toBeVisible();
    expect(erros).toEqual([]);
  });
  test('o menu da arena não pausa: o mundo segue com ele aberto', async ({ page }) => {
    const erros: string[] = [];
    page.on('pageerror', (e) => erros.push(e.message));
    await page.goto('./?arena=loopback&diag=1');
    const diag = page.locator('#diag');
    await expect(diag).toHaveAttribute('data-rtt', /^\d+$/, { timeout: 20_000 });
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Menu (a partida continua)' })).toBeVisible();
    const t0 = Number(await diag.getAttribute('data-tick'));
    await expect.poll(async () => Number(await diag.getAttribute('data-tick')), { timeout: 10_000 }).toBeGreaterThan(t0 + 20);
    expect(erros).toEqual([]);
  });
});

test('a landing exibe só o título e Jogar, que abre o menu com Mundo e Campanha', async ({ page, isMobile }) => {
  await page.goto('./');
  const titulo = page.getByRole('heading', { level: 1, name: /^Dungeons Dimensions$/i });
  const jogar = page.getByRole('link', { name: /^Jogar$/i });
  await expect(titulo).toBeInViewport({ ratio: 0.99 });
  await expect(jogar).toBeInViewport({ ratio: 0.99 });
  await expect(page.locator('#app')).toHaveText(/^\s*Dungeons\s*Dimensions\s*Jogar\s*$/i, { useInnerText: true });
  await expect(page.locator('#app a, #app button')).toHaveCount(1);
  if (isMobile) await jogar.tap();
  else {
    await page.keyboard.press('Tab');
    await expect(jogar).toBeFocused();
    await page.keyboard.press('Enter');
  }
  await expect(page).toHaveURL(/\?jogar=1$/);
  await expect(titulo).toBeVisible();
  const campanha = page.getByRole('link', { name: 'Campanha', exact: true });
  const mundo = page.getByRole('link', { name: 'Mundo', exact: true });
  await expect(mundo).toHaveAttribute('href', './?jogo=mundo');
  await expect(campanha).toHaveAttribute('href', './?jogo=campanha');
  await expect(page.getByRole('navigation').getByRole('link')).toHaveCount(2);
  await expect(page.locator('a[href*="arena="], a[href*="?editor"]')).toHaveCount(0);
  await campanha.click();
  await expect(page.locator('[data-slot="1"]')).toBeVisible();
  await page.getByRole('link', { name: 'Voltar ao menu' }).click();
  await expect(mundo).toBeVisible();
});

test.describe('arena online', () => {
  test.skip(({ isMobile }) => isMobile, 'só desktop');

  test('dois jogadores: um cria a sala, o outro entra pelo código e os dois se veem', async ({ browser }) => {
    // Dois navegadores com WebGL por software: mais lento que os outros testes.
    test.setTimeout(240_000);
    const erros: string[] = [];
    const criador = await browser.newPage();
    const convidado = await browser.newPage();
    for (const p of [criador, convidado]) p.on('pageerror', (e) => erros.push(e.message));

    await criador.goto('./?arena=online&diag=1');
    await expect(criador.locator('.status-servidor')).toContainText('ping', { timeout: 15_000 });
    await criador.getByRole('button', { name: 'Criar sala' }).click();
    const aviso = criador.locator('.aviso').filter({ hasText: 'Código da sala' });
    await expect(aviso).toBeVisible({ timeout: 15_000 });
    const codigo = /([A-Z0-9]{6})/.exec((await aviso.textContent()) ?? '')?.[1];
    expect(codigo).toBeTruthy();

    await convidado.goto('./?arena=online&diag=1');
    await convidado.getByLabel('Código da sala').fill(codigo ?? '');
    await convidado.getByRole('button', { name: 'Entrar', exact: true }).click();

    // Os dois jogadores + NPCs da arena aparecem nos dois navegadores.
    for (const p of [criador, convidado]) {
      await expect(p.locator('#diag')).toHaveAttribute('data-rtt', /^\d+$/, { timeout: 20_000 });
      await expect
        .poll(async () => Number(/entidades (\d+)/.exec((await p.locator('#diag').textContent()) ?? '')?.[1] ?? 0), { timeout: 20_000 })
        .toBeGreaterThanOrEqual(5);
    }
    // O criador sai: o convidado continua na sala.
    await criador.close();
    const tickAntes = Number(await convidado.locator('#diag').getAttribute('data-tick'));
    await expect.poll(async () => Number(await convidado.locator('#diag').getAttribute('data-tick')), { timeout: 10_000 }).toBeGreaterThan(tickAntes + 30);
    expect(erros).toEqual([]);
    await convidado.close();
  });
});

test.describe('celular (emulação)', () => {
  test.skip(({ isMobile }) => !isMobile, 'só celular');

  test('arrastar o joystick só com o mouse move o jogador', async ({ page }) => {
    const { diag, erros } = await abrir(page);
    const [x0] = await ler(diag, 'celula');
    const j = await centro(page.getByTestId('joystick'));
    await page.mouse.move(j.x, j.y);
    await page.mouse.down();
    await page.mouse.move(j.x + 45, j.y, { steps: 4 });
    await expect.poll(async () => (await ler(diag, 'celula'))[0], { timeout: 15_000 }).toBeGreaterThan(x0);
    await page.mouse.up();
    expect(erros).toEqual([]);
  });

  test('dois dedos: segurar o joystick e usar habilidade ao mesmo tempo', async ({ page }) => {
    const { diag, erros } = await abrir(page);
    const [x0] = await ler(diag, 'celula');
    const j = await centro(page.getByTestId('joystick'));
    const h = await centro(page.getByTestId('habilidade-cura_sagrado'));
    const cdp = await page.context().newCDPSession(page);
    const dedo1 = { x: j.x + 45, y: j.y, id: 1 };

    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: j.x, y: j.y, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [dedo1] });
    await page.waitForTimeout(300);
    // Segundo dedo na roda de habilidades enquanto o primeiro continua no joystick.
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [dedo1, { x: h.x, y: h.y, id: 2 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [dedo1] });

    // Com o primeiro dedo ainda no joystick: a cura gera um impacto (no próprio jogador) e o
    // movimento continua depois da conjuração.
    await expect(diag).not.toHaveAttribute('data-impactos', '0', { timeout: 15_000 });
    await expect.poll(async () => (await ler(diag, 'celula'))[0], { timeout: 15_000 }).toBeGreaterThan(x0);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    expect(erros).toEqual([]);
  });

  test('mochila no toque: equipar mantém o menu aberto', async ({ page }) => {
    const { diag, erros } = await abrir(page);
    await page.getByRole('button', { name: /Abrir a mochila/ }).click();
    const mochila = page.getByRole('dialog', { name: 'Mochila' });
    await mochila.getByRole('button', { name: 'Itens', exact: true }).click();
    await mochila.getByRole('button', { name: 'Equipamentos', exact: true }).click();
    await mochila.getByRole('button', { name: /^Tirar: Arma: .*Viagem/ }).click();
    await mochila.getByRole('button', { name: /^Equipar: .*Viagem/ }).click();
    await expect(mochila).toBeVisible();
    await expect(diag).toHaveAttribute('data-equipados', '1');
    expect(erros).toEqual([]);
  });

  test('editor: criar fase, pintar, pôr inimigo, testar e voltar ao editor', async ({ page }) => {
    const erros: string[] = [];
    page.on('pageerror', (e) => erros.push(e.message));
    await page.goto('./?editor');
    await page.getByLabel('Nome da aventura').fill('Aventura do teste');
    await page.getByRole('button', { name: 'Criar e editar' }).click();
    const status = page.locator('.status-editor');
    await expect(status).toHaveText('1 aviso(s)');
    const canvas = page.locator('.editor canvas');
    const caixa = await canvas.boundingBox();
    if (!caixa) throw new Error('canvas sem caixa');
    const cx = caixa.x + caixa.width / 2;
    const cy = caixa.y + caixa.height / 2;
    // Parede (ferramenta inicial): um traço arrastando o dedo.
    await page.mouse.move(cx - 60, cy - 40);
    await page.mouse.down();
    await page.mouse.move(cx + 60, cy - 40, { steps: 8 });
    await page.mouse.up();
    await expect(page.getByRole('button', { name: 'Desfazer' })).toBeEnabled();
    await page.getByRole('button', { name: 'Inimigo', exact: true }).click();
    await page.mouse.click(cx, cy + 40);
    await expect(status).toHaveText('pronta');
    // Marco 8A: orbe de efeito, escolhido na lista que vem do registro.
    await page.getByRole('button', { name: /^Objeto/ }).click();
    await page.getByLabel('Tipo de objeto').selectOption('efeito:cura_periodica');
    await page.mouse.click(cx + 60, cy + 40);
    await expect(status).toHaveText('pronta');
    await page.getByRole('button', { name: 'Testar esta fase' }).click();
    await expect(page).toHaveURL(/jogo=teste/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fase 1');
    await page.getByRole('link', { name: 'Voltar ao editor' }).click();
    await expect(page.locator('.nome-editor')).toHaveValue('Aventura do teste');
    await expect(status).toHaveText('pronta');
    expect(erros).toEqual([]);
  });

  test('a roda de habilidades cabe na tela e não cobre o joystick', async ({ page }) => {
    await abrir(page);
    const viewport = page.viewportSize();
    const joystick = await page.getByTestId('joystick').boundingBox();
    // Marco 24: o kit inicial do Aventureiro (2 de classe e a geral; marco 61, D-223: o Druida, a forma de lobo e a
    // de urso) e a ultimate no botão grande.
    await expect(page.getByTestId('ultimate')).toBeVisible();
    for (const id of ['forma_lobo', 'forma_urso', 'cura_sagrado']) {
      const caixa = await page.getByTestId(`habilidade-${id}`).boundingBox();
      expect(caixa, id).not.toBeNull();
      if (!caixa || !viewport || !joystick) continue;
      expect(caixa.x).toBeGreaterThanOrEqual(0);
      expect(caixa.x + caixa.width).toBeLessThanOrEqual(viewport.width);
      expect(caixa.x).toBeGreaterThan(joystick.x + joystick.width);
    }
  });

  test('no isométrico, o joystick para a direita anda para a direita na tela', async ({ page }) => {
    const { diag, erros } = await abrir(page);
    await expect(page.locator('body')).toHaveAttribute('data-visao', 'iso');
    const [x0, y0] = await ler(diag, 'celula');
    const j = await centro(page.getByTestId('joystick'));
    await page.mouse.move(j.x, j.y);
    await page.mouse.down();
    await page.mouse.move(j.x + 45, j.y, { steps: 4 });
    await expect.poll(async () => (await ler(diag, 'celula'))[0], { timeout: 15_000 }).toBeGreaterThan(x0);
    await page.mouse.up();
    expect((await ler(diag, 'celula'))[1]).toBeLessThanOrEqual(y0);
    expect(erros).toEqual([]);
  });

  test('a página não rola nem dá zoom', async ({ page }) => {
    await abrir(page);
    const j = await centro(page.getByTestId('joystick'));
    await page.mouse.move(j.x, j.y - 200);
    await page.mouse.down();
    await page.mouse.move(j.x, j.y - 400, { steps: 5 });
    await page.mouse.up();
    const estado = await page.evaluate(() => [window.scrollX, window.scrollY, window.visualViewport?.scale ?? 1]);
    expect(estado).toEqual([0, 0, 1]);
  });
});
