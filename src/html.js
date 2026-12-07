// Página do painel (v4): visual profissional, tema claro/escuro seguindo o iPhone.
// Três abas: Inventário, Avaliar trade (módulo avaliador) e Anúncios (módulo anuncios).
// v5.1: no Inventário a lista vem logo depois de uma faixa compacta de totais;
// alertas e mudanças aparecem na linha de cada item (etiqueta e setas) e no menu do item.
// v5.2: alternador de conta no topo (a conta 2 troca Inventário e Anúncios, em vinho)
// e menu ⋯ (trocar/remover a conta 2; Temas e Ajuda entram aqui depois).
// v5.3: temas no menu ⋯ (Clássicos e Estéticos). v5.3.1: 13 temas, escolha
// gravada no arquivo de ajustes do Scriptable pela ponte (PONTE + 'tema?t=').
// v5.4: tela de Ajuda (módulo ajuda) no menu ⋯ e links "Ver na Ajuda" nas abas.
// v6.1: diário de trades (módulo diario) no Inventário da conta principal:
// perguntas "Você fez esta trade?" no topo e a seção com o lucro no fim.
// v6.4: tudo de tema foi para o módulo temas (13 temas + 6 Temáticos).
// v6.13 (Etapa 5): o diário saiu do fim do Inventário e virou uma tela própria
// (menu ⋯ > Diário de trades, só na conta principal); a pergunta segue no topo,
// compacta. As vendas/dia que chegam pela fila também vão para os Anúncios.
// v7.0 (redesign das telas, protótipos aprovados): barra de navegação presa
// embaixo (Inventário · Avaliar · Anúncios · Plano · Mais); o menu ⋯ virou o
// "Mais" em blocos, com o Diagnóstico dentro; o Inventário virou uma Vitrine de
// 2 colunas com um botão "Ordem" (Value, RAP, Vendas). Saíram a busca, o filtro
// "Com alerta" e os chips de ordem. Os 21 temas continuam iguais.
const temas = require('temas');
const avaliador = require('avaliador');
const anuncios = require('anuncios');
const ajuda = require('ajuda');
const diario = require('diario');
const cartao = require('cartao');
const spam = require('spam');
const chegada = require('chegada');
const { esc, quando } = require('html-item');
const { inventario, linhaMeta } = require('html-inventario');
const { CSS_BASE, CSS_G1 } = require('html-css');
const { scriptPrincipal } = require('html-script');

// v7.0: ícones da barra de baixo (os mesmos dos protótipos).
const ICONES = {
  // v7.5: o Inventário virou "Perfil" (ícone de pessoa).
  inv: 'M12 3a4.5 4.5 0 110 9 4.5 4.5 0 010-9zM3.5 21c.6-4.6 4.2-7.5 8.5-7.5s7.9 2.9 8.5 7.5z',
  avaliar: 'M11 3h2v2l7 1.5v2L23 14h-8l3-5.5-5-1V19h4v2H7v-2h4V7.5l-5 1L9 14H1l3-5.5v-2L11 5z',
  anuncios: 'M4 9v6h4l9 5V4L8 9zM19 8.5a5 5 0 010 7z',
  // v8.3: mira da aba Sniper (anel + 4 traços; evenodd).
  spam: 'M12 4.5a7.5 7.5 0 100 15 7.5 7.5 0 000-15zm0 2a5.5 5.5 0 110 11 5.5 5.5 0 010-11zM11 2h2v5h-2zM11 17h2v5h-2zM2 11h5v2H2zM17 11h5v2h-5z',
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
  // v8.0: o Plano saiu (4 abas). v8.1: o lugar dele ficou com o Spam trade
  // (a grade da barra se ajusta sozinha a 4 ou 5 botões).
  return '<div class="barra" id="barra"><nav class="seg abas" id="abas">' +
    botaoBarra('mais', 'Mais', false) + botaoBarra('spam', 'Sniper', true) +
    botaoBarra('avaliar', 'Avaliar', true) +
    botaoBarra('anuncios', 'Anúncios', true) + botaoBarra('inv', 'Perfil', true) +
    '</nav></div>';
}

