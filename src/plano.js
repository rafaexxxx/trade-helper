// Parte "Ideias" da aba Trades (v9, desenho guia-trade/prototipos/app-completo.html): Todas
// (upgrade = vários por 1 e itens + Robux por 1; downgrade = seu item por 2 ou 3; e 1 por 1 só
// com ganho, numa lista só: decisão do Rafael em 01/01/2027) e as Guardadas.
// As contas (combinações, candidatos, vendas/dia) são as da aba Anúncios: a página usa
// window.thAN (fim de anuncios-pagina.js). Aqui só escolha e desenho.

function secao() {
  return '<div id="aba-plano" class="aba oculto"><div class="an-sol pl-sol">' +
    ['Todas', 'Guardadas'].map((n, k) =>
      '<button type="button" data-pl="' + ['todas', 'salvas'][k] + '" aria-pressed="' + !k + '">' + n + '</button>').join('') +
    '</div><div class="in-l" id="pl-pane"></div></div>';
}

function css() {
  return `
/* ===== Ideias ===== */
.pl-sol{margin-bottom:-4px}
.pl-topo{display:flex;align-items:center;gap:8px;min-height:44px;margin-bottom:8px}
.pl-topo b{flex:1;font-size:17px;line-height:21px}
.pl-topo .mais .an-i{width:21px;height:21px}
`;
}

