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
const { TAGS, lerAnuncio, carregar, parametros, lerMeusItens, gravarMeusItens, ocultosDe, lerAlvos, gravarAlvos, lerAbertos, marcarAberto, desmarcarAberto } = dados;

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
function secao(cfg, erro) {
  if (erro) {
    return '<div id="aba-anuncios" class="aba oculto"><p class="aviso">A aba Anúncios não pôde ser montada: ' + esc(erro) + '</p></div>';
  }
  return (
    '<div id="aba-anuncios" class="aba oculto">' +
    '<div class="an-topo">' +
    // v8.0.2 (H3): sem o título grande. Em cima, numa linha discreta, o chip da
    // conta (v8.14.0: sem a conta 2, #an-conta-slot ficou vazio), a hora da busca, o total e o ↻.
    '<div class="an-status"><span id="an-conta-slot"></span>' +
    '<span class="an-st-txt"><span class="an-hora oculto" id="an-hora"></span>' +
    '<span class="an-info" id="an-info">Os anúncios são buscados quando você abre esta aba.</span></span>' +
    '<button type="button" class="mais" id="an-atualizar" aria-label="Atualizar anúncios">↻</button></div>' +
    // v6.8: forma da trade do SEU ponto de vista (o número é desenhado na página).
    '<div class="seg peq" id="an-forma">' +
    '<button type="button" data-f="todos">Todos<small></small></button>' +
    '<button type="button" data-f="upgrade">Upgrade<small></small></button>' +
    '<button type="button" data-f="downgrade">Downgrade<small></small></button>' +
    '</div>' +
    // v8.0.2 (H3): a Ordem fica à vista; "Filtrar por item" e "Itens para dar"
    // ficam juntos no botão Filtrar (folha #af-folha), que mostra o que está ativo.
    '<div class="an-sel"><button type="button" class="an-ord" id="an-ordem"></button>' +
    '<button type="button" class="an-filtrar" id="an-filtrar"></button></div>' +
    '</div>' +
    // v8.23 (protótipo REC-B): cartão recolhido "Alvos para você ›".
    '<button type="button" class="an-rec oculto" id="rec-card"></button>' +
    '<p class="aviso oculto" id="an-erro"></p>' +
    '<div id="an-lista"></div>' +
    // v5.4: as regras desta aba ficam na Ajuda (a tag é do dono do anúncio etc.).
    ajuda.link('aj-tags', 'Como as contas funcionam?') +
    '</div>'
  );
}

