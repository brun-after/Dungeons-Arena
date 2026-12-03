# Captura da auditoria de habilidades

Na raiz do jogo, rode `node tools/relatorios/auditoria-integral/capturar.mjs --refazer` com as dependências do projeto e Chrome instalados. O resultado fica em [docs/imagens/auditoria-integral](../../../docs/imagens/auditoria-integral/README.md). A opção `--grupo=etapas,legadas` limita os grupos. `--ids=postura_fogo,postura_terra` seleciona habilidades. `--trabalhadores=4` permite quatro instâncias do cliente e `--prioridade=postura_fogo` adianta uma ficha sem retirar as demais. Sem `--refazer`, o processo continua a partir das fichas ausentes.

`node tools/relatorios/auditoria-integral/verificar.mjs` confere o catálogo, os pares de arquivos, seus hashes, a correspondência entre ticks e fotografias e os corpos carregados. O hash do cliente combina JavaScript compilado e CSS. O hash da imagem é calculado sobre o WebP publicado. Capturas dirigidas após uma mudança podem ter um hash de cliente diferente das demais.

Para fechar o lote integral, use `node tools/relatorios/auditoria-integral/verificar.mjs --cliente-unico`. A verificação exige que todas as fichas tenham saído da mesma compilação e imprime o SHA-256 correspondente. Compare esse valor com o obtido de `node tools/relatorios/auditoria-integral/capturar.mjs --hash-cliente`, que compila o cliente de auditoria a partir do código atual.

## O que a prova registra

O primeiro combate determinístico encontra as fases em eventos do motor. Um segundo combate repete a mesma ordem, semente e configuração, entregando seus eventos ao barramento de `montarCena`. A entrada usa as funções de combate, os botões de movimento, a ultimate de um par de papéis ou o agendador de etapas. Os presets mantêm controlador e traços da IA. O ensaio dirige a primeira ação e suprime a escolha autônoma dos participantes iniciais. Reforços conservam suas decisões de combate.

As texturas, modelos, shaders, composição do piso, partículas e personagens são os do cliente. A página segura o mesmo tick enquanto carrega a arte e compara os pixels do palco com o corpo visível ou temporariamente oculto. O corpo volta ao palco antes da fotografia. A imagem de cada ID mostra os quadros por ordem temporal. Os JSON registram vida, estados, posição e identidade dos corpos, além de eventos distintos da habilidade. Ticks de uma mesma ação podem compartilhar efeitos repetidos, então a lista de eventos resume cada tipo, alvo e ação. Os prazos de expiração usam o maior prazo declarado e o desfecho inclui o que persistiu no palco.

As sete etapas temporizadas de ultimate partem da ultimate que as agenda. O míssil do orbe parte do combo entre o Orbe e o Raio em cadeia. A invocação na ponta do traço parte da Execução da presa. As demais etapas podem ser agendadas isoladamente, conforme a rota registrada na ficha. Entre as 21 ultimates, 14 usam um par de habilidades disponível em jogo. As sete reservas usam um par de ensaio identificado no JSON.

As habilidades migradas ou removidas são equipadas explicitamente para observar a definição antiga. As passivas são ligadas fora de combate e a ficha registra a tentativa de conjuração. As 30 sementes procedurais cobrem os cinco elementos em cada uma das seis formas no grau 4. A auditoria usa a qualidade alta e o modo normal de movimento. A velocidade do dispositivo e escolhas de alvo de uma partida podem alterar a aparência e as sobreposições.
