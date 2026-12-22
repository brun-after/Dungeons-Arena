import * as THREE from 'three';
import { RUIDO } from '../../cena3d/chao-elemental3d-shaders';

// Os vapores usam a espessura vista pela câmera através do elipsoide. Assim um
// rastro ou uma chama podem inclinar no mundo sem expor a borda da malha.
const vertice = `
  attribute vec3 secundario;
  #ifdef DESLIZE
    attribute vec4 cortes;
  #endif
  varying vec3 n, p, a, b;
  varying float raio, frente, semente;
  uniform float tempo;
  void main(){
    p=position;
    a=instanceColor;
    b=secundario;
    raio=uv.x;
    mat4 m=modelViewMatrix*instanceMatrix;
    semente=float(gl_InstanceID)*2.39996;
    #include <beginnormal_vertex>
    #include <defaultnormal_vertex>
    n=normalize(transformedNormal);
    vec3 q=position;
    #ifdef TRILHA
      // Veios e largura variam em coordenadas do chão, inclusive nas emendas.
      vec2 mundo=(instanceMatrix*vec4(q,1.)).xz;
      q.z*=.88+.21*sin(5.*mundo.x+3.*mundo.y)+.13*sin(7.*mundo.y-2.*mundo.x);
      p.xz=(instanceMatrix*vec4(q,1.)).xz;
      p.y=abs(position.x);
    #endif
    #ifdef VOLUME
      mat3 base=mat3(m);
      vec3 olhar=vec3(cross(base[1],base[2]).z,cross(base[2],base[0]).z,cross(base[0],base[1]).z);
      frente=dot(p,normalize(olhar));
    #else
      frente=n.z;
    #endif
    #ifdef CHAMA
      float k=.5+.5*p.y;
      q.xz*=1.11-.72*k;
      q.x+=.35*k*sin(tempo*6.+semente-5.*k);
      q.z+=.22*k*cos(tempo*5.+semente-3.*k);
    #endif
    #ifdef DESLIZE
      // A largura lateral é a mesma nas duas margens de cada emenda. Cortar
      // na bissetriz evita tanto frestas como dupla opacidade nas curvas.
      vec4 mundo=instanceMatrix*vec4(q,1.);
      vec2 lateral=instanceMatrix[2].xz;
      mundo.xz+=vec2(lateral.y,-lateral.x)*q.z*mix(cortes.x,cortes.y,uv.x);
      float d=2.*length(instanceMatrix[0].xz);
      p=vec3(mundo.x,q.z,mundo.z);
      raio=cortes.z+d*uv.x;
      frente=cortes.w+d*(1.-uv.x);
      gl_Position=projectionMatrix*modelViewMatrix*mundo;
    #else
      gl_Position=projectionMatrix*m*vec4(q,1.);
    #endif
  }`;

const base = `
  varying vec3 n, p, a, b;
  varying float raio, frente, semente;
  uniform float tempo;
  ${RUIDO}
  float fio(float x,float largura) { return 1.-smoothstep(0.,largura,abs(x)); }
  const vec3 ouro=vec3(1.,.62,.21);
  const vec3 frio=vec3(.68,.85,1.);
  void main(){
    vec3 N=normalize(n);
    float luz=max(0.,dot(N,vec3(-.47,.75,.46)));
    float recorte=pow(max(0.,1.-abs(N.z)),2.);
    float reflexo=pow(max(0.,dot(N,vec3(-.45,.54,.71))),48.)+
      .5*pow(max(0.,dot(N,vec3(.86,-.19,.47))),74.);
    float y=p.y;
    vec3 cor=mix(a,b,smoothstep(-.65,.68,y));
    float op=1.;
`;
const fim = `
    gl_FragColor=vec4(max(vec3(0.),cor),clamp(op,0.,1.));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const vidro = `
    float ang=atan(p.z,p.x+.00001);
    float nivel=y+.083*sin(tempo*5.+p.x*3.)+.08*p.z;
    float veio=ruido(vec2(ang*3.,y*8.-tempo));
    float junta=abs(sin(ang*3.));
    float metal=max(fio(y+.65,.092),fio(y-.52,.055));
    float gravura=abs(abs(y+.03)-.38*pow(junta, .65));
    bool grade=(junta<.105 && y<.56) || (gravura<.036 && junta<.75) || (junta<.26 && abs(y)<.085);
    float faixa=fio(N.x+.41,.106)*luz;
    if(y>.84 || metal>.16 || grade) {
      float zinabre=ruido(vec2(ang*6.,y*29.));
      cor=mix(vec3(.065,.025,.012),vec3(.59,.285,.071),zinabre);
      if (y>1.12) cor=vec3(.22,.09,.033)*(.3+zinabre);
      else cor+=ouro*(.42*faixa+.4*fio(y-.98,.027)+.4*fio(y+.64,.022));
      cor*=.16+1.12*luz;
      cor+=reflexo*ouro*.68;
    } else {
      cor=mix(a,b,smoothstep(-.17,.03,nivel+.18*veio));
      cor*=.064+.34*veio+.56*fio(nivel+.34,.22);
      cor+=vec3(.041,.024,.013)*(1.-luz);
      if (nivel>.31) { cor=mix(.15*b,vec3(.054,.098,.103),.76); op=.74+.25*recorte; }
      cor+=b*.71*fio(nivel-.31,.048);
      cor*=.98-.82*recorte;
      cor+=frio*(reflexo+faixa*.51+recorte*.092);
    }
