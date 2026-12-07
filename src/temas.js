// Temas do painel. v5.3 (protótipo M2): cada tema tem visual fixo; sem tema
// escolhido, o painel segue o iPhone (Azul no claro, Dark no escuro). v5.3.1: a
// escolha fica no arquivo de ajustes (ponte PONTE + 'tema?t=<id>').
// v6.4: tudo de tema mora aqui (antes ficava no html.js) e entram os
// "Temáticos" (protótipo N6): além das cores, mudam a FORMA de botões, chips e
// cartões, o fundo animado e a reação ao toque. Regras de desempenho do N6:
// animação de tela cheia só com transform/opacity e sem backdrop-filter sobre
// fundo animado.
// v6.5 (protótipo P3): os temas antigos também viram temáticos (CSS_TODOS),
// com as cores de sempre. Sem tema escolhido (seguindo o iPhone), o Azul/Dark
// continuam simples.
// v6.19 (protótipos dos lotes 1 a 4 + rodada de botões): saem Rosinha, Vermelho,
// Chromecore, MetalHeart, Veludo e Fita Perdida (com os sustos e a camada de fita);
// quem estava num deles vai para o parecido (ANTIGOS). Entram temas no grupo
// "Novos", as melhorias da Galáxia, Noir, Abissal, Obsidiana, Acid, Aero, Dark Aero,
// Metro, Soft Club e Gatinhos, e os botões novos de todos (CSS_NOVOS).
// v6.19.1: sai a Floresta Escura (fica com 21 temas; quem estava nela vai para o Noir).

function esc(s) {
  const mapa = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => mapa[c]);
}

// g: c = Clássicos, e = Estéticos, t = Temáticos, n = Novos (v6.19); e: esquema
// (claro/escuro); f: fonte do título (parâmetro family do Google Fonts; pode juntar duas famílias).
const TEMAS = [
  { id: 'azul', nome: 'Azul', g: 'c', e: 'light' },
  { id: 'dark', nome: 'Dark', g: 'c', e: 'dark' },
  { id: 'oled', nome: 'OLED', g: 'c', e: 'dark' },
  { id: 'galaxia', nome: 'Galáxia', g: 'e', e: 'dark' },
  { id: 'frutiger', nome: 'Frutiger Aero', g: 'e', e: 'light' },
  { id: 'softclub', nome: 'Gen X Soft Club', g: 'e', e: 'dark', f: 'Syncopate:wght@700' },
  { id: 'gatinhos', nome: 'Gatinhos', g: 'e', e: 'light', f: 'Fredoka:wght@600' },
  { id: 'darkaero', nome: 'Dark Aero', g: 'e', e: 'dark', f: 'Exo+2:ital,wght@1,700' },
  { id: 'metro', nome: 'Frutiger Metro', g: 'e', e: 'light', f: 'Righteous' },
  { id: 'abissal', nome: 'Abissal', g: 't', e: 'dark', f: 'Comfortaa:wght@700' },
  { id: 'noir', nome: 'Noir', g: 't', e: 'dark', f: 'Bodoni+Moda:ital,opsz,wght@1,6..96,700' },
  { id: 'obsidiana', nome: 'Obsidiana', g: 't', e: 'dark', f: 'Cinzel:wght@700' },
  { id: 'acid', nome: 'Acid', g: 't', e: 'light', f: 'Climate+Crisis:YEAR@1979..2050' },
  { id: 'angel', nome: 'Angel Core', g: 'n', e: 'light', f: 'Cormorant+Garamond:ital,wght@1,600' },
  { id: 'archangel', nome: 'Archangel', g: 'n', e: 'dark', f: 'Cormorant+Garamond:ital,wght@1,600' },
  { id: 'gotico', nome: 'Romantic Gothic', g: 'n', e: 'dark', f: 'Pinyon+Script&family=Cormorant+Garamond:wght@600' },
  { id: 'luar', nome: 'Moonlight', g: 'n', e: 'dark', f: 'Italiana' },
  { id: 'barbie', nome: 'Barbiecore', g: 'n', e: 'light', f: 'Yellowtail' },
  { id: 'dreamcore', nome: 'Dreamcore', g: 'n', e: 'light', f: 'Poiret+One' },
  { id: 'elixir', nome: 'Elixir', g: 'n', e: 'dark', f: 'Syne:wght@800' },
  { id: 'zen', nome: 'Zen', g: 'n', e: 'light', f: 'Shippori+Mincho:wght@600' },
];

// v6.19: temas que saíram -> o parecido que entra no lugar (escolha do usuário).
// v6.19.1: a Floresta Escura também saiu (vai para o Noir, o outro preto e branco).
const ANTIGOS = { veludo: 'gotico', rosinha: 'barbie', chromecore: 'archangel', metalheart: 'obsidiana', horror: 'noir', vermelho: 'dark', floresta: 'noir' };

// v5.3.1: confere se um id de tema existe (usado pela ponte que grava o tema).
function temaValido(id) {
  return TEMAS.some((t) => t.id === id);
}

// v6.19: o tema que vale para um id salvo: ele mesmo, o parecido (se saiu) ou nenhum.
function temaAtual(id) {
  if (temaValido(id)) return id;
  if (id && Object.prototype.hasOwnProperty.call(ANTIGOS, id)) return ANTIGOS[id];
  return null;
}

const { CSS_TEMAS } = require('temas-base');
const { CSS_TEMATICOS } = require('temas-tematicos');
const { CSS_TODOS } = require('temas-todos');
const { CSS_NOVOS_A } = require('temas-novos');
const { CSS_NOVOS_B } = require('temas-melhorias');
const CSS_NOVOS = CSS_NOVOS_A + CSS_NOVOS_B;


