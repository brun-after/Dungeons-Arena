import { expect, test } from '@playwright/test';
import { build } from 'esbuild';
import { readFile } from 'node:fs/promises';
import type { RegistroProgresso } from '../../src/save/esquema';

let semear = '';
test.beforeAll(async () => {
  const bundle = await build({ stdin: { resolveDir: process.cwd(), loader: 'ts', contents: `
    import { conteudoOficial } from './src/core/conteudo';
    import { criarJogador, criarInimigo } from './src/entities/fabrica';
    import { contextoDaFase, faseOficialOuGerada, estadoInicialDaFase } from './src/save/fases-campanha';
    import { gravarRegistro } from './src/plataforma/saves';
    import { VERSAO_SCHEMA } from './src/save/esquema';
    import { gravarNoBanco } from './src/plataforma/banco';
    import { PREFERENCIAS_PADRAO } from './src/plataforma/preferencias';
    (async () => {
      const conteudo = conteudoOficial(), faseRef = { tipo: 'oficial', id: 'fase-01' };
      const r = contextoDaFase(conteudo, faseOficialOuGerada(faseRef, conteudo));
      if (!r.ok) throw Error('fase inválida');
      const estado = estadoInicialDaFase(r.ctx); estado.tick = 10;
      const j = criarJogador(conteudo.classes.get('necromante'), 'j1', 5, 5, r.ctx.balance);
      const aliado = criarJogador(conteudo.classes.get('mago'), 'aliado', 6, 5, r.ctx.balance);
      const inimigo = criarInimigo(conteudo.presets.get('goblin'), 'inimigo', 7, 5, r.ctx.balance);
      // Marco 24 (D-094): as skills de classe dos combos conferidos abaixo (fora do kit inicial).
      j.bolsa.conhecidas.push({ id: 'explosao_cadaverica', rank: 1, caminhos: [] }, { id: 'comando_sepulcral', rank: 1, caminhos: [] });
      j.hp -= 40; j.autoAtaque = false; aliado.equipe = j.equipe; aliado.hp = 0;
      inimigo.hp = 0; inimigo.participacao = [{ id: j.id, tick: estado.tick }];
      estado.entidades = [j, aliado, inimigo]; estado.objetos = []; estado.armadilhas = [];
      await gravarRegistro({ versaoSchema: VERSAO_SCHEMA, slot: 1, criadoEm: 1, atualizadoEm: 1, faseRef,
        nomeFase: r.ctx.fase.nome, estado, estatisticas: { mortes: 0, inimigosDerrotados: 0 }, fasesVisitadas: {}, certificado: null });
      await gravarNoBanco('perfil', { chave: 'preferencias', valor: { ...PREFERENCIAS_PADRAO, movimentoReduzido: 'sempre', mudo: true } });
      document.body.dataset.semeado = 'sim';
    })();
  ` }, bundle: true, platform: 'browser', format: 'iife', write: false });
  semear = bundle.outputFiles[0]?.text ?? '';
});

test('Necromante é selecionável ao criar um personagem', async ({ page }) => {
  await page.goto('/?jogo=campanha&slot=1');
  const cartao = page.locator('[data-classe="necromante"]');
  await expect(cartao.getByRole('heading', { name: 'Necromante', exact: true })).toBeVisible();
  await expect(cartao.getByRole('heading', { name: 'Atributos', exact: true })).toBeVisible();
  await expect(cartao.getByRole('heading', { name: 'Habilidades habilitadas', exact: true })).toBeVisible();
  await expect(cartao.getByText('Colheita', { exact: true })).toBeVisible();
  await cartao.getByRole('link', { name: 'Jogar de Necromante' }).click();
  await expect(page.getByTestId('habilidade-ceifa_de_almas')).toBeVisible({ timeout: 30000 });
  // Marco 24 (D-094): o kit inicial é Dardo funesto e as Lanças da escuridão (`dizimo_vital`, classe) e, desde 07/11/2026
  // (D-135), o Dissipar (geral); no marco 40 (D-158), a Maldição, skill comum de núcleo; e (D-159) a Colheita
  // (`ceifa_de_almas`) no lugar das Lanças, que saíram do kit.
  await expect(page.getByTestId('habilidade-dardo_funesto')).toBeVisible();
  await expect(page.getByTestId('habilidade-maldicao_trevas')).toBeVisible();
});

