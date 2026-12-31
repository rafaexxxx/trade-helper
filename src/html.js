// Página do painel (v4): visual profissional, tema claro/escuro seguindo o iPhone.
// Três abas: Inventário, Avaliar trade (módulo avaliador) e Anúncios (módulo anuncios).
// v5.1: no Inventário a lista vem logo depois de uma faixa compacta de totais;
// alertas e mudanças aparecem na linha de cada item (etiqueta e setas) e no menu do item.
// v5.4: tela de Ajuda (módulo ajuda) no menu ⋯ e links "Ver na Ajuda" nas abas.
// v6.1: diário de trades (módulo diario) no Inventário da conta principal:
// perguntas "Você fez esta trade?" no topo e a seção com o lucro no fim.
// v6.13 (Etapa 5): o diário saiu do fim do Inventário e virou uma tela própria
// (menu ⋯ > Diário de trades, só na conta principal); a pergunta segue no topo,
// compacta. As vendas/dia que chegam pela fila também vão para os Anúncios.
// v7.0 (redesign das telas, protótipos aprovados): barra de navegação presa
// embaixo (Inventário · Avaliar · Anúncios · Plano · Mais); o menu ⋯ virou o
// "Mais" em blocos, com o Diagnóstico dentro; o Inventário virou uma Vitrine de
// 2 colunas com um botão "Ordem" (Value, RAP, Vendas). Saíram a busca, o filtro
// "Com alerta" e os chips de ordem.
// v9: menu fixo embaixo com 5 abas (Início, Itens, Trades, Anúncios, Ajustes) e um
// visual só. Por dentro as seções continuam inicio, inv, avaliar, plano, anuncios e
// ajustes: Trades mostra "avaliar" ou "plano" (Ideias). O menu Mais acabou: o Diário fica
// no Trades; a conta, os Robux, a Ajuda e o Diagnóstico, nos Ajustes. Itens (Tenho, Metas e
// Mudou) é a html-inventario.js; a ficha do item, a cartao.js.
const avaliador = require('avaliador');
const anuncios = require('anuncios');
const ajuda = require('ajuda');
const diario = require('diario');
const cartao = require('cartao');
const spam = require('spam');
const chegada = require('chegada');
const plano = require('plano');
const { esc } = require('html-item');
const itens = require('html-inventario');
const { CSS_BASE, CSS_G1 } = require('html-css');
const { scriptPrincipal } = require('html-script');

// As 5 abas do menu: [nome, miolo do desenho 24x24]. A Ajuda usa os mesmos desenhos.
const ABAS = {
  inicio: ['Início', '<path d="M3.5 11 12 3.5 20.5 11v9.500H14.5V14.5h-5v6H3.500z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>'],
  inv: ['Itens', '<g fill="currentColor"><rect x="3" y="3" width="8" height="8" rx="2.2"/><rect x="13" y="3" width="8" height="8" rx="2.2"/><rect x="3" y="13" width="8" height="8" rx="2.2"/><rect x="13" y="13" width="8" height="8" rx="2.2"/></g>'],
  trades: ['Trades', '<path d="M3.5 8.5H20M15.5 4 20 8.5 15.5 13M20.5 16H4M8.5 11.5 4 16l4.5 4.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'],
  anuncios: ['Anúncios', '<path d="M3 9.500A1.500 1.500 0 0 1 4.5 8H8l8.500-4.500v16L8 15H4.500A1.500 1.500 0 0 1 3 13.500zM6 16h3.200l1.200 5H7.200z" fill="currentColor"/><path d="M19.500 8.500q2 3 0 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'],
  ajustes: ['Ajustes', '<path d="M4 7h7M17 7h3M4 17h3M13 17h7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="14" cy="7" r="2.7" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="10" cy="17" r="2.7" fill="none" stroke="currentColor" stroke-width="2.2"/>'],
};

function menuFixo() {
  return '<nav id="menu">' + Object.keys(ABAS).map((id) =>
    '<button type="button" data-aba="' + id + '"' + (id === 'inicio' ? ' aria-current="page"' : '') + '>' +
    '<svg viewBox="0 0 24 24" aria-hidden="true">' + ABAS[id][1] + '</svg>' + ABAS[id][0] + '</button>').join('') + '</nav>';
}

// Ícone de traço (lista dos Ajustes e tela vazia).
function traco(d) {
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
}

