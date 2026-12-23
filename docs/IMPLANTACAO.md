# Implantação do servidor da arena

**Versão:** 0.9 · **Data:** 23/12/2026

> **Histórico**
> - **0.9 (23/12/2026)**: D-231: o segredo `VM_KNOWN_HOSTS`, o encerramento que espera as gravações e o `/metricas` sem os códigos.
> - **0.8 (30/10/2026)**: marco 29 (D-128): o segredo `SUPABASE_SERVICE_KEY` e a tabela `personagens_mundo` do Mundo.
> - **0.7 (16/10/2026)**: a tabela `saves` passa a ser aplicada pela integração do Supabase com o GitHub (`supabase/config.toml`).
> - **0.6 (15/10/2026)**: marco 17 (D-063): `CHAVE_CERTIFICADO`, a conta Google no Supabase e as variáveis do Pages.
> - **0.5 (15/10/2026)**: o teste de carga na VM passa a ter 10 minutos (decisão do usuário); a leitura dos logs por SSH depende da chave que a VM aceita.
> - **0.4 (15/10/2026)**: marco 16 (D-062): limites de salas e de criação, `GET /metricas`, logs mais completos, limite de memória e rotação de log no compose, e o teste de 30 minutos.
> - **0.3 (13/10/2026)**: IP estático `56.126.58.40` (`arena-sao-paulo-ip`) anexado; deploy tolera falha passageira de SSH.
> - **0.2 (13/10/2026)**: a implantação atual passa a ser a **AWS Lightsail em São Paulo** (D-038). A Oracle não teve
>   capacidade e fica como alternativa; o Render fica como reserva manual.
> - **0.1 (13/10/2026)**: guia inicial da Etapa 4 (VM Oracle, DuckDNS, segredos) e do primeiro deploy.

