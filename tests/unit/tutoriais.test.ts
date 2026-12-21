import { afterEach, describe, expect, it, vi } from 'vitest';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';
import { criarJogador } from '../../src/entities/fabrica';
import { t, type ChaveTexto } from '../../src/i18n';
import { contextoTreino, prepararGolpe } from '../../src/ui/treino/simulacao';
import { cursos, ehClasse, licoes, type Tema } from '../../src/ui/tutoriais/licoes';
import { concluir, notas, oferecer, ocultar, pendentes, registrar, type Nota } from '../../src/ui/tutoriais/novidades';

const sala = contextoTreino(contexto(faseDeTexto(SALA_ABERTA)));
const temas: Tema[] = ['jogo', ...Object.keys(cursos).filter(ehClasse)];

describe('Cobertura dos tutoriais e dos updates públicos', () => {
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
      const iniciais = CONTEUDO.classes.get(tema)?.iniciais ?? [];
      for (const id of iniciais) expect(aulas.some(a => a.treino?.includes(id)),id).toBe(true);
      const principal = CONTEUDO.movimentos.get(tema)?.find(m => m.principal);
      if (!principal) throw new Error('Revise o movimento principal de ' + tema);
      const movimento = t(('movimento.' + principal.id) as ChaveTexto);
      expect(aulas.some(a => a.texto.includes(movimento)),movimento).toBe(true);
    }
    for (const aula of aulas) {
      if (!aula.treino) continue;
      const modelo = CONTEUDO.classes.get(tema === 'jogo' ? 'mago' : tema);
      if (!modelo) throw new Error(tema);
      const jogador = criarJogador(modelo,'eu',3,6,sala.balance);
      const original = structuredClone(jogador);
      const [id,...sequencia] = aula.treino;
      const g = prepararGolpe(sala,{ jogador,id,...(sequencia.length && { sequencia }) });
      const efeitos = new Set<string>();
      for (let ms = 0; ms <= 20100; ms += 100) {
        const info = g.avancar(ms, e => {
          if (e.t === 'acaoRecusada' && e.atorId === g.autor.id) throw new Error(aula.id + ' · ' + e.motivo);
        });
        expect(info.recusada,aula.id).toBe(false);
        for (const e of g.estado.encantos ?? []) efeitos.add(e.tipo + '-' + e.elemento);
        if (g.autor.formaDoador === 'urso') efeitos.add('quimera');
        if (g.autor.retorta?.curas?.length) efeitos.add('dose');
        for (const b of g.estado.bombas ?? []) {
          if (b.a === 'resina' && b.b === 'eter') efeitos.add('mistura');
          if (b.presa === 'aliado') efeitos.add('apoio');
        }
        if (info.acabou) break;
      }
      const esperado: Record<string,string> = { forja:'golem-fogo', lanca:'lanca-fogo', quimera:'quimera', dose:'dose', mistura:'mistura', apoio:'apoio' };
      if (esperado[aula.id]) expect(efeitos).toContain(esperado[aula.id]);
      else expect(g.alvo.hp,aula.id).toBeLessThan(g.alvo.hpMax);
      expect(jogador).toEqual(original);
    }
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
