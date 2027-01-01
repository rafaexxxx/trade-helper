// Aba Anuncios: codigo que roda DENTRO da pagina (injetado por toString; nao use nada deste modulo la dentro). Parte de anuncios.js (v8.3.4).

// ---------- Código que roda DENTRO da página ----------
// D = dados do avaliador (TH_D), P = parâmetros do avaliador (TH_P),
// PA = parâmetros desta aba. Usa as funções injetadas pelo avaliador
// e criarAnalisador (injetado antes, no mesmo <script>).
function paginaAnuncios(D, P, PA) {
  var THUMBS = D.miniaturas || {};
  // Janela do filtro: a ordem e a forma (do SEU ponto de vista; "Match" = o anúncio pede
  // itens seus que você tem livres e a trade exata passou).
  var ORDENS = { ganho: 'Ganho', recentes: 'Recentes', value: 'Value' };
  var FORMAS = { todos: 'Todos', upgrade: 'Upgrade', downgrade: 'Downgrade', match: 'Match' };
  function porForma() {
    var r = {};
    for (var f in FORMAS) r[f] = [];
    return r;
  }

  var estado = {
    carregando: false, carregou: false, manual: false, res: null, timer: null,
    mostrados: [], diag: null,
    vez: {}, // trades iguais: a pessoa da vez de cada cartão (juntar)
    // formas = a lista de resultados de cada opção do "Mostrar"; grupos = as linhas dela.
    formas: porForma(), grupos: porForma(), linhas: [],
    // v7.7 (decisão do Rafael): os filtros SEMPRE começam no padrão (Todos, Ganho, sem
    // item); nada disso fica guardado no iPhone.
    // dou = as cópias (uaid) escolhidas em "Eu dou estes itens", até 4; item = os assetIds
    // delas separados por vírgula (o "fixo" da análise, ver anuncios-regras.js).
    dou: [], item: '', ordem: 'ganho', forma: 'todos',
    // v7.9 (AN-8): linhas a mais que o "Ver mais" mostrou (volta a 0 ao trocar filtro).
    extra: 0,
    // v7.8: sem repetidos: chaves = { adId: chave }, unicos = quantos sobram.
    chaves: {}, unicos: 0,
    // Trades abertas agora ({ chave: 1 }): já viraram "✓ Aberta", mas só descem para o fim
    // quando ele volta a esta tela (ver thAbrirAnuncios).
    ficou: {},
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
    if (m >= 1440) return 'há ' + Math.floor(m / 1440) + (m < 2880 ? ' dia' : ' dias');
    return 'há ' + Math.floor(m / 60) + 'h' + (m % 60 ? dois(m % 60) : '');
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
  // RECEBO vai para a parte "Alvos", no topo, e aparece mesmo com a nota ruim.
  // ABERTOS = { chaveDoAnuncio: ms } dos toques em "Abrir trade" (dados/abertos.json).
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
      // v8.16: primeiro as linhas que pedem itens seus, depois a ordem exibida.
      var visiveis = (estado.linhas || []).filter(aparece);
      var ordemL = visiveis.filter(pedeMeuL).concat(visiveis.filter(function (L) { return !pedeMeuL(L); }));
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
        if (estado.velhoMudou) { estado.velhoMudou = false; clearTimeout(estado.velhoT); processarFundo(); }
        else pedirVelhos();
        if (window.thInicioMudou) window.thInicioMudou();
        return;
      }
      if (!x.k) return;
      if (x.own === false && x.inv) {
        VEL[x.k] = { own: false, inv: x.inv, aid: x.aid, em: Date.now() };
        estado.velhoMudou = true;
        estado.velhoRefaz = true; // até a lista ser refeita (processar)
        clearTimeout(estado.velhoT);
        estado.velhoT = setTimeout(function () {
          if (estado.velhoMudou) { estado.velhoMudou = false; processarFundo(); }
        }, 800);
      } else {
        // Ainda tem o item, ou não deu para saber: o anúncio segue como está.
        VEL[x.k] = { own: true, em: Date.now() };
        if (window.thInicioMudou) window.thInicioMudou();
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
      // Só a que ele já alcança, com os itens e os Robux que tem.
      if (!c || c.falta || c.robux > saldoAn()) return;
      if (!melhor || valorEfetivo(t) > valorEfetivo(melhor.t)) melhor = { t: t, c: c };
    });
    if (!melhor) return null;
    var dou = melhor.c.dou;
    var rec = [melhor.t];
    // RG-2 (16/12): o Robux que você DÁ conta cheio (como no Avaliar).
    var td = somarLado(dou, melhor.c.robux, false, P);
    var tr = somarLado(rec, 0, true, P);
    var tipo = tipoTrocaLados(td, tr);
    return {
      modo: 'alvo', ad: ad, dou: dou, rec: rec, robux: 0, robuxDou: melhor.c.robux,
      td: td, tr: tr, tipo: tipo, v: calcularVeredito(dou, rec, td, tr, tipo, 0, P), pct: melhor.c.pct,
      // Do resultado original: o pedido de item seu e a outra forma (filtros).
      pedeMeu: !!r.pedeMeu, alt: r.alt,
    };
  }
  function saldoAn() {
    return typeof window.thSaldoRobux === 'number' ? window.thSaldoRobux : PA.robux || 0;
  }
  // Sugestão montada pelo app.
  function sugerida(r) {
    return r.modo === 'tag' || r.modo === 'alvo';
  }
  function jaAbri(r) {
    if (ABERTOS[estado.chaves[r.ad[0]] || chaveAnuncio(r.ad)]) return true;
    // v8.7.2: a pessoa também conta como aberta se abriu outro anúncio dela que virou a mesma trade.
    return (r.irmas || []).some(function (id) { return !!(estado.chaves[id] && ABERTOS[estado.chaves[id]]); });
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
  function abrirTrade(chave, userId) {
    ABERTOS[chave] = Date.now();
    estado.ficou[chave] = 1;
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = P.ponte + 'abrirtrade?u=' + encodeURIComponent(userId || '') + '&k=' + encodeURIComponent(chave) + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    window.thMsg('Abrindo o Roblox', function () {
      delete estado.ficou[chave];
      desmarcarTrade(chave);
      mostrarMarcas();
    });
    mostrarMarcas();
  }
  // Uma trade ganhou ou perdeu a marca "aberta": todas as telas que a mostram.
  function mostrarMarcas() {
    if (estado.carregou) desenharLista();
    if (window.thItem) window.thItem.mudou();
    if (window.thInicioMudou) window.thInicioMudou();
  }
  // ---------- A tela não pula sozinha ----------
  // Cartão da linha L.id na tela (null = não está desenhado).
  function elLinha(id) {
    var els = document.querySelectorAll('#an-lista [data-l]');
    for (var n = 0; n < els.length; n++) if (els[n].getAttribute('data-l') === String(id)) return els[n];
    return null;
  }
  // O que ele está olhando: o primeiro cartão visível. No começo da lista, nada (os
  // melhores entram em cima sem empurrar a tela).
  function ancoraDe() {
    if ($('aba-anuncios').classList.contains('oculto') || $('an-lista').getBoundingClientRect().top >= 0) return null;
    var els = document.querySelectorAll('#an-lista [data-l]');
    for (var n = 0; n < els.length; n++) {
      var r = els[n].getBoundingClientRect();
      if (r.bottom > 80) return { id: els[n].getAttribute('data-l'), top: r.top };
    }
    return null;
  }
  function segurarAncora(a) {
    var el = a ? elLinha(a.id) : null;
    var dif = el ? el.getBoundingClientRect().top - a.top : 0;
    if (Math.abs(dif) > 1) window.scrollBy(0, dif);
  }
  // Redesenho de fundo (vendas, conferência de anúncio velho) espera o dedo sair da
  // tela, a rolagem parar e o balão fechar: trocar a lista no meio perde o toque.
  var dedo = { em: 0, na: false };
  document.addEventListener('touchstart', function () { dedo.na = true; dedo.em = Date.now(); }, { passive: true });
  ['touchend', 'touchcancel'].forEach(function (n) {
    document.addEventListener(n, function () { dedo.na = false; dedo.em = Date.now(); }, { passive: true });
  });
  window.addEventListener('scroll', function () { dedo.em = Date.now(); }, { passive: true });
  var esperaFundo = {};
  function noFundo(nome, fn) {
    clearTimeout(esperaFundo[nome]);
    var parado = Date.now() - dedo.em;
    if ($('an-bal') || parado < 350 || (dedo.na && parado < 10000)) {
      esperaFundo[nome] = setTimeout(function () { noFundo(nome, fn); }, 400);
      return;
    }
    fn();
  }
  function processarFundo() {
    noFundo('analise', function () { if (estado.carregou) processar(); });
  }
  // ---------- Toque na notificação: o anúncio vem em 1º na lista ----------
  // window.thAbrirAnuncio(id do anúncio). Pode ser chamada a qualquer hora: vai para a
  // aba, busca se precisar e, quando a lista fica pronta, põe o cartão no topo ("Do
  // aviso"). O filtro volta para o padrão, para o anúncio não ficar escondido.
  function abrirPedido() {
    var id = estado.pedido;
    if (estado.item) {
      estado.dou = [];
      lerDou();
      estado.trocou = true;
      analisarAos(null);
      return;
    }
    estado.pedido = '';
    estado.forma = 'todos';
    estado.linhas = estado.grupos.todos;
    var ad = ((estado.res && estado.res.lista) || []).filter(function (a) { return String(a[0]) === id; })[0];
    estado.doAviso = { id: id, chave: ad ? chaveAnuncio(ad) : '' };
    estado.vez = {}; // num cartão de trades iguais, quem aparece é a pessoa do aviso
    if (!estado.linhas.some(function (L) { return !!doAviso(L); })) {
      estado.doAviso = null;
      window.thMsg(ad ? 'Esse anúncio não compensa mais' : 'Esse anúncio já saiu da lista', null, true);
    }
    desenhar();
    window.scrollTo(0, 0);
  }
  // O resultado do anúncio do aviso, se está nesta linha.
  function doAviso(L) {
    var a = estado.doAviso;
    if (!a) return null;
    function eEle(x) { return idBase(x) === a.id || (!!a.chave && estado.chaves[x] === a.chave); }
    return L.rs.filter(function (r) { return eEle(r.ad[0]) || (r.irmas || []).some(eEle); })[0] || null;
  }
  window.thAbrirAnuncio = function (id) {
    if (id == null || id === '') return;
    estado.pedido = String(id);
    // O que estiver aberto por cima sai da frente.
    fecharJan();
    if (window.thItens) window.thItens.fechar();
    if (window.thAnSub) window.thAnSub(false);
    if (window.thAba && $('aba-anuncios').classList.contains('oculto')) window.thAba('anuncios');
    if (estado.carregando || estado.analisando) return; // abre quando a lista ficar pronta
    if (estado.carregou) abrirPedido();
    else pedir(false);
  };
  // Id do anúncio sem o "v" do anúncio velho (montarAdVelho).
  function idBase(id) {
    return String(id).replace(/^v/, '');
  }
  // v7.9 (AN-6): "Desmarcar" tira a marca na hora e pede ao Scriptable para
  // apagar do arquivo (painel.js, atenderDesmarcarTrade).
  function chaveDe(r) {
    return estado.chaves[r.ad[0]] || chaveAnuncio(r.ad);
  }
  function desmarcarTrade(chave) {
    if (!chave) return;
    delete ABERTOS[chave];
    if (window.thDonos) window.thDonos.esquecer(chave);
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = P.ponte + 'desmarcartrade?k=' + encodeURIComponent(chave) + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
  }
  // Chaves marcadas desta pessoa (a do anúncio e as dos anúncios irmãos): "Desmarcar"
  // apaga todas.
  function chavesDe(r) {
    var ks = [chaveDe(r)];
    (r.irmas || []).forEach(function (id) {
      var k = estado.chaves[id];
      if (k && ABERTOS[k] && ks.indexOf(k) < 0) ks.push(k);
    });
    return ks;
  }
  // v8.10.1: redesenho de fundo (vendas chegando, timer, alvos) espera o balão fechar.
  function desenharListaFundo() {
    noFundo('lista', function () { if (estado.carregou) desenharLista(); });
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
    lerDou();
  }
  // "Eu dou estes itens": os itens escolhidos (só os que ainda estão livres) e a chave da análise.
  function itensDou() {
    return AN.meus.filter(function (i) { return estado.dou.indexOf(String(i.uaid)) >= 0; });
  }
  function lerDou() {
    var l = itensDou();
    estado.dou = l.map(function (i) { return String(i.uaid); });
    estado.item = l.map(function (i) { return i.id; }).sort().join(',');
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

  // Um cartão por pessoa e trade: a mesma pessoa com dois anúncios que dão a mesma trade
  // (na abertura, o que aparece) entra uma vez, com o anúncio mais recente. O cartão fica no
  // lugar do primeiro da ordem. Linha = { id, rs: [resultado], quando (ms) }.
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
      var k = pessoa(r.ad) + '|' + chaveTrade(r);
      var L = porChave[k];
      if (L) {
        var x = L.rs[0];
        var fica = (r.ad[1] || 0) > (x.ad[1] || 0) ? r : x;
        var sai = fica === r ? x : r;
        fica.irmas = (fica.irmas || []).concat(sai.irmas || [], [sai.ad[0]]);
        L.rs[0] = fica;
        L.id = fica.ad[0];
        return;
      }
      L = { id: r.ad[0], rs: [r] };
      porChave[k] = L;
      linhas.push(L);
    });
    linhas.forEach(function (L) { L.quando = L.rs[0].ad[1] || 0; });
    return linhas;
  }
  function reagrupar() {
    for (var f in FORMAS) estado.grupos[f] = agrupar(estado.formas[f]);
    estado.linhas = estado.grupos[estado.forma];
  }

  // v7.8 (B · sem repetidos): a mesma pessoa com o mesmo anúncio (mesmos itens,
  // Robux, pedido e tags) conta UMA vez, a mais recente. As notificações seguem com a
  // lista inteira.
  function unicosDe(brutos) {
    var unicos = {};
    var ordemU = [];
    brutos.forEach(function (ad) {
      var k = chaveAnuncio(ad);
      var u = unicos[k];
      if (!u) {
        unicos[k] = { ad: ad };
        ordemU.push(k);
        return;
      }
      if ((ad[1] || 0) > (u.ad[1] || 0)) u.ad = ad;
    });
    var chaves = {};
    var lista = ordemU.map(function (k) {
      chaves[unicos[k].ad[0]] = k;
      return unicos[k].ad;
    });
    return { lista: lista, chaves: chaves };
  }
  function analisar(ad) {
    try {
      return AN.analisar(ad, estado.item, '');
    } catch (e) {
      return { descarte: 'erro na análise: ' + (e && e.message) };
    }
  }
  // v8.16: guarda a análise por id do anúncio (e pelo item do filtro) enquanto o
  // inventário/itens desmarcados não mudam (montarMeus zera): não refaz as
  // combinações a cada lote de "velho" nem a cada troca de filtro. O que o prazo
  // cortou não é guardado (entra na próxima).
  function analisarCache(ad) {
    var c = estado.cacheAn || (estado.cacheAn = {});
    var k = ad[0] + '|' + (estado.item || '');
    if (c[k]) return c[k];
    var r = analisar(ad);
    if (!r.semTempo) c[k] = r;
    return r;
  }
  // Análise em fatias de 40 ms (antes travava a tela por até 6 s com a lista cheia):
  // enche o cache e só então monta a lista (processar). Quem pede item seu vai primeiro.
  // depois = o que fazer com a lista pronta. Um pedido novo recomeça a conta.
  function analisarAos(depois) {
    var aposAn = estado.aposAn || (estado.aposAn = []);
    if (depois) aposAn.push(depois);
    var lote = estado.lote = (estado.lote || 0) + 1;
    var t0 = Date.now();
    estado.analisando = true;
    desenharStatus();
    desenharFiltro();
    if (!estado.carregou || estado.trocou) desenharLista();
    function pede(ad) { return (ad[6] || []).some(function (id) { return !!AN.porAsset[id]; }); }
    var lista = unicosDe((estado.res && estado.res.lista) || []).lista;
    lista = lista.filter(pede).concat(lista.filter(function (ad) { return !pede(ad); }));
    var n = 0;
    AN.prazo = t0 + 8000;
    function passo() {
      if (lote !== estado.lote) return;
      var t = Date.now();
      while (n < lista.length && Date.now() - t < 40) analisarCache(lista[n++]);
      if (n < lista.length) {
        setTimeout(passo, 0);
        return;
      }
      estado.analisando = false;
      estado.carregou = true;
      estado.trocou = false;
      processar();
      var fs = estado.aposAn;
      estado.aposAn = [];
      fs.forEach(function (f) { try { f(); } catch (e) {} });
      if (estado.pedido) abrirPedido();
    }
    passo();
  }

  function processar() {
    // A análise em fatias chama de novo no fim.
    if (estado.analisando) return;
    estado.velhoRefaz = false;
    var t0 = Date.now();
    var brutos = (estado.res && estado.res.lista) || [];
    var un = unicosDe(brutos);
    var lista = un.lista;
    estado.chaves = un.chaves;
    estado.unicos = lista.length;
    var saida = [];
    var formas = porForma();
    // v8.16: todo anúncio monta sugestão. Quase tudo já vem do cache (analisarAos); o
    // que o prazo de lá cortou tenta de novo aqui, por no máximo 1 s, e os que ainda
    // sobram só entram se pedirem itens seus (A.prazo, ver anuncios-regras.js).
    AN.prazo = t0 + 1000;
    // v8.2: o anúncio de quem já trocou o item vira a trade que dá com o que ele
    // ainda tem (faixa "Trocou o item"), ou some se não houver trade boa.
    function analisarComVelho(ad) {
      var vv = velhoDe(ad);
      if (!vv || vv.own !== false) return analisarCache(ad);
      var ad2 = montarAdVelho(ad, vv);
      if (!ad2) return { descarte: 'trocou o item e não tem o que servir' };
      var r2 = analisar(ad2);
      if (r2.semTempo) return r2;
      if (r2.descarte) return { descarte: 'trocou o item e não achei trade boa com o que ele tem' };
      var g2 = primeiro(r2);
      // A marca "já abri" vale para a trade sugerida (pessoa + itens dos dois lados),
      // não para a lista de itens do anúncio de mentira.
      estado.chaves[ad2[0]] = chaveAnuncio([ad2[0], ad2[1], ad2[2], ad2[3], g2.rec.map(function (i) { return i.id; }), 0, g2.dou.map(function (i) { return i.id; }), ['velho']]);
      r2.velho = true;
      return r2;
    }
    lista.forEach(function (ad) {
      var r = analisarComVelho(ad);
      r = comAlvo(ad, r) || r;
      if (r.descarte) return;
      saida.push(r);
      // v6.8: listas dos filtros Upgrade/Downgrade. O resultado de "Todos" já
      // serve para a forma dele (r.tipo é do seu ponto de vista). Só o anúncio
      // com as DUAS tags é analisado de novo, montando a outra forma.
      if (formas[r.tipo]) formas[r.tipo].push(r);
      if (r.pedeMeu) formas.match.push(r);
      // v8.16: a análise já traz a outra forma (r.alt, só quando também passou em
      // "Vale a pena"); não refaz a conta.
      if (!r.velho && sugerida(r) && r.alt && formas[r.alt.tipo] && r.alt.tipo !== r.tipo) {
        formas[r.alt.tipo].push(r.alt);
      }
    });
    formas.todos = saida;
    for (var f in FORMAS) ordenar(formas[f]);
    estado.formas = formas;
    reagrupar();
    desenhar();
    pedirVelhos();
    avisarPlano();
  }

  // ---------- Conselho de cada item dele (aparece na ficha do item) ----------
  // Não depende dos anúncios: só do inventário, do catálogo e das vendas/Best.
  // v7.10.1: itens com value (ou RAP) abaixo disto ficam sem aviso de risco
  // (sobem e descem o tempo todo).
  var AVISO_MIN_VB = 500;
  // v7.10.1: "Segurar" só com o Best pelo menos isto (%) acima do RAP.
  var SEGURAR_PCT = 15;
  function degrausDe(r) {
    return r.degraus && r.degraus.length ? r.degraus : [r];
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
    if (podeCair(i)) return { k: 'pass', t: 'Value bem acima do RAP e do Best: pode cair. Passe adiante.' };
    if (nLivres <= 1) return { k: 'desc', t: 'Seu único item livre: troque por 2 ou 3 médios que giram.' };
    if (nLivres === 2) return { k: 'junt', t: 'Dois itens livres: junte os dois num item maior.' };
    if (maior) return { k: 'desc', t: 'Seu item livre mais caro: troque por 2 ou 3 médios que giram.' };
    return { k: 'junt', t: 'Junte com os outros itens livres num item maior.' };
  }
  // Todos os itens do inventário (em hold, sem uso nas trades e fora do Rolimon's também), do
  // maior value para o menor, cada um com o conselho (cons) e os riscos (rk). A tela Itens e
  // a ficha do item usam.
  function carteira() {
    var C = D.catalogo;
    var l = [];
    invAtual().forEach(function (x) {
      var i = itemDoCatalogo(C, x[1]) || { id: String(x[1]), nome: x[4] || 'Item ' + x[1], rap: 0, value: null, dem: -1, fora: true };
      if (i.fora || !(C[x[1]][2] >= 0)) i.rap = x[5] || 0;
      i.uaid = String(x[0]);
      i.serial = x[2];
      i.hold = !!x[3];
      i.doInventario = true;
      i.vb = valorEfetivo(i);
      l.push(i);
    });
    l.sort(function (a, b) { return b.vb - a.vb; });
    var livres = l.filter(function (i) { return !i.hold && !i.fora; });
    l.forEach(function (i) {
      // Sem dados no Rolimon's não há o que aconselhar.
      i.cons = i.fora ? null : conselho(i, livres.length, i === livres[0]);
      if (i.cons) i.cons.n = CONS[i.cons.k];
      i.rk = [];
      if (i.vb < AVISO_MIN_VB) return;
      if (i.projected) i.rk.push('projected');
      if (corGiro(i) === 'neg') i.rk.push('giro vermelho');
      if (podeCair(i)) i.rk.push('pode cair');
    });
    return l;
  }

  // ---------- Desenho ----------
  // Sem foto (ainda não chegou, ou o link falhou): a inicial do item, nunca um quadro vazio.
  var FOTO_RUIM = {};
  function miniatura(id) {
    if (THUMBS[id] && !FOTO_RUIM[id]) return '<img class="thumb" data-im="' + esc(id) + '" src="' + esc(THUMBS[id]) + '" alt="">';
    var c = D.catalogo[id];
    return '<span class="thumb an-ini" data-th="' + esc(id) + '" aria-hidden="true">' + esc(String((c && c[0]) || '?').charAt(0).toUpperCase()) + '</span>';
  }
  document.addEventListener('error', function (ev) {
    var im = ev.target;
    var id = im && im.getAttribute && im.getAttribute('data-im');
    if (!id || !im.parentNode) return;
    FOTO_RUIM[id] = 1;
    im.outerHTML = miniatura(id);
  }, true);
  // As fotos que chegam entram no lugar da inicial, sem redesenhar a lista.
  function trocarMiniaturas() {
    var els = document.querySelectorAll('span.thumb[data-th]');
    for (var n = 0; n < els.length; n++) {
      var id = els[n].getAttribute('data-th');
      if (THUMBS[id] && !FOTO_RUIM[id]) els[n].outerHTML = miniatura(id);
    }
  }
  // ---------- v6.13: vendas/dia (balão do item, nota e ficha) ----------
  // As vendas vêm da mesma fila do Inventário e do Avaliar (PONTE + 'linhas?ids=',
  // que fura a fila; até 2 × MAX_ITENS_POR_LADO ids por pedido). LN = as linhas
  // guardadas no iPhone (D.linhas) mais as que chegam por window.thAoReceberLinhasAn.
  var LN = {};
  (function () { var l = D.linhas || {}; for (var id in l) LN[id] = l[id]; })();
  var vendasAn = { pedidosPor: {}, pendentes: {}, timer: null, redesenho: null, ate: 0 };
  // v6.16: o cartão mostra a abertura (o 1º degrau); sem degraus, a oferta.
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
  // Avaliar e da ficha do item.
  function corGiro(i) {
    var v = vendasDe(i);
    if (v == null) return vendasAn.pendentes[i.id] ? 'esp' : '';
    return giroCor(v, valorEfetivo(i), PA.giro) || '';
  }
  // v9: fama = quantas pessoas pedem o item nos anúncios guardados (anuncios-dados,
  // contarFama): a da busca desta abertura ou, antes dela, a última guardada. null = sem dado.
  function famaDe(id) {
    var f = (estado.res && estado.res.fama) || PA.fama;
    return f ? f[id] || 0 : null;
  }
  // Nota do item (cartao.js, notaItem): negativa = não receber; null = vendas não chegaram.
  function notaDe(i) {
    var ln = LN[i.id];
    return notaItem(i, vendasDe(i), ln && ln.b, famaDe(i.id), PA.nota);
  }
  // Parte da lista: 'ruim' = algum item do RECEBO com nota negativa (em qualquer degrau;
  // o Dou não conta), não aparece; 'busca' = algum item do Recebo ainda sem vendas (não é
  // julgado antes do dado); 'bons' = o resto.
  function parteDe(r) {
    var sem = false;
    var vistos = [];
    var ds = degrausDe(r);
    for (var k = 0; k < ds.length; k++) {
      for (var j = 0; j < ds[k].rec.length; j++) {
        var i = ds[k].rec[j];
        if (vistos.indexOf(i) >= 0) continue;
        vistos.push(i);
        var n = notaDe(i);
        if (n < 0) return 'ruim';
        if (n == null) sem = true;
      }
    }
    return sem ? 'busca' : 'bons';
  }
  // A linha entra na lista? Alvo, anúncio do aviso e trade que ele acabou de abrir entram
  // sempre (não somem da frente dele quando as vendas chegam).
  function aparece(L) {
    return !!doAviso(L) || L.rs.some(ficouAqui) || temAlvo(L.rs[0]) || parteDe(L.rs[0]) !== 'ruim';
  }
  function ficouAqui(r) {
    return !!estado.ficou[chaveDe(r)];
  }
  // O value do item pode cair? PA.giro.riscoPct% ou mais acima do maior entre RAP e Best
  // (precisa do Best guardado).
  function podeCair(i) {
    var b = bestDe(i);
    return b != null && i.value != null && i.value >= (1 + PA.giro.riscoPct / 100) * Math.max(i.rap || 0, b);
  }
  // Pede as vendas que faltam (v7.7: TODOS os itens do Recebo, em todos os
  // degraus, e os do Dou da Abertura de cada anúncio mostrado, na ordem da
  // lista). Uma vez por item em cada abertura do painel.
  function pedirVendasAn() {
    var ids = [];
    function quer(i) {
      if (!i || !i.id || vendasAn.pedidosPor[i.id] || ids.indexOf(i.id) >= 0) return;
      var ln = LN[i.id];
      if (ln && ln.v != null) return;
      ids.push(i.id);
    }
    estado.mostrados.forEach(function (r) {
      degrausDe(r).forEach(function (g) { g.rec.forEach(quer); });
      primeiro(r).dou.forEach(quer);
    });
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
      avisarPlano();
    }, vendasAn.ate - Date.now());
  }
  window.thAoReceberLinhasAn = function (mapa) {
    var mexeu = false;
    for (var id in mapa) {
      if (mapa[id]) { LN[id] = mapa[id]; mexeu = true; }
      if (vendasAn.pendentes[id]) { delete vendasAn.pendentes[id]; mexeu = true; }
      // A fila também traz os itens dele: a lista só redesenha se o item está nela.
      if (estado.idsTela && estado.idsTela[id]) vendasAn.naLista = true;
    }
    if (!mexeu) return;
    if (!estado.carregou) {
      avisarPlano();
      return;
    }
    // Várias respostas seguidas = um redesenho só.
    clearTimeout(vendasAn.redesenho);
    vendasAn.redesenho = setTimeout(function () {
      if (vendasAn.naLista) { desenharListaFundo(); }
      vendasAn.naLista = false;
      avisarPlano();
    }, 300);
  };
  // ---------- Animações (só quando algo muda; nada com "reduzir movimento") ----------
  var calmo = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  function anima(el, quadros, atraso, ms) {
    if (!el || calmo.matches || !el.animate) return;
    el.animate(quadros, { duration: ms || 340, delay: atraso || 0, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
  }
  // As linhas de um balão ou de uma janela entram uma depois da outra.
  function umAum(els) {
    for (var n = 0; n < els.length; n++) anima(els[n], [{ opacity: 0, transform: 'translateX(-10px)' }, { opacity: 1, transform: 'none' }], n * 60, 280);
  }
  // Número que rola: cada algarismo gira até o valor e depois volta a ser texto comum.
  function rola(el) {
    if (!el || calmo.matches || !el.animate) return;
    var fim = el.textContent;
    var h = parseFloat(getComputedStyle(el).lineHeight);
    if (!/\d/.test(fim) || !h) return;
    el.innerHTML = '<span class="an-rola" style="height:' + h + 'px">' + fim.split('').map(function (c) {
      if (!/\d/.test(c)) return '<span>' + c + '</span>';
      return '<span><i style="transform:translateY(' + -6 * h + 'px)">' + [6, 5, 4, 3, 2, 1, 0].map(function (k) { return '<s style="height:' + h + 'px">' + (+c + 10 - k) % 10 + '</s>'; }).join('') + '</i></span>';
    }).join('') + '</span>';
    var is = el.querySelectorAll('i');
    for (var n = 0; n < is.length; n++) anima(is[n], [{ transform: 'none' }, { transform: 'translateY(' + -6 * h + 'px)' }], n * 45, 750);
    setTimeout(function () { el.textContent = fim; }, 800 + is.length * 45);
  }
  // Cartão que acabou de entrar: as setas dão meia-volta, o aviso pula e os números rolam.
  function detalhes(el) {
    anima(el.querySelector('.an-vs .an-i'), [{ transform: 'rotate(-180deg)' }, { transform: 'none' }], 120, 520);
    var cs = el.querySelectorAll('.an-cai');
    for (var n = 0; n < cs.length; n++) anima(cs[n], [{ opacity: 0, transform: 'scale(.2)' }, { opacity: 1, transform: 'none' }], 260 + n * 40);
    rola(el.querySelector('.an-vd>b'));
    rola(el.querySelector('.an-gan>b'));
  }

  // ---------- Peças do cartão (desenho app-completo.html) ----------
  // Desenhos que ficam uma vez na página (anuncios.js, DESENHOS).
  function ic(nome) {
    return '<svg class="an-i" aria-hidden="true"><use href="#an-i-' + nome + '"/></svg>';
  }
  // Número curto, sem sinal: 950, 12,3K, 1,2M.
  function curto(n) {
    n = Math.abs(n);
    if (n < 1000) return String(Math.round(n));
    var m = n >= 999950;
    return String(Math.round(n / (m ? 1e5 : 100)) / 10).replace('.', ',') + (m ? 'M' : 'K');
  }
  function sinal(n) {
    return n < 0 ? '−' : '+';
  }
  function nomeDe(ad) {
    return ad[3] || 'Jogador ' + ad[2];
  }
  function jaAbriLinha(L) {
    return L.gente ? L.gente.every(jaAbriLinha) : L.rs.every(jaAbri);
  }

  // ---------- Trades iguais de pessoas diferentes: um cartão só ----------
  // Só na lista da tela: estado.linhas continua com uma linha por pessoa (Início, avisos).
  // Cartão = { id: 'g' + a trade, gente: [linhas], rs e quando da pessoa da vez }, no lugar do
  // primeiro. estado.vez[id] = { p: pessoa, fica: ele tocou nela já aberta }.
  function pessoaL(L) { return pessoa(L.rs[0].ad); }
  function porNaVez(C, L) {
    C.rs = L.rs;
    C.quando = L.quando;
  }
  function juntar(linhas) {
    var por = {};
    var saida = [];
    linhas.forEach(function (L) {
      var k = 'g' + chaveTrade(L.rs[0]);
      if (por[k]) { por[k].gente.push(L); return; }
      por[k] = { id: k, gente: [L] };
      saida.push(por[k]);
    });
    return saida.map(function (C) {
      var g = C.gente;
      if (g.length < 2) return g[0];
      var v = estado.vez[C.id];
      porNaVez(C, (v && g.filter(function (L) { return pessoaL(L) === v.p && (v.fica || !jaAbriLinha(L)); })[0]) ||
        (!v && g.filter(doAviso)[0]) || g.filter(function (L) { return !jaAbriLinha(L); })[0] || g[0]);
      return C;
    });
  }
  // A próxima não aberta, depois da pessoa da vez (que ele está abrindo agora).
  function passarVez(C) {
    var g = C.gente;
    var k = g.map(pessoaL).indexOf(pessoaL(C));
    var l = g.slice(k + 1).concat(g.slice(0, k)).filter(function (L) { return !jaAbriLinha(L); });
    estado.vez[C.id] = { p: pessoaL(l[0] || C) };
  }
  function escolherPessoa(C, p) {
    var L = C.gente.filter(function (x) { return pessoaL(x) === p; })[0];
    if (!L) return;
    estado.vez[C.id] = { p: p, fica: jaAbriLinha(L) };
    porNaVez(C, L);
  }
  // As fotos: até 10. Passou disso, as não abertas têm lugar antes das abertas (menos a última
  // que ele abriu), então as outras entram conforme ele abre.
  function fotosHtml(C) {
    if (!C.gente) return '';
    var vez = pessoaL(C);
    function em(L) { return Math.max.apply(null, chavesDe(L.rs[0]).map(function (k) { return ABERTOS[k] || 0; })); }
    var ult = Math.max.apply(null, C.gente.map(em));
    var l = C.gente.map(function (L, n) {
      var ja = jaAbriLinha(L);
      return { L: L, n: n, ja: ja, o: pessoaL(L) === vez ? 0 : ja && em(L) === ult ? 1 : ja ? 3 : 2 };
    });
    l = l.sort(function (a, b) { return a.o - b.o || a.n - b.n; }).slice(0, 10).sort(function (a, b) { return a.n - b.n; });
    return '<div class="an-esc">' + l.map(function (x) {
      return '<button type="button" data-quem="' + esc(pessoaL(x.L)) + '" aria-label="' + esc(nomeDe(x.L.rs[0].ad)) + (x.ja ? ', aberta' : '') + '" aria-pressed="' + (x.o === 0) + '"' + (x.ja ? ' class="ok"' : '') + '>' +
        ic('face') + (x.ja ? '<i class="an-ok">' + ic('ok') + '</i>' : '') + '</button>';
    }).join('') + '</div>';
  }
  // Os dois lados e os Robux de cada um (a abertura, que é o que se manda primeiro).
  function ladosDe(r) {
    var g = primeiro(r);
    return { g: g, recebe: g === r ? r.robux || 0 : 0, da: g.robuxDou || 0 };
  }
  function ladoHtml(rotulo, itens, robux, tot, lado) {
    var q = '';
    for (var n = 0; n < Math.max(4, itens.length); n++) {
      var i = itens[n];
      q += i ? '<button type="button" class="an-q" aria-expanded="false" aria-label="' + esc(i.nome) + '" data-q="' + lado + ',' + n + '">' + miniatura(i.id) +
        (podeCair(i) ? '<i class="an-cai">' + ic('cai') + '</i>' : '') + '</button>' : '<i class="an-q vz"></i>';
    }
    return '<div class="an-ld"><h2>' + rotulo + '</h2><span class="v">' + ic('x') + curto(tot.value) + '</span>' +
      '<span class="r"><i>RAP</i>' + ic('x') + curto(tot.rap) + '</span></div><div class="an-q4">' + q + '</div>' +
      (robux ? '<span class="an-mr">+ ' + ic('x') + fmtNum(robux) + ' Robux</span>' : '');
  }
  function ladosHtml(r) {
    var l = ladosDe(r);
    return ladoHtml('Você recebe', l.g.rec, l.recebe, l.g.tr, 'rec') + '<div class="an-vs">' + ic('troca') + '</div>' +
      ladoHtml('Você dá', l.g.dou, l.da, l.g.td, 'dou');
  }
  // A cor da % segue o VEREDITO, como no Avaliar (pagar pouco num upgrade que vale a
  // pena é verde).
  function corDe(r) {
    var c = corVeredito(primeiro(r).v);
    return c === 'pos' || c === 'muito' ? 'pos' : c === 'neg' || c === 'nenhum' ? 'neg' : c === 'cuidado' ? 'warn' : '';
  }
  function pctInt(r) {
    var p = primeiro(r).pct;
    if (p == null) return '—';
    p = Math.round(p);
    return p > 999 ? '+999%' : (p < 0 ? '−' : '') + Math.abs(p) + '%';
  }
  // Rodapé: a %, o ganho em value e a diferença de RAP; o toque abre os motivos.
  function vereditoHtml(r) {
    var g = primeiro(r);
    var dv = g.tr.value - g.td.value;
    var dr = g.tr.rap - g.td.rap;
    var p = pctInt(r);
    var h = '<button type="button" class="an-vd ' + corDe(r) + '" aria-expanded="false" data-v="1" aria-label="Resultado: ' + p + '. Ver por quê">';
    return h + '<b' + (p.length > 2 ? ' class="dois"' : '') + '>' + p + '</b><span class="an-gan">' + ic('x') + '<b>' + sinal(dv) + (Math.abs(dv) < 1e6 ? fmtNum(Math.abs(dv)) : curto(dv)) +
      '</b><span class="cz">' + ic('x') + '</span><small><b>' + sinal(dr) + curto(dr) + '</b> RAP</small></span></button>';
  }
  // Por quê: '+' a favor, '-' contra (o texto já escapado).
  function motivosDe(r) {
    var l = ladosDe(r);
    var g = l.g;
    var dv = g.tr.value - g.td.value;
    var v = ic('x') + curto(dv);
    var m = [];
    var noRec = {};
    var ditos = {};
    if (g.tipo === 'upgrade' || r.tipo === 'upgrade') {
      m.push((g.dou.length === 1 ? '+Você troca 1 item por ' : '+Você junta ' + g.dou.length + ' itens em ') + g.rec.length + (g.rec.length === 1 ? ' maior.' : ' maiores.'));
      if (dv > 0) m.push('+E ainda ganha ' + v + '.');
      else if (dv < 0) m.push('-Paga ' + v + ' a mais, ' + (-g.pct <= PA.upAbertura + 1 ? 'o normal em upgrade.' : -g.pct <= PA.rec.upMax ? 'no limite para upgrade.' : 'demais para um upgrade.'));
    } else if (r.tipo === 'downgrade') {
      m.push(dv < 0 ? '-Você divide em ' + g.rec.length + ' itens e perde ' + v + '.' :
        g.pct < PA.rec.downMin ? '-Você divide em ' + g.rec.length + ' itens e ganha só ' + v + '.' : '+Você divide em ' + g.rec.length + ' itens e ganha ' + v + '.');
    } else m.push(dv > 0 ? '+Você ganha ' + v + '.' : dv < 0 ? '-Você perde ' + v + '.' : '+O value é igual dos dois lados.');
    if (g.dou.some(podeCair)) m.push('+Você sai de um item que pode cair.');
    g.rec.forEach(function (i) {
      noRec[i.id] = 1;
      if (ditos[i.id]) return;
      ditos[i.id] = 1;
      if (podeCair(i)) m.push('-' + esc(i.nome) + ' pode cair.');
      if (corGiro(i) === 'neg') m.push('-' + esc(i.nome) + ' vende pouco.');
    });
    g.dou.forEach(function (i) {
      if (noRec[i.id] === 1) { noRec[i.id] = 2; m.push('-' + esc(i.nome) + ' está dos dois lados.'); }
    });
    if (r.pedeMeu) m.push('+A pessoa quer exatamente um item seu.');
    // liq: no Diário o número já é o que caiu na conta.
    if (l.recebe && !r.liq) m.push('-Dos Robux, chegam ' + ic('x') + fmtNum(Math.floor(l.recebe * (1 - P.taxaRobux))) + ' (taxa de ' + Math.round(P.taxaRobux * 100) + '%).');
    return m;
  }
  function genteHtml(L) {
    return '<div class="an-gente">' + ic('face') + '<span class="q"><b>' + esc(nomeDe(L.rs[0].ad)) + '</b><small>' + haQuanto(L.quando) +
      (L.gente ? ', ' + (L.gente.map(pessoaL).indexOf(pessoaL(L)) + 1) + ' de ' + L.gente.length : '') + '</small></span></div>';
  }
  // v7.8: "Abrir trade" com a chave do anúncio (o toque marca "já abri" por PA.jaAbriDias
  // dias; ver abrirTrade). O href fica para o caso de a página não pegar o toque.
  function botaoTrade(r) {
    return '<a class="btn" href="https://www.roblox.com/users/' + r.ad[2] + '/trade" data-abrir="' + esc(chaveDe(r)) + '" data-u="' + esc(r.ad[2]) + '">' + ic('abre') + 'Abrir trade</a>';
  }
  function cartaoHtml(L, luz) {
    var r = L.rs[0];
    // Já aberta: encolhe; o toque mostra a trade inteira (janTrade).
    if (jaAbriLinha(L)) {
      return '<button type="button" class="li an-ab" data-gente="1"><span class="foto">' + ic('face') + '</span><span class="q"><b>' + esc(nomeDe(r.ad)) + (L.gente ? ' e mais ' + (L.gente.length - 1) : '') +
        '</b><small>✓ Aberta</small></span><strong class="' + corDe(r) + '">' + pctInt(r) + '</strong></button>';
    }
    return '<article class="an-c">' + (luz ? '<span class="an-luz"><i></i></span>' : '') + genteHtml(L) + ladosHtml(r) +
      '<div class="an-pe">' + vereditoHtml(r) + (L.gente && jaAbri(r) ? '<button type="button" class="btn sec" data-desm="0">Desmarcar</button>' : botaoTrade(r)) + '</div>' + fotosHtml(L) + '</article>';
  }

  // ---------- Balão (item e motivos) ----------
  // Mora no body, preso ao lugar tocado: acima do alvo ou, sem espaço, embaixo. Um por vez.
  function fecharBalao() {
    var b = $('an-bal');
    if (!b) return;
    b.parentNode.removeChild(b);
    if (estado.alvoBal) estado.alvoBal.setAttribute('aria-expanded', 'false');
    estado.alvoBal = null;
  }
  function abrirBalao(alvo, html, largo) {
    var mesmo = estado.alvoBal === alvo;
    fecharBalao();
    if (mesmo) return;
    var b = document.createElement('div');
    b.id = 'an-bal';
    b.className = largo ? 'largo' : '';
    b.setAttribute('role', 'dialog');
    b.innerHTML = html;
    document.body.appendChild(b);
    var r = alvo.getBoundingClientRect();
    var cima = r.top - b.offsetHeight - 8 >= 8;
    // Dentro da janela, que é fixa, o balão também é.
    var fixo = !!alvo.closest('.folha');
    var x = Math.max(12, Math.min(r.left + r.width / 2 - b.offsetWidth / 2, window.innerWidth - b.offsetWidth - 12));
    b.style.position = fixo ? 'fixed' : 'absolute';
    b.style.left = x + 'px';
    b.style.top = (cima ? r.top - b.offsetHeight - 8 : r.bottom + 8) + (fixo ? 0 : window.pageYOffset) + 'px';
    b.style.transformOrigin = (r.left + r.width / 2 - x) + 'px ' + (cima ? '100%' : '0');
    alvo.setAttribute('aria-expanded', 'true');
    estado.alvoBal = alvo;
    anima(b, [{ opacity: 0, transform: 'scale(.85)' }, { opacity: 1, transform: 'none' }], 0, 272);
    umAum(b.querySelectorAll('p,li'));
  }
  // Last = o menor preço à venda agora (bestDe). Sem guardado, pede só o do item, pela ponte da
  // ficha. LAST = { id: { b: preço ou 0, pede, ate: até quando vale } }: não pede a cada toque.
  var LAST = {};
  function lastHtml(i) {
    var b = bestDe(i) || (LAST[i.id] && LAST[i.id].b);
    if (!b) return LAST[i.id] && LAST[i.id].pede ? '…' : 'Sem preço';
    return (i.rap == null || b === i.rap ? '' : b > i.rap ? '<i class="pos">↑</i>' : '<i class="neg">↓</i>') + ic('x') + fmtNum(b);
  }
  function pedirLast(i) {
    var id = String(i.id);
    if (bestDe(i) || (LAST[id] && LAST[id].ate > Date.now())) return;
    LAST[id] = { b: 0, pede: true, ate: Date.now() + 20000 };
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = P.ponte + 'cartao?id=' + encodeURIComponent(id) + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    setTimeout(function () { if (LAST[id].pede) chegouLast({ id: id, erro: 1 }); }, 20000);
  }
  // res = a resposta da ponte (receberCartao, cartao.js). Sem preço vale 30 min; falha, 5.
  function chegouLast(res) {
    var id = String(res.id);
    LAST[id] = { b: res.best > 0 ? res.best : 0, ate: Date.now() + (res.best > 0 || res.paginaOk ? 30 : 5) * 60000 };
    var el = $('an-last');
    if (el && el.thItem && String(el.thItem.id) === id) el.innerHTML = lastHtml(el.thItem);
  }
  function balaoItem(alvo, i) {
    if (estado.alvoBal !== alvo) pedirLast(i);
    var ln = LN[i.id];
    var c = corGiro(i);
    function lin(a, x) { return '<p>' + a + '<span>' + x + '</span></p>'; }
    abrirBalao(alvo, '<b>' + esc(i.nome) + '</b>' +
      lin('Value', i.value != null ? '<span class="v">' + ic('x') + fmtNum(i.value) + '</span>' : '—') +
      lin('RAP', ic('x') + fmtNum(i.rap)) +
      '<p>Last<span id="an-last">' + lastHtml(i) + '</span></p>' +
      lin('Demanda', (i.dem >= 0 ? esc(P.demandaCurta[i.dem]) : '—') +
        (ln && ln.v != null && ln.tv ? ' · <i class="' + (c === 'cin' ? '' : c) + '">' + esc(ln.tv) + '</i>' : '')));
    var el = $('an-last');
    if (el) el.thItem = i;
  }
  function motivosHtml(r, cls) {
    return '<ul class="an-pq' + (cls ? ' ' + cls : '') + '">' + motivosDe(r).map(function (m) {
      return '<li><u' + (m.charAt(0) === '+' ? '>' + ic('mais') : ' class="n">' + ic('menos')) + '</u><div>' + m.slice(1) + '</div></li>';
    }).join('') + '</ul>';
  }
  function balaoMotivos(alvo, r) {
    abrirBalao(alvo, motivosHtml(r), true);
  }

  // O número no botão do filtro (itens escolhidos + a forma) e o "Ver N trades" da janela.
  // O "Ver" é refeito com a lista, porque a nota tira linhas quando as vendas chegam.
  function desenharFiltro() {
    var n = estado.dou.length + (estado.forma !== 'todos' ? 1 : 0);
    var bf = $('an-filtrar');
    if (n) bf.setAttribute('data-n', n);
    else bf.removeAttribute('data-n');
    bf.setAttribute('aria-label', 'Filtro' + (n ? ': ' + n + (n > 1 ? ' ativos' : ' ativo') : ''));
    var ver = $('af-ver');
    if (!ver) return;
    var q = estado.linhas.filter(aparece).length;
    ver.textContent = !estado.carregou || estado.trocou ? 'Ver trades' : q ? 'Ver ' + q + (q === 1 ? ' trade' : ' trades') : 'Nenhuma trade';
  }
  // Nada para mostrar: diz o motivo e o que fazer (vale também no celular sem dados).
  function nadaHtml(titulo, texto, acao, botao) {
    return '<div class="meio"><span class="ic">' + ic('lupa') + '</span><b>' + titulo + '</b><small>' + texto + '</small>' +
      '<button type="button" class="btn" data-nada="' + acao + '">' + botao + '</button></div>';
  }
  function semTradeHtml() {
    if (!PA.meuId) return nadaHtml('Nenhuma conta ainda', 'Só o nome no Roblox, sem senha.', 'conta', 'Escolher conta');
    if (estado.item || estado.forma !== 'todos') return nadaHtml('Nenhuma trade com esse filtro', 'Os anúncios mudam toda hora.', 'limpar', 'Limpar filtro');
    return nadaHtml('Nenhuma trade agora', 'Os anúncios mudam toda hora.', 'buscar', 'Atualizar');
  }
  function buscandoHtml() {
    return '<div class="an-busca" role="status"><span>Buscando trades…</span></div>' + [58, 42, 52, 36].map(function (w) {
      return '<div class="li" aria-hidden="true"><i class="an-osso"></i><i class="an-osso" style="width:' + w + '%"></i></div>';
    }).join('');
  }
  // Troca só o que mudou: o cartão igual fica como está (não pisca, não perde o toque nem
  // recomeça a luz). ps = [{ id, h }], h = o HTML de UM elemento. Entrou = aparece aos
  // poucos; mudou de lugar = desliza do lugar antigo. Só anima o que está na tela.
  function montar(ps, anc) {
    var raiz = $('an-lista');
    var velhos = {};
    var topos = {};
    var naTela = !$('aba-anuncios').classList.contains('oculto');
    var molde = document.createElement('div');
    // O "Buscando trades…" não tem data-p.
    if (raiz.firstChild && !raiz.firstChild.hasAttribute('data-p')) raiz.innerHTML = '';
    for (var n = 0; n < raiz.children.length; n++) {
      var v = raiz.children[n];
      velhos[v.getAttribute('data-p')] = v;
      if (naTela) topos[v.getAttribute('data-p')] = v.getBoundingClientRect().top;
    }
    var ficam = {};
    ps.forEach(function (p) { ficam[p.id] = 1; });
    for (var id in velhos) if (!ficam[id]) raiz.removeChild(velhos[id]);
    ps.forEach(function (p, k) {
      var el = velhos[p.id];
      if (!el || el.thH !== p.h) {
        molde.innerHTML = p.h;
        var novo = molde.firstChild;
        novo.setAttribute('data-p', p.id);
        if (p.L) novo.setAttribute('data-l', p.id);
        novo.thH = p.h;
        if (el) raiz.replaceChild(novo, el);
        el = novo;
      }
      if (raiz.children[k] !== el) raiz.insertBefore(el, raiz.children[k] || null);
    });
    segurarAncora(anc);
    if (!naTela || calmo.matches) return;
    var novos = 0;
    ps.forEach(function (p, k) {
      var el = raiz.children[k];
      var r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      if (!(p.id in topos)) {
        anima(el, [{ opacity: 0, transform: 'scale(.95)' }, { opacity: 1, transform: 'none' }], Math.min(novos++, 8) * 35);
        detalhes(el);
      } else if (Math.abs(topos[p.id] - r.top) > 1) anima(el, [{ transform: 'translateY(' + (topos[p.id] - r.top) + 'px)' }, { transform: 'none' }]);
    });
  }
  // Ordem na tela: o anúncio do aviso; as trades já conferidas, na ordem escolhida; as que
  // ainda esperam as vendas de algum item; e, no fim, as já abertas (menos as abertas agora,
  // que só descem quando ele volta a esta tela).
  function emOrdem(lista) {
    var g = [[], [], [], []];
    lista.forEach(function (L) {
      // Trades iguais: o lugar não muda com a pessoa da vez.
      var t = L.gente || [L];
      var r = t[0].rs[0];
      g[t.some(doAviso) ? 0 : jaAbriLinha(L) && !t.some(function (x) { return x.rs.some(ficouAqui); }) ? 3 : temAlvo(r) || parteDe(r) !== 'busca' ? 1 : 2].push(L);
    });
    return [].concat.apply([], g);
  }
  function desenharLista() {
    var anc = ancoraDe();
    fecharBalao();
    desenharFiltro();
    // v9: sem as trades em que ele recebe item de nota negativa (antes do corte da lista).
    var lista = emOrdem(juntar(estado.linhas.filter(aparece)));
    estado.mostrados = [];
    estado.linhasMostradas = [];
    estado.idsTela = {};
    estado.temMais = false;
    if (!estado.carregou || estado.trocou) {
      if (estado.carregando || estado.analisando) $('an-lista').innerHTML = buscandoHtml();
      else montar([{ id: 'nada', h: semTradeHtml() }], null);
      return;
    }
    if (!lista.length) {
      montar([{ id: 'nada', h: semTradeHtml() }], null);
      return;
    }
    estado.linhasMostradas = lista.slice(0, (PA.maxLista || 40) + estado.extra);
    // O resto entra sozinho quando a rolagem chega perto do fim.
    estado.temMais = lista.length > estado.linhasMostradas.length;
    estado.linhasMostradas.forEach(function (C) {
      (C.gente || [C]).forEach(function (L) {
        L.rs.forEach(function (r) {
          estado.mostrados.push(r);
          itensDe(r).forEach(function (i) { estado.idsTela[i.id] = 1; });
        });
      });
    });
    // Fotos que faltam (só as que ainda não foram pedidas).
    pedirMiniaturas(Object.keys(estado.idsTela));
    // v6.13: antes de desenhar, pede as vendas que faltam.
    pedirVendasAn();
    // A luz dá a volta na melhor: a 1ª trade já conferida, na ordem por ganho.
    var melhor = estado.ordem === 'ganho' ? estado.linhasMostradas.filter(function (L) {
      return !jaAbriLinha(L) && parteDe(L.rs[0]) === 'bons';
    }).sort(function (a, b) { return (primeiro(b.rs[0]).pct || 0) - (primeiro(a.rs[0]).pct || 0); })[0] : null;
    montar(estado.linhasMostradas.map(function (L) { return { id: String(L.id), L: L, h: cartaoHtml(L, L === melhor) }; }), anc);
  }
  window.addEventListener('scroll', function () {
    if (!estado.temMais || !$('an-lista').offsetParent) return;
    if (window.pageYOffset + window.innerHeight < document.documentElement.scrollHeight - 1200) return;
    estado.extra += PA.maxLista || 40;
    desenharLista();
  }, { passive: true });
  function desenharHora() {
    var em = estado.res && estado.res.buscadoEm;
    $('an-hora').textContent = estado.carregando || estado.analisando ? 'atualizando' : em ? haQuanto(em) : '';
  }
  setInterval(desenharHora, 30000);
  function desenharStatus() {
    var res = estado.res;
    var qtd = ((res && res.lista) || []).length;
    var ocupado = estado.carregando || !!estado.analisando;
    desenharHora();
    $('an-atualizar').setAttribute('aria-label', 'Atualizar' + (res && res.buscadoEm ? '. Busca das ' + hora(res.buscadoEm) + ', ' +
      fmtNum(estado.carregou ? estado.unicos : qtd) + ' anúncios das últimas ' + PA.horas + ' horas' : ''));
    $('an-atualizar').disabled = ocupado;
    $('an-atualizar').classList.toggle('vai', ocupado);
    var erro = res && res.erro;
    $('an-erro').classList.toggle('oculto', !erro);
    if (erro) {
      // Rolimon's em pausa: tentar antes da hora não adianta, então diz a hora.
      var pausa = res.pausaAte > Date.now();
      $('an-erro').innerHTML = '<div class="pr">' + ic('aviso') + '<span><b>' + (pausa ? 'Rolimon\'s em pausa' : 'Não deu para buscar') + '</b><small>' +
        (pausa ? 'Volta às ' + hora(res.pausaAte) + '.' : 'Veja a sua internet.') + '</small></span>' + (pausa ? '' : '<button type="button" class="btn" data-nada="buscar">Tentar</button>') + '</div>';
    }
  }
  var fotoPedida = {};
  function pedirMiniaturas(ids) {
    if (!window.thPedirMiniaturas) return;
    var faltam = ids.filter(function (id, n) { return !THUMBS[id] && !fotoPedida[id] && ids.indexOf(id) === n; });
    faltam.forEach(function (id) { fotoPedida[id] = 1; });
    // O avaliador leva só 100 por pedido (o resto se perdia): vai em pacotes.
    for (var k = 0; k < faltam.length; k += 100) {
      (function (p, n) {
        setTimeout(function () { try { window.thPedirMiniaturas(p); } catch (e) {} }, n * 400);
      })(faltam.slice(k, k + 100), k / 100);
    }
  }
  function desenhar() {
    desenharStatus();
    desenharLista();
  }

  // ---------- Busca pela ponte (página -> Scriptable -> página) ----------
  function pedir(manual) {
    if (estado.carregando || estado.analisando) return;
    estado.carregando = true;
    // A lista guardada fica parada na tela enquanto busca.
    if (estado.carregou) desenharStatus();
    else desenhar();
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
      if (estado.pedido && estado.carregou) abrirPedido();
      estado.pedido = '';
      avisarPlano();
    }, 120000);
  }
  window.receberAnuncios = function (res) {
    clearTimeout(estado.timer);
    estado.carregando = false;
    // Resposta vazia: fica com os que já estavam na tela.
    estado.res = res || { lista: (estado.res && estado.res.lista) || [], buscadoEm: estado.res && estado.res.buscadoEm, origem: 'falhou', erro: 'resposta vazia' };
    // A mesma busca de antes (↻ cedo demais ou com erro): nada muda na lista, e a
    // conferência de anúncio velho não recomeça (seriam até 15 pedidos à toa).
    if (estado.carregou && estado.res.buscadoEm && estado.res.buscadoEm === estado.buscaMostrada) {
      desenharStatus();
      desenharLista();
      avisarPlano();
      if (estado.pedido && !estado.analisando) abrirPedido();
      return;
    }
    estado.buscaMostrada = estado.res.buscadoEm;
    estado.doAviso = null;
    estado.velhoUsados = 0;
    estado.velhoBusca = (estado.velhoBusca || 0) + 1;
    estado.ficou = {};
    analisarAos(null);
  };
  // Voltou a esta tela: as trades abertas antes descem para o fim.
  window.thAbrirAnuncios = function () {
    fecharBalao();
    estado.ficou = {};
    if (!estado.carregou && !estado.analisando) pedir(false);
    else if (estado.carregou) desenharLista();
  };
  window.thAoReceberMiniaturas = function () {
    // As fotos entram no lugar (lista, janelas, Itens e Plano), sem redesenhar nada.
    trocarMiniaturas();
    avisarPlano();
  };

  // ---------- v8.24: aba Plano (plano.js) ----------
  // O Plano mora noutro arquivo: daqui ele usa o analisador, as vendas/dia (a
  // mesma fila e o mesmo cache) e a análise dos anúncios, por window.thAN.
  // v9: a tela Itens e a ficha do item também (html-inventario.js e cartao.js).
  function avisarPlano() {
    if (window.thPlanoMudou) window.thPlanoMudou();
    if (window.thItensMudou) window.thItensMudou();
    if (window.thAvaliarMudou) window.thAvaliarMudou();
    if (window.thInicioMudou) window.thInicioMudou();
  }
  // Início: a melhor trade de quem quer um item dele. preso = a que ele acabou de abrir (fica
  // na tela); mostrada = a que já está lá (não troca enquanto ainda vale). Com filtro nos
  // Anúncios, vale a última conta sem ele. Trade nova só entra conferida: com as vendas do que
  // ele recebe e sabendo se a pessoa ainda tem o item. faltaPedido = há trade nessa conferência.
  var ultimosPedidos = [];
  var faltaPedido = false;
  function conferida(r) {
    var v = r.velho ? null : velhoDe(r.ad);
    var falta;
    if (parteDe(r) === 'busca') {
      falta = degrausDe(r).some(function (g) { return g.rec.some(function (i) { return vendasAn.pendentes[i.id]; }); });
    } else if (v && v.own === false) falta = estado.velhoRefaz;
    else if (r.velho || v || !velhoChave(r.ad) || !estado.velhoPend) return true;
    else falta = true;
    if (falta) faltaPedido = true;
    return false;
  }
  function pedido(preso, mostrada) {
    faltaPedido = false;
    if (estado.carregou && !estado.item && !estado.trocou && !estado.analisando) ultimosPedidos = estado.grupos.match;
    var l = ultimosPedidos.filter(function (L) {
      var r = L.rs[0];
      if (preso && chaveDe(r) === preso) return true;
      return !jaAbriLinha(L) && aparece(L) && parteDe(r) !== 'ruim' && corDe(r) !== 'neg' && primeiro(r).dou.every(function (i) { return !estado.ocultos[i.id]; }) &&
        ((mostrada && chaveDe(r) === mostrada && parteDe(r) === 'bons') || conferida(r));
    }).sort(function (a, b) { return (primeiro(b.rs[0]).pct || 0) - (primeiro(a.rs[0]).pct || 0); });
    function com(k) { return k && l.filter(function (L) { return chaveDe(L.rs[0]) === k; })[0]; }
    var L = com(preso) || com(mostrada) || l[0];
    if (!L) return null;
    var r = L.rs[0];
    return { chave: chaveDe(r), u: r.ad[2] || '', r: r, g: primeiro(r), gente: genteHtml(L), lados: ladosHtml(r), motivos: motivosHtml(Object.assign({}, r, { pedeMeu: false }), 'solto') };
  }
  // deNovo = pede também o que já foi pedido nesta abertura e não está a caminho (Ideias).
  function pedirLinhas(ids, deNovo) {
    var novos = ids.filter(function (id) { return deNovo ? !vendasAn.pendentes[id] : !vendasAn.pedidosPor[id]; });
    if (!novos.length) return;
    novos.forEach(function (id) { vendasAn.pedidosPor[id] = 1; vendasAn.pendentes[id] = 1; });
    var tam = Math.max(1, (P.maxItens || 4) * 2);
    for (var j = 0; j < novos.length; j += tam) {
      (function (p, n) {
        setTimeout(function () {
          var f = document.createElement('iframe');
          f.style.display = 'none';
          // i=1: pedido das Ideias (o painel conta, para o limite valer por abertura do app).
          f.src = P.ponte + 'linhas?ids=' + p.join(',') + (deNovo ? '&i=1' : '') + '&t=' + Date.now() + n;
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
    AN: AN, P: P, PA: PA, esc: esc, miniatura: miniatura, vendas: vendasDe, nota: notaDe,
    linha: function (id) { return LN[id]; },
    pendente: function (id) { return !!vendasAn.pendentes[id]; },
    jaPedido: function (id) { return !!vendasAn.pedidosPor[id]; },
    // Há anúncios sendo lidos ou vendas a caminho?
    ocupado: function () { return estado.carregando || estado.analisando || Object.keys(vendasAn.pendentes).length > 0; },
    pedirLinhas: pedirLinhas, pedirMiniaturas: pedirMiniaturas,
  };

  // ---------- Metas (os antigos alvos) ----------
  // window.thAlvos é usado pela ficha do item (cartao.js) e por Itens > Metas
  // (html-inventario.js). Toda mudança grava no iPhone (ponte 'alvos') e refaz a lista.
  function aoMudarAlvos() {
    gravarAlvos();
    // v8.24: alvo novo muda a análise (entra a conta do alvo), não só o desenho.
    if (estado.carregou) processar();
    else avisarPlano();
  }
  // Os Robux salvos mudaram: a conta da meta (comAlvo) pode alcançar mais ou menos.
  window.thAnunciosSaldo = function () {
    if (estado.carregou) processarFundo();
    avisarPlano();
  };
  window.thAlvos = {
    tem: ehAlvo,
    qtd: function () { return ALVOS.length; },
    lista: function () { return ALVOS.slice(); },
    definir: function (l) {
      if (l.join() === ALVOS.join()) return;
      ALVOS = l.slice();
      aoMudarAlvos();
    },
    alternar: function (id) {
      id = String(id);
      var k = ALVOS.indexOf(id);
      if (k >= 0) ALVOS.splice(k, 1);
      else ALVOS.push(id);
      aoMudarAlvos();
      return k < 0;
    },
  };
  // Busca no catálogo (Metas): nome ou sigla, do maior value para o menor.
  var indiceBusca = null;
  function buscarCatalogo(q) {
    if (!indiceBusca) {
      var C = D.catalogo;
      indiceBusca = Object.keys(C).map(function (id) {
        var c = C[id];
        return [id, String(c[0]).toLowerCase(), String(c[1] || '').toLowerCase(), valorCat(c)];
      }).sort(function (x, y) { return y[3] - x[3]; });
    }
    var exatos = [];
    var outros = [];
    var max = P.maxBusca || 30;
    indiceBusca.forEach(function (x) {
      if (q && x[2] && x[2] === q) exatos.push(x[0]);
      else if (outros.length < max && (x[1].indexOf(q) >= 0 || (x[2] && x[2].indexOf(q) === 0))) outros.push(x[0]);
    });
    return exatos.concat(outros).slice(0, max);
  }
  // Quem pede o item nos anúncios já lidos, uma vez por pessoa (o anúncio mais recente).
  // null = os anúncios ainda não foram lidos nesta abertura.
  function quemPede(id) {
    if (!estado.res) return null;
    var por = {};
    (estado.res.lista || []).forEach(function (ad) {
      if ((AN.meuId && ad[2] === AN.meuId) || !(ad[6] || []).some(function (x) { return String(x) === String(id); })) return;
      var p = pessoa(ad);
      if (!por[p] || (ad[1] || 0) > (por[p][1] || 0)) por[p] = ad;
    });
    return Object.keys(por).map(function (p) {
      var k = chaveAnuncio(por[p]);
      return { nome: nomeDe(por[p]), u: por[p][2] || 0, em: por[p][1], chave: k, ja: !!ABERTOS[k] };
    }).sort(function (a, b) { return (b.em || 0) - (a.em || 0); });
  }
  // "Usar nas trades" (ficha do item): desligado, o item e as cópias dele ficam fora de
  // Anúncios, Ideias e Início. Gravado no iPhone (ponte 'meusitens').
  function alternarUso(id) {
    if (estado.ocultos[id]) delete estado.ocultos[id];
    else estado.ocultos[id] = 1;
    gravarOcultos();
    montarMeus(invAtual());
    reanalisar();
    return !estado.ocultos[id];
  }
  Object.assign(window.thAN, {
    ic: ic, curto: curto, sinal: sinal, anima: anima, umAum: umAum, rola: rola, haQuanto: haQuanto, celula: celula, detalhes: detalhes,
    aberta: function (chave) { return !!ABERTOS[chave]; },
    // Peças da trade, iguais em todas as telas. tr = { rec, dou, recebe, da, tr, td, v, pct, tipo }.
    ladoHtml: ladoHtml, vereditoHtml: vereditoHtml, motivosHtml: motivosHtml, balaoItem: balaoItem, chegouLast: chegouLast,balaoMotivos: balaoMotivos, fecharBalao: fecharBalao,
    calmo: function () { return calmo.matches; },
    noFundo: noFundo, fecharJan: fecharJan,
    podeCair: podeCair, best: bestDe, corGiro: corGiro, carteira: carteira, saldo: saldoAn, fama: famaDe,
    buscar: buscarCatalogo, quemPede: quemPede, abrirTrade: abrirTrade,
    // Lê os anúncios (a mesma busca e o mesmo cache da aba) se ainda não leu.
    lerAnuncios: function () { if (!estado.carregou) pedir(false); },
    leuAnuncios: function () { return estado.carregou || !!estado.res; },
    buscarAnuncios: function () { pedir(true); },
    pedido: pedido,
    faltaPedido: function () { return faltaPedido; },
    // Só falta o Best de agora para saber se o item (da carteira) pode cair?
    talvezCaia: function (i) {
      return i.vb >= AVISO_MIN_VB && i.value != null && i.value >= (1 + PA.giro.riscoPct / 100) * (i.rap || 0);
    },
    desmarcar: function (chave) { desmarcarTrade(chave); mostrarMarcas(); },
    buscandoAnuncios: function () { return estado.carregando || !!estado.analisando; },
    usa: function (id) { return !estado.ocultos[id]; },
    alternarUso: alternarUso,
    // Anúncios só com as trades em que ele dá este item.
    verTrades: function (uaid) {
      estado.forma = 'todos';
      estado.linhas = estado.grupos.todos;
      estado.dou = [String(uaid)];
      valerItens();
      window.thAba('anuncios');
    },
  });

  // ---------- Janela do meio (#af-folha): uma só, com 3 vistas ----------
  // estado.jan = { v: 'filtro' | 'pega' (escolher até 4 itens) | 'trade' (a trade já aberta),
  // L: linha, volta: veio do filtro }.
  function distintos(l) {
    var vistos = {};
    return l.filter(function (i) {
      if (vistos[i.id]) return false;
      vistos[i.id] = true;
      return true;
    });
  }
  function opcoes(mapa, campo) {
    var h = '<div class="an-sol' + (campo === 'forma' ? ' q4' : '') + '">';
    for (var k in mapa) h += '<button type="button" data-' + campo + '="' + k + '" aria-pressed="' + (estado[campo] === k) + '">' + mapa[k] + '</button>';
    return h + '</div>';
  }
  function totalDou() {
    var t = 0;
    itensDou().forEach(function (i) { t += i.vb; });
    return t ? ic('x') + curto(t) : '';
  }
  // Item num quadro com o value embaixo; escolhido = borda roxa e ✓.
  // hold = mostra o relógio no item em hold.
  function celula(i, atrib, on, hold) {
    return '<button type="button" class="an-cel" ' + atrib + ' aria-pressed="' + on + '" aria-label="' + esc(i.nome) + '"><span class="an-q">' + miniatura(i.id) +
      (hold && i.hold ? '<span class="in-re so">' + ic('relogio') + '</span>' : '') + '<i class="an-ok">' + ic('ok') + '</i></span><small>' + curto(i.vb) + '</small></button>';
  }
  function janFiltro() {
    var dou = itensDou();
    var v = '';
    for (var n = 0; n < 4; n++) {
      v += dou[n] ? '<button type="button" class="an-q" data-tira="' + esc(dou[n].uaid) + '" aria-label="Tirar ' + esc(dou[n].nome) + '">' + miniatura(dou[n].id) + '<i class="an-ok">' + ic('xis') + '</i></button>'
        : '<button type="button" class="an-q livre" data-vista="pega" aria-label="Escolher item">' + ic('mais') + '</button>';
    }
    return '<div class="fo-topo"><b>Filtro</b></div><h3>Mostrar</h3>' + opcoes(FORMAS, 'forma') + '<h3>Ordenar</h3>' + opcoes(ORDENS, 'ordem') +
      '<h3>Eu dou estes itens<span>' + totalDou() + '</span></h3><div class="an-q4">' + v + '</div>' +
      '<div class="an-fim"><button type="button" class="btn sec" data-limpar="1">Limpar</button><button type="button" class="btn" id="af-ver" data-sai="1"></button></div>';
  }
  function janPega() {
    var on = function (i) { return estado.dou.indexOf(String(i.uaid)) >= 0; };
    // Os já escolhidos vêm primeiro.
    var l = AN.meusOrdenados.filter(on).concat(AN.meusOrdenados.filter(function (i) { return !on(i); }));
    return '<div class="fo-topo"><b>Eu dou estes itens</b><small id="af-n">' + estado.dou.length + ' de 4</small></div><div class="an-grade">' + (l.map(function (i) {
      return celula(i, 'data-pega="' + esc(i.uaid) + '"' + (estado.dou.length >= 4 && !on(i) ? ' disabled' : ''), on(i));
    }).join('') || '<p>Nenhum item ainda</p>') + '</div><div class="an-fim"><button type="button" class="btn sec" data-zera="1">Limpar</button>' +
      '<button type="button" class="btn" data-pronto="1">Pronto<span id="af-tot">' + totalDou() + '</span></button></div>';
  }
  // A trade já aberta, inteira.
  function janTrade(L) {
    var r = L.rs[0];
    return '<div class="fo-topo"><b>✓ Aberta</b><button type="button" class="mais" data-sai="1" aria-label="Fechar">' + ic('xis') + '</button></div>' + genteHtml(L) + ladosHtml(r) +
      '<div class="an-pe">' + vereditoHtml(r) + '<button type="button" class="btn sec" data-desm="0">Desmarcar</button></div>' + fotosHtml(L);
  }
  // Tira a marca da pessoa do cartão (nas trades iguais, só a da vez, que continua nele).
  function desmarcarLinha(L) {
    if (L.gente) estado.vez[L.id] = { p: pessoaL(L) };
    chavesDe(L.rs[0]).forEach(function (k) { delete estado.ficou[k]; desmarcarTrade(k); });
    mostrarMarcas();
  }
  function desenharJan() {
    var j = estado.jan;
    fecharBalao();
    $('af-folha').innerHTML = j.v === 'filtro' ? janFiltro() : j.v === 'pega' ? janPega() : janTrade(j.L);
    desenharFiltro();
  }
  function abrirJan(v, L) {
    var fechada = !estado.jan;
    estado.jan = { v: v, L: L, volta: !fechada };
    desenharJan();
    if (v !== 'trade') pedirMiniaturas(distintos(AN.todosOrdenados).map(function (i) { return i.id; }));
    if (!fechada) return;
    $('af-fundo').classList.remove('oculto');
    $('af-folha').classList.remove('oculto');
    $('af-folha').scrollTop = 0;
    // O filtro nasce do botão dele. O translateY(-50%) é o que centraliza a .folha.
    if (v === 'filtro' && window.thCasca($('af-folha'), $('af-fundo'), $('an-filtrar'), true)) return;
    anima($('af-folha'), [{ opacity: 0, transform: 'translateY(-50%) scale(.9)' }, { opacity: 1, transform: 'translateY(-50%)' }]);
  }
  // Saiu de uma vista de itens: a análise roda uma vez só, com tudo que mudou.
  function valerItens() {
    var antes = estado.item;
    lerDou();
    if (antes !== estado.item) reanalisar();
  }
  function fecharJan() {
    if (!estado.jan) return;
    if (estado.jan.v === 'filtro') window.thCasca($('af-folha'), $('af-fundo'), $('an-filtrar'), false);
    estado.jan = null;
    fecharBalao();
    $('af-fundo').classList.add('oculto');
    $('af-folha').classList.add('oculto');
    valerItens();
  }
  function reanalisar() {
    estado.extra = 0;
    if (estado.carregou) {
      estado.trocou = true;
      analisarAos(null);
    } else desenhar();
  }
  function limparFiltro() {
    estado.forma = 'todos';
    estado.linhas = estado.grupos.todos;
    estado.extra = 0;
    estado.dou = [];
    if (estado.item) valerItens();
    else desenhar();
  }

  // ---------- Toques ----------
  // No cartão (lista) e na janela da trade: item, motivos e "Abrir trade". true = tratou.
  function tocarTrade(ev, L) {
    var at = ev.target.closest('a[data-abrir]');
    if (at) {
      // Marca "já abri"; o Scriptable grava a marca antes de abrir o Roblox.
      ev.preventDefault();
      // Toque duplo: a tela acabou de mudar, então o 2º toque cairia em outra coisa.
      estado.mudoAte = Date.now() + 700;
      if (L && L.gente) passarVez(L);
      abrirTrade(at.getAttribute('data-abrir'), at.getAttribute('data-u'));
      return true;
    }
    if (!L) return false;
    var q = ev.target.closest('[data-q]');
    if (q) {
      var p = q.getAttribute('data-q').split(',');
      balaoItem(q, primeiro(L.rs[0])[p[0]][Number(p[1])]);
      return true;
    }
    var v = ev.target.closest('[data-v]');
    if (v) balaoMotivos(v, L.rs[0]);
    return !!v;
  }
  function mudo(ev) {
    if (Date.now() >= (estado.mudoAte || 0)) return false;
    ev.preventDefault();
    return true;
  }
  $('aba-anuncios').addEventListener('click', function (ev) {
    if (mudo(ev)) return;
    var bn = ev.target.closest('[data-nada]');
    if (bn) {
      var a = bn.getAttribute('data-nada');
      if (a === 'buscar') pedir(true);
      else if (a === 'conta') window.thConta();
      else limparFiltro();
      return;
    }
    var el = ev.target.closest('[data-l]');
    var L = el && estado.linhasMostradas.filter(function (x) { return String(x.id) === el.getAttribute('data-l'); })[0];
    if (tocarTrade(ev, L) || !L) return;
    var bq = ev.target.closest('[data-quem]');
    if (bq) {
      escolherPessoa(L, bq.getAttribute('data-quem'));
      desenharLista();
    } else if (ev.target.closest('[data-desm]')) desmarcarLinha(L);
    else if (ev.target.closest('[data-gente]')) abrirJan('trade', L);
  });
  $('an-filtrar').addEventListener('click', function () { abrirJan('filtro'); });
  $('af-fundo').addEventListener('click', fecharJan);
  $('af-folha').addEventListener('scroll', fecharBalao, { passive: true });
  $('af-folha').addEventListener('click', function (ev) {
    var j = estado.jan;
    if (!j || mudo(ev)) return;
    if (tocarTrade(ev, j.L)) return;
    var b = ev.target.closest('button');
    if (!b) return;
    function tem(n) { return b.hasAttribute('data-' + n) ? b.getAttribute('data-' + n) : null; }
    var x;
    if (tem('sai')) fecharJan();
    else if (tem('vista')) abrirJan(tem('vista'));
    else if (tem('pronto')) {
      if (!j.volta) { fecharJan(); return; }
      valerItens();
      estado.jan = { v: 'filtro' };
      desenharJan();
    } else if ((x = tem('forma'))) {
      estado.forma = x;
      estado.linhas = estado.grupos[x];
      estado.extra = 0;
      desenhar();
      desenharJan();
    } else if ((x = tem('ordem'))) {
      estado.ordem = x;
      for (var f in FORMAS) ordenar(estado.formas[f]);
      reagrupar();
      estado.extra = 0;
      desenhar();
      desenharJan();
    } else if (tem('limpar')) {
      limparFiltro();
      desenharJan();
    } else if ((x = tem('tira'))) {
      estado.dou.splice(estado.dou.indexOf(x), 1);
      valerItens();
      desenharJan();
    } else if (tem('zera')) {
      estado.dou = [];
      desenharJan();
    } else if ((x = tem('pega'))) {
      // Troca só o quadro tocado: a grade não volta para o começo.
      var n = estado.dou.indexOf(x);
      if (n < 0) estado.dou.push(x);
      else estado.dou.splice(n, 1);
      var cs = $('af-folha').querySelectorAll('[data-pega]');
      for (var k = 0; k < cs.length; k++) {
        var on = estado.dou.indexOf(cs[k].getAttribute('data-pega')) >= 0;
        cs[k].setAttribute('aria-pressed', on);
        cs[k].disabled = !on && estado.dou.length >= 4;
      }
      $('af-n').textContent = estado.dou.length + ' de 4';
      $('af-tot').innerHTML = totalDou();
    } else if ((x = tem('desm'))) {
      desmarcarLinha(j.L);
      fecharJan();
    } else if ((x = tem('quem'))) {
      escolherPessoa(j.L, x);
      desenharJan();
    }
  });
  // Tocar fora do balão fecha (no iPhone o toque fora pode não gerar "click", então vale o
  // início do toque).
  function foraDoBalao(ev) {
    if (!estado.alvoBal || !ev.target.closest) return;
    if (!ev.target.closest('#an-bal') && !estado.alvoBal.contains(ev.target)) fecharBalao();
  }
  document.addEventListener('click', foraDoBalao);
  document.addEventListener('touchstart', foraDoBalao, { passive: true });
  $('an-atualizar').addEventListener('click', function () { pedir(true); });

  // ---------- Início ----------
  desenhar();
  // Se o painel abriu direto nesta aba (aba pedida), já busca.
  if (!$('aba-anuncios').classList.contains('oculto')) pedir(false);
}

module.exports = { paginaAnuncios };
