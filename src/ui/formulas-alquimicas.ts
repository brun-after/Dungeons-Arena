import { curaDaBebidaPctPorS, duracaoDaBebidaMs } from '../combat/alquimista/bebida';
import type { Formula, Preparo } from '../combat/alquimista/tipos';
import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';
import { segundos } from './descrever';

const RECEITAS: Record<string, { nome: string; beber: string; jogar: string; aliado: string }> = {
  'cristal': {"nome":"Cristal de Cisão","beber":"Placas de cristal soltam estilhaços quando você recebe um golpe.","jogar":"A bomba se divide em bombas menores. Detonar no ar permite espalhá-las antes da queda.","aliado":"Ataques lançam estilhaços a partir do ponto de impacto."},
  'cristal+enxofre': {"nome":"Enxame","beber":"Cristais vivos se desprendem do seu corpo e perseguem inimigos próximos.","jogar":"A bomba se divide em pequenas cargas que perseguem alvos diferentes.","aliado":"Os fragmentos dos ataques buscam criaturas próximas de forma independente."},
  'cristal+eter': {"nome":"Constelação","beber":"Pequenos cristais orbitam seu corpo e desviam projéteis que passam perto.","jogar":"Cria pequenos focos de atração em pontos diferentes do terreno.","aliado":"Os estilhaços do golpe puxam criaturas para onde aterrissam."},
  'cristal+fulminato': {"nome":"Bombardeio","beber":"Ao sofrer um golpe, você solta pequenas cargas explosivas ao redor.","jogar":"Espalha pequenas bombas que explodem em sequência.","aliado":"O impacto espalha fragmentos que explodem ao atingir outras criaturas."},
  'cristal+mercurio': {"nome":"Prisma Saltador","beber":"Ao sofrer um ataque, você solta estilhaços que rebatem nas paredes.","jogar":"A bomba se parte em cargas menores que ricocheteiam de forma independente.","aliado":"O golpe se divide em estilhaços que rebatem em outros alvos."},
  'cristal+oleo': {"nome":"Granizo Rasteiro","beber":"Sua passagem solta cristais que deslizam em leque atrás de você.","jogar":"A bomba espalha fragmentos rente ao chão, abrindo várias trilhas escorregadias.","aliado":"Os estilhaços deslizam além da vítima e atingem inimigos na retaguarda."},
  'cristal+resina': {"nome":"Campo Minado","beber":"Ao receber golpes, você espalha cargas adesivas no chão.","jogar":"Espalha minas de resina que grudam na primeira criatura que pisar nelas.","aliado":"Os impactos deixam pequenos estilhaços adesivos na rota de quem vier atrás."},
  'enxofre': {"nome":"Enxofre Faminto","beber":"Revela fontes de calor e permite investir contra criaturas detectadas.","jogar":"Persegue fontes de calor, prioriza inimigos em chamas e procura outro alvo se a presa morrer.","aliado":"Projéteis corrigem a trajetória. Golpes de perto permitem avançar um pouco até o alvo."},
  'enxofre+eter': {"nome":"Estrela Faminta","beber":"Você rastreia o alvo mais quente e o puxa para perto durante a investida.","jogar":"A bomba persegue uma fonte de calor, arrastando inimigos pelo caminho até implodir.","aliado":"Uma centelha persegue o alvo aquecido e puxa as criaturas ao redor dele."},
  'enxofre+fulminato': {"nome":"Pavio Vivo","beber":"Você investe contra uma fonte de calor e libera uma explosão ao alcançá-la.","jogar":"Persegue a criatura mais quente. O fogo pode mudar seu destino. Use Detonar quando a bomba se aproximar.","aliado":"O golpe solta uma faísca que persegue uma fonte de calor próxima e explode."},
  'enxofre+mercurio': {"nome":"Caçador de Ecos","beber":"Após bater em uma parede, você muda de direção para a fonte de calor mais próxima.","jogar":"A bomba escolhe uma nova fonte de calor depois de cada ricochete.","aliado":"Os ataques rebatem na primeira vítima e procuram um segundo alvo aquecido."},
  'enxofre+oleo': {"nome":"Serpente","beber":"Você desliza até uma fonte de calor e deixa uma trilha de óleo para os perseguidores.","jogar":"A bomba rasteja em direção ao alvo e deixa uma trilha escorregadia.","aliado":"O impacto libera uma gota que persegue outro inimigo e espalha óleo no caminho."},
  'enxofre+resina': {"nome":"Parasita","beber":"Você localiza fontes de calor e gruda uma carga na criatura que atingir com a investida.","jogar":"A bomba persegue uma criatura e gruda nela. Você escolhe quando detonar.","aliado":"Os ataques liberam cargas que perseguem e se fixam em inimigos próximos."},
  'eter': {"nome":"Éter Abissal","beber":"Atrai criaturas e objetos enquanto caminha.","jogar":"Puxa criaturas, projéteis, bombas e destroços com mais força perto do centro. Quanto mais matéria recolhe, mais forte é a implosão.","aliado":"Os golpes puxam inimigos próximos para o alvo atingido."},
  'eter+fulminato': {"nome":"Colapso","beber":"Você puxa inimigos enquanto corre e depois os lança para longe em uma explosão.","jogar":"Concentra tudo em um ponto e explode de dentro para fora.","aliado":"Cada impacto reúne os inimigos antes de expulsá-los com uma explosão."},
  'eter+mercurio': {"nome":"Buraco Negro Errante","beber":"Você ricocheteia puxando as criaturas que encontra pelo caminho.","jogar":"A bomba quica pelo cenário e arrasta matéria e criaturas atrás dela.","aliado":"Cada ricochete do projétil ou da vítima empurrada atrai inimigos para a colisão."},
  'eter+oleo': {"nome":"Redemoinho Glacial","beber":"Seu deslocamento deixa uma trilha que arrasta perseguidores para a linha por onde você passou.","jogar":"O óleo escorre para o centro e carrega criaturas e bombas soltas para a implosão.","aliado":"Os golpes puxam os alvos pelo chão e os fazem deslizar além do ponto de encontro."},
  'eter+resina': {"nome":"Núcleo Gravitacional","beber":"Destroços se prendem ao seu redor como armadura. Ao fim, você os expele.","jogar":"Transforma o alvo em um polo móvel. Ele puxa criaturas, bombas, projéteis e destroços, sofre colisões e implode a massa acumulada.","aliado":"O ataque fixa o polo de atração na vítima, que arrasta os inimigos próximos consigo."},
  'fulminato': {"nome":"Fulminato","beber":"Acumula pressão. Seus deslocamentos geram explosões pequenas e a última descarga abre espaço ao redor.","jogar":"Ao detonar, empurra criaturas e bombas soltas e quebra objetos frágeis.","aliado":"Os ataques explodem no ponto de impacto."},
  'fulminato+mercurio': {"nome":"Canhão de Demolição","beber":"Você se lança contra paredes e criaturas e explode a cada ricochete.","jogar":"A bomba produz uma pequena explosão a cada quique. Use Detonar para a explosão final.","aliado":"Os projéteis ou as vítimas arremessadas explodem ao ricochetear."},
  'fulminato+oleo': {"nome":"Rastro de Pólvora","beber":"Você desliza e o rastro de óleo explode atrás de você.","jogar":"O frasco desliza pelo chão. A detonação incendeia o caminho de volta.","aliado":"Os alvos atingidos deslizam e deixam um rastro que se incendeia depois da passagem."},
  'fulminato+resina': {"nome":"Napalm","beber":"Suas passadas deixam gotas em chamas que aderem aos perseguidores.","jogar":"Gruda e incendeia o alvo. Use Detonar para explodir a bomba.","aliado":"Os golpes deixam fogo aderente no alvo, mesmo quando ele se move."},
  'mercurio': {"nome":"Mercúrio Elástico","beber":"Você ricocheteia nas paredes e atropela inimigos pelo caminho.","jogar":"A bomba quica entre paredes e criaturas. Colisões e explosões próximas aumentam a força da detonação.","aliado":"Projéteis ricocheteiam entre alvos. Golpes de perto fazem inimigos rebater nas paredes."},
  'mercurio+oleo': {"nome":"Avalanche","beber":"Você ganha velocidade a cada quique e arrasta as criaturas que atropela.","jogar":"A bomba acelera enquanto desliza, rebate em obstáculos e atropela criaturas.","aliado":"Os alvos deslizam após o impacto e continuam em movimento ao bater nas paredes."},
  'mercurio+resina': {"nome":"Borracha Viva","beber":"Você carrega um inimigo pequeno e o solta no primeiro ricochete.","jogar":"Rebate em paredes e gruda na primeira criatura. O próximo empurrão a faz quicar.","aliado":"O primeiro impacto cola os inimigos próximos. O próximo os arremessa juntos."},
  'oleo': {"nome":"Óleo Glacial","beber":"Você desliza em alta velocidade, atropela criaturas e atravessa obstáculos baixos.","jogar":"Cobre o chão com óleo inflamável. Criaturas e bombas continuam deslizando depois de um impulso.","aliado":"Os ataques fazem a vítima deslizar na direção do impacto."},
  'oleo+resina': {"nome":"Verniz de Captura","beber":"Você desliza recolhendo criaturas pequenas e as deixa presas onde parar.","jogar":"A trilha começa escorregadia e endurece, prendendo quem ainda estiver sobre ela.","aliado":"O alvo desliza até colidir e fica colado ao obstáculo ou à criatura atingida."},
  'resina': {"nome":"Resina Viva","beber":"Deixa um rastro pegajoso e arrasta inimigos pequenos. Quem pisa na resina espalha a cola por contato.","jogar":"Gruda no alvo até Detonar e faz o inimigo perseguir você. Quem encosta nele também gruda. Atrair e Repelir movem o grupo inteiro. A Resina também adere ao cenário e prende outras bombas.","aliado":"Lance no aliado ou deixe que ele pise no frasco para carregá-lo por 6 s. Seus golpes cobrem os alvos de resina e os grudam por contato."},
};

export function receita({a,b}: Preparo) {
  const r = RECEITAS[b && a!==b ? [a,b].sort().join('+') : a];
  if (!r) throw Error('Fórmula alquímica desconhecida.');
  return r;
}

export function descricaoCuraAoBeber(ctx: ContextoSimulacao, j: Entidade, a: Formula) {
  const taxa = curaDaBebidaPctPorS(ctx, j, a);
  const ms = duracaoDaBebidaMs(ctx, j);
  const pct = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',') + '%';
  return 'Recupera ' + pct(taxa * ms / 1000) + ' da vida máxima em ' + segundos(ms) +
    ' s (' + pct(taxa) + ' por segundo). Acumula até duas doses.';
}
