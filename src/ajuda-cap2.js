// Ajuda: capitulos 4 e 5, glossario e perguntas rapidas. Parte de ajuda.js (v8.3.5).
const { IT, NIVEIS, esc, nivel, pct, pctS, num, dec, mini, linha, regua, ir, subir } = require('ajuda-base');

function capitulo4(cfg) {
  // v7.7: régua de giro e sinal de risco dos Anúncios (padrões se o config.js for antigo).
  const gv = cfg.ANUNCIO_GIRO_VERDE_ATE || [5000, 15000];
  const vv = (cfg.ANUNCIO_GIRO_VERDE_VENDAS || [3, 2, 1]).map((x) => dec(x));
  const gr = cfg.ANUNCIO_GIRO_VERMELHO_VALUE != null ? cfg.ANUNCIO_GIRO_VERMELHO_VALUE : 20000;
  const rv = cfg.ANUNCIO_GIRO_VERMELHO_VENDAS || [1, 0.3];
  const dv = cfg.ANUNCIO_GIRO_DEMANDA_VERMELHA != null ? cfg.ANUNCIO_GIRO_DEMANDA_VERMELHA : 1;
  const dvTxt = dv >= 1 ? 'Baixa ou Terrível' : 'Terrível';
  const rp = cfg.ANUNCIO_RISCO_VALUE_PCT != null ? cfg.ANUNCIO_RISCO_VALUE_PCT : 15;
  return `<section class="aj-cap" id="aj-cap4">
  <div class="aj-cab"><span class="aj-eb">Capítulo 4</span><h2>Como usar o app</h2></div>
  <div class="aj-dica"><b>O app só lê.</b> Ele não faz login, não envia trades e não mexe na sua conta. Os botões "Abrir trade" e "Ver no Rolimon's" só abrem o site.</div>

  <h3 id="aj-nav">Barra de baixo e "Mais"</h3>
  <ul class="aj-lista">
    <li><b>Barra de baixo:</b> Mais, Avaliar, Anúncios, Plano e Perfil. A tela em que você está fica marcada. Com o teclado aberto (ao digitar Robux), a barra se esconde.</li>
    <li><b>Mais:</b> blocos com o Diário de trades (e quantas perguntas esperam) e a Ajuda. Os Alvos (com busca) também ficam aqui. O Diagnóstico fica numa linha pequena embaixo deles.</li>
    <li><b>Tema:</b> em Mais, escolha <b>Dark Aero</b> (preto com brilho e anéis verdes) ou <b>OLED</b> (preto liso). Troca na hora e fica salvo neste iPhone.</li>
    <li><b>Fechar:</b> telas cheias (item, Diário, Ajuda) fecham no <b>‹ Voltar</b> fixo embaixo; todas as folhas (Mais, Filtrar, Resumo, busca) têm o título à esquerda e o <b>✕</b> redondo no canto, e também fecham tocando fora.</li>
  </ul>

  <h3 id="aj-inv">Perfil</h3>
  <p>A primeira tela do app. Em cima, o seu perfil; embaixo, os seus itens, em cartões de 3 colunas.</p>
  <ul class="aj-lista">
    <li><b>Topo:</b> na primeira linha, o seu nome e o ↻ que atualiza o perfil. Embaixo, à esquerda, a sua skin do Roblox (de pé, solta, sem caixa atrás, só com um brilho leve no chão; ocupa a altura do cartão, sem vazio em cima) e, à direita, o RAP total (o número grande, em cima, com quanto mudou em 24h), o value total (embaixo, menor, sem a variação; soma só os itens que têm value e some quando nenhum tem) e quantos itens você tem e quantos estão em hold. O RAP vem primeiro, como no perfil do Rolimon's, porque todo item tem RAP e nem todo tem value. A skin vem do Roblox e fica guardada por 24h. Se não vier, aparece a inicial do nome (o Diagnóstico mostra o motivo na linha "Skin").</li>
    <li><b>Resumo:</b> um botão entre o cartão do perfil e o "Robux para trade": ícone de barras, "Resumo ›", uma bolinha verde quando algo mudou desde a última vez que você abriu o resumo e a variação do RAP total em 24 h (▲ verde / ▼ vermelha; some sem dado). Toque para abrir a folha, que fecha no X ou tocando fora. Ela mostra, nesta ordem: uma <b>frase</b> ("Seu inventário subiu 0,5% hoje · 1 alerta"); <b>Quanto vale</b> (RAP e Value, com a variação em 24h e em 7d só quando há dado); <b>Atenção</b> (projected, disparado ou Best abaixo do RAP, cada um dizendo o que significa e o que fazer); <b>Em hold</b> (nome e cadeado, sem tempo); e <b>o que mudou</b> desde a última vez (ao abrir a folha, esse retrato é guardado de novo). Seção sem nada vira uma linha discreta.</li>
    <li><b>Itens:</b> um cartão por item, 3 por linha: a foto quadrada em cima; embaixo, o nome, a demanda (linha cinza, quando tem), o <b>RAP</b> (o número grande, azul-lilás) e duas colunas separadas por uma linha fina: <b>Vendas</b> por dia (ex.: 14/dia) e <b>Best</b>. Vendas e Best mostram "…" enquanto buscam e "—" quando não há dado. O <b>Value</b> aparece numa linha só quando o item tem value. Por último, "chegou há N dias" (item em hold fica só com o cadeado, sem tempo).</li>
    <li><b>Variação em 24h:</b> num selo no canto de baixo da foto, com ▲ ou ▼ e a % (ex.: ▼ -6,4%): quanto o RAP do item mudou em 24h (sem RAP de 24 h atrás, o selo não aparece). O número do RAP e do Value fica sem seta. Item disparando (RAP subiu muito) mostra o selo verde no lugar (ex.: ▲ 52% RAP).</li>
    <li><b>Sinais na foto:</b> cadeado lilás em cima = em hold (a foto fica apagada); "!" = alerta (projected ou "pode cair": value bem acima do RAP e do Best), que você lê tocando no item. ${ir('aj-sinais', 'Ver cores e sinais')}</li>
    <li><b>Vendas por dia (ex.: 15/dia):</b> a média de 30 dias, com a mesma régua de giro dos Anúncios: verde gira bem, cinza é o meio, vermelho trava.</li>
    <li><b>Best:</b> o menor preço à venda agora, ao lado das vendas. Fica <b>roxo e com ▲</b> quando está acima do RAP: o item está sendo vendido mais caro do que a média, e vale esperar o RAP subir. Abaixo do RAP, fica cinza.</li>
    <li><b>De onde vêm:</b> os dois são buscados por trás, uns segundos depois de a tela abrir, um item por vez, do mais valioso para o menos valioso (nas duas contas). Ficam guardados no iPhone: as vendas por ${cfg.CARTAO_LINHA_PAGINA_H}h (página do item no Rolimon's) e o Best por ${cfg.CARTAO_LINHA_BEST_MIN} min (Roblox). Se a busca falhar, fica o último valor guardado; item que nunca teve dado fica sem eles. O Diagnóstico mostra como foi a busca.</li>
    <li><b>Ordem:</b> dois botões acima dos itens, <b>Por RAP</b> e <b>Por value</b>. O que está valendo fica aceso e mostra a seta: <b>↓</b> = maior primeiro (do mais caro para o mais barato) e <b>↑</b> = menor primeiro (do mais barato para o mais caro). Tocar no botão aceso inverte a seta; tocar no outro troca para ele, começando em ↓. A ordem sempre começa em <b>Por RAP ↓</b> ao abrir o app (a escolha não fica salva), nas duas contas. Na ordem por value, os itens sem value vão sempre para o fim (com ↓ ou ↑), ordenados pelo RAP. O número que está ordenando (RAP ou Value) fica <b>realçado</b> em todos os cartões. Ao lado, quando houver, o botão <b>"1 aviso"</b> mostra avisos gerais (dados guardados, fonte que não respondeu).</li>
    <li><b>Toque no item:</b> abre a tela do item, com o conselho embaixo do nome, os alertas (como o item é), as mudanças em 24h (o que mudou, com antes → depois) e os links para o Rolimon's e o Roblox. ${ir('aj-cartao', 'Ver a tela do item')}</li>
  </ul>

  <h3 id="aj-cartao">Tela do item</h3>
  <p>Abre ao tocar num item no Perfil, no Avaliar e nos Anúncios. O botão "‹ Voltar", fixo embaixo, fecha. Em cima ficam a foto, o nome e o botão <b>Marcar alvo</b> (aceso, <b>É alvo</b>; toque de novo para tirar). No Perfil, embaixo do nome vem o <b>conselho</b> do item, sem caixa: ícone, a palavra na cor dela (<b>Travado</b> lilás, <b>Passar adiante</b> laranja, <b>Segurar</b> verde; <b>Descer</b> e <b>Juntar</b> na cor do texto) e o motivo embaixo (em hold, só diz que está travado). Os Alertas não repetem o conselho; sem alerta, o bloco some. Logo abaixo, uma faixa com os números da decisão: <b>vendas por dia</b> (cor da régua de giro), <b>RAP</b>, <b>Value</b> e <b>Best</b> (roxo e com ▲ quando está acima do RAP). Depois vêm o gráfico e a lista. Os dados vêm da página do item no Rolimon's, buscada nesse toque e guardada por ${cfg.CARTAO_CACHE_MIN} min. Se a busca falhar, aparece <b>Tentar de novo</b>.</p>
  <ul class="aj-lista">
    <li><b>Cores:</b> verde é o que você ganha ou o que sobe; vermelho é o que desce ou trava; o resto fica na cor normal.</li>
    <li><b>Gráfico:</b> o RAP dos últimos ${cfg.CARTAO_DIAS} dias, com 1 ponto por dia. Embaixo: o maior e o menor RAP do período, o de hoje e quanto ele mudou.</li>
    <li><b>OP para dar:</b> quanto pagar a mais para <b>pegar</b> este item (o seu upgrade). Vai de 0 até o "Vale muito" da régua do upgrade (${pct(-cfg.VEREDITO_UPGRADE_PCT[3])}).</li>
    <li><b>OP para pedir:</b> quanto pedir a mais quando você <b>dá</b> este item (o seu downgrade). É o "Vale a pena" da régua do downgrade (${pct(cfg.VEREDITO_DOWNGRADE_PCT[2])} a ${pct(cfg.VEREDITO_DOWNGRADE_PCT[3])}).</li>
    <li><b>Ajuste pela demanda:</b> item disputado pede OP maior; item parado, menor. Terrível ×0,6, Baixa ×0,8, Normal ×1, Alta ×1,2 e Incrível ×1,4. A conta usa o value (sem value, o RAP).</li>
    <li><b>Best:</b> o menor preço à venda agora. <b>RAP se vender no Best:</b> o RAP se alguém comprar por esse preço. O Roblox move o RAP 1/10 do caminho até o preço da venda; a seta mostra quanto ele sobe ou desce.</li>
    <li><b>Vendas por dia:</b> média de 30 dias. É o melhor sinal de que o item gira.</li>
    <li><b>Demanda:</b> a do Rolimon's. Item sem value não tem demanda lá; nesse caso, ela é <b>estimada pelas vendas</b>: ${String(cfg.CARTAO_DEMANDA_VENDAS[3]).replace('.', ',')} ou mais por dia = Incrível, ${String(cfg.CARTAO_DEMANDA_VENDAS[2]).replace('.', ',')} ou mais = Alta, ${String(cfg.CARTAO_DEMANDA_VENDAS[1]).replace('.', ',')} ou mais = Normal, ${String(cfg.CARTAO_DEMANDA_VENDAS[0]).replace('.', ',')} ou mais = Baixa, menos = Terrível.</li>
    <li><b>Caçar donos:</b> o botão do Sniper fica só aqui. Ele procura donos Premium do item com uma trade pronta; os detalhes estão nas Perguntas rápidas.</li>
    <li>Se o Rolimon's não responder, o bloco mostra "sem dado". Os OP aparecem mesmo assim, porque saem das réguas do app.</li>
  </ul>

  <h3 id="aj-avaliar">Avaliar trade</h3>
  <ul class="aj-lista">
    <li><b>Dou em cima, Recebo embaixo:</b> cada lado tem o total em value no título (sempre, mesmo com 1 item), um item por linha (até ${cfg.MAX_ITENS_POR_LADO}) e, embaixo, "+ Adicionar" e o campo de Robux lado a lado.</li>
    <li><b>Linha de cada item:</b> foto pequena, o nome inteiro e, embaixo, as vendas por dia e a demanda (e "hold" ou "simulação", quando for o caso). À direita, o <b>RAP</b> (azul-lilás) e o <b>Value</b> ("—" quando o item não tem value).</li>
    <li><b>Dou:</b> escolha itens do seu inventário. Também dá para pegar do catálogo; aí a proposta vira uma simulação (a linha do item mostra "simulação").</li>
    <li><b>Recebo:</b> busque o item pelo nome ou pela sigla.</li>
    <li><b>Value base:</b> o total de cada lado soma o value do Rolimon's de cada item; item sem value entra pelo RAP.</li>
    <li><b>RAP total:</b> com os dois lados montados, uma linha fina logo embaixo do Recebo mostra o RAP total do Dou e do Recebo. É só informação: não muda o veredito.</li>
    <li><b>Robux:</b> digite nos dois lados. Os totais já incluem os Robux. No Recebo, digite o que chega (o número que a janela de trade do Roblox mostra, já sem a taxa de ${Math.round(cfg.TAXA_ROBUX * 100)}%); o app não desconta de novo.</li>
    <li><b>Barra do veredito:</b> fica presa embaixo, acima da barra das telas, com a % na cor do veredito, o selo e a forma da trade. Aparece quando os dois lados têm algo. ${ir('aj-regua', 'Ver as réguas')}</li>
    <li><b>Motivos ▴:</b> toque na barra do veredito para abrir, logo acima dela, os motivos curtos (forma da trade, RAP, demanda, Robux, simulação) e, depois de uma linha fina, os alertas em vermelho e laranja, com "!". Outro toque fecha. O ganho em value não se repete ali: ele já está na barra. O painel sempre começa fechado.</li>
    <li><b>Régua da forma:</b> no upgrade (você dá mais itens e recebe menos, porém maiores), pagar até ${pct(-cfg.VEREDITO_UPGRADE_PCT[3])} a mais é ótimo e acima de ${pct(-cfg.VEREDITO_UPGRADE_PCT[1])} não vale. No downgrade (você recebe mais itens, porém menores), o normal é receber a mais: abaixo de +${pct(cfg.VEREDITO_DOWNGRADE_PCT[1])} não compensa e a partir de +${pct(cfg.VEREDITO_DOWNGRADE_PCT[2])} vale a pena.</li>
    <li><b>Limpar proposta:</b> pede dois toques.</li>
    <li><b>De olho:</b> com itens nos dois lados, "☆ Salvar" (ao lado do veredito) guarda a trade (até 20) e ela aparece na faixa "De olho" no topo, com o ganho de agora (value de hoje, ▲/▼ comparado ao de quando salvou) e o "era"; toque no cartão para abrir a trade aqui (o veredito já é o de hoje) e em "★ Salva" para tirar. Item do Dou que você não tem mais mostra "item saiu".</li>
    <li><b>OP:</b> fica na tela do item (toque no item): o OP para <b>dar</b>, quanto pagar a mais para pegar o item, e o OP para <b>pedir</b> (verde), quanto pedir a mais por ele, com o valor em Robux. Isso <b>não muda o veredito</b>.</li>
    <li><b>De onde vêm as vendas:</b> do que já está guardado no iPhone (a busca do Perfil guarda por ${cfg.CARTAO_LINHA_PAGINA_H}h). Ao abrir esta aba e ao adicionar um item, os que faltam são buscados por trás, um por vez e na frente da fila do Perfil; enquanto isso aparece "…/dia".</li>
    <li><b>Tirar um item:</b> o <b>✕</b> na própria linha tira na hora; por 6 segundos aparece <b>Desfazer</b>, acima da barra do veredito.</li>
    <li><b>Busca do + Adicionar:</b> RAP primeiro (azul-lilás) e Value depois; começa sempre em "Por RAP". No Recebo, o campo é <b>"Robux que chega"</b>: digite o número que a janela de trade do Roblox mostra para você (já sem a taxa); o app não desconta nada.</li>
    <li><b>Toque num item da proposta:</b> abre a tela do item; "Remover da proposta" também fica no fim dela. ${ir('aj-cartao', 'Ver a tela do item')}</li>
  </ul>

  <h3 id="aj-anuncios">Anúncios</h3>
  <ul class="aj-lista">
    <li><b>O que aparece:</b> anúncios recentes do Rolimon's com vantagem para você. Todo anúncio vira uma chance: o app ignora a tag e o pedido do dono e monta, com os seus itens e uma parte do que ele oferece, o seu upgrade ou o seu downgrade (fica o de melhor veredito, a partir de "Vale a pena"). Os que <b>pedem itens seus</b> (e você tem todos) mostram a trade exata do pedido e ficam na parte <b>Pedem seus itens</b>, logo abaixo dos Alvos. Anúncio só de Robux não entra.</li>
    <li><b>O que fica de fora:</b> ofertas com item projected, com demanda terrível ou com o RAP subindo mais de ${pct(cfg.ALERTA_RAP_24H_PCT)} em 24h. Seus itens em hold não entram. Trade com o mesmo item dos dois lados só aparece se você não perder value.</li>
    <li><b>Topo:</b> esta tela não tem título grande. Na primeira linha, o chip da conta (com duas contas, toque para trocar), a hora da busca ("Busca das 14:30") com quantos anúncios entraram embaixo, e o <b>↻</b>, que busca de novo. Na segunda, a forma da trade (com quantos anúncios cada uma tem). Na terceira, a <b>Ordem</b> à vista ("Ordem: Maior ganho ▾") e o botão <b>Filtrar</b>, que mostra o que está ativo (o item e/ou "dou 2 de 3") e abre uma folha com <b>Filtrar por item</b> (só os anúncios com aquele item seu) e <b>Itens para dar</b>. Em <b>Itens para dar</b> você desmarca o que não quer dar nas sugestões (um ovo de 200 Robux, por exemplo): o item some de todas, inclusive como add (no Perfil ele continua, com o conselho dele). A escolha fica salva no iPhone e vale também para as notificações da conta principal. Dentro da folha o chip mostra <b>"2 de 3 para dar"</b> enquanto houver algum desmarcado.</li>
    <li><b>Filtrar por item:</b> mostra só os anúncios em que esse item seu vai no Dou. Com um item escolhido, o botão Filtrar mostra o nome dele e, na folha, o chip mostra o item; o ✕ tira o filtro.</li>
    <li><b>Filtros ao abrir:</b> sempre começam em Todos, Maior ganho e sem item (o que você escolheu antes não fica guardado). Itens para dar continua salvo.</li>
    <li><b>Alvos:</b> itens que você quer (ex.: Frosty Fedora). Marque no botão <b>Marcar como alvo</b> da tela do item ou em Mais &gt; <b>Alvos</b>, que mostra a lista (vendas por dia, RAP e value; o ✕ tira; o toque abre a tela do item) e tem o <b>+ Adicionar</b>, que busca no catálogo pelo nome ou pela sigla. Trade com um alvo no <b>Recebo</b> vai para a parte <b>Alvos</b>, no topo da lista, e mostra a mira na foto do item e antes do nome. O alvo ganha da régua de giro: mesmo vermelho ou ainda sem vendas, a trade fica em Alvos. Os alvos ficam salvos no iPhone.</li>
    <li><b>Alvo com Robux:</b> todo anúncio que oferece um alvo aparece, mesmo que o alvo valha mais do que você tem. Se o app não montou uma trade com ele, faz a conta do alvo: os seus itens livres (até ${cfg.MAX_ITENS_POR_LADO}) que chegam mais perto, completados com Robux, e diz quantos <b>Robux colocar</b> (quem recebe fica com ${Math.round((1 - cfg.TAXA_ROBUX) * 100)}%, e eles não passam de metade do value dos itens) e quantos <b>faltam</b> no saldo salvo no Perfil. Se nem assim alcança, a linha diz <b>Ainda não alcança</b> e quanto falta de value; essas ficam depois das que alcançam. A linha leva o selo <b>Alvo</b>.</li>
    <li><b>Já abri:</b> o toque em <b>Abrir trade</b> marca o anúncio por ${cfg.ANUNCIO_JA_ABRI_DIAS || 4} dias: a linha ganha o selo "já abri", mas o cartão continua aberto e no lugar, para você lembrar o que mandar. Quando você fecha o cartão (ou abre outro), a linha fica apagada e desce para o fim da parte dela. O app só sabe que você tocou, não se mandou a trade. Se a pessoa repostar o mesmo anúncio, ele continua marcado. A marca fica salva no iPhone. Tocou por engano ou desistiu de mandar? Abra o cartão (ou a lista das pessoas) e toque em <b>✓ Aberta</b> e escolha <b>Desmarcar</b>.</li>
    <li><b>Sem repetidos:</b> a mesma pessoa repostando o mesmo anúncio (mesmos itens) aparece uma vez só, a mais recente. "Anúncios analisados" conta sem as repostagens.</li>
    <li><b>Trades iguais juntas:</b> quando pessoas diferentes têm a mesma sugestão (Dou e Recebo iguais), elas viram uma linha com "3 pessoas" no lugar do nome e o tempo da mais recente. O toque abre a lista das pessoas, cada uma com o próprio <b>Abrir trade</b>. Quem você já abriu fica apagado e no mesmo lugar enquanto a lista está aberta; ao fechar e abrir de novo, vai para o fim. O botão vira <b>✓ Aberta</b>: tocar nele mostra <b>Abrir de novo</b> e <b>Desmarcar</b>. A linha só fica "já abri" quando todas foram abertas.</li>
    <li><b>Linha fechada:</b> o jogador, a forma e há quanto tempo; à direita, a % e o veredito da abertura (a oferta que você manda). Embaixo, <b>Dou</b> e <b>Recebo</b> lado a lado (a % é do seu ponto de vista: "pago 2,1%" num upgrade, "ganho 9%", "perco 3%"), cada um com o value total em cima e as fotos com as <b>vendas por dia</b> de cada item embaixo ("2,6/d").</li>
    <li><b>Cores das vendas por dia (giro):</b> a régua junta as vendas com o value base do item (o value, ou o RAP sem value). <span class="pos">Verde</span> = gira bem: até ${num(gv[0])} de value com ${vv[0]} ou mais por dia; de ${num(gv[0])} a ${num(gv[1])}, ${vv[1]} ou mais; acima de ${num(gv[1])}, ${vv[2]} ou mais. <span class="neg">Vermelho</span> = trava: abaixo de ${num(gr)} com menos de ${dec(rv[0])} por dia; de ${num(gr)} para cima com menos de ${dec(rv[1])}. Cinza = o meio. "…" = as vendas ainda estão sendo buscadas, por trás e um item por vez; depois ficam guardadas por ${cfg.CARTAO_LINHA_PAGINA_H} h.</li>
    <li><b>Três partes (mais Alvos no topo):</b> <b>Boas para você</b> em cima; <b>Conferindo vendas</b> com os anúncios em que algum item do Recebo ainda não tem vendas (ela esvazia sozinha quando elas chegam); e <b>Outros</b>, fechada (toque em Mostrar), com os anúncios em que algum item do <b>Recebo</b> está vermelho. Item vermelho no Dou não conta: dar um item parado é bom para você. Dentro de cada parte vale a Ordem escolhida.</li>
    <li><b>A demanda adianta:</b> enquanto as vendas de um item do Recebo não chegam, demanda ${dvTxt} no Rolimon's já conta como vermelho (o anúncio vai para Outros). Quando as vendas chegam, são elas que decidem, e o anúncio pode voltar para Boas para você.</li>
    <li><b>Sinais de risco (bolinha laranja na foto):</b> <b>↑</b> num item que você dá = o Best está acima do RAP; o RAP deve subir e você estaria dando um item que vai valorizar. <b>↓</b> num item que você recebe = o value está ${pct(rp)} ou mais acima do maior entre RAP e Best; o value pode cair. Sem Best guardado, não aparece sinal. No cartão aberto o sinal vem escrito: <span class="warn">↑ valoriza</span> no Dou e <span class="warn">↓ pode cair</span> no Recebo.</li>
    <li><b>Cartão aberto:</b> o aviso quando o mesmo item está dos dois lados; Dou e Recebo com um item por linha (foto, nome, vendas por dia e demanda; à direita RAP (azul-lilás), Value, com "—" no item sem value, e Best); a caixa da oferta (%, diferença em value e veredito; "Vale muito a pena" vem mais forte que "Vale a pena") e o botão largo <b>Abrir trade</b>. Quando o Dou foi montado pelo app (o tracejado da linha), o título dele ganha o selo <b>sugerido</b>. Mostra só a abertura. O OP de cada item fica na tela do item.</li>
    <li><b>Lista longa:</b> a lista mostra ${cfg.ANUNCIOS_MAX_NA_LISTA || 40} linhas por vez; no fim, <b>Ver mais</b> mostra as próximas.</li>
    <li><b>Todos, Seu upgrade, Seu downgrade:</b> a forma da trade do seu lado. Seu upgrade: você dá vários itens e recebe 1. Seu downgrade: você dá 1 e recebe 2 ou 3. Vale para anúncios que pedem seus itens e para as sugestões; sidegrade e "por Robux" só aparecem em Todos. Em Todos cada anúncio aparece uma vez, na forma de melhor veredito; se a outra forma também serve (a partir de "Vale a pena"), ela entra no filtro dela, e por isso os números podem somar mais que Todos.</li>
    <li><b>Ordem:</b> maior ganho, mais recentes ou maior value recebido (ganho e value da abertura, o que aparece na linha).</li>
    <li><b>Toque num item do cartão aberto:</b> abre a tela do item, com as mudanças de RAP e value em 24h no fim. O "Ver no Rolimon's" fica embaixo dela. ${ir('aj-cartao', 'Ver a tela do item')}</li>
    <li><b>↻ (atualizar):</b> os anúncios são buscados ao abrir a aba (no máximo a cada ${cfg.ANUNCIOS_CACHE_MIN} min) e no ↻ (a cada 30 s), que avisa embaixo quantos anúncios novos chegaram. Os vistos ficam guardados por ${cfg.ANUNCIOS_GUARDAR_HORAS} h e podem já ter sido fechados.</li>
  </ul>

  <h3 id="aj-plano">Plano</h3>
  <p>Como fazer o inventário crescer, um assunto por vez: <b>Metas</b>, <b>Robux</b>, <b>Itens</b> e <b>Anúncios</b> (abre em Metas). Em cima, o value dos seus itens livres (sem hold e marcados em Itens para dar, nos Anúncios) e até quanto ele <b>pode chegar</b> com a melhor troca da aba; à direita, os Robux salvos no Perfil.</p>
  <ul class="aj-lista">
    <li><b>Ícones:</b> chamas = o item vende rápido (pela régua de giro); barrinhas = demanda; escudo = sem projected e sem value muito acima do RAP e do Best; triângulo = cuidado. Com 2 ou mais itens recebidos, vale o pior.</li>
    <li><b>Filtro do Plano (Metas, Robux e Itens):</b> itens com demanda ${(cfg.PLANO_DEMANDA_MIN != null ? cfg.PLANO_DEMANDA_MIN : 2) >= 3 ? 'Alta ou Incrível' : 'Normal para cima'} e giro verde ou médio (o vermelho sai). Item sem demanda no Rolimon's (sem value) também entra: a demanda é <b>estimada pelas vendas</b> (a mesma régua da tela do item) e tem de chegar a esse mínimo; o cartão avisa "Demanda estimada pelas vendas". Robux e Itens mostram até 5 trocas. Os de giro verde vêm primeiro, depois a demanda; os de giro médio vêm marcados com "giro médio". Quando nada passa em Robux (ou em Itens, com 1 item livre), aparecem em cinza as 3 trocas que fechariam com um pouco mais de Robux, com quanto falta.</li>
    <li><b>Metas:</b> itens pelo filtro acima, sem projected e sem value muito acima do RAP, valendo mais que a soma dos seus ${cfg.MAX_ITENS_POR_LADO} maiores itens livres (o limite por lado), até +${pct(cfg.ALVOS_META_MAX_PCT || 20)}. Na barra, a parte branca é o que você já tem e a listrada é o que os Robux cobrem. Quando dá para chegar com itens + Robux (a mesma conta do assunto Robux), o cartão mostra <b>1 troca</b> com os itens, os Robux, a % e a chance. "~3 trocas" é só quando não dá: uma estimativa de downgrades e o upgrade final.</li>
    <li><b>Robux:</b> um item um pouco acima do que você dá, com a diferença em Robux. <b>Chance boa</b>: você paga a partir de ${pct(cfg.ALVOS_UP_OP_MIN_PCT || 1)} a mais. <b>Chance baixa</b>: pede desconto de até ${pct(cfg.ALVOS_DESCONTO_PCT || 3)}. Quem recebe fica com ${Math.round((1 - cfg.TAXA_ROBUX) * 100)}% dos Robux, e eles não passam de metade do value dos seus itens.</li>
    <li><b>Itens:</b> upgrade (você dá de 2 a ${cfg.MAX_ITENS_POR_LADO} itens e paga de ${pct(cfg.ALVOS_UP_OP_MIN_PCT || 1)} a ${pct(cfg.ALVOS_UP_OP_MAX_PCT || 5)}) e downgrade (você dá 1 e recebe 2 ou 3, ganhando de ${pct(cfg.ALVOS_DOWN_MIN_PCT || 9.5)} a ${pct(cfg.ALVOS_DOWN_MAX_PCT || 12)}). Com <b>1 item livre</b> entram os downgrades e o <b>1 por 1</b>: o seu item + Robux (até o saldo do Perfil e até metade do value do seu item) por 1 item. O que chega ao outro (${Math.round((1 - cfg.TAXA_ROBUX) * 100)}% dos Robux) fica de ${pct(cfg.ALVOS_UP_OP_MIN_PCT || 1)} a ${pct(cfg.ALVOS_UP_OP_MAX_PCT || 5)} acima do value dele, com os Robux mínimos; a % do cartão conta os Robux cheios (a taxa sai do seu lado). Sem Robux quando o seu item sozinho já fica na faixa. Primeiro os que estão perto do meio do que os seus Robux alcançam.</li>
    <li><b>Anúncios:</b> primeiro os que oferecem um <b>Alvo</b> seu (com o selo e, se precisar, os Robux a colocar). Depois, os em que o que você recebe soma mais que o que dá e <b>todos</b> os itens recebidos são bons: giro não vermelho, demanda ${cfg.ALVOS_ANUNCIO_DEMANDA_MIN === 3 ? 'Alta ou Incrível' : 'Normal para cima'} e sem projected (o que você dá pode ser parado). Ganho acima de ${pct(cfg.ALVOS_DOWN_MAX_PCT || 12)} só com recebidos muito bons (giro verde e demanda Alta ou Incrível). Os de melhor qualidade vêm primeiro. É a mesma análise da aba Anúncios (se ainda não foram buscados, a busca começa aqui), com <b>Abrir trade</b>.</li>
    <li><b>O número grande:</b> verde = você ganha value; cinza = paga um pouco para subir de item. Toque num item para abrir a tela dele.</li>
    <li><b>Vendas por dia:</b> o catálogo não traz, então o app busca aos poucos: ${cfg.ALVOS_MAX_BUSCA || 4} itens por vez, com uma pausa, só no assunto aberto e até ${cfg.ALVOS_BUSCA_TETO || 40} por assunto em cada abertura (os já guardados não contam). Com 1 item livre, o 1 por 1 mais perto do meio da faixa é buscado primeiro. Deixe o assunto aberto: enquanto mostrar "buscando vendas (N de M)…", ainda está procurando.</li>
  </ul>

  <h3 id="aj-diario">Diário de trades</h3>
  <p>Abre por Mais &gt; <b>Diário de trades</b>, numa tela própria (só na sua conta principal). A cada consulta (painel e widget), o app compara os seus itens com os da vez anterior. Quando itens saem e outros entram, ele pergunta no topo do Perfil: <b>"Você fez esta trade?"</b>.</p>
  <ul class="aj-lista">
    <li><b>A pergunta:</b> no Perfil, uma faixa curta com as miniaturas do que saiu → do que entrou e a diferença pelo value de hoje. Responda "Sim, fiz" ou "Não foi trade" (os botões ficam na mesma ordem no Perfil e no Diário). Toque na faixa para ver os itens e, se quiser, colocar os Robux que você deu ou recebeu. Na tela do Diário a mesma pergunta aparece frente a frente (Dou | Recebo), com os Robux (Dou ou Recebo). Enquanto houver pergunta, o bloco do Diário no Mais mostra quantas esperam.</li>
    <li><b>Placar de lucro:</b> a faixa no topo do Diário soma, em cada trade do período, o value de hoje do que você recebeu menos o value de hoje do que deu (sem value, o RAP), inclusive nas trades à mão. O Robux entra como você digitou: o que caiu na conta (já sem a taxa) ou o que saiu dela. Os botões <b>7d</b>, <b>30d</b> e <b>Tudo</b> trocam o período, e o app lembra a escolha. O % é o lucro dividido pelo que você deu no período.</li>
    <li><b>Trade antiga:</b> o <b>+</b> ao lado do título do Diário abre uma tela para pôr à mão uma trade feita antes. Escolha a data, adicione os itens em Dou e Recebo (busca no catálogo, como no Avaliar) e os Robux. Cada item entra com o value de hoje; toque no número para pôr o value da época. Nessa trade o lucro usa os values que você deixou. Ela aparece na lista com "à mão" e se apaga como as outras. Se não der para salvar (por exemplo, o limite de 500 trades), a tela volta aberta com o que você digitou e o motivo.</li>
    <li><b>Lucro acumulado:</b> o gráfico soma as trades da mais antiga até hoje. Embaixo: a melhor e a pior trade, a média e quantas deram lucro.</li>
    <li><b>Por que ele pergunta:</b> o app não vê as suas trades de verdade (não tem login). Duas trades entre uma consulta e outra aparecem juntas, e compra ou venda também podem gerar pergunta.</li>
    <li><b>Trade vista em duas vezes:</b> às vezes o Rolimon's mostra o item saindo numa consulta e o novo chegando só na seguinte (ou no widget). O app guarda a metade sem par por até ${cfg.DIARIO_JANELA_H}h e junta as duas numa pergunta só, marcada "· 2 consultas". Se a pergunta ainda está aberta e chega um item atrasado, ele entra nela. Se a outra metade nunca chegar (venda, compra, presente), nada é perguntado.</li>
    <li>Cada trade aparece frente a frente (Dou | Recebo) com a data, os Robux e o lucro. Toque numa trade para apagá-la (o segundo toque confirma).</li>
  </ul>

  <h3 id="aj-notif">Notificações</h3>
  <p>Quando o widget atualiza, o app pode mandar <b>uma notificação-resumo</b>, <b>só sobre os seus itens</b>. Há duas exceções para os itens marcados como <b>Alvo</b>: um aviso quando o value do Rolimon's de um alvo sobe ou cai, e um aviso quando um anúncio recente oferece um alvo numa trade que fecha com os seus itens livres (mais Robux, até o saldo salvo no Perfil). Se ainda não alcança, não avisa. O mesmo aviso não se repete, e das ${cfg.SILENCIO_INICIO_H}h às ${cfg.SILENCIO_FIM_H}h fica em silêncio. Como depende do widget, o aviso pode atrasar: quem decide a hora é o iOS.</p>
  <p>Avisa quando: um anúncio <b>pede item seu</b> e a trade é "Vale muito"; um item seu <b>dispara</b> (RAP +${cfg.DISPARO_RAP_ALTA_PCT}% em 24 h, value ou demanda subiu, virou projected); um item seu <b>cai forte</b> (RAP −${cfg.DISPARO_RAP_QUEDA_PCT}% em 24 h ou value caiu); ou um item <b>sai do hold</b>. As sugestões de anúncios com itens aleatórios <b>não</b> avisam: ficam só na aba Anúncios.</p>
  <p>Para não avisar demais, são no máximo <b>${cfg.NOTIF_MAX_DIA} notificações de anúncio e de alvo por dia</b> (os avisos de item seu e os alertas de risco não contam). O aviso de anúncio só entra se:</p>
  <ul class="aj-lista">
    <li><b>Anúncio que pede itens seus:</b> seu upgrade ou seu downgrade, só no "Vale muito".</li>
    <li><b>Itens para dar:</b> o item que você desmarcou nos Anúncios não entra em nenhum aviso de anúncio. Os alertas de risco valem para todos os seus itens.</li>
    <li><b>Mesmo número de itens dos dois lados</b> (1 por 1): não avisa.</li>
    <li><b>Só item que gira:</b> o item de maior value que você recebe precisa ter pelo menos 1 venda por dia. O widget usa as vendas que o painel já guardou; sem elas, usa a demanda do Rolimon's (Normal ou melhor). Sem nenhum dos dois, não avisa.</li>
  </ul>
  <p>A notificação mostra o que você dá → o que recebe e, embaixo, a % e o giro (ex.: "ganho 13% · gira (4,5/dia)" ou, num upgrade em que você paga, "pago 2,1% · gira (4,5/dia)").</p>

  <h3 id="aj-widget">Widget</h3>
  <p>Há os tamanhos pequeno, médio e grande. O <b>pequeno</b> mostra o value total e as fotos dos seus 4 maiores itens, cada uma com o valor do item. O <b>médio</b> mostra o value total e uma ficha para cada um dos 4 maiores itens, com o valor, a variação de 24h, a demanda, as vendas por dia e o Best Price. O <b>grande</b> mostra os totais, até ${cfg.WIDGET_MAX_ITENS_GRANDE} itens, os alertas e as mudanças. O widget pede para atualizar a cada ${cfg.WIDGET_ATUALIZAR_MIN} min, mas quem decide a hora é o iOS.</p>
  <p>Os três tamanhos têm o mesmo desenho, sempre em preto (OLED): o <b>RAP</b> grande no topo, com quanto mudou em 24h, e uma lista dos seus maiores itens com as colunas <b>RAP</b>, <b>Value</b> e <b>24h</b> (a variação do RAP do item). A coluna Value só aparece quando algum dos seus itens tem value; o pequeno mostra só RAP e 24h. O campo <b>Parameter</b> do widget não é mais usado.</p>
  <p>Item em hold aparece com a foto apagada e um cadeado, e no médio e no grande leva só a etiqueta lilás <b>hold</b>, sem contagem de tempo.</p>

  <h3 id="aj-diag">Diagnóstico</h3>
  <p>Em Mais &gt; Diagnóstico (com a versão do app). Se algo der errado, abra, copie o texto e mande para quem cuida do app.</p>
  ${subir()}
</section>`;
}

