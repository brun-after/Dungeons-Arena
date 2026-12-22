import type { Golem } from '../combat/mago';
import { msDe } from '../core/tempo';

// Espaço local do golem, do chão (0) ao alto da cabeça (1), com +z para a frente.
type Segmento = (tipo: 'metal' | 'folha' | 'pavio' | 'arco', cor: number, x: number, y: number, z: number,
  X: number, Y: number, Z: number, raio: number) => void;
type Foco = (x: number, y: number, z: number, raio: number) => void;
const lados = [-1,1];

type Ponto = [number, number, number];
const grafite = 0x50535a, aco = 0x969ba3, prata = 0xdce0e4;
const raio = 0xf7dc6f, ouro = 0xffc313, faisca = 0xffed53;

function eletrico(linha: Segmento, fase: number, marcha: number, golpe: number, dash: number, reduzido: boolean) {
  const passo = Math.sin(fase)*marcha;
  const levanta = Math.cos(fase)*marcha;
  const apoio = .013*Math.abs(passo)-.027*dash-.014*golpe;
  const base = .422+apoio;
  const alto = .739+apoio+.005*Math.sin(fase*.18);
  // Cintura, esterno e pescoço seguem um eixo único, inclinado por inteiro no avanço.
  const inclinacao = .046*marcha+.103*dash+.102*golpe;
  const eixo = (y: number) => (y-base)*inclinacao/(alto-base);
  const peca = (tipo: 'metal' | 'folha' | 'arco', cor: number, a: Ponto, b: Ponto, r: number) => {
    linha(tipo,cor,a[0],a[1],a[2],b[0],b[1],b[2],r);
  };

  // As pontas do arco ficam presas às juntas. Só os vértices internos cintilam.
  const pulso = Math.floor(fase*.58);
  let ordem = 0;
  function descarga(a: Ponto, b: Ponto, desvio: number, largura = .012, n = 5) {
    const f = pulso*2.37 + ordem++*3.926;
    const dx = b[0]-a[0], dy = b[1]-a[1], dz = b[2]-a[2];
    let x = a[0], y = a[1], z = a[2];
    for (let i=1; i<=n; i++) {
      const u = i/n, d = i === n ? 0 : desvio*(i%2 ? 1 : -1);
      const X = a[0]+u*dx+d*(.65+.32*Math.cos(f+i));
      const Y = a[1]+u*dy+d*.62*Math.sin(f+i*.7);
      const Z = a[2]+u*dz+d*.84*Math.sin(f+i*.37);
      const cor = i%3 === 0 ? raio : i%2 ? ouro : faisca;
      linha('arco',cor,x,y,z,X,Y,Z,largura*(1.12-.19*u));
      x = X; y = Y; z = Z;
    }
  }

  const quadril: Ponto = [0,base,0], peito: Ponto = [0,alto-.066,eixo(alto-.066)];
  const gola: Ponto = [0,alto,inclinacao];
  const nucleo: Ponto = [0,peito[1],peito[2]+.102];
  const topo: Ponto = [0,alto+.215,eixo(alto+.215)];
  // Pavio de aço, com placas chanfradas assentadas sobre o eixo central.
  peca('metal',grafite,quadril,peito,.058);
  peca('folha',aco,[0,base-.046,0],peito,.081);
  peca('metal',aco,[0,alto-.147,eixo(alto-.147)],gola,.086);
  peca('folha',prata,[0,alto-.194,eixo(alto-.194)],gola,.116);
  peca('metal',grafite,gola,[0,alto+.147,eixo(alto+.147)],.044);
  peca('metal',aco,[0,alto+.105,eixo(alto+.105)],[0,alto+.174,eixo(alto+.174)],.064);
  peca('folha',prata,[0,alto+.056,eixo(alto+.056)+.025],topo,.079);
  // O corte em V da máscara e o raio do esterno permanecem acesos entre pulsos.
  const visor: Ponto = [0,alto+.119,eixo(alto+.119)+.085];
  const carga = .018+.003*Math.sin(fase*.94)+.005*golpe;
  peca('arco',faisca,[.029,alto+.023,nucleo[2]],[-.024,nucleo[1],nucleo[2]],carga);
  peca('arco',raio,[-.024,nucleo[1],nucleo[2]],[.024,nucleo[1],nucleo[2]],carga);
  peca('arco',ouro,[.024,nucleo[1],nucleo[2]],[-.024,alto-.166,nucleo[2]-.024],carga);

  for (const s of lados) {
    const soco = s > 0 ? golpe : 0;
    const contrapeso = s < 0 ? golpe : 0;
    const d = s*passo;
    const sobe = Math.max(0,s*levanta)*.114;
    const joelho: Ponto = [s*.124,.24+.48*sobe,.062+.09*d];
    const canela: Ponto = [s*.151,.058+sobe,-.032+.163*d];
    const pe: Ponto = [s*.17,.024+sobe,.071+.165*d];
    const coxa: Ponto = [s*.065,base-.028,.017*d];
    peca('metal',aco,quadril,coxa,.049);
    peca('metal',grafite,coxa,joelho,.036);
    peca('folha',aco,[coxa[0],coxa[1]+.024,coxa[2]],joelho,.052);
    peca('metal',aco,joelho,canela,.027);
    peca('folha',prata,[joelho[0],joelho[1]+.024,joelho[2]+.021],canela,.047);
    peca('metal',grafite,canela,pe,.026);

    const ombro: Ponto = [s*.17,alto-.012,inclinacao+.047*(s*golpe-d)];
    const punho: Ponto = [s*(.262-.186*soco+.05*contrapeso),
      alto-.357+.321*soco+.066*contrapeso+.017*d,ombro[2]+.116+.324*soco-.066*d-.12*contrapeso-.134*dash];
    const cotovelo: Ponto = [s*(.233-.067*soco+.067*contrapeso),
      alto-.174+.147*soco,(ombro[2]+punho[2])*.5-.121*(1-soco)];
    const ponta: Ponto = [s*.268,alto+.081,ombro[2]-.054];
    peca('metal',grafite,gola,ombro,.046);
    peca('folha',aco,[s*.038,alto-.121,nucleo[2]-.018],ombro,.069);
    peca('folha',prata,[s*.104,alto-.072,ombro[2]+.023],ponta,.076);
    peca('metal',aco,ombro,cotovelo,.036);
    peca('metal',grafite,cotovelo,punho,.032);
    peca('folha',prata,[cotovelo[0]+s*.032,cotovelo[1]+.038,cotovelo[2]-.024],punho,.054);
    peca('folha',aco,[punho[0],punho[1]+.052,punho[2]-.044],
      [punho[0],punho[1]-.055+.056*soco,punho[2]+.038+.046*soco],.047);

    // As descargas desenham a silhueta inteira e saltam do lado externo das manoplas.
    const borda: Ponto = [cotovelo[0]+s*.052,cotovelo[1],cotovelo[2]+.022];
    const junta: Ponto = [joelho[0]+s*.042,joelho[1],joelho[2]+.013];
    const salto: Ponto = [punho[0]+s*(.111+.043*Math.sin(pulso+s)),
      punho[1]+.105*Math.cos(pulso+s),punho[2]+.102+.11*soco];
    peca('arco',faisca,visor,[s*.052,alto+.137,visor[2]-.033],.011);
    descarga(nucleo,[s*.151,alto-.011,ombro[2]+.07],.028);
    descarga(ponta,borda,.046,.015);
    descarga(borda,punho,.036,.014);
    descarga(punho,salto,.04,.013);
    descarga([s*.066,base,.032],junta,.038,.013);
    descarga(junta,pe,.041,.013);
    descarga([s*.082,alto-.116,nucleo[2]-.013],[s*.065,base,.042],.032);
    if (!reduzido) {
      descarga([s*.049,alto+.165,topo[2]],ponta,.045,.011);
      descarga([s*.198,alto+.024,ombro[2]-.047],punho,.046,.01,7);
      descarga(salto,[punho[0]+s*.08,punho[1]-.105,punho[2]+.035],.035,.009,4);
      descarga([s*.148,canela[1]+.064,canela[2]-.039],[s*.246,.011,canela[2]-.132],.038,.011,4);
      descarga([s*.137,alto-.029,ombro[2]-.058],[s*.04,base,-.069],.047,.011,7);
    }
  }
}

