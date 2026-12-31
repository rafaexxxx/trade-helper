// Ajuda: capitulos 4 e 5, glossario e perguntas rapidas. Parte de ajuda.js (v8.3.5).
const { esc, pct, num, dec, ir, subir } = require('ajuda-base');

function capitulo4(cfg) {
  // v7.7: régua de giro e sinal de risco dos Anúncios (padrões se o config.js for antigo).
  const gv = cfg.ANUNCIO_GIRO_VERDE_ATE || [5000, 15000];
  const vv = (cfg.ANUNCIO_GIRO_VERDE_VENDAS || [3, 2, 1]).map((x) => dec(x));
  const gr = cfg.ANUNCIO_GIRO_VERMELHO_VALUE != null ? cfg.ANUNCIO_GIRO_VERMELHO_VALUE : 20000;
  const rv = cfg.ANUNCIO_GIRO_VERMELHO_VENDAS || [1, 0.3];
  const rp = cfg.ANUNCIO_RISCO_VALUE_PCT != null ? cfg.ANUNCIO_RISCO_VALUE_PCT : 15;
  const fica = Math.round((1 - cfg.TAXA_ROBUX) * 100);
  // A mesma faixa da tela do item, do Plano, dos Anúncios e do Caçar donos.
  const opDar = pct(cfg.ALVOS_UP_OP_MIN_PCT || 1) + ' a ' + pct(cfg.ALVOS_UP_OP_MAX_PCT || 5);
  const opPedir = pct(cfg.ALVOS_DOWN_MIN_PCT || 9.5) + ' a ' + pct(cfg.ALVOS_DOWN_MAX_PCT || 12);
  return `<section class="aj-cap" id="aj-cap4">
  <div class="aj-cab"><span class="aj-eb">Capítulo 4</span><h2>Como usar o app</h2></div>
  <div class="aj-dica"><b>O app só lê.</b> Ele não faz login, não envia trades e não mexe na sua conta. Os botões "Abrir trade" e "Ver no Rolimon's" só abrem o site.</div>

  <h3 id="aj-nav">Menu de baixo</h3>
  <ul class="aj-lista">
    <li><b>Início:</b> o que espera a sua resposta, como a pergunta do Diário.</li>
    <li><b>Itens:</b> <b>Tenho</b> e <b>Metas</b> (os alvos, itens que você quer).</li>
    <li><b>Trades:</b> <b>Avaliar</b>, <b>Ideias</b> e <b>Diário</b>.</li>
    <li><b>Anúncios:</b> trades que outros jogadores postaram.</li>
    <li><b>Ajustes:</b> esta Ajuda e o Diagnóstico. Com o teclado aberto, o menu se esconde.</li>
    <li><b>Abertura rápida:</b> o app abre na hora com os últimos dados guardados (de até 24h) e busca os novos por trás; o ↻ gira enquanto isso. Se algo mudou, a tela troca sozinha ou, se você já estiver usando, aparece o botão <b>Dados novos · tocar para ver</b>.</li>
    <li><b>Fechar:</b> telas cheias (item, Diário, Ajuda) fecham no <b>‹ Voltar</b> embaixo; as janelas (Filtrar, Resumo, busca) fecham no <b>✕</b> ou tocando fora.</li>
  </ul>

  <h3 id="aj-inv">Itens</h3>
  <p>Em cima, o seu total; embaixo, os seus itens, 3 por linha.</p>
  <ul class="aj-lista">
    <li><b>Topo:</b> a hora dos dados, o seu nome e o <b>↻</b>, que busca tudo de novo. Hora em vermelho com "!" = dados antigos (não deu para atualizar). Embaixo, a sua skin e três blocos: o <b>RAP</b> total, com quanto mudou em 24h; o <b>Value</b> total (item sem value entra pelo RAP); e quantos itens você tem e quantos estão em hold.</li>
    <li><b>Resumo:</b> toque para ver, em 5 segundos, se você ganhou ou perdeu: a <b>frase</b> ("Seu inventário subiu 1.234 em 24h · 1 alerta"), <b>Quanto vale</b>, <b>Atenção</b> (projected, disparado ou Best abaixo do RAP, com o que fazer), <b>Em hold</b> e <b>o que mudou</b> desde a última vez que você abriu. A bolinha no botão avisa que algo mudou. O que não tem dado não aparece.</li>
    <li><b>Robux para trade:</b> quanto você quer usar em trades. Toque no lápis para mudar. As Ideias, os Alvos e o Caçar donos usam esse número.</li>
    <li><b>Cartão do item:</b> foto, nome, demanda, <b>RAP</b> (o número grande), <b>Vendas</b> por dia, <b>Best</b> e, quando tem, <b>Value</b>. "…" = buscando; "—" = sem dado.</li>
    <li><b>Selo na foto:</b> quanto o RAP mudou em 24h (▲ ou ▼). Item disparando mostra o selo verde no lugar (ex.: ▲ 52% RAP).</li>
    <li><b>Sinais na foto:</b> cadeado lilás = em hold (a foto fica apagada); "!" = alerta, que você lê tocando no item. ${ir('aj-sinais', 'Ver cores e sinais')}</li>
    <li><b>Vendas por dia:</b> a média de 30 dias, com a régua de giro dos Anúncios: verde gira bem, cinza é o meio, vermelho trava.</li>
    <li><b>Best:</b> o menor preço à venda agora. Fica <b>roxo e com ▲</b> quando está acima do RAP: vale esperar o RAP subir.</li>
    <li><b>De onde vêm:</b> Vendas e Best são buscados por trás, um item por vez, do mais valioso para o menos. Ficam guardados no iPhone: as vendas por ${cfg.CARTAO_LINHA_PAGINA_H}h (Rolimon's) e o Best por ${cfg.CARTAO_LINHA_BEST_MIN} min (Roblox).</li>
    <li><b>Ordem</b> (com 2 itens ou mais): <b>Por RAP</b> ou <b>Por value</b>. Tocar no botão aceso inverte: <b>↓</b> = maior primeiro, <b>↑</b> = menor primeiro. Sempre começa em Por RAP ↓. Por value, os itens sem value vão para o fim. Ao lado, quando houver, <b>"1 aviso"</b> mostra os avisos gerais.</li>
    <li><b>Toque no item:</b> abre a tela dele, com o conselho, os alertas e as mudanças em 24h. ${ir('aj-cartao', 'Ver a tela do item')}</li>
  </ul>

  <h3 id="aj-cartao">Tela do item</h3>
  <p>Abre ao tocar num item em qualquer tela. Em cima ficam a foto, o nome e o botão <b>Marcar alvo</b>; logo abaixo, o <b>conselho</b> com o motivo e os números da decisão: <b>vendas por dia</b>, <b>RAP</b>, <b>Value</b> e <b>Best</b>. Depois vêm o gráfico e a lista. Os dados vêm da página do item no Rolimon's, guardada por ${cfg.CARTAO_CACHE_MIN} min. Se a busca falhar, aparece <b>Tentar de novo</b>.</p>
  <ul class="aj-lista">
    <li><b>Conselho do seu item:</b> <b>Travado</b>, <b>Segurar</b>, <b>Passar adiante</b>, <b>Descer</b> ou <b>Juntar</b>. ${ir('aj-conselho', 'Ver os conselhos')}</li>
    <li><b>Item que você não tem:</b> <b>Bom de pegar</b> (gira bem e tem demanda), <b>Dá para pegar</b> (no meio: só com a conta boa) ou <b>Evitar</b> (projected, vende pouco ou value bem acima do RAP e do Best). Sem dado de vendas, não há palpite.</li>
    <li><b>Gráfico:</b> o RAP dos últimos ${cfg.CARTAO_DIAS} dias, com 1 ponto por dia. Embaixo: o maior, o menor, o de hoje e quanto mudou.</li>
    <li><b>OP para dar:</b> quanto pagar a mais para <b>pegar</b> este item (o seu upgrade): ${opDar}.</li>
    <li><b>OP para pedir:</b> quanto pedir a mais quando você <b>dá</b> este item (o seu downgrade): ${opPedir}. São as mesmas faixas das Ideias.</li>
    <li><b>Ajuste pela demanda:</b> item disputado pede OP maior; item parado, menor. Terrível ×0,6, Baixa ×0,8, Normal ×1, Alta ×1,2 e Incrível ×1,4. O OP para dar nunca fica abaixo de ${pct(cfg.ALVOS_UP_OP_MIN_PCT || 1)}. A conta usa o value (sem value, o RAP).</li>
    <li><b>RAP se vender no Best:</b> o RAP se alguém comprar pelo menor preço de agora. O Roblox move o RAP 1/10 do caminho até o preço da venda.</li>
    <li><b>Demanda:</b> a do Rolimon's. Item sem value não tem demanda lá; nesse caso, ela é <b>estimada pelas vendas</b>: ${dec(cfg.CARTAO_DEMANDA_VENDAS[3])} ou mais por dia = Incrível, ${dec(cfg.CARTAO_DEMANDA_VENDAS[2])} ou mais = Alta, ${dec(cfg.CARTAO_DEMANDA_VENDAS[1])} ou mais = Normal, ${dec(cfg.CARTAO_DEMANDA_VENDAS[0])} ou mais = Baixa, menos = Terrível.</li>
    <li><b>Caçar donos:</b> procura donos Premium do item com uma trade pronta. ${ir('aj-faq', 'Ver nas Perguntas rápidas')}</li>
  </ul>

  <h3 id="aj-avaliar">Avaliar trade</h3>
  <ul class="aj-lista">
    <li><b>Dou à esquerda, Recebo à direita:</b> cada lado tem o total em value no topo (e o RAP total embaixo), até ${cfg.MAX_ITENS_POR_LADO} itens, "+ Adicionar" e o campo de Robux. Item sem value entra pelo RAP.</li>
    <li><b>+ Adicionar no Dou:</b> escolha itens do seu inventário. Também dá para pegar do catálogo; aí a trade vira uma simulação.</li>
    <li><b>+ Adicionar no Recebo:</b> busque pelo nome ou pela sigla. Antes de digitar, o app já sugere itens bons perto do que falta para igualar o Dou.</li>
    <li><b>Robux:</b> no Dou, o que você coloca. No Recebo, <b>o que chega</b>: o número que a janela de trade do Roblox mostra, já sem a taxa de ${Math.round(cfg.TAXA_ROBUX * 100)}%. O app não desconta de novo.</li>
    <li><b>Barra do veredito:</b> fica presa embaixo, com a %, o veredito e a forma da trade. O número na bolinha é quantos alertas há. ${ir('aj-regua', 'Ver as réguas')}</li>
    <li><b>Motivos:</b> toque na barra para ler os motivos e os alertas (projected, demanda ruim, vende pouco, value que pode cair, boa demais para ser verdade). Outro toque fecha.</li>
    <li><b>Para valer a pena:</b> quando a trade não chega a "Vale a pena", aparecem saídas prontas: pedir Robux, pedir mais um item, pôr menos Robux ou tirar um item seu. O toque já faz a mudança (em "mais um item", abre a busca no valor certo). No "Cuidado" elas não aparecem: resolva o alerta antes.</li>
    <li><b>Régua da forma:</b> no upgrade (você dá mais itens e recebe menos, porém maiores), pagar até ${pct(-cfg.VEREDITO_UPGRADE_PCT[3])} a mais é ótimo e acima de ${pct(-cfg.VEREDITO_UPGRADE_PCT[1])} não vale. No downgrade, o normal é receber a mais: abaixo de +${pct(cfg.VEREDITO_DOWNGRADE_PCT[1])} não compensa e a partir de +${pct(cfg.VEREDITO_DOWNGRADE_PCT[2])} vale a pena. Item + Robux por 1 item maior também conta como upgrade.</li>
    <li><b>De olho:</b> "☆ Salvar" guarda a trade (até 20) na faixa do topo, com o ganho de agora e o de quando salvou. Toque no cartão para abrir a trade e em "★ Salva" para tirar. "item saiu" = você não tem mais um item do Dou.</li>
    <li><b>Tirar um item:</b> o <b>✕</b> tira na hora; por 5 segundos aparece <b>Desfazer</b>. "Limpar proposta" pede dois toques.</li>
    <li><b>Toque num item:</b> abre a tela dele, com o OP para dar e para pedir. ${ir('aj-cartao', 'Ver a tela do item')}</li>
  </ul>

  <h3 id="aj-anuncios">Anúncios</h3>
  <ul class="aj-lista">
    <li><b>O que aparece:</b> anúncios recentes do Rolimon's com vantagem para você. Todo anúncio vira uma chance: o app ignora a tag e monta, com os seus itens e uma parte do que o dono oferece, o seu melhor upgrade ou downgrade (a partir de "Vale a pena"). Os que <b>pedem itens seus</b> mostram a trade exata do pedido.</li>
    <li><b>O que fica de fora:</b> ofertas com item projected, com demanda terrível ou com o RAP subindo mais de ${pct(cfg.ALERTA_RAP_24H_PCT)} em 24h, e anúncio só de Robux. Seus itens em hold não entram.</li>
    <li><b>Topo:</b> a forma da trade (Todos, Upgrade, Downgrade, do seu lado); a ordem (maior ganho, mais recentes ou maior value recebido), o <b>Filtrar</b> e o <b>↻</b>; embaixo, a hora da busca e quantos anúncios entraram. Sempre abre em Todos, Maior ganho e sem item.</li>
    <li><b>Filtrar por item:</b> só os anúncios em que aquele item seu vai no Dou. O ✕ tira o filtro.</li>
    <li><b>Itens para dar:</b> desmarque o que não quer dar (um ovo de 200 Robux, por exemplo). Ele some das sugestões, das Ideias e das notificações de anúncio. A escolha fica salva.</li>
    <li><b>Partes da lista:</b> <b>Do aviso</b> (o anúncio da notificação que você tocou), <b>Alvos</b>, <b>Pedem seus itens</b>, <b>Boas para você</b> e <b>Conferindo vendas</b> (ainda sem as vendas de um item; esvazia sozinha).</li>
    <li><b>Nota do item:</b> cada item que você <b>recebe</b> ganha ou perde pontos pelas vendas por dia (conforme o preço), pela demanda, pela <b>fama</b> (quanta gente pede o item nos anúncios), por estar subindo ou caindo e pelo value muito acima do RAP e do Best. Nota negativa em algum deles = a trade <b>não aparece</b>, aqui e nas Ideias. Sem as vendas, o app espera antes de julgar. Item ruim no Dou não conta: dar um item parado é bom para você.</li>
    <li><b>Linha fechada:</b> o jogador, a forma e há quanto tempo; <b>Dou</b> e <b>Recebo</b> com o value total, as fotos e as <b>vendas por dia</b>; e o bloco da %, na cor do veredito: verde vale a pena, neutro é justa, laranja pede cuidado e vermelho não vale. Dou tracejado = montado pelo app.</li>
    <li><b>Cartão aberto:</b> embaixo da trade, <b>Abrir trade</b>, <b>Fechar</b> e <b>Próximo anúncio</b> (abre o seguinte ainda não aberto); depois, RAP, Value e Best de cada item (toque para abrir a tela dele). O toque no nome, em cima, também fecha.</li>
    <li><b>Abrir trade:</b> copia a colinha (o que dar e o que receber), abre o Roblox e marca o anúncio por ${cfg.ANUNCIO_JA_ABRI_DIAS || 4} dias. Ao fechar o cartão, ele fica <b>compacto</b>, com "✓ Aberta", e desce para o fim da parte dele. O app só sabe que você abriu, não se mandou. Abriu por engano? No cartão, toque em <b>✓ Aberta</b> e em <b>Desmarcar</b>.</li>
    <li><b>Sem repetidos:</b> a mesma pessoa repostando o mesmo anúncio aparece uma vez só. Pessoas diferentes com a mesma trade viram um cartão ("3 pessoas"). Aberto, ele mostra a <b>pessoa da vez</b>: cada <b>Abrir trade</b> passa sozinho para a próxima, sem mover a tela. Toque num nome para escolher outra.</li>
    <li><b>Cores das vendas por dia (giro):</b> a régua junta as vendas com o value do item (ou o RAP, sem value). <span class="pos">Verde</span> = gira bem: até ${num(gv[0])} de value com ${vv[0]} ou mais por dia; de ${num(gv[0])} a ${num(gv[1])}, ${vv[1]} ou mais; acima de ${num(gv[1])}, ${vv[2]} ou mais. <span class="neg">Vermelho</span> = trava: abaixo de ${num(gr)} com menos de ${dec(rv[0])} por dia; de ${num(gr)} para cima com menos de ${dec(rv[1])}. Cinza = o meio. A cor só mostra o giro; quem esconde a trade é a nota do item.</li>
    <li><b>Sinais de risco (bolinha laranja na foto):</b> <b>↑</b> num item que você dá = o Best está acima do RAP; você daria um item que vai valorizar. <b>↓</b> num item que você recebe = o value está ${pct(rp)} ou mais acima do RAP e do Best; ele pode cair.</li>
    <li><b>Alvos:</b> itens que você quer. Marque na tela do item ou em Itens &gt; <b>Metas</b>, no <b>+ Adicionar</b>. Todo anúncio que oferece um alvo aparece, mesmo com a nota ruim.</li>
    <li><b>Alvo com Robux:</b> quando os seus itens não bastam, o app diz quantos <b>Robux colocar</b> (no máximo metade do RAP dos itens; quem recebe fica com ${fica}%) e quantos <b>faltam</b> no saldo salvo em Itens. Se nem assim dá, a linha diz <b>Ainda não alcança</b>.</li>
    <li><b>Atualizar:</b> os anúncios são buscados ao abrir a aba (no máximo a cada ${cfg.ANUNCIOS_CACHE_MIN} min) e no ↻ (a cada 30 s), que diz quantos novos chegaram. Ficam guardados por ${cfg.ANUNCIOS_GUARDAR_HORAS}h e podem já ter sido fechados. A lista mostra ${cfg.ANUNCIOS_MAX_NA_LISTA || 40} por vez; <b>Ver mais</b> traz os próximos.</li>
  </ul>

  <h3 id="aj-plano">Ideias</h3>
  <p>Ficam em Trades &gt; <b>Ideias</b>. Trocas para o inventário crescer, em 3 abas: <b>Downgrade</b>, <b>Upgrade</b> e <b>Na faixa</b>. Em cima, o value dos seus itens livres (sem hold e marcados em Itens para dar) e os Robux salvos em Itens. O número grande de cada aba é quantas trocas ela tem agora.</p>
  <ul class="aj-lista">
    <li><b>O que entra:</b> só troca que o Avaliar aprova ("Troca justa" ou melhor), recebendo itens com demanda ${(cfg.PLANO_DEMANDA_MIN != null ? cfg.PLANO_DEMANDA_MIN : 2) >= 3 ? 'Alta ou Incrível' : 'Normal para cima'}, sem nota negativa (a mesma nota dos Anúncios), sem projected, sem hyped e sem value muito acima do RAP. No Upgrade, item com value caindo também fica de fora. Sem demanda no Rolimon's, ela é <b>estimada pelas vendas</b>, e o app avisa.</li>
    <li><b>Downgrade:</b> você dá 1 item e recebe 2 ou 3, ganhando de ${opPedir}.</li>
    <li><b>Upgrade:</b> você paga de ${opDar} para subir: <b>vários por 1</b>, <b>itens + Robux por 1</b> ou <b>1 por 1</b> (com Robux, se precisar). Os Robux vão até o saldo salvo em Itens e até metade do RAP dos seus itens; quem recebe fica com ${fica}%. Sem Robux salvos, o 1 por 1 é por um item parecido.</li>
    <li><b>Quase dá:</b> embaixo do Upgrade, as trocas que fechariam com um pouco mais de Robux, e quanto falta.</li>
    <li><b>Na faixa:</b> itens bons com value de 80% a 125% do seu maior item livre.</li>
    <li><b>Avaliar:</b> leva a troca para o Avaliar, já montada. Toque num item para abrir a tela dele.</li>
    <li><b>Aba vazia:</b> ela diz o motivo (falta item livre, faltam Robux, os itens estão ruins de receber agora).</li>
    <li><b>Vendas por dia:</b> o app busca aos poucos (${cfg.ALVOS_MAX_BUSCA || 4} itens por vez, até ${cfg.ALVOS_BUSCA_TETO || 40} por aba). Enquanto mostrar "buscando vendas (N de M)…", deixe a aba aberta.</li>
  </ul>

  <h3 id="aj-diario">Diário de trades</h3>
  <p>Abre por Trades &gt; <b>Diário</b>. A cada consulta (painel e widget), o app compara os seus itens com os da vez anterior. Quando itens saem e outros entram, ele pergunta no Início: <b>"Você fez esta trade?"</b>.</p>
  <ul class="aj-lista">
    <li><b>A pergunta:</b> o que saiu → o que entrou e a diferença pelo value de hoje. Responda "Sim, fiz" ou "Não foi trade". Toque na faixa para ver os itens e, se quiser, pôr os Robux que você deu ou recebeu.</li>
    <li><b>Período:</b> <b>7d</b>, <b>30d</b> ou <b>Tudo</b> muda a tela toda: lucro, gráfico, números e lista. O app lembra a escolha.</li>
    <li><b>Lucro:</b> o value de hoje do que você recebeu menos o value de hoje do que deu (sem value, o RAP). Os Robux entram como você digitou: o que caiu na conta ou o que saiu dela. O % é o lucro dividido pelo que você deu.</li>
    <li><b>Lista:</b> cada trade com Dou, Recebo, data, Robux e lucro. Toque para ver os itens com o value de hoje e o botão <b>Apagar do diário</b> (pede dois toques).</li>
    <li><b>Trade antiga:</b> o <b>+</b> ao lado do título põe à mão uma trade feita antes: data, itens e Robux. Ela aparece com "à mão". O lucro também usa o value de hoje; o value que você digitar só vale para item sem preço hoje.</li>
    <li><b>Por que ele pergunta:</b> o app não vê as suas trades de verdade (não tem login). Duas trades entre uma consulta e outra aparecem juntas, e compra ou venda também podem gerar pergunta.</li>
    <li><b>Trade vista em duas vezes:</b> às vezes o item sai numa consulta e o novo só chega na seguinte. O app guarda a metade por até ${cfg.DIARIO_JANELA_H}h e junta as duas numa pergunta só ("· 2 consultas").</li>
    <li><b>"O Diário não abriu":</b> o arquivo das trades não pôde ser lido. Nada foi apagado, e o app não grava por cima. Feche e abra o app; se continuar, mande o Diagnóstico.</li>
  </ul>

  <h3 id="aj-notif">Notificações</h3>
  <p>Quando o widget atualiza, o app pode mandar <b>uma notificação-resumo</b>, só sobre os seus itens e os seus Alvos. <b>O toque abre direto o anúncio ou o item do aviso.</b> Das ${cfg.SILENCIO_INICIO_H}h às ${cfg.SILENCIO_FIM_H}h fica em silêncio. Quem decide a hora do widget é o iOS, então o aviso pode atrasar.</p>
  <ul class="aj-lista">
    <li><b>Anúncio que pede item seu:</b> no "Vale muito" ou com overpay a partir de ${cfg.NOTIF_OVERPAY_MIN_PCT}% e ${cfg.NOTIF_OVERPAY_MIN_VALUE} de value (vale também no 1 por 1), quando o item principal que você recebe gira (1 venda por dia ou mais; sem esse dado, demanda Normal ou melhor). Não avisa item hyped, item de nota ruim, value muito acima do RAP nem item desmarcado em Itens para dar.</li>
    <li><b>Item seu dispara ou cai:</b> RAP +${cfg.DISPARO_RAP_ALTA_PCT}% ou −${cfg.DISPARO_RAP_QUEDA_PCT}% em 24h, value ou demanda mudou, ou virou projected.</li>
    <li><b>Saiu do hold:</b> na hora em que o item já pode ser trocado.</li>
    <li><b>Alvo:</b> o value dele subiu ou caiu, ou um anúncio oferece o alvo numa trade que fecha com os seus itens livres (mais Robux, até o saldo salvo em Itens).</li>
    <li><b>Limite:</b> no máximo ${cfg.NOTIF_MAX_DIA} avisos de anúncio e de alvo por dia, até ${cfg.NOTIF_OVERPAY_MAX_DIA} deles só de overpay. A mesma pessoa ou trade igual espera ${cfg.NOTIF_REPETIR_H}h.</li>
  </ul>

  <h3 id="aj-widget">Widget</h3>
  <p>Três tamanhos, sempre em preto: o <b>RAP</b> grande no topo, com quanto mudou em 24h, e a lista dos seus maiores itens com <b>RAP</b>, <b>Value</b> e <b>24h</b>. O pequeno e o médio mostram 3 itens (o pequeno, só RAP e 24h); o grande, até ${cfg.WIDGET_MAX_ITENS_GRANDE}. A coluna Value só aparece quando algum item tem value. Item em hold leva a etiqueta lilás. O widget pede para atualizar a cada ${cfg.WIDGET_ATUALIZAR_MIN} min, mas quem decide a hora é o iOS.</p>

  <h3 id="aj-diag">Diagnóstico</h3>
  <p>Em Ajustes &gt; Diagnóstico (com a versão do app). Se algo der errado, abra, toque em <b>Copiar diagnóstico</b> e mande para quem cuida do app.</p>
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
    ['O anúncio diz "downgrade", mas o app mostra "Upgrade". Está errado?', 'Não. A tag é do dono do anúncio; o app mostra a trade do seu lado.', 'aj-tags', 'Ver a explicação'],
    ['Por que o app ignora o RAP no veredito?', 'Porque o RAP chega atrasado e pode ser manipulado. Ele aparece como informação; quem decide é o value.', 'aj-cap1', 'Ver no capítulo 1'],
    ['Recebi 1.000 Robux, mas a conta mostra ' + num(Math.floor(1000 * (1 - cfg.TAXA_ROBUX))) + '. Por quê?', 'O Roblox fica com ' + taxa + '% dos Robux de quem recebe. Nos Anúncios o app já mostra o que sobra; no Avaliar, digite o que chega.', 'aj-robux', 'Ver no capítulo 1'],
    ['Por que não consigo colocar um item meu na trade?', 'Ele deve estar em hold (2 dias depois de uma trade, 7 dias depois de comprar no catálogo) ou é um UGC, que só pode ser revendido, não trocado.', 'aj-regras', 'Ver as regras'],
    ['O que quer dizer "W or L?"', 'É "essa trade é boa?". W = ganhou, F = justa, L = perdeu. O Avaliar mostra a letra ao lado do veredito.', 'aj-girias', 'Ver as gírias'],
    ['Pediram para eu mandar primeiro ou entrar num site para "verificar". E agora?', 'Não faça. Isso é golpe. Trade só pela janela oficial do Roblox, e login só no roblox.com.', 'aj-cap5', 'Ver os golpes comuns'],
    ['Item raro sempre vale a pena?', 'Não. Raridade sem procura também trava. Olhe a demanda e se as pessoas trocam esse item.', 'aj-liquidez', 'Ver o que gira e o que trava'],
    ['Para que serve o botão Caçar donos?', 'Ele fica na tela do item e abre uma fila de donos, um por vez, já com a trade pronta: um downgrade seu (você dá 1 e recebe 2 ou 3 peças dele, ganhando de 9,5% a 12%) ou, se não fechar, um upgrade (você paga de 1% a 5%). Os Robux sugeridos saem do saldo salvo em Itens.', null, null],
    ['Quais donos entram na fila do Caçar donos?', 'Só Premium que pegaram o item há até 90 dias e estão ativos: mexeram nele há até 30 dias ou anunciam no Rolimon\'s. Quem oferece o item num anúncio vem primeiro. Ficam de fora quem está em hold e quem você já abriu (por ' + (cfg.ANUNCIO_JA_ABRI_DIAS || 4) + ' dias). A busca segue sozinha até 30 trades boas; se o Rolimon\'s pedir uma pausa, ela continua depois sem perder a fila.', null, null],
    ['Abri a trade no Caçar donos, mas não mandei. E agora?', 'Toque em Não mandei: a marca sai e a pessoa continua na fila. O app não manda nada por você; ele só sabe que você abriu a trade.', null, null],
    ['O app garante lucro?', 'Não. Ele dá uma segunda opinião com regras práticas da comunidade. A decisão é sempre sua.', null, null],
  ];
  return `<section class="aj-cap" id="aj-faq">
  <div class="aj-cab"><span class="aj-eb">Consulta</span><h2>Perguntas rápidas</h2></div>
  <div class="aj-faq">${q.map((x) => '<details><summary>' + esc(x[0]) + '</summary><p>' + esc(x[1]) + (x[2] ? ' ' + ir(x[2], x[3]) : '') + '</p></details>').join('')}</div>
  ${subir()}
</section>`;
}

module.exports = { capitulo4, capitulo5, glossario, perguntas };
