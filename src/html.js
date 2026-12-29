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
// v8.14.0: só o tema Dark Aero; sem a conta 2 e sem o menu de temas.
// v8.15: voltam 2 temas (Dark Aero e OLED), escolhidos no menu Mais.
const temas = require('temas');
const avaliador = require('avaliador');
const anuncios = require('anuncios');
const ajuda = require('ajuda');
const diario = require('diario');
const cartao = require('cartao');
const spam = require('spam');
const chegada = require('chegada');
const resumo = require('resumo');
const plano = require('plano');
const { esc } = require('html-item');
const { inventario } = require('html-inventario');
const { CSS_BASE, CSS_G1 } = require('html-css');
const { scriptPrincipal } = require('html-script');

// v7.0: ícones da barra de baixo (os mesmos dos protótipos).
const ICONES = {
  // v7.5: o Inventário virou "Perfil" (ícone de pessoa).
  inv: 'M12 3a4.5 4.5 0 110 9 4.5 4.5 0 010-9zM3.5 21c.6-4.6 4.2-7.5 8.5-7.5s7.9 2.9 8.5 7.5z',
  avaliar: 'M11 3h2v2l7 1.5v2L23 14h-8l3-5.5-5-1V19h4v2H7v-2h4V7.5l-5 1L9 14H1l3-5.5v-2L11 5z',
  anuncios: 'M4 9v6h4l9 5V4L8 9zM19 8.5a5 5 0 010 7z',
  // v8.24: alvo (anéis; o miolo vazado sai do fill-rule evenodd).
  plano: 'M12 3a9 9 0 110 18 9 9 0 010-18zM12 5a7 7 0 100 14 7 7 0 000-14zM12 8a4 4 0 110 8 4 4 0 010-8zM12 10a2 2 0 100 4 2 2 0 000-4z',
  mais: 'M5 10a2 2 0 110 4 2 2 0 010-4zM12 10a2 2 0 110 4 2 2 0 010-4zM19 10a2 2 0 110 4 2 2 0 010-4z'
};

// v7.9 (auditoria MA-1): os blocos do Mais usavam letras (✎ ⇄ ◐ ? i), cada uma
// com um peso; agora são desenhos da mesma família S1 (traço na cor do bloco).
function icBloco(nome) {
  const d = cartao.ICONES[nome];
  return d ? '<svg class="ic-s" viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>' : '';
}

function botaoBarra(id, nome, aba) {
  return '<button type="button"' + (aba ? ' data-aba="' + id + '"' : ' id="mais"') + (id === 'inv' ? ' class="on"' : '') + '>' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="' + ICONES[id] + '"/></svg><span class="lb">' + nome + '</span></button>';
}

function barra() {
  // v7.1: ordem escolhida pelo Rafael (da direita para a esquerda, com o Inventário na ponta).
  // v8.0: o Plano saiu (4 abas). v8.4: a aba Sniper saiu; o "Caçar donos" é um botão
  // em cada item e a fila abre por cima de tudo, sem aba própria.
  // v8.24: o Plano volta como aba própria (5 abas).
  return '<div class="barra" id="barra"><nav class="seg abas" id="abas">' +
    botaoBarra('mais', 'Mais', false) +
    botaoBarra('avaliar', 'Avaliar', true) +
    botaoBarra('anuncios', 'Anúncios', true) + botaoBarra('plano', 'Plano', true) + botaoBarra('inv', 'Perfil', true) +
    '</nav></div>';
}