function pavio(linha: Segmento, fogo: Foco, fase: number, marcha: number, golpe: number) {
  const passo = Math.sin(fase)*marcha;
  const levanta = Math.cos(fase)*marcha;
  const caimbra = .023*Math.sin(2.9*fase)*Math.max(0,Math.cos(fase*.31))**8;
  const curva = .02*Math.sin(fase*.27)+caimbra;
  const altura = .727+.015*Math.abs(passo)-.043*golpe+caimbra*.45;
  const arco = .046*marcha+.088*golpe;
  const carvao = 0x090607;
  let x = 0, y = .421, z = -.055;
  // As chamas nascem sempre nos mesmos nós do pavio. A ordem não depende da pose.
  function ramo(X: number, Y: number, Z: number, espessura: number, chama: number) {
    linha('pavio',carvao,x,y,z,X,Y,Z,espessura);
    fogo(X,Y,Z,chama);
    x = X; y = Y; z = Z;
  }
  fogo(x,y,z,.12);
  ramo(-.018,.493,-.062,.037,.125);
  ramo(.012+curva,.556,-.093+arco*.33,.042,.126);
  ramo(-.014+curva,.619,-.088+arco*.57,.047,.144);
  ramo(curva,.677,-.067+arco*.78,.052,.145);
  ramo(curva,altura,-.01+arco,.056,.15);
  ramo(curva+.021,altura+.078,.038+arco,.041,.126);
  ramo(curva+.018,altura+.131,.104+arco,.056,.145);
  ramo(curva-.005,altura+.176,.143+arco,.05,.119);
  for (const s of lados) {
    x = 0; y = .421; z = -.055;
    const d = s*passo, sobe = Math.max(0,s*levanta)*.122;
    ramo(s*.067,.355,-.061+.052*d,.031,.114);
    ramo(s*.116,.245+sobe*.51,.035+.107*d,.024,.106);
    ramo(s*.107,.157+sobe*.72,-.034+.119*d,.022,.095);
    ramo(s*.14,.047+sobe,-.038+.161*d,.018,.092);
    ramo(s*.158,.012+sobe,.042+.17*d,.013,.09);
    x = curva; y = altura; z = -.01+arco;
    const golpeLado = s > 0 ? golpe : 0;
    const ponta = s*(.249-.195*golpeLado)+caimbra;
    const fim = altura-.404+.346*golpeLado+.038*d;
    const avanco = .146-.138*d+.402*golpeLado;
    ramo(curva+s*.091,altura+.01,-.014+arco,.034,.13);
    ramo(curva+s*.164,altura-.056,.016+arco+.032*golpeLado,.027,.114);
    ramo(s*(.214-.043*golpeLado),altura-.164+.131*golpeLado,-.064-.079*d+.28*golpeLado,.024,.118);
    ramo((ponta+s*.245)*.5,fim+.14-.091*golpeLado,avanco-.136,.022,.102);
    ramo(ponta-s*.014,fim+.059-.032*golpeLado,avanco-.07,.016,.095);
    ramo(ponta,fim,avanco,.012,.095);
  }
}

export function desenharFios(g: Golem, tick: number, t: number, reduzido: boolean, segmento: Segmento, foco: Foco) {
  const carga = g.elemento === 'raio';
  const fase = (reduzido ? 0 : t)*(carga ? 20 : 12)+g.id*2.4;
  const marcha = reduzido || g.movimento == null ? 0 : Math.max(0,1-msDe(Math.max(0,tick-g.movimento))/180);
  const u = reduzido || g.ataque == null ? 1 : Math.max(0,msDe(tick-g.ataque)/(carga ? 270 : 435));
  const golpe = u < 1 ? Math.sin(Math.PI*Math.sqrt(u)) : 0;
  if (carga) {
    if (g.dash && tick < g.dash.ateTick) return;
    const dash = reduzido || !g.dash ? 0 : Math.max(0,1-msDe(tick-g.dash.ateTick)/200);
    eletrico(segmento,fase,marcha,golpe,dash,reduzido);
  } else if (g.elemento === 'fogo') {
    pavio(segmento,foco,fase,marcha,golpe);
  }
}
