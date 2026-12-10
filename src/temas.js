// Tema do painel. v8.14.0: o app é fixo no Dark Aero (preto, brilho e anéis verdes).
// Os outros 20 temas, o menu de escolher tema e a ponte "tema" saíram; o histórico
// do git (até a v8.13.0) guarda tudo para quando os temas forem refeitos.

const { CSS_TEMAS } = require('temas-base');

// O id do tema que vai no <html data-tema="..."> quando nada foi escolhido.
const ID = 'darkaero';

// v8.15: voltam 2 temas: Dark Aero (anéis verdes) e OLED (preto liso). A escolha fica
// em ajustes.tema (ponte PONTE + 'tema?t=<id>' no painel.js).
const TEMAS = [
  { id: 'darkaero', nome: 'Dark Aero' },
  { id: 'oled', nome: 'OLED' },
];

function valido(id) {
  return TEMAS.some((t) => t.id === id);
}

// O tema que vale: o salvo, se for um dos 2; senão o Dark Aero.
function atual(id) {
  return valido(id) ? id : ID;
}

// Escolha no menu Mais: 2 botões lado a lado (toque de 44 px).
function escolha(id) {
  const t = atual(id);
  return '<div class="t-esc" role="radiogroup" aria-label="Tema">' +
    TEMAS.map((x) => '<button type="button" role="radio" data-t="' + x.id + '" aria-checked="' + (x.id === t) + '"' +
      (x.id === t ? ' class="on"' : '') + '>' + x.nome + '</button>').join('') + '</div>';
}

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
// v8.15: também a escolha do tema no menu Mais (troca na hora e grava pela ponte).
function script(ponte) {
  return `<script>
(function(){
  var PONTE_TEMA = ${JSON.stringify(String(ponte || '') + 'tema?t=')};
  document.addEventListener('click', function(ev){
    var b = ev.target && ev.target.closest ? ev.target.closest('.t-esc button[data-t]') : null;
    if (!b) return;
    var id = b.getAttribute('data-t');
    document.documentElement.setAttribute('data-tema', id);
    var bs = document.querySelectorAll('.t-esc button[data-t]');
    for (var i = 0; i < bs.length; i++) {
      var on = bs[i] === b;
      bs[i].classList.toggle('on', on);
      bs[i].setAttribute('aria-checked', String(on));
    }
    try {
      var f = document.createElement('iframe');
      f.style.display = 'none';
      f.src = PONTE_TEMA + encodeURIComponent(id) + '&x=' + Date.now();
      document.body.appendChild(f);
      setTimeout(function(){ if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    } catch (e) {}
  });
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

module.exports = { ID, TEMAS, valido, atual, escolha, css, ceu, script };