test('passiva, reanimado e eco funcionam e persistem no save', async ({ page }, info) => {
  const erros: string[] = []; page.on('pageerror', (e) => erros.push(e.message));
  await page.goto('/'); await page.addScriptTag({ content: semear });
  await expect(page.locator('body')).toHaveAttribute('data-semeado', 'sim');
  await page.goto('/?jogo=campanha&slot=1&diag=1');
  await expect(page.getByTestId('habilidade-ceifa_de_almas')).toBeVisible({ timeout: 30000 });
  await expect.poll(async () => Number(await page.locator('#diag').getAttribute('data-tick'))).toBeGreaterThan(100);
  await page.screenshot({ path: info.outputPath('necromante-e-mortos.png') });
  await page.getByRole('button', { name: /Abrir a mochila/ }).click();
  const mochila = page.getByRole('dialog', { name: 'Mochila' });
  await mochila.getByRole('button', { name: /^Habilidades/ }).click();
  // D-205 (25/11/2026): a ultimate, a sintonia e os combos ficam recolhidos; abre a seção antes.
  await mochila.getByText('Ultimate, sintonia e combos', { exact: true }).click();
  await mochila.getByText('Combos da sua build', { exact: true }).click();
  // Marco 26 (D-111): os combos saem da barra, não das conhecidas; as skills do combo só foram aprendidas, então
  // o painel pede para equipá-las, e nenhum nome de combo não descoberto aparece.
  await expect(mochila.getByText(/Equipe habilidades que combinem/)).toBeVisible();
  await expect(mochila.getByText('Sepultura aberta', { exact: true })).toHaveCount(0);
  await expect(mochila.getByText('Tributo da legião', { exact: true })).toHaveCount(0);
  await mochila.getByRole('button', { name: 'Fechar a mochila' }).click();
  await page.getByRole('button', { name: 'Salvar e voltar aos slots' }).click();
  const download = page.waitForEvent('download');
  await page.locator('[data-slot="1"]').getByRole('button', { name: 'Exportar' }).click();
  const arquivo = await (await download).path(); if (!arquivo) throw Error('save ausente');
  const { registro } = JSON.parse(await readFile(arquivo, 'utf8')) as { registro: RegistroProgresso };
  const mortos = registro.estado.entidades.filter((e) => e.invocacao?.donoId === 'j1');
  expect(mortos.map((e) => e.invocacao?.necromancia).sort()).toEqual(['eco', 'reanimado', 'servo']);
  expect(mortos.find((e) => e.invocacao?.necromancia === 'eco')?.invocacao?.modeloOriginal).toBe('mago');
  expect(registro.estado.entidades.find((e) => e.id === 'aliado')?.morto).toBe(false);
  await page.goto('/?jogo=campanha&slot=1');
  await expect(page.getByTestId('habilidade-ceifa_de_almas')).toBeVisible({ timeout: 30000 });
  expect(erros).toEqual([]);
});

