// Aba "Anúncios": cruza os Trade Ads recentes do Rolimon's com o seu inventário.
// Lado Scriptable: busca, lê (formato conferido com cuidado) e guarda os anúncios
// por algumas horas. Lado página: regras de match, combinações e desenho, usando
// as funções do avaliador (value base e veredito) já injetadas na página.
const avaliador = require('avaliador');
const dados = require('anuncios-dados');
const { css } = require('anuncios-css');
const { criarAnalisador } = require('anuncios-regras');
const { paginaAnuncios } = require('anuncios-pagina');
const { TAGS, lerAnuncio, carregar, lerFama, parametros, lerMeusItens, gravarMeusItens, ocultosDe, lerAlvos, gravarAlvos, lerAbertos, marcarAberto, desmarcarAberto } = dados;

// ---------- HTML ----------
// v9 (desenho guia-trade/prototipos/app-completo.html): a hora com o atualizar e o filtro
// ficam ao lado do título (topo), a lista é uma só e o filtro é uma janela no meio.
// Desenhos usados várias vezes por cartão: ficam uma vez na página e a tela aponta para
// eles (<use href="#an-i-nome">, função ic em anuncios-pagina.js). [lado do viewBox, miolo]
const DESENHOS = {
  x: [24, '<path stroke-width="2.400" d="M12 2.200 20.500 7v10L12 21.800 3.500 17V7z"/><path fill="currentColor" fill-rule="evenodd" stroke="none" d="M12 6.600 16.700 9.300v5.400L12 17.400l-4.700-2.700V9.300zM10 10v4h4v-4z"/>'],
  gira: [24, '<path stroke-width="2.4" d="M19.4 9a8 8 0 1 0 0 6M20 4.3V9h-4.7"/>'],
  filtro: [24, '<path stroke-width="2.4" d="M4 7h16M7 12h10M10 17h4"/>'],
  mais: [24, '<path stroke-width="2.6" d="M12 5v14M5 12h14"/>'],
  menos: [24, '<path stroke-width="2.6" d="M5 12h14"/>'],
  xis: [24, '<path stroke-width="3" d="M6 6l12 12M18 6 6 18"/>'],
  ok: [24, '<path stroke-width="3" d="m5 12.5 4.500 4.500L19 7.500"/>'],
  anuncio: [24, '<path stroke-width="2.2" d="M4 10v4h3l9 5V5l-9 5zM19.500 9.500v5M8 14l1.500 5"/>'],
  cai: [14, '<path stroke-width="2" d="M7 2.500v9M3.200 7.700 7 11.500l3.800-3.800"/>'],
  troca: [18, '<path stroke-width="1.8" d="M5.500 15V3.500M2.900 6.100l2.600-2.600 2.600 2.600M12.500 3v11.500M9.900 11.900l2.600 2.600 2.600-2.600"/>'],
  abre: [20, '<path fill="currentColor" fill-rule="evenodd" stroke="none" d="M5 1.500 18.500 5 15 18.500 1.500 15zM8.600 7.600l-1 3.800 3.800 1 1-3.800z"/>'],
  // Itens e a ficha do item (html-inventario.js, cartao.js).
  lupa: [24, '<path stroke-width="2.2" d="M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14M16 16l4.500 4.500"/>'],
  relogio: [24, '<circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path stroke="#23262b" stroke-width="2.4" d="M12 6.500V12l3.500 2.500"/>'],
  erro: [24, '<path stroke-width="3.4" d="M12 4.500V13M12 19v.1"/>'],
  aviso: [24, '<path stroke-width="2.2" d="M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18M12 7.500v5.500M12 16.500v.1"/>'],
  lixo: [24, '<path stroke-width="2" d="M4.500 7h15M9.500 7V4h5v3M6.500 7l1 13h9l1-13M10.500 11v5M13.500 11v5"/>'],
  lapis: [24, '<path stroke-width="2.2" d="m5 19 1-4.500L16.500 4 20 7.500 9.500 18z"/>'],
  livro: [24, '<path stroke-width="2.2" d="M6 3.500h12v17H6zM9.500 8h5M9.500 12h5M9.500 16h3"/>'],
  raio: [24, '<path fill="currentColor" stroke-width="1.400" d="M13.500 2 4.500 13.500H11L9.500 22l10-12.500h-7z"/>'],
  sobe: [24, '<path fill="currentColor" stroke-width="1.400" d="M12 3.500 20 11.500h-4.500v9h-7v-9H4z"/>'],
  desce: [24, '<path fill="currentColor" stroke-width="1.400" d="M12 20.500 4 12.500h4.500v-9h7v9H20z"/>'],
  setas: [24, '<path stroke-width="2.600" d="M3.500 8.500H20M15.500 4 20 8.500 15.500 13M20.500 16H4M8.500 11.500 4 16l4.500 4.500"/>'],
  mega: [24, '<path fill="currentColor" stroke="none" d="M3 9.500A1.500 1.500 0 0 1 4.500 8H8l8.500-4.500v16L8 15H4.500A1.500 1.500 0 0 1 3 13.500zM6 16h3.200l1.200 5H7.200z"/><path stroke-width="2" d="M19.500 8.500q2 3 0 6"/>'],
  alvo: [24, '<g stroke-width="2.2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.500"/></g><circle cx="12" cy="12" r="1.500" fill="currentColor" stroke="none"/>'],
  caixas: [24, '<g fill="currentColor" stroke="none"><rect x="3" y="3" width="8" height="8" rx="2.200"/><rect x="13" y="3" width="8" height="8" rx="2.200"/><rect x="3" y="13" width="8" height="8" rx="2.200"/><rect x="13" y="13" width="8" height="8" rx="2.200"/></g>'],
  vai: [24, '<path stroke-width="2.6" d="m9.500 5 7 7-7 7"/>'],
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
    '<div class="an-cab"><button type="button" id="an-atualizar" aria-label="Atualizar"><span id="an-hora"></span>' + ic('gira') + '</button></div>';
}
// Embaixo do título: Procurar e Meus (ajuda-telas.js), com o filtro do Procurar.
function abas() {
  return '<div class="linha oculto" data-sub="anuncios"><div class="seg" id="an-sub"><button type="button" data-an="busca" aria-pressed="true">Procurar</button><button type="button" data-an="meus" aria-pressed="false">Meus</button></div>' +
    '<button type="button" class="mais" id="an-filtrar" aria-label="Filtro">' + ic('filtro') + '</button></div>';
}
function secao() {
  return '<div id="aba-anuncios" class="aba oculto"><div class="oculto" id="an-erro"></div><div id="an-lista"></div><div id="an-meus"></div></div>';
}

// A janela dos Anúncios (filtro, escolher itens, trade aberta e pessoas): uma só, desenhada
// na página (abrirJan).
function folha() {
  return '<div id="af-fundo" class="fundo oculto"></div><div id="af-folha" class="folha oculto" role="dialog" aria-modal="true"></div>';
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
  return (
    '<script>\n' +
    criarAnalisador.toString() + '\n' +
    'if (typeof TH_D !== "undefined") (' + paginaAnuncios.toString() + ')(TH_D, TH_P, ' +
    avaliador.serializar(PA) + ');\n' +
    '</script>'
  );
}

module.exports = {
  TAGS, lerAnuncio, carregar, lerFama, parametros, criarAnalisador, topo, abas, secao, folha, css, script,
  lerMeusItens, gravarMeusItens, ocultosDe,
  lerAlvos, gravarAlvos, lerAbertos, marcarAberto, desmarcarAberto,
};
