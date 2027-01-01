// Aba Anúncios > Meus e "Onde postar anúncios" dos Ajustes (v9, desenho
// guia-trade/prototipos/app-completo.html: meusAds e emLinhas). O nome do arquivo é antigo: o
// loader só carrega o que está na lista do versao.json. Quem publica é o motor (ajuda-base.js).
const avaliador = require('avaliador');

function css() {
  return `
/* ===== Anúncios > Meus ===== */
#aba-anuncios.meus>:not(#an-meus),#aba-anuncios:not(.meus)>#an-meus{display:none!important}
#an-meus{display:grid;gap:8px}
.mu-lg{display:flex;align-items:center;gap:12px;min-height:72px}
.mu-lg>div{flex:1;min-width:0}
.mu-lg small{display:block;font-size:15px;line-height:20px;color:var(--sub)}
.mu-lg strong{display:block;font-size:42px;line-height:50px;font-weight:800;letter-spacing:-1px;color:var(--rap);white-space:nowrap}
.mu-lg strong.par{color:var(--sub)}
.mu-sit{display:flex;justify-content:space-between;margin-top:10px;font-size:15px;line-height:19px;font-weight:600}
.mu-sit i{text-align:right;font-style:normal;font-weight:500;color:var(--sub)}
.mu-barra{display:block;height:8px;margin-top:4px;border-radius:4px;background:#0008;overflow:hidden}
.mu-barra i{display:block;height:100%;border-radius:4px;background:var(--botao)}
.mu-topo{display:flex;align-items:center;gap:8px;min-height:44px;margin-bottom:8px}
.mu-topo>div{flex:1;min-width:0}
.mu-topo b,.mu-topo small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mu-topo b{font-size:17px;line-height:21px}
.mu-topo small{font-size:14px;line-height:18px;color:var(--sub)}
.mu-dq{display:flex;align-items:center;gap:8px;min-height:44px}
.mu-dq+.mu-dq{margin-top:6px}
.mu-dq>small{flex:none;width:42px;font-size:15px;color:var(--sub)}
.mu-dq>span{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.mu-dq .an-q{width:44px;border-radius:11px}
.mu-dq .an-cai{top:-4px;right:-4px}
.mu-dq u{height:28px;padding:0 9px;border:1px solid #4b515b;border-top-color:#666d78;border-radius:14px;background:linear-gradient(#41464f,#30343b);font-size:13px;font-weight:600;line-height:26px;text-decoration:none}
.mu-txt{margin:0 0 12px;color:#b9bec6}
.mu-frase{min-height:72px;padding:12px 14px;border:1.5px solid var(--fio);border-radius:16px;font-weight:600;overflow-wrap:anywhere}
@media(max-width:389px){.mu-lg strong{font-size:36px}}
`;
}

