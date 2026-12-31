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
  101: criar(0x50dabd,0x76e541,'corte','cone','corte',true), // Faca do Fole
  102: criar(0x74d2ff,0x57d542,'cristal','cone','arco',true), // Sabre do Estuário
  104: criar(0xff521a,0xff7144,'chama','cone','anel',true), // Devoradora de Sóis
  105: criar(0xc465ea,0xff7f45,'anel','espiral','teia'), // Arco da Costureira
  106: criar(0x36bc6a,0x4cbd46,'lasca','espiral','lasca',true), // Ramo de Vigília
  107: criar(0x704fff,0x775d47,'cristal','cone','arco',true), // Balista da Lua Partida
  108: criar(0x6862fa,0x735848,'estrela','espiral','estrela'), // Arco das Mil Estrelas
  109: criar(0xffb431,0xfcca49,'estrela','anel','estrela',true), // Cartilha dos Vagalumes
  111: criar(0xa66d3e,0xdab04b,'lasca','anel','runa'), // Códice do Contrapeso
  112: criar(0x704fff,0x775d4c,'cristal','espiral','runa',true), // Livro das Páginas Impossíveis
  113: criar(0x522183,0x94624d,'fumaca','anel','runa'), // Vara do Coveiro
  114: criar(0xffb431,0xfcca4e,'estrela','anel','chama'), // Pastor de Cinzas
  115: criar(0xa66d3e,0xdab04f,'lasca','cone','teia',true), // Raiz do Ossário
  16: criar(0x522183,0x946250,'fumaca','anel','runa'), // Cajado do Funeral dos Reis
  17: criar(0xe18832,0xe79351,'faisca','cone','flecha',true), // Agulha do Regresso
  18: criar(0xa66d3e,0xdab052,'lasca','cone','corte',true), // Machadinha do Lenhador Cego
  20: criar(0xbd89ff,0xc18b54,'arco','espiral','anel'), // Chakram do Horizonte
  21: criar(0xa66d3e,0xdab055,'lasca','cone','corte',true), // Unhas de Escalada
  22: criar(0x36bc6a,0x4cbd56,'lasca','espiral','teia'), // Espinheiros Gêmeos
  23: criar(0x522183,0x946257,'fumaca','cone','fumaca',true), // Presas da Pele Vazia
  24: criar(0xb90c34,0xe73d58,'gota','cone','corte',true), // Garras da Lua Selvagem
  25: criar(0x74d2ff,0x57d559,'cristal','anel','gota'), // Cantil do Orvalho
  26: criar(0xe18832,0xe7935a,'faisca','anel','fumaca'), // Serpentina de Cobre
  27: criar(0xc465ea,0xff7f5b,'anel','espiral','gota',true), // Retorta de Mercúrio
  28: criar(0x81ce44,0x95da5c,'bolha','espiral','bolha'), // Ombreira do Laboratório Vivo
  29: criar(0xe18832,0xe7935d,'faisca','anel','lasca'), // Pinhão do Sucateiro
  30: criar(0x389fff,0x64a45e,'runa','anel','anel',true), // Giroscópio de Vigília
  31: criar(0xbd89ff,0xc18b5f,'arco','espiral','arco'), // Motor de Dois Tempos
  32: criar(0x6862fa,0x735860,'estrela','espiral','anel'), // Núcleo da Singularidade
  33: criar(0xa66d3e,0xdab061,'lasca','anel','anel',true), // Broquel do Moleiro
  34: criar(0x50dabd,0x76e562,'corte','anel','arco'), // Aljava de Pontes
  35: criar(0x522183,0x946263,'fumaca','espiral','teia'), // Espelho da Viúva
  36: criar(0xffb431,0xfcca64,'estrela','anel','runa',true), // Escudo da Catedral
  37: criar(0x50dabd,0x76e565,'corte','anel','anel'), // Capuz do Escutador
  38: criar(0xffb431,0xfcca66,'estrela','espiral','estrela'), // Elmo dos Cem Olhos
  39: criar(0x522183,0x946267,'fumaca','espiral','runa',true), // Coroa do Rei Morto
  40: criar(0xc465ea,0xff7f68,'anel','anel','teia'), // Colete da Última Costura
  41: criar(0xa66d3e,0xdab069,'lasca','anel','lasca'), // Peitoral da Montanha Viva
  42: criar(0xff3317,0xfc446a,'chama','anel','chama',true), // Armadura do Dragão Adormecido
  43: criar(0x36bc6a,0x4cbd6b,'lasca','anel','teia'), // Luvas de Desatar
  44: criar(0xe18832,0xe7936c,'faisca','cone','faisca',true), // Manoplas do Carril
  46: criar(0x36bc6a,0x4cbd6e,'lasca','anel','arco'), // Calças do Batedor
  47: criar(0xa66d3e,0xdab06f,'lasca','anel','runa'), // Grevas da Âncora
  49: criar(0x36bc6a,0x4cbd71,'lasca','anel','gota'), // Botas de Salgueiro
  50: criar(0xbd89ff,0xc18b72,'arco','cone','arco',true), // Botas do Trovão
  52: criar(0x50dabd,0x76e574,'corte','anel','arco'), // Capa do Correio
  53: criar(0x522183,0x946275,'fumaca','anel','fumaca'), // Manto da Porta Falsa
  54: criar(0x522183,0x946276,'fumaca','espiral','fumaca',true), // Manto das Mil Almas
  55: criar(0xb90c34,0xe73d77,'gota','anel','gota'), // Anel da Linha Vermelha
  56: criar(0x36bc6a,0x4cbd78,'lasca','anel','teia'), // Anel do Nó de Caça
  58: criar(0xffb431,0xfcca7a,'estrela','anel','runa'), // Medalha da Vigília
  60: criar(0xffb431,0xfcca7c,'estrela','espiral','estrela',true), // Amuleto do Sol Nascente
  400: criar(0xff521a,0x76e57d,'chama','cone','anel',true), // Tempestade de Chamas
  401: criar(0x74d2ff,0xc18b7e,'cristal','anel','estrela',true), // Inverno Elétrico
  402: criar(0xb90c34,0x94627f,'gota','cone','runa',true), // Lua Carmesim
  403: criar(0xa66d3e,0x4cbd80,'lasca','anel','teia',true), // Guardião Ancestral
  404: criar(0x389fff,0x775d81,'runa','anel','corte',true), // Paradoxo
  405: criar(0xffb431,0xff7182,'estrela','anel','corte',true), // Purificação Solar
  406: criar(0xe18832,0xc18b83,'faisca','cone','estrela',true), // Sobrecarga
  407: criar(0x6862fa,0x946284,'estrela','espiral','runa',true), // Horizonte de Eventos
  408: criar(0x81ce44,0x4cbd85,'bolha','anel','teia',true), // Jardim Proibido
  409: criar(0xc465ea,0x57d586,'anel','espiral','floco',true), // Sonho de Vidro
  410: criar(0xff3317,0xdab087,'chama','espiral','anel',true), // Escamas de Basalto
  411: criar(0x50dabd,0x775d88,'corte','espiral','corte',true), // Túnel de Vento
  412: criar(0x389fff,0x57d589,'runa','anel','floco',true), // Relógio de Inverno
  413: criar(0xffb431,0xe73d8a,'estrela','anel','corte',true), // Voto Rubro
  414: criar(0xe18832,0xdab08b,'faisca','cone','anel',true), // Fundição Ambulante
  415: criar(0xff521a,0x57d58c,'chama','cone','floco',true), // Choque Térmico
  416: criar(0xbd89ff,0x76e58d,'arco','espiral','anel',true), // Frente Fria
  417: criar(0x36bc6a,0xfcca8e,'lasca','cone','runa',true), // Árvore da Aurora
  418: criar(0x81ce44,0xff718f,'bolha','anel','corte',true), // Combustão Verde
  419: criar(0x522183,0xff7f90,'fumaca','espiral','teia',true), // Medo do Escuro
  420: criar(0xff3317,0x76e591,'chama','espiral','anel',true), // Asa do Poente
  421: criar(0x704fff,0xe79392,'cristal','espiral','runa',true), // Engrenagem Remota
  422: criar(0x6862fa,0x64a493,'estrela','espiral','anel',true), // Estrela Cadente
  423: criar(0x74d2ff,0xdab094,'cristal','anel','anel',true), // Geleira
  424: criar(0xb90c34,0x4cbd95,'gota','cone','teia',true), // Rosa Vampira
  425: criar(0x81ce44,0xfc4496,'bolha','anel','runa',true), // Hidra
  426: criar(0xc465ea,0x64a497,'anel','espiral','anel',true), // Déjà-vu
  427: criar(0xffb431,0x735898,'estrela','anel','estrela',true), // Céu de Vigília
  428: criar(0x704fff,0x946299,'cristal','espiral','runa',true), // Porta Sem Fundo
  429: criar(0xe18832,0xe73d9a,'faisca','cone','corte',true), // Coração de Latão
  430: criar(0xff521a,0xfc449b,'chama','cone','runa',true), // Nascimento do Vulcão
  431: criar(0x74d2ff,0x775d9c,'cristal','anel','corte',true), // Palácio do Instante
  432: criar(0xb90c34,0xff7f9d,'gota','cone','teia',true), // Baile das Máscaras
  433: criar(0x36bc6a,0x76e59e,'lasca','cone','anel',true), // Primavera Errante
  434: criar(0xe18832,0x73589f,'faisca','cone','estrela',true), // Planetário de Guerra
  435: criar(0x81ce44,0xfc44a0,'bolha','anel','runa',true), // Serpente do Mundo
  436: criar(0x6862fa,0x9462a1,'estrela','espiral','runa',true), // Queda do Firmamento
  437: criar(0xff521a,0xc18ba2,'chama','cone','estrela',true), // Coroa dos Três Climas
  438: criar(0xa66d3e,0x64a4a3,'lasca','anel','anel',true), // Sentinela das Eras
  501: criar(0x6edbff,0xf5ffff,'arco','espiral','floco',true),
  502: criar(0xff964d,0xffedb1,'lasca','anel','corte',true),
  503: criar(0x729eff,0xffed97,'runa','anel','estrela',true),
  504: criar(0x60efa3,0xedffd8,'gota','espiral','anel',true),
  505: criar(0xff5229,0xffca58,'chama','cone','estrela'),
  506: criar(0xffdd36,0xe6faff,'arco','anel','estrela',true),
  507: criar(0x94ef45,0x48b99f,'gota','cone','teia'),
  508: criar(0xbc893f,0xc5fa85,'lasca','anel','teia'),
  509: criar(0xffc251,0xfffcdb,'estrela','espiral','runa',true),
  510: criar(0x965bea,0xfdb7df,'fumaca','espiral','corte',true),
  511: criar(0xc662ef,0xffeaff,'runa','anel','corte'),
  512: criar(0xc5944b,0xfaefbb,'lasca','cone','teia',true),
  513: criar(0x89e5cb,0xf5ffa1,'corte','cone','anel',true),
  514: criar(0xe43552,0xffbcb5,'gota','cone','corte'),
  515: criar(0x5ce5cb,0xe0ffd9,'fumaca','anel','gota',true),
  516: criar(0x95dcf8,0xf7fff1,'arco','cone','corte'),
  517: criar(0xaa7eff,0xffe5ff,'estrela','espiral','runa'),
  518: criar(0xffe791,0xaffaff,'cristal','anel','runa'),
  519: criar(0xffb25e,0xfff2bc,'faisca','cone','corte'),
  520: criar(0x59bc59,0xe4ff9f,'lasca','espiral','teia',true),
  521: criar(0x61d7ff,0xe0fff4,'arco','espiral','anel'),
  522: criar(0xf6c670,0xfff6de,'faisca','espiral','runa'),
  523: criar(0x7376bd,0xc8d3ff,'fumaca','anel','teia'),
  524: criar(0x7596df,0xfcde80,'cristal','cone','corte',true),
  525: criar(0x56d9c9,0xecfcef,'faisca','cone','estrela'),
  526: criar(0x8d93ff,0xf6e6ff,'runa','espiral','estrela'),
  439: criar(0xffb431,0x7358a4,'estrela','anel','estrela',true), // Constelação dos Vivos
};
export const assinaturasDaForja=Object.keys(assinaturas).map(Number);

export function desenharPoder(p: Particulas, ev: EventosDaSimulacao['poderItem']) {
  const a = assinaturas[ev.familia];
  if (!a || p.limite <= 0) return;
  const corrente = ev.familia === 501 || ev.familia === 506 || ev.familia === 513;
  const n = Math.min(corrente ? 4 : 6, ev.pontos.length);
  const rico = !p.reduzido && p.limite >= 200;
  let anterior = { x: ev.x, y: ev.y };
  for (let i = 0; i < n; i++) {
    const q = ev.pontos[i];
    if (!q) continue;
    const dir = { x: q.x - anterior.x, y: q.y - anterior.y };
    p.emitirLista(a.nucleos,q.x,q.y,a.cor,undefined,dir);
    if (!p.reduzido && (rico || i === n-1)) p.emitirLista(a.detalhe,q.x,q.y,a.cor,undefined,dir);
    if (a.fio && (dir.x || dir.y) && rico && (corrente || i === 0 || i === n-1)) p.emitirLista(a.fio,anterior.x,anterior.y,a.cor,q,dir);
    anterior = q;
  }
}
