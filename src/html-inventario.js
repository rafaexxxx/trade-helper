// Aba Itens (v9, desenho guia-trade/prototipos/app-completo.html): Tenho, Metas e Mudou.
// Aqui saem o HTML fixo, o CSS e o código da página. Os itens vêm de TH_D (avaliador) e as
// peças (foto, ícones, animação, conselho) de window.thAN (anuncios-pagina.js).
const avaliador = require('avaliador');

// Abas de dentro, embaixo do título.
function abas() {
  return '<div class="linha oculto" data-sub="inv"><div class="seg">' + ['Tenho', 'Metas', 'Mudou'].map((n, k) =>
    '<button type="button" data-in="' + k + '" aria-pressed="' + (k === 0) + '">' + n + '</button>').join('') + '</div></div>';
}

function secao() {
  return '<div id="aba-inv" class="aba oculto"><div id="in-corpo"></div></div>';
}

// A janela do filtro e a de escolher metas (uma só, desenhada na página).
function folha() {
  return '<div id="in-fundo" class="fundo oculto"></div><div id="in-folha" class="folha oculto" role="dialog" aria-modal="true"></div>';
}

function css() {
  return `
/* ===== Aba Itens ===== */
#aba-inv button,#in-folha button,#ti-folha button{touch-action:manipulation;-webkit-tap-highlight-color:transparent}
/* Solto no canto da palavra: não muda a largura da aba nem o lugar do texto. */
.in-mu{position:relative}
.in-bn{position:absolute;top:-5px;left:100%;display:grid;place-items:center;min-width:15px;height:15px;margin-left:3px;padding:0 3px;border-radius:8px;background:#7c4dee;box-shadow:0 0 0 1px #1a1c20;color:#fff;font-size:10px;line-height:1;font-style:normal;font-weight:700}
/* Total: value grande, a variação no período, RAP e Robux. */
.in-total{padding:2px 0 4px}
.in-total>small{display:block;font-size:15px;line-height:20px;color:var(--sub)}
.in-total>strong{display:flex;align-items:center;gap:9px;font-size:42px;line-height:50px;font-weight:800;letter-spacing:-1px;color:var(--rap)}
.in-total>strong .an-i{width:34px;height:34px}
.in-total p{display:flex;flex-wrap:wrap;gap:0 18px;margin:0;font-weight:700}
.in-total p span{display:flex;align-items:center;gap:5px}
.in-total p i{font-style:normal;font-weight:400;color:var(--sub)}
.in-total p .an-i{width:16px;height:16px}
/* Gráfico em degraus: tocar ou arrastar mostra o valor do dia. */
.graf{position:relative;height:64px;margin:24px 56px 32px 0;border-bottom:1px solid #23262b;touch-action:pan-y;color:var(--roxo)}
.graf>svg{display:block;width:100%;height:100%;overflow:visible}
.graf path{fill:none;stroke:currentColor;stroke-width:3;stroke-linejoin:round;vector-effect:non-scaling-stroke}
.graf em,.graf small{position:absolute;font-size:13px;line-height:16px;font-style:normal;color:var(--sub)}
.graf em{left:calc(100% + 15px);margin-top:-8px;white-space:nowrap}
.graf small{top:calc(100% + 6px)}
.graf .p{position:absolute;width:12px;height:12px;margin:-6px;border-radius:50%;background:currentColor;box-shadow:0 0 0 6px #a685ff40}
.graf .r{position:absolute;top:-26px;right:-56px;font-size:13px;line-height:18px;color:var(--sub);white-space:nowrap}
.graf .r b{margin-right:6px;font-size:15px;color:var(--fg)}
.sobe .graf{color:var(--pos)}.desce .graf{color:var(--neg)}
.sobe .graf .p{box-shadow:0 0 0 6px #22e06b33}.desce .graf .p{box-shadow:0 0 0 6px #ff4d4d33}
/* Sem histórico não há gráfico: 12 + os 4 do total = os 16 entre blocos do desenho. */
#in-graf:empty{height:12px}
/* Busca com a lupa. */
.in-busca{flex:1;display:flex;align-items:center;gap:10px;min-width:0;height:46px;padding:0 15px;border:1.5px solid var(--fio);border-radius:23px;color:var(--sub)}
.in-busca:focus-within{border-color:var(--roxo)}
.in-busca .an-i{width:20px;height:20px}
.in-busca input{flex:1;width:100%;min-width:0;height:100%;padding:0;border:0;outline:0;background:none;color:var(--fg);font:inherit;font-weight:600;-webkit-appearance:none}
.in-busca input::placeholder{color:var(--sub);font-weight:400;opacity:1}
#in-folha .in-busca{margin-bottom:12px}
/* Grade de 3 colunas. */
.in-g{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.in-it{min-width:0;margin:0;padding:7px 7px 9px;border:1px solid var(--borda);border-radius:12px;background:var(--card);text-align:left}
.in-it .an-q{border-radius:9px}
.in-it.fora .an-q{opacity:.4}
.in-it b{display:block;margin:7px 2px 2px;overflow:hidden;font-size:14px;line-height:19px;font-weight:600;text-overflow:ellipsis;white-space:nowrap}
.in-it .n{display:flex;justify-content:space-between;margin:0 2px;font-size:14px;line-height:20px;font-weight:700}
.in-it .n i{font-style:normal;font-weight:400;font-size:13px;color:var(--sub)}
.in-it .n .v{color:var(--rap)}
@media(max-width:389px){.in-it .n,.in-it b{font-size:13px}}
.in-g>.meio{grid-column:1/-1;padding:24px 0}
/* Em cima da foto: hold (com o tempo, se o app souber) e quantos iguais. */
.in-re,.in-vz{position:absolute;display:flex;align-items:center;gap:4px;height:24px;border-radius:12px;background:#0b0c0ee6;color:#fff;font-size:13px;font-weight:700}
.in-re{top:6px;left:6px;padding:0 5px}
.in-re:not(.so){padding-right:8px}
.in-re.av{left:auto;right:6px;padding:0 5px}
.in-re .an-i{width:15px;height:15px}
.in-vz{right:6px;bottom:6px;padding:0 8px}
/* Metas e Mudou: linhas (.li). */
.in-l{display:flex;flex-direction:column;gap:8px}
.in-l .li strong{flex:none;display:flex;align-items:center;gap:4px;font-size:16px;font-weight:700}
.in-l .li strong .an-i{width:16px;height:16px}
.in-l .li strong.v{color:var(--rap)}
.in-l .foto .thumb,#in-folha .foto .thumb{width:38px;height:38px;border-radius:0;background:none;object-fit:contain}
.in-l .foto{position:relative}
.in-l .foto .an-cai{position:absolute;top:-5px;right:-5px}
.in-l small.pos{color:var(--pos)}
.in-ba{display:block;height:8px;margin-top:8px;border-radius:4px;background:#0008;overflow:hidden}
.in-ba i{display:block;height:100%;border-radius:4px;background:var(--botao);transform-origin:0 50%}
`;
}

