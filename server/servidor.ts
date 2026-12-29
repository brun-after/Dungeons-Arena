import { aparenciaDe } from '../src/progression/buffs';
import { conferirPersonagem } from '../src/coop/personagem';
// Servidor da arena (§3.1): Node + Colyseus sobre WebSocket. Rotas HTTP próprias:
//   GET /saude          → { ok, versao, regiao, salas, tick } para o Caddy, o deploy, o lobby e a carga
//                         (tick = pior p95/p99 entre as salas, da metadata de cada uma; marco 7B)
//   GET /saude/mundo    → 200 com o Mundo contínuo montado (503 enquanto monta; marco 55, D-208)
//   GET /salas/:codigo  → existe ou não (tipo, fase), com limite de tentativas por origem (§2.13)
//   GET /salas?faixa=X  → marco 17: até 10 salas da arena com vaga naquela faixa de nível
//   POST /relatorios    → relatório anônimo do teste com pessoas (marco 7A, D-044)
//   POST /desempenho    → relatório anônimo de desempenho do `?perf=1` (07/12/2026, D-219)
//   POST /certificar    → marco 17 (D-063): certifica o personagem (corpo `{personagem, anterior}`, texto JSON)
//   POST /mundo/sair    → 23/12/2026 (D-231): a página que fecha avisa que saiu (corpo: a chave de reconexão da sessão)
//   GET /mundo/personagens → marco 29 (D-128): os personagens do Mundo da conta (cabeçalho `Authorization: Bearer`)
//   GET /metricas       → marco 16 (D-062): processo (memória, uptime, atraso do agendador) e cada sala (tick,
//                         jogadores, banda, filas, entidades, rejeições, reconexões); agregado, sem dado pessoal e
//                         sem o código da sala, que é a chave de entrada dos grupos (D-231)
// O matchmaking do Colyseus continua nas rotas padrão (/matchmake/...).

import { MercadoEmMemoria, MercadoSupabase, type LojaDoMercado } from './mercado-mundo';
import http from 'node:http';
import { createEndpoint, createRouter, defineRoom, defineServer, matchMaker } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { MAX_BYTES_MENSAGEM, versaoDoConteudo } from '../src/arena/protocolo';
import { servirLan } from './servicos-lan';
import { lerCorpo } from './corpo';
import { codigoValido, LimiteDeTentativas, normalizarCodigo } from './codigo-sala';
import { monitorarAgendador, registrarLog } from './metricas';
import { SalaColyseusBase } from './salas/sala-base';
import { Certificador } from './certificacao';
import { contextoDaArena } from '../src/arena/contexto-arena';
import { receberDesempenho, receberRelatorio, type PedidoDeRelatorio } from './relatorios';
import { SalaCampanhaColyseus } from './salas/sala-campanha';
import { SalaLivreColyseus } from './salas/sala-livre';
import { CoordenadorDoMundo, reinoDoMundo } from './coordenador-mundo';
import { SalaMundoColyseus } from './salas/sala-mundo';
import { conteudoOficial } from '../src/core/conteudo';
import { resumoDosAcampamentos } from '../src/mundo/resumo-acampamentos';
import { ehObjeto } from '../src/core/validar';
import { limparTexto } from '../src/mundo/chat';
import { MAX_NOME_MUNDO } from '../src/mundo/ficha-mundo';
import { PersistenciaEmMemoria, PersistenciaSupabase, slotPermitido, slotValido, type PersistenciaMundo } from './persistencia-mundo';

export interface OpcoesServidor {
  /** Só o iniciador TPM injeta a persistência dos convidados e limita a porta ao loopback. */
  lan?: PersistenciaMundo;
  porta: number;
  regiao: string;
  /** 09/11/2026 (D-144): montar as regiões do Mundo logo ao subir (o main liga; os testes não). */
  aquecerMundo?: boolean;
  /** Margem sobre o teto de 16 KiB por mensagem (envelope do Colyseus). */
  maxPayload?: number;
  /** Pasta dos relatórios do teste com pessoas (volume `dados` no Docker). */
  dirDados?: string;
  /** Marco 16: salas por processo (padrão 6, a VM de 1 GB) e criações por minuto por origem (padrão 6). */
  maxSalas?: number;
  criacoesPorMinuto?: number;
  /** Marco 17: chave do certificado do personagem (sem ela, uma chave sorteada por processo). */
  chaveCertificado?: string | undefined;
  /** Marco 29 (D-128): o Supabase do Mundo (a chave de serviço é segredo do GitHub). Sem os dois, o Mundo guarda na memória. */
  supabaseUrl?: string | undefined;
  supabaseChaveServico?: string | undefined;
}