O servidor da arena roda numa VM com Docker Compose (servidor, Redis e Caddy). O endereço vem do DuckDNS e o
certificado HTTPS é automático (Caddy + Let's Encrypt). Depois de configurado, cada merge na `main` atualiza o servidor
sozinho pelo workflow **Implantar servidor**.

> **Segurança.** Senhas, chaves e tokens você digita **só** nos sites oficiais (AWS, Oracle, DuckDNS, GitHub). Nunca os
> cole no chat nem em arquivos do repositório.

---

## Implantação atual: AWS Lightsail (São Paulo)

| Item | Valor |
|---|---|
| Instância | `arena-sao-paulo`, Ubuntu 24.04, **amd64** (x86_64) |
| Plano | 2 vCPU, **1 GB** de RAM, 40 GB SSD, **US$ 7/mês** |
| Região / zona | `sa-east-1` / `sa-east-1a` |
| Endereço | `wss://dungeons-bruno.duckdns.org` (HTTPS/WSS com Let's Encrypt) |
| Pasta na VM | `/opt/dungeons-arena` |
| Portas públicas | 22 (SSH), 80 e 443. A porta 2567 do servidor fica presa a `127.0.0.1`: só o Caddy a alcança |
| IP | **estático** `56.126.58.40` (recurso `arena-sao-paulo-ip`), sem custo enquanto anexado à instância ([AWS](https://docs.aws.amazon.com/lightsail/latest/userguide/understanding-static-ip-addresses-in-amazon-lightsail.html)) |

> **Custo.** O plano é **pago** (US$ 7/mês) e hoje é coberto pelos créditos da conta AWS. **Não** é hospedagem
> gratuita permanente: quando os créditos acabarem, a cobrança vai para o cartão. Os limites gratuitos da Oracle (VM A1,
> 10 TB de tráfego etc.) **não** valem aqui.

### Validação feita em 13/10/2026

- `https://dungeons-bruno.duckdns.org/saude` responde `ok: true` e `regiao: sa-east-1`.
- Dois clientes WSS por 10 s: RTT de cerca de 20 ms, zero rejeições e zero ressincronizações.
- O criador saiu e a sala continuou ativa.
- No navegador, o lobby mostrou ping de 22 ms; o jogo funcionou.
- Os workflows **Implantar servidor** e **Publicar no GitHub Pages** concluíram com sucesso.

Os números são amostras de uma conexão; não são garantia de latência.

### Pendências

1. **Teste com dois celulares em redes diferentes** (Wi-Fi e 4G): veja "Como testar a arena online".
2. **Custos e créditos.** Os créditos ficam em **Billing and Cost Management** → **Credits**. Lá dá para conferir o saldo e
   a data de validade.
   Crie um alerta em **Budgets** → **Create budget** → **Cost budget**, com limite mensal de US$ 1 e avisos por e-mail
   em 80% e 100% do custo **real**. Inclua os créditos no cálculo se quiser ser avisado pelo gasto bruto. O alerta da
   Oracle não cobre a AWS.
3. **Script de preparação.** A VM foi preparada com comandos manuais equivalentes. O script
   [`tools/deploy/preparar-vm.sh`](../tools/deploy/preparar-vm.sh) agora serve para AWS e Oracle e é idempotente. Rodá-lo
   na VM atual é opcional: ele confere o Docker, a pasta, o swap (útil com 1 GB de RAM) e as atualizações automáticas.

### Se o IP mudar

Com o IP estático anexado, isso só acontece se ele for desanexado ou se a instância for recriada.
Um IP estático solto (sem instância) passa a ser cobrado: desanexe só para anexar a outra instância.

1. Lightsail → instância → anote o novo **Public IPv4**.
2. DuckDNS → no subdomínio `dungeons-bruno`, coloque o novo IP em **current ip** → **update ip**.
3. GitHub → **Settings** → **Secrets and variables** → **Actions** → edite `VM_HOST` com o novo IP.
4. Espere alguns minutos e abra `https://dungeons-bruno.duckdns.org/saude`. Se o certificado reclamar, rode o workflow
   **Implantar servidor** de novo (o Caddy renova sozinho quando o domínio volta a apontar para a VM).

`ARENA_URL` não muda: o jogo usa o domínio, nunca o IP.

### Como recriar do zero (outra instância Lightsail)

1. **Chave SSH de deploy** no seu Windows (PowerShell). Deixe a senha vazia, porque o GitHub Actions usa essa chave:

   ```bash
   ssh-keygen -t ed25519 -f "$HOME\.ssh\dungeons_arena" -C "deploy-dungeons-arena"
   ```

   - `dungeons_arena.pub` é a chave **pública**, que vai para a VM.
   - `dungeons_arena` é a chave **privada**, que vai só para o segredo `VM_SSH_KEY`.
   - Use uma chave exclusiva para o deploy e revogue a anterior quando trocar.
2. **Instância**: Lightsail → **Create instance**.
   - Região **São Paulo** (`sa-east-1`), plataforma **Linux/Unix**, blueprint **OS Only → Ubuntu 24.04 LTS**.
   - Use a chave do passo 1.
   - Escolha o plano e dê o nome `arena-sao-paulo`.
3. **Firewall**: na instância, abra **Networking** → **IPv4 Firewall** e adicione **HTTPS (TCP 443)**. O SSH (22) e o
   HTTP (80) já vêm abertos, e o HTTP é necessário para o Let's Encrypt.
   **Não** abra a 2567.
4. **IP estático e DuckDNS**:
   - crie e anexe um IP estático (Lightsail → **Networking** → **Create static IP**), ou reanexe o atual;
   - no <https://www.duckdns.org>, aponte o subdomínio para esse IP.
5. **Preparar a VM**: entre por SSH e rode o script.

   ```bash
   ssh -i "$HOME\.ssh\dungeons_arena" ubuntu@IP_DA_VM
   ```

   ```bash
   curl -fsSL https://raw.githubusercontent.com/brun-after/Dungeons-Arena/main/tools/deploy/preparar-vm.sh | sudo bash
   ```

6. **GitHub**: configure os segredos e a variável da seção "Segredos e variável no GitHub" abaixo.
7. **Deploy**: na aba **Actions**, abra **Implantar servidor** e clique em **Run workflow**. Depois rode **Publicar no
   GitHub Pages**.

---

## Segredos e variável no GitHub

No repositório: **Settings** → **Secrets and variables** → **Actions**.

| Tipo | Nome | Valor |
|---|---|---|
| Secret | `VM_HOST` | IP público da VM |
| Secret | `VM_USER` | `ubuntu` |
| Secret | `VM_SSH_KEY` | conteúdo **inteiro** da chave **privada** de deploy |
| Secret | `VM_KNOWN_HOSTS` | a identidade da VM (opcional, recomendado); veja abaixo |
| Secret | `DOMINIO` | `dungeons-bruno.duckdns.org` |
| Variable | `ARENA_URL` | `wss://dungeons-bruno.duckdns.org` |
| Secret | `CHAVE_CERTIFICADO` | texto aleatório de 48 letras e números (marco 17); veja abaixo |
| Variable | `SUPABASE_URL` | o endereço do projeto Supabase (`https://….supabase.co`), público |
| Variable | `SUPABASE_ANON_KEY` | a chave anônima (publishable) do projeto, pública: o RLS protege |
| Secret | `SUPABASE_SERVICE_KEY` | a chave **service_role** do projeto (marco 29); veja abaixo |

Sem `ARENA_URL`, o workflow de deploy fica desligado e o Pages publica o jogo sem arena online.

### Identidade da VM (`VM_KNOWN_HOSTS`, D-231)

Sem este segredo, o deploy aceita a máquina que responder no endereço da VM e manda para ela as chaves do servidor. Com
ele, só a VM certa. No seu PC, com o IP que está em `VM_HOST`:

```bash
ssh-keyscan -t ed25519 IP_DA_VM
```

Compare a chave com a da própria VM (na sessão SSH de sempre, `cat /etc/ssh/ssh_host_ed25519_key.pub`). Se forem iguais,
cole a linha inteira do `ssh-keyscan` no segredo. Ao recriar a VM ou trocar o IP, refaça.

### Chave de serviço do Supabase (Mundo, marco 29)

Para os cinco personagens do Mundo, a migração
`supabase/migrations/20261103120000_cinco_personagens_mundo.sql` deve estar aplicada antes de liberar a criação
nos slots 4 e 5. Ela amplia apenas a restrição do slot; não apaga fichas e mantém o RLS e a exclusão pelo servidor.

O servidor grava o personagem do Mundo na tabela `personagens_mundo` com ela (o RLS deixa o jogador só ler). Em
<https://supabase.com>, **Project Settings** › **API**, copie a chave **service_role** e cole **direto** no GitHub
como o segredo `SUPABASE_SERVICE_KEY` (não cole no chat nem em arquivo: ela passa por cima do RLS). O deploy grava a
chave e o `SUPABASE_URL` no `.env` da VM. A tabela sobe pela integração com o GitHub, como a `saves`. Sem a chave, o
servidor registra `mundo_sem_nuvem` e o Mundo não aceita as contas Google.

### Chave do certificado do personagem (marco 17)

O servidor assina o personagem com ela; sem ela, cada reinício troca a chave e os certificados antigos deixam de valer
(o jogador só precisa entrar na arena de novo; o slot não perde nada). Gere no PowerShell e cole **direto** no GitHub
(não cole no chat nem em arquivo):

```powershell
-join ((48..57) + (65..90) + (97..122) | Get-Random -Count 48 | ForEach-Object { [char]$_ }) | Set-Clipboard
```

Depois: **Settings** → **Secrets and variables** → **Actions** → **New repository secret** → `CHAVE_CERTIFICADO`, e
cole. O próximo deploy grava no `.env` da VM.

### Conta Google e nuvem (Supabase, marco 17)

Tudo nos sites oficiais; nada de segredo no chat:
1. **Supabase**:
   - em <https://supabase.com>, crie um projeto na região **São Paulo** (plano grátis);
   - em **Project Settings → API**, copie a **Project URL** e a **anon / publishable key**;
   - coloque as duas nas variáveis `SUPABASE_URL` e `SUPABASE_ANON_KEY` do GitHub.
2. **Google Cloud**:
   - em <https://console.cloud.google.com>, crie um **ID do cliente OAuth** do tipo **Aplicativo da Web**;
   - em **URIs de redirecionamento autorizados**, coloque a URL de callback que o Supabase mostra em
     **Authentication → Providers → Google**.
3. **Supabase → Authentication → Providers → Google**:
   - ligue o provedor;
   - cole o **ID do cliente** e a **chave secreta** do Google (só aí, no painel do Supabase);
   - deixe o captcha desligado.
4. **Supabase → Authentication → URL Configuration**:
   - **Site URL**: `https://brun-after.github.io/Dungeons-Arena/`;
   - **Redirect URLs**: esse mesmo endereço e `http://localhost:5173/`.
5. **A tabela `saves`**, pela integração com o GitHub:
   - **Project Settings → Integrations → GitHub**: autorize, escolha `brun-after/Dungeons-Arena`, working directory
     `.`, production branch `main` e ligue **Deploy to production**;
   - a cada merge na `main`, a integração aplica as migrações novas de `supabase/migrations` (o
     `supabase/config.toml` existe só para ela; o login e as URLs continuam no painel);
   - confira o check do Supabase no commit da `main` e, em **Table Editor**, a tabela `saves` com o RLS ligado e as 4
     políticas;
   - plano B: colar o SQL da migração no **SQL Editor**. Nesse caso ela fica fora do histórico de migrações, e a
     integração tentaria aplicá-la de novo no próximo merge (e falharia nas políticas, que já existiriam).
6. **Publicar**: rode de novo o workflow do Pages (ou faça um merge) para o build levar as variáveis.

## O que o deploy faz

O workflow [`deploy-servidor.yml`](../.github/workflows/deploy-servidor.yml) roda a cada merge na `main` ou
manualmente:

1. gera a imagem do servidor para **amd64 e arm64** (QEMU + Buildx) e publica no GitHub Container Registry. Assim a
   mesma imagem serve à AWS (amd64) e à Oracle (arm64);
2. entra na VM por SSH, grava o `.env` (`IMAGEM_SERVIDOR`, `DOMINIO`, `REGIAO=sa-east-1`) e sobe `servidor`, `redis` e
   `caddy` com `docker compose --profile producao`;
3. confere `https://DOMINIO/saude`.

Ao receber a ordem de parar, o servidor guarda todos os personagens, fecha as salas e espera as gravações, por até 15 s.
O `stop_grace_period: 30s` do `docker-compose.yml` dá esse tempo; não o reduza.

> Se a VM mudar de região, ajuste `REGIAO` no workflow: é o texto que o lobby mostra antes de entrar.

## Operação: limites, métricas e logs (marco 16)

- **Limites** (variáveis do serviço `servidor` no `docker-compose.yml`):
  - `MAX_SALAS` (padrão 6): salas abertas por processo; acima disso, criar recusa com "servidor cheio";
  - `CRIACOES_POR_MINUTO` (padrão 6): salas que a mesma origem cria por minuto.
- **Memória**: o contêiner tem `mem_limit: 700m` e o Node, `--max-old-space-size=512` (Dockerfile). Com isso, a VM de
  1 GB não trava se algo crescer demais: o processo cai e o Docker o reinicia.
- **Logs**: JSON por linha, com rotação de 10 MB × 3 por contêiner. Para ler na VM:

  ```bash
  docker compose logs --since 30m servidor
  ```

  O `metricas_sala` sai a cada 10 s, com jogadores, tick p95/p99, atraso do agendador, banda por cliente, fila,
  entidades, rejeições, reconexões e memória.
- **`GET /metricas`** (JSON agregado, sem dado pessoal):
  - O processo informa RSS, heap, tempo em execução e atraso do agendador (p95, p99 e máximo). A medição do atraso recomeça a cada minuto.
  - Cada sala informa tipo, fase, jogadores, duração do tick (p95, p99 e máximo dos últimos 600 ticks), banda, fila de comandos, entidades, rejeições e reconexões. O código de entrada dos grupos continua privado (D-231).
  - Para investigar um pico isolado, compare `atrasoAgendadorMaxMs` e `tickMaxMs` com o ping no mesmo intervalo. Os percentis podem deixar de fora uma pausa curta.
  - `bytesPorClientePorS` é a estimativa da sala antes da compressão. Quando o cliente negocia `permessage-deflate`, o servidor comprime mensagens WebSocket a partir de 512 bytes. O navegador descomprime os dados automaticamente.

  Para conferir do seu PC:

  ```bash
  curl https://dungeons-bruno.duckdns.org/metricas
  ```

### Teste de 10 minutos na VM

Depois de cada deploy que mexe no servidor, rodar do PC: 10 bots na cena padrão por 10 minutos, com o `/metricas`
amostrado a cada 10 s (tendência de memória e tick na série). O resultado vai para `docs/BENCHMARKS.md`. Troque o
número do marco no `--marco`.

```bash
npm run carga -- --url wss://dungeons-bruno.duckdns.org --fase arena-02 --clientes 10 --segundos 600 --registrar --marco 16
```

Depois, confira no `/metricas` que o `uptimeS` é maior que a duração do teste (sem reinício) e o `rssMb` está longe dos
700 MB. Os logs do contêiner (`docker compose logs --since 15m servidor`) pedem SSH com a chave que a VM aceita: em
15/10/2026, a chave de deploy local (`dungeons_arena`) foi recusada para o usuário `ubuntu`.

Ressalvas do registro:
- a VM tem 1 GB, e a referência da spec é 4 GB;
- a carga sai de um PC doméstico;
- a sessão real com 10 pessoas é no marco 11B.

## Como testar a arena online

1. No celular, abra o jogo pelo Pages e escolha **Arena online** → **Criar sala**. Aparece um código de 6 letras.
2. Em outro celular, **em outra rede** (um no Wi-Fi e outro no 4G), escolha **Entrar com código**.
3. Joguem juntos; depois, quem criou a sala sai: o outro continua jogando.
4. Opcional, do seu PC: rode o comando abaixo para registrar os números em `docs/BENCHMARKS.md`.

   ```bash
   npm run carga -- --url wss://dungeons-bruno.duckdns.org --clientes 10 --segundos 60 --registrar
   ```

---

## Alternativas

### Oracle Cloud Always Free (plano original)

Em 13/10/2026 a Oracle respondeu **"Out of capacity"** em São Paulo, com 2 OCPU / 12 GB e com 1 OCPU / 6 GB, e nenhuma VM
foi criada. Se um dia houver capacidade, ela continua sendo a opção sem custo: a imagem já é publicada para arm64 e o
script de preparação trata o firewall da Oracle.

1. **Conta**: em <https://www.oracle.com/cloud/free/>, escolha a home region **Brazil East (São Paulo)**. Ela não pode ser
   trocada depois. O cartão é só para verificação; não aceite "upgrade" para conta paga.
2. **Alerta de orçamento**: **Billing & Cost Management** → **Budgets** → **Create Budget**, com valor 1 (USD) e alerta em
   1%.
3. **VM**: **Compute** → **Instances** → **Create instance**, com estas opções:
   - imagem **Canonical Ubuntu 24.04**;
   - shape `VM.Standard.A1.Flex` (**Ampere**, arm64) com 2 OCPU / 12 GB;
   - IPv4 público;
   - a chave pública de deploy.

   Se aparecer "Out of capacity", tente outro horário ou 1 OCPU / 6 GB.
4. **Portas**: **Subnet** → **Security List** → **Add Ingress Rules**, com TCP `80` e `443` e origem `0.0.0.0/0`. O
   firewall interno da imagem Oracle é aberto pelo script.
5. **DuckDNS, script, segredos e deploy**: siga os passos 4 a 7 de "Como recriar do zero". O usuário SSH também é `ubuntu`.
   Ajuste `REGIAO` no workflow para `sa-saopaulo-1`.
6. **Limites do Always Free** (valem só para a Oracle): VM A1 com até 4 OCPU / 24 GB somados na conta, 200 GB de disco e
   10 TB/mês de tráfego.

### Render (reserva manual)

Há um serviço do servidor no Render, em Virgínia (EUA). Ele continua disponível, mas **não há failover automático**.
Numa amostra de HTTPS com conexão reutilizada, a mediana foi de **176,9 ms** no Render contra **15,4 ms** na AWS em São
Paulo, e por isso ele não é o principal.

Para usá-lo numa emergência:

1. troque a variável `ARENA_URL` para o endereço `wss://` do serviço no Render;
2. rode **Publicar no GitHub Pages**.

Para voltar, restaure `wss://dungeons-bruno.duckdns.org` e publique de novo.
