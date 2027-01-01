import { ritmoZona, vigiaZona } from '../entities/criaturas/zona-formas';
import { DANO_INVOCACAO_PLACA_PCT, placasPorNivel, pressaDasPlacas, reduzirPreparo, ritmoReforcos, vinculoDoChefe } from '../entities/criaturas/placas-vida';
import { BALANCE_PADRAO } from '../core/contexto';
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
  dragao_gelo: 'Saia do quadrado dourado antes de ele ficar azul. O silêncio começa após 1,1 s de aviso. Quando passar, aproveite os 2 s livres de bloqueios para sair.',
  dragao_raio: 'Destrua todas as torres. A última expõe o dragão por 8 s e ele recebe mais 25% de dano nessa janela.',
  imperatriz_das_estatuas: 'Mova-se entre conjurações. Quebre a estátua de um aliado caído antes que o prazo termine.',
  rei_goblin: 'Os Fagulheiros próximos protegem o rei. Afaste-o do bando ou derrube os guardas primeiro.',
  monarca_de_geodo: 'Derrube todos os pilares. O geodo abre por 15 s e depois os pilares voltam. As placas já quebradas continuam destruídas.',
  harpia_soberana: 'Use controle durante o voo. Aproveite a queda para golpear de perto.',
  necromante_ancestral: 'Elimine a Tecelã e o Devorador do Sepulcro. Guarde luz para a sombra roubada, que não sustenta o escudo.',
  maquinista_voltaico: 'Corte os cabos dos reféns para remover a proteção e a cura do Maquinista.',
  rei_das_mascaras: 'Ataque pelas costas na primeira fase e evite golpes fortes durante a devolução.',
};

const perigos: Record<string, string> = {
  ignarea: 'Queima quem fica e faz os inimigos absorverem fogo. Cada gêiser dispara a cada 2 s. Saia da origem e do círculo onde o arco termina.',
  hiemalia: 'Reduz o movimento em 30%. Após 1 s parado, o gelo perfura o chão sob seus pés.',
  fulguria: 'Acelera os inimigos em 30%. Saia do anel antes da descarga a cada 2 s.',
  litia: 'As marcas indicam onde as paredes vão subir. Quem estiver sobre elas sofre dano e é arremessado até 5 células.',
  umbralia: 'Reduz em 20% o dano causado e a cura recebida de quem invade. Os efeitos negativos nos defensores duram 75% menos. Fantasmas drenam vida e mana.',
  halonia: 'Cura os defensores sem ferir os invasores. Atraia os inimigos para fora do círculo.',
  oniria: 'As duas trilhas têm 2 células de largura. O lilás claro acelera em 40%. O violeta escuro reduz o movimento em 40% e causa dano.',
  putrevia: 'Reduz a cura em 80% e fere a cada segundo. Guarde a cura para depois de sair.',
  zefiria: 'Os ventos mudam de direção e ganham força até empurrar. Andar contra eles fere. Seguir as setas acelera.',
};

