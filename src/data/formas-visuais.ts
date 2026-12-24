// Construção da forma épica, lendária e última, na ordem do catálogo.
export const construcoes = {
  machado:['presa','lua','coroa'], lanca:['flamula','presas','asa'], montante:['bastiao','roda','helice'],
  espada:['asa','raios','sol'], clava:['bastiao','lasca','orbita'], sabre:['pena','zigue','helice'],
  mangual:['elos','balanca','grilhao'], rapieira:['cesta','agulhas','flor'],
  besta:['bastiao','vitral','presas'], composto:['roda','asa','zigue'], arcocurto:['pena','leque','asa'],
  arco:['galho','raios','orbita'], elfico:['flor','galho','lua'], chifre:['presa','presas','raios'],
  arcoguerra:['bastiao','agulhas','lasca'], arcocaca:['galho','presa','coroa'],
  tomo:['fecho','elos','zigue'], codice:['flamula','raios','vitral'], mares:['roda','helice','presa'],
  estelar:['agulhas','balanca','sol'], prisma:['vitral','lasca','leque'], espelhos:['cesta','orbita','lasca'],
  orbital:['balanca','roda','orbita'], vazio:['lua','presas','grilhao'],
  cajado:['elos','bastiao','coroa'], praga:['fecho','galho','agulhas'], foice:['presa','lua','helice'],
  cova:['flamula','galho','presas'], lamento:['flamula','balanca','leque'], sanguineo:['presa','zigue','flor'],
  espectro:['fecho','lua','cesta'], colheita:['pena','presas','coroa'],
  chakram:['flor','zigue','sol'], adaga:['flamula','presa','lua'], machadinha:['lasca','lua','zigue'],
  shuriken:['agulhas','flor','lasca'], duplo:['balanca','asa','helice'], arpeu:['elos','presas','galho'],
  falcoeiro:['presa','pena','asa'], serrilhado:['lasca','presas','helice'],
  ombreira:['bastiao','vitral','orbita'], ombreiralatao:['fecho','roda','sol'], ombreiracobre:['elos','helice','coroa'],
  ombreiraprata:['pena','orbita','lua'], ombreiraoricalco:['balanca','raios','sol'], bandoleira:['elos','flor','vitral'],
  cinturao:['fecho','grilhao','orbita'], alforje:['flamula','galho','leque'],
  // Marco 61 (12/12/2026, D-223): as garras do Druida.
  serrilha:['presas','zigue','lua'], ossada:['presa','grilhao','coroa'], espinheiro:['galho','agulhas','flor'],
  gemeas:['balanca','asa','presas'], raizame:['galho','elos','orbita'], presa:['presa','lua','sol'],
  rochedo:['bastiao','lasca','coroa'], vendaval:['pena','helice','asa'],
  // Marco 63 (23/12/2026, D-236): os Núcleos do Artífice.
  nucleo:['fecho','roda','orbita'], nucleoferro:['elos','bastiao','grilhao'], giroscopio:['balanca','helice','orbita'],
  astrolabio:['agulhas','roda','sol'], bobinado:['elos','raios','zigue'], quartzo:['lasca','leque','vitral'],
  geodo:['lasca','bastiao','flor'], relicario:['fecho','vitral','coroa'], fulguria:['zigue','raios','sol'],
  escudo:['bastiao','galho','coroa'], aljava:['pena','lasca','sol'], elmo:['pena','coroa','orbita'],
  capuz:['flamula','leque','lua'], peitoral:['bastiao','orbita','raios'], manto:['fecho','asa','vitral'],
  luvas:['bastiao','elos','zigue'], calca:['bastiao','lasca','galho'], botas:['pena','asa','helice'],
  anel:['fecho','orbita','sol'], amuleto:['presa','grilhao','pena'], capa:['flamula','lua','leque'],
} as const;
export type Construcao = (typeof construcoes)[keyof typeof construcoes][number];
export function formaDoDesenho(chave: string | undefined) {
  const [id = '', forma] = (chave ?? '').split('~');
  const indice = ['epica','lendaria','ultima'].indexOf(forma ?? '');
  const base = id.startsWith('arma-') ? id.slice(5) : id.split('-')[0] ?? '';
  const motivo = Object.hasOwn(construcoes, base) ? construcoes[base as keyof typeof construcoes][indice] : undefined;
  return { id, base, indice, motivo };
}
