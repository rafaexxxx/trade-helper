// Visual do painel. v9: um só (temas-base.js); a escolha de tema saiu.
const { CSS_TEMAS } = require('temas-base');

// Cores e letras que vão no <style> da página.
function css() {
  return CSS_TEMAS;
}

module.exports = { css };