function gerar(r, cfg) {
  const av = r.avaliador || { erro: 'dados não preparados' };
  const inv = inventario(r, cfg);
  const menu = inv.menu;
  const tituloMud = inv.titulo;
  const dia = r.diario && r.diario.dados ? r.diario : null;
  // O Diário deu erro ao montar: o bloco do Mais continua lá e avisa.
  const diaErro = !dia && !!(r.diario && r.diario.erro);

  return `<!doctype html>
<html lang="pt-BR" data-tema="${temas.atual(r.tema)}"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="dark">
<title>Perfil</title>
<script>
// Sinal de vida (painel.js, vigiar): pronta | pintou | aba | estado | 1º erro.
window.thErro = '';
window.addEventListener('error', function(e){ if (!window.thErro && e.message) window.thErro = String(e.message).slice(0, 120) + ' (linha ' + (e.lineno || 0) + ')'; });
window.thVida = function(){
  return (window.thPronta ? 1 : 0) + '|' + (window.thPintou ? 1 : 0) + '|' + ((document.body && document.body.getAttribute('data-aba')) || '') + '|' + document.readyState + '|' + window.thErro;
};
</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<!-- media=print: as fontes não seguram a tela (com internet fraca ela ficava preta). -->
<link rel="stylesheet" media="print" onload="this.media='all'" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&family=Montserrat:wght@400;500;600;700&display=swap">
<link rel="stylesheet" media="print" onload="this.media='all'" href="https://fonts.googleapis.com/css2?family=Exo+2:ital,wght@1,700&display=swap">
<style>
${CSS_BASE}
${avaliador.css()}
${anuncios.css()}
${plano.css()}
${spam.css()}
${chegada.css()}
${ajuda.css()}
${diario.css()}
${cartao.css()}
${resumo.css()}
${CSS_G1}
</style></head><body>
<p id="th-abrindo" style="position:fixed;left:0;right:0;top:45%;margin:0;text-align:center;pointer-events:none">Abrindo…</p>
${temas.ceu()}
<div class="app">

<div id="aba-inv" class="aba">
<div class="inv aba" id="inv-1">
${dia ? diario.topo() : ''}
${inv.html}
</div>
</div>

${avaliador.secao(cfg, av.base, av.erro)}
${anuncios.secao(cfg, av.erro ? 'os dados do avaliador não foram preparados (' + av.erro + ')' : null)}
${plano.secao(av.erro)}

</div>

${barra()}
${r.resumo ? resumo.html() : ''}
${dia ? diario.tela() : ''}
${cartao.tela()}
${spam.tela(cfg, av.erro)}
<div id="m-fundo" class="fundo oculto"></div>
<div id="m-folha" class="folha oculto">
  <div class="fo-topo"><b>Mais</b><button type="button" class="fo-x" data-fecha="m-cancelar" aria-label="Fechar">✕</button></div>
  <div class="blocos">
    ${dia || diaErro ? '<button type="button" id="m-diario" class="m-dia"><span class="ic">' + icBloco('lapis') + '</span><span class="m-txt"><b class="m-q" id="m-dia-q"></b><b>Diário de trades</b><small id="m-dia-n">' + (dia ? 'Lucro e trades' : 'Não abriu · toque para ver o motivo') + '</small></span></button>' : ''}
    <button type="button" id="m-ajuda" class="m-aj"><b>Ajuda</b><span class="ic">${icBloco('ajuda')}</span><small>Guia e perguntas rápidas</small></button>
    ${av.erro ? '' : '<button type="button" class="m-al" id="m-alvos"><b>Alvos</b><span class="ic">' + cartao.MIRA + '</span><small id="m-alvos-sub">Itens que você quer</small></button>'}
  </div>
  <div class="m-tema"><p class="t-rot">Tema</p>
  ${temas.escolha(r.tema)}</div>
  <button type="button" class="op dg-op" id="m-diag">Diagnóstico · v${esc(r.versao)}</button>
  <button type="button" class="op cancelar" id="m-cancelar">Fechar</button>
</div>
<div id="d-fundo" class="fundo oculto"></div>
<div id="d-folha" class="folha dg oculto">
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
${av.erro ? '' : avaliador.folhas() + anuncios.folha()}
${ajuda.secao(cfg, ICONES)}

${scriptPrincipal(r, cfg, menu, tituloMud)}
${av.erro ? '' : avaliador.script(av.json, cfg) + anuncios.script(cfg, r.usuario.id, r.meusItens, r.alvos, r.abertos, r.spam && r.spam.robux) + plano.script(r.spam && r.spam.robux) + spam.script(cfg, r.usuario.id, r.totais ? r.totais.value : 0, r.spam)}
${chegada.script(r.chegadas)}
${resumo.script(r.resumo)}
<script>document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-fecha]');if(b){var t=document.getElementById(b.getAttribute('data-fecha'));if(t)t.click();}});</script>
${cartao.script(avaliador.serializar(avaliador.PONTE), avaliador.serializar(cartao.parametrosGiro(cfg)))}
${ajuda.script()}
${temas.script(avaliador.PONTE)}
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
