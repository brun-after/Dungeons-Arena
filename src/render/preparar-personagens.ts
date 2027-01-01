import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import { equipamento3d } from './adornos';
import { prepararAlmas } from './movimento/almas-do-vazio';
import { VAZIO } from './skin-vazio';
import { existeArma3d, existeAtlas, type AtlasDePersonagens } from './personagens-3d';
import { modeloDaForma } from './vivos/druida/modelo-da-forma';
import { chaveDaSkin, chaveDoChefe } from './vivos/palco-vivo';

/** A mesma escolha para a preparação e o desenho evita baixar a folha 2D do ator 3D. */
export function modeloVivoDe(e: Entidade, modelo: string, tick: number): string {
  if (e.invocacao?.cargueiro) return 'cargueiro';
  if (e.bonecoAte) return modelo;
  const inv = e.invocacao;
  const chefe = inv?.generalOriginal && inv.presetOriginal ? chaveDoChefe(inv.presetOriginal)
    : e.arquetipo === 'boss' || inv?.necromancia === 'servo' || inv?.presetOriginal === 'servo_ossuario' ? chaveDoChefe(e.preset) : null;
  return chefe ?? modeloDaForma(e, tick) ?? chaveDaSkin(e.aparencia?.skin, modelo) ?? modelo;
}

/** Só criaturas que dependem de placas precisam do atlas na entrada. */
export function prepararPersonagens(
  personagens: AtlasDePersonagens, inicial: EstadoJogo, ctx: ContextoSimulacao, idLocal: string,
  vivos?: Pick<import('./cena3d/vivos3d').Vivos3d, 'suporta' | 'preparar'>,
): Promise<void> {
  const modelos: string[] = [], armas: string[] = [];
  for (const e of inicial.entidades) {
    if (e.arvore) continue;
    const modelo = e.invocacao?.modeloOriginal ?? ctx.conteudo.classes.get(e.classeId ?? e.bolsa?.classeId ?? '')?.modelo ?? ctx.conteudo.presets.get(e.preset)?.modelo;
    if (!modelo) continue;
    const vivo = modeloVivoDe(e, modelo, inicial.tick);
    if (vivo === 'skin:' + VAZIO) prepararAlmas();
    if (vivos?.suporta(vivo)) {
      if (e.id === idLocal) vivos.preparar(vivo, e.bolsa?.classeId ?? e.classeId);
      continue;
    }
    if (vivo === 'skin:' + VAZIO) { modelos.push(VAZIO); continue; }
    modelos.push(modelo);
    const eq = equipamento3d(modelo, e.aparencia, existeArma3d, existeAtlas);
    modelos.push(...(eq?.camadas.map(c => c.nome) ?? []));
    if (eq?.arma) armas.push(eq.arma.modelo);
    if (eq?.secundaria) armas.push(eq.secundaria.modelo);
  }
  return personagens.preparar(modelos, armas);
}
