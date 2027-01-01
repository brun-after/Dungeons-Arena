import { afterEach, describe, expect, it, vi } from 'vitest';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';
import { criarJogador } from '../../src/entities/fabrica';
import { movimentosDosBotoes } from '../../src/combat/movimento-classe';
import { montarFusao } from '../../src/progression/alquimia';
import { idDaFusao } from '../../src/combat/fusao/receita';
import { t, type ChaveTexto } from '../../src/i18n';
import { contextoTreino, prepararGolpe } from '../../src/ui/treino/simulacao';
import { cursos, ehClasse, licoes, type Tema } from '../../src/ui/tutoriais/licoes';
import { iniciais, praticaDe } from '../../src/ui/tutoriais/iniciais';
import { criarPratica } from '../../src/ui/tutoriais/pratica';
import { concluir, notas, oferecer, ocultar, pendentes, registrar, type Nota } from '../../src/ui/tutoriais/novidades';

const sala = contextoTreino(contexto(faseDeTexto(SALA_ABERTA)));
const temas: Tema[] = ['jogo', ...Object.keys(cursos).filter(ehClasse)];

describe('Cobertura dos tutoriais e dos updates públicos', () => {
  it('valida as receitas de treino na bancada e leva a nota de recuperação até a explicação do risco', () => {
    const curso = licoes(CONTEUDO,'jogo');
    const modelo = CONTEUDO.classes.get('mago');
    if (!modelo) throw new Error('Modelo ausente');
    const ficha = criarJogador(modelo,'exemplo',3,6,sala.balance).bolsa;
    if (!ficha) throw new Error('Ficha ausente');
    const exemplos = curso.filter(a => a.exemplo);
    expect(exemplos.map(a => a.id)).toEqual(['material','par','eco','runas','feridas']);
    for (const aula of exemplos) {
      const receita = aula.exemplo;
      if (!receita) throw new Error('Receita ausente');
      const { partes,material } = receita;
      const runas = receita.runas.map(r => 'runa_' + r);
      ficha.conhecidas = partes.map(id => ({ id, rank:1, caminhos:[] }));
      ficha.mochila = [...runas,...(material ? [material] : [])].map(itemId => ({ invId:itemId, itemId, ref:null, qtd:1 }));
      const tentativa = montarFusao(sala,ficha,{ partes,material,runas });
      expect(tentativa,aula.id).toMatchObject({ receita });
      if (aula.id !== 'feridas') expect(aula.treino).toEqual([idDaFusao(receita)]);
    }
    expect(notas.find(n => n.id === 'feridas-ciclos')?.licao).toBe('feridas');
    expect(curso.find(a => a.id === 'portais')?.somenteMundo).toBe(true);
  });

  it('mantém as novidades em ordem decrescente e explica a perfuração para cada classe', () => {
    const datas = notas.map(n => n.data.split('/').reverse().join('-'));
    expect(datas).toEqual([...datas].sort().reverse());
    for (const tema of CONTEUDO.classes.keys()) {
      expect(notas.some(n => n.tema === tema && n.licao === 'placas'),tema).toBe(true);
    }
  });

  it('exige um curso para cada classe jogável e destino válido para cada nota', () => {
    expect(Object.keys(cursos).sort()).toEqual([...CONTEUDO.classes.keys()].sort());
    expect(new Set(notas.map(n => n.id)).size).toBe(notas.length);
    for (const n of notas) {
      expect(licoes(CONTEUDO,n.tema).filter(l => l.id === n.licao), n.id).toHaveLength(1);
      expect(n.texto.trim()).not.toBe('');
    }
  });

  it.each(temas)('valida as aulas, os estilos e os golpes ensinados em %s', tema => {
    const aulas = licoes(CONTEUDO,tema);
    expect(new Set(aulas.map(l => l.id)).size).toBe(aulas.length);
    if (tema !== 'jogo') {
      const curso = cursos[tema];
      expect(curso.planos).toHaveLength(3);
      expect(new Set(curso.estilos).size).toBe(2);
      for (const e of curso.estilos) expect(CONTEUDO.estilos.get(tema)?.find(s => s.id === e)?.texto).toBeTruthy();
      const kit = CONTEUDO.classes.get(tema)?.iniciais;
      expect(kit).toHaveLength(2);
      expect(aulas.slice(0,2).map(praticaDe)).toEqual(kit);
      const principal = CONTEUDO.movimentos.get(tema)?.find(m => m.principal);
      if (!principal) throw new Error('Revise o movimento principal de ' + tema);
      const movimento = t(('movimento.' + principal.id) as ChaveTexto);
      expect(aulas.some(a => a.texto.includes(movimento)),movimento).toBe(true);
      const modelo = CONTEUDO.classes.get(tema);
      if (!modelo) throw new Error(tema);
      const jogador = criarJogador(modelo,'eu',3,6,sala.balance);
      const botoes = movimentosDosBotoes(sala,jogador).map(m => m.id);
      for (const aula of aulas) {
        if (aula.movimento) expect(botoes,aula.id).toContain(aula.movimento);
      }
    }
    for (const aula of aulas) {
      if (!aula.treino) continue;
      const modelo = CONTEUDO.classes.get(tema === 'jogo' ? 'mago' : tema);
      if (!modelo) throw new Error(tema);
      const jogador = criarJogador(modelo,'eu',3,6,sala.balance);
      const original = structuredClone(jogador);
      const [id,...sequencia] = aula.treino;
      const g = prepararGolpe(sala,{ jogador,id,...(sequencia.length && { sequencia }) });
      const inicial = praticaDe(aula);
      const pratica = inicial && criarPratica(inicial,g.autor.id);
      const etapas = new Set<number>();
      if (pratica) {
        expect(pratica.aula.passos.length).toBeGreaterThanOrEqual(3);
        expect(pratica.orientar(g.estado,g.autor)).toMatchObject({ indice:0, controle:id, concluida:false });
        g.autor.alvoSelecionado = g.alvo.id;
      }
      const efeitos = new Set<string>();
      for (let ms = 0; ms <= 20100; ms += 100) {
        const info = g.avancar(ms, e => {
          pratica?.observar(e);
          if (e.t === 'efeitoAplicado' && e.origemId === g.autor.id) efeitos.add(e.tipo);
          if (e.t === 'deslocado' && e.causa === 'puxao' && e.origemId === g.autor.id && aula.id === 'emboscada') {
            expect(efeitos.has('definhando')).toBe(true);
          }
          if (e.t === 'acaoRecusada' && e.atorId === g.autor.id) throw new Error(aula.id + ' · ' + e.motivo);
        });
        expect(info.recusada,aula.id).toBe(false);
        if (pratica) etapas.add(pratica.orientar(g.estado,g.autor).indice);
        for (const e of g.estado.encantos ?? []) efeitos.add(e.tipo + '-' + e.elemento);
        if (g.autor.formaDoador === 'urso') efeitos.add('quimera');
        if (g.autor.tecno?.pecas?.length === 2) efeitos.add('encaixe');
        if (g.autor.retorta?.curas?.length) efeitos.add('dose');
        for (const b of g.estado.bombas ?? []) {
          if (b.a === 'resina' && b.b === 'eter') efeitos.add('mistura');
          if (b.presa === 'aliado') efeitos.add('apoio');
        }
        if (info.acabou) break;
      }
      if (pratica) {
        expect([...etapas],aula.id).toContain(pratica.aula.passos.length - 1);
        expect(pratica.orientar(g.estado,g.autor),aula.id).toMatchObject({ concluida:true, controle:null });
      }
      const esperado: Record<string,string> = { seta:'definhando', colheita:'puxao', emboscada:'puxao', forja:'golem-fogo', lanca:'lanca-fogo', quimera:'quimera', dose:'dose', mistura:'mistura', apoio:'apoio', encaixe:'encaixe' };
      if (aula.id === 'ciclone') expect(efeitos).toContain('tornado-vento');
      if (esperado[aula.id]) expect(efeitos).toContain(esperado[aula.id]);
      else expect(g.alvo.hp,aula.id).toBeLessThan(g.alvo.hpMax);
      expect(jogador).toEqual(original);
    }
  });
});

