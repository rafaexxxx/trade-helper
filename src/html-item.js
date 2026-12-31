// Painel: texto seguro para pôr no HTML. Parte de html.js (v8.3.6).
function esc(s) {
  const mapa = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => mapa[c]);
}

module.exports = { esc };
