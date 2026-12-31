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
// v9 (desenho guia-trade/prototipos/app-completo.html): a hora com o atualizar e o filtro
// ficam ao lado do título (topo), a lista é uma só e o filtro é uma janela no meio.
// Desenhos usados várias vezes por cartão: ficam uma vez na página e a tela aponta para
// eles (<use href="#an-i-nome">, função ic em anuncios-pagina.js). [lado do viewBox, miolo]
const DESENHOS = {
  x: [24, '<path stroke-width="2" d="M12 2.8 20.2 7.4v9.2L12 21.2 3.8 16.6V7.4zM12 8.2l3.2 1.8v4L12 15.8 8.8 14v-4z"/>'],
  gira: [24, '<path stroke-width="2.4" d="M19.4 9a8 8 0 1 0 0 6M20 4.3V9h-4.7"/>'],
  filtro: [24, '<path stroke-width="2.4" d="M4 7h16M7 12h10M10 17h4"/>'],
  mais: [24, '<path stroke-width="2.6" d="M12 5v14M5 12h14"/>'],
  menos: [24, '<path stroke-width="2.6" d="M5 12h14"/>'],
  xis: [24, '<path stroke-width="3" d="M6 6l12 12M18 6 6 18"/>'],
  ok: [24, '<path stroke-width="3" d="m5 12.5 4.500 4.500L19 7.500"/>'],
  anuncio: [24, '<path stroke-width="2.2" d="M4 10v4h3l9 5V5l-9 5zM19.500 9.500v5M8 14l1.500 5"/>'],
  cai: [14, '<path stroke-width="2" d="M7 2.500v9M3.200 7.700 7 11.500l3.800-3.800"/>'],
  troca: [18, '<path stroke-width="1.8" d="M5.500 15V3.500M2.900 6.100l2.600-2.600 2.600 2.600M12.500 3v11.500M9.900 11.900l2.600 2.600 2.600-2.600"/>'],
  abre: [20, '<path stroke-width="1.8" d="M5 1.500 18.500 5 15 18.500 1.500 15zM8.600 7.600l-1 3.800 3.800 1 1-3.800z"/>'],
  face: [40, '<g stroke="none"><rect x="6" y="30" width="28" height="14" rx="5" fill="#4a7bd0"/><rect x="11" y="10" width="18" height="19" rx="6" fill="#f1c79b"/>' +
    '<path fill="#6b4632" d="M9 17c0-8 4-11 11-11s11 3 11 11l-4-4H13z"/><circle cx="16.500" cy="19" r="1.300" fill="#23262b"/><circle cx="23.500" cy="19" r="1.300" fill="#23262b"/></g>' +
    '<path stroke="#23262b" stroke-width="1.500" d="M16 23.500q4 3 8 0"/>'],
};
function ic(nome) {
  return '<svg class="an-i" aria-hidden="true"><use href="#an-i-' + nome + '"/></svg>';
}
// Ao lado do título (html.js), só na aba Anúncios (anuncios-css.js).
function topo() {
  return '<svg class="an-des" aria-hidden="true">' + Object.keys(DESENHOS).map((n) =>
    '<symbol id="an-i-' + n + '" viewBox="0 0 ' + DESENHOS[n][0] + ' ' + DESENHOS[n][0] + '">' + DESENHOS[n][1] + '</symbol>').join('') + '</svg>' +
    '<div class="an-cab"><button type="button" id="an-atualizar" aria-label="Atualizar"><span id="an-hora"></span>' + ic('gira') + '</button>' +
    '<button type="button" class="mais" id="an-filtrar" aria-label="Filtro">' + ic('filtro') + '</button></div>';
}
function secao(cfg, erro) {
  if (erro) {
    return '<div id="aba-anuncios" class="aba oculto"><p class="aviso" data-erro="' + esc(erro) + '">Não consegui montar a aba Anúncios. Feche e abra o app de novo; se repetir, copie o Diagnóstico nos Ajustes.</p></div>';
  }
  return (
    '<div id="aba-anuncios" class="aba oculto">' +
    '<p class="aviso oculto" id="an-erro"></p>' +
    '<div id="an-lista"></div>' +
    // v5.4: as regras desta aba ficam na Ajuda (a tag é do dono do anúncio etc.).
    ajuda.link('aj-tags', 'O que são as tags?') +
    '</div>'
  );
}

// A janela dos Anúncios (filtro, escolher itens, trade aberta e pessoas): uma só, desenhada
// na página (abrirJan). E a tela Alvos.
function folha() {
  return (
    '<div id="af-fundo" class="fundo oculto"></div>' +
    '<div id="af-folha" class="folha oculto" role="dialog" aria-modal="true"></div>' +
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
  TAGS, lerAnuncio, carregar, lerFama, parametros, criarAnalisador, topo, secao, folha, css, script,
  lerMeusItens, gravarMeusItens, ocultosDe,
  lerAlvos, gravarAlvos, lerAbertos, marcarAberto, desmarcarAberto,
};