function capitulo5() {
  return `<section class="aj-cap" id="aj-cap5">
  <div class="aj-cab"><span class="aj-eb">Capítulo 5</span><h2>Segurança: golpes comuns</h2></div>
  <p>Trade de Limited atrai golpista. Quase todo golpe usa a mesma coisa: <b>pressa</b> e algo <b>fora da janela oficial de trade</b> do Roblox.</p>
  <dl class="aj-armas" id="aj-golpes">
    <div><dt><span class="tag neg">Site falso de values</span></dt><dd>Mandam um link de um "Rolimon's" copiado, com o item deles valendo muito mais. Digite você mesmo o endereço do site de values; nunca use link recebido em chat ou DM.</dd></div>
    <div><dt><span class="tag neg">"Vai você primeiro"</span></dt><dd>Pedem que você mande o seu item primeiro ou que a trade seja "em duas partes". A segunda parte nunca chega. Por isso os traders dizem <b>NGF</b> (não vou primeiro).</dd></div>
    <div><dt><span class="tag neg">Middleman falso</span></dt><dd>Alguém se passa por um intermediário conhecido, com o username com uma letra trocada, a foto copiada e prints falsos de "vouch".</dd></div>
    <div><dt><span class="tag neg">Link de "verificar inventário"</span></dt><dd>Pedem para você entrar num site para "confirmar a trade". Ele rouba a sua senha ou o acesso da conta e esvazia o inventário. O único lugar para fazer login é o roblox.com.</dd></div>
  </dl>
  <ul class="aj-lista">
    <li><b>Faça trade só pela janela oficial do Roblox.</b> Os itens só trocam de dono quando a proposta é aceita lá.</li>
    <li><b>O Roblox não devolve</b> nada perdido em acordo feito por fora.</li>
    <li><b>Este app nunca pede senha</b> nem login. Ele só lê dados públicos.</li>
  </ul>
  <div class="aj-dica"><b>Regra de ouro:</b> se alguém tem muita pressa ou a proposta é boa demais para ser verdade, pare e confira com calma.</div>
  ${subir()}
</section>`;
}

