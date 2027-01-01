// Avaliador de trade: as contas de uma trade (usadas em todas as telas e no widget), os dados
// da página (TH_D e TH_P) e a parte "Avaliar" da aba Trades.
const a = require('analise');
const cartao = require('cartao');

// Endereço falso usado pela página para falar com o Scriptable
// (interceptado em painel.js; nunca sai do iPhone).
const PONTE = 'https://trade-helper.invalid/';

function numero(x, padrao) {
  return typeof x === 'number' && isFinite(x) ? x : padrao;
}

// Variação em % com 1 casa; null quando não dá para comparar.
function pct1(antes, depois) {
  if (!(antes > 0) || !(depois >= 0)) return null;
  return Math.round(((depois - antes) / antes) * 1000) / 10;
}

// ---------- Funções compartilhadas pelas abas (também injetadas na página) ----------
// ATENÇÃO: são injetadas na página (toString), então não podem usar nada de fora
// delas, exceto as outras funções injetadas. Também rodam no Scriptable (avisos do widget).
// P = parâmetros vindos do config.js.

// Value base (o que vale na troca): o value do Rolimon's; sem value, o RAP.
// Item com value ignora o próprio RAP.
function valorEfetivo(i) {
  return i.value != null ? i.value : i.rap;
}

// Item a partir do catálogo enxuto (formato de prepararDados).
function itemDoCatalogo(C, id) {
  var c = C[id];
  if (!c) return null;
  return {
    id: String(id), nome: c[0], sigla: c[1], rap: c[2] >= 0 ? c[2] : 0, value: c[3] > 0 ? c[3] : null,
    dem: c[4], tend: c[5], projected: !!(c[6] & 1), hyped: !!(c[6] & 2), rare: !!(c[6] & 4),
    rap24: c[7], val24: c[8], doInventario: false, hold: false, serial: null, foraRolimons: false,
  };
}

// Totais de um lado da troca. Quem RECEBE Robux brutos (recebe=true) fica só com a parte sem
// a taxa. No Diário o número digitado é o que caiu na conta (recebe=false).
function somarLado(itens, robuxBruto, recebe, P) {
  var robux = recebe ? Math.floor(robuxBruto * (1 - P.taxaRobux)) : robuxBruto;
  var t = { value: robux, rap: robux, robux: robux, qtd: itens.length };
  itens.forEach(function (i) {
    t.value += valorEfetivo(i);
    t.rap += i.rap;
  });
  return t;
}

// Do ponto de vista de quem dá "td" e recebe "tr".
// Mesmo número de itens, mas você põe Robux para levar itens MAIORES que os seus:
// é upgrade (os Robux fazem o papel dos itens a mais). Sem isto, o "1 item +
// Robux por 1" das Ideias e das metas caía na régua do 1 por 1 ("Não vale a pena").
function tipoTrocaLados(td, tr) {
  if (!td.qtd || !tr.qtd) return null;
  if (td.qtd === tr.qtd) return td.robux > 0 && tr.value - tr.robux > td.value - td.robux ? 'upgrade' : null;
  return tr.qtd < td.qtd ? 'upgrade' : 'downgrade';
}

// Demanda média de um lado, ponderada pelo valor de cada item (ignora itens sem dado).
function demandaMediaLado(itens) {
  var soma = 0;
  var peso = 0;
  itens.forEach(function (i) {
    if (i.dem >= 0) {
      var w = Math.max(valorEfetivo(i), 1);
      soma += i.dem * w;
      peso += w;
    }
  });
  return peso ? soma / peso : null;
}

