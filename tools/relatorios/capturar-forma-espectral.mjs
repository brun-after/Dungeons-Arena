import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

// node tools/relatorios/capturar-defesas.mjs --forma-espectral
// --referencia=../checkout-antigo repete a cena usando o código desse checkout, com os mesmos recursos visuais.
async function sequencia(contexto, css, referencia = false) {
  console.log(referencia ? 'Abrindo a cena de referência' : 'Abrindo a cena da Forma espectral');
  const aba = await contexto.newPage();
  const erros = new Set();
  aba.on('console', msg => {
    const mensagem = msg.text();
    if (msg.type() !== 'error' && !/gl\.getProgramInfoLog|WebGL: INVALID_/i.test(mensagem)) return;
    if (!erros.has(mensagem)) console.error(`[${msg.type()}] ${mensagem}`);
    erros.add(mensagem);
  });
  aba.on('pageerror', erro => erros.add(erro.message));
  await aba.goto('http://prova.local/?diag=1' + (referencia ? '&referencia=1' : ''));
  await aba.addStyleTag({ content: css + '\n.camada-ui,.diagnostico{display:none!important}' });
  await aba.evaluate(async () => { globalThis.prova = await globalThis.Prova.prepararEspectral(); });
  await aba.evaluate(async () => {
    for (let i = 0; i < 65; i++) {
      globalThis.prova.aquecer();
      await new Promise(globalThis.requestAnimationFrame);
    }
  });
  const diagrama = aba.locator('.diagnostico');
  const centro = await diagrama.getAttribute('data-tela');
  if (!centro) throw Error('Não foi possível projetar a posição real do Guerreiro.');
  const [cx, cy] = centro.split(',').map(Number);
  await aba.mouse.move(cx, cy);
  for (let i = 0; i < 10; i++) await aba.mouse.wheel(0, -120);
  await aba.evaluate(() => { for (let i = 0; i < 34; i++) globalThis.prova.aquecer(); });
  const fotos = [];
  const etapas = referencia ? ['antes', 'ativar'] : ['antes', 'ativar', 'cruzar', 'expirar'];
  for (const etapa of etapas) {
    console.log('Fotografando ' + etapa);
    if (etapa !== 'antes') await aba.evaluate(async nome => { await globalThis.prova[nome](); }, etapa);
    if (erros.size) throw Error('Falha da cena: ' + [...erros].join(', '));
    const dados = await aba.evaluate(() => globalThis.prova.dados());
    console.log(etapa, dados);
    const esperado = etapa === 'ativar' || etapa === 'cruzar';
    if (dados.ativo !== esperado || dados.esquiva !== (esperado ? 20 : 0) || dados.bloqueado === esperado)
      throw Error('Estado inesperado na etapa ' + etapa + ': ' + JSON.stringify(dados));
    const d = await diagrama.getAttribute('data-tela');
    const [x, y] = d.split(',').map(Number);
    const viewport = aba.viewportSize();
    const largura = 278, altura = 192;
    const clip = { x: Math.max(0, Math.min(viewport.width - largura, Math.round(x - largura / 2))),
      y: Math.max(0, Math.min(viewport.height - altura, Math.round(y - altura * .62))), width: largura, height: altura };
    const png = await aba.screenshot({ clip });
    fotos.push({ etapa, dados, png: png.toString('base64') });
  }
  if (erros.size) throw Error('Falha da cena: ' + [...erros].join(', '));
  await aba.close();
  return fotos;
}

export async function capturarFormaEspectral({ contexto, browser, css, raiz, comparar }) {
  const atuais = await sequencia(contexto, css);
  const r = atuais[0].dados;
  const fim = atuais.at(-1).dados;
  if (Math.abs(r.y - fim.y) > .02 || r.x >= r.avatarX || fim.x <= fim.avatarX || fim.tick < fim.expiracao)
    throw Error('A rota ou a duração da demonstração divergiu do caso de base: ' + JSON.stringify({ r, fim }));
  const antigas = comparar ? await sequencia(contexto, css, true) : [];
  const segundos = d => ((d.tick - d.aplicacao) / 60).toFixed(2).replace('.', ',') + ' s após o efeito';
  const placas = [
    ['Antes da conjuração', 'O Guerreiro se aproxima. O corpo do Espantalho bloqueia a passagem.'],
    ['Forma ativa, em repouso', 'O Guerreiro permanece parado depois que a abertura termina.'],
    ['Travessia do Espantalho', 'A rota coloca os dois corpos na mesma célula.'],
    ['Depois da expiração', 'Do outro lado da criatura, o Guerreiro volta a ocupar espaço.'],
  ];
  const cartao = (foto, titulo, descricao) => {
    const d = foto.dados, instante = d.aplicacao < 0 ? 'Sem postura' : segundos(d);
    return '<figure><img src="data:image/png;base64,' + foto.png + '"><figcaption><small>' + instante +
      '</small><h2>' + titulo + '</h2><p>' + descricao + '</p><footer>' + (d.bloqueado ? 'Colisão ativa' : 'Corpos atravessáveis') +
      ' &nbsp;·&nbsp; ' + (d.ativo ? 'Esquiva da postura 20%' : 'Sem esquiva da postura') + '</footer></figcaption></figure>';
  };
  const folha = await browser.newPage({ viewport: { width: 990, height: 1400 }, deviceScaleFactor: 1 });
  const duracao = ((fim.expiracao - fim.aplicacao) / 60).toFixed(2).replace('.', ',');
  const titulo = '<header><div>Guerreiro &nbsp;/&nbsp; habilidade comum de trevas</div><h1>Forma espectral</h1>' +
    '<p>Quatro instantes da mesma conjuração. Duração observada de ' + duracao + ' s. O Espantalho é um avatar sólido.</p></header>';
  const historia = atuais.map((foto, i) => cartao(foto, ...placas[i])).join('');
  const comparacao = antigas.length ? '<aside><h3>A postura em repouso, antes e depois da correção</h3><section>' +
    cartao(antigas[1], 'Versão anterior', 'A abertura terminou. O estado continua ativo no Guerreiro.') +
    cartao(atuais[1], 'Versão corrigida', 'Mesmo personagem, comando, posição e instante da simulação.') + '</section></aside>' : '';
  await folha.setContent('<meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;padding:28px;background:#161920;color:#f3eee5;font:16px system-ui}header,aside{margin:0 0 18px}header div,small{color:#ccafe6;font-size:13px}h1{font-size:34px;margin:2px 0 5px}header p,h2,p,figure{margin:0}section{display:grid;grid-template-columns:1fr 1fr;gap:16px}figure{background:#232731;border:1px solid #3c404a}img{display:block;width:100%;height:auto}figcaption{padding:12px 15px 14px}h2{margin:3px 0 4px;font-size:20px}p{line-height:1.4;color:#d6d8dc}footer{margin-top:7px;font-size:13px;color:#d1c1e3}h3{margin:20px 0 10px;font-size:20px}</style><main>' + titulo + '<section>' + historia + '</section>' + comparacao + '</main>');
  await folha.locator('img').evaluateAll(imgs => Promise.all(imgs.map(img => img.decode())));
  const pasta = resolve(raiz, 'docs/imagens');
  await mkdir(pasta, { recursive: true });
  await folha.locator('body').screenshot({ path: resolve(pasta, 'forma-espectral.png') });
  console.log('Forma espectral', atuais.map(({ etapa, dados }) => ({ etapa, ...dados })));
  await folha.close();
}