function glossario() {
  const termos = [
    ['Adds', 'Item extra colocado para equilibrar uma troca quase igual.'],
    ['Any', 'Tag de anúncio: o dono aceita qualquer coisa.'],
    ['Demanda', 'O quanto as pessoas procuram o item, de Terrível a Incrível.'],
    ['Downgrade', 'Você dá 1 item grande e recebe vários menores. O outro costuma pagar a mais.'],
    ['Hold', 'Item travado, que não pode ser trocado: 2 dias depois de uma trade, 7 dias depois de comprar no catálogo do Roblox.'],
    ['Hyped', 'Item na moda: o preço pode cair quando a moda passar.'],
    ['Limited', 'Item que saiu da loja do Roblox e só passa de mão em mão.'],
    ['Overpay (OP)', 'O extra que um lado paga, em value.'],
    ['Projected', 'Item com RAP inflado de propósito. Nunca aceite pelo RAP.'],
    ['RAP', 'Média das vendas recentes, calculada pelo Roblox.'],
    ['Rare', "Item com até 100 cópias existentes (critério do Rolimon's)."],
    ['Serial', 'O número da sua cópia (#318).'],
    ['Sidegrade', 'Mesmo número de itens dos dois lados.'],
    ['Tendência', 'Para onde o preço anda: subindo, estável, caindo.'],
    ['Trade Ad', "Anúncio no Rolimon's dizendo o que alguém oferece e o que quer."],
    ['Upgrade', 'Você dá vários itens e recebe menos, porém maiores. Você costuma pagar a mais.'],
    ['Value', "Quanto a comunidade diz que o item vale (Rolimon's)."],
    ['Value base', 'O número do app: o value; sem value, o RAP.'],
    ['Veredito', 'A segunda opinião do app: de "Não vale de jeito nenhum" a "Vale muito a pena", ou "Cuidado".'],
  ];
  // Gírias e siglas que aparecem nos chats, anúncios e grupos de trade.
  const girias = [
    ['W / F / L', 'Win, Fair, Loss: ganhou, justa ou perdeu. "W or L?" quer dizer "essa trade é boa?". O Avaliar mostra a letra ao lado do veredito.'],
    ['OP', 'Overpay: o extra pago acima do value, geralmente em % ("10% OP").'],
    ['Lowball', 'Oferta bem abaixo do value, esperando que você não perceba.'],
    ['Adds', 'Robux ou itens pequenos colocados para fechar a conta ("minha Valk pela sua + 5k adds").'],
    ['UG / UPG · DG', 'Upgrade e downgrade.'],
    ['LF / FT', 'Looking for (procuro) e For trade (troco), usados nos anúncios.'],
    ['NFT', 'Not for trade: o dono não troca esse item.'],
    ['A/C · A/D', 'Accept or counter (aceita ou faz contraproposta) · Accept or decline (aceita ou recusa).'],
    ['NGF', 'Not going first: "não vou primeiro". Proteção contra golpe.'],
    ['MM', 'Middleman: intermediário que segura os itens. Cuidado: há muitos falsos.'],
    ['PC', 'Price check: pedir para avaliarem quanto vale um item.'],
    ['Value item', "Item que tem value no Rolimon's (só cerca de 1 em cada 5 limiteds tem)."],
    ['RAP item', 'Item sem value, negociado pelo RAP. Conta menos segura.'],
    ['Hoard', 'Uma pessoa segurando muitas cópias para subir o preço.'],
    ['Termed', 'Conta banida; os itens dela saem de circulação.'],
    ['Sharking', 'Se aproveitar de quem não conhece os values, com lowball em iniciante.'],
    ['Sniping', 'Comprar no Marketplace logo que alguém anuncia barato.'],
    ['Sigla', "Apelido curto do item, como DC (Domino Crown) ou BV (Blackvalk). O Rolimon's tem uma para cada item; a busca do Avaliar aceita."],
  ];
  const lista = (l) => '<dl class="aj-glos">' + l.map((t) => '<div><dt>' + esc(t[0]) + '</dt><dd>' + esc(t[1]) + '</dd></div>').join('') + '</dl>';
  return `<section class="aj-cap" id="aj-glossario">
  <div class="aj-cab"><span class="aj-eb">Consulta</span><h2>Glossário</h2></div>
  ${lista(termos)}
  <h3 id="aj-girias">Gírias e siglas dos traders</h3>
  <p>Você vai ver essas palavras nos anúncios, nos chats e nos grupos de trade.</p>
  ${lista(girias)}
  ${subir()}
</section>`;
}

