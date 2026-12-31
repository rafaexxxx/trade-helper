// Aba "Anúncios": cruza os Trade Ads recentes do Rolimon's com o seu inventário.
// Lado Scriptable: busca, lê (formato conferido com cuidado) e guarda os anúncios
// por algumas horas. Lado página: regras de match, combinações e desenho, usando
// as funções do avaliador (value base e veredito) já injetadas na página.
const avaliador = require('avaliador');
const ajuda = require('ajuda');
// v7.8: so o icone de alvo (MIRA). cartao.js nao usa este arquivo (sem ciclo).
const cartao = require('cartao');
const dados = require('anuncios-dados');
const { css } = require('anuncios-css');
const { criarAnalisador } = require('anuncios-regras');
const { paginaAnuncios } = require('anuncios-pagina');
const { TAGS, lerAnuncio, carregar, lerFama, parametros, lerMeusItens, gravarMeusItens, ocultosDe, lerAlvos, gravarAlvos, lerAbertos, marcarAberto, desmarcarAberto } = dados;

function esc(s) {
  const mapa = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => mapa[c]);
}


// ---------- HTML ----------
// v5.0: status + filtros (um item seu, ordem) + uma lista única de linhas curtas.
// A explicação das regras foi para a tela de Ajuda.
// v6.13 (Etapa 5, protótipo Q2): o topo virou três linhas curtas: a forma (com os
// números), os chips "Item ▾" e "Ordem ▾" (abrem folhas) e o status miúdo com ↻.
// O título "Anúncios N" saiu (o número já está na barra da forma).
// v7.4: a aba Anúncios VOLTOU ao desenho da v6.21 (pedido do Rafael: o desenho
// da v7 ficou ruim). Topo em três linhas, lista de cartões e o chip "Um item".
// Protótipo anuncios-v2 (28/12): as 3 formas; Ordem, Filtrar e ↻ numa linha; e a frase
// da busca. O número de cada forma e os textos são desenhados na página.
function traco(d) {
  return '<svg class="an-tr" viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
}
function secao(cfg, erro) {
  if (erro) {
    return '<div id="aba-anuncios" class="aba oculto"><p class="aviso" data-erro="' + esc(erro) + '">Não consegui montar a aba Anúncios. Feche e abra o app de novo; se repetir, copie o Diagnóstico nos Ajustes.</p></div>';
  }
  return (
    '<div id="aba-anuncios" class="aba oculto">' +
    '<div class="an-topo" id="an-topo">' +
    // v6.8: forma da trade do SEU ponto de vista.
    '<div id="an-forma">' +
    '<button type="button" data-f="todos"><b></b><span>Todos</span></button>' +
    '<button type="button" data-f="upgrade"><b></b><span>' + traco('M12 20V5M5.5 11.5 12 5l6.5 6.5') + 'Upgrade</span></button>' +
    '<button type="button" data-f="downgrade"><b></b><span>' + traco('M12 4v15M5.5 12.5 12 19l6.5-6.5') + 'Downgrade</span></button>' +
    '</div>' +
    // v8.0.2 (H3): a Ordem fica à vista; "Filtrar por item" e "Itens para dar"
    // ficam juntos no botão Filtrar (folha #af-folha), que mostra o que está ativo.
    '<div class="an-sel"><button type="button" id="an-ordem"></button><button type="button" id="an-filtrar"></button>' +
    '<button type="button" id="an-atualizar" aria-label="Buscar anúncios de novo">' + traco('M20 12a8 8 0 1 1-2.5-5.8M20 3v5h-5') + '</button></div>' +
    '<p class="an-info" id="an-info"></p>' +
    '</div>' +
    '<p class="aviso oculto" id="an-erro"></p>' +
    '<div id="an-lista"></div>' +
    // v5.4: as regras desta aba ficam na Ajuda (a tag é do dono do anúncio etc.).
    ajuda.link('aj-tags', 'O que são as tags?') +
    '</div>'
  );
}

