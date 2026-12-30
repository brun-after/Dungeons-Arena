import type { PresetInimigo } from '../entities/presets';
import { ritmoDeApoio } from '../entities/criaturas/ameacas';

export const funcoes = { encantador: 'Encantador', curandeiro: 'Curandeiro', agoureiro: 'Agoureiro' };
import { defesaTreinadaPct, guardaDoChefe, guardaNatural, moralDaEspecie, NIVEL } from '../entities/criaturas/postura';

const especies: Record<string, string> = {
  orc: 'As placas cedem a golpes fortes. Atraia a investida para longe dos atiradores e ataque pelo lado aberto.',
  troll: 'O Colosso se regenera parado e recebe dano dobrado pelas costas. Atraia-o para fora do campo do Obelisco.',
  obelisco_vigia: 'O Obelisco fica fixo. Tire os aliados dele do raio de quatro células ou use a trilha aberta pela pedra.',
  esqueleto: 'Finalize com área ou dano sagrado para impedir a remontagem. Aproxime-se por outro ângulo.',
  vampiro: 'Afaste-se quando receber a marca. Ele recupera vida ao acertar vítimas marcadas.',
  silente: 'Vigie os flancos. O Silente pode se aproximar sem ser visto.',
  arremessador: 'Evite trocar golpes parado. Deixe uma saída livre quando ele lançar pedras.',
  cultista: 'Separe o Pregador dos atiradores. Use deslocamento ou interrupção durante a conjuração.',
  lobo: 'A matilha roda em torno do mesmo alvo. Separe os galgos antes de ser cercado.',
  bruxa_do_pantano: 'Reserve uma defesa para o duelo com o reflexo. O sonho dura oito segundos.',
  dragao_das_ruinas: 'Afaste-se mais de duas células das colunas antes do desabamento.',
  dragao_fogo: 'A cada quarto de vida perdido surgem novas brasas. Mantenha uma rota de saída.',
  dragao_veneno: 'Derrube cogumelos perto dos aliados para purificá-los e conter a névoa.',
  mae_colmeia: 'Destrua o casulo antes que o enxame nasça, em doze segundos.',
  o_apagador: 'Ative os braseiros para enfraquecer o chefe e aumentar o dano que ele recebe.',
  hierofante: 'Durante seis segundos, respeite a regra anunciada. Ele pode punir uma técnica, a imobilidade ou uma cura.',
  almirante_dos_ventos: 'Mude de posição ao ver a marca. O bombardeio cai após 1,5 s.',
  dragao_gelo: 'Saia do quadrado dourado antes de ele ficar azul. O silêncio começa após 1,1 s de aviso.',
  dragao_raio: 'Quebre uma torre para expor o dragão. Concentre os golpes enquanto a defesa estiver caída.',
  imperatriz_das_estatuas: 'Mova-se entre conjurações. Quebre a estátua de um aliado caído antes que o prazo termine.',
  rei_goblin: 'Os Fagulheiros próximos protegem o rei. Afaste-o do bando ou derrube os guardas primeiro.',
  monarca_de_geodo: 'Derrube os pilares e reserve os golpes mais fortes para quando o geodo abrir.',
  harpia_soberana: 'Use controle durante o voo. Aproveite a queda para golpear de perto.',
  necromante_ancestral: 'Prepare luz para lidar com a sombra copiada. O primeiro roubo chega cedo.',
  maquinista_voltaico: 'Corte os cabos dos reféns para remover a proteção e a cura do Maquinista.',
  rei_das_mascaras: 'Ataque pelas costas na primeira fase e evite golpes fortes durante a devolução.',
};