/** Teto do corpo do `/certificar` (um personagem com a mochila cheia cabe com folga). */
const MAX_CORPO_CERTIFICADO = 64 * 1024;

/** 23/12/2026 (D-231): o nome digitado na exclusão (24 letras, com folga para os acentos) e a chave de quem sai. */
const MAX_CORPO_CURTO = 256;
/** Quanto o encerramento espera pelas gravações (o Docker dá 30 s antes de matar o processo, docker-compose.yml). */
const PRAZO_GRAVACOES_MS = 15_000;
const REGRAVAR_A_CADA_MS = 10_000;

const MB = 1024 * 1024;
const arredondar = (v: number) => Math.round(v * 10) / 10;

const CABECALHOS_JSON = {
  'content-type': 'application/json',
  'access-control-allow-origin': '*',
  'cache-control': 'no-store',
};

function resposta(status: number, corpo: unknown): Response {
  return new Response(JSON.stringify(corpo), { status, headers: CABECALHOS_JSON });
}

export async function iniciarServidor(o: OpcoesServidor): Promise<{ porta: number; aguardarGravacao: (id: string) => Promise<boolean>; encerrar: () => Promise<void> }> {
  const limite = new LimiteDeTentativas(20, 60_000);
  const limiteRelatorios = new LimiteDeTentativas(10, 60_000);
  const agendador = monitorarAgendador();
  const certificador = new Certificador(o.chaveCertificado);
  if (!Certificador.configurada(o.chaveCertificado)) registrarLog('certificado_chave_temporaria', {});
  const limiteCertificacao = new LimiteDeTentativas(30, 60_000);
  const ctxCertificacao = contextoDaArena();
  SalaColyseusBase.limites = {
    maxSalas: o.maxSalas ?? 6,
    criacao: new LimiteDeTentativas(o.criacoesPorMinuto ?? 6, 60_000),
    // Folga para muita gente atrás do mesmo endereço e para a carga (40 bots de uma máquina só).
    entradasPorOrigem: new LimiteDeTentativas(120, 60_000),
    entradasPorConta: new LimiteDeTentativas(12, 60_000),
    agendador,
    certificador,
  };
  // Marco 29 (D-128): sem a nuvem configurada, o Mundo roda na memória (desenvolvimento e testes; nada persiste).
  const conteudoMundo = conteudoOficial();
  const persistencia: PersistenciaMundo = o.lan ?? (
    o.supabaseUrl && o.supabaseChaveServico ? new PersistenciaSupabase(o.supabaseUrl, o.supabaseChaveServico, reinoDoMundo(conteudoMundo)) : new PersistenciaEmMemoria());
  if (!o.lan && !(o.supabaseUrl && o.supabaseChaveServico)) registrarLog('mundo_sem_nuvem', {});
  // Marco 30 (D-129): os anúncios do mercado ficam no mesmo Supabase (ou na memória).
  const mercado: LojaDoMercado = o.supabaseUrl && o.supabaseChaveServico ? new MercadoSupabase(o.supabaseUrl, o.supabaseChaveServico) : new MercadoEmMemoria();
  const coordenador = new CoordenadorDoMundo(persistencia, conteudoMundo, mercado, o.dirDados);
  await coordenador.comercio.carregar();
  SalaMundoColyseus.coordenador = coordenador;
  SalaMundoColyseus.lan = Boolean(o.lan);
  // 09/11/2026 (D-144): as regiões montadas de antemão (a primeira sala de cada uma não trava o servidor).
  if (o.aquecerMundo) coordenador.aquecer();
  const limiteMundo = new LimiteDeTentativas(30, 60_000);
  const limiteLan = new LimiteDeTentativas(300, 60_000);
  const servicosLan=createEndpoint('/mundo/lan',{method:'POST',disableBody:true},async ctx=>{
    const req=ctx.request;
    if (!req || !(persistencia instanceof PersistenciaSupabase)) return resposta(404,{});
    const origem=req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()??'local';
    if (!limiteLan.permitir(origem,Date.now())) return resposta(429,{});
    const body=await lerCorpo(req,6000000);
    if (body===null) return resposta(413,{});
    return servirLan(new Request(req.url,{method:'POST',body}),coordenador,args=>persistencia.rpcLan(args));
  });
  const limiteSaidas = new LimiteDeTentativas(120, 60_000);
  const httpServer = http.createServer();
  const inicio = Date.now();

  const saude = createEndpoint('/saude', { method: 'GET' }, async () => {
    const salas = await matchMaker.query({});
    const metricas = salas.map((s) => (s.metadata ?? {}) as { tickP95Ms?: number; tickP99Ms?: number });
    const pior = (campo: 'tickP95Ms' | 'tickP99Ms') => Math.max(0, ...metricas.map((m) => m[campo] ?? 0));
    const tick = salas.length > 0 ? { p95Ms: pior('tickP95Ms'), p99Ms: pior('tickP99Ms') } : null;
    return resposta(200, { ok: true, versao: versaoDoConteudo(), regiao: o.regiao, salas: salas.length, tick });
  });
  // Marco 55 (26/11/2026, D-208): o Mundo contínuo pronto para entrar (o atlas leva uns 20 s para montar ao subir); os
  // testes e2e esperam por este.
  const saudeMundo = createEndpoint('/saude/mundo', { method: 'GET' }, () => {
    const pronto = !coordenador.continuo || coordenador.mundoMontado !== null;
    return Promise.resolve(resposta(pronto ? 200 : 503, { ok: pronto, continuo: coordenador.continuo }));
  });
  const buscarSala = createEndpoint('/salas/:codigo', { method: 'GET' }, async (ctx) => {
    const origem = ctx.request?.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
    if (!limite.permitir(origem, Date.now())) return resposta(429, { ok: false, motivo: 'muitas_tentativas' });
    const codigo = normalizarCodigo(ctx.params.codigo);
    if (!codigoValido(codigo)) return resposta(400, { ok: false, motivo: 'codigo_invalido' });
    const salas = await matchMaker.query({ roomId: codigo });
    const sala = salas[0];
    if (!sala) return resposta(404, { ok: false, motivo: 'nao_encontrada' });
    const meta = (sala.metadata ?? {}) as { fase?: string; tipo?: string; faseRef?: unknown };
    // Marco 15: o tipo (arena ou campanha) e, na campanha, a referência da fase, para o cliente montar o contexto.
    return resposta(200, {
      ok: true,
      codigo,
      tipo: meta.tipo ?? 'arena',
      fase: meta.fase ?? null,
      ...(meta.faseRef !== undefined && { faseRef: meta.faseRef }),
      jogadores: sala.clients,
      maxJogadores: sala.maxClients,
    });
  });
  // Marco 17: as salas da arena com vaga numa faixa (o lobby sugere as da faixa do personagem).
  const listarSalas = createEndpoint('/salas', { method: 'GET' }, async (ctx) => {
    const origem = ctx.request?.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
    if (!limite.permitir(origem, Date.now())) return resposta(429, { ok: false, motivo: 'muitas_tentativas' });
    const faixa = new URL(ctx.request?.url ?? '/', 'http://local').searchParams.get('faixa') ?? 'aberta';
    const salas = (await matchMaker.query({ name: 'arena' }))
      .filter((s) => ((s.metadata ?? {}) as { faixa?: string }).faixa === faixa && s.clients < s.maxClients && !s.locked)
      .slice(0, 10)
      .map((s) => ({ codigo: s.roomId, fase: ((s.metadata ?? {}) as { fase?: string }).fase ?? null, jogadores: s.clients, maxJogadores: s.maxClients }));
    return resposta(200, { ok: true, faixa, salas });
  });
  // D-219: a pesquisa e o desempenho recebem do mesmo jeito (origem, tamanho, limite por origem), em arquivos à parte.
  const pedidoDe = (req: Request): PedidoDeRelatorio => {
    const tamanho = req.headers.get('content-length');
    return {
      origem: req.headers.get('origin'),
      chaveLimite: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local',
      tamanho: tamanho === null ? null : Number(tamanho),
      texto: (maxBytes) => lerCorpo(req, maxBytes),
    };
  };
  const relatorios = createEndpoint('/relatorios', { method: 'POST', disableBody: true }, async (ctx) => {
    const req = ctx.request;
    if (!req) return resposta(400, { ok: false, motivo: 'sem_corpo' });
    const r = await receberRelatorio({ dir: o.dirDados ?? 'dados', limite: limiteRelatorios }, pedidoDe(req), Date.now());
    if (r.status === 201) registrarLog('relatorio_recebido', {});
    return resposta(r.status, r.status === 201 ? { ok: true } : { ok: false, motivo: r.motivo });
  });
  const desempenho = createEndpoint('/desempenho', { method: 'POST', disableBody: true }, async (ctx) => {
    const req = ctx.request;
    if (!req) return resposta(400, { ok: false, motivo: 'sem_corpo' });
    const r = await receberDesempenho({ dir: o.dirDados ?? 'dados', limite: limiteRelatorios }, pedidoDe(req), Date.now());
    if (r.status === 201) registrarLog('desempenho_recebido', {});
    return resposta(r.status, r.status === 201 ? { ok: true } : { ok: false, motivo: r.motivo });
  });

  const certificar = createEndpoint('/certificar', { method: 'POST', disableBody: true }, async (ctx) => {
    const req = ctx.request;
    if (!req) return resposta(400, { ok: false, motivo: 'sem_corpo' });
    const origem = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
    if (!limiteCertificacao.permitir(origem, Date.now())) return resposta(429, { ok: false, motivo: 'muitas_tentativas' });
    const texto = await lerCorpo(req, MAX_CORPO_CERTIFICADO);
    if (texto === null) return resposta(413, { ok: false, motivo: 'grande_demais' });
    let corpo: unknown;
    try {
      corpo = JSON.parse(texto);
    } catch {
      return resposta(400, { ok: false, motivo: 'json_invalido' });
    }
    const c = (corpo ?? {}) as { personagem?: unknown; anterior?: unknown };
    const r = certificador.certificar(c.personagem, c.anterior, ctxCertificacao, Date.now());
    registrarLog('certificacao', { ok: r.ok, ...(!r.ok && { motivo: r.motivo }) });
    return resposta(r.ok ? 200 : 422, r);
  });

  const personagensMundo = createEndpoint('/mundo/personagens', { method: 'GET' }, async (ctx) => {
    const req = ctx.request;
    const origem = req?.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
    if (o.lan) return resposta(403, { ok: false });
    if (!limiteMundo.permitir(origem, Date.now())) return resposta(429, { ok: false, motivo: 'muitas_tentativas' });
    const token = req?.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
    const conta = token ? await persistencia.autenticar(token) : null;
    if (!conta) return resposta(401, { ok: false, motivo: 'sem_conta' });
    const [limiteSlots, resumos] = await Promise.all([persistencia.limiteDeSlots(conta), persistencia.listar(conta)]);
    await coordenador.prepararAcampamentos();
    const personagens = await Promise.all(resumos.filter(r => r.slot <= limiteSlots).map(async resumo => {
      const ficha = await coordenador.carregar(conta, resumo.slot);
      if (ficha) coordenador.sincronizarAcampamentos(ficha, conta, resumo.slot, false);
      const e = ficha ? conferirPersonagem(ficha.personagem, ctxCertificacao, 'previa', 'previa')?.entidade : null;
      // 14/12/2026: os acampamentos e o estado de cada um, para a tela de escolha.
      const acampamentos = ficha ? resumoDosAcampamentos(ficha, coordenador.horaDoMundo(), ctxCertificacao.balance, coordenador.hostDaBarraca(ficha, conta, resumo.slot)) : [];
      return { ...resumo, personagemId: ficha?.personagem.bolsa.personagemId, jogadoEm: ficha?.jogadoEm,
        nome: ficha?.personagem.nome ?? resumo.nome, acampamentos, previa: e ? { aparencia: aparenciaDe(ctxCertificacao, e), nivel: e.nivel, hpMax: e.hpMax, defesa: e.defesa, atributos: e.atributos, manaMax: e.manaMax, xp: e.xp, habilidades: e.habilidades } : undefined };
    }));
    return resposta(200, { ok: true, personagens, limiteSlots, agora: coordenador.horaDoMundo() });
  });

  async function editarPersonagem(req: Request | undefined, slot: number, acao: 'renomear' | 'excluir') {
    const origem = req?.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
    if (!limiteMundo.permitir(origem, Date.now())) return resposta(429, { ok: false, motivo: 'muitas_tentativas' });
    if (o.lan) return resposta(403, { ok:false });
    const token = req?.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
    const conta = token ? await persistencia.autenticar(token) : null;
    if (!conta) return resposta(401, { ok: false, motivo: 'sem_conta' });
    if (!slotValido(slot) || !await slotPermitido(persistencia, conta, slot)) return resposta(400, { ok: false, motivo: 'slot_invalido' });
    const texto = (req && await lerCorpo(req, MAX_CORPO_CURTO)) ?? '';
    try {
      let motivo;
      if (acao === 'renomear') {
        let corpo: unknown;
        try { corpo = JSON.parse(texto); } catch { corpo = null; }
        if (!ehObjeto(corpo) || typeof corpo.personagemId !== 'string' || typeof corpo.nome !== 'string'
          || !corpo.nome || corpo.nome.length > MAX_NOME_MUNDO || limparTexto(corpo.nome, MAX_NOME_MUNDO) !== corpo.nome) {
          return resposta(400, { ok: false, motivo: 'nome_invalido' });
        }
        motivo = await coordenador.renomear(conta, slot, corpo.personagemId, corpo.nome);
      } else {
        // A exclusão exige o nome exato digitado na confirmação.
        if (!texto || texto.length > MAX_NOME_MUNDO) return resposta(400, { ok: false, motivo: 'nome_diferente' });
        motivo = await coordenador.excluir(conta, slot, texto);
      }
      return resposta(motivo ? (motivo === 'sem_personagem' ? 404 : 409) : 200, motivo ? { ok: false, motivo } : { ok: true });
    } catch {
      return resposta(503, { ok: false, motivo: 'indisponivel' });
    }
  }
  const renomearPersonagemMundo = createEndpoint('/mundo/personagens/:slot/renomear', { method: 'POST', disableBody: true },
    ctx => editarPersonagem(ctx.request, Number(ctx.params.slot), 'renomear'));
  const excluirPersonagemMundo = createEndpoint('/mundo/personagens/:slot/excluir', { method: 'POST', disableBody: true },
    ctx => editarPersonagem(ctx.request, Number(ctx.params.slot), 'excluir'));

  // 23/12/2026 (D-231): a reserva da saída, para quando o WebSocket não leva o aviso (a página fechando, a rede
  // travada). Sem conta nem token: a chave é a de reconexão, de uma sessão só. A resposta não diz se ela existia.
  const sairDoMundo = createEndpoint('/mundo/sair', { method: 'POST', disableBody: true }, async (ctx) => {
    const req = ctx.request;
    const origem = req?.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
    if (!limiteSaidas.permitir(origem, Date.now())) return resposta(429, { ok: false, motivo: 'muitas_tentativas' });
    const [sala, chave] = ((req && await lerCorpo(req, MAX_CORPO_CURTO)) ?? '').split(':');
    if (sala && chave && coordenador.sairPelaChave(sala, chave)) registrarLog('mundo_saida_por_fora', {});
    return resposta(200, { ok: true });
  });

  const metricas = createEndpoint('/metricas', { method: 'GET' }, async () => {
    const salas = await matchMaker.query({});
    const mem = process.memoryUsage();
    return resposta(200, {
      ok: true,
      versao: versaoDoConteudo(),
      processo: {
        rssMb: arredondar(mem.rss / MB),
        heapMb: arredondar(mem.heapUsed / MB),
        uptimeS: Math.round((Date.now() - inicio) / 1000),
        atrasoAgendadorP95Ms: agendador.p95Ms(),
        atrasoAgendadorP99Ms: agendador.p99Ms(),
        atrasoAgendadorMaxMs: agendador.maxMs(),
      },
      limites: { maxSalas: SalaColyseusBase.limites?.maxSalas ?? null },
      salas: salas.length,
      clientes: salas.reduce((s, x) => s + x.clients, 0),
      porSala: salas.map((s) => ({ nome: s.name, clientes: s.clients, ...((s.metadata ?? {}) as Record<string, unknown>) })),
    });
  });

  const servidor = defineServer({
    rooms: {
      arena: defineRoom(SalaLivreColyseus),
      campanha: defineRoom(SalaCampanhaColyseus),
      mundo: defineRoom(SalaMundoColyseus).filterBy(['lugar', 'instancia']),
    },
    routes: createRouter({ servicosLan, saude, saudeMundo, buscarSala, listarSalas, relatorios, desempenho, metricas, certificar, personagensMundo, renomearPersonagemMundo, excluirPersonagemMundo, sairDoMundo }),
    transport: new WebSocketTransport({
      server: httpServer,
      maxPayload: o.maxPayload ?? MAX_BYTES_MENSAGEM + 4096,
      // Os patches a 20 Hz disputam o mesmo TCP com os pongs. Comprime só mensagens grandes
      // na saída, sem reutilizar o dicionário entre mensagens ou exigir suporte do cliente.
      perMessageDeflate: {
        serverNoContextTakeover: true,
        clientNoContextTakeover: true,
        threshold: 512,
        zlibDeflateOptions: { level: 1, memLevel: 7 },
        concurrencyLimit: 2,
      },
    }),
    greet: false,
    gracefullyShutdown: false,
  });
  await servidor.listen(o.porta, o.lan ? '127.0.0.1' : undefined);
  const renovar = setInterval(() => {
    void persistencia.renovar?.().catch(() => { registrarLog('mundo_falha_reserva', {}); });
  }, 25000);
  renovar.unref();
  const relogioComercio = setInterval(() => {
    void coordenador.comercio.salvar().catch(() => { registrarLog('mundo_gravacao_falhou',{motivo:'comercio'}); });
  },5000);
  relogioComercio.unref();
  const relogioDasFalhas = setInterval(() => { coordenador.regravarFalhas(); }, REGRAVAR_A_CADA_MS);
  relogioDasFalhas.unref();
  let emAndamento: Promise<void> | undefined;
  const relogioDosAcampamentos = setInterval(() => {
    emAndamento ??= coordenador.atualizarAcampamentosAusentes()
      .catch(() => { registrarLog('mundo_gravacao_falhou', { motivo: 'acampamento' }); })
      .finally(() => { emAndamento = undefined; });
  }, 60_000);
  relogioDosAcampamentos.unref();
  const endereco = httpServer.address();
  const porta = typeof endereco === 'object' && endereco ? endereco.port : o.porta;
  registrarLog('servidor_iniciado', { porta, regiao: o.regiao, versao: versaoDoConteudo() });
  return {
    porta,
    aguardarGravacao: async id => coordenador.aguardarGravacao(id),
    encerrar: async () => {
      clearInterval(renovar);
      clearInterval(relogioDosAcampamentos);
      await emAndamento;
      clearInterval(relogioComercio);
      clearInterval(relogioDasFalhas);
      // 23/12/2026 (D-231): as fichas de agora entram na fila antes de as salas fecharem, e o processo espera por elas.
      coordenador.guardarTodos();
      await servidor.gracefullyShutdown(false);
      const restaram = await coordenador.esvaziarGravacoes(PRAZO_GRAVACOES_MS);
      if (restaram) registrarLog('mundo_gravacoes_perdidas', { quantas: restaram });
      await coordenador.comercio.salvar();
    },
  };
}
