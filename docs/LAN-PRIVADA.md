# Mundo privado no Windows

O link normal abre o jogo público. O cliente ignora o servidor antigo salvo no aparelho em builds com nuvem. O iniciador gera um convite diferente em cada execução, no formato `?jogo=mundo&lan=<UUID>`. Não existe senha, chave ou endereço do PC no link. Só compartilhe com seus convidados.

## Configuração administrativa única

1. Execute `npm ci`, `npx playwright install chromium --only-shell` e, no Windows com PowerShell 7 e TPM 2.0, `npm run lan:preparar`. O script cria ou reabre uma chave de assinatura no Microsoft Platform Crypto Provider. O iniciador não usa chave de serviço. Grave apenas a URL pública do projeto em `.env.lan`, no formato `SUPABASE_URL=https://<projeto>.supabase.co`.
2. Execute `node tools/lan/cadastro.mjs` e informe a conta Google já utilizada no jogo. O arquivo local `dados/lan/cadastro.sql` contém a chave pública e o hash da conta. Mantenha-o privado. O script se recusa a sobrescrever o arquivo. A chave privada fica no TPM.
3. Aplique primeiro a migração `20261229030000_lan_privada.sql`. O servidor Web atualizado usa a RPC `mundo_web`. Publique também `supabase/functions/mundo-lan` com a configuração de `supabase/config.toml`. A função aceita duas autenticações e verifica cada uma no código. Mantenha a chave de serviço exclusivamente na infraestrutura do Supabase e no backend oficial.
4. Publique o cliente e reinicie o servidor oficial atualizado antes de habilitar o PC. Confira que o login, a entrada, a saída e o salvamento público funcionam. Um servidor antigo desconhece as reservas. Para reverter, desative a LAN, encerre as partidas e confirme os salvamentos antes de voltar ao servidor anterior.
5. Em uma sessão administrativa do Supabase, confira a chave pública diretamente no PC autorizado e execute o cadastro local. Ele localiza o UUID de uma única conta Google confirmada e não substitui um PC existente. Não há API de cadastro. A inscrição é manual, sem atestação remota do fabricante.

## Para jogar

No PC cadastrado, sob o mesmo usuário Windows, execute `npm run lan`. Aguarde o atlas ficar pronto. Abra o link que o terminal mostrar, entre na conta e pressione **Autorizar este Mundo privado**. Compartilhe o mesmo link com até nove amigos na rede local. Cada pessoa deve entrar na própria conta Google e selecionar um personagem já criado na Web. Saia pelo botão **Sair do Mundo** antes de trocar de servidor. Use Ctrl+C ao terminar.

O computador e os celulares precisam se comunicar por UDP na rede local IPv4. Uma rede de visitantes com isolamento de dispositivos pode impedir a conexão. O Chromium em segundo plano recebe as conexões WebRTC criptografadas. O Colyseus escuta apenas em loopback. Não há servidor TURN, domínio doméstico, regra de encaminhamento de porta nem conexão de combate com a VM. O Supabase participa do login, da negociação da conexão, das reservas, da renovação de autorização e dos checkpoints. Uma rede roteada ou VPN também pode alcançar endereços privados. O convite dá acesso à sessão, portanto não o publique.

## Serviços compartilhados

O PC simula movimento, combate, monstros e masmorras. A VM recebe a entrada e os lotes de salvamento por HTTPS em `/mundo/lan`. A conexão da partida continua na LAN enquanto a VM responde. A infraestrutura oficial precisa estar disponível para entrar e confirmar progresso. A chave administrativa fica fora do PC. A VM exige assinatura de sessão e a mesma versão do conteúdo. O proxy precisa aceitar os pedidos POST dessa rota, limitados a 6 MB.

- **Mercado**. O quadro é o mesmo na LAN e na Web. A VM recalcula a reserva e as taxas. O banco trava o anúncio e grava a compra com o débito e a entrega. Em jogo, o item vai à mochila se couber. Até o próximo salvamento, o banco do personagem contém a entrega de recuperação. A próxima ficha substitui esse estado integralmente. Se o jogo fechar no meio, confira o banco antes de comprar de novo.
- **Trocas**. Os dois participantes precisam estar próximos na mesma sala. A VM confere a troca da LAN nas duas mochilas e o jogo confirma o resultado após gravar as duas fichas. Não há troca direta a distância entre os dois mundos.
- **Acampamentos**. O acampamento acompanha a ficha. Para movimentar o baú de outro personagem no servidor oficial ou na LAN, o dono precisa estar conectado à mesma simulação. As permissões existentes continuam valendo. A VM descarta o registro em memória ao reservar a ficha para a LAN.
- **Sino**. O combate e os objetivos rodam no PC. O grupo precisa jogar a mesma expedição em um servidor de cada vez. A VM valida o livro e o banco verifica a versão anterior, salva o livro junto das fichas e impede que a marca de prêmio recebido seja desfeita na LAN.

