// Aba "Plano" (v8.29, protótipo P2 "Mosaico"): 3 abas, uma por vez.
// Downgrade (seu item por 2 ou 3), Upgrade (vários por 1 e 1 por 1 + Robux, com
// "Quase dá" embaixo) e Na faixa (itens bons perto do seu maior item livre).
// As contas (combinações, candidatos, vendas/dia) são as da aba Anúncios: a
// página usa window.thAN (fim de anuncios-pagina.js). Aqui só escolha e desenho.
const ajuda = require('ajuda');

// [chave, ícone, cor do ícone, nome]
const ABAS = [['down', 'down', 'g', 'Downgrade'], ['up', 'up', 'p', 'Upgrade'], ['faixa', 'alvo', 'b', 'Na faixa']];

function esqueleto() {
  return '<div class="pl-esq an-esq" aria-hidden="true"><i></i><i></i><i></i></div>';
}

function secao(erro) {
  if (erro) {
    return '<div id="aba-plano" class="aba oculto"><p class="aviso">A aba Plano não pôde ser montada.</p></div>';
  }
  return (
    '<div id="aba-plano" class="aba oculto">' +
    '<div class="pl-h2" id="pl-head"></div>' +
    '<div class="pl-tabs">' +
    ABAS.map((a, k) =>
      '<button type="button" class="pl-tab' + (k ? '' : ' on') + '" data-pl="' + a[0] + '" aria-pressed="' + (k ? 'false' : 'true') + '">' +
      '<span class="pl-tp"><span class="pl-ic ' + a[2] + '" data-ic="' + a[1] + '"></span><b class="pl-num" data-n="' + a[0] + '">…</b></span>' +
      '<span class="pl-tn">' + a[3] + '</span></button>'
    ).join('') +
    '</div>' +
    '<div class="pl-pane" id="pl-pane">' + esqueleto() + esqueleto() + '</div>' +
    ajuda.link('aj-plano', 'Como o Plano funciona?') +
    '</div>'
  );
}

