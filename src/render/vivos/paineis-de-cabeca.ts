// Coordenadas na arte de 320 × 320. Cada painel termina na própria costura ou chapa.
// O lado oposto recebe o reflexo do painel. A abertura do rosto continua sendo geometria.
type Pixel = readonly [number,number];
export type MapaDoPainel = (u:number,v:number)=>Pixel;
type Cantos = readonly [Pixel,Pixel,Pixel,Pixel];
interface Paineis { casco:Cantos; gola?:Cantos; lado?:Cantos }
const paineis:Record<string,Paineis>={
  'fixo-capuz_couro': {casco:[[90,144],[148,170],[137,31],[211,43]],gola:[[52,231],[213,277],[79,189],[221,233]]},
  'capuz-colorida': {casco:[[83,102],[124,129],[149,21],[204,27]],gola:[[30,181],[181,221],[76,153],[182,190]]},
  'capuz-medieval': {casco:[[91,145],[142,150],[158,25],[216,62]],gola:[[42,216],[176,268],[92,181],[170,209]]},
  'capuz-arcana': {casco:[[80,139],[141,164],[120,35],[204,37]],gola:[[36,220],[219,270],[69,187],[224,224]]},
  'fixo-elmo_ferro': {casco:[[41,176],[212,133],[101,67],[174,29]],lado:[[43,272],[78,289],[63,227],[95,215]]},
  'fixo-elmo_chifrudo': {casco:[[111,120],[189,106],[125,60],[166,44]],lado:[[75,243],[118,265],[84,198],[128,186]]},
  'fixo-elmo_de_presas': {casco:[[89,122],[192,104],[117,51],[170,28]],lado:[[81,247],[102,268],[88,177],[124,169]]},
  'elmo-colorida': {casco:[[93,103],[213,146],[126,62],[188,64]],lado:[[140,279],[207,246],[156,173],[210,176]]},
  'elmo-medieval': {casco:[[102,95],[198,109],[127,26],[172,54]],lado:[[206,221],[257,219],[219,151],[235,148]]},
  'elmo-arcana': {casco:[[49,135],[110,156],[121,45],[167,29]],lado:[[173,224],[206,211],[189,154],[222,153]]},
  'fixo-coroa_do_rei_goblin': {casco:[[151,184],[204,185],[172,137],[195,109]]},
  'coroa-medieval': {casco:[[142,228],[178,227],[155,175],[164,156]]},
  'coroa-colorida': {casco:[[190,194],[234,205],[201,173],[218,156]]}
};

export function mapaDoPainel(id:string,parte:keyof Paineis,espelhar:boolean):MapaDoPainel | undefined {
  const cantos=paineis[id]?.[parte];
  if(!cantos)return;
  const [a,b,c,d]=cantos;
  return (u,v)=>{
    const t=espelhar?Math.abs(2*u-1):u;
    const x=(a[0]*(1-t)+b[0]*t)*(1-v)+(c[0]*(1-t)+d[0]*t)*v;
    const y=(a[1]*(1-t)+b[1]*t)*(1-v)+(c[1]*(1-t)+d[1]*t)*v;
    return [x/320,1-y/320];
  };
}

// A dobradiça, as fendas e o bico da viseira seguem os vértices da chapa em 3D.
export function mapaDaViseira(cristal:boolean):MapaDoPainel {
  const contorno:Pixel[]=cristal?[[112,163],[153,136],[201,125],[198,191],[157,239],[122,267],[112,163]]:
    [[71,166],[140,148],[202,138],[183,200],[143,223],[95,255],[71,166]];
  const meio:Pixel=cristal?[150,176]:[130,187];
  return (u,v)=>{
    const p=contorno[Math.round(u*6)] ?? meio;
    return [(p[0]*(1-v)+meio[0]*v)/320,1-(p[1]*(1-v)+meio[1]*v)/320];
  };
}
