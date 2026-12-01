// Aba "Anúncios": cruza os Trade Ads recentes do Rolimon's com o seu inventário.
// Lado Scriptable: busca, lê (formato conferido com cuidado) e guarda os anúncios
// por algumas horas. Lado página: regras de match, combinações e desenho, usando
// as funções do avaliador (value base e veredito) já injetadas na página.
const api = require('api');
const avaliador = require('avaliador');
const ajuda = require('ajuda');
const analise = require('analise');
// v7.8: só o ícone de alvo (MIRA). cartao.js não usa este arquivo (sem ciclo).
const cartao = require('cartao');

// v6.2: criarAnalisador também roda no Scriptable (notificações do widget).
// Na página ele usa as funções injetadas pelo avaliador; aqui, estes apelidos.
const fmtPct = analise.fmtPct;
const fmtPctSinal = analise.fmtPctSinal;
const { valorEfetivo, itemDoCatalogo, somarLado, tipoTrocaLados, calcularVeredito } = avaliador.compartilhadas;

// Tags numéricas do pedido, na ordem do formulário do Rolimon's
// (fonte de terceiros; a contagem aparece no Diagnóstico para conferir).
const TAGS = {
  1: 'demand', 2: 'rares', 3: 'robux', 4: 'any', 5: 'upgrade',
  6: 'downgrade', 7: 'rap', 8: 'wishlist', 9: 'projecteds', 10: 'adds',
};

function esc(s) {
  const mapa = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => mapa[c]);
}

function nomeTag(t) {
  if (typeof t === 'number' || /^\d+$/.test(String(t))) return TAGS[Number(t)] || 'tag ' + t;
  return String(t || '').toLowerCase();
}

// Lista de assetIds como texto; null se vier num formato inesperado.
function listaIds(x) {
  if (x == null) return [];
  if (!Array.isArray(x)) return null;
  const r = [];
  for (const v of x) {
    const n = v && typeof v === 'object' ? v.id || v.assetId : v;
    if (n == null || !/^\d+$/.test(String(n))) return null;
    r.push(String(n));
  }
  return r;
}

// Um anúncio bruto -> [id, criadoMs, userId, username, oferta[], robux, pedido[], tags[]]
function lerAnuncio(row) {
  let id;
  let criado;
  let userId;
  let nome;
  let oferta;
  let pedido;
  if (Array.isArray(row) && row.length >= 6) {
    id = row[0];
    criado = row[1];
    userId = row[2];
    nome = row[3];
    oferta = row[4];
    pedido = row[5];
  } else if (row && typeof row === 'object') {
    id = row.id != null ? row.id : row.ad_id;
    criado = row.created;
    userId = row.user_id != null ? row.user_id : row.userId;
    nome = row.username;
    oferta = row.offer;
    pedido = row.request;
  } else {
    return { erro: 'linha em formato desconhecido' };
  }
  if (id == null) return { erro: 'anúncio sem id' };
  if (!oferta || typeof oferta !== 'object') return { erro: 'oferta em formato inesperado' };
  if (!pedido || typeof pedido !== 'object') return { erro: 'pedido em formato inesperado' };
  const itensOferta = listaIds(oferta.items);
  const itensPedido = listaIds(pedido.items);
  if (itensOferta === null || itensPedido === null) return { erro: 'itens em formato inesperado' };
  const robux = Math.max(Math.floor(Number(oferta.robux) || 0), 0);
  const tags = Array.isArray(pedido.tags) ? pedido.tags.map(nomeTag) : [];
  let ms = Number(criado);
  if (!(ms > 0)) ms = null;
  else if (ms < 1e12) ms *= 1000; // veio em segundos
  return { ad: [String(id), ms, Number(userId) || 0, String(nome || ''), itensOferta, robux, itensPedido, tags] };
}

// Busca (respeitando o cache), junta com os guardados e apaga os antigos.
async function carregar(store, cfg) {
  const agora = Date.now();
  const salvo = store.ler('anuncios') || {};
  let lista = Array.isArray(salvo.lista) ? salvo.lista : [];
  let buscadoEm = salvo.buscadoEm || 0;
  const tentouEm = Math.max(salvo.tentouEm || 0, buscadoEm);
  let leitura = salvo.leitura || null;
  let origem = 'guardados';
  let erro = null;
  const intervalo = cfg.ANUNCIOS_CACHE_MIN * 60000;

  if (agora - tentouEm >= intervalo) {
    try {
      const r = await api.buscarAnunciosRecentes();
      const porId = {};
      for (const a of lista) if (Array.isArray(a)) porId[a[0]] = a;
      const descartes = {};
      let lidos = 0;
      let novos = 0;
      for (const row of r.lista) {
        const x = lerAnuncio(row);
        if (x.erro) {
          descartes[x.erro] = (descartes[x.erro] || 0) + 1;
          continue;
        }
        lidos++;
        const ad = x.ad;
        // Sem data no anúncio: usa a primeira vez que ele foi visto.
        if (!ad[1]) ad[1] = porId[ad[0]] ? porId[ad[0]][1] : agora;
        if (!porId[ad[0]]) novos++;
        porId[ad[0]] = ad;
      }
      if (r.lista.length && !lidos) {
        throw new Error('formato inesperado dos anúncios: ' + JSON.stringify(r.lista[0]).slice(0, 200));
      }
      lista = Object.keys(porId).map((k) => porId[k]);
      buscadoEm = agora;
      origem = 'rede';
      leitura = {
        em: agora,
        recebidos: r.lista.length,
        lidos,
        novos,
        descartes,
        resto: r.resto,
        amostra: r.lista.length ? JSON.stringify(r.lista[0]).slice(0, 300) : null,
      };
    } catch (e) {
      erro = e.message || String(e);
      origem = lista.length ? 'guardados (busca falhou)' : 'falhou';
    }
  }

  const limite = agora - cfg.ANUNCIOS_GUARDAR_HORAS * 3600000;
  lista = lista
    .filter((a) => Array.isArray(a) && a.length >= 8 && a[1] >= limite)
    .sort((x, y) => y[1] - x[1])
    .slice(0, cfg.ANUNCIOS_MAX_GUARDADOS);
  try {
    store.gravar('anuncios', { buscadoEm, tentouEm: erro ? agora : tentouEm, lista, leitura });
  } catch (e) {
    // segue sem guardar
  }
  return {
    lista,
    agora,
    buscadoEm,
    liberaEm: (erro ? agora : Math.max(tentouEm, buscadoEm)) + intervalo,
    origem,
    erro,
    leitura,
  };
}

function parametros(cfg, meuId) {
  return {
    meuId: Number(meuId) || 0,
    horas: cfg.ANUNCIOS_GUARDAR_HORAS,
    // Do SEU ponto de vista (a tag do anúncio é do dono).
    // v6.16: degraus (abertura + teto). Padrões se o config.js for antigo.
    upTeto: cfg.ANUNCIO_SEU_UPGRADE_TETO_PCT != null ? cfg.ANUNCIO_SEU_UPGRADE_TETO_PCT : 9,
    upAbertura: cfg.ANUNCIO_SEU_UPGRADE_ABERTURA_PCT != null ? cfg.ANUNCIO_SEU_UPGRADE_ABERTURA_PCT : 2,
    downMin: cfg.ANUNCIO_SEU_DOWNGRADE_MIN_PCT != null ? cfg.ANUNCIO_SEU_DOWNGRADE_MIN_PCT : 7,
    downMax: cfg.ANUNCIO_SEU_DOWNGRADE_MAX_PCT != null ? cfg.ANUNCIO_SEU_DOWNGRADE_MAX_PCT : 16,
    downAbertura: cfg.ANUNCIO_SEU_DOWNGRADE_ABERTURA_PCT != null ? cfg.ANUNCIO_SEU_DOWNGRADE_ABERTURA_PCT : 14,
    degrauDist: cfg.ANUNCIO_DEGRAU_DISTANCIA_PCT != null ? cfg.ANUNCIO_DEGRAU_DISTANCIA_PCT : 2,
    // v6.6: forma da sugestão (o padrão vale se o config.js for antigo).
    addMax: cfg.ANUNCIO_ADD_MAX_VALUE != null ? cfg.ANUNCIO_ADD_MAX_VALUE : 500,
    addsMax: cfg.ANUNCIO_ADDS_MAX != null ? cfg.ANUNCIO_ADDS_MAX : 2,
    minMedios: cfg.ANUNCIO_SEU_DOWNGRADE_MIN_MEDIOS != null ? cfg.ANUNCIO_SEU_DOWNGRADE_MIN_MEDIOS : 2,
    pool: cfg.ANUNCIO_COMBINACAO_MAX_ITENS,
    // v6.17: Plano para seu inventário.
    planoItens: cfg.PLANO_ITENS_TESTADOS != null ? cfg.PLANO_ITENS_TESTADOS : 12,
    planoMax: cfg.PLANO_MAX != null ? cfg.PLANO_MAX : 5,
    planoAlvos: cfg.PLANO_ALVOS != null ? cfg.PLANO_ALVOS : 4,
    maxLista: cfg.ANUNCIOS_MAX_NA_LISTA,
    // v7.7: régua de giro (3 cores), demanda que adianta o vermelho e o sinal de
    // risco ↓. Padrões se o config.js for antigo.
    // v7.9: a régua mora no cartao.js (vale para todas as telas); mesmos campos.
    giro: cartao.parametrosGiro(cfg),
    // v7.8: dias da marca "já abri".
    jaAbriDias: cfg.ANUNCIO_JA_ABRI_DIAS > 0 ? cfg.ANUNCIO_JA_ABRI_DIAS : 4,
  };
}

// ---------- HTML ----------
// v5.0: status + filtros (um item seu, ordem) + uma lista única de linhas curtas.
// A explicação das regras foi para a tela de Ajuda.
// v6.13 (Etapa 5, protótipo Q2): o topo virou três linhas curtas: a forma (com os
// números), os chips "Item ▾" e "Ordem ▾" (abrem folhas) e o status miúdo com ↻.
// O título "Anúncios N" saiu (o número já está na barra da forma).
// v7.4: a aba Anúncios VOLTOU ao desenho da v6.21 (pedido do Rafael: o desenho
// da v7 ficou ruim). Topo em três linhas, lista de cartões e o chip "Um item".
// O Plano continua no desenho da v7.
function secao(cfg, erro) {
  if (erro) {
    return '<div id="aba-anuncios" class="aba oculto"><p class="aviso">A aba Anúncios não pôde ser montada: ' + esc(erro) + '</p></div>';
  }
  return (
    '<div id="aba-anuncios" class="aba oculto">' +
    '<div class="an-topo">' +
    // v6.8: forma da trade do SEU ponto de vista (o número é desenhado na página).
    '<div class="seg peq" id="an-forma">' +
    '<button type="button" data-f="todos">Todos<small></small></button>' +
    '<button type="button" data-f="upgrade">Seu upgrade<small></small></button>' +
    '<button type="button" data-f="downgrade">Seu downgrade<small></small></button>' +
    '</div>' +
    '<div class="an-sel"><button type="button" class="chip" id="an-filtro"></button>' +
    '<button type="button" class="chip" id="an-ordem"></button>' +
    // v6.20: quais itens seus entram nas sugestões (aqui e no Plano).
    '<button type="button" class="chip" id="an-meus"></button></div>' +
    // v7.9 (AN-1): uma hora só nesta tela, colada no ↻ ("Busca das 14:30"); o
    // título fica sem hora.
    '<div class="an-status"><p class="meta" id="an-info">Os anúncios são buscados quando você abre esta aba.</p>' +
    '<span class="an-hora oculto" id="an-hora"></span>' +
    '<button type="button" class="mais" id="an-atualizar" aria-label="Atualizar anúncios">↻</button></div>' +
    '</div>' +
    '<p class="aviso oculto" id="an-erro"></p>' +
    '<p class="meta oculto" id="an-conta"></p>' +
    '<div id="an-lista"></div>' +
    // v5.4: as regras desta aba ficam na Ajuda (a tag é do dono do anúncio etc.).
    ajuda.link('aj-tags', 'Como as contas funcionam?') +
    '</div>'
  );
}

// v6.18: aba "Plano" (protótipo aprovado). O conteúdo é desenhado pela página
// (paginaAnuncios), porque usa as mesmas regras, cartões e anúncios desta aba.
function secaoPlano(erro) {
  if (erro) {
    return '<div id="aba-plano" class="aba oculto"><p class="aviso">A aba Plano não pôde ser montada: ' + esc(erro) + '</p></div>';
  }
  return (
    '<div id="aba-plano" class="aba oculto">' +
    '<div id="pz-corpo" class="pz-corpo"><p class="vazio">Montando o plano...</p></div>' +
    ajuda.link('aj-plano', 'Como o plano funciona?') +
    '</div>'
  );
}

// Folhas "Um item seu" (escolhe o item do filtro) e, v6.13, a da ordem.
// (v7.4: de volta ao desenho da v6.21.)
function folha() {
  return (
    '<div id="an-fundo" class="fundo oculto"></div>' +
    '<div id="an-folha" class="an-fl oculto">' +
    // v7.9 (AN-3): os nomes dizem o que os chips fazem ("Filtrar por item" e
    // "Itens para dar"), cada um com o seu ícone S1.
    '<div class="an-fl-topo"><b>Filtrar por item</b><button type="button" id="an-fechar">Fechar</button></div>' +
    '<p class="an-fl-info">Mostra só os anúncios em que esse item seu vai no Dou. Nos de upgrade e downgrade, a sugestão é refeita com ele.</p>' +
    '<div class="an-fl-lista" id="an-fl-lista"></div>' +
    '</div>' +
    // v6.20: folha "Meus itens" (marca e desmarca os itens que entram nas sugestões).
    '<div id="am-fundo" class="fundo oculto"></div>' +
    '<div id="am-folha" class="an-fl oculto">' +
    '<div class="an-fl-topo"><b>Itens para dar</b><button type="button" id="am-fechar">Fechar</button></div>' +
    '<p class="an-fl-info">Só os itens marcados podem ir no seu Dou das sugestões (inclusive como add): aqui, no Plano e nos avisos. Fica salvo. Toque para marcar ou desmarcar.</p>' +
    '<div class="an-fl-lista" id="am-lista"></div>' +
    '</div>' +
    '<div id="ao-fundo" class="fundo oculto"></div>' +
    '<div id="ao-folha" class="folha oculto">' +
    '<p>Ordem dos anúncios</p>' +
    '<button type="button" class="op" data-o="ganho">Maior ganho</button>' +
    '<button type="button" class="op" data-o="recentes">Recentes</button>' +
    '<button type="button" class="op" data-o="value">Maior value</button>' +
    '<button type="button" class="op cancelar" id="ao-cancelar">Cancelar</button>' +
    '</div>' +
    // v7.8 (protótipo M2): tela "Alvos" (aberta pelo Mais), no estilo da tela do
    // item, e a busca no catálogo, no estilo da do Avaliar.
    '<div id="al-tela" class="ti oculto" role="dialog" aria-modal="true" aria-labelledby="al-titulo">' +
    '<div class="ti-corpo">' +
    '<div class="al-cab"><b id="al-titulo">Alvos</b><span id="al-n"></span></div>' +
    '<div class="an-cl" id="al-lista"></div>' +
    '<button type="button" class="ti-acao" id="al-add">+ Adicionar</button>' +
    '</div>' +
    '<div class="ti-pe"><button type="button" class="ti-voltar" id="al-voltar">‹ Voltar</button></div>' +
    '</div>' +
    '<div id="alb-fundo" class="fundo oculto"></div>' +
    '<div id="alb-folha" class="folha-busca oculto">' +
    '<div class="fb-topo"><b>Adicionar alvo</b><button type="button" id="alb-fechar">Fechar</button></div>' +
    '<input id="alb-q" type="search" placeholder="Nome ou sigla do item" autocomplete="off">' +
    '<p class="fb-info" id="alb-info"></p>' +
    '<div class="fb-lista" id="alb-lista"></div>' +
    '</div>'
  );
}