export function notasTaticas(p: PresetInimigo, nivel: number, derrotada: boolean) {
  const sinais: string[] = [], respostas: string[] = [];
  const chefe = p.arquetipo === 'boss';
  if (!nivel || p.arquetipo === 'boneco' || p.invocacao || p.id === 'arvore_viva') return { sinais, respostas };
  if (p.apoio) {
    const ritmo = ritmoDeApoio(nivel);
    const segundos = (ms: number) => (ms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' s';
    sinais.push(`${funcoes[p.apoio]} · alcance de 7 células · preparo de ${segundos(ritmo.preparo)} · recarga de ${segundos(ritmo.recarga)}.`);
    if (p.apoio === 'encantador') {
      sinais.push(`Escudo azul. Aprende com o dano elemental recente e concede a um aliado +${String(Math.round(18 + 12 * ritmo.grau))} pontos de resistência ao elemento escolhido por 4,8 s.`);
      respostas.push('Troque o elemento ou use dano físico. Derrubar a fonte desfaz os escudos elementais dela.');
    } else if (p.apoio === 'curandeiro') {
      sinais.push('Cruz verde. Cura até 16% da vida de um aliado, ou 3,5% de um chefe. Com experiência, dá mais peso ao potencial ofensivo do ferido.');
      respostas.push('Separe o ferido do curandeiro. Após receber a cura, ele precisa esperar 3,6 s para receber outra.');
    } else {
      sinais.push('Ferrão violeta. Pode reduzir dano e cura, retardar quem se move ou expor quem fica parado. A praga dura 2,2 s.');
      respostas.push('Saia do alcance ou quebre a linha de visão antes que o elo se complete. Purificar remove a praga.');
    }
    respostas.push('Silencie, desloque ou derrube a criatura durante o preparo para cortar o elo.');
    if (nivel >= NIVEL.cooperacao) respostas.push('Derrubar um apoio desorganiza os veteranos em combate a até sete células. Os suscetíveis sofrem abalo logo na primeira baixa.');
  }
  if (nivel < NIVEL.leitura) return { sinais, respostas: derrotada ? respostas : [] };
  const fixo = p.comportamento === 'fixo';
  const longa = p.arquetipo === 'atirador' || p.arquetipo === 'controlador';
  const guarda = chefe ? guardaDoChefe(p.chefe?.mecanica) : nivel >= NIVEL.formacao && guardaNatural(p.id);
  if (chefe) {
    if ((p.chefe?.numeros.aCadaMs ?? 0) > 4000) sinais.push('A primeira mecânica chega mais cedo. Os ciclos seguintes mantêm o intervalo habitual.');
    sinais.push('Resiste a rajadas, inclusive de servos. No último quarto de vida acelera os ataques e deixa de amortecer sequências rápidas.');
    if (nivel >= NIVEL.cooperacao) sinais.push('Sob pressão ou cercado, pode anunciar um empurrão no quadrado laranja.');
    respostas.push('A guarda absorve melhor os impactos em sequência. Contorne o arco ou interrompa o chefe antes de usar a rajada. No último quarto de vida, finalize.');
    if (nivel >= NIVEL.cooperacao && p.chefe?.mecanica === 'bandoArmadura') sinais.push('O Rei também pode marcar o chão sob um atacante distante. A marca não acompanha o alvo.');
    if (nivel >= NIVEL.cooperacao) respostas.push('Saia do quadrado em 1,2 s ou interrompa o chefe para evitar o empurrão.');
  } else {
    const pct = defesaTreinadaPct(nivel).toLocaleString('pt-BR');
    sinais.push('Defesa treinada · ' + pct + '% de redução contra golpes diretos no nível registrado.');
    respostas.push('Ataque pelas costas, imobilize ou exponha o alvo. A defesa treinada cai durante uma brecha e não reduz dano periódico.');
    if (nivel >= NIVEL.cooperacao) {
      sinais.push('Na abertura, um defensor com dois aliados pode proteger a retaguarda contra dano em área. Procure o círculo azul-claro.');
      respostas.push('Selecione o alvo prioritário, ataque pelo flanco ou exponha a retaguarda. A cobertura inicial dura até 2,1 s e não se renova ao agrupar os inimigos.');
    }
    if (nivel >= NIVEL.formacao) {
      if (fixo) sinais.push('Ataca de uma posição fixa.');
      else if (guarda) sinais.push('Protege a linha de trás.');
      else if (!p.comportamento) sinais.push(longa ? 'Procura ângulos de tiro separados dos aliados.' : 'Pode contornar a linha de frente ou se dispersar.');
      const moral = moralDaEspecie(p.id);
      sinais.push(moral === 'firme' ? 'Resiste ao abalo por baixas.' : moral === 'furia' ? 'Após baixas próximas, acelera os ataques e fica vulnerável.' : 'Duas baixas rápidas ou a queda do chefe abalam a formação.');
    }
    if (nivel >= NIVEL.cooperacao && longa) {
      sinais.push('Ganha cobertura perto de um defensor em guarda e concentra o ataque se ficar parado.');
      respostas.push(fixo ? 'Tire os defensores de perto dele e use obstáculos para bloquear os tiros.' : 'Separe-o do arco azul e force o deslocamento para interromper a concentração.');
    }
  }
  if (guarda) {
    sinais.push('O arco azul protege a frente. O losango dourado indica uma brecha.');
    respostas.push('Contorne o arco, interrompa a guarda ou force a quebra com dano. A brecha aumenta o dano recebido em 25%.');
  }
  if (nivel >= NIVEL.cooperacao && (chefe || !guarda)) sinais.push('Pode mudar o foco para quem cura ou comanda servos.');
  if (nivel >= NIVEL.memoria) respostas.push('Varie a sequência e a posição. A criatura reconhece conjurações repetidas por alguns segundos.');
  if (!p.comportamento && nivel >= NIVEL.combo) sinais.push('Aproveita o controle de aliados para priorizar dano.');
  if (!p.comportamento && nivel >= NIVEL.emboscada) sinais.push('Prioriza o controle na abertura quando há uma técnica ao alcance.');
  if (nivel >= NIVEL.mestre) sinais.push('Reavalia a formação com mais frequência.');
  const dica = especies[p.id];
  if (dica) respostas.unshift(dica);
  return { sinais, respostas: derrotada ? respostas : [] };
}