function gerar(r, cfg) {
  const av = r.avaliador;
  const meuId = r.usuario && r.usuario.id;
  const dia = r.diario && r.diario.dados ? r.diario : null;
  // O Diário deu erro ao montar: o botão continua no Trades e abre o Diagnóstico.
  const diaErro = !dia && !!(r.diario && r.diario.erro);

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
${avaliador.css()}
${anuncios.css()}
${plano.css()}
${chegada.css()}
${ajuda.css()}
${diario.css()}
${cartao.css()}
${itens.css()}
${CSS_G1}
</style></head><body>
<p id="th-abrindo" style="position:fixed;left:0;right:0;top:45%;margin:0;text-align:center;pointer-events:none">Abrindo…</p>
<div class="app">
<header class="tit"><h1 id="tit">Início</h1>${anuncios.topo()}</header>
${itens.abas()}
<div class="linha oculto" data-sub="trades"><div class="seg"><button type="button" data-aba="avaliar">Avaliar</button><button type="button" data-aba="plano">Ideias</button>${dia || diaErro ? '<button type="button" id="m-diario">Diário</button>' : ''}</div></div>

<div id="aba-inicio" class="aba">
${dia ? diario.topo() : ''}
<div class="meio"><span class="ic">${traco('M13.5 2 4.5 13.5H11L9.5 22l10-12.5h-7z')}</span><b>Nada para fazer agora</b><small>Trade boa e aviso aparecem aqui.</small></div>
</div>

${itens.secao()}

${avaliador.secao(cfg, av.base, null)}
${anuncios.secao()}
${plano.secao(null)}

<div id="aba-ajustes" class="aba oculto">
<div class="li"><span class="foto">${r.avatar ? '<img class="thumb" src="' + esc(r.avatar) + '" alt="">' : traco('M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8M4.500 20.500c0-4 3-6 7.500-6s7.500 2 7.500 6')}</span><span><b>${esc((r.usuario && r.usuario.nome) || 'Sem conta')}</b><small>Sua conta no Roblox</small></span></div>
<h2 class="sec-t">Robux para trade</h2><label class="num"><svg class="an-i" aria-hidden="true"><use href="#an-i-x"/></svg><input id="rb-in" inputmode="numeric" placeholder="Quantos Robux você tem" aria-label="Quantos Robux você tem" autocomplete="off"></label>
<button type="button" class="li" id="m-ajuda"><span class="foto">${traco('M6 3.5h12v17H6zM9.5 8h5M9.5 12h5M9.5 16h3')}</span><span><b>Ajuda</b><small>O que cada coisa quer dizer</small></span></button>
<button type="button" class="li" id="m-diag"><span class="foto">${traco('M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18M12 7.5v5.500M12 16.5v.1')}</span><span><b>Diagnóstico</b><small>Versão ${esc(r.versao)}</small></span></button>
</div>

</div>

${menuFixo()}
${dia ? diario.tela() : ''}
${cartao.tela()}
<div id="d-fundo" class="fundo oculto"></div>
<div id="d-folha" class="folha oculto">
  <div class="fo-topo"><b>Diagnóstico</b><button type="button" class="fo-x" data-fecha="d-fechar" aria-label="Fechar">✕</button></div>
  <p>Diagnóstico · v${esc(r.versao)} · ${esc(String(r.sha || '').slice(0, 7))} · dados: Rolimon's e Roblox · somente leitura</p>
  <button type="button" class="op" id="diag-copiar">Copiar diagnóstico</button>
  <div class="dg-in">
  <p id="diag-abertura">${esc(r.abertura || '')}</p>
  <p id="diag-ponte"></p>
  <p id="diag-anuncios"></p>
  <p id="diag-cartao">Tela do item: nenhum item aberto ainda</p>
  <p id="diag-linhas">Linhas: a busca por trás começa uns segundos depois de abrir</p>
  <p id="diag-skin">Skin: ${esc((r.diag && r.diag.skin) || 'não buscada')}</p>
  <p id="diag-diario">Diário: ${esc(r.diario && r.diario.erro ? 'erro ao montar (' + r.diario.erro + ')' : (r.diag && r.diag.diario) || '')}</p>
  <p id="diag-hold">Teste de hold: toque no botão abaixo para rodar (lê só o Roblox, somente leitura)</p>
  <button type="button" class="op" id="diag-hold-btn">Testar data do hold</button>
  <textarea readonly>${esc(JSON.stringify(r.diag, null, 2))}</textarea>
  </div>
  <button type="button" class="op cancelar" id="d-fechar">Fechar</button>
</div>
${avaliador.folhas() + anuncios.folha() + itens.folha()}
${ajuda.secao(cfg, ABAS)}

${scriptPrincipal(r, cfg)}
${avaliador.script(av.json, cfg) + anuncios.script(cfg, meuId, r.meusItens, r.alvos, r.abertos, r.spam && r.spam.robux, r.fama) + plano.script(r.spam && r.spam.robux) + spam.script(cfg, meuId, r.spam)}
${chegada.script(r.chegadas)}
<script>document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-fecha]');if(b){var t=document.getElementById(b.getAttribute('data-fecha'));if(t)t.click();}});</script>
${cartao.script(avaliador.serializar(avaliador.PONTE), avaliador.serializar(cartao.parametrosGiro(cfg)))}
${itens.script(r)}
${ajuda.script()}
${dia ? diario.script(avaliador.serializar(dia.dados), avaliador.serializar(avaliador.PONTE), avaliador.serializar(dia.miniaturas || {})) : ''}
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
