// Aba Anuncios: regras (criarAnalisador). Roda na pagina (toString) e no Scriptable (notificacoes). Parte de anuncios.js (v8.3.4).
const avaliador = require('avaliador');
const analise = require('analise');

// v6.2: criarAnalisador também roda no Scriptable (notificações do widget).
// Na página ele usa as funções injetadas pelo avaliador; aqui, estes apelidos.
const fmtPct = analise.fmtPct;
const fmtPctSinal = analise.fmtPctSinal;
const { valorEfetivo, itemDoCatalogo, somarLado, tipoTrocaLados, calcularVeredito } = avaliador.compartilhadas;

// ---------- Regras dos anúncios (página E Scriptable) ----------
// v6.2: a análise saiu de dentro de paginaAnuncios para rodar também no widget
// (notificações). Sem nada de tela. ATENÇÃO: é injetada na página por toString,
// então só pode usar as funções compartilhadas do avaliador e fmtPct/fmtPctSinal.
// D = { catalogo, inventario } (avaliador.prepararDados), P = parâmetros do
// avaliador, PA = parâmetros desta aba. Depois de criar, chame montarMeus(inv).
function criarAnalisador(D, P, PA) {
  var C = D.catalogo;
  // meuId = dono do inventário (os anúncios dele ficam de fora).
  var A = { meus: [], porAsset: {}, emHold: {}, meusOrdenados: [], todosOrdenados: [], ocultos: {}, meuId: PA.meuId };
  var memoCombinacao = {};

  // v8.23: donos = assetIds que você tem (todos: hold e desmarcados também).
  A.donos = {};

  // Seus itens disponíveis (sem hold e com dados no Rolimon's).
  // v6.20 (filtro "Meus itens"), ocultos opcional = { assetId: 1 } itens que você
  // desmarcou: não entram em nenhuma sugestão (nem como add) nem no Plano.
  // todosOrdenados = todos os disponíveis, desmarcados inclusive (para a folha).
  A.montarMeus = function (inv, ocultos) {
    ocultos = ocultos || {};
    var meus = [];
    var todos = [];
    var porAsset = {};
    var emHold = {};
    var donos = {};
    inv.forEach(function (x) {
      donos[x[1]] = 1;
      if (x[3]) {
        emHold[x[1]] = (emHold[x[1]] || 0) + 1;
        return;
      }
      var i = itemDoCatalogo(C, x[1]);
      if (!i) return;
      if (!(C[x[1]][2] >= 0)) i.rap = x[5] || 0;
      i.uaid = x[0];
      i.serial = x[2];
      i.doInventario = true;
      i.vb = valorEfetivo(i);
      todos.push(i);
      if (ocultos[i.id]) return;
      meus.push(i);
      (porAsset[i.id] = porAsset[i.id] || []).push(i);
    });
    A.meus = meus;
    A.porAsset = porAsset;
    A.emHold = emHold;
    A.donos = donos;
    A.ocultos = ocultos;
    A.meusOrdenados = meus.slice().sort(function (x, y) { return y.vb - x.vb; });
    A.todosOrdenados = todos.sort(function (x, y) { return y.vb - x.vb; });
    // As combinações guardadas valiam para o inventário anterior.
    memoCombinacao = {};
  };

  // Ganho em % (value base) de quem dá td e recebe tr; mesma conta do veredito.
  function ganho(td, tr) {
    return td.value > 0 ? ((tr.value - td.value) / td.value) * 100 : null;
  }

  // Nomes dos itens (mesmo assetId) que aparecem nos dois lados.
  function repetidos(dou, rec) {
    var noRec = {};
    rec.forEach(function (i) { noRec[i.id] = true; });
    var vistos = {};
    var r = [];
    dou.forEach(function (i) {
      if (noRec[i.id] && !vistos[i.id]) {
        vistos[i.id] = true;
        r.push(i.nome);
      }
    });
    return r;
  }

  // v9: o Roblox deixa pôr Robux até metade da soma do RAP dos itens do lado (ele não vê
  // o value). limiteRobux = esse máximo, em dezenas; robuxPara = os Robux (em dezenas)
  // que fazem chegar "falta" do outro lado, já com a taxa.
  function limiteRobux(itens) {
    return Math.floor(itens.reduce(function (s, x) { return s + (x.rap > 0 ? x.rap : 0); }, 0) * 0.5 / 10) * 10;
  }
  function robuxPara(falta) {
    return Math.ceil(falta / (1 - P.taxaRobux) / 10 - 1e-9) * 10;
  }
  // O máximo de Robux que cabe com os seus itens livres (os maxItens de maior RAP).
  A.tetoRobux = function () {
    return limiteRobux(A.meus.slice().sort(function (x, y) { return (y.rap || 0) - (x.rap || 0); }).slice(0, P.maxItens));
  };

  // v9: fixo = assetIds separados por vírgula (o repetido conta como 2 cópias); '' = sem
  // filtro. A lista ids tem todos eles?
  function temFixos(ids, fixo) {
    var sobra = ids.slice();
    return fixo.split(',').every(function (id) {
      var k = sobra.indexOf(id);
      if (k >= 0) sobra.splice(k, 1);
      return k >= 0;
    });
  }

  // Melhor combinação dos seus itens para receber T (value base da oferta):
  // de minQ a maxQ itens, ganho entre lo% e hi%, o mais perto de alvo%.
  // Empate: a com menos itens. proibidos = assetIds que você recebe: v6.6, nunca
  // entram no seu lado (o mesmo item dos dois lados não é sugerido).
  // fixo = os itens que entram sempre (filtro "Eu dou estes itens", ver temFixos).
  // Resultados guardados (ofertas repetidas são comuns).
  // v6.17 (Plano para o inventário), op opcional:
  //   op.excluir = { uaid: 1 } cópias suas que não podem entrar (já vão no downgrade);
  //   op.mais = true: prefere usar MAIS itens (depois, o mais perto de alvo).
  // v9: op.robux = true (contaRobux): só vale a combinação em que os Robux que faltam
  // para T cabem no limite do Roblox (limiteRobux).
  function chaveOp(op) {
    if (!op) return '';
    return (op.mais ? 'm' : '') + (op.robux ? 'r' : '') + '~' + Object.keys(op.excluir || {}).sort().join('.');
  }
  function melhorCombinacao(T, minQ, maxQ, lo, hi, alvo, proibidos, fixo, op) {
    var chave = [Math.round(T), minQ, maxQ, lo, hi, alvo, Object.keys(proibidos).sort().join(','), fixo || '', chaveOp(op)].join('|');
    if (!(chave in memoCombinacao)) memoCombinacao[chave] = calcularCombinacao(T, minQ, maxQ, lo, hi, alvo, proibidos, fixo, op);
    return memoCombinacao[chave];
  }
  function calcularCombinacao(T, minQ, maxQ, lo, hi, alvo, proibidos, fixo, op) {
    var excluir = (op && op.excluir) || {};
    var mais = !!(op && op.mais);
    minQ = Math.max(minQ, 1);
    maxQ = Math.min(maxQ, P.maxItens);
    if (!(T > 0) || maxQ < minQ) return null;
    var sMin = T / (1 + hi / 100);
    var sMax = T / (1 + lo / 100);
    var escolha = [];
    var soma0 = 0;
    var fixos = fixo ? fixo.split(',') : [];
    for (var q = 0; q < fixos.length; q++) {
      var f = (A.porAsset[fixos[q]] || []).filter(function (c) { return !excluir[c.uaid] && escolha.indexOf(c) < 0; })[0];
      if (!f || !(f.vb > 0) || proibidos[f.id]) return null;
      escolha.push(f);
      soma0 += f.vb;
    }
    if (escolha.length > maxQ || soma0 > sMax) return null;
    var pool = [];
    var ordenados = A.meusOrdenados;
    for (var k = 0; k < ordenados.length && pool.length < PA.pool; k++) {
      var x = ordenados[k];
      if (escolha.indexOf(x) >= 0 || proibidos[x.id] || excluir[x.uaid]) continue;
      if (x.vb > 0 && soma0 + x.vb <= sMax) pool.push(x);
    }
    var melhor = null;
    function testar(soma) {
      if (escolha.length < minQ || soma < sMin) return;
      if (op && op.robux && robuxPara(T - soma) > limiteRobux(escolha)) return;
      var p = ((T - soma) / soma) * 100;
      var nota = Math.abs(p - alvo);
      var n = escolha.length;
      var troca;
      if (!melhor) troca = true;
      else if (mais && n !== melhor.itens.length) troca = n > melhor.itens.length;
      else troca = nota < melhor.nota - 1e-9 || (Math.abs(nota - melhor.nota) < 1e-9 && n < melhor.itens.length);
      if (troca) melhor = { nota: nota, pct: p, itens: escolha.slice() };
    }
    function descer(inicio, soma) {
      testar(soma);
      if (escolha.length >= maxQ) return;
      for (var k = inicio; k < pool.length; k++) {
        var s = soma + pool[k].vb;
        if (s > sMax) continue;
        escolha.push(pool[k]);
        descer(k + 1, s);
        escolha.pop();
      }
    }
    descer(0, soma0);
    return melhor;
  }

  // v6.6: SEU DOWNGRADE (tag "upgrade" do dono). Você dá 1 item só e pede uma
  // PARTE da oferta: pelo menos PA.minMedios itens médios (value acima de
  // PA.addMax) e no máximo PA.addsMax adds, até P.maxItens itens. O núcleo (só
  // os médios) já tem que ganhar PA.rec.downMin; o total fica até PA.rec.downMax.
  // v6.16: dois degraus com o MESMO item seu: a ABERTURA (a mais perto de
  // PA.downAbertura) e o MÍNIMO (a mais perto de PA.rec.downMin, pelo menos
  // PA.degrauDist pontos abaixo da abertura). Empate: menos itens.
  // RG-4 (16/12): mínimo e teto = ALVOS_DOWN_* do config.js (os mesmos do
  // Sniper e do Plano, +9,5% a +12%).
  // fixo = o item que você dá (com 2 ou mais não há downgrade: porAsset não acha). Volta { dou, rec, segundo: { dou, rec } | null }.
  function melhorDowngrade(rec, fixo) {
    var ofertas = [];
    var n = Math.min(rec.length, 8);
    var m;
    var j;
    for (m = 1; m < (1 << n); m++) {
      var itens = [];
      var ids = {};
      var soma = 0;
      var nucleo = 0;
      var medios = 0;
      var adds = 0;
      var ok = true;
      for (j = 0; j < n; j++) {
        if (!(m & (1 << j))) continue;
        var vb = valorEfetivo(rec[j]);
        if (!(vb > 0)) { ok = false; break; }
        itens.push(rec[j]);
        ids[rec[j].id] = true;
        soma += vb;
        if (vb > PA.addMax) { medios++; nucleo += vb; } else adds++;
      }
      if (!ok || medios < PA.minMedios || adds > PA.addsMax || itens.length > P.maxItens) continue;
      ofertas.push({ itens: itens, ids: ids, soma: soma, nucleo: nucleo });
    }
    if (!ofertas.length) return null;
    // A parte da oferta que dá para pedir pelo item x, com o ganho até hi%, a
    // mais perto de alvo%.
    function escolher(x, alvo, hi) {
      var m = null;
      for (var j2 = 0; j2 < ofertas.length; j2++) {
        var o = ofertas[j2];
        var pN = ((o.nucleo - x.vb) / x.vb) * 100;
        var p = ((o.soma - x.vb) / x.vb) * 100;
        if (pN < PA.rec.downMin || p > hi + 1e-9) continue;
        // v6.6: o mesmo item nunca vai dos dois lados numa sugestão.
        if (o.ids[x.id]) continue;
        var nota = Math.abs(p - alvo);
        var qtd = o.itens.length + 1;
        if (!m || nota < m.nota - 1e-9 || (Math.abs(nota - m.nota) < 1e-9 && qtd < m.qtd)) {
          m = { nota: nota, qtd: qtd, x: x, rec: o.itens, p: p };
        }
      }
      return m;
    }
    var dar = fixo ? (A.porAsset[fixo] || []).slice(0, 1) : A.meusOrdenados;
    var melhor = null;
    for (var k = 0; k < dar.length; k++) {
      var x = dar[k];
      if (!(x.vb > 0)) continue;
      var a = escolher(x, PA.downAbertura, PA.rec.downMax);
      if (a && (!melhor || a.nota < melhor.nota - 1e-9 || (Math.abs(a.nota - melhor.nota) < 1e-9 && a.qtd < melhor.qtd))) melhor = a;
    }
    if (!melhor) return null;
    var t = escolher(melhor.x, PA.rec.downMin, melhor.p - PA.degrauDist);
    return { dou: [melhor.x], rec: melhor.rec, segundo: t ? { dou: [melhor.x], rec: t.rec } : null };
  }

  // v6.6: SEU UPGRADE (tag "downgrade" do dono). Você pede 1 item só da oferta e
  // dá de 2 a P.maxItens itens seus (sem limite de adds do seu lado), pagando de
  // PA.rec.upMin a PA.rec.upMax a mais. Empate: menos itens.
  // v6.16: dois degraus pelo MESMO item dele: a ABERTURA (a mais perto de pagar
  // PA.upAbertura) e o TETO (a mais perto de PA.rec.upMax, pagando pelo menos
  // PA.degrauDist pontos a mais que a abertura). Volta { dou, rec, segundo }.
  // RG-3 (16/12): OP de 1% a 5% (ALVOS_UP_OP_* do config.js, os mesmos do Sniper
  // e do Plano); nunca menos de 1%.
  // v6.17: op (opcional, do Plano) = { excluir, mais }: a abertura prefere usar
  // mais itens; o teto só respeita o excluir.
  function melhorUpgrade(rec, fixo, op) {
    var mais = !!(op && op.mais);
    var melhor = null;
    for (var k = 0; k < rec.length; k++) {
      var r = rec[k];
      var vb = valorEfetivo(r);
      // RG-9: não se paga OP por item hyped ou com o value caindo.
      if (!(vb > 0) || r.hyped || r.tend === 0) continue;
      var proibidos = {};
      proibidos[r.id] = true;
      var c = melhorCombinacao(vb, 2, P.maxItens, -PA.rec.upMax, -PA.rec.upMin, -PA.upAbertura, proibidos, fixo, op);
      if (!c) continue;
      var qtd = c.itens.length + 1;
      var troca;
      if (!melhor) troca = true;
      else if (mais && qtd !== melhor.qtd) troca = qtd > melhor.qtd;
      else troca = c.nota < melhor.nota - 1e-9 || (Math.abs(c.nota - melhor.nota) < 1e-9 && qtd < melhor.qtd);
      if (troca) melhor = { nota: c.nota, qtd: qtd, dou: c.itens, rec: [r], vb: vb, proibidos: proibidos, pct: c.pct };
    }
    if (!melhor) return null;
    var opT = op && op.excluir ? { excluir: op.excluir } : null;
    var t = melhorCombinacao(melhor.vb, 2, P.maxItens, -PA.rec.upMax, melhor.pct - PA.degrauDist, -PA.rec.upMax, melhor.proibidos, fixo, opT);
    return { dou: melhor.dou, rec: melhor.rec, segundo: t ? { dou: t.itens, rec: melhor.rec } : null };
  }

  // ---------- v8.23/8.24: itens do catálogo para correr atrás (aba Plano) ----------
  // Aqui só o que o catálogo do Rolimon's diz. As vendas/dia não vêm no catálogo:
  // a página confere o giro depois, item por item, em poucos candidatos.
  // PA.rec = { upMin, upMax, downMin, downMax, demMin, maxBusca, metaMax, desconto }.
  // Candidato: você não tem, demanda a partir de PA.rec.planoDemMin (2 = Normal), sem projected, value sem
  // passar muito do RAP e RAP sem disparar em 24h. Os melhores primeiro (demanda,
  // depois quem não está caindo, depois o maior value).
  // v8.28.4: item SEM demanda no Rolimon's (sem value: dem −1) também entra, com
  // semDem = true. Quem decide é o giro: a página estima a demanda pelas vendas/dia
  // (CARTAO_DEMANDA_VENDAS) e exige planoDemMin. Até lá, na ordem, conta como
  // planoDemMin (demOrd), sem ir para o fim.
  // Teto padrão: acima da soma dos seus maxItens maiores livres / (1 − upMax%) não
  // há combinação sua que pague (piso: ANUNCIO_ADD_MAX_VALUE, abaixo é add). Metas
  // e trocas com Robux passam o próprio teto.
  // Soma dos seus maxItens maiores livres (o máximo que cabe no seu lado).
  A.somaTopo = function () {
    return A.meusOrdenados.slice(0, P.maxItens).reduce(function (s, x) { return s + (x.vb > 0 ? x.vb : 0); }, 0);
  };
  A.candidatos = function (teto) {
    var lista = [];
    if (!teto) teto = A.somaTopo() / (1 - PA.rec.upMax / 100);
    for (var id in C) {
      if (A.donos[id]) continue;
      var i = itemDoCatalogo(C, id);
      // RG-9: hyped (preço de moda) também não é sugerido.
      if (!i || i.projected || i.hyped || !(i.rap > 0)) continue;
      var semDem = i.dem == null || i.dem < 0;
      if (!semDem && !(i.dem >= PA.rec.planoDemMin)) continue;
      if (i.value != null && i.value >= (1 + PA.giro.riscoPct / 100) * i.rap) continue;
      if (i.rap24 != null && i.rap24 >= P.alertaRap24) continue;
      i.vb = valorEfetivo(i);
      i.semDem = semDem;
      i.demOrd = semDem ? PA.rec.planoDemMin : i.dem;
      if (i.vb > PA.addMax && i.vb <= teto) lista.push(i);
    }
    lista.sort(function (a, b) {
      return b.demOrd - a.demOrd || (a.tend === 0 ? 1 : 0) - (b.tend === 0 ? 1 : 0) || b.vb - a.vb;
    });
    return lista;
  };

  // Upgrade: você dá de 2 a maxItens itens livres pelo alvo, pagando de upMin a
  // upMax % de OP. Volta { dou, pct } (pct negativo = você paga) ou null.
  A.contaUpgrade = function (alvo) {
    var proibidos = {};
    proibidos[alvo.id] = true;
    var c = melhorCombinacao(alvo.vb, 2, P.maxItens, -PA.rec.upMax, -PA.rec.upMin, -PA.upAbertura, proibidos, '');
    return c ? { dou: c.itens, pct: c.pct } : null;
  };

  // Robux cobrindo a diferença: você dá de 2 a maxItens itens livres (1 se só tiver
  // 1) + Robux pelo alvo. A oferta = itens + os Robux que chegam (o Roblox tira a
  // taxa) e fica em value do alvo + opPct% (positivo = paga um pouco; negativo =
  // desconto pedido). Os itens somam menos que o alvo e os Robux não passam de
  // metade do RAP deles (limiteRobux). Usa o menor add possível. Volta { dou, robux, chega, pct } ou null.
  A.contaRobux = function (alvo, saldo, opPct) {
    var fica = 1 - P.taxaRobux;
    var meta = alvo.vb * (1 + opPct / 100);
    var sMin = Math.max(meta - fica * Math.min(saldo, A.tetoRobux()), 1);
    var sMax = Math.min(meta, alvo.vb) - fica * 10;
    if (!(saldo >= 10) || !(sMin > 0) || sMax < sMin) return null;
    var proibidos = {};
    proibidos[alvo.id] = true;
    var lo = (meta / sMax - 1) * 100;
    var c = melhorCombinacao(meta, A.meus.length > 1 ? 2 : 1, P.maxItens, lo, (meta / sMin - 1) * 100, lo, proibidos, '', { robux: true });
    if (!c) return null;
    var soma = c.itens.reduce(function (s, x) { return s + x.vb; }, 0);
    var robux = robuxPara(meta - soma);
    if (robux < 10 || robux > saldo) return null;
    var chega = soma + fica * robux;
    // RG-2 (16/12): a % é do seu lado, com o Robux CHEIO (o que sai do seu saldo).
    // "chega" (70%) só decide se ele aceita.
    var gasto = soma + robux;
    return { dou: c.itens, robux: robux, chega: chega, pct: ((alvo.vb - gasto) / gasto) * 100 };
  };

  // v8.24: alvo (item marcado em "É alvo") que um anúncio oferece: a sua melhor
  // combinação de até maxItens itens livres, completada com Robux (o Roblox tira a taxa do que chega; Robux até metade do RAP dos itens
  // que você dá). Chega o mais perto possível de value + upMin%; no empate, a que
  // gasta menos. fixo = os itens que têm que ir (filtro). Volta
  // { dou, robux, chega, falta, pct } ou null; falta = value que ainda não cobre.
  A.contaAlvo = function (alvo, fixo) {
    var V = valorEfetivo(alvo);
    if (!(V > 0)) return null;
    var chave = 'alvo|' + alvo.id + '|' + V + '|' + (fixo || '');
    if (chave in memoCombinacao) return memoCombinacao[chave];
    var fica = 1 - P.taxaRobux;
    var meta = V * (1 + PA.rec.upMin / 100);
    var teto = V * (1 + PA.rec.upMax / 100);
    var pool = A.meusOrdenados.filter(function (x) { return x.id !== alvo.id && x.vb > 0; }).slice(0, PA.pool);
    var melhor = null;
    var escolha = [];
    function testar(soma) {
      if (!escolha.length) return;
      if (fixo && !temFixos(escolha.map(function (x) { return x.id; }), fixo)) return;
      var robux = 0;
      if (soma < meta) robux = Math.min(robuxPara(meta - soma), limiteRobux(escolha));
      var chega = soma + fica * robux;
      var dif = soma > teto ? soma - meta : Math.max(0, meta - chega);
      if (dif < 0.5) dif = 0;
      var gasto = soma + robux;
      var troca = !melhor || dif < melhor.dif - 0.5 ||
        (dif <= melhor.dif + 0.5 && (gasto < melhor.gasto - 1e-9 || (gasto <= melhor.gasto + 1e-9 && escolha.length < melhor.dou.length)));
      if (!troca) return;
      var falta = meta - chega > 0.5 ? Math.ceil(meta - chega) : 0;
      // RG-2 (16/12): a % usa o gasto (Robux cheio); "chega" só decide se ele aceita.
      melhor = { dif: dif, gasto: gasto, dou: escolha.slice(), robux: robux, chega: chega, falta: falta, pct: ((V - gasto) / gasto) * 100 };
    }
    function descer(inicio, soma) {
      testar(soma);
      if (escolha.length >= P.maxItens) return;
      for (var k = inicio; k < pool.length; k++) {
        escolha.push(pool[k]);
        descer(k + 1, soma + pool[k].vb);
        escolha.pop();
      }
    }
    descer(0, 0);
    memoCombinacao[chave] = melhor;
    return melhor;
  };

  // Downgrade: você dá 1 item livre e recebe 2 (ou 3) candidatos que somam de
  // downMin a downMax % a mais. Pares entre até 500 menores que o seu item e trios
  // entre até 60 (senão são milhões de contas), espalhados por TODA a faixa de
  // value (espalhar): antes eram os 150 primeiros da lista, que vem do maior para
  // o menor, e faltava o item pequeno que completa o par. Ordem: 2 itens antes de
  // 3, a pior demanda do par mais alta, e o ganho mais perto do meio da faixa.
  // espalhar: l já em ordem de value; primeiro quem tem demanda no Rolimon's; o
  // que passar de n sai salteado, não de uma ponta só. Volta em ordem de value.
  function espalhar(l, n) {
    if (l.length <= n) return l;
    function saltear(g, m) {
      if (g.length <= m) return g;
      var r = [];
      for (var k = 0; k < m; k++) r.push(g[Math.floor(k * g.length / m)]);
      return r;
    }
    var com = saltear(l.filter(function (i) { return !i.semDem; }), n);
    var sem = saltear(l.filter(function (i) { return i.semDem; }), n - com.length);
    return com.concat(sem).sort(function (p, q) { return p.vb - q.vb; });
  }
  A.contasDowngrade = function (cands) {
    var saida = [];
    var meio = (PA.rec.downMin + PA.rec.downMax) / 2;
    var vistos = {};
    var crescente = cands.slice().sort(function (p, q) { return p.vb - q.vb; });
    function ordem(p, q) {
      return p.rec.length - q.rec.length || q.dem - p.dem || Math.abs(p.pct - meio) - Math.abs(q.pct - meio);
    }
    // item que não paga 2 médios não entra; no máximo os 30 maiores (tempo).
    var dar = A.meusOrdenados.filter(function (x) {
      if (!(x.vb > 0) || vistos[x.id] || x.vb * (1 + PA.rec.downMax / 100) <= 2 * PA.addMax) return false;
      vistos[x.id] = 1;
      return true;
    }).slice(0, 30);
    // Quantas contas guardar de cada item seu (memória do iPhone).
    var cota = Math.max(400, Math.floor(6000 / Math.max(1, dar.length)));
    dar.forEach(function (x) {
      var min = x.vb * (1 + PA.rec.downMin / 100) - 1e-6;
      var max = x.vb * (1 + PA.rec.downMax / 100) + 1e-6;
      var menores = crescente.filter(function (i) { return i.vb < x.vb && i.id !== x.id; });
      var pares = [];
      var trios = [];
      function conta(rec, soma) {
        var dem = Math.min.apply(null, rec.map(function (i) { return i.demOrd != null ? i.demOrd : i.dem; }));
        return { dar: x, rec: rec, soma: soma, pct: ((soma - x.vb) / x.vb) * 100, dem: dem };
      }
      var a;
      var b;
      var c;
      var s;
      // Em ordem de value: passou do máximo, os próximos também passam.
      var l = espalhar(menores, 500);
      for (a = 0; a < l.length; a++) {
        for (b = a + 1; b < l.length; b++) {
          s = l[a].vb + l[b].vb;
          if (s > max) break;
          if (s >= min) pares.push(conta([l[a], l[b]], s));
        }
      }
      l = espalhar(menores, 60);
      for (a = 0; a < l.length; a++) {
        for (b = a + 1; b < l.length; b++) {
          for (c = b + 1; c < l.length; c++) {
            s = l[a].vb + l[b].vb + l[c].vb;
            if (s > max) break;
            if (s >= min) trios.push(conta([l[a], l[b], l[c]], s));
          }
        }
      }
      // Um quarto da cota é dos trios: muitos pares não os empurram para fora.
      var t = trios.sort(ordem).slice(0, Math.max(Math.floor(cota / 4), cota - pares.length));
      saida = saida.concat(pares.sort(ordem).slice(0, cota - t.length), t);
    });
    return saida.sort(ordem);
  };

  // ---------- Análise de um anúncio ----------
  // ad = [id, criadoMs, userId, username, oferta[], robux, pedido[], tags[]]
  // fixo = os itens do filtro "Eu dou estes itens" (ver temFixos; '' = sem filtro).
  // forma (v6.8, opcional) = 'upgrade' ou 'downgrade' do SEU ponto de vista
  // (filtro da página): a sugestão é montada só nessa forma e o anúncio que pede
  // seus itens só passa se a trade tiver essa forma. Sem forma = como antes.
  // op (v6.17, opcional, só o Plano usa) = { excluir: { uaid: 1 }, mais: true }:
  // essas cópias suas não entram no seu lado, e o seu upgrade prefere mais itens.
  // v8.16 (lista aberta, decidido com o Rafael em 10/12): TODO anúncio vira chance.
  // 1) Se ele pede itens seus e você tem todos (livres), a trade exata do anúncio
  //    é avaliada como sempre (modo 'itens', pedeMeu = true: vai para o topo da lista).
  // 2) Senão (não tem o item, hold, desmarcado, a trade não passou) ou se o anúncio
  //    só tem tags/nada: a tag e o pedido do dono são IGNORADOS e o app monta com os
  //    seus itens as DUAS formas (seu upgrade e seu downgrade, mesmas faixas de
  //    config.js). Fica a de melhor veredito (alt = a outra, para os filtros de
  //    forma). Só passa veredito a partir de "Vale a pena" (nível 3), medido na
  //    ABERTURA (o 2º degrau não conta).
  // soPedido (notificações): só a trade exata; não monta sugestão (o widget tem
  // pouco tempo). A.prazo (ms, opcional): passado esse instante, anúncio que não
  // pede item seu não monta sugestão ('sem tempo'), para não travar a página.
  A.analisar = function (ad, fixo, forma, op, soPedido) {
    var excluir = (op && op.excluir) || {};
    var meuId = A.meuId;
    var porAsset = A.porAsset;
    var emHold = A.emHold;
    if (meuId && ad[2] === meuId) return { descarte: 'anúncio seu' };
    var rec = [];
    var k;
    for (k = 0; k < ad[4].length; k++) {
      var i = itemDoCatalogo(C, ad[4][k]);
      if (!i) return { descarte: 'oferece item fora do catálogo' };
      rec.push(i);
    }
    if (!rec.length && !ad[5]) return { descarte: 'oferta vazia' };
    for (k = 0; k < rec.length; k++) {
      if (rec[k].projected) return { descarte: 'oferece item projected' };
      if (rec[k].dem === 0) return { descarte: 'oferece item com demanda terrível' };
      if (rec[k].rap24 != null && rec[k].rap24 >= P.alertaRap24) return { descarte: 'oferece item com RAP subindo demais em 24h' };
    }
    var tr = somarLado(rec, ad[5], true, P);
    var tags = ad[7] || [];

    // 1. Pede itens: se você tem todos (cópias sem hold), vale a trade EXATA do
    // anúncio (v8.16: pedeMeu, vai para o topo). Não tem / hold / desmarcado / a
    // trade não passa: cai na sugestão (passo 2) em vez de descartar.
    function tentarPedido() {
      if (fixo && !temFixos(ad[6].map(String), fixo)) return { descarte: 'não pede os itens do filtro', filtro: true };
      var usados = {};
      var dou = [];
      var j;
      for (j = 0; j < ad[6].length; j++) {
        var id = ad[6][j];
        var livres = (porAsset[id] || []).filter(function (c) { return !excluir[c.uaid]; });
        var n = usados[id] || 0;
        if (n >= livres.length) {
          if (A.ocultos[id]) return { descarte: 'pede item seu desmarcado em Meus itens' };
          return { descarte: emHold[id] && n < livres.length + emHold[id] ? 'pede item seu que está em hold' : 'pede itens que você não tem' };
        }
        dou.push(livres[n]);
        usados[id] = n + 1;
      }
      var tdx = somarLado(dou, 0, false, P);
      var px = ganho(tdx, tr);
      var mesmox = repetidos(dou, rec);
      if (mesmox.length && px != null && px < 0) return { descarte: 'mesmo item dos dois lados com ganho negativo' };
      var tipox = tipoTrocaLados(tdx, tr);
      var vx = calcularVeredito(dou, rec, tdx, tr, tipox, ad[5], P);
      if (!vx || vx.nivel == null || vx.nivel < 3) return { descarte: 'pede seus itens, mas não vale a pena' };
      if (forma && tipox !== forma) return { descarte: 'fora da forma do filtro', forma: true };
      return {
        modo: 'itens', pedeMeu: true, ad: ad, dou: dou, rec: rec, robux: ad[5], td: tdx, tr: tr, tipo: tipox, v: vx, pct: px, mesmo: mesmox,
        nota: 'Ele pede itens que você tem' + (tipox ? ' (' + tipox + ' para você)' : '') + '.' +
          (tags.length ? ' Também pede: ' + tags.join(', ') + '.' : ''),
      };
    }
    var exato = null;
    if (ad[6].length) {
      exato = tentarPedido();
      if (!exato.descarte) return exato;
    }
    if (soPedido) return exato || { descarte: 'não pede itens seus' };
    if (A.prazo && Date.now() > A.prazo) return { descarte: 'sem tempo para montar a sugestão (lista grande)', semTempo: true };

    // 2. Sugestão com os seus itens (v8.16): a tag e o pedido do dono não contam.
    // Tenta o seu downgrade (você dá 1 item, pede uma parte da oferta) e o seu
    // upgrade (você pede 1 item dele e dá vários); fica o de melhor veredito.
    // v6.8: filtro de forma (opcional) deixa só uma das duas.
    var querUp = true; // seu downgrade (era a tag "upgrade" do dono)
    var querDown = true; // seu upgrade (era a tag "downgrade" do dono)
    if (forma === 'upgrade') querUp = false;
    else if (forma === 'downgrade') querDown = false;
    var kq = rec.length;
    if (!kq) return { descarte: 'oferta só de Robux' };
    // A tag é do ponto de vista do DONO:
    // "upgrade" = ele dá mais itens = SEU DOWNGRADE: você dá 1 item e pede uma parte
    //   da oferta (ganha a mais, sem pesar a mão);
    // "downgrade" = ele dá menos itens = SEU UPGRADE: você pede 1 item dele e dá
    //   vários (paga o menor overpay que ele deve aceitar).
    // v6.6: os Robux do dono ficam de fora (a sugestão pede só itens).
    var opcoes = [];
    if (querUp) opcoes.push({ tag: 'upgrade', s: melhorDowngrade(rec, fixo), robux: 0 });
    if (querDown) opcoes.push({ tag: 'downgrade', s: melhorUpgrade(rec, fixo, op), robux: 0 });
    // v6.16: cada degrau com as próprias somas e veredito.
    function degrau(dou, rec) {
      var g = { dou: dou, rec: rec };
      g.tr = somarLado(rec, 0, true, P);
      g.td = somarLado(dou, 0, false, P);
      g.tipo = tipoTrocaLados(g.td, g.tr);
      g.v = calcularVeredito(dou, rec, g.td, g.tr, g.tipo, 0, P);
      g.pct = ganho(g.td, g.tr);
      return g;
    }
    // Entre as formas, fica a opção de melhor veredito. v8.16: o veredito que
    // decide é o da ABERTURA (o.nivel); o desempate no mesmo nível está em
    // desempate() (fácil de trocar). Veredito, %, ordem "Maior ganho" e filtro de
    // forma seguem o ÚLTIMO degrau (v6.16: teto/mínimo, o pior caso para você).
    // Desempate (decisão do Rafael, 10/12): no mesmo nível ganha a forma que bate
    // com a TAG do anúncio (o.tag já é a tag do dono: "downgrade" = seu upgrade,
    // "upgrade" = seu downgrade). Sem tag de forma (any/sem tag) ou com as duas:
    // ganha o maior ganho % na ABERTURA (na prática, o downgrade).
    function desempate(o, melhorAtual) {
      var oBate = tags.indexOf(o.tag) >= 0;
      var mBate = tags.indexOf(melhorAtual.tag) >= 0;
      if (oBate !== mBate) return oBate;
      var po = o.degraus[0].pct;
      var pm = melhorAtual.degraus[0].pct;
      return (po == null ? -1e9 : po) > (pm == null ? -1e9 : pm);
    }
    var melhor = null;
    var validas = [];
    var abaixo = false;
    opcoes.forEach(function (o) {
      if (!o.s) return;
      o.degraus = [degrau(o.s.dou, o.s.rec)];
      if (o.s.segundo) o.degraus.push(degrau(o.s.segundo.dou, o.s.segundo.rec));
      // v8.16: só passa a partir de "Vale a pena" (nível 3) na ABERTURA.
      var ab0 = o.degraus[0];
      if (!ab0.v || ab0.v.nivel == null || ab0.v.nivel < 3) {
        abaixo = true;
        return;
      }
      validas.push(o);
      var u = o.degraus[o.degraus.length - 1];
      o.dou = u.dou;
      o.rec = u.rec;
      o.tr = u.tr;
      o.td = u.td;
      o.tipo = u.tipo;
      o.v = u.v;
      o.p = u.pct;
      o.nivel = ab0.v.nivel;
      if (!melhor || o.nivel > melhor.nivel || (o.nivel === melhor.nivel && desempate(o, melhor))) melhor = o;
    });
    if (!melhor) {
      return {
        descarte: abaixo ? 'sugestão abaixo de "Vale a pena"' :
          (fixo ? 'nenhuma combinação com os itens do filtro' : 'nenhuma combinação sua na faixa') +
          ' (' + opcoes.map(function (o) { return o.tag; }).join('/') + ')',
      };
    }
    // v6.6: a nota diz a forma e o que você pede; a % fica só no rodapé do cartão.
    // v6.16: "o que você pede" pela abertura (a 1ª oferta que você manda); o
    // passo a passo dos degraus fica na dica embaixo das caixas.
    // v8.16: a nota não fala da tag do dono (ela é ignorada).
    function montarSugestao(o) {
      var nRec = o.degraus[0].rec.length;
      var pede = nRec === kq ?
        (kq === 1 ? 'pede o item dele' : 'pede os ' + kq + ' itens que ele oferece') :
        'pede só ' + nRec + ' dos ' + kq + ' itens que ele oferece';
      var semRobux = ad[5] && !o.robux ? ' Os Robux dele ficam de fora.' : '';
      var unica = o.degraus.length < 2 ? ' Só uma combinação sua cabe na faixa.' : '';
      var nota;
      if (o.tag === 'upgrade') {
        nota = 'Sugestão do app (ignora o pedido dele): para você é downgrade, você dá 1 item e ' + pede + '.' + unica + semRobux;
      } else {
        nota = 'Sugestão do app (ignora o pedido dele): para você é upgrade, você dá vários itens seus e ' + pede + '.' + unica + semRobux;
      }
      var mesmoS = [];
      o.degraus.forEach(function (g) {
        repetidos(g.dou, g.rec).forEach(function (n) { if (mesmoS.indexOf(n) < 0) mesmoS.push(n); });
      });
      return {
        modo: 'tag', tag: o.tag, ad: ad, dou: o.dou, rec: o.rec, robux: o.robux, td: o.td, tr: o.tr, tipo: o.tipo, v: o.v, pct: o.p,
        degraus: o.degraus, mesmo: mesmoS, nota: nota,
      };
    }
    var res = montarSugestao(melhor);
    // alt = a outra forma (se também passou), para a lista do filtro Upgrade/Downgrade.
    for (var q = 0; q < validas.length; q++) {
      if (validas[q] !== melhor) {
        var alt = montarSugestao(validas[q]);
        if (alt.tipo !== res.tipo) res.alt = alt;
      }
    }
    return res;
  };

  return A;
}

module.exports = { criarAnalisador };
