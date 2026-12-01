import { lerImagemToken } from '../plataforma/token';
import { lerPreferencias } from '../plataforma/preferencias';
import { skinEscolhida } from '../entities/skins';
import { conteudoOficial } from '../core/conteudo';
import { anguloDoRetrato, controlesDeGiro } from './giro-do-retrato';
import { retrato3d, retratoIlustrado } from './retrato-ilustrado';
import type { Entidade } from '../entities/entidade';
import { desenhoEquipado } from '../data/desenho-equipado';
import classes from '../data/classes.json';
import { NOMES_ATRIBUTOS } from '../progression/itens';
import { nomeDoAtributo } from './dica-atributo';
import { seletorDeSkin } from './seletor-skin';

export function retratoPersonagem(classeId: string, personagem?: Pick<Entidade, 'aparencia'>): HTMLElement {
  const host = document.createElement('figure');
  host.className = 'retrato-personagem';
  host.setAttribute('aria-label', 'Aparência do personagem');
  host.textContent = 'Preparando personagem…';
  const modelo = classes.classes.find(c => c.id === classeId)?.modelo ?? 'aventureiro';
  void (async () => {
    const token = await lerImagemToken();
    if (token) {
      const imagem = new Image();
      imagem.alt = 'Aparência personalizada';
      const url = URL.createObjectURL(token);
      try { imagem.src = url; await imagem.decode(); host.replaceChildren(imagem); host.dataset.pronto = '1'; }
      finally { URL.revokeObjectURL(url); }
      return;
    }
    // 05/11/2026: a ilustração marca o retrato pronto; o 3D troca o canvas depois e marca data-vivo.
    // 06/11/2026: a skin escolhida para a classe aparece também nos menus (sem o equipamento).
    const skin = skinEscolhida(lerPreferencias().skinsEscolhidas, classeId);
    const vazio = { arma: null, secundaria: null, cabeca: null, corpo: null, capa: null, formaArma: null, elementoArma: null, formaMaxima: null };
    const classe = classes.classes.find(c => c.id === classeId);
    const conteudo = conteudoOficial();
    const principal = classe && conteudo.itens.get(classe.armaInicial);
    const secundaria = classe && conteudo.itens.get(classe.secundariaInicial);
    const inicial = principal && secundaria ? {...vazio, arma:principal.arma ?? null,
      secundaria:secundaria.icone === 'escudo' ? 'escudo' : null,
      desenhos:{arma_principal:desenhoEquipado(principal), arma_secundaria:desenhoEquipado(secundaria)}} : null;
    const aparencia = skin ? { ...vazio, ...personagem?.aparencia, skin } : (personagem?.aparencia ?? inicial);
    await retratoIlustrado(modelo, aparencia, (canvas, vivo) => {
      canvas.className = 'retrato-classe retrato-ilustrado';
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', `Aparência de ${classeId}`);
      const controles = controlesDeGiro(classeId,canvas,async giro => {
        const pronto = await retrato3d(modelo,aparencia,giro,canvas);
        if (pronto) host.dataset.vivo = '1';
        return !!pronto;
      });
      host.replaceChildren(canvas,controles);
      host.dataset.pronto = '1';
      if (vivo) host.dataset.vivo = '1';
    }, anguloDoRetrato(classeId));
  })().catch(() => { host.textContent = 'Prévia indisponível'; });
  return host;
}

export type DadosResumoPersonagem = Pick<Entidade, 'nivel' | 'hpMax' | 'defesa' | 'habilidades'> &
  Partial<Pick<Entidade, 'atributos' | 'manaMax' | 'xp'>>;

