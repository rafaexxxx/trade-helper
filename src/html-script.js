// Painel: script principal da pagina (abas, Perfil, Mais, Diagnostico). Parte de html.js (v8.3.6).
// v8.14.0: sem a conta 2 e sem o menu de temas.
// ATENCAO: a ordem das definicoes dentro do script importa; so mova o bloco inteiro.
const avaliador = require('avaliador');
const cartao = require('cartao');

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

  var abaAtual = 'inv';

  // Abas (Perfil / Avaliar trade / Anúncios).
  // v7.5: a aba 'inv' se chama "Perfil" (o id continua 'inv').
  // v8.4: a aba Sniper saiu (uma aba "spam" lembrada volta para o Perfil).
  // v8.24: a aba Plano voltou (plano.js).
  var TITULOS = { inv: 'Perfil', avaliar: 'Avaliar trade', anuncios: 'Anúncios', plano: 'Plano' };
  function aba(x){
    if (!TITULOS[x]) x = 'inv';
    abaAtual = x;
    for (var nome in TITULOS) {
      var el = $('aba-' + nome);
      if (el) el.classList.toggle('oculto', nome !== x);
    }
    // v8.0.2 (H3): nos Anúncios o título grande sai (a busca ocupa a linha).
    document.body.classList.toggle('an-h3', x === 'anuncios' && !!$('an-conta-slot'));
    // v7.0: a página sabe a aba atual (o Avaliar prende a barra do veredito embaixo).
    document.body.setAttribute('data-aba', x);
    marcarBarra();
    metaHora();
    try { localStorage.setItem('aba', x); } catch (e) {}
    // v8.18.5: ao mostrar o Perfil, refaz o mosaico (a lista estava escondida ou os cartões mudaram).
    if (x === 'inv') { var ri = $('inv-1'); if (ri && ri.thRebalancar) ri.thRebalancar(); }
    // A aba Anúncios só busca os anúncios quando é aberta.
    if (x === 'anuncios' && window.thAbrirAnuncios) window.thAbrirAnuncios();
    if (x === 'plano' && window.thAbrirPlano) window.thAbrirPlano();
    // v6.12: o Avaliar pede as vendas/dia dos itens da proposta quando é aberto.
    if (x === 'avaliar' && window.thAbrirAvaliar) { try { window.thAbrirAvaliar(); } catch (e) {} }
  }
  // v7.2: embaixo do título, nos Anúncios, a hora da busca dos anúncios
  // ("busca 14:05", que anuncios.js põe em window.thHoraAnuncios); nas outras
  // abas, "Atualizado HH:MM".
  // v7.9 (AN-1): nos Anúncios o título fica sem hora; a única hora da tela é a
  // "Busca das HH:MM", colada no ↻ (anuncios.js).
  // v8.26 (BC-1): sem o título grande nem a linha "Atualizado": a hora do Perfil
  // fica no cartão (.pf-hora). A função continua porque os Anúncios a chamam.
  function metaHora(){}
  window.thMetaHora = metaHora;
  // v7.0: barra de baixo. A tela atual fica marcada; com o "Mais" aberto, só ele.
  var menuAberto = false;
  function marcarBarra(){
    var bs = document.querySelectorAll('#abas button[data-aba]');
    for (var k = 0; k < bs.length; k++) {
      var b = bs[k].getAttribute('data-aba');
      var ativa = !menuAberto && b === abaAtual;
      bs[k].classList.toggle('on', ativa);
      if (ativa) bs[k].setAttribute('aria-current', 'page'); else bs[k].removeAttribute('aria-current');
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

  // Liga o bloco do Inventário.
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
      // v8.18.4: mosaico. Os cartões ficam em 3 colunas flex (.inv-col); tira todos, ordena e
      // põe cada um na coluna mais curta no momento (escondida/sem medida: alterna 1,2,3).
      var linhas = Array.prototype.slice.call(lista.querySelectorAll('.item.vit'));
      var cols = Array.prototype.slice.call(lista.querySelectorAll(':scope > .inv-col'));
      while (cols.length < 3) {
        var nc = document.createElement('div');
        nc.className = 'inv-col';
        lista.appendChild(nc);
        cols.push(nc);
      }
      linhas.sort(function(x, y){
        var p = numOrdem(x, campo), q = numOrdem(y, campo);
        if ((p === null) !== (q === null)) return p === null ? 1 : -1;
        if (p === null || p === q) return Number(y.getAttribute('data-rap')) - Number(x.getAttribute('data-rap'));
        return dir === 'desc' ? q - p : p - q;
      });
      linhas.forEach(function(l){ if (l.parentNode) l.parentNode.removeChild(l); });
      var medir = lista.offsetParent !== null;
      linhas.forEach(function(l, n){
        var alvo = cols[n % cols.length];
        // 17/12: a grade (CSS: .inv-col sem caixa) segue esta ordem; cartões da linha com a mesma altura.
        l.style.order = n;
        if (medir) {
          for (var c = 0; c < cols.length; c++) if (cols[c].offsetHeight < alvo.offsetHeight) alvo = cols[c];
        }
        alvo.appendChild(l);
      });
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
    // v8.18.5: refaz a distribuição do mosaico quando o Perfil aparece e depois que os campos dos
    // cartões chegam (chegada, Anúncios, vendas/Best, conselho): debounce de 150 ms, só com a lista visível.
    raiz.thRebalancar = function(){
      clearTimeout(raiz.thRebal);
      raiz.thRebal = setTimeout(function(){
        if (lista.offsetParent !== null) raiz.thOrdenar(raiz.thOrdem, raiz.thDir);
      }, 150);
    };
    try {
      if (window.MutationObserver) {
        // Ignora o que o próprio mosaico faz (mover cartões entre as colunas).
        new MutationObserver(function(regs){
          for (var q = 0; q < regs.length; q++) {
            var al = regs[q].target;
            if (al !== lista && !(al.classList && al.classList.contains('inv-col'))) { raiz.thRebalancar(); return; }
          }
        }).observe(lista, { childList: true, subtree: true, characterData: true });
      }
    } catch (e) {}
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
  // Pede a fila ao Scriptable uns segundos depois de a tela abrir.
  // Cada item atualizado volta por receberLinhas.
  function pedirLinhas(){
    try {
      var f = document.createElement('iframe');
      f.style.display = 'none';
      f.src = PONTE + 'linhas?t=' + Date.now();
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
      nb.textContent = ln.tb + (acima ? '\\u00a0▲' : '');
      nb.classList.remove('sem');
      eb.classList.toggle('on', acima);
    }
  }
  window.receberLinhas = function(mapa, diag, fim){
    var dl = $('diag-linhas');
    if (dl && diag) dl.textContent = diag;
    // v8.22 (GL-4): fim da fila = o que ainda está "…" não vem mais: vira "—".
    if (fim) {
      var pend = document.querySelectorAll('.inv-lista .li-vd .num, .inv-lista .li-b .num');
      for (var z = 0; z < pend.length; z++) if (pend[z].textContent === '…') pend[z].textContent = '—';
    }
    for (var id in mapa || {}) {
      if (!/^\\d+$/.test(id)) continue;
      var ln = mapa[id];
      if (!ln) continue;
      var its = document.querySelectorAll('.inv-lista .item[data-asset="' + id + '"]');
      for (var k = 0; k < its.length; k++) {
        var it = its[k];
        it.setAttribute('data-vendas', ln.v != null ? ln.v : -1);
        if (ln.tv || ln.tb) montarDt(it, ln);
        // v8.22 (GL-4): a resposta chegou sem esse dado: "—" (não tem), no lugar do "…" (buscando).
        var ps = [['.li-vd .num', ln.tv], ['.li-b .num', ln.tb]];
        for (var q = 0; q < ps.length; q++) {
          var pe = it.querySelector(ps[q][0]);
          if (pe && !ps[q][1] && pe.textContent === '…') pe.textContent = '—';
        }
      }
    }
    // v7.5.5: a Ordem é só por RAP ou Value, que não mudam aqui: nada a reordenar.
    // v6.12: a linha dos itens da proposta (Avaliar) usa as mesmas respostas.
    if (window.thAoReceberLinhas) { try { window.thAoReceberLinhas(mapa || {}); } catch (e) {} }
    // v6.13: e também o selo de giro e os itens do cartão aberto dos Anúncios.
    if (window.thAoReceberLinhasAn) { try { window.thAoReceberLinhasAn(mapa || {}); } catch (e) {} }
  };
  setTimeout(function(){ pedirLinhas(); }, ${Number(cfg.CARTAO_LINHA_ESPERA_MS) || 2500});

  // ---------- v8.7.1: ↻ do Perfil (busca tudo de novo) ----------
  // Pede à ponte 'recarregar'; o Scriptable monta a tela de novo e troca a página
  // inteira (loadHTML), voltando na mesma aba. Aqui o ↻ gira e não aceita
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
  // v8.29: um aviso só, flutuando embaixo (não empurra o Perfil nem se repete).
  var avisoRecargaT = null;
  function avisoRecarga(txt){
    var t = $('pf-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'pf-toast';
      t.className = 'an-toast';
      t.setAttribute('role', 'status');
      t.setAttribute('aria-live', 'polite');
      document.body.appendChild(t);
    }
    t.textContent = txt;
    t.classList.add('on');
    clearTimeout(avisoRecargaT);
    avisoRecargaT = setTimeout(function(){ t.classList.remove('on'); }, 3500);
  }
  window.receberRecarga = function(res){
    clearTimeout(recarregarTimer);
    marcarRecarga(false);
    var m = res && res.erro ? String(res.erro) : '';
    if (/Espere um pouco/.test(m)) avisoRecarga('Acabou de atualizar · espere 1 min');
    else if (/Já está/.test(m)) { marcarRecarga(true); avisoRecarga('Já está atualizando…'); }
    else if (/pausa até/.test(m)) avisoRecarga(m.slice(0, 48));
    else avisoRecarga('Não deu para atualizar agora');
  };
  document.addEventListener('click', function(ev){
    var b = ev.target.closest ? ev.target.closest('.pf-atualizar') : null;
    if (!b || recarregando) return;
    marcarRecarga(true);
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = PONTE + 'recarregar?aba=' + encodeURIComponent(abaAtual) + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function(){ if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    clearTimeout(recarregarTimer);
    recarregarTimer = setTimeout(function(){
      if (!recarregando) return;
      marcarRecarga(false);
      avisoRecarga('Sem resposta do Scriptable');
    }, 300000);
  });

  // ---------- Menu "Mais" (v7.0: blocos) ----------
  // v7.8: o bloco "Alvos" mostra quantos itens há.
  function subtituloAlvos(){
    var el = $('m-alvos-sub');
    if (!el || !window.thAlvos) return;
    var n = window.thAlvos.qtd();
    el.textContent = n ? n + (n === 1 ? ' item que você quer' : ' itens que você quer') : 'Itens que você quer';
  }
  function abrirMenu(){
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
  $('mais').addEventListener('click', abrirMenu);
  $('m-fundo').addEventListener('click', fecharMenu);
  $('m-cancelar').addEventListener('click', fecharMenu);
  // ---------- Diário (v6.13: tela própria pelo menu ⋯) ----------
  // O número de perguntas aparece no bloco ("1 pergunta esperando"); diario.js avisa quando muda.
  window.thAoMudarDiario = function(n){
    // v8.30 (Mosaico): o número fica grande no bloco (#m-dia-q) e o texto embaixo dele.
    var el = $('m-dia-n');
    if (el) el.textContent = n ? (n === 1 ? 'pergunta esperando' : 'perguntas esperando') + ' · lucro e trades' : 'Lucro e trades';
    var q = $('m-dia-q');
    if (q) q.textContent = n ? String(n) : '';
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

})();
</script>`;
}

module.exports = { scriptPrincipal };
