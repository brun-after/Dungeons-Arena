// As dez sequências de fórmulas e os dez encontros com habilidades comuns.
import { cair, clarao, cupula, feixe, ondaDeChoque, orbitar, relampago, tween } from './blocos';
import { brasas, poeira } from './emissoes';
import { acima, cercar, chover, emVolta, estourar, fechar, lancar, soltar, type Gesto, type Palco } from './gestos-base';
import { TINTA as T } from './ultimates/retorta-visual';

// Coordenadas em relação ao impacto. Um ricochete continua legível se o autor estiver fora da tela.
function rumo({ de, em }: Palco) {
  const x = em.x - (de?.x ?? em.x), y = em.y - (de?.y ?? em.y);
  const d = Math.hypot(x,y);
  const dx = d ? x/d : 1, dy = d ? y/d : 0;
  return (frente: number, lado = 0) => ({ x: em.x + dx*frente - dy*lado, y: em.y + dy*frente + dx*lado });
}

export const GESTOS_DA_ALQUIMIA: Readonly<Record<string, Gesto>> = {
  nucleo_gravitacional: (c,g) => {
    const centro = acima(g.em,0.38);
    orbitar(c, () => centro, 'gota_viva', T.resina, { n: 3, raio: 0.42, ms: 590, voltas: 1, tamanho: 0.4 });
    fechar(c, centro, 'rocha', T.eter, 7, 1.9, 440, 0.52, () => { clarao(c,centro,T.eter,1.1); });
  },
  massa_compacta: (c,g) => {
    fechar(c,g.em,'elo',T.resina,5,1.32,310,0.58,() => {
      const p = rumo(g);
      feixe(c,p(-0.75),p(0.75),T.resina,0.55,350);
      cupula(c,() => g.em,T.eter,380,0.59);
    });
  },
  barril_vivo: (c,g) => {
    lancar(c,g,'frasco',T.fulminato,0.78,210,() => {
      const em = acima(g.em,0.5);
      tween(c,{de:em,textura:'frasco',cor:T.resina,corFim:T.fulminato,s:[0.58,0.96],a:[1,0.2],ms:670});
      soltar(c,em,[brasas(6)],T.fulminato);
    });
  },
  chuva_de_piche: (c,g) => {
    chover(c,g.em,'gota_viva',T.resina,5,1.05,0.58,p => { soltar(c,p,[brasas(3)],T.fulminato); });
  },
  estilhaco_de_retorno: (c,g) => {
    const p = rumo(g);
    tween(c,{de:p(-1.05,0.69),para:g.em,textura:'gota_viva',cor:T.mercurio,ms:160,a:[0.5,1],aoFim:() => {
      for (const lado of [-0.52,0,0.52]) tween(c,{de:g.em,para:p(1.35,lado-0.68),textura:'caco',cor:T.cristal,ms:300});
    }});
  },
  bilhares_de_vidro: (c,g) => {
    for (const p of emVolta(g.em,1.12,4)) tween(c,{de:g.em,para:p,textura:'caco',cor:T.cristal,corFim:T.mercurio,
      ms:260,s:[0.56,0.35],a:[1,0.83],aoFim:() => {
        const volta = {x:p.x + (g.em.y-p.y),y:p.y - (g.em.x-p.x)};
        tween(c,{de:p,para:volta,textura:'caco',cor:T.mercurio,ms:250,subir:-10,s:[0.45,0.24]});
      }});
  },
  rastro_de_caca_alquimico: (c,g) => {
    const p = rumo(g);
    feixe(c,p(-1.36),g.em,T.oleo,0.58,470);
    for (let i=0;i<4;i++) tween(c,{de:p(-1.35),para:g.em,textura:'brasa',cor:T.enxofre,ms:270,atrasoMs:i*38,
      s:[0.38,0.48],a:[0.4,1],aoFim:() => {
        tween(c,{de:g.em,para:p(0.58,-0.92),textura:'brasa',cor:T.enxofre,ms:230,s:[0.48,0.23]});
      }});
  },
  trilha_marcada: (c,g) => {
    const p = rumo(g);
    tween(c,{de:g.em,textura:'mira_alvo',cor:T.enxofre,ms:470,s:[1.4,0.5]});
    for (let i=0;i<5;i++) tween(c,{de:p(i*0.37),textura:'gota_viva',noChao:true,cor:T.oleo,ms:440,
      atrasoMs:i*62,s:[0.63,0.26]});
  },
  orbita_de_prata: (c,g) => {
    const p = rumo(g);
    orbitar(c,() => g.em,'gota_viva',T.mercurio,{n:1,raio:0.82,ms:490,voltas:1,tamanho:0.67,tangente:true,rastro:3});
    tween(c,{de:p(0,0.82),para:p(1.72,0.82),textura:'gota_viva',cor:T.mercurio,ms:230,atrasoMs:490});
    ondaDeChoque(c,g.em,T.eter,0.84,470);
  },
  varredura: (c,g) => {
    const p = rumo(g);
    for (const lado of [-0.86,-0.43,0,0.43,0.86]) tween(c,{de:p(-0.7,lado),para:p(1.54,lado),textura:'caco',
      cor:T.cristal,corFim:T.oleo,ms:425,noChao:true,s:[0.52,0.25],atrasoMs:Math.abs(lado)*100});
  },

  gotas_de_ambar: (c,g) => {
    chover(c,g.em,'gota_viva',0xffca51,4,0.85,0.53,p => { feixe(c,p,g.em,T.resina,0.35,320); });
  },
  tabela_de_cerco: (c,g) => {
    const p = rumo(g);
    feixe(c,p(0,-0.78),p(0,0.78),0xb79470,1.12,530);
    lancar(c,g,'gota_viva',T.mercurio,0.8,190,() => {
      tween(c,{de:g.em,para:p(0.65,1.35),textura:'gota_viva',cor:T.mercurio,ms:280,subir:-14});
    });
  },
  faro_marcado: (c,g) => {
    const em = acima(g.em,0.45);
    tween(c,{de:em,textura:'mira_alvo',cor:T.enxofre,s:[1.95,0.63],rot:[1.56,0],ms:540});
    lancar(c,{...g,em},'brasa',T.enxofre,0.64,410,() => { clarao(c,em,T.enxofre,0.86); });
  },
  carcere_de_vidro: (c,g) => {
    cercar(c,g.em,'caco',T.cristal,8,1.3,0.84,670,true);
    tween(c,{de:g.em,textura:'algema',cor:0xbfe5ff,noChao:true,ms:600,s:[1.1,0.5]});
  },
  veio_condutor: (c,g) => {
    const p = rumo(g);
    feixe(c,p(-1.18),p(1.16),T.oleo,0.46,460);
    tween(c,{de:p(-1.18),para:p(1.16),textura:'cintilar',cor:g.cor,ms:370,a:[0.5,1],
      aoFim:() => { ondaDeChoque(c,p(1.16),g.cor,0.77,250); }});
  },
  queda_de_detritos: (c,g) => {
    fechar(c,acima(g.em,1.65),'rocha',T.eter,5,1.4,260,0.62,() => {
      cair(c,g.em,'rocha',0xb69878,{altura:1.65,ms:240,tamanho:1.05,aoChegar:() => {
        soltar(c,g.em,[poeira(8)],0xab8a61);
      }});
    });
  },
  pavio_liquido: (c,g) => {
    const p = rumo(g);
    feixe(c,p(-0.66,0.7),p(1.03,-0.86),T.oleo,0.44,520);
    lancar(c,g,'cintilar',g.cor,0.64,240,() => { feixe(c,g.em,p(1.03,-0.86),g.cor,0.81,260); });
  },
  segunda_frente: (c,g) => {
    const p = rumo(g);
    ondaDeChoque(c,g.em,T.fulminato,1.15,310);
    tween(c,{de:g.em,para:p(1.24),textura:'brasa',cor:T.fulminato,corFim:g.cor,ms:208,
      aoFim:() => { ondaDeChoque(c,p(1.24),g.cor,1.45,390); }});
  },
  circuito_de_resina: (c,g) => {
    const p = rumo(g);
    const a = p(-1.13,-0.48), b = p(0.98,0.6);
    feixe(c,a,g.em,T.resina,0.38,470);
    feixe(c,g.em,b,T.resina,0.38,470);
    relampago(c,() => a,() => g.em,g.cor,260,0.72);
    relampago(c,() => g.em,() => b,g.cor,390,0.72);
  },
  armadura_de_cacos: (c,g) => {
    const em = g.de ?? g.em;
    fechar(c,acima(em,0.44),'caco',T.cristal,6,1.52,340,0.62,() => {
      cupula(c,() => em,T.cristal,620,0.78);
      estourar(c,em,'hexagono',g.cor,3,0.64,360,0.47);
    });
  },
};
