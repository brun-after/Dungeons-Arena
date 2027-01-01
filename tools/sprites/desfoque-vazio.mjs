/* global document, Image */
// node tools/sprites/desfoque-vazio.mjs após gerar o atlas da skin.
// Uma máscara pequena para cada pose a pé. Nenhum filtro por quadro no jogo.
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const assets = join(import.meta.dirname, '../../src/assets');
const atlas = JSON.parse(readFileSync(join(assets,'personagens/catalogo.json'),'utf8'))['necromante-vazio'];
const imagem = readFileSync(join(assets,'personagens/necromante-vazio.webp')).toString('base64');
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const webp = await page.evaluate(async ({ atlas:a, imagem }) => {
    const img = new Image();
    img.src = 'data:image/webp;base64,'+imagem;
    await img.decode();
    const folha = document.createElement('canvas');
    const celula = document.createElement('canvas');
    const w=celula.width=108, h=celula.height=132;
    const poses = ['andar','andarGolpe','andarConjurar'].flatMap(estado=>{
      const {inicio,n} = a.estados[estado];
      return Array.from({length:n},(_,i)=>inicio+i);
    });
    folha.width = w*poses.length;
    folha.height = h*8;
    const ctx = folha.getContext('2d'), g = celula.getContext('2d');
    const k = 48/a.pxCelula;
    g.filter = 'blur(1.35px)';
    for(const [i,j] of poses.entries()) for(let d=0;d<8;d++) {
      g.clearRect(0,0,w,h);
      g.drawImage(img, j%a.faixa*a.quadroL, (8*Math.floor(j/a.faixa)+d)*a.quadroA,
        a.quadroL,a.quadroA,w/2-k*a.ancoraX,96-k*a.ancoraY,k*a.quadroL,k*a.quadroA);
      ctx.drawImage(celula,i*w,d*h);
    }
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#060411';
    ctx.fillRect(0,0,folha.width,folha.height);
    return folha.toDataURL('image/webp',.95);
  },{atlas,imagem});
  writeFileSync(join(assets,'animacoes/desfoque-vazio.webp'),Buffer.from(webp.split(',')[1],'base64'));
} finally {
  await browser.close();
}
