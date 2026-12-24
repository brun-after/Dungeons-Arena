// Marco 26 (28/10/2026, D-116, D-117): a seleção de classe em colunas com runa e retrato, a runa nas skills de classe
// e a câmera solta depois do arrasto, que só o toque duplo no botão de centralizar recentraliza.
// Marco 60 (05/12/2026, D-215): seis classes, com o Alquimista. Marco 63 (23/12/2026, D-239): sete, com o Artífice.
import { expect, test } from '@playwright/test';

test('a seleção mostra runa, retrato, atributos e habilidades de cada classe', async ({ page }) => {
  const erros: string[] = [];
  page.on('pageerror', (e) => erros.push(e.message));
  await page.goto('./?jogo=campanha&slot=1&diag=1');
  await expect(page.getByRole('heading', { name: 'Escolha a classe' })).toBeVisible();
  const colunas = page.locator('.classe-coluna');
  await expect(colunas).toHaveCount(7);
  await expect(page.locator('.classe-coluna svg[data-runa]')).toHaveCount(7);
  // Marco 32 (D-131): o retrato pré-renderizado (canvas) troca o desenho (img) quando carrega.
  const retratos = page.locator('.classe-coluna .retrato-classe');
  await expect(retratos).toHaveCount(7);
  await expect.poll(() => page.locator('.classe-coluna canvas.retrato-ilustrado').count()).toBe(7);

  const guerreiro = page.locator('[data-classe="guerreiro"]');
  await expect(guerreiro.getByRole('heading', { name: 'Atributos', exact: true })).toBeVisible();
  await expect(guerreiro.getByRole('heading', { name: 'Habilidades habilitadas' })).toBeVisible();

  // As skills de classe levam a runa na aba Habilidades.
  await guerreiro.getByRole('link', { name: 'Jogar de Guerreiro' }).click();
  await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/, { timeout: 30000 });
  await page.keyboard.press('KeyI');
  const mochila = page.getByRole('dialog', { name: 'Mochila' });
  await mochila.getByRole('button', { name: 'Habilidades' }).click();
  await expect(mochila.locator('.cartao-habilidade svg[data-runa="guerreiro"]').first()).toBeVisible();
  expect(erros).toEqual([]);
});

test('a entrada alterna as runas e revela a classe escolhida no fim', async ({ page }) => {
  // Registrar a transição no DOM evita depender da duração do último símbolo na CI.
  await page.addInitScript(() => {
    const observar = new MutationObserver(() => {
      const tela = document.querySelector('.preparando-cena');
      if (!tela) return;
      const dados = document.documentElement;
      const runas = tela.querySelectorAll<SVGSVGElement>('svg[data-runa]');
      if (!tela.classList.contains('pronta')) {
        dados.dataset.runasDaEntrada = String(runas.length);
      } else {
        dados.dataset.runaFinal = runas[0]?.dataset.runa ?? '';
        observar.disconnect();
      }
    });
    observar.observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  });
  await page.goto('./?jogo=campanha&slot=1&diag=1&classe=mago');
  await expect(page.locator('html')).toHaveAttribute('data-runa-final', 'mago', { timeout: 45000 });
  await expect(page.locator('html')).toHaveAttribute('data-runas-da-entrada', '7');
  await expect(page.locator('.preparando-cena')).toHaveCount(0);
  await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/);
});

test('arrastar solta a câmera; andar não recentraliza; o toque duplo no botão sim', async ({ page }) => {
  await page.goto('./?jogo=campanha&slot=1&diag=1&classe=mago');
  await expect(page.locator('#diag')).toHaveAttribute('data-celula', /^\d+,\d+$/, { timeout: 30000 });
  // O diagnóstico já informa a célula enquanto a tela de entrada ainda pode interceptar o arrasto.
  await expect(page.locator('.preparando-cena')).toHaveCount(0, { timeout: 30000 });
  const botao = page.getByTestId('centralizar');
  await expect(botao).toHaveAttribute('data-solta', 'false');
  // O primeiro canvas pode ser o cenário 3D sem eventos. Aguarde a superfície de entrada do Pixi.
  const entrada = page.locator('.palco > canvas:not(.palco-3d-jogo)').first();
  await entrada.hover({ timeout: 30000 });
  const caixa = await entrada.boundingBox();
  if (!caixa) throw new Error('canvas sem caixa');
  const x = caixa.x + caixa.width / 2;
  const y = caixa.y + caixa.height / 2;
  await page.mouse.move(x, y);
  // D-115: com o mouse, a câmera arrasta pelo botão direito (o esquerdo guia o personagem).
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(x + 60, y + 30, { steps: 4 });
  await page.mouse.move(x + 140, y + 60, { steps: 4 });
  await page.mouse.up({ button: 'right' });
  await expect(botao).toHaveAttribute('data-solta', 'true');

  await page.keyboard.down('KeyD');
  await page.waitForTimeout(400);
  await page.keyboard.up('KeyD');
  await expect(botao).toHaveAttribute('data-solta', 'true');

  await botao.dblclick();
  await expect(botao).toHaveAttribute('data-solta', 'false');
});
