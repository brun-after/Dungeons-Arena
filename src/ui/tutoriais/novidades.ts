import { lerOpcao, salvarOpcao } from '../../plataforma/perfil-da-conta';
import type { Classe, Tema } from './licoes';

export interface Nota {
  id: string;
  data: string;
  tema: Tema;
  licao: string;
  texto: string;
  destaque?: boolean;
}

// Lista editorial pública. Cada mudança tem identidade própria, mesmo na mesma versão.
// Não incluir segredos nem notas técnicas no cliente. Ver docs/TUTORIAIS.md.
export const notas: readonly Nota[] = [
  { id:'arqueiro-recarga-espera', data:'26/12/2026', tema:'arqueiro', licao:'flechas',
    texto:'A recarga das habilidades de classe só começa depois que você usa os ataques básicos que elas modificaram. Se não usar, o efeito some no dobro do tempo da recarga e a habilidade volta pronta. E as flechas da mira não param mais em barris, ervas e outras coisas do campo.' },
  { id:'arqueiro-mira-no-mouse', data:'26/12/2026', tema:'arqueiro', licao:'tiro',
    texto:'A mira das habilidades de classe agora também segue o mouse. Se você usar o direcional, é ele que move a linha.' },
  { id:'arqueiro-veu-do-espelho', data:'26/12/2026', tema:'arqueiro', licao:'espelho',
    texto:'A Linha do Espelho ganhou um visual novo e nasce bem perto de você: entre você e o alvo em combate, ou para onde o mouse aponta fora dele.' },
  { id:'arqueiro-mira-de-precisao', data:'26/12/2026', tema:'arqueiro', licao:'tiro',
    texto:'Segure uma habilidade de classe para mirar e solte para atirar. A linha segue o alvo, o direcional a move, e cada habilidade agora tem um tiro próprio.' },
  { id:'arqueiro-flecha-herdeira', data:'26/12/2026', tema:'arqueiro', licao:'herdeira',
    texto:'Chegaram a Flecha herdeira, que copia o elemento da sua última habilidade, e o Feixe polar, que congela. Os Arqueiros que já existiam também receberam as duas.' },
  { id:'arqueiro-linha-do-espelho', data:'26/12/2026', tema:'arqueiro', licao:'espelho',
    texto:'No lugar da Camuflagem, o terceiro movimento abre a Linha do Espelho. Cada projétil seu ou de um aliado que passa por ela vira dois, com 60% da força cada um.' },
  { id:'arqueiro-tudo-vira-flecha', data:'26/12/2026', tema:'arqueiro', licao:'arsenal',
    texto:'Qualquer arma na mão do Arqueiro ataca de longe. Armas de perto e cajados disparam a aura deles, e o tomo dispara em forma de flecha.' },
  { id:'arqueiro-golpe-na-hora', data:'25/12/2026', tema:'arqueiro', licao:'flechas',
    texto:'As habilidades de classe agora golpeiam na hora e ainda preparam os próximos básicos. A Mira firme enche em 4 s e também com ataques básicos.' },
  { id:'arqueiro-chuva-no-toque', data:'25/12/2026', tema:'arqueiro', licao:'chuva',
    texto:'Dê um toque rápido em Chuva de flechas para derrubá-la na hora em volta de você. Segure para mirar longe, como antes.' },
  { id:'druida-rotacao', data:'25/12/2026', tema:'aventureiro', licao:'quimera',
    texto:'Vista as duas quimeras da dupla sem voltar a humano para fechar a rotação. Você anda e bate mais rápido, e o básico pega quem está em volta do alvo.' },
  { id:'horda-posse', data:'27/12/2026', tema:'necromante', licao:'horda',
    texto:'Aperte L ou toque na caveira para possuir ou dispensar uma invocação. Durante a posse, seu corpo segue você e só usa ataques básicos.' },
  { id:'horda-menor-e-forte', data:'25/12/2026', tema:'necromante', licao:'horda',
    texto:'Configure os 6 mortos no L. Espaço ou dois toques na caveira alternam a composição. Eles ganham vida, dano e ataques até o nível 20, e você anda mais rápido.' },
  { id:'artifice-chegou', data:'23/12/2026', tema:'tecnoartifice', licao:'canhao',
    texto:'Chegou o Artífice, a classe da tecnomagia. Vista ou plante os construtos, encaixe duas peças, empreste-as ao grupo e monte máquinas que qualquer aliado pode pilotar.' },
  { id:'retorta-trampolim', data:'21/12/2026', tema:'alquimista', licao:'dose',
    texto:'Salto explosivo deixa um trampolim por 6 s. Você e aliados podem quicar no lugar ou saltar em uma direção. Inimigos saltam para os lados.' },
  { id:'retorta-inimigos-grudados', data:'21/12/2026', tema:'alquimista', licao:'resina',
    texto:'A Resina gruda até Detonar. Atrair e Repelir movem também a vítima e os inimigos que encostarem nela.' },
  { id:'retorta-detonacao-manual', data:'21/12/2026', tema:'alquimista', licao:'resina',
    texto:'Os frascos só explodem quando você usa Detonar no terceiro movimento, mesmo depois de atingir um inimigo.' },
  { id:'retorta-reposicionar', data:'21/12/2026', tema:'alquimista', licao:'mistura',
    texto:'Durante a recarga, Atrair e Repelir também movem bombas no chão ou grudadas em inimigos.' },
  { id:'horda-funcoes', data:'21/12/2026', tema:'necromante', licao:'horda',
    texto:'Aperte L ou toque na caveira para alternar cada morto entre Front e Caster.' },
  { id:'horda-reforcos', data:'21/12/2026', tema:'necromante', licao:'reforcos',
    texto:'Erguer mortos e as ultimates de invocação podem ultrapassar o limite da horda por tempo limitado.' },
  { id:'deslize-guiado', data:'21/12/2026', tema:'alquimista', licao:'dose',
    texto:'Guie o Deslizamento com o mouse ou o direcional do celular para fazer curvas de até 90°.' },
  { id:'ancora-em-voo', data:'21/12/2026', tema:'mago', licao:'recuar',
    texto:'Durante o Voo Arcano, mire no chão para colocar a Âncora Rúnica sem pousar.' },
  { id:'acelerar-curvas', data:'21/12/2026', tema:'mago', licao:'recuar',
    texto:'A Mana Zone ajuda o Mago a fazer curvas ao redor do centro.' },
  { id:'acelerar-voo', data:'21/12/2026', tema:'mago', licao:'recuar',
    texto:'Decolar da sua Mana Zone ou cruzá-la no ar dobra o tempo restante uma vez por voo.' },
  { id:'chegada-extensao', data:'21/12/2026', tema:'arqueiro', licao:'flanco',
    texto:'Segure Chegada para estender o arpéu e percorrer até cinco vezes a distância normal.' },
  { id:'deslize-resina', data:'21/12/2026', tema:'alquimista', licao:'dose',
    texto:'Depois de beber Resina, o Deslizamento deixa uma trilha de resina no lugar do mercúrio.' },
  { id:'mana-variedade', data:'20/12/2026', tema:'jogo', destaque:true, licao:'mana',
    texto:'Alternar habilidades pode reduzir o custo de mana. A barra já mostra o desconto.' },
  { id:'feridas-ciclos', data:'20/12/2026', tema:'jogo', destaque:true, licao:'feridas',
    texto:'Habilidades feridas na transmutação se recuperam após dois ciclos de jogo online.' },
  { id:'mago-terrenos', data:'20/12/2026', tema:'mago', licao:'forja',
    texto:'Agora você pode ativar a Forja lançando uma magia de outro elemento de dentro do círculo.' },
  { id:'mago-lanca', data:'20/12/2026', tema:'mago', licao:'lanca',
    texto:'A Lança Errante aceita outro elemento e permite escolher a ordem dos alvos.' },
  { id:'retorta-cura', data:'20/12/2026', tema:'alquimista', licao:'dose',
    texto:'Beber agora regenera vida. Duas doses podem curar ao mesmo tempo.' },
  { id:'retorta-aliado', data:'20/12/2026', tema:'alquimista', licao:'apoio',
    texto:'O aliado escolhido recebe ataques imbuídos e carrega a bomba por até seis segundos.' },
  { id:'retorta-resina', data:'20/12/2026', tema:'alquimista', licao:'recuar',
    texto:'A Resina Viva se espalha por contato entre inimigos.' },
  { id:'retorta-cenario', data:'20/12/2026', tema:'alquimista', licao:'cerco',
    texto:'As detonações atingem objetos quebráveis na área real da explosão.' },
  { id:'arqueiro-preparos', data:'20/12/2026', tema:'arqueiro', licao:'flechas',
    texto:'Combine preparos de flecha no mesmo ataque básico. Com a Mira cheia, o disparo atravessa a fileira.' },
  { id:'arqueiro-arpéu', data:'20/12/2026', tema:'arqueiro', licao:'flanco',
    texto:'Agora você controla a curva do arpéu e escolhe quando soltar a corda.' },
  { id:'ficha-previa', data:'20/12/2026', tema:'jogo', licao:'ficha',
    texto:'No Mundo, os pontos ficam reservados até a confirmação da distribuição na Ficha.' },
  { id:'retorta-formulas', data:'19/12/2026', tema:'alquimista', licao:'mistura',
    texto:'Combine fórmulas na Retorta e use os botões em recarga para atrair ou repelir bombas soltas.' },
  { id:'estilos', data:'19/12/2026', tema:'jogo', licao:'ficha',
    texto:'Cada classe ganhou cinco estilos com efeitos próprios. Compare as combinações de atributos na Ficha.' },
  { id:'estilo-carniceiro', data:'19/12/2026', tema:'guerreiro', licao:'carniceiro',
    texto:'O estilo Carniceiro recupera vida por inimigo atingido em golpes de contato.' },
  { id:'estilo-horda', data:'19/12/2026', tema:'necromante', licao:'senhor_da_horda',
    texto:'O Senhor da Horda fortalece servos e aliados próximos ao usar a ultimate.' },
  { id:'druida-astral', data:'19/12/2026', tema:'aventureiro', licao:'flanco',
    texto:'A Corrida astral permite atravessar inimigos em sigilo.' },
  { id:'druida-formas', data:'12/12/2026', tema:'aventureiro', licao:'quimera',
    texto:'O Druida combina duas formas animais. A ordem define o corpo e a parte extra da quimera.' },
];

const prefixo = 'dungeons-arena:tutoriais:';
const temporario = new Map<string, boolean>();
function ler(chave: string): boolean {
  const local = temporario.get(chave);
  if (local !== undefined) return local;
  try { return lerOpcao(prefixo + chave) === '1'; }
  catch { return false; }
}
function gravar(chave: string, ativo = true) {
  try { salvarOpcao(prefixo + chave, ativo ? '1' : '0'); temporario.delete(chave); }
  catch { temporario.set(chave, ativo); }
}

// Marcas independentes evitam apagar leituras de outra classe ao sincronizar aparelhos.
export const vista = (n: Nota) => ler('nota:' + n.id);
export const registrar = (n: Nota) => { gravar('nota:' + n.id); };
export const ocultos = () => ler('ocultos');
export const ocultar = (valor: boolean) => { gravar('ocultos', valor); };
export const concluir = (tema: Tema) => { gravar('concluido:' + tema); };
export const oferecer = (tema: Tema) => !ocultos() && !ler('concluido:' + tema);

export function pendentes(classe: Classe, historico = notas) {
  return historico.filter(n => (n.tema === classe || n.tema === 'jogo' && n.destaque) && !vista(n));
}
