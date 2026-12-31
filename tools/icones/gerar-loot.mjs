// node --import tsx tools/icones/gerar-loot.mjs
// Empacota as ilustrações originais, o equipamento e as gravuras de habilidade fora do jogo.
// A folha de origem tem 12 colunas. Cada linha abaixo descreve meia fileira, da esquerda para a direita.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { conteudoOficial } from '../../src/core/conteudo.ts';
import { desenhoEquipado, estiloDoEquipamento } from '../../src/data/desenho-equipado.ts';
import { ICONES_DE_MADEIRA } from '../../src/data/icones-madeiras.ts';
import { planoDaSkill } from '../../src/ui/gravuras/plano.ts';

const origens = `
minerio_ferro minerio_prata minerio_cobre minerio_ambar minerio_obsidiana minerio_abissal
minerio_lunita minerio_celeste cristal_arcano fragmento_portal cristal_de_gelo geodo_vivo
erva_curativa erva_lunar flor_de_fogo flor_de_neve folha_nevoa raiz_ferrea
orquidea_fenix musgo_fosforo esporo_pulmao gosma_de_slime resina_negra seiva_venenosa
lenha madeira_antiga couro_de_troll pano_cultista vela_rasgada seda_de_aranha
lasca_de_marmore areia_vitrea pena_de_penitente pluma_de_vento bobina_voltaica vidro_de_raio
presa_de_lobo presa_de_orc presa_de_vampiro chifre_de_demonio dente_de_ouro orelha_de_goblin
osso_antigo olho_da_bruxa coracao_infernal mascara_partida filacterio_rachado cinza_de_alma
escama_de_dragao escama_ignea escama_glacial escama_trovejante escama_peconhenta breu_liquido
nucleo_igneo nucleo_glacial nucleo_trovejante nucleo_peconhento po_de_sonho geada_eterna
brasa_de_vidro sal_de_fenda pedra_runica runa_de_fusao runa_fogo runa_gelo
runa_raio runa_veneno runa_psiquico runa_terra runa_trevas runa_sagrado
pocao_vida pocao_mana pocao_vida_maior pocao_mana_maior pocao_brisa pocao_seiva
pocao_orvalho pocao_casca pocao_brasa pocao_ritmo pocao_junco pocao_tenacidade
pocao_impulso pocao_miragem pocao_bifurcacao pocao_agulha pocao_cometa pocao_certeza
pocao_fonte pocao_espectro pocao_aurora pocao_voo pocao_invisibilidade pocao_camuflagem
pocao_lobo pocao_urso pocao_sapo pocao_falcao pocao_tatu pocao_cervo
pocao_revoada pocao_socorro pocao_partilha pocao_marcha pocao_vigilia pocao_coro
pocao_estandarte pocao_dispersao pocao_primavera pocao_fortaleza pocao_enxame pocao_geada
pocao_espinhos pocao_fuligem pocao_vespa pocao_combustao pocao_fraqueza pocao_mudez
pocao_desarme pocao_ruptura pocao_inverno pocao_pesadelo pocao_delirio pocao_eclipse
essencia_fogo essencia_gelo essencia_raio essencia_veneno essencia_terra essencia_sombra
essencia_sagrado essencia_psiquico essencia_tecnica essencia_arcana essencia_suporte essencia_fusao
chave_ferro kit_de_engenho chave_cripta fragmento_eco portal_temporario runa_vento
elixir_bosque elixir_entalhe elixir_palha elixir_abismo elixir_rebobinar elixir_hidra
elixir_aurora elixir_nevoeiro elixir_vitral elixir_cometa elixir_motim elixir_boreal
elixir_eclipse elixir_banquete elixir_pavio elixir_coro elixir_fome elixir_sol
elixir_ruina elixir_pulso montaria_de_aluguel tocha po_revelador pergaminho_retorno
pergaminho_entregador pergaminho_lobo pergaminho_sombra pergaminho_sentinela pergaminho_fada pergaminho_espantalho
aceleracao_mente_comum aceleracao_mente_incomum aceleracao_mente_rara tomo_potencial pergaminho carta
capa_fogo capa_gelo capa_raio capa_veneno capa_psiquico capa_terra
capa_trevas capa_sagrado capa_vento capa_fisico livro_raro capa_telecinese
capa_guerreiro capa_mago capa_arqueiro capa_necromante capa_aventureiro capa_alquimista
capa_neutra capa_natureza capa_arcana livro_aberto paginas projeto
receita_lamina_de_cinzas receita_gladio_do_penitente receita_arco_de_seda receita_arco_da_tempestade receita_cajado_de_geodo receita_tomo_dos_sonhos
receita_machado_de_breu receita_escudo_de_marmore receita_peitoral_do_troll receita_botas_da_vela receita_elmo_da_bruxa receita_capa_de_geada
broquel_da_contramare paves_do_campanario aljava_da_urze aljava_do_eclipse aljava_do_batedor astrolabio_de_palma
lanterna_das_animas carretel_de_travessia diapasao_de_geada ampulheta_da_imobilidade turibulo_de_cicuta regente_do_ossuario
laco_das_tres_luas trompa_da_alvorada ombreira_couro bumerangue_madeira aljava_perfurante garras_de_ferro
retorta_compressao retorta_destilacao retorta_contencao retorta_fermentacao retorta_multiplicacao anel_vampiro
runa_de_transmutacao essencia_vento
`.trim().split(/\s+/);
// Marco 63 (23/12/2026, D-239): capas feitas depois da folha original.
const soltas = { capa_tecnoartifice: 'tools/icones/capa-artifice.webp' };