As gravações de personagens conectados usam a RPC `mundo_lote` também na Web. Cada lote é uma transação. A perda de uma resposta leva ao reenvio do mesmo lote com nova assinatura. O banco devolve o recibo se o conteúdo for idêntico e rejeita a reutilização do identificador com dados diferentes. O coordenador aguarda a confirmação antes de liberar os personagens. Uma falha pode atrasar os próximos salvamentos do grupo. Se o aviso persistir, mantenha o servidor ligado e verifique a conexão, a versão da VM e o log `mundo_gravacao_falhou`. Não restaure uma ficha isoladamente.

## Limites e recuperação

- O servidor processa todos os jogadores pelo mesmo canal, incluindo o anfitrião. A margem por sentido é `max(0, 12 ms − mediana do RTT / 2)`. O alvo de 24 ms é uma escolha inicial. Jitter, filas da máquina e atrasos maiores não podem ser anulados. O servidor agenda comandos de combate pela sua própria simulação e alterna a ordem de desempate. As ações fora da simulação não têm desempate por tick.
- A LAN usa personagens existentes. Criação, renomeação e exclusão permanecem na Web. A party é temporária. O PC recebe a ficha reservada e não recebe a sessão Google do jogador. A nuvem valida identidade, revisão, estrutura e limites cumulativos de progressão. A VM confere os dados enviados pelo PC sem repetir a simulação inteira. O TPM protege a chave. Um PC ou processo comprometido ainda é um risco.
- Os checkpoints do Mundo e a saída gravam a mesma ficha da Web. A revisão evita duplicar reenvios. Uma queda antes de confirmar pode perder o progresso desde o último checkpoint. Após queda, aguarde até 90 segundos para liberação da LAN ou 120 segundos para a Web. O histórico administrativo conserva a ficha de entrada por 14 dias, com limpeza na abertura de sessões.
- Os limites iniciais de plausibilidade são cumulativos por visita. Para `m` minutos na sala, a progressão máxima admitida é de `5 + 2m` níveis, `(5000 + 10000m) × (1 + 0,25 × (nível − 1))` XP, `20000 + 5000m` ouro e `1000 + 500m` unidades de itens. O cálculo do ouro inclui os baús e desconta o saldo líquido das trocas e os pagamentos do mercado. Uma ficha recusada fica pendente, sem substituir a versão anterior.
- A autorização da sessão dura até 12 horas, exige nova prova TPM a cada 90 segundos e é revogável. Para interromper o acesso do PC use `update dungeon_lan.pc set habilitado=false;`. Para revogar uma sessão de imediato no banco, use `update dungeon_lan.sessao set ate=now() where id='<UUID>';`. Interromper uma sessão antes da saída pode perder o último checkpoint. Não remova nem limpe o TPM.
- A restauração de uma ficha anterior exige revisão administrativa. Não recupere automaticamente uma ficha que já participou de outras transações.

## Testes sem credenciais de produção

- `npm test -- tests/unit/lotes-mundo.test.ts tests/unit/lan-privada.test.ts tests/unit/desempenho-android.test.ts tests/unit/menu-atualizacao.test.ts tests/integracao/mundo-servidor.test.ts --maxWorkers=1`
- `npm install --prefix tmp/lan-verificacao --ignore-scripts --no-audit --no-fund @electric-sql/pglite` e `node --import tsx tools/lan/testar-banco.mjs` usam PostgreSQL descartável, identidade simulada e chaves de teste.
- `node --import tsx tools/lan/testar-rede.mjs --atlas` usa dois clientes Chromium reais no mesmo computador, WebRTC, Colyseus, o Mundo contínuo e persistência simulada. O segundo cliente acrescenta 5 ms em cada direção. Sem `--atlas`, carrega uma única região. A medição inclui a ponte e a margem. Não equivale a medir dois aparelhos no Wi-Fi.