function css() {
  return `
/* v6.13: topo em três linhas curtas (forma; chips Item e Ordem; status com ↻).
   v7.4: de volta ao desenho da v6.21. */
.an-topo{display:flex;flex-direction:column;gap:8px}
#an-forma button{flex:auto;white-space:nowrap;font-size:13px;padding:7px 4px}
#an-forma small{margin-left:4px;font-size:11px;font-weight:700;opacity:.7;font-variant-numeric:tabular-nums}
#an-forma small:empty{display:none}
.an-sel{display:flex;flex-wrap:wrap;gap:6px;align-items:center;min-width:0}
#an-meus{flex:none}
.an-sel .chip{display:inline-flex;align-items:center;gap:6px;min-width:0;padding:6px 12px;font-size:13px}
#an-filtro{max-width:64%}
#an-filtro.com-item{padding-left:6px}
#an-ordem{flex:none}
.an-sel .chip .thumb{flex:none;width:20px;height:20px;border-radius:6px}
.an-sel .chip .t{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.an-sel .chip .v{flex:none;font-size:11px;opacity:.75}
.an-sel .chip .x{flex:none;margin-left:2px;padding:0 2px;font-weight:700}
.an-status{display:flex;align-items:center;gap:10px}
.an-status .meta{flex:1;min-width:0;margin:0;font-size:12px}
.an-status .mais{width:34px;height:34px;font-size:17px}
/* v7.9 (AN-1): a hora da busca, colada no ↻. */
.an-hora{flex:none;margin-right:-4px;font-size:12px;font-weight:700;color:var(--fg);white-space:nowrap}
/* v7.9 (AN-3): ícone S1 nos chips. */
.an-sel .chip .s1{margin-left:-5px}
/* v7.9 (AN-2 / AN-4 / AN-6 / AN-8): palavras no cartão aberto, "Desmarcar" e "Ver mais". */
.an-rkw{color:var(--warn);font-weight:700;white-space:nowrap}
.an-sugw{display:inline-block;margin-left:8px;padding:0 7px;border:1.5px dashed var(--borda);border-radius:999px;font-size:11px;font-weight:700;letter-spacing:0;text-transform:none;color:var(--sub);vertical-align:1px}
.an-jaw{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 2px;font-size:12.5px;color:var(--sub)}
.an-desm{flex:none;margin:0;padding:4px 0;border:0;background:none;color:var(--acc-t);font:inherit;font-size:12.5px;font-weight:700;-webkit-tap-highlight-color:transparent}
.an-sp .an-desm{padding:0}
.an-vermais{display:flex;flex-direction:column;align-items:center;gap:8px;margin-top:4px}
.an-vermais p{margin:0;font-size:12px;color:var(--sub)}
.an-vermais .btn{width:100%}
.an-pct[data-cor=muito] small,.an-of[data-cor=muito] .vd{font-weight:800}
.an-status .mais:disabled{opacity:.6}
.an-status .mais.buscando{animation:anGira .9s linear infinite}
@keyframes anGira{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion: reduce){.an-status .mais.buscando{animation:none}}
/* v7.0 (protótipo B · Um por vez): fila em cima e um anúncio aberto embaixo.
   O anúncio aberto é um .an-grupo (os temas já pintam essa classe).
   v7.4: a aba Anúncios voltou à lista da v6.21; estas regras seguem para o
   anúncio aberto dentro do Plano ("Serve agora"). */
.an-um{display:flex;flex-direction:column;gap:10px}
.an-fila{display:flex;gap:8px;overflow-x:auto;-webkit-overflow-scrolling:touch;margin:0 -16px;padding:2px 16px 4px;scrollbar-width:none}
.an-fila::-webkit-scrollbar{display:none}
/* v7.2 (opção A): fila baixa, tudo numa linha: Dou → Recebo, a % e a forma. */
.an-fila button{flex:none;display:flex;flex-direction:row;align-items:center;gap:8px;padding:6px 10px;border-radius:var(--r-card,16px);background:var(--card);border:2px solid var(--card-borda);color:var(--fg);text-align:left;-webkit-tap-highlight-color:transparent}
.an-fila button.on{border-color:var(--acc-t)}
.an-fila .m{display:flex;align-items:center;gap:3px}
.an-fila .m .g{display:flex;align-items:center;gap:1px}
.an-fila .m .thumb{width:28px;height:28px}
.an-fila .m i{font-style:normal;font-size:12px;font-weight:800;color:var(--sub)}
.an-fila .m .so-rbx{font-size:12px;font-weight:800;color:var(--pos)}
.an-fila .tx{display:flex;flex-direction:column;align-items:flex-start;line-height:1.15}
.an-fila b{font-size:16px;font-weight:800;color:var(--c);white-space:nowrap}
.an-fila small{font-size:11px;color:var(--sub);white-space:nowrap}
.an-fila small .f-up,.an-fila small .f-down,.an-cab .j span .f-up,.an-cab .j span .f-down{font-weight:700}
.an-cab{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:11px 13px}
.an-cab .j{display:flex;flex-direction:column;gap:2px;min-width:0}
.an-cab .j b{font-size:15.5px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.an-cab .j span{font-size:12.5px;color:var(--sub)}
.an-cab .selo{flex:none;padding:3px 9px;font-size:12px;font-weight:800;white-space:nowrap}
.an-duelo{position:relative;display:grid;grid-template-columns:1fr 1fr}
/* v7.1 (opção C): o lado com mais itens ganha mais largura. */
.an-duelo.mais-r{grid-template-columns:1fr 1.7fr}
.an-duelo.mais-d{grid-template-columns:1.7fr 1fr}
.an-duelo>.an-cena+.an-cena{border-left:1px solid var(--borda)}
.an-cena{min-width:0;display:flex;flex-direction:column;padding:10px 8px 40px;background:var(--card2)}
.an-cena.r{background:var(--heroi);color:var(--on-heroi)}
.an-cena .q{font-size:12.5px;font-weight:600;opacity:.85}
.an-cena .q b{display:block;font-size:28px;font-weight:800;letter-spacing:-.02em;line-height:1.1;opacity:1}
.an-cena.r .q{text-align:right}
/* v7.1: fotos grandes, sem sobreposição: 1 item ocupa o lado; 2 ou mais ficam
   em grade de 2 com linhas finas entre eles. Selinhos (value e vendas/dia) por
   cima da parte de cima da foto; o nome curto embaixo. */
.an-fts{display:flex;flex-wrap:wrap;justify-content:center;align-content:center;min-height:178px;margin-top:6px}
.an-fts:is(.n2,.n3,.n4){display:grid;grid-template-columns:1fr 1fr;align-content:start}
/* v7.4: presas em .an-fts (a lista da v6.21 também usa a classe .an-it). */
.an-fts .an-it{position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;min-width:0;margin:0;padding:6px 5px 8px;border:0;background:none;color:inherit;font:inherit;-webkit-tap-highlight-color:transparent}
.an-fts.n1 .an-it{width:92%;max-width:180px}
.an-fts:is(.n2,.n3,.n4) .an-it:nth-child(odd){border-right:1px solid var(--heroi-linha,var(--borda))}
.an-fts:is(.n3,.n4) .an-it:nth-child(-n+2){border-bottom:1px solid var(--heroi-linha,var(--borda))}
.an-fts .an-it .an-foto{display:block;width:100%;aspect-ratio:1}
.an-fts .an-it .thumb{width:100%;height:100%}
.an-fts .an-it>small{max-width:100%;font-size:12px;font-weight:700;line-height:1.2;opacity:.92;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.an-sl{position:absolute;top:4px;left:3px;right:3px;z-index:2;display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px;pointer-events:none}
.an-sl span{padding:2px 6px;border-radius:999px;font-size:11px;font-weight:800;line-height:1.3;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.25)}
.an-sl .vv{background:var(--folha);color:var(--acc-t);border:1px solid var(--card-borda)}
.an-sl .vd.pos{background:var(--pos-bg);color:var(--pos)}
.an-sl .vd.neg{background:var(--neg-bg);color:var(--neg)}
.an-sl .vd.esp{background:var(--card2);color:var(--sub)}
.an-sl .vd.cin{background:var(--card2);color:var(--fg)}
.an-fts .so-rbx{align-self:center;font-size:20px;font-weight:800}
.an-cena .rbx{margin-top:2px;font-size:12.5px;font-weight:700;text-align:center;opacity:.9}
.an-vs{position:absolute;left:50%;bottom:-28px;transform:translateX(-50%);z-index:2;display:flex;flex-direction:column;align-items:center;padding:6px 14px;border-radius:16px;background:var(--folha);border:2px solid var(--c);color:var(--c);font-size:27px;font-weight:800;letter-spacing:-.02em;line-height:1.05;white-space:nowrap}
.an-vs small{margin-top:2px;font-size:14px;font-weight:800;letter-spacing:0}
.an-corpo{display:flex;flex-direction:column;gap:12px;padding:40px 13px 14px}
.an-tb{display:flex;flex-direction:column}
.an-tb>div{display:grid;grid-template-columns:1fr auto 1fr;gap:10px;align-items:baseline;padding:8px 0;border-bottom:1px solid var(--borda)}
.an-tb>div:last-child{border-bottom:0}
.an-tb>div>span{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--sub);text-align:center}
.an-tb b{min-width:0;font-size:14.5px;font-weight:700;line-height:1.3;overflow-wrap:anywhere}
.an-tb b:last-child{text-align:right}
.an-dg{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.an-dg.um{grid-template-columns:1fr}
.an-dg>*{display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-width:0;padding:10px 12px;border-radius:var(--r-card,16px);background:var(--card2);border:2px solid transparent;color:var(--fg);text-align:left;font:inherit;-webkit-tap-highlight-color:transparent}
.an-dg>button.on{border-color:var(--c)}
.an-dg small{font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--sub)}
.an-dg b{font-size:22px;font-weight:800;color:var(--c)}
.an-dg i{font-style:normal;font-size:12.5px;color:var(--sub)}
.an-um .an-acoes .btn{padding:14px 8px;font-size:15px;font-weight:700}
.an-ftodos{display:grid;place-items:center;color:var(--sub);font-size:15px}
.folha .op.on{font-weight:700}
.folha .op.on::after{content:"  ✓"}
/* v7.7 (protótipo final: L3 + R4 + C1 + D3). Só variáveis do tema (o laranja
   do sinal de risco é o --warn), para valer nos 21 temas e na conta 2.
   Lista em três partes (Itens bons, Buscando…, Outros). */
#an-lista{display:flex;flex-direction:column;gap:10px}
#an-lista .an-mais{margin:0}
.an-parte{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-top:4px;padding:0 2px}
.an-parte h2{margin:0;font-family:var(--f-titulo);font-style:var(--t-estilo);font-size:19px;font-weight:var(--t-peso);letter-spacing:-.01em}
.an-parte span{font-size:12px;color:var(--sub);text-align:right}
.an-r4{display:flex;align-items:center;gap:10px;width:100%;margin:0;padding:13px 14px;border:0;background:none;color:inherit;font:inherit;text-align:left;-webkit-tap-highlight-color:transparent}
.an-r4>span:first-child{flex:1;font-size:14px;font-weight:600;color:var(--sub)}
.an-r4[aria-expanded="true"] .an-chev{transform:rotate(90deg)}
.an-r4-l .an-it:first-child{border-top:1px solid var(--borda)}
/* Linha fechada L3: topo (jogador; etiqueta e tempo; a % e o veredito) e
   Recebo | Dou lado a lado, com o total no topo de cada lado. */
.an-lx{display:flex;flex-direction:column;gap:10px;width:100%;margin:0;padding:12px 14px;border:0;background:none;color:inherit;font:inherit;text-align:left;-webkit-tap-highlight-color:transparent}
.an-lx:active,.an-it.aberto>.an-lx{background:var(--card2)}
.an-lx-top{display:flex;align-items:center;gap:10px}
.an-lx-q{flex:1;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:4px}
.an-lx-q b{max-width:100%;font-size:15px;font-weight:700;line-height:1.15;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.an-lx-s{display:flex;align-items:center;gap:6px}
.an-l3{display:grid;grid-template-columns:1fr 1fr;border-radius:10px;overflow:hidden}
.an-l3-c{display:flex;flex-direction:column;gap:7px;min-width:0;padding:7px 7px 8px}
.an-l3-c.rec{background:var(--rec-bg)}
.an-l3-c.dou{background:var(--dou-bg);border-left:1px solid var(--borda)}
.an-l3-c.sug{outline:1.5px dashed var(--borda);outline-offset:-1.5px}
.an-l3-h{display:flex;align-items:baseline;justify-content:space-between;gap:6px}
.an-l3-h small{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--sub)}
.an-l3-h b{font-size:16px;font-weight:800;letter-spacing:-.01em;font-variant-numeric:tabular-nums}
.an-l3-f{display:flex;flex-wrap:wrap;gap:3px}
.an-l3-it{display:flex;flex-direction:column;align-items:center;gap:4px;min-width:0}
.an-ft{position:relative;flex:none;display:block}
.an-l3 .an-ft .thumb{width:34px;height:34px;border-radius:8px}
.an-rbx2{display:grid;place-items:center;color:var(--pos);font-size:12px;font-weight:800}
/* Sinal de risco: ↑ (Dou: Best acima do RAP) e ↓ (Recebo: value bem acima). */
.an-rk{position:absolute;top:-4px;right:-4px;z-index:1;width:15px;height:15px;border-radius:50%;background:var(--warn);color:var(--on-status);font-style:normal;font-size:10px;font-weight:800;line-height:15px;text-align:center;box-shadow:0 0 0 2px var(--card)}
/* Giro embaixo da foto: verde, cinza ou vermelho pela régua; "…" buscando. */
.an-gv{display:inline-block;padding:1px 2px;border-radius:5px;font-size:11px;font-weight:700;line-height:1.3;letter-spacing:-.03em;white-space:nowrap;font-variant-numeric:tabular-nums;background:var(--card2);color:var(--sub)}
.an-gv.pos{background:var(--pos-bg);color:var(--pos)}
.an-gv.neg{background:var(--neg-bg);color:var(--neg)}
.an-gv.cin{color:var(--fg)}
.an-gt.pos{color:var(--pos)}.an-gt.neg{color:var(--neg)}.an-gt.cin{color:var(--fg)}
/* Cartão aberto C1 + D3: um item por linha, a caixa da Abertura e "Abrir trade". */
.an-cd{display:flex;flex-direction:column;gap:12px;padding:4px 14px 14px;background:var(--card2)}
.an-cl{border-radius:14px;overflow:hidden;background:var(--card)}
.an-cl-h{padding:9px 12px 5px;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--sub)}
.an-ci{display:flex;align-items:center;gap:10px;width:100%;margin:0;padding:8px 12px;border:0;background:none;color:inherit;font:inherit;text-align:left;-webkit-tap-highlight-color:transparent}
button.an-ci:active{background:var(--card2)}
.an-ci+.an-ci{border-top:1px solid var(--borda)}
.an-ci .an-ft .thumb{width:34px;height:34px;border-radius:8px}
.an-ci .t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.an-ci .nm{font-size:13.5px;font-weight:700;line-height:1.2;overflow-wrap:anywhere}
.an-ci .t small{font-size:11.5px;font-weight:600;line-height:1.3;color:var(--sub)}
.an-ci .n{flex:none;display:flex;gap:8px}
.an-ci .n>span{display:flex;flex-direction:column;align-items:flex-end;gap:1px;min-width:40px}
.an-ci .n i{font-style:normal;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--sub)}
.an-ci .n b{font-size:13px;font-weight:800;line-height:1.1;white-space:nowrap;font-variant-numeric:tabular-nums}
.an-ci .n b.r{color:var(--rap)}
.an-ci .n b.sem{color:var(--sub)}
.an-of{display:flex;flex-direction:column;gap:3px;padding:10px 12px;border-radius:14px;background:var(--card)}
.an-of small{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--sub)}
.an-of .l{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}
.an-of b{font-size:22px;font-weight:800;line-height:1.1;letter-spacing:-.01em;color:var(--c)}
.an-of em{font-style:normal;font-size:13px;font-weight:700;color:var(--c)}
.an-of .vd{font-size:12.5px;font-weight:600;color:var(--c)}
.an-trade{display:block;padding:13px 16px;font-size:15px;font-weight:700;text-align:center;text-decoration:none}

.an-grupo{display:flex;flex-direction:column;border-radius:18px;background:var(--card);border:1px solid var(--card-borda);box-shadow:var(--sombra);overflow:hidden}
.an-grupo{-webkit-backdrop-filter:var(--vidro);backdrop-filter:var(--vidro)}
.an-it+.an-it{border-top:1px solid var(--borda)}
.an-soltos{display:flex;flex-direction:column;gap:12px}
/* v7.7: as regras da linha e do cartão antigos (.an-linha, .an-det, .an-lado,
   .an-i, .an-tot, .dg-caixa...) saíram; as que ficaram aqui o Plano também usa. */
.an-tempo{flex:none;font-size:12px;color:var(--sub)}
.an-etq{flex:none;padding:2px 7px;border-radius:6px;font-size:11px;font-weight:700;letter-spacing:.02em;background:var(--card2);color:var(--sub)}
.an-etq.seus{background:var(--dou-bg);color:var(--acc-t)}
.an-l2{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.an-grp{display:flex;align-items:center;gap:3px;padding:3px;border-radius:9px}
.an-grp.rec{background:var(--rec-bg)}
.an-grp.dou{background:var(--dou-bg)}
.an-grp.sug{outline:1.5px dashed var(--borda);outline-offset:-1.5px}
.an-grp .thumb{width:24px;height:24px;border-radius:6px}
.an-rbx{padding:0 4px;font-size:11px;font-weight:700;color:var(--pos)}
.an-tr{font-size:13px;color:var(--sub)}
.an-pct{flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:3px;text-align:right}
.an-pct b{font-size:20px;font-weight:700;line-height:1;letter-spacing:-.01em;color:var(--c)}
.an-pct small{font-size:11px;font-weight:600;color:var(--c);white-space:nowrap}
/* v7.9.4 (T3): no topo da linha, à direita só o %; o veredito vira faixa de largura total acima do Recebo/Dou. */
.an-lx-s{flex-wrap:wrap;gap:4px 8px}
.an-lx-s .an-tempo{flex:0 1 auto}
.an-vband{display:flex;align-items:center;gap:8px;padding:7px 10px;border-radius:10px;background:color-mix(in srgb,var(--c) 15%,transparent);color:var(--c);font-size:13px;font-weight:800}
.an-vband svg{width:16px;height:16px;flex:none;stroke:currentColor;fill:none;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
/* v7.9.4 (P2): bonequinhos antes de "N pessoas" (não herdam o corte "…" do nome). */
.an-lx-n .an-pn{display:inline-flex;align-items:center;gap:7px;min-width:0;max-width:100%}
.an-lx-n .an-pn>b{min-width:0}
.an-av{display:inline-flex;flex:none;padding-left:7px}
.an-av svg{width:20px;height:20px;margin-left:-7px;border-radius:50%;box-shadow:0 0 0 2px var(--card)}
.an-it.aberto .an-av svg{box-shadow:0 0 0 2px var(--card2)}
/* v7.9.4 (G1): itens do grupo aberto, com foto maior. */
.an-gi .an-ci .an-ft .thumb{width:40px;height:40px;border-radius:10px}
.an-chev{flex:none;color:var(--sub);font-size:20px;line-height:1;transition:transform .15s}
.an-it.aberto .an-chev{transform:rotate(90deg)}

.an-nota{margin:0;font-size:13px;color:var(--sub)}
.an-aviso{margin:0;padding:8px 10px;border-radius:10px;background:var(--card);font-size:13px;color:var(--sub)}
.an-aviso b{color:var(--fg)}
.an-acoes{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.an-acoes .btn{display:block;padding:10px 8px;font-size:14px;text-align:center;text-decoration:none}
.an-mais{margin:8px 0 0;font-size:13px;color:var(--sub)}
/* v6.16: degraus (abertura + teto/mínimo). v7.7: só o Plano mostra o 2º degrau. */
.an-pct b{white-space:nowrap}
.dg-dica{margin:0;font-size:12px;color:var(--sub)}
/* v6.17/v6.18: aba Plano (protótipos aprovados). As trades do plano combinado
   usam .pl-*; os passos, .pz-*; a escadinha, .ez. */
.pz-corpo{display:flex;flex-direction:column;gap:22px}
.pz-sec{display:flex;flex-direction:column;gap:12px}
.pz-sec .sec-t{display:flex;align-items:baseline;justify-content:space-between;gap:10px}
.pz-sec .sec-t h2{margin:0;font-size:19px;font-weight:700}
.pz-sec .sec-t span{font-size:12px;color:var(--sub)}
.pz-res{display:flex;align-items:center;gap:12px;padding:14px;border-radius:18px;background:var(--heroi);color:var(--on-heroi);border:1px solid var(--heroi-borda);box-shadow:var(--sombra)}
.pz-res .num{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.pz-res small{font-size:12px;opacity:.85}
.pz-res b{font-size:26px;font-weight:700;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.pz-res .an-grp{flex-wrap:wrap;justify-content:flex-end;max-width:45%;background:rgba(255,255,255,.14)}
.pz{display:flex;flex-direction:column;border-radius:18px;background:var(--card);border:1px solid var(--card-borda);box-shadow:var(--sombra);overflow:hidden}
.pz{-webkit-backdrop-filter:var(--vidro);backdrop-filter:var(--vidro)}
.pz-cab{display:flex;flex-direction:column;gap:4px;padding:13px 14px 10px}
.pz-cab .l1{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.pz-cab b{font-size:16px;font-weight:700;overflow-wrap:anywhere}
.pz-cab .sub{font-size:12px}
.pz-tag{flex:none;padding:2px 7px;border-radius:6px;font-size:11px;font-weight:700;background:var(--card2);color:var(--sub)}
.pz-tag.acc{background:var(--acc-fundo);color:var(--on-acc)}
.pz-troca{display:flex;align-items:center;gap:10px;padding:4px 14px 12px}
.pz-lado{display:flex;flex-direction:column;gap:4px;min-width:0}
.pz-lado small{font-size:11px;font-weight:600;color:var(--sub);text-transform:uppercase;letter-spacing:.04em}
.pz-lado b{font-size:15px;font-variant-numeric:tabular-nums}
.pz-faixa{flex:1;min-width:0;text-align:right}
.pz-faixa b{display:block;font-size:17px;font-weight:700;color:var(--acc-t);font-variant-numeric:tabular-nums}
.pz-faixa span{font-size:12px;color:var(--sub)}
.pz-ad{display:flex;align-items:center;gap:10px;width:100%;margin:0;padding:11px 14px;border:0;border-top:1px solid var(--borda);background:var(--rec-bg);color:inherit;font:inherit;text-align:left;-webkit-tap-highlight-color:transparent}
.pz-ad .t{flex:1;min-width:0;font-size:13px;color:var(--sub)}
.pz-ad .t b{display:block;font-size:14px;color:var(--fg);overflow-wrap:anywhere}
.pz-ad .p{flex:none;text-align:right;font-size:15px;font-weight:700;color:var(--c);white-space:nowrap}
.pz-ad .p small{display:block;font-size:11px;font-weight:600}
.pz-ad[aria-expanded="true"] .an-chev{transform:rotate(90deg)}
.pz-ad.nada{background:none;font-size:13px;color:var(--sub)}
.pz-alvos{border-top:1px solid var(--borda);padding-bottom:4px}
.pz-alvos>p{margin:0;padding:10px 14px 4px;font-size:12px;font-weight:600;color:var(--sub);text-transform:uppercase;letter-spacing:.04em}
.pz-sem{display:block;padding:4px 14px 8px;font-size:13px;color:var(--sub)}
.pz-alvo{display:flex;align-items:center;gap:10px;width:100%;margin:0;padding:8px 14px;border:0;background:none;color:inherit;font:inherit;text-align:left;-webkit-tap-highlight-color:transparent}
.pz-alvo:active{background:var(--card2)}
.pz-alvo .thumb{width:34px;height:34px;border-radius:9px}
.pz-alvo .txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.pz-alvo .nome{font-size:14px;font-weight:600;overflow-wrap:anywhere}
.pz-alvo .det{font-size:12px;color:var(--sub)}
.pz-alvo .v{flex:none;font-size:15px;font-weight:700;font-variant-numeric:tabular-nums}
.pz-alvo .v small{margin-left:3px;font-size:11px;font-weight:500;color:var(--sub)}
.pz-seta{flex:none;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;background:var(--card2);color:var(--acc-t);font-size:12px}
.ez{border-radius:18px;background:var(--card);border:1px solid var(--card-borda);box-shadow:var(--sombra);overflow:hidden}
.ez table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
.ez th,.ez td{padding:9px 10px;text-align:right;font-size:14px}
.ez th{font-size:12px;font-weight:600;color:var(--sub)}
.ez th:first-child,.ez td:first-child{text-align:left;color:var(--sub);font-weight:600}
.ez tr+tr td{border-top:1px solid var(--borda)}
.ez td.o{color:var(--pos);font-weight:700}
.ez td.p{color:var(--acc-t);font-weight:700}
.ez td.s{color:var(--neg);font-weight:700}
.ez-pe{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;padding:10px;border-top:1px solid var(--borda);background:var(--card2)}
.ez-pe div{display:flex;flex-direction:column;gap:2px;font-size:11px;color:var(--sub)}
.ez-pe b{font-size:13px}
.pz-corpo .nota{margin:0;font-size:12px;line-height:1.45;color:var(--sub)}
/* v7.0 (protótipo B · Um passo por vez): resumo herói, barra dos passos, cenas
   com "?" no Recebo, faixa de value, alvos em carrossel e escadinha em 3 colunas. */
.pz-corpo{gap:14px}
.pz-res b{font-size:30px;font-weight:800}
.pz-mi{flex:none;display:grid;grid-template-columns:repeat(2,auto);gap:4px}
.pz-mi .thumb{width:44px;height:44px}
.seg.pz-passos button{flex:1;padding:10px 2px;font-size:14px;font-weight:700;white-space:nowrap}
.pz-cab b{font-size:17px;font-weight:800}
.pz-duelo .an-cena{padding-bottom:14px}
.pz-duelo .an-fts.n1:has(.pz-qq),.pz-duelo .an-fts.n2:has(.pz-qq){display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px}
.pz-qq{width:56%;max-width:104px;aspect-ratio:1;display:grid;place-items:center;border-radius:50%;border:2.5px dashed currentColor;opacity:.75;font-size:34px;font-weight:800}
.an-fts.n1 .pz-qq{width:74%;max-width:140px}
.pz-fx{display:flex;flex-direction:column;align-items:center;gap:1px;padding:10px 13px;border-top:1px solid var(--borda);text-align:center}
.pz-fx small{font-size:12.5px;color:var(--sub)}
.pz-fx b{font-size:22px;font-weight:800;color:var(--acc-t)}
.pz-ad{background:var(--pos-bg)}
.pz-ad .p{font-size:20px;font-weight:800}
.pz-car{display:flex;gap:8px;overflow-x:auto;-webkit-overflow-scrolling:touch;padding:2px 14px 8px;scrollbar-width:none}
.pz-car::-webkit-scrollbar{display:none}
.pz-al{flex:none;width:118px;display:flex;flex-direction:column;gap:4px;margin:0;padding:8px;border:0;border-radius:calc(var(--r-card,16px) * .7);background:var(--card2);color:inherit;font:inherit;text-align:left;-webkit-tap-highlight-color:transparent}
.pz-al .thumb{width:100%;height:78px;border-radius:0;background:none;object-fit:contain}
.pz-al .nm{font-size:12.5px;font-weight:700;line-height:1.2;min-height:2.4em;overflow-wrap:anywhere}
.pz-al b{font-size:17px;font-weight:800}
.pz-al small{font-size:11.5px;color:var(--sub)}
.ez3{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.ez3 .c{display:flex;flex-direction:column;gap:6px;min-width:0;padding:10px 8px;border-radius:var(--r-card,16px);background:var(--card);border:1px solid var(--card-borda);box-shadow:var(--sombra)}
.ez3 .c.m{background:var(--heroi);color:var(--on-heroi);border-color:var(--heroi-borda)}
.ez3 .c>small{font-size:11px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;opacity:.8;text-align:center}
.ez3 .v{display:flex;justify-content:space-between;gap:4px;font-size:12px;opacity:.85}
.ez3 .v b{font-size:14.5px;font-weight:800;opacity:1;font-variant-numeric:tabular-nums}
.ez3 .pv{text-align:center;font-size:16px;font-weight:800;padding-top:6px;border-top:1px solid var(--borda)}
.ez3 .c.m .pv{border-color:var(--heroi-linha)}
.ez3 .pv small{display:block;font-size:11px;font-weight:600;opacity:.8}
.pz .pl-tr,.pl-tr{border-top:1px solid var(--borda)}
.pl-linha{display:flex;align-items:center;gap:10px;width:100%;padding:11px 14px;border:0;background:none;text-align:left;-webkit-tap-highlight-color:transparent}
button.pl-linha:active,.pl-tr.aberto>.pl-linha{background:var(--card2)}
.pl-tr.aberto>.pl-linha .an-chev{transform:rotate(90deg)}
.pl-num{flex:none;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:var(--acc-fundo);color:var(--on-acc);font-size:13px;font-weight:700}
.pl-meta .pl-num{background:var(--card2);color:var(--sub)}
.pl-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}
.pl-l1{display:flex;align-items:baseline;gap:6px;min-width:0;font-size:14px;font-weight:700}
.pl-t{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-l1 .an-tempo{font-weight:500}
.pl-q{display:grid;place-items:center;font-size:12px;font-weight:700;color:var(--sub)}
.pl-alvo{margin:0;font-size:13px;line-height:1.4;color:var(--sub)}
.pl-alvo b{color:var(--fg)}
.pl-pe{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;border-top:1px solid var(--borda)}
.pl-pe .meta{margin:0;font-size:12px}
.pl-outro{flex:none;border:0;background:none;padding:4px 0;font-size:14px;font-weight:600;color:var(--acc-t)}

.an-fl{position:fixed;left:0;right:0;bottom:0;max-height:75vh;display:flex;flex-direction:column;border-radius:18px 18px 0 0;background:var(--bg);box-shadow:0 -6px 24px rgba(0,0,0,.25);padding-bottom:max(12px,env(safe-area-inset-bottom))}
.an-fl-topo{display:flex;justify-content:space-between;align-items:center;padding:14px 16px 8px}
.an-fl-topo b{font-size:19px;font-weight:700}
.an-fl-topo button{border:0;background:none;padding:4px 0;font-size:16px;font-weight:600;color:var(--acc-t)}
.an-fl-info{margin:0 16px 10px;font-size:13px;color:var(--sub)}
.an-fl-lista{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;margin:0 12px;border-radius:16px;background:var(--card)}
.an-fl-op{display:flex;align-items:center;gap:12px;width:100%;padding:10px 12px;border:0;border-bottom:1px solid var(--borda);background:none;text-align:left;-webkit-tap-highlight-color:transparent}
.an-fl-op:last-child{border-bottom:0}
.an-fl-op:active{background:var(--card2)}
.an-fl-op.on{background:var(--dou-bg)}
.an-fl-op .thumb{width:38px;height:38px;border-radius:10px}
.an-fl-txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.an-fl-txt b{font-size:15px;font-weight:600;overflow-wrap:anywhere}
.an-fl-txt span{font-size:12px;color:var(--sub)}
/* v6.20: folha "Meus itens" (marcado = entra nas sugestões). */
#am-lista .an-fl-op:not(.on) :is(.thumb,.an-fl-txt){opacity:.5}
.am-ck{flex:none;display:grid;place-items:center;width:24px;height:24px;border:2px solid var(--borda);border-radius:50%;font-size:13px;font-weight:700;color:transparent}
#am-lista .an-fl-op.on .am-ck{background:var(--acc-fundo);border-color:var(--acc);color:var(--on-acc)}
#diag-anuncios{white-space:pre-wrap;overflow-wrap:anywhere}
/* v7.8 (protótipo A2 + G1 + M3 + T1). Só variáveis do tema.
   Mira (alvo): disco na cor do texto com a mira na cor do fundo; na foto fica no
   canto esquerdo (o direito é do sinal de risco). */
.an-mira{flex:none;display:inline-grid;place-items:center;width:17px;height:17px;border-radius:50%;background:var(--fg);color:var(--bg)}
.an-mira .mira{width:13px;height:13px}
.an-mira.na-foto{position:absolute;top:-5px;left:-5px;z-index:1;box-shadow:0 0 0 2px var(--card)}
.an-mira.no-titulo{width:21px;height:21px;margin-right:7px;vertical-align:-3px}
.an-mira.no-titulo .mira{width:16px;height:16px}
.an-lx-n{display:flex;align-items:center;gap:6px;max-width:100%;min-width:0}
.an-lx-n b{min-width:0}
/* "já abri": selo ao lado do nome; a linha fica apagada e desce para o fim da parte. */
.an-ja{flex:none;display:inline-block;padding:1px 6px;border-radius:6px;border:1px solid var(--borda);font-size:11px;font-weight:700;line-height:1.4;color:var(--sub);white-space:nowrap}
.an-it.ja:not(.aberto)>.an-lx{opacity:.45}
/* G1: sublista do grupo (uma linha por pessoa, com o próprio "Abrir trade"). */
.an-sp{display:flex;align-items:center;gap:10px;padding:10px 12px}
.an-sp+.an-sp{border-top:1px solid var(--borda)}
.an-sp .t{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.an-sp .t b{font-size:14.5px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.an-sp .t small{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:12px;color:var(--sub)}
.an-trade.an-mini{flex:none;padding:8px 14px;font-size:13px}
/* M2: tela "Alvos" (abaixo da tela do item, que abre por cima) e a busca. */
#al-tela{z-index:44}
html.al-aberta,html.al-aberta body{overflow:hidden}
.al-cab{display:flex;align-items:baseline;justify-content:space-between;gap:10px}
.al-cab b{font-family:var(--f-titulo);font-style:var(--t-estilo);font-weight:var(--t-peso);font-size:23px;line-height:1.1}
.al-cab span{font-size:13px;color:var(--sub)}
.al-l{display:flex;align-items:center}
.al-l+.al-l{border-top:1px solid var(--borda)}
.al-l .an-ci{flex:1;min-width:0}
.al-x{flex:none;width:40px;height:40px;margin-right:4px;border:0;border-radius:50%;background:none;font:inherit;font-size:16px;color:var(--sub);-webkit-tap-highlight-color:transparent}
.al-x:active{background:var(--card2)}
#al-lista .vazio{margin:0;padding:16px}
#alb-fundo{z-index:46}
#alb-folha{z-index:47}
#alb-folha .an-ft .thumb{width:40px;height:40px;border-radius:10px}
.fb-num .r{color:var(--rap)}
`;
}