export function resumoPersonagem(classeId: string, personagem?: DadosResumoPersonagem): HTMLElement {
  const bloco = document.createElement('div');
  bloco.className = 'resumo-personagem';
  const conteudo = conteudoOficial();
  const classe = conteudo.classes.get(classeId);
  const titulo = document.createElement('h3');
  titulo.textContent = `${classe?.nome ?? classeId} · nível ${personagem?.nivel ?? 1}`;
  bloco.append(titulo);
  function metricas(titulo: string, valores: [string, number][]): void {
    const h = document.createElement('h4');
    h.textContent = titulo;
    const lista = document.createElement('dl');
    lista.className = 'metricas-personagem';
    for (const [nome, valor] of valores) {
      const celula = document.createElement('div');
      const termo = document.createElement('dt');
      termo.textContent = nome;
      const dado = document.createElement('dd');
      dado.textContent = valor.toLocaleString('pt-BR');
      celula.append(termo, dado);
      lista.append(celula);
    }
    bloco.append(h, lista);
  }
  const stats: [string, number][] = [['Vida máxima', personagem?.hpMax ?? classe?.hpBase ?? 0], ['Defesa', personagem?.defesa ?? classe?.defesa ?? 0]];
  if (personagem?.manaMax !== undefined) stats.push(['Recurso máximo', personagem.manaMax]);
  if (personagem?.xp !== undefined) stats.push(['XP', personagem.xp]);
  metricas('Estatísticas', stats);
  const atributos = personagem?.atributos ?? (!personagem ? classe?.atributos : undefined);
  if (atributos) metricas('Atributos', NOMES_ATRIBUTOS.map(id => [nomeDoAtributo(id, classeId), atributos[id]]));
  const h = document.createElement('h4');
  h.textContent = 'Habilidades habilitadas';
  const lista = document.createElement('ul');
  lista.className = 'skills-personagem';
  for (const id of personagem?.habilidades ?? classe?.habilidades ?? []) {
    const item = document.createElement('li');
    item.textContent = conteudo.habilidades.get(id)?.nome ?? id.replaceAll('_', ' ');
    lista.append(item);
  }
  if (!lista.childElementCount) {
    const item = document.createElement('li');
    item.textContent = 'Nenhuma habilidade habilitada';
    lista.append(item);
  }
  bloco.append(h, lista);
  return bloco;
}

/** 15/11/2026 (D-179): como redesenhar cada painel com a escolha de skin (a troca vale para a classe inteira). */
const redesenhos = new WeakMap<Element, () => void>();

/**
 * O retrato e o resumo. `escolherSkin` (telas de seleção de personagem, D-179) põe a escolha da skin sob o retrato;
 * a troca redesenha todos os painéis da mesma classe na tela.
 */
// D-205 (25/11/2026): `atualizarRetratoExterno` é para quem mostra o retrato fora do painel (o palco da seleção do
// Mundo): o painel fica só com a escolha da skin e avisa a troca, para o retrato de fora se refazer.
export function painelPersonagem(classeId: string, personagem?: DadosResumoPersonagem & Pick<Entidade, 'aparencia'>, opcoes: { escolherSkin?: boolean; atualizarRetratoExterno?: () => void } = {}): HTMLElement {
  const painel = document.createElement('div');
  painel.className = 'painel-personagem';
  painel.dataset.classe = classeId;
  if (!opcoes.escolherSkin) {
    painel.append(retratoPersonagem(classeId, personagem), resumoPersonagem(classeId, personagem));
    return painel;
  }
  const coluna = document.createElement('div');
  coluna.className = 'coluna-retrato';
  if (opcoes.atualizarRetratoExterno) painel.classList.add('painel-personagem-sem-retrato');
  const desenhar = () => {
    const seletor = seletorDeSkin(classeId, () => {
      opcoes.atualizarRetratoExterno?.();
      for (const outro of document.querySelectorAll(`.painel-personagem[data-classe="${CSS.escape(classeId)}"]`)) redesenhos.get(outro)?.();
    });
    if (opcoes.atualizarRetratoExterno) coluna.replaceChildren(seletor);
    else coluna.replaceChildren(retratoPersonagem(classeId, personagem), seletor);
  };
  redesenhos.set(painel, desenhar);
  desenhar();
  painel.append(coluna, resumoPersonagem(classeId, personagem));
  return painel;
}