function css() {
  return `
/* ===== v8.29: aba Plano (protótipo P2 "Mosaico") ===== */
#aba-plano{gap:12px}
#aba-plano svg{fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
#aba-plano svg.ch{fill:currentColor;stroke:none}
.pl-num{font-family:var(--f-grifo,inherit);font-stretch:112%;font-weight:800;letter-spacing:-.01em;line-height:1.05;font-variant-numeric:tabular-nums}
.pl-b0{display:block;margin:0;padding:0;border:0;background:none;box-shadow:none;color:inherit;font:inherit;letter-spacing:0;text-align:inherit;text-transform:none;-webkit-tap-highlight-color:transparent}
.pl-b0:focus-visible{outline:2px solid var(--fg);outline-offset:2px}
#aba-plano .thumb{display:block;object-fit:contain;border-radius:10px;background:none}
#aba-plano span.thumb{background:var(--card2)}
/* Ícone redondo (cor sólida, glifo no contraste) */
.pl-ic{display:inline-grid;place-items:center;flex:none;width:28px;height:28px;border-radius:50%;color:var(--on-status);background:var(--card2)}
.pl-ic svg,.pl-ic .rbx{width:60%;height:60%}
.pl-ic.g{background:var(--pos)}.pl-ic.p{background:var(--neg)}.pl-ic.b{background:var(--rap)}.pl-ic.l{background:var(--hold)}.pl-ic.c{background:var(--sub)}
/* Topo: itens livres + Robux */
.pl-h2{display:grid;grid-template-columns:1fr minmax(132px,auto);gap:8px}
.pl-blk{min-width:0;padding:10px 14px;border-radius:16px;background:var(--card);border:1px solid var(--borda)}
.pl-blk small{display:block;font-size:var(--fs-1);font-weight:600;color:var(--sub)}
.pl-big{display:block;font-size:30px;color:var(--rap)}
.pl-rb{display:flex;align-items:center;gap:9px}
.pl-rb .pl-ic{width:34px;height:34px}
.pl-rb b{display:block;font-size:21px}
.pl-big.lg{font-size:21px;line-height:1.4}.pl-rb b.lg{font-size:17px}
/* Abas em blocos: número grande; a aberta inteira verde */
.pl-tabs{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.pl-tab{display:flex;flex-direction:column;justify-content:space-between;box-sizing:border-box;min-width:0;height:80px;margin:0;padding:10px 12px;border-radius:16px;border:1px solid var(--borda);background:var(--card);box-shadow:none;color:var(--sub);font:inherit;text-align:left;letter-spacing:0;text-transform:none;-webkit-tap-highlight-color:transparent}
.pl-tab:focus-visible{outline:2px solid var(--fg);outline-offset:2px}
.pl-tp{display:flex;justify-content:space-between;align-items:center;gap:4px}
.pl-tab b{font-size:26px;color:var(--fg)}
.pl-tn{font-size:var(--fs-2);font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pl-tab.on{background:var(--pos);border-color:var(--pos);color:var(--on-status)}
.pl-tab.on b{color:var(--on-status)}
.pl-tab.on .pl-ic{background:var(--on-status);color:var(--pos)}
.pl-pane{display:flex;flex-direction:column;gap:12px}
.pl-dica,.pl-hold{margin:0;padding:0 4px;font-size:var(--fs-2);font-weight:600;line-height:1.35;color:var(--sub)}
.pl-hold{font-size:var(--fs-1)}
.pl-vazio{margin:0;padding:14px 16px;border-radius:var(--r-card);background:var(--card);border:1px solid var(--borda);font-size:var(--fs-2);font-weight:500;color:var(--sub)}
.pl-esq.an-esq{display:flex;flex-direction:column;height:132px;padding:14px;gap:10px;border-radius:22px;background:var(--card);border:1px solid var(--borda)}
.pl-est{margin:8px 4px 0;font-size:var(--fs-1);font-weight:600;color:var(--sub)}
/* Cartão de troca */
.pl-tr{padding:7px;border-radius:22px;background:var(--card);border:1px solid var(--borda)}
.pl-tr .pl-nm{display:block;font-size:13px;font-weight:700;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pl-tr .pl-vl{display:block;margin-top:2px;font-size:12px;font-weight:700;color:var(--sub);font-variant-numeric:tabular-nums}
.pl-quem{position:absolute;top:9px;left:11px;font-size:11px;font-weight:700;color:var(--sub)}
/* 1ª troca: mosaico */
.pl-bento{position:relative;display:grid;grid-template-columns:1.3fr 1fr 1fr;grid-template-rows:122px 62px 50px;gap:6px;grid-template-areas:"dar rec rec" "dar gan gan" "giro dem av"}
.pl-dar{grid-area:dar;position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:0;padding:26px 8px 8px;border-radius:14px;background:var(--card2);text-align:center}
.pl-dar .pl-nm,.pl-dar .pl-vl{max-width:100%}
.pl-dfs{display:flex;flex-wrap:wrap;justify-content:center;gap:4px;margin-bottom:6px}
.pl-df{min-width:44px;min-height:44px}
.pl-dar.n1 .pl-df .thumb{width:96px;height:96px}
.pl-dar.n1.cr .pl-df .thumb{width:78px;height:78px}
.pl-dar.n2 .pl-df .thumb{width:54px;height:54px}
.pl-dar.n3 .pl-dfs{display:grid;grid-template-columns:repeat(2,46px)}
.pl-dar.n3 .pl-df .thumb{width:46px;height:46px}
.pl-mais{display:inline-flex;align-items:center;gap:3px;margin-top:5px;padding:3px 8px;border-radius:8px;background:var(--hold);color:var(--on-hold,var(--on-status));font-size:12px;font-weight:800;font-variant-numeric:tabular-nums}
.pl-mais .rbx{width:12px;height:12px}
.pl-rec{grid-area:rec;display:grid;grid-template-columns:repeat(var(--nr),minmax(0,1fr));gap:6px;min-width:0}
.pl-r{display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:0;padding:8px 6px;border-radius:14px;background:linear-gradient(rgba(255,255,255,.04),rgba(255,255,255,.04)),var(--card2);text-align:center}
.pl-r .thumb{width:66px;height:66px;margin-bottom:4px}
.pl-rec[style*="--nr:3"] .pl-r .thumb{width:46px;height:46px}
.pl-r .pl-nm{max-width:100%;font-size:12px}
.pl-r .pl-vl{font-size:11px;margin-top:1px}
.pl-seta{position:absolute;z-index:2;display:grid;place-items:center;width:30px;height:30px;box-sizing:border-box;border-radius:50%;background:var(--bg);border:2.5px solid var(--pos);color:var(--pos);left:calc((100% - 12px) * 1.3 / 3.3 - 12px);top:46px;pointer-events:none}
.pl-seta svg{width:15px;height:15px}
.pl-gan{grid-area:gan;display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0;padding:0 11px;border-radius:14px;background:var(--pos);color:var(--on-status)}
.pl-gan.pago{background:var(--neg)}
.pl-gan.zero{background:var(--card2);color:var(--fg)}
.pl-gan b{font-size:26px;white-space:nowrap}
.pl-gan span{font-size:12px;font-weight:700;line-height:1.2;text-align:right}
.pl-gan strong{display:block;font-size:14px}
.pl-st{display:flex;align-items:center;gap:6px;min-width:0;padding:0 6px;border-radius:14px;background:var(--card2)}
.pl-st .pl-ic{width:22px;height:22px}
.pl-st div{min-width:0}
.pl-st b{display:block;font-size:13px;font-weight:800;line-height:1.1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pl-st small{display:block;font-size:10px;font-weight:700;color:var(--sub);white-space:nowrap}
.pl-giro{grid-area:giro}.pl-dem{grid-area:dem}
.pl-av{grid-area:av;min-height:44px;border-radius:14px;background:var(--fg);color:var(--bg);font-size:15px;font-weight:800;text-align:center}
.pl-av:active,.pl-av2:active{opacity:.8}
/* Outras trocas: linha compacta */
.pl-lin{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.pl-sq{display:grid;place-items:center;flex:none;width:46px;height:46px;border-radius:12px;background:linear-gradient(rgba(255,255,255,.04),rgba(255,255,255,.04)),var(--card2)}
.pl-sq.eu{background:var(--card2)}
.pl-sq .thumb{width:36px;height:36px}
.pl-lin .pl-sq.eu:first-child{width:52px;height:52px}
.pl-lin .pl-sq.eu:first-child .thumb{width:42px;height:42px}
.pl-lin.t5 .pl-sq,.pl-lin.t5 .pl-sq.eu:first-child{width:44px;height:44px}
.pl-lin.t5 .pl-sq .thumb,.pl-lin.t5 .pl-sq.eu:first-child .thumb{width:34px;height:34px}
.pl-coin{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;color:var(--hold)}
.pl-coin .rbx{width:18px;height:18px}
.pl-coin small{font-size:10px;font-weight:800;color:var(--fg);font-variant-numeric:tabular-nums}
.pl-ms{display:grid;place-items:center;flex:none;width:22px;height:22px;box-sizing:border-box;border-radius:50%;border:2px solid var(--pos);color:var(--pos)}
.pl-ms svg{width:11px;height:11px}
.pl-pct{margin-left:auto;padding-right:3px;text-align:right}
.pl-pct b{display:block;font-size:20px;color:var(--pos)}
.pl-pct.pago b{color:var(--neg)}
.pl-pct.zero b{color:var(--fg)}
.pl-pct span{font-size:11px;font-weight:700;color:var(--sub);white-space:nowrap}
/* 5 fotos: a % cabe na mesma linha ("recebe" em cima do número). */
.pl-lin.t5{gap:4px}
.t5 .pl-pct{width:min-content}
.t5 .pl-pct b{font-size:17px;white-space:nowrap}
.t5 .pl-pct span{display:block;line-height:1.2;white-space:normal}
.pl-lin2{display:flex;align-items:center;gap:14px;margin-top:8px;padding:0 3px}
.pl-chip{display:flex;align-items:center;gap:7px;min-width:0;font-size:13px;font-weight:800;white-space:nowrap}
.pl-chip .pl-ic{width:24px;height:24px}
.pl-chip small{display:block;font-size:10px;font-weight:700;line-height:1;color:var(--sub)}
.pl-av2{flex:none;margin-left:auto;min-height:44px;padding:0 22px;border-radius:12px;background:var(--fg);color:var(--bg);font-size:14px;font-weight:800;text-align:center}
/* Quase dá (Upgrade) */
.pl-quase{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:16px;border:1.5px dashed var(--borda)}
.pl-mt{display:grid;place-items:center;flex:none;width:46px;height:46px;border-radius:11px;background:var(--card2);opacity:.8}
.pl-mt .thumb{width:36px;height:36px}
.pl-qtx{flex:1;min-width:0}
.pl-qtt{display:flex;justify-content:space-between;gap:8px;font-size:13px;font-weight:800}
.pl-qtt span{display:inline-flex;align-items:center;gap:3px;color:var(--neg);white-space:nowrap}
.pl-qsb{margin:2px 0 6px;font-size:11px;font-weight:700;color:var(--sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pl-qtx .rbx{width:11px;height:11px;vertical-align:-1px}
.pl-bar{height:7px;overflow:hidden;border-radius:4px;background:var(--card2)}
.pl-bar i{display:block;height:100%;border-radius:4px;background:var(--neg)}
/* Na faixa: mosaico com destaque */
.pl-fx{display:grid;grid-template-columns:1fr 1.15fr;grid-auto-rows:86px;gap:6px}
.pl-fb{position:relative;min-width:0;border-radius:14px;background:var(--card);border:1px solid var(--borda)}
.pl-fb.big{grid-row:span 2;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:30px 10px 10px;text-align:center}
.pl-fb.big .thumb{width:76px;height:76px;margin-bottom:6px}
.pl-fb.sm{display:flex;align-items:center;gap:8px;padding:8px 10px 8px 6px}
.pl-fb.lg{grid-column:span 2}
.pl-fb.sm .thumb{flex:none;width:52px;height:52px}
.pl-fi{display:block;min-width:0}
.pl-fb .pl-nm{display:block;max-width:100%;font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pl-fb .pl-pr{display:block;margin-top:1px;font-size:15px}
.pl-fb.big .pl-pr{font-size:18px}
.pl-fb .pl-dm{display:flex;align-items:center;gap:4px;margin-top:3px;font-size:11px;font-weight:700;color:var(--sub);white-space:nowrap;overflow:hidden}
.pl-fb.big .pl-dm{justify-content:center;max-width:100%}
.pl-fb .pl-dm .pl-ic{width:14px;height:14px}
.pl-selo{position:absolute;top:8px;left:8px;display:inline-flex;align-items:center;gap:3px;padding:3px 7px;border-radius:7px;background:var(--pos);color:var(--on-status);font-size:11px;font-weight:800}
.pl-selo.c{background:var(--sub)}
.pl-selo svg{width:11px;height:11px}
.pl-g{color:var(--pos)}.pl-c{color:var(--sub)}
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
    down: '<path d="M12 4v14M5.5 12l6.5 6.5 6.5-6.5"/>',
    up: '<path d="M12 20V6M5.5 12L12 5.5l6.5 6.5"/>',
    alvo: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="1.5"/>',
    raio: '<path d="M13.5 2L4 14h7l-1 8 10-12.5h-7z"/>',
    fogo: '<path d="M12 2c.6 3.6 6 5.6 6 12a6 6 0 0 1-12 0c0-3 1.7-4.8 3-6 .1 2 1 3.2 2.2 3.4C11 8 10.6 5.2 12 2z"/>',
    seta: '<path d="M4 12h15M13 5.5l6.5 6.5-6.5 6.5"/>',
  };
  var DEM = ['Terrível', 'Baixa', 'Normal', 'Alta', 'Incrível'];
  // Vendas/dia: cada aba busca em rodadas de até PA.rec.maxBusca itens novos,
  // com pausa, enquanto está aberta e ainda falta o que mostrar, até
  // PA.rec.buscaTeto por abertura (sem rajada).
  var est = {
    sec: 'down', ativo: false, cache: null, timer: null, trocas: [],
    pedidos: {}, gasto: { down: 0, up: 0, faixa: 0 }, por: { down: [], up: [], faixa: [] },
    rodando: false, livreEm: 0, proxima: null, aguarda: null, fixos: {},
  };
  var MAX_TROCAS = 5;
  var MAX_FAIXA = 12;
  // Com 1 item livre, os 8 de 1 por 1 mais perto do meio da faixa têm as vendas
  // buscadas antes dos outros.
  var UM_PRIMEIRO = 8;
  // 1 por 1: testado com os seus 3 maiores itens livres (itens diferentes).
  var UM_ITENS = 3;
  // Na faixa: value de 80% a 125% do seu maior item livre.
  var FAIXA_MIN = 0.8;
  var FAIXA_MAX = 1.25;

  function $(id) { return document.getElementById(id); }
  function ico(k, cls) { return '<svg' + (cls ? ' class="' + cls + '"' : '') + ' viewBox="0 0 24 24" aria-hidden="true">' + P_[k] + '</svg>'; }
  function saldo() { return typeof window.thSaldoRobux === 'number' ? window.thSaldoRobux : SALDO0; }
  function soma(l) { return l.reduce(function (s, i) { return s + valorEfetivo(i); }, 0); }

  // ---------- Contas (sem vendas): refeitas quando mudam os itens ou os Robux ----------
  function dados() {
    var s = saldo();
    var c = est.cache;
    if (c && c.meus === AN.meusOrdenados && c.saldo === s) return c;
    // Robux novos (Editar no Perfil): outros candidatos no Upgrade, então a busca
    // de vendas dele recomeça do zero.
    if (c && c.saldo !== s) est.gasto.up = 0;
    est.fixos = {};
    var fica = 1 - A.P.taxaRobux;
    var topo = AN.somaTopo();
    var cands = AN.candidatos();
    // Vários por 1.
    var up = [];
    for (var k = 0; k < cands.length && up.length < 30; k++) {
      if (caindo(cands[k])) continue;
      var u = AN.contaUpgrade(cands[k]);
      if (u && aprovada(u.dou, 0, [cands[k]])) up.push({ item: cands[k], dou: u.dou, pct: u.pct });
    }
    // Itens + Robux por 1, pagando a partir de upMin.
    var robA = [];
    // Piso: os itens que vão somam menos que o alvo (1 item se só tiver 1;
    // senão no mínimo 2). Abaixo disso a conta com Robux sempre volta null.
    var vs = AN.meus.map(function (x) { return x.vb; }).sort(function (x, y) { return x - y; });
    var piso = vs.length > 1 ? vs[0] + vs[1] : vs[0] || 0;
    if (s >= 10 && topo > 0) {
      var maxR0 = Math.min(s, AN.tetoRobux());
      var teto = (topo + fica * maxR0) / (1 + PA.rec.upMin / 100);
      // Os mais perto do meio do que os Robux alcançam são testados primeiro.
      var comR = porAlvo(AN.candidatos(teto).filter(function (x) { return x.vb > piso && !caindo(x); }), topo + fica * maxR0 / 2);
      for (var j = 0; j < comR.length && j < 80 && robA.length < 20; j++) {
        var a = AN.contaRobux(comR[j], s, PA.rec.upMin);
        if (a && aprovada(a.dou, a.robux, [comR[j]])) robA.push({ item: comR[j], dou: a.dou, robux: a.robux, pct: a.pct });
      }
    }
    // 1 por 1 (com Robux se precisar), com os seus maiores itens; intercalados.
    var listasUm = [];
    var vistos = {};
    AN.meusOrdenados.forEach(function (x) {
      if (vistos[x.id] || listasUm.length >= UM_ITENS) return;
      vistos[x.id] = 1;
      listasUm.push(umPorUm(x, s));
    });
    var um = [];
    for (var n = 0; n < 30; n++) {
      listasUm.forEach(function (l) { if (l[n]) um.push(l[n]); });
    }
    var maior = AN.meusOrdenados.length ? AN.meusOrdenados[0].vb || 0 : 0;
    var faixa = maior > 0 ? porAlvo(AN.candidatos(maior * FAIXA_MAX).filter(function (i) { return i.vb >= maior * FAIXA_MIN; }), maior) : [];
    est.cache = {
      meus: AN.meusOrdenados, saldo: s, total: soma(AN.meus), topo: topo, piso: piso, maior: maior, quase: null,
      up: up, robA: robA, um: um, down: AN.contasDowngrade(cands), faixa: faixa,
    };
    return est.cache;
  }
  // A mesma conta do Avaliar: o Plano não mostra troca que lá sai "Não vale a
  // pena" ou "Cuidado" (só de "Troca justa" para cima).
  function nivelDe(dou, robux, rec) {
    var td = somarLado(dou, robux, false, A.P);
    var tr = somarLado(rec, 0, false, A.P);
    var v = calcularVeredito(dou, rec, td, tr, tipoTrocaLados(td, tr), 0, A.P);
    return v ? v.nivel : null;
  }
  function aprovada(dou, robux, rec) {
    return nivelDe(dou, robux, rec) >= 2;
  }
  // Não se paga OP por item com o value caindo.
  function caindo(i) { return i.tend === 0; }
  // Ordem de teste (quem tem as vendas buscadas primeiro): o mais perto do alvo,
  // e cada nível de demanda vale 5% de distância (sem demanda no Rolimon's, conta
  // a mínima até as vendas chegarem: demOrd).
  function porAlvo(l, alvo) {
    function nota(i) { return Math.abs(i.vb - alvo) / alvo - 0.05 * (demDe(i, true) || 0); }
    return l.slice().sort(function (a, b) { return nota(a) - nota(b); });
  }
  // 1 por 1: você dá o seu item + Robux (até o saldo e até metade do RAP do
  // item) por 1 item. O outro recebe (1 − taxa) dos Robux: o que chega a ele fica
  // de upMin a upMax % acima do value (a régua do upgrade), com os Robux mínimos.
  // A taxa sai do seu lado (a % do cartão conta os Robux cheios). Sem Robux
  // quando o seu item sozinho já fica na faixa; aí é 1 por 1 puro e o Avaliar só
  // chama de justa até FAIXA_JUSTA_PCT (aprovada() tira o que passa disso).
  function umPorUm(x, s) {
    var r = [];
    if (!(x.vb > 0)) return r;
    var maxR = s >= 10 ? Math.floor(Math.min(s, x.rap * 0.5) / 10) * 10 : 0;
    var fica = 1 - A.P.taxaRobux;
    var lo = 1 - PA.rec.upMin / 100;
    var hi = 1 - PA.rec.upMax / 100;
    // Sem Robux salvos: também o item um pouco maior que o seu, dentro da troca justa.
    var justo = maxR ? 0 : x.vb * (1 + A.P.faixa / 100);
    var cs = AN.candidatos(Math.max((x.vb + fica * maxR) * lo, justo)).filter(function (i) { return i.id !== x.id && i.vb >= x.vb * hi && !caindo(i); });
    // Alvo: o meio entre o seu item e o máximo que os Robux alcançam.
    cs = porAlvo(cs, x.vb + fica * maxR / 2);
    for (var k = 0; k < cs.length && r.length < 30; k++) {
      var i = cs[k];
      var gMin = i.vb / lo;
      var robux = gMin > x.vb && i.vb > justo ? Math.ceil((gMin - x.vb) / fica / 10 - 1e-9) * 10 : 0;
      var chega = x.vb + fica * robux;
      if (robux > maxR || chega > i.vb / hi + 1e-6 || !aprovada([x], robux, [i])) continue;
      var gasto = x.vb + robux;
      r.push({ item: i, dou: [x], robux: robux, pct: ((i.vb - gasto) / gasto) * 100 });
    }
    return r;
  }
  // Quase dá: as trocas com Robux que fechariam com um pouco mais de saldo (a
  // mesma conta do Upgrade, com upMin). Menor falta primeiro.
  function quase(d) {
    if (d.quase) return d.quase;
    var r = [];
    var fica = 1 - A.P.taxaRobux;
    if (d.topo > 0) {
      // Acima disso nem o máximo de Robux (metade do RAP dos seus itens) cobre.
      var l = AN.candidatos(d.topo + fica * AN.tetoRobux()).filter(function (i) { return i.vb > d.piso && !caindo(i); });
      l.sort(function (a, b) { return a.vb - b.vb; });
      for (var k = 0; k < l.length && k < 60; k++) {
        var a = AN.contaRobux(l[k], 1e9, PA.rec.upMin);
        if (a && a.robux > d.saldo && aprovada(a.dou, a.robux, [l[k]])) r.push({ item: l[k], dou: a.dou, robux: a.robux, pct: a.pct, falta: a.robux - d.saldo });
      }
      r.sort(function (x, y) { return x.falta - y.falta; });
    }
    d.quase = r.slice(0, 12);
    return d.quase;
  }
  // As 2 mais perto: primeiro quem já teve o giro visto (verde ou médio); quem
  // ainda não teve só entra depois da busca (buscando = true fica de fora).
  function listaQuase(d, buscando) {
    var l = quase(d);
    var sem = buscando ? [] : l.filter(function (x) { return A.vendas(x.item) == null; });
    return l.filter(function (x) { return visto(x.item); }).concat(sem).slice(0, 2);
  }

  // ---------- Giro (vendas/dia) e demanda ----------
  // Item sem demanda no Rolimon's (semDem, de AN.candidatos): a demanda é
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
    return v != null && !vermelho(i) && giroCor(v, valorEfetivo(i), PA.giro) === 'pos';
  }
  // Ainda pode ser verde: verde, ou sem vendas e ainda não buscado (ou buscando).
  function pode(i) {
    if (A.vendas(i) != null) return verde(i);
    return est.pedidos[i.id] || A.jaPedido(i.id) ? A.pendente(i.id) : true;
  }
  // v9: sai da lista = nota do item negativa (a mesma dos Anúncios); null = ainda sem vendas.
  function vermelho(i) {
    return fraco(i) || A.nota(i) < 0;
  }
  // Vendas já vistas e item aprovado na nota.
  function visto(i) { return A.vendas(i) != null && !vermelho(i); }
  // Ainda pode ser não vermelho: visto, ou ainda sem vendas.
  function podeMedio(i) { return A.vendas(i) != null ? !vermelho(i) : pode(i); }
  // Sem projected e sem value muito acima do RAP e do Best.
  function seguro(i) {
    var l = A.linha(i.id);
    var b = l && l.b > 0 ? l.b : 0;
    return !i.projected && !(i.value != null && i.value >= (1 + PA.giro.riscoPct / 100) * Math.max(i.rap || 0, b));
  }
  // Até n downgrades sem repetir item recebido; o mesmo item seu, no máximo 2
  // vezes (com poucos itens livres, o que precisar para chegar a n). vales = um teste ou vários, em ordem: os
  // que passam no 1º vêm antes (ex.: [verde, visto] = verdes, depois os médios).
  function pares(lista, vales, n) {
    var usados = {};
    var meus = {};
    var saida = [];
    var cap = Math.max(2, Math.ceil(n / Math.max(1, AN.meus.length)));
    [].concat(vales).forEach(function (vale) {
      for (var k = 0; k < lista.length && saida.length < n; k++) {
        var c = lista[k];
        if ((meus[c.dar.id] || 0) >= cap || saida.indexOf(c) >= 0) continue;
        if (c.ok === false || !c.rec.every(function (i) { return !usados[i.id] && vale(i); })) continue;
        // Veredito (o do Avaliar) só dos que chegam aqui, uma vez cada.
        if (c.ok == null) c.ok = aprovada([c.dar], 0, c.rec);
        if (!c.ok) continue;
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
  function recDe(t) { return t.rec; }
  function semMedio(t) { return !t.medio; }

  // ---------- O que cada aba mostra ----------
  // Downgrade: seu item por 2 ou 3, giro verde (depois os médios).
  function listaDown(d) {
    return emOrdem(pares(d.down, [verde, visto], MAX_TROCAS).map(function (x) {
      return { dou: [x.dar], robuxDou: 0, rec: x.rec, pct: x.pct, medio: !x.rec.every(verde) };
    }), recDe);
  }
  // Upgrade: vários por 1, itens + Robux por 1 e 1 por 1 (+ Robux), um de cada
  // tipo por vez, sem repetir o item recebido; depois verde primeiro e a demanda.
  function listaUp(d) {
    function tipo(l) {
      return emOrdem(l.filter(function (x) { return visto(x.item); }), doItem).map(function (x) {
        return { dou: x.dou, robuxDou: x.robux || 0, rec: [x.item], pct: x.pct, medio: !verde(x.item) };
      });
    }
    var tipos = [tipo(d.up), tipo(d.robA), tipo(d.um)];
    var pos = [0, 0, 0];
    var usados = {};
    var saida = [];
    var mexeu = true;
    while (saida.length < MAX_TROCAS && mexeu) {
      mexeu = false;
      for (var k = 0; k < tipos.length && saida.length < MAX_TROCAS; k++) {
        while (pos[k] < tipos[k].length) {
          var t = tipos[k][pos[k]++];
          if (usados[t.rec[0].id]) continue;
          usados[t.rec[0].id] = 1;
          saida.push(t);
          mexeu = true;
          break;
        }
      }
    }
    return emOrdem(saida, recDe);
  }
  // Na faixa: itens bons (giro verde ou médio, seguros) perto do seu maior item.
  function listaFaixa(d) {
    return emOrdem(d.faixa.filter(function (i) { return visto(i) && seguro(i); }), so).slice(0, MAX_FAIXA);
  }

  // Lista parada enquanto as vendas chegam (o toque não cai na troca errada): o que
  // já está na tela fica no lugar e o novo entra no fim. A ordem é refeita ao
  // trocar de aba (est.fixos). rec(x) = itens recebidos; vale(i) = ainda serve.
  function parada(chave, l, rec, vale, max) {
    var usados = {};
    var meus = {};
    var cap = Math.max(2, Math.ceil(max / Math.max(1, AN.meus.length)));
    var saida = (est.fixos[chave] || []).filter(function (x) { return rec(x).every(vale); });
    function marcar(x) {
      rec(x).forEach(function (i) { usados[i.id] = 1; });
      if (chave === 'down') meus[x.dou[0].id] = (meus[x.dou[0].id] || 0) + 1;
    }
    saida.forEach(marcar);
    l.forEach(function (x) {
      if (saida.length >= max || rec(x).some(function (i) { return usados[i.id]; })) return;
      if (chave === 'down' && meus[x.dou[0].id] >= cap) return;
      saida.push(x);
      marcar(x);
    });
    est.fixos[chave] = saida;
    return saida;
  }
  function naTela(sec, d) {
    if (sec === 'down') return parada(sec, listaDown(d), recDe, visto, MAX_TROCAS);
    if (sec === 'up') return parada(sec, listaUp(d), recDe, visto, MAX_TROCAS);
    return parada(sec, listaFaixa(d), so, function (i) { return visto(i) && seguro(i); }, MAX_FAIXA);
  }

  // ---------- Busca das vendas/dia ----------
  // Pede as vendas que faltam da aba aberta (grupos = itens que só servem juntos).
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
    if (sec === 'down') return listaDown(d).filter(semMedio).length >= MAX_TROCAS;
    if (sec === 'up') return listaUp(d).filter(semMedio).length >= MAX_TROCAS;
    return listaFaixa(d).filter(verde).length >= MAX_FAIXA;
  }
  // Downgrades com mais itens de giro já aprovado primeiro: um item bom espera só
  // o par dele, em vez de gastar a busca em pares novos do zero.
  function maisVistos(l) {
    var naTela = {};
    pares(l, [verde, visto], MAX_TROCAS).forEach(function (c) { c.rec.forEach(function (i) { naTela[i.id] = 1; }); });
    var g = [[], [], []];
    l.forEach(function (c) {
      if (!c.rec.every(function (i) { return !naTela[i.id] && podeMedio(i); })) return;
      var n = c.rec.filter(visto).length;
      // Tudo visto: nada a buscar.
      if (n < c.rec.length) g[n].push(c);
    });
    return g[2].concat(g[1], g[0]);
  }
  function candidatosDe(sec, d) {
    // Giro verde ou médio entra: busca quem ainda pode não ser vermelho.
    if (sec === 'down') return pares(maisVistos(d.down), [pode, podeMedio], 10).map(recDe);
    if (sec === 'faixa') return d.faixa.filter(function (i) { return podeMedio(i) && seguro(i); }).map(so);
    function ok(x) { return podeMedio(x.item); }
    var up = d.up.filter(ok).map(item);
    var rb = d.robA.filter(ok).map(item);
    var um = d.um.filter(ok).map(item);
    var grupos = [];
    // 1 item livre: os UM_PRIMEIRO de 1 por 1 mais perto do meio da faixa vão primeiro.
    if (AN.meus.length < 2) um.splice(0, UM_PRIMEIRO).forEach(function (i) { grupos.push([i]); });
    for (var k = 0; k < Math.max(up.length, rb.length, um.length); k++) {
      if (um[k]) grupos.push([um[k]]);
      if (up[k]) grupos.push([up[k]]);
      if (rb[k]) grupos.push([rb[k]]);
    }
    // "Quase dá" por último: só com o giro visto ele é uma dica boa.
    quase(d).forEach(function (x) { if (podeMedio(x.item)) grupos.push([x.item]); });
    return grupos;
  }
  // Uma rodada por vez: espera a anterior responder, dá a pausa e só então pede.
  function buscar(sec, d) {
    est.aguarda = null;
    // Rodada no ar, desta ou de outra aba: espera (a pausa vale para todas).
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
  // Por que a aba está sem nada, em 1 linha (depois da busca).
  function porque(sec, d) {
    if (sec === 'faixa') {
      return d.faixa.length ? 'Os itens perto do seu estão ruins de receber agora' : 'Nenhum item bom do catálogo perto do seu maior item livre';
    }
    if (sec === 'down') {
      var min = 2 * PA.addMax / (1 + PA.rec.downMax / 100);
      if (d.maior <= min) return 'Downgrade precisa de um item livre acima de ' + fmtNum(min) + '; o seu maior vale ' + fmtNum(d.maior);
      return d.down.length ? 'Os itens que fechariam a conta estão ruins de receber agora' : 'Nenhum par de itens soma ' + pctTxt(PA.rec.downMin) + ' a ' + pctTxt(PA.rec.downMax) + ' a mais que o seu';
    }
    if (d.up.length || d.robA.length || d.um.length) return 'Os itens que fechariam a conta estão ruins de receber agora';
    if (AN.meus.length < 2 && !(d.saldo >= 10)) return 'Com 1 item livre e sem Robux não dá para subir agora';
    return 'Nenhum item fecha pagando ' + pctTxt(PA.rec.upMin) + ' a ' + pctTxt(PA.rec.upMax) + ' com o que você tem';
  }
  // A linha única da aba sem nada para mostrar.
  function motivo(sec, vazio) {
    var ids = est.por[sec];
    if (ids.some(A.pendente) || est.aguarda === sec) return '…';
    var semGiro = ids.length && ids.every(function (id) { var l = A.linha(id); return !(l && l.v != null); });
    if (!semGiro) return vazio;
    // sv = a página respondeu sem vendas; sem sv, a busca falhou ou não voltou.
    return ids.every(function (id) { var l = A.linha(id); return !!(l && l.sv); }) ? 'Candidatos sem vendas recentes' : 'Não deu para ver o giro agora';
  }
  // Enquanto a aba busca vendas, uma linha discreta "buscando vendas (N de M)…":
  // N = respondidos, M = os pedidos + os que ainda cabem no teto.
  function progresso(sec, d) {
    var ids = est.por[sec];
    if (!ids.length || motivo(sec, '') !== '…') return '';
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

  // ---------- Desenho ----------
  // Item tocável (abre a tela do item).
  function botaoItem(i, cls, dentro) {
    return '<button type="button" class="pl-b0 ' + cls + '" data-item="' + esc(i.id) + '" data-nome="' + esc(i.nome) + '" aria-label="' + esc(i.nome) + '">' + dentro + '</button>';
  }
  // Chamas (0 a 3): vermelho 0, cinza 1, verde 2, verde com o dobro do mínimo 3.
  function chamas(i) {
    var v = A.vendas(i);
    if (v == null) return null;
    var G = PA.giro;
    var base = valorEfetivo(i);
    var cor = giroCor(v, base, G);
    if (fraco(i) || cor === 'neg') return 0;
    if (cor !== 'pos') return 1;
    var k = base <= G.verdeAte[0] ? 0 : base <= G.verdeAte[1] ? 1 : 2;
    return v >= 2 * G.verdeVendas[k] ? 3 : 2;
  }
  // Giro do que você recebe: com 2 ou mais itens, vale o pior.
  function giroDe(itens) {
    var pior = null;
    var g = 9;
    for (var k = 0; k < itens.length; k++) {
      var c = chamas(itens[k]);
      if (c == null) return { cor: 'c', txt: '…' };
      if (c < g) { g = c; pior = itens[k]; }
    }
    if (!pior) return { cor: 'c', txt: '—' };
    var ln = A.linha(pior.id);
    return { cor: g >= 2 ? 'g' : 'c', txt: ln && ln.tv ? String(ln.tv) : fmtNum(A.vendas(pior)) + '/dia' };
  }
  // Demanda do que você recebe (a pior); est = alguma estimada pelas vendas.
  function demandaDe(itens) {
    var dem = Math.min.apply(null, itens.map(function (i) { var x = demDe(i); return x > 0 ? x : 0; }));
    return { nome: DEM[Math.max(0, Math.min(4, dem))], est: estimada(itens) };
  }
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
  // A cor segue o veredito do Avaliar: vale a pena = verde; troca justa = neutra.
  function tipoPct(t) {
    var n = nivelDe(t.dou, t.robuxDou, t.rec);
    return n >= 3 ? '' : n === 2 ? ' zero' : ' pago';
  }
  function rotuloPct(t) {
    var p = fmtPct(Math.abs(t.pct)).replace(',0%', '%');
    return (t.pct > 0.049 ? 'Você ganha ' + p : t.pct < -0.049 ? 'Você paga ' + p : 'Troca igual') + ', recebe ' + fmtNum(soma(t.rec));
  }
  function avaliarBtn(k, cls) {
    return '<button type="button" class="pl-b0 ' + cls + '" data-av="' + k + '">Avaliar</button>';
  }
  // 1ª troca: mosaico (seu item grande à esquerda, os recebidos à direita, o
  // bloco do ganho/pago e a linha de giro + demanda + Avaliar).
  function bento(t, k) {
    var nd = t.dou.length;
    var fotos = t.dou.map(function (i) { return botaoItem(i, 'pl-df', A.miniatura(i.id)); }).join('');
    var dar = '<div class="pl-dar n' + Math.min(nd, 3) + (t.robuxDou ? ' cr' : '') + '"><span class="pl-quem">Você dá</span>' +
      '<div class="pl-dfs">' + fotos + '</div>' +
      (nd === 1 ? '<span class="pl-nm">' + esc(t.dou[0].nome) + '</span>' : '') +
      '<span class="pl-vl">' + (nd > 1 ? nd + ' itens, ' : '') + fmtNum(soma(t.dou)) + '</span>' +
      (t.robuxDou ? '<span class="pl-mais">+ ' + window.TH_RBX + fmtNum(t.robuxDou) + '</span>' : '') + '</div>';
    var rec = '<div class="pl-rec" style="--nr:' + t.rec.length + '">' + t.rec.map(function (i) {
      return botaoItem(i, 'pl-r', A.miniatura(i.id) + '<span class="pl-nm">' + esc(i.nome) + '</span><span class="pl-vl">' + fmtNum(valorEfetivo(i)) + '</span>');
    }).join('') + '</div>';
    var gan = '<div class="pl-gan' + tipoPct(t) + '" role="img" aria-label="' + esc(rotuloPct(t)) + '"><b class="pl-num">' + pctPlano(t.pct) + '</b>' +
      '<span>recebe<strong class="pl-num">' + fmtNum(soma(t.rec)) + '</strong></span></div>';
    var g = giroDe(t.rec);
    var dm = demandaDe(t.rec);
    return '<div class="pl-tr"><div class="pl-bento">' + dar +
      '<span class="pl-seta" aria-hidden="true">' + ico('seta') + '</span>' + rec + gan +
      '<div class="pl-st pl-giro"><span class="pl-ic ' + g.cor + '">' + ico('raio', 'ch') + '</span><div><b>' + esc(g.txt) + '</b><small>' + (g.cor === 'g' ? 'giro' : 'giro médio') + '</small></div></div>' +
      '<div class="pl-st pl-dem"><span class="pl-ic b">' + ico('fogo', 'ch') + '</span><div><b>' + dm.nome + '</b><small>demanda</small></div></div>' +
      avaliarBtn(k, 'pl-av') + '</div>' + notaEstimada(t.rec) + '</div>';
  }
  // Outras trocas: linha compacta (fotos → recebidos, a %, giro, demanda, Avaliar).
  function linha(t, k) {
    var n = t.dou.length + t.rec.length + (t.robuxDou ? 1 : 0);
    var dou = t.dou.map(function (i) { return botaoItem(i, 'pl-sq eu', A.miniatura(i.id)); });
    if (t.robuxDou) dou.push('<span class="pl-sq pl-coin" role="img" aria-label="' + fmtNum(t.robuxDou) + ' Robux">' + window.TH_RBX + '<small>' + fmtNum(t.robuxDou) + '</small></span>');
    var rec = t.rec.map(function (i) { return botaoItem(i, 'pl-sq', A.miniatura(i.id)); });
    var g = giroDe(t.rec);
    var dm = demandaDe(t.rec);
    return '<div class="pl-tr"><div class="pl-lin' + (n >= 5 ? ' t5' : '') + '">' + dou.join('') +
      '<span class="pl-ms" aria-hidden="true">' + ico('seta') + '</span>' + rec.join('') +
      '<div class="pl-pct' + tipoPct(t) + '" role="img" aria-label="' + esc(rotuloPct(t)) + '"><b class="pl-num">' + pctPlano(t.pct) + '</b><span>recebe ' + fmtNum(soma(t.rec)) + '</span></div></div>' +
      '<div class="pl-lin2">' +
      '<div class="pl-chip"><span class="pl-ic ' + g.cor + '">' + ico('raio', 'ch') + '</span><div><small>' + (g.cor === 'g' ? 'giro' : 'giro médio') + '</small>' + esc(g.txt) + '</div></div>' +
      '<div class="pl-chip"><span class="pl-ic b">' + ico('fogo', 'ch') + '</span><div><small>demanda</small>' + dm.nome + '</div></div>' +
      avaliarBtn(k, 'pl-av2') + '</div>' + notaEstimada(t.rec) + '</div>';
  }
  // Quase dá (embaixo do Upgrade): quanto falta de Robux e a barra do saldo.
  function quaseHtml(d) {
    return parada('quase', listaQuase(d, motivo('up', '') === '…'), doItem, function (i) { return !vermelho(i); }, 2).map(function (x) {
      var quem = x.dou.length === 1 ? x.dou[0].nome : x.dou.length + ' itens';
      var barra = Math.max(0, Math.min(100, (d.saldo / x.robux) * 100));
      return '<div class="pl-quase">' + botaoItem(x.dou[0], 'pl-mt', A.miniatura(x.dou[0].id)) +
        '<div class="pl-qtx"><div class="pl-qtt">Quase dá<span>faltam ' + window.TH_RBX + fmtNum(x.falta) + '</span></div>' +
        '<div class="pl-qsb">' + esc(quem) + ' + ' + window.TH_RBX + fmtNum(x.robux) + ' por ' + esc(x.item.nome) + ' (' + fmtNum(x.item.vb) + ')</div>' +
        '<div class="pl-bar" role="img" aria-label="Seu saldo cobre ' + Math.round(barra) + '% dos Robux"><i style="width:' + barra.toFixed(1) + '%"></i></div></div>' +
        botaoItem(x.item, 'pl-mt', A.miniatura(x.item.id)) + '</div>';
    }).join('');
  }
  // Na faixa em mosaico: o 1º (melhor) em destaque, ocupando 2 linhas; os outros
  // 2 por linha. Sobrou 1 sozinho no fim: ele ocupa a linha inteira (sem buraco).
  function faixaHtml(l) {
    var n = l.length;
    var grande = n >= 3;
    var m = grande ? n - 3 : n;
    return '<div class="pl-fx">' + l.map(function (i, k) {
      var ln = A.linha(i.id);
      var verdeI = verde(i);
      var tv = ln && ln.tv ? String(ln.tv) : fmtNum(A.vendas(i)) + '/dia';
      var dem = demDe(i);
      // "~" = demanda estimada pelas vendas (item sem demanda no Rolimon's).
      var demTxt = (i.semDem ? '~' : '') + DEM[Math.max(0, Math.min(4, dem > 0 ? dem : 0))];
      if (grande && k === 0) {
        return botaoItem(i, 'pl-fb big', '<span class="pl-selo' + (verdeI ? '' : ' c') + '">' + ico('raio', 'ch') + esc(tv) + '</span>' +
          A.miniatura(i.id) + '<span class="pl-nm">' + esc(i.nome) + '</span><span class="pl-pr pl-num">' + fmtNum(i.vb) + '</span>' +
          '<span class="pl-dm"><span class="pl-ic b">' + ico('fogo', 'ch') + '</span>demanda ' + demTxt + '</span>');
      }
      var largo = m % 2 === 1 && k === n - 1;
      return botaoItem(i, 'pl-fb sm' + (largo ? ' lg' : ''), A.miniatura(i.id) +
        '<span class="pl-fi"><span class="pl-nm">' + esc(i.nome) + '</span><span class="pl-pr pl-num">' + fmtNum(i.vb) + '</span>' +
        '<span class="pl-dm"><span class="' + (verdeI ? 'pl-g' : 'pl-c') + '">' + esc(tv.replace('/dia', '/d')) + '</span><span>' + demTxt + '</span></span></span>');
    }).join('') + '</div>';
  }
  function vazio(t) {
    if (t === '…') return '<div class="pl-esq an-esq" aria-hidden="true"><i></i><i></i><i></i></div><div class="pl-esq an-esq" aria-hidden="true"><i></i><i></i><i></i></div>';
    return '<p class="pl-vazio">' + esc(t) + '</p>';
  }
  function pctTxt(p) { return fmtPct(p).replace(',0%', '%'); }
  function dica(sec, d) {
    var R = PA.rec;
    if (sec === 'down') return 'Seu item por 2 ou 3 menores, ganhando ' + pctTxt(R.downMin) + ' a ' + pctTxt(R.downMax);
    if (sec === 'up' && AN.meus.length < 2 && !(d.saldo >= 10)) return 'Sem Robux, seu item por 1 parecido (até ' + pctTxt(A.P.faixa) + ' de diferença)';
    if (sec === 'up') return 'Vários itens por 1, ou 1 por 1 + Robux, pagando ' + pctTxt(R.upMin) + ' a ' + pctTxt(R.upMax);
    return 'Itens bons de ' + fmtNum(d.maior * FAIXA_MIN) + ' a ' + fmtNum(d.maior * FAIXA_MAX) + ', perto do seu maior item livre. Toque para ver o item.';
  }
  function pane(d, l) {
    var sec = est.sec;
    var pg = progresso(sec, d);
    var h = '<p class="pl-dica">' + esc(dica(sec, d)) + '</p>';
    if (sec === 'faixa') {
      est.trocas = [];
      return h + (l.length ? faixaHtml(l) + pg : pg + vazio(motivo('faixa', porque('faixa', d))));
    }
    est.trocas = l;
    h += l.length ? l.map(function (t, k) { return k ? linha(t, k) : bento(t, k); }).join('') + pg :
      pg + vazio(motivo(sec, porque(sec, d)));
    if (sec === 'up') {
      if (!(d.saldo >= 10)) h += '<p class="pl-hold">Salve seus Robux em Itens para ver trocas com Robux</p>';
      h += quaseHtml(d);
    }
    return h;
  }
  function cabeca(d) {
    var todos = AN.meus.length === AN.todosOrdenados.length && !Object.keys(AN.emHold).length;
    var t = fmtNum(d.total);
    var r = fmtNum(d.saldo);
    // Milhões: número um pouco menor para caber inteiro nos 390px.
    return '<div class="pl-blk"><small>' + (todos ? 'Seu inventário' : 'Itens livres') + '</small><span class="pl-num pl-big' + (t.length > 7 ? ' lg' : '') + '">' + t + '</span></div>' +
      '<div class="pl-blk pl-rb"><span class="pl-ic l">' + window.TH_RBX + '</span><div><b class="pl-num' + (r.length > 7 ? ' lg' : '') + '">' + r + '</b><small>Robux</small></div></div>';
  }
  // Número de cada aba = quantas trocas (ou itens) ela tem agora; "—" antes de buscar.
  function contar(listas) {
    var NOMES = { down: 'Downgrade', up: 'Upgrade', faixa: 'Na faixa' };
    Object.keys(listas).forEach(function (sec) {
      var el = document.querySelector('#aba-plano [data-n="' + sec + '"]');
      if (!el) return;
      var n = listas[sec] ? listas[sec].length : 0;
      var txt = n ? String(n) : sec === est.sec && motivo(sec, '') === '…' ? '…' : est.por[sec].length ? '0' : '—';
      el.textContent = txt;
      var b = el.closest('[data-pl]');
      if (b) b.setAttribute('aria-label', NOMES[sec] + ', ' + (n ? n + (sec === 'faixa' ? (n === 1 ? ' item' : ' itens') : n === 1 ? ' troca' : ' trocas') : 'nenhum por enquanto'));
    });
  }
  function marcarSec() {
    var bs = document.querySelectorAll('#aba-plano [data-pl]');
    for (var k = 0; k < bs.length; k++) {
      var on = bs[k].getAttribute('data-pl') === est.sec;
      bs[k].classList.toggle('on', on);
      bs[k].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }
  // Linha discreta: itens em hold não entram em nenhuma conta.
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
      contar({ down: null, up: null, faixa: null });
      $('pl-pane').innerHTML = linhaHold() + vazio(AN.todosOrdenados.length ? 'Todos os seus itens livres estão desmarcados em Anúncios › Filtrar › Itens para dar' : 'Sem itens livres para dar agora');
      return;
    }
    buscar(est.sec, d);
    $('pl-head').innerHTML = cabeca(d);
    var listas = { down: listaDown(d), up: listaUp(d), faixa: listaFaixa(d) };
    listas[est.sec] = naTela(est.sec, d);
    contar(listas);
    $('pl-pane').innerHTML = linhaHold() + pane(d, listas[est.sec]);
    var ids = [];
    var bs = $('pl-pane').querySelectorAll('[data-item]');
    for (var k = 0; k < bs.length; k++) ids.push(bs[k].getAttribute('data-item'));
    if (ids.length) A.pedirMiniaturas(ids);
  }
  // Primeira vez: mostra a aba com "…" e só depois faz as contas.
  function abrir() {
    est.fixos = {};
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
  // Avaliar: a troca vai para Dou/Recebo do Avaliar (avaliador.js) e a aba muda.
  function avaliar(t) {
    if (!t || !window.thAvaliarTrade) return;
    window.thAvaliarTrade({
      dou: t.dou.map(function (i) { return i.uaid ? { u: String(i.uaid) } : { id: String(i.id) }; }),
      recebo: t.rec.map(function (i) { return { id: String(i.id) }; }),
      robuxDou: t.robuxDou || 0,
      robuxRecebo: 0,
    });
    if (window.thAba) window.thAba('avaliar');
  }

  var ics = document.querySelectorAll('#aba-plano [data-ic]');
  for (var n = 0; n < ics.length; n++) ics[n].innerHTML = ico(ics[n].getAttribute('data-ic'));

  $('aba-plano').addEventListener('click', function (ev) {
    var s = ev.target.closest('[data-pl]');
    if (s) {
      est.sec = s.getAttribute('data-pl');
      est.fixos = {};
      marcarSec();
      desenhar();
      return;
    }
    var av = ev.target.closest('[data-av]');
    if (av) {
      avaliar(est.trocas[Number(av.getAttribute('data-av'))]);
      return;
    }
    var bi = ev.target.closest('[data-item]');
    if (bi) A.abrirItem(bi);
  });
  // Painel aberto direto nesta aba (aba pedida pelo ↻).
  if (!$('aba-plano').classList.contains('oculto')) abrir();
}

// <script> da aba. Vem depois do script dos Anúncios (window.thAN).
function script(saldoRobux) {
  return '<script>\n' +
    'if (window.thAN) (' + paginaPlano.toString() + ')(window.thAN, ' + (Math.floor(Number(saldoRobux)) || 0) + ');\n' +
    // Sem a aba Anúncios (falhou ao montar), o esqueleto não pode ficar para sempre.
    'else { var plSem = document.getElementById("pl-pane"); if (plSem) plSem.innerHTML = \'<p class="pl-vazio">O Plano não carregou. Feche e abra o app de novo.</p>\'; }\n' +
    '</script>';
}

module.exports = { secao, css, script };
