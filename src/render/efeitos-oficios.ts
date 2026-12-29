import type { EventosDaSimulacao } from '../core/eventos-simulacao';
import type { SistemaParticulas } from './particulas';
import type { Emissao } from './presets-particula';

type Assinatura = { cor: number; nucleos: Emissao[]; detalhe: Emissao[]; fio?: Emissao[] };
type Particulas = Pick<SistemaParticulas, 'limite' | 'reduzido' | 'emitirLista'>;
function criar(cor: number, claro: number, textura: Emissao['textura'], forma: NonNullable<Emissao['forma']>, simbolo: Emissao['textura'], unir = false): Assinatura {
  const gume = forma === 'cone';
  const foco: Emissao = {
    textura: simbolo, quantidade: 1, forma: 'ponto', raio: 0, cor: claro, corFinal: cor,
    vidaMs: [300,410], velocidade: [0,0], direcao: 'orientada', gravidade: 0,
    escala: [0.38,1.28], alpha: [1,0], aditivo: true, giro: [-1,1],
  };
  const corpo: Emissao = {
    textura, forma, cor, corFinal: claro, quantidade: 4, raio: gume ? 4 : 11, direcao: gume ? 'orientada' : 'fora',
    vidaMs: [240,450], velocidade: gume ? [54,105] : [18,54], gravidade: textura === 'lasca' ? 90 : 0,
    escala: [0.8,0.12], alpha: [0.93,0], aditivo: textura !== 'fumaca', giro: [-3,3], abertura: 0.8,
  };
  return {
    cor, nucleos: [foco], detalhe: [corpo],
    ...(unir && { fio: [{...corpo, textura: textura === 'arco' ? 'arco' : 'faisca', forma: 'linha', quantidade: 5, gravidade: 0, raio: 0, velocidade: [0,6], escala: [0.44,0.12] }] }),
  };
}

// As formas ficam prontas no carregamento. Nenhum gerador ou cronômetro extra no quadro.
const assinaturas: Record<number, Assinatura> = {
  0: criar(0xff521a,0xffde6b,'chama','cone','corte',true),
  1: criar(0x74d2ff,0xd5ffff,'cristal','anel','floco'),
  2: criar(0xbd89ff,0xfff7bc,'arco','espiral','estrela',true),
  3: criar(0x81ce44,0xebff95,'bolha','anel','gota'),
  4: criar(0xa66d3e,0xffdc83,'lasca','anel','anel'),
  5: criar(0x50dabd,0xd7fff2,'corte','espiral','anel',true),
  6: criar(0x522183,0xda97ff,'fumaca','espiral','runa'),
  7: criar(0xffb431,0xfffbd1,'estrela','anel','runa'),
  8: criar(0xc465ea,0xffb4f3,'anel','espiral','teia'),
  9: criar(0xb90c34,0xff8792,'gota','cone','corte'),
  10: criar(0x389fff,0xd9edff,'runa','anel','anel'),
  11: criar(0x704fff,0xead2ff,'cristal','espiral','corte',true),
  12: criar(0xff3317,0xffbf58,'chama','espiral','runa'),
  13: criar(0x36bc6a,0xeaff8f,'lasca','cone','teia'),
  14: criar(0xe18832,0xffe898,'faisca','cone','runa',true),
  15: criar(0x6862fa,0xd2eaff,'estrela','espiral','estrela',true),
  57: criar(0x7652fa,0xffdfcc,'runa','espiral','anel',true),
  59: criar(0xeb235d,0xffdaec,'gota','anel','runa',true),
  19: criar(0xd88427,0xffe3a2,'faisca','cone','flecha',true),
  45: criar(0xd06722,0xffda77,'lasca','cone','anel'),
  48: criar(0x9254ff,0xffdefd,'runa','espiral','corte',true),
  51: criar(0x6abfff,0xcfffff,'floco','cone','estrela',true),
  103: criar(0x70d2f7,0xbfffff,'cristal','cone','cristal',true),
  110: criar(0x48b1ee,0xc3fff4,'gota','espiral','arco',true),
};

const acentos: Record<number,number> = {107:11,114:7,17:7,18:4,20:2,23:6,27:3,30:10,31:14,32:11,35:6,36:7,53:6,34:5,38:7,39:6,37:5,41:4,42:12,43:13,50:2,54:6,55:9,56:13,60:7};

export function desenharPoder(p: Particulas, ev: EventosDaSimulacao['poderItem']) {
  const a = assinaturas[ev.familia] ?? assinaturas[acentos[ev.familia] ?? -1];
  if (!a || p.limite <= 0) return;
  const n = Math.min(6,ev.pontos.length);
  const rico = !p.reduzido && p.limite >= 200;
  let anterior = { x: ev.x, y: ev.y };
  for (let i = 0; i < n; i++) {
    const q = ev.pontos[i];
    if (!q) continue;
    const dir = { x: q.x - anterior.x, y: q.y - anterior.y };
    p.emitirLista(a.nucleos,q.x,q.y,a.cor,undefined,dir);
    if (!p.reduzido && (rico || i === n-1)) p.emitirLista(a.detalhe,q.x,q.y,a.cor,undefined,dir);
    if (rico && a.fio && (dir.x || dir.y) && (i === 0 || i === n-1)) p.emitirLista(a.fio,anterior.x,anterior.y,a.cor,q,dir);
    anterior = q;
  }
}
