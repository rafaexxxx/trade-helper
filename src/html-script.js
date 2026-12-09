// Painel: script principal da pagina (abas, Perfil, conta 2, Mais, temas, Diagnostico). Parte de html.js (v8.3.6).
// ATENCAO: a ordem das definicoes dentro do script importa; so mova o bloco inteiro.
const avaliador = require('avaliador');
const cartao = require('cartao');
const temas = require('temas');

function scriptPrincipal(r, cfg, menu, tituloMud) {
  return `<script>
// v7.9: régua de giro (a mesma dos Anúncios) para pintar as vendas/dia do Perfil.
${cartao.giroCor.toString()}
// v8.13.0 (GL-1): o ícone do Robux, um só para todas as telas (no lugar de "R$").
window.TH_RBX = ${avaliador.serializar(cartao.RBX)};
var TH_GIRO =${avaliador.serializar(cartao.parametrosGiro(cfg))};
(function(){
  var PONTE = ${avaliador.serializar(avaliador.PONTE)};
  // v7.5.4–v7.5.6: campos da Ordem e o atributo de cada um no .item. O Value
  // usa o data-v (o value real; vazio = sem value), e não o data-value (que tem
  // o RAP no lugar), para o item sem value ir para o fim.
  var ATRIB = { rap: 'data-rap', value: 'data-v' };
  function $(id){ return document.getElementById(id); }
  function textoSeguro(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  // ---------- Conta (v5.2) ----------
  // conta 1 = a principal (montada com o painel); conta 2 = buscada pela ponte
  // só no primeiro toque no nome dela.
  var conta = 1;
  var c2 = { nome: ${avaliador.serializar(r.conta2 ? r.conta2.nome : null)}, carregada: false, carregando: false, erro: null, anuncios: null, timer: null };
  var abaAtual = 'inv';

  // Abas (Perfil / Avaliar trade / Anúncios). Na conta 2 o Avaliar some.
  // v7.5: a aba 'inv' se chama "Perfil" (o id continua 'inv').
  // v8.0: a aba Plano saiu (uma aba "plano" lembrada volta para o Perfil).
  // v8.4: a aba Sniper saiu (uma aba "spam" lembrada volta para o Perfil).
  var TITULOS = { inv: 'Perfil', avaliar: 'Avaliar trade', anuncios: 'Anúncios' };
  function aba(x){
    if (!TITULOS[x] || (conta === 2 && x === 'avaliar')) x = 'inv';
    abaAtual = x;
    // Na conta 2, enquanto os itens dela não chegam, o lugar da aba mostra o estado.
    var esperando = conta === 2 && !c2.carregada;
    for (var nome in TITULOS) {
      var el = $('aba-' + nome);
      if (el) el.classList.toggle('oculto', nome !== x || esperando);
    }
    $('c2-estado').classList.toggle('oculto', !esperando);
    // v8.0.2 (H3): nos Anúncios o título grande sai e o chip da conta vai para a
    // linha da busca (#an-conta-slot); nas outras telas ele volta ao cabeçalho.
    // É o mesmo botão (o toque e o mostrar/esconder pelo id continuam valendo).
    var slot = $('an-conta-slot');
    var h3 = x === 'anuncios' && !esperando && !!slot;
    document.body.classList.toggle('an-h3', h3);
    var chip = $('conta-chip');
    if (chip && slot) {
      if (h3 && chip.parentNode !== slot) slot.appendChild(chip);
      else if (!h3 && chip.parentNode === slot && $('meta-hora')) $('meta-hora').parentNode.insertBefore(chip, $('meta-hora'));
    }
    $('titulo').textContent = TITULOS[x];
    // v7.0: a página sabe a aba atual (o Avaliar prende a barra do veredito embaixo).
    document.body.setAttribute('data-aba', x);
    marcarBarra();
    metaHora();
    try { localStorage.setItem('aba', x); } catch (e) {}
    // A aba Anúncios só busca os anúncios quando é aberta.
    if (x === 'anuncios' && !esperando && window.thAbrirAnuncios) window.thAbrirAnuncios();
    // v6.12: o Avaliar pede as vendas/dia dos itens da proposta quando é aberto.
    if (x === 'avaliar' && window.thAbrirAvaliar) { try { window.thAbrirAvaliar(); } catch (e) {} }
  }
  // v7.2: embaixo do título, nos Anúncios, a hora da busca dos anúncios
  // ("busca 14:05", que anuncios.js põe em window.thHoraAnuncios); nas outras
  // abas, "Atualizado HH:MM".
  // v7.9 (AN-1): nos Anúncios o título fica sem hora; a única hora da tela é a
  // "Busca das HH:MM", colada no ↻ (anuncios.js).
  function metaHora(){
    var el = $('meta-hora');
    if (!el) return;
    var h = abaAtual === 'anuncios' && window.thHoraAnuncios;
    el.textContent = abaAtual === 'anuncios' ? (h || '') : 'Atualizado ' + el.getAttribute('data-hora');
  }
  window.thMetaHora = metaHora;
  // v7.0: barra de baixo. A tela atual fica marcada; com o "Mais" aberto, só ele.
  var menuAberto = false;
  function marcarBarra(){
    var bs = document.querySelectorAll('#abas button[data-aba]');
    for (var k = 0; k < bs.length; k++) {
      var b = bs[k].getAttribute('data-aba');
      bs[k].classList.toggle('on', !menuAberto && b === abaAtual);
      bs[k].classList.toggle('oculto', conta === 2 && b === 'avaliar');
    }
    var m = $('mais');
    if (m) m.classList.toggle('on', menuAberto);
  }
  var botoesAba = document.querySelectorAll('#abas button[data-aba]');
  for (var k = 0; k < botoesAba.length; k++) {
    botoesAba[k].addEventListener('click', function(){ aba(this.getAttribute('data-aba')); window.scrollTo(0, 0); });
  }
  // v6.2: aberto pelo toque na notificação -> começa na aba pedida (vale mais que a lembrada).
  var abaInicial = ${avaliador.serializar(r.abaInicial || null)};
  if (abaInicial && TITULOS[abaInicial]) aba(abaInicial);
  else try { var abaSalva = localStorage.getItem('aba'); if (abaSalva && abaSalva !== 'inv' && TITULOS[abaSalva]) aba(abaSalva); } catch (e) {}

  // Blocos recolhíveis (Avaliar trade e Anúncios): lembram se você os abriu ou fechou.
  // (No Inventário, alertas e mudanças ficam na linha de cada item.)
  var recolhiveis = document.querySelectorAll('details.bloco[data-chave]');
  for (var k = 0; k < recolhiveis.length; k++) {
    (function(b){
      var chave = 'aberto:' + b.getAttribute('data-chave');
      try {
        var s = localStorage.getItem(chave);
        if (s === '1') b.open = true;
        else if (s === '0') b.open = false;
      } catch (e) {}
      b.addEventListener('toggle', function(){
        try { localStorage.setItem(chave, b.open ? '1' : '0'); } catch (e) {}
      });
    })(recolhiveis[k]);
  }

  // v6.10: o toque no item abre a tela do item (cartao.js, usada pelas duas contas
  // e pelo Avaliar), com os alertas e as mudanças do período no fim.

  // Liga um bloco do Inventário (o seu ou o da conta 2).
  // INV = menu de cada item (por uaid): a = alertas, m = mudanças em 24h.
  // v7.0: saíram a busca, o "Com alerta" e os outros chips.
  // v7.5.6: a Ordem são 2 botões no bloco, "Por RAP" e "Por value". Tocar no
  // aceso inverte a seta (↓ maior primeiro, ↑ menor primeiro); tocar no outro
  // troca para ele, em ↓. Sempre começa em Por RAP ↓ (a escolha não é salva).
  // Item sem value vai SEMPRE para o fim na ordem por Value, nas duas direções;
  // entre eles (e nos empates), pelo RAP, do maior para o menor.
  function numOrdem(it, campo){
    var s = it.getAttribute(ATRIB[campo]);
    if (s == null || s === '') return null;
    var n = Number(s);
    return isFinite(n) ? n : null;
  }
  function ligarInventario(raiz, INV, TITULO_MUD){
    var lista = raiz.querySelector('.inv-lista');
    var botoesOrdem = raiz.querySelectorAll('.inv-o');
    raiz.thOrdem = 'rap';
    raiz.thDir = 'desc';
    raiz.thOrdenar = function(campo, dir, pisca){
      if (!ATRIB[campo]) campo = 'rap';
      if (dir !== 'asc') dir = 'desc';
      raiz.thOrdem = campo;
      raiz.thDir = dir;
      var linhas = Array.prototype.slice.call(lista.children);
      linhas.sort(function(x, y){
        var p = numOrdem(x, campo), q = numOrdem(y, campo);
        if ((p === null) !== (q === null)) return p === null ? 1 : -1;
        if (p === null || p === q) return Number(y.getAttribute('data-rap')) - Number(x.getAttribute('data-rap'));
        return dir === 'desc' ? q - p : p - q;
      });
      linhas.forEach(function(l){ lista.appendChild(l); });
      // Realce do campo em cada cartão (CSS .inv-lista[data-campo=...]).
      lista.setAttribute('data-campo', campo);
      // v7.5.7: a direção também (v7.5.9: a seta saiu do rótulo; o atributo fica).
      lista.setAttribute('data-dir', dir);
      // Piscadinha curta só quando a pessoa troca a ordem (o CSS respeita o
      // "reduzir movimento"); sai logo, para os números que chegam depois não piscarem.
      lista.classList.remove('pisca');
      if (pisca) {
        void lista.offsetWidth;
        lista.classList.add('pisca');
        clearTimeout(raiz.thPisca);
        raiz.thPisca = setTimeout(function(){ lista.classList.remove('pisca'); }, 700);
      }
      // O botão do campo fica aceso e com a seta; o outro, sem seta.
      for (var k = 0; k < botoesOrdem.length; k++) {
        var on = botoesOrdem[k].getAttribute('data-campo') === campo;
        botoesOrdem[k].classList.toggle('on', on);
        botoesOrdem[k].setAttribute('aria-pressed', on ? 'true' : 'false');
        var s = botoesOrdem[k].querySelector('.o-seta');
        if (s) s.textContent = on ? (dir === 'desc' ? '↓' : '↑') : '';
      }
    };
    raiz.thOrdenar('rap', 'desc');
    for (var k = 0; k < botoesOrdem.length; k++) {
      botoesOrdem[k].addEventListener('click', function(ev){
        var campo = ev.currentTarget.getAttribute('data-campo');
        var dir = campo === raiz.thOrdem ? (raiz.thDir === 'desc' ? 'asc' : 'desc') : 'desc';
        raiz.thOrdenar(campo, dir, true);
      });
    }

    // Avisos gerais: o "!" mostra ou esconde o texto.
    var botaoAviso = raiz.querySelector('.f-alerta');
    if (botaoAviso) botaoAviso.addEventListener('click', function(){
      var txt = raiz.querySelector('.f-aviso');
      var abre = txt.classList.contains('oculto');
      txt.classList.toggle('oculto', !abre);
      botaoAviso.setAttribute('aria-expanded', abre ? 'true' : 'false');
    });

    lista.addEventListener('click', function(ev){
      var it = ev.target.closest('.item');
      if (!it) return;
      var info = INV[it.getAttribute('data-uaid')] || { a: [], m: [] };
      var img = it.querySelector('img.thumb');
      // v8.0: o conselho do item (anuncios.js, desenharConselhos) com o motivo
      // vai em primeiro nos alertas da tela do item.
      var cs = it.getAttribute('data-cs');
      var alertas = cs ? [[cs, 'sub']].concat(info.a || []) : info.a;
      // Os dados do item são buscados só agora, neste toque.
      if (window.thItem) window.thItem.abrir({
        id: it.getAttribute('data-asset'),
        nome: it.getAttribute('data-titulo'),
        thumb: img ? img.getAttribute('src') : null,
        alertas: alertas,
        mudancas: info.m,
        tituloMud: TITULO_MUD
      });
    });
  }
  ligarInventario($('inv-1'), ${avaliador.serializar(menu)}, ${avaliador.serializar(tituloMud)});

  // ---------- v6.11: vendas/dia e Best Price na linha ----------
  // Pede a fila ao Scriptable uns segundos depois de a tela abrir (a conta 2
  // pede quando os itens dela chegam). Cada item atualizado volta por receberLinhas.
  function pedirLinhas(conta){
    try {
      var f = document.createElement('iframe');
      f.style.display = 'none';
      f.src = PONTE + 'linhas?conta=' + conta + '&t=' + Date.now();
      document.body.appendChild(f);
      setTimeout(function(){ if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    } catch (e) {}
  }
  // v7.5.7/v7.5.8: as vendas/dia e o Best chegam depois, pela fila, e preenchem
  // as linhas do cartão (mesma regra do linhaItem/bestHtml no html.js). A
  // linha cinza (.dt) fica só com "Demanda · extras" e não muda aqui.
  function montarDt(it, ln){
    var ev = it.querySelector('.li-vd .num');
    if (ev && ln.tv) {
      ev.textContent = ln.tv;
      // v7.9: cor pela régua de giro (vendas × value base do item), como nos Anúncios.
      var cg = typeof giroCor === 'function' && ln.v != null ? giroCor(ln.v, Number(it.getAttribute('data-value')) || 0, TH_GIRO) : null;
      ev.className = 'num' + (cg === 'pos' || cg === 'neg' ? ' ' + cg : '');
    }
    var eb = it.querySelector('.li-b');
    var nb = eb && eb.querySelector('.num');
    if (nb && ln.tb && typeof ln.b === 'number') {
      var acima = ln.b > Number(it.getAttribute('data-rap'));
      nb.textContent = ln.tb + (acima ? ' ▲' : '');
      nb.classList.remove('sem');
      eb.classList.toggle('on', acima);
    }
  }
  window.receberLinhas = function(mapa, diag){
    var dl = $('diag-linhas');
    if (dl && diag) dl.textContent = diag;
    for (var id in mapa || {}) {
      if (!/^\\d+$/.test(id)) continue;
      var ln = mapa[id];
      if (!ln) continue;
      var its = document.querySelectorAll('.inv-lista .item[data-asset="' + id + '"]');
      for (var k = 0; k < its.length; k++) {
        var it = its[k];
        it.setAttribute('data-vendas', ln.v != null ? ln.v : -1);
        if (ln.tv || ln.tb) montarDt(it, ln);
      }
    }
    // v7.5.5: a Ordem é só por RAP ou Value, que não mudam aqui: nada a reordenar.
    // v6.12: a linha dos itens da proposta (Avaliar) usa as mesmas respostas.
    if (window.thAoReceberLinhas) { try { window.thAoReceberLinhas(mapa || {}); } catch (e) {} }
    // v6.13: e também o selo de giro e os itens do cartão aberto dos Anúncios.
    if (window.thAoReceberLinhasAn) { try { window.thAoReceberLinhasAn(mapa || {}); } catch (e) {} }
  };
  setTimeout(function(){ pedirLinhas(1); }, ${Number(cfg.CARTAO_LINHA_ESPERA_MS) || 2500});

  // ---------- Alternador de conta (v5.2) ----------
  function inicial(s){ return String(s || '?').charAt(0).toUpperCase(); }
  var PRINCIPAL = ${avaliador.serializar(r.usuario.nome)};
  // Chip sob o título: mostra a conta ATUAL; some se não houver conta 2.
  function mostrarBotoesConta(){
    var nomeAtual = conta === 2 ? c2.nome : PRINCIPAL;
    $('conta-chip').classList.toggle('oculto', !c2.nome);
    // v7.5: o "Trocar conta" dentro do cartão do Perfil (nas duas contas).
    var trocas = document.querySelectorAll('.pf-trocar');
    for (var q = 0; q < trocas.length; q++) trocas[q].classList.toggle('oculto', !c2.nome);
    $('chip-nome').textContent = nomeAtual || '';
    $('chip-ini').textContent = inicial(nomeAtual);
    $('chip-ini').classList.toggle('c2', conta === 2);
    // v7.9 (C2-1): "Trocar conta" é só alternar entre as contas (chip ⇄ ou o
    // botão do Perfil); escolher outra pessoa como conta 2 é "Mudar a conta 2".
    $('m-trocar').textContent = c2.nome ? 'Mudar a conta 2 (' + c2.nome + ')' : 'Adicionar conta 2';
    $('m-remover').classList.toggle('oculto', !c2.nome);
    // v7.0: o bloco "Conta 2" do Mais diz o que o toque faz.
    $('m-c2-sub').textContent = c2.nome ? 'Mudar ou remover' : 'Adicionar outra conta';
    // v6.13: o Diário é da conta principal; some do menu enquanto você vê a conta 2.
    if ($('m-diario')) $('m-diario').classList.toggle('oculto', conta === 2);
  }
  // Estado da conta 2 enquanto os itens dela não chegam (buscando ou erro).
  function desenharEstadoC2(){
    var el = $('c2-estado');
    if (c2.carregando) {
      el.innerHTML = '<p class="meta">Buscando os itens de ' + textoSeguro(c2.nome) + '...</p><div class="esq alto"></div><div class="esq"></div><div class="esq"></div>';
    } else if (c2.erro) {
      // v7.9 (ES-3): frase simples; o motivo técnico fica no Diagnóstico ("Conta 2").
      el.innerHTML = '<p class="aviso">Não deu para buscar os itens de ' + textoSeguro(c2.nome) + ' agora.</p>' +
        '<div class="acoes"><button type="button" class="btn" id="c2-tentar">Tentar de novo</button><button type="button" class="btn sec" id="c2-trocar2">Mudar a conta 2</button></div>';
      $('c2-tentar').addEventListener('click', function(){ pedirConta2('conta2/carregar'); });
      $('c2-trocar2').addEventListener('click', function(){ abrirForm(); });
    } else {
      el.innerHTML = '';
    }
  }
  function mostrarConta(k){
    if (k === 2 && !c2.nome) k = 1;
    conta = k;
    document.body.classList.toggle('c2ativa', k === 2);
    $('inv-1').classList.toggle('oculto', k !== 1);
    $('inv-2').classList.toggle('oculto', k !== 2);
    $('faixa-conta').classList.toggle('oculto', k !== 2);
    $('fc-ini').textContent = inicial(c2.nome);
    $('fc-txt').textContent = 'Vendo a conta de ' + (c2.nome || '');
    mostrarBotoesConta();
    desenharEstadoC2();
    // A aba Anúncios passa a cruzar os anúncios com os itens da conta escolhida.
    if (window.thAnunciosConta) {
      try { window.thAnunciosConta(k === 2 && c2.carregada ? c2.anuncios : null); } catch (e) {}
    }
    aba(abaAtual);
    if (k === 2 && !c2.carregada && !c2.carregando && !c2.erro) pedirConta2('conta2/carregar');
  }
  // Pede à ponte (o Scriptable intercepta o endereço; nada sai do iPhone).
  function pedirConta2(caminho){
    c2.carregando = true;
    c2.erro = null;
    desenharEstadoC2();
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = PONTE + caminho + (caminho.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function(){ if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    clearTimeout(c2.timer);
    c2.timer = setTimeout(function(){
      if (!c2.carregando) return;
      c2.carregando = false;
      c2.erro = 'sem resposta do Scriptable';
      desenharEstadoC2();
    }, 120000);
  }
  window.receberConta2 = function(res){
    clearTimeout(c2.timer);
    c2.carregando = false;
    res = res || { erro: 'resposta vazia' };
    var diag = $('diag-conta2');
    if (diag) diag.textContent = 'Conta 2: ' + (res.diag || res.erro || (res.removida ? 'removida' : ''));
    if (res.removida) {
      c2 = { nome: null, carregada: false, carregando: false, erro: null, anuncios: null, timer: null };
      $('inv-2').innerHTML = '';
      mostrarConta(1);
      return;
    }
    if (res.erro) {
      if (res.acao === 'salvar') {
        // Username novo recusado: a conta 2 anterior (se houver) continua.
        c2.nome = res.nome || null;
        c2.erro = null;
        mostrarConta(c2.nome ? conta : 1);
        abrirForm(res.erro, res.tentado);
        return;
      }
      c2.erro = res.erro;
      desenharEstadoC2();
      aba(abaAtual);
      return;
    }
    c2.nome = res.nome;
    c2.carregada = true;
    c2.erro = null;
    c2.anuncios = { inventario: res.inventario, meuId: res.id, chave: '-c2', nome: res.nome };
    // Miniaturas dos itens dela entram no mesmo objeto usado pela aba Anúncios.
    if (typeof TH_D !== 'undefined' && TH_D.miniaturas) {
      for (var id in res.miniaturas || {}) if (!TH_D.miniaturas[id]) TH_D.miniaturas[id] = res.miniaturas[id];
    }
    var raiz = $('inv-2');
    raiz.innerHTML = res.html;
    ligarInventario(raiz, res.menu || {}, res.titulo || 'Mudanças');
    pedirLinhas(2);
    // v8.0: o conselho de cada item na linha (anuncios.js).
    if (window.thPerfilConselhos) { try { window.thPerfilConselhos(); } catch (e) {} }
    if (conta === 2) mostrarConta(2);
    else mostrarBotoesConta();
  };

  // Toque no chip: troca para a outra conta.
  // v7.9 (auditoria C2-1): o "Voltar" da faixa saiu (fazia o mesmo que o chip
  // e o "Trocar conta" do Perfil); a faixa só informa de quem é a conta.
  $('conta-chip').addEventListener('click', function(){
    mostrarConta(conta === 1 ? 2 : 1);
    window.scrollTo(0, 0);
  });
  // v7.5: "Trocar conta" no cartão do Perfil faz o mesmo que o chip do cabeçalho.
  document.addEventListener('click', function(ev){
    if (!ev.target.closest || !ev.target.closest('.pf-trocar')) return;
    mostrarConta(conta === 1 ? 2 : 1);
    window.scrollTo(0, 0);
  });

  // ---------- v8.7.1: ↻ do Perfil (busca tudo de novo) ----------
  // Pede à ponte 'recarregar'; o Scriptable monta a tela de novo e troca a página
  // inteira (loadHTML), voltando na mesma aba e conta. Aqui o ↻ gira e não aceita
  // toque duplo; se der erro, a tela antiga fica e sai um aviso curto.
  var recarregando = false;
  var recarregarTimer = null;
  function marcarRecarga(on){
    recarregando = on;
    var bs = document.querySelectorAll('.pf-atualizar');
    for (var q = 0; q < bs.length; q++) {
      bs[q].disabled = on;
      bs[q].classList.toggle('buscando', on);
    }
  }
  function avisoRecarga(txt){
    var raiz = $(conta === 2 ? 'inv-2' : 'inv-1');
    if (!raiz) return;
    var p = document.createElement('p');
    p.className = 'aviso pf-aviso';
    p.textContent = txt;
    raiz.insertBefore(p, raiz.firstChild);
    setTimeout(function(){ if (p.parentNode) p.parentNode.removeChild(p); }, 7000);
  }
  window.receberRecarga = function(res){
    clearTimeout(recarregarTimer);
    marcarRecarga(false);
    var m = res && res.erro ? String(res.erro).slice(0, 90) : '';
    avisoRecarga('Não deu para atualizar agora' + (m ? ' (' + m + ')' : '') + '. A tela continua como estava.');
  };
  document.addEventListener('click', function(ev){
    var b = ev.target.closest ? ev.target.closest('.pf-atualizar') : null;
    if (!b || recarregando) return;
    marcarRecarga(true);
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = PONTE + 'recarregar?conta=' + conta + '&aba=' + encodeURIComponent(abaAtual) + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function(){ if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    clearTimeout(recarregarTimer);
    recarregarTimer = setTimeout(function(){
      if (!recarregando) return;
      marcarRecarga(false);
      avisoRecarga('Sem resposta do Scriptable. A tela continua como estava.');
    }, 300000);
  });
  // Depois do ↻ na conta 2, a tela nova volta nela (ela é buscada pela ponte).
  if (${avaliador.serializar(r.contaInicial || null)} === 2 && c2.nome) mostrarConta(2);

  // ---------- Menu "Mais" (v7.0: blocos) e formulário da conta 2 ----------
  var removerArmado = null;
  function subtituloTema(){
    var t = document.documentElement.getAttribute('data-tema');
    var el = $('m-tema-sub');
    if (el) el.textContent = 'Agora: ' + (t && TH_TEMAS[t] && TH_TEMAS[t].n ? TH_TEMAS[t].n : 'seguindo o iPhone');
  }
  // v7.8: o bloco "Alvos" mostra quantos itens há.
  function subtituloAlvos(){
    var el = $('m-alvos-sub');
    if (!el || !window.thAlvos) return;
    var n = window.thAlvos.qtd();
    el.textContent = n ? n + (n === 1 ? ' item que você quer' : ' itens que você quer') : 'Itens que você quer';
  }
  function abrirMenu(){
    mostrarBotoesConta();
    subtituloTema();
    subtituloAlvos();
    menuAberto = true;
    marcarBarra();
    $('m-fundo').classList.remove('oculto');
    $('m-folha').classList.remove('oculto');
  }
  function fecharMenu(){
    $('m-fundo').classList.add('oculto');
    $('m-folha').classList.add('oculto');
    menuAberto = false;
    marcarBarra();
  }
  // Folha da conta 2 (Trocar / Remover), aberta pelo bloco "Conta 2".
  function fecharC2(){
    $('c-fundo').classList.add('oculto');
    $('c-folha').classList.add('oculto');
    clearTimeout(removerArmado);
    removerArmado = null;
    $('m-remover').textContent = 'Remover conta 2';
  }
  $('m-conta2').addEventListener('click', function(){
    fecharMenu();
    if (!c2.nome) { abrirForm(); return; }
    mostrarBotoesConta();
    $('c-fundo').classList.remove('oculto');
    $('c-folha').classList.remove('oculto');
  });
  $('c-fundo').addEventListener('click', fecharC2);
  $('c-cancelar').addEventListener('click', fecharC2);
  // Diagnóstico (v7.0: saiu do fim da página e fica no Mais).
  function fecharDiag(){
    $('d-fundo').classList.add('oculto');
    $('d-folha').classList.add('oculto');
  }
  // v7.8: tela "Alvos" (desenhada pela aba Anúncios).
  if ($('m-alvos')) $('m-alvos').addEventListener('click', function(){
    fecharMenu();
    if (window.thAbrirAlvos) window.thAbrirAlvos();
  });
  $('m-diag').addEventListener('click', function(){
    fecharMenu();
    $('d-fundo').classList.remove('oculto');
    $('d-folha').classList.remove('oculto');
  });
  // v7.9.8: teste do hold (descobrir há quanto tempo o item está na conta).
  window.receberHoldTeste = function(txt){
    var el = $('diag-hold');
    if (el) el.textContent = String(txt || '');
  };
  // v7.9.10: "Copiar diagnóstico". O Scriptable lê o texto daqui (evaluateJavaScript,
  // sem limite de URL) e copia com Pasteboard.copy; depois chama receberCopiado.
  window.thTextoDiag = function(){
    var partes = [];
    var tit = document.querySelector('#d-folha > p');
    if (tit) partes.push(tit.textContent);
    var ps = document.querySelectorAll('#d-folha .dg-in > p');
    for (var i = 0; i < ps.length; i++) if (ps[i].textContent) partes.push(ps[i].textContent);
    var ta = document.querySelector('#d-folha .dg-in textarea');
    if (ta && ta.value) partes.push(ta.value);
    return partes.join('\\n\\n');
  };
  var copiarTimer = null;
  window.receberCopiado = function(ok){
    var b = $('diag-copiar');
    if (!b) return;
    b.textContent = ok ? 'Copiado ✓' : 'Não consegui copiar';
    clearTimeout(copiarTimer);
    copiarTimer = setTimeout(function(){ b.textContent = 'Copiar diagnóstico'; }, 2000);
  };
  $('diag-copiar').addEventListener('click', function(){
    try {
      var f = document.createElement('iframe');
      f.style.display = 'none';
      f.src = PONTE + 'copiardiag?t=' + Date.now();
      document.body.appendChild(f);
      setTimeout(function(){ if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    } catch (e) {
      window.receberCopiado(false);
    }
  });
  $('diag-hold-btn').addEventListener('click', function(){
    var el = $('diag-hold');
    if (el) el.textContent = 'Teste de hold: rodando… (pode levar até 1 minuto)';
    try {
      var f = document.createElement('iframe');
      f.style.display = 'none';
      f.src = PONTE + 'holdteste?t=' + Date.now();
      document.body.appendChild(f);
      setTimeout(function(){ if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    } catch (e) {
      if (el) el.textContent = 'Teste de hold: não consegui pedir ao Scriptable (' + e + ')';
    }
  });
  $('d-fundo').addEventListener('click', fecharDiag);
  $('d-fechar').addEventListener('click', fecharDiag);
  function abrirForm(erro, tentado){
    fecharMenu();
    fecharC2();
    $('c2-campo').value = tentado || c2.nome || '';
    $('c2-erro').textContent = erro || '';
    $('c2-erro').classList.toggle('oculto', !erro);
    $('f-fundo').classList.remove('oculto');
    $('f-folha').classList.remove('oculto');
  }
  function fecharForm(){
    $('f-fundo').classList.add('oculto');
    $('f-folha').classList.add('oculto');
    try { $('c2-campo').blur(); } catch (e) {}
  }
  $('mais').addEventListener('click', abrirMenu);
  $('m-fundo').addEventListener('click', fecharMenu);
  $('m-cancelar').addEventListener('click', fecharMenu);
  $('m-trocar').addEventListener('click', function(){ abrirForm(); });
  // Remover pede um segundo toque (sem confirm(), que pode não existir no Scriptable).
  $('m-remover').addEventListener('click', function(){
    var b = this;
    if (!removerArmado) {
      b.textContent = 'Toque de novo para remover';
      removerArmado = setTimeout(function(){ removerArmado = null; b.textContent = 'Remover conta 2'; }, 3000);
      return;
    }
    fecharC2();
    mostrarConta(1);
    pedirConta2('conta2/remover');
  });
  // ---------- Temas (v5.3) ----------
  // O toque aplica na hora e salva no iPhone; a folha fica aberta para testar outros.
  function temaAtual(){
    var t = document.documentElement.getAttribute('data-tema');
    if (t) return t;
    try { return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'azul'; } catch (e) { return 'azul'; }
  }
  function marcarTemas(){
    var at = temaAtual();
    var ops = document.querySelectorAll('#t-folha .t-op');
    for (var k = 0; k < ops.length; k++) ops[k].classList.toggle('on', ops[k].getAttribute('data-t') === at);
  }
  function fecharTemas(){
    $('t-fundo').classList.add('oculto');
    $('t-folha').classList.add('oculto');
  }
  // v7.0: carrossel. As fontes dos títulos ("Aa") das miniaturas são pedidas só
  // na primeira abertura; a miniatura do tema atual vem para o meio.
  var TH_FONTES_AMOSTRAS = ${avaliador.serializar(temas.fontesAmostras())};
  $('m-temas').addEventListener('click', function(){
    fecharMenu();
    marcarTemas();
    if (TH_FONTES_AMOSTRAS && !$('fonte-amostras')) {
      try {
        var l = document.createElement('link');
        l.id = 'fonte-amostras';
        l.rel = 'stylesheet';
        l.href = TH_FONTES_AMOSTRAS;
        document.head.appendChild(l);
      } catch (e) {}
    }
    $('t-fundo').classList.remove('oculto');
    $('t-folha').classList.remove('oculto');
    try {
      var on = document.querySelector('#t-car .t-op.on'), car = $('t-car');
      if (on && car) car.scrollLeft = Math.max(0, on.offsetLeft - (car.clientWidth - on.offsetWidth) / 2);
    } catch (e) {}
  });
  // ---------- Diário (v6.13: tela própria pelo menu ⋯) ----------
  // O número de perguntas aparece no bloco ("1 pergunta esperando"); diario.js avisa quando muda.
  window.thAoMudarDiario = function(n){
    var el = $('m-dia-n');
    if (el) el.textContent = n ? n + (n === 1 ? ' pergunta esperando' : ' perguntas esperando') : 'Lucro e trades';
  };
  if ($('m-diario')) $('m-diario').addEventListener('click', function(){
    fecharMenu();
    if (window.thAbrirDiario) window.thAbrirDiario();
  });
  // ---------- Ajuda (v5.4) ----------
  $('m-ajuda').addEventListener('click', function(){
    fecharMenu();
    if (window.thAbrirAjuda) window.thAbrirAjuda();
  });

  $('t-fundo').addEventListener('click', fecharTemas);
  $('t-pronto').addEventListener('click', fecharTemas);
  $('t-folha').addEventListener('click', function(ev){
    var b = ev.target.closest('.t-op');
    if (!b) return;
    thTema(b.getAttribute('data-t'), true);
    marcarTemas();
  });

  $('f-fundo').addEventListener('click', fecharForm);
  $('c2-cancelar').addEventListener('click', fecharForm);
  $('f-folha').addEventListener('submit', function(ev){
    ev.preventDefault();
    var u = $('c2-campo').value.trim();
    if (!/^[A-Za-z0-9_]{3,20}$/.test(u)) {
      $('c2-erro').textContent = 'O username do Roblox tem de 3 a 20 letras, números ou _.';
      $('c2-erro').classList.remove('oculto');
      return;
    }
    fecharForm();
    // Mostra a conta nova já buscando; a resposta da ponte confirma (ou recusa).
    c2.nome = u;
    c2.carregada = false;
    c2.anuncios = null;
    $('inv-2').innerHTML = '';
    // Primeiro marca "buscando" (para mostrarConta não pedir de novo), depois troca a tela.
    pedirConta2('conta2/salvar?u=' + encodeURIComponent(u));
    mostrarConta(2);
  });
})();
</script>`;
}

module.exports = { scriptPrincipal };
