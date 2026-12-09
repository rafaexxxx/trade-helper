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
  return `<section class="aj-cap" id="aj-sinais">
  <div class="aj-cab"><span class="aj-eb">Legenda</span><h2>Cores e sinais</h2></div>
  <p>A cor diz se é <b>bom</b> ou <b>ruim para você</b>; a seta diz para onde o número vai. O laranja é só para <b>risco</b>; o <b>hold</b> é sempre lilás.</p>
  <ul class="aj-sl">
    ${lin(giro('pos', '3,8/d') + giro('cin', '1,2/d') + giro('neg', '0,4/d'), '<b>Vendas por dia</b>, em todas as telas: verde gira bem, cinza é o meio, vermelho trava. A régua junta as vendas com o value: até ' + num(gv[0]) + ' pede ' + vv[0] + '/dia; até ' + num(gv[1]) + ', ' + vv[1] + '/dia; acima, ' + vv[2] + '/dia.')}
    ${lin('<b class="aj-rap">11.800</b>', '<b>RAP</b>, sempre lilás e sempre antes do Value. "—" no Value = item sem value.')}
    ${lin('<b class="aj-best">12.400 ▲</b>', '<b>Best acima do RAP</b>: o item está sendo vendido mais caro; o RAP deve subir.')}
    ${lin('<span class="pos">Alta</span> · Normal · <span class="neg">Baixa</span>', '<b>Demanda</b>: Baixa e Terrível ficam vermelhas.')}
    ${lin(cartao.ic('cadeado', 'rap', 20), '<b>Em hold</b>: o item não pode ser trocado agora (a foto fica apagada). Na linha do item, o lilás diz quando libera (ex.: "libera em 1d 4h").')}
    ${lin('<span class="vit-lib">liberou</span>', '<b>Liberou</b>: o item saiu do hold há menos de 24 h e já dá pra trocar. Na hora de liberar chega a notificação "🔓 … saiu do hold".')}
    ${lin(cartao.ic('alerta', 'neg', 20), '<b>Alerta</b> no item (projected ou "pode cair": value bem acima do RAP e do Best). Toque no item para ler.')}
    ${lin('<span class="an-ft aj-rkx"><i class="an-rk">↑</i></span><span class="an-ft aj-rkx"><i class="an-rk">↓</i></span>', '<b>Risco</b> nos Anúncios: ↑ no Dou = você daria um item que vai <b>valorizar</b>; ↓ no Recebo = o value <b>pode cair</b>.')}
    ${lin('<span class="an-mira">' + cartao.MIRA + '</span>', '<b>Alvo</b>: item que você quer (Mais › Alvos).')}
    ${lin(cartao.ic('up', '', 20) + cartao.ic('down', '', 20), '<b>Seu upgrade</b> (você dá vários e recebe 1) e <b>seu downgrade</b> (você dá 1 e recebe vários).')}
    ${lin('<span class="an-ja">já abri</span>', 'Você tocou em <b>Abrir trade</b> nesse anúncio (a marca some em ' + (cfg.ANUNCIO_JA_ABRI_DIAS || 4) + ' dias).')}
    ${lin('<span class="an-velho" style="display:inline-block;margin:0">Trocou o item</span>', '<b>Trocou o item</b>: quem anunciou já não tem o item que oferecia (o app confere os primeiros anúncios, sem login). Se o inventário dele tem uma trade boa para você, o cartão mostra essa trade no lugar; se não tem, o anúncio some.')}
    ${lin('<span class="aj-trac">Dou</span>', '<b>Dou tracejado</b>: a combinação foi montada pelo app com os seus itens.')}
    ${lin('<span class="pos">Vale a pena</span> · Troca justa · <span class="neg">Não vale</span>', '<b>Veredito</b>: verde bom, cor normal justa, vermelho ruim.')}
  </ul>
</section>`;
}

