import * as THREE from 'three';
import type { ContextoSimulacao } from '../../core/contexto';
import type { Entidade } from '../../entities/entidade';
import { equipamento3d } from '../adornos';
import { golpeDaAcao } from '../golpe-visual';
import { existeArma3d, existeAtlas } from '../personagens-3d';
import { estadoDoPersonagem, type EstadoPersonagem } from '../quadros-personagem';
import { KINGMACHINA } from '../vivos/kingmachina';
import { modeloVivoDe } from '../sprites';
import type { Repertorio } from '../vfx/preparo-jogador';
import type { Retorta3d } from '../vfx/ultimates/retorta3d';
import type { PedidoVivo } from '../vivos/classes-vivas';
import { pedidoVivo } from '../vivos/pedido-vivo';
import type { Encantos3d } from './encantos3d';
import type { Materia3d } from './materia3d';
import type { Palco3d } from './palco3d';
import { modelosDe } from './artifice/tecnomagia3d';
import { ultimateDe } from '../../combat/carga-ultimate';
import { esperarGpu } from './programas3d';
import type { Vivos3d } from './vivos3d';

function posesDoJogador(ctx: ContextoSimulacao, e: Entidade, modelo: string, vivo: string, r: Repertorio): PedidoVivo[] {
  const equipamento = equipamento3d(modelo, e.aparencia, existeArma3d, existeAtlas);
  const base = pedidoVivo(e.id, vivo, e.aparencia, equipamento, 'parado', 240, 0.5, 0);
  const poses: PedidoVivo[] = [{ ...base, retorta: e.retorta }];
  const estados = new Set<EstadoPersonagem>(['andar', 'andarConjurar', 'andarGolpe']);
  for (const m of r.movimentos) {
    if (m.tipo === 'voo') estados.add('voar');
    if (['marcha', 'avanco', 'prata'].includes(m.tipo)) estados.add('correr');
    if (['tirolesa', 'salto', 'recuo', 'esquiva'].includes(m.tipo)) estados.add('saltar');
  }
  for (const estado of estados) poses.push({ ...base, estado });
  for (const h of r.habilidades) {
    if (h.passiva) continue;
    const golpe = golpeDaAcao(ctx, e, h.chave, modelo);
    const estado = estadoDoPersonagem({ morto: false, golpeando: false, conjurando: true,
      andando: false, fisico: h.tipoAtaque === 'fisico', golpe });
    const gesto = { comPreparo: true, variacao: 0, habilidade: h.id, esquerda: e.armas?.secundario === h.id, conjuraMs: h.conjuracaoMs };
    poses.push({ ...base, estado, golpe: { ...gesto, preparo: 0.6, desdeMs: null } });
    poses.push({ ...base, estado: estadoDoPersonagem({ morto: false, golpeando: true, conjurando: false, andando: false, golpe }),
      golpe: { ...gesto, preparo: null, desdeMs: 16 } });
  }
  return poses;
}

/** Depois da compilação geral e antes de ligar o relógio. O recorte usa a mesma saída
 * de cor, as luzes, os materiais e o esqueleto que estarão ativos na partida. */
export function prepararCombate(palco: Palco3d, vivos: Vivos3d, retorta: Retorta3d, materia: Materia3d, encantos: Encantos3d) {
  return async (ctx: ContextoSimulacao, e: Entidade, tick: number, r: Repertorio) => {
    const classe = e.bolsa?.classeId ?? e.classeId ?? '';
    const modelo = ctx.conteudo.classes.get(classe)?.modelo;
    if (!modelo) return;
    const { renderer, cena, gl } = palco;
    try {
      const vivo = modeloVivoDe(e, modelo, tick);
      vivos.preparar(vivo, classe);
      // Não bloquear a entrada indefinidamente se o pacote da aparência demorar.
      const fim = performance.now() + 1200;
      while ((vivos.carregando(vivo) || vivos.preparando(classe)) && performance.now() < fim && !gl.isContextLost()) {
        await new Promise<void>(resolve => setTimeout(resolve, 16));
      }
      if (gl.isContextLost()) return;
      const camera = new THREE.OrthographicCamera(-2, 2, 2, -2, 0.1, 20);
      camera.position.set(0.5, 2, 5);
      camera.lookAt(0.5, 0.65, 0.5);
      const pecas = r.habilidades.flatMap((h) => ctx.conteudo.artifice.porSkill.get(h.id) ?? []), obras = classe === 'tecnoartifice' ? modelosDe(pecas, ultimateDe(ctx, e)?.id, vivo === 'skin:' + KINGMACHINA) : [];
      const recorte = renderer.getScissor(new THREE.Vector4());
      const ativo = renderer.getScissorTest();
      const tamanho = renderer.getSize(new THREE.Vector2());
      try {
        renderer.setScissorTest(true);
        renderer.setScissor(Math.floor(tamanho.x / 2), Math.floor(tamanho.y / 2), 2, 2);
        const frente = { x: 0, y: 0, t: 0.4, raio: 1, giro: false, muralha: false, tumulo: false, fincado: false };
        materia.quadro([{ ...frente, tinta: 'gelo' }, { ...frente, tinta: 'veneno' }], []);
        const desenhar = () => { renderer.render(cena, camera); };
        // Marco 63 (D-239): as peças da barra e a máquina delas já assadas e na placa antes do primeiro quadro.
        if (obras.length) await vivos.artifice.amostrar(obras, desenhar);
        if (classe === 'alquimista') retorta.amostrar(desenhar);
        else if (classe === 'mago') encantos.amostrar(desenhar);
        else desenhar();
        if (vivos.suporta(vivo)) vivos.amostrar(posesDoJogador(ctx, e, modelo, vivo, r), classe, camera);
      } finally {
        renderer.setScissor(recorte);
        renderer.setScissorTest(ativo);
        materia.quadro([], []);
      }
      if ('fenceSync' in gl) await esperarGpu(gl);
    } catch (erro) {
      console.warn('O combate 3D terminará de carregar no primeiro uso.', erro);
    }
  };
}