function perguntas(cfg) {
  const ru = cfg.VEREDITO_UPGRADE_PCT;
  const taxa = Math.round(cfg.TAXA_ROBUX * 100);
  const q = [
    ['Upgrade quer dizer que eu ganho?', 'Não. Upgrade só diz que você dá mais itens e recebe menos. Quem faz upgrade costuma até pagar um pouco a mais.', 'aj-cap2', 'Ver no capítulo 2'],
    ['Como eu evoluo o meu inventário?', 'Alternando upgrade com pouco OP e downgrade pedindo mais OP, com calma e só com itens de boa demanda.', 'aj-escada', 'Ver a escadinha'],
    ['A trade parece ótima. Aceito logo?', "Antes, confira a demanda e quantas vendas o item tem no Rolimon's.", 'aj-calma', 'Ver o que conferir'],
    ['Paguei 4% a mais num upgrade. Fiz besteira?', 'Não: num upgrade, pagar até ' + pct(ru[3]) + ' a mais é ótimo, desde que o item que você recebeu tenha boa demanda.', 'aj-regua', 'Ver as réguas'],
    ['O anúncio diz "downgrade", mas o app mostra "seu upgrade". Está errado?', 'Não. A tag é do dono do anúncio; o app mostra a trade do seu lado.', 'aj-tags', 'Ver a explicação'],
    ['Por que o app ignora o RAP no veredito?', 'Porque o RAP chega atrasado e pode ser manipulado. Ele aparece como informação; quem decide é o value.', 'aj-cap1', 'Ver no capítulo 1'],
    ['Recebi 1.000 Robux, mas a conta mostra ' + num(Math.floor(1000 * (1 - cfg.TAXA_ROBUX))) + '. Por quê?', 'O Roblox fica com ' + taxa + '% dos Robux de quem recebe. Nos Anúncios o app já mostra o que sobra; no Avaliar, digite o que chega.', 'aj-robux', 'Ver no capítulo 1'],
    ['Por que não consigo colocar um item meu na trade?', 'Ele deve estar em hold (2 dias depois de uma trade, 7 dias depois de comprar no catálogo) ou é um UGC, que só pode ser revendido, não trocado.', 'aj-regras', 'Ver as regras'],
    ['O que quer dizer "W or L?"', 'É "essa trade é boa?". W = ganhou, F = justa, L = perdeu. O Avaliar mostra a letra ao lado do veredito.', 'aj-girias', 'Ver as gírias'],
    ['Pediram para eu mandar primeiro ou entrar num site para "verificar". E agora?', 'Não faça. Isso é golpe. Trade só pela janela oficial do Roblox, e login só no roblox.com.', 'aj-cap5', 'Ver os golpes comuns'],
    ['Item raro sempre vale a pena?', 'Não. Raridade sem procura também trava. Olhe a demanda e se as pessoas trocam esse item.', 'aj-liquidez', 'Ver o que gira e o que trava'],
    ['Para que serve o botão Caçar donos?', 'O botão só existe na tela do item (toque num item para abrir). Toque nele e abre uma fila, um dono por vez. A lista dos donos Premium vem de 1 pedido só (a página do item no Rolimon\'s), então aparece na hora. A fila só mostra "pessoas boas": Premium, que pegaram o item há até 90 dias e estão "ativos": mexeram no item há até 30 dias OU aparecem nos anúncios recentes do Rolimon\'s (quem só mexeu entre 31 e 90 dias e não anuncia é "parado" e fica de fora). A ordem é: quem OFERECE este item em um anúncio primeiro, depois os outros anunciantes, depois quem mexeu no item mais recente. Nada disso gasta pedido por dono; contas oficiais (Roblox) nem entram. A busca segue sozinha até achar 30 donos aprovados: o contador "achados X/30" sobe na hora e o primeiro bom aparece logo. Os inventários lidos ficam guardados por 6 horas. Se a fila acabar antes de 30, a busca termina e diz quantos achou. Ficam de fora também quem você já mandou (por ' + (cfg.ANUNCIO_JA_ABRI_DIAS || 4) + ' dias) e quem pegou o item há menos de 2 dias (ainda em hold). Dono sem trade boa é pulado sozinho: você só vê donos com trade pronta. O upgrade usa só os seus itens (sem pedido); para o downgrade o app lê o inventário só do dono da tela e do próximo, no máximo 15 pedidos por minuto. Se o Rolimon\'s bloquear por excesso de pedidos, a busca para, mostra quanto falta (5, depois 15, depois 30 minutos) e volta sozinha, sem perder a fila; o botão Tentar agora força uma nova tentativa. Não há botão de "continuar procurando" nem de afrouxar filtros: a busca segue sozinha. O app não filtra conta banida (o Roblox não informa isso de forma confiável). A trade sugerida fica no topo: um downgrade seu (dá 1, recebe 2 ou 3 peças que ELE tem, somando de +9,5% a +12%, só itens seguros) e, se não fechar com o inventário dele, um upgrade (dá itens seus por 1 e paga de 1% a 5%). Se nenhum dono servir, aparece "Nenhum dono com trade boa agora". Em Abrir trade o Roblox abre e você manda a trade na mão (o app não manda nada). Ao tocar em Abrir trade, a pessoa fica marcada e a tela diz "Trade aberta e marcada": o app só sabe que você abriu, não que mandou. Se não mandou, toque em Não mandei: a marca sai e a pessoa continua na fila. Se mandou, toque em Mandei, próximo. O Robux sugerido sai do saldo do cartão Robux para trade, no Perfil (Editar): o dono fica com 70% e o add nunca passa de metade do valor que você dá.', null, null],
    ['O app garante lucro?', 'Não. Ele dá uma segunda opinião com regras práticas da comunidade. A decisão é sempre sua.', null, null],
  ];
  return `<section class="aj-cap" id="aj-faq">
  <div class="aj-cab"><span class="aj-eb">Consulta</span><h2>Perguntas rápidas</h2></div>
  <div class="aj-faq">${q.map((x) => '<details><summary>' + esc(x[0]) + '</summary><p>' + esc(x[1]) + (x[2] ? ' ' + ir(x[2], x[3]) : '') + '</p></details>').join('')}</div>
  ${subir()}
</section>`;
}

module.exports = { capitulo4, capitulo5, glossario, perguntas };
