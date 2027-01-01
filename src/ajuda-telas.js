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
.mu-t{display:block;width:100%;padding:0;border:0;background:none;color:inherit;font:inherit;text-align:left}
.mu-sug{border-style:dashed;border-color:var(--fio);background:none}
.mu-tags{margin-top:12px}
.mu-tags button{flex:0 1 auto;padding:0 13px;font-size:15px}
.mu-tags button:disabled{opacity:.4}
.mu-ped{margin:10px 0 0;font-size:15px;color:#b9bec6}
.mu-ped b{color:#fff}
.mu-av{margin-top:10px}
.mu-txt{margin:0 0 12px;color:#b9bec6}
.mu-frase{min-height:72px;padding:12px 14px;border:1.5px solid var(--fio);border-radius:16px;font-weight:600;overflow-wrap:anywhere}
.mu-vt{align-content:center;gap:4px;color:var(--claro)}
.mu-vt>.an-i{width:30px;height:30px}
.mu-vt small{font-size:12px;line-height:14px;font-weight:700;letter-spacing:-.2px;color:#fff;white-space:nowrap}
@media(max-width:389px){.mu-lg strong{font-size:36px}.mu-vt small{font-size:11px}}
@media(max-width:339px){.mu-vt small{font-size:10px}}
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

  // ---------- Anúncios e sugestões ----------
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
  function achar(k) { return S.itens.filter(function (x) { return x.k === k; })[0]; }
  // Sugestões: só aparecem, nunca entram sozinhas. No máximo 1 de upgrade (ele dá tantos itens
  // quantos pede, ou mais) e 1 de downgrade: as trocas das Ideias ou, sem elas, com a tag.
  var ideias = []; // [[upgrade], [downgrade]]
  var montado = null; // os itens livres da última vez
  function pensar() {
    montado = AN.meusOrdenados;
    var ids = function (l) { return l.map(function (i) { return String(i.id); }); };
    var l = ids(AN.meusOrdenados).filter(function (id, k, t) { return t.indexOf(id) === k; });
    ideias = [[], []];
    (window.thPlanoTrocas ? window.thPlanoTrocas() : []).forEach(function (x) {
      ideias[x.dou.length >= x.rec.length ? 0 : 1].push(ad(ids(x.dou), ids(x.rec), []));
    });
    if (l.length > 2) ideias[0].push(ad(l.slice(1, 3), [], ['upgrade']));
    if (l.length) ideias[1].push(ad([l[0]], [], ['downgrade']));
    desenhar();
  }
  function sugestoes() {
    return ideias.map(function (l) { return l.filter(function (x) { return !achar(x.k); })[0]; }).filter(Boolean);
  }

  // ---------- Criar e editar ----------
  // X = { era (chave do que está sendo editado ou ''), on, d: [{ u, id }], q: [{ id }], tags }.
  var TAGS = ['upgrade', 'downgrade', 'adds', 'robux', 'any'];
  var T = window.thTrade;
  var X = null;
  var antes = '';
  function foto() { return JSON.stringify([X.d, X.q, X.tags]); }
  function maiuscula(g) { return g.charAt(0).toUpperCase() + g.slice(1); }
  function idsDe(l) { return l.map(function (e) { return String(e.id); }); }
  function feito() { return ad(idsDe(X.d), idsDe(X.q), X.tags); }
  function abrirEditor(a, era) {
    var usados = {};
    X = {
      era: era || '', on: !era || a.on, tags: a ? a.tags.slice() : [], q: a ? a.quer.map(function (id) { return { id: id }; }) : [],
      d: a ? a.dou.map(function (id) {
        // A cópia dele, as livres primeiro.
        var c = A.carteira().filter(function (i) { return String(i.id) === id && !usados[i.uaid]; }).sort(function (x, y) { return x.hold - y.hold; })[0];
        if (c) usados[c.uaid] = 1;
        return c ? { u: c.uaid, id: id } : { id: id };
      }) : [],
    };
    antes = foto();
    editor();
  }
  function soma(l, conta) { return T.itens(l).reduce(function (s, i) { return s + conta(i); }, 0); }
  function vb(i) { return i.vb; }
  function total(l) {
    var v = soma(l, vb);
    return v ? ic('x') + A.curto(v) : '';
  }
  // O que dizer antes de guardar: { nao: o motor ou os sites não deixam sair, t: texto } ou null.
  function aviso() {
    var a = feito();
    if (a.k !== X.era && achar(a.k)) return { nao: 1, t: 'Você já tem um anúncio igual.' };
    var q = T.itens(X.q);
    var d = T.itens(X.d);
    for (var n = 0; n < q.length; n++) {
      if (q[n].projected) return { nao: 1, t: q[n].nome + ' está projected.' };
      if (AN.donos[q[n].id]) return { nao: 1, t: 'Você já tem ' + q[n].nome + '.' };
    }
    // A mesma conta do motor: o Rolimon's recusa pedido acima de 5 vezes a oferta.
    var v = function (i) { return i.fora ? 0 : i.value > 0 ? i.value : i.rap; };
    if (q.length && d.length && soma(X.q, v) > soma(X.d, v) * 5) return { nao: 1, t: 'Você pede mais de 5 vezes o que dá.' };
    for (n = 0; n < d.length; n++) {
      if (!AN.donos[d[n].id]) return { t: 'Você não tem mais ' + d[n].nome + '.' };
      if (AN.ocultos[d[n].id]) return { t: d[n].nome + ' está fora das suas trades. Ligue "Usar nas trades" na ficha dele.' };
      if (d[n].hold && situacao(a.dou) === 'hold') return { t: d[n].nome + ' está em hold. O anúncio sai quando ele voltar.' };
    }
    if (q.length && S.sites.rout.on && S.sites.rout.soTags) return { t: 'O RoUtility só aceita tags. Este sai só no Rolimon’s.' };
    return null;
  }
  // A tag escolhida ocupa uma vaga, como um item; tocar tira (o mesmo data-tag do botão).
  var DESENHO = { upgrade: 'sobe', downgrade: 'desce', adds: 'mais', robux: 'x', any: 'caixas' };
  function vagaTag(g) {
    return '<button type="button" class="an-q mu-vt" data-tag="' + g + '" aria-label="Tirar ' + maiuscula(g) + '">' + ic(DESENHO[g] || 'anuncio') + '<small>' + maiuscula(g) + '</small><i class="an-ok">' + ic('xis') + '</i></button>';
  }
  function editor() {
    J.abrir({
      html: function () {
        var h = J.topo(X.era ? 'Editar anúncio' : 'Novo anúncio') + '<h3>Você quer<span>' + total(X.q) + '</span></h3><div class="an-q4">' + T.vagas(T.itens(X.q), 'q', X.tags.map(vagaTag)) + '</div><div class="an-sol mu-tags">' +
          TAGS.map(function (g) {
            var on = X.tags.indexOf(g) >= 0;
            return '<button type="button" data-tag="' + g + '" aria-pressed="' + on + '"' + (!on && X.tags.length + X.q.length > 3 ? ' disabled' : '') + '>' + maiuscula(g) + '</button>';
          }).join('') + '</div><h3>Você dá<span>' + total(X.d) + '</span></h3><div class="an-q4">' + T.vagas(T.itens(X.d), 'd') + '</div>';
        var a = soma(X.q, vb);
        var b = soma(X.d, vb);
        var p = a && b ? Math.round((a - b) / b * 100) : 0;
        if (a && b) h += '<p class="mu-ped">Você pede <b>' + (p ? Math.abs(p) + '% a ' + (p > 0 ? 'mais' : 'menos') : 'o mesmo value') + '</b></p>';
        var v = aviso();
        if (v) h += '<div class="pr mu-av">' + ic('aviso') + '<span><b>' + (v.nao ? 'Assim não sai' : 'Atenção') + '</b><small>' + A.esc(v.t) + '</small></span></div>';
        return h + '<div class="an-fim' + (X.era ? '' : ' um') + '">' + (X.era ? '<button type="button" class="btn apaga" data-apaga="1">' + ic('lixo') + 'Apagar</button>' : '') +
          '<button type="button" class="btn" data-guarda="1"' + (X.d.length && X.q.length + X.tags.length && !(v && v.nao) ? '' : ' disabled') + '>Guardar</button></div>';
      },
      tocar: function (b) {
        var x = b.getAttribute('data-tira');
        var k = b.getAttribute('data-pega');
        var g = b.getAttribute('data-tag');
        if (x) X[x.split(',')[0]].splice(Number(x.split(',')[1]), 1);
        else if (g) X.tags = X.tags.indexOf(g) >= 0 ? X.tags.filter(function (y) { return y !== g; }) : X.tags.concat(g);
        else if (k) {
          if (k === 'q' && X.tags.length > 3) return window.thMsg('São até 4. Tire uma tag');
          return T.escolher({
            titulo: k === 'q' ? 'Quero estes itens' : 'Dou estes itens', meu: k === 'd', hold: k === 'd', max: k === 'q' ? 4 - X.tags.length : 4,
            sel: k === 'd' ? X.d.filter(function (e) { return e.u; }) : X.q,
            mudou: function (l) { X[k] = l; }, pronto: editor, sair: largar,
          });
        } else if (b.hasAttribute('data-apaga')) return apagar(X.era);
        else if (b.hasAttribute('data-guarda')) return guardar();
        else return;
        J.redesenhar();
      },
      sair: largar,
    });
  }
  function largar() {
    var era = X;
    var a = antes;
    if (foto() !== a) window.thMsg('Saiu sem guardar', function () { X = era; antes = a; editor(); });
  }
  function salvar(a, era) {
    var velho = era ? achar(era) : null;
    if (velho) {
      a.t = velho.t;
      S.itens[S.itens.indexOf(velho)] = a;
    } else S.itens.push(a);
    pedir('salva', '&k=' + encodeURIComponent(a.k) + '&era=' + encodeURIComponent(era || '') + '&v=' + (a.on ? 1 : 0));
    desenhar();
  }
  function guardar() {
    var a = feito();
    a.on = X.on;
    J.fechar();
    salvar(a, X.era);
    window.thFesta();
    window.thMsg(S.ligada ? 'Anúncio guardado' : 'Guardado. Ligue lá em cima para sair');
  }
  function apagar(k) {
    var a = achar(k);
    J.fechar();
    if (!a) return;
    S.itens = S.itens.filter(function (x) { return x !== a; });
    pedir('apaga', '&k=' + encodeURIComponent(k));
    desenhar();
    window.thMsg('Anúncio apagado', function () { salvar(a, ''); });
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
    } else if (par) sub = 'Item fora das suas trades';
    return '<article class="an-c"><div class="mu-topo"><div><b' + (par ? ' class="neg"' : '') + '>' + t + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>' +
      chave(x.on, 'data-um="' + x.k + '"', 'Este anúncio') + '</div>' + miolo(x, 'data-edita="' + x.k + '" aria-label="Editar anúncio"') + '</article>';
  }
  function miolo(x, dados) {
    return '<button type="button" class="mu-t" ' + dados + '><span class="mu-dq"><small>Dá</small><span>' +
      x.dou.map(function (id) { return mini(id, situacao([id]) !== 'livre'); }).join('') + '</span></span><span class="mu-dq"><small>Quer</small><span>' +
      x.quer.map(function (id) { return mini(id); }).join('') + x.tags.map(function (g) { return '<u>' + maiuscula(g) + '</u>'; }).join('') + '</span></span></button>';
  }
  function sugestao(x) {
    return '<article class="an-c mu-sug"><div class="mu-topo"><div><b>Sugestão</b><small>Só entra se você guardar</small></div>' +
      '<button type="button" class="btn sec" data-sug="' + x.k + '">Usar</button></div>' + miolo(x, 'data-sug="' + x.k + '" aria-label="Usar a sugestão"') + '</article>';
  }
  function desenhar() {
    if (ver) {
      var p = S.ligada ? proximo() : null;
      var g = sugestoes();
      // O botão vem antes da lista: fica à vista com qualquer número de anúncios.
      var h = (S.itens.length ? cima() + '<button type="button" class="btn" data-novo="1">' + ic('mais') + 'Novo anúncio</button>' + S.itens.map(function (x) { return cartao(x, p); }).join('')
        : '<div class="meio"><span class="ic">' + ic('mega') + '</span><b>Nenhum anúncio seu</b><small>Monte um e ele sai sozinho.</small><button type="button" class="btn" data-novo="1">Novo anúncio</button></div>') +
        g.map(sugestao).join('');
      if (raiz.thH !== h) {
        raiz.thH = h;
        raiz.innerHTML = h;
        var ids = [];
        S.itens.concat(g).forEach(function (x) { ids = ids.concat(x.dou, x.quer); });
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
    } else if (d.novo) return abrirEditor(null);
    else if (d.edita) return achar(d.edita) && abrirEditor(achar(d.edita), d.edita);
    else if (d.sug) {
      var g = sugestoes().filter(function (i) { return i.k === d.sug; })[0];
      if (g) abrirEditor(g);
      return;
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
    setTimeout(pensar, 60);
  };
  $('an-sub').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-an]');
    if (b) window.thAnSub(b.getAttribute('data-an') === 'meus');
  });
  // Com a tela aberta, o relógio anda e as sugestões mudam se os itens mudaram.
  setInterval(function () {
    if (!ver) return;
    if (montado !== AN.meusOrdenados) pensar();
    else desenhar();
  }, 20000);
  desenhar();
}

// Vem depois dos Ajustes e das Ideias (window.thJan e window.thPlanoTrocas).
function script(fila) {
  return '<script>\nif (window.thAN && window.thTrade) (' + paginaFila.toString() + ')(window.thAN, ' + avaliador.serializar(avaliador.PONTE) + ', ' + avaliador.serializar(fila) + ');\n</script>';
}

module.exports = { css, script };
