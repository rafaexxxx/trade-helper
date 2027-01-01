// Página do painel (v9): 5 abas no menu fixo (Início, Itens, Trades, Anúncios, Ajustes), com o
// visual do desenho guia-trade/prototipos/app-completo.html. Por dentro as seções são inicio,
// inv, avaliar, plano, diario, anuncios e ajustes: Trades mostra "avaliar", "plano" (Ideias) ou
// "diario". Cada tela mora no seu módulo; a ficha do item é a cartao.js.
const avaliador = require('avaliador');
const anuncios = require('anuncios');
const ajuda = require('ajuda');
const diario = require('diario');
const cartao = require('cartao');
const spam = require('spam');
const chegada = require('chegada');
const plano = require('plano');
const fila = require('ajuda-telas');
const itens = require('html-inventario');
const { CSS_BASE } = require('html-css');
const { scriptPrincipal } = require('html-script');

// As 5 abas do menu: [nome, miolo do desenho 24x24].
const ABAS = {
  inicio: ['Início', '<path d="M3.5 11 12 3.5 20.5 11v9.500H14.5V14.5h-5v6H3.500z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>'],
  inv: ['Itens', '<g fill="currentColor"><rect x="3" y="3" width="8" height="8" rx="2.2"/><rect x="13" y="3" width="8" height="8" rx="2.2"/><rect x="3" y="13" width="8" height="8" rx="2.2"/><rect x="13" y="13" width="8" height="8" rx="2.2"/></g>'],
  trades: ['Trades', '<path d="M3.5 8.5H20M15.5 4 20 8.5 15.5 13M20.5 16H4M8.500 11.5 4 16l4.5 4.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'],
  anuncios: ['Anúncios', '<path d="M3 9.500A1.500 1.500 0 0 1 4.5 8H8l8.500-4.500v16L8 15H4.500A1.500 1.500 0 0 1 3 13.500zM6 16h3.200l1.200 5H7.200z" fill="currentColor"/><path d="M19.500 8.500q2 3 0 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'],
  ajustes: ['Ajustes', '<path d="M4 7h7M17 7h3M4 17h3M13 17h7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="14" cy="7" r="2.7" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="10" cy="17" r="2.7" fill="none" stroke="currentColor" stroke-width="2.2"/>'],
};

function menuFixo() {
  return '<nav id="menu">' + Object.keys(ABAS).map((id) =>
    '<button type="button" data-aba="' + id + '"' + (id === 'inicio' ? ' aria-current="page"' : '') + '>' +
    '<svg viewBox="0 0 24 24" aria-hidden="true">' + ABAS[id][1] + '</svg>' + ABAS[id][0] + '</button>').join('') + '</nav>';
}

// Botão redondo ao lado do título (só aparece na parte dele, avaliador.js css).
function redondo(id, icone, nome) {
  return '<button type="button" class="mais oculto" id="' + id + '" aria-label="' + nome + '"><svg class="an-i" aria-hidden="true"><use href="#an-i-' + icone + '"/></svg></button>';
}

function gerar(r, cfg) {
  const av = r.avaliador;
  const meuId = r.usuario && r.usuario.id;
  // Deu erro ao montar o Diário: a parte avisa (.pr), em vez de parecer vazia.
  const dia = r.diario && r.diario.dados ? r.diario : { dados: { trades: [], pendentes: [], ilegivel: true } };

  return `<!doctype html>
<html lang="pt-BR"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="dark">
<title>Trade Helper</title>
<script>
// Sinal de vida (painel.js, vigiar): pronta | pintou | aba | estado | 1º erro.
window.thErro = '';
window.addEventListener('error', function(e){ if (!window.thErro && e.message) window.thErro = String(e.message).slice(0, 120) + ' (linha ' + (e.lineno || 0) + ')'; });
window.thVida = function(){
  return (window.thPronta ? 1 : 0) + '|' + (window.thPintou ? 1 : 0) + '|' + ((document.body && document.body.getAttribute('data-aba')) || '') + '|' + document.readyState + '|' + window.thErro;
};
</script>
<style>
${CSS_BASE}
${anuncios.css()}
${avaliador.css()}
${plano.css()}
${diario.css()}
${cartao.css()}
${itens.css()}
${ajuda.css()}
${fila.css()}
</style></head><body>
<p id="th-abrindo" style="position:fixed;left:0;right:0;top:45%;margin:0;text-align:center;pointer-events:none">Abrindo…</p>
<div class="app">
<header class="tit"><h1 id="tit">Início</h1>${anuncios.topo()}${redondo('av-limpa', 'lixo', 'Limpar')}${redondo('dia-mais', 'mais', 'Anotar trade')}</header>
${itens.abas()}
<div class="linha oculto" data-sub="trades"><div class="seg"><button type="button" data-aba="avaliar">Avaliar</button><button type="button" data-aba="plano">Ideias</button><button type="button" data-aba="diario">Diário</button></div></div>
${anuncios.abas()}
${diario.secaoInicio()}
${itens.secao()}
${avaliador.secao()}
${plano.secao()}
${diario.secao()}
${anuncios.secao()}
${ajuda.secao(r)}
</div>

${menuFixo()}
${avaliador.folhas() + anuncios.folha() + itens.folha() + cartao.tela()}

${scriptPrincipal(r, cfg)}
${avaliador.script(av.json, cfg) + anuncios.script(cfg, meuId, r.meusItens, r.alvos, r.abertos, r.spam && r.spam.robux, r.fama) + avaliador.tela()}
${plano.script(r.spam && r.spam.robux, r.ideiasGasto) + spam.script(cfg, meuId, r.spam)}
${chegada.script(r.chegadas)}
${cartao.script(avaliador.serializar(avaliador.PONTE), avaliador.serializar(cartao.parametrosGiro(cfg)))}
${itens.script(r)}
${ajuda.script(r)}
${fila.script(r.fila)}
${diario.script(avaliador.serializar(dia.dados), avaliador.serializar(avaliador.PONTE), avaliador.serializar(dia.miniaturas || {}), r.esperaDados, avaliador.serializar(r.inicioTela || null))}
<script>
// Fim da página: tudo acima já rodou.
(function(){
  window.thPronta = 1;
  var a = document.getElementById('th-abrindo');
  if (a) a.parentNode.removeChild(a);
  requestAnimationFrame(function(){ window.thPintou = 1; });
  // Avisa também pela ponte, para não depender só da pergunta do Scriptable.
  setTimeout(function(){
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = ${avaliador.serializar(avaliador.PONTE + 'viva')};
    document.body.appendChild(f);
    setTimeout(function(){ if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
  }, 1500);
})();
</script>
</body></html>`;
}

module.exports = { gerar };
