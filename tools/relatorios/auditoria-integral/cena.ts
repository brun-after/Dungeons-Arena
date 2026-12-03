import { DT_MS } from '../../../src/core/loop';
import { Application, Container, Sprite, Texture } from 'pixi.js';
import { criarEstado } from '../../../src/core/estado';
import { gravarPreferencias, lerPreferencias } from '../../../src/plataforma/preferencias';
import { montarCena } from '../../../src/ui/cena';
import { catalogo, ctx, type Caso } from './catalogo';
import { montarCombate } from './combate';
import { roteiro } from './roteiro';
export { catalogo, roteiro };
const esperar = () => new Promise<void>(resolve => requestAnimationFrame(() => { resolve(); }));

export async function preparar() {
  gravarPreferencias({ ...lerPreferencias(), qualidade: 'alto', camera: 'centralizada', movimentoReduzido: 'nunca' });
  let estado = criarEstado({ semente: 153, faseId: ctx.fase.id });
  const raiz = document.querySelector<HTMLElement>('main');
  if (!raiz) throw Error('Contêiner da cena ausente');
  let app: Application | undefined;
  // O palco vive em montarCena. Interceptamos seu render uma vez para inspecionar pixels reais.
  const renderizar = Object.getOwnPropertyDescriptor(Application.prototype,'render')?.value as ((this:Application)=>void) | undefined;
  if (!renderizar) throw Error('Render do Pixi indisponível');
  const receberPalco = (instancia: Application) => { app = instancia; };
  Application.prototype.render = function(this: Application) { receberPalco(this); renderizar.call(this); };
  const cena = await montarCena({ raiz, ctx, idLocal: 'observador', estado: () => estado, emitir: () => undefined });
  if (!cena) throw Error('O cliente não conseguiu iniciar o palco');
  const fonte = raiz.querySelector<HTMLCanvasElement>('.palco canvas');
  if (!fonte) throw Error('Canvas do cliente indisponível');
  const real = performance.now.bind(performance);
  let tempo = real();
  let simulado = false;
  let focoDaCamera: {x:number;y:number} | undefined;
  const aquecidos = new Set<string>();
  Object.defineProperty(performance, 'now', { configurable: true, value: () => simulado ? tempo : real() });
  const desenhar = () => { cena.quadro({ alpha: 0, agoraMs: tempo, posicao: e => ({ x: e.px, y: e.py }), ...(focoDaCamera && {focoDaCamera}) }); };
  const temFigura = (corpo: Container): boolean => corpo.visible && corpo.renderable &&
    ((corpo instanceof Sprite && corpo.texture !== Texture.EMPTY && corpo.texture !== Texture.WHITE) || corpo.children.some(temFigura));
  const provaCorpo = (id: string): number => {
    const palco = app;
    const corpo = palco?.stage.getChildByLabel(id + ':corpo', true);
    if (!palco || !corpo || !temFigura(corpo)) return 0;
    const area = document.createElement('canvas');
    area.width = fonte.width; area.height = fonte.height;
    const g = area.getContext('2d', { willReadFrequently: true });
    if (!g) throw Error('Leitura de corpo indisponível');
    const leitura = () => { g.drawImage(fonte,0,0); return g.getImageData(0,0,area.width,area.height).data; };
    palco.render();
    const com = leitura();
    corpo.renderable=false;
    let sem;
    try { palco.render(); sem=leitura(); }
    finally { corpo.renderable=true; palco.render(); }
    let pixels=0;
    for(let n=0;n<com.length;n+=4) if(Math.abs((com[n] ?? 0)-(sem[n] ?? 0))+Math.abs((com[n+1] ?? 0)-(sem[n+1] ?? 0))+Math.abs((com[n+2] ?? 0)-(sem[n+2] ?? 0))>18) pixels++;
    return pixels;
  };
  const aquecer = async () => {
    for (let i = 0; i < 24; i++) { await esperar(); tempo = real(); desenhar(); }
    simulado = true;
  };
  const captura = async (caso: Caso) => {
    const dados = roteiro(caso);
    simulado = true;
    const base = tempo + 150000;
    tempo = base - 1500;
    estado = criarEstado({ semente: 153, faseId: ctx.fase.id });
    desenhar(); tempo += 1000; desenhar();
    const c = montarCombate(caso);
    focoDaCamera = undefined;
    if (caso.id==='basico_colheita') focoDaCamera={x:5.5,y:6};
    else if (['basico_arco','basico_arpeu','basico_falcoeiro','basico_shuriken','bumerangue'].includes(caso.id))
      focoDaCamera={x:(c.ator.x+c.inimigo.x)/2,y:(c.ator.y+c.inimigo.y)/2};
    estado = c.es;
    tempo = base;
    // Dá ao cliente quadros para receber as texturas do GLB e seu atlas nativo.
    const modelo = caso.preset ?? caso.classe;
    const preparacao = aquecidos.has(modelo) ? 2 : 23;
    for (let i=0; i<preparacao; i++) { desenhar(); await esperar(); }
    const participantes = estado.entidades.filter(e => !e.morto && [c.ator.id,c.inimigo.id,c.aliado.id].includes(e.id));
    const pixelsCorpos: Record<string,number> = {};
    for (const e of participantes) {
      let n = provaCorpo(e.id);
      for (let i=0; n<20 && i<45; i++) {
        for(let j=0; j<3; j++) { desenhar(); await esperar(); }
        n=provaCorpo(e.id);
      }
      if(n<20) throw Error('Modelo da entidade sem pixels visíveis: ' + e.id + ' (' + e.preset + ')');
      pixelsCorpos[e.id]=n;
    }
    aquecidos.add(modelo);
    const inicio = c.inicio;
    const largura = 414, altura = 236, cabecalho = 53, legenda = 27;
    const colunas = 2, linhas = Math.ceil(dados.quadros.length / colunas);
    const folha = document.createElement('canvas');
    folha.width = largura * colunas; folha.height = cabecalho + linhas * (altura + legenda);
    const g = folha.getContext('2d');
    if (!g) throw Error('Canvas de composição indisponível');
    g.fillStyle = '#151821'; g.fillRect(0,0,folha.width,folha.height);
    g.font = 'bold 20px system-ui'; g.fillStyle = '#f5f1ed'; g.fillText(caso.nome, 12, 24);
    g.font = '13px system-ui'; g.fillStyle = '#bcc7d5'; g.fillText(caso.grupo + ' / ' + caso.id + '  ·  ' + dados.rota, 12, 44, folha.width - 24);
    const assinaturaPixels: number[] = [];
    const estadosDosQuadros: { tick: number; corpos: unknown[]; solos: number; armadilhas: number; campos:unknown[]; projeteis?:unknown[] }[] = [];
    const registrar = (i: number) => {
      const q = dados.quadros[i]; if (!q) return;
      const x = i % colunas * largura, y = cabecalho + Math.floor(i / colunas) * (altura + legenda);
      const ampla = ['circulo_de_amparo','dizimo_vital','telecinese','purificacao','salto_do_duende','sorver_seiva','fusao_borda','erguer_estatua','pedra_arremessada','caco_de_vidro','armar_teia','inspirar_fornalha','soprar_fornalha','pregacao','runa_do_medroso'].includes(caso.id) ||
        c.hab?.efeitos.some(e => e.tipo === 'invocar_temporario' || e.tipo==='invocar') || caso.grupo === 'movimentos' || caso.id.startsWith('cogumelo_bomba') ||
        /^(campo|muro)_/.test(caso.id) || caso.grupo==='geradas' && c.hab?.politicaImpacto==='area' ||
        ['leitura_medo','leitura_sombra','leitura_hesitacao','leitura_onda_runa'].includes(caso.id);
      const escala = ampla || caso.id === 'basico_colheita' ? 0.96 : c.hab?.politicaImpacto === 'proprio' || caso.grupo === 'passivas' ? 0.52 : 0.80;
      const sw = fonte.width * escala, sh = fonte.height * escala;
      g.drawImage(fonte, (fonte.width-sw)/2, (fonte.height-sh)*0.48, sw, sh, x, y, largura, altura);
      const dadosCor = g.getImageData(x,y,largura,altura).data;
      const cores = new Set<number>();
      for(let n=0;n<dadosCor.length;n+=124) cores.add((dadosCor[n] ?? 0)*65536 + (dadosCor[n+1] ?? 0)*256 + (dadosCor[n+2] ?? 0));
      if (cores.size < 16) throw Error(`Quadro vazio: ${caso.id} / ${q.etapa} / ${cores.size}`);
      assinaturaPixels.push(cores.size);
      estadosDosQuadros.push({ tick: estado.tick, corpos:estado.entidades.map(e=>({
        id:e.id, preset:e.preset, x:+e.px.toFixed(2), y:+e.py.toFixed(2), hp:e.hp, hpMax:e.hpMax,
        ...(e.invocacao?{dono:e.invocacao.donoId,necromancia:e.invocacao.necromancia,modeloOriginal:e.invocacao.modeloOriginal,
          desde:e.invocacao.criadoTick,expira:e.invocacao.expiraTick===Number.MAX_SAFE_INTEGER?null:e.invocacao.expiraTick}:{}),
        estados:e.efeitos.filter(f=>f.ateTick>estado.tick).map(f=>({tipo:f.tipo,valor:f.valor,pct:f.pct,fim:f.ateTick})),
      })), solos:estado.solos?.length ?? 0, armadilhas:estado.armadilhas.length,
      ...(caso.id==='rajada'?{projeteis:estado.projeteis.map(p=>({id:p.id,habilidade:p.habilidadeId,x:p.x,y:p.y}))}:{}),
      campos:(estado.camposTaticos??[]).map(f=>({x:f.x,y:f.y,raio:f.raio,tipo:f.tipo,id:f.habilidadeId,fim:f.ateTick})) });
      g.fillStyle = '#eff2f4'; g.font = 'bold 13px system-ui'; g.fillText(q.etapa, x + 9, y + altura + 18);
      g.fillStyle = '#b3bece'; g.font = '12px monospace'; g.textAlign='right';
      g.fillText(`+${Math.round((q.tick-inicio)*DT_MS)} ms  ·  t${q.tick}`, x+largura-8,y+altura+18);
      g.textAlign='left';
    };
    let index = 0;
    if (caso.grupo === 'movimentos' && caso.id === 'troca_de_companheiro') {
      desenhar();
      registrar(index++);
    }
    c.iniciar();
    while (index < dados.quadros.length) {
      const proximo = dados.quadros[index];
      if (!proximo) break;
      tempo = base + (estado.tick-inicio)*DT_MS;
      for (const ev of c.eventos.splice(0)) cena.bus.emitir(ev.t, ev);
      const distancia = proximo.tick - estado.tick;
      // O combate avança em todos os ticks. A renderização aquece as partículas na aproximação
      // de cada foto e anota no mesmo quadro o impacto entregue pelo barramento.
      if (distancia <= 0 || distancia < 54 && estado.tick % 3 === 0) desenhar();
      if (distancia <= 0) {
        // Um reforço ou uma obra pode trazer um atlas ainda não utilizado por esta página.
        // Mantemos o mesmo tick de combate até a figura assíncrona receber sua primeira textura.
        for (const e of estado.entidades) if ((pixelsCorpos[e.id] ?? 0)<20 && !e.morto) {
          const nome=e.id+':corpo';
          for(let tentativa=0; tentativa<40; tentativa++) {
            const corpo=app?.stage.getChildByLabel(nome,true);
            if(corpo && temFigura(corpo)) break;
            await esperar(); desenhar();
          }
          pixelsCorpos[e.id]=provaCorpo(e.id);
        }
        desenhar(); registrar(index++); if (index === dados.quadros.length) break;
      }
      c.passo();
    }
    return { ...dados, pixelsCorpos, assinaturaPixels, estadosDosQuadros, imagem: folha.toDataURL('image/webp',0.86).split(',')[1] };
  };
  return { aquecer, captura, catalogo };
}