// v7.9 (etapa 1.5, auditoria AJ-1): "As telas num olhar". Para cada tela, um
// trecho dela com as partes numeradas e uma linha curta por número (quadrinho,
// não livro); o texto longo fica no capítulo 4, para consulta. O ícone do
// título é o mesmo da barra de baixo (icBarra vem do html.js). Números e
// nomes são de exemplo.
function telas(cfg, icBarra) {
  const pt = (n) => '<i class="aj-pt">' + n + '</i>';
  const ib = (id) => icBarra && icBarra[id]
    ? '<span class="aj-tl-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="' + icBarra[id] + '"/></svg></span>'
    : '';
  const r = (n, html) => '<div class="aj-mk-r">' + pt(n) + '<div class="aj-mk-c">' + html + '</div></div>';
  const ch = (txt, on) => '<span class="aj-mk-ch' + (on ? ' on' : '') + '">' + txt + '</span>';
  const card = (icone, titulo, sub, mock, itens, topico, linkTxt) =>
    '<article class="aj-tl"><div class="aj-tl-h">' + icone + '<span><b>' + titulo + '</b><small>' + sub + '</small></span></div>' +
    '<div class="aj-tl-mk" aria-hidden="true">' + mock + '</div>' +
    '<ol class="aj-tl-l">' + itens.map((t, k) => '<li>' + pt(k + 1) + '<span>' + t + '</span></li>').join('') + '</ol>' +
    ir(topico, linkTxt) + '</article>';
  const dias = cfg.CARTAO_DIAS || 30;

  const perfil = card(ib('inv'), 'Perfil', 'Seus itens e o seu total',
    r(1, '<span class="aj-mk-l"><b>Seu nome</b><span class="aj-mk-n aj-rap">52.300 <small class="pos">▲ 2,1%</small></span><small class="sub">Value 48.900 · 31 itens</small></span>') +
    r(2, ch('Por RAP ↓', true) + ch('Por value') + '<span class="aj-mk-sp"></span>' + ch(cartao.ic('info', 'cin', 16) + '1 aviso')) +
    r(3, '<span class="aj-mk-it">' + mini('vh') + '<span class="aj-mk-l"><b>Valkyrie Helm</b><span class="pos">3,8/dia</span>' +
      '<span>RAP <b class="aj-rap">27.400</b> · Value 28.000</span><span>Best <b class="aj-best">28.900 ▲</b></span></span></span>'),
    ['O seu <b>RAP total</b> (grande, com quanto mudou em 24h) e, embaixo, o value total e quantos itens você tem.',
      '<b>Por RAP</b> ou <b>Por value</b>: tocar de novo inverte (↓ maior primeiro). <b>1 aviso</b> só aparece quando há algo a dizer (dados guardados, site fora).',
      'Cada item: vendas por dia (cor do giro), RAP, Value e Best; embaixo, a variação de 24h e o risco. Toque para abrir a tela do item, que mostra o conselho (Travado, Segurar, Passar adiante, Descer ou Juntar) com o motivo.'],
    'aj-inv', 'Ver tudo sobre o Perfil');

  const anuncios = card(ib('anuncios'), 'Anúncios', 'Trades que outros jogadores postaram',
    r(1, ch('◎ obsory ⇄') + '<span class="aj-mk-sp"></span><b>Busca das 14:30</b> <small class="sub">· 54 anúncios</small><span class="aj-mk-ref">↻</span>') +
    r(2, '<span class="aj-mk-seg"><span class="on">Todos 8</span><span>Seu upgrade 6</span><span>Seu downgrade 2</span></span>') +
    r(3, '<span>Ordem: <b>Maior ganho ▾</b></span><span class="aj-mk-sp"></span>' + ch(cartao.ic('cubo', '', 16, '') + 'Filtrar ▾')) +
    r(4, '<span class="aj-mk-box"><span class="aj-mk-r0"><b>luhzinx</b><span class="aj-mk-sp"></span><b class="pos">pago 3,0%</b></span>' +
      '<span class="aj-mk-lados"><span class="trac"><small>Dou</small>' + mini('vh') + mini('ch') + '</span><span><small>Recebo</small>' + mini('dc') + '</span></span></span>'),
    ['A conta que você está vendo (toque para trocar, se tiver duas), a hora da busca com quantos anúncios entraram e o <b>↻</b>, que busca de novo.',
      'A forma da trade do seu lado, com quantos anúncios cada uma tem.',
      'A <b>Ordem</b> muda a ordem. <b>Filtrar</b> junta <b>Filtrar por item</b> (só os anúncios com um item seu) e <b>Itens para dar</b> (o que pode ir no seu Dou; fica salvo) e mostra o que está ativo.',
      'Cada linha: Dou à esquerda, Recebo à direita, a % do seu ponto de vista ("pago 2,1%" num upgrade, "ganho 9%", "perco 3%") e o veredito. O toque abre o cartão com <b>Abrir trade</b>. Dou tracejado = sugerido pelo app.'],
    'aj-anuncios', 'Ver tudo sobre os Anúncios');

  const avaliar = card(ib('avaliar'), 'Avaliar', 'Monte uma trade e veja se vale',
    r(1, '<span class="aj-mk-r0"><b>Dou</b><span class="aj-mk-sp"></span><b class="aj-mk-n">12.000</b></span>') +
    r(2, '<span class="aj-mk-it">' + mini('vh') + '<span class="aj-mk-l"><b>Valkyrie Helm</b><small class="sub">RAP 11.800 · Value 12.000</small></span><span class="aj-mk-x">✕</span></span>') +
    r(3, ch('+ Adicionar') + ch('Robux −' + Math.round((cfg.TAXA_ROBUX || 0.3) * 100) + '%')) +
    r(4, '<span class="aj-mk-bar"><b class="aj-mk-n pos">+4,2%</b><span class="aj-mk-ch">Vale a pena</span><span class="aj-mk-sp"></span><small>Motivos ▴</small></span>'),
    ['Dou em cima e Recebo embaixo, cada um com o total em value.',
      'O <b>✕</b> tira o item na hora (dá para desfazer); tocar no resto da linha abre a tela do item.',
      '<b>+ Adicionar</b> busca no seu inventário ou no catálogo (RAP primeiro). No Recebo, digite os Robux que chegam (o número que o Roblox mostra).',
      'A barra presa embaixo: a diferença, o veredito e os <b>Motivos ▴</b>.'],
    'aj-avaliar', 'Ver tudo sobre o Avaliar');

  const item = card('<span class="aj-tl-ic">' + cartao.ic('cubo', '', 24, '') + '</span>', 'Tela do item', 'Abre ao tocar em qualquer item',
    r(1, '<span class="aj-mk-it">' + mini('sf') + '<span class="aj-mk-l"><b>Sparkle Time Fedora</b></span>' + ch('<span class="an-mira">' + cartao.MIRA + '</span>Marcar alvo') + '</span>') +
    r(2, '<span class="aj-mk-4"><span><small>Vendas</small><b class="pos">3,8/dia</b></span><span><small>RAP</small><b class="aj-rap">9.100</b></span>' +
      '<span><small>Value</small><b>9.000</b></span><span><small>Best</small><b class="aj-best">9.600 ▲</b></span></span>') +
    r(3, '<span class="aj-mk-graf"><svg viewBox="0 0 120 30" preserveAspectRatio="none"><polyline points="0,22 20,20 40,24 60,15 80,17 100,9 120,11" style="fill:none;stroke:var(--rap);stroke-width:2"/></svg></span>'),
    ['Foto, nome e <b>Marcar alvo</b> (aceso quando o item é alvo).',
      'Os números da decisão: vendas por dia (cor do giro), RAP, Value e Best.',
      'O RAP dos últimos ' + dias + ' dias; embaixo, o OP para dar e para pedir, a demanda e os alertas. Fecha no <b>‹ Voltar</b>.'],
    'aj-cartao', 'Ver tudo sobre a tela do item');

  const diario = card('<span class="aj-tl-ic">' + cartao.ic('lapis', '', 24, '') + '</span>', 'Diário de trades', 'Pergunta no Perfil e lista em Mais › Diário',
    r(1, '<span class="aj-mk-box"><b>Você fez esta trade?</b><span class="aj-mk-r0"><small>Dou</small>' + mini('bh') + '<span class="sub">→</span><small>Recebo</small>' + mini('dc') +
      '<span class="aj-mk-sp"></span><b class="pos">+350</b></span></span>') +
    r(2, '<span class="aj-mk-btn">Sim, fiz</span><span class="aj-mk-btn sec">Não foi trade</span>'),
    ['O app viu itens saírem e entrarem: mostra o que você deu → o que recebeu e a diferença pelo value de hoje.',
      'Os mesmos botões, na mesma ordem, no Perfil e no Diário. "Sim, fiz" guarda a trade no Diário.'],
    'aj-diario', 'Ver tudo sobre o Diário');

  return '<section class="aj-cap" id="aj-telas"><div class="aj-cab"><span class="aj-eb">Legenda</span><h2>As telas num olhar</h2></div>' +
    '<p>Um trecho de cada tela, com as partes numeradas. Cada número tem uma linha embaixo.</p>' +
    perfil + anuncios + avaliar + item + diario + subir() + '</section>';
}

module.exports = { sinais, telas };