// Folhas "Um item seu" (escolhe o item do filtro) e, v6.13, a da ordem.
// (v7.4: de volta ao desenho da v6.21.)
function folha() {
  return (
    // v8.0.2 (H3): folha "Filtrar" com os dois filtros de antes (mesmos botões).
    '<div id="af-fundo" class="fundo oculto"></div>' +
    '<div id="af-folha" class="an-fl oculto">' +
    '<div class="an-fl-topo"><b>Filtrar</b><button type="button" id="af-fechar" aria-label="Fechar">✕</button></div>' +
    // v8.26 (AN-3): uma folha só, com dois painéis trocados pelo seletor.
    '<div class="seg" id="af-modo"><button type="button" data-m="item" class="on">Só com um item</button>' +
    '<button type="button" data-m="dar">Itens para dar</button></div>' +
    '<div id="af-p-item">' +
    '<p class="an-fl-info">Mostra só os anúncios com esse item no seu Dou.</p>' +
    '<div class="an-fl-lista" id="an-fl-lista"></div>' +
    '</div>' +
    '<div id="af-p-dar" class="oculto">' +
    '<p class="an-fl-info">Marque os itens que podem ir no seu Dou. Vale aqui e nos avisos.</p>' +
    '<div class="an-fl-lista" id="am-lista"></div>' +
    '</div>' +
    '</div>' +
    '<div id="ao-fundo" class="fundo oculto"></div>' +
    '<div id="ao-folha" class="folha oculto">' +
    '<div class="fo-topo"><b>Ordem dos anúncios</b><button type="button" class="fo-x" data-fecha="ao-cancelar" aria-label="Fechar">✕</button></div>' +
    '<button type="button" class="op" data-o="ganho">Maior ganho</button>' +
    '<button type="button" class="op" data-o="recentes">Recentes</button>' +
    '<button type="button" class="op" data-o="value">Maior value</button>' +
    '<button type="button" class="op cancelar" id="ao-cancelar">Fechar</button>' +
    '</div>' +
    // v7.8 (protótipo M2): tela "Alvos" (aberta em Itens > Metas), no estilo da tela do
    // item, e a busca no catálogo, no estilo da do Avaliar.
    '<div id="al-tela" class="ti oculto" role="dialog" aria-modal="true" aria-labelledby="al-titulo">' +
    '<div class="ti-corpo">' +
    '<div class="al-cab"><b id="al-titulo">Alvos</b><span id="al-n"></span></div>' +
    // v8.30 (P2 "Mosaico"): alvos em mosaico; "‹ Voltar" e "+ Adicionar" juntos embaixo.
    '<div class="al-mo" id="al-lista"></div>' +
    '</div>' +
    '<div class="ti-pe"><div class="al-pe"><button type="button" class="ti-voltar" id="al-voltar">‹ Voltar</button>' +
    '<button type="button" class="btn ti-acao" id="al-add">+ Adicionar</button></div></div>' +
    '</div>' +
    '<div id="alb-fundo" class="fundo oculto"></div>' +
    '<div id="alb-folha" class="folha-busca oculto">' +
    '<div class="fb-topo"><b>Adicionar alvo</b><button type="button" id="alb-fechar" aria-label="Fechar">✕</button></div>' +
    '<input id="alb-q" type="search" placeholder="Nome ou sigla do item" autocomplete="off">' +
    '<p class="fb-info" id="alb-info"></p>' +
    '<div class="fb-lista" id="alb-lista"></div>' +
    '</div>'
  );
}

// <script> da aba. Vem depois do script do avaliador (usa TH_D, TH_P e as funções dele).
// v6.2: criarAnalisador vai junto (é o mesmo código que o widget usa nas notificações).
// v6.21: meusItens = { userId: [assetIds desmarcados em "Meus itens"] }.
// v7.8: alvos = [assetIds]; abertos = { chaveDoAnuncio: ms } (lerAbertos).
// v9: fama = { assetId: pessoas } da última busca guardada (lerFama) ou null.
function script(cfg, meuId, meusItens, alvos, abertos, saldoRobux, fama) {
  const PA = parametros(cfg, meuId);
  PA.fama = fama || null;
  // v8.24: Robux salvos no Perfil (a conta do alvo avisa quanto falta).
  PA.robux = Math.floor(Number(saldoRobux)) || 0;
  PA.meusItens = meusItens || {};
  PA.alvos = Array.isArray(alvos) ? alvos : [];
  PA.abertos = abertos && typeof abertos === 'object' ? abertos : {};
  PA.mira = cartao.MIRA;
  return (
    '<script>\n' +
    criarAnalisador.toString() + '\n' +
    'if (typeof TH_D !== "undefined") (' + paginaAnuncios.toString() + ')(TH_D, TH_P, ' +
    avaliador.serializar(PA) + ');\n' +
    '</script>'
  );
}

module.exports = {
  TAGS, lerAnuncio, carregar, lerFama, parametros, criarAnalisador, secao, folha, css, script,
  lerMeusItens, gravarMeusItens, ocultosDe,
  lerAlvos, gravarAlvos, lerAbertos, marcarAberto, desmarcarAberto,
};
