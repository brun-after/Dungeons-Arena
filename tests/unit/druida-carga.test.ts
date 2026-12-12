import { describe, expect, it } from 'vitest';
import { conteudoOficial } from '../../src/core/conteudo';
describe('carga', () => { it('sem erros', () => { expect(conteudoOficial().druida.animais.size).toBe(7); }); });