const imagem = caminho => 'data:image/webp;base64,' + readFileSync(caminho, 'base64');
const { itens, habilidades } = conteudoOficial();
const colunas = 22;
const lado = 48;
const destino = 'src/assets/loot';
const ficha = [...itens.values()].map(item => {
  const { id } = item;
  if (id === 'pedra_chamado') return { id, base: 'pedra_runica', selo: 'portal_temporario' };
  if (id === 'elixir_seiva_sagrada') return { id, base: 'pocao_seiva', selo: 'folha_nevoa' };
  if (origens.includes(id)) return { id, base: id };
  if (id.startsWith('sobrevida_')) {
    const graus = ['comum', 'incomum', 'raro', 'epico', 'lendario', 'ultima'];
    const grau = graus.indexOf(item.raridade);
    const cor = ['#cbd0d3', '#71dd87', '#53bfff', '#c17eff', '#ffab39', '#ff586f'][grau];
    const gemas = Array.from({ length: grau + 1 }, (_, k) => '<circle cx="48" cy="12" r="5" stroke="#472a20" fill="' + cor
      + '" transform="rotate(' + (k - grau / 2) * 31 + ' 48 48)"/>').join('');
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">'
      + '<path fill="#743425" stroke="#30191b" stroke-width="4" d="M22 43L9 90l20-6 10 9 9-46 10 46 10-9 19 6-14-47Z"/>'
      + '<circle cx="48" cy="46" r="38" stroke="#38212a" stroke-width="5" fill="#d69d4f"/>'
      + '<circle cx="48" cy="46" r="31" stroke="#ffdd96" stroke-width="3" fill="#221729"/>'
      + '<path fill="' + cor + '" stroke="#fff0c9" stroke-width="2" d="M48 22Q58 30 70 30Q70 56 48 71Q26 56 26 30Q38 30 48 22Z"/>'
      + '<path fill="#402439" d="M48 56L36 44C30 35 42 30 48 38C54 30 66 35 60 44Z"/>' + gemas + '</svg>';
    return { id, arte: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) };
  }
  if (Object.hasOwn(ICONES_DE_MADEIRA, id)) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24">${ICONES_DE_MADEIRA[id]}</svg>`;
    return { id, arte: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) };
  }
  if (item.tipo === 'equipamento') {
    const nome = desenhoEquipado(item);
    const pasta = 'src/assets/inventario/';
    const forma = pasta + 'formas/' + nome + '~' + estiloDoEquipamento(item) + '.webp';
    return { id, arte: imagem(existsSync(forma) ? forma : pasta + nome + '.webp') };
  }
  if (item.ensina) {
    const h = habilidades.get(item.ensina);
    const plano = h && planoDaSkill(h);
    if (!plano) throw Error('Falta gravura para ' + id);
    const familia = item.classe ?? (h.id.startsWith('telecinese_') ? 'telecinese' : h.elemento ?? 'fisico');
    return { id, base: 'capa_' + familia, plano };
  }
  if (item.pocaoEnsinada) return { id, base: 'pergaminho', selo: item.pocaoEnsinada };
  if (id === 'receita_cajado_do_ossuario') return { id, base: 'pergaminho', selo: 'osso_antigo' };
  if (id === 'receita_anel_do_vampiro') return { id, base: 'pergaminho', selo: 'anel_vampiro' };
  if (id === 'receita_coroa_da_fenda') return { id, base: 'pergaminho', selo: 'coroa_do_rei_goblin' };
  if (id === 'receita_ultima_forma') return { id, base: 'projeto' };
  if (id === 'formula_transmutada') return { id, base: 'pergaminho', selo: 'runa_de_fusao' };
  if (id === 'livro_transmutado') return { id, base: 'capa_arcana', selo: 'runa_de_transmutacao' };
  throw Error('Sem ilustração para ' + id);
});