// Folhas "Um item seu" (escolhe o item do filtro) e, v6.13, a da ordem.
// (v7.4: de volta ao desenho da v6.21.)
function folha() {
  return (
    // v8.23: folha "Alvos para você" (mesmo modelo de folha, ✕ redondo).
    '<div id="rec-fundo" class="fundo oculto"></div>' +
    '<div id="rec-folha" class="an-fl oculto">' +
    '<div class="an-fl-topo"><b>Alvos para você</b><button type="button" id="rec-fechar" aria-label="Fechar">✕</button></div>' +
    '<div class="rec-corpo" id="rec-corpo"></div>' +
    '</div>' +
    // v8.0.2 (H3): folha "Filtrar" com os dois filtros de antes (mesmos botões).
    '<div id="af-fundo" class="fundo oculto"></div>' +
    '<div id="af-folha" class="an-fl oculto">' +
    '<div class="an-fl-topo"><b>Filtrar</b><button type="button" id="af-fechar" aria-label="Fechar">✕</button></div>' +
    '<div class="af-ops"><button type="button" class="chip" id="an-filtro"></button>' +
    // v6.20: quais itens seus entram nas sugestões (aqui e nos avisos).
    '<button type="button" class="chip" id="an-meus"></button></div>' +
    '</div>' +
    '<div id="an-fundo" class="fundo oculto"></div>' +
    '<div id="an-folha" class="an-fl oculto">' +
    // v7.9 (AN-3): os nomes dizem o que os chips fazem ("Filtrar por item" e
    // "Itens para dar"), cada um com o seu ícone S1.
    '<div class="an-fl-topo"><b>Filtrar por item</b><button type="button" id="an-fechar" aria-label="Fechar">✕</button></div>' +
    '<p class="an-fl-info">Mostra só os anúncios em que esse item seu vai no Dou. Nos de upgrade e downgrade, a sugestão é refeita com ele.</p>' +
    '<div class="an-fl-lista" id="an-fl-lista"></div>' +
    '</div>' +
    // v6.20: folha "Meus itens" (marca e desmarca os itens que entram nas sugestões).
    '<div id="am-fundo" class="fundo oculto"></div>' +
    '<div id="am-folha" class="an-fl oculto">' +
    '<div class="an-fl-topo"><b>Itens para dar</b><button type="button" id="am-fechar" aria-label="Fechar">✕</button></div>' +
    '<p class="an-fl-info">Só os itens marcados podem ir no seu Dou das sugestões (inclusive como add): aqui e nos avisos. Fica salvo. Toque para marcar ou desmarcar.</p>' +
    '<div class="an-fl-lista" id="am-lista"></div>' +
    '</div>' +
    '<div id="ao-fundo" class="fundo oculto"></div>' +
    '<div id="ao-folha" class="folha oculto">' +
    '<div class="fo-topo"><b>Ordem dos anúncios</b><button type="button" class="fo-x" data-fecha="ao-cancelar" aria-label="Fechar">✕</button></div>' +
    '<button type="button" class="op" data-o="ganho">Maior ganho</button>' +
    '<button type="button" class="op" data-o="recentes">Recentes</button>' +
    '<button type="button" class="op" data-o="value">Maior value</button>' +
    '<button type="button" class="op cancelar" id="ao-cancelar">Fechar</button>' +
    '</div>' +
    // v7.8 (protótipo M2): tela "Alvos" (aberta pelo Mais), no estilo da tela do
    // item, e a busca no catálogo, no estilo da do Avaliar.
    '<div id="al-tela" class="ti oculto" role="dialog" aria-modal="true" aria-labelledby="al-titulo">' +
    '<div class="ti-corpo">' +
    '<div class="al-cab"><b id="al-titulo">Alvos</b><span id="al-n"></span></div>' +
    '<div class="an-cl" id="al-lista"></div>' +
    '<button type="button" class="btn ti-acao" id="al-add">+ Adicionar</button>' +
    '</div>' +
    '<div class="ti-pe"><button type="button" class="ti-voltar" id="al-voltar">‹ Voltar</button></div>' +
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
function script(cfg, meuId, meusItens, alvos, abertos) {
  const PA = parametros(cfg, meuId);
  PA.meusItens = meusItens || {};
  PA.alvos = Array.isArray(alvos) ? alvos : [];
  PA.abertos = abertos && typeof abertos === 'object' ? abertos : {};
  PA.mira = cartao.MIRA;
  // v7.9 (AN-3): ícones S1 dos chips (o ic() roda aqui, no Scriptable).
  PA.ic = { cubo: cartao.ic('cubo', '', 20, ''), mochila: cartao.ic('mochila', '', 20, ''), ordem: cartao.ic('ordem', '', 20, '') };
  return (
    '<script>\n' +
    criarAnalisador.toString() + '\n' +
    'if (typeof TH_D !== "undefined") (' + paginaAnuncios.toString() + ')(TH_D, TH_P, ' +
    avaliador.serializar(PA) + ');\n' +
    '</script>'
  );
}

module.exports = {
  TAGS, lerAnuncio, carregar, parametros, criarAnalisador, secao, folha, css, script,
  lerMeusItens, gravarMeusItens, ocultosDe,
  lerAlvos, gravarAlvos, lerAbertos, marcarAberto, desmarcarAberto,
};
