// Ajuda: script da pagina. Parte de ajuda.js (v8.3.5).

// <script> da Ajuda: abrir/fechar, ir ao tópico e miniaturas reais.
// Vem depois dos outros scripts; usa TH_D (catálogo e miniaturas) só se existir.
function script() {
  return `<script>
(function(){
  var tela = document.getElementById('aj-tela');
  if (!tela) return;
  var idPorNome = null;
  var pediu = false;

  // Miniaturas reais: acha o id do item pelo nome no catálogo do avaliador e
  // usa a mesma ponte de miniaturas; sem catálogo, ficam as iniciais.
  function miniaturas(){
    if (typeof TH_D === 'undefined' || !TH_D || !TH_D.catalogo) return;
    var C = TH_D.catalogo;
    var T = TH_D.miniaturas || {};
    if (!idPorNome) {
      idPorNome = {};
      for (var id in C) {
        var n = C[id] && C[id][0];
        if (n) idPorNome[String(n).toLowerCase()] = id;
      }
    }
    var els = tela.querySelectorAll('.aj-mini[data-item]');
    var faltam = [];
    for (var k = 0; k < els.length; k++) {
      var el = els[k];
      var id2 = idPorNome[el.getAttribute('data-item').toLowerCase()];
      if (!id2) continue;
      if (T[id2]) {
        if (!el.getAttribute('data-ok')) {
          el.style.backgroundImage = 'url("' + String(T[id2]).replace(/"/g, '%22') + '")';
          el.textContent = '';
          el.setAttribute('data-ok', '1');
        }
      } else if (faltam.indexOf(id2) < 0) {
        faltam.push(id2);
      }
    }
    if (faltam.length && !pediu && window.thPedirMiniaturas) {
      pediu = true;
      try { window.thPedirMiniaturas(faltam); } catch (e) {}
    }
  }
  window.thAjudaMiniaturas = function(){
    if (!tela.classList.contains('oculto')) miniaturas();
  };

  function irPara(topico){
    var el = document.getElementById(topico === 'indice' ? 'aj-indice' : topico);
    if (!el) { tela.scrollTop = 0; return; }
    var barra = tela.querySelector('.aj-barra');
    var y = el.getBoundingClientRect().top - tela.getBoundingClientRect().top + tela.scrollTop - (barra ? barra.offsetHeight : 0) - 12;
    tela.scrollTop = Math.max(0, y);
    el.classList.remove('aj-destaque');
    void el.offsetWidth;
    el.classList.add('aj-destaque');
  }
  function abrir(topico){
    tela.classList.remove('oculto');
    document.documentElement.style.overflow = 'hidden';
    miniaturas();
    if (topico) irPara(topico);
    else tela.scrollTop = 0;
  }
  function fechar(){
    tela.classList.add('oculto');
    document.documentElement.style.overflow = '';
  }
  window.thAbrirAjuda = abrir;
  document.getElementById('aj-fechar').addEventListener('click', fechar);

  // Qualquer elemento com data-ajuda (links das abas e botões internos) abre no tópico.
  document.addEventListener('click', function(ev){
    var b = ev.target.closest ? ev.target.closest('[data-ajuda]') : null;
    if (!b) return;
    ev.preventDefault();
    var t = b.getAttribute('data-ajuda');
    if (tela.classList.contains('oculto')) abrir(t);
    else irPara(t);
  });
})();
</script>`;
}

module.exports = { script };
