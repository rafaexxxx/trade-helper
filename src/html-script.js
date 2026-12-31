// Painel: script principal da pagina (abas, mensagem rapida, atualizacao por tras). Parte de html.js (v8.3.6).
// ATENCAO: a ordem das definicoes dentro do script importa; so mova o bloco inteiro.
const avaliador = require('avaliador');

function scriptPrincipal(r, cfg) {
  return `<script>
(function(){
  var PONTE = ${avaliador.serializar(avaliador.PONTE)};
  function $(id){ return document.getElementById(id); }

  var abaAtual = 'inicio';

  // v9: seções da página. No menu, "Trades" vale para avaliar, plano (Ideias) e diario, e
  // abre a última das três. Os ids inv, avaliar, anuncios e plano são os de sempre: as
  // notificações usam esses nomes.
  var TITULOS = { inicio: 'Início', inv: 'Itens', avaliar: 'Trades', plano: 'Trades', diario: 'Trades', anuncios: 'Anúncios', ajustes: 'Ajustes' };
  var ultimaTrades = 'avaliar';
  function noMenu(x){ return TITULOS[x] === 'Trades' ? 'trades' : x; }
  function aba(x){
    if (x === 'trades') x = ultimaTrades;
    if (!TITULOS[x]) x = 'inicio';
    if (noMenu(x) === 'trades') ultimaTrades = x;
    abaAtual = x;
    $('tit').textContent = TITULOS[x];
    for (var nome in TITULOS) {
      var el = $('aba-' + nome);
      if (el) el.classList.toggle('oculto', nome !== x);
    }
    // A página sabe a aba atual (os botões ao lado do título mudam com ela).
    document.body.setAttribute('data-aba', x);
    // O escolhido escorrega no menu (e nas abas do Trades, sem sair dele).
    window.thPil($('menu'), function(){ window.thPil(document.querySelector('[data-sub="trades"] .seg'), marcarMenu); });
    if (x === 'inicio' && window.thAbrirInicio) window.thAbrirInicio();
    if (x === 'inv' && window.thAbrirItens) window.thAbrirItens();
    // A aba Anúncios só busca os anúncios quando é aberta.
    if (x === 'anuncios' && window.thAbrirAnuncios) window.thAbrirAnuncios();
    if (x === 'plano' && window.thAbrirPlano) window.thAbrirPlano();
    if (x === 'avaliar' && window.thAbrirAvaliar) window.thAbrirAvaliar();
    if (x === 'diario' && window.thAbrirDiario) window.thAbrirDiario();
  }
  // Acende a aba no menu e nas abas de dentro (.linha[data-sub], só as da aba atual).
  function marcarMenu(){
    var m = noMenu(abaAtual);
    var ls = document.querySelectorAll('.linha[data-sub]');
    for (var k = 0; k < ls.length; k++) ls[k].classList.toggle('oculto', ls[k].getAttribute('data-sub') !== m);
    var bs = document.querySelectorAll('button[data-aba]');
    for (k = 0; k < bs.length; k++) {
      var b = bs[k].getAttribute('data-aba');
      var ativa = b === m || b === abaAtual;
      bs[k].classList.toggle('on', ativa);
      if (ativa) bs[k].setAttribute('aria-current', 'page'); else bs[k].removeAttribute('aria-current');
    }
  }
  // Trocar de aba começa do topo. As outras telas usam window.thAba('avaliar').
  window.thAba = function(x){
    var era = abaAtual;
    window.thMsg.some();
    aba(x);
    window.scrollTo(0, 0);
    if (era === abaAtual) return;
    if (noMenu(era) !== noMenu(abaAtual)) {
      var ic = document.querySelector('#menu [aria-current] svg');
      if (ic && ic.animate && !calmo()) ic.animate([{ transform: 'scale(.7)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.3,1.6,.5,1)' });
    }
    // Estas três não têm entrada própria: as peças da tela crescem uma a uma.
    if (!/^(avaliar|anuncios|ajustes)$/.test(abaAtual) || calmo()) return;
    var es = $(abaAtual === 'anuncios' ? 'an-lista' : 'aba-' + abaAtual).children;
    for (var n = 0, i = 0; n < es.length && i < 9; n++) {
      var r = es[n].getBoundingClientRect();
      if (!r.height || r.top > window.innerHeight || !es[n].animate || es[n].getAnimations().length) continue;
      es[n].animate([{ opacity: 0, transform: 'scale(.95)' }, { opacity: 1, transform: 'none' }], { duration: 340, delay: 35 * i++, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
    }
  };
  // O fundo roxo do escolhido escorrega de onde estava até o lugar novo. muda() troca o escolhido.
  function escolhido(caixa){
    var e = caixa && caixa.querySelector('[aria-current],[aria-pressed=true]');
    return e && e.offsetWidth ? { e: e, x: e.offsetLeft, w: e.offsetWidth } : null;
  }
  window.thPil = function(caixa, muda){
    var v = escolhido(caixa);
    // Toque no meio da animação: a anterior acaba na hora.
    var velho = caixa && caixa.querySelector('.pil');
    if (velho) velho.remove();
    if (v) v.e.classList.remove('leve');
    muda();
    var n = escolhido(caixa);
    if (!v || !n || v.x === n.x || calmo() || !n.e.animate) return;
    var c = getComputedStyle(n.e);
    var g = document.createElement('i');
    g.className = 'pil';
    g.style.cssText = 'left:' + n.x + 'px;top:' + n.e.offsetTop + 'px;width:' + n.w + 'px;height:' + n.e.offsetHeight + 'px;border-radius:' + c.borderRadius + ';background:' + c.backgroundImage + ';box-shadow:' + c.boxShadow;
    caixa.insertBefore(g, caixa.firstChild);
    n.e.classList.add('leve');
    g.animate([{ transform: 'translateX(' + (v.x - n.x) + 'px)', width: v.w + 'px' }, { transform: 'none', width: n.w + 'px' }], { duration: 340, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' }).onfinish = function(){
      g.remove();
      n.e.classList.remove('leve');
    };
  };

  // A janela do filtro nasce do botão e volta para ele. Ao fechar, chamar antes de esconder a
  // janela. false = não animou (sem movimento, ou o botão fora da tela).
  window.thCasca = function(folha, fundo, botao, abrindo){
    var b = botao && botao.getBoundingClientRect();
    if (!b || !b.height || b.bottom < 0 || b.top > window.innerHeight || calmo() || !folha.animate) return false;
    var lento = 'cubic-bezier(.2,.8,.2,1)';
    var ponto = function(r, canto){ return { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', borderRadius: canto }; };
    var l = [ponto(b, '23px'), ponto(folha.getBoundingClientRect(), '20px')];
    var g = document.createElement('div');
    g.className = 'casca';
    if (abrindo) {
      document.body.appendChild(g);
      fundo.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease', fill: 'backwards' });
      var nada = { backgroundColor: 'transparent', borderColor: 'transparent' , backgroundImage: 'none' };
      folha.animate([nada, nada], { duration: 420 });
      for (var n = 0; n < folha.children.length; n++) folha.children[n].animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 140 + n * 40, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
      g.animate(l, { duration: 420, easing: lento, fill: 'both' }).onfinish = function(){ g.remove(); };
      return true;
    }
    // Fechando: uma cópia do véu e da janela some por cima, e a tela já responde ao toque.
    var veu = document.createElement('div');
    var copia = folha.cloneNode(true);
    veu.className = 'fundo saindo';
    veu.setAttribute('aria-hidden', 'true');
    veu.appendChild(g);
    veu.appendChild(copia);
    document.body.appendChild(veu);
    copia.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' });
    g.animate(l.reverse(), { duration: 340, easing: lento, fill: 'both' });
    veu.animate([{ opacity: 1 }, { opacity: 1, offset: 0.45 }, { opacity: 0 }], { duration: 340, easing: 'ease', fill: 'forwards' }).onfinish = function(){ veu.remove(); };
    return true;
  };

  // ---------- Mensagem rápida, acima do menu: 5 segundos, com "Desfazer" se der ----------
  // A nova entra na frente e as antigas ficam empilhadas atrás. window.thMsg(texto, desfazer,
  // ruim); window.thMsg.some() tira todas.
  var msgT = null;
  function calmo(){ return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function mover(el, quadros, ms, atraso){ if (el && el.animate && !calmo()) el.animate(quadros, { duration: ms, delay: atraso || 0, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }); }
  function someMsg(){
    clearTimeout(msgT);
    var ms = document.querySelectorAll('.msg');
    for (var n = 0; n < ms.length; n++) ms[n].parentNode.removeChild(ms[n]);
  }
  window.thMsg = function(txt, desfazer, ruim){
    clearTimeout(msgT);
    var velhas = document.querySelectorAll('.msg');
    // velhas[0] é a da frente.
    for (var n = 0; n < velhas.length; n++) {
      var v = velhas[n];
      if (n > 1 || calmo()) { v.parentNode.removeChild(v); continue; }
      var b = v.querySelector('button');
      if (b) b.parentNode.removeChild(b);
      v.removeAttribute('id');
      v.removeAttribute('role');
      v.setAttribute('aria-hidden', 'true');
      v.style.transform = 'translateY(' + -12 * (n + 1) + 'px) scale(' + (1 - 0.06 * (n + 1)) + ')';
      v.style.zIndex = 59 - n;
    }
    var m = document.createElement('div');
    m.id = 'msg';
    m.className = 'msg' + (ruim ? ' ruim' : '');
    m.setAttribute('role', 'status');
    m.innerHTML = '<svg class="an-i" aria-hidden="true"><use href="#an-i-' + (ruim ? 'aviso' : 'ok') + '"/></svg><span></span>';
    m.querySelector('span').textContent = txt;
    if (desfazer) {
      var d = document.createElement('button');
      d.type = 'button';
      d.textContent = 'Desfazer';
      d.addEventListener('click', function(){ someMsg(); desfazer(); });
      m.appendChild(d);
    }
    document.body.insertBefore(m, velhas[0] && velhas[0].parentNode ? velhas[0] : null);
    mover(m, [{ opacity: 0, transform: 'translateY(20px)' }, { opacity: 1, transform: 'none' }], 340);
    msgT = setTimeout(someMsg, 5000);
  };
  window.thMsg.some = someMsg;
  var botoesAba = document.querySelectorAll('button[data-aba]');
  for (var k = 0; k < botoesAba.length; k++) {
    botoesAba[k].addEventListener('click', function(){ window.thAba(this.getAttribute('data-aba')); });
  }
  // v9: abre sempre no Início; só o toque na notificação e a troca de dados pedem outra aba.
  aba(${avaliador.serializar(r.abaInicial || null)});

  // Uma janela de cada vez não deixa a página atrás rolar.
  document.addEventListener('touchmove', function(ev){ if (ev.target.classList && ev.target.classList.contains('fundo')) ev.preventDefault(); }, { passive: false });

  // Manda um pedido ao Scriptable (o endereço é barrado lá, a página não sai do lugar).
  function pedir(caminho){
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = PONTE + caminho + '?t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function(){ if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
  }

  // ---------- v6.11: vendas/dia e Best Price dos itens ----------
  // Pede a fila ao Scriptable uns segundos depois de a tela abrir. Cada item atualizado
  // volta por receberLinhas e vai para os Anúncios (que avisam as outras telas).
  window.receberLinhas = function(mapa){
    if (window.thAoReceberLinhasAn) { try { window.thAoReceberLinhasAn(mapa || {}); } catch (e) {} }
  };
  setTimeout(function(){ pedir('linhas'); }, ${Number(cfg.CARTAO_LINHA_ESPERA_MS) || 2500});

  // ---------- Atualização por trás (painel.js, atualizarPorTras) ----------
  // Voltou para o app: o Scriptable busca os itens de novo, se já faz uns minutos.
  document.addEventListener('visibilitychange', function(){ if (!document.hidden) pedir('voltou'); });
  // Dados novos trocam a tela sozinhos, mas só com ela parada: no topo, sem nada aberto nem
  // digitado e uns segundos sem toque (painel.js, pgEstado).
  var tocou = 0;
  ['touchstart', 'touchend', 'scroll'].forEach(function(n){ window.addEventListener(n, function(){ tocou = Date.now(); }, { passive: true, capture: true }); });
  window.thParada = function(){
    var f = document.activeElement;
    return !document.hidden && !(window.scrollY > 0) && Date.now() - tocou > 5000 && !(f && /^(INPUT|TEXTAREA)$/.test(f.tagName)) &&
      !document.querySelector('.folha:not(.oculto),#an-bal,.msg') && (!window.thItens || window.thItens.parada());
  };
  window.receberRecarga = function(res){
    var m = res && res.erro ? String(res.erro) : '';
    window.thMsg(/pausa até/.test(m) ? m.slice(0, 48) : 'Não deu para atualizar agora', null, true);
  };

})();
</script>`;
}

module.exports = { scriptPrincipal };
