// Ajuda: 'Cores e sinais' e 'As telas num olhar'. Parte de ajuda.js (v8.3.5).
const cartao = require('cartao');
const { IT, NIVEIS, esc, nivel, pct, pctS, num, dec, mini, linha, regua, ir, subir } = require('ajuda-base');

// v7.9 (etapa 1.5, auditoria AJ-1): "Cores e sinais", a legenda visual do app.
// Um sinal por linha: o desenho como aparece na tela e poucas palavras ("quadrinho,
// não livro"). Os links das telas ("O que significam…") abrem aqui.
function sinais(cfg) {
  const G = cartao.parametrosGiro(cfg);
  const gv = G.verdeAte;
  const vv = G.verdeVendas.map(dec);
  const lin = (vis, txt) => '<li><span class="aj-sv">' + vis + '</span><span>' + txt + '</span></li>';
  const giro = (c, t) => '<span class="an-gv ' + c + '">' + t + '</span>';
  const des = (n) => '<svg class="an-i" aria-hidden="true"><use href="#an-i-' + n + '"/></svg>';
  return `<section class="aj-cap" id="aj-sinais">
  <div class="aj-cab"><span class="aj-eb">Legenda</span><h2>Cores e sinais</h2></div>
  <p>A cor diz se é <b>bom</b> ou <b>ruim para você</b>; a seta diz para onde o número vai. O laranja é só para <b>risco</b>.</p>
  <ul class="aj-sl">
    ${lin(giro('pos', '3,8/d') + giro('cin', '1,2/d') + giro('neg', '0,4/d'), '<b>Vendas por dia</b>, em todas as telas: verde gira bem, cinza é o meio, vermelho trava. A régua junta as vendas com o value: até ' + num(gv[0]) + ' pede ' + vv[0] + '/dia; até ' + num(gv[1]) + ', ' + vv[1] + '/dia; acima, ' + vv[2] + '/dia.')}
    ${lin('<b class="aj-rap">11.800</b>', '<b>Value</b>, em roxo nos Itens, na ficha e nos Anúncios. "—" = item sem value.')}
    ${lin('<b><span class="pos">↑</span> 12.400</b>', '<b>Best acima do RAP</b>, na ficha: o item está sendo vendido mais caro; o RAP deve subir.')}
    ${lin('<span class="pos">Alta</span> · Normal · <span class="neg">Baixa</span>', '<b>Demanda</b>: Baixa e Terrível ficam vermelhas.')}
    ${lin('<span class="in-re so" style="position:static">' + des('relogio') + '</span>', '<b>Em hold</b>: o item não pode ser trocado agora. O tempo aparece quando o app sabe a hora da chegada. Quando acaba, chega a notificação "🔓 … saiu do hold".')}
    ${lin('<span class="in-vz" style="position:static">×2</span>', '<b>Iguais</b>: quantos você tem do mesmo item.')}
    ${lin('<i class="an-cai">' + des('erro') + '</i>', '<b>Projected</b>: o RAP do item está inflado.')}
    ${lin('<i class="an-cai">' + des('cai') + '</i>', '<b>Pode cair</b>: o value do item está bem acima do RAP e do Best.')}
    ${lin('<span class="an-mira">' + cartao.MIRA + '</span>', '<b>Meta</b>: item que você quer (Itens › Metas).')}
    ${lin(cartao.ic('up', '', 20) + cartao.ic('down', '', 20), '<b>Seu upgrade</b> (você dá vários e recebe 1) e <b>seu downgrade</b> (você dá 1 e recebe vários).')}
    ${lin('<span class="acc">✓ Aberta</span>', 'Você tocou em <b>Abrir trade</b> nesse anúncio (a marca some em ' + (cfg.ANUNCIO_JA_ABRI_DIAS || 4) + ' dias).')}
    ${lin('<span class="an-velho" style="display:inline-block;margin:0">Trocou o item</span>', '<b>Trocou o item</b>: quem anunciou já não tem o item que oferecia (o app confere os primeiros anúncios, sem login). Se o inventário dele tem uma trade boa para você, o cartão mostra essa trade no lugar; se não tem, o anúncio some.')}
    ${lin('<span class="pos">Vale a pena</span> · Troca justa · <span class="neg">Não vale</span>', '<b>Veredito</b>: verde bom, cor normal justa, vermelho ruim.')}
  </ul>
</section>`;
}

