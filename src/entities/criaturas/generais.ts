import type { PresetInimigo } from '../presets';

// Uma forma por espécie, sem registrar um segundo monstro na fauna ou nas tabelas de saque.
const formas = new WeakMap<PresetInimigo, PresetInimigo>();

export function formaDeChefe(base: PresetInimigo): PresetInimigo {
  if (base.arquetipo === 'boss' || !base.general) return base;
  const pronta = formas.get(base);
  if (pronta) return pronta;
  const forma: PresetInimigo = {
    ...base,
    nome: base.general.nome,
    arquetipo: 'boss',
    hpBase: Math.max(350, base.hpBase * 8),
    defesa: base.defesa + 3,
    xp: Math.max(80, base.xp * 5),
    deteccao: Math.max(9, base.deteccao),
    hesitacaoS: 0.8,
    intervaloAtaqueMs: Math.min(2200, base.intervaloAtaqueMs),
    // A rotina de fuga ou de emboscada da forma menor não substitui o rodízio do general.
    comportamento: null,
    habilidades: [base.general.habilidade, ...base.habilidades],
    habilidadesPorNivel: [{ aPartirDoNivel: 10, id: base.general.comum }, ...base.habilidadesPorNivel],
    // A Gosma Colossal produz crias pela ninhada e mantém o próprio corpo.
    tracos: base.tracos.filter(t => t.tipo !== 'dividir'),
  };
  formas.set(base, forma);
  return forma;
}