describe('Prática das habilidades iniciais', () => {
  it('exige doze aulas próprias e identifica o próximo botão antes, durante e depois da ação', () => {
    const kit = [...CONTEUDO.classes.values()].flatMap(c => c.iniciais);
    expect(Object.keys(iniciais).sort()).toEqual(kit.sort());
    const modelo = CONTEUDO.classes.get('necromante');
    if (!modelo) throw new Error('Necromante ausente');
    const jogador = criarJogador(modelo,'eu',3,6,sala.balance);
    const id = 'ceifa_de_almas';
    const g = prepararGolpe(sala,{ jogador,id });
    const pratica = criarPratica(id,g.autor.id);
    const passo = () => pratica.orientar(g.estado,g.autor);
    expect(passo().indice).toBe(0);
    g.autor.alvoSelecionado = g.alvo.id;
    g.autor.x = 1;
    expect(passo().indice).toBe(1);
    g.autor.x = 3;
    expect(passo()).toMatchObject({ indice:2, controle:id });
    pratica.observar({ t:'acaoRecusada', atorId:g.autor.id, habilidadeId:id, tick:0, motivo:'recurso' });
    expect(passo().aviso).toContain('mana');
    g.avancar(1500,e => {
      if (e.t === 'impacto') {
        pratica.observar({ ...e, fonteId:'outro' });
        pratica.observar({ ...e, falha:true });
        expect(passo().concluida).toBe(false);
      }
      pratica.observar(e);
    });
    expect(passo().concluida).toBe(true);
    expect(criarPratica(id,g.autor.id).orientar(g.estado,g.autor).concluida).toBe(false);
  });
});