`;

const gotas = `
    float fioLuz=fio(N.x+.52,.15)*luz;
    float onda=.6+.4*sin(p.x*6.+y*5.+tempo*3.);
    cor=mix(a,b,smoothstep(-.46,.95,y+onda*.24));
    cor*=.051+.32*onda+.46*fio(y+.43,.24);
    cor+=frio*(reflexo*.76+fioLuz*.45+recorte*.16);
    op=.81+.19*recorte;
`;

// Nas três poças a sombra, a superfície e a linha de contato pertencem à
// mesma malha. A borda fina acompanha as reentrâncias e a sombra cai por fora.
const margem = `
    vec2 uvp=p.xz;
    // Quando a poça cabe em poucos pixels, filtra primeiro os veios mais finos.
    float detalhe=1.-smoothstep(.024,.124,length(fwidth(uvp)));
    float onda=fbm(uvp*2.3+.081*tempo);
    float turbulencia=mix(onda,fbm(uvp*4.7+onda*1.3-.14*tempo),.23+.77*detalhe);
    float r=raio+.12*(onda-.5)+.052*(turbulencia-.5);
    float filete=fio(r-.836,.04);
    float reflexoAgua=smoothstep(.68,.85,turbulencia)*smoothstep(.26,.6,onda);
    float anel=fio(turbulencia-.51,.082)*detalhe;
    float costa=smoothstep(.825,.89,r);
    op=(.66+.20*filete)*(1.-smoothstep(.82,1.,r));
`;
const sombra = `
    cor=mix(cor,vec3(.014,.009,.016),costa);
`;

const seiva = margem+`
    float veio=fio(onda+.18*turbulencia-.57,.059);
    float bolha=fio(ruido(uvp*16.+onda)-.83,.11)*detalhe;
    float quente=smoothstep(.36,.76,turbulencia);
    cor=mix(a,b,.28+.56*quente)*(.22+.49*onda*onda)+vec3(.039,.026,.002);
    cor+=b*(.14*veio+.39*filete+.16*bolha*quente);
    cor+=ouro*(.08*anel+.15*bolha+.81*reflexoAgua+.26*filete*veio);
`+sombra;
// O brilho acompanha só as laterais. Nas emendas, a resina tem a mesma cor
// e opacidade em ambos os trechos, sem contorno transversal entre passadas.
const trilha=margem+`
    float borda=filete*(1.-smoothstep(.42,.74,y));
    float mel=smoothstep(.28,.79,turbulencia);
    float fibra=fio(onda+.18*turbulencia-.54,.054);
    float luzMel=fio(onda-.66,.038)*smoothstep(.45,.67,turbulencia);
    cor=mix(a,b,.18+.5*mel)*(.26+.53*onda*onda);
    vec3 reflexoDaTrilha=b.b>b.r ? frio : ouro;
    cor+=reflexoDaTrilha*(.11*fibra+.59*luzMel+.81*reflexoAgua+.35*borda);
    cor+=b*(.19*borda+.13*anel*mel);
    op=.97*(1.-smoothstep(.74,1.,r));
