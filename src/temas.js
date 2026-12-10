// Tema do painel. v8.14.0: o app é fixo no Dark Aero (preto, brilho e anéis verdes).
// Os outros 20 temas, o menu de escolher tema e a ponte "tema" saíram; o histórico
// do git (até a v8.13.0) guarda tudo para quando os temas forem refeitos.

const { CSS_TEMAS } = require('temas-base');

// O id do tema que vai no <html data-tema="...">.
const ID = 'darkaero';

// Tudo de tema que vai no <style> da página.
function css() {
  return CSS_TEMAS;
}

// Fundo decorado (painel e Ajuda). <i>/<b> são o anel e o chão; as camadas
// k1..k5 são a aurora, as partículas e os anéis.
function ceu() {
  return '<div class="ceu" aria-hidden="true"><i></i><b></b><span class="k1"></span><span class="k2"></span><span class="k3"></span><span class="k4"></span><span class="k5"></span></div>';
}

// Script da página: a reação ao toque (o brilho que varre o botão).
function script() {
  return `<script>
(function(){
  document.addEventListener('pointerdown', function(ev){
    if (!ev.target || !ev.target.closest) return;
    var b = ev.target.closest('.btn,.chip,.seg button,.mais,.folha .op,.an-fbtn');
    if (!b) return;
    b.classList.remove('toque');
    void b.offsetWidth;
    b.classList.add('toque');
  }, { passive: true });
  document.addEventListener('animationend', function(ev){
    var t = ev.target;
    if (ev.animationName === 'pVarreV' && t && t.classList) t.classList.remove('toque');
  });
})();
</script>`;
}

module.exports = { ID, css, ceu, script };