// Veredito ("vale ou não a pena"): 5 níveis + "Cuidado". A tela mostra só a cor dele; os
// motivos em texto são montados em anuncios-pagina.js (motivosDe).
// nivel: 0..4 (índice de NIVEIS), -1 = Cuidado, null = proposta incompleta.
function calcularVeredito(dou, rec, td, tr, tipo, robuxRecebo, P) {
  var NIVEIS = [
    { titulo: 'Não vale de jeito nenhum', cor: 'neg' },
    { titulo: 'Não vale a pena', cor: 'neg' },
    { titulo: 'Troca justa', cor: 'warn' },
    { titulo: 'Vale a pena', cor: 'pos' },
    { titulo: 'Vale muito a pena', cor: 'pos' },
  ];
  var temDou = td.qtd || td.robux;
  var temRec = tr.qtd || tr.robux;
  if (!temDou && !temRec) return null;
  if (!temDou || !temRec) return { titulo: 'Proposta incompleta', cor: 'sub', nivel: null };

  // 1. Nível pela diferença do value base (Robux como chegam), com a régua
  // da FORMA da trade (do seu ponto de vista): upgrade, downgrade ou sidegrade.
  var dif = tr.value - td.value;
  var pct = td.value > 0 ? (dif / td.value) * 100 : dif > 0 ? 100 : 0;
  var regua = tipo === 'upgrade' ? P.reguaUp : tipo === 'downgrade' ? P.reguaDown : null;
  var n;
  if (regua) n = pct >= regua[3] ? 4 : pct >= regua[2] ? 3 : pct >= regua[1] ? 2 : pct >= regua[0] ? 1 : 0;
  else n = pct >= P.forte ? 4 : pct >= P.faixa ? 3 : pct > -P.faixa ? 2 : pct > -P.forte ? 1 : 0;
  var forma = tipo || (td.qtd && tr.qtd ? 'sidegrade' : null);

  // 2. Demanda média dos dois lados: bem menor no que recebe, cai um nível.
  var mD = demandaMediaLado(dou);
  var mR = demandaMediaLado(rec);
  if (mD != null && mR != null && mR - mD <= -P.demRebaixa && n > 0) n--;

  // 2b. Você dá itens com demanda conhecida e a maior parte do value que recebe
  // é de itens sem dados de demanda: o veredito cai um nível.
  var valorItensRec = tr.value - tr.robux;
  var valorSemDem = 0;
  rec.forEach(function (i) {
    if (!(i.dem >= 0)) valorSemDem += valorEfetivo(i);
  });
  if (mD != null && valorItensRec > 0 && valorSemDem / valorItensRec > P.semDadosFracao && n > 0) n--;

  // 3. Alertas fortes viram "Cuidado".
  var cuidado = rec.some(function (i) {
    return i.projected || i.dem === 0 || (i.rap24 != null && i.rap24 >= P.alertaRap24);
  }) || dou.some(function (i) { return i.hold; });
  if (cuidado) return { titulo: 'Cuidado', cor: 'neg', nivel: -1, forma: forma };
  return { titulo: NIVEIS[n].titulo, cor: NIVEIS[n].cor, nivel: n, forma: forma };
}

// Chave de cor/estilo do veredito.
function corVeredito(v) {
  if (!v || v.nivel == null) return 'incompleta';
  return ['nenhum', 'neg', 'justa', 'pos', 'muito'][v.nivel] || 'cuidado';
}

function parametros(cfg) {
  const demandaCurta = {};
  for (let k = -1; k <= 4; k++) demandaCurta[k] = a.demandaCurta(k);
  return {
    semDadosFracao: cfg.DEMANDA_SEM_DADOS_FRACAO,
    faixa: cfg.FAIXA_JUSTA_PCT,
    forte: cfg.VEREDITO_FORTE_PCT,
    reguaUp: cfg.VEREDITO_UPGRADE_PCT,
    reguaDown: cfg.VEREDITO_DOWNGRADE_PCT,
    demRebaixa: cfg.DEMANDA_DIF_REBAIXA,
    alertaRap24: cfg.ALERTA_RAP_24H_PCT,
    taxaRobux: cfg.TAXA_ROBUX,
    maxItens: cfg.MAX_ITENS_POR_LADO,
    maxBusca: cfg.BUSCA_MAX_RESULTADOS,
    demandaCurta,
    ponte: PONTE,
    demVendas: cfg.CARTAO_DEMANDA_VENDAS,
    esperaLinhas: cfg.CARTAO_LINHA_ESPERA_MS,
    // v7.9: a régua de giro do Rafael (30/11) pinta as vendas/dia.
    giro: cartao.parametrosGiro(cfg),
  };
}

// ---------- Dados para a página ----------
// v8.27: trades guardadas (dados/salvas.json). Confere o que veio da página (ou do arquivo) e
// devolve só entradas válidas, no máximo 20, cada lado com 1 a MAX_ITENS_POR_LADO itens.
// v9: robuxRecebo é o número antes da taxa (br: 1). As guardadas antigas tinham o que chega:
// viram o número antes da taxa aqui.
const MAX_SALVAS = 20;
const TAXA = Number(require('config').TAXA_ROBUX) || 0;
function limparSalvas(lista, maxItens) {
  if (!Array.isArray(lista)) return [];
  const max = maxItens > 0 ? maxItens : 8;
  const ehId = (x) => /^\d{1,20}$/.test(String(x));
  const ehUaid = (x) => /^[\w-]{1,40}$/.test(String(x));
  const lado = (arr, comU) => {
    if (!Array.isArray(arr)) return [];
    const out = [];
    for (const e of arr) {
      if (!e || out.length >= max) continue;
      if (comU && e.u != null && ehUaid(e.u)) out.push({ u: String(e.u), id: ehId(e.id) ? String(e.id) : '' });
      else if (ehId(e.id)) out.push({ id: String(e.id) });
    }
    return out;
  };
  const inteiro = (v) => {
    const n = Math.floor(Number(v));
    return isFinite(n) && n > 0 ? n : 0;
  };
  const out = [];
  for (const s of lista) {
    if (!s || out.length >= MAX_SALVAS) continue;
    const dou = lado(s.dou, true);
    const recebo = lado(s.recebo, false);
    if (!dou.length || !recebo.length) continue;
    const rr = inteiro(s.robuxRecebo);
    out.push({
      dou,
      recebo,
      robuxDou: inteiro(s.robuxDou),
      robuxRecebo: s.br ? rr : Math.round(rr / (1 - TAXA)),
      br: 1,
      em: inteiro(s.em),
    });
  }
  return out;
}

