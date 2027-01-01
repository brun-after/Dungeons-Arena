// Marco 16 (15/10/2026, D-062, §4.8–4.9): celular de verdade — girar para retrato mostra o aviso toda vez; voltar a
// deitar enquadra o jogador; com uma área segura (entalhe e barra de gestos, emuladas pelas variáveis de CSS), nada da
// interface sai dela.

import { expect, test, type Page } from '@playwright/test';

async function abrir(page: Page) {
  const erros: string[] = [];
  page.on('pageerror', (e) => erros.push(e.message));
  await page.goto('./?jogo=campanha&slot=1&diag=1&classe=aventureiro');
  await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/);
  return erros;
}

test.describe('celular: girar e área segura', () => {
  test.skip(({ isMobile }) => !isMobile, 'só celular');

  test('recolhe o minimapa, lembra a escolha e permite restaurá-lo', async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 });
    await abrir(page);
    await page.locator('.guia-partida').getByText('Não exibir mais tutoriais').tap();
    const mapa = page.locator('.minimapa');
    await page.getByRole('button', { name: 'Ocultar minimapa' }).tap();
    await expect(mapa).toBeHidden();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Mostrar minimapa' })).toBeVisible();
    await expect(mapa).toBeHidden();
    await page.getByRole('button', { name: 'Mostrar minimapa' }).tap();
    await expect(mapa).toBeVisible();
  });

  test('o polegar direito usa o Salto para Trás sem soltar o joystick', async ({ page }) => {
    await page.goto('./?jogo=campanha&slot=1&diag=1&classe=arqueiro');
    const joystick = page.getByTestId('joystick');
    const salto = page.getByTestId('movimento-classe-0');
    const movimentos = page.locator('.movimentos-classe button:visible');
    await expect(movimentos).toHaveCount(3);
    for (const [width, height] of [[360, 740], [667, 375], [915, 412]] as const) {
      await page.setViewportSize({ width, height });
      await expect.poll(() => movimentos.evaluateAll((botoes) => botoes.every((botao) => {
        const r = botao.getBoundingClientRect();
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        return x > innerWidth / 2 && r.right <= innerWidth && botao.contains(document.elementFromPoint(x, y));
      }))).toBe(true);
    }

    const j = await joystick.boundingBox();
    const s = await salto.boundingBox();
    if (!j || !s) throw new Error('Controles de toque ausentes');
    const esquerdo = { x: j.x + j.width / 2 + 45, y: j.y + j.height / 2, id: 1 };
    const direito = { x: s.x + s.width / 2, y: s.y + s.height / 2, id: 2 };
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [esquerdo] });
    const manopla = joystick.locator('.joystick-botao');
    const rumo = await manopla.getAttribute('style');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [esquerdo, direito] });
    // No CDP, touchEnd identifica o dedo que saiu da tela.
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [direito] });
    await expect(salto).toHaveAttribute('data-recarga', 'true');
    await expect(joystick).toHaveClass(/ativo/);
    expect(await manopla.getAttribute('style')).toBe(rumo);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(joystick).not.toHaveClass(/ativo/);
  });

  // 28/12/2026 (D-259): as duas interfaces de toque, trocadas no meio da partida.
  test('alterna entre os botões clássicos e os em arco sem sair da partida', async ({ page }) => {
    await page.setViewportSize({ width: 915, height: 412 });
    const erros = await abrir(page);
    const corpo = page.locator('body');
    const escolher = async (valor: string) => {
      await page.locator('.botao-pausa').tap();
      await page.locator('[data-chave="configuracoes"]').tap();
      const criticos = page.locator('[data-config="numerosCriticos"]');
      await expect(page.locator('[data-config="numerosDano"]')).not.toBeChecked();
      await expect(page.locator('[data-config="numerosCura"]')).toBeChecked();
      if (valor === 'arco') {
        await expect(criticos).toBeChecked();
        await criticos.tap();
      }
      await expect(criticos).not.toBeChecked();
      await page.locator('[data-config="interfaceToque"]').selectOption(valor);
      await page.locator('dialog.configuracoes .modal-topo button').tap();
      await expect(page.locator('dialog.configuracoes')).toBeHidden();
    };
    await page.locator('.guia-partida').getByText('Não exibir mais tutoriais').tap();
    await expect(corpo).not.toHaveClass(/toque-arco/);
    await escolher('arco');
    await expect(corpo).toHaveClass(/toque-arco/);

    // Cada botão recebe o próprio toque e nenhum controle cobre outro, do celular pequeno ao grande e em pé.
    for (const [width, height] of [[568, 320], [667, 375], [915, 412], [360, 740]] as const) {
      await page.setViewportSize({ width, height });
      await expect.poll(() => page.evaluate(() => {
        const visiveis = [...document.querySelectorAll<HTMLElement>('.faixa-controles :is(button, .joystick), .cabecalho button, .status-jogador .barras')]
          .filter(e => e.offsetWidth > 0).map(e => ({ e, r: e.getBoundingClientRect(), nome: e.dataset.testid ?? e.className }));
        const ruins = visiveis.filter(({ e, r }) => r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1
          || !e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))).map(v => v.nome);
        const redondos = visiveis.filter(({ r }) => Math.abs(r.width - r.height) < 2);
        redondos.forEach((a, i) => {
          for (const b of redondos.slice(i + 1)) {
            const d = Math.hypot(a.r.left + a.r.width / 2 - b.r.left - b.r.width / 2, a.r.top + a.r.height / 2 - b.r.top - b.r.height / 2);
            if (d < (a.r.width + b.r.width) / 2 - 1) ruins.push(a.nome + ' x ' + b.nome);
          }
        });
        return ruins;
      })).toEqual([]);
    }

    await page.reload();
    await expect(page.locator('.faixa-controles')).toBeVisible({ timeout: 30000 });
    await expect(corpo).toHaveClass(/toque-arco/);
    await page.setViewportSize({ width: 915, height: 412 });
    await escolher('classica');
    await expect(corpo).not.toHaveClass(/toque-arco/);
    expect(erros).toEqual([]);
  });

  test('o corpo acompanha as dimensões úteis do aparelho e as interações ficam no topo', async ({ page }) => {
    test.setTimeout(150000);
    await page.setViewportSize({ width: 844, height: 390 });
    await page.addInitScript(() => {
      localStorage.setItem('dungeons-arena:preferencias', JSON.stringify({ camera: 'centralizada', enquadrarDois: false }));
    });
    await page.goto('./?jogo=mundo&diag=1');
    const nome = page.locator('#mundo-nome-1');
    await nome.fill('Observador');
    await nome.locator('..').getByRole('button', { name: 'Começar' }).click();
    await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/, { timeout: 60000 });
    await expect(page.locator('.preparando-cena')).toHaveCount(0, { timeout: 30000 });
    const acao = page.locator('.mensagens-topo .prompt-interacao button');
    await expect(acao).toBeVisible();
    for (const tela of [
      { width: 844, height: 390, esq: 0, dir: 0, topo: 0, base: 0 },
      { width: 568, height: 320, esq: 0, dir: 0, topo: 0, base: 0 },
      { width: 915, height: 412, esq: 42, dir: 0, topo: 8, base: 16 },
      { width: 960, height: 450, esq: 0, dir: 32, topo: 16, base: 0 },
    ]) {
      await page.evaluate(({ esq, dir, topo, base }) => {
        for (const [lado, px] of Object.entries({ esq, dir, topo, base })) {
          document.documentElement.style.setProperty('--seguro-' + lado, String(px) + 'px');
        }
      }, tela);
      await page.setViewportSize({ width: tela.width, height: tela.height });
      await expect.poll(async () => {
        const [x = 0, y = 0] = (await page.locator('#diag').getAttribute('data-tela') ?? '').split(',').map(Number);
        // O diagnóstico marca os pés. No zoom inicial, o meio do personagem fica 24 px acima.
        const erroX = x - (tela.width + tela.esq - tela.dir) / 2;
        const erroY = y - 24 - tela.topo - (tela.height - tela.topo - tela.base) * 0.55;
        return Math.max(Math.abs(erroX), Math.abs(erroY));
      }).toBeLessThanOrEqual(1);
      const faixa = await acao.evaluate(botao => {
        const r = botao.getBoundingClientRect();
        const vida = document.querySelector('.status-jogador .vida')?.getBoundingClientRect();
        const acoes = document.querySelector('.acoes-cabecalho')?.getBoundingClientRect();
        const chat = document.querySelector('.painel-social > button')?.getBoundingClientRect();
        const mapa = document.querySelector('.minimapa')?.getBoundingClientRect();
        if (!vida || !acoes || !chat || !mapa) throw new Error('Cabeçalho ausente');
        return {
          abaixo: r.top - vida.top, cabe: r.left >= vida.right && r.right <= acoes.left,
          chatLivre: chat.width > 60 && chat.bottom <= mapa.top,
          recebeToque: botao.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)),
        };
      });
      expect(faixa.cabe).toBe(true);
      expect(faixa.chatLivre).toBe(true);
      expect(faixa.abaixo).toBeLessThan(45);
      expect(faixa.recebeToque).toBe(true);
    }
  });

  test('girar para retrato mostra o aviso toda vez; deitado de novo, o jogador continua na tela', async ({ page }) => {
    const erros = await abrir(page);
    const aviso = page.getByRole('status').filter({ hasText: 'aparelho deitado' });
    await page.setViewportSize({ width: 915, height: 412 });
    await expect(aviso).toHaveCount(0, { timeout: 8000 });
    for (let volta = 0; volta < 2; volta++) {
      await page.setViewportSize({ width: 412, height: 915 });
      await expect(aviso).toBeVisible();
      await page.setViewportSize({ width: 915, height: 412 });
      await expect(aviso).toHaveCount(0, { timeout: 8000 });
    }
    // A câmera volta a enquadrar: a posição do jogador na tela fica dentro da janela deitada.
    await expect
      .poll(async () => {
        const [x = -1, y = -1] = ((await page.locator('#diag').getAttribute('data-tela')) ?? '').split(',').map(Number);
        return x > 0 && x < 915 && y > 0 && y < 412;
      })
      .toBe(true);
    expect(erros).toEqual([]);
  });

  test('com área segura de 40 px em volta, cabeçalho, minimapa, joystick e habilidades ficam dentro dela', async ({ page }) => {
    const erros = await abrir(page);
    await page.setViewportSize({ width: 915, height: 412 });
    await page.evaluate(() => {
      for (const lado of ['topo', 'base', 'esq', 'dir']) document.documentElement.style.setProperty(`--seguro-${lado}`, '40px');
    });
    await page.waitForTimeout(500);
    const caixas = await page.evaluate(() =>
      ['.cabecalho button', '.cabecalho a', '.minimapa', '[data-testid="joystick"]', '.barra-habilidades button', '.movimento-classe'].flatMap((sel) =>
        [...document.querySelectorAll<HTMLElement>(sel)]
          .filter((el) => el.offsetParent !== null)
          .map((el) => {
            const r = el.getBoundingClientRect();
            return { sel, esq: r.left, dir: r.right, topo: r.top, base: r.bottom };
          }),
      ),
    );
    expect(caixas.length).toBeGreaterThan(4);
    for (const c of caixas) {
      expect(c.esq, c.sel).toBeGreaterThanOrEqual(40 - 0.5);
      expect(c.dir, c.sel).toBeLessThanOrEqual(915 - 40 + 0.5);
      expect(c.topo, c.sel).toBeGreaterThanOrEqual(40 - 0.5);
      expect(c.base, c.sel).toBeLessThanOrEqual(412 - 40 + 0.5);
    }
    expect(erros).toEqual([]);
  });
});