// O que a página precisa além de TH_D: r = resumo.paraPagina (gráfico e "Mudou"), pegou =
// value do dia em que cada item chegou.
function dadosDaPagina(r) {
  return {
    r: r.resumo || {},
    pegou: (r.diario && r.diario.dados && r.diario.dados.pegou) || {},
    conta: !!(r.usuario && r.usuario.id),
    value: r.totais.value,
    rap: r.totais.rap,
  };
}

// Roda na página (injetada por toString: não usa nada deste módulo).
function paginaItens(D, P, I) {
  var A = window.thAN;
  if (!A) return;
  var R = I.r;
  var DIA = 86400000;
  var MOSTRAR = { todos: 'Todos', livres: 'Livres', hold: 'Em hold' };
  var ORDENS = { value: 'Value', rap: 'RAP', nome: 'Nome' };
  var MAX_METAS = 8;
  // jan = 'filtro' | 'metas'; sel = as metas escolhidas na janela (valem ao fechar).
  var S = { aba: 0, q: '', mostra: 'todos', ordem: 'value', novos: R.novos || 0, buscando: false, visto: false, jan: null, sel: [], jq: '' };
  var esc = A.esc;
  var ic = A.ic;
  function $(id) { return document.getElementById(id); }
  function escondida() { return $('aba-inv').classList.contains('oculto'); }
  // Troca o miolo só se mudou (a tela não pisca nem perde o toque).
  function por(id, html) {
    var el = $(id);
    if (!el || el.thH === html) return;
    el.thH = html;
    el.innerHTML = html;
  }
  function meio(icone, titulo, texto, acao, botao) {
    return '<div class="meio"><span class="ic">' + ic(icone) + '</span><b>' + titulo + '</b>' + (texto ? '<small>' + texto + '</small>' : '') +
      (acao ? '<button type="button" class="btn" data-faz="' + acao + '">' + botao + '</button>' : '') + '</div>';
  }
  function busca(id, valor) {
    return '<label class="in-busca">' + ic('lupa') + '<input id="' + id + '" placeholder="Buscar item" aria-label="Buscar item" value="' + esc(valor) + '" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></label>';
  }

  // ---------- Gráfico (Tenho e ficha do item) ----------
  // pts = [[ms, valor]] do mais antigo para o mais novo.
  var GR = {};
  function escala(g) {
    var vs = g.map(function (p) { return p[1]; });
    var a = Math.min.apply(null, vs);
    var z = Math.max.apply(null, vs);
    var f = (z - a || z * 0.1 || 1) * 0.12;
    var t0 = g[0][0];
    var tt = g[g.length - 1][0] - t0 || 1;
    return {
      a: a, z: z,
      x: function (t) { return Math.round((t - t0) / tt * 1e4) / 100; },
      y: function (v) { return Math.round((1 - (v - a + f) / (z - a + 2 * f)) * 1e4) / 100; },
    };
  }
  function diasDe(g) { return Math.max(1, Math.round((g[g.length - 1][0] - g[0][0]) / DIA)); }
  function haDias(n) { return n < 1 ? 'hoje' : 'há ' + n + (n === 1 ? ' dia' : ' dias'); }
  function graf(chave, pts) {
    GR[chave] = pts;
    var e = escala(pts);
    var u = pts[pts.length - 1];
    var n = diasDe(pts);
    return '<div class="graf" data-g="' + chave + '" role="img" aria-label="De ' + A.curto(pts[0][1]) + ' para ' + A.curto(u[1]) + ' em ' + n + (n === 1 ? ' dia' : ' dias') + '">' +
      '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 ' + e.y(pts[0][1]) + pts.slice(1).map(function (p) { return 'H' + e.x(p[0]) + 'V' + e.y(p[1]); }).join('') + '"/></svg>' +
      '<em style="top:' + e.y(e.z) + '%">' + A.curto(e.z) + '</em>' + (e.z > e.a ? '<em style="top:' + e.y(e.a) + '%">' + A.curto(e.a) + '</em>' : '') +
      '<small style="left:0">' + haDias(n) + '</small><small style="right:0">hoje</small>' +
      '<span class="p" style="left:100%;top:' + e.y(u[1]) + '%"></span><span class="r"></span></div>';
  }
  function tocarGraf(ev) {
    var b = ev.target.closest && ev.target.closest('.graf');
    if (!b || (ev.type === 'pointermove' && !ev.buttons)) return;
    var g = GR[b.getAttribute('data-g')];
    if (!g) return;
    var c = b.getBoundingClientRect();
    var e = escala(g);
    var x = (ev.clientX - c.left) / c.width * 100;
    var p = g[0];
    g.forEach(function (q) { if (Math.abs(e.x(q[0]) - x) < Math.abs(e.x(p[0]) - x)) p = q; });
    var ult = g[g.length - 1];
    b.querySelector('.p').style.left = e.x(p[0]) + '%';
    b.querySelector('.p').style.top = e.y(p[1]) + '%';
    b.querySelector('.r').innerHTML = p === ult ? '' : '<b>' + A.curto(p[1]) + '</b>' + haDias(Math.round((ult[0] - p[0]) / DIA));
  }
  document.addEventListener('pointerdown', tocarGraf);
  document.addEventListener('pointermove', tocarGraf, { passive: true });
  // O gráfico se desenha da esquerda para a direita.
  function riscar(el) {
    A.anima(el && el.querySelector('.graf>svg'), [{ clipPath: 'inset(-20px 100% -20px 0)' }, { clipPath: 'inset(-20px 0 -20px 0)' }], 0, 700);
  }

  // ---------- Tenho ----------
  // Quanto falta do hold: 2 dias depois de chegar por trade. Sem saber quando chegou (ou
  // comprado no catálogo, que são 7 dias), só o relógio: não inventa o tempo.
  function falta(i) {
    var t = window.thChegada && window.thChegada(i.uaid);
    var ms = t ? t + 2 * DIA - Date.now() : 0;
    if (ms <= 0) return null;
    var h = Math.ceil(ms / 3600000);
    var d = Math.round(h / 24);
    return { ms: ms, t: h < 24 ? h + 'h' : d + (d === 1 ? ' dia' : ' dias') };
  }
  // O mesmo item (livre ou em hold) junto num cartão só: { i, n, f: o hold que acaba antes }.
  function grupos() {
    var por = {};
    var l = [];
    A.carteira().forEach(function (i) {
      var k = i.id + (i.hold ? 'h' : '');
      var g = por[k];
      if (!g) {
        g = por[k] = { i: i, n: 0, f: null };
        l.push(g);
      }
      g.n++;
      var f = i.hold ? falta(i) : null;
      if (f && (!g.f || f.ms < g.f.ms)) { g.f = f; g.i = i; }
    });
    return l;
  }
  function aviso(i) {
    if (i.projected) return '<i class="an-cai" title="RAP inflado">' + ic('erro') + '</i>';
    return A.podeCair(i) ? '<i class="an-cai" title="Pode cair">' + ic('cai') + '</i>' : '';
  }
  function cartao(g) {
    var i = g.i;
    var usa = A.usa(i.id);
    return '<button type="button" class="in-it' + (usa ? '' : ' fora') + '" data-id="' + esc(i.id) + '" data-u="' + esc(i.uaid) + '" aria-label="' +
      esc(i.nome + (g.n > 1 ? ', ' + g.n + ' iguais' : '') + (i.hold ? ', em hold' : '') + (usa ? '' : ', fora das trades')) + '"><span class="an-q">' + A.miniatura(i.id) +
      (i.hold ? '<span class="in-re' + (g.f ? '' : ' so') + '">' + ic('relogio') + (g.f ? g.f.t : '') + '</span>' : '') + aviso(i) +
      (g.n > 1 ? '<span class="in-vz">×' + g.n + '</span>' : '') + '</span><b>' + esc(i.nome) + '</b>' +
      '<span class="n"><i>Value</i><span class="v">' + (i.value != null ? fmtNum(i.value) : '—') + '</span></span><span class="n"><i>RAP</i>' + fmtNum(i.rap) + '</span></button>';
  }
  function gradeHtml() {
    var q = S.q.trim().toLowerCase();
    var l = grupos().filter(function (g) {
      return String(g.i.nome).toLowerCase().indexOf(q) >= 0 && (S.mostra === 'todos' || (S.mostra === 'hold') === g.i.hold);
    });
    l.sort(function (a, b) {
      if (S.ordem === 'nome') return String(a.i.nome).localeCompare(String(b.i.nome), 'pt-BR', { numeric: true });
      return S.ordem === 'rap' ? b.i.rap - a.i.rap : b.i.vb - a.i.vb;
    });
    return l.map(cartao).join('') || meio('lupa', 'Nenhum item aqui', q ? 'Não achei “' + esc(S.q.trim()) + '”.' : 'Nenhum item com esse filtro.', 'limpar', 'Limpar');
  }
  function totalHtml() {
    var h = '<small>Value</small><strong>' + ic('x') + '<span id="in-value">' + fmtNum(I.value) + '</span></strong>';
    var s = R.serie || [];
    if (s.length > 1) {
      var g = I.value - s[0][1];
      var n = diasDe(s);
      var em = ' <i>em ' + n + (n === 1 ? ' dia' : ' dias') + '</i>';
      h += '<p><span class="' + (g < 0 ? 'neg' : 'pos') + '">' + A.sinal(g) + A.curto(g) + ' (' + Math.round(Math.abs(g) / s[0][1] * 100) + '%)' + em + '</span></p>';
    }
    return h + '<p><span><i>RAP</i>' + ic('x') + fmtNum(I.rap) + '</span><span><i>Robux</i>' + ic('x') + fmtNum(A.saldo()) + '</span></p>';
  }
  function tenho() {
    if (!$('in-g')) {
      por('in-corpo', '<div class="in-total" id="in-total"></div><div id="in-graf"></div><div class="linha">' + busca('in-q', S.q) +
        '<button type="button" class="mais" id="in-filtrar" data-faz="filtro" aria-label="Filtro">' + ic('filtro') + '</button></div><div class="in-g" id="in-g"></div>');
    }
    por('in-total', totalHtml());
    por('in-graf', (R.serie || []).length > 1 ? graf('total', R.serie) : '');
    if (S.mostra === 'todos') $('in-filtrar').removeAttribute('data-n');
    else $('in-filtrar').setAttribute('data-n', 1);
    por('in-g', gradeHtml());
  }

  // ---------- Metas (os alvos de sempre, window.thAlvos) ----------
  // tem = os itens mais caros que ele usa nas trades (até 4) + os Robux.
  function metasHtml() {
    var l = window.thAlvos.lista();
    if (!l.length) return meio('alvo', 'Nenhuma meta ainda', 'Escolha um item que você quer ter.', 'metas', 'Escolher item');
    var tem = A.AN.meusOrdenados.slice(0, P.maxItens || 4).reduce(function (s, i) { return s + i.vb; }, 0) + A.saldo();
    return '<div class="in-l">' + l.map(function (id) {
      var i = itemDoCatalogo(D.catalogo, id);
      var v = i ? valorEfetivo(i) : 0;
      return '<button type="button" class="li" data-id="' + esc(id) + '"><span class="foto">' + A.miniatura(id) + (i ? aviso(i) : '') + '</span><span class="q"><b>' + esc(i ? i.nome : 'Item ' + id) + '</b>' +
        (v ? (v > tem ? '<small>Faltam ' + fmtNum(v - tem) + '</small>' : '<small class="pos">Já dá para trocar</small>') +
          '<span class="in-ba"><i style="width:' + Math.min(100, Math.round(tem / v * 100)) + '%"></i></span></span><strong class="v">' + ic('x') + A.curto(v) + '</strong>'
          : '<small>Sem dados no Rolimon\'s</small></span>') + '</button>';
    }).join('') + '<button type="button" class="btn sec" data-faz="metas">' + ic('mais') + 'Escolher metas</button></div>';
  }

  // ---------- Mudou ----------
  function mudouHtml() {
    return dia('Hoje', R.hoje || []) + dia('Ontem', R.ontem || []) || meio('caixas', 'Nada mudou', 'O que mudar nos seus itens aparece aqui.');
  }
  function dia(nome, l) {
    return l.length ? '<h2 class="sec-t">' + nome + '</h2><div class="in-l">' + l.map(function (m) {
      var num = m.c !== 'dem';
      function v(x) { return num ? fmtNum(x) : esc(x); }
      var g = num ? m.para - m.de : 0;
      var i = itemDoCatalogo(D.catalogo, m.id);
      return '<button type="button" class="li" data-id="' + esc(m.id) + '"><span class="foto">' + A.miniatura(m.id) + (i ? aviso(i) : '') + '</span><span class="q"><b>' + esc(m.nome) + '</b><small>' +
        (m.c === 'value' ? 'Value: ' : m.c === 'rap' ? 'RAP: ' : 'Demanda: ') + v(m.de) + ' → ' + v(m.para) + '</small></span>' +
        (g ? '<strong class="' + (g > 0 ? 'pos' : 'neg') + '">' + ic('x') + A.sinal(g) + fmtNum(Math.abs(g)) + '</strong>' : '') + '</button>';
    }).join('') + '</div>' : '';
  }
  // Conta ao Scriptable que ele viu: a bolinha só volta com mudança nova.
  function marcarVisto() {
    if (S.visto || !D.inventario.length) return;
    S.visto = true;
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = P.ponte + 'resumovisto?t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
  }

  // ---------- Desenho ----------
  function desenhar() {
    if (escondida()) return;
    var bs = document.querySelectorAll('[data-in]');
    for (var n = 0; n < bs.length; n++) bs[n].setAttribute('aria-pressed', n === S.aba);
    bs[2].innerHTML = '<span class="in-mu">Mudou' + (S.novos ? '<i class="in-bn">' + S.novos + '</i>' : '') + '</span>';
    if (!I.conta) por('in-corpo', meio('caixas', 'Nenhuma conta ainda', 'Só o nome no Roblox, sem senha.', 'conta', 'Escolher conta'));
    else if (S.aba === 1) por('in-corpo', metasHtml());
    else if (S.aba === 2) por('in-corpo', mudouHtml());
    else if (D.inventario.length) tenho();
    else if (S.buscando) {
      por('in-corpo', '<div class="an-busca" role="status"><span>Buscando seus itens…</span></div><div class="in-l">' + [58, 42, 52, 36].map(function (w) {
        return '<div class="li" aria-hidden="true"><i class="an-osso"></i><i class="an-osso" style="width:' + w + '%"></i></div>';
      }).join('') + '</div>');
    } else por('in-corpo', meio('caixas', 'Nenhum item ainda', 'Os Limiteds da sua conta aparecem aqui.'));
  }
  // Ao abrir a aba ou trocar de parte: o número rola, o gráfico se desenha e as linhas entram.
  function entrar() {
    desenhar();
    if (S.aba === 0 && $('in-g')) {
      A.rola($('in-value'));
      riscar($('in-graf'));
      var its = $('in-g').children;
      for (var n = 0; n < its.length && n < 9; n++) A.anima(its[n], [{ opacity: 0, transform: 'scale(.95)' }, { opacity: 1, transform: 'none' }], n * 35);
      return;
    }
    var ls = $('in-corpo').querySelectorAll('.li,.meio');
    for (var j = 0; j < ls.length; j++) A.anima(ls[j], [{ opacity: 0, transform: 'scale(.95)' }, { opacity: 1, transform: 'none' }], Math.min(j, 8) * 35);
    var ba = $('in-corpo').querySelectorAll('.in-ba i');
    for (var k = 0; k < ba.length; k++) A.anima(ba[k], [{ transform: 'scaleX(0)' }, { transform: 'none' }], k * 60, 700);
  }
  function abrirParte(n) {
    S.aba = n;
    if (n === 1) A.pedirMiniaturas(window.thAlvos.lista());
    if (n === 2) {
      S.novos = 0;
      marcarVisto();
    }
    entrar();
  }

  // ---------- Janela: filtro e escolher metas ----------
  function opcoes(mapa, campo) {
    var h = '<div class="an-sol">';
    for (var k in mapa) h += '<button type="button" data-' + campo + '="' + k + '" aria-pressed="' + (S[campo] === k) + '">' + mapa[k] + '</button>';
    return h + '</div>';
  }
  function gradeMetas() {
    var q = S.jq.trim().toLowerCase();
    var ids = A.buscar(q);
    // Sem busca, as escolhidas primeiro.
    if (!q) ids = S.sel.concat(ids.filter(function (id) { return S.sel.indexOf(id) < 0; }));
    A.pedirMiniaturas(ids);
    var cheio = S.sel.length >= MAX_METAS;
    return ids.map(function (id) {
      var i = itemDoCatalogo(D.catalogo, id) || { id: id, nome: 'Item ' + id, rap: 0 };
      var on = S.sel.indexOf(id) >= 0;
      i.vb = valorEfetivo(i);
      return A.celula(i, 'data-meta="' + esc(id) + '"' + (cheio && !on ? ' disabled' : ''), on);
    }).join('') || '<p>' + (q ? 'Nenhum item com esse nome' : 'Nenhum item ainda') + '</p>';
  }
  function contaMetas() { return S.sel.length + ' de ' + MAX_METAS; }
  function desenharJan() {
    $('in-folha').innerHTML = S.jan === 'filtro' ? '<div class="fo-topo"><b>Filtro</b></div><h3>Mostrar</h3>' + opcoes(MOSTRAR, 'mostra') + '<h3>Ordenar</h3>' + opcoes(ORDENS, 'ordem') +
      '<div class="an-fim"><button type="button" class="btn sec" data-faz="limpar">Limpar</button><button type="button" class="btn" data-faz="sai">Pronto</button></div>'
      : '<div class="fo-topo"><b>Minhas metas</b><b id="in-n">' + contaMetas() + '</b></div>' + busca('in-jq', '') + '<div class="an-grade" id="in-jg">' + gradeMetas() + '</div>' +
      '<div class="an-fim"><button type="button" class="btn sec" data-faz="zera">Limpar</button><button type="button" class="btn" data-faz="sai">Pronto</button></div>';
  }
  function abrirJan(v) {
    S.jan = v;
    window.thMsg.some();
    S.sel = window.thAlvos.lista();
    S.jq = '';
    desenharJan();
    $('in-fundo').classList.remove('oculto');
    $('in-folha').classList.remove('oculto');
    $('in-folha').scrollTop = 0;
    if (v === 'filtro' && window.thCasca($('in-folha'), $('in-fundo'), $('in-filtrar'), true)) return;
    A.anima($('in-folha'), [{ opacity: 0, transform: 'translateY(-50%) scale(.9)' }, { opacity: 1, transform: 'translateY(-50%)' }]);
  }
  function fecharJan() {
    if (!S.jan) return;
    var era = S.jan;
    S.jan = null;
    if (era === 'filtro') window.thCasca($('in-folha'), $('in-fundo'), $('in-filtrar'), false);
    $('in-fundo').classList.add('oculto');
    $('in-folha').classList.add('oculto');
    // As metas gravam uma vez só, com tudo o que foi escolhido.
    if (era === 'metas') window.thAlvos.definir(S.sel);
    desenhar();
  }

  // ---------- Toques ----------
  function fazer(a) {
    if (a === 'conta') window.thConta();
    else if (a === 'filtro' || a === 'metas') abrirJan(a);
    else if (a === 'sai') fecharJan();
    else if (a === 'zera') {
      S.sel = [];
      $('in-n').textContent = contaMetas();
      $('in-jg').innerHTML = gradeMetas();
    } else if (a === 'limpar') {
      S.q = '';
      S.mostra = 'todos';
      S.ordem = 'value';
      if ($('in-q')) $('in-q').value = '';
      if (S.jan) desenharJan();
      desenhar();
    }
  }
  function tocar(ev) {
    var b = ev.target.closest('button');
    if (!b) return;
    var x;
    if (b.hasAttribute('data-faz')) fazer(b.getAttribute('data-faz'));
    else if ((x = b.getAttribute('data-mostra')) || b.getAttribute('data-ordem')) {
      if (x) S.mostra = x;
      else S.ordem = b.getAttribute('data-ordem');
      desenharJan();
      desenhar();
    } else if ((x = b.getAttribute('data-meta'))) {
      var n = S.sel.indexOf(x);
      if (n < 0) S.sel.push(x);
      else S.sel.splice(n, 1);
      // Só os quadros mudam: a grade não volta para o começo.
      var cs = $('in-jg').querySelectorAll('[data-meta]');
      for (var k = 0; k < cs.length; k++) {
        var on = S.sel.indexOf(cs[k].getAttribute('data-meta')) >= 0;
        cs[k].setAttribute('aria-pressed', on);
        cs[k].disabled = !on && S.sel.length >= MAX_METAS;
      }
      $('in-n').textContent = contaMetas();
    } else if ((x = b.getAttribute('data-id'))) {
      window.thItem.abrir({ id: x, uaid: b.getAttribute('data-u'), nome: (b.querySelector('b') || b).textContent, de: b.querySelector('.thumb') });
    }
  }
  $('aba-inv').addEventListener('click', tocar);
  $('in-folha').addEventListener('click', tocar);
  $('in-fundo').addEventListener('click', fecharJan);
  document.querySelector('[data-sub="inv"]').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-in]');
    if (!b) return;
    window.thPil(b.parentNode, function () { abrirParte(Number(b.getAttribute('data-in'))); });
    window.scrollTo(0, 0);
  });
  document.addEventListener('input', function (ev) {
    if (ev.target.id === 'in-q') {
      S.q = ev.target.value;
      desenhar();
    } else if (ev.target.id === 'in-jq') {
      S.jq = ev.target.value;
      $('in-jg').innerHTML = gradeMetas();
    }
  });
  // Com o teclado aberto, o menu sai da frente.
  ['focusin', 'focusout'].forEach(function (n) {
    document.addEventListener(n, function (ev) {
      if (ev.target.id === 'in-q') document.body.classList.toggle('digitando', n === 'focusin');
    });
  });

  // ---------- Para as outras telas ----------
  window.thItens = {
    graf: graf, riscar: riscar, dias: diasDe, falta: falta, aviso: aviso, info: I,
    fechar: function () {
      fecharJan();
      if (window.thItem) window.thItem.fechar();
    },
    // Nada escolhido nem digitado: a tela pode ser trocada pelos dados novos (html-script.js).
    parada: function () { return !S.aba && !S.q && S.mostra === 'todos' && S.ordem === 'value'; },
    // Os dados estão sendo buscados (painel.js).
    buscando: function (on) {
      S.buscando = on;
      desenhar();
    },
  };
  // Vendas, Best, metas, Robux, uso nas trades ou chegada mudaram: refaz com o dedo parado.
  window.thItensMudou = function () {
    A.noFundo('itens', function () {
      desenhar();
      if (window.thItem) window.thItem.mudou();
    });
  };
  window.thAbrirItens = function () { abrirParte(S.aba); };
  // A bolinha do "Mudou" já aparece antes de a aba abrir; se ela abriu primeiro, desenha.
  if (!escondida()) window.thAbrirItens();
}

function script(r) {
  return '<script>\nif (typeof TH_D !== "undefined") (' + paginaItens.toString() + ')(TH_D, TH_P, ' + avaliador.serializar(dadosDaPagina(r)) + ');\n</script>';
}

module.exports = { abas, secao, folha, css, script };
