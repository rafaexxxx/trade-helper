// Aba "Plano" (v8.24, protótipo PL-H): Metas, trocas com Robux, itens bons e os
// anúncios que fazem o inventário crescer. Um assunto por vez; abre em Metas.
// As contas (combinações, candidatos, vendas/dia) são as da aba Anúncios: a
// página usa window.thAN (fim de anuncios-pagina.js). Aqui só escolha e desenho.
const ajuda = require('ajuda');

function secao(erro) {
  if (erro) {
    return '<div id="aba-plano" class="aba oculto"><p class="aviso">A aba Plano não pôde ser montada.</p></div>';
  }
  const seg = [['metas', 'tg', 'Metas'], ['robux', 'rb', 'Robux'], ['itens', 'star', 'Itens'], ['anuncios', 'meg', 'Anúncios']];
  return (
    '<div id="aba-plano" class="aba oculto">' +
    '<div class="pl-head" id="pl-head"></div>' +
    '<div class="pl-leg" id="pl-leg"></div>' +
    '<div class="pl-seg">' +
    seg.map((s, k) => '<button type="button" data-pl="' + s[0] + '"' + (k ? '' : ' class="on" aria-pressed="true"') + '><i data-ic="' + s[1] + '"></i>' + s[2] + '</button>').join('') +
    '</div>' +
    '<div class="pl-pane" id="pl-pane">' + '<div class="pl-eq an-esq" aria-hidden="true"><i></i><i></i><i></i></div>'.repeat(2) + '</div>' +
    ajuda.link('aj-plano', 'Como o Plano funciona?') +
    '</div>'
  );
}

function css() {
  return `
/* ===== v8.24: aba Plano (protótipo PL-H) ===== */
#aba-plano{gap:12px}
#aba-plano svg{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.pl-head{display:flex;align-items:flex-end;gap:8px;padding:0 4px}
.pl-head small{display:block;font-size:var(--fs-1);font-weight:600;color:var(--sub)}
.pl-num{font-family:var(--f-grifo,inherit);font-stretch:112%;font-weight:800;letter-spacing:-.01em;line-height:1.1;font-variant-numeric:tabular-nums}
.pl-head .pl-num{font-size:var(--fs-6)}
.pl-head .pl-y{color:var(--pos)}
#aba-plano .pl-seta{flex:none;width:20px;height:20px;margin-bottom:6px;color:var(--pos)}
.pl-saldo{display:flex;align-items:center;gap:6px;margin-left:auto;padding-bottom:2px}
.pl-saldo .pl-num{font-size:var(--fs-4)}
.pl-leg{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:6px 10px;padding:0 4px;font-size:var(--fs-1);font-weight:600;color:var(--sub)}
.pl-leg>span{display:flex;align-items:center;gap:5px}
.pl-seg{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.pl-seg button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-width:0;min-height:56px;margin:0;padding:4px 2px;border-radius:var(--r-peca);border:1px solid var(--borda);background:none;box-shadow:none;color:var(--sub);font:inherit;font-size:var(--fs-1);font-weight:700;letter-spacing:0;text-transform:none;-webkit-tap-highlight-color:transparent}
.pl-seg button.on{background:var(--fg);color:var(--bg);border-color:var(--fg)}
.pl-seg i{display:block;width:18px;height:18px}
.pl-seg svg{display:block;width:18px;height:18px}
.pl-pane{display:flex;flex-direction:column;gap:12px}
.pl-vazio{margin:0;padding:14px 16px;border:0;border-radius:var(--r-card);background:var(--card);text-align:left;font-size:var(--fs-2);font-weight:500;color:var(--sub)}
.pl-hold{margin:0;padding:0 4px;font-size:var(--fs-1);font-weight:600;color:var(--sub)}
.pl-eq.an-esq{display:flex;flex-direction:column;height:132px;padding:14px;gap:10px}
.pl-gi{display:inline-flex;color:var(--pos)}
#aba-plano .pl-gi svg{width:14px;height:14px;fill:currentColor;stroke:none}
#aba-plano .pl-gi svg.off{fill:var(--fg);opacity:.16}
.pl-de{display:inline-flex;align-items:flex-end;gap:2px;height:13px}
.pl-de i{width:3px;border-radius:2px;background:var(--fg);opacity:.18}
.pl-de i.on{opacity:1}
#aba-plano .pl-esc{width:15px;height:15px;color:var(--pos);fill:var(--pos-bg)}
#aba-plano .pl-al{width:15px;height:15px;color:var(--warn)}
.pl-med{display:flex;align-items:center;gap:8px}
.pl-it{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:4px;flex:none;min-width:var(--s);min-height:44px;margin:0;padding:0;border:0;background:none;box-shadow:none;color:inherit;font:inherit;letter-spacing:0;text-transform:none;-webkit-tap-highlight-color:transparent}
.pl-it .thumb{width:var(--s);height:var(--s);border-radius:calc(var(--s) * .28);background:radial-gradient(75% 70% at 50% 45%,rgba(255,255,255,.16),transparent 75%),var(--card2)}
.pl-it small{font-size:var(--fs-1);font-weight:700;color:var(--sub);white-space:nowrap;font-variant-numeric:tabular-nums}
.pl-coin{display:grid;place-items:center;width:var(--s);height:var(--s);box-sizing:border-box;border-radius:50%;border:2px solid var(--pos);background:var(--pos-bg);color:var(--pos)}
.pl-coin svg,.pl-coin .rbx{width:52%;height:52%}
.pl-op{margin-top:calc(var(--s) / 2 - 12px);font-size:18px;font-weight:800;line-height:1.3;color:var(--sub)}
.pl-eq{--s:40px;border:1px solid var(--borda);border-radius:var(--r-card);background:var(--card);padding:12px 10px 10px}
.pl-eqr{display:flex;align-items:flex-start;justify-content:space-between;gap:4px}
.pl-gr{display:flex;flex-wrap:wrap;align-items:flex-start;gap:4px;min-width:0}
.pl-gr.fim{justify-content:flex-end}
#aba-plano .pl-arw{flex:none;width:18px;height:18px;margin-top:calc(var(--s) / 2 - 9px);color:var(--pos)}
.pl-eqb{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;padding-top:8px;border-top:1px solid var(--borda)}
.pl-ln{min-width:0;font-size:var(--fs-1);font-weight:700;color:var(--sub)}
.pl-ln.ok{color:var(--pos)}
.pl-pc{font-size:var(--fs-5);color:var(--sub);white-space:nowrap}
.pl-pc.g{color:var(--pos)}
#aba-plano .pl-eq .an-trade{display:flex;align-items:center;justify-content:center;box-sizing:border-box;min-height:44px;margin-top:10px;padding:10px;font-size:14px}
.pl-meta{position:relative;isolation:isolate;border:1px solid var(--borda);border-radius:var(--r-card);background:var(--card);padding:14px}
.pl-meta::before{content:"";position:absolute;inset:0;z-index:-1;border-radius:inherit;background:linear-gradient(180deg,var(--rap),transparent 70%);opacity:.1;pointer-events:none}
.pl-meta::after{content:"";position:absolute;inset:-1px;border:1px solid var(--rap);border-radius:inherit;opacity:.3;pointer-events:none}
.pl-mt{display:flex;align-items:center;gap:12px;--s:72px}
.pl-mt>div{flex:1;min-width:0}
.pl-tag,.pl-selo{display:inline-flex;align-items:center;height:20px;padding:0 8px;border:0;border-radius:var(--r-pilula);background:var(--rap);color:var(--on-acc);font-size:var(--fs-1);font-weight:700;line-height:18px}
.pl-nm{margin-top:4px;font-size:var(--fs-2);font-weight:700;line-height:1.25;overflow-wrap:anywhere}
.pl-mt .pl-num{font-size:24px}
.pl-trk{display:flex;height:14px;margin-top:12px;overflow:hidden;border-radius:var(--r-pilula);background:var(--card2)}
.pl-trk i{display:block;height:100%}
.pl-trk .a{background:var(--fg)}
.pl-trk .b{background:repeating-linear-gradient(135deg,var(--pos) 0 4px,transparent 4px 8px)}
.pl-fal{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;font-size:var(--fs-1);font-weight:700;color:var(--sub)}
.pl-fal b{font-size:14px;color:var(--rap)}
.pl-rota{--s:32px;display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:10px;padding-top:10px;border-top:1px solid var(--borda)}
.pl-rota .pl-op{margin:0;font-size:15px}
.pl-rota .pl-it{justify-content:center;min-width:44px}
.pl-tr{display:inline-flex;align-items:center;gap:5px;height:30px;padding:0 10px;border-radius:var(--r-pilula);background:var(--card2);font-size:var(--fs-1);font-weight:800}
#aba-plano .pl-tr svg{width:14px;height:14px;color:var(--pos)}
.pl-rota .pl-pc{margin-left:auto;font-size:var(--fs-5)}
.pl-meta .pl-eqr{--s:40px;margin-top:10px}
.pl-nota{margin:8px 0 0;font-size:12px;font-weight:700;line-height:1.35;color:var(--rap)}
.pl-eq>.pl-selo{margin-bottom:8px}
.pl-est{margin:6px 0 0;font-size:var(--fs-1);font-weight:600;color:var(--sub)}
.pl-eq.perto{opacity:.6;filter:grayscale(1)}
`;
}