function gerar(r, cfg) {
  const hora = quando(r.agora, r.agora);
  const av = r.avaliador || { erro: 'dados não preparados' };
  const inv = inventario(r, cfg);
  const menu = inv.menu;
  const tituloMud = inv.titulo;
  const dia = r.diario && r.diario.dados ? r.diario : null;

  return `<!doctype html>
<html lang="pt-BR"${r.tema ? ' data-tema="' + esc(r.tema) + '"' : ''}><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<title>Perfil</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&family=Montserrat:wght@400;500;600;700&display=swap">
<script>
// v5.3: aplica o tema salvo antes do primeiro desenho (sem piscar o tema errado).
// v5.3.1: o tema vem do arquivo de ajustes (TH_TEMA_ARQ); ao escolher, a página
// avisa o Scriptable pela ponte, que grava no arquivo. O localStorage fica só de reserva.
var TH_TEMAS = ${avaliador.serializar(temas.mapaTemas())};
var TH_PONTE_TEMA = ${avaliador.serializar(avaliador.PONTE + 'tema?t=')};
var TH_TEMA_ARQ = ${avaliador.serializar(r.tema || null)};
function thTema(id, salvar) {
  var t = TH_TEMAS[id];
  if (!t) return;
  document.documentElement.setAttribute('data-tema', id);
  var m = document.querySelector('meta[name="color-scheme"]');
  if (m) m.setAttribute('content', t.e);
  if (t.f && !document.getElementById('fonte-' + id)) {
    var l = document.createElement('link');
    l.id = 'fonte-' + id;
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=' + t.f + '&display=swap';
    document.head.appendChild(l);
  }
  if (salvar) {
    try { localStorage.setItem('tema', id); } catch (e) {}
    try {
      var f = document.createElement('iframe');
      f.style.display = 'none';
      f.src = TH_PONTE_TEMA + encodeURIComponent(id) + '&x=' + Date.now();
      document.body.appendChild(f);
      setTimeout(function(){ if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    } catch (e) {}
  }
}
try {
  var temaSalvo = TH_TEMA_ARQ;
  if (!temaSalvo) temaSalvo = localStorage.getItem('tema');
  if (temaSalvo) thTema(temaSalvo);
} catch (e) { if (TH_TEMA_ARQ) thTema(TH_TEMA_ARQ); }
</script>
<style>
${CSS_BASE}
${avaliador.css()}
${anuncios.css()}
${spam.css()}
${chegada.css()}
${ajuda.css()}
${diario.css()}
${cartao.css()}
${CSS_G1}
</style></head><body>
${temas.ceu()}
<div class="app">

<div class="cab">
  <h1 id="titulo">Perfil</h1>${linhaMeta(r.usuario.nome, r.conta2, hora)}
</div>

<div class="faixa-conta oculto" id="faixa-conta"><span class="av c2" id="fc-ini"></span><span id="fc-txt"></span></div>
<div class="c2-estado oculto" id="c2-estado"></div>

<div id="aba-inv" class="aba">
<div class="inv aba" id="inv-1">
${dia ? diario.topo() : ''}
${inv.html}
</div>
<div class="inv aba oculto" id="inv-2"></div>
</div>

${avaliador.secao(cfg, av.base, av.erro)}
${anuncios.secao(cfg, av.erro ? 'os dados do avaliador não foram preparados (' + av.erro + ')' : null)}
${spam.secao(cfg, av.erro)}

</div>

${barra()}
${dia ? diario.tela() : ''}
${cartao.tela()}
<div id="m-fundo" class="fundo oculto"></div>
<div id="m-folha" class="folha oculto">
  <p>Mais</p>
  <div class="blocos">
    ${dia ? '<button type="button" id="m-diario"><span class="ic">' + icBloco('lapis') + '</span><b>Diário de trades</b><small id="m-dia-n">Lucro e trades</small></button>' : ''}
    <button type="button" id="m-conta2"><span class="ic">${icBloco('troca')}</span><b>Conta 2</b><small id="m-c2-sub">Adicionar outra conta</small></button>
    <button type="button" id="m-temas"><span class="ic">${icBloco('tema')}</span><b>Temas</b><small id="m-tema-sub">Agora: seguindo o iPhone</small></button>
    <button type="button" id="m-ajuda"><span class="ic">${icBloco('ajuda')}</span><b>Ajuda</b><small>Guia e perguntas rápidas</small></button>
    ${/* v8.3: os Alvos moram na aba Sniper (aba "Caçando"); o atalho saiu do Mais. */ ''}
  </div>
  <button type="button" class="op dg-op" id="m-diag">Diagnóstico · v${esc(r.versao)}</button>
  <button type="button" class="op cancelar" id="m-cancelar">Fechar</button>
</div>
<div id="c-fundo" class="fundo oculto"></div>
<div id="c-folha" class="folha oculto">
  <p>Conta 2</p>
  <button type="button" class="op" id="m-trocar">Mudar a conta 2</button>
  <button type="button" class="op perigo" id="m-remover">Remover conta 2</button>
  <button type="button" class="op cancelar" id="c-cancelar">Fechar</button>
</div>
<div id="d-fundo" class="fundo oculto"></div>
<div id="d-folha" class="folha dg oculto">
  <p>Diagnóstico · v${esc(r.versao)} · ${esc(String(r.sha || '').slice(0, 7))} · dados: Rolimon's e Roblox · somente leitura</p>
  <button type="button" class="op" id="diag-copiar">Copiar diagnóstico</button>
  <div class="dg-in">
  <p id="diag-ponte"></p>
  <p id="diag-anuncios"></p>
  <p id="diag-cartao">Tela do item: nenhum item aberto ainda</p>
  <p id="diag-linhas">Linhas: a busca por trás começa uns segundos depois de abrir</p>
  <p id="diag-skin">Skin: ${esc((r.diag && r.diag.skin) || 'não buscada')}</p>
  <p id="diag-conta2">Conta 2: ${r.conta2 ? 'salva, ainda não aberta nesta abertura' : 'nenhuma'}</p>
  <p id="diag-diario">Diário: ${esc(r.diario && r.diario.erro ? 'erro ao montar (' + r.diario.erro + ')' : (r.diag && r.diag.diario) || '')}</p>
  <p id="diag-hold">Teste de hold: toque no botão abaixo para rodar (lê só o Roblox, somente leitura)</p>
  <button type="button" class="op" id="diag-hold-btn">Testar data do hold</button>
  <textarea readonly>${esc(JSON.stringify(r.diag, null, 2))}</textarea>
  </div>
  <button type="button" class="op cancelar" id="d-fechar">Fechar</button>
</div>
${temas.folhaTemas()}
<div id="f-fundo" class="fundo oculto"></div>
<form id="f-folha" class="folha c2-form oculto" autocomplete="off">
  <h3>Conta 2</h3>
  <label for="c2-campo">Username do Roblox da outra conta. Fica salvo só neste iPhone.</label>
  <input id="c2-campo" type="text" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="20" placeholder="username">
  <p class="erro oculto" id="c2-erro"></p>
  <div class="acoes"><button type="button" class="btn sec" id="c2-cancelar">Cancelar</button><button type="submit" class="btn" id="c2-salvar">Salvar</button></div>
</form>
${av.erro ? '' : avaliador.folhas() + anuncios.folha()}
${ajuda.secao(cfg, ICONES)}

${scriptPrincipal(r, cfg, menu, tituloMud)}
${av.erro ? '' : avaliador.script(av.json, cfg) + anuncios.script(cfg, r.usuario.id, r.meusItens, r.alvos, r.abertos) + spam.script(cfg, r.usuario.id, r.totais ? r.totais.value : 0, r.spam, r.alvos, r.chegadas)}
${chegada.script(r.chegadas)}
${cartao.script(avaliador.serializar(avaliador.PONTE), avaliador.serializar(cartao.parametrosGiro(cfg)))}
${ajuda.script()}
${temas.script(avaliador.PONTE)}
${dia ? diario.script(avaliador.serializar(dia.dados), avaliador.serializar(avaliador.PONTE), avaliador.serializar(dia.miniaturas || {})) : ''}
</body></html>`;
}

module.exports = { gerar, inventario, temaValido: temas.temaValido, temaAtual: temas.temaAtual };
