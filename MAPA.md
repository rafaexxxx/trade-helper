# MAPA do Trade Helper (v8.5.0)

> Ao mudar a estrutura (arquivo, função, ponte, dados/*.json), atualize este mapa. Linhas são aproximadas (confira com Grep).

## Loader e versão
- `loader.js`: colar uma vez no Scriptable; pega o último commit no GitHub, baixa os arquivos listados em `versao.json` (cada `src/x.js` vira `codigo/src__x.js`) e executa `src/painel.js` (ou o widget). Não carrega MAPA.md/README.
- `versao.json`: `versao` + lista `arquivos`. Mudou `src/`? Suba a versão (senão o iPhone não baixa).
- `nuvem/`: bot separado (Cloudflare/Discord), não faz parte do app.

## Telas → arquivos (src/)
- **Orquestração / Scriptable**: `painel.js` (`executar` ~103; pontes ~350-1060; aba pedida `abaPedida` ~20). `historico.js` (store `criarArmazenamento`, snapshot, histórico 24h, retratos do catálogo). `api.js` (`requisitar`, `carregarTudo` ~295, Rolimons/Roblox, `testarHold` ~511). `analise.js` (`montarItens` ~57, riscos/mudanças ~158-230). `config.js` (todos os ajustes/regras).
- **Esqueleto HTML + abas**: `html.js` é o índice (`barra` ~57, `gerar` ~68: head + corpo + folhas Mais/Conta 2/Diagnóstico, junta os CSS e scripts de cada módulo). Partes: `html-css.js` (CSS_BASE, CSS_G1), `html-script.js` (`scriptPrincipal` ~7: script da página — abas, Perfil, alternador conta 1/2 ~270, menu **Mais** ~400, Temas ~530, Diagnóstico e Diário; a ORDEM das definições importa), `html-item.js` (helpers e `linhaItem` ~117), `html-inventario.js` (`inventario` ~12 = aba **Perfil**, `linhaMeta`).
- **Perfil**: `html-item.js` (`linhaItem` ~117), `html-inventario.js` (`inventario`), `cartao.js` (card do item: `carregar` ~217, `paginaItem` ~574, régua de giro ~390-415, guardados ~295-345), `chegada.js` (quando cada item chegou; `atualizar` ~49), `velho.js` (anúncio velho; `verificar` ~81).
- **Avaliar**: `avaliador.js` (`calcularVeredito` ~96, `parametros` ~239, `paginaAvaliador` ~485, `script` ~1102; `PONTE` definida aqui).
- **Anúncios** (+ Alvos): dividido em 5 (mesmos exports via `anuncios.js`): `anuncios.js` índice (`secao` ~29, `folha` ~64, `script` ~121); `anuncios-dados.js` (`TAGS`, `lerAnuncio`, `carregar` ~70, `parametros` ~144, arquivos meusitens/alvos/abertos: `lerMeusItens` ~176, `lerAbertos` ~215, `ocultosDe` ~245); `anuncios-css.js` (`css`); `anuncios-regras.js` (`criarAnalisador` ~17, `analisar` ~255; roda na página e no Scriptable); `anuncios-pagina.js` (`paginaAnuncios` ~7, código que roda no WebView e é injetado por `toString`: `processar` ~334, `conselho` ~473, `pedir` ~1189, `desenharAlvos` ~1309, `desenharMeus` ~1451; não use nada do módulo lá dentro).
- **Sniper rápido / "Caçar donos"** (sem aba; v8.4): `spam.js` — dados/fila/robux ~60-140, busca (`carregarPagina`, `buscarInfo`, `buscarInventarios`, `buscarAvatares`), `responder` (ponte: `pagina`, `dono`, `avatar`, `fila`, `robux`), `tela` (overlay `#sp-tela`, z-index 60), `css`, `paginaSpam` (roda no WebView: `planejar`/`achaUp`/`downReal` montam a trade, `montarFila` (filtros em `FILTROS`: (a) `bc_updated` <= 90 dias, ordem mais recente primeiro; (b) a lista já é Premium; oficiais fora; a lista NÃO traz último online; v8.5.0: "usou o Rolimon's" só ORDENA (`prioridade`: anunciante em `S.an` ou medalha/selo no cache primeiro, depois `bc_updated`); v8.4.3: `FILTROS.alvoAprovados` (30) — `garantir` confere o dono atual e segue por trás, um pedido por vez, até `achados()` = 30 (contador "achados X/30"); fila acabou antes da meta → mensagem final com quantos achou; pausa 429/3 falhas de rede → `agendarRetomada` tenta de novo em 90 s; v8.5.0: cache de 6 h no Scriptable (`info`, `invs`, `neg` em dados/spam.json); `lerConf` manda `conf` com a página e `detDe` monta o detalhe na hora, sem pedido; `responder` 'dono' só pede playerassets se passou no playerinfo (`reprovaInfo`)), `ruim(det,u)`/`pularRuins`/`aposDet(u)` pulam sozinhos dono sem trade boa ou online há >30 dias, `window.thCacar(id)`), `script`. Botão "Caçar donos": só em `cartao.js` (`#ti-cacar`, tela do item). Cartão "Robux para trade" no Perfil também mora em `spam.js`.
- **Mais e telas dele**: menu em `html.js`; Temas: `temas.js` é o índice (9 KB: `TEMAS` ~26, `temaValido`, `css()` junta os CSS, `mapaTemas`, `ceu`, `folhaTemas`, `script`) e o CSS fica em `temas-base.js` (CSS_TEMAS + tokens Dark), `temas-tematicos.js` (Abissal/Noir/Obsidiana/Acid), `temas-todos.js` (clássicos/estéticos), `temas-novos.js` (Angel, Gótico, Moonlight, Dreamcore, Elixir, Barbie, Zen) e `temas-melhorias.js` (melhorias, Archangel, botões novos). Para mexer num tema, ache o `[data-tema=id]` com Grep nesses 5 arquivos; Diário em `diario.js` (`detectar` ~83, `responder` ~224, `tela` ~293, `css` ~303, `script` ~404); Conta 2 e Meus itens via pontes.
- **Ajuda**: `ajuda.js` é o índice (`secao` ~25 monta a tela, `link`); partes: `ajuda-base.js` (exemplos IT/NIVEIS e helpers), `ajuda-telas.js` (`sinais`, `telas`), `ajuda-cap1.js` (capítulos 1-3), `ajuda-cap2.js` (capítulos 4-5, `glossario`, `perguntas`), `ajuda-css.js`, `ajuda-script.js`. Só texto/CSS; não lê dados.
- **Diagnóstico**: montado em `painel.js` (`resultado.diag` ~254, teste de hold via ponte `holdteste`, `copiardiag`); desenhado no script de `html-script.js`.
- **Widget**: `widget.js` (`montar` ~744; `grande` ~293, `medio` ~503, `pequeno` ~600). Só lê dados guardados.
- **Notificações**: `notificacoes.js` (`verificar` ~258, `analisarNovos` ~99, `montarTexto` ~224); roda em segundo plano.

## dados/*.json (pasta interna do Scriptable, `store.ler/gravar`)
- `ajustes`: contas, tema, config do usuário (painel, api, html). `snapshot`, `historico_horario`: historico.js (painel/widget).
- `cache_inventario_*`, `miniaturas`, `avatares`: api.js (avatares também spam.js).
- `cartoes`: cartao.js (vendas/preço do item). `chegadas`: chegada.js. `velhos`: velho.js. `diario`: diario.js.
- `anuncios`, `meusitens`, `alvos`, `abertos`: anuncios.js (anuncios também lido por spam.js). `spam`, `robux`: spam.js.
- `notificacoes`: notificacoes.js. Pasta `catalogo/`: retratos diários do catálogo (historico.js).

## Pontes página → Scriptable (`avaliador.PONTE + ...`, roteadas em `painel.js` ~992-1060)
- `anuncios`: devolve a lista de anúncios (carregar). `linhas?conta=1|2` / `linhas?ids=`: itens da conta / da proposta. `cartao?id=`: card do item.
- `tema?t=`: grava tema. `conta2/carregar|salvar?u=|remover`: conta 2. `meusitens?u=&ids=&t=`: grava itens ocultos. `alvos?ids=&t=`: grava alvos.
- `abrirtrade?u=&k=&t=` / `desmarcartrade?k=&t=`: marca/desmarca "já abri". `chegada?t=`: busca chegadas do Perfil. `velho?p=user:asset,...`: anúncio velho.
- `spam?a=pagina|dono|avatar|fila|robux&q=...`: fila "Caçar donos" (resposta em `window.receberSpam`). `holdteste?t=`: teste de hold do Diagnóstico. `copiardiag`: copia o texto do Diagnóstico.
- `diario?acao=sim|nao|apagar&id=&r=`: responde/apaga evento do diário. `sustos`: antiga, só ignorada. Miniaturas: iframe com `?ids=` (~355).
- Links rolimons/roblox: abrem no Safari.
