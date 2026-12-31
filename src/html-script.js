// Painel: script principal da pagina (abas, linhas dos itens, Ajustes, Diagnostico). Parte de html.js (v8.3.6).
// ATENCAO: a ordem das definicoes dentro do script importa; so mova o bloco inteiro.
const avaliador = require('avaliador');
const cartao = require('cartao');

function scriptPrincipal(r, cfg) {
  return `<script>
// v8.13.0 (GL-1): o ícone do Robux, um só para todas as telas (no lugar de "R$").
window.TH_RBX = ${avaliador.serializar(cartao.RBX)};
(function(){
  var PONTE = ${avaliador.serializar(avaliador.PONTE)};
  function $(id){ return document.getElementById(id); }

  var abaAtual = 'inicio';

  // v9: seções da página. No menu, "Trades" vale para avaliar e plano (Ideias), e abre a
  // última das duas. Os ids inv, avaliar, anuncios e plano são os de sempre: as
  // notificações usam esses nomes.
  var TITULOS = { inicio: 'Início', inv: 'Itens', avaliar: 'Trades', plano: 'Trades', anuncios: 'Anúncios', ajustes: 'Ajustes' };
  var ultimaTrades = 'avaliar';
  function noMenu(x){ return x === 'avaliar' || x === 'plano' ? 'trades' : x; }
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
    // v7.0: a página sabe a aba atual (o Avaliar prende a barra do veredito embaixo).
    document.body.setAttribute('data-aba', x);
    marcarMenu();
    if (x === 'inv' && window.thAbrirItens) window.thAbrirItens();
    // A aba Anúncios só busca os anúncios quando é aberta.
    if (x === 'anuncios' && window.thAbrirAnuncios) window.thAbrirAnuncios();
    if (x === 'plano' && window.thAbrirPlano) window.thAbrirPlano();
    // v6.12: o Avaliar pede as vendas/dia dos itens da proposta quando é aberto.
    if (x === 'avaliar' && window.thAbrirAvaliar) { try { window.thAbrirAvaliar(); } catch (e) {} }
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
  window.thAba = function(x){ window.thMsg.some(); aba(x); window.scrollTo(0, 0); };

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
  // volta por receberLinhas e vai para o Avaliar e para os Anúncios (que avisam os Itens).
  window.receberLinhas = function(mapa, diag){
    var dl = $('diag-linhas');
    if (dl && diag) dl.textContent = diag;
    if (window.thAoReceberLinhas) { try { window.thAoReceberLinhas(mapa || {}); } catch (e) {} }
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

  // ---------- Diário, Ajuda e Diagnóstico ----------
  function fecharDiag(){
    $('d-fundo').classList.add('oculto');
    $('d-folha').classList.add('oculto');
  }
  $('m-diag').addEventListener('click', function(){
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
      pedir('copiardiag');
    } catch (e) {
      window.receberCopiado(false);
    }
  });
  $('diag-hold-btn').addEventListener('click', function(){
    var el = $('diag-hold');
    if (el) el.textContent = 'Teste de hold: rodando… (pode levar até 1 minuto)';
    try {
      pedir('holdteste');
    } catch (e) {
      if (el) el.textContent = 'Teste de hold: não consegui pedir ao Scriptable (' + e + ')';
    }
  });
  $('d-fundo').addEventListener('click', fecharDiag);
  $('d-fechar').addEventListener('click', fecharDiag);
  if ($('m-diario')) $('m-diario').addEventListener('click', function(){
    if (window.thAbrirDiario) window.thAbrirDiario();
    else $('m-diag').click(); // o Diário não montou: o motivo está no Diagnóstico
  });
  $('m-ajuda').addEventListener('click', function(){
    if (window.thAbrirAjuda) window.thAbrirAjuda();
  });

})();
</script>`;
}

module.exports = { scriptPrincipal };
