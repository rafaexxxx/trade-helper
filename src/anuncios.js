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
/* v7.10: aba Plano (protótipo H2 + I2 + O1). Só variáveis do tema; os cartões
   são .an-grupo (os temas já pintam essa classe). Conselho: Travado laranja
   (--warn, como o hold), Segurar na cor do texto, Passar adiante vermelho
   (--neg), Descer na 2ª cor do tema (--c2-t) e Juntar verde (--pos). */
.pz-corpo{display:flex;flex-direction:column;gap:12px}
.pz-corpo .an-parte{margin-top:6px}
.pl-ic{flex:none;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:var(--sub)}
.pl-ic svg{width:15px;height:15px;stroke:var(--card);fill:none;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.pl-ic.pos{background:var(--pos)}
.pl-ic.warn{background:var(--warn)}
.pl-ic.rap{background:var(--rap)}
.pl-ic.fg{background:var(--fg)}
.pl-heroi{flex-direction:row;align-items:center;gap:12px;padding:13px 14px}
.pl-heroi .v{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
.pl-heroi .v b{font-size:28px;font-weight:800;letter-spacing:-.02em;line-height:1;font-variant-numeric:tabular-nums}
.pl-heroi small{font-size:12px;color:var(--sub)}
.pl-heroi .lado{flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:4px}
.pl-heroi .lado b{font-size:15px;font-weight:800;font-variant-numeric:tabular-nums}
.pz-corpo .pos{color:var(--pos)}
.pz-corpo .neg{color:var(--neg)}
.pz-corpo .warn{color:var(--warn)}
/* H2: quadros 2×2 (o contador grande; o aberto ganha a borda na cor do texto). */
.pl-qs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.pl-q{display:flex;flex-direction:column;align-items:flex-start;gap:6px;min-width:0;margin:0;padding:12px;border-radius:var(--r-card,16px);background:var(--card);border:1.5px solid var(--card-borda);box-shadow:var(--sombra);color:var(--fg);font:inherit;text-align:left;-webkit-tap-highlight-color:transparent;-webkit-backdrop-filter:var(--vidro);backdrop-filter:var(--vidro)}
.pl-q:active{background:var(--card2)}
.pl-q.on{border-color:var(--fg)}
.pl-ql{display:flex;align-items:center;gap:8px;width:100%}
.pl-ql .n{margin-left:auto;font-size:24px;font-weight:800;line-height:1;font-variant-numeric:tabular-nums}
.pl-q b{font-size:15px;font-weight:800}
.pl-q small{max-width:100%;font-size:12px;color:var(--sub);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-gh{display:flex;align-items:center;gap:9px;padding:11px 14px 10px}
.pl-gh b{flex:1;min-width:0;font-size:15px;font-weight:800}
.pl-gh small{flex:none;font-size:12px;color:var(--sub)}
.pl-msg{margin:0;padding:12px 14px;border-top:1px solid var(--borda);font-size:13px;line-height:1.4;color:var(--sub)}
/* Trade do Plano: topo (jogador; forma e tempo; % e veredito), Recebo | Dou
   como nos Anúncios e, embaixo, Robux, "já abri" e "Abrir trade". */
.pl-tr{border-top:1px solid var(--borda)}
.pl-trb{display:flex;flex-direction:column;gap:9px;width:100%;margin:0;padding:12px 14px 8px;border:0;background:none;color:inherit;font:inherit;text-align:left;-webkit-tap-highlight-color:transparent}
.pl-trb:active,.pl-tr.aberto>.pl-trb,.pl-tr.aberto>.pl-trp{background:var(--card2)}
.pl-trt{display:flex;align-items:center;gap:10px}
.pl-trt .q{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.pl-trt .q b{display:flex;align-items:center;gap:6px;min-width:0;font-size:14.5px;font-weight:700}
.pl-trt .q .nm{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pl-trt .q small{font-size:12px;color:var(--sub)}
.pl-tr.aberto .an-chev,.pl-it.aberto>.pl-itb .an-chev{transform:rotate(90deg)}
.pl-tr .an-cd{padding-top:2px}
.pl-trp{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:2px 14px 12px;font-size:12.5px;color:var(--sub)}
.pl-trp>span{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
/* Linhas de item (Movimento e Risco). */
.pl-li{display:flex;align-items:center;gap:10px;width:100%;margin:0;padding:10px 14px;border:0;border-top:1px solid var(--borda);background:none;color:inherit;font:inherit;text-align:left;-webkit-tap-highlight-color:transparent}
.pl-li:active{background:var(--card2)}
.pl-li .thumb{flex:none;width:36px;height:36px;border-radius:9px}
.pl-li .q,.pl-itb .q{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.pl-li .q b,.pl-itb .q b{font-size:14px;font-weight:700;line-height:1.2;overflow-wrap:anywhere}
.pl-li .q small,.pl-itb .q small{font-size:12px;color:var(--sub);font-variant-numeric:tabular-nums}
.pz-corpo .r{color:var(--rap)}
.pl-pc{flex:none;font-size:15px;font-weight:800;white-space:nowrap;font-variant-numeric:tabular-nums}
.pl-rm{flex:none;max-width:42%;font-size:12px;font-weight:700;line-height:1.3;text-align:right;color:var(--warn)}
/* F3: hold numa faixa laranja. */
.pl-hold{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:14px;background:var(--warn-bg);color:var(--warn)}
.pl-hold .q{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.pl-hold b{font-size:13px;font-weight:800}
.pl-hold small{font-size:12px;color:var(--fg);opacity:.8}
/* I2: Meus itens (linhas que abrem). */
.pl-it+.pl-it{border-top:1px solid var(--borda)}
.pl-itb{display:flex;align-items:center;gap:10px;width:100%;margin:0;padding:11px 14px;border:0;background:none;color:inherit;font:inherit;text-align:left;-webkit-tap-highlight-color:transparent}
.pl-itb:active,.pl-it.aberto>.pl-itb{background:var(--card2)}
.pl-itb .thumb{flex:none;width:44px;height:44px;border-radius:11px}
.pl-it.hold .pl-itb .thumb{opacity:.55}
.pl-cons{flex:none;display:inline-flex;align-items:center;gap:5px;padding:4px 9px 4px 5px;border-radius:999px;font-size:12.5px;font-weight:800;white-space:nowrap;background:var(--card2);color:var(--fg)}
.pl-cons .pl-ic{width:18px;height:18px;background:currentColor}
.pl-cons .pl-ic svg{width:11px;height:11px;stroke-width:2.8}
.pl-cons.trav{background:var(--warn-bg);color:var(--warn)}
.pl-cons.pass{background:var(--neg-bg);color:var(--neg)}
.pl-cons.desc{background:var(--c2-bg);color:var(--c2-t)}
.pl-cons.junt{background:var(--pos-bg);color:var(--pos)}
.pl-ita{display:flex;flex-direction:column;gap:10px;padding:2px 14px 14px;background:var(--card2)}
.pl-g4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border-radius:10px;background:var(--card);overflow:hidden}
.pl-g4>div{display:flex;flex-direction:column;gap:3px;min-width:0;padding:8px 9px}
.pl-g4>div+div{border-left:1px solid var(--borda)}
.pl-g4 small{font-size:11px;color:var(--sub)}
.pl-g4 b{font-size:13.5px;font-weight:800;white-space:nowrap;font-variant-numeric:tabular-nums}
.pl-why{margin:0;font-size:13px;font-weight:600;line-height:1.4}
.pl-why.trav{color:var(--warn)}
.pl-why.pass{color:var(--neg)}
.pl-why.desc{color:var(--c2-t)}
.pl-why.junt{color:var(--pos)}
.pl-lbl{font-size:12px;font-weight:700;color:var(--sub)}
.pl-nada{margin:0;font-size:13px;color:var(--sub)}
.pl-sub{border-radius:14px;background:var(--card);overflow:hidden}
.pl-sub .pl-tr{border-top:0}
.pl-ver{align-self:flex-start;margin:0;padding:6px 0;border:0;background:none;color:var(--acc-t);font:inherit;font-size:13px;font-weight:700;-webkit-tap-highlight-color:transparent}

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
/* ===== v8.0 (G1): Anúncios ===== */
/* Forma (Todos / Seu upgrade / Seu downgrade): abas sublinhadas, sem caixa. */
#an-forma{display:flex;gap:18px;padding:0 2px;background:none!important;border:0!important;border-radius:0!important;box-shadow:none!important;clip-path:none!important}
#an-forma::before,#an-forma::after,#an-forma button::before,#an-forma button::after{content:none!important}
#an-forma button{flex:none;padding:0 0 3px;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;clip-path:none!important;animation:none!important;color:var(--sub);font-size:14px;font-weight:600}
#an-forma button.on{color:var(--fg);box-shadow:inset 0 -2px 0 var(--fg)!important}
/* Cada anúncio é uma peça (.an-grupo + degrau); o vão entre elas é de 12px. */
#an-lista{gap:12px}
.an-parte{margin-top:6px;justify-content:flex-start;padding:0 6px}
.an-parte h2{font-size:19px}
.an-parte span{text-align:left}
.an-lx{gap:0;padding:12px 14px}
.an-lx:active,.an-it.aberto>.an-lx{background:none}
.an-lx-q{flex-direction:row;align-items:center;flex-wrap:wrap;gap:4px 8px}
.an-lx-q b{font-size:15px;font-weight:600}
.an-lx-s{flex:1;min-width:0}
.an-lx-s .an-tempo{margin-left:auto}
.an-etq,.an-etq.seus{padding:0;border-radius:0;background:none;color:var(--sub);font-size:12.5px;font-weight:500;letter-spacing:0}
/* A % grifada na cor do veredito, e o veredito escrito ao lado. */
.an-g1{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 10px;margin:7px 0 10px}
.an-g1 .an-pct{display:inline;font-size:26px}
.an-g1 .an-pct b{font-size:inherit;font-weight:800;color:var(--mk-fg)}
.an-vd{font-size:14px;font-weight:700;color:var(--c)}
/* Recebo | Dou: sem fundo colorido, separados por uma linha fina. */
.an-l3{gap:12px;border-radius:0;overflow:visible}
.an-l3-c,.an-l3-c.rec,.an-l3-c.dou{padding:0;background:none}
.an-l3-c.dou{padding-left:12px;border-left:1px solid var(--borda)}
.an-l3-c.sug{outline:0}
.an-l3-c.sug .an-l3-h small::after{content:" · sugerido";color:var(--sub)}
.an-l3-h{justify-content:flex-start;gap:6px}
.an-l3-h b{font-size:14px;font-family:var(--f-ui);font-stretch:100%;font-weight:700}
.an-l3-f{gap:8px}
.an-gv,.an-gv.pos,.an-gv.neg{padding:0;background:none}
/* Cartão aberto: a Oferta em cima, com a % grande grifada. */
.an-cd{gap:12px;padding:2px 14px 16px;background:none;border-top:1px solid var(--borda)}
.an-of{gap:10px;padding:14px 0 2px;border-radius:0;background:none}
.an-of-p{font-size:52px}
.an-of-p{line-height:1}
.an-of-p b{font-size:inherit;line-height:1.05;color:var(--mk-fg)}
.an-of-f{margin:0;font-size:16px;line-height:1.4;color:var(--fg)}
.an-of-f .vd{color:var(--c);font-weight:800}
.an-cl{background:none;border:1px solid var(--borda);border-radius:10px}
.an-cl-h{padding:9px 12px 4px;color:var(--sub)}
.an-trade{padding:16px;font-family:var(--f-grifo);font-stretch:125%;font-weight:800;font-size:17px}
.an-trade.an-mini{padding:8px 14px;font-size:13px}
.an-vermais p{font-size:12.5px}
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
    // v7.10: o Plano refaz a análise sem o filtro "Um item" a partir desta lista.
    estado.unicosAds = lista;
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

  // ---------- v7.10: aba Plano (protótipo H2 + I2 + O1, escolhido em 02/12) ----------
  // Prática, no lugar da teórica (escadinha, plano combinado e alvos do catálogo
  // saíram). Em cima, o resumo da carteira e o "Hoje" em 4 quadros que abrem uma
  // lista por vez (Mandar agora, Alvo apareceu, Movimento 24h, Risco); o hold
  // fica numa faixa. Embaixo, "Meus itens": uma linha por item com o conselho;
  // aberta, mostra giro, 24h, Best, hold e a melhor trade agora para o item.
  // As trades vêm da MESMA análise dos Anúncios (estado.formas.todos). Com o
  // filtro "Um item" ligado nos Anúncios, o Plano refaz a análise sem o filtro,
  // em partes (setTimeout), para não travar a página.
  // quadro = o quadro aberto ('' = nenhum); item = uaid da linha aberta em Meus
  // itens; aberto = chave da trade aberta; segura = trades abertas agora pelo
  // "Abrir trade" (ficam na lista, com "já abri", até o painel fechar).
  var plano = {
    ativo: false, quadro: 'mandar', item: '', aberto: '', segura: {}, ids: [], querVendas: [],
    res: [], chave: undefined, meus: null, filtro: '', timer: null, pronto: false,
  };
  // Movimento mínimo (em %) para um item entrar no quadro "Movimento".
  var MOV_MIN = 2;
  // v7.10.1: itens com value (ou RAP) abaixo disto não entram em Movimento nem
  // em Risco (sobem e descem o tempo todo).
  var AVISO_MIN_VB = 500;
  // v7.10.1: "Segurar" só com o Best pelo menos isto (%) acima do RAP.
  var SEGURAR_PCT = 15;
  function nivelDe(r) {
    return r && r.v && r.v.nivel != null ? r.v.nivel : -2;
  }
  function degrausDe(r) {
    return r.degraus && r.degraus.length ? r.degraus : [r];
  }
  // Veredito e ganho da Abertura (o que os Anúncios mostram na linha).
  function nivelAb(r) {
    return nivelDe(primeiro(r));
  }
  function pctAb(r) {
    var p = primeiro(r).pct;
    return p == null ? -1e9 : p;
  }
  // Ordem das trades no Plano: melhor veredito, depois maior ganho.
  function ordemPlano(a, b) {
    return nivelAb(b) - nivelAb(a) || pctAb(b) - pctAb(a);
  }
  // As análises que o Plano usa (null = ainda não há).
  function resultadosPlano() {
    if (!estado.carregou) return null;
    if (!estado.item) return estado.formas.todos;
    return plano.pronto ? plano.res : null;
  }
  // Só com o filtro "Um item" ligado: analisa de novo, sem o filtro.
  function iniciarPlanos() {
    if (!plano.ativo || !estado.carregou || !estado.item) return;
    if (plano.chave === estado.res && plano.meus === AN.meus && plano.filtro === estado.item) return;
    clearTimeout(plano.timer);
    var chave = estado.res;
    var inv = AN.meus;
    var filtro = estado.item;
    plano.chave = chave;
    plano.meus = inv;
    plano.filtro = filtro;
    plano.res = [];
    plano.pronto = false;
    var lista = estado.unicosAds || [];
    var saida = [];
    var k = 0;
    function passo() {
      // Chegaram anúncios novos, trocou a conta ou o filtro: outro cálculo assume.
      if (plano.chave !== chave || plano.meus !== inv || plano.filtro !== filtro) return;
      for (var n = 0; n < 40 && k < lista.length; n++, k++) {
        var r;
        try {
          r = AN.analisar(lista[k], '', '');
        } catch (e) {
          r = { descarte: 'erro' };
        }
        if (!r.descarte) saida.push(r);
      }
      if (k < lista.length) {
        plano.timer = setTimeout(passo, 0);
        return;
      }
      plano.res = saida;
      plano.pronto = true;
      desenharPlano();
      pedirMiniaturas(idsPlano());
      pedirVendasAn();
    }
    plano.timer = setTimeout(passo, 30);
  }
  // F1: até 3 trades para mandar agora: veredito Vale a pena ou melhor, sem item
  // vermelho no Recebo, sem as que você já abriu (menos as abertas agora) e sem
  // trades iguais repetidas.
  function mandarAgora(res) {
    var saida = [];
    var vistos = {};
    res.filter(function (r) {
      return nivelAb(r) >= 3 && parteDe(r) !== 'outros' && (!jaAbri(r) || plano.segura[chaveDe(r)]);
    }).sort(ordemPlano).forEach(function (r) {
      var k = chaveTrade(r);
      if (saida.length >= 3 || vistos[k]) return;
      vistos[k] = 1;
      saida.push(r);
    });
    return saida;
  }
  // G1: trades com um alvo seu no Recebo (veredito Justa ou melhor).
  function alvosAgora(res) {
    var saida = [];
    var vistos = {};
    res.filter(function (r) { return temAlvo(r) && nivelAb(r) >= 2; }).sort(ordemPlano).forEach(function (r) {
      var k = chaveTrade(r);
      if (vistos[k]) return;
      vistos[k] = 1;
      saida.push(r);
    });
    return saida;
  }
  // A melhor trade agora em que o item (assetId) vai no seu Dou.
  function melhorDoItem(res, id) {
    var m = null;
    res.forEach(function (r) {
      if (nivelAb(r) < 2 || parteDe(r) === 'outros') return;
      if (!primeiro(r).dou.some(function (i) { return i.id === id; })) return;
      if (!m || ordemPlano(r, m) < 0) m = r;
    });
    return m;
  }
  // Variação de 24h do item: a do value (item com value) ou a do RAP.
  function mov24(i) {
    var p = i.value != null && i.val24 != null ? i.val24 : i.rap24;
    return typeof p === 'number' && isFinite(p) ? p : null;
  }
  function bestDe(i) {
    var ln = LN[i.id];
    return ln && ln.b > 0 ? ln.b : null;
  }
  // Conselho, nesta ordem (decidido em 02/12): 1 hold → Travado; 2 Best acima do
  // RAP → Segurar; 3 giro vermelho, ou value bem acima do RAP e do Best → Passar
  // adiante; 4 regra do inventário (1 item livre desce; 2 juntam; 3+ o mais caro
  // desce e o resto junta).
  var CONS = { trav: 'Travado', seg: 'Segurar', pass: 'Passar adiante', desc: 'Descer', junt: 'Juntar' };
  function conselho(i, nLivres, maior) {
    if (i.hold) return { k: 'trav', t: 'Em hold: ainda não dá para trocar.' };
    var b = bestDe(i);
    if (b != null && i.rap > 0 && b >= i.rap * (1 + SEGURAR_PCT / 100)) {
      return { k: 'seg', t: 'O Best está ' + SEGURAR_PCT + '% ou mais acima do RAP: o RAP deve subir. Vale segurar.' };
    }
    if (corGiro(i) === 'neg') return { k: 'pass', t: 'Giro vermelho: o item está parado. Passe adiante.' };
    if (risco(i, 'rec')) return { k: 'pass', t: 'Value bem acima do RAP e do Best: pode cair. Passe adiante.' };
    if (nLivres <= 1) return { k: 'desc', t: 'Seu único item livre: troque por 2 ou 3 médios que giram.' };
    if (nLivres === 2) return { k: 'junt', t: 'Dois itens livres: junte os dois num item maior.' };
    if (maior) return { k: 'desc', t: 'Seu item livre mais caro: troque por 2 ou 3 médios que giram.' };
    return { k: 'junt', t: 'Junte com os outros itens livres num item maior.' };
  }
  // Todos os itens do inventário (em hold também, e os desmarcados em "Itens
  // para dar"), do maior value para o menor, cada um com o conselho.
  function carteira() {
    var C = D.catalogo;
    var l = [];
    invAtual().forEach(function (x) {
      var i = itemDoCatalogo(C, x[1]);
      if (!i) return;
      if (!(C[x[1]][2] >= 0)) i.rap = x[5] || 0;
      i.uaid = String(x[0]);
      i.serial = x[2];
      i.hold = !!x[3];
      i.doInventario = true;
      i.vb = valorEfetivo(i);
      l.push(i);
    });
    l.sort(function (a, b) { return b.vb - a.vb; });
    var livres = l.filter(function (i) { return !i.hold; });
    l.forEach(function (i) { i.cons = conselho(i, livres.length, i === livres[0]); });
    return l;
  }
  // Itens da aba Plano (miniaturas), guardados no último desenho.
  function idsPlano() {
    return plano.ativo ? plano.ids.slice() : [];
  }
  // A trade aberta na aba Plano (para pedir as vendas dos itens dela).
  function pernaAberta() {
    if (!plano.ativo || !plano.aberto) return null;
    var res = resultadosPlano() || [];
    for (var k = 0; k < res.length; k++) if (chaveDe(res[k]) === plano.aberto) return res[k];
    return null;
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
    // v7.10: com a aba Plano aberta, os itens dela (os seus e os das trades) vão primeiro.
    if (plano.ativo) plano.querVendas.forEach(quer);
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
      desenharPlano();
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
      // v7.10: o Plano também (Meus itens e Risco não dependem dos anúncios).
      desenharPlano();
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
  // dica em texto, as linhas de Total e o Teto/Mínimo (continua calculado, mas
  // desde a v7.10 nenhuma tela mostra).
  function detalhe(r) {
    var ad = r.ad;
    var g = primeiro(r);
    var robux = g === r ? r.robux : 0;
    var h = '<div class="an-cd">';
    // v8.0 (G1): a Oferta vem primeiro, com a % grande grifada na cor do
    // veredito e uma frase: o veredito e quanto de value você ganha ou perde.
    // v7.9 (AN-5): a diferença é de value (R$ fica só para Robux de verdade).
    var dl = g.tr.value - g.td.value;
    var frase = dl > 0 ? 'Você ganha +' + fmtNum(dl) + ' de value.' : dl < 0 ? 'Você perde ' + fmtNum(-dl) + ' de value.' : 'O mesmo value dos dois lados.';
    h += '<div class="an-of" data-cor="' + corVeredito(g.v) + '"><span class="an-of-p gx"><b class="mk c">' + pctTxt(g.pct) + '</b></span>' +
      '<p class="an-of-f">' + (g.v && g.v.titulo ? '<b class="vd">' + esc(g.v.titulo) + '.</b> ' : '') + frase + '</p></div>';
    // O mesmo item dos dois lados, na Abertura.
    var noRec = {};
    g.rec.forEach(function (i) { noRec[i.id] = 1; });
    var mesmo = [];
    g.dou.forEach(function (i) { if (noRec[i.id] && mesmo.indexOf(i.nome) < 0) mesmo.push(i.nome); });
    if (mesmo.length) h += '<p class="an-aviso">Tem <b>' + esc(mesmo.join(', ')) + '</b> dos dois lados.</p>';
    h += ladoCartao('rec', 'Recebo', g.rec, robux);
    h += ladoCartao('dou', 'Dou', g.dou, 0, r.modo === 'tag');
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
    // v8.0 (G1): em cima, o jogador, a forma e o tempo; logo embaixo, a % GRIFADA
    // na cor do veredito e o veredito escrito ao lado (a faixa colorida saiu).
    var cor = corVeredito(g.v);
    return (
      '<div class="an-it' + (aberto ? ' aberto' : '') + (ja ? ' ja' : '') + '">' +
      '<button type="button" class="an-lx" data-k="' + k + '" aria-expanded="' + aberto + '">' +
      '<span class="an-lx-top"><span class="an-lx-q"><span class="an-lx-n">' + (temAlvo(r) ? miraHtml('') : '') +
      nomeHtml + (ja ? '<span class="an-ja">já abri</span>' : '') + '</span>' +
      '<span class="an-lx-s"><span class="an-etq' + (sug ? '' : ' seus') + '">' + esc(etiqueta(r)) + '</span>' +
      '<span class="an-tempo">' + (!L.grupo && n > 1 ? 'postou ' + n + '× · ' : '') + haQuanto(L.quando) + '</span></span></span>' +
      '<span class="an-chev">›</span></span>' +
      '<span class="an-g1" data-cor="' + cor + '"><span class="an-pct gx"><b class="mk c">' + pctTxt(g.pct) + '</b></span>' +
      '<span class="an-vd">' + esc(g.v ? g.v.titulo : '') + '</span></span>' +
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
  // ---------- v7.10: desenho da aba Plano (protótipo H2 + I2 + O1) ----------
  // Ícones (traço) dos quadros, da faixa de hold e do conselho.
  var ICO_PL = {
    mandar: '<path d="M4 12l16-8-6 16-3-7-7-1z"/>',
    alvo: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/>',
    mov: '<path d="M4 16l6-6 4 4 6-7"/>',
    risco: '<path d="M12 4l9 16H3z"/><path d="M12 10v4"/><path d="M12 17h.01"/>',
    trav: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    seg: '<path d="M9 6v12M15 6v12"/>',
    pass: '<path d="M5 12h13"/><path d="M13 6l6 6-6 6"/>',
    desc: '<path d="M12 4v7"/><path d="M12 11l-6 8M12 11l6 8"/>',
    junt: '<path d="M6 4l6 8 6-8"/><path d="M12 12v8"/>',
  };
  function icoPl(k, cls) {
    return '<span class="pl-ic ' + cls + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICO_PL[k] + '</svg></span>';
  }
  function jogador(r) {
    return r.ad[3] || 'Jogador ' + r.ad[2];
  }
  // Variação com a seta (↗ sobe, ↘ cai) e a classe da cor.
  function movTxt(p) {
    return (p > 0 ? '↗ ' : p < 0 ? '↘ ' : '') + fmtPctSinal(p);
  }
  function movCls(p) {
    return p > 0 ? 'pos' : p < 0 ? 'neg' : '';
  }
  // Enquanto os anúncios não chegam (ou o Plano os cruza de novo), um aviso curto.
  function statusPlano() {
    if (!estado.carregou) return estado.carregando ? 'Buscando os anúncios...' : 'Os anúncios ainda não foram buscados.';
    if (estado.res && estado.res.erro && !(estado.res.lista || []).length) return 'Os anúncios não vieram (' + estado.res.erro + '). Toque no ↻ da aba Anúncios.';
    if (estado.item && !plano.pronto) return 'Cruzando os anúncios com os seus itens...';
    return '';
  }
  // F4: resumo da carteira (value somado, quantos itens e a variação de 24h).
  function heroiPlano(l) {
    var tot = 0;
    var ant = 0;
    var tem = false;
    l.forEach(function (i) {
      tot += i.vb;
      var p = mov24(i);
      if (p != null && p > -100) {
        ant += i.vb / (1 + p / 100);
        tem = true;
      } else ant += i.vb;
    });
    var v = tem && ant > 0 ? ((tot - ant) / ant) * 100 : null;
    return (
      '<div class="an-grupo pl-heroi"><span class="v"><b>' + fmtNum(tot) + '</b><small>value · ' + l.length + (l.length === 1 ? ' item' : ' itens') + '</small></span>' +
      '<span class="lado">' + (v == null ? '<b>—</b>' : '<b class="' + movCls(v) + '">' + movTxt(v) + '</b>') + '<small>em 24h</small></span></div>'
    );
  }
  // Uma trade (Mandar agora, Alvo apareceu ou a melhor de um item): o jogador, a
  // forma e o tempo, a % e o veredito, e Recebo | Dou como na lista dos Anúncios.
  // O toque abre os itens um por linha; o "Abrir trade" marca "já abri" igual aos
  // Anúncios (abrirTrade). Robux recebidos viram texto ("+N Robux").
  function trocaPlano(r) {
    var g = primeiro(r);
    var robux = g === r ? r.robux || 0 : 0;
    var k = chaveDe(r);
    var ab = plano.aberto === k;
    var ja = jaAbri(r);
    var cor = corVeredito(g.v);
    var h = '<div class="pl-tr' + (ab ? ' aberto' : '') + '"><button type="button" class="pl-trb" data-pt="' + esc(k) + '" aria-expanded="' + ab + '">' +
      '<span class="pl-trt"><span class="q"><b>' + (temAlvo(r) ? miraHtml('') : '') + '<span class="nm">' + esc(jogador(r)) + '</span></b>' +
      '<small>' + esc(etiqueta(r)) + ' · ' + haQuanto(r.ad[1]) + '</small></span>' +
      '<span class="an-pct" data-cor="' + cor + '"><b>' + pctTxt(g.pct) + '</b><small>' + esc(g.v ? g.v.titulo : '') + '</small></span>' +
      '<span class="an-chev">›</span></span>' +
      '<span class="an-l3">' + ladoL3('rec', 'Recebo', g.rec, 0, g.tr, false) + ladoL3('dou', 'Dou', g.dou, 0, g.td, r.modo === 'tag') + '</span></button>';
    if (ab) {
      h += '<div class="an-cd">' + ladoCartao('rec', 'Recebo', g.rec, 0) + ladoCartao('dou', 'Dou', g.dou, 0, r.modo === 'tag') + '</div>';
    }
    h += '<div class="pl-trp"><span>' + (robux ? '<b class="pos">+' + fmtNum(robux) + ' Robux</b>' : '') +
      (ja ? '<span class="an-ja">já abri</span>' + desmarcarHtml(r) : '') + '</span>' + botaoTrade(r, 'an-mini') + '</div>';
    return h + '</div>';
  }
  // Linha de item dos quadros Movimento e Risco (o toque abre a tela do item).
  function linhaItemPl(i, dir) {
    return (
      '<button type="button" class="pl-li" data-item="' + esc(i.id) + '" data-nome="' + esc(i.nome) + '">' + miniatura(i.id) +
      '<span class="q"><b>' + esc(i.nome) + '</b><small>RAP <span class="r">' + fmtNum(i.rap) + '</span> · Value ' +
      (i.value != null ? fmtNum(i.value) : '—') + '</small></span>' + dir + '</button>'
    );
  }
  function quadroPl(k, ico, cls, n, titulo, sub) {
    var on = plano.quadro === k;
    return (
      '<button type="button" class="pl-q' + (on ? ' on' : '') + '" data-q="' + k + '" aria-expanded="' + on + '">' +
      '<span class="pl-ql">' + icoPl(ico, cls) + '<span class="n">' + n + '</span></span><b>' + titulo + '</b><small>' + sub + '</small></button>'
    );
  }
  function painelPl(ico, cls, titulo, dica, corpo) {
    return '<div class="an-grupo pl-painel"><div class="pl-gh">' + icoPl(ico, cls) + '<b>' + titulo + '</b><small>' + dica + '</small></div>' + corpo + '</div>';
  }
  function msgPl(t) {
    return '<p class="pl-msg">' + t + '</p>';
  }
  // I2: linha de "Meus itens". Fechada: foto, nome, RAP, Value e o conselho.
  // Aberta: giro, 24h, Best e hold, o motivo do conselho e a melhor trade agora.
  function linhaCarteira(i, res, st) {
    var ab = plano.item === i.uaid;
    var c = i.cons;
    var h = '<div class="pl-it' + (ab ? ' aberto' : '') + (i.hold ? ' hold' : '') + '">' +
      '<button type="button" class="pl-itb" data-pi="' + esc(i.uaid) + '" aria-expanded="' + ab + '">' + miniatura(i.id) +
      '<span class="q"><b>' + esc(i.nome) + '</b><small>RAP <span class="r">' + fmtNum(i.rap) + '</span> · Value ' +
      (i.value != null ? fmtNum(i.value) : '—') + '</small></span>' +
      '<span class="pl-cons ' + c.k + '">' + icoPl(c.k, c.k) + esc(CONS[c.k]) + '</span><span class="an-chev">›</span></button>';
    if (!ab) return h + '</div>';
    var p = mov24(i);
    var b = bestDe(i);
    h += '<div class="pl-ita"><div class="pl-g4">' +
      '<div><small>Giro</small><b><span class="an-gv ' + (corGiro(i) || 'sem') + '">' + esc(giroCurto(i)) + '</span></b></div>' +
      '<div><small>24h</small><b class="' + (p == null ? '' : movCls(p)) + '">' + (p == null ? '—' : movTxt(p)) + '</b></div>' +
      '<div><small>Best</small><b>' + (b != null ? fmtNum(b) : '—') + '</b></div>' +
      '<div><small>Hold</small><b' + (i.hold ? ' class="warn">Sim' : '>Não') + '</b></div></div>' +
      '<p class="pl-why ' + c.k + '">' + esc(c.t) + '</p>';
    if (!i.hold) {
      var m = res ? melhorDoItem(res, i.id) : null;
      h += '<div class="pl-lbl">Melhor trade agora</div>';
      if (st) h += '<p class="pl-nada">' + esc(st) + '</p>';
      else if (!m) h += '<p class="pl-nada">Nenhum anúncio bom para este item agora.</p>';
      else h += '<div class="pl-sub">' + trocaPlano(m) + '</div>';
    }
    h += '<button type="button" class="pl-ver" data-item="' + esc(i.id) + '" data-nome="' + esc(i.nome) + '">Ver o item</button></div>';
    return h + '</div>';
  }
  function desenharPlano() {
    var el = $('pz-corpo');
    if (!el || !plano.ativo) return;
    var l = carteira();
    var ids = [];
    var quer = [];
    function add(r) {
      itensDe(r).forEach(function (i) { ids.push(i.id); quer.push(i); });
    }
    l.forEach(function (i) { ids.push(i.id); quer.push(i); });
    if (!l.length) {
      plano.ids = ids;
      plano.querVendas = quer;
      el.innerHTML = '<p class="vazio">Nenhum item seu com dados no Rolimon\'s agora. Toque no ↻ do Perfil para buscar o inventário de novo.</p>';
      return;
    }
    var res = resultadosPlano();
    var st = statusPlano();
    var mandar = res ? mandarAgora(res) : null;
    var alvos = res ? alvosAgora(res) : null;
    var movs = l.filter(function (i) { var p = mov24(i); return i.vb >= AVISO_MIN_VB && p != null && Math.abs(p) >= MOV_MIN; })
      .sort(function (a, b) { return Math.abs(mov24(b)) - Math.abs(mov24(a)); });
    var riscos = [];
    l.forEach(function (i) {
      if (!(i.vb >= AVISO_MIN_VB)) return;
      var m = [];
      if (i.projected) m.push('projected');
      if (corGiro(i) === 'neg') m.push('giro vermelho');
      if (risco(i, 'rec')) m.push('value acima do RAP e do Best');
      if (m.length) riscos.push({ i: i, m: m });
    });
    var nSobe = movs.filter(function (i) { return mov24(i) > 0; }).length;
    var nCai = movs.length - nSobe;
    var h = heroiPlano(l);
    // H2: os 4 quadros (o contador abre a lista; um aberto por vez).
    h += '<div class="an-parte"><h2>Hoje</h2><span>toque num quadro</span></div><div class="pl-qs">' +
      quadroPl('mandar', 'mandar', 'pos', mandar ? mandar.length : '…', 'Mandar agora',
        mandar ? (mandar.length ? 'melhor: ' + pctTxt(primeiro(mandar[0]).pct) : 'nenhuma boa agora') : 'buscando...') +
      quadroPl('alvo', 'alvo', 'fg', alvos ? alvos.length : '…', 'Alvo apareceu',
        alvos ? (alvos.length ? esc(primeiro(alvos[0]).rec.filter(function (i) { return ehAlvo(i.id); }).map(function (i) { return i.nome; })[0] || '') : 'nenhum agora') : 'buscando...') +
      quadroPl('mov', 'mov', 'rap', movs.length, 'Movimento',
        movs.length ? '<span class="pos">↗ ' + nSobe + '</span> · <span class="neg">↘ ' + nCai + '</span> em 24h' : 'nada mexeu em 24h') +
      quadroPl('risco', 'risco', 'warn', riscos.length, 'Risco',
        riscos.length ? esc(riscos[0].i.nome) : 'nenhum sinal') + '</div>';
    // O quadro aberto.
    if (plano.quadro === 'mandar') {
      h += painelPl('mandar', 'pos', 'Mandar agora', 'as melhores para os seus itens',
        st ? msgPl(esc(st)) : mandar.length ? mandar.map(trocaPlano).join('') :
          msgPl('Nenhuma trade Vale a pena agora para os seus itens. Veja a lista inteira na aba Anúncios.'));
    } else if (plano.quadro === 'alvo') {
      h += painelPl('alvo', 'fg', 'Alvo apareceu', 'um alvo seu no Recebo',
        st ? msgPl(esc(st)) : alvos.length ? alvos.slice(0, 5).map(trocaPlano).join('') +
          (alvos.length > 5 ? msgPl('Mais ' + (alvos.length - 5) + ' na aba Anúncios, na parte Alvos.') : '') :
          msgPl('Nenhum anúncio com um alvo seu agora. Seus alvos ficam na tela Alvos, na aba Anúncios.'));
    } else if (plano.quadro === 'mov') {
      h += painelPl('mov', 'rap', 'Movimento', 'value (ou RAP) em 24h',
        movs.length ? movs.map(function (i) {
          var p = mov24(i);
          return linhaItemPl(i, '<b class="pl-pc ' + movCls(p) + '">' + movTxt(p) + '</b>');
        }).join('') : msgPl('Nenhum item seu subiu ou caiu ' + MOV_MIN + '% ou mais em 24h.'));
    } else if (plano.quadro === 'risco') {
      h += painelPl('risco', 'warn', 'Risco', 'projected, giro, value alto',
        riscos.length ? riscos.map(function (x) {
          return linhaItemPl(x.i, '<small class="pl-rm">' + esc(x.m.join(' · ')) + '</small>');
        }).join('') : msgPl('Nenhum sinal de risco nos seus itens' + (Object.keys(vendasAn.pendentes).length ? ' (ainda chegando as vendas).' : '.')));
    }
    if (mandar) mandar.forEach(add);
    if (alvos && plano.quadro === 'alvo') alvos.slice(0, 5).forEach(add);
    // F3: hold numa faixa (por enquanto sem a data de quando libera).
    var hold = l.filter(function (i) { return i.hold; });
    if (hold.length) {
      h += '<div class="pl-hold">' + icoPl('trav', 'warn') + '<span class="q"><b>' +
        (hold.length === 1 ? esc(hold[0].nome) + ' em hold' : hold.length + ' itens em hold') + '</b><small>' +
        (hold.length === 1 ? 'Ainda não dá para trocar.' : esc(hold.map(function (i) { return i.nome; }).join(', '))) + '</small></span></div>';
    }
    // I2: Meus itens.
    h += '<div class="an-parte"><h2>Meus itens</h2><span>toque para abrir</span></div>' +
      '<div class="an-grupo pl-lista">' + l.map(function (i) { return linhaCarteira(i, res, st); }).join('') + '</div>';
    l.forEach(function (i) {
      if (plano.item === i.uaid && res && !i.hold) {
        var m = melhorDoItem(res, i.id);
        if (m) add(m);
      }
    });
    plano.ids = ids;
    plano.querVendas = quer;
    el.innerHTML = h;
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
  // v7.10: aba Plano. Monta na hora com os seus itens (resumo, Movimento, Risco
  // e Meus itens) e busca os anúncios, se ainda não buscou, para as trades.
  window.thAbrirPlano = function () {
    plano.ativo = true;
    if (!estado.carregou && !estado.carregando) pedir(false);
    iniciarPlanos();
    desenharPlano();
    pedirMiniaturas(idsPlano());
    pedirVendasAn();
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
  // v7.10: toques da aba Plano: "Abrir trade" (marca "já abri", igual aos
  // Anúncios), "Desmarcar", item (tela do item), quadros (um aberto por vez),
  // trades (abrem os itens um por linha) e as linhas de Meus itens.
  if ($('aba-plano')) {
    $('aba-plano').addEventListener('click', function (ev) {
      var at = ev.target.closest('a[data-abrir]');
      if (at) {
        ev.preventDefault();
        var ka = at.getAttribute('data-abrir');
        abrirTrade(ka, at.getAttribute('data-u'));
        // Continua no lugar (com "já abri") até o painel fechar.
        plano.segura[ka] = 1;
        desenharPlano();
        desenharLista();
        return;
      }
      var dm = ev.target.closest('[data-desm]');
      if (dm) {
        desmarcarTrade(dm.getAttribute('data-desm'));
        desenharPlano();
        desenharLista();
        return;
      }
      var bi = ev.target.closest('[data-item]');
      if (bi) {
        abrirItem(bi);
        return;
      }
      if (ev.target.closest('a')) return;
      var q = ev.target.closest('[data-q]');
      if (q) {
        var kq = q.getAttribute('data-q');
        plano.quadro = plano.quadro === kq ? '' : kq;
        plano.aberto = '';
        desenharPlano();
        pedirMiniaturas(idsPlano());
        pedirVendasAn();
        return;
      }
      var t = ev.target.closest('[data-pt]');
      if (t) {
        var kt = t.getAttribute('data-pt');
        plano.aberto = plano.aberto === kt ? '' : kt;
        desenharPlano();
        if (plano.aberto) pedirVendasAn();
        return;
      }
      var it = ev.target.closest('[data-pi]');
      if (it) {
        var ku = it.getAttribute('data-pi');
        plano.item = plano.item === ku ? '' : ku;
        plano.aberto = '';
        desenharPlano();
        pedirMiniaturas(idsPlano());
        pedirVendasAn();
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