// ---------- Regras dos anúncios (página E Scriptable) ----------
// v6.2: a análise saiu de dentro de paginaAnuncios para rodar também no widget
// (notificações). Sem nada de tela. ATENÇÃO: é injetada na página por toString,
// então só pode usar as funções compartilhadas do avaliador e fmtPct/fmtPctSinal.
// D = { catalogo, inventario } (avaliador.prepararDados), P = parâmetros do
// avaliador, PA = parâmetros desta aba. Depois de criar, chame montarMeus(inv).
function criarAnalisador(D, P, PA) {
  var C = D.catalogo;
  // meuId = dono do inventário (os anúncios dele ficam de fora).
  var A = { meus: [], porAsset: {}, emHold: {}, meusOrdenados: [], todosOrdenados: [], ocultos: {}, meuId: PA.meuId };
  var memoCombinacao = {};

  // Seus itens disponíveis (sem hold e com dados no Rolimon's).
  // v6.20 (filtro "Meus itens"), ocultos opcional = { assetId: 1 } itens que você
  // desmarcou: não entram em nenhuma sugestão (nem como add) nem no Plano.
  // todosOrdenados = todos os disponíveis, desmarcados inclusive (para a folha).
  A.montarMeus = function (inv, ocultos) {
    ocultos = ocultos || {};
    var meus = [];
    var todos = [];
    var porAsset = {};
    var emHold = {};
    inv.forEach(function (x) {
      if (x[3]) {
        emHold[x[1]] = (emHold[x[1]] || 0) + 1;
        return;
      }
      var i = itemDoCatalogo(C, x[1]);
      if (!i) return;
      if (!(C[x[1]][2] >= 0)) i.rap = x[5] || 0;
      i.uaid = x[0];
      i.serial = x[2];
      i.doInventario = true;
      i.vb = valorEfetivo(i);
      todos.push(i);
      if (ocultos[i.id]) return;
      meus.push(i);
      (porAsset[i.id] = porAsset[i.id] || []).push(i);
    });
    A.meus = meus;
    A.porAsset = porAsset;
    A.emHold = emHold;
    A.ocultos = ocultos;
    A.meusOrdenados = meus.slice().sort(function (x, y) { return y.vb - x.vb; });
    A.todosOrdenados = todos.sort(function (x, y) { return y.vb - x.vb; });
    // As combinações guardadas valiam para o inventário anterior.
    memoCombinacao = {};
  };

  // Ganho em % (value base) de quem dá td e recebe tr; mesma conta do veredito.
  function ganho(td, tr) {
    return td.value > 0 ? ((tr.value - td.value) / td.value) * 100 : null;
  }

  // Nomes dos itens (mesmo assetId) que aparecem nos dois lados.
  function repetidos(dou, rec) {
    var noRec = {};
    rec.forEach(function (i) { noRec[i.id] = true; });
    var vistos = {};
    var r = [];
    dou.forEach(function (i) {
      if (noRec[i.id] && !vistos[i.id]) {
        vistos[i.id] = true;
        r.push(i.nome);
      }
    });
    return r;
  }

  // Melhor combinação dos seus itens para receber T (value base da oferta):
  // de minQ a maxQ itens, ganho entre lo% e hi%, o mais perto de alvo%.
  // Empate: a com menos itens. proibidos = assetIds que você recebe: v6.6, nunca
  // entram no seu lado (o mesmo item dos dois lados não é sugerido).
  // fixo = assetId que entra sempre (filtro "Um item seu").
  // Resultados guardados (ofertas repetidas são comuns).
  // v6.17 (Plano para o inventário), op opcional:
  //   op.excluir = { uaid: 1 } cópias suas que não podem entrar (já vão no downgrade);
  //   op.mais = true: prefere usar MAIS itens (depois, o mais perto de alvo).
  function chaveOp(op) {
    if (!op) return '';
    return (op.mais ? 'm' : '') + '~' + Object.keys(op.excluir || {}).sort().join('.');
  }
  function melhorCombinacao(T, minQ, maxQ, lo, hi, alvo, proibidos, fixo, op) {
    var chave = [Math.round(T), minQ, maxQ, lo, hi, alvo, Object.keys(proibidos).sort().join(','), fixo || '', chaveOp(op)].join('|');
    if (!(chave in memoCombinacao)) memoCombinacao[chave] = calcularCombinacao(T, minQ, maxQ, lo, hi, alvo, proibidos, fixo, op);
    return memoCombinacao[chave];
  }
  function calcularCombinacao(T, minQ, maxQ, lo, hi, alvo, proibidos, fixo, op) {
    var excluir = (op && op.excluir) || {};
    var mais = !!(op && op.mais);
    minQ = Math.max(minQ, 1);
    maxQ = Math.min(maxQ, P.maxItens);
    if (!(T > 0) || maxQ < minQ) return null;
    var sMin = T / (1 + hi / 100);
    var sMax = T / (1 + lo / 100);
    var escolha = [];
    var soma0 = 0;
    var f = null;
    if (fixo) {
      f = (A.porAsset[fixo] || []).filter(function (c) { return !excluir[c.uaid]; })[0];
      if (!f || !(f.vb > 0) || f.vb > sMax || proibidos[f.id]) return null;
      escolha.push(f);
      soma0 = f.vb;
    }
    var pool = [];
    var ordenados = A.meusOrdenados;
    for (var k = 0; k < ordenados.length && pool.length < PA.pool; k++) {
      var x = ordenados[k];
      if (x === f || proibidos[x.id] || excluir[x.uaid]) continue;
      if (x.vb > 0 && soma0 + x.vb <= sMax) pool.push(x);
    }
    var melhor = null;
    function testar(soma) {
      if (escolha.length < minQ || soma < sMin) return;
      var p = ((T - soma) / soma) * 100;
      var nota = Math.abs(p - alvo);
      var n = escolha.length;
      var troca;
      if (!melhor) troca = true;
      else if (mais && n !== melhor.itens.length) troca = n > melhor.itens.length;
      else troca = nota < melhor.nota - 1e-9 || (Math.abs(nota - melhor.nota) < 1e-9 && n < melhor.itens.length);
      if (troca) melhor = { nota: nota, pct: p, itens: escolha.slice() };
    }
    function descer(inicio, soma) {
      testar(soma);
      if (escolha.length >= maxQ) return;
      for (var k = inicio; k < pool.length; k++) {
        var s = soma + pool[k].vb;
        if (s > sMax) continue;
        escolha.push(pool[k]);
        descer(k + 1, s);
        escolha.pop();
      }
    }
    descer(0, soma0);
    return melhor;
  }

  // v6.6: SEU DOWNGRADE (tag "upgrade" do dono). Você dá 1 item só e pede uma
  // PARTE da oferta: pelo menos PA.minMedios itens médios (value acima de
  // PA.addMax) e no máximo PA.addsMax adds, até P.maxItens itens. O núcleo (só
  // os médios) já tem que ganhar PA.downMin; o total fica até PA.downMax.
  // v6.16: dois degraus com o MESMO item seu: a ABERTURA (a mais perto de
  // PA.downAbertura) e o MÍNIMO (a mais perto de PA.downMin, pelo menos
  // PA.degrauDist pontos abaixo da abertura). Empate: menos itens.
  // fixo = o item que você dá. Volta { dou, rec, segundo: { dou, rec } | null }.
  function melhorDowngrade(rec, fixo) {
    var ofertas = [];
    var n = Math.min(rec.length, 8);
    var m;
    var j;
    for (m = 1; m < (1 << n); m++) {
      var itens = [];
      var ids = {};
      var soma = 0;
      var nucleo = 0;
      var medios = 0;
      var adds = 0;
      var ok = true;
      for (j = 0; j < n; j++) {
        if (!(m & (1 << j))) continue;
        var vb = valorEfetivo(rec[j]);
        if (!(vb > 0)) { ok = false; break; }
        itens.push(rec[j]);
        ids[rec[j].id] = true;
        soma += vb;
        if (vb > PA.addMax) { medios++; nucleo += vb; } else adds++;
      }
      if (!ok || medios < PA.minMedios || adds > PA.addsMax || itens.length > P.maxItens) continue;
      ofertas.push({ itens: itens, ids: ids, soma: soma, nucleo: nucleo });
    }
    if (!ofertas.length) return null;
    // A parte da oferta que dá para pedir pelo item x, com o ganho até hi%, a
    // mais perto de alvo%.
    function escolher(x, alvo, hi) {
      var m = null;
      for (var j2 = 0; j2 < ofertas.length; j2++) {
        var o = ofertas[j2];
        var pN = ((o.nucleo - x.vb) / x.vb) * 100;
        var p = ((o.soma - x.vb) / x.vb) * 100;
        if (pN < PA.downMin || p > hi + 1e-9) continue;
        // v6.6: o mesmo item nunca vai dos dois lados numa sugestão.
        if (o.ids[x.id]) continue;
        var nota = Math.abs(p - alvo);
        var qtd = o.itens.length + 1;
        if (!m || nota < m.nota - 1e-9 || (Math.abs(nota - m.nota) < 1e-9 && qtd < m.qtd)) {
          m = { nota: nota, qtd: qtd, x: x, rec: o.itens, p: p };
        }
      }
      return m;
    }
    var dar = fixo ? (A.porAsset[fixo] || []).slice(0, 1) : A.meusOrdenados;
    var melhor = null;
    for (var k = 0; k < dar.length; k++) {
      var x = dar[k];
      if (!(x.vb > 0)) continue;
      var a = escolher(x, PA.downAbertura, PA.downMax);
      if (a && (!melhor || a.nota < melhor.nota - 1e-9 || (Math.abs(a.nota - melhor.nota) < 1e-9 && a.qtd < melhor.qtd))) melhor = a;
    }
    if (!melhor) return null;
    var t = escolher(melhor.x, PA.downMin, melhor.p - PA.degrauDist);
    return { dou: [melhor.x], rec: melhor.rec, segundo: t ? { dou: [melhor.x], rec: t.rec } : null };
  }

  // v6.6: SEU UPGRADE (tag "downgrade" do dono). Você pede 1 item só da oferta e
  // dá de 2 a P.maxItens itens seus (sem limite de adds do seu lado), pagando de
  // 0 a PA.upTeto a mais. Empate: menos itens.
  // v6.16: dois degraus pelo MESMO item dele: a ABERTURA (a mais perto de pagar
  // PA.upAbertura) e o TETO (a mais perto de PA.upTeto, pagando pelo menos
  // PA.degrauDist pontos a mais que a abertura). Volta { dou, rec, segundo }.
  // v6.17: op (opcional, do Plano) = { excluir, mais }: a abertura prefere usar
  // mais itens; o teto só respeita o excluir.
  function melhorUpgrade(rec, fixo, op) {
    var mais = !!(op && op.mais);
    var melhor = null;
    for (var k = 0; k < rec.length; k++) {
      var r = rec[k];
      var vb = valorEfetivo(r);
      if (!(vb > 0)) continue;
      var proibidos = {};
      proibidos[r.id] = true;
      var c = melhorCombinacao(vb, 2, P.maxItens, -PA.upTeto, 0, -PA.upAbertura, proibidos, fixo, op);
      if (!c) continue;
      var qtd = c.itens.length + 1;
      var troca;
      if (!melhor) troca = true;
      else if (mais && qtd !== melhor.qtd) troca = qtd > melhor.qtd;
      else troca = c.nota < melhor.nota - 1e-9 || (Math.abs(c.nota - melhor.nota) < 1e-9 && qtd < melhor.qtd);
      if (troca) melhor = { nota: c.nota, qtd: qtd, dou: c.itens, rec: [r], vb: vb, proibidos: proibidos, pct: c.pct };
    }
    if (!melhor) return null;
    var opT = op && op.excluir ? { excluir: op.excluir } : null;
    var t = melhorCombinacao(melhor.vb, 2, P.maxItens, -PA.upTeto, melhor.pct - PA.degrauDist, -PA.upTeto, melhor.proibidos, fixo, opT);
    return { dou: melhor.dou, rec: melhor.rec, segundo: t ? { dou: t.itens, rec: melhor.rec } : null };
  }

  // ---------- Análise de um anúncio ----------
  // ad = [id, criadoMs, userId, username, oferta[], robux, pedido[], tags[]]
  // fixo = assetId do filtro "Um item seu" ('' = sem filtro).
  // forma (v6.8, opcional) = 'upgrade' ou 'downgrade' do SEU ponto de vista
  // (filtro da página): a sugestão é montada só nessa forma e o anúncio que pede
  // seus itens só passa se a trade tiver essa forma. Sem forma = como antes.
  // op (v6.17, opcional, só o Plano usa) = { excluir: { uaid: 1 }, mais: true }:
  // essas cópias suas não entram no seu lado, e o seu upgrade prefere mais itens.
  A.analisar = function (ad, fixo, forma, op) {
    var excluir = (op && op.excluir) || {};
    var meuId = A.meuId;
    var porAsset = A.porAsset;
    var emHold = A.emHold;
    if (meuId && ad[2] === meuId) return { descarte: 'anúncio seu' };
    var rec = [];
    var k;
    for (k = 0; k < ad[4].length; k++) {
      var i = itemDoCatalogo(C, ad[4][k]);
      if (!i) return { descarte: 'oferece item fora do catálogo' };
      rec.push(i);
    }
    if (!rec.length && !ad[5]) return { descarte: 'oferta vazia' };
    for (k = 0; k < rec.length; k++) {
      if (rec[k].projected) return { descarte: 'oferece item projected' };
      if (rec[k].dem === 0) return { descarte: 'oferece item com demanda terrível' };
      if (rec[k].rap24 != null && rec[k].rap24 >= P.alertaRap24) return { descarte: 'oferece item com RAP subindo demais em 24h' };
    }
    var tr = somarLado(rec, ad[5], true, P);
    var tags = ad[7] || [];
    var td;
    var tipo;
    var v;
    var p;
    var mesmo;

    // 1. Pede itens: você precisa ter todos (cópias sem hold).
    if (ad[6].length) {
      if (fixo && ad[6].indexOf(fixo) < 0) return { descarte: 'não pede o item do filtro', filtro: true };
      var usados = {};
      var dou = [];
      for (k = 0; k < ad[6].length; k++) {
        var id = ad[6][k];
        var livres = (porAsset[id] || []).filter(function (c) { return !excluir[c.uaid]; });
        var n = usados[id] || 0;
        if (n >= livres.length) {
          if (A.ocultos[id]) return { descarte: 'pede item seu desmarcado em Meus itens' };
          return { descarte: emHold[id] && n < livres.length + emHold[id] ? 'pede item seu que está em hold' : 'pede itens que você não tem' };
        }
        dou.push(livres[n]);
        usados[id] = n + 1;
      }
      td = somarLado(dou, 0, false, P);
      p = ganho(td, tr);
      mesmo = repetidos(dou, rec);
      if (mesmo.length && p != null && p < 0) return { descarte: 'mesmo item dos dois lados com ganho negativo' };
      tipo = tipoTrocaLados(td, tr);
      v = calcularVeredito(dou, rec, td, tr, tipo, ad[5], P);
      if (!v || v.nivel == null || v.nivel < 3) return { descarte: 'pede seus itens, mas não vale a pena' };
      if (forma && tipo !== forma) return { descarte: 'fora da forma do filtro', forma: true };
      return {
        modo: 'itens', ad: ad, dou: dou, rec: rec, robux: ad[5], td: td, tr: tr, tipo: tipo, v: v, pct: p, mesmo: mesmo,
        nota: 'Ele pede itens que você tem' + (tipo ? ' (' + tipo + ' para você)' : '') + '.' +
          (tags.length ? ' Também pede: ' + tags.join(', ') + '.' : ''),
      };
    }

    // 2. Pede só tags: procura uma combinação sua.
    if (!tags.length) return { descarte: 'não pede nada' };
    var querUp = tags.indexOf('upgrade') >= 0;
    var querDown = tags.indexOf('downgrade') >= 0;
    // v6.6: a tag "any" (sidegrade) não gera sugestão: quase ninguém aceita.
    if (!querUp && !querDown) {
      return { descarte: tags.indexOf('any') >= 0 ? 'pede só any (sidegrade não é sugerido)' : 'pede só outras tags' };
    }
    // v6.8: filtro de forma. Seu upgrade vem da tag "downgrade" do dono e o seu
    // downgrade, da tag "upgrade" (ver abaixo).
    if (forma === 'upgrade') querUp = false;
    else if (forma === 'downgrade') querDown = false;
    if (!querUp && !querDown) return { descarte: 'fora da forma do filtro', forma: true };
    var kq = rec.length;
    if (!kq) return { descarte: 'oferta só de Robux' };
    // A tag é do ponto de vista do DONO:
    // "upgrade" = ele dá mais itens = SEU DOWNGRADE: você dá 1 item e pede uma parte
    //   da oferta (ganha a mais, sem pesar a mão);
    // "downgrade" = ele dá menos itens = SEU UPGRADE: você pede 1 item dele e dá
    //   vários (paga o menor overpay que ele deve aceitar).
    // v6.6: os Robux do dono ficam de fora (a sugestão pede só itens).
    var opcoes = [];
    if (querUp) opcoes.push({ tag: 'upgrade', s: melhorDowngrade(rec, fixo), robux: 0 });
    if (querDown) opcoes.push({ tag: 'downgrade', s: melhorUpgrade(rec, fixo, op), robux: 0 });
    // v6.16: cada degrau com as próprias somas e veredito.
    function degrau(dou, rec) {
      var g = { dou: dou, rec: rec };
      g.tr = somarLado(rec, 0, true, P);
      g.td = somarLado(dou, 0, false, P);
      g.tipo = tipoTrocaLados(g.td, g.tr);
      g.v = calcularVeredito(dou, rec, g.td, g.tr, g.tipo, 0, P);
      g.pct = ganho(g.td, g.tr);
      return g;
    }
    // Entre as tags aceitas, fica a opção de melhor veredito (empate: maior ganho).
    // v6.16: o que vale é o ÚLTIMO degrau (teto/mínimo, o pior caso para você):
    // veredito, %, ordem "Maior ganho", filtro de forma e notificações.
    var melhor = null;
    opcoes.forEach(function (o) {
      if (!o.s) return;
      o.degraus = [degrau(o.s.dou, o.s.rec)];
      if (o.s.segundo) o.degraus.push(degrau(o.s.segundo.dou, o.s.segundo.rec));
      var u = o.degraus[o.degraus.length - 1];
      o.dou = u.dou;
      o.rec = u.rec;
      o.tr = u.tr;
      o.td = u.td;
      o.tipo = u.tipo;
      o.v = u.v;
      o.p = u.pct;
      o.nivel = o.v && o.v.nivel != null ? o.v.nivel : -2;
      if (!melhor || o.nivel > melhor.nivel || (o.nivel === melhor.nivel && (o.p == null ? -1e9 : o.p) > (melhor.p == null ? -1e9 : melhor.p))) melhor = o;
    });
    if (!melhor) {
      return {
        descarte: (fixo ? 'nenhuma combinação com o item do filtro' : 'nenhuma combinação sua na faixa') +
          ' (' + opcoes.map(function (o) { return o.tag; }).join('/') + ')',
      };
    }
    var dou2 = melhor.dou;
    var rec2 = melhor.rec;
    td = melhor.td;
    tipo = melhor.tipo;
    v = melhor.v;
    p = melhor.p;
    // v6.6: a nota diz a forma e o que você pede; a % fica só no rodapé do cartão.
    // v6.16: "o que você pede" pela abertura (a 1ª oferta que você manda); o
    // passo a passo dos degraus fica na dica embaixo das caixas.
    var nRec = melhor.degraus[0].rec.length;
    var pede = nRec === kq ?
      (kq === 1 ? 'pede o item dele' : 'pede os ' + kq + ' itens que ele oferece') :
      'pede só ' + nRec + ' dos ' + kq + ' itens que ele oferece';
    var semRobux = ad[5] && !melhor.robux ? ' Os Robux dele ficam de fora.' : '';
    var unica = melhor.degraus.length < 2 ? ' Só uma combinação sua cabe na faixa.' : '';
    var nota;
    if (melhor.tag === 'upgrade') {
      nota = 'Ele quer upgrade, então para você é downgrade: você dá 1 item e ' + pede + '.' + unica + semRobux;
    } else {
      nota = 'Ele quer downgrade, então para você é upgrade: você dá vários itens seus e ' + pede + '.' + unica + semRobux;
    }
    var mesmoS = [];
    melhor.degraus.forEach(function (g) {
      repetidos(g.dou, g.rec).forEach(function (n) { if (mesmoS.indexOf(n) < 0) mesmoS.push(n); });
    });
    return {
      modo: 'tag', tag: melhor.tag, ad: ad, dou: dou2, rec: rec2, robux: melhor.robux, td: td, tr: melhor.tr, tipo: tipo, v: v, pct: p,
      degraus: melhor.degraus, mesmo: mesmoS, nota: nota,
    };
  };

  return A;
}