// catalogo: items do Rolimon's; itens: inventário já montado (analise.montarItens);
// base: retrato do catálogo de ~24h atrás (ou null); miniaturas: { assetId: url }.
// v6.12: linhas = { assetId: cartao.linha } do que está guardado (vendas/dia).
function prepararDados(catalogo, itens, base, miniaturas, linhas, salvas) {
  const C = {};
  const b24 = base ? base.itens : null;
  for (const id of Object.keys(catalogo)) {
    const r = catalogo[id];
    if (!Array.isArray(r)) continue;
    const rap = numero(r[2], -1);
    const value = numero(r[3], -1);
    const flags = (r[7] === 1 ? 1 : 0) | (r[8] === 1 ? 2 : 0) | (r[9] === 1 ? 4 : 0);
    const b = b24 && b24[id];
    // [nome, sigla, rap, value, demanda, tendência, flags, rap 24h %, value 24h %]
    C[id] = [
      String(r[0] || ''),
      String(r[1] || ''),
      rap,
      value,
      numero(r[5], -1),
      numero(r[6], -1),
      flags,
      b ? pct1(b[0], rap) : null,
      b && value > 0 ? pct1(b[1], value) : null,
    ];
  }
  return { catalogo: C, inventario: inventarioCompacto(itens), miniaturas: miniaturas || {}, linhas: linhas || {}, salvas: salvas || [] };
}

// [uaid, assetId, serial, hold, nome, rap] (nome e rap servem para itens fora do Rolimon's).
function inventarioCompacto(itens) {
  return itens.map((i) => [i.uaid, String(i.assetId), i.serial || null, i.hold ? 1 : 0, i.nome, i.rap]);
}

// JSON seguro para colocar dentro de <script>.
function serializar(dados) {
  return JSON.stringify(dados)
    .replace(/</g, '\\u003c')
    .split(String.fromCharCode(0x2028)).join('\\u2028')
    .split(String.fromCharCode(0x2029)).join('\\u2029');
}

// ---------- HTML ----------
// Desenho guia-trade/prototipos/app-completo.html (avaliar): um cartão com os dois lados e o
// resultado. Os campos de Robux ficam fixos; o resto é desenhado na página (paginaAvaliar).
function ic(nome) {
  return '<svg class="an-i" aria-hidden="true"><use href="#an-i-' + nome + '"/></svg>';
}
function lado(k, titulo, campo) {
  return '<div class="an-ld"><h2>' + titulo + '</h2><span class="av-t" id="av-t-' + k + '"></span></div><div class="an-q4" id="av-' + k + '"></div>' +
    '<label class="num">' + ic('x') + '<input id="rb-' + k + '" inputmode="numeric" placeholder="' + campo + '" aria-label="' + campo + '" autocomplete="off"></label>';
}
function secao() {
  return '<div id="aba-avaliar" class="aba oculto"><div class="an-c">' + lado('recebo', 'Você recebe', 'Robux que você recebe') +
    '<div class="an-vs">' + ic('troca') + '</div>' + lado('dou', 'Você dá', 'Robux que você dá') + '<div id="av-res"></div></div></div>';
}
// A janela que as telas de Trades, o Início e os Ajustes dividem (window.thJan).
function folhas() {
  return '<div id="jan-fundo" class="fundo oculto"></div><div id="jan" class="folha oculto" role="dialog" aria-modal="true"></div>';
}

function css() {
  return `
/* ===== Avaliar e a janela dividida (v9, desenho guia-trade/prototipos/app-completo.html) ===== */
.av-t{gap:0!important}
/* O X da vaga: o toque vale numa área maior que o desenho. */
[data-tira] .an-ok::after{content:"";position:absolute;top:-5px;right:-5px;bottom:-13px;left:-13px}
.an-c .num{margin-top:8px}
.av-nada{justify-content:center;color:var(--sub)}
#av-res .pr{margin-top:10px}
.an-pq.solto{margin-top:8px;padding-top:4px;border-top:1px solid #2b2f35}
.an-tt{display:flex;align-items:center;gap:4px}
.an-tt:not(:empty){margin-left:4px;padding-left:10px;border-left:1px solid #fff6}
#jan .an-q4+.num{margin-top:12px}
#jan .num+h3{margin-top:16px}
#jan h3 span{display:flex;align-items:center;gap:4px;font-size:16px;color:var(--rap)}
#jan>.an-fim{margin-top:20px}
#jan .an-grade+.an-fim{margin-top:8px}
/* Os botões ao lado do título das partes Avaliar e Diário. */
#av-limpa,#dia-mais{display:none}
body[data-aba=avaliar] #av-limpa,body[data-aba=diario] #dia-mais{display:grid}
:is(#av-limpa,#dia-mais) .an-i{width:21px;height:21px}
#jan .in-busca{margin-bottom:12px}
.btn.apaga{background:#c93035;box-shadow:none;padding:0 16px}
.btn.apaga .an-i{width:19px!important;height:19px!important}
/* Botão que vira ✓ (thVira) e os pontinhos quando ele guarda uma coisa boa (thFesta). */
.vira{display:grid!important;place-items:center;justify-self:center;min-width:0;padding:0!important;overflow:hidden}
.vira>*{grid-area:1/1;transition:opacity .16s}
.vira>span{display:flex;align-items:center;gap:7px}
.vira>i{width:22px;height:22px;border:3px solid #ffffff50;border-top-color:#fff;border-radius:50%;animation:anGira .6s linear infinite}
.vira>svg{width:26px!important;height:26px!important}
.vira>span,.vira>svg,.vira.foi>i{opacity:0}
.vira.foi>svg{opacity:1}
.vira.foi{background:#128a45;box-shadow:none}
.ponto{position:fixed;z-index:70;width:8px;height:8px;margin:-4px;border-radius:50%;pointer-events:none}
`;
}