// v7.9 (etapa 1.5, auditoria AJ-1): "As telas num olhar". Para cada tela, um
// trecho dela com as partes numeradas e uma linha curta por número (quadrinho,
// não livro); o texto longo fica no capítulo 4, para consulta. O ícone do
// título é o mesmo do menu fixo (icBarra vem do html.js). Números e
// nomes são de exemplo.
function telas(cfg, icBarra) {
  const pt = (n) => '<i class="aj-pt">' + n + '</i>';
  const ib = (id) => icBarra && icBarra[id]
    ? '<span class="aj-tl-ic"><svg viewBox="0 0 24 24" aria-hidden="true">' + icBarra[id][1] + '</svg></span>'
    : '';
  const r = (n, html) => '<div class="aj-mk-r">' + pt(n) + '<div class="aj-mk-c">' + html + '</div></div>';
  const ch = (txt, on) => '<span class="aj-mk-ch' + (on ? ' on' : '') + '">' + txt + '</span>';
  const card = (icone, titulo, sub, mock, itens, topico, linkTxt) =>
    '<article class="aj-tl"><div class="aj-tl-h">' + icone + '<span><b>' + titulo + '</b><small>' + sub + '</small></span></div>' +
    '<div class="aj-tl-mk" aria-hidden="true">' + mock + '</div>' +
    '<ol class="aj-tl-l">' + itens.map((t, k) => '<li>' + pt(k + 1) + '<span>' + t + '</span></li>').join('') + '</ol>' +
    ir(topico, linkTxt) + '</article>';
  const dias = cfg.CARTAO_DIAS || 30;

  const perfil = card(ib('inv'), 'Itens', 'Seus itens e o seu total',
    r(1, ch('Tenho', true) + ch('Metas') + ch('Mudou <b>2</b>')) +
    r(2, '<span class="aj-mk-l"><small class="sub">Value</small><span class="aj-mk-n aj-rap">52.300</span><small class="pos">+1,1K (2%) em 30 dias</small></span>') +
    r(3, ch('Buscar item') + ch('Filtro')) +
    r(4, '<span class="aj-mk-it">' + mini('vh') + '<span class="aj-mk-l"><b>Valkyrie Helm</b><span>Value <b class="aj-rap">28.000</b></span><span>RAP <b>27.400</b></span></span></span>'),
    ['<b>Tenho</b>: os seus itens. <b>Metas</b>: os que você quer. <b>Mudou</b>: o que mudou desde a última vez; o número some ao abrir.',
      'O seu <b>value total</b>, quanto mudou, o gráfico, o RAP e os Robux. Toque no gráfico para ver o valor de um dia.',
      'A busca pelo nome e o <b>Filtro</b>: todos, livres ou em hold, e a ordem.',
      'Cada item, com os iguais juntos (×2). O toque abre a ficha.'],
    'aj-inv', 'Ver tudo sobre os Itens');

  const anuncios = card(ib('anuncios'), 'Anúncios', 'Trades que outros jogadores postaram',
    r(1, '<b class="aj-mk-n">Anúncios</b><span class="aj-mk-sp"></span><span class="sub">há 1 min</span><span class="aj-mk-ref">↻</span>') +
    r(2, ch('Todos', true) + ch('Upgrade') + ch('Downgrade') + ch('Match')) +
    r(3, '<span class="aj-mk-box"><span class="aj-mk-r0"><small>Você recebe</small>' + mini('dc') + '</span>' +
      '<span class="aj-mk-r0"><small>Você dá</small>' + mini('vh') + mini('ch') + '</span></span>') +
    r(4, '<b class="aj-mk-n pos">−3%</b><span class="aj-mk-sp"></span><span class="aj-mk-ch on">Abrir trade</span>'),
    ['Há quanto tempo os anúncios foram buscados; o toque busca de novo.',
      'O botão ao lado abre o <b>Filtro</b>: o que mostrar, a ordem e os itens que você quer dar.',
      'Cada cartão: em cima o que você <b>recebe</b>, embaixo o que você <b>dá</b>. O toque num item mostra os números dele.',
      'A % na cor do veredito: o toque diz o <b>porquê</b>. <b>Abrir trade</b> abre o Roblox.'],
    'aj-anuncios', 'Ver tudo sobre os Anúncios');

  const avaliar = card(ib('trades'), 'Avaliar', 'Monte uma trade e veja se vale',
    r(1, '<span class="aj-mk-lados" style="width:100%"><span><small>Dou</small><b class="aj-mk-n">12.000</b></span><span><small>Recebo</small><b class="aj-mk-n">13.100</b></span></span>') +
    r(2, '<span class="aj-mk-it">' + mini('sf') + '<span class="aj-mk-l"><b>Sparkle Time Fedora</b><small class="sub">RAP 11.800 · Value 12.000</small></span><span class="aj-mk-x">✕</span></span>') +
    r(3, ch('+ Adicionar') + ch('Robux')) +
    r(4, '<span class="aj-mk-bar"><b class="aj-mk-n pos">+9,2%</b><b>Vale a pena · W</b><span class="aj-mk-sp"></span><small>Motivos ▴</small></span>'),
    ['Dou à esquerda e Recebo à direita, cada um com o total em value.',
      'O <b>✕</b> tira o item na hora (dá para desfazer); tocar no resto do bloco abre a ficha do item.',
      '<b>+ Adicionar</b> busca no seu inventário ou no catálogo. No Recebo, digite os Robux que chegam (o número que o Roblox mostra).',
      'A barra presa embaixo: a diferença, o veredito e os <b>Motivos ▴</b>. Se não valer, <b>Para valer a pena</b> mostra o que pedir.'],
    'aj-avaliar', 'Ver tudo sobre o Avaliar');

  const item = card('<span class="aj-tl-ic">' + cartao.ic('cubo', '', 24, '') + '</span>', 'Ficha do item', 'Abre ao tocar em qualquer item',
    r(1, '<span class="aj-mk-it">' + mini('sf') + '<span class="aj-mk-l"><b>Sparkle Time Fedora</b><span>Value <b class="aj-rap">9.000</b> · RAP <b>9.100</b></span></span></span>') +
    r(2, ch('Pedem este item <b>3 pessoas ›</b>')) +
    r(3, '<span class="aj-mk-graf"><svg viewBox="0 0 120 30" preserveAspectRatio="none"><path d="M0 22H20V24H40V15H70V17H90V9H120" style="fill:none;stroke:var(--pos);stroke-width:2"/></svg></span>') +
    r(4, ch('Usar nas trades <b>Ligado</b>', true)),
    ['Value, RAP, Best, demanda e vendas por dia.',
      'Quem pede este item nos anúncios. Toque para ver as pessoas e abrir a trade.',
      'O RAP dos últimos ' + dias + ' dias: verde se subiu, vermelho se caiu.',
      '<b>Usar nas trades</b>: desligue o item que você não quer dar. Conselho, alertas e OP ficam em <b>Mais detalhes</b>.'],
    'aj-cartao', 'Ver tudo sobre a ficha do item');

  const diario = card('<span class="aj-tl-ic">' + cartao.ic('lapis', '', 24, '') + '</span>', 'Diário de trades', 'Pergunta no Início e lista em Trades › Diário',
    r(1, '<span class="aj-mk-box"><b>Você fez esta trade?</b><span class="aj-mk-r0"><small>Dou</small>' + mini('bh') + '<span class="sub">→</span><small>Recebo</small>' + mini('dc') +
      '<span class="aj-mk-sp"></span><b class="pos">+350</b></span></span>') +
    r(2, '<span class="aj-mk-btn">Sim, fiz</span><span class="aj-mk-btn sec">Não foi trade</span>') +
    r(3, ch('7d') + ch('30d', true) + ch('Tudo') + '<span class="aj-mk-sp"></span><b class="aj-mk-n pos">+1.350</b>'),
    ['O app viu itens saírem e entrarem: mostra o que você deu → o que recebeu e a diferença pelo value de hoje.',
      '"Sim, fiz" guarda a trade no Diário.',
      'O período muda a tela toda: lucro, gráfico, números e lista.'],
    'aj-diario', 'Ver tudo sobre o Diário');

  return '<section class="aj-cap" id="aj-telas"><div class="aj-cab"><span class="aj-eb">Legenda</span><h2>As telas num olhar</h2></div>' +
    '<p>Um trecho de cada tela, com as partes numeradas. Cada número tem uma linha embaixo.</p>' +
    perfil + anuncios + avaliar + item + diario + subir() + '</section>';
}

module.exports = { sinais, telas };
