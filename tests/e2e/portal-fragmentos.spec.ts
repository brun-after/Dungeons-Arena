import { test, expect } from '@playwright/test';
import { build } from 'esbuild';

test('portal de fragmentos busca região, vila e entrada antes da confirmação', async ({ page }, info) => {
  const script = await build({ stdin: { resolveDir: process.cwd(), loader: 'ts', contents: `
    import { abrirPortalTemporario } from './src/ui/portal-mapa';
    import { criarOrientacaoMundo } from './src/ui/orientacao-mundo';
    const reino = { nome: 'Reino Central', perigos:{ normal:{elitePct:0} },
      masmorras:[{id:'gruta', nivel:24, salas:9, andares:3}], regioes: [
      { id:'centro', nome:'Vila do Centro', perigo:'normal', nivel:[1,4], estruturas:[] },
      { id:'sul', nome:'Pântano do Sul', perigo:'normal', nivel:[10,15], faixas:[[7,9],[18,22]], vila:{ nome:'São João' }, estruturas:[
        { nome:'Gruta do Orvalho', destino:{tipo:'masmorra', id:'gruta'} }
      ] },
    ] };
    abrirPortalTemporario({
      reino, lugar:'regiao:centro', quantos:1,
      historico:{ descobertas:['regiao:centro','regiao:sul'], masmorras:{} },
      orientacao:criarOrientacaoMundo(), idLocal:'eu', estado:()=>null,
      ctxDe:async lugar => {document.body.dataset.mapa=lugar; return null;},
      abrir:(lugar,x,y)=>{document.body.dataset.viagem=[lugar,x,y].join(',');},
    });
  ` }, bundle: true, format: 'iife', platform: 'browser', write: false,
  // O teste abre o seletor sem carregar as miniaturas do inventário via Vite.
  loader: { '.css': 'empty', '.webp': 'empty' },
  define: { 'import.meta.glob': 'miniaturasVazias' }, banner: { js: 'const miniaturasVazias = () => ({});' } });
  await page.goto('/');
  await page.addStyleTag({ path: 'src/ui/tema-mundo.css' });
  await page.addScriptTag({ content: script.outputFiles[0]?.text ?? '' });
  const portal = page.getByRole('dialog', { name: 'Portal temporário' });
  const busca = portal.getByRole('searchbox', { name: 'Buscar região ou vila' });
  const lista = portal.getByRole('combobox');
  const confirmar = portal.getByRole('button', { name: 'Abrir o portal' });
  await expect(lista).toHaveValue('regiao:centro');
  const status = portal.getByRole('status');
  await expect(status).toContainText('Inimigos Nv. 1–9');
  await busca.fill('inexistente');
  await expect(portal.getByText('Nenhum destino com esse nome.')).toBeVisible();
  await expect(confirmar).toBeHidden();
  await busca.fill('  PANTANO   DO ');
  await expect(portal.locator('.resultados-regiao button:visible')).toHaveCount(1);
  await expect(portal.locator('.resultados-regiao button:visible')).toContainText('Inimigos Nv. 7–22');
  await page.screenshot({ path: info.outputPath('portal-busca.png') });
  await portal.getByRole('button', { name: /Pântano do Sul/ }).click();
  await expect(busca).toHaveValue('');
  await expect(lista).toHaveValue('regiao:sul');
  await expect(status).toContainText('Inimigos Nv. 7–22');
  await expect(lista.locator('option:checked')).toContainText('Inimigos Nv. 7–22');
  await expect(page.locator('body')).toHaveAttribute('data-mapa', 'regiao:sul');
  await expect(confirmar).toBeDisabled();
  await lista.selectOption('regiao:centro');
  await busca.fill('sao joao');
  await busca.press('Enter');
  await expect(lista).toHaveValue('regiao:sul');
  await busca.fill('gruta');
  await busca.press('Enter');
  await expect(lista).toHaveValue('masmorra:gruta');
  await expect(status).toContainText('Inimigos Nv. 24–28');
  await expect(page.locator('body')).not.toHaveAttribute('data-viagem');
  await confirmar.click();
  await expect(page.locator('body')).toHaveAttribute('data-viagem', 'masmorra:gruta,0,0');
});
