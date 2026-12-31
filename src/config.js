// Configurações do Trade Helper.
// Mude os números aqui, faça o push e o iPhone baixa sozinho na próxima abertura.

module.exports = {
  // Variação mínima (%) para algo aparecer em "Mudanças relevantes"
  // e para queda de value/RAP virar alerta de risco.
  LIMITE_MUDANCA_PCT: 5,

  // Diferença mínima (%) entre RAP e value para virar alerta de risco.
  // Obs.: o RAP oscila bastante; se aparecer alerta demais, aumente (ex.: 15).
  // v8.11.0: não é mais usado no app (o aviso virou "pode cair", ANUNCIO_RISCO_VALUE_PCT).
  LIMITE_RAP_VALUE_PCT: 5,

  // Por quantos minutos reaproveitar os dados já baixados (evita rate limit).
  CACHE_ROLIMONS_MIN: 5,
  CACHE_INVENTARIO_MIN: 1,

  // De quanto em quanto tempo o widget PEDE para atualizar (o iOS decide no fim).
  WIDGET_ATUALIZAR_MIN: 30,

  // Tentativas em caso de erro temporário (429 / 5xx / rede).
  TENTATIVAS: 3,

  // Histórico para a comparação de 24h: 1 retrato a cada X min, guardado por Y horas.
  HISTORICO_INTERVALO_MIN: 60,
  HISTORICO_HORAS: 48,

  // Por quantas horas reaproveitar o endereço das miniaturas.
  MINIATURAS_CACHE_HORAS: 24,

  // Quantos itens o widget grande lista.
  WIDGET_MAX_ITENS_GRANDE: 5,

  // ===== Avaliador de trade e Anúncios =====
  // As contas usam o "value base": o value do Rolimon's; item sem value entra
  // pelo RAP. O RAP aparece só como informação (não muda o veredito).

  // O veredito depende da FORMA da trade, sempre do seu ponto de vista
  // (pela contagem de itens de cada lado).
  // Sidegrade (mesmo número de itens): diferença (%) do value considerada "justa".
  FAIXA_JUSTA_PCT: 3,
  // Sidegrade: a partir desta diferença (%) vira "Vale muito a pena" / "Não vale de jeito nenhum".
  VEREDITO_FORTE_PCT: 10,
  // Upgrade e downgrade: cada lista tem o mínimo (%) para
  // [Não vale a pena, Troca justa, Vale a pena, Vale muito a pena].
  // Abaixo do primeiro número: "Não vale de jeito nenhum".
  // Upgrade (você dá mais itens e recebe menos, porém maiores): pagar um pouco a mais é normal.
  VEREDITO_UPGRADE_PCT: [-20, -9, -7, -5],
  // Downgrade (você recebe mais itens, porém menores): o normal é receber a mais.
  VEREDITO_DOWNGRADE_PCT: [0, 5, 7, 12],
  // Diferença de demanda média entre os lados (escala 0 terrível .. 4 incrível):
  // a partir de MOTIVO vira uma frase no veredito; a partir de REBAIXA (contra você)
  // o veredito cai um nível.
  DEMANDA_DIF_MOTIVO: 0.75,
  DEMANDA_DIF_REBAIXA: 1.5,
  // Se você dá itens com demanda conhecida e mais que esta fração do value que
  // você recebe é de itens SEM dados de demanda: aviso e o veredito cai um nível.
  DEMANDA_SEM_DADOS_FRACAO: 0.5,
  // Alerta quando o RAP de um item recebido sobe mais que isto (%) em 24h.
  ALERTA_RAP_24H_PCT: 15,
  // Taxa do Roblox sobre Robux recebidos numa trade (quem recebe fica com 70%).
  TAXA_ROBUX: 0.3,
  // Limite de itens por lado (regra do Roblox).
  MAX_ITENS_POR_LADO: 4,
  // Quantos resultados a busca no catálogo mostra.
  BUSCA_MAX_RESULTADOS: 30,

  // Retrato do catálogo (RAP e value de todos os itens) para a variação de 24h
  // dos itens que você não tem: 1 arquivo a cada X min, guardado por Y horas.
  RETRATO_CATALOGO_INTERVALO_MIN: 60,
  RETRATO_CATALOGO_HORAS: 30,

  // ===== Anúncios (Trade Ads do Rolimon's) =====
  // Busca nova no máximo a cada X min (evita bloqueio do Rolimon's).
  ANUNCIOS_CACHE_MIN: 3,
  // Anúncios já vistos ficam guardados no iPhone por X horas (a lista cresce
  // entre as consultas). Um anúncio guardado pode já ter sido fechado.
  ANUNCIOS_GUARDAR_HORAS: 2,
  ANUNCIOS_MAX_GUARDADOS: 3000,
  // Combinações sugeridas para anúncios que pedem só tags. A tag é do ponto de
  // vista do DONO do anúncio; os nomes abaixo são do SEU ponto de vista.
  // v6.16: a sugestão vem em DEGRAUS (o trader veterano: "comece pela pior oferta
  // que ainda não faz o outro te ignorar e vá subindo"):
  //   1. ABERTURA = a combinação mais perto de ABERTURA (dentro da faixa toda);
  //   2. TETO = a mais perto do limite, pelo menos DEGRAU_DISTANCIA pontos pior
  //      para você que a abertura. Sem ela, fica um degrau só ("Oferta").
  // RG-3/RG-4 (16/12): a faixa é a MESMA do Sniper e do Plano (ALVOS_UP_OP_* e
  // ALVOS_DOWN_*, mais abaixo). Aqui fica só a abertura (1º degrau) dos Anúncios.
  // Dono pede "downgrade" = SEU UPGRADE (você dá mais itens): você paga de
  // ALVOS_UP_OP_MIN a ALVOS_UP_OP_MAX (%) a mais; a abertura paga perto de ABERTURA
  // e o teto (2º degrau) perto de ALVOS_UP_OP_MAX.
  ANUNCIO_SEU_UPGRADE_ABERTURA_PCT: 2,
  // Dono pede "upgrade" = SEU DOWNGRADE (você recebe mais itens): ganho de
  // ALVOS_DOWN_MIN (o mínimo que você aceita, 2º degrau) a ALVOS_DOWN_MAX (%);
  // a abertura pede perto de ABERTURA.
  ANUNCIO_SEU_DOWNGRADE_ABERTURA_PCT: 12,
  ANUNCIO_DEGRAU_DISTANCIA_PCT: 2,
  // v6.6: forma da sugestão (regra do Rafael).
  // Seu downgrade: você dá 1 item só e pede uma PARTE da oferta dele, com pelo
  // menos MIN_MEDIOS itens médios e no máximo ADDS_MAX adds (até 4 itens).
  // Seu upgrade: você pede 1 item só dele e dá de 2 a 4 itens seus.
  // Add = item de value até ADD_MAX_VALUE (ovos e itens pequenos). O núcleo
  // (só os médios) já tem que ganhar pelo menos DOWNGRADE_MIN sem os adds.
  ANUNCIO_ADD_MAX_VALUE: 500,
  ANUNCIO_ADDS_MAX: 2,
  ANUNCIO_SEU_DOWNGRADE_MIN_MEDIOS: 2,
  // Tag "any" (sidegrade): v6.6, não gera sugestão (quase ninguém aceita).
  // v6.9: card do item (ao tocar no item no Inventário e no Avaliar). Os dados
  // vêm da página do item no Rolimon's, buscada SÓ no toque e guardada por X min.
  CARTAO_CACHE_MIN: 10,
  // Período do gráfico do RAP (dias; 1 ponto por dia). v6.10: o RSI saiu.
  CARTAO_DIAS: 90,
  // v6.10: sem demanda no Rolimon's (item sem value), a demanda é estimada pelas
  // vendas por dia: a partir de cada número = Baixa, Normal, Alta, Incrível
  // (abaixo do primeiro = Terrível).
  CARTAO_DEMANDA_VENDAS: [0.3, 1, 3, 10],
  // OP do card: a base é a faixa do Plano (dar = ALVOS_UP_OP_*, pedir =
  // ALVOS_DOWN_*, mais abaixo), multiplicada pela demanda do item no Rolimon's
  // (0 terrível .. 4 incrível; sem dado = 1). O mínimo de dar não muda.
  CARTAO_OP_DEMANDA_MULT: { 0: 0.6, 1: 0.8, 2: 1, 3: 1.2, 4: 1.4 },
  // v6.11: vendas/dia e Best Price na linha de cada item do Inventário (as duas
  // contas). Buscados POR TRÁS, depois que a tela abriu, um item por vez, do
  // maior value para o menor, e guardados no iPhone (dados/cartoes.json).
  // A página do Rolimon's (~850 KB, traz as vendas/dia) vale por X horas;
  // o Best Price do Roblox (leve) vale por Y minutos.
  CARTAO_LINHA_PAGINA_H: 24,
  CARTAO_LINHA_BEST_MIN: 30,
  // Pausa entre duas páginas do Rolimon's (para não ser bloqueado).
  CARTAO_LINHA_PAUSA_MS: 1500,
  // Espera depois de a tela abrir antes de começar a fila.
  CARTAO_LINHA_ESPERA_MS: 2500,
  // Item que não aparece há X dias sai do arquivo guardado.
  CARTAO_LINHA_GUARDA_DIAS: 7,
  // Quantos dos seus itens entram na busca de combinações (mais = mais lento).
  ANUNCIO_COMBINACAO_MAX_ITENS: 25,
  // Quantos cartões cada bloco da aba mostra.
  ANUNCIOS_MAX_NA_LISTA: 40,
  // v7.7: régua de GIRO dos Anúncios (decidida pelo Rafael em 30/11/2026):
  // vendas por dia de cada item × o value base dele (value; RAP se não tiver).
  // VERDE (gira bem): value até 5.000 com 3 ou mais por dia; de 5.000 a 15.000
  // com 2 ou mais; acima de 15.000 com 1 ou mais.
  ANUNCIO_GIRO_VERDE_ATE: [5000, 15000],
  ANUNCIO_GIRO_VERDE_VENDAS: [3, 2, 1],
  // VERMELHO (trava): abaixo de 20.000 com menos de 1 por dia; de 20.000 para
  // cima com menos de 0,3 por dia. CINZA = o meio.
  ANUNCIO_GIRO_VERMELHO_VALUE: 20000,
  ANUNCIO_GIRO_VERMELHO_VENDAS: [1, 0.3],
  // v9: esta régua só pinta as vendas; quem esconde trade é a NOTA_ITEM (abaixo).
  // Só no Caçar donos ela ainda decide: item vermelho não é pedido ao dono e, sem as
  // vendas, demanda até este nível (0 Terrível, 1 Baixa) conta como vermelho.
  ANUNCIO_GIRO_DEMANDA_VERMELHA: 1,
  // v9: NOTA DO ITEM (aprovada em 31/12/2026; conta em cartao.js, notaItem). Soma de
  // pontos de cada item que ele RECEBE; negativa = a trade não aparece em Anúncios e
  // Ideias. −3 ou menos ruim demais; −2/−1 ruim; 0/+1 ok; +2 ou mais bom.
  NOTA_ITEM: {
    // Preço = value; sem value, RAP. Faixas: até 5.000; entre os dois; 20.000 ou mais.
    PRECO: [5000, 20000],
    // Por faixa de preço: abaixo de cada corte de vendas por dia = o ponto da mesma
    // posição; do último corte para cima = o último ponto.
    VENDAS: [
      { CORTES: [1, 2.5, 5], PONTOS: [-3, -2, 1, 2] },
      { CORTES: [0.5, 1, 2], PONTOS: [-2, -1, 0, 2] },
      { CORTES: [0.3, 1], PONTOS: [-1, 0, 2] },
    ],
    // Baixa, Normal, Alta, Incrível (sem dado = 0; Terrível nunca aparece).
    DEMANDA: { 1: -2, 2: 0, 3: 2, 4: 3 },
    // Fama: quantas pessoas pedem o item nos anúncios guardados (ANUNCIOS_GUARDAR_HORAS).
    // PROVISÓRIO: "alguns" e "muita gente"; o Diagnóstico mostra a contagem para acertar.
    FAMA_CORTES: [5, 20],
    FAMA_PONTOS: [1, 2],
    SUBINDO: 1,
    CAINDO: -1,
    // Value ANUNCIO_RISCO_VALUE_PCT % ou mais acima do maior entre RAP e Best.
    INFLADO: -1,
  },
  // Sinal de risco ↓ na foto de um item do Recebo: value X% ou mais acima do
  // maior entre RAP e Best (o value pode cair). O ↑ do Dou é Best acima do RAP.
  ANUNCIO_RISCO_VALUE_PCT: 15,
  // v7.8: o toque em "Abrir trade" marca o anúncio como "já abri" por X dias
  // (arquivo dados/abertos.json). O app só sabe que você tocou, não se enviou.
  ANUNCIO_JA_ABRI_DIAS: 4,

  // ===== Aba Plano (v8.24, protótipo PL-H) =====
  // Itens do catálogo do Rolimon's na faixa do seu inventário: demanda a partir
  // de PLANO_DEMANDA_MIN (2 = Normal; item sem demanda no Rolimon's entra e a
  // demanda estimada pelas vendas, CARTAO_DEMANDA_VENDAS, tem de chegar a ela),
  // giro verde ou médio (o vermelho sai; o
  // médio vem marcado), sem projected, value menos de ANUNCIO_RISCO_VALUE_PCT
  // acima do RAP. ALVOS_DEMANDA_MIN (3) fica só para "recebidos muito bons" no
  // Plano > Anúncios (ganho acima da faixa do downgrade). Upgrade: você paga de
  // MIN a MAX % de OP. Downgrade: 1 seu por 2 ou 3, ganhando de MIN a MAX %.
  // Vendas/dia: a aba busca em rodadas de ALVOS_MAX_BUSCA itens, com
  // ALVOS_BUSCA_PAUSA_MS entre elas, só no assunto aberto e até
  // ALVOS_BUSCA_TETO itens por assunto em cada abertura.
  // ALVOS_ANUNCIO_DEMANDA_MIN: Plano > Anúncios só mostra trade em que todo item
  // recebido tem pelo menos essa demanda (2 = Normal) e giro não vermelho.
  // ALVOS_META_MAX_PCT: meta = item acima da soma dos seus MAX_ITENS_POR_LADO
  // maiores livres, até tanto %.
  // ALVOS_DESCONTO_PCT: com Robux, oferecer até tanto % abaixo do value.
  // ALVOS_UP_OP_* e ALVOS_DOWN_* valem também para as sugestões da aba Anúncios
  // (RG-3/RG-4, 16/12). O Sniper usa os mesmos números (1% a 5%; +9,5% a +12%).
  ALVOS_META_MAX_PCT: 20,
  ALVOS_DESCONTO_PCT: 3,
  ALVOS_UP_OP_MIN_PCT: 1,
  ALVOS_UP_OP_MAX_PCT: 5,
  ALVOS_DOWN_MIN_PCT: 9.5,
  ALVOS_DOWN_MAX_PCT: 12,
  ALVOS_DEMANDA_MIN: 3,
  PLANO_DEMANDA_MIN: 2,
  ALVOS_MAX_BUSCA: 4,
  ALVOS_BUSCA_TETO: 40,
  ALVOS_BUSCA_PAUSA_MS: 4000,
  ALVOS_ANUNCIO_DEMANDA_MIN: 2,

  // ===== Notificações (v6.2) =====
  // Quando o widget atualiza, manda UMA notificação-resumo (só a conta principal):
  // anúncio novo bom para você e item seu que virou projected ou ficou com
  // demanda terrível. O mesmo aviso nunca se repete.
  NOTIFICACOES_LIGADAS: true,
  // Silêncio: das X h até as Y h nada é avisado (0 e 8 = da meia-noite às 8h).
  // Anúncios desse horário são descartados; alertas de risco esperam o silêncio
  // acabar. Dois números iguais = sem silêncio.
  SILENCIO_INICIO_H: 0,
  SILENCIO_FIM_H: 8,
  // Só avisa de anúncios criados há no máximo X min (os mais velhos já devem ter fechado).
  NOTIF_ANUNCIO_IDADE_MAX_MIN: 60,
  // Notificação de anúncio SÓ quando ele pede item seu, a trade exata é boa e o item
  // principal gira: "Vale muito" (seu upgrade ou downgrade) ou, abaixo disso e no
  // 1 por 1, overpay: ganho em value de pelo menos MIN_PCT % E MIN_VALUE. As
  // sugestões do app (itens aleatórios) não avisam, ficam só na aba.
  NOTIF_OVERPAY_MIN_PCT: 8,
  NOTIF_OVERPAY_MIN_VALUE: 300,
  // Das NOTIF_MAX_DIA do dia, no máximo X só de overpay (o resto fica guardado para
  // o "Vale muito" e os alvos).
  NOTIF_OVERPAY_MAX_DIA: 5,
  // A mesma pessoa, ou uma trade igual (mesmos itens), só avisa de novo após X horas.
  NOTIF_REPETIR_H: 24,
  // v8.16: avisos sobre item SEU (disparos.js). RAP subiu (disparo) / caiu (queda
  // forte) X% ou mais em 24 h. Value que mudou (subiu/caiu) e saída do hold também
  // avisam (sem limiar).
  DISPARO_RAP_ALTA_PCT: 40,
  DISPARO_RAP_QUEDA_PCT: 40,
  // v6.21: no máximo X notificações de anúncio por dia (os avisos de item seu e os
  // alertas de risco não contam). Passou disso, os anúncios ficam só na aba.
  NOTIF_MAX_DIA: 8,
  // Tempo máximo (segundos) da análise dentro do widget. Passou disso, os
  // anúncios que faltaram ficam para a próxima atualização.
  NOTIF_TEMPO_MAX_S: 8,

  // ===== Diário de trades =====
  // v6.14: trade vista em consultas diferentes (o item que saiu numa, o que
  // entrou noutra). A metade sem par espera até X horas pela outra; depois
  // some em silêncio. O item atrasado também entra na pergunta aberta (ainda
  // não respondida) com menos de X horas.
  DIARIO_JANELA_H: 24,
};