test('Horda abre no L e no toque, troca a função individual e exige dispensa explícita', async ({ page, hasTouch }, info) => {
  test.setTimeout(150_000);
  await page.goto('/');
  await page.addScriptTag({ content: semear });
  await expect(page.locator('body')).toHaveAttribute('data-semeado', 'sim');
  await page.goto('/?jogo=campanha&slot=1&diag=1');
  const contador = page.getByRole('button', { name: /Abrir a horda/ });
  await expect(contador).toContainText('3/6', { timeout: 30_000 });
  await page.keyboard.press('KeyL');
  const painel = page.locator('dialog.mochila[data-pagina=horda][open]');
  await expect(painel).toContainText('O círculo mostra só a vida.');
  await expect(painel).toContainText('Front tem 30% mais vida e ataca com 50% da força.');
  await expect(painel).toContainText('Caster tem 30% menos vida');
  const formacoes = painel.getByRole('group', { name: 'Formação da horda' });
  await expect(formacoes.getByRole('button')).toHaveCount(4);
  await formacoes.getByRole('button', { name: 'Proteger aliado' }).click();
  await expect(formacoes.getByRole('button', { name: 'Proteger aliado' })).toHaveAttribute('aria-pressed', 'true');
  await expect(painel).toContainText(/Domínio 50% · (Protegendo Mago|Ataque livre até um aliado se aproximar)/);
  const grupos = painel.locator('.lista-horda [role="group"]');
  await expect(grupos).toHaveCount(3);
  const selecionadas = grupos.locator('[aria-pressed=true]');
  const antes = await selecionadas.allTextContents();
  const troca = antes[0] === 'Front' ? 'Caster' : 'Front';
  const botao = grupos.first().getByRole('button', { name: troca });
  if (hasTouch) await botao.tap();
  else await botao.click();
  await expect(selecionadas).toHaveText([troca, ...antes.slice(1)]);
  await page.keyboard.press('KeyL');
  await expect(painel).toBeHidden();
  if (hasTouch) await contador.tap();
  else await contador.click();
  await expect(selecionadas).toHaveText([troca, ...antes.slice(1)]);
  await expect(painel.locator('.magias-horda')).toHaveCount(3);
  expect(await painel.locator('.conteudo-modal').evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await page.screenshot({ path: info.outputPath('horda.png') });
  const possuir = grupos.first().getByRole('button', { name: 'Possuir' });
  if (hasTouch) await possuir.tap(); else await possuir.click();
  await expect(painel).toBeHidden();
  await expect(contador).toContainText('Posse');
  await expect(page.getByTestId('habilidade-toque_funesto')).toBeVisible();
  await expect(page.getByTestId('habilidade-ceifa_de_almas')).toBeHidden();
  const diag = page.locator('#diag');
  await expect(diag).not.toHaveAttribute('data-celula', '5,5');
  const inicio = await diag.getAttribute('data-celula');
  await page.keyboard.down('KeyD');
  try {
    await expect.poll(() => diag.getAttribute('data-celula')).not.toBe(inicio);
  } finally {
    await page.keyboard.up('KeyD');
  }
  await page.screenshot({ path: info.outputPath('posse.png') });
  const alternar = page.getByTestId('movimento-classe-0');
  await expect(alternar).toBeVisible();
  await expect(alternar).toHaveAccessibleName(/Próxima invocação/);
  if (hasTouch) await alternar.tap(); else await page.keyboard.press('Shift');
  if (hasTouch) await contador.tap(); else await page.keyboard.press('KeyL');
  await grupos.nth(1).getByRole('button', { name: 'Voltar ao corpo' }).click();
  await expect(page.getByTestId('habilidade-ceifa_de_almas')).toBeVisible();
  // Duplo toque usa a posse sem consumir a troca física. V não deve armar o Posto.
  if (hasTouch) {
    // Em WebGL por software, uma ida ao Playwright pode demorar mais que os 250 ms do gesto.
    // Dispare os dois toques no mesmo turno do navegador, no botão real.
    await alternar.evaluate(botao => {
      for (let i = 0; i < 2; i++) {
        const toque = { pointerType: 'touch', pointerId: i + 1, bubbles: true, cancelable: true };
        botao.dispatchEvent(new PointerEvent('pointerdown', toque));
        botao.dispatchEvent(new PointerEvent('pointerup', toque));
      }
    });
  } else {
    await page.keyboard.press('Shift');
    await page.keyboard.press('Shift');
  }
  await expect(contador).toContainText('Posse');
  const voltar = page.getByTestId('movimento-classe-1');
  await expect(voltar).toHaveAccessibleName(/Voltar ao corpo/);
  await expect(voltar).toBeVisible();
  if (hasTouch) await voltar.tap(); else await page.keyboard.press('KeyV');
  await expect(contador).not.toContainText('Posse');
  await expect(alternar).toHaveAttribute('data-recarga', 'false');
  await expect(voltar).not.toHaveAttribute('data-mirando', 'true');
  await page.keyboard.press('KeyL');
  await grupos.last().getByRole('button', { name: 'Dispensar', exact: true }).click();
  await expect(grupos).toHaveCount(2);
  await expect(contador).toContainText('2/6');
  await painel.getByRole('button', { name: 'Diário' }).click();
  await expect(page.locator('dialog.mochila[open]')).toHaveAttribute('data-pagina', 'diario');
  await page.keyboard.press('KeyL');
  await painel.getByRole('button', { name: 'Dispensar todas as invocações' }).click();
  await expect(contador).toContainText('0/6');
  const posto = page.getByTestId('movimento-classe-1');
  await expect(posto).toBeDisabled();
  await expect(posto).toContainText('Sem servo');
  await expect(posto).toHaveAttribute('aria-description', /Servo do ossuário livre/);
  await page.keyboard.press('KeyV');
  await expect(page.locator('.aviso')).toContainText('Servo do ossuário livre');
  await expect(posto).not.toHaveAttribute('data-mirando', 'true');
});

test('Posto dos Mortos permite a troca imediata pelo botão sem pedir uma nova mira', async ({ page, hasTouch }) => {
  await page.goto('/');
  await page.addScriptTag({ content: semear });
  await expect(page.locator('body')).toHaveAttribute('data-semeado', 'sim');
  await page.goto('/?jogo=campanha&slot=1&diag=1');
  await expect(page.getByRole('button', { name: /Abrir a horda/ })).toContainText('3/6', { timeout: 30_000 });
  const posto = page.getByTestId('movimento-classe-1');
  await expect(posto).toBeEnabled();
  await page.keyboard.press('KeyV');
  await expect(posto).toContainText('Trocar');
  await expect(posto).toHaveAttribute('data-recarga', 'false');
  if (hasTouch) await posto.tap();
  else await posto.click();
  await expect(posto).not.toContainText('Trocar');
  await expect(posto).not.toHaveAttribute('data-mirando', 'true');
});

test('X curto, duplo e mantido separam formação e Forma de Névoa com servos', async ({ page, hasTouch }) => {
  const erros: string[] = [];
  page.on('pageerror', erro => erros.push(erro.message));
  await page.goto('/');
  await page.addScriptTag({ content: semear });
  await expect(page.locator('body')).toHaveAttribute('data-semeado', 'sim');
  await page.goto('/?jogo=campanha&slot=1&diag=1');
  const botao = page.getByTestId('movimento-classe-2');
  await expect(botao).toHaveAttribute('title', /Forma de Névoa/, { timeout: 30000 });
  const tocar = async () => { if (hasTouch) await botao.tap(); else await page.keyboard.press('KeyX'); };
  await tocar();
  await expect(botao).toHaveAttribute('aria-pressed', 'false');
  await page.waitForTimeout(350);
  // Os dois toques precisam cair na mesma janela ainda que um quadro de WebGL demore mais de 300 ms.
  await botao.evaluate((b, touch) => {
    for (let i = 0; i < 2; i++) {
      if (touch) {
        const init = { pointerType: 'touch', pointerId: i + 1, bubbles: true, cancelable: true };
        b.dispatchEvent(new PointerEvent('pointerdown', init));
        b.dispatchEvent(new PointerEvent('pointerup', init));
      } else {
        const init = { code: 'KeyX', key: 'x', bubbles: true, cancelable: true };
        window.dispatchEvent(new KeyboardEvent('keydown', init));
        window.dispatchEvent(new KeyboardEvent('keyup', init));
      }
    }
  }, hasTouch);
  await expect(page.locator('.barra.classe[data-tipo=dominio]')).toHaveAttribute('data-valor', /Defesa/);
  await expect(botao).toHaveAttribute('aria-pressed', 'false');
  if (hasTouch) {
    const ponto = await botao.boundingBox();
    if (!ponto) throw Error('Névoa não está visível');
    const cdp = await page.context().newCDPSession(page);
    const touchPoints = [{ x:ponto.x + ponto.width / 2, y:ponto.y + ponto.height / 2 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints });
    await page.waitForTimeout(1100);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
  } else {
    await page.keyboard.down('KeyX');
    await page.waitForTimeout(1100);
    await page.keyboard.up('KeyX');
  }
  await expect(botao).toHaveAttribute('aria-pressed', 'true');
  const tick = () => page.locator('#diag').getAttribute('data-tick').then(Number);
  const inicio = await tick();
  await expect.poll(tick, { timeout: 30000 }).toBeGreaterThan(inicio + 60);
  expect(erros).toEqual([]);
});

test('Roda da horda alterna favoritos, permite arrastar e respeita o cancelamento', async ({page,hasTouch},info) => {
  test.setTimeout(180000);
  const erros: string[] = [];
  page.on('pageerror', erro => erros.push(erro.message));
  await page.goto('/');
  await page.addScriptTag({content:semear});
  await page.goto('/?jogo=campanha&slot=1&diag=1');
  const caveira = page.getByRole('button',{name:/Abrir a horda/});
  const barra = page.locator('.barra.classe[data-tipo=dominio]');
  const roda = page.getByRole('group',{name:'Ordens da horda'});
  await expect(caveira).toContainText('3/6',{timeout:60000});
  if (hasTouch) {
    // Espere a caveira terminar de se posicionar no HUD antes de medir as coordenadas.
    await caveira.tap({trial:true});
    const p = await caveira.boundingBox();
    if (!p) throw Error('Sem caveira');
    const cdp = await page.context().newCDPSession(page);
    const x = p.x+p.width/2, y = p.y+p.height/2;
    const iniciar = () => cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    const soltar = () => cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    // Enfileira os eventos em ordem, sem esperar quatro viagens ao navegador entre os toques.
    await Promise.all([iniciar(),soltar(),iniciar(),soltar()]);
    await expect(barra).toHaveAttribute('data-valor',/Def\./);
    await iniciar();
    await expect(roda).toBeVisible();
    for (const nome of ['Proteger aliado','Ofensiva']) {
      const alvo = await roda.getByText(nome,{exact:false}).boundingBox();
      if (!alvo) throw Error('Setor ausente');
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:alvo.x+alvo.width/2,y:alvo.y+alvo.height/2}]});
      await expect(roda.locator('.escolhido')).toContainText(nome);
    }
    await expect(roda.locator('.escolhido')).toContainText('Ofensiva');
    await page.screenshot({path:info.outputPath('roda-celular.png')});
    await soltar();
    await cdp.detach();
  } else {
    await page.keyboard.press('Space');
    await expect(barra).toHaveAttribute('data-valor',/Def\./);
    await page.keyboard.down('Space');
    await expect(roda.locator('.setor-horda')).toHaveCount(8);
    await roda.locator('.centro-horda').hover({force:true});
    await page.keyboard.up('Space');
    await expect(barra).toHaveAttribute('data-valor',/Def\./);
    await page.keyboard.down('Space');
    await expect(roda).toBeVisible();
    await roda.getByText('Ofensiva',{exact:false}).hover({force:true});
    await expect(roda.locator('.escolhido')).toContainText('Ofensiva');
    await page.screenshot({path:info.outputPath('roda-pc.png')});
    await page.keyboard.up('Space');
  }
  await expect(roda).toBeHidden();
  await expect(barra).toHaveAttribute('data-valor',/Ofens\./);
  await page.keyboard.press('KeyL');
  const painel = page.locator('dialog.mochila[data-pagina=horda][open]');
  await expect(painel.getByRole('button',{name:'Ofensiva',exact:true})).toHaveAttribute('aria-pressed','true');
  const perfil = painel.getByRole('combobox',{name:'Composição Personalizada'});
  await perfil.selectOption('4');
  await expect(perfil).toHaveValue('4');
  const trava = painel.getByRole('switch').first();
  await trava.click();
  await expect(trava).toHaveAttribute('aria-checked','true');
  expect(erros).toEqual([]);
});