`;
// Coordenadas do piso para que a corrente, as bolhas e os reflexos continuem
// de um trecho a outro, mesmo quando a direção do deslize muda.
const deslize=`
    float onda=ruido(p.xz*3.3+tempo*.16);
    float fluxo=sin(raio*5.-tempo*3.+y*2.5);
    float ponta=max(0.,.84-2.*min(raio,frente));
    float r=length(vec2(y,ponta))+.12*(onda-.5)+.023*fluxo;
    float filete=fio(r-.755,.087);
    float veio=fio(r-.46+.09*fluxo,.065)*smoothstep(.33,.78,onda);
    float bolha=smoothstep(.68,.91,ruido(p.xz*8.+onda-.29*tempo));
    float luzAgua=.88*filete+.70*veio+.48*bolha;
    cor=mix(a*(.76+.24*onda),b,min(1.,luzAgua));
    op=(.24+.04*onda+.15*luzAgua)*(1.-smoothstep(.80,.98,r));
`;
const petroleo=margem+`
    vec3 iris=.5+.5*cos(11.*turbulencia+6.*onda+vec3(1.4,-1.2,.9));
    cor=vec3(.019,.011,.033)+a*.21+b*(.19*filete+.055*onda)+iris*vec3(.095,.086,.19)*onda;
    cor+=frio*(.18*reflexoAgua+.16*anel*filete);
`+sombra;
const azougue=margem+`
    float ceu=smoothstep(.29,.76,turbulencia);
    cor=mix(a*.18+vec3(.028,.04,.057),b*.32+frio*.28,ceu);
    cor+=frio*(.32*fio(turbulencia-.56,.062)*detalhe+.43*filete+reflexoAgua);
`+sombra;
const cinza=margem+`
    float carvao=ruido(uvp*19.)+ruido(uvp*35.)*.5;
    float fenda=fio(fbm(uvp*5.6)-.48,.042)*smoothstep(.31,.58,onda);
    float brasa=smoothstep(.71,.95,carvao)*(.32+.68*turbulencia);
    cor=a*(.16+carvao*.33)+b*(fenda*1.4+brasa*brasa*.65);
    op*=1.-smoothstep(.52,.94,r+.24*onda-.1);
`+sombra;

const bruma=`
    vec2 q=vec2(p.x-.64*p.z,p.y+.28*p.z);
    float corpo=clamp(frente,0.,1.);
    float v=fbm(2.4*q+vec2(semente,-tempo*.61));
    float f=fbm(q*5.+v*1.61-vec2(.22,.92)*tempo+semente);
    float densidade=smoothstep(.31,.79,.54*f+.46*v+.36*(corpo-.56));
    cor=mix(a,b,smoothstep(.26,.78,v+.24*p.y))*(.22+.56*f);
    op=corpo*corpo*densidade*.88;
`;
const labareda=`
    float k=.5+.5*y;
    vec2 q=vec2(p.x-p.z*.52,p.y);
    float gas=fbm(q*vec2(2.8,1.72)+vec2(semente,-tempo*2.46));
    float calor=clamp(.58*frente*frente+gas-.85*k,0.,1.);
    vec3 brasa=mix(vec3(.55,.026,.003),a,.36);
    cor=mix(brasa,b*vec3(1.58,.62,.24),smoothstep(.48,1.,calor));
    cor+=vec3(1.,.51,.084)*fio(calor-.92,.23)*.52;
    op=smoothstep(.02,.67,calor)*smoothstep(0.,.54,frente)*.94;
`;
const halo=`
    float v=clamp(frente,0.,1.);
    cor=mix(a,b,v*v);
    op=.22*v*v*v*v*v*v*v*v;
`;
const gema=`
    float falha=ruido(vec2(p.x-p.z+y*2.31,p.z+.34*y)*7.);
    float veio=fio(falha-.47,.065)*.14;
    float ang=abs(.76*N.x+.57*N.y);
    float reflexoFace=pow(max(0.,dot(N,vec3(.68,.26,.685))),7.);
    float luzInterna=fio(y+.27*p.x+.54*p.z+.06*sin(tempo*2.),.49);
    cor=mix(a*.18,b,smoothstep(-1.,.64,y+.36*falha));
    cor*=.09+1.21*ang*ang+.63*luzInterna+.19*falha;
    cor+=b*veio+frio*(reflexoFace*.55+.35*reflexo+.09*recorte);
    cor+=b*.81*fio(y-.8,.36)*luz;