const pintura = await build({
  entryPoints: ['src/ui/gravuras/pintura.ts'], format: 'iife', globalName: 'gravuras',
  bundle: true, platform: 'browser', write: false,
});
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch(existsSync(chrome) ? { executablePath: chrome } : {});
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: pintura.outputFiles[0].text });
  const webp = await page.evaluate(async ({ origens, originais, matrizes, ficha, soltas, colunas, lado }) => {
    async function ler(url) {
      const img = new globalThis.Image();
      img.src = url;
      await img.decode();
      return img;
    }
    const folha = await ler(originais);
    const matriz = await ler(matrizes);
    const n = folha.width / 12;
    const quadros = new Map(origens.map((id, i) => [id, [folha, i % 12 * n, Math.floor(i / 12) * n, n, n]]));
    await Promise.all(ficha.filter(i => i.arte).map(async i => {
      const img = await ler(i.arte);
      quadros.set(i.id, [img, 0, 0, img.width, img.height]);
    }));
    for (const [id, url] of soltas) {
      const img = await ler(url);
      quadros.set(id, [img, 0, 0, img.width, img.height]);
    }
    const tela = globalThis.document.createElement('canvas');
    tela.width = colunas * lado;
    tela.height = Math.ceil(ficha.length / colunas) * lado;
    const g = tela.getContext('2d');
    g.imageSmoothingQuality = 'high';
    const estampa = (nome, margem) => {
      const q = quadros.get(nome);
      if (!q) throw Error('Sem ilustração para ' + nome);
      const escala = (lado - 2 * margem) / Math.max(q[3], q[4]);
      const w = q[3] * escala, h = q[4] * escala;
      g.drawImage(...q, (lado - w) / 2, (lado - h) / 2, w, h);
    };
    for (const [i, item] of ficha.entries()) {
      g.save();
      g.translate(i % colunas * lado, Math.floor(i / colunas) * lado);
      estampa(item.base ?? item.id, 1);
      if (item.selo) estampa(item.selo, 8);
      if (item.plano) {
        const gravura = globalThis.gravuras.pintarGravura(matriz, item.plano, false);
        g.beginPath();
        g.roundRect(14, 9, 25, 26, 4);
        g.fillStyle = '#110d0cb0';
        g.fill();
        g.strokeStyle = '#f8d08c';
        g.stroke();
        g.clip();
        g.globalCompositeOperation = 'screen';
        g.drawImage(gravura, 13, 8, 27, 28);
      }
      g.restore();
    }
    return tela.toDataURL('image/webp', .76).split(',')[1];
  }, {
    origens, ficha, soltas: Object.entries(soltas).map(([id, arte]) => [id, imagem(arte)]), colunas, lado, originais: imagem('tools/icones/originais-loot.webp'),
    matrizes: imagem('src/assets/gravuras/matrizes-64.webp'),
  });
  mkdirSync(destino, { recursive: true });
  writeFileSync(destino + '/atlas.webp', Buffer.from(webp, 'base64'));
  const ids = ficha.map(i => i.id);
  writeFileSync(destino + '/atlas.json', JSON.stringify({ colunas, lado, ids }, null, 2) + '\n');
  console.log(ids.length, 'ícones em', destino);
} finally {
  await browser.close();
}