// ---------- Código que roda DENTRO da página ----------
// A = window.thAN. SALDO0 = Robux salvos quando a tela foi montada (os Ajustes atualizam
// window.thSaldoRobux). GASTO0 = itens que as Ideias já pediram nesta abertura do app (a página
// pode ter sido trocada). Usa as globais do avaliador.
function paginaPlano(A, SALDO0, GASTO0) {
  var AN = A.AN;
  var PA = A.PA;
  // Vendas/dia: busca em rodadas de até PA.rec.maxBusca itens novos, com pausa, enquanto
  // falta o que mostrar, até PA.rec.buscaTeto por abertura (sem rajada). Começa sozinha
  // (porTras); as vendas guardadas no iPhone já montam a lista na hora.
  var est = {
    sec: 'todas', ativo: false, cache: null, timer: null, trocas: [],
    pedidos: {}, gasto: GASTO0,
    rodando: false, livreEm: 0, proxima: null, aguarda: false, fixos: [],
    // livres = itens que o "Atualizar" deixa pedir de novo; ate = quando o "Preparando" acaba.
    livres: {}, ate: 0, fimEspera: null,
    // tras = nova tentativa da busca por trás; feito = as contas (dados()) em que ela acabou.
    tras: null, feito: null,
  };
  // A busca por trás começa este tempo depois da página (Início e Anúncios vão antes).
  var TRAS_MS = 6000;
  // "Preparando" fica no máximo este tempo; a busca continua por trás.
  var ESPERA_MS = 5000;
  // Por forma: até 5 recebendo 1 item e até 5 downgrades (10 na lista).
  var MAX_TROCAS = 5;
  // Com 1 item livre, os 8 de 1 por 1 mais perto do meio da faixa têm as vendas
  // buscadas antes dos outros.
  var UM_PRIMEIRO = 8;
  // 1 por 1: testado com os seus 3 maiores itens livres (itens diferentes).
  var UM_ITENS = 3;

  function $(id) { return document.getElementById(id); }
  function saldo() { return typeof window.thSaldoRobux === 'number' ? window.thSaldoRobux : SALDO0; }

  // ---------- Contas (sem vendas): refeitas quando mudam os itens ou os Robux ----------
  function dados() {
    var s = saldo();
    var c = est.cache;
    if (c && c.meus === AN.meusOrdenados && c.saldo === s) return c;
    // Robux novos (Ajustes): outros candidatos, então a busca de vendas recomeça do zero.
    if (c && c.saldo !== s) est.gasto = 0;
    est.fixos = [];
    var fica = 1 - A.P.taxaRobux;
    var topo = AN.somaTopo();
    var cands = AN.candidatos();
    // Vários por 1.
    var up = [];
    for (var k = 0; k < cands.length && up.length < 30; k++) {
      if (caindo(cands[k])) continue;
      var u = AN.contaUpgrade(cands[k]);
      if (u && aprovada(u.dou, 0, [cands[k]])) up.push({ item: cands[k], dou: u.dou });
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
        if (a && aprovada(a.dou, a.robux, [comR[j]])) robA.push({ item: comR[j], dou: a.dou, robux: a.robux });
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
    est.cache = { meus: AN.meusOrdenados, saldo: s, up: up, robA: robA, um: um, down: AN.contasDowngrade(cands) };
    return est.cache;
  }
  // A mesma conta do Avaliar: aqui não aparece troca que lá sai "Não vale a
  // pena" ou "Cuidado" (só de "Troca justa" para cima).
  function nivel(dou, robux, rec) {
    var td = somarLado(dou, robux, false, A.P);
    var tr = somarLado(rec, 0, false, A.P);
    var v = calcularVeredito(dou, rec, td, tr, tipoTrocaLados(td, tr), 0, A.P);
    return v && v.nivel != null ? v.nivel : -1;
  }
  function aprovada(dou, robux, rec) { return nivel(dou, robux, rec) >= 2; }
  // Não se paga OP por item com o value caindo.
  function caindo(i) { return i.tend === 0; }
  // Ordem de teste (quem tem as vendas buscadas primeiro): o mais perto do alvo,
  // e cada nível de demanda vale 5% de distância (sem demanda no Rolimon's, conta
  // a mínima até as vendas chegarem: demDe).
  function porAlvo(l, alvo) {
    function nota(i) { return Math.abs(i.vb - alvo) / alvo - 0.05 * (demDe(i) || 0); }
    return l.slice().sort(function (a, b) { return nota(a) - nota(b); });
  }
  // 1 por 1: você dá o seu item + Robux (até o saldo e até metade do RAP do
  // item) por 1 item. O outro recebe (1 − taxa) dos Robux: o que chega a ele fica
  // de upMin a upMax % acima do value (a régua do upgrade), com os Robux mínimos.
  // Sem Robux quando o seu item sozinho já fica na faixa; aí é 1 por 1 puro e o Avaliar só
  // chama de justa até FAIXA_JUSTA_PCT (aprovada() tira o que passa disso).
  // Só item que vale MAIS que o seu: 1 por 1 no zero a zero ou perdendo não é ideia.
  function umPorUm(x, s) {
    var r = [];
    if (!(x.vb > 0)) return r;
    var maxR = s >= 10 ? Math.floor(Math.min(s, x.rap * 0.5) / 10) * 10 : 0;
    var fica = 1 - A.P.taxaRobux;
    var lo = 1 - PA.rec.upMin / 100;
    var hi = 1 - PA.rec.upMax / 100;
    // Sem Robux salvos: também o item um pouco maior que o seu, dentro da troca justa.
    var justo = maxR ? 0 : x.vb * (1 + A.P.faixa / 100);
    var cs = AN.candidatos(Math.max((x.vb + fica * maxR) * lo, justo)).filter(function (i) { return i.id !== x.id && i.vb > x.vb && !caindo(i); });
    // Alvo: o meio entre o seu item e o máximo que os Robux alcançam.
    cs = porAlvo(cs, x.vb + fica * maxR / 2);
    for (var k = 0; k < cs.length && r.length < 30; k++) {
      var i = cs[k];
      var gMin = i.vb / lo;
      var robux = gMin > x.vb && i.vb > justo ? Math.ceil((gMin - x.vb) / fica / 10 - 1e-9) * 10 : 0;
      var chega = x.vb + fica * robux;
      if (robux > maxR || chega > i.vb / hi + 1e-6 || !aprovada([x], robux, [i])) continue;
      r.push({ item: i, dou: [x], robux: robux });
    }
    return r;
  }

  // ---------- Giro (vendas/dia) e demanda ----------
  // Demanda do item: a do Rolimon's; sem ela (semDem, de AN.candidatos), a estimada pelas
  // vendas/dia, com a régua da tela do item (CARTAO_DEMANDA_VENDAS). Antes das vendas, a
  // mínima, para o item não ir para o fim.
  function demDe(i) {
    if (!i.semDem) return i.dem;
    var v = A.vendas(i);
    if (v == null) return PA.rec.planoDemMin;
    return (A.P.demVendas || []).filter(function (l) { return v >= l; }).length;
  }
  function verde(i) {
    var v = A.vendas(i);
    return v != null && !vermelho(i) && giroCor(v, valorEfetivo(i), PA.giro) === 'pos';
  }
  // Vendas já pedidas nesta abertura (daqui ou de outra tela).
  function jaPedi(id) { return !!est.pedidos[id] || (A.jaPedido(id) && !est.livres[id]); }
  // Ainda pode ser verde: verde, ou sem vendas e ainda não buscado (ou buscando).
  function pode(i) {
    if (A.vendas(i) != null) return verde(i);
    return jaPedi(i.id) ? A.pendente(i.id) : true;
  }
  // v9: sai da lista = nota do item negativa (a mesma dos Anúncios), ou sem demanda no
  // Rolimon's e as vendas mostram menos que a mínima.
  function vermelho(i) {
    return (!!i.semDem && A.vendas(i) != null && demDe(i) < PA.rec.planoDemMin) || A.nota(i) < 0;
  }
  // Vendas já vistas e item aprovado na nota.
  function visto(i) { return A.vendas(i) != null && !vermelho(i); }
  // Ainda pode ser não vermelho: visto, ou ainda sem vendas.
  function podeMedio(i) { return A.vendas(i) != null ? !vermelho(i) : pode(i); }
  // Até n downgrades sem repetir item recebido; o mesmo item seu, no máximo 2
  // vezes (com poucos itens livres, o que precisar para chegar a n). vales = testes em ordem: os
  // que passam no 1º vêm antes (ex.: [verde, visto] = verdes, depois os médios).
  function pares(lista, vales, n) {
    var usados = {};
    var meus = {};
    var saida = [];
    var cap = Math.max(2, Math.ceil(n / Math.max(1, AN.meus.length)));
    vales.forEach(function (vale) {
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
      return { x: x, k: k, v: r.every(verde) ? 0 : 1, dem: Math.min.apply(null, r.map(function (i) { return demDe(i) || 0; })) };
    }).sort(function (a, b) { return a.v - b.v || b.dem - a.dem || a.k - b.k; }).map(function (o) { return o.x; });
  }
  function doItem(x) { return [x.item]; }
  function recDe(t) { return t.rec; }

  // ---------- O que cada parte mostra ----------
  // Downgrade: seu item por 2 ou 3, giro verde (depois os médios).
  function listaDown(d) {
    return emOrdem(pares(d.down, [verde, visto], MAX_TROCAS).map(function (x) {
      return { dou: [x.dar], robuxDou: 0, rec: x.rec, medio: !x.rec.every(verde) };
    }), recDe);
  }
  // Upgrade: vários por 1, itens + Robux por 1 e 1 por 1 (+ Robux), um de cada
  // tipo por vez, sem repetir o item recebido; depois verde primeiro e a demanda.
  function listaUp(d) {
    function tipo(l) {
      return emOrdem(l.filter(function (x) { return visto(x.item); }), doItem).map(function (x) {
        return { dou: x.dou, robuxDou: x.robux || 0, rec: [x.item], medio: !verde(x.item) };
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
  // As duas formas juntas: o nível do veredito (cada forma com a sua régua) primeiro; no
  // empate, o giro e a demanda de sempre.
  function listaTodas(d) {
    return emOrdem(listaUp(d).concat(listaDown(d)), recDe).map(function (x, k) {
      return { x: x, k: k, n: nivel(x.dou, x.robuxDou, x.rec) };
    }).sort(function (a, b) { return b.n - a.n || a.k - b.k; }).map(function (o) { return o.x; });
  }

  // Lista parada enquanto as vendas chegam (o toque não cai na troca errada): o que
  // já está na tela fica no lugar e o novo entra no fim. A ordem é refeita ao
  // trocar de parte (est.fixos). Os limites e o "sem repetir item" são de cada forma.
  function naTela(d) {
    var usados = { up: {}, down: {} };
    var qtd = { up: 0, down: 0 };
    var meus = {};
    var cap = Math.max(2, Math.ceil(MAX_TROCAS / Math.max(1, AN.meus.length)));
    var saida = est.fixos.filter(function (x) { return x.rec.every(visto); });
    function forma(x) { return x.rec.length > 1 ? 'down' : 'up'; }
    function marcar(x) {
      var f = forma(x);
      qtd[f]++;
      x.rec.forEach(function (i) { usados[f][i.id] = 1; });
      if (f === 'down') meus[x.dou[0].id] = (meus[x.dou[0].id] || 0) + 1;
    }
    saida.forEach(marcar);
    listaTodas(d).forEach(function (x) {
      var f = forma(x);
      if (qtd[f] >= MAX_TROCAS || x.rec.some(function (i) { return usados[f][i.id]; })) return;
      if (f === 'down' && meus[x.dou[0].id] >= cap) return;
      saida.push(x);
      marcar(x);
    });
    est.fixos = saida;
    return saida;
  }

  // ---------- Busca das vendas/dia ----------
  // Pede as vendas que faltam (grupos = itens que só servem juntos).
  function conferir(grupos) {
    var livre = Math.min(PA.rec.maxBusca, PA.rec.buscaTeto - est.gasto);
    var ids = [];
    grupos.forEach(function (g) {
      var falta = [];
      g.forEach(function (i) {
        if (A.vendas(i) != null || A.pendente(i.id)) return;
        if (!jaPedi(i.id) && ids.indexOf(i.id) < 0) falta.push(i.id);
      });
      if (ids.length + falta.length <= livre) ids = ids.concat(falta);
    });
    if (!ids.length) return;
    est.gasto += ids.length;
    ids.forEach(function (id) { est.pedidos[id] = 1; delete est.livres[id]; });
    est.rodando = true;
    A.pedirLinhas(ids, true);
  }
  // "Atualizar": o que ficou sem resposta (ou falhou) pode ser pedido de novo.
  // Item que respondeu sem vendas/dia (sv) não. Com a busca ainda rodando, só recomeça a espera.
  function deNovo() {
    est.ate = 0;
    if (est.aguarda || !AN.meus.length) return;
    est.gasto = 0;
    est.feito = null;
    var d = dados();
    d.up.concat(d.robA, d.um).map(doItem).concat(d.down.map(recDe)).forEach(function (l) {
      l.forEach(function (i) {
        var ln = A.linha(i.id);
        if (A.vendas(i) != null || A.pendente(i.id) || (ln && ln.sv)) return;
        delete est.pedidos[i.id];
        est.livres[i.id] = 1;
      });
    });
  }
  // Já tem o bastante na tela: não busca mais (os de giro médio não contam:
  // ainda pode haver verdes).
  function cheio(l) {
    return l.filter(function (t) { return !t.medio; }).length >= MAX_TROCAS;
  }
  // Downgrades com mais itens de giro já aprovado primeiro: um item bom espera só
  // o par dele, em vez de gastar a busca em pares novos do zero.
  function maisVistos(l) {
    var naLista = {};
    pares(l, [verde, visto], MAX_TROCAS).forEach(function (c) { c.rec.forEach(function (i) { naLista[i.id] = 1; }); });
    var g = [[], [], []];
    l.forEach(function (c) {
      if (!c.rec.every(function (i) { return !naLista[i.id] && podeMedio(i); })) return;
      var n = c.rec.filter(visto).length;
      // Tudo visto: nada a buscar.
      if (n < c.rec.length) g[n].push(c);
    });
    return g[2].concat(g[1], g[0]);
  }
  // Um grupo de cada forma por vez, só das formas que ainda não têm o bastante: as duas
  // dividem a mesma busca (PA.rec.buscaTeto).
  function candidatos(d) {
    var up = cheio(listaUp(d)) ? [] : candidatosUp(d);
    // Giro verde ou médio entra: busca quem ainda pode não ser vermelho.
    var down = cheio(listaDown(d)) ? [] : pares(maisVistos(d.down), [pode, podeMedio], 10).map(recDe);
    var grupos = [];
    for (var k = 0; k < Math.max(up.length, down.length); k++) {
      if (up[k]) grupos.push(up[k]);
      if (down[k]) grupos.push(down[k]);
    }
    return grupos;
  }
  function candidatosUp(d) {
    function itens(l) { return l.map(function (x) { return x.item; }).filter(podeMedio); }
    var up = itens(d.up);
    var rb = itens(d.robA);
    var um = itens(d.um);
    var grupos = [];
    // 1 item livre: os UM_PRIMEIRO de 1 por 1 mais perto do meio da faixa vão primeiro.
    if (AN.meus.length < 2) um.splice(0, UM_PRIMEIRO).forEach(function (i) { grupos.push([i]); });
    for (var k = 0; k < Math.max(up.length, rb.length, um.length); k++) {
      if (um[k]) grupos.push([um[k]]);
      if (up[k]) grupos.push([up[k]]);
      if (rb[k]) grupos.push([rb[k]]);
    }
    return grupos;
  }
  // Uma rodada por vez: espera a anterior responder, dá a pausa e só então pede.
  function buscar(d) {
    est.aguarda = false;
    // Rodada no ar: espera. O que a aba Anúncios pediu não segura a rodada: são muitos
    // itens e a fila é uma só.
    if (Object.keys(est.pedidos).some(A.pendente)) {
      est.aguarda = true;
      return;
    }
    if (est.rodando) {
      est.rodando = false;
      est.livreEm = Date.now() + PA.rec.buscaPausa;
    }
    if (est.gasto >= PA.rec.buscaTeto) return;
    var grupos = candidatos(d);
    var falta = grupos.some(function (g) {
      return g.some(function (i) { return A.vendas(i) == null && !jaPedi(i.id) && !A.pendente(i.id); });
    });
    function chegando() { return grupos.some(function (g) { return g.some(function (i) { return A.pendente(i.id); }); }); }
    if (!falta) {
      // Nada novo a pedir; o que a aba Anúncios já pediu ainda pode chegar.
      est.aguarda = chegando();
      return;
    }
    var espera = est.livreEm - Date.now();
    if (espera > 0) {
      est.aguarda = true;
      clearTimeout(est.proxima);
      est.proxima = setTimeout(window.thPlanoMudou, espera);
      return;
    }
    conferir(grupos);
    est.aguarda = chegando();
  }
  // A mesma busca com "Todas" fora da tela. Só quando a fila das outras telas está vazia.
  function porTras() {
    if (!PA.meuId || !AN.meus.length || Object.keys(est.pedidos).some(A.pendente)) return;
    if (A.ocupado()) {
      clearTimeout(est.tras);
      est.tras = setTimeout(window.thPlanoMudou, 3000);
      return;
    }
    var d = dados();
    if (est.feito === d) return;
    buscar(d);
    if (!est.aguarda) est.feito = d;
  }
  // Mostra "Preparando"? Só com busca no ar e até ESPERA_MS da 1ª vez que esperou (ir às
  // Guardadas e voltar não recomeça). No fim do tempo, redesenha.
  function preparar() {
    if (!est.aguarda) return false;
    if (!est.ate) est.ate = Date.now() + ESPERA_MS;
    var falta = est.ate - Date.now();
    if (falta <= 0) return false;
    clearTimeout(est.fimEspera);
    est.fimEspera = setTimeout(window.thPlanoMudou, falta);
    return true;
  }

  // ---------- Desenho ----------
  function meio(titulo, texto, acao, botao) {
    return '<div class="meio"><span class="ic">' + A.ic('setas') + '</span><b>' + titulo + '</b><small>' + texto + '</small>' +
      '<button type="button" class="btn" data-faz="' + acao + '">' + botao + '</button></div>';
  }
  function preparando() {
    return '<div class="an-busca" role="status"><span>Preparando suas trades…</span></div>' + [58, 42, 52, 36].map(function (w) {
      return '<div class="li" aria-hidden="true"><i class="an-osso"></i><i class="an-osso" style="width:' + w + '%"></i></div>';
    }).join('');
  }
  function cartao(r, n) {
    return '<article class="an-c" data-n="' + n + '">' + (est.sec === 'salvas' ? '<div class="pl-topo"><b>' + window.thTrade.dia(r.em) + '</b>' +
      '<button type="button" class="mais" data-faz="mudar" aria-label="Mudar no Avaliar">' + A.ic('lapis') + '</button>' +
      '<button type="button" class="mais" data-faz="tirar" aria-label="Apagar">' + A.ic('lixo') + '</button></div>' : '') +
      window.thTrade.lados(r) + '<div class="an-pe">' + A.vereditoHtml(r) + '<button type="button" class="btn" data-faz="donos" style="padding:0 18px">Ver donos</button></div></article>';
  }
  function desenhar() {
    if (!est.ativo) return;
    var fora = $('aba-plano').classList.contains('oculto');
    if (fora || est.sec === 'salvas') porTras();
    if (fora) return;
    var h;
    if (est.sec === 'salvas') {
      est.trocas = window.thGuardadas.lista();
      h = est.trocas.map(cartao).join('') || meio('Nenhuma trade guardada', 'Avalie uma trade e toque em Guardar.', 'avaliar', 'Avaliar');
    } else if (!PA.meuId) h = meio('Nenhuma conta ainda', 'Só o nome no Roblox, sem senha.', 'conta', 'Escolher conta');
    else {
      est.trocas = [];
      if (AN.meus.length) {
        var d = dados();
        buscar(d);
        est.trocas = naTela(d).map(function (t) { return window.thTrade.montar({ dou: t.dou, rec: t.rec, rd: t.robuxDou }); });
      }
      h = est.trocas.length ? est.trocas.map(cartao).join('') : AN.meus.length && preparar() ? preparando()
        : meio('Nenhuma ideia agora', 'As trades são montadas com os seus itens.', 'atualizar', 'Atualizar');
    }
    var el = $('pl-pane');
    if (el.thH === h) return;
    A.fecharBalao();
    el.thH = h;
    el.innerHTML = h;
    var ids = [];
    est.trocas.forEach(function (r) { r.rec.concat(r.dou).forEach(function (i) { ids.push(i.id); }); });
    A.pedirMiniaturas(ids);
    if (est.sec === 'salvas') A.pedirLinhas(ids.filter(function (id) { return !A.linha(id); }));
  }
  function entrar() {
    var cs = $('pl-pane').children;
    for (var n = 0; n < Math.min(cs.length, 8); n++) A.anima(cs[n], [{ opacity: 0, transform: 'scale(.95)' }, { opacity: 1, transform: 'none' }], n * 35);
    if (cs[0]) A.detalhes(cs[0]);
  }
  // Contas já feitas (pela busca por trás): desenha na hora. Senão, a tela abre e a lista
  // entra logo depois.
  window.thAbrirPlano = function () {
    est.fixos = [];
    est.ativo = true;
    if (est.cache) { desenhar(); entrar(); return; }
    $('pl-pane').innerHTML = '';
    $('pl-pane').thH = null;
    setTimeout(function () { desenhar(); entrar(); }, 60);
  };
  // Vendas, miniaturas, anúncios ou Robux novos: várias chamadas = um redesenho.
  window.thPlanoMudou = function () {
    if (!est.ativo) return;
    clearTimeout(est.timer);
    est.timer = setTimeout(function () { A.noFundo('plano', desenhar); }, 250);
  };
  // Para os anúncios dele (ajuda-telas.js): as trocas sem Robux que passam nas regras daqui.
  window.thPlanoTrocas = function () {
    if (!AN.meus.length) return [];
    var d = dados();
    var up = emOrdem(d.up.concat(d.um.filter(function (x) { return !x.robux; })).filter(function (x) { return visto(x.item); }), doItem);
    return listaDown(d).concat(up.slice(0, MAX_TROCAS).map(function (x) { return { dou: x.dou, rec: [x.item] }; }));
  };
  // Um anúncio já montado ainda passa? dou e quer = ids.
  window.thPlanoVale = function (dou, quer) {
    var rec = quer.map(function (id) { return itemDoCatalogo(TH_D.catalogo, id); });
    var meus = dou.map(function (id) { return (AN.porAsset[id] || [])[0]; });
    if (!rec.every(function (i) { return i && !i.projected; }) || !meus.every(Boolean)) return false;
    rec.forEach(function (i) { i.vb = valorEfetivo(i); });
    return aprovada(meus, 0, rec);
  };
  window.thGuardadasMudou = function () { if (est.sec === 'salvas') desenhar(); };

  $('aba-plano').addEventListener('click', function (ev) {
    var b = ev.target.closest('button');
    if (!b) return;
    var s = b.getAttribute('data-pl');
    if (s) {
      if (s === est.sec) return;
      est.sec = s;
      est.fixos = [];
      var bs = document.querySelectorAll('[data-pl]');
      for (var n = 0; n < bs.length; n++) bs[n].setAttribute('aria-pressed', bs[n] === b);
      desenhar();
      entrar();
      return;
    }
    var c = b.closest('[data-n]');
    var k = c ? Number(c.getAttribute('data-n')) : -1;
    var r = est.trocas[k];
    var a = b.getAttribute('data-faz');
    if (a === 'conta') window.thConta();
    else if (a === 'avaliar') window.thAba('avaliar');
    else if (a === 'atualizar') {
      deNovo();
      desenhar();
      entrar();
    } else if (a === 'mudar') window.thGuardadas.mudar(k);
    else if (a === 'tirar') window.thGuardadas.tirar(k);
    else if (a === 'donos') {
      // O item mais caro que ele recebe.
      window.thItem.donos(r.rec.slice().sort(function (x, y) { return y.vb - x.vb; })[0].id);
    } else window.thTrade.tocar(b, r);
  });
  // Painel aberto direto nesta parte (aba pedida).
  if (!$('aba-plano').classList.contains('oculto')) window.thAbrirPlano();
  setTimeout(function () {
    est.ativo = true;
    window.thPlanoMudou();
  }, TRAS_MS);
}

// <script> da parte. Vem depois do Avaliar (window.thTrade).
function script(saldoRobux, gasto) {
  return '<script>\n' +
    'if (window.thAN && window.thTrade) (' + paginaPlano.toString() + ')(window.thAN, ' + (Math.floor(Number(saldoRobux)) || 0) + ', ' + (Number(gasto) || 0) + ');\n' +
    '</script>';
}

module.exports = { secao, css, script };
