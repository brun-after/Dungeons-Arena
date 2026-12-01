// node tools/sprites/conferir-equipados.mjs [classe ...]
// Exercita o catálogo, a aparência pública, os ossos das cinco classes e a montagem usada em combate.
import { chromium } from 'playwright';
import { createServer } from 'vite';
import classes from '../../src/data/classes.json' with {type:'json'};

async function conferirClasse(classe) {
  const { contexto, faseDeTexto, SALA_ABERTA } = await import('/tests/apoio/fases.ts');
  const { criarJogador } = await import('/src/entities/fabrica.ts');
  const { aparenciaDe } = await import('/src/progression/buffs.ts');
  const { equipamento3d } = await import('/src/render/adornos.ts');
  const { existeArma3d, existeAtlas } = await import('/src/render/personagens-3d.ts');
  const { estiloDoEquipamento } = await import('/src/data/desenho-equipado.ts');
  const { avancarVento } = await import('/src/render/vivos/skin-pano.ts');
  const { imagemDoArremesso } = await import('/src/render/texturas-arremessadas.ts');
  const { pedidoVivo } = await import('/src/render/vivos/pedido-vivo.ts');
  const { PalcoVivo } = await import('/src/render/vivos/palco-vivo.ts');
  const { grauDe, GRAUS } = await import('/src/progression/graus.ts');
  const { FORMAS_ITEM, idItemBase } = await import('/src/progression/gerar-item-base.ts');
  const { idItemGerado } = await import('/src/progression/gerar-item.ts');
  const { desenhoDeAljava, instrumentoDoDesenho, habilidadesDosInstrumentos, tomoDeApoio } = await import('/src/data/instrumentos.ts');
  const { estadoDoPersonagem } = await import('/src/render/quadros-personagem.ts');
  const { default: arsenal } = await import('/src/data/armas.json');
  const { default: antigos } = await import('/src/data/itens-base.json');
  const ctx = contexto(faseDeTexto(SALA_ABERTA)), conteudo = ctx.conteudo;
  const jogador = criarJogador(conteudo.classes.get(classe), 'prova', 1, 1, ctx.balance);
  const palco = new PalcoVivo(1, 0.35);
  const ids = [...conteudo.itens.values()].filter(i => i.tipo === 'equipamento').map(i => i.id);
  for (const {base} of antigos.bases) for (const raridade of GRAUS) ids.push(idItemGerado(base, 1, raridade, 1));
  for (const {base} of conteudo.itensComFormas.bases.values()) {
    for (const forma of FORMAS_ITEM) {
      const estilos = new Set();
      for (let semente = 1; semente <= 120 && estilos.size < 3; semente++) {
        const id = idItemBase(base, forma, null, 1, semente);
        const estilo = estiloDoEquipamento(conteudo.itens.get(id));
        if (!estilos.has(estilo)) ids.push(id);
        estilos.add(estilo);
      }
      if (estilos.size !== 3) throw Error(base + '/' + forma + ' sem as três direções');
    }
  }
  let total = 0, reservas = 0;
  let ator;
  const estadoDasPartes = objeto => {
    const partes = [];
    objeto.traverse(p => {
      if (p !== objeto && p.name) partes.push([p.name,p.visible,...p.position,...p.quaternion,...p.scale]);
    });
    return JSON.stringify(partes);
  };
  for (const id of ids) {
    const item = conteudo.itens.get(id);
    for (const slot of item.slotPadrao === 'arma_principal' ? [item.slotPadrao,'arma_secundaria'] : [item.slotPadrao]) {
      const exigir = (ok, msg) => { if (!ok) throw Error([classe,id,slot,msg].join(' / ')); };
      jogador.bolsa.equipamento = { [slot]: {itemId:id, invId:'prova', qtd:1, ref:null} };
      const ap = aparenciaDe(ctx,jogador);
      const eq = equipamento3d(classe, ap, existeArma3d, existeAtlas);
      const p = pedidoVivo('prova', classe, ap, eq, 'parado', 0, 0, 0);
      if (!ator) {
        exigir(await palco.retrato(p, 96, 128), 'rig indisponível');
        ator = palco.retratoEmCache.ator;
      }
      palco.vestir(ator,p);
      palco.posar(ator,p);
      const desenho = ap.desenhos[slot], instrumento = instrumentoDoDesenho(desenho);
      const secundaria = slot === 'arma_secundaria', arma = secundaria ? ap.secundaria : ap.arma;
      const aljava = desenhoDeAljava(desenho), apoio = secundaria && tomoDeApoio(desenho, arma);
      const reserva = secundaria && !!arma && arma !== 'escudo';
      exigir(!!ator.bainha === reserva, 'suporte das costas');
      const mao = slot === 'arma_principal' || secundaria;
      let objeto;
      if (instrumento) objeto = ator.extras.find(x => x.name === 'instrumento-de-classe');
      else if (aljava) objeto = ator.extras.find(x => x.name === 'municao-da-aljava');
      else if (mao) objeto = ator.extras.find(x => x.name === 'arma-equipada-' + (secundaria?'l':'r'));
      if (mao) {
        exigir(objeto?.parent?.name === (aljava?'spine_03':secundaria?'hand_l':'hand_r'), 'encaixe');
        const malhas = [];
        objeto.traverse(x => { if (x.isMesh && x.geometry.attributes.position.count > 0) malhas.push(x); });
        exigir(malhas.length, 'modelo vazio');
        if (!aljava && !instrumento) exigir(objeto.getObjectByName(desenho), 'usou modelo genérico');
      }
      if (!mao || (aljava && !instrumento)) {
        const chave = aljava ? 'aljava||'+desenho : [slot,p.pecas[slot] ?? '',desenho].join('|');
        const malhas = ator.base.pecas.get(chave)?.malhas;
        exigir(malhas?.some(m => m.geometria.attributes.position.count && m.geometria.attributes.skinWeight), 'peça sem geometria ligada aos ossos');
        if (slot === 'capa') {
          exigir(ator.vento && ator.panos.length, 'tecido sem movimento');
          const {estado,u} = ator.vento;
          avancarVento(estado,u,true,0,100);
          avancarVento(estado,u,true,0.5,160);
          exigir(u.uVento.value.w > 0 && estado.giro !== 0, 'capa parada ao caminhar e girar');
        }
      }
      if (mao) {
        const repouso = instrumento && estadoDasPartes(objeto);
        const basico = arsenal.armas[arma];
        const habilidade = instrumento && habilidadesDosInstrumentos[instrumento] || (aljava?'tiro':apoio?'dardo_arcano':arma==='escudo'?'investida_de_escudo':basico?.basico);
        const golpe = aljava?'disparo':basico?.golpe ?? null;
        p.estado = estadoDoPersonagem({morto:false,golpeando:!apoio,conjurando:apoio,andando:false,golpe});
        p.golpe = {habilidade, esquerda:reserva, variacao:0, comPreparo:true, preparo:0.8, desdeMs:null};
        p.fracao = 0.8;
        palco.posar(ator,p);
        palco.endireitar(ator,p);
        if (basico?.golpe === 'disparo') exigir(objeto.getObjectByName('corda-armada')?.visible, 'arco sem puxada');
        if (apoio) exigir(ator.folios.some(l => l.userData.apoio && l.getObjectByName('pasta-frontal').rotation.y < -0.3), 'tomo de apoio fechado');
        if (reserva) exigir(ator.bainha.anterior === 1, 'arma não terminou o saque');
        p.golpe.desdeMs = 30;
        palco.posar(ator,p);
        if (instrumento) exigir(estadoDasPartes(objeto) !== repouso, 'instrumento sem resposta à habilidade');
        if (basico?.golpe === 'arremesso') {
          exigir(imagemDoArremesso(desenho, ap.acabamentos[slot]), 'sem imagem em voo');
          exigir(!objeto.visible, 'arma duplicada após o arremesso');
        }
        if (basico?.golpe === 'disparo') exigir(!objeto.getObjectByName('corda-armada').visible, 'flecha presa após disparo');
        if (aljava) {
          exigir(objeto.getObjectByName('flecha-pronta')?.visible === false, 'flecha não saiu');
          p.estado = 'parado';
          palco.posar(ator,p);
          exigir(objeto.getObjectByName('flecha-pronta')?.visible, 'aljava não recarregou');
        }
        if (apoio) exigir(p.grauDoApoio === grauDe(item.raridade), 'grau do tomo');
        if (reserva) reservas++;
      }
      total++;
    }
  }
  palco.destruir();
  return {classe, itens:ids.length, montagens:total, reservas};
}

const filtro = new Set(process.argv.slice(2));
const server = await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  for (const {id} of classes.classes.filter(c => !filtro.size || filtro.has(c.id))) {
    const page = await browser.newPage();
    await page.route('**/conferencia', r => r.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}));
    await page.goto(server.resolvedUrls.local[0] + 'conferencia');
    console.log(await page.evaluate(conferirClasse,id));
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