// ---------- Código que roda DENTRO da página ----------
// D = dados do avaliador (TH_D), P = parâmetros do avaliador (TH_P),
// PA = parâmetros desta aba. Usa as funções injetadas pelo avaliador
// e criarAnalisador (injetado antes, no mesmo <script>).
function paginaAnuncios(D, P, PA) {
  var THUMBS = D.miniaturas || {};
  var ORDENS = { ganho: 1, recentes: 1, value: 1 };
  var NOMES_ORDEM = { ganho: 'Maior ganho', recentes: 'Recentes', value: 'Maior value' };
  // v6.8: filtro de forma, do SEU ponto de vista (mesmo texto da etiqueta da linha).
  var FORMAS = { todos: 'Todos', upgrade: 'Seu upgrade', downgrade: 'Seu downgrade' };

  var estado = {
    carregando: false, carregou: false, manual: false, res: null, timer: null,
    lista: [], mostrados: [], diag: null, pedidos: {},
    // formas = as três listas (todos, upgrade, downgrade); lista = a do filtro.
    formas: { todos: [], upgrade: [], downgrade: [] },
    // v7.4: o filtro "Um item" voltou. degrau = o degrau mostrado no anúncio
    // aberto dentro do Plano ("Serve agora", desenho da v7).
    // v7.7 (decisão do Rafael): os filtros SEMPRE começam no padrão (Todos,
    // Maior ganho, sem item); nada disso fica mais guardado no iPhone.
    // outros = a parte "Outros" da lista aberta (começa fechada).
    item: '', ordem: 'ganho', aberto: null, degrau: 0, forma: 'todos', outros: false,
    // v7.9 (AN-8): linhas a mais que o "Ver mais" mostrou (volta a 0 ao trocar filtro).
    extra: 0,
    // v7.8: sem repetidos (chaves = { adId: chave }, vezes = { adId: N }, unicos =
    // quantos sobram) e trades iguais agrupadas (grupos = as linhas de cada forma).
    chaves: {}, vezes: {}, unicos: 0, grupos: { todos: [], upgrade: [], downgrade: [] }, linhas: [],
  };

  function $(id) {
    return document.getElementById(id);
  }
  function esc(s) {
    var mapa = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return mapa[c];
    });
  }
  function dois(n) {
    return (n < 10 ? '0' : '') + n;
  }
  function hora(ms) {
    var d = new Date(ms);
    return dois(d.getHours()) + ':' + dois(d.getMinutes());
  }
  function haQuanto(ms) {
    var m = Math.max(0, Math.round((Date.now() - ms) / 60000));
    if (m < 1) return 'agora';
    if (m < 60) return 'há ' + m + ' min';
    return 'há ' + Math.floor(m / 60) + 'h' + (m % 60 ? dois(m % 60) : '');
  }
  function pctTxt(p) {
    return p == null ? '—' : fmtPctSinal(p);
  }

  // ---------- Seus itens disponíveis (sem hold e com dados no Rolimon's) ----------
  // v5.2: o inventário pode ser trocado pelo da conta 2 (window.thAnunciosConta).
  // v6.2: as regras (itens, combinações e análise) ficam em criarAnalisador (AN).
  // AN.meuId = dono do inventário (os anúncios dele ficam de fora); chaveConta =
  // '' na sua conta, '-c2' na outra (v7.7: o filtro "Um item" não fica mais guardado).
  var AN = criarAnalisador(D, P, PA);
  var chaveConta = '';
  // v6.20: itens desmarcados em "Meus itens" ({ assetId: 1 }), por conta (id do
  // dono do inventário). Item novo no inventário entra marcado.
  // v6.21: ficam num arquivo do iPhone (ponte 'meusitens'), porque o localStorage do
  // WebView não guarda depois de fechar o app; o widget lê o mesmo arquivo.
  var meusItens = PA.meusItens || {};
  function lerOcultos() {
    var r = {};
    var l = meusItens[String(AN.meuId)];
    if (Array.isArray(l)) l.forEach(function (id) { r[String(id)] = 1; });
    return r;
  }
  function gravarOcultos() {
    if (!AN.meuId) return;
    var ids = Object.keys(estado.ocultos);
    meusItens[String(AN.meuId)] = ids;
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = P.ponte + 'meusitens?u=' + AN.meuId + '&ids=' + ids.join(',') + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
  }
  estado.ocultos = lerOcultos();

  // ---------- v7.8: alvos, "já abri" e anúncios repetidos ----------
  // ALVOS = assetIds que o Rafael quer (dados/alvos.json). Trade com alvo no
  // RECEBO vai para a parte "Alvos", no topo, e ganha da régua de giro.
  // ABERTOS = { chaveDoAnuncio: ms } dos toques em "Abrir trade" (dados/abertos.json).
  var MIRA = PA.mira || '';
  var ALVOS = (PA.alvos || []).map(String);
  var ABERTOS = {};
  (function () {
    var lim = Date.now() - (PA.jaAbriDias || 4) * 86400000;
    var a = PA.abertos || {};
    for (var k in a) if (Number(a[k]) >= lim) ABERTOS[k] = Number(a[k]);
  })();
  // Chave de um anúncio: a pessoa (userId; sem ele, o username; sem os dois, o
  // id do anúncio) + itens oferecidos + Robux + itens pedidos + tags, sem ordem.
  // A mesma pessoa repostando o mesmo anúncio tem a mesma chave.
  function chaveAnuncio(ad) {
    var quem = ad[2] ? 'u' + ad[2] : ad[3] ? 'n' + String(ad[3]).toLowerCase() : 'a' + ad[0];
    function ord(l) { return (l || []).map(String).sort().join(','); }
    return [quem, ord(ad[4]), ad[5] || 0, ord(ad[6]), ord(ad[7])].join('|');
  }
  function ehAlvo(id) {
    return ALVOS.indexOf(String(id)) >= 0;
  }
  // Tem alvo no Recebo da abertura (o que aparece na linha)?
  function temAlvo(r) {
    return primeiro(r).rec.some(function (i) { return ehAlvo(i.id); });
  }
  function jaAbri(r) {
    return !!ABERTOS[estado.chaves[r.ad[0]] || chaveAnuncio(r.ad)];
  }
  function miraHtml(classe) {
    return '<span class="an-mira' + (classe ? ' ' + classe : '') + '" aria-label="alvo">' + MIRA + '</span>';
  }
  function gravarAlvos() {
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = P.ponte + 'alvos?ids=' + ALVOS.join(',') + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
  }
  // "Abrir trade": marca na página na hora e pede ao Scriptable, num pedido só,
  // para gravar a marca e DEPOIS abrir o Roblox (painel.js, atenderAbrirTrade).
  function abrirTrade(chave, userId) {
    ABERTOS[chave] = Date.now();
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = P.ponte + 'abrirtrade?u=' + encodeURIComponent(userId || '') + '&k=' + encodeURIComponent(chave) + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
  }
  // v7.9 (AN-6): "Desmarcar" tira a marca na hora e pede ao Scriptable para
  // apagar do arquivo (painel.js, atenderDesmarcarTrade).
  function chaveDe(r) {
    return estado.chaves[r.ad[0]] || chaveAnuncio(r.ad);
  }
  function desmarcarTrade(chave) {
    if (!chave) return;
    delete ABERTOS[chave];
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = P.ponte + 'desmarcartrade?k=' + encodeURIComponent(chave) + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
  }
  function desmarcarHtml(r) {
    return '<button type="button" class="an-desm" data-desm="' + esc(chaveDe(r)) + '">Desmarcar</button>';
  }

  function invAtual() {
    return chaveConta ? estado.invConta || [] : D.inventario;
  }
  function montarMeus(inv) {
    AN.montarMeus(inv, estado.ocultos);
    // O item salvo no filtro pode ter saído do inventário (ou entrado em hold).
    if (estado.item && !AN.porAsset[estado.item]) estado.item = '';
  }
  montarMeus(D.inventario);

  // v7.7 (D3): a aba mostra só a Abertura (o 1º degrau ou a oferta), então
  // "Maior ganho" e "Maior value" ordenam pela Abertura, que é o que aparece.
  function ordenar(lista) {
    var o = estado.ordem;
    lista.sort(function (x, y) {
      if (o === 'recentes') return (y.ad[1] || 0) - (x.ad[1] || 0);
      var gx = primeiro(x);
      var gy = primeiro(y);
      if (o === 'value') return gy.tr.value - gx.tr.value;
      return (gy.pct == null ? -1e9 : gy.pct) - (gx.pct == null ? -1e9 : gx.pct);
    });
  }

  // v7.8 (C · trades iguais): pessoas DIFERENTES cuja sugestão tem o Recebo e o
  // Dou iguais (na abertura, o que aparece na linha) viram uma linha só. A linha
  // fica no lugar do primeiro da ordem; as pessoas vão da mais recente para a
  // mais antiga. A mesma pessoa com outro anúncio de trade igual fica à parte.
  // Linha = { id, rs: [resultados], grupo, quando (ms do mais recente) }.
  function chaveTrade(r) {
    var g = primeiro(r);
    function ids(l) { return l.map(function (i) { return i.id; }).sort().join(','); }
    return ids(g.rec) + '|' + (g === r ? r.robux || 0 : 0) + '|' + ids(g.dou);
  }
  function pessoa(ad) {
    return ad[2] ? 'u' + ad[2] : 'n' + String(ad[3] || ad[0]).toLowerCase();
  }
  function agrupar(lista) {
    var porChave = {};
    var linhas = [];
    lista.forEach(function (r) {
      var k = chaveTrade(r);
      var L = porChave[k];
      if (L && !L.rs.some(function (x) { return pessoa(x.ad) === pessoa(r.ad); })) {
        L.rs.push(r);
        return;
      }
      L = { id: r.ad[0], rs: [r], grupo: false };
      if (!porChave[k]) porChave[k] = L;
      linhas.push(L);
    });
    linhas.forEach(function (L) {
      L.rs.sort(function (x, y) { return (y.ad[1] || 0) - (x.ad[1] || 0); });
      L.quando = L.rs[0].ad[1] || 0;
      if (L.rs.length > 1) {
        L.grupo = true;
        L.id = 'g|' + chaveTrade(L.rs[0]);
      }
    });
    return linhas;
  }
  function reagrupar() {
    ['todos', 'upgrade', 'downgrade'].forEach(function (f) { estado.grupos[f] = agrupar(estado.formas[f]); });
    estado.linhas = estado.grupos[estado.forma];
  }

  function processar() {
    var t0 = Date.now();
    // v7.8 (B · sem repetidos): a mesma pessoa com o mesmo anúncio (mesmos itens,
    // Robux, pedido e tags) conta UMA vez, a mais recente; vezes = quantas vezes
    // postou. O Plano e as notificações seguem com a lista inteira.
    var brutos = (estado.res && estado.res.lista) || [];
    var unicos = {};
    var ordemU = [];
    brutos.forEach(function (ad) {
      var k = chaveAnuncio(ad);
      var u = unicos[k];
      if (!u) {
        unicos[k] = { ad: ad, n: 1 };
        ordemU.push(k);
        return;
      }
      u.n++;
      if ((ad[1] || 0) > (u.ad[1] || 0)) u.ad = ad;
    });
    estado.chaves = {};
    estado.vezes = {};
    var lista = ordemU.map(function (k) {
      var u = unicos[k];
      estado.chaves[u.ad[0]] = k;
      estado.vezes[u.ad[0]] = u.n;
      return u.ad;
    });
    estado.unicos = lista.length;
    var saida = [];
    var descartes = {};
    var contTags = {};
    var pedidos = {};
    var foraDoFiltro = 0;
    var nItens = 0;
    var nRefeitos = 0;
    var formas = { todos: [], upgrade: [], downgrade: [] };
    function analisar(ad, forma) {
      try {
        return AN.analisar(ad, estado.item, forma);
      } catch (e) {
        return { descarte: 'erro na análise: ' + (e && e.message) };
      }
    }
    lista.forEach(function (ad) {
      (ad[7] || []).forEach(function (t) { contTags[t] = (contTags[t] || 0) + 1; });
      // Quantos anúncios pedem cada item seu (para a folha do filtro).
      if (!(AN.meuId && ad[2] === AN.meuId)) {
        var vistos = {};
        (ad[6] || []).forEach(function (id) {
          if (AN.porAsset[id] && !vistos[id]) {
            vistos[id] = true;
            pedidos[id] = (pedidos[id] || 0) + 1;
          }
        });
      }
      var r = analisar(ad, '');
      if (r.descarte) {
        if (r.filtro) foraDoFiltro++;
        else descartes[r.descarte] = (descartes[r.descarte] || 0) + 1;
        return;
      }
      if (r.modo === 'itens') nItens++;
      saida.push(r);
      // v6.8: listas dos filtros Upgrade/Downgrade. O resultado de "Todos" já
      // serve para a forma dele (r.tipo é do seu ponto de vista). Só o anúncio
      // com as DUAS tags é analisado de novo, montando a outra forma.
      if (formas[r.tipo]) formas[r.tipo].push(r);
      var tags = ad[7] || [];
      if (r.modo === 'tag' && tags.indexOf('upgrade') >= 0 && tags.indexOf('downgrade') >= 0) {
        var outra = r.tipo === 'upgrade' ? 'downgrade' : 'upgrade';
        var r2 = analisar(ad, outra);
        if (!r2.descarte && r2.tipo === outra) {
          formas[outra].push(r2);
          nRefeitos++;
        }
      }
    });
    formas.todos = saida;
    ['todos', 'upgrade', 'downgrade'].forEach(function (f) { ordenar(formas[f]); });
    estado.formas = formas;
    estado.lista = formas[estado.forma];
    reagrupar();
    estado.pedidos = pedidos;
    estado.diag = {
      repetidos: brutos.length - lista.length,
      descartes: descartes, contTags: contTags, ms: Date.now() - t0, analisados: lista.length,
      nItens: nItens, nTags: saida.length - nItens, foraDoFiltro: foraDoFiltro, nRefeitos: nRefeitos,
    };
    desenhar();
  }

  // ---------- v6.17/v6.18: aba Plano ----------
  // A estratégia do Rafael com vários itens: DOWNGRADE em um item seu (dar 1 e
  // receber 2–3 médios) e UPGRADE no resto (2 a 4 dos outros por 1), sem item
  // repetido nas duas trades. v6.18: virou a aba "Plano" (protótipo aprovado):
  // resumo, próximo degrau (o plano combinado, Subir e Descer, com metas em
  // números, o anúncio que serve agora e alvos do catálogo) e a escadinha.
  // Só calcula depois que a aba é aberta (plano.ativo), em partes (setTimeout).
  var plano = {
    // v7.0: passo = o passo mostrado ('comb', 'subir', 'descer' ou 'esc').
    ativo: false, lista: [], idx: 0, aberto: null, timer: null, chave: undefined, meus: null, passo: '',
    pronto: false, subir: null, descer: null, alvosSubir: [], alvosDescer: [],
  };
  function nivelDe(r) {
    return r && r.v && r.v.nivel != null ? r.v.nivel : -2;
  }
  function degrausDe(r) {
    return r.degraus && r.degraus.length ? r.degraus : [r];
  }
  // a é melhor que b? Veredito do 2º degrau; no upgrade do resto, depois o que
  // usa mais itens seus; por fim o maior ganho.
  function melhorPerna(a, b, contarItens) {
    if (!b) return true;
    if (nivelDe(a) !== nivelDe(b)) return nivelDe(a) > nivelDe(b);
    var na = primeiro(a).dou.length;
    var nb = primeiro(b).dou.length;
    if (contarItens && na !== nb) return na > nb;
    return (a.pct == null ? -1e9 : a.pct) > (b.pct == null ? -1e9 : b.pct);
  }
  function analisarPlano(ad, fixo, forma, op) {
    try {
      return AN.analisar(ad, fixo, forma, op);
    } catch (e) {
      return { descarte: 'erro' };
    }
  }
  // Seus itens que podem entrar (fora de hold, com value ou RAP), do maior.
  function livres() {
    return AN.meusOrdenados.filter(function (i) { return i.vb > 0; });
  }
  function somaVb(l) {
    var s = 0;
    l.forEach(function (i) { s += i.vb; });
    return s;
  }
  // Anúncios que podem servir (o analisar decide o resto). Downgrade: pede 1
  // item seu, ou só tags com "upgrade". Upgrade: pede 2+ itens seus, ou só
  // tags com "downgrade". Sem anúncios buscados, nenhum.
  function anunciosDoPlano() {
    var r = { down: [], up: [] };
    if (!estado.carregou) return r;
    ((estado.res && estado.res.lista) || []).forEach(function (ad) {
      if (AN.meuId && ad[2] === AN.meuId) return;
      var tags = ad[7] || [];
      var ped = ad[6] || [];
      var meusPed = ped.length > 0 && ped.every(function (id) { return AN.porAsset[id]; });
      if (ped.length ? meusPed && ped.length === 1 : tags.indexOf('upgrade') >= 0) r.down.push(ad);
      if (ped.length ? meusPed && ped.length >= 2 : tags.indexOf('downgrade') >= 0) r.up.push(ad);
    });
    return r;
  }
  // Melhor downgrade de X: o seu lado tem só 1 item em todos os degraus.
  function melhorDown(X, ads) {
    var down = null;
    ads.down.forEach(function (ad) {
      var r = analisarPlano(ad, X.id, 'downgrade');
      if (r.descarte || r.tipo !== 'downgrade') return;
      if (degrausDe(r).some(function (g) { return g.dou.length !== 1; })) return;
      if (melhorPerna(r, down, false)) down = r;
    });
    return down;
  }
  // Melhor upgrade sem as cópias de excl (prefere usar mais itens), fora do
  // anúncio "evitar" (o do downgrade do mesmo plano).
  function melhorUp(excl, ads, evitar) {
    var up = null;
    var op = { excluir: excl, mais: true };
    ads.up.forEach(function (ad) {
      if (evitar && ad[0] === evitar) return;
      var r = analisarPlano(ad, '', 'upgrade', op);
      if (r.descarte || r.tipo !== 'upgrade') return;
      if (degrausDe(r).some(function (g) { return g.dou.some(function (i) { return excl[i.uaid]; }); })) return;
      if (melhorPerna(r, up, true)) up = r;
    });
    return up;
  }
  // Metas em números (as faixas dos degraus) para as trades sem anúncio.
  function metaDescer(X) {
    return { de: X.vb * (1 + PA.downMin / 100), ate: X.vb * (1 + PA.downAbertura / 100) };
  }
  function metaSubir(dou) {
    var s = somaVb(dou);
    return { dou: dou, soma: s, de: s * (1 - PA.upTeto / 100), ate: s * (1 - PA.upAbertura / 100) };
  }
  function montarPlano(X, meus, ads, downs) {
    // 1. Downgrade de X.
    var down = melhorDown(X, ads);
    downs[X.uaid] = down;
    var excl = {};
    if (down) degrausDe(down).forEach(function (g) { g.dou.forEach(function (i) { excl[i.uaid] = 1; }); });
    else excl[X.uaid] = 1;
    var resto = meus.filter(function (i) { return !excl[i.uaid]; });
    if (resto.length < 2) return null;
    // 2. Upgrade do resto, noutro anúncio.
    var up = melhorUp(excl, ads, down && down.ad[0]);
    if (!down && !up) return null;
    var p = { x: down ? down.dou[0] : X, down: down, up: up, reais: (down ? 1 : 0) + (up ? 1 : 0) };
    if (!down) p.metaDown = metaDescer(X);
    if (!up) p.metaUp = metaSubir(resto.slice(0, P.maxItens));
    return p;
  }
  // Sem anúncio para nenhuma das trades: o plano só com metas (o maior desce).
  function planoSoMetas(meus) {
    var X = meus[0];
    return { x: X, down: null, up: null, reais: 0, metaDown: metaDescer(X), metaUp: metaSubir(meus.slice(1, 1 + P.maxItens)) };
  }
  // Itens do catálogo para mirar: value entre lo e hi, demanda Normal ou melhor,
  // sem projected nem hyped, tendência que não cai e RAP sem subir demais em
  // 24h. Ordem: maior demanda, depois o mais perto do meio da faixa.
  function alvosCatalogo(lo, hi, evitar) {
    var C = D.catalogo;
    var meio = (lo + hi) / 2;
    var l = [];
    for (var id in C) {
      var c = C[id];
      var v = c[3];
      if (!(v > 0) || v < lo || v > hi || evitar[id]) continue;
      if (!(c[4] >= 2) || c[5] === 0 || (c[6] & 3)) continue;
      if (c[7] != null && c[7] >= P.alertaRap24) continue;
      l.push({ id: id, dem: c[4], d: Math.abs(v - meio) });
    }
    l.sort(function (a, b) { return b.dem - a.dem || a.d - b.d; });
    return l.slice(0, PA.planoAlvos).map(function (x) { return itemDoCatalogo(C, x.id); });
  }
  // Primeiro os planos com as duas trades reais; depois o veredito das duas e o
  // ganho. Plano com uma trade real só: no máximo um por anúncio.
  function escolherPlanos(l) {
    function soma(p) { return (p.down ? p.down.pct || 0 : 0) + (p.up ? p.up.pct || 0 : 0); }
    l.sort(function (a, b) {
      if (a.reais !== b.reais) return b.reais - a.reais;
      var na = nivelDe(a.down) + nivelDe(a.up);
      var nb = nivelDe(b.down) + nivelDe(b.up);
      if (na !== nb) return nb - na;
      return soma(b) - soma(a);
    });
    var saida = [];
    var usados = {};
    l.forEach(function (p) {
      if (saida.length >= PA.planoMax) return;
      if (p.reais < 2) {
        var id = (p.down || p.up).ad[0];
        if (usados[id]) return;
        usados[id] = 1;
      }
      saida.push(p);
    });
    return saida;
  }
  function iniciarPlanos() {
    // Só depois que a aba Plano foi aberta (o cálculo pesa um pouco).
    if (!plano.ativo) return;
    // Mesmos anúncios e mesmo inventário: já está calculado (ou calculando).
    if (plano.chave === estado.res && plano.meus === AN.meus) return;
    clearTimeout(plano.timer);
    var chave = estado.res;
    var inv = AN.meus;
    plano.chave = chave;
    plano.meus = inv;
    plano.lista = [];
    plano.idx = 0;
    plano.aberto = null;
    plano.subir = null;
    plano.descer = null;
    plano.pronto = false;
    var meus = livres();
    // Alvos do catálogo (não dependem dos anúncios). Subir: 1 item na faixa do
    // upgrade dos seus até 4 maiores. Descer: médios (acima de um add) que,
    // em 2 ou 3, somam a faixa do downgrade do seu maior item.
    var dou = meus.slice(0, P.maxItens);
    plano.alvosSubir = [];
    plano.alvosDescer = [];
    if (dou.length >= 2) {
      var ms = metaSubir(dou);
      var ev = {};
      dou.forEach(function (i) { ev[i.id] = 1; });
      plano.alvosSubir = alvosCatalogo(ms.de, ms.ate, ev);
    }
    if (meus.length) {
      var md = metaDescer(meus[0]);
      var evd = {};
      evd[meus[0].id] = 1;
      plano.alvosDescer = alvosCatalogo(Math.max(PA.addMax, md.de / 3), md.ate / 2, evd);
    }
    // Anúncios: um passo por vez (cada item seu do plano combinado, depois o
    // Descer do maior e o Subir dos 4 maiores).
    var ads = anunciosDoPlano();
    var tarefas = [];
    var achados = [];
    var downs = {};
    if (estado.carregou) {
      if (meus.length >= 3) {
        var porId = {};
        var nCand = 0;
        meus.forEach(function (X) {
          if (porId[X.id] || nCand >= PA.planoItens) return;
          porId[X.id] = 1;
          nCand++;
          tarefas.push(function () {
            var p = montarPlano(X, meus, ads, downs);
            if (p) achados.push(p);
          });
        });
      }
      if (meus.length >= 1) {
        tarefas.push(function () {
          plano.descer = meus[0].uaid in downs ? downs[meus[0].uaid] : melhorDown(meus[0], ads);
        });
      }
      if (meus.length >= 2) {
        tarefas.push(function () {
          var excl = {};
          meus.forEach(function (i) { if (dou.indexOf(i) < 0) excl[i.uaid] = 1; });
          plano.subir = melhorUp(excl, ads, null);
        });
      }
    }
    var k = 0;
    function passo() {
      // Chegaram anúncios novos ou trocou a conta: outro cálculo assume.
      if (plano.chave !== chave || plano.meus !== inv) return;
      if (k < tarefas.length) {
        tarefas[k++]();
        plano.timer = setTimeout(passo, 0);
        return;
      }
      plano.lista = escolherPlanos(achados);
      plano.pronto = estado.carregou;
      desenharPlano();
      pedirMiniaturas(idsPlano());
    }
    desenharPlano();
    pedirMiniaturas(idsPlano());
    plano.timer = setTimeout(passo, 30);
  }
  // Itens da aba Plano (miniaturas).
  function idsPlano() {
    var ids = [];
    if (!plano.ativo) return ids;
    function add(r) {
      if (r) itensDe(r).forEach(function (i) { ids.push(i.id); });
    }
    livres().forEach(function (i) { ids.push(i.id); });
    plano.lista.forEach(function (p) { add(p.down); add(p.up); });
    add(plano.subir);
    add(plano.descer);
    plano.alvosSubir.concat(plano.alvosDescer).forEach(function (i) { ids.push(i.id); });
    return ids;
  }
  // A trade aberta na aba Plano (para pedir as vendas dos itens dela).
  function pernaAberta() {
    var a = plano.aberto;
    if (!a) return null;
    if (a === 's') return plano.subir;
    if (a === 'd') return plano.descer;
    var p = plano.lista[plano.idx];
    if (!p) return null;
    return a === 'c1' ? p.down : a === 'c2' ? p.up : null;
  }

  // ---------- Desenho ----------
  // v7.9: Baixa e Terrível em vermelho (o laranja ficou só para risco e hold).
  function corDem(d) {
    return d === 0 || d === 1 ? 'neg' : d >= 3 ? 'pos' : '';
  }
  function miniatura(id) {
    return THUMBS[id] ? '<img class="thumb" src="' + esc(THUMBS[id]) + '" alt="">' : '<span class="thumb"></span>';
  }
  // ---------- v6.13: vendas/dia (selo de giro e itens do cartão aberto) ----------
  // As vendas vêm da mesma fila do Inventário e do Avaliar (PONTE + 'linhas?ids=',
  // que fura a fila; até 2 × MAX_ITENS_POR_LADO ids por pedido). LN = as linhas
  // guardadas no iPhone (D.linhas) mais as que chegam por window.thAoReceberLinhasAn.
  var LN = {};
  (function () { var l = D.linhas || {}; for (var id in l) LN[id] = l[id]; })();
  var vendasAn = { pedidosPor: {}, pendentes: {}, timer: null, redesenho: null, ate: 0 };
  function nivelVendas(v) {
    var n = 0;
    (P.demVendas || []).forEach(function (l) { if (v >= l) n++; });
    return n;
  }
  function principal(itens) {
    var m = null;
    itens.forEach(function (i) { if (!m || valorEfetivo(i) > valorEfetivo(m)) m = i; });
    return m;
  }
  // v6.16: a linha fechada mostra a abertura (o 1º degrau); sem degraus, a oferta.
  // (v7.7: o selo "gira/parado" saiu; cada item mostra o próprio giro.)
  function primeiro(r) {
    return r.degraus && r.degraus.length ? r.degraus[0] : r;
  }
  // Todos os itens do anúncio (todos os degraus), sem repetir o mesmo objeto.
  function itensDe(r) {
    var l = [];
    (r.degraus && r.degraus.length ? r.degraus : [r]).forEach(function (g) {
      g.rec.concat(g.dou).forEach(function (i) { if (l.indexOf(i) < 0) l.push(i); });
    });
    return l;
  }
  // ---------- v7.7: giro (régua de 3 cores), risco e as partes da lista ----------
  // Vendas por dia guardadas de um item (null = ainda não chegaram).
  function vendasDe(i) {
    var ln = LN[i.id];
    return ln && ln.v != null ? ln.v : null;
  }
  // Cor do giro pela régua do Rafael (vendas/dia × value base): 'pos' verde,
  // 'neg' vermelho, 'cin' cinza; 'esp' = buscando; '' = sem vendas.
  // v7.9: a conta é a giroCor (cartao.js, injetada pelo avaliador), a mesma do
  // Perfil, do Avaliar e da tela do item.
  function corGiro(i) {
    var v = vendasDe(i);
    if (v == null) return vendasAn.pendentes[i.id] ? 'esp' : '';
    return giroCor(v, valorEfetivo(i), PA.giro) || '';
  }
  // Classe de texto: verde, vermelho ou nada (cinza = cor normal).
  function classeVendas(i) {
    var c = corGiro(i);
    return c === 'pos' || c === 'neg' ? c : '';
  }
  // Texto curto do giro embaixo da foto: "2,6/d", "…" buscando, "—" sem vendas.
  function giroCurto(i) {
    var ln = LN[i.id];
    if (ln && ln.v != null && ln.tv) return String(ln.tv).replace('/dia', '/d');
    return vendasAn.pendentes[i.id] ? '…' : '—';
  }
  // Item do Recebo: 'neg' (vermelho), 'ok' (verde ou cinza) ou 'sem' (sem vendas).
  // Enquanto as vendas não chegam, demanda Baixa/Terrível do Rolimon's já conta
  // como vermelho (decisão do Rafael); quando chegam, as vendas decidem.
  function giroRec(i) {
    var c = corGiro(i);
    if (c === 'neg') return 'neg';
    if (c === 'pos' || c === 'cin') return 'ok';
    if (i.dem >= 0 && i.dem <= PA.giro.demVermelha) return 'neg';
    return 'sem';
  }
  // Parte da lista: 'outros' = algum item do RECEBO vermelho (em qualquer
  // degrau; o Dou não conta); 'busca' = algum item do Recebo ainda sem vendas;
  // 'bons' = o resto.
  function parteDe(r) {
    var sem = false;
    var vistos = [];
    var ds = degrausDe(r);
    for (var k = 0; k < ds.length; k++) {
      for (var j = 0; j < ds[k].rec.length; j++) {
        var i = ds[k].rec[j];
        if (vistos.indexOf(i) >= 0) continue;
        vistos.push(i);
        var e = giroRec(i);
        if (e === 'neg') return 'outros';
        if (e === 'sem') sem = true;
      }
    }
    return sem ? 'busca' : 'bons';
  }
  // Sinal de risco (precisa do Best guardado; sem Best, sem sinal).
  // Dou: Best acima do RAP (o RAP deve subir: você daria um item que valoriza).
  // Recebo: value PA.giro.riscoPct% ou mais acima do maior entre RAP e Best.
  function risco(i, lado) {
    var ln = LN[i.id];
    var b = ln && ln.b > 0 ? ln.b : null;
    if (b == null) return null;
    if (lado === 'dou') return i.rap > 0 && b > i.rap ? { s: '↑', t: 'Best acima do RAP: o RAP deve subir' } : null;
    if (i.value != null && i.value >= (1 + PA.giro.riscoPct / 100) * Math.max(i.rap || 0, b)) {
      return { s: '↓', t: 'Value bem acima do RAP e do Best: pode cair' };
    }
    return null;
  }
  // Foto com o sinal de risco no canto (laranja).
  // v7.8: item-alvo do Recebo ganha a mira no canto esquerdo.
  // v7.9 (AN-2): semRisco = sem a bolinha (o cartão aberto diz com palavra).
  function fotoRisco(i, lado, semRisco) {
    var rk = semRisco ? null : risco(i, lado);
    return '<span class="an-ft">' + miniatura(i.id) +
      (lado === 'rec' && ehAlvo(i.id) ? miraHtml('na-foto') : '') +
      (rk ? '<i class="an-rk" title="' + esc(rk.t) + '" aria-label="' + esc(rk.t) + '">' + rk.s + '</i>' : '') + '</span>';
  }
  // Pede as vendas que faltam (v7.7: TODOS os itens do Recebo, em todos os
  // degraus, e os do Dou da Abertura de cada anúncio mostrado, na ordem da
  // lista) e os itens do cartão aberto. Uma vez por item em cada abertura do painel.
  function pedirVendasAn() {
    var ids = [];
    function quer(i) {
      if (!i || !i.id || vendasAn.pedidosPor[i.id] || ids.indexOf(i.id) >= 0) return;
      var ln = LN[i.id];
      if (ln && ln.v != null) return;
      ids.push(i.id);
    }
    var aberto = null;
    estado.mostrados.forEach(function (r) {
      if (estado.aberto === r.ad[0]) aberto = r;
      degrausDe(r).forEach(function (g) { g.rec.forEach(quer); });
      primeiro(r).dou.forEach(quer);
    });
    // v6.17: a trade aberta no Plano também conta como cartão aberto.
    if (!aberto) aberto = pernaAberta();
    // Os do cartão aberto vão primeiro.
    if (aberto) {
      var antes = ids;
      ids = [];
      itensDe(aberto).forEach(quer);
      antes.forEach(function (id) { if (ids.indexOf(id) < 0) ids.push(id); });
    }
    if (!ids.length) return;
    ids.forEach(function (id) { vendasAn.pedidosPor[id] = 1; vendasAn.pendentes[id] = 1; });
    // Cada pedido vai para a frente da fila: manda os pacotes do último para o
    // primeiro, para o primeiro pacote ser buscado primeiro.
    var tam = Math.max(1, (P.maxItens || 4) * 2);
    var pacotes = [];
    for (var k = 0; k < ids.length; k += tam) pacotes.push(ids.slice(k, k + tam));
    pacotes.reverse().forEach(function (p, n) {
      setTimeout(function () {
        var f = document.createElement('iframe');
        f.style.display = 'none';
        f.src = P.ponte + 'linhas?ids=' + p.join(',') + '&t=' + Date.now() + n;
        document.body.appendChild(f);
        setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
      }, n * 400);
    });
    // Sem resposta (Scriptable ocupado ou fechado): tira os "…" depois de 4 min
    // (v7.7: mais 3 s por item pedido, porque agora são muitos itens).
    vendasAn.ate = Math.max(vendasAn.ate || 0, Date.now() + 240000 + ids.length * 3000);
    clearTimeout(vendasAn.timer);
    vendasAn.timer = setTimeout(function () {
      vendasAn.pendentes = {};
      vendasAn.ate = 0;
      if (estado.carregou) desenharLista();
    }, vendasAn.ate - Date.now());
  }
  window.thAoReceberLinhasAn = function (mapa) {
    var mexeu = false;
    for (var id in mapa) {
      if (mapa[id]) { LN[id] = mapa[id]; mexeu = true; }
      if (vendasAn.pendentes[id]) { delete vendasAn.pendentes[id]; mexeu = true; }
    }
    if (!mexeu) return;
    // v7.8: a tela Alvos usa as vendas mesmo sem os anúncios buscados.
    if (!estado.carregou) {
      if (alvosAberta()) desenharAlvos();
      return;
    }
    // Várias respostas seguidas = um redesenho só.
    clearTimeout(vendasAn.redesenho);
    vendasAn.redesenho = setTimeout(function () {
      desenharLista();
      desenharPlano();
      if (alvosAberta()) desenharAlvos();
    }, 300);
  };
  function faixaPctAn(l) {
    function c(p) { return String(Math.round(p * 10) / 10).replace('.', ','); }
    return (l[0] === l[1] ? c(l[0]) : c(l[0]) + '–' + c(l[1])) + '%';
  }
  // v7.7 (protótipo C1): item do cartão aberto, uma linha da largura toda (como
  // o Avaliar novo): foto (com o sinal de risco), nome, "vendas/dia · demanda"
  // embaixo (vendas na cor da régua) e, à direita, RAP (lilás), Value ("—" sem
  // value) e Best ("—" sem Best guardado). O OP saiu (fica só na tela do item).
  // O toque abre a tela do item (cartao.js), que tem o "Ver no Rolimon's".
  function itemCartao(i, lado) {
    var s = [];
    var ln = LN[i.id];
    var c = corGiro(i);
    if (ln && ln.v != null && ln.tv) s.push('<span class="an-gt ' + c + '">' + esc(ln.tv) + '</span>');
    else if (c === 'esp') s.push('…/dia');
    if (i.dem >= 0) s.push('<span class="' + corDem(i.dem) + '">' + esc(P.demandaCurta[i.dem]) + '</span>');
    // v7.9 (AN-2): no cartão aberto, o risco vem com palavra (a seta igual à da
    // bolinha da lista, para ligar uma coisa à outra).
    var rk = risco(i, lado);
    if (rk) s.push('<span class="an-rkw">' + (lado === 'dou' ? '↑ valoriza' : '↓ pode cair') + '</span>');
    var b = ln && ln.b > 0 ? ln.b : null;
    return (
      '<button type="button" class="an-ci" data-item="' + esc(i.id) + '" data-nome="' + esc(i.nome) + '">' + fotoRisco(i, lado, true) +
      '<span class="t"><span class="nm">' + esc(i.nome) + '</span>' + (s.length ? '<small>' + s.join(' · ') + '</small>' : '') + '</span>' +
      '<span class="n"><span><i>RAP</i><b class="r">' + fmtNum(i.rap) + '</b></span>' +
      '<span><i>Value</i>' + (i.value != null ? '<b>' + fmtNum(i.value) + '</b>' : '<b class="sem">—</b>') + '</span>' +
      '<span><i>Best</i>' + (b != null ? '<b>' + fmtNum(b) + '</b>' : '<b class="sem">—</b>') + '</span></span></button>'
    );
  }
  // Mudanças de 24h que a lista já tem (sem busca extra), no fim da tela do item.
  function mudancas24(i) {
    var m = [];
    if (i && i.rap24) m.push(['RAP ' + fmtPctSinal(i.rap24) + ' em 24h', i.rap24 > 0 ? 'pos' : 'neg']);
    if (i && i.val24) m.push(['Value ' + fmtPctSinal(i.val24) + ' em 24h', i.val24 > 0 ? 'pos' : 'neg']);
    return m;
  }
  function abrirItem(b) {
    var id = b.getAttribute('data-item');
    if (!id || !window.thItem) return;
    window.thItem.abrir({
      id: id,
      nome: b.getAttribute('data-nome'),
      thumb: THUMBS[id] || null,
      mudancas: mudancas24(itemDoCatalogo(D.catalogo, id)),
      tituloMud: 'Mudanças em 24h',
    });
  }
  // v7.7: um lado do cartão aberto (Recebo ou Dou), sem a linha Total (o total
  // já está na linha). Robux recebidos entram como uma linha, já sem a taxa.
  // v7.9 (AN-4): sug = Dou montado pelo app: o cabeçalho ganha "sugerido" (com o
  // mesmo tracejado do Dou da lista).
  function ladoCartao(lado, rotulo, itens, robux, sug) {
    var h = '<div class="an-cl"><div class="an-cl-h">' + rotulo + (sug ? '<span class="an-sugw">sugerido</span>' : '') + '</div>';
    h += itens.map(function (i) { return itemCartao(i, lado); }).join('');
    if (robux) {
      var liquido = Math.floor(robux * (1 - P.taxaRobux));
      h += '<div class="an-ci"><span class="an-ft"><span class="thumb an-rbx2">R$</span></span>' +
        '<span class="t"><span class="nm">+ ' + fmtNum(robux) + ' Robux</span><small>já sem a taxa de ' + Math.round(P.taxaRobux * 100) + '%</small></span>' +
        '<span class="n"><span><i>Líquido</i><b>' + fmtNum(liquido) + '</b></span></span></div>';
    }
    return h + '</div>';
  }
  // Miniaturas pequenas de um lado (v7.7: só as linhas da aba Plano usam).
  function grupo(itens, robux, classe) {
    return (
      '<span class="an-grp ' + classe + '">' +
      itens.map(function (i) { return miniatura(i.id); }).join('') +
      (robux ? '<span class="an-rbx">R$</span>' : '') + '</span>'
    );
  }
  // v6.16.1: sugestão com uma combinação só: o 2º degrau vira o LIMITE em
  // número (Rafael). Seu upgrade: o máximo de value que você dá (teto);
  // seu downgrade: o mínimo que você aceita receber. Sem a caixa quando a
  // oferta já está a menos de PA.degrauDist pontos do limite.
  function limite(r) {
    if (r.modo !== 'tag' || r.pct == null) return null;
    if (r.tipo === 'upgrade' && r.tr.value > 0 && r.pct + PA.upTeto >= PA.degrauDist) {
      return { nome: 'Teto', pct: -PA.upTeto, txt: 'dê no máximo ' + fmtNum(Math.floor(r.tr.value / (1 - PA.upTeto / 100))) + ' de value' };
    }
    if (r.tipo === 'downgrade' && r.td.value > 0 && r.pct - PA.downMin >= PA.degrauDist) {
      return { nome: 'Mínimo', pct: PA.downMin, txt: 'aceite a partir de ' + fmtNum(Math.ceil(r.td.value * (1 + PA.downMin / 100))) + ' de value' };
    }
    return null;
  }
  // v7.7 (protótipo final C1 + D3): cartão aberto da aba Anúncios. Mostra SÓ a
  // Abertura (o 1º degrau ou a oferta): aviso curto do mesmo item, Recebo e Dou
  // com um item por linha, a caixa da Abertura (%, R$ e veredito) e o botão
  // largo "Abrir trade". Saíram: a nota, o OP de cada item, "Ver jogador", a
  // dica em texto, as linhas de Total e o Teto/Mínimo (que continua calculado:
  // a aba Plano usa no anuncioAberto/caixasDegraus).
  function detalhe(r) {
    var ad = r.ad;
    var g = primeiro(r);
    var robux = g === r ? r.robux : 0;
    var h = '<div class="an-cd">';
    // O mesmo item dos dois lados, na Abertura.
    var noRec = {};
    g.rec.forEach(function (i) { noRec[i.id] = 1; });
    var mesmo = [];
    g.dou.forEach(function (i) { if (noRec[i.id] && mesmo.indexOf(i.nome) < 0) mesmo.push(i.nome); });
    if (mesmo.length) h += '<p class="an-aviso">Tem <b>' + esc(mesmo.join(', ')) + '</b> dos dois lados.</p>';
    h += ladoCartao('rec', 'Recebo', g.rec, robux);
    h += ladoCartao('dou', 'Dou', g.dou, 0, r.modo === 'tag');
    var dl = g.tr.value - g.td.value;
    // v7.9 (AN-5): a diferença é de value (R$ fica só para Robux de verdade).
    h += '<div class="an-of" data-cor="' + corVeredito(g.v) + '"><small>Oferta</small>' +
      '<span class="l"><b>' + pctTxt(g.pct) + '</b><em>' + (dl > 0 ? '+' : '') + fmtNum(dl) + ' de value</em></span>' +
      '<span class="vd">' + esc(g.v ? g.v.titulo : '') + '</span></div>';
    // v7.9 (AN-6): já aberto: o selo e o "Desmarcar" logo acima do botão.
    if (jaAbri(r)) h += '<div class="an-jaw"><span><span class="an-ja">já abri</span></span>' + desmarcarHtml(r) + '</div>';
    h += botaoTrade(r, '');
    return h + '</div>';
  }
  // v7.8: "Abrir trade" com a chave do anúncio (o toque marca "já abri" por
  // PA.jaAbriDias dias; ver abrirTrade). O href fica para o caso de a página não
  // pegar o toque.
  function botaoTrade(r, classe) {
    var ad = r.ad;
    return '<a class="btn an-trade' + (classe ? ' ' + classe : '') + '" href="https://www.roblox.com/users/' + ad[2] + '/trade"' +
      ' data-abrir="' + esc(estado.chaves[ad[0]] || chaveAnuncio(ad)) + '" data-u="' + esc(ad[2]) + '">Abrir trade</a>';
  }
  // v7.8 (G1): sublista do grupo, no lugar do cartão: cada pessoa (nome e há
  // quanto tempo, com "já abri" se já abriu) e o próprio "Abrir trade".
  // v7.9.4 (G1): antes das pessoas, a tabela dos itens (Recebo e Dou, uma linha
  // por item, o toque abre a tela do item); o bloquinho da linha some ao abrir.
  function sublista(L) {
    var r0 = L.rs[0];
    var g = primeiro(r0);
    var robux = g === r0 ? r0.robux : 0;
    var itens = '<div class="an-gi">' + ladoCartao('rec', 'Recebo', g.rec, robux) + ladoCartao('dou', 'Dou', g.dou, 0, r0.modo === 'tag') + '</div>';
    return '<div class="an-cd">' + itens + '<div class="an-cl">' + L.rs.map(function (r) {
      var ad = r.ad;
      var n = estado.vezes[ad[0]] || 1;
      return '<div class="an-sp"><span class="t"><b>' + esc(ad[3] || 'Jogador ' + ad[2]) + '</b>' +
        '<small>' + (n > 1 ? 'postou ' + n + '× · ' : '') + haQuanto(ad[1]) + (jaAbri(r) ? '<span class="an-ja">já abri</span>' + desmarcarHtml(r) : '') + '</small></span>' +
        botaoTrade(r, 'an-mini') + '</div>';
    }).join('') + '</div></div>';
  }
  // Etiqueta da linha: a forma da trade do SEU ponto de vista (a tag do dono fica
  // na nota do cartão). Azul = pede seus itens; cinza = combinação sugerida.
  // v7.4: texto da v6.21 ("seu upgrade"); a cor roxa/laranja fica só no Plano.
  function etiqueta(r) {
    if (!r.rec.length) return 'por Robux';
    if (r.tipo === 'upgrade') return 'seu upgrade';
    if (r.tipo === 'downgrade') return 'seu downgrade';
    return 'sidegrade';
  }
  function etiquetaHtml(r) {
    var c = r.tipo === 'upgrade' ? 'f-up' : r.tipo === 'downgrade' ? 'f-down' : '';
    return '<span class="' + c + '">' + esc(etiqueta(r)) + '</span>';
  }
  // Linha curta: jogador, etiqueta do tipo, tempo, miniaturas dos dois lados e a %.
  // O toque abre/fecha o cartão completo logo abaixo.
  // v6.16: com dois degraus, a linha mostra a faixa em números inteiros
  // ("-2 a -8%"); o veredito ao lado é o do teto/mínimo (r.v).
  // v7.7: só a aba Plano usa (a aba Anúncios mostra só a Abertura).
  function pctLinha(r) {
    var d = r.degraus;
    if (!d || d.length < 2) return pctTxt(r.pct);
    function n(p) {
      var x = Math.round(p);
      return (x > 0 ? '+' : '') + (x === 0 ? 0 : x);
    }
    return n(d[0].pct) + ' a ' + n(d[1].pct) + '%';
  }
  // v7.7 (protótipo final L3 + D3): linha fechada. Em cima, o jogador (com a
  // etiqueta da forma e o tempo embaixo), a % e o veredito da ABERTURA e o ›.
  // Embaixo, Recebo | Dou lado a lado, cada um com o total no topo e as fotos
  // de 34 px com as vendas/dia embaixo (cor da régua) e o sinal de risco.
  // O Dou da sugestão continua tracejado. O toque abre o cartão logo abaixo.
  function ladoL3(lado, rotulo, itens, robux, total, sug) {
    var fotos = itens.map(function (i) {
      return '<span class="an-l3-it">' + fotoRisco(i, lado) +
        '<span class="an-gv ' + (corGiro(i) || 'sem') + '">' + esc(giroCurto(i)) + '</span></span>';
    }).join('');
    if (robux) fotos += '<span class="an-l3-it"><span class="an-ft"><span class="thumb an-rbx2">R$</span></span></span>';
    return '<span class="an-l3-c ' + lado + (sug ? ' sug' : '') + '"><span class="an-l3-h"><small>' + rotulo + '</small>' +
      '<b>' + fmtNum(total.value) + '</b></span><span class="an-l3-f">' + fotos + '</span></span>';
  }
  // v7.8: L = linha de agrupar() (uma pessoa ou um grupo de trades iguais).
  // Grupo: "N pessoas" no lugar do nome e a sublista no lugar do cartão.
  // Alvo no Recebo: a mira antes do nome. "já abri" ao lado do nome (A2: a linha
  // fica apagada; no grupo, só quando todas as pessoas foram abertas).
  // "postou N×" antes do tempo quando a pessoa repostou o mesmo anúncio.
  // v7.9.4: faixa do veredito (ícone de selo) e bonequinhos do grupo (até 4,
  // cores diferentes, sobrepostos, sem contador).
  var ICO_VD = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16.5 9.5"/></svg>';
  var CORES_AV = [['#3ff2e0', '#0b3b40'], ['#9cc8ff', '#14315c'], ['#ff9cc6', '#5a1734'], ['#ffd27a', '#4a3410']];
  function bonequinhos(n) {
    var h = '';
    for (var k = 0; k < Math.min(4, n); k++) {
      var c = CORES_AV[k];
      h += '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="' + c[0] + '"/>' +
        '<rect x="8" y="5" width="8" height="7.5" rx="1.8" fill="' + c[1] + '"/><rect x="6" y="13.5" width="12" height="11" rx="2.2" fill="' + c[1] + '"/>' +
        '<rect x="9.7" y="7.6" width="1.5" height="1.7" rx=".5" fill="' + c[0] + '"/><rect x="12.8" y="7.6" width="1.5" height="1.7" rx=".5" fill="' + c[0] + '"/></svg>';
    }
    return '<span class="an-av">' + h + '</span>';
  }
  function jaAbriLinha(L) {
    return L.rs.every(jaAbri);
  }
  function linha(L, k) {
    var r = L.rs[0];
    var ad = r.ad;
    var aberto = estado.aberto === L.id;
    var sug = r.modo === 'tag';
    var g = primeiro(r);
    var robux = g === r ? r.robux : 0;
    var ja = jaAbriLinha(L);
    var n = estado.vezes[ad[0]] || 1;
    var nome = L.grupo ? L.rs.length + ' pessoas' : ad[3] || 'Jogador ' + ad[2];
    var nomeHtml = '<b>' + esc(nome) + '</b>';
    if (L.grupo) nomeHtml = '<span class="an-pn">' + bonequinhos(L.rs.length) + nomeHtml + '</span>';
    var vband = '<span class="an-vband" data-cor="' + corVeredito(g.v) + '">' + (g.v && g.v.titulo ? ICO_VD : '') + esc(g.v ? g.v.titulo : '') + '</span>';
    return (
      '<div class="an-it' + (aberto ? ' aberto' : '') + (ja ? ' ja' : '') + '">' +
      '<button type="button" class="an-lx" data-k="' + k + '" aria-expanded="' + aberto + '">' +
      '<span class="an-lx-top"><span class="an-lx-q"><span class="an-lx-n">' + (temAlvo(r) ? miraHtml('') : '') +
      nomeHtml + (ja ? '<span class="an-ja">já abri</span>' : '') + '</span>' +
      '<span class="an-lx-s"><span class="an-etq' + (sug ? '' : ' seus') + '">' + esc(etiqueta(r)) + '</span>' +
      '<span class="an-tempo">' + (!L.grupo && n > 1 ? 'postou ' + n + '× · ' : '') + haQuanto(L.quando) + '</span></span></span>' +
      '<span class="an-pct" data-cor="' + corVeredito(g.v) + '"><b>' + pctTxt(g.pct) + '</b></span>' +
      '<span class="an-chev">›</span></span>' + vband +
      (aberto && L.grupo ? '' : '<span class="an-l3">' + ladoL3('rec', 'Recebo', g.rec, robux, g.tr, false) + ladoL3('dou', 'Dou', g.dou, 0, g.td, sug) + '</span>') + '</button>' +
      (aberto ? (L.grupo ? sublista(L) : detalhe(r)) : '') + '</div>'
    );
  }
  function nomeDoItem(id) {
    var l = AN.porAsset[id];
    return l && l[0] ? l[0].nome : '';
  }
  function desenharFiltro() {
    // v6.13: chips pequenos. Com item escolhido, o chip mostra o item e um ✕.
    var b = $('an-filtro');
    if (estado.item && AN.porAsset[estado.item]) {
      var i = AN.porAsset[estado.item][0];
      b.className = 'chip on com-item';
      b.setAttribute('aria-label', 'Só anúncios com ' + i.nome);
      b.innerHTML = miniatura(i.id) + '<span class="t">' + esc(i.nome) + '</span>' +
        '<span class="x" data-limpar="1" role="button" aria-label="Tirar filtro">✕</span>';
    } else {
      b.className = 'chip';
      b.setAttribute('aria-label', 'Filtrar por um item seu');
      b.innerHTML = (PA.ic ? PA.ic.cubo : '') + '<span class="t">Filtrar por item</span><span class="v" aria-hidden="true">▾</span>';
    }
    // v6.20: chip "Meus itens". Com algum desmarcado, destaca e mostra "2 de 3 itens".
    // v7.9 (AN-3): virou "Itens para dar" (o que ele faz: quais itens seus podem
    // ir no Dou das sugestões); com algum desmarcado, "2 de 3 para dar".
    var nTodos = distintos(AN.todosOrdenados).length;
    var nUsa = distintos(AN.meusOrdenados).length;
    var bm = $('an-meus');
    bm.className = nUsa < nTodos ? 'chip filtro on' : 'chip';
    bm.setAttribute('aria-label', 'Escolher quais itens seus podem ir nas sugestões');
    bm.innerHTML = (PA.ic ? PA.ic.mochila : '') + '<span class="t">' + (nUsa < nTodos ? nUsa + ' de ' + nTodos + ' para dar' : 'Itens para dar') +
      '</span><span class="v" aria-hidden="true">▾</span>';
    $('an-ordem').innerHTML = (PA.ic ? PA.ic.ordem : '') + '<span class="t">' + esc(NOMES_ORDEM[estado.ordem]) + '</span><span class="v" aria-hidden="true">▾</span>';
    // v6.8: forma, com quantos anúncios cada uma tem (já com o filtro do item).
    var fs = document.querySelectorAll('#an-forma button');
    for (var k = 0; k < fs.length; k++) {
      var f = fs[k].getAttribute('data-f');
      fs[k].classList.toggle('on', f === estado.forma);
      // v7.8: conta as linhas (sem repetidos e com as trades iguais juntas).
      fs[k].querySelector('small').textContent = estado.carregou ? estado.grupos[f].length : '';
    }
  }
  // ---------- v6.18: desenho da aba Plano (protótipo aprovado) ----------
  function n0(v) {
    return fmtNum(Math.round(v));
  }
  function jogador(r) {
    return r.ad[3] || 'jogador ' + r.ad[2];
  }
  // Uma trade real do plano combinado: linha que abre o cartão da lista.
  function pernaReal(key, n, titulo, r) {
    var ab = plano.aberto === key;
    var g0 = primeiro(r);
    return (
      '<div class="pl-tr' + (ab ? ' aberto' : '') + '"><button type="button" class="pl-linha" data-pz="' + key + '" aria-expanded="' + ab + '">' +
      '<span class="pl-num">' + n + '</span><span class="pl-main"><span class="pl-l1"><span class="pl-t">' + esc(titulo) + '</span>' +
      '<span class="an-tempo">com ' + esc(jogador(r)) + '</span></span>' +
      '<span class="an-l2">' + grupo(g0.dou, 0, 'dou' + (r.modo === 'tag' ? ' sug' : '')) + '<span class="an-tr">⇄</span>' + grupo(g0.rec, r.robux, 'rec') + '</span></span>' +
      '<span class="an-pct" data-cor="' + corVeredito(r.v) + '"><b>' + pctLinha(r) + '</b><small>' + esc(r.v ? r.v.titulo : '') + '</small></span>' +
      '<span class="an-chev">›</span></button>' + (ab ? anuncioAberto(r) : '') + '</div>'
    );
  }
  // Uma trade sem anúncio: a meta em números.
  function pernaMeta(n, titulo, dou, nQ, texto) {
    var q = '';
    for (var k = 0; k < nQ; k++) q += '<span class="thumb pl-q">?</span>';
    return (
      '<div class="pl-tr pl-meta"><div class="pl-linha"><span class="pl-num">' + n + '</span><span class="pl-main">' +
      '<span class="pl-l1"><span class="pl-t">' + esc(titulo) + '</span><span class="an-tempo">meta</span></span>' +
      '<span class="an-l2">' + grupo(dou, 0, 'dou sug') + '<span class="an-tr">⇄</span><span class="an-grp rec sug">' + q + '</span></span>' +
      '<p class="pl-alvo">' + texto + '</p></span></div></div>'
    );
  }
  function txtMetaDescer(m) {
    return 'Peça 2 ou 3 itens médios (e até ' + PA.addsMax + ' adds) somando <b>' + n0(m.de) + ' a ' + n0(m.ate) +
      ' de value</b> (+' + PA.downMin + ' a +' + PA.downAbertura + '%).';
  }
  function txtMetaSubir(m) {
    return 'Procure <b>1 item de ' + n0(m.de) + ' a ' + n0(m.ate) + ' de value</b> por estes ' + m.dou.length +
      ' itens (-' + PA.upAbertura + ' a -' + PA.upTeto + '%).';
  }
  // Enquanto os anúncios não chegam (ou estão sendo cruzados), um aviso curto.
  function statusPlano() {
    if (!estado.carregou) return estado.carregando ? 'Buscando os anúncios...' : 'Os anúncios ainda não foram buscados.';
    if (!plano.pronto) return 'Procurando nos anúncios...';
    return '';
  }
  // "Serve agora": o melhor anúncio do momento para o passo (o toque abre o cartão).
  function serveAgora(key, r) {
    var st = statusPlano();
    if (st) return '<div class="pz-ad nada">' + st + '</div>';
    if (!r) return '<div class="pz-ad nada">Nenhum anúncio serve agora. Use os alvos abaixo para procurar ou anunciar.</div>';
    var ab = plano.aberto === key;
    var nomes = primeiro(r).rec.map(function (i) { return i.nome; }).join(' + ');
    return (
      '<button type="button" class="pz-ad" data-pz="' + key + '" aria-expanded="' + ab + '"><span class="t"><b>Serve agora: ' + esc(nomes) + '</b>' +
      'com ' + esc(jogador(r)) + ' · ' + haQuanto(r.ad[1]) + '</span>' +
      '<span class="p" data-cor="' + corVeredito(r.v) + '">' + pctLinha(r) + '<small>' + esc(r.v ? r.v.titulo : '') + '</small></span>' +
      '<span class="an-chev">›</span></button>' + (ab ? anuncioAberto(r) : '')
    );
  }
  // v7.0: alvo do catálogo = cartão do carrossel (foto, nome, value, demanda · N/dia).
  function linhaAlvo(i) {
    var d = [];
    if (i.dem >= 0) d.push('<span class="' + corDem(i.dem) + '">' + esc(P.demandaCurta[i.dem]) + '</span>');
    var ln = LN[i.id];
    if (ln && ln.tv) d.push('<span class="' + classeVendas(i) + '">' + esc(ln.tv) + '</span>');
    return (
      '<button type="button" class="pz-al" data-item="' + esc(i.id) + '" data-nome="' + esc(i.nome) + '">' + miniatura(i.id) +
      '<span class="nm">' + esc(i.nome) + '</span><b>' + fmtNum(valorEfetivo(i)) + '</b>' +
      (d.length ? '<small>' + d.join(' · ') + '</small>' : '') + '</button>'
    );
  }
  function blocoAlvos(titulo, l) {
    return (
      '<div class="pz-alvos"><p>' + titulo + '</p>' +
      (l.length ? '<div class="pz-car">' + l.map(linhaAlvo).join('') + '</div>' : '<span class="pz-sem">Nenhum item do catálogo nessa faixa com demanda Normal ou melhor.</span>') +
      '</div>'
    );
  }
  function etiquetas(rec, forma) {
    return '<span class="l1">' + (rec ? '<span class="pz-tag acc">Recomendado</span>' : '') + '<span class="pz-tag">' + forma + '</span></span>';
  }
  function cartaoCombinado(meus, rec) {
    var p = plano.lista[plano.idx] || planoSoMetas(meus);
    var n = plano.lista.length;
    var h = '<div class="pz"><div class="pz-cab">' + etiquetas(rec, '2 trades') + '<b>Downgrade em um, upgrade no resto</b>' +
      '<span class="sub">Nenhum item seu entra nas duas trades.</span></div>';
    var tD = 'Descer: ' + p.x.nome;
    h += p.down ? pernaReal('c1', 1, tD, p.down) : pernaMeta(1, tD, [p.x], 2, txtMetaDescer(p.metaDown));
    h += p.up ? pernaReal('c2', 2, 'Subir o resto', p.up) : pernaMeta(2, 'Subir o resto', p.metaUp.dou, 1, txtMetaSubir(p.metaUp));
    var st = statusPlano();
    if (st) h += '<div class="pz-ad nada">' + st + '</div>';
    if (n > 1) h += '<div class="pl-pe"><span class="meta">Plano ' + (plano.idx + 1) + ' de ' + n + '</span><button type="button" class="pl-outro" id="pl-outro">Outro plano ›</button></div>';
    return h + '</div>';
  }
  // v7.0 (protótipo B · Um passo por vez): cada passo em tela cheia, com as
  // cenas Dou | Recebo ("?" no Recebo), a faixa de value, o "Serve agora" e os
  // alvos do catálogo num carrossel.
  function cenaPasso(dou, nQ) {
    var q = '';
    for (var k = 0; k < nQ; k++) q += '<span class="pz-qq">?</span>';
    return '<div class="an-duelo pz-duelo' + classeDuelo(dou.length, nQ) + '">' +
      '<div class="an-cena"><div class="q">Dou<b>' + n0(somaVb(dou)) + '</b></div>' + fotosLado(dou) + '</div>' +
      '<div class="an-cena r"><div class="q">Recebo<b>?</b></div><div class="an-fts n' + nQ + '">' + q + '</div></div></div>';
  }
  function faixaPasso(rot, de, ate) {
    return '<div class="pz-fx"><small>' + rot + '</small><b>' + n0(de) + ' a ' + n0(ate) + '</b><small>de value</small></div>';
  }
  function cartaoSubir(dou, rec) {
    var m = metaSubir(dou);
    return (
      '<div class="pz"><div class="pz-cab">' + etiquetas(rec, 'upgrade') +
      '<b>Subir: junte ' + (dou.length === 2 ? 'os 2 itens' : dou.length + ' itens') + ' em 1</b>' +
      '<span class="sub">Você paga de ' + PA.upAbertura + '% a ' + PA.upTeto + '% a mais (abertura → teto).</span></div>' +
      cenaPasso(dou, 1) + faixaPasso('1 item de', m.de, m.ate) +
      serveAgora('s', plano.subir) + blocoAlvos('Alvos no catálogo · demanda Normal+', plano.alvosSubir) + '</div>'
    );
  }
  function cartaoDescer(X, rec) {
    var m = metaDescer(X);
    return (
      '<div class="pz"><div class="pz-cab">' + etiquetas(rec, 'downgrade') +
      '<b>Descer: ' + esc(X.nome) + ' em 2 ou 3 médios</b>' +
      '<span class="sub">Você pede de +' + PA.downMin + '% a +' + PA.downAbertura + '% a mais (mínimo → abertura).</span></div>' +
      cenaPasso([X], 2) + faixaPasso('2–3 médios somando', m.de, m.ate) +
      serveAgora('d', plano.descer) +
      blocoAlvos('Médios bons para pedir · ~' + n0(Math.max(PA.addMax, m.de / 3)) + ' a ' + n0(m.ate / 2) + ' cada', plano.alvosDescer) + '</div>'
    );
  }
  // Escadinha: cada volta = 1 upgrade + 1 downgrade, nos três cenários dos degraus.
  // v7.0: 3 colunas lado a lado (o Provável em destaque), Hoje até a 4ª volta.
  function escadinhaPlano(inicio) {
    var C = [
      ['o', 'Otimista', PA.upAbertura, PA.downAbertura],
      ['p', 'Provável', (PA.upAbertura + PA.upTeto) / 2, (PA.downAbertura + PA.downMin) / 2],
      ['s', 'Pessimista', PA.upTeto, PA.downMin],
    ];
    function f(c) { return (1 - c[2] / 100) * (1 + c[3] / 100); }
    function pc(x) { return String(Math.round(x * 10) / 10).replace('.', ','); }
    var h = '<div class="ez3">' + C.map(function (c) {
      var s = '<div class="c' + (c[0] === 'p' ? ' m' : '') + '"><small>' + c[1] + '</small>';
      for (var v = 0; v <= 4; v++) s += '<span class="v">' + (v ? v + 'ª' : 'Hoje') + '<b>' + n0(inicio * Math.pow(f(c), v)) + '</b></span>';
      var pv = (f(c) - 1) * 100;
      return s + '<span class="pv ' + (pv >= 0 ? 'pos' : 'neg') + '">' + (pv >= 0 ? '+' : '') + pc(pv) + '%<small>por volta</small></span></div>';
    }).join('') + '</div>';
    return h + '<p class="nota">Cada volta é 1 upgrade + 1 downgrade. ' + C.map(function (c) {
      return c[1] + ': paga ' + pc(c[2]) + '% e pede ' + pc(c[3]) + '%.';
    }).join(' ') + ' A conta supõe que os values não mudam. No pessimista você cede até o limite nos dois lados: por isso vale abrir pela oferta de abertura.</p>';
  }
  // Os passos que existem para esta quantidade de itens livres, o recomendado
  // primeiro na escolha inicial: 1 item = Descer; 2 = Subir; 3 ou mais = Combinado.
  function passosPlano(n) {
    var l = [];
    if (n >= 3) l.push(['comb', 'Combinado']);
    if (n >= 2) l.push(['subir', 'Subir']);
    l.push(['descer', 'Descer'], ['esc', 'Escadinha']);
    return l;
  }
  function desenharPlano() {
    var el = $('pz-corpo');
    if (!el || !plano.ativo) return;
    var meus = livres();
    var nHold = 0;
    for (var a in AN.emHold) nHold += AN.emHold[a];
    if (!meus.length) {
      el.innerHTML = '<p class="vazio">Nenhum item seu fora de hold agora' + (nHold ? ' (' + nHold + ' em hold)' : '') +
        '. O plano aparece quando eles saírem do hold.</p>';
      return;
    }
    var total = somaVb(meus);
    var ps = passosPlano(meus.length);
    var ids = ps.map(function (p) { return p[0]; });
    if (ids.indexOf(plano.passo) < 0) plano.passo = ids[0];
    var h = '<div class="pz-res"><span class="num"><small>' + meus.length + (meus.length === 1 ? ' item' : ' itens') + ' fora de hold' +
      (nHold ? ' · ' + nHold + ' em hold' : '') + '</small><b>' + n0(total) + '</b><small>value somado (RAP nos itens sem value)</small></span>' +
      '<span class="pz-mi">' + meus.slice(0, 4).map(function (i) { return miniatura(i.id); }).join('') + '</span></div>';
    h += '<div class="seg pz-passos">' + ps.map(function (p) {
      return '<button type="button" data-passo="' + p[0] + '"' + (plano.passo === p[0] ? ' class="on"' : '') + '>' + p[1] + '</button>';
    }).join('') + '</div>';
    if (plano.passo === 'comb') h += cartaoCombinado(meus, true);
    else if (plano.passo === 'subir') h += cartaoSubir(meus.slice(0, P.maxItens), meus.length === 2);
    else if (plano.passo === 'descer') h += cartaoDescer(meus[0], meus.length === 1);
    else h += '<div class="pz-sec"><div class="sec-t"><h2>Escadinha</h2><span>começando em ' + n0(total) + '</span></div>' + escadinhaPlano(total) + '</div>';
    el.innerHTML = h;
  }
  // ---------- v7.0 (protótipo B · Um por vez) ----------
  // Fila de anúncios em cima (passa para o lado) e UM anúncio aberto embaixo:
  // Dou | Recebo lado a lado com fotos grandes e a % no meio, a comparação
  // linha a linha, os degraus (tocar troca a cena) e os botões.
  function maiuscula(s) {
    s = String(s || '');
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  // O degrau mostrado (o 1º por padrão). Sem degraus, a própria oferta.
  function degrauAtual(r) {
    var d = degrausDe(r);
    return d[Math.max(0, Math.min(estado.degrau || 0, d.length - 1))];
  }
  // v7.1: nome curto embaixo da foto. Nome grande vira a sigla do Rolimon's ou a
  // primeira palavra com "…" (o nome inteiro fica na tela do item).
  function nomeCurto(i) {
    var n = String(i.nome || '');
    if (n.length <= 14) return n;
    if (i.sigla) return String(i.sigla);
    return n.split(' ')[0] + '…';
  }
  // v7.1: selinhos em cima da foto: o value e as vendas por dia ("23/d"; verde a
  // partir de 1 por dia, vermelho abaixo disso; "…/d" enquanto não chegam).
  function selos(i) {
    var h = '<span class="vv">' + fmtNum(valorEfetivo(i)) + '</span>';
    var ln = LN[i.id];
    if (ln && ln.v != null && ln.tv) {
      // v7.9 (auditoria GL-1): a régua de giro (verde/cinza/vermelho), não mais
      // "verde a partir de 1/dia".
      h += '<span class="vd ' + (corGiro(i) || 'cin') + '">' + esc(String(ln.tv).replace('/dia', '/d')) + '</span>';
    } else if (vendasAn.pendentes[i.id]) {
      h += '<span class="vd esp">…/d</span>';
    }
    return '<span class="an-sl">' + h + '</span>';
  }
  function fotosLado(itens) {
    if (!itens.length) return '<div class="an-fts"><span class="so-rbx">R$</span></div>';
    return '<div class="an-fts n' + Math.min(4, itens.length) + '">' + itens.map(function (i) {
      return '<button type="button" class="an-it" data-item="' + esc(i.id) + '" data-nome="' + esc(i.nome) + '" aria-label="' + esc(i.nome) + '">' +
        selos(i) + '<span class="an-foto">' + miniatura(i.id) + '</span><small>' + esc(nomeCurto(i)) + '</small></button>';
    }).join('') + '</div>';
  }
  // v7.1 (opção C): o lado com mais itens ganha mais largura.
  function classeDuelo(nd, nr) {
    return nd > nr ? ' mais-d' : nr > nd ? ' mais-r' : '';
  }
  function duelo(g, robux, cor) {
    var liquido = robux ? Math.floor(robux * (1 - P.taxaRobux)) : 0;
    var dif = g.tr.value - g.td.value;
    return '<div class="an-duelo' + classeDuelo(g.dou.length, g.rec.length) + '">' +
      '<div class="an-cena"><div class="q">Dou<b>' + fmtNum(g.td.value) + '</b></div>' + fotosLado(g.dou) + '</div>' +
      '<div class="an-cena r"><div class="q">Recebo<b>' + fmtNum(g.tr.value) + '</b></div>' + fotosLado(g.rec) +
      (liquido && g.rec.length ? '<span class="rbx">+ ' + fmtNum(liquido) + ' Robux (líq.)</span>' : '') + '</div>' +
      '<div class="an-vs" data-cor="' + cor + '">' + pctTxt(g.pct) + '<small>' + (dif > 0 ? '+' : '') + fmtNum(dif) + '</small></div></div>';
  }
  function celVendas(i) {
    if (!i) return '<span class="sub">—</span>';
    var ln = LN[i.id];
    if (ln && ln.tv) return '<span class="' + classeVendas(i) + '">' + esc(ln.tv) + '</span>';
    return vendasAn.pendentes[i.id] ? '<span class="sub">…</span>' : '<span class="sub">—</span>';
  }
  function celDemanda(i) {
    return i && i.dem >= 0 ? '<span class="' + corDem(i.dem) + '">' + esc(P.demandaCurta[i.dem]) + '</span>' : '<span class="sub">—</span>';
  }
  // Mesmo OP do cartão de antes (v6.13): Recebo = OP para dar; Dou = OP para pedir.
  function celOp(i, lado) {
    if (!i) return '<span class="sub">—</span>';
    var ln = LN[i.id];
    var dem = i.dem;
    if (!(dem >= 0) && ln && ln.v != null) dem = nivelVendas(ln.v);
    var base = valorEfetivo(i);
    if (!(base > 0) || !P.opRegua || (!(dem >= 0) && vendasAn.pendentes[i.id])) return '<span class="sub">—</span>';
    var op = opFaixas(base, dem, P.opRegua);
    return lado === 'rec'
      ? '<span class="warn">dar ' + faixaPctAn(op.dar.pct) + '</span>'
      : '<span class="pos">pedir ' + faixaPctAn(op.pedir.pct) + '</span>';
  }
  function linhaTb(t, a, b) {
    return '<div><b>' + a + '</b><span>' + t + '</span><b>' + b + '</b></div>';
  }
  // Comparação linha a linha. v7.1: só o RAP e o OP do item principal de cada
  // lado (os nomes, o value e as vendas/dia já estão em cada foto; a demanda saiu).
  function tabela(g) {
    var pd = principal(g.dou);
    var pr = principal(g.rec);
    return '<div class="an-tb">' +
      linhaTb('RAP', fmtNum(g.td.rap), fmtNum(g.tr.rap)) +
      linhaTb('OP', celOp(pd, 'dou'), celOp(pr, 'rec')) +
      '</div>';
  }
  // Caixas dos degraus (v6.16 / v6.16.1): com dois degraus, cada caixa troca a
  // cena; com uma combinação só, a oferta + o limite em número.
  function caixasDegraus(r, n) {
    var d = r.degraus || [];
    var h;
    if (d.length >= 2) {
      var nomes = r.tipo === 'downgrade' ? ['Abertura', 'Mínimo'] : ['Abertura', 'Teto'];
      h = '<div class="an-dg">' + d.map(function (g, k) {
        var dl = g.tr.value - g.td.value;
        return '<button type="button" data-dg="' + k + '" data-cor="' + corVeredito(g.v) + '"' + (k === n ? ' class="on"' : '') + '>' +
          '<small>' + (k + 1) + ' · ' + nomes[k] + '</small><b>' + pctTxt(g.pct) + '</b><i>' + (dl > 0 ? '+' : '') + fmtNum(dl) + ' R$</i></button>';
      }).join('') + '</div>';
      return h + '<p class="dg-dica">' + (r.tipo === 'downgrade'
        ? 'Mande a 1. Se ele recusar ou fizer contraproposta, desça até a 2 e não aceite menos.'
        : 'Mande a 1. Se ele recusar ou fizer contraproposta, suba até a 2 e não passe dela.') + '</p>';
    }
    var lim = limite(r);
    var dl0 = r.tr.value - r.td.value;
    h = '<div class="an-dg' + (lim ? '' : ' um') + '"><div data-cor="' + corVeredito(r.v) + '"><small>' + (lim ? '1 · ' : '') + 'Oferta</small>' +
      '<b>' + pctTxt(r.pct) + '</b><i>' + (dl0 > 0 ? '+' : '') + fmtNum(dl0) + ' R$</i></div>';
    if (lim) h += '<div data-cor="justa"><small>2 · ' + lim.nome + '</small><b>' + pctTxt(lim.pct) + '</b><i>' + esc(lim.txt) + '</i></div>';
    h += '</div>';
    if (lim) h += '<p class="dg-dica">' + (r.tipo === 'downgrade'
      ? 'Mande a 1. Se ele fizer contraproposta, aceite só a partir do mínimo da 2.'
      : 'Mande a 1. Se ele fizer contraproposta, ceda só até o teto da 2.') + '</p>';
    return h;
  }
  function anuncioAberto(r) {
    var ad = r.ad;
    var d = degrausDe(r);
    var n = Math.max(0, Math.min(estado.degrau || 0, d.length - 1));
    var g = d[n];
    var robux = g === r ? r.robux : 0;
    var cor = corVeredito(g.v);
    var h = '<article class="an-grupo an-aberto">' +
      '<div class="an-cab"><span class="j"><b>' + esc(jogador(r)) + '</b><span>' + etiquetaHtml(r) +
      (r.modo === 'itens' ? ' · pede seu item' : '') + ' · ' + haQuanto(ad[1]) + '</span></span>' +
      '<span class="selo" data-cor="' + cor + '">' + esc(g.v ? tituloWFL(g.v) : '') + '</span></div>' +
      duelo(g, robux, cor) +
      '<div class="an-corpo">' + tabela(g);
    if (r.nota) h += '<p class="an-nota">' + esc(r.nota) + '</p>';
    if (r.mesmo && r.mesmo.length) {
      h += '<p class="an-aviso">Tem <b>' + esc(r.mesmo.join(', ')) + '</b> dos dois lados. Continua na lista porque o ganho não é negativo.</p>';
    }
    h += caixasDegraus(r, n);
    h += '<div class="an-acoes">' +
      '<a class="btn sec" href="https://www.rolimons.com/player/' + ad[2] + '">Ver jogador</a>' +
      '<a class="btn" href="https://www.roblox.com/users/' + ad[2] + '/trade">Abrir trade</a></div>';
    return h + '</div></article>';
  }
  // v7.1: o quadradinho da fila mostra o que você dá → o que você recebe.
  function botaoFila(r, k, on) {
    var g0 = primeiro(r);
    var mini = function (l) {
      return '<span class="g">' + (l.map(function (i) { return miniatura(i.id); }).join('') || '<span class="so-rbx">R$</span>') + '</span>';
    };
    // v7.2: fila baixa, tudo numa linha (fotos, a % e "forma · tempo").
    return '<button type="button" data-sel="' + k + '" data-cor="' + corVeredito(g0.v || r.v) + '"' + (on ? ' class="on"' : '') + '>' +
      '<span class="m">' + mini(g0.dou) + '<i>→</i>' + mini(g0.rec) + '</span>' +
      '<span class="tx"><b>' + pctTxt(g0.pct) + '</b><small>' + etiquetaHtml(r) + ' · ' + haQuanto(r.ad[1]).replace('há ', '') + '</small></span></button>';
  }
  function desenharLista() {
    // v7.8: a lista vem em linhas (sem repetidos e com as trades iguais juntas).
    var lista = estado.linhas;
    estado.mostrados = [];
    estado.linhasMostradas = [];
    // v7.9 (AN-8): antes da 1ª busca, uma frase que diz o que fazer (era "—").
    if (!estado.carregou) {
      $('an-lista').innerHTML = '<p class="vazio">' + (estado.carregando ? 'Buscando os anúncios das últimas ' + PA.horas + 'h...' : 'Ainda sem anúncios. Toque em ↻ para buscar.') + '</p>';
      return;
    }
    if (!lista.length) {
      var msg;
      if (estado.forma !== 'todos') {
        msg = 'Nenhum anúncio de ' + FORMAS[estado.forma].toLowerCase() +
          (estado.item ? ' com ' + esc(nomeDoItem(estado.item)) : '') + ' agora.';
      } else {
        msg = estado.item
          ? 'Nenhum anúncio serve para ' + esc(nomeDoItem(estado.item)) + ' agora.'
          : 'Nenhum anúncio com vantagem para você agora.';
      }
      $('an-lista').innerHTML = '<p class="vazio">' + msg + '</p>';
      return;
    }
    // v7.8: as linhas com alvo entram primeiro no limite da lista (não ficam de fora).
    estado.linhasMostradas = lista.filter(function (L) { return temAlvo(L.rs[0]); })
      .concat(lista.filter(function (L) { return !temAlvo(L.rs[0]); })).slice(0, (PA.maxLista || 40) + (estado.extra || 0));
    estado.linhasMostradas.forEach(function (L) { L.rs.forEach(function (r) { estado.mostrados.push(r); }); });
    // v6.13: antes de desenhar, pede as vendas que faltam (já saem com "…").
    pedirVendasAn();
    // v7.7 (protótipo R4): três partes, cada uma na ordem do chip Ordem.
    // "Itens bons" em cima; "Buscando…" (item do Recebo ainda sem vendas; esvazia
    // sozinha quando elas chegam); "Outros" (item vermelho no Recebo), fechado.
    // v7.8 (T1): a parte "Alvos" vem antes de todas, com as trades que têm um alvo
    // no Recebo; o alvo ganha da régua (não vai para Outros nem fica em Buscando…).
    // (A2): dentro de cada parte, as linhas "já abri" descem para o fim.
    var partes = { alvos: [], bons: [], busca: [], outros: [] };
    var ja = { alvos: [], bons: [], busca: [], outros: [] };
    estado.linhasMostradas.forEach(function (L, k) {
      var p = temAlvo(L.rs[0]) ? 'alvos' : parteDe(L.rs[0]);
      // v7.9.7: a linha em que você tocou "Abrir trade" fica no lugar enquanto o
      // cartão estiver aberto; desce só quando você fecha (ou abre outro cartão).
      var segura = L.id === estado.segura && estado.aberto === L.id;
      (jaAbriLinha(L) && !segura ? ja : partes)[p].push(linha(L, k));
    });
    Object.keys(partes).forEach(function (p) { partes[p] = partes[p].concat(ja[p]); });
    function cab(titulo, info) {
      return '<div class="an-parte"><h2>' + titulo + '</h2><span>' + info + '</span></div>';
    }
    function qtd(n) { return n + (n === 1 ? ' anúncio' : ' anúncios'); }
    // v7.9.5: cada anúncio na sua própria caixa (.an-grupo), com vão entre elas.
    function soltos(lista) {
      return '<div class="an-soltos">' + lista.map(function (x) { return '<div class="an-grupo">' + x + '</div>'; }).join('') + '</div>';
    }
    var h = '';
    if (partes.alvos.length) h += cab(miraHtml('no-titulo') + 'Alvos', qtd(partes.alvos.length)) + soltos(partes.alvos);
    if (partes.bons.length) h += cab('Itens bons', qtd(partes.bons.length)) + soltos(partes.bons);
    if (partes.busca.length) h += cab('Buscando…', qtd(partes.busca.length) + ' sem vendas ainda') + soltos(partes.busca);
    if (partes.outros.length) {
      h += cab('Outros', qtd(partes.outros.length) + ' com item vermelho no Recebo') +
        '<div class="an-grupo"><button type="button" class="an-r4" id="an-outros" aria-expanded="' + estado.outros + '">' +
        '<span>' + (estado.outros ? 'Esconder' : 'Mostrar') + '</span><span class="an-chev">›</span></button>' +
        (estado.outros ? '<div class="an-r4-l">' + partes.outros.join('') + '</div>' : '') + '</div>';
    }
    // v7.9 (AN-8): o corte ganhou "Ver mais" (mais um lote do mesmo tamanho).
    if (lista.length > estado.linhasMostradas.length) {
      h += '<div class="an-vermais"><p>Mostrando ' + estado.linhasMostradas.length + ' de ' + lista.length + '</p>' +
        '<button type="button" class="btn sec" id="an-vermais">Ver mais</button></div>';
    }
    $('an-lista').innerHTML = h;
  }
  function desenharStatus() {
    var res = estado.res;
    var info;
    var hh = '';
    if (estado.carregando) info = 'Buscando anúncios...';
    else if (!res) info = 'Os anúncios são buscados quando você abre esta aba.';
    else {
      // v7.8: sem contar as repostagens da mesma pessoa (B · sem repetidos).
      // v7.9 (AN-1): a hora vai para o lado do ↻ ("Busca das 14:30").
      info = fmtNum(estado.carregou ? estado.unicos : (res.lista || []).length) + ' anúncios das últimas ' + PA.horas + 'h';
      if (res.buscadoEm) hh = 'Busca das ' + hora(res.buscadoEm);
      if (estado.manual && res.origem === 'guardados' && res.liberaEm) info += ' · nova busca às ' + hora(res.liberaEm);
    }
    $('an-info').textContent = info;
    $('an-hora').textContent = hh;
    $('an-hora').classList.toggle('oculto', !hh);
    // v7.4: a hora da busca fica só nesta linha. v7.9 (AN-1): o título dos
    // Anúncios fica sem hora (html.js, metaHora), para não haver duas horas.
    window.thHoraAnuncios = '';
    $('an-atualizar').disabled = estado.carregando;
    $('an-atualizar').classList.toggle('buscando', estado.carregando);
    var erro = res && res.erro;
    $('an-erro').classList.toggle('oculto', !erro);
    if (erro) {
      // v7.9 (ES-3): frase simples + o que fazer; o erro técnico fica no Diagnóstico.
      $('an-erro').textContent = 'Não deu para buscar anúncios novos agora.' +
        ((res.lista || []).length ? ' Mostrando os guardados.' : '') + ' Toque em ↻ para tentar de novo.';
    }
  }
  function desenharDiag() {
    var el = $('diag-anuncios');
    if (!el) return;
    var res = estado.res;
    if (!res) {
      el.textContent = 'Anúncios: ainda não buscados nesta abertura.';
      return;
    }
    var L = [];
    L.push('Anúncios: origem ' + res.origem + ' · guardados ' + (res.lista || []).length +
      (res.buscadoEm ? ' · busca ' + hora(res.buscadoEm) : '') + (res.erro ? ' · erro: ' + res.erro : ''));
    var lt = res.leitura;
    if (lt) {
      L.push('Última leitura (' + hora(lt.em) + '): recebidos ' + lt.recebidos + ', lidos ' + lt.lidos + ', novos ' + lt.novos +
        (Object.keys(lt.descartes || {}).length ? ', descartes ' + JSON.stringify(lt.descartes) : ''));
      if (lt.resto) L.push('Resto da resposta: ' + lt.resto);
    }
    var dg = estado.diag;
    if (dg) {
      var tg = Object.keys(dg.contTags).sort(function (x, y) { return dg.contTags[y] - dg.contTags[x]; });
      L.push('Tags vistas: ' + (tg.length ? tg.map(function (t) { return t + ' ' + dg.contTags[t]; }).join(' · ') : 'nenhuma'));
      L.push('Análise: ' + estado.formas.todos.length + ' em Todos (' + dg.nItens + ' pedem seus itens, ' + dg.nTags + ' por tag)' +
        ' · seu upgrade ' + estado.formas.upgrade.length + ' · seu downgrade ' + estado.formas.downgrade.length +
        ' (' + dg.nRefeitos + ' refeitos na outra forma) · forma ' + estado.forma +
        (estado.item ? ' · filtro ' + nomeDoItem(estado.item) + ' (' + dg.foraDoFiltro + ' não pedem o item)' : '') +
        ' · Meus itens: ' + AN.meus.length + ' de ' + AN.todosOrdenados.length +
        ', em ' + dg.ms + ' ms · ordem ' + estado.ordem + ' · seus itens livres: ' + AN.meus.length);
      // v7.8: repetidos, grupos, alvos e "já abri".
      var nGrupos = estado.grupos.todos.filter(function (x) { return x.grupo; }).length;
      L.push('v7.8: ' + (dg.repetidos || 0) + ' repostagens juntadas · ' + estado.grupos.todos.length + ' linhas em Todos (' + nGrupos +
        ' grupos de trades iguais) · ' + ALVOS.length + ' alvos · ' + Object.keys(ABERTOS).length + ' "já abri"');
      var ds = Object.keys(dg.descartes).sort(function (x, y) { return dg.descartes[y] - dg.descartes[x]; });
      if (ds.length) L.push('Fora da lista: ' + ds.map(function (d) { return d + ' ' + dg.descartes[d]; }).join(' · '));
    }
    if (lt && lt.amostra) L.push('Amostra bruta: ' + lt.amostra);
    el.textContent = L.join('\n');
  }
  function pedirMiniaturas(ids) {
    if (!window.thPedirMiniaturas || !ids.length) return;
    try { window.thPedirMiniaturas(ids); } catch (e) {}
  }
  function desenhar() {
    desenharStatus();
    desenharFiltro();
    desenharLista();
    // v6.18: refaz o plano se mudaram os anúncios ou o inventário (já aberto).
    iniciarPlanos();
    desenharPlano();
    desenharDiag();
    var ids = idsPlano();
    estado.mostrados.forEach(function (r) {
      itensDe(r).forEach(function (i) { ids.push(i.id); });
    });
    if (estado.item) ids.push(estado.item);
    pedirMiniaturas(ids);
  }

  // ---------- Busca pela ponte (página -> Scriptable -> página) ----------
  function pedir(manual) {
    if (estado.carregando) return;
    estado.carregando = true;
    estado.manual = !!manual;
    desenhar();
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = P.ponte + 'anuncios?t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    clearTimeout(estado.timer);
    estado.timer = setTimeout(function () {
      if (!estado.carregando) return;
      estado.carregando = false;
      estado.res = estado.res || { lista: [], origem: 'falhou' };
      estado.res.erro = 'sem resposta do Scriptable';
      desenhar();
    }, 120000);
  }
  window.receberAnuncios = function (res) {
    clearTimeout(estado.timer);
    estado.carregando = false;
    estado.carregou = true;
    estado.res = res || { lista: [], origem: 'falhou', erro: 'resposta vazia' };
    processar();
  };
  window.thAbrirAnuncios = function () {
    if (!estado.carregou && !estado.carregando) pedir(false);
  };
  // v6.18: aba Plano. Monta na hora com os seus itens (metas, alvos e escadinha)
  // e busca os anúncios, se ainda não buscou, para o "Serve agora".
  window.thAbrirPlano = function () {
    plano.ativo = true;
    if (!estado.carregou && !estado.carregando) pedir(false);
    iniciarPlanos();
    desenharPlano();
  };
  // v5.2: troca o inventário cruzado com os anúncios.
  // dados = { inventario, meuId, chave, nome } da conta 2, ou null para voltar à sua.
  // A lista de anúncios é a mesma; só a análise é refeita.
  window.thAnunciosConta = function (dados) {
    var nova = dados ? dados.chave || '-c2' : '';
    if (nova === chaveConta && (!dados || dados.inventario === estado.invConta)) return;
    chaveConta = nova;
    estado.invConta = dados ? dados.inventario : null;
    AN.meuId = dados ? Number(dados.meuId) || 0 : PA.meuId;
    // v7.7: o filtro "Um item" volta ao padrão (sem item) ao trocar de conta.
    estado.item = '';
    estado.ocultos = lerOcultos();
    estado.aberto = null;
    estado.degrau = 0;
    // (montarMeus também limpa as combinações guardadas)
    montarMeus(invAtual());
    var el = $('an-conta');
    if (el) {
      el.textContent = dados ? 'Cruzados com os itens de ' + (dados.nome || 'conta 2') + '. O lado Dou mostra os itens dessa conta.' : '';
      el.classList.toggle('oculto', !dados);
    }
    fecharFolha();
    fecharMeus();
    if (estado.carregou) processar();
    else desenhar();
  };
  window.thAoReceberMiniaturas = function () {
    if (estado.carregou) desenhar();
    else desenharFiltro();
    if (!$('an-folha').classList.contains('oculto')) desenharFolha();
    if (!$('am-folha').classList.contains('oculto')) desenharMeus();
    // v7.8: tela Alvos e a busca dela.
    if (alvosAberta()) desenharAlvos();
    if (!$('alb-folha').classList.contains('oculto')) listarBuscaAlvos();
  };

  // ---------- v7.8: alvos (protótipo M3: botão na tela do item + tela "Alvos") ----------
  // window.thAlvos é usado pela tela do item (cartao.js). Toda mudança grava no
  // iPhone (ponte 'alvos') e redesenha a lista e a tela Alvos.
  function aoMudarAlvos() {
    gravarAlvos();
    if (estado.carregou) desenharLista();
    if (alvosAberta()) desenharAlvos();
  }
  window.thAlvos = {
    tem: ehAlvo,
    qtd: function () { return ALVOS.length; },
    alternar: function (id) {
      id = String(id);
      var k = ALVOS.indexOf(id);
      if (k >= 0) ALVOS.splice(k, 1);
      else ALVOS.push(id);
      aoMudarAlvos();
      return k < 0;
    },
  };
  function alvosAberta() {
    return !$('al-tela').classList.contains('oculto');
  }
  // Vendas/dia dos alvos (mesma ponte das linhas; até 2 × maxItens por pedido).
  function pedirVendasAlvos() {
    var ids = ALVOS.filter(function (id) {
      var ln = LN[id];
      return !(ln && ln.v != null) && !vendasAn.pedidosPor[id];
    });
    if (!ids.length) return;
    ids.forEach(function (id) { vendasAn.pedidosPor[id] = 1; vendasAn.pendentes[id] = 1; });
    var tam = Math.max(1, (P.maxItens || 4) * 2);
    for (var k = 0; k < ids.length; k += tam) {
      (function (p, n) {
        setTimeout(function () {
          var f = document.createElement('iframe');
          f.style.display = 'none';
          f.src = P.ponte + 'linhas?ids=' + p.join(',') + '&t=' + Date.now() + n;
          document.body.appendChild(f);
          setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
        }, n * 400);
      })(ids.slice(k, k + tam), k / tam);
    }
    // Sem resposta: tira os "…" depois de 4 min.
    setTimeout(function () {
      ids.forEach(function (id) { delete vendasAn.pendentes[id]; });
      if (alvosAberta()) desenharAlvos();
    }, 240000);
  }
  // Uma linha por alvo (como o cartão aberto): foto, nome, "vendas/dia ·
  // demanda", RAP (lilás) e Value; o toque abre a tela do item; o ✕ tira.
  function desenharAlvos() {
    var itens = ALVOS.map(function (id) { return itemDoCatalogo(D.catalogo, id) || { id: id, nome: 'Item ' + id, rap: 0, value: null, dem: -1 }; });
    var n = itens.length;
    $('al-n').textContent = n ? n + (n === 1 ? ' item' : ' itens') : '';
    $('al-lista').innerHTML = n ? itens.map(function (i) {
      var s = [];
      var ln = LN[i.id];
      var c = corGiro(i);
      if (ln && ln.v != null && ln.tv) s.push('<span class="an-gt ' + c + '">' + esc(ln.tv) + '</span>');
      else if (c === 'esp') s.push('…/dia');
      if (i.dem >= 0) s.push('<span class="' + corDem(i.dem) + '">' + esc(P.demandaCurta[i.dem]) + '</span>');
      return '<div class="al-l"><button type="button" class="an-ci" data-item="' + esc(i.id) + '" data-nome="' + esc(i.nome) + '">' +
        '<span class="an-ft">' + miniatura(i.id) + '</span>' +
        '<span class="t"><span class="nm">' + esc(i.nome) + '</span>' + (s.length ? '<small>' + s.join(' · ') + '</small>' : '') + '</span>' +
        '<span class="n"><span><i>RAP</i><b class="r">' + fmtNum(i.rap) + '</b></span>' +
        '<span><i>Value</i>' + (i.value != null ? '<b>' + fmtNum(i.value) + '</b>' : '<b class="sem">—</b>') + '</span></span></button>' +
        '<button type="button" class="al-x" data-tirar="' + esc(i.id) + '" aria-label="Tirar ' + esc(i.nome) + ' dos alvos">✕</button></div>';
    }).join('') : '<p class="vazio">Nenhum alvo ainda. Toque em "+ Adicionar" ou no botão "Marcar como alvo" na tela de um item.</p>';
  }
  window.thAbrirAlvos = function () {
    desenharAlvos();
    $('al-tela').classList.remove('oculto');
    $('al-tela').scrollTop = 0;
    document.documentElement.classList.add('al-aberta');
    pedirMiniaturas(ALVOS.slice());
    pedirVendasAlvos();
  };
  function fecharAlvos() {
    fecharBuscaAlvos();
    $('al-tela').classList.add('oculto');
    document.documentElement.classList.remove('al-aberta');
  }
  // Busca no catálogo (como o "+ Adicionar" do Avaliar, sem "Meu inventário"):
  // nome ou sigla, do maior value; RAP antes do Value.
  var buscaAlvos = { indice: null, res: [], timer: null };
  function listarBuscaAlvos() {
    var q = $('alb-q').value.trim().toLowerCase();
    var res = [];
    var info = '';
    if (q.length < 2) {
      info = 'Digite pelo menos 2 letras do nome ou a sigla.';
    } else {
      if (!buscaAlvos.indice) {
        var C = D.catalogo;
        buscaAlvos.indice = Object.keys(C).map(function (id) {
          var c = C[id];
          return [id, String(c[0]).toLowerCase(), String(c[1] || '').toLowerCase(), c[3] > 0 ? c[3] : Math.max(c[2], 0)];
        }).sort(function (x, y) { return y[3] - x[3]; });
      }
      var exatos = [];
      var outros = [];
      var max = P.maxBusca || 30;
      buscaAlvos.indice.forEach(function (x) {
        if (x[2] && x[2] === q) exatos.push(x[0]);
        else if (outros.length < max && (x[1].indexOf(q) >= 0 || (x[2] && x[2].indexOf(q) === 0))) outros.push(x[0]);
      });
      res = exatos.concat(outros).slice(0, max).map(function (id) { return itemDoCatalogo(D.catalogo, id); });
      if (!res.length) info = 'Nada encontrado no catálogo.';
    }
    buscaAlvos.res = res;
    $('alb-info').textContent = info;
    $('alb-lista').innerHTML = res.map(function (i, k) {
      var d = [];
      if (i.sigla) d.push(esc(i.sigla));
      if (i.dem >= 0) d.push(esc(P.demandaCurta[i.dem]));
      if (ehAlvo(i.id)) d.push('já é alvo');
      return '<button type="button" class="fb-item" data-k="' + k + '"><span class="an-ft">' + miniatura(i.id) + (ehAlvo(i.id) ? miraHtml('na-foto') : '') + '</span>' +
        '<span class="fb-txt"><span class="nome">' + esc(i.nome) + '</span><span class="det">' + d.join(' · ') + '</span></span>' +
        '<span class="fb-num"><span class="fb-rot">RAP</span><span class="r">' + fmtNum(i.rap) + '</span></span>' +
        '<span class="fb-num"><span class="fb-rot">Value</span>' + (i.value != null ? fmtNum(i.value) : '—') + '</span></button>';
    }).join('');
    pedirMiniaturas(res.map(function (i) { return i.id; }));
  }
  function abrirBuscaAlvos() {
    $('alb-q').value = '';
    $('alb-fundo').classList.remove('oculto');
    $('alb-folha').classList.remove('oculto');
    listarBuscaAlvos();
    $('alb-q').focus();
  }
  function fecharBuscaAlvos() {
    $('alb-q').blur();
    $('alb-fundo').classList.add('oculto');
    $('alb-folha').classList.add('oculto');
  }
  $('al-voltar').addEventListener('click', fecharAlvos);
  $('al-add').addEventListener('click', abrirBuscaAlvos);
  $('al-lista').addEventListener('click', function (ev) {
    var x = ev.target.closest('[data-tirar]');
    if (x) {
      window.thAlvos.alternar(x.getAttribute('data-tirar'));
      return;
    }
    var bi = ev.target.closest('[data-item]');
    if (bi) abrirItem(bi);
  });
  $('alb-q').addEventListener('input', function () {
    clearTimeout(buscaAlvos.timer);
    buscaAlvos.timer = setTimeout(listarBuscaAlvos, 150);
  });
  // O toque num resultado vira alvo e fecha a busca (como no Avaliar).
  $('alb-lista').addEventListener('click', function (ev) {
    var b = ev.target.closest('.fb-item');
    if (!b) return;
    var i = buscaAlvos.res[Number(b.getAttribute('data-k'))];
    fecharBuscaAlvos();
    if (i && !ehAlvo(i.id)) {
      window.thAlvos.alternar(i.id);
      pedirVendasAlvos();
    }
  });
  $('alb-fechar').addEventListener('click', fecharBuscaAlvos);
  $('alb-fundo').addEventListener('click', fecharBuscaAlvos);

  // ---------- Filtro "Um item seu" (v7.4: voltou, desenho da v6.21) ----------
  function desenharFolha() {
    var h = '<button type="button" class="an-fl-op' + (estado.item ? '' : ' on') + '" data-id="">' +
      '<span class="thumb an-ftodos">☰</span><span class="an-fl-txt"><b>Todos os seus itens</b><span>Sem filtro</span></span></button>';
    var vistos = {};
    AN.meusOrdenados.forEach(function (i) {
      if (vistos[i.id]) return;
      vistos[i.id] = true;
      var copias = AN.porAsset[i.id].length;
      var ped = estado.pedidos[i.id] || 0;
      var sub = fmtNum(i.vb) + ' ' + (i.value != null ? 'value' : 'RAP') +
        (copias > 1 ? ' · ' + copias + ' cópias' : '') +
        (ped ? ' · pedido em ' + ped + (ped === 1 ? ' anúncio' : ' anúncios') : '');
      h += '<button type="button" class="an-fl-op' + (estado.item === i.id ? ' on' : '') + '" data-id="' + esc(i.id) + '">' +
        miniatura(i.id) + '<span class="an-fl-txt"><b>' + esc(i.nome) + '</b><span>' + sub + '</span></span></button>';
    });
    $('an-fl-lista').innerHTML = h;
  }
  // ---------- v6.20: folha "Meus itens" ----------
  // Uma linha por item (as cópias contam juntas), do maior value.
  function distintos(l) {
    var vistos = {};
    return l.filter(function (i) {
      if (vistos[i.id]) return false;
      vistos[i.id] = true;
      return true;
    });
  }
  function desenharMeus() {
    var h = '';
    var todos = distintos(AN.todosOrdenados);
    todos.forEach(function (i) {
      var usa = !estado.ocultos[i.id];
      var copias = AN.todosOrdenados.filter(function (c) { return c.id === i.id; }).length;
      var sub = fmtNum(i.vb) + ' ' + (i.value != null ? 'value' : 'RAP') +
        (copias > 1 ? ' · ' + copias + ' cópias' : '') + (usa ? '' : ' · fora das sugestões');
      h += '<button type="button" class="an-fl-op' + (usa ? ' on' : '') + '" data-id="' + esc(i.id) + '" aria-pressed="' + usa + '">' +
        miniatura(i.id) + '<span class="an-fl-txt"><b>' + esc(i.nome) + '</b><span>' + sub + '</span></span>' +
        '<span class="am-ck" aria-hidden="true">✓</span></button>';
    });
    $('am-lista').innerHTML = h || '<p class="vazio">Nenhum item seu fora de hold.</p>';
  }
  function abrirMeus() {
    desenharMeus();
    $('am-fundo').classList.remove('oculto');
    $('am-folha').classList.remove('oculto');
    pedirMiniaturas(distintos(AN.todosOrdenados).map(function (i) { return i.id; }));
  }
  function fecharMeus() {
    $('am-fundo').classList.add('oculto');
    $('am-folha').classList.add('oculto');
  }
  function alternarMeu(id) {
    if (!id) return;
    if (estado.ocultos[id]) delete estado.ocultos[id];
    else estado.ocultos[id] = 1;
    gravarOcultos();
    estado.aberto = null;
    estado.degrau = 0;
    // (montarMeus refaz a lista, limpa as combinações e desfaz o "Um item" desmarcado)
    montarMeus(invAtual());
    desenharMeus();
    if (estado.carregou) processar();
    else desenhar();
  }
  function abrirFolha() {
    desenharFolha();
    $('an-fundo').classList.remove('oculto');
    $('an-folha').classList.remove('oculto');
    var ids = [];
    AN.meusOrdenados.forEach(function (i) { ids.push(i.id); });
    pedirMiniaturas(ids);
  }
  function fecharFolha() {
    $('an-fundo').classList.add('oculto');
    $('an-folha').classList.add('oculto');
  }
  function escolherItem(id) {
    estado.item = id && AN.porAsset[id] ? id : '';
    estado.aberto = null;
    estado.extra = 0;
    if (estado.carregou) processar();
    else desenhar();
  }

  // ---------- Toques ----------
  $('an-filtro').addEventListener('click', function (ev) {
    if (ev.target.closest('[data-limpar]')) {
      escolherItem('');
      return;
    }
    abrirFolha();
  });
  $('an-fl-lista').addEventListener('click', function (ev) {
    var b = ev.target.closest('.an-fl-op');
    if (!b) return;
    fecharFolha();
    escolherItem(b.getAttribute('data-id'));
  });
  $('an-fundo').addEventListener('click', fecharFolha);
  $('an-fechar').addEventListener('click', fecharFolha);
  // v6.20: chip e folha "Meus itens".
  $('an-meus').addEventListener('click', abrirMeus);
  $('am-lista').addEventListener('click', function (ev) {
    var b = ev.target.closest('.an-fl-op');
    if (b) alternarMeu(b.getAttribute('data-id'));
  });
  $('am-fundo').addEventListener('click', fecharMeus);
  $('am-fechar').addEventListener('click', fecharMeus);
  // v6.13: a ordem fica numa folha pequena (chip "Ordem ▾").
  function fecharOrdem() {
    $('ao-fundo').classList.add('oculto');
    $('ao-folha').classList.add('oculto');
  }
  $('an-ordem').addEventListener('click', function () {
    var bs = document.querySelectorAll('#ao-folha [data-o]');
    for (var k = 0; k < bs.length; k++) bs[k].classList.toggle('on', bs[k].getAttribute('data-o') === estado.ordem);
    $('ao-fundo').classList.remove('oculto');
    $('ao-folha').classList.remove('oculto');
  });
  $('ao-fundo').addEventListener('click', fecharOrdem);
  $('ao-folha').addEventListener('click', function (ev) {
    var b = ev.target.closest('button[data-o]');
    if (b && ORDENS[b.getAttribute('data-o')]) {
      estado.ordem = b.getAttribute('data-o');
      ['todos', 'upgrade', 'downgrade'].forEach(function (f) { ordenar(estado.formas[f]); });
      reagrupar();
      estado.aberto = null;
      estado.extra = 0;
      desenhar();
    }
    if (b || ev.target.closest('#ao-cancelar')) fecharOrdem();
  });
  // v6.8: filtro Todos / Seu upgrade / Seu downgrade (as três listas já estão prontas).
  $('an-forma').addEventListener('click', function (ev) {
    var b = ev.target.closest('button[data-f]');
    if (!b || !FORMAS[b.getAttribute('data-f')]) return;
    estado.forma = b.getAttribute('data-f');
    estado.lista = estado.formas[estado.forma];
    estado.linhas = estado.grupos[estado.forma];
    estado.aberto = null;
    estado.extra = 0;
    desenhar();
  });
  // Links (jogador, trade) seguem sozinhos: o painel.js abre no Safari.
  // O toque no item abre a tela do item; o toque na linha abre e fecha o cartão.
  $('aba-anuncios').addEventListener('click', function (ev) {
    var bi = ev.target.closest('[data-item]');
    if (bi) {
      abrirItem(bi);
      return;
    }
    // v7.8: "Abrir trade" (cartão ou sublista do grupo): marca "já abri" e o
    // Scriptable grava a marca antes de abrir o Roblox.
    // v7.9.7: o cartão continua aberto e no lugar (estado.segura), para você
    // lembrar o que mandar; a linha só desce para o fim quando você fecha o cartão.
    var at = ev.target.closest('a[data-abrir]');
    if (at) {
      ev.preventDefault();
      abrirTrade(at.getAttribute('data-abrir'), at.getAttribute('data-u'));
      estado.segura = estado.aberto;
      desenharLista();
      return;
    }
    // v7.9 (AN-6): "Desmarcar" tira o "já abri"; o cartão (ou a sublista) segue aberto.
    var dm = ev.target.closest('[data-desm]');
    if (dm) {
      desmarcarTrade(dm.getAttribute('data-desm'));
      desenharLista();
      return;
    }
    // v7.9 (AN-8): "Ver mais" mostra mais um lote.
    if (ev.target.closest('#an-vermais')) {
      estado.extra = (estado.extra || 0) + (PA.maxLista || 40);
      desenharLista();
      return;
    }
    if (ev.target.closest('a')) return;
    // v7.7: "Mostrar"/"Esconder" da parte Outros.
    if (ev.target.closest('#an-outros')) {
      estado.outros = !estado.outros;
      desenharLista();
      return;
    }
    // v7.4: o toque na linha abre e fecha o cartão (v7.7: linha .an-lx).
    var l = ev.target.closest('.an-lx');
    if (!l) return;
    // v7.8: data-k é o número da LINHA (uma pessoa ou um grupo).
    var Lk = estado.linhasMostradas[Number(l.getAttribute('data-k'))];
    if (!Lk) return;
    estado.aberto = estado.aberto === Lk.id ? null : Lk.id;
    desenharLista();
  });
  function linhaPorId(id) {
    if (!id) return null;
    return (estado.linhasMostradas || []).filter(function (L) { return L.id === id; })[0] || null;
  }
  $('an-atualizar').addEventListener('click', function () { pedir(true); });
  // v6.18: toques da aba Plano: item (tela do item), "Outro plano" e as trades
  // (abrem e fecham o cartão completo, como na lista).
  if ($('aba-plano')) {
    $('aba-plano').addEventListener('click', function (ev) {
      var bi = ev.target.closest('[data-item]');
      if (bi) {
        abrirItem(bi);
        return;
      }
      if (ev.target.closest('a')) return;
      if (ev.target.closest('#pl-outro')) {
        plano.idx = (plano.idx + 1) % Math.max(1, plano.lista.length);
        plano.aberto = null;
        desenharPlano();
        return;
      }
      // v7.0: barra dos passos (Combinado, Subir, Descer, Escadinha).
      var bp = ev.target.closest('[data-passo]');
      if (bp) {
        plano.passo = bp.getAttribute('data-passo');
        plano.aberto = null;
        desenharPlano();
        window.scrollTo(0, 0);
        return;
      }
      // Degrau do anúncio aberto dentro do passo (mesmo desenho dos Anúncios).
      var dg = ev.target.closest('[data-dg]');
      if (dg) {
        estado.degrau = Number(dg.getAttribute('data-dg')) || 0;
        desenharPlano();
        return;
      }
      var b = ev.target.closest('[data-pz]');
      if (b) {
        var key = b.getAttribute('data-pz');
        plano.aberto = plano.aberto === key ? null : key;
        estado.degrau = 0;
        desenharPlano();
        if (plano.aberto) pedirVendasAn();
      }
    });
  }

  // ---------- Início ----------
  desenhar();
  // Se o painel abriu direto nesta aba (aba lembrada), já busca.
  if (!$('aba-anuncios').classList.contains('oculto')) pedir(false);
  if ($('aba-plano') && !$('aba-plano').classList.contains('oculto')) window.thAbrirPlano();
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

// ---------- v6.21: "Meus itens" em arquivo (dados/meusitens.json) ----------
// { userId: [assetIds desmarcados] }. A página grava pela ponte; o painel manda
// de volta ao abrir, e o widget usa nas notificações.
const ARQ_MEUS = 'meusitens';

function lerMeusItens(store) {
  const d = store.ler(ARQ_MEUS);
  return d && typeof d === 'object' && !Array.isArray(d) ? d : {};
}

function gravarMeusItens(store, userId, ids) {
  const d = lerMeusItens(store);
  if (ids.length) d[String(userId)] = ids.map(String);
  else delete d[String(userId)];
  store.gravar(ARQ_MEUS, d);
}

// ---------- v7.8: alvos (dados/alvos.json) ----------
// { v: 1, ids: [assetIds] }: itens que o Rafael quer. A página grava a lista
// inteira pela ponte ('alvos?ids=...'); o painel manda de volta ao abrir.
const ARQ_ALVOS = 'alvos';

function lerAlvos(store) {
  const d = store.ler(ARQ_ALVOS);
  const l = d && Array.isArray(d.ids) ? d.ids : [];
  const r = [];
  for (const id of l) if (/^\d+$/.test(String(id)) && r.indexOf(String(id)) < 0) r.push(String(id));
  return r;
}

function gravarAlvos(store, ids) {
  store.gravar(ARQ_ALVOS, { v: 1, ids: ids.map(String) });
}

// ---------- v7.8: "já abri" (dados/abertos.json) ----------
// { v: 1, itens: { chaveDoAnuncio: ms do toque } }. A chave é a pessoa + os itens
// do anúncio (a mesma do "sem repetidos"), então a repostagem continua marcada.
// O que passou de ANUNCIO_JA_ABRI_DIAS sai ao ler.
const ARQ_ABERTOS = 'abertos';

function diasJaAbri(cfg) {
  return cfg && cfg.ANUNCIO_JA_ABRI_DIAS > 0 ? cfg.ANUNCIO_JA_ABRI_DIAS : 4;
}

function lerAbertos(store, cfg) {
  const d = store.ler(ARQ_ABERTOS);
  const itens = d && d.itens && typeof d.itens === 'object' && !Array.isArray(d.itens) ? d.itens : {};
  const limite = Date.now() - diasJaAbri(cfg) * 86400000;
  const r = {};
  for (const k of Object.keys(itens)) {
    const ms = Number(itens[k]);
    if (ms >= limite) r[k] = ms;
  }
  return r;
}

// Grava NA HORA (FileManager é síncrono): o painel chama isto antes de abrir o Roblox.
function marcarAberto(store, cfg, chave, ms) {
  const r = lerAbertos(store, cfg);
  r[String(chave).slice(0, 600)] = ms;
  store.gravar(ARQ_ABERTOS, { v: 1, itens: r });
}

// v7.9 (AN-6): "Desmarcar" tira a marca "já abri" (toque por engano ou trade
// que ele desistiu de mandar). Mesmo arquivo; só apaga a chave.
function desmarcarAberto(store, cfg, chave) {
  const r = lerAbertos(store, cfg);
  const k = String(chave).slice(0, 600);
  if (!(k in r)) return;
  delete r[k];
  store.gravar(ARQ_ABERTOS, { v: 1, itens: r });
}

// { assetId: 1 } dos desmarcados de uma conta (formato do montarMeus).
function ocultosDe(store, userId) {
  const l = lerMeusItens(store)[String(userId)];
  const r = {};
  if (Array.isArray(l)) for (const id of l) r[String(id)] = 1;
  return r;
}

module.exports = {
  TAGS, lerAnuncio, carregar, parametros, criarAnalisador, secao, secaoPlano, folha, css, script,
  lerMeusItens, gravarMeusItens, ocultosDe,
  lerAlvos, gravarAlvos, lerAbertos, marcarAberto, desmarcarAberto,
};
