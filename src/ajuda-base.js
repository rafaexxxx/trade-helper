// Ajuda: exemplos e pequenos helpers de texto. Parte de ajuda.js (v8.3.5).
const a = require('analise');

// Itens de exemplo (nomes reais do catálogo; valores inventados).
const IT = {
  dc: { nome: 'Domino Crown', ini: 'DC' },
  vh: { nome: 'Valkyrie Helm', ini: 'VH' },
  sf: { nome: 'Sparkle Time Fedora', ini: 'SF' },
  ch: { nome: "Clockwork's Headphones", ini: 'CH' },
  bh: { nome: 'Bighead', ini: 'BH' },
};

const NIVEIS = [
  ['Não vale de jeito nenhum', 'nenhum'],
  ['Não vale a pena', 'neg'],
  ['Troca justa', 'justa'],
  ['Vale a pena', 'pos'],
  ['Vale muito a pena', 'muito'],
];

function esc(s) {
  const mapa = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => mapa[c]);
}

// Nível (0..4) de uma % numa régua [Não vale, Justa, Vale, Vale muito].
function nivel(p, r) {
  return p >= r[3] ? 4 : p >= r[2] ? 3 : p >= r[1] ? 2 : p >= r[0] ? 1 : 0;
}

// "5%", "3,5%" (sem ",0" no fim).
function pct(x) {
  return String(Math.round(Math.abs(x) * 10) / 10).replace('.', ',') + '%';
}
// "+5%", "−3,5%", "0%".
function pctS(x) {
  const r = Math.round(x * 10) / 10;
  return (r > 0 ? '+' : r < 0 ? '−' : '') + pct(r);
}
function num(n) {
  return a.fmtNum(n).replace('-', '−');
}
// v7.7: número pequeno com vírgula ("0,3", "1").
function dec(x) {
  return String(x).replace('.', ',');
}

// Miniatura de exemplo: iniciais; o script troca pela imagem real quando consegue.
function mini(k) {
  return '<span class="thumb aj-mini" data-item="' + esc(IT[k].nome) + '">' + IT[k].ini + '</span>';
}

// Linha de item (igual à do Perfil/Avaliar). v = value (null = sem value), r = RAP.
function linha(k, det, v, r, extra) {
  return (
    '<div class="item">' + mini(k) +
    '<div class="item-txt"><span class="nome">' + esc(IT[k].nome) + '</span>' +
    (det ? '<span class="det">' + det + '</span>' : '') + '</div>' +
    '<div class="item-num"><span class="v">' + (extra && extra.v ? extra.v : '') + num(v) + '</span>' +
    (r != null ? '<span class="r">' + (extra && extra.r ? extra.r : '') + '<small>RAP</small>' + num(r) + '</span>' : '') +
    '</div></div>'
  );
}

// Faixa colorida de uma régua.
function regua(titulo, sub, rotulos) {
  const cores = ['nenhum', 'neg', 'justa', 'pos', 'muito'];
  const nomes = ['Nenhum', 'Não vale', 'Justa', 'Vale', 'Vale muito'];
  return (
    '<div class="aj-regua"><div class="aj-regua-t"><b>' + titulo + '</b><small>' + sub + '</small></div><div class="aj-faixas">' +
    cores.map((c, k) => '<div class="aj-fx" data-cor="' + c + '"><i></i><span>' + nomes[k] + '</span><em>' + rotulos[k] + '</em></div>').join('') +
    '</div></div>'
  );
}

// Botão interno que leva a outro tópico da própria Ajuda.
function ir(topico, texto) {
  return '<button type="button" class="aj-ir" data-ajuda="' + topico + '">' + texto + '</button>';
}
function subir() {
  return '<button type="button" class="aj-subir" data-ajuda="indice">↑ Índice</button>';
}

module.exports = { IT, NIVEIS, esc, nivel, pct, pctS, num, dec, mini, linha, regua, ir, subir };