describe('Leitura por perfil', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  it('mantém a leitura nesta sessão se o aparelho bloquear o armazenamento', () => {
    vi.stubGlobal('localStorage',undefined);
    const nota: Nota = { id:'offline', tema:'arqueiro', licao:'chuva', data:'01/01/2027', texto:'Mudança' };
    expect(pendentes('arqueiro',[nota])).toEqual([nota]);
    registrar(nota);
    expect(pendentes('arqueiro',[nota])).toEqual([]);
  });
  it('separa classe, destaque, leitura, conclusão e preferência, inclusive após uma nova publicação', () => {
    const dados = new Map<string,string>();
    vi.stubGlobal('localStorage',{ getItem:(k: string) => dados.get(k) ?? null, setItem:(k: string,v: string) => dados.set(k,v) });
    const inicio = pendentes('mago');
    expect(inicio.some(n => n.tema === 'jogo')).toBe(true);
    expect(inicio.every(n => n.tema === 'mago' || n.tema === 'jogo' && n.destaque)).toBe(true);
    inicio.forEach(registrar);
    expect(pendentes('mago')).toEqual([]);
    expect(pendentes('arqueiro')).toEqual(notas.filter(n => n.tema === 'arqueiro'));
    concluir('jogo');
    expect(oferecer('jogo')).toBe(false);
    expect(oferecer('arqueiro')).toBe(true);
    ocultar(true);
    expect(oferecer('arqueiro')).toBe(false);
    const nova: Nota = { id:'nova', tema:'jogo', destaque:true, data:'01/01/2027', licao:'mana', texto:'Novidade' };
    expect(pendentes('mago',[...notas,nova])).toEqual([nova]);
    ocultar(false);
    expect(oferecer('arqueiro')).toBe(true);
  });
});