// ---------- Código que roda DENTRO da página ----------
// Ponte das miniaturas (página -> Scriptable -> página). Roda antes de todas as telas.
function paginaAvaliador(D, P) {
  var THUMBS = D.miniaturas || (D.miniaturas = {});
  var tentados = {};
  window.thPedirMiniaturas = function (ids) {
    var faltam = [];
    ids.forEach(function (id) {
      if (id && !THUMBS[id] && !tentados[id] && faltam.indexOf(id) < 0) faltam.push(id);
    });
    if (!faltam.length) return;
    faltam = faltam.slice(0, 100);
    faltam.forEach(function (id) { tentados[id] = 1; });
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = P.ponte + 'miniaturas?ids=' + faltam.join(',');
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
  };
  window.receberMiniaturas = function (m) {
    var novas = 0;
    for (var id in m || {}) {
      if (m[id] && !THUMBS[id]) {
        THUMBS[id] = m[id];
        novas++;
      }
    }
    // As fotos entram no lugar em todas as telas (anuncios-pagina.js).
    if (novas && window.thAoReceberMiniaturas) window.thAoReceberMiniaturas();
  };
}

// Vem depois dos Anúncios (window.thAN): a janela dividida, a escolha de itens, a parte
// Avaliar e as trades guardadas.
function paginaAvaliar(D, P) {
  var A = window.thAN;
  if (!A) return;
  var esc = A.esc;
  var ic = A.ic;
  var MAX = 4;
  function $(id) { return document.getElementById(id); }
  function inteiro(v) {
    var n = Math.floor(Number(v));
    return isFinite(n) && n > 0 ? n : 0;
  }

  // ---------- Janela dividida ----------
  // window.thJan.abrir({ html(), tocar(botão), digitar(campo), sair() }): sair é chamado
  // quando ele fecha pelo X ou tocando fora. redesenhar() refaz o miolo.
  var J = null;
  function pintar() {
    A.fecharBalao();
    $('jan').innerHTML = J.html();
  }
  function fechar() {
    if (!J) return;
    J = null;
    A.fecharBalao();
    $('jan-fundo').classList.add('oculto');
    $('jan').classList.add('oculto');
  }
  function sair() {
    var j = J;
    fechar();
    if (j && j.sair) j.sair();
  }
  window.thJan = {
    abrir: function (j) {
      var ja = !!J;
      J = j;
      window.thMsg.some();
      pintar();
      $('jan-fundo').classList.remove('oculto');
      $('jan').classList.remove('oculto');
      $('jan').scrollTop = 0;
      A.anima($('jan'), [{ opacity: ja ? 0.3 : 0, transform: 'translateY(-50%) scale(' + (ja ? 0.98 : 0.9) + ')' }, { opacity: 1, transform: 'translateY(-50%)' }], 0, ja ? 200 : 340);
      A.detalhes($('jan'));
    },
    redesenhar: function () { if (J) pintar(); },
    fechar: fechar,
    // Título com o X (ou com o que vier no lugar dele).
    topo: function (t, x) {
      return '<div class="fo-topo"><b>' + t + '</b>' + (x || '<button type="button" class="mais" data-sai="1" aria-label="Fechar">' + ic('xis') + '</button>') + '</div>';
    },
  };
  $('jan-fundo').addEventListener('click', sair);
  $('jan').addEventListener('scroll', A.fecharBalao, { passive: true });
  $('jan').addEventListener('click', function (ev) {
    var b = ev.target.closest('button');
    if (!J || !b || b.disabled) return;
    if (b.hasAttribute('data-sai')) sair();
    else if (J.tocar) J.tocar(b, ev.target);
  });
  $('jan').addEventListener('input', function (ev) { if (J && J.digitar) J.digitar(ev.target); });

  // Campo de Robux: só números, com os pontos; devolve o número.
  window.thRobux = function (campo) {
    var v = Number(campo.value.replace(/\D/g, '').slice(0, 7)) || 0;
    campo.value = v ? fmtNum(v) : '';
    return v;
  };

  // ---------- Confirmar com gosto ----------
  var dedo = [0, 0];
  var travado = false;
  document.addEventListener('pointerdown', function (ev) { dedo = [ev.clientX, ev.clientY]; }, true);
  document.addEventListener('click', function (ev) {
    if (!travado) return;
    ev.stopPropagation();
    ev.preventDefault();
  }, true);
  window.thFesta = function () {
    if (A.calmo() || !document.body.animate) return;
    for (var i = 0; i < 12; i++) {
      (function (g, r, d) {
        g.className = 'ponto';
        g.style.cssText = 'left:' + dedo[0] + 'px;top:' + dedo[1] + 'px;background:' + ['#a685ff', '#c4b0ff', '#22e06b'][i % 3];
        document.body.appendChild(g);
        g.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translate(' + Math.cos(r) * d + 'px,' + Math.sin(r) * d + 'px) scale(.3)' }],
          { duration: 650, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'forwards' }).onfinish = function () { g.remove(); };
      })(document.createElement('i'), i / 12 * Math.PI * 2, 44 + i % 3 * 18);
    }
  };
  // O botão gira, vira ✓ e só então faz a ação.
  window.thVira = function (b, fim) {
    if (A.calmo() || !b.animate) { fim(); return; }
    var w = b.offsetWidth;
    var h = b.offsetHeight;
    var era = b.innerHTML;
    var LENTO = 'cubic-bezier(.2,.8,.2,1)';
    travado = true;
    b.innerHTML = '<span>' + era + '</span><i></i>' + ic('ok');
    b.classList.add('vira');
    var enc = b.animate([{ width: w + 'px' }, { width: h + 'px' }], { duration: 260, easing: LENTO, fill: 'forwards' });
    setTimeout(function () {
      b.classList.add('foi');
      b.animate([{ transform: 'scale(.85)' }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.3,1.6,.5,1)' });
    }, 430);
    setTimeout(function () {
      travado = false;
      fim();
      setTimeout(function () {
        enc.cancel();
        b.classList.remove('vira', 'foi');
        b.innerHTML = era;
        b.animate([{ width: h + 'px' }, { width: w + 'px' }], { duration: 260, easing: LENTO });
      }, 450);
    }, 850);
  };

  // ---------- Itens ----------
  function doCatalogo(id, nome) {
    var i = itemDoCatalogo(D.catalogo, id) || { id: String(id), nome: nome || 'Item ' + id, rap: 0, value: null, dem: -1, tend: -1 };
    i.vb = valorEfetivo(i);
    return i;
  }
  // e = { u: uaid, id } (item dele) ou { id }. O que saiu do inventário aparece pelo catálogo.
  function itemDe(e) {
    var meu = e.u ? A.carteira().filter(function (i) { return i.uaid === String(e.u); })[0] : null;
    return meu || (e.id ? doCatalogo(e.id) : null);
  }
  function itensDe(l) { return l.map(itemDe).filter(Boolean); }

  // Os 4 lugares de um lado: o item com o X ou o "+". tags (só nos anúncios) = quadros já
  // prontos, que vêm depois dos itens.
  function vagas(itens, chave, tags) {
    var h = '';
    var t = tags || [];
    for (var n = 0; n < Math.max(MAX, itens.length + t.length); n++) {
      var i = itens[n];
      h += !i && t[n - itens.length] ? t[n - itens.length] : i ? '<button type="button" class="an-q" data-tira="' + chave + ',' + n + '" aria-label="Tirar ' + esc(i.nome) + '">' + A.miniatura(i.id) +
        (i.hold ? '<span class="in-re so">' + ic('relogio') + '</span>' : '') + '<i class="an-ok">' + ic('xis') + '</i></button>'
        : '<button type="button" class="an-q livre" data-pega="' + chave + '" aria-label="Escolher item">' + ic('mais') + '</button>';
    }
    return h;
  }

  // ---------- Janela de escolher itens ----------
  // o = { titulo, meu (os itens dele; senão, o catálogo com busca), sel: [entradas],
  // mudou(entradas) a cada toque, pronto(), sair(), max (4), hold (marca os em hold) }.
  function escolher(o) {
    var max = o.max || MAX;
    var q = '';
    var sel = o.sel.map(function (e) { return String(o.meu ? e.u || e.id : e.id); });
    var ini = sel.slice();
    var por = {};
    function chave(i) { return String(o.meu ? i.uaid : i.id); }
    function lista() {
      if (o.meu) {
        var l = A.carteira();
        var dentro = function (i) { return ini.indexOf(chave(i)) >= 0; };
        return l.filter(dentro).concat(l.filter(function (i) { return !dentro(i); }));
      }
      var t = q.trim().toLowerCase();
      var ids = A.buscar(t);
      if (!t) ids = ini.concat(ids.filter(function (id) { return ini.indexOf(String(id)) < 0; }));
      return ids.map(function (id) { return doCatalogo(id); });
    }
    function grade() {
      var l = lista();
      A.pedirMiniaturas(l.map(function (i) { return i.id; }));
      return l.map(function (i) {
        var k = chave(i);
        por[k] = i;
        var on = sel.indexOf(k) >= 0;
        return A.celula(i, 'data-k="' + esc(k) + '"' + (sel.length >= max && !on ? ' disabled' : ''), on, o.hold);
      }).join('') || '<p>' + (q.trim() ? 'Nenhum item com esse nome' : 'Nenhum item ainda') + '</p>';
    }
    function total() {
      var t = sel.reduce(function (s, k) { return s + (por[k] ? por[k].vb : 0); }, 0);
      return t ? ic('x') + A.curto(t) : '';
    }
    function valer() {
      var cs = $('jan').querySelectorAll('[data-k]');
      for (var n = 0; n < cs.length; n++) {
        var on = sel.indexOf(cs[n].getAttribute('data-k')) >= 0;
        cs[n].setAttribute('aria-pressed', on);
        cs[n].disabled = !on && sel.length >= max;
      }
      $('jan-n').textContent = sel.length + ' de ' + max;
      $('jan-t').innerHTML = total();
      o.mudou(sel.map(function (k) { return o.meu ? { u: k, id: por[k] ? por[k].id : '' } : { id: k }; }));
    }
    window.thJan.abrir({
      html: function () {
        var g = grade();
        return window.thJan.topo(o.titulo, '<small id="jan-n">' + sel.length + ' de ' + max + '</small>') +
          (o.meu ? '' : '<label class="in-busca">' + ic('lupa') + '<input id="jan-q" placeholder="Buscar item" aria-label="Buscar item" value="' + esc(q) + '" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></label>') +
          '<div class="an-grade" id="jan-g">' + g + '</div><div class="an-fim"><button type="button" class="btn sec" data-zera="1">Limpar</button>' +
          '<button type="button" class="btn" data-pronto="1">Pronto<span class="an-tt" id="jan-t">' + total() + '</span></button></div>';
      },
      tocar: function (b) {
        var k = b.getAttribute('data-k');
        if (b.hasAttribute('data-pronto')) { o.pronto(); return; }
        if (k) {
          var n = sel.indexOf(k);
          if (n < 0) sel.push(k);
          else sel = sel.filter(function (x) { return x !== k; });
        } else sel = [];
        valer();
      },
      digitar: function (el) {
        q = el.value;
        $('jan-g').innerHTML = grade();
      },
      sair: o.sair,
    });
  }

  // ---------- Uma trade ----------
  // t = { dou: [itens], rec: [itens], rd, rr, liq: os Robux recebidos já são o que caiu na
  // conta (Diário) }. O resultado serve para as peças de window.thAN.
  function montar(t) {
    var rd = t.rd || 0;
    var rr = t.rr || 0;
    var td = somarLado(t.dou, rd, false, P);
    var tr = somarLado(t.rec, rr, !t.liq, P);
    var tipo = tipoTrocaLados(td, tr);
    return {
      dou: t.dou, rec: t.rec, robuxDou: rd, robux: rr, liq: !!t.liq, td: td, tr: tr, tipo: tipo,
      v: calcularVeredito(t.dou, t.rec, td, tr, tipo, rr, P),
      pct: td.value > 0 ? (tr.value - td.value) / td.value * 100 : null,
    };
  }
  // Toque num item ou no resultado de uma trade desenhada: abre o balão. true = tratou.
  function tocarPeca(alvo, r) {
    var q = alvo.closest('[data-q]');
    var v = q ? null : alvo.closest('[data-v]');
    if (!r || (!q && !v)) return false;
    if (q) {
      var p = q.getAttribute('data-q').split(',');
      A.balaoItem(q, r[p[0]][Number(p[1])]);
    } else A.balaoMotivos(v, r);
    return true;
  }
  function lados(r, a, b) {
    return A.ladoHtml(a || 'Você recebe', r.rec, r.robux, r.tr, 'rec') + '<div class="an-vs">' + ic('troca') + '</div>' +
      A.ladoHtml(b || 'Você dá', r.dou, r.robuxDou, r.td, 'dou');
  }
  // O dia como o desenho mostra: "Hoje", "Ontem" ou "26 dez".
  function dia(ms) {
    var d = new Date(ms);
    var h = new Date();
    var n = Math.round((new Date(h.getFullYear(), h.getMonth(), h.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
    if (n <= 1 && n >= 0) return n ? 'Ontem' : 'Hoje';
    return d.getDate() + ' ' + 'jan fev mar abr mai jun jul ago set out nov dez'.split(' ')[d.getMonth()] + (d.getFullYear() === h.getFullYear() ? '' : ' ' + d.getFullYear());
  }
  window.thTrade = { montar: montar, lados: lados, dia: dia, tocar: tocarPeca, vagas: vagas, escolher: escolher, item: doCatalogo, itens: itensDe };

  // ---------- Avaliar ----------
  // prop = { dou: [{ u, id }], recebo: [{ id }], robuxDou, robuxRecebo (antes da taxa) }.
  var prop = { dou: [], recebo: [], robuxDou: 0, robuxRecebo: 0 };
  function limpa(t) {
    var meus = {};
    A.carteira().forEach(function (i) { meus[i.uaid] = 1; });
    return {
      // Item que saiu do inventário fica de fora.
      dou: (t.dou || []).filter(function (e) { return e.u ? meus[e.u] : D.catalogo[e.id]; }).slice(0, P.maxItens || MAX).map(function (e) { return e.u ? { u: String(e.u), id: String(e.id || '') } : { id: String(e.id) }; }),
      recebo: (t.recebo || []).filter(function (e) { return D.catalogo[e.id]; }).slice(0, P.maxItens || MAX).map(function (e) { return { id: String(e.id) }; }),
      robuxDou: inteiro(t.robuxDou),
      robuxRecebo: inteiro(t.robuxRecebo),
    };
  }
  function tem() { return !!(prop.dou.length || prop.recebo.length || prop.robuxDou || prop.robuxRecebo); }
  function chaveTrade(t) {
    function l(x) { return (x || []).map(function (e) { return e.u ? 'u' + e.u : 'i' + e.id; }).sort().join(','); }
    return l(t.dou) + '|' + l(t.recebo) + '|' + inteiro(t.robuxDou) + '|' + inteiro(t.robuxRecebo);
  }
  function totais(itens, t) {
    if (!itens.length && !t.robux) return '';
    return '<span class="v">' + ic('x') + A.curto(t.value) + '</span><span><i>RAP</i>' + ic('x') + A.curto(t.rap) + '</span>';
  }
  // Avisa quando a trade não dá para fazer: item em hold, ou Robux acima da metade do RAP dos
  // itens do lado (regra do Roblox).
  function naoDa(r) {
    var h = r.dou.filter(function (i) { return i.hold; })[0];
    function metade(l) { return Math.floor(l.reduce(function (s, i) { return s + i.rap; }, 0) / 2); }
    var t = '';
    if (h) {
      var f = window.thItens && window.thItens.falta(h);
      t = '<b>Ainda não dá para fazer</b><small>' + esc(h.nome) + ': ' + (f ? 'livre em ' + f.t : 'em hold') + '.</small>';
    } else {
      var x = r.robux > metade(r.rec) ? metade(r.rec) : r.robuxDou > metade(r.dou) ? metade(r.dou) : -1;
      if (x >= 0) t = '<b>Robux demais</b><small>O máximo aqui é ' + fmtNum(x) + ', metade do RAP.</small>';
    }
    return t ? '<div class="pr">' + ic('erro') + '<span>' + t + '</span></div>' : '';
  }
  var atual = null;
  // rolar = os números que mudaram giram até o valor novo.
  function desenharRes(rolar) {
    var dou = itensDe(prop.dou);
    var rec = itensDe(prop.recebo);
    atual = montar({ dou: dou, rec: rec, rd: prop.robuxDou, rr: prop.robuxRecebo });
    $('av-t-dou').innerHTML = totais(dou, atual.td);
    $('av-t-recebo').innerHTML = totais(rec, atual.tr);
    $('av-limpa').classList.toggle('oculto', !tem());
    var el = $('av-res');
    var h = dou.length && rec.length ? naoDa(atual) + '<div class="an-pe">' + A.vereditoHtml(atual) + '<button type="button" class="btn" data-guarda="1" style="padding:0 20px">Guardar</button></div>' + A.motivosHtml(atual, 'solto')
      : '<div class="an-pe av-nada">Escolha itens dos dois lados</div>';
    if (el.thH === h) return;
    A.fecharBalao();
    el.thH = h;
    el.innerHTML = h;
    if (rolar) A.detalhes(el);
  }
  function desenhar(rolar) {
    if ($('aba-avaliar').classList.contains('oculto')) return;
    ['dou', 'recebo'].forEach(function (k) {
      var h = vagas(itensDe(prop[k]), k);
      if ($('av-' + k).thH === h) return;
      $('av-' + k).thH = h;
      $('av-' + k).innerHTML = h;
    });
    desenharRes(rolar);
  }
  function mudou() {
    try { localStorage.setItem('proposta', JSON.stringify(Object.assign({ br: 1 }, prop))); } catch (e) {}
    A.pedirLinhas(itensDe(prop.dou.concat(prop.recebo)).filter(function (i) { return D.catalogo[i.id] && A.vendas(i) == null; }).map(function (i) { return i.id; }));
    A.pedirMiniaturas(itensDe(prop.dou.concat(prop.recebo)).map(function (i) { return i.id; }));
    desenhar(true);
  }
  function por(t) {
    prop = t;
    $('rb-dou').value = prop.robuxDou ? fmtNum(prop.robuxDou) : '';
    $('rb-recebo').value = prop.robuxRecebo ? fmtNum(prop.robuxRecebo) : '';
    mudou();
  }
  // Põe uma trade no Avaliar e mostra a tela. A que estava lá volta pelo "Desfazer".
  window.thAvaliarTrade = function (t) {
    var antes = prop;
    por(limpa(t));
    window.thAba('avaliar');
    if (antes.dou.length && antes.recebo.length && chaveTrade(antes) !== chaveTrade(prop)) {
      window.thMsg('Trocou a trade do Avaliar', function () { por(antes); });
    }
  };
  window.thAbrirAvaliar = function () {
    desenhar();
    A.umAum($('av-res').querySelectorAll('li'));
  };
  // Vendas, uso nas trades ou holds novos.
  window.thAvaliarMudou = function () { A.noFundo('avaliar', function () { desenhar(); }); };

  // ---------- Guardadas (dados/salvas.json, pela ponte 'salvas') ----------
  var SALVAS = Array.isArray(D.salvas) ? D.salvas : [];
  function gravarSalvas() {
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = P.ponte + 'salvas?d=' + encodeURIComponent(JSON.stringify(SALVAS)) + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    if (window.thGuardadasMudou) window.thGuardadasMudou();
  }
  function guardar(b) {
    var k = chaveTrade(prop);
    if (SALVAS.some(function (s) { return chaveTrade(s) === k; })) { window.thMsg('Já está guardada'); return; }
    window.thVira(b, function () {
      var antes = SALVAS;
      SALVAS = [Object.assign({ br: 1, em: Date.now() }, JSON.parse(JSON.stringify(prop)))].concat(SALVAS).slice(0, 20);
      gravarSalvas();
      window.thFesta();
      window.thMsg('Guardada em Ideias', function () { SALVAS = antes; gravarSalvas(); });
    });
  }
  window.thGuardadas = {
    lista: function () {
      return SALVAS.map(function (s) {
        var r = montar({ dou: itensDe(s.dou), rec: itensDe(s.recebo), rd: s.robuxDou, rr: s.robuxRecebo });
        r.em = s.em;
        return r;
      });
    },
    tirar: function (j) {
      var antes = SALVAS;
      SALVAS = SALVAS.filter(function (s, n) { return n !== j; });
      gravarSalvas();
      window.thMsg('Trade apagada', function () { SALVAS = antes; gravarSalvas(); });
    },
    mudar: function (j) { if (SALVAS[j]) window.thAvaliarTrade(SALVAS[j]); },
  };

  // ---------- Toques ----------
  $('aba-avaliar').addEventListener('click', function (ev) {
    var b = ev.target.closest('button');
    if (!b) return;
    var x = b.getAttribute('data-tira');
    var k = b.getAttribute('data-pega');
    if (x) {
      // Na foto abre o balão; só o X tira.
      if (!ev.target.closest('.an-ok')) return A.balaoItem(b, itensDe(prop[x.split(',')[0]])[Number(x.split(',')[1])]);
      prop[x.split(',')[0]].splice(Number(x.split(',')[1]), 1);
      mudou();
    } else if (k) {
      escolher({
        titulo: k === 'dou' ? 'Eu dou estes itens' : 'Eu recebo estes itens', meu: k === 'dou', sel: prop[k],
        mudou: function (l) { prop[k] = l; },
        pronto: function () { window.thJan.fechar(); mudou(); },
        sair: mudou,
      });
    } else if (b.hasAttribute('data-guarda')) guardar(b);
    else tocarPeca(b, atual);
  });
  ['dou', 'recebo'].forEach(function (k) {
    var campo = $('rb-' + k);
    campo.addEventListener('input', function () {
      prop[k === 'dou' ? 'robuxDou' : 'robuxRecebo'] = window.thRobux(campo);
      desenharRes();
    });
    campo.addEventListener('focus', function () { document.body.classList.add('digitando'); });
    campo.addEventListener('blur', function () { document.body.classList.remove('digitando'); mudou(); });
  });
  $('av-limpa').addEventListener('click', function () {
    var antes = prop;
    por({ dou: [], recebo: [], robuxDou: 0, robuxRecebo: 0 });
    window.thMsg('Trade limpa', function () { por(antes); });
  });

  // ---------- Início ----------
  try {
    var s = JSON.parse(localStorage.getItem('proposta') || 'null');
    if (s && s.br) por(limpa(s));
  } catch (e) {}
  if (!$('aba-avaliar').classList.contains('oculto')) desenhar();
}

// <script> com as funções auxiliares e os dados (TH_D e TH_P são globais: todas as telas usam).
function script(json, cfg) {
  return (
    '<script>\n' +
    a.fmtNum.toString() + '\n' +
    a.fmtPct.toString() + '\n' +
    a.fmtPctSinal.toString() + '\n' +
    valorEfetivo.toString() + '\n' +
    itemDoCatalogo.toString() + '\n' +
    somarLado.toString() + '\n' +
    tipoTrocaLados.toString() + '\n' +
    demandaMediaLado.toString() + '\n' +
    calcularVeredito.toString() + '\n' +
    corVeredito.toString() + '\n' +
    cartao.giroCor.toString() + '\n' +
    cartao.notaItem.toString() + '\n' +
    'var TH_D = ' + json + ';\n' +
    'var TH_P = ' + serializar(parametros(cfg)) + ';\n' +
    '(' + paginaAvaliador.toString() + ')(TH_D, TH_P);\n' +
    '</script>'
  );
}
// <script> da parte Avaliar: vem depois dos Anúncios.
function tela() {
  return '<script>\nif (typeof TH_D !== "undefined") (' + paginaAvaliar.toString() + ')(TH_D, TH_P);\n</script>';
}

module.exports = {
  PONTE,
  parametros,
  // v6.2: para a análise dos anúncios fora da página (notificações do widget).
  compartilhadas: { valorEfetivo, itemDoCatalogo, somarLado, tipoTrocaLados, calcularVeredito },
  prepararDados,
  limparSalvas,
  inventarioCompacto,
  serializar,
  secao,
  folhas,
  css,
  script,
  tela,
};