`;
const pedra=`
    float grana=fbm(7.*vec2(p.x-p.z,y+p.z*.3));
    cor=mix(a*.09,b*.29,smoothstep(.31,.72,grana))*(.18+.91*luz);
    cor+=b*.21*fio(grana-.59,.062)*luz;
`;
const nucleo=`
    float r=length(N.xy);
    float lente=smoothstep(.75,1.,r);
    float onda=sin(atan(N.y,N.x+.0001)*5.+tempo*4.+r*42.);
    cor=vec3(.0006,.00012,.002)+mix(a,b,.44+.38*onda)*(.13*lente+pow(lente,7.)*1.78);
    cor+=vec3(1.,.65,.34)*smoothstep(.98,.998,r);
`;
const plasma=`
    vec2 q=vec2(p.x-p.z,p.x+p.z)*.707107;
    float r=length(q);
    float ang=atan(q.y,q.x+.00001)-tempo*3.8/max(.01,r);
    float poeira=fbm(vec2(cos(ang)*6.+r*37.,sin(ang)*3.+r*16.));
    float onda=.36*sin(40.*r+3.*ang)+.23*sin(77.*r-2.*ang)+.41*cos(14.*r+ang);
    float quente=fio(r-1.21,.37);
    cor=mix(mix(a,b,.44+onda*.34),ouro,quente)*(.08+.38*onda+quente*1.15+.61*poeira);
    cor+=ouro*quente*smoothstep(.46,.76,poeira);
    op=(.36+.67*poeira+.41*onda)*smoothstep(.93,1.08,r)*(1.-smoothstep(1.31,1.97,r));
`;
const brilho=`
    float v=clamp(frente,0.,1.);
    cor=mix(a,b,v*v)*.91+.21*v*v*v;
    op=.96*v*v*v*v;
`;
const fita=`
    float v=abs(N.z);
    cor=cor*(.26+.86*v*v);
    op=.72*smoothstep(.03,.73,v)+.15;
`;
const haste=`
    cor=cor*(.13+.47*luz)+ouro*reflexo*.39+recorte*.12;
    op=.81;
`;

// A borda arredondada permanece visível de cima. Pequenas bolsas de ar
// mais claras acompanham a deformação da superfície.
const gel=`
    float r=length(p.xz);
    float contorno=fio(r-.946,.035);
    vec2 cel=p.xz*6.;
    vec2 sorte=vec2(hash(floor(cel)),hash(floor(cel)+47.));
    float d=length(fract(cel)-.25-.5*sorte);
    float ar=fio(d-.075-.11*sorte.x,.063)*smoothstep(.55,.95,sorte.y)*(1.-smoothstep(.73,.92,r));
    float escama=fio(r-.75,.025)*(.5+.5*sin(16.*atan(p.z,p.x+.00001)));
    float brilho=fio(length(p.xz+vec2(.13,.21))-.46,.036)*smoothstep(.43,.65,r);
    cor=mix(a,b,.015+.51*y*y+.2*contorno)*(.19+.67*luz);
    cor+=b*(.46*ar+.56*contorno+.21*escama)+frio*(.45*brilho+.79*reflexo+.28*recorte);
    op=(.71+.23*contorno+.22*ar)*(1.-smoothstep(.965,1.,r));
`;

const fragmentos={ vidro, gotas, seiva, trilha, deslize, petroleo, azougue, cinza, gel, bruma, labareda, halo, gema, pedra,
  nucleo, plasma, brilho, fita, haste };

export function material(tipo:keyof typeof fragmentos) {
  const solido=tipo==='nucleo'||tipo==='pedra'||tipo==='gema';
  const volume=tipo==='halo'||tipo==='bruma'||tipo==='brilho'||tipo==='labareda';
  return new THREE.ShaderMaterial({
    name:'retorta-'+tipo, transparent:!solido, depthWrite:solido,
    defines:{ ...(volume && { VOLUME:1 }), ...(tipo==='labareda' && { CHAMA:1 }),
      ...(tipo==='trilha' && { TRILHA:1 }), ...(tipo==='deslize' && { DESLIZE:1 }) },
    uniforms:{ tempo:{ value:0 } },
    blending:tipo==='halo'||tipo==='brilho'?THREE.AdditiveBlending:THREE.NormalBlending,
    vertexShader:vertice, fragmentShader:base+fragmentos[tipo]+fim,
  });
}