export function notasTaticas(p: PresetInimigo, nivel: number, derrotada: boolean, leitura = BALANCE_PADRAO.veteranos.leitura) {
  const sinais: string[] = [], respostas: string[] = [];
  const chefe = p.arquetipo === 'boss';
  if (!nivel || p.arquetipo === 'boneco' || p.invocacao || p.id === 'arvore_viva') return { sinais, respostas };
  if (p.dimensao && vigiaZona({ nivel, arquetipo: p.arquetipo, preset: p.id })) {
    const r = ritmoZona(nivel, chefe);
    const tempo = (ms: number) => (ms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
    sinais.push('Zona de Controle a partir do nível ' + String(r.minimo) + ' · raio de ' + String(r.raio) + ' células · duração de ' + tempo(r.duracao) +
      ' s · recarga de ' + tempo(r.recarga) + ' s desde o início da conjuração · distância mínima entre bordas de ' +
      r.distanciaMinima.toLocaleString('pt-BR') + ' células. Com o nível, as zonas ficam mais fortes, duram mais e podem surgir mais próximas e com maior frequência.');
    if (!chefe) sinais.push('Em grupos próximos, só alguns inimigos dessa espécie podem conjurar a zona.');
    const perigo = perigos[p.dimensao];
    if (perigo) sinais.push(perigo);
    respostas.push('Interrompa o preparo de 1 s ou derrote o conjurador marcado pelos anéis. ' +
      (chefe ? 'O chefe continua atacando.' : 'O Passo de Fenda permite que ele recue até 4 células. Encurrale-o antes de atacar.'));
    respostas.push('Com 60% de vínculo no elemento, você ganha escudo, regeneração e dano extra, como os nativos da dimensão.');
  }
  if (p.id.startsWith('bruxo_')) {
    sinais.push('Selo do Ocaso · alcance de 12 células · raio de 4 células · recarga de 10 s. O anel violeta se fecha sobre uma posição fixa.');
    sinais.push('O chão fica amaldiçoado por 5 s. Ao tocar a área, cada jogador perde 0,8% de cura recebida por nível, até 80% no nível 100.');
    respostas.push('Saia antes de o anel encher ou interrompa o bruxo. Após o contato, a maldição dura 5 s mesmo se o bruxo morrer. Aproveite os 2 s de imunidade seguintes para se curar.');
  }
  if (p.apoio) {
    const ritmo = ritmoDeApoio(nivel);
    const segundos = (ms: number) => (ms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' s';
    sinais.push(`${funcoes[p.apoio]} · alcance de 7 células · preparo inicial de ${segundos(reduzirPreparo(ritmo.preparo, pressaDasPlacas(nivel, false, 0)))} · recarga de ${segundos(ritmo.recarga)}.`);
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
  const placas = placasPorNivel(nivel, chefe);
  if (placas > 1) {
    const pausa = chefe ? 'entre 1 e 3 s' : '1 s';
    const inicio = Math.round(pressaDasPlacas(nivel, chefe, 0));
    const fim = Math.round(pressaDasPlacas(nivel, chefe, placas - 1));
    sinais.push(String(placas) + ' placas acima da vida, cada uma com ' + (nivel / 5).toLocaleString('pt-BR') +
      '% dos PV máximos. Cada quebra antes da última dá imunidade por ' + pausa +
      '. A redução de conjuração vai de ' + String(inicio) + '% a ' + String(fim) + '% conforme perde placas.');
    sinais.push('Ataques comuns desgastam a placa. Uma perfuração de classe atinge placa e vida ao mesmo tempo. Sem placas, todo golpe atinge a vida.');
    sinais.push('As placas recebem ' + String(DANO_INVOCACAO_PLACA_PCT) + '% do dano da horda do Necromante. Só os servos, reanimados e ecos da horda têm essa redução. O dano que chega à vida continua integral.');
    respostas.push('O dano excedente não passa à próxima placa. Aproveite a barra azul para se reposicionar ou preparar o próximo golpe.');
  }
  if (chefe) {
    const vinculo = vinculoDoChefe(p.id);
    if (vinculo) {
      const nomes = { torre: 'torres', pilar: 'pilares', subchefe: 'tenentes do Sepulcro' };
      sinais.push('Barra violeta. Nenhum dano chega às placas enquanto houver ' + nomes[vinculo] + ' com barra dourada.');
      if (vinculo !== 'subchefe') {
        sinais.push('Após 1,25 s sem dano, cada estrutura recupera 25% da vida por segundo e pode reparar 25% do dano recente das outras.');
        respostas.push('Em grupo, dividam os alvos para cortar os reparos. Sozinho, concentre o dano em uma estrutura por vez.');
      }
    }
    const r = ritmoReforcos(nivel);
    if (p.dimensao && !p.id.startsWith('sino_')) sinais.push('Na primeira onda e depois em ondas alternadas, um bruxo da dimensão ocupa uma vaga se o anterior já caiu.');
    const segundos = (ms: number) => (ms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
    sinais.push('Chama reforços após ' + segundos(r.primeiraMs) + ' s, depois a cada ' + segundos(r.intervaloMs) +
      ' s. Até ' + String(r.quantidade) + ' por onda e ' + String(r.limite) + ' em campo.');
    respostas.push('Use a troca de placa para derrubar a escolta. Silenciar ou controlar o chefe adia a chamada.');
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
  if (chefe ? guarda : nivel >= NIVEL.formacao) {
    const duracao = (leitura.duracaoMs / 1000).toLocaleString('pt-BR');
    const pct = chefe ? leitura.chefePct : leitura.comumPct;
    sinais.push('Dois ataques sem preparo vindos do mesmo lado podem formar um arco amarelo. Ao ficar roxo, reduz em ' +
      String(pct) + '% os próximos golpes diretos sem preparo desse atacante no setor por ' + duracao + ' s.');
    respostas.push('A direção fica travada. Desde o aviso, saia do setor e acerte de novo ou use o preparo de classe para abrir uma brecha. Controle também cancela a defesa.');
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