// ---------- Código que roda DENTRO da página (toString) ----------
// A = window.thAN. SALDO0 = Robux salvos quando a tela foi montada (o cartão do
// Perfil atualiza window.thSaldoRobux). Usa as globais do avaliador.
function paginaPlano(A, SALDO0) {
  var AN = A.AN;
  var PA = A.PA;
  var esc = A.esc;
  var P_ = {
    fl: '<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 1-5 1-9z"/>',
    sh: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
    al: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.5v.01"/>',
    rb: '<path d="M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z"/><rect x="9.5" y="9.5" width="5" height="5"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    meg: '<path d="M4 10v4h3l8 4V6l-8 4z"/><path d="M18 9a4 4 0 0 1 0 6"/>',
    tg: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    ar: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    sw: '<path d="M7 7h12l-3-3M17 17H5l3 3"/>',
  };
  // Vendas/dia: cada assunto busca em rodadas de até PA.rec.maxBusca itens
  // novos, com pausa, enquanto a aba está aberta nele e ainda falta o que
  // mostrar, até PA.rec.buscaTeto por abertura (sem rajada).
  var est = {
    sec: 'metas', ativo: false, cache: null, timer: null, abertas: {},
    pedidos: {}, gasto: { metas: 0, robux: 0, itens: 0, anuncios: 0 }, por: { metas: [], robux: [], itens: [], anuncios: [] },
    rodando: false,livreEm: 0, proxima: null, aguarda: null,
  };
  // v8.28.4: até 5 trocas em Robux e em Itens; com 1 item livre, os 8 de 1 por 1
  // mais perto do meio da faixa têm as vendas buscadas antes dos downgrades.
  var MAX_TROCAS = 5;
  var UM_PRIMEIRO = 8;

  function $(id) { return document.getElementById(id); }
  function ico(k, cls) { return '<svg' + (cls ? ' class="' + cls + '"' : '') + ' viewBox="0 0 24 24" aria-hidden="true">' + P_[k] + '</svg>'; }
  function saldo() { return typeof window.thSaldoRobux === 'number' ? window.thSaldoRobux : SALDO0; }
  function soma(l) { return l.reduce(function (s, i) { return s + valorEfetivo(i); }, 0); }

  // ---------- Contas (sem vendas): refeitas quando mudam os itens ou os Robux ----------
  function dados() {
    var s = saldo();
    var c = est.cache;
    if (c && c.meus === AN.meusOrdenados && c.saldo === s) return c;
    // Robux novos (Editar no Perfil): outros candidatos, então a busca de vendas
    // de Metas, Robux e Itens recomeça do zero.
    if (c && c.saldo !== s) est.gasto = { metas: 0, robux: 0, itens: 0, anuncios: est.gasto.anuncios };
    var fica = 1 - A.P.taxaRobux;
    var total = soma(AN.meus);
    var topo = AN.somaTopo();
    // Meta: medida pelo que cabe no seu lado (os maxItens maiores livres).
    var metas = topo > 0 ? AN.candidatos(topo * (1 + PA.rec.metaMax / 100)).filter(function (i) { return i.vb > topo; }) : [];
    metas.sort(function (a, b) {
      return b.demOrd - a.demOrd || (a.tend === 0 ? 1 : 0) - (b.tend === 0 ? 1 : 0) || a.vb - b.vb;
    });
    var cands = AN.candidatos();
    var up = [];
    for (var k = 0; k < cands.length && up.length < 30; k++) {
      var u = AN.contaUpgrade(cands[k]);
      if (u) up.push({ item: cands[k], dou: u.dou, pct: u.pct });
    }
    var robA = [];
    var robB = [];
    // Piso: os itens que vão somam menos que o alvo (1 item se só tiver 1;
    // senão no mínimo 2). Abaixo disso a conta com Robux sempre volta null.
    var vs = AN.meus.map(function (x) { return x.vb; }).sort(function (x, y) { return x - y; });
    var piso = vs.length > 1 ? vs[0] + vs[1] : vs[0] || 0;
    if (s >= 10 && topo > 0) {
      var maxR0 = Math.min(s, topo * 0.5);
      var teto = (topo + fica * maxR0) / (1 - PA.rec.desconto / 100);
      // Os mais perto do meio do que os Robux alcançam são testados primeiro.
      var comR = porAlvo(AN.candidatos(teto).filter(function (x) { return x.vb > piso; }), topo + fica * maxR0 / 2);
      for (var j = 0; j < comR.length && j < 80 && (robA.length < 20 || robB.length < 20); j++) {
        var i = comR[j];
        var a = robA.length < 20 ? AN.contaRobux(i, s, PA.rec.upMin) : null;
        if (a) robA.push({ item: i, dou: a.dou, robux: a.robux, pct: a.pct });
        var b = robB.length < 20 ? AN.contaRobux(i, s, -PA.rec.desconto) : null;
        if (b) robB.push({ item: i, dou: b.dou, robux: b.robux, pct: b.pct });
      }
    }
    est.cache = {
      meus: AN.meusOrdenados, saldo: s, total: total, topo: topo, piso: piso, quase: null,
      metas: metas, up: up, down: AN.contasDowngrade(cands), robA: robA, robB: robB,
      um: AN.meus.length === 1 ? umPorUm(AN.meus[0], s) : [],
    };
    return est.cache;
  }
  // Ordem de teste (quem tem as vendas buscadas primeiro): o mais perto do alvo,
  // e cada nível de demanda vale 5% de distância (sem demanda no Rolimon's, conta
  // a mínima até as vendas chegarem: demOrd).
  function porAlvo(l, alvo) {
    function nota(i) { return Math.abs(i.vb - alvo) / alvo - 0.05 * (demDe(i, true) || 0); }
    return l.slice().sort(function (a, b) { return nota(a) - nota(b); });
  }
  // Só com 1 item livre: 1 por 1. Você dá o seu item + Robux (até o saldo e até
  // metade do value do item) por 1 item. O outro recebe (1 − taxa) dos Robux: o
  // que chega a ele fica de upMin a upMax % acima do value (a régua do upgrade),
  // com os Robux mínimos. A taxa sai do seu lado (a % do cartão conta os Robux
  // cheios). Sem Robux quando o seu item sozinho já fica na faixa.
  function umPorUm(x, s) {
    var r = [];
    if (!(x.vb > 0)) return r;
    var maxR = s >= 10 ? Math.floor(Math.min(s, x.vb * 0.5) / 10) * 10 : 0;
    var fica = 1 - A.P.taxaRobux;
    var lo = 1 - PA.rec.upMin / 100;
    var hi = 1 - PA.rec.upMax / 100;
    var cs = AN.candidatos((x.vb + fica * maxR) * lo).filter(function (i) { return i.id !== x.id && i.vb >= x.vb * hi; });
    // Alvo: o meio entre o seu item e o máximo que os Robux alcançam.
    cs = porAlvo(cs, x.vb + fica * maxR / 2);
    for (var k = 0; k < cs.length && r.length < 30; k++) {
      var i = cs[k];
      var gMin = i.vb / lo;
      var robux = gMin > x.vb ? Math.ceil((gMin - x.vb) / fica / 10 - 1e-9) * 10 : 0;
      var chega = x.vb + fica * robux;
      if (robux > maxR || chega > i.vb / hi + 1e-6) continue;
      var gasto = x.vb + robux;
      r.push({ item: i, dou: [x], robux: robux, pct: ((i.vb - gasto) / gasto) * 100 });
    }
    return r;
  }
  // Nada passou: as trocas com Robux que fechariam com um pouco mais de saldo
  // (a mesma conta do assunto Robux, com upMin). Menor falta primeiro.
  function quase(d) {
    if (d.quase) return d.quase;
    var r = [];
    var fica = 1 - A.P.taxaRobux;
    if (d.topo > 0) {
      // Acima disso nem metade do value em Robux cobre.
      var l = AN.candidatos(d.topo * (1 + 0.5 * fica)).filter(function (i) { return i.vb > d.piso; });
      l.sort(function (a, b) { return a.vb - b.vb; });
      for (var k = 0; k < l.length && k < 60; k++) {
        var a = AN.contaRobux(l[k], 1e9, PA.rec.upMin);
        if (a && a.robux > d.saldo) r.push({ item: l[k], dou: a.dou, robux: a.robux, pct: a.pct, falta: a.robux - d.saldo });
      }
      r.sort(function (x, y) { return x.falta - y.falta; });
    }
    d.quase = r.slice(0, 12);
    return d.quase;
  }
  // As 3 mais perto, sem giro vermelho, em cinza com o que falta.
  function listaQuase(d) {
    return quase(d).filter(function (x) { return !vermelho(x.item); }).slice(0, 3).map(function (x) {
      return {
        dou: x.dou, robuxDou: x.robux, rec: [x.item], pct: x.pct,
        ln: 'faltam ' + fmtNum(x.falta) + ' Robux', ok: false, longe: true, perto: true,
      };
    });
  }

  // ---------- Giro (vendas/dia) dos candidatos ----------
  // v8.28.4: item sem demanda no Rolimon's (semDem, de AN.candidatos): a demanda é
  // estimada pelas vendas/dia, com a régua da tela do item (CARTAO_DEMANDA_VENDAS).
  function nivelVendas(v) {
    var n = 0;
    (A.P.demVendas || []).forEach(function (l) { if (v >= l) n++; });
    return n;
  }
  // Demanda do item: a do Rolimon's; sem ela, a estimada (null antes das vendas;
  // com ordem = true, a mínima do Plano até lá, para não ir para o fim).
  function demDe(i, ordem) {
    if (!i.semDem) return i.dem;
    var v = A.vendas(i);
    if (v != null) return nivelVendas(v);
    return ordem ? PA.rec.planoDemMin : null;
  }
  // Sem demanda no Rolimon's e as vendas mostram menos que a mínima: sai (como vermelho).
  function fraco(i) {
    return !!i.semDem && A.vendas(i) != null && demDe(i) < PA.rec.planoDemMin;
  }
  function verde(i) {
    var v = A.vendas(i);
    return v != null && !fraco(i) && giroCor(v, valorEfetivo(i), PA.giro) === 'pos';
  }
  // Ainda pode ser verde: verde, ou sem vendas e ainda não buscado (ou buscando).
  function pode(i) {
    if (A.vendas(i) != null) return verde(i);
    return est.pedidos[i.id] || A.jaPedido(i.id) ? A.pendente(i.id) : true;
  }
  function vermelho(i) {
    var v = A.vendas(i);
    return v != null && (fraco(i) || giroCor(v, valorEfetivo(i), PA.giro) === 'neg');
  }
  // Giro já visto e não vermelho (verde ou cinza).
  function visto(i) { return A.vendas(i) != null && !vermelho(i); }
  // Ainda pode ser não vermelho: visto, ou ainda sem vendas.
  function podeMedio(i) { return A.vendas(i) != null ? !vermelho(i) : pode(i); }
  // Até n downgrades sem repetir item recebido; o mesmo item seu, no máximo 2
  // vezes (com 1 item livre, até n). vales = um teste ou vários, em ordem: os
  // que passam no 1º vêm antes (ex.: [verde, visto] = verdes, depois os médios).
  function pares(lista, vales, n) {
    var usados = {};
    var meus = {};
    var saida = [];
    var cap = AN.meus.length < 2 ? n : 2;
    [].concat(vales).forEach(function (vale) {
      for (var k = 0; k < lista.length && saida.length < n; k++) {
        var c = lista[k];
        if ((meus[c.dar.id] || 0) >= cap || saida.indexOf(c) >= 0) continue;
        if (!c.rec.every(function (i) { return !usados[i.id] && vale(i); })) continue;
        c.rec.forEach(function (i) { usados[i.id] = 1; });
        meus[c.dar.id] = (meus[c.dar.id] || 0) + 1;
        saida.push(c);
      }
    });
    return saida;
  }
  // Giro verde primeiro, depois a demanda (a pior dos recebidos); no empate, a
  // ordem que já vinha (perto do alvo). rec(x) = itens recebidos.
  function emOrdem(l, rec) {
    return l.map(function (x, k) {
      var r = rec(x);
      return { x: x, k: k, v: r.every(verde) ? 0 : 1, dem: Math.min.apply(null, r.map(function (i) { return demDe(i, true) || 0; })) };
    }).sort(function (a, b) { return a.v - b.v || b.dem - a.dem || a.k - b.k; }).map(function (o) { return o.x; });
  }
  function so(i) { return [i]; }
  function doItem(x) { return [x.item]; }
  function item(x) { return x.item; }
  // Pede as vendas que faltam do assunto aberto (grupos = itens que só servem juntos).
  function conferir(sec, grupos) {
    var livre = Math.min(PA.rec.maxBusca, PA.rec.buscaTeto - est.gasto[sec]);
    var ids = [];
    grupos.forEach(function (g) {
      var falta = [];
      g.forEach(function (i) {
        if (A.vendas(i) != null) return;
        if (A.pendente(i.id)) { if (est.por[sec].indexOf(i.id) < 0) est.por[sec].push(i.id); return; }
        if (!est.pedidos[i.id] && !A.jaPedido(i.id) && ids.indexOf(i.id) < 0) falta.push(i.id);
      });
      if (ids.length + falta.length <= livre) ids = ids.concat(falta);
    });
    if (!ids.length) return;
    est.gasto[sec] += ids.length;
    ids.forEach(function (id) { est.pedidos[id] = 1; est.por[sec].push(id); });
    est.rodando = true;
    A.pedirLinhas(ids);
  }
  // Já tem o bastante na tela: não busca mais (os de giro médio não contam:
  // ainda pode haver verdes).
  function cheio(sec, d) {
    if (sec === 'metas') return d.metas.filter(verde).length >= 3;
    // v8.28.4: Robux e Itens mostram até MAX_TROCAS cartões.
    if (sec === 'robux') return listaRobux(d).filter(function (t) { return !t.medio; }).length >= MAX_TROCAS;
    if (sec === 'itens') return listaItens(d).filter(function (t) { return !t.medio; }).length >= MAX_TROCAS;
    // Os Alvos entram sempre: só os outros dizem se ainda falta procurar.
    return listaAnuncios().filter(function (t) { return !t.alvo; }).length >= 5;
  }
  function candidatosDe(sec, d) {
    var grupos = [];
    var k;
    // Giro verde ou médio entra: busca quem ainda pode não ser vermelho.
    if (sec === 'metas') {
      grupos = d.metas.filter(podeMedio).map(so);
    } else if (sec === 'robux') {
      var a = d.robA.filter(function (x) { return podeMedio(x.item); });
      var b = d.robB.filter(function (x) { return podeMedio(x.item); });
      for (k = 0; k < Math.max(a.length, b.length); k++) {
        if (a[k]) grupos.push([a[k].item]);
        if (b[k]) grupos.push([b[k].item]);
      }
    } else if (sec === 'itens') {
      var up = d.up.filter(function (x) { return podeMedio(x.item); }).map(item);
      // Primeiro os que ainda podem ser verdes, depois os que podem ser médios.
      var down = pares(d.down, [pode, podeMedio], 10);
      // 1 item livre: os UM_PRIMEIRO de 1 por 1 mais perto do meio da faixa vão
      // primeiro; depois, 2 de 1 por 1 para cada downgrade, antes dele.
      var um = AN.meus.length < 2 ? d.um.filter(function (x) { return podeMedio(x.item); }).map(item) : [];
      um.splice(0, UM_PRIMEIRO).forEach(function (i) { grupos.push([i]); });
      for (k = 0; k < Math.max(up.length, down.length, Math.ceil(um.length / 2)); k++) {
        if (um[2 * k]) grupos.push([um[2 * k]]);
        if (um[2 * k + 1]) grupos.push([um[2 * k + 1]]);
        if (up[k]) grupos.push([up[k]]);
        if (down[k]) grupos.push(down[k].rec);
      }
    } else {
      grupos = anunciosSemVendas().map(function (r) { return A.primeiro(r).rec; });
    }
    return grupos;
  }
  // Uma rodada por vez: espera a anterior responder, dá a pausa e só então pede.
  function buscar(sec, d) {
    est.aguarda = null;
    // Rodada no ar, deste ou de outro assunto: espera (a pausa vale para todos).
    if (est.por[sec].some(A.pendente) || Object.keys(est.pedidos).some(A.pendente)) {
      est.aguarda = sec;
      return;
    }
    if (est.rodando) {
      est.rodando = false;
      est.livreEm = Date.now() + PA.rec.buscaPausa;
    }
    if (est.gasto[sec] >= PA.rec.buscaTeto || cheio(sec, d)) return;
    var grupos = candidatosDe(sec, d);
    var falta = grupos.some(function (g) {
      return g.some(function (i) { return A.vendas(i) == null && !est.pedidos[i.id] && !A.jaPedido(i.id); });
    });
    if (!falta) {
      // Nada novo a pedir; o que a aba Anúncios já pediu ainda pode chegar.
      if (grupos.some(function (g) { return g.some(function (i) { return A.pendente(i.id); }); })) est.aguarda = sec;
      return;
    }
    var espera = est.livreEm - Date.now();
    if (espera > 0) {
      est.aguarda = sec;
      clearTimeout(est.proxima);
      est.proxima = setTimeout(window.thPlanoMudou, espera);
      return;
    }
    conferir(sec, grupos);
  }
  // A linha única do assunto sem nada para mostrar.
  function motivo(sec, vazio) {
    var ids = est.por[sec];
    if (ids.some(A.pendente) || est.aguarda === sec) return '…';
    var semGiro = ids.length && ids.every(function (id) { var l = A.linha(id); return !(l && l.v != null); });
    if (!semGiro) return vazio;
    // sv = a página respondeu sem vendas; sem sv, a busca falhou ou não voltou.
    return ids.every(function (id) { var l = A.linha(id); return !!(l && l.sv); }) ? 'Candidatos sem vendas recentes' : 'Não deu para ver o giro agora';
  }

  // ---------- O que cada assunto mostra ----------
  function listaRobux(d) {
    var usados = {};
    // Giro verde ou médio (marcado); verde primeiro, depois a demanda.
    function pega(l, n, ln, ok) {
      var r = [];
      l = emOrdem(l.filter(function (x) { return visto(x.item); }), doItem);
      for (var k = 0; k < l.length && r.length < n; k++) {
        var x = l[k];
        if (usados[x.item.id]) continue;
        usados[x.item.id] = 1;
        var medio = !verde(x.item);
        r.push({ dou: x.dou, robuxDou: x.robux, rec: [x.item], pct: x.pct, ln: ln + (medio ? ' · giro médio' : ''), ok: ok && !medio, medio: medio });
      }
      return r;
    }
    // Até MAX_TROCAS: chance boa primeiro; a chance baixa completa.
    var a = pega(d.robA, MAX_TROCAS, 'Chance boa', true);
    return a.concat(pega(d.robB, MAX_TROCAS - a.length, 'Chance baixa', false));
  }
  // Giro verde ou médio (marcado "giro médio"): verde primeiro, depois a demanda.
  // Até MAX_TROCAS no total, repartidas uma de cada tipo por vez (upgrade,
  // downgrade, 1 por 1) e mostradas nessa ordem, cada tipo junto.
  function listaItens(d) {
    var up = emOrdem(d.up.filter(function (x) { return visto(x.item); }), doItem).slice(0, MAX_TROCAS).map(function (x) {
      var medio = !verde(x.item);
      return { dou: x.dou, rec: [x.item], pct: x.pct, ln: 'Sobe de item' + (medio ? ' · giro médio' : ''), ok: !medio, medio: medio };
    });
    var down = pares(d.down, [verde, visto], MAX_TROCAS).map(function (x) {
      var medio = !x.rec.every(verde);
      return { dou: [x.dar], rec: x.rec, pct: x.pct, ln: 'Vira ' + x.rec.length + ' itens' + (medio ? ' · giro médio' : ''), ok: !medio, medio: medio };
    });
    var tipos = AN.meus.length >= 2 ? [up, down] : [up, down, listaUm(d)];
    var qtd = tipos.map(function () { return 0; });
    var n = 0;
    for (var volta = 0; volta < MAX_TROCAS && n < MAX_TROCAS; volta++) {
      for (var k = 0; k < tipos.length && n < MAX_TROCAS; k++) {
        if (tipos[k].length > qtd[k]) { qtd[k]++; n++; }
      }
    }
    return [].concat.apply([], tipos.map(function (l, k) { return l.slice(0, qtd[k]); }));
  }
  // 1 por 1 (com Robux se precisar): verde primeiro, depois a demanda; no
  // empate, o mais perto do alvo (meio do que os Robux alcançam).
  function listaUm(d) {
    var l = emOrdem(d.um.filter(function (x) { return visto(x.item); }), doItem);
    return l.slice(0, MAX_TROCAS).map(function (x) {
      var medio = !verde(x.item);
      return {
        dou: x.dou, robuxDou: x.robux, rec: [x.item], pct: x.pct,
        ln: (x.robux ? '1 por 1 + Robux' : '1 por 1') + (medio ? ' · giro médio' : ''), ok: !medio, medio: medio,
      };
    });
  }
  // Anúncios já analisados (os mesmos da aba Anúncios). Primeiro os que oferecem
  // um alvo seu (sempre entram). Depois, os em que você recebe mais do que dá e
  // todos os recebidos são bons: giro não vermelho (já conferido), demanda a
  // partir de Normal e sem projected. Ganho acima da faixa do downgrade só com
  // recebidos muito bons (giro verde e demanda Alta/Incrível).
  function interessa(r) {
    var g = A.primeiro(r);
    return g.rec.length > 0 && g.pct > 0.049 && soma(g.rec) > soma(g.dou) &&
      g.rec.every(function (i) { return !i.projected && i.dem >= PA.rec.anDemMin; });
  }
  function aberto(r) { return !A.jaAbri(r) || est.abertas[A.chaveDe(r)]; }
  function anunciosSemVendas() {
    var st = A.estado;
    if (!st.carregou) return [];
    return st.formas.todos.filter(function (r) { return interessa(r) && A.parte(r) === 'busca' && aberto(r); });
  }
  // Qualidade do que você recebe: o pior giro e a pior demanda.
  function qualidade(r) {
    var rec = A.primeiro(r).rec;
    var g = Math.min.apply(null, rec.map(function (i) { return chamas(i) || 0; }));
    var dem = Math.min.apply(null, rec.map(function (i) { return i.dem > 0 ? i.dem : 0; }));
    return { g: g, dem: dem };
  }
  function bom(r) {
    if (!interessa(r) || A.parte(r) !== 'bons') return false;
    if (A.primeiro(r).pct <= PA.rec.downMax) return true;
    var q = qualidade(r);
    return q.g >= 2 && q.dem >= PA.rec.demMin;
  }
  function cartaoAnuncio(r) {
    var g = A.primeiro(r);
    var alvo = A.temAlvo(r);
    var min = Math.max(0, Math.round((Date.now() - (r.ad[1] || 0)) / 60000));
    var ha = min < 60 ? 'há ' + min + ' min' : 'há ' + Math.floor(min / 60) + 'h';
    return {
      dou: g.dou, robuxDou: g.robuxDou || 0, rec: g.rec, robuxRec: g === r ? r.robux || 0 : 0, pct: g.pct,
      ln: r.falta ? 'Ainda não alcança' : r.pedeMeu ? 'Pede seu item' : 'Anúncio ' + ha, ok: !!r.pedeMeu,
      ad: r, alvo: alvo, longe: !!r.falta, nota: A.notaAlvo(r),
    };
  }
  function listaAnuncios() {
    var st = A.estado;
    if (!st.carregou) return [];
    var alvos = st.formas.todos.filter(function (r) { return A.temAlvo(r) && aberto(r); });
    alvos.sort(function (x, y) {
      return (x.falta ? 1 : 0) - (y.falta ? 1 : 0) || A.primeiro(y).pct - A.primeiro(x).pct;
    });
    var l = st.formas.todos.filter(function (r) { return !A.temAlvo(r) && aberto(r) && bom(r); });
    l.sort(function (x, y) {
      var a = qualidade(x);
      var b = qualidade(y);
      return b.g - a.g || b.dem - a.dem || (y.pedeMeu ? 1 : 0) - (x.pedeMeu ? 1 : 0) || A.primeiro(y).pct - A.primeiro(x).pct;
    });
    return alvos.slice(0, 5).concat(l.slice(0, 5)).map(cartaoAnuncio);
  }

  // ---------- Desenho ----------
  function tile(i) {
    return '<button type="button" class="pl-it" data-item="' + esc(i.id) + '" data-nome="' + esc(i.nome) + '" aria-label="' + esc(i.nome) + '">' +
      A.miniatura(i.id) + '<small>' + fmtNum(valorEfetivo(i)) + '</small></button>';
  }
  function moeda(n, semNumero) {
    return '<span class="pl-it"><span class="pl-coin">' + window.TH_RBX + '</span>' + (semNumero ? '' : '<small>' + fmtNum(n) + '</small>') + '</span>';
  }
  // Chamas (0 a 3): vermelho 0, cinza 1, verde 2, verde com o dobro do mínimo 3.
  function chamas(i) {
    var v = A.vendas(i);
    if (v == null) return null;
    var G = PA.giro;
    var base = valorEfetivo(i);
    var cor = giroCor(v, base, G);
    if (cor === 'neg') return 0;
    if (cor !== 'pos') return 1;
    var k = base <= G.verdeAte[0] ? 0 : base <= G.verdeAte[1] ? 1 : 2;
    return v >= 2 * G.verdeVendas[k] ? 3 : 2;
  }
  function seguro(i) {
    var l = A.linha(i.id);
    var b = l && l.b > 0 ? l.b : 0;
    return !i.projected && !(i.value != null && i.value >= (1 + PA.giro.riscoPct / 100) * Math.max(i.rap || 0, b));
  }
  function barras(n) {
    var h = '<span class="pl-de">';
    for (var k = 1; k <= 4; k++) h += '<i' + (k <= n ? ' class="on"' : '') + ' style="height:' + (3 + k * 2.5) + 'px"></i>';
    return h + '</span>';
  }
  // Os três ícones do que você recebe: com 2 ou mais itens, vale o pior.
  function icones(itens) {
    if (!itens.length) return '<span class="pl-med"></span>';
    var gs = itens.map(chamas);
    var g = gs.indexOf(null) >= 0 ? null : Math.min.apply(null, gs);
    var dem = Math.min.apply(null, itens.map(function (i) { var x = demDe(i); return x > 0 ? x : 0; }));
    var ok = itens.every(seguro);
    var fogo = '<span class="pl-gi">';
    for (var k = 1; k <= 3; k++) fogo += ico('fl', g != null && k <= g ? '' : 'off');
    fogo += '</span>';
    var rotulo = (g == null ? 'vendas ainda não vistas' : 'giro ' + g + ' de 3') + ', demanda ' + dem + ' de 4' + (estimada(itens) ? ' (estimada pelas vendas)' : '') + ', ' + (ok ? 'seguro' : 'cuidado');
    return '<span class="pl-med" role="img" aria-label="' + rotulo + '">' + fogo + barras(dem) + ico(ok ? 'sh' : 'al', ok ? 'pl-esc' : 'pl-al') + '</span>';
  }
  // Algum item recebido com a demanda estimada pelas vendas (sem demanda no
  // Rolimon's): o mesmo rótulo da tela do item, numa linha discreta.
  function estimada(itens) {
    return itens.some(function (i) { return i.semDem && A.vendas(i) != null; });
  }
  function notaEstimada(itens) {
    return estimada(itens) ? '<p class="pl-est">Demanda estimada pelas vendas</p>' : '';
  }
  function pctPlano(p) {
    var t = fmtPct(Math.abs(p)).replace(',0%', '%');
    return p > 0.049 ? '+' + t : p < -0.049 ? '−' + t : '0%';
  }
  function troca(t) {
    var n = t.dou.length + t.rec.length + (t.robuxDou || t.robuxRec ? 1 : 0);
    var mais = n <= 4 ? '<span class="pl-op">+</span>' : '';
    var dou = t.dou.map(tile);
    if (t.robuxDou) dou.push(moeda(t.robuxDou));
    var rec = t.rec.map(tile);
    if (t.robuxRec) rec.push(moeda(t.robuxRec));
    var botao = '';
    if (t.ad) {
      var feita = A.jaAbri(t.ad);
      botao = '<a class="btn an-trade' + (feita ? ' an-feito' : '') + '" href="https://www.roblox.com/users/' + esc(t.ad.ad[2]) + '/trade" data-abrir="' + esc(A.chaveDe(t.ad)) +
        '" data-u="' + esc(t.ad.ad[2]) + '">' + (feita ? '✓ Aberta' : 'Abrir trade') + '</a>';
    }
    return '<div class="pl-eq' + (t.perto ? ' perto' : '') + '"' + (n <= 4 ? ' style="--s:44px"' : '') + '>' + (t.alvo ? '<span class="pl-selo">Alvo</span>' : '') + '<div class="pl-eqr"><div class="pl-gr">' + dou.join(mais) + '</div>' + ico('ar', 'pl-arw') +
      '<div class="pl-gr fim">' + rec.join(mais) + '</div></div>' +
      '<div class="pl-eqb">' + icones(t.rec) + '<span class="pl-ln' + (t.ok ? ' ok' : '') + '">' + esc(t.ln) + '</span>' +
      '<span class="pl-num pl-pc' + (t.pct > 0.049 && !t.longe ? ' g' : '') + '">' + pctPlano(t.pct) + '</span></div>' +
      notaEstimada(t.rec) + (t.nota ? '<p class="pl-nota">' + esc(t.nota) + '</p>' : '') + botao + '</div>';
  }
  // Caminho até a meta: 1 troca quando a mesma conta da aba Robux fecha (chance
  // boa, senão chance baixa); senão, estimativa (~) de quantos downgrades no
  // mínimo + o upgrade final.
  function rota(i, d) {
    var a = d.saldo >= 10 ? AN.contaRobux(i, d.saldo, PA.rec.upMin) : null;
    var ok = !!a;
    if (!a && d.saldo >= 10) a = AN.contaRobux(i, d.saldo, -PA.rec.desconto);
    if (a) return { n: 1, r: a.robux, dou: a.dou, pct: a.pct, ok: ok };
    var fica = 1 - A.P.taxaRobux;
    var alvo = i.vb * (1 + PA.rec.upMin / 100);
    var maxR = Math.max(0, Math.min(d.saldo, Math.floor(d.topo * 0.5)));
    var base = (alvo - fica * maxR) / d.topo;
    var n = base > 1 ? Math.ceil(Math.log(base) / Math.log(1 + PA.rec.downMin / 100)) : 1;
    return { n: Math.max(1, n) + 1, r: maxR };
  }
  function meta(i, d) {
    var V = i.vb;
    var r = rota(i, d);
    var tem = Math.min(100, (d.topo / V) * 100);
    var robux = Math.min(100 - tem, ((1 - A.P.taxaRobux) * r.r / V) * 100);
    var foto = '<button type="button" class="pl-it" data-item="' + esc(i.id) + '" data-nome="' + esc(i.nome) + '" aria-label="' + esc(i.nome) + '">' + A.miniatura(i.id) + '</button>';
    var caminho;
    if (r.n > 1) {
      caminho = '<div class="pl-rota"><span class="pl-tr">' + ico('sw') + '~' + r.n + ' trocas</span>' +
        (r.r >= 10 ? '<span class="pl-op">+</span>' + moeda(0, true) + '<span class="pl-ln">' + fmtNum(r.r) + '</span>' : '') +
        '<span class="pl-op">→</span>' + foto + '</div>';
    } else {
      var dou = r.dou.map(tile).concat(moeda(r.r));
      caminho = '<div class="pl-rota"><span class="pl-tr">' + ico('sw') + '1 troca</span>' +
        '<span class="pl-ln' + (r.ok ? ' ok' : '') + '">' + (r.ok ? 'Chance boa' : 'Chance baixa') + '</span>' +
        '<span class="pl-num pl-pc' + (r.pct > 0.049 ? ' g' : '') + '">' + pctPlano(r.pct) + '</span></div>' +
        '<div class="pl-eqr"><div class="pl-gr">' + dou.join('') + '</div>' + ico('ar', 'pl-arw') + '<div class="pl-gr fim">' + tile(i) + '</div></div>';
    }
    return '<div class="pl-meta"><div class="pl-mt">' + foto + '<div><span class="pl-tag">' + (verde(i) ? 'Meta' : 'Meta · giro médio') + '</span><div class="pl-nm">' + esc(i.nome) + '</div><div class="pl-num">' + fmtNum(V) + '</div></div></div>' +
      '<div class="pl-trk"><i class="a" style="width:' + tem.toFixed(1) + '%"></i><i class="b" style="width:' + robux.toFixed(1) + '%"></i></div>' +
      '<div class="pl-fal"><span>faltam <b class="pl-num">' + fmtNum(V - d.topo) + '</b></span>' + icones([i]) + '</div>' +
      notaEstimada([i]) + caminho + '</div>';
  }
  // Abaixo do "Nenhum…": as 3 trocas que fecham com um pouco mais de Robux.
  function quaseHtml(d, sec) {
    if (motivo(sec, '') === '…') return '';
    var l = listaQuase(d);
    return l.length ? '<p class="pl-hold">Quase dá, com um pouco mais de Robux:</p>' + l.map(troca).join('') : '';
  }
  // v8.28.4: enquanto o assunto busca vendas, uma linha discreta "buscando vendas
  // (N de M)…": N = respondidos, M = os pedidos + os que ainda cabem no teto.
  function progresso(sec, d) {
    var ids = est.por[sec];
    if (sec === 'anuncios' || !ids.length || motivo(sec, '') !== '…') return '';
    var feitos = ids.filter(function (id) { return !A.pendente(id); }).length;
    var falta = {};
    if (est.gasto[sec] < PA.rec.buscaTeto) {
      candidatosDe(sec, d).forEach(function (g) {
        g.forEach(function (i) { if (A.vendas(i) == null && !est.pedidos[i.id] && !A.jaPedido(i.id)) falta[i.id] = 1; });
      });
    }
    var m = ids.length + Math.min(Math.max(0, PA.rec.buscaTeto - est.gasto[sec]), Object.keys(falta).length);
    return '<p class="pl-hold" role="status">buscando vendas (' + Math.min(feitos, m) + ' de ' + m + ')…</p>';
  }
  function vazio(t) {
    if (t === '…') return '<div class="pl-eq an-esq" aria-hidden="true"><i></i><i></i><i></i></div><div class="pl-eq an-esq" aria-hidden="true"><i></i><i></i><i></i></div>';
    return '<p class="pl-vazio">' + esc(t) + '</p>';
  }
  function pane(d) {
    var l;
    var pg = progresso(est.sec, d);
    if (est.sec === 'metas') {
      // Verde primeiro, depois a demanda; na tela, verdes antes e o menor value primeiro.
      l = emOrdem(d.metas.filter(visto), so).slice(0, 3).sort(function (a, b) {
        return (verde(b) ? 1 : 0) - (verde(a) ? 1 : 0) || a.vb - b.vb;
      });
      return l.length ? l.map(function (i) { return meta(i, d); }).join('') + pg : pg + vazio(motivo('metas', 'Nenhuma meta boa até +' + PA.rec.metaMax + '% agora'));
    }
    if (est.sec === 'robux') {
      if (!(d.saldo >= 10)) return vazio('Salve seus Robux no Perfil para ver trocas com Robux');
      l = listaRobux(d);
      return l.length ? l.map(troca).join('') + pg : pg + vazio(motivo('robux', 'Nenhuma troca com Robux agora')) + quaseHtml(d, 'robux');
    }
    if (est.sec === 'itens') {
      l = listaItens(d);
      return l.length ? l.map(troca).join('') + pg : pg + vazio(motivo('itens', AN.meus.length < 2 ? 'Com 1 item livre dá downgrade (1 por 2 ou 3) ou 1 por 1 com Robux. Nenhum bom agora.' : 'Nenhum alvo bom na sua faixa agora')) +
        (AN.meus.length < 2 ? quaseHtml(d, 'itens') : '');
    }
    var st = A.estado;
    l = listaAnuncios();
    if (l.length) return l.map(troca).join('');
    if (st.res && st.res.erro && !(st.res.lista || []).length) return vazio('Não deu para buscar os anúncios. Tente no ↻ da aba Anúncios');
    var vendo = anunciosSemVendas().some(function (r) { return A.primeiro(r).rec.some(function (i) { return A.pendente(i.id); }); });
    if (!st.carregou || vendo || est.aguarda === 'anuncios') return vazio('…');
    return vazio('Nenhum anúncio bom para o inventário crescer agora');
  }
  // "Seu inventário X → pode chegar a Y": Y = o melhor resultado entre as trocas
  // que aparecem na aba (itens que ficam, sem contar os Robux).
  function cabeca(d) {
    var y = d.total;
    if (d.total > 0) {
      listaRobux(d).concat(listaItens(d), listaAnuncios()).forEach(function (t) {
        if (!t.longe) y = Math.max(y, d.total - soma(t.dou) + soma(t.rec));
      });
    }
    var todos = AN.meus.length === AN.todosOrdenados.length && !Object.keys(AN.emHold).length;
    return '<div><small>' + (todos ? 'Seu inventário' : 'Itens livres') + '</small><span class="pl-num">' + fmtNum(d.total) + '</span></div>' +
      (y > d.total + 0.5 ? ico('ar', 'pl-seta') + '<div><small>pode chegar a</small><span class="pl-num pl-y">' + fmtNum(y) + '</span></div>' : '') +
      '<div class="pl-saldo">' + window.TH_RBX + '<span class="pl-num">' + fmtNum(d.saldo) + '</span></div>';
  }
  function marcarSec() {
    var bs = document.querySelectorAll('#aba-plano [data-pl]');
    for (var k = 0; k < bs.length; k++) {
      var on = bs[k].getAttribute('data-pl') === est.sec;
      bs[k].classList.toggle('on', on);
      bs[k].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }
  // Linha discreta no topo: itens em hold não entram em nenhuma conta.
  function linhaHold() {
    var n = 0;
    Object.keys(AN.emHold).forEach(function (id) { n += AN.emHold[id]; });
    if (!n) return '';
    return '<p class="pl-hold">' + (n === 1 ? '1 item em hold fica de fora até liberar' : n + ' itens em hold ficam de fora até liberar') + '</p>';
  }
  function desenhar() {
    if (!est.ativo || $('aba-plano').classList.contains('oculto')) return;
    var d = dados();
    if (!AN.meus.length) {
      $('pl-head').innerHTML = '';
      $('pl-pane').innerHTML = linhaHold() + vazio('Sem itens livres para dar agora');
      return;
    }
    if (est.sec === 'anuncios') A.buscarAnuncios();
    buscar(est.sec, d);
    $('pl-head').innerHTML = cabeca(d);
    $('pl-pane').innerHTML = linhaHold() + pane(d);
    var ids = [];
    var bs = $('pl-pane').querySelectorAll('[data-item]');
    for (var k = 0; k < bs.length; k++) ids.push(bs[k].getAttribute('data-item'));
    if (ids.length) A.pedirMiniaturas(ids);
  }
  // Primeira vez: mostra a aba com "…" e só depois faz as contas.
  function abrir() {
    if (est.ativo) { desenhar(); return; }
    est.ativo = true;
    setTimeout(desenhar, 60);
  }
  window.thAbrirPlano = abrir;
  // Vendas, miniaturas, anúncios ou Robux novos: várias chamadas = um redesenho.
  window.thPlanoMudou = function () {
    if (!est.ativo) return;
    clearTimeout(est.timer);
    est.timer = setTimeout(desenhar, 250);
  };

  var ics = document.querySelectorAll('#aba-plano [data-ic]');
  for (var n = 0; n < ics.length; n++) ics[n].innerHTML = ico(ics[n].getAttribute('data-ic'));
  $('pl-leg').innerHTML = '<span><span class="pl-gi">' + ico('fl') + ico('fl') + ico('fl', 'off') + '</span>vende rápido</span><span>' + barras(3) + 'demanda</span>' +
    '<span>' + ico('sh', 'pl-esc') + 'seguro</span><span>' + ico('al', 'pl-al') + 'cuidado</span>';

  $('aba-plano').addEventListener('click', function (ev) {
    var s = ev.target.closest('[data-pl]');
    if (s) {
      est.sec = s.getAttribute('data-pl');
      marcarSec();
      desenhar();
      return;
    }
    var at = ev.target.closest('a[data-abrir]');
    if (at) {
      ev.preventDefault();
      // A troca continua na tela (marcada) para você lembrar o que mandar.
      est.abertas[at.getAttribute('data-abrir')] = 1;
      A.abrirTrade(at.getAttribute('data-abrir'), at.getAttribute('data-u'));
      desenhar();
      return;
    }
    var bi = ev.target.closest('[data-item]');
    if (bi) A.abrirItem(bi);
  });
  // Painel aberto direto nesta aba (aba lembrada).
  if (!$('aba-plano').classList.contains('oculto')) abrir();
}

// <script> da aba. Vem depois do script dos Anúncios (window.thAN).
function script(saldoRobux) {
  return '<script>\n' +
    'if (window.thAN) (' + paginaPlano.toString() + ')(window.thAN, ' + (Math.floor(Number(saldoRobux)) || 0) + ');\n' +
    '</script>';
}

module.exports = { secao, css, script };