// Roda na página. S = o estado do motor (paraPagina).
function paginaFila(A, PONTE, S) {
  var AN = A.AN;
  var ic = A.ic;
  var J = window.thJan;
  var NOMES = { roli: 'Rolimon’s', rout: 'RoUtility' };
  var eu = String(AN.meuId || '');
  var ver = false; // "Meus" aberto
  var aba = $('aba-anuncios');
  var raiz = $('an-meus');
  // jan = a janela da frase; espera = pedido no ar; falhou = o Rolimon's não achou a frase.
  var jan = null;
  function $(id) { return document.getElementById(id); }
  function pedir(a, extra) {
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = PONTE + 'fila?a=' + a + '&u=' + eu + (extra || '') + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
  }
  function sites() { return Object.keys(S.sites); }
  function chave(on, dados, nome, sim) {
    return '<button type="button" class="aj-k" ' + dados + ' aria-label="' + nome + '" aria-pressed="' + !!on + '">' + (on ? sim || 'Ligado' : 'Desligado') + '</button>';
  }
  function tempo(ms) {
    var m = Math.max(1, Math.ceil(ms / 60000));
    return m < 60 ? m + ' min' : m < 1440 ? Math.round(m / 60) + 'h' : Math.round(m / 1440) + (m < 2160 ? ' dia' : ' dias');
  }

  // ---------- Montar os anúncios ----------
  // 'livre', 'hold' (tem, mas não dá para trocar agora) ou '' (não tem ou "Usar nas trades" desligado).
  function situacao(ids) {
    var n = {};
    var r = 'livre';
    ids.forEach(function (id) {
      n[id] = (n[id] || 0) + 1;
      if (n[id] <= (AN.porAsset[id] || []).length || r === '') return;
      r = AN.emHold[id] && !AN.ocultos[id] ? 'hold' : '';
    });
    return r;
  }
  function ad(dou, quer, tags) {
    return { k: [dou, quer, tags].map(function (l) { return l.slice().sort().join(); }).join('|'), dou: dou, quer: quer, tags: tags, on: true, t: 0 };
  }
  // Pedindo itens: as trocas das Ideias. Com tags (do lado de quem anuncia): os maiores itens
  // pedem downgrade e os grupos pedem upgrade, com any e demand.
  var MAX_ITEM = 8;
  var MAX_TAG = 12;
  function novos() {
    var ids = function (l) { return l.map(function (i) { return String(i.id); }); };
    var a = (window.thPlanoTrocas ? window.thPlanoTrocas() : []).map(function (x) { return ad(ids(x.dou), ids(x.rec), []); });
    var l = ids(AN.meusOrdenados).filter(function (id, k, t) { return t.indexOf(id) === k; });
    var b = [];
    var fortes = l.slice(0, Math.max(1, Math.min(4, Math.ceil(l.length / 3))));
    var grupos = [[0, 2], [0, 3], [1, 3], [0, 4], [2, 5], [1, 5], [3, 7], [4, 6]].map(function (p) { return l.slice(p[0], p[1]); })
      .filter(function (g) { return g.length > 1; });
    var PF = [['downgrade'], ['downgrade', 'demand'], ['any', 'downgrade']];
    var PG = [['upgrade'], ['demand', 'upgrade'], ['any', 'upgrade'], ['any', 'demand']];
    for (var v = 0; v < 2; v++) {
      for (var k = 0; k < Math.max(fortes.length, grupos.length); k++) {
        if (fortes[k]) b.push(ad([fortes[k]], [], PF[(k + v) % 3]));
        if (grupos[k]) b.push(ad(grupos[k], [], PG[(k + v * 2) % 4]));
      }
    }
    var r = [];
    for (var n = 0; n < Math.max(a.length, b.length); n++) {
      if (b[n]) r.push(b[n]);
      if (a[n]) r.push(a[n]);
    }
    return r;
  }
  // Fica o que ainda vale; entra o que falta. Só grava se mudou.
  var montado = null; // os itens livres da última montagem
  function montarLista() {
    if (!eu || !AN.meus.length) return;
    montado = AN.meusOrdenados;
    var n = { item: 0, tag: 0 };
    var l = [];
    function por(x) {
      var tipo = x.quer.length ? 'item' : 'tag';
      if (l.some(function (y) { return y.k === x.k; }) || n[tipo] >= (tipo === 'item' ? MAX_ITEM : MAX_TAG)) return;
      n[tipo]++;
      l.push(x);
    }
    S.itens.forEach(function (x) {
      var s = situacao(x.dou);
      if (!s || x.quer.some(function (id) { return AN.donos[id]; })) return;
      if (s === 'livre' && x.quer.length && window.thPlanoVale && !window.thPlanoVale(x.dou, x.quer)) return;
      por(x);
    });
    novos().forEach(por);
    function texto(t) { return t.map(function (x) { return x.k; }).join(';'); }
    if (texto(l) === texto(S.itens)) return;
    S.itens = l;
    pedir('lista', '&d=' + encodeURIComponent(texto(l)));
    desenhar();
  }

  // ---------- Desenho ----------
  function problema(txt, dados, botao) {
    return '<div class="pr">' + ic('aviso') + '<span><b>Anúncios parados</b><small>' + txt + '</small></span><button type="button" class="btn" ' + dados + '>' + botao + '</button></div>';
  }
  // O site que libera antes: { em, k } ou null.
  function proximo() {
    return sites().map(function (s) { return S.sites[s]; }).filter(function (x) { return x.on && !x.parou && x.k; })
      .sort(function (a, b) { return a.em - b.em; })[0] || null;
  }
  function cima() {
    var h = '';
    sites().forEach(function (s) {
      var x = S.sites[s];
      if (x.parou === 'acesso') h += problema('Sem acesso ao ' + NOMES[s], 'data-conecta="' + s + '"', 'Conectar');
      else if (x.parou) h += problema('O ' + NOMES[s] + (x.parou === 'recusou' ? ' recusou' : ' bloqueou'), 'data-tenta="' + s + '"', 'Tentar');
    });
    var on = sites().filter(function (s) { return S.sites[s].on; });
    if (!on.length) return h || problema('Sem acesso ao Rolimon’s', 'data-conecta="roli"', 'Conectar');
    var p = proximo();
    return h + '<div class="an-c"><div class="mu-lg"><div><small>' + (!S.ligada ? 'Nada sai sozinho' : p ? 'Próximo anúncio em' : 'Nenhum anúncio para sair') + '</small><strong' +
      (S.ligada && p ? '' : ' class="par"') + '>' + (!S.ligada ? 'Pausado' : p ? tempo(p.em - Date.now()) : 'Esperando') + '</strong></div>' +
      chave(S.ligada, 'data-auto="1"', 'Postar anúncios sozinho') + '</div>' + on.map(function (s) {
        var x = S.sites[s];
        return '<div class="mu-sit">' + NOMES[s] + '<i>' + (x.soApp ? 'Só com o app aberto · ' : '') + x.uso + ' de 60 em 24 h</i></div><span class="mu-barra"><i style="width:' + Math.min(100, x.uso / 0.6) + '%"></i></span>';
      }).join('') + '</div>';
  }
  function mini(id, parado) {
    return '<span class="an-q">' + A.miniatura(id) + (parado ? '<i class="an-cai">' + ic('relogio') + '</i>' : '') + '</span>';
  }
  function cartao(x, prox) {
    var s = situacao(x.dou);
    var par = x.on && s !== 'livre';
    var t = !x.on ? 'Desligado' : par ? 'Parado' : S.ligada && prox && prox.k === x.k ? 'Próximo a sair'
      : x.t ? 'Saiu há ' + tempo(Date.now() - x.t) : S.ligada && prox ? 'Ainda não saiu' : 'Esperando';
    var sub = '';
    if (par && s === 'hold') {
      // O item em hold que volta por último.
      var f = null;
      A.carteira().forEach(function (i) {
        if (!i.hold || x.dou.indexOf(String(i.id)) < 0 || situacao([String(i.id)]) !== 'hold') return;
        var q = window.thItens && window.thItens.falta(i);
        if (q && (!f || q.ms > f.ms)) f = q;
      });
      sub = 'Em hold' + (f ? ', volta em ' + f.t : '');
    }
    return '<article class="an-c"><div class="mu-topo"><div><b' + (par ? ' class="neg"' : '') + '>' + t + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>' +
      chave(x.on, 'data-um="' + x.k + '"', 'Este anúncio') + '</div><div class="mu-dq"><small>Dá</small><span>' +
      x.dou.map(function (id) { return mini(id, situacao([id]) !== 'livre'); }).join('') + '</span></div><div class="mu-dq"><small>Quer</small><span>' +
      x.quer.map(function (id) { return mini(id); }).join('') + x.tags.map(function (g) { return '<u>' + g.charAt(0).toUpperCase() + g.slice(1) + '</u>'; }).join('') + '</span></div></article>';
  }
  function desenhar() {
    if (ver) {
      var p = S.ligada ? proximo() : null;
      var h = S.itens.length ? cima() + S.itens.map(function (x) { return cartao(x, p); }).join('')
        : '<div class="meio"><span class="ic">' + ic('mega') + '</span><b>Nenhum anúncio seu</b><small>Eles são montados com os seus itens livres.</small></div>';
      if (raiz.thH !== h) {
        raiz.thH = h;
        raiz.innerHTML = h;
        var ids = [];
        S.itens.forEach(function (x) { ids = ids.concat(x.dou, x.quer); });
        A.pedirMiniaturas(ids);
      }
    }
    $('aj-sites').innerHTML = sites().map(function (s) {
      var on = S.sites[s].on;
      return '<div class="li so"><span class="q"><b>' + NOMES[s] + '</b></span>' + (on ? chave(true, 'data-solta="' + s + '"', NOMES[s], 'Conectado')
        : '<button type="button" class="btn sec" data-conecta="' + s + '">Conectar</button>') + '</div>';
    }).join('');
  }

  // ---------- Conectar o Rolimon's pela frase na bio ----------
  function janela() {
    jan = { espera: !S.frase, falhou: false };
    J.abrir({
      html: function () {
        var f = S.frase;
        var b = function (a, n, c, fora) { return '<button type="button" class="btn' + c + '" data-j="' + a + '"' + (jan.espera || fora ? ' disabled' : '') + '>' + n + '</button>'; };
        return J.topo('Conectar o Rolimon’s') + '<p class="mu-txt">' + (jan.falhou ? (f ? 'O Rolimon’s não achou a frase na sua bio.' : 'Não deu para pegar a frase.') : 'Ponha esta frase na bio do seu perfil no Roblox e volte aqui.') + '</p>' +
          '<div class="mu-frase">' + (f ? A.esc(f) : jan.espera ? 'Buscando a frase…' : '') + '</div><div class="an-fim">' +
          (jan.falhou ? b('frase', 'Outra frase', ' sec') : b('copiar', 'Copiar', ' sec', !f)) + b('verificar', jan.espera && f ? 'Conferindo…' : 'Já pus na bio', '', !f) + '</div>';
      },
      tocar: function (b) {
        var a = b.getAttribute('data-j');
        if (!a || !jan) return;
        if (a !== 'copiar') {
          jan.espera = true;
          jan.falhou = false;
          if (a === 'frase') S.frase = '';
          J.redesenhar();
        }
        pedir(a);
      },
      sair: function () { jan = null; },
    });
    if (!S.frase) pedir('frase');
  }
  function conectar(s) {
    if (S.sites[s].tem) pedir('site', '&s=' + s + '&v=1');
    else if (s === 'roli') janela();
    else {
      window.thMsg('Entre na sua conta e feche a página');
      pedir('entrar');
    }
  }

  // r = { aviso, falhou } do pedido que terminou.
  window.receberFila = function (novo, r) {
    S = novo;
    if (jan && r && (r.aviso || r.falhou)) {
      jan.espera = false;
      jan.falhou = !!r.falhou;
    }
    if (jan && S.frase) jan.espera = false;
    if (jan && S.sites.roli.on) {
      jan = null;
      J.fechar();
    } else if (jan) J.redesenhar();
    desenhar();
    if (r && r.aviso) window.thMsg(r.aviso, null, !!r.falhou);
    else if (r && r.falhou && !jan) window.thMsg('Não deu agora', null, true);
  };
  function tocar(ev) {
    var b = ev.target.closest('button');
    if (!b) return;
    var d = b.dataset;
    if (d.auto) {
      S.ligada = !S.ligada;
      pedir('auto', '&v=' + (S.ligada ? 1 : 0));
    } else if (d.um) {
      var x = S.itens.filter(function (i) { return i.k === d.um; })[0];
      if (!x) return;
      x.on = !x.on;
      pedir('um', '&k=' + encodeURIComponent(x.k) + '&v=' + (x.on ? 1 : 0));
    } else if (d.conecta) return conectar(d.conecta);
    else if (d.tenta) return pedir('site', '&s=' + d.tenta + '&v=1');
    else if (d.solta) return pedir('site', '&s=' + d.solta + '&v=0');
    else return;
    desenhar();
  }
  raiz.addEventListener('click', tocar);
  $('aj-sites').addEventListener('click', tocar);

  // ---------- Procurar | Meus ----------
  window.thAnSub = function (meus) {
    if (ver === meus) return;
    ver = meus;
    window.thPil($('an-sub'), function () {
      var bs = $('an-sub').children;
      for (var n = 0; n < bs.length; n++) if (bs[n].hasAttribute('data-an')) bs[n].setAttribute('aria-pressed', (bs[n].getAttribute('data-an') === 'meus') === meus);
    });
    aba.classList.toggle('meus', meus);
    $('an-filtrar').classList.toggle('oculto', meus);
    window.scrollTo(0, 0);
    if (!meus) return;
    desenhar();
    A.umAum(raiz.children);
    setTimeout(montarLista, 60);
  };
  $('an-sub').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-an]');
    if (b) window.thAnSub(b.getAttribute('data-an') === 'meus');
  });
  // Com a fila ligada ou a tela aberta: refaz a lista se os itens mudaram, e nas primeiras voltas
  // espera as trocas das Ideias (as vendas chegam aos poucos). O relógio anda junto.
  var voltas = 0;
  setInterval(function () {
    if (!ver && !S.ligada) return;
    if (montado !== AN.meusOrdenados || (voltas < 9 && S.itens.filter(function (x) { return x.quer.length; }).length < MAX_ITEM)) {
      voltas++;
      montarLista();
    }
    if (ver) desenhar();
  }, 20000);
  desenhar();
}

// Vem depois dos Ajustes e das Ideias (window.thJan e window.thPlanoTrocas).
function script(fila) {
  return '<script>\nif (window.thAN && window.thJan) (' + paginaFila.toString() + ')(window.thAN, ' + avaliador.serializar(avaliador.PONTE) + ', ' + avaliador.serializar(fila) + ');\n</script>';
}

module.exports = { css, script };
