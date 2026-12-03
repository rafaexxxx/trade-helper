# Trade Helper no Discord (v1): passo a passo

O bot mora no mesmo Worker da nuvem (`trade-helper`). Ele não fica "online"
como um bot comum: o Discord manda cada comando e cada clique para o endereço
`/dc` do Worker, e o cron do Worker atualiza as mensagens a cada 10 minutos.

> **Nunca** cole o token do bot em arquivo, print ou chat. Ele vai só para os
> segredos do Worker (passo 2).

## O que a v1 faz

- `/th setup` → mensagem só para você com o botão **Informar username** → formulário
  com o username do Roblox → cria o cargo **Trade Helper · \<user\>**, dá o cargo só
  para você e cria a categoria privada **Trade Helper** com 10 canais.
- **📌 painel**: skin, value total, RAP, nº de itens, em hold, as 3 melhores trades
  e os botões 🔄 Atualizar, Perfil Roblox e Rolimon's.
- **⬆️ upgrade** e **⬇️ downgrade**: um cabeçalho e até 5 trades dos Trade Ads do
  Rolimon's, cada uma num cartão (Recebo e Dou com foto, giro 🟢⚪🔴, RAP, Value e
  Best, sinal de risco 🟠, veredito e o botão **Abrir trade**). As mensagens são
  **editadas** a cada 10 min, não se acumulam.
- **🔔 alertas**: trade forte (upgrade "Vale muito a pena" ou downgrade de +10%),
  value que mudou e hold liberado, com menção para o celular apitar. No máximo 5
  trades por dia e nada entre 0h e 8h (Brasília).
- 🎒 inventário, ⚖️ avaliar, 🎯 alvos, 📒 diário, ⏳ hold e 📈 mercado: "em breve".

## 1. App no Discord ✅ (já feito)

O app **Trade Helper** já existe no Developer Portal. O **Application ID** e a
**Public Key** são públicos e já estão no `wrangler.toml` (`[vars]`
`DISCORD_APP_ID` e `DISCORD_PUBLIC_KEY`). Falta só o token:

- Developer Portal → **Bot** → **Reset Token** → copie o **token** (aparece uma vez só).
- Deixe **Public Bot** desligado (só você convida).
- Não precisa ligar nenhum *Privileged Gateway Intent*.

## 2. Colar o token no Worker (só ele é segredo)

No PowerShell, dentro da pasta `nuvem` (o comando pede o valor; cole e Enter):

```powershell
npx wrangler secret put DISCORD_TOKEN
```

Se o `wrangler` pedir login, ele abre o navegador da Cloudflare. Outra opção, sem
terminal: Cloudflare → **Workers & Pages** → `trade-helper` → **Settings** →
**Variables and Secrets** → **Add** → tipo **Secret**, nome `DISCORD_TOKEN`.

## 3. Publicar (deploy)

O deploy é automático: quando a Central der **push** em `nuvem/**`, o GitHub
Actions (**Publicar nuvem**) publica o Worker. Para conferir: GitHub → **Actions**
→ a última execução de **Publicar nuvem** tem que estar verde.

> Antes do token do passo 2, o bot fica desligado sozinho: o `/dc` responde
> 503 e o cron do Discord não faz nada. O Telegram continua igual.

## 4. Ligar o endpoint de interações

Developer Portal → **General Information** → **Interactions Endpoint URL**:

```
https://trade-helper.rafaelpmsiii.workers.dev/dc
```

→ **Save Changes**. O Discord testa na hora: se salvar, a assinatura está certa.
Se der erro, confira se a **Public Key** do portal é a mesma do `wrangler.toml` e se o deploy já rodou.

## 5. Registrar o comando /th

Abra no navegador (troque `SUA_SENHA_SETUP` pela mesma senha do `/setup` do Telegram):

```
https://trade-helper.rafaelpmsiii.workers.dev/dc/registrar?k=SUA_SENHA_SETUP
```

Tem que aparecer `Pronto: /th registrado`. O comando pode levar alguns minutos
para aparecer no Discord.

Alternativa pelo computador (pasta `nuvem`):

```powershell
$env:DISCORD_TOKEN = "cole_o_token"; $env:DISCORD_APP_ID = "cole_o_app_id"; node scripts/registrar-discord.mjs
```

## 6. Convidar o bot para o seu servidor

Abra:

```
https://trade-helper.rafaelpmsiii.workers.dev/dc/convite
```

Escolha o servidor → **Continuar** → **Autorizar**. O convite já pede:

- **Escopos**: `bot` e `applications.commands`
- **Permissões**: Gerenciar cargos, Gerenciar canais, Ver canais, Enviar
  mensagens, Inserir links e Ler histórico de mensagens.

Depois, em **Configurações do servidor → Cargos**, arraste o cargo **Trade Helper**
(do bot) para **cima** dos outros cargos que ele vai criar. Sem isso, ele não
consegue dar o cargo novo para você.

## 7. Usar

1. Em qualquer canal do servidor, digite `/th setup`.
2. Toque em **Informar username**, digite o seu username do Roblox e **Enviar**.
3. Aparece "Sua área está pronta". A categoria **🔒 Trade Helper** surge na lista.
4. O 📌 painel, o ⬆️ upgrade e o ⬇️ downgrade se enchem em até 10 min.

Trocar o username: rode `/th setup` de novo (reaproveita o cargo, a categoria e os canais).

## Limites e cuidados

- Só quem pode **Gerenciar o servidor** vê o `/th` (dá para mudar em Configurações
  do servidor → Integrações → Trade Helper).
- Dono e administradores do servidor sempre enxergam canais privados.
- O bot aceita até 3 áreas (`/th setup` de 3 pessoas ou servidores). O cron
  atualiza uma área por rodada: com 1 área, a cada 10 min; com 3, a cada 30 min.
- Para caber no plano grátis da Cloudflare (10 ms de CPU), cada rodada analisa só
  os 60 anúncios mais novos e combina só os seus 15 itens mais valiosos.
- O giro (vendas/dia) e o Best chegam aos poucos: o cron das linhas lê 1 item a
  cada 5 min. Enquanto isso o cartão mostra "⏳ buscando vendas…" e a trade fica em
  🔍 Buscando.
- Se apagar uma mensagem do bot, ele manda outra na próxima rodada. Se apagar um
  canal, rode `/th setup` de novo.

## Se der erro

- Cloudflare → Worker `trade-helper` → **Observability (Logs)**: linhas `discord: ...`.
- O próprio painel mostra uma linha "❗" com o erro da última rodada (ex.: inventário
  privado no Roblox, Rolimon's fora do ar).
- Me mande um print, **sem** token.
