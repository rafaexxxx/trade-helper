// Aba Anuncios: codigo que roda DENTRO da pagina (injetado por toString; nao use nada deste modulo la dentro). Parte de anuncios.js (v8.3.4).

// ---------- Código que roda DENTRO da página ----------
// D = dados do avaliador (TH_D), P = parâmetros do avaliador (TH_P),
// PA = parâmetros desta aba. Usa as funções injetadas pelo avaliador
// e criarAnalisador (injetado antes, no mesmo <script>).
function paginaAnuncios(D, P, PA) {
  var THUMBS = D.miniaturas || {};
  var ORDENS = { ganho: 1, recentes: 1, value: 1 };
  var NOMES_ORDEM = { ganho: 'Maior ganho', recentes: 'Recentes', value: 'Maior value' };
  // v6.8: filtro de forma, do SEU ponto de vista (mesmo texto da etiqueta da linha).
  // v8.0.3: no topo, só "Upgrade" / "Downgrade" (a etiqueta da linha continua "seu ...").
  var FORMAS = { todos: 'Todos', upgrade: 'Upgrade', downgrade: 'Downgrade' };

  var estado = {
    carregando: false, carregou: false, manual: false, res: null, timer: null,
    lista: [], mostrados: [], diag: null, pedidos: {},
    // formas = as três listas (todos, upgrade, downgrade); lista = a do filtro.
    formas: { todos: [], upgrade: [], downgrade: [] },
    // v7.4: o filtro "Um item" voltou. degrau = o degrau mostrado no anúncio
    // aberto dentro do Plano ("Serve agora", desenho da v7).
    // v7.7 (decisão do Rafael): os filtros SEMPRE começam no padrão (Todos,
    // Maior ganho, sem item); nada disso fica mais guardado no iPhone.
    // outros = a parte "Outros" da lista aberta (começa fechada).
    item: '', ordem: 'ganho', aberto: null, degrau: 0, forma: 'todos', outros: false,
    // v7.9 (AN-8): linhas a mais que o "Ver mais" mostrou (volta a 0 ao trocar filtro).
    extra: 0,
    // v7.8: sem repetidos (chaves = { adId: chave }, vezes = { adId: N }, unicos =
    // quantos sobram) e trades iguais agrupadas (grupos = as linhas de cada forma).
    chaves: {}, vezes: {}, unicos: 0, grupos: { todos: [], upgrade: [], downgrade: [] }, linhas: [],
  };

  function $(id) {
    return document.getElementById(id);
  }
  function esc(s) {
    var mapa = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return mapa[c];
    });
  }
  function dois(n) {
    return (n < 10 ? '0' : '') + n;
  }
  function hora(ms) {
    var d = new Date(ms);
    return dois(d.getHours()) + ':' + dois(d.getMinutes());
  }
  function haQuanto(ms) {
    var m = Math.max(0, Math.round((Date.now() - ms) / 60000));
    if (m < 1) return 'agora';
    if (m < 60) return 'há ' + m + ' min';
    return 'há ' + Math.floor(m / 60) + 'h' + (m % 60 ? dois(m % 60) : '');
  }
  // v8.8.0: a % do ponto de vista dele. Negativa num upgrade = "pago 2,1%";
  // positiva = "ganho 9%"; perda fora de upgrade = "perco 3%". (A cor é a do veredito.)
  function pctTxt(p, tipo) {
    if (p == null) return '—';
    if (p > 0.049) return 'ganho ' + fmtPct(p);
    if (p < -0.049) return (tipo === 'upgrade' ? 'pago ' : 'perco ') + fmtPct(-p);
    return fmtPct(0);
  }

  // ---------- Seus itens disponíveis (sem hold e com dados no Rolimon's) ----------
  // v6.2: as regras (itens, combinações e análise) ficam em criarAnalisador (AN).
  // AN.meuId = dono do inventário (os anúncios dele ficam de fora).
  var AN = criarAnalisador(D, P, PA);
  // v6.20: itens desmarcados em "Meus itens" ({ assetId: 1 }), por conta (id do
  // dono do inventário). Item novo no inventário entra marcado.
  // v6.21: ficam num arquivo do iPhone (ponte 'meusitens'), porque o localStorage do
  // WebView não guarda depois de fechar o app; o widget lê o mesmo arquivo.
  var meusItens = PA.meusItens || {};
  function lerOcultos() {
    var r = {};
    var l = meusItens[String(AN.meuId)];
    if (Array.isArray(l)) l.forEach(function (id) { r[String(id)] = 1; });
    return r;
  }
  function gravarOcultos() {
    if (!AN.meuId) return;
    var ids = Object.keys(estado.ocultos);
    meusItens[String(AN.meuId)] = ids;
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = P.ponte + 'meusitens?u=' + AN.meuId + '&ids=' + ids.join(',') + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
  }
  estado.ocultos = lerOcultos();

  // ---------- v7.8: alvos, "já abri" e anúncios repetidos ----------
  // ALVOS = assetIds que o Rafael quer (dados/alvos.json). Trade com alvo no
  // RECEBO vai para a parte "Alvos", no topo, e ganha da régua de giro.
  // ABERTOS = { chaveDoAnuncio: ms } dos toques em "Abrir trade" (dados/abertos.json).
  var MIRA = PA.mira || '';
  var ALVOS = (PA.alvos || []).map(String);

  // ---------- v8.2: anúncio velho ----------
  // Para os anúncios do topo da lista (até 15 por busca), o Scriptable confere se a
  // pessoa ainda tem o item MAIS CARO que oferece (is-owned). Se não tem mais, lê o
  // inventário dela e a mesma análise dos Anúncios procura UMA trade boa com os
  // itens dela: achou, o cartão fica no lugar (faixa lilás); não achou, o anúncio some.
  // VEL = { 'userId:assetId': { own, inv, aid, em } } (valem 2 h na página).
  var VEL = {};
  var VEL_TTL = 2 * 3600000;
  function valorCat(c) {
    return c[3] > 0 ? c[3] : Math.max(c[2], 0);
  }
  function maisCaro(ad) {
    var melhor = null;
    var mv = -1;
    (ad[4] || []).forEach(function (id) {
      var c = D.catalogo[id];
      if (!c) return;
      var v = valorCat(c);
      if (v > mv) { mv = v; melhor = String(id); }
    });
    return melhor;
  }
  function velhoChave(ad) {
    var a = maisCaro(ad);
    return a && ad[2] ? ad[2] + ':' + a : null;
  }
  function velhoDe(ad) {
    var k = velhoChave(ad);
    var v = k ? VEL[k] : null;
    if (v && Date.now() - v.em > VEL_TTL) { delete VEL[k]; return null; }
    return v || null;
  }
  // Anúncio de mentira: ele "oferece" os itens que ainda tem (sem o que trocou,
  // sem hold e só os que passam nas mesmas regras de segurança), pedindo upgrade
  // ou downgrade. A análise de sempre escolhe a melhor trade para você.
  function montarAdVelho(ad, vv) {
    if (!vv.inv) return null;
    var falta = String(vv.aid);
    var lista = [];
    Object.keys(vv.inv).forEach(function (id) {
      if (id === falta) return;
      var c = D.catalogo[id];
      if (!c) return;
      if ((c[6] & 1) || c[4] === 0) return;
      if (c[7] != null && c[7] >= P.alertaRap24) return;
      var v = valorCat(c);
      if (v <= 0) return;
      lista.push({ id: id, v: v, n: Math.min(vv.inv[id], 2) });
    });
    lista.sort(function (a, b) { return b.v - a.v; });
    var ids = [];
    lista.slice(0, 8).forEach(function (x) { for (var k = 0; k < x.n; k++) ids.push(x.id); });
    if (!ids.length) return null;
    return ['v' + ad[0], ad[1], ad[2], ad[3], ids, 0, [], ['upgrade', 'downgrade']];
  }
  // v8.16: a linha (ou grupo) pede item seu se QUALQUER anúncio dela pede.
  function pedeMeuL(L) {
    return L.rs.some(function (r) { return !!r.pedeMeu; });
  }
  function pedirVelhos() {
    try {
      if (estado.velhoPend) return;
      var resta = 15 - (estado.velhoUsados || 0);
      if (resta <= 0) return;
      var pares = [];
      var vistos = {};
      // v8.16: primeiro as linhas "Pedem seus itens", depois a ordem exibida.
      var ordemL = (estado.linhas || []).filter(pedeMeuL).concat((estado.linhas || []).filter(function (L) { return !pedeMeuL(L); }));
      ordemL.forEach(function (L) {
        L.rs.forEach(function (r) {
          if (pares.length >= resta || r.velho) return;
          var ad = r.ad;
          if (AN.meuId && ad[2] === AN.meuId) return;
          var k = velhoChave(ad);
          if (!k || vistos[k] || velhoDe(ad)) return;
          vistos[k] = true;
          pares.push(k);
        });
      });
      if (!pares.length) return;
      estado.velhoUsados = (estado.velhoUsados || 0) + pares.length;
      estado.velhoPend = true;
      setTimeout(function () { estado.velhoPend = false; }, 120000);
      var f = document.createElement('iframe');
      f.style.display = 'none';
      f.src = P.ponte + 'velho?p=' + pares.join(',') + '&b=' + (estado.velhoBusca || 0) + '&t=' + Date.now();
      document.body.appendChild(f);
      setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    } catch (e) {
      estado.velhoPend = false;
    }
  }
  window.receberVelho = function (x) {
    try {
      if (!x) return;
      if (x.fim) {
        estado.velhoPend = false;
        // 429 (muitos pedidos): encerra a conferência até a próxima busca de anúncios.
        if (x.parou) estado.velhoUsados = 99;
        if (estado.velhoMudou) { estado.velhoMudou = false; clearTimeout(estado.velhoT); processar(); }
        else pedirVelhos();
        return;
      }
      if (!x.k) return;
      if (x.own === false && x.inv) {
        VEL[x.k] = { own: false, inv: x.inv, aid: x.aid, em: Date.now() };
        estado.velhoMudou = true;
        clearTimeout(estado.velhoT);
        estado.velhoT = setTimeout(function () {
          if (estado.velhoMudou) { estado.velhoMudou = false; processar(); }
        }, 800);
      } else {
        // Ainda tem o item, ou não deu para saber: o anúncio segue como está.
        VEL[x.k] = { own: true, em: Date.now() };
      }
    } catch (e) {}
  };
  var ABERTOS = {};
  (function () {
    var lim = Date.now() - (PA.jaAbriDias || 4) * 86400000;
    var a = PA.abertos || {};
    for (var k in a) if (Number(a[k]) >= lim) ABERTOS[k] = Number(a[k]);
  })();
  // Chave de um anúncio: a pessoa (userId; sem ele, o username; sem os dois, o
  // id do anúncio) + itens oferecidos + Robux + itens pedidos + tags, sem ordem.
  // A mesma pessoa repostando o mesmo anúncio tem a mesma chave.
  function chaveAnuncio(ad) {
    var quem = ad[2] ? 'u' + ad[2] : ad[3] ? 'n' + String(ad[3]).toLowerCase() : 'a' + ad[0];
    function ord(l) { return (l || []).map(String).sort().join(','); }
    return [quem, ord(ad[4]), ad[5] || 0, ord(ad[6]), ord(ad[7])].join('|');
  }
  function ehAlvo(id) {
    return ALVOS.indexOf(String(id)) >= 0;
  }
  // Tem alvo no Recebo da abertura (o que aparece na linha)?
  function temAlvo(r) {
    return primeiro(r).rec.some(function (i) { return ehAlvo(i.id); });
  }
  // v8.24: o anúncio oferece um alvo seu e a análise não o trouxe no Recebo
  // (descartou, ou pediu outra parte da oferta): monta a conta do alvo (seus itens
  // + Robux). null = fica como estava.
  function comAlvo(ad, r) {
    if (!ALVOS.length || (AN.meuId && ad[2] === AN.meuId) || !(ad[4] || []).some(ehAlvo)) return null;
    if (!r.descarte && temAlvo(r)) return null;
    var vv = velhoDe(ad);
    if (vv && vv.own === false) return null;
    var melhor = null;
    ad[4].forEach(function (id) {
      if (!ehAlvo(id)) return;
      var t = itemDoCatalogo(D.catalogo, id);
      var c = t && AN.contaAlvo(t, estado.item);
      if (!c) return;
      if (!melhor || (!c.falta && melhor.c.falta) || (!c.falta === !melhor.c.falta && valorEfetivo(t) > valorEfetivo(melhor.t))) melhor = { t: t, c: c };
    });
    if (!melhor) return null;
    var dou = melhor.c.dou;
    var rec = [melhor.t];
    // RG-2 (16/12): o Robux que você DÁ conta cheio (como no Avaliar).
    var td = somarLado(dou, melhor.c.robux, false, P);
    var tr = somarLado(rec, 0, true, P);
    var tipo = tipoTrocaLados(td, tr);
    // Sem alcançar, a % "boa" enganaria: sem veredito, só o quanto falta.
    var v = melhor.c.falta ? { titulo: 'Ainda não alcança', nivel: null, motivos: [] } : calcularVeredito(dou, rec, td, tr, tipo, 0, P);
    return {
      modo: 'alvo', ad: ad, dou: dou, rec: rec, robux: 0, robuxDou: melhor.c.robux, falta: melhor.c.falta,
      td: td, tr: tr, tipo: tipo, v: v, pct: melhor.c.pct,
      // Do resultado original: o pedido de item seu e a outra forma (filtros).
      pedeMeu: !!r.pedeMeu, alt: r.alt,
    };
  }
  function saldoAn() {
    return typeof window.thSaldoRobux === 'number' ? window.thSaldoRobux : PA.robux || 0;
  }
  // Texto da conta do alvo, numa frase só. robuxDou = Robux que a trade leva (já
  // no Dou); m = o que passa do seu saldo; falta = value que ainda não cobre a sua
  // régua mesmo com esses Robux (eles já estão no limite: o resto tem que ser item).
  function notaAlvo(r) {
    if (r.modo !== 'alvo') return '';
    var rb = r.robuxDou || 0;
    var tem = saldoAn();
    var m = rb - tem;
    var falta = r.falta ? fmtNum(r.falta) + ' de value em itens' : '';
    if (m > 0) {
      var s = 'Faltam ' + fmtNum(m) + ' Robux (a trade leva ' + fmtNum(rb) + ', você tem ' + fmtNum(tem) + ')';
      return s + (falta ? ' e mais ' + falta : '') + '.';
    }
    if (falta) return (rb ? 'Mesmo com os ' + fmtNum(rb) + ' Robux, faltam ' : 'Faltam ') + falta + '.';
    return rb ? 'Coloque ' + fmtNum(rb) + ' Robux (você tem ' + fmtNum(tem) + ').' : '';
  }
  // Sem alcançar, a % fica pequena e neutra: o ganho só existiria se ele aceitasse.
  function longe(r) {
    return r.modo === 'alvo' && !!r.falta;
  }
  // Sugestão montada pelo app (Dou tracejado e "sugerido").
  function sugerida(r) {
    return r.modo === 'tag' || r.modo === 'alvo';
  }
  function jaAbri(r) {
    if (ABERTOS[estado.chaves[r.ad[0]] || chaveAnuncio(r.ad)]) return true;
    // v8.7.2: a pessoa também conta como aberta se abriu outro anúncio dela que virou a mesma trade.
    return (r.irmas || []).some(function (id) { return !!(estado.chaves[id] && ABERTOS[estado.chaves[id]]); });
  }
  function miraHtml(classe) {
    return '<span class="an-mira' + (classe ? ' ' + classe : '') + '" aria-label="alvo">' + MIRA + '</span>';
  }
  function gravarAlvos() {
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = P.ponte + 'alvos?ids=' + ALVOS.join(',') + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
  }
  // "Abrir trade": marca na página na hora e pede ao Scriptable, num pedido só,
  // para gravar a marca e DEPOIS abrir o Roblox (painel.js, atenderAbrirTrade).
  // FX-2 (16/12): a colinha vai junto no pedido (&c=); o painel.js copia com
  // Pasteboard.copyString antes de abrir o Roblox (o WebView pode não ter clipboard).
  function abrirTrade(chave, userId) {
    ABERTOS[chave] = Date.now();
    var r = COLAS[chave];
    var cola = '';
    try { cola = r ? colinha(r) : ''; } catch (e) { cola = ''; }
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = P.ponte + 'abrirtrade?u=' + encodeURIComponent(userId || '') + '&k=' + encodeURIComponent(chave) +
      (cola ? '&c=' + encodeURIComponent(cola) : '') + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    if (cola) {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(cola).catch(function () {});
      } catch (e) {}
      toastAn('Colinha copiada');
    }
    // Ao voltar do Roblox, a lista rola até este cartão (ver voltarAoCartao).
    estado.voltar = { k: chave, em: Date.now() };
  }
  // ---------- FX-2: colinha, toast e volta ao cartão ----------
  // COLAS = { chave: resultado } dos botões desenhados (a colinha sai do resultado).
  var COLAS = {};
  // Sigla do item (do próprio item ou do catálogo); sem sigla, o nome.
  function nomeCurto(i) {
    var c = D.catalogo[i.id];
    return i.sigla || (c && c[1]) || i.nome || (c && c[0]) || String(i.id);
  }
  // "Shaggy ×2, Bighead + 500 Robux" (o mesmo item repetido conta uma vez só).
  function ladoTxt(itens, robux) {
    var ordem = [];
    var n = {};
    (itens || []).forEach(function (i) {
      var s = nomeCurto(i);
      if (!n[s]) { n[s] = 0; ordem.push(s); }
      n[s]++;
    });
    var t = ordem.map(function (s) { return n[s] > 1 ? s + ' ×' + n[s] : s; }).join(', ');
    if (robux > 0) t += (t ? ' + ' : '') + fmtNum(robux) + ' Robux';
    return t || 'nada';
  }
  // "Dou: Shaggy + 500 Robux · Recebo: Bighead, Sparkle · ganho 9%" (a abertura, como na linha).
  function colinha(r) {
    var g = primeiro(r);
    var robux = g === r ? r.robux || 0 : 0;
    return 'Dou: ' + ladoTxt(g.dou, g.robuxDou || 0) + ' · Recebo: ' + ladoTxt(g.rec, robux) + ' · ' + pctTxt(g.pct, r.tipo) +
      (longe(r) ? ' (ainda não alcança)' : '');
  }
  function toastAn(txt) {
    var t = document.getElementById('an-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'an-toast';
      t.className = 'an-toast';
      t.setAttribute('role', 'status');
      t.setAttribute('aria-live', 'polite');
      document.body.appendChild(t);
    }
    t.textContent = txt;
    t.classList.add('on');
    clearTimeout(estado.toastT);
    estado.toastT = setTimeout(function () { t.classList.remove('on'); }, 2000);
  }
  // Rola até o cartão do botão com esta chave e dá um destaque leve.
  function rolarAteChave(chave) {
    var bs = document.querySelectorAll('#an-lista [data-abrir], #an-lista [data-menu]');
    var el = null;
    for (var n = 0; n < bs.length && !el; n++) {
      if (bs[n].getAttribute('data-abrir') === chave || bs[n].getAttribute('data-menu') === chave) el = bs[n];
    }
    if (!el) return false;
    var cx = el.closest('.an-grupo') || el.closest('.an-it') || el;
    try { cx.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { cx.scrollIntoView(); }
    cx.classList.remove('an-volta');
    void cx.offsetWidth;
    cx.classList.add('an-volta');
    setTimeout(function () { cx.classList.remove('an-volta'); }, 2600);
    return true;
  }
  // Linha mostrada que tem o anúncio desta chave (ou um anúncio irmão dele).
  function linhaDaChave(chave) {
    return (estado.linhasMostradas || []).filter(function (L) {
      return L.rs.some(function (r) {
        if (chaveDe(r) === chave) return true;
        return (r.irmas || []).some(function (id) { return estado.chaves[id] === chave; });
      });
    })[0] || null;
  }
  // Voltou do Roblox com a página viva: rola até o cartão aberto (uma vez).
  function voltarAoCartao() {
    var v = estado.voltar;
    if (!v || document.hidden || $('aba-anuncios').classList.contains('oculto')) return;
    if (Date.now() - v.em > 2 * 3600000) { estado.voltar = null; return; }
    estado.voltar = null;
    setTimeout(function () { rolarAteChave(v.k); }, 200);
  }
  document.addEventListener('visibilitychange', voltarAoCartao);
  window.addEventListener('pageshow', voltarAoCartao);
  // Abertura nova (o iOS fechou o Scriptable): o último "Abrir trade" de até 30 min
  // atrás (dados/abertos.json, o mesmo das marcas "já abri") volta aberto e no lugar.
  function restaurarUltimo() {
    if (estado.restaurou) return;
    estado.restaurou = true;
    var k = '';
    var ms = Date.now() - 30 * 60000;
    var a = PA.abertos || {};
    for (var x in a) if (Number(a[x]) > ms) { ms = Number(a[x]); k = x; }
    if (!k) return;
    var L = linhaDaChave(k);
    if (!L) return;
    estado.aberto = L.id;
    estado.segura = L.id;
    estado.ordemGrupo = null;
    desenharLista();
    setTimeout(function () { rolarAteChave(k); }, 150);
  }
  // v7.9 (AN-6): "Desmarcar" tira a marca na hora e pede ao Scriptable para
  // apagar do arquivo (painel.js, atenderDesmarcarTrade).
  function chaveDe(r) {
    return estado.chaves[r.ad[0]] || chaveAnuncio(r.ad);
  }
  function desmarcarTrade(chave) {
    if (!chave) return;
    delete ABERTOS[chave];
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = P.ponte + 'desmarcartrade?k=' + encodeURIComponent(chave) + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
  }
  // v8.10.1 (A2): pessoa já aberta: no lugar do "Abrir trade", "✓ Aberta" só com
  // contorno; o toque abre o mini-menu (abrirMenuAberta) com "Abrir de novo" e "Desmarcar".
  function botaoFeito(r, classe) {
    // Chaves marcadas desta pessoa (a do anúncio e as dos anúncios irmãos): "Desmarcar" apaga todas.
    var ks = [chaveDe(r)];
    COLAS[chaveDe(r)] = r;
    (r.irmas || []).forEach(function (id) {
      var k = estado.chaves[id];
      if (k && ABERTOS[k] && ks.indexOf(k) < 0) ks.push(k);
    });
    return '<button type="button" class="btn an-trade an-feito' + (classe ? ' ' + classe : '') + '" data-menu="' + esc(chaveDe(r)) +
      '" data-ks="' + esc(JSON.stringify(ks)) + '" data-u="' + esc(r.ad[2]) + '" aria-haspopup="menu"><i>✓</i> Aberta</button>';
  }
  // v8.10.1: redesenho de fundo (vendas chegando, timer, alvos) espera o menu fechar.
  function desenharListaFundo() {
    if (document.getElementById('an-mn')) {
      estado.adiado = true;
      return;
    }
    desenharLista();
  }
  // v8.10.1 (E2): o menu mora no body (a lista corta o que passa da borda) e fica
  // acima do botão; sem espaço em cima, abre abaixo. Só um por vez.
  function fecharMenuAberta() {
    var m = document.getElementById('an-mn');
    if (m && m.parentNode) m.parentNode.removeChild(m);
    // O que ficou esperando o menu fechar (ver desenharListaFundo) desenha agora.
    if (m && estado.adiado) {
      estado.adiado = false;
      setTimeout(function () { if (estado.carregou) desenharLista(); }, 0);
    }
  }
  function abrirMenuAberta(bt) {
    var chave = bt.getAttribute('data-menu');
    var antigo = document.getElementById('an-mn');
    var mesmo = !!antigo && antigo.getAttribute('data-k') === chave;
    fecharMenuAberta();
    if (mesmo) return;
    var m = document.createElement('div');
    m.id = 'an-mn';
    m.className = 'an-mn';
    m.setAttribute('role', 'menu');
    m.setAttribute('data-k', chave);
    m.setAttribute('data-u', bt.getAttribute('data-u') || '');
    m.setAttribute('data-ks', bt.getAttribute('data-ks') || '[]');
    m.innerHTML = '<button type="button" role="menuitem" class="an-mn-a" data-mn="de-novo">Abrir de novo</button>' +
      '<button type="button" role="menuitem" data-mn="desm">Desmarcar</button>';
    document.body.appendChild(m);
    var rc = bt.getBoundingClientRect();
    var top = rc.top - m.offsetHeight - 6;
    if (top < 8) {
      // Sem espaço em cima: abre abaixo, sem passar da barra de abas.
      var barra = document.getElementById('barra');
      top = Math.min(rc.bottom + 6, window.innerHeight - m.offsetHeight - (barra ? barra.offsetHeight : 0) - 8);
    }
    m.style.top = top + 'px';
    m.style.left = Math.max(8, Math.min(rc.right - m.offsetWidth, window.innerWidth - m.offsetWidth - 8)) + 'px';
  }

  function invAtual() {
    return D.inventario;
  }
  function montarMeus(inv) {
    AN.montarMeus(inv, estado.ocultos);
    // v8.16: as análises guardadas valiam para o inventário/itens desmarcados anteriores.
    estado.cacheAn = {};
    // v8.24: a aba Plano refaz as contas dela (vê que os itens mudaram).
    setTimeout(avisarPlano, 0);
    // O item salvo no filtro pode ter saído do inventário (ou entrado em hold).
    if (estado.item && !AN.porAsset[estado.item]) estado.item = '';
  }
  montarMeus(D.inventario);

  // v7.7 (D3): a aba mostra só a Abertura (o 1º degrau ou a oferta), então
  // "Maior ganho" e "Maior value" ordenam pela Abertura, que é o que aparece.
  function ordenar(lista) {
    var o = estado.ordem;
    lista.sort(function (x, y) {
      if (o === 'recentes') return (y.ad[1] || 0) - (x.ad[1] || 0);
      var gx = primeiro(x);
      var gy = primeiro(y);
      if (o === 'value') return gy.tr.value - gx.tr.value;
      return (gy.pct == null ? -1e9 : gy.pct) - (gx.pct == null ? -1e9 : gx.pct);
    });
  }

  // v7.8 (C · trades iguais): pessoas DIFERENTES cuja sugestão tem o Recebo e o
  // Dou iguais (na abertura, o que aparece na linha) viram uma linha só. A linha
  // fica no lugar do primeiro da ordem; as pessoas vão da mais recente para a
  // mais antiga. A mesma pessoa com outro anúncio de trade igual fica à parte.
  // Linha = { id, rs: [resultados], grupo, quando (ms do mais recente) }.
  function chaveTrade(r) {
    var g = primeiro(r);
    function ids(l) { return l.map(function (i) { return i.id; }).sort().join(','); }
    return ids(g.rec) + '|' + (g === r ? r.robux || 0 : 0) + '|' + ids(g.dou) + '|' + (g.robuxDou || 0);
  }
  function pessoa(ad) {
    return ad[2] ? 'u' + ad[2] : 'n' + String(ad[3] || ad[0]).toLowerCase();
  }
  function agrupar(lista) {
    var porChave = {};
    var linhas = [];
    lista.forEach(function (r) { r.irmas = null; });
    lista.forEach(function (r) {
      var k = chaveTrade(r);
      var L = porChave[k];
      if (L) {
        // v8.7.2: a mesma pessoa entra UMA vez só na linha da trade, com o anúncio
        // mais recente dela (antes, o outro anúncio virava um cartão avulso repetido).
        var j = -1;
        L.rs.forEach(function (x, n) { if (pessoa(x.ad) === pessoa(r.ad)) j = n; });
        if (j < 0) {
          L.rs.push(r);
        } else {
          var x = L.rs[j];
          var fica = (r.ad[1] || 0) > (x.ad[1] || 0) ? r : x;
          var sai = fica === r ? x : r;
          fica.irmas = (fica.irmas || []).concat(sai.irmas || [], [sai.ad[0]]);
          L.rs[j] = fica;
          if (L.rs.length === 1) L.id = fica.ad[0];
        }
        return;
      }
      L = { id: r.ad[0], rs: [r], grupo: false };
      porChave[k] = L;
      linhas.push(L);
    });
    linhas.forEach(function (L) {
      L.rs.sort(function (x, y) { return (y.ad[1] || 0) - (x.ad[1] || 0); });
      L.quando = L.rs[0].ad[1] || 0;
      if (L.rs.length > 1) {
        L.grupo = true;
        L.id = 'g|' + chaveTrade(L.rs[0]);
      }
    });
    return linhas;
  }
  function reagrupar() {
    ['todos', 'upgrade', 'downgrade'].forEach(function (f) { estado.grupos[f] = agrupar(estado.formas[f]); });
    estado.linhas = estado.grupos[estado.forma];
  }

  function processar() {
    var t0 = Date.now();
    // v7.8 (B · sem repetidos): a mesma pessoa com o mesmo anúncio (mesmos itens,
    // Robux, pedido e tags) conta UMA vez, a mais recente; vezes = quantas vezes
    // postou. O Plano e as notificações seguem com a lista inteira.
    var brutos = (estado.res && estado.res.lista) || [];
    var unicos = {};
    var ordemU = [];
    brutos.forEach(function (ad) {
      var k = chaveAnuncio(ad);
      var u = unicos[k];
      if (!u) {
        unicos[k] = { ad: ad, n: 1 };
        ordemU.push(k);
        return;
      }
      u.n++;
      if ((ad[1] || 0) > (u.ad[1] || 0)) u.ad = ad;
    });
    estado.chaves = {};
    estado.vezes = {};
    var lista = ordemU.map(function (k) {
      var u = unicos[k];
      estado.chaves[u.ad[0]] = k;
      estado.vezes[u.ad[0]] = u.n;
      return u.ad;
    });
    estado.unicos = lista.length;
    // v7.10: o Plano refaz a análise sem o filtro "Um item" a partir desta lista.
    estado.unicosAds = lista;
    var saida = [];
    var descartes = {};
    var contTags = {};
    var pedidos = {};
    var foraDoFiltro = 0;
    var nItens = 0;
    var nRefeitos = 0;
    var formas = { todos: [], upgrade: [], downgrade: [] };
    // v8.16: todo anúncio monta sugestão; passados 6 s, os que sobram (os
    // últimos da lista) só entram se pedirem itens seus (A.prazo, ver anuncios-regras.js).
    AN.prazo = t0 + 6000;
    function analisar(ad, forma) {
      try {
        return AN.analisar(ad, estado.item, forma);
      } catch (e) {
        return { descarte: 'erro na análise: ' + (e && e.message) };
      }
    }
    // v8.16: guarda a análise por id do anúncio (e pelo item do filtro) enquanto o
    // inventário/itens desmarcados não mudam (montarMeus zera): não refaz as
    // combinações a cada lote de "velho" nem a cada troca de filtro. O que o prazo
    // cortou não é guardado (entra na próxima).
    var semTempo = 0;
    function analisarCache(ad) {
      var c = estado.cacheAn || (estado.cacheAn = {});
      var k = ad[0] + '|' + (estado.item || '');
      if (c[k]) return c[k];
      var r = analisar(ad, '');
      if (r.semTempo) semTempo++;
      else c[k] = r;
      return r;
    }
    // v8.2: o anúncio de quem já trocou o item vira a trade que dá com o que ele
    // ainda tem (faixa "Trocou o item"), ou some se não houver trade boa.
    function analisarComVelho(ad) {
      var vv = velhoDe(ad);
      if (!vv || vv.own !== false) return analisarCache(ad);
      var ad2 = montarAdVelho(ad, vv);
      if (!ad2) return { descarte: 'trocou o item e não tem o que servir' };
      var r2 = analisar(ad2, '');
      if (r2.descarte) return { descarte: 'trocou o item e não achei trade boa com o que ele tem' };
      var g2 = primeiro(r2);
      // A marca "já abri" vale para a trade sugerida (pessoa + itens dos dois lados),
      // não para a lista de itens do anúncio de mentira.
      estado.chaves[ad2[0]] = chaveAnuncio([ad2[0], ad2[1], ad2[2], ad2[3], g2.rec.map(function (i) { return i.id; }), 0, g2.dou.map(function (i) { return i.id; }), ['velho']]);
      var nomes = g2.rec.map(function (i) { return i.nome; });
      r2.velho = 'Trocou o item · mas tem ' + nomes.slice(0, 2).join(', ') + (nomes.length > 2 ? ' e mais ' + (nomes.length - 2) : '');
      return r2;
    }
    lista.forEach(function (ad) {
      (ad[7] || []).forEach(function (t) { contTags[t] = (contTags[t] || 0) + 1; });
      // Quantos anúncios pedem cada item seu (para a folha do filtro).
      if (!(AN.meuId && ad[2] === AN.meuId)) {
        var vistos = {};
        (ad[6] || []).forEach(function (id) {
          if (AN.porAsset[id] && !vistos[id]) {
            vistos[id] = true;
            pedidos[id] = (pedidos[id] || 0) + 1;
          }
        });
      }
      var r = analisarComVelho(ad);
      r = comAlvo(ad, r) || r;
      if (r.descarte) {
        if (r.filtro) foraDoFiltro++;
        else descartes[r.descarte] = (descartes[r.descarte] || 0) + 1;
        return;
      }
      if (r.modo === 'itens') nItens++;
      saida.push(r);
      // v6.8: listas dos filtros Upgrade/Downgrade. O resultado de "Todos" já
      // serve para a forma dele (r.tipo é do seu ponto de vista). Só o anúncio
      // com as DUAS tags é analisado de novo, montando a outra forma.
      if (formas[r.tipo]) formas[r.tipo].push(r);
      // v8.16: a análise já traz a outra forma (r.alt, só quando também passou em
      // "Vale a pena"); não refaz a conta.
      if (!r.velho && sugerida(r) && r.alt && formas[r.alt.tipo] && r.alt.tipo !== r.tipo) {
        formas[r.alt.tipo].push(r.alt);
        nRefeitos++;
      }
    });
    formas.todos = saida;
    ['todos', 'upgrade', 'downgrade'].forEach(function (f) { ordenar(formas[f]); });
    estado.formas = formas;
    estado.lista = formas[estado.forma];
    reagrupar();
    estado.pedidos = pedidos;
    estado.diag = {
      repetidos: brutos.length - lista.length,
      descartes: descartes, contTags: contTags, ms: Date.now() - t0, analisados: lista.length,
      nItens: nItens, nTags: saida.length - nItens, foraDoFiltro: foraDoFiltro, nRefeitos: nRefeitos, semTempo: semTempo,
    };
    desenhar();
    pedirVelhos();
    avisarPlano();
  }

  // ---------- v8.0: conselho de cada item na linha do Perfil ----------
  // A aba Plano saiu (v8.0, decidido em 02/12): as melhores trades e o alvo já
  // estão nos Anúncios. O que era do Plano por item (o conselho, a variação de
  // 24h, o risco e o hold) vai para o cartão de cada item no Perfil, com a mesma
  // lógica da v7.10/v7.10.1 (não depende dos anúncios: só do inventário, do
  // catálogo e das vendas/Best).
  // v7.10.1: itens com value (ou RAP) abaixo disto ficam sem aviso de risco
  // (sobem e descem o tempo todo).
  var AVISO_MIN_VB = 500;
  // v7.10.1: "Segurar" só com o Best pelo menos isto (%) acima do RAP.
  var SEGURAR_PCT = 15;
  function degrausDe(r) {
    return r.degraus && r.degraus.length ? r.degraus : [r];
  }
  // Variação de 24h do item. v8.10.2: sempre a do RAP (o value quase nunca
  // muda e mostrava 0,0%); sem base de 24 h do RAP, null (o selo não aparece).
  function mov24(i) {
    var p = i.rap24;
    return typeof p === 'number' && isFinite(p) ? p : null;
  }
  function bestDe(i) {
    var ln = LN[i.id];
    return ln && ln.b > 0 ? ln.b : null;
  }
  // Conselho, nesta ordem (decidido em 02/12): 1 hold → Travado; 2 Best acima do
  // RAP → Segurar; 3 giro vermelho, ou value bem acima do RAP e do Best → Passar
  // adiante; 4 regra do inventário (1 item livre desce; 2 juntam; 3+ o mais caro
  // desce e o resto junta).
  var CONS = { trav: 'Travado', seg: 'Segurar', pass: 'Passar adiante', desc: 'Descer', junt: 'Juntar' };
  function conselho(i, nLivres, maior) {
    if (i.hold) return { k: 'trav', t: 'ainda não dá para trocar.' };
    var b = bestDe(i);
    if (b != null && i.rap > 0 && b >= i.rap * (1 + SEGURAR_PCT / 100)) {
      return { k: 'seg', t: 'O Best está ' + SEGURAR_PCT + '% ou mais acima do RAP: o RAP deve subir. Vale segurar.' };
    }
    if (corGiro(i) === 'neg') return { k: 'pass', t: 'Giro vermelho: o item está parado. Passe adiante.' };
    if (risco(i, 'rec')) return { k: 'pass', t: 'Value bem acima do RAP e do Best: pode cair. Passe adiante.' };
    if (nLivres <= 1) return { k: 'desc', t: 'Seu único item livre: troque por 2 ou 3 médios que giram.' };
    if (nLivres === 2) return { k: 'junt', t: 'Dois itens livres: junte os dois num item maior.' };
    if (maior) return { k: 'desc', t: 'Seu item livre mais caro: troque por 2 ou 3 médios que giram.' };
    return { k: 'junt', t: 'Junte com os outros itens livres num item maior.' };
  }
  // Todos os itens do inventário (em hold também, e os desmarcados em "Itens
  // para dar"), do maior value para o menor, cada um com o conselho.
  function carteira() {
    var C = D.catalogo;
    var l = [];
    invAtual().forEach(function (x) {
      var i = itemDoCatalogo(C, x[1]);
      if (!i) return;
      if (!(C[x[1]][2] >= 0)) i.rap = x[5] || 0;
      i.uaid = String(x[0]);
      i.serial = x[2];
      i.hold = !!x[3];
      i.doInventario = true;
      i.vb = valorEfetivo(i);
      l.push(i);
    });
    l.sort(function (a, b) { return b.vb - a.vb; });
    var livres = l.filter(function (i) { return !i.hold; });
    l.forEach(function (i) { i.cons = conselho(i, livres.length, i === livres[0]); });
    return l;
  }
  // v8.0: no fim do cartão de cada item do Perfil, uma linha com o conselho GRIFADO na cor dele, a variação de
  // 24h e, a partir de AVISO_MIN_VB, o risco (projected, giro vermelho, value
  // acima do RAP e do Best). O hold é o "Travado" (e o cadeado na foto). O
  // motivo do conselho fica no data-cs (a tela do item mostra, html.js).
  function desenharConselhos() {
    var raiz = document.getElementById('inv-1');
    if (!raiz) return;
    var l;
    try { l = carteira(); } catch (e) { return; }
    var por = {};
    l.forEach(function (i) { por[i.uaid] = i; });
    var its = raiz.querySelectorAll('.item.vit[data-uaid]');
    for (var k = 0; k < its.length; k++) {
      var it = its[k];
      var i = por[it.getAttribute('data-uaid')];
      var cs = it.querySelector('.vit-cs');
      // v8.9.0 (M1): a variação de 24 h fica num selo na foto (.vit-24).
      var v24 = it.querySelector('.vit-24');
      if (!i) {
        if (cs) cs.innerHTML = '';
        if (v24) { v24.textContent = ''; v24.className = 'vit-24'; }
        it.removeAttribute('data-cs');
        continue;
      }
      var p = mov24(i);
      var rk = [];
      if (i.vb >= AVISO_MIN_VB) {
        if (i.projected) rk.push('projected');
        if (corGiro(i) === 'neg') rk.push('giro vermelho');
        if (risco(i, 'rec')) rk.push('pode cair');
      }
      if (!cs) {
        cs = document.createElement('span');
        cs.className = 'vit-cs';
        (it.querySelector('.vit-in') || it).appendChild(cs);
      }
      // A classe do Segurar é "sg" ("seg" é a classe das abas, pintada pelos temas).
      // v8.0.3: o conselho grifado (Descer, Juntar...) saiu da linha por enquanto
      // ("ficou solto"); o motivo continua no data-cs, para a tela do item.
      // v8.9.0: a variação vai para o selo da foto; na linha fica só o risco.
      if (v24) {
        v24.textContent = p != null ? movTxt(p) : '';
        v24.className = 'vit-24' + (p != null && movCls(p) ? ' ' + movCls(p) : '');
      }
      cs.innerHTML = (p != null && movTxt(p) && !v24 && !it.classList.contains('up-rap') ?'<span class="cs-24 ' + movCls(p) + '">' + movTxt(p) + ' em 24h</span>' : '') +
        (rk.length ? '<span class="cs-rk">' + esc(rk.join(' · ')) + '</span>' : '');
      it.setAttribute('data-cs', CONS[i.cons.k] + ': ' + i.cons.t + (rk.length ? ' Risco: ' + rk.join(', ') + '.' : ''));
    }
  }
  window.thPerfilConselhos = desenharConselhos;

  // ---------- Desenho ----------
  // v7.9: Baixa e Terrível em vermelho (o laranja ficou só para risco e hold).
  function corDem(d) {
    return d === 0 || d === 1 ? 'neg' : d >= 3 ? 'pos' : '';
  }
  function miniatura(id) {
    return THUMBS[id] ? '<img class="thumb" src="' + esc(THUMBS[id]) + '" alt="">' : '<span class="thumb"></span>';
  }
  // ---------- v6.13: vendas/dia (selo de giro e itens do cartão aberto) ----------
  // As vendas vêm da mesma fila do Inventário e do Avaliar (PONTE + 'linhas?ids=',
  // que fura a fila; até 2 × MAX_ITENS_POR_LADO ids por pedido). LN = as linhas
  // guardadas no iPhone (D.linhas) mais as que chegam por window.thAoReceberLinhasAn.
  var LN = {};
  (function () { var l = D.linhas || {}; for (var id in l) LN[id] = l[id]; })();
  var vendasAn = { pedidosPor: {}, pendentes: {}, timer: null, redesenho: null, ate: 0 };
  function nivelVendas(v) {
    var n = 0;
    (P.demVendas || []).forEach(function (l) { if (v >= l) n++; });
    return n;
  }
  function principal(itens) {
    var m = null;
    itens.forEach(function (i) { if (!m || valorEfetivo(i) > valorEfetivo(m)) m = i; });
    return m;
  }
  // v6.16: a linha fechada mostra a abertura (o 1º degrau); sem degraus, a oferta.
  // (v7.7: o selo "gira/parado" saiu; cada item mostra o próprio giro.)
  function primeiro(r) {
    return r.degraus && r.degraus.length ? r.degraus[0] : r;
  }
  // Todos os itens do anúncio (todos os degraus), sem repetir o mesmo objeto.
  function itensDe(r) {
    var l = [];
    (r.degraus && r.degraus.length ? r.degraus : [r]).forEach(function (g) {
      g.rec.concat(g.dou).forEach(function (i) { if (l.indexOf(i) < 0) l.push(i); });
    });
    return l;
  }
  // ---------- v7.7: giro (régua de 3 cores), risco e as partes da lista ----------
  // Vendas por dia guardadas de um item (null = ainda não chegaram).
  function vendasDe(i) {
    var ln = LN[i.id];
    return ln && ln.v != null ? ln.v : null;
  }
  // Cor do giro pela régua do Rafael (vendas/dia × value base): 'pos' verde,
  // 'neg' vermelho, 'cin' cinza; 'esp' = buscando; '' = sem vendas.
  // v7.9: a conta é a giroCor (cartao.js, injetada pelo avaliador), a mesma do
  // Perfil, do Avaliar e da tela do item.
  function corGiro(i) {
    var v = vendasDe(i);
    if (v == null) return vendasAn.pendentes[i.id] ? 'esp' : '';
    return giroCor(v, valorEfetivo(i), PA.giro) || '';
  }
  // Classe de texto: verde, vermelho ou nada (cinza = cor normal).
  function classeVendas(i) {
    var c = corGiro(i);
    return c === 'pos' || c === 'neg' ? c : '';
  }
  // Texto curto do giro embaixo da foto: "2,6/d", "…" buscando, "—" sem vendas.
  function giroCurto(i) {
    var ln = LN[i.id];
    if (ln && ln.v != null && ln.tv) return String(ln.tv).replace('/dia', '/d');
    return vendasAn.pendentes[i.id] ? '…' : '—';
  }
  // Item do Recebo: 'neg' (vermelho), 'ok' (verde ou cinza) ou 'sem' (sem vendas).
  // Enquanto as vendas não chegam, demanda Baixa/Terrível do Rolimon's já conta
  // como vermelho (decisão do Rafael); quando chegam, as vendas decidem.
  function giroRec(i) {
    var c = corGiro(i);
    if (c === 'neg') return 'neg';
    if (c === 'pos' || c === 'cin') return 'ok';
    if (i.dem >= 0 && i.dem <= PA.giro.demVermelha) return 'neg';
    return 'sem';
  }
  // Parte da lista: 'outros' = algum item do RECEBO vermelho (em qualquer
  // degrau; o Dou não conta); 'busca' = algum item do Recebo ainda sem vendas;
  // 'bons' = o resto.
  function parteDe(r) {
    var sem = false;
    var vistos = [];
    var ds = degrausDe(r);
    for (var k = 0; k < ds.length; k++) {
      for (var j = 0; j < ds[k].rec.length; j++) {
        var i = ds[k].rec[j];
        if (vistos.indexOf(i) >= 0) continue;
        vistos.push(i);
        var e = giroRec(i);
        if (e === 'neg') return 'outros';
        if (e === 'sem') sem = true;
      }
    }
    return sem ? 'busca' : 'bons';
  }
  // Sinal de risco (precisa do Best guardado; sem Best, sem sinal).
  // Dou: Best acima do RAP (o RAP deve subir: você daria um item que valoriza).
  // Recebo: value PA.giro.riscoPct% ou mais acima do maior entre RAP e Best.
  function risco(i, lado) {
    var ln = LN[i.id];
    var b = ln && ln.b > 0 ? ln.b : null;
    if (b == null) return null;
    if (lado === 'dou') return i.rap > 0 && b > i.rap ? { s: '↑', t: 'Best acima do RAP: o RAP deve subir' } : null;
    if (i.value != null && i.value >= (1 + PA.giro.riscoPct / 100) * Math.max(i.rap || 0, b)) {
      return { s: '↓', t: 'Value bem acima do RAP e do Best: pode cair' };
    }
    return null;
  }
  // Foto com o sinal de risco no canto (laranja).
  // v7.8: item-alvo do Recebo ganha a mira no canto esquerdo.
  // v7.9 (AN-2): semRisco = sem a bolinha (o cartão aberto diz com palavra).
  function fotoRisco(i, lado, semRisco) {
    var rk = semRisco ? null : risco(i, lado);
    return '<span class="an-ft">' + miniatura(i.id) +
      (lado === 'rec' && ehAlvo(i.id) ? miraHtml('na-foto') : '') +
      (rk ? '<i class="an-rk" title="' + esc(rk.t) + '" aria-label="' + esc(rk.t) + '">' + rk.s + '</i>' : '') + '</span>';
  }
  // Pede as vendas que faltam (v7.7: TODOS os itens do Recebo, em todos os
  // degraus, e os do Dou da Abertura de cada anúncio mostrado, na ordem da
  // lista) e os itens do cartão aberto. Uma vez por item em cada abertura do painel.
  function pedirVendasAn() {
    var ids = [];
    function quer(i) {
      if (!i || !i.id || vendasAn.pedidosPor[i.id] || ids.indexOf(i.id) >= 0) return;
      var ln = LN[i.id];
      if (ln && ln.v != null) return;
      ids.push(i.id);
    }
    var aberto = null;
    estado.mostrados.forEach(function (r) {
      if (estado.aberto === r.ad[0]) aberto = r;
      degrausDe(r).forEach(function (g) { g.rec.forEach(quer); });
      primeiro(r).dou.forEach(quer);
    });
    // Os do cartão aberto vão primeiro.
    if (aberto) {
      var antes = ids;
      ids = [];
      itensDe(aberto).forEach(quer);
      antes.forEach(function (id) { if (ids.indexOf(id) < 0) ids.push(id); });
    }
    if (!ids.length) return;
    ids.forEach(function (id) { vendasAn.pedidosPor[id] = 1; vendasAn.pendentes[id] = 1; });
    // Cada pedido vai para a frente da fila. v8.7.0: o 1º pacote sai primeiro
    // (começa a ser buscado na hora) e os demais vão do último para o 2º, para
    // o 2º ficar na frente dos outros: a busca segue a ordem da tela. (Antes
    // todos iam do último ao primeiro e o último pacote era buscado primeiro.)
    var tam = Math.max(1, (P.maxItens || 4) * 2);
    var pacotes = [];
    for (var k = 0; k < ids.length; k += tam) pacotes.push(ids.slice(k, k + tam));
    pacotes = pacotes.slice(0, 1).concat(pacotes.slice(1).reverse());
    pacotes.forEach(function (p, n) {
      setTimeout(function () {
        var f = document.createElement('iframe');
        f.style.display = 'none';
        f.src = P.ponte + 'linhas?ids=' + p.join(',') + '&t=' + Date.now() + n;
        document.body.appendChild(f);
        setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
      }, n * 400);
    });
    // Sem resposta (Scriptable ocupado ou fechado): tira os "…" depois de 4 min
    // (v7.7: mais 3 s por item pedido, porque agora são muitos itens).
    vendasAn.ate = Math.max(vendasAn.ate || 0, Date.now() + 240000 + ids.length * 3000);
    clearTimeout(vendasAn.timer);
    vendasAn.timer = setTimeout(function () {
      vendasAn.pendentes = {};
      vendasAn.ate = 0;
      if (estado.carregou) desenharListaFundo();
      desenharConselhos();
      avisarPlano();
    }, vendasAn.ate - Date.now());
  }
  window.thAoReceberLinhasAn = function (mapa) {
    var mexeu = false;
    for (var id in mapa) {
      if (mapa[id]) { LN[id] = mapa[id]; mexeu = true; }
      if (vendasAn.pendentes[id]) { delete vendasAn.pendentes[id]; mexeu = true; }
    }
    if (!mexeu) return;
    // v7.8: a tela Alvos usa as vendas mesmo sem os anúncios buscados.
    if (!estado.carregou) {
      avisarPlano();
      if (alvosAberta()) desenharAlvos();
      // v8.0: o conselho de cada item do Perfil também (não depende dos anúncios).
      desenharConselhos();
      return;
    }
    // Várias respostas seguidas = um redesenho só.
    clearTimeout(vendasAn.redesenho);
    vendasAn.redesenho = setTimeout(function () {
      desenharListaFundo();
      desenharConselhos();
      avisarPlano();
      if (alvosAberta()) desenharAlvos();
    }, 300);
  };
  function faixaPctAn(l) {
    function c(p) { return String(Math.round(p * 10) / 10).replace('.', ','); }
    return (l[0] === l[1] ? c(l[0]) : c(l[0]) + '–' + c(l[1])) + '%';
  }
  // v7.7 (protótipo C1): item do cartão aberto, uma linha da largura toda (como
  // o Avaliar novo): foto (com o sinal de risco), nome, "vendas/dia · demanda"
  // embaixo (vendas na cor da régua) e, à direita, RAP (lilás), Value ("—" sem
  // value) e Best ("—" sem Best guardado). O OP saiu (fica só na tela do item).
  // O toque abre a tela do item (cartao.js), que tem o "Ver no Rolimon's".
  function itemCartao(i, lado) {
    var s = [];
    var ln = LN[i.id];
    var c = corGiro(i);
    if (ln && ln.v != null && ln.tv) s.push('<span class="an-gt ' + c + '">' + esc(ln.tv) + '</span>');
    else if (c === 'esp') s.push('…/dia');
    if (i.dem >= 0) s.push('<span class="' + corDem(i.dem) + '">' + esc(P.demandaCurta[i.dem]) + '</span>');
    // v7.9 (AN-2): no cartão aberto, o risco vem com palavra (a seta igual à da
    // bolinha da lista, para ligar uma coisa à outra).
    var rk = risco(i, lado);
    if (rk) s.push('<span class="an-rkw">' + (lado === 'dou' ? '↑ valoriza' : '↓ pode cair') + '</span>');
    var b = ln && ln.b > 0 ? ln.b : null;
    return (
      '<button type="button" class="an-ci" data-item="' + esc(i.id) + '" data-nome="' + esc(i.nome) + '">' + fotoRisco(i, lado, true) +
      '<span class="t"><span class="nm">' + esc(i.nome) + '</span>' + (s.length ? '<small>' + s.join(' · ') + '</small>' : '') + '</span>' +
      '<span class="n"><span><i>RAP</i><b class="r">' + fmtNum(i.rap) + '</b></span>' +
      '<span><i>Value</i>' + (i.value != null ? '<b>' + fmtNum(i.value) + '</b>' : '<b class="sem">—</b>') + '</span>' +
      '<span><i>Best</i>' + (b != null ? '<b>' + fmtNum(b) + '</b>' : '<b class="sem">—</b>') + '</span></span></button>'
    );
  }
  // Mudanças de 24h que a lista já tem (sem busca extra), no fim da tela do item.
  function mudancas24(i) {
    var m = [];
    if (i && i.rap24 && movTxt(i.rap24)) m.push(['RAP ' + movTxt(i.rap24) + ' em 24h', i.rap24 > 0 ? 'pos' : 'neg']);
    if (i && i.val24 && movTxt(i.val24)) m.push(['Value ' + movTxt(i.val24) + ' em 24h', i.val24 > 0 ? 'pos' : 'neg']);
    return m;
  }
  function abrirItem(b) {
    var id = b.getAttribute('data-item');
    if (!id || !window.thItem) return;
    window.thItem.abrir({
      id: id,
      nome: b.getAttribute('data-nome'),
      thumb: THUMBS[id] || null,
      mudancas: mudancas24(itemDoCatalogo(D.catalogo, id)),
      tituloMud: 'Mudanças em 24h',
    });
  }
  // v7.7: um lado do cartão aberto (Dou ou Recebo), sem a linha Total (o total
  // já está na linha). Robux recebidos entram como uma linha, já sem a taxa.
  // v7.9 (AN-4): sug = Dou montado pelo app: o cabeçalho ganha "sugerido" (com o
  // mesmo tracejado do Dou da lista).
  function ladoCartao(lado, rotulo, itens, robux, sug) {
    var h = '<div class="an-cl' + (sug ? ' sug' : '') + '"><div class="an-cl-h">' + rotulo + (sug ? '<span class="an-sugw">sugerido</span>' : '') + '</div>';
    h += itens.map(function (i) { return itemCartao(i, lado); }).join('');
    if (robux) {
      var liquido = Math.floor(robux * (1 - P.taxaRobux));
      var taxa = Math.round(P.taxaRobux * 100) + '%';
      h += '<div class="an-ci"><span class="an-ft"><span class="thumb an-rbx2">' + window.TH_RBX + '</span></span>' +
        '<span class="t"><span class="nm">+ ' + fmtNum(robux) + ' Robux</span><small>' +
        (lado === 'dou' ? 'ele recebe sem a taxa de ' + taxa : 'já sem a taxa de ' + taxa) + '</small></span>' +
        '<span class="n"><span><i>Líquido</i><b>' + fmtNum(liquido) + '</b></span></span></div>';
    }
    return h + '</div>';
  }
  // Miniaturas pequenas de um lado (v7.7: só as linhas da aba Plano usam).
  function grupo(itens, robux, classe) {
    return (
      '<span class="an-grp ' + classe + '">' +
      itens.map(function (i) { return miniatura(i.id); }).join('') +
      (robux ? '<span class="an-rbx">' + window.TH_RBX + '</span>' : '') + '</span>'
    );
  }
  // v6.16.1: sugestão com uma combinação só: o 2º degrau vira o LIMITE em
  // número (Rafael). Seu upgrade: o máximo de value que você dá (teto);
  // seu downgrade: o mínimo que você aceita receber. Sem a caixa quando a
  // oferta já está a menos de PA.degrauDist pontos do limite.
  function limite(r) {
    if (r.modo !== 'tag' || r.pct == null) return null;
    // RG-3/RG-4 (16/12): teto e mínimo = ALVOS_* do config.js (iguais ao Sniper e ao Plano).
    var upTeto = PA.rec.upMax;
    var downMin = PA.rec.downMin;
    if (r.tipo === 'upgrade' && r.tr.value > 0 && r.pct + upTeto >= PA.degrauDist) {
      return { nome: 'Teto', pct: -upTeto, txt: 'dê no máximo ' + fmtNum(Math.floor(r.tr.value / (1 - upTeto / 100))) + ' de value' };
    }
    if (r.tipo === 'downgrade' && r.td.value > 0 && r.pct - downMin >= PA.degrauDist) {
      return { nome: 'Mínimo', pct: downMin, txt: 'aceite a partir de ' + fmtNum(Math.ceil(r.td.value * (1 + downMin / 100))) + ' de value' };
    }
    return null;
  }
  // v7.7 (protótipo final C1 + D3): cartão aberto da aba Anúncios. Mostra SÓ a
  // Abertura (o 1º degrau ou a oferta): aviso curto do mesmo item, Dou e Recebo
  // com um item por linha, a caixa da Abertura (%, R$ e veredito) e o botão
  // largo "Abrir trade". Saíram: a nota, o OP de cada item, "Ver jogador", a
  // dica em texto, as linhas de Total e o Teto/Mínimo (continua calculado, mas
  // desde a v7.10 nenhuma tela mostra).
  function detalhe(r) {
    var ad = r.ad;
    var g = primeiro(r);
    var robux = g === r ? r.robux : 0;
    var h = '<div class="an-cd">';
    // v8.0 (G1): a Oferta vem primeiro, com a % grande grifada na cor do
    // veredito. v8.0.1 (A1): embaixo, o veredito (uma vez) e só a diferença
    // ("+183 value"), sem frase.
    // v7.9 (AN-5): a diferença é de value (R$ fica só para Robux de verdade).
    var dl = g.tr.value - g.td.value;
    var dif = (dl > 0 ? '+' + fmtNum(dl) : dl < 0 ? '−' + fmtNum(-dl) : '0') + ' value';
    // v8.16 (protótipo T2): mini-tabela de totais acima da %. "≈" no value do
    // lado em que algum item não tem value (o total usa o RAP no lugar); o Dou
    // tracejado é a combinação sugerida pelo app (modo tag).
    function aprox(itens) {
      return itens.some(function (i) { return i.value == null; }) ? '≈' : '';
    }
    // v8.30 (P2 "Mosaico"): o bloco grande da % (verde/rosa, veredito e a
    // diferença de value) ao lado dos totais Value e RAP (Dou e Recebo).
    // B2 (17/12, protótipo anuncio-compacto): um bloco só, a % à esquerda e Value/RAP
    // (Dou → Rec) numa caixinha à direita. Rosa = pago/perco; tracejado = não alcança.
    // O Dou sugerido pelo app (modo tag/alvo) fica sublinhado tracejado.
    var nb = '<span class="an-b2-nb' + (sugerida(r) ? ' sug' : '') + '">' +
      '<i>Value</i><span><span class="d">' + aprox(g.dou) + fmtNum(g.td.value) + '</span> → ' + aprox(g.rec) + fmtNum(g.tr.value) + '</span>' +
      '<i>RAP</i><span class="rp"><span class="d">' + fmtNum(g.td.rap) + '</span> → ' + fmtNum(g.tr.rap) + '</span></span>';
    h += blocoB2(r, g, dif, nb);
    // O mesmo item dos dois lados, na Abertura.
    var noRec = {};
    g.rec.forEach(function (i) { noRec[i.id] = 1; });
    var mesmo = [];
    g.dou.forEach(function (i) { if (noRec[i.id] && mesmo.indexOf(i.nome) < 0) mesmo.push(i.nome); });
    if (mesmo.length) h += '<p class="an-aviso">Tem <b>' + esc(mesmo.join(', ')) + '</b> dos dois lados.</p>';
    // v8.8.0: Dou primeiro, Recebo depois (igual ao Avaliar, Sniper e Diário).
    if (notaAlvo(r)) h += '<p class="an-alvo-nota">' + esc(notaAlvo(r)) + '</p>';
    h += ladoCartao('dou', 'Dou', g.dou, g.robuxDou || 0, sugerida(r));
    h += ladoCartao('rec', 'Recebo', g.rec, robux);
    // v8.10.1 (A2/E2): já aberto: "✓ Aberta" (o menu tem "Abrir de novo" e "Desmarcar").
    h += jaAbri(r) ? botaoFeito(r, '') : botaoTrade(r, '');
    // B2: o "Fechar" grande saiu daqui (agora é o "⌃ Fechar" do topo).
    return h + '</div>';
  }
  // B2: bloco da % do cartão aberto (mesmas cores e textos do ganHtml).
  function blocoB2(r, g, dif, nb) {
    if (longe(r)) {
      return '<div class="an-b2 longe"><span class="an-b2-pc"><b class="an-lg-t">Ainda não alcança</b>' +
        '<span class="an-lg-p">' + pctTxt(g.pct, r.tipo) + ' se ele aceitasse</span></span>' + nb + '</div>';
    }
    var p = g.pct;
    var tit = g.v && g.v.titulo ? g.v.titulo : '';
    var num = p == null ? '—' : p > 0.049 ? '+' + fmtPct(p) : p < -0.049 ? '−' + fmtPct(-p) : fmtPct(0);
    var tipo = p == null || (p <= 0.049 && p >= -0.049) ? ' zero' : p < 0 ? ' pago' : '';
    return '<div class="an-b2' + tipo + '" data-cor="' + corVeredito(g.v) + '">' +
      '<span class="an-b2-pc" role="img" aria-label="' + esc(pctTxt(p, r.tipo) + (tit ? ', ' + tit : '')) + '">' +
      '<b class="gx">' + num + '</b><span>' + esc(tit) + (dif ? (tit ? ' · ' : '') + dif : '') + '</span></span>' + nb + '</div>';
  }
  // v8.28.1: "Fechar" no fim do cartão aberto (antes era preciso rolar até o topo).
  function botaoFechar() {
    return '<button type="button" class="btn sec an-fechar" data-fechar="1">Fechar</button>';
  }
  // v7.8: "Abrir trade" com a chave do anúncio (o toque marca "já abri" por
  // PA.jaAbriDias dias; ver abrirTrade). O href fica para o caso de a página não
  // pegar o toque.
  function botaoTrade(r, classe) {
    var ad = r.ad;
    COLAS[estado.chaves[ad[0]] || chaveAnuncio(ad)] = r;
    return '<a class="btn an-trade' + (classe ? ' ' + classe : '') + '" href="https://www.roblox.com/users/' + ad[2] + '/trade"' +
      ' data-abrir="' + esc(estado.chaves[ad[0]] || chaveAnuncio(ad)) + '" data-u="' + esc(ad[2]) + '">Abrir trade</a>';
  }
  // v7.8 (G1): sublista do grupo, no lugar do cartão: cada pessoa (nome e há
  // quanto tempo, com "já abri" se já abriu) e o próprio "Abrir trade".
  // v7.9.4 (G1): antes das pessoas, a tabela dos itens (Dou e Recebo, uma linha
  // por item, o toque abre a tela do item); o bloquinho da linha some ao abrir.
  function sublista(L) {
    var r0 = L.rs[0];
    var g = primeiro(r0);
    var robux = g === r0 ? r0.robux : 0;
    var itens = (notaAlvo(r0) ? '<p class="an-alvo-nota">' + esc(notaAlvo(r0)) + '</p>' : '') +
      '<div class="an-gi">' + ladoCartao('dou', 'Dou', g.dou, g.robuxDou || 0, sugerida(r0)) + ladoCartao('rec', 'Recebo', g.rec, robux) + '</div>';
    // v8.7.0: quem já foi aberto vai para o FIM; as pessoas novas ficam em cima
    // (dentro de cada parte, a ordem de sempre: da mais recente para a mais antiga).
    // v8.11.1 (pedido do Rafael): a ordem é tirada quando o grupo ABRE e fica
    // parada enquanto ele está aberto (quem você abre agora fica no lugar); só
    // ao fechar e abrir de novo os já abertos vão para o fim. Gente nova que
    // chegar com o grupo aberto entra em cima.
    var ordem;
    var og = estado.ordemGrupo;
    if (og && og.id === L.id) {
      var pos = {};
      og.ids.forEach(function (id, n) { pos[id] = n; });
      var chegou = L.rs.filter(function (r) { return !(r.ad[0] in pos); });
      var ficou = L.rs.filter(function (r) { return r.ad[0] in pos; })
        .sort(function (a, b) { return pos[a.ad[0]] - pos[b.ad[0]]; });
      ordem = chegou.concat(ficou);
    } else {
      var novas = L.rs.filter(function (r) { return !jaAbri(r); });
      var abertas = L.rs.filter(jaAbri);
      ordem = novas.concat(abertas);
    }
    estado.ordemGrupo = { id: L.id, ids: ordem.map(function (r) { return r.ad[0]; }) };
    return '<div class="an-cd">' + itens + '<div class="an-cl">' + ordem.map(function (r) {
      var ad = r.ad;
      // v8.10.1 (A2): quem já abriu fica apagado, sem selo nem "Desmarcar" na linha.
      var feita = jaAbri(r);
      return '<div class="an-sp' + (feita ? ' an-ab' : '') + '"><span class="t"><b>' + esc(ad[3] || 'Jogador ' + ad[2]) + '</b>' +
        '<small>' + haQuanto(ad[1]) + '</small></span>' +
        (feita ? botaoFeito(r, 'an-mini') : botaoTrade(r, 'an-mini')) + '</div>';
    }).join('') + '</div>' + botaoFechar() + '</div>';
  }
  // Etiqueta da linha: a forma da trade do SEU ponto de vista (a tag do dono fica
  // na nota do cartão). Azul = pede seus itens; cinza = combinação sugerida.
  // v7.4: texto da v6.21 ("seu upgrade"); a cor roxa/laranja fica só no Plano.
  function etiqueta(r) {
    if (!r.rec.length) return 'por Robux';
    if (r.tipo === 'upgrade') return 'seu upgrade';
    if (r.tipo === 'downgrade') return 'seu downgrade';
    return 'sidegrade';
  }
  function etiquetaHtml(r) {
    var c = r.tipo === 'upgrade' ? 'f-up' : r.tipo === 'downgrade' ? 'f-down' : '';
    return '<span class="' + c + '">' + esc(etiqueta(r)) + '</span>';
  }
  // Linha curta: jogador, etiqueta do tipo, tempo, miniaturas dos dois lados e a %.
  // O toque abre/fecha o cartão completo logo abaixo.
  // v6.16: com dois degraus, a linha mostra a faixa em números inteiros
  // ("-2 a -8%"); o veredito ao lado é o do teto/mínimo (r.v).
  // v7.7: só a aba Plano usa (a aba Anúncios mostra só a Abertura).
  function pctLinha(r) {
    var d = r.degraus;
    if (!d || d.length < 2) return pctTxt(r.pct, r.tipo);
    function n(p) {
      var x = Math.round(p);
      return (x > 0 ? '+' : '') + (x === 0 ? 0 : x);
    }
    return n(d[0].pct) + ' a ' + n(d[1].pct) + '%';
  }
  // v7.7 (protótipo final L3 + D3): linha fechada. Em cima, o jogador (com a
  // etiqueta da forma e o tempo embaixo), a % e o veredito da ABERTURA e o ›.
  // Embaixo, Dou | Recebo lado a lado, cada um com o total no topo e as fotos
  // de 34 px com as vendas/dia embaixo (cor da régua) e o sinal de risco.
  // O Dou da sugestão continua tracejado. O toque abre o cartão logo abaixo.
  // v8.30 (protótipo P2 "Mosaico"): um lado do mosaico da linha fechada. Rótulo e
  // total no topo, fotos grandes (1 item = foto grande + nome) com o giro embaixo e
  // o sinal de risco; Robux que você dá viram a pílula "+ N"; os que recebe, uma ficha.
  function ladoMo(lado, rotulo, itens, robux, total, sug) {
    var moeda = robux && lado === 'rec';
    var n = itens.length + (moeda ? 1 : 0);
    var fotos = itens.map(function (i) {
      return '<span class="an-mo-it">' + fotoRisco(i, lado) +
        '<span class="an-gv ' + (corGiro(i) || 'sem') + '">' + esc(giroCurto(i)) + '</span></span>';
    }).join('');
    if (moeda) {
      fotos += '<span class="an-mo-it"><span class="an-ft"><span class="thumb an-rbx2">' + window.TH_RBX + '</span></span>' +
        '<span class="an-gv cin">' + fmtNum(robux) + '</span></span>';
    }
    return '<span class="an-mo-l ' + lado + ' n' + Math.min(n, 3) + (sug ? ' sug' : '') + '">' +
      '<span class="an-mo-q">' + rotulo + (sug ? ' · sugerido' : '') + '</span><b class="an-mo-t">' + fmtNum(total.value) + '</b>' +
      '<span class="an-mo-f">' + fotos + '</span>' +
      (n === 1 && itens.length ? '<span class="an-mo-nm">' + esc(itens[0].nome) + '</span>' : '') +
      (robux && lado === 'dou' ? '<span class="an-mo-mais">' + window.TH_RBX + '+ ' + fmtNum(robux) + '</span>' : '') + '</span>';
  }
  // v8.30: bloco da % (verde = ganho, rosa = pago/perco, neutro = igual) com o
  // veredito; "Ainda não alcança" fica tracejado. dif = "+183 value" (cartão aberto).
  function ganHtml(r, g, dif, extra) {
    var cls = 'an-gan' + (extra ? ' ' + extra : '');
    if (longe(r)) {
      return '<span class="' + cls + ' longe"><b class="an-lg-t">Ainda não alcança</b><span class="an-lg-p">' + pctTxt(g.pct, r.tipo) + ' se ele aceitasse</span></span>';
    }
    var p = g.pct;
    var tit = g.v && g.v.titulo ? g.v.titulo : '';
    var num = p == null ? '—' : p > 0.049 ? '+' + fmtPct(p) : p < -0.049 ? '−' + fmtPct(-p) : fmtPct(0);
    var palavra = p == null ? '' : p > 0.049 ? 'ganho' : p < -0.049 ? (r.tipo === 'upgrade' ? 'pago' : 'perco') : 'igual';
    var tipo = p == null || (p <= 0.049 && p >= -0.049) ? ' zero' : p < 0 ? ' pago' : '';
    return '<span class="' + cls + tipo + '" data-cor="' + corVeredito(g.v) + '" role="img" aria-label="' + esc(pctTxt(p, r.tipo) + (tit ? ', ' + tit : '')) + '">' +
      '<b class="an-gan-n gx">' + num + '</b><span class="an-gan-v"><small>' + palavra + '</small>' + esc(tit) + (dif ? (tit ? ' · ' : '') + dif : '') + '</span></span>';
  }
  // v7.8: L = linha de agrupar() (uma pessoa ou um grupo de trades iguais).
  // Grupo: "N pessoas" no lugar do nome e a sublista no lugar do cartão.
  // Alvo no Recebo: a mira antes do nome. "já abri" ao lado do nome (A2: a linha
  // fica apagada; no grupo, só quando todas as pessoas foram abertas).
  // v8.0.1: o "postou N×" saiu (a repostagem continua juntada numa linha só).
  // v7.9.4: faixa do veredito (ícone de selo) e bonequinhos do grupo (até 4,
  // cores diferentes, sobrepostos, sem contador).
  var CORES_AV = [['#3ff2e0', '#0b3b40'], ['#9cc8ff', '#14315c'], ['#ff9cc6', '#5a1734'], ['#c9a8ff', '#2e1a5c']];
  function bonequinhos(n) {
    var h = '';
    for (var k = 0; k < Math.min(4, n); k++) {
      var c = CORES_AV[k];
      h += '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="' + c[0] + '"/>' +
        '<rect x="8" y="5" width="8" height="7.5" rx="1.8" fill="' + c[1] + '"/><rect x="6" y="13.5" width="12" height="11" rx="2.2" fill="' + c[1] + '"/>' +
        '<rect x="9.7" y="7.6" width="1.5" height="1.7" rx=".5" fill="' + c[0] + '"/><rect x="12.8" y="7.6" width="1.5" height="1.7" rx=".5" fill="' + c[0] + '"/></svg>';
    }
    return '<span class="an-av">' + h + '</span>';
  }
  function jaAbriLinha(L) {
    return L.rs.every(jaAbri);
  }
  // A2: a marca "já abri" mais recente da linha (a do anúncio e a dos irmãos).
  function quandoAbri(L) {
    var t = 0;
    L.rs.forEach(function (r) {
      var ks = [chaveDe(r)];
      (r.irmas || []).forEach(function (id) { if (estado.chaves[id]) ks.push(estado.chaves[id]); });
      ks.forEach(function (x) { if (ABERTOS[x] > t) t = ABERTOS[x]; });
    });
    return t;
  }
  // A2 (17/12, protótipo anuncio-compacto): linha já aberta e fechada. Em cima, o
  // nome e "✓ Aberta há N min"; embaixo, as miniaturas em cinza (Dou → Recebo) e a %
  // só com contorno. O toque abre o cartão (o "✓ Aberta" com o menu fica lá dentro).
  function linhaJa(L, k, r, g, robux) {
    var ad = r.ad;
    var nome = L.grupo ? L.rs.length + ' pessoas' : ad[3] || 'Jogador ' + ad[2];
    var t = quandoAbri(L);
    var p = g.pct;
    var num = p == null ? '—' : p > 0.049 ? '+' + fmtPct(p) : p < -0.049 ? '−' + fmtPct(-p) : fmtPct(0);
    var cor = longe(r) || p == null || (p <= 0.049 && p >= -0.049) ? ' zero' : p < 0 ? ' pago' : '';
    var rbx = '<span class="thumb an-rbx2">' + window.TH_RBX + '</span>';
    function fotos(itens) { return itens.map(function (i) { return miniatura(i.id); }).join(''); }
    return (
      '<div class="an-it ja an-ja2">' +
      '<button type="button" class="an-lx an-j2" data-k="' + k + '" aria-expanded="false">' +
      '<span class="an-j2-l1"><b>' + esc(nome) + '</b>' + (temAlvo(r) ? '<span class="an-selo-alvo">Alvo</span>' : '') +
      '<span class="an-j2-ok">✓ Aberta' + (t ? ' ' + haQuanto(t) : '') + '</span><span class="an-chev">›</span></span>' +
      (r.velho ? '<span class="an-velho">' + esc(r.velho) + '</span>' : '') +
      '<span class="an-j2-l2">' + fotos(g.dou) + (g.robuxDou ? rbx : '') + '<span class="an-j2-s">→</span>' +
      fotos(g.rec) + (robux ? rbx : '') +
      '<span class="an-j2-pc' + cor + '" aria-label="' + esc(pctTxt(p, r.tipo)) + '">' + num + '</span></span>' +
      (notaAlvo(r) ? '<span class="an-alvo-nota">' + esc(notaAlvo(r)) + '</span>' : '') + '</button></div>'
    );
  }
  function linha(L, k) {
    var r = L.rs[0];
    var ad = r.ad;
    var aberto = estado.aberto === L.id;
    var sug = sugerida(r);
    var g = primeiro(r);
    var robux = g === r ? r.robux : 0;
    var ja = jaAbriLinha(L);
    var nome = L.grupo ? L.rs.length + ' pessoas' : ad[3] || 'Jogador ' + ad[2];
    var nomeHtml = '<b>' + esc(nome) + '</b>';
    if (L.grupo) nomeHtml = '<span class="an-pn">' + bonequinhos(L.rs.length) + nomeHtml + '</span>';
    // v8.0 (G1): em cima, o jogador, a forma e o tempo; logo embaixo, a % GRIFADA
    // na cor do veredito e o veredito escrito ao lado (a faixa colorida saiu).
    // v8.30: etiqueta colorida pela forma (rosa upgrade, verde downgrade); a
    // combinação sugerida pelo app fica tracejada.
    var etqCls = sug ? 'sug' : r.tipo === 'upgrade' ? 'seus e-up' : r.tipo === 'downgrade' ? 'seus e-down' : 'seus e-side';
    // v8.0.1 (T1): o topo numa linha só (nome com "…", etiqueta, tempo e a seta).
    // (A1): aberto (uma pessoa), o topo fica só com essa linha; a %, o veredito e
    // os itens aparecem uma vez, no detalhe embaixo. No grupo aberto, a % fica
    // na linha (a sublista não tem %) e só as fotos saem.
    // v8.0.1: o "postou N×" saiu do tempo.
    var soTopo = aberto && !L.grupo;
    // A2 (17/12, protótipo anuncio-compacto): já aberto e fechado = cartão baixo.
    if (ja && !aberto) return linhaJa(L, k, r, g, robux);
    // B2 (17/12): aberto, o "›" vira "⌃ Fechar" de 44px no topo (data-fechar: fecha e
    // rola até a linha). É span porque mora dentro do botão da linha.
    var fim = aberto ? '<span class="an-x" data-fechar="1" role="button" aria-label="Fechar">⌃ Fechar</span>' : '<span class="an-chev">›</span>';
    return (
      '<div class="an-it' + (aberto ? ' aberto' : '') + (ja ? ' ja' : '') + '">' +
      '<button type="button" class="an-lx" data-k="' + k + '" aria-expanded="' + aberto + '">' +
      '<span class="an-lx-top"><span class="an-lx-q"><span class="an-lx-n">' + (temAlvo(r) ? miraHtml('') : '') +
      nomeHtml + (temAlvo(r) ? '<span class="an-selo-alvo">Alvo</span>' : '') + (ja ? '<span class="an-ja">Aberta</span>' : '') + '</span>' +
      '<span class="an-lx-s"><span class="an-etq ' + etqCls + '">' + esc(etiqueta(r)) + '</span>' +
      (soTopo ? '' : '<span class="an-tempo">' + haQuanto(L.quando) + '</span>') + '</span></span>' +
      fim + '</span>' +
      (r.velho ? '<span class="an-velho">' + esc(r.velho) + '</span>' : '') +
      // v8.30 (P2 "Mosaico"): fechado = seu lado grande à esquerda, o Recebo à
      // direita e o bloco da % embaixo dele; grupo aberto = só o bloco da %.
      (soTopo ? '' : aberto ? '<span class="an-mo so-gan">' + ganHtml(r, g, '') + '</span>' :
      '<span class="an-mo">' + ladoMo('dou', 'Dou', g.dou, g.robuxDou || 0, g.td, sug) + ladoMo('rec', 'Recebo', g.rec, robux, g.tr, false) +
      ganHtml(r, g, '') + '</span>') +
      (!aberto && notaAlvo(r) ? '<span class="an-alvo-nota">' + esc(notaAlvo(r)) + '</span>' : '') + '</button>' +
      (aberto ? (L.grupo ? sublista(L) : detalhe(r)) : '') + '</div>'
    );
  }
  function nomeDoItem(id) {
    var l = AN.porAsset[id];
    return l && l[0] ? l[0].nome : '';
  }
  function desenharFiltro() {
    // v8.26 (AN-3): os dois filtros moram na folha única "Filtrar" (#af-folha).
    // Com algum item desmarcado, o botão Filtrar mostra "2 de 3 para dar".
    var nTodos = distintos(AN.todosOrdenados).length;
    var nUsa = distintos(AN.meusOrdenados).length;
    // v8.0.2 (H3): a Ordem fica à vista, em texto ("Ordem: Maior ganho ▾").
    $('an-ordem').setAttribute('aria-label', 'Ordem: ' + NOMES_ORDEM[estado.ordem] + '. Trocar a ordem');
    // v8.30 (P2): Ordem e Filtrar viram blocos (ícone redondo, rótulo pequeno e o valor).
    $('an-ordem').innerHTML = '<span class="an-sb-ic">' + (PA.ic ? PA.ic.ordem : '') + '</span><span class="an-sb-t"><small>Ordem</small><b>' +
      esc(NOMES_ORDEM[estado.ordem]) + ' <span class="v" aria-hidden="true">▾</span></b></span>';
    // v8.0.2 (H3): o botão Filtrar diz o que está ativo (item e/ou "2 de 3 para dar").
    var ativos = [];
    if (estado.item && AN.porAsset[estado.item]) ativos.push(AN.porAsset[estado.item][0].nome);
    if (nUsa < nTodos) ativos.push(nUsa + ' de ' + nTodos + ' para dar');
    var bf = $('an-filtrar');
    bf.className = 'an-filtrar' + (ativos.length ? ' on' : '');
    bf.setAttribute('aria-label', 'Filtrar' + (ativos.length ? ': ' + ativos.join(', ') : ''));
    bf.innerHTML = '<span class="an-sb-ic">' + (PA.ic ? PA.ic.cubo : '') + '</span><span class="an-sb-t"><small>Filtrar</small>' +
      '<b class="t">' + (ativos.length ? esc(ativos.join(' · ')) : 'Sem filtro') + ' <span class="v" aria-hidden="true">▾</span></b></span>';
    // v6.8: forma, com quantos anúncios cada uma tem (já com o filtro do item).
    var fs = document.querySelectorAll('#an-forma button');
    for (var k = 0; k < fs.length; k++) {
      var f = fs[k].getAttribute('data-f');
      fs[k].classList.toggle('on', f === estado.forma);
      // v7.8: conta as linhas (sem repetidos e com as trades iguais juntas).
      fs[k].querySelector('small').textContent = estado.carregou ? estado.grupos[f].length : '';
    }
  }
  // Variação de 24h com a seta (↗ sobe, ↘ cai) e a classe da cor (Perfil, v8.0).
  function movTxt(p) {
    // v8.8.0: o mesmo símbolo do topo do Perfil (▲/▼).
    // v8.22 (GL-2): "▲ 2,1%" (seta + número sem sinal); abaixo de 0,05% fica vazio (sem selo).
    var x = Math.abs(p);
    if (!(x >= 0.05)) return '';
    return (p > 0 ? '▲ ' : '▼ ') + x.toFixed(1).replace('.', ',') + '%';
  }
  function movCls(p) {
    return !(Math.abs(p) >= 0.05) ? '' : p > 0 ? 'pos' : 'neg';
  }
  function desenharLista() {
    estado.adiado = false;
    fecharMenuAberta();
    // v7.8: a lista vem em linhas (sem repetidos e com as trades iguais juntas).
    var lista = estado.linhas;
    estado.mostrados = [];
    estado.linhasMostradas = [];
    // v7.9 (AN-8): antes da 1ª busca, uma frase que diz o que fazer (era "—").
    if (!estado.carregou) {
      $('an-lista').innerHTML = estado.carregando
        ? '<div class="an-grupo an-esq" aria-hidden="true"><i></i><i></i><i></i></div>'.repeat(3)
        : '<p class="vazio">Ainda sem anúncios. Toque em ↻ para buscar.</p>';
      return;
    }
    if (!lista.length) {
      var msg;
      if (estado.forma !== 'todos') {
        msg = 'Nenhum anúncio de ' + FORMAS[estado.forma].toLowerCase() +
          (estado.item ? ' com ' + esc(nomeDoItem(estado.item)) : '') + ' agora.';
      } else {
        msg = estado.item
          ? 'Nenhum anúncio serve para ' + esc(nomeDoItem(estado.item)) + ' agora.'
          : 'Nenhum anúncio com vantagem para você agora.';
      }
      $('an-lista').innerHTML = '<p class="vazio">' + msg + '</p>' + avisoTempo();
      return;
    }
    // v7.8: as linhas com alvo entram primeiro no limite da lista (não ficam de fora).
    // v8.16: depois dos alvos entram as linhas que pedem item seu (pedeMeu).
    // v8.24: entre os alvos, os que o seu lado alcança vêm antes.
    estado.linhasMostradas = lista.filter(function (L) { return temAlvo(L.rs[0]); })
      .sort(function (a, b) { return (a.rs[0].falta ? 1 : 0) - (b.rs[0].falta ? 1 : 0); })
      .concat(lista.filter(function (L) { return !temAlvo(L.rs[0]) && pedeMeuL(L); }))
      .concat(lista.filter(function (L) { return !temAlvo(L.rs[0]) && !pedeMeuL(L); })).slice(0, (PA.maxLista || 40) + (estado.extra || 0));
    estado.linhasMostradas.forEach(function (L) { L.rs.forEach(function (r) { estado.mostrados.push(r); }); });
    // v6.13: antes de desenhar, pede as vendas que faltam (já saem com "…").
    pedirVendasAn();
    // v7.7 (protótipo R4): três partes, cada uma na ordem do chip Ordem.
    // "Itens bons" em cima; "Buscando…" (item do Recebo ainda sem vendas; esvazia
    // sozinha quando elas chegam); "Outros" (item vermelho no Recebo), fechado.
    // v7.8 (T1): a parte "Alvos" vem antes de todas, com as trades que têm um alvo
    // no Recebo; o alvo ganha da régua (não vai para Outros nem fica em Buscando…).
    // (A2): dentro de cada parte, as linhas "já abri" descem para o fim.
    // v8.16: "Pedem seus itens" (o anúncio pede item seu e a trade exata passou) vem
    // logo depois dos Alvos e antes de "Itens bons"; se houver item vermelho no
    // Recebo, segue a régua de giro e vai para "Outros".
    var partes = { alvos: [], pedem: [], bons: [], busca: [], outros: [] };
    var ja = { alvos: [], pedem: [], bons: [], busca: [], outros: [] };
    estado.linhasMostradas.forEach(function (L, k) {
      var p = temAlvo(L.rs[0]) ? 'alvos' : parteDe(L.rs[0]);
      if (pedeMeuL(L) && p !== 'alvos' && p !== 'outros') p = 'pedem';
      // v7.9.7: a linha em que você tocou "Abrir trade" fica no lugar enquanto o
      // cartão estiver aberto; desce só quando você fecha (ou abre outro cartão).
      var segura = L.id === estado.segura && estado.aberto === L.id;
      // A2 (17/12): .c = já aberto e fechado (cartão baixo tracejado, ver linhaJa).
      var c = jaAbriLinha(L) && estado.aberto !== L.id;
      (jaAbriLinha(L) && !segura ? ja : partes)[p].push({ h: linha(L, k), c: c });
    });
    Object.keys(partes).forEach(function (p) { partes[p] = partes[p].concat(ja[p]); });
    // v8.30 (P2): cada parte com o ícone redondo colorido antes do título.
    var ICP = {
      alvos: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.4" class="ch"/>',
      pedem: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
      bons: '<path d="M12 20V6M5.5 12 12 5.5l6.5 6.5"/>',
      busca: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>',
      outros: '<path d="M12 4v14M5.5 12l6.5 6.5 6.5-6.5"/>',
    };
    function cab(titulo, info, p) {
      return '<div class="an-parte"><span class="an-pic ' + p + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICP[p] + '</svg></span><h2>' + titulo + '</h2><span>' + info + '</span></div>';
    }
    function qtd(n) { return n + (n === 1 ? ' anúncio' : ' anúncios'); }
    // v7.9.5: cada anúncio na sua própria caixa (.an-grupo), com vão entre elas.
    function soltos(lista) {
      return '<div class="an-soltos">' + lista.map(function (x) { return '<div class="an-grupo' + (x.c ? ' an-ja2g' : '') + '">' + x.h + '</div>'; }).join('') + '</div>';
    }
    var h = '';
    if (partes.alvos.length) h += cab('Alvos', qtd(partes.alvos.length), 'alvos') + soltos(partes.alvos);
    if (partes.pedem.length) h += cab('Pedem seus itens', qtd(partes.pedem.length), 'pedem') + soltos(partes.pedem);
    if (partes.bons.length) h += cab('Boas para você', qtd(partes.bons.length), 'bons') + soltos(partes.bons);
    if (partes.busca.length) h += cab('Conferindo vendas', qtd(partes.busca.length) + ' sem vendas ainda', 'busca') + soltos(partes.busca);
    if (partes.outros.length) {
      h += cab('Outros', qtd(partes.outros.length) + ' com item vermelho no Recebo', 'outros') +
        '<div class="an-grupo"><button type="button" class="an-r4" id="an-outros" aria-expanded="' + estado.outros + '">' +
        '<span>' + (estado.outros ? 'Esconder' : 'Mostrar') + '</span><span class="an-chev">›</span></button>' +
        (estado.outros ? '<div class="an-r4-l">' + partes.outros.map(function (x) { return x.h; }).join('') + '</div>' : '') + '</div>';
    }
    // v7.9 (AN-8): o corte ganhou "Ver mais" (mais um lote do mesmo tamanho).
    if (lista.length > estado.linhasMostradas.length) {
      h += '<div class="an-vermais"><p>Mostrando ' + estado.linhasMostradas.length + ' de ' + lista.length + '</p>' +
        '<button type="button" class="btn sec" id="an-vermais">Ver mais</button></div>';
    }
    $('an-lista').innerHTML = h + avisoTempo();
  }
  // v8.16: linha discreta quando o prazo de 6 s cortou anúncios sem pedido seu.
  function avisoTempo() {
    var n = estado.diag && estado.diag.semTempo;
    return n ? '<div class="an-vermais"><p>' + n + (n === 1 ? ' anúncio não analisado' : ' anúncios não analisados') + ' por tempo</p></div>' : '';
  }
  function desenharStatus() {
    var res = estado.res;
    var info;
    var hh = '';
    if (estado.carregando) info = 'Buscando anúncios…';
    else if (!res) info = 'Os anúncios são buscados quando você abre esta aba.';
    else {
      // v7.8: sem contar as repostagens da mesma pessoa (B · sem repetidos).
      // v7.9 (AN-1): a hora vai para o lado do ↻ ("Busca das 14:30").
      // v8.0.2 (H3): o total fica pequeno, embaixo da hora ("713 anúncios · 2h").
      info = fmtNum(estado.carregou ? estado.unicos : (res.lista || []).length) + ' anúncios · ' + PA.horas + 'h';
      if (res.buscadoEm) hh = 'Busca das ' + hora(res.buscadoEm);
      if (estado.manual && res.origem === 'guardados' && res.liberaEm) info += ' · nova busca às ' + hora(res.liberaEm);
    }
    $('an-info').textContent = info;
    $('an-hora').textContent = hh;
    $('an-hora').classList.toggle('oculto', !hh);
    // v7.4: a hora da busca fica só nesta linha. v7.9 (AN-1): o título dos
    // Anúncios fica sem hora (html.js, metaHora), para não haver duas horas.
    window.thHoraAnuncios = '';
    $('an-atualizar').disabled = estado.carregando;
    $('an-atualizar').classList.toggle('buscando', estado.carregando);
    var erro = res && res.erro;
    $('an-erro').classList.toggle('oculto', !erro);
    if (erro) {
      // v7.9 (ES-3): frase simples + o que fazer; o erro técnico fica no Diagnóstico.
      $('an-erro').textContent = 'Não deu para buscar anúncios novos agora.' +
        ((res.lista || []).length ? ' Mostrando os guardados.' : '') + ' Toque em ↻ para tentar de novo.';
    }
  }
  function desenharDiag() {
    var el = $('diag-anuncios');
    if (!el) return;
    var res = estado.res;
    if (!res) {
      el.textContent = 'Anúncios: ainda não buscados nesta abertura.';
      return;
    }
    var L = [];
    L.push('Anúncios: origem ' + res.origem + ' · guardados ' + (res.lista || []).length +
      (res.buscadoEm ? ' · busca ' + hora(res.buscadoEm) : '') + (res.erro ? ' · erro: ' + res.erro : ''));
    var lt = res.leitura;
    if (lt) {
      L.push('Última leitura (' + hora(lt.em) + '): recebidos ' + lt.recebidos + ', lidos ' + lt.lidos + ', novos ' + lt.novos +
        (Object.keys(lt.descartes || {}).length ? ', descartes ' + JSON.stringify(lt.descartes) : ''));
      if (lt.resto) L.push('Resto da resposta: ' + lt.resto);
    }
    var dg = estado.diag;
    if (dg) {
      var tg = Object.keys(dg.contTags).sort(function (x, y) { return dg.contTags[y] - dg.contTags[x]; });
      L.push('Tags vistas: ' + (tg.length ? tg.map(function (t) { return t + ' ' + dg.contTags[t]; }).join(' · ') : 'nenhuma'));
      L.push('Análise: ' + estado.formas.todos.length + ' em Todos (' + dg.nItens + ' pedem seus itens, ' + dg.nTags + ' por tag)' +
        ' · seu upgrade ' + estado.formas.upgrade.length + ' · seu downgrade ' + estado.formas.downgrade.length +
        ' (' + dg.nRefeitos + ' refeitos na outra forma) · forma ' + estado.forma +
        (estado.item ? ' · filtro ' + nomeDoItem(estado.item) + ' (' + dg.foraDoFiltro + ' não pedem o item)' : '') +
        ' · Meus itens: ' + AN.meus.length + ' de ' + AN.todosOrdenados.length +
        ', em ' + dg.ms + ' ms · ordem ' + estado.ordem + ' · seus itens livres: ' + AN.meus.length);
      // v7.8: repetidos, grupos, alvos e "já abri".
      var nGrupos = estado.grupos.todos.filter(function (x) { return x.grupo; }).length;
      L.push('v7.8: ' + (dg.repetidos || 0) + ' repostagens juntadas · ' + estado.grupos.todos.length + ' linhas em Todos (' + nGrupos +
        ' grupos de trades iguais) · ' + ALVOS.length + ' alvos · ' + Object.keys(ABERTOS).length + ' "já abri"');
      var ds = Object.keys(dg.descartes).sort(function (x, y) { return dg.descartes[y] - dg.descartes[x]; });
      if (ds.length) L.push('Fora da lista: ' + ds.map(function (d) { return d + ' ' + dg.descartes[d]; }).join(' · '));
    }
    if (lt && lt.amostra) L.push('Amostra bruta: ' + lt.amostra);
    el.textContent = L.join('\n');
  }
  function pedirMiniaturas(ids) {
    if (!window.thPedirMiniaturas || !ids.length) return;
    try { window.thPedirMiniaturas(ids); } catch (e) {}
  }
  function desenhar() {
    desenharStatus();
    desenharFiltro();
    desenharLista();
    // v8.0: o conselho de cada item do Perfil (refeito se mudou a conta ou o inventário).
    desenharConselhos();
    desenharDiag();
    var ids = [];
    estado.mostrados.forEach(function (r) {
      itensDe(r).forEach(function (i) { ids.push(i.id); });
    });
    if (estado.item) ids.push(estado.item);
    pedirMiniaturas(ids);
  }

  // ---------- Busca pela ponte (página -> Scriptable -> página) ----------
  function pedir(manual) {
    if (estado.carregando) return;
    estado.carregando = true;
    estado.manual = !!manual;
    desenhar();
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = P.ponte + 'anuncios?' + (manual ? 'm=1&' : '') + 't=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    clearTimeout(estado.timer);
    estado.timer = setTimeout(function () {
      if (!estado.carregando) return;
      estado.carregando = false;
      estado.res = estado.res || { lista: [], origem: 'falhou' };
      estado.res.erro = 'sem resposta do Scriptable';
      desenhar();
      avisarPlano();
    }, 120000);
  }
  window.receberAnuncios = function (res) {
    clearTimeout(estado.timer);
    estado.carregando = false;
    estado.carregou = true;
    estado.res = res || { lista: [], origem: 'falhou', erro: 'resposta vazia' };
    estado.velhoUsados = 0;
    estado.velhoBusca = (estado.velhoBusca || 0) + 1;
    processar();
    // v8.29: o ↻ sempre diz o que aconteceu.
    if (estado.manual) {
      var r = estado.res, lt = r.leitura;
      if (r.erro) toastAn('Não deu para buscar agora');
      else if (r.origem === 'rede') toastAn(lt && lt.novos ? lt.novos + (lt.novos === 1 ? ' anúncio novo' : ' anúncios novos') : 'Atualizado · nada novo');
      else toastAn('Acabou de atualizar · tente às ' + hora(r.liberaEm));
    }
    // FX-2: na 1ª busca da abertura, o último cartão aberto volta no lugar.
    try { restaurarUltimo(); } catch (e) {}
  };
  window.thAbrirAnuncios = function () {
    if (!estado.carregou && !estado.carregando) pedir(false);
  };
  window.thAoReceberMiniaturas = function () {
    if (estado.carregou) desenhar();
    else desenharFiltro();
    avisarPlano();
    if (!$('af-folha').classList.contains('oculto')) { desenharFolha(); desenharMeus(); }
    // v7.8: tela Alvos e a busca dela.
    if (alvosAberta()) desenharAlvos();
    if (!$('alb-folha').classList.contains('oculto')) listarBuscaAlvos();
  };

  // ---------- v8.24: aba Plano (plano.js) ----------
  // O Plano mora noutro arquivo: daqui ele usa o analisador, as vendas/dia (a
  // mesma fila e o mesmo cache) e a análise dos anúncios, por window.thAN.
  function avisarPlano() {
    if (window.thPlanoMudou) window.thPlanoMudou();
  }
  function pedirLinhas(ids) {
    var novos = ids.filter(function (id) { return !vendasAn.pedidosPor[id]; });
    if (!novos.length) return;
    novos.forEach(function (id) { vendasAn.pedidosPor[id] = 1; vendasAn.pendentes[id] = 1; });
    var tam = Math.max(1, (P.maxItens || 4) * 2);
    for (var j = 0; j < novos.length; j += tam) {
      (function (p, n) {
        setTimeout(function () {
          var f = document.createElement('iframe');
          f.style.display = 'none';
          f.src = P.ponte + 'linhas?ids=' + p.join(',') + '&t=' + Date.now() + n;
          document.body.appendChild(f);
          setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
        }, n * 400);
      })(novos.slice(j, j + tam), j / tam);
    }
    // Sem resposta (fila ocupada ou Rolimon's pausado): tira os "…".
    setTimeout(function () {
      novos.forEach(function (id) { delete vendasAn.pendentes[id]; });
      avisarPlano();
    }, 240000 + novos.length * 3000);
  }
  window.thAN = {
    AN: AN, P: P, PA: PA, estado: estado, esc: esc, miniatura: miniatura, vendas: vendasDe,
    linha: function (id) { return LN[id]; },
    pendente: function (id) { return !!vendasAn.pendentes[id]; },
    jaPedido: function (id) { return !!vendasAn.pedidosPor[id]; },
    pedirLinhas: pedirLinhas, pedirMiniaturas: pedirMiniaturas, primeiro: primeiro, parte: parteDe,
    jaAbri: jaAbri, chaveDe: chaveDe, abrirTrade: abrirTrade, abrirItem: abrirItem, temAlvo: temAlvo, notaAlvo: notaAlvo,
    // Mesma busca da aba Anúncios; se já falhou, não insiste sozinha.
    buscarAnuncios: function () {
      if (!estado.carregou && !estado.carregando && !(estado.res && estado.res.erro)) pedir(false);
    },
  };

  // ---------- v7.8: alvos (protótipo M3: botão na tela do item + tela "Alvos") ----------
  // window.thAlvos é usado pela tela do item (cartao.js). Toda mudança grava no
  // iPhone (ponte 'alvos') e redesenha a lista e a tela Alvos.
  function aoMudarAlvos() {
    gravarAlvos();
    // v8.24: alvo novo muda a análise (entra a conta do alvo), não só o desenho.
    if (estado.carregou) processar();
    if (alvosAberta()) desenharAlvos();
  }
  // v8.24: Robux salvos no Perfil mudaram (o "faltam N Robux" da conta do alvo).
  window.thAnunciosSaldo = function () {
    if (estado.carregou) desenharListaFundo();
  };
  window.thAlvos = {
    tem: ehAlvo,
    qtd: function () { return ALVOS.length; },
    lista: function () { return ALVOS.slice(); },
    alternar: function (id) {
      id = String(id);
      var k = ALVOS.indexOf(id);
      if (k >= 0) ALVOS.splice(k, 1);
      else ALVOS.push(id);
      aoMudarAlvos();
      return k < 0;
    },
  };
  function alvosAberta() {
    return !$('al-tela').classList.contains('oculto');
  }
  // Vendas/dia dos alvos (mesma ponte das linhas; até 2 × maxItens por pedido).
  function pedirVendasAlvos() {
    var ids = ALVOS.filter(function (id) {
      var ln = LN[id];
      return !(ln && ln.v != null) && !vendasAn.pedidosPor[id];
    });
    if (!ids.length) return;
    ids.forEach(function (id) { vendasAn.pedidosPor[id] = 1; vendasAn.pendentes[id] = 1; });
    var tam = Math.max(1, (P.maxItens || 4) * 2);
    for (var k = 0; k < ids.length; k += tam) {
      (function (p, n) {
        setTimeout(function () {
          var f = document.createElement('iframe');
          f.style.display = 'none';
          f.src = P.ponte + 'linhas?ids=' + p.join(',') + '&t=' + Date.now() + n;
          document.body.appendChild(f);
          setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
        }, n * 400);
      })(ids.slice(k, k + tam), k / tam);
    }
    // Sem resposta: tira os "…" depois de 4 min.
    setTimeout(function () {
      ids.forEach(function (id) { delete vendasAn.pendentes[id]; });
      if (alvosAberta()) desenharAlvos();
    }, 240000);
  }
  // Uma linha por alvo (como o cartão aberto): foto, nome, "vendas/dia ·
  // demanda", RAP (lilás) e Value; o toque abre a tela do item; o ✕ tira.
  function desenharAlvos() {
    var itens = ALVOS.map(function (id) { return itemDoCatalogo(D.catalogo, id) || { id: id, nome: 'Item ' + id, rap: 0, value: null, dem: -1 }; });
    var n = itens.length;
    $('al-n').textContent = n ? n + (n === 1 ? ' item' : ' itens') : '';
    // v8.30 (P2 "Mosaico"): o 1º alvo grande (linha inteira), os outros 2 por
    // linha; sobrou 1 sozinho no fim, ele ocupa a linha inteira (sem buraco).
    $('al-lista').innerHTML = n ? itens.map(function (i, k) {
      var tam = k === 0 ? ' big' : (n - 1) % 2 === 1 && k === n - 1 ? ' lg' : '';
      var s = [];
      var ln = LN[i.id];
      var c = corGiro(i);
      if (ln && ln.v != null && ln.tv) s.push('<span class="an-gt ' + c + '">' + esc(ln.tv) + '</span>');
      else if (c === 'esp') s.push('…/dia');
      if (i.dem >= 0) s.push('<span class="' + corDem(i.dem) + '">' + esc(P.demandaCurta[i.dem]) + '</span>');
      return '<div class="al-l' + tam + '"><button type="button" class="al-ci" data-item="' + esc(i.id) + '" data-nome="' + esc(i.nome) + '">' +
        '<span class="an-ft">' + miniatura(i.id) + '</span>' +
        '<span class="t"><span class="nm">' + esc(i.nome) + '</span>' +
        '<span class="n"><span><i>RAP</i><b class="r">' + fmtNum(i.rap) + '</b></span>' +
        '<span><i>Value</i>' + (i.value != null ? '<b>' + fmtNum(i.value) + '</b>' : '<b class="sem">—</b>') + '</span></span>' +
        (s.length ? '<small>' + s.join(' · ') + '</small>' : '') + '</span></button>' +
        '<button type="button" class="al-x" data-tirar="' + esc(i.id) + '" aria-label="Tirar ' + esc(i.nome) + ' dos alvos">✕</button></div>';
    }).join('') : '<p class="vazio">Nenhum alvo ainda. Toque em "+ Adicionar" ou no botão "Marcar como alvo" na tela de um item.</p>';
  }
  window.thAbrirAlvos = function () {
    desenharAlvos();
    $('al-tela').classList.remove('oculto');
    $('al-tela').scrollTop = 0;
    document.documentElement.classList.add('al-aberta');
    pedirMiniaturas(ALVOS.slice());
    pedirVendasAlvos();
  };
  function fecharAlvos() {
    fecharBuscaAlvos();
    $('al-tela').classList.add('oculto');
    document.documentElement.classList.remove('al-aberta');
  }
  // Busca no catálogo (como o "+ Adicionar" do Avaliar, sem "Meu inventário"):
  // nome ou sigla, do maior value; RAP antes do Value.
  var buscaAlvos = { indice: null, res: [], timer: null };
  function listarBuscaAlvos() {
    var q = $('alb-q').value.trim().toLowerCase();
    var res = [];
    var info = '';
    if (q.length < 2) {
      info = 'Digite pelo menos 2 letras do nome ou a sigla.';
    } else {
      if (!buscaAlvos.indice) {
        var C = D.catalogo;
        buscaAlvos.indice = Object.keys(C).map(function (id) {
          var c = C[id];
          return [id, String(c[0]).toLowerCase(), String(c[1] || '').toLowerCase(), c[3] > 0 ? c[3] : Math.max(c[2], 0)];
        }).sort(function (x, y) { return y[3] - x[3]; });
      }
      var exatos = [];
      var outros = [];
      var max = P.maxBusca || 30;
      buscaAlvos.indice.forEach(function (x) {
        if (x[2] && x[2] === q) exatos.push(x[0]);
        else if (outros.length < max && (x[1].indexOf(q) >= 0 || (x[2] && x[2].indexOf(q) === 0))) outros.push(x[0]);
      });
      res = exatos.concat(outros).slice(0, max).map(function (id) { return itemDoCatalogo(D.catalogo, id); });
      if (!res.length) info = 'Nada encontrado no catálogo.';
    }
    buscaAlvos.res = res;
    $('alb-info').textContent = info;
    $('alb-lista').innerHTML = res.map(function (i, k) {
      var d = [];
      if (i.sigla) d.push(esc(i.sigla));
      if (i.dem >= 0) d.push(esc(P.demandaCurta[i.dem]));
      if (ehAlvo(i.id)) d.push('já é alvo');
      return '<button type="button" class="fb-item" data-k="' + k + '"><span class="an-ft">' + miniatura(i.id) + (ehAlvo(i.id) ? miraHtml('na-foto') : '') + '</span>' +
        '<span class="fb-txt"><span class="nome">' + esc(i.nome) + '</span><span class="det">' + d.join(' · ') + '</span></span>' +
        '<span class="fb-num"><span class="fb-rot">RAP</span><span class="r">' + fmtNum(i.rap) + '</span></span>' +
        '<span class="fb-num"><span class="fb-rot">Value</span>' + (i.value != null ? fmtNum(i.value) : '—') + '</span></button>';
    }).join('');
    pedirMiniaturas(res.map(function (i) { return i.id; }));
  }
  function abrirBuscaAlvos() {
    $('alb-q').value = '';
    $('alb-fundo').classList.remove('oculto');
    $('alb-folha').classList.remove('oculto');
    listarBuscaAlvos();
    $('alb-q').focus();
  }
  function fecharBuscaAlvos() {
    $('alb-q').blur();
    $('alb-fundo').classList.add('oculto');
    $('alb-folha').classList.add('oculto');
  }
  $('al-voltar').addEventListener('click', fecharAlvos);
  $('al-add').addEventListener('click', abrirBuscaAlvos);
  $('al-lista').addEventListener('click', function (ev) {
    var x = ev.target.closest('[data-tirar]');
    if (x) {
      window.thAlvos.alternar(x.getAttribute('data-tirar'));
      return;
    }
    var bi = ev.target.closest('[data-item]');
    if (bi) abrirItem(bi);
  });
  $('alb-q').addEventListener('input', function () {
    clearTimeout(buscaAlvos.timer);
    buscaAlvos.timer = setTimeout(listarBuscaAlvos, 150);
  });
  // O toque num resultado vira alvo e fecha a busca (como no Avaliar).
  $('alb-lista').addEventListener('click', function (ev) {
    var b = ev.target.closest('.fb-item');
    if (!b) return;
    var i = buscaAlvos.res[Number(b.getAttribute('data-k'))];
    fecharBuscaAlvos();
    if (i && !ehAlvo(i.id)) {
      window.thAlvos.alternar(i.id);
      pedirVendasAlvos();
    }
  });
  $('alb-fechar').addEventListener('click', fecharBuscaAlvos);
  $('alb-fundo').addEventListener('click', fecharBuscaAlvos);

  // ---------- Filtro "Um item seu" (v7.4: voltou, desenho da v6.21) ----------
  function desenharFolha() {
    var h = '<button type="button" class="an-fl-op' + (estado.item ? '' : ' on') + '" data-id="">' +
      '<span class="thumb an-ftodos">☰</span><span class="an-fl-txt"><b>Todos os seus itens</b><span>Sem filtro</span></span></button>';
    var vistos = {};
    AN.meusOrdenados.forEach(function (i) {
      if (vistos[i.id]) return;
      vistos[i.id] = true;
      var copias = AN.porAsset[i.id].length;
      var ped = estado.pedidos[i.id] || 0;
      var sub = fmtNum(i.vb) + ' ' + (i.value != null ? 'value' : 'RAP') +
        (copias > 1 ? ' · ' + copias + ' cópias' : '') +
        (ped ? ' · pedido em ' + ped + (ped === 1 ? ' anúncio' : ' anúncios') : '');
      h += '<button type="button" class="an-fl-op' + (estado.item === i.id ? ' on' : '') + '" data-id="' + esc(i.id) + '">' +
        miniatura(i.id) + '<span class="an-fl-txt"><b>' + esc(i.nome) + '</b><span>' + sub + '</span></span></button>';
    });
    $('an-fl-lista').innerHTML = h;
  }
  // ---------- v6.20: folha "Meus itens" ----------
  // Uma linha por item (as cópias contam juntas), do maior value.
  function distintos(l) {
    var vistos = {};
    return l.filter(function (i) {
      if (vistos[i.id]) return false;
      vistos[i.id] = true;
      return true;
    });
  }
  function desenharMeus() {
    var h = '';
    var todos = distintos(AN.todosOrdenados);
    todos.forEach(function (i) {
      var usa = !estado.ocultos[i.id];
      var copias = AN.todosOrdenados.filter(function (c) { return c.id === i.id; }).length;
      var sub = fmtNum(i.vb) + ' ' + (i.value != null ? 'value' : 'RAP') +
        (copias > 1 ? ' · ' + copias + ' cópias' : '') + (usa ? '' : ' · fora das sugestões');
      h += '<button type="button" class="an-fl-op' + (usa ? ' on' : '') + '" data-id="' + esc(i.id) + '" aria-pressed="' + usa + '">' +
        miniatura(i.id) + '<span class="an-fl-txt"><b>' + esc(i.nome) + '</b><span>' + sub + '</span></span>' +
        '<span class="am-ck" aria-hidden="true">✓</span></button>';
    });
    $('am-lista').innerHTML = h || '<p class="vazio">Nenhum item seu fora de hold.</p>';
  }
  function alternarMeu(id) {
    if (!id) return;
    if (estado.ocultos[id]) delete estado.ocultos[id];
    else estado.ocultos[id] = 1;
    gravarOcultos();
    estado.aberto = null;
    estado.degrau = 0;
    // (montarMeus refaz a lista, limpa as combinações e desfaz o "Um item" desmarcado)
    montarMeus(invAtual());
    desenharMeus();
    if (estado.carregou) processar();
    else desenhar();
  }
  function escolherItem(id) {
    estado.item = id && AN.porAsset[id] ? id : '';
    estado.aberto = null;
    estado.extra = 0;
    if (estado.carregou) processar();
    else desenhar();
  }

  // ---------- Toques ----------
  // v8.26 (AN-3): folha única "Filtrar" com dois painéis (Só com um item / Itens
  // para dar), trocados pelo seletor #af-modo; abre sempre no painel "item".
  function modoFiltrar(m) {
    var bs = document.querySelectorAll('#af-modo button');
    for (var k = 0; k < bs.length; k++) bs[k].classList.toggle('on', bs[k].getAttribute('data-m') === m);
    $('af-p-item').classList.toggle('oculto', m !== 'item');
    $('af-p-dar').classList.toggle('oculto', m !== 'dar');
  }
  function abrirFiltrar() {
    desenharFolha();
    desenharMeus();
    modoFiltrar('item');
    $('af-fundo').classList.remove('oculto');
    $('af-folha').classList.remove('oculto');
    pedirMiniaturas(distintos(AN.todosOrdenados).map(function (i) { return i.id; }));
  }
  function fecharFiltrar() {
    $('af-fundo').classList.add('oculto');
    $('af-folha').classList.add('oculto');
  }
  $('an-filtrar').addEventListener('click', abrirFiltrar);
  $('af-fundo').addEventListener('click', fecharFiltrar);
  $('af-fechar').addEventListener('click', fecharFiltrar);
  $('af-modo').addEventListener('click', function (ev) {
    var b = ev.target.closest('button[data-m]');
    if (b) modoFiltrar(b.getAttribute('data-m'));
  });
  $('an-fl-lista').addEventListener('click', function (ev) {
    var b = ev.target.closest('.an-fl-op');
    if (!b) return;
    fecharFiltrar();
    escolherItem(b.getAttribute('data-id'));
  });
  // A folha fica aberta ao marcar/desmarcar os itens para dar.
  $('am-lista').addEventListener('click', function (ev) {
    var b = ev.target.closest('.an-fl-op');
    if (b) alternarMeu(b.getAttribute('data-id'));
  });
  // v6.13: a ordem fica numa folha pequena (chip "Ordem ▾").
  function fecharOrdem() {
    $('ao-fundo').classList.add('oculto');
    $('ao-folha').classList.add('oculto');
  }
  $('an-ordem').addEventListener('click', function () {
    var bs = document.querySelectorAll('#ao-folha [data-o]');
    for (var k = 0; k < bs.length; k++) bs[k].classList.toggle('on', bs[k].getAttribute('data-o') === estado.ordem);
    $('ao-fundo').classList.remove('oculto');
    $('ao-folha').classList.remove('oculto');
  });
  $('ao-fundo').addEventListener('click', fecharOrdem);
  $('ao-folha').addEventListener('click', function (ev) {
    var b = ev.target.closest('button[data-o]');
    if (b && ORDENS[b.getAttribute('data-o')]) {
      estado.ordem = b.getAttribute('data-o');
      ['todos', 'upgrade', 'downgrade'].forEach(function (f) { ordenar(estado.formas[f]); });
      reagrupar();
      estado.aberto = null;
      estado.extra = 0;
      desenhar();
    }
    if (b || ev.target.closest('#ao-cancelar')) fecharOrdem();
  });
  // v6.8: filtro Todos / Seu upgrade / Seu downgrade (as três listas já estão prontas).
  $('an-forma').addEventListener('click', function (ev) {
    var b = ev.target.closest('button[data-f]');
    if (!b || !FORMAS[b.getAttribute('data-f')]) return;
    estado.forma = b.getAttribute('data-f');
    estado.lista = estado.formas[estado.forma];
    estado.linhas = estado.grupos[estado.forma];
    estado.aberto = null;
    estado.extra = 0;
    desenhar();
  });
  // Links (jogador, trade) seguem sozinhos: o painel.js abre no Safari.
  // O toque no item abre a tela do item; o toque na linha abre e fecha o cartão.
  $('aba-anuncios').addEventListener('click', function (ev) {
    // v8.10.1 (E2): "✓ Aberta" abre o mini-menu.
    var bm = ev.target.closest('[data-menu]');
    if (bm) {
      ev.preventDefault();
      abrirMenuAberta(bm);
      return;
    }
    var bi = ev.target.closest('[data-item]');
    if (bi) {
      abrirItem(bi);
      return;
    }
    // v7.8: "Abrir trade" (cartão ou sublista do grupo): marca "já abri" e o
    // Scriptable grava a marca antes de abrir o Roblox.
    // v7.9.7: o cartão continua aberto e no lugar (estado.segura), para você
    // lembrar o que mandar; a linha só desce para o fim quando você fecha o cartão.
    var at = ev.target.closest('a[data-abrir]');
    if (at) {
      ev.preventDefault();
      abrirTrade(at.getAttribute('data-abrir'), at.getAttribute('data-u'));
      estado.segura = estado.aberto;
      desenharLista();
      return;
    }
    // v7.9 (AN-8): "Ver mais" mostra mais um lote.
    if (ev.target.closest('#an-vermais')) {
      estado.extra = (estado.extra || 0) + (PA.maxLista || 40);
      desenharLista();
      return;
    }
    if (ev.target.closest('a')) return;
    // v8.28.1: "Fechar" no fim do cartão: recolhe e rola de volta até a linha.
    if (ev.target.closest('[data-fechar]')) {
      var idF = estado.aberto;
      estado.aberto = null;
      estado.ordemGrupo = null;
      desenharLista();
      var kF = -1;
      estado.linhasMostradas.forEach(function (L, n) { if (L.id === idF) kF = n; });
      var lx = kF >= 0 ? document.querySelector('#an-lista .an-lx[data-k="' + kF + '"]') : null;
      var it = lx && (lx.closest('.an-it') || lx);
      if (it) {
        try { it.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { it.scrollIntoView(); }
      }
      return;
    }
    // v7.7: "Mostrar"/"Esconder" da parte Outros.
    if (ev.target.closest('#an-outros')) {
      estado.outros = !estado.outros;
      desenharLista();
      return;
    }
    // v7.4: o toque na linha abre e fecha o cartão (v7.7: linha .an-lx).
    var l = ev.target.closest('.an-lx');
    if (!l) return;
    // v7.8: data-k é o número da LINHA (uma pessoa ou um grupo).
    var Lk = estado.linhasMostradas[Number(l.getAttribute('data-k'))];
    if (!Lk) return;
    estado.aberto = estado.aberto === Lk.id ? null : Lk.id;
    // v8.11.1: abrir ou fechar o grupo refaz a ordem das pessoas (ver sublista).
    estado.ordemGrupo = null;
    desenharLista();
  });
  // v8.10.1 (E2): escolha do mini-menu; tocar fora ou rolar fecha.
  document.addEventListener('click', function (ev) {
    var m = document.getElementById('an-mn');
    if (!m) return;
    var b = ev.target.closest ? ev.target.closest('#an-mn button[data-mn]') : null;
    if (b) {
      var k = m.getAttribute('data-k');
      var u = m.getAttribute('data-u');
      fecharMenuAberta();
      if (b.getAttribute('data-mn') === 'de-novo') {
        abrirTrade(k, u);
        estado.segura = estado.aberto;
      } else {
        // Todas as chaves da pessoa (anúncios irmãos incluídos): ela volta para cima.
        var ks = [];
        try { ks = JSON.parse(m.getAttribute('data-ks') || '[]'); } catch (e) {}
        if (ks.indexOf(k) < 0) ks.push(k);
        ks.forEach(desmarcarTrade);
      }
      desenharLista();
      return;
    }
    fecharSeFora(ev);
  });
  // iOS: o toque fora pode não gerar "click" no document; o início do toque fecha.
  function fecharSeFora(ev) {
    if (!document.getElementById('an-mn') || !ev.target || !ev.target.closest) return;
    if (!ev.target.closest('#an-mn') && !ev.target.closest('[data-menu]')) fecharMenuAberta();
  }
  document.addEventListener('pointerdown', fecharSeFora);
  document.addEventListener('touchstart', fecharSeFora, { passive: true });
  window.addEventListener('scroll', fecharMenuAberta, true);
  function linhaPorId(id) {
    if (!id) return null;
    return (estado.linhasMostradas || []).filter(function (L) { return L.id === id; })[0] || null;
  }
  $('an-atualizar').addEventListener('click', function () { pedir(true); });

  // ---------- Início ----------
  desenhar();
  // Se o painel abriu direto nesta aba (aba lembrada), já busca.
  if (!$('aba-anuncios').classList.contains('oculto')) pedir(false);
}

module.exports = { paginaAnuncios };