// Tudo de tema que vai no <style> da página.
function css() {
  return CSS_TEMAS + CSS_TEMATICOS + CSS_TODOS + CSS_NOVOS;
}

// v5.3: { id: { e: 'light'|'dark', f: fonte?, n: nome } } para o script do <head>.
// v7.0: o nome entra para o bloco "Temas · Agora: <nome>" do menu Mais.
function mapaTemas() {
  const m = {};
  for (const t of TEMAS) m[t.id] = t.f ? { e: t.e, f: t.f, n: t.nome } : { e: t.e, n: t.nome };
  return m;
}

// Fundo decorado (painel e Ajuda). <i>/<b> são dos temas da v5.3; as camadas
// k1..k5 são dos Temáticos (vazias e invisíveis nos outros temas).
function ceu() {
  return '<div class="ceu" aria-hidden="true"><i></i><b></b><span class="k1"></span><span class="k2"></span><span class="k3"></span><span class="k4"></span><span class="k5"></span></div>';
}

// v5.3: folha do menu ⋯ > Temas, com uma miniatura de cada tema.
// v6.19: 4 grupos (Clássicos, Estéticos, Temáticos e Novos) e sem o interruptor dos sustos.
// v7.0 (protótipo C · Carrossel): folha baixa, miniaturas passando para o lado,
// separadas por grupo; o app em cima é o preview ao vivo (sem fundo escuro).
// Miniatura nova: título "Aa" no estilo do tema, bloco dos totais, 2 cartões e
// a barra de baixo.
function folhaTemas() {
  const op = (t) =>
    '<button type="button" class="t-op" data-t="' + t.id + '">' +
    '<span class="amostra" data-tema="' + t.id + '"><span class="ceu"><i></i><b></b></span>' +
    '<span class="a-x"><span class="a-ti">Aa</span><span class="a-h"></span>' +
    '<span class="a-cs"><span><i></i></span><span><i></i></span></span>' +
    '<span class="a-nv"><i class="on"></i><i></i><i></i><i></i><i></i></span></span><span class="ok">✓</span></span>' +
    '<span>' + esc(t.nome) + '<span class="tipo">' + (t.e === 'dark' ? 'escuro' : 'claro') + '</span></span></button>';
  const grupo = (g, titulo) =>
    '<span class="t-sep">' + titulo + '</span>' + TEMAS.filter((t) => t.g === g).map(op).join('');
  return (
    '<div id="t-fundo" class="fundo t-fundo oculto"></div>' +
    '<div id="t-folha" class="folha t-folha oculto">' +
    '<p>Temas · fica salvo neste iPhone</p>' +
    '<div class="t-car" id="t-car">' + grupo('c', 'Clássicos') + grupo('e', 'Estéticos') + grupo('t', 'Temáticos') + grupo('n', 'Novos') + '</div>' +
    // v7.9 (auditoria GL-6): folha fecha sempre com "Fechar".
    '<button type="button" class="op cancelar" id="t-pronto">Fechar</button>' +
    '</div>'
  );
}

// v7.0: as fontes dos títulos de todos os temas, só com as letras "Aa" (bem
// leve), para as miniaturas do carrossel mostrarem o estilo de cada tema.
function fontesAmostras() {
  const fs = TEMAS.filter((t) => t.f).map((t) => 'family=' + t.f);
  return fs.length ? 'https://fonts.googleapis.com/css2?' + fs.join('&') + '&text=Aa&display=swap' : '';
}

// Script da página: reação ao toque (v6.5: em todos os temas escolhidos; no Azul
// sai uma ondinha do ponto do dedo e nos Gatinhos aparece uma patinha).
// v6.19: saíram o relógio da fita e o interruptor dos sustos; entram as reações dos Novos.
function script() {
  return `<script>
(function(){
  var raiz = document.documentElement;
  var TOQUES = { thGeleia: 1, thInverte: 1, thRacha: 1, thOnda: 1,
    pAfunda: 1, pAcende: 1, pSupernova: 1, pEstoura: 1, pPulsoSom: 1, pAmassa: 1, pVarreV: 1, pEmpurra: 1,
    thAureola: 1, thAureolaN: 1, thLacre: 1, thLua: 1, thNevoa: 1, thBala: 1, thGota: 1, thVeneno: 1, thTinta: 1 };
  function some(el){ el.addEventListener('animationend', function(){ if (el.parentNode) el.parentNode.removeChild(el); }); }
  document.addEventListener('pointerdown', function(ev){
    var tema = raiz.getAttribute('data-tema');
    if (!tema || !ev.target || !ev.target.closest) return;
    var b = ev.target.closest('.btn,.chip,.seg button,.mais,.chip-conta,.folha .op,.an-fbtn');
    if (!b) return;
    b.classList.remove('toque');
    void b.offsetWidth;
    b.classList.add('toque');
    if (tema === 'azul' && b.matches('.btn,.chip,.seg button')) {
      var r = b.getBoundingClientRect(), s = document.createElement('span');
      s.className = 'rip';
      s.style.left = (ev.clientX - r.left) + 'px';
      s.style.top = (ev.clientY - r.top) + 'px';
      b.appendChild(s);
      some(s);
    } else if (tema === 'gatinhos') {
      var p = document.createElement('span');
      p.className = 'pata';
      p.style.left = ev.clientX + 'px';
      p.style.top = ev.clientY + 'px';
      document.body.appendChild(p);
      some(p);
    }
  }, { passive: true });
  document.addEventListener('animationend', function(ev){
    var t = ev.target;
    if (TOQUES[ev.animationName] && t && t.classList) t.classList.remove('toque');
  });
})();
</script>`;
}

module.exports = { TEMAS, ANTIGOS, temaValido, temaAtual, mapaTemas, css, ceu, folhaTemas, fontesAmostras, script };
