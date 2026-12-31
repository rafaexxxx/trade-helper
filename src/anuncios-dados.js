// Aba Anuncios: dados do lado Scriptable (tags, leitura, busca, parametros e arquivos meusitens/alvos/abertos). Parte de anuncios.js (v8.3.4).
const api = require('api');
const cartao = require('cartao');

// Tags numéricas do pedido, na ordem do formulário do Rolimon's
// (fonte de terceiros; a contagem aparece no Diagnóstico para conferir).
const TAGS = {
  1: 'demand', 2: 'rares', 3: 'robux', 4: 'any', 5: 'upgrade',
  6: 'downgrade', 7: 'rap', 8: 'wishlist', 9: 'projecteds', 10: 'adds',
};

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
// v8.29: o ↻ (manual) busca de novo após 30 s, não só após ANUNCIOS_CACHE_MIN.
async function carregar(store, cfg, manual) {
  const agora = Date.now();
  const salvo = store.ler('anuncios') || {};
  let lista = Array.isArray(salvo.lista) ? salvo.lista : [];
  let buscadoEm = salvo.buscadoEm || 0;
  const tentouEm = Math.max(salvo.tentouEm || 0, buscadoEm);
  let leitura = salvo.leitura || null;
  let origem = 'guardados';
  // A última tentativa falhou: enquanto não dá para tentar de novo, o erro continua valendo
  // (sem isto, o ↻ logo depois de uma falha dizia que tinha acabado de atualizar).
  let erro = null;
  let falhou = salvo.falhou || null;
  const intervalo = manual ? 30000 : cfg.ANUNCIOS_CACHE_MIN * 60000;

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
      falhou = null;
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
      falhou = erro;
      origem = lista.length ? 'guardados (busca falhou)' : 'falhou';
    }
  }

  const limite = agora - cfg.ANUNCIOS_GUARDAR_HORAS * 3600000;
  lista = lista
    .filter((a) => Array.isArray(a) && a.length >= 8 && a[1] >= limite)
    .sort((x, y) => y[1] - x[1])
    .slice(0, cfg.ANUNCIOS_MAX_GUARDADOS);
  const fama = contarFama(lista);
  try {
    // Arquivo pequeno à parte: a abertura lê só ele, não a lista inteira.
    store.gravar(ARQ_FAMA, { em: buscadoEm, n: fama });
  } catch (e) {
    // segue sem guardar
  }
  try {
    store.gravar('anuncios', { buscadoEm, tentouEm: erro ? agora : tentouEm, falhou, lista, leitura });
  } catch (e) {
    // segue sem guardar
  }
  return {
    lista,
    agora,
    buscadoEm,
    liberaEm: (erro ? agora : Math.max(tentouEm, buscadoEm)) + intervalo,
    origem,
    erro: erro || falhou,
    // Rolimon's bloqueado: até quando (ms), para a página dizer a hora da volta.
    pausaAte: (api.estadoBloqueio() || {}).ate || 0,
    leitura,
    fama,
  };
}

// ---------- v9: fama (quanta gente pede cada item nos anúncios) ----------
// { assetId: pessoas }: cada pessoa conta uma vez por item, mesmo repostando. Só com 2 ou
// mais (o resto não muda a nota). null = nenhum anúncio (sem dado).
const ARQ_FAMA = 'fama';

function contarFama(lista) {
  if (!lista.length) return null;
  const quem = {};
  for (const ad of lista) {
    const p = ad[2] || String(ad[3] || ad[0]).toLowerCase();
    for (const id of ad[6]) (quem[id] = quem[id] || new Set()).add(p);
  }
  const n = {};
  for (const id of Object.keys(quem)) if (quem[id].size > 1) n[id] = quem[id].size;
  return n;
}

// A última contagem guardada, enquanto os anúncios dela ainda valem; senão null.
function lerFama(store, cfg) {
  const f = store.ler(ARQ_FAMA);
  return f && f.n && Date.now() - f.em < cfg.ANUNCIOS_GUARDAR_HORAS * 3600000 ? f.n : null;
}

function parametros(cfg, meuId) {
  return {
    meuId: Number(meuId) || 0,
    horas: cfg.ANUNCIOS_GUARDAR_HORAS,
    // Do SEU ponto de vista (a tag do anúncio é do dono).
    // v6.16: degraus (abertura + teto). Padrões se o config.js for antigo.
    // FX-2 (16/12): upTeto/downMin/downMax (9/7/16) saíram: ninguém lia (a régua é PA.rec).
    upAbertura: cfg.ANUNCIO_SEU_UPGRADE_ABERTURA_PCT != null ? cfg.ANUNCIO_SEU_UPGRADE_ABERTURA_PCT : 2,
    downAbertura: cfg.ANUNCIO_SEU_DOWNGRADE_ABERTURA_PCT != null ? cfg.ANUNCIO_SEU_DOWNGRADE_ABERTURA_PCT : 14,
    degrauDist: cfg.ANUNCIO_DEGRAU_DISTANCIA_PCT != null ? cfg.ANUNCIO_DEGRAU_DISTANCIA_PCT : 2,
    // v6.6: forma da sugestão (o padrão vale se o config.js for antigo).
    addMax: cfg.ANUNCIO_ADD_MAX_VALUE != null ? cfg.ANUNCIO_ADD_MAX_VALUE : 500,
    addsMax: cfg.ANUNCIO_ADDS_MAX != null ? cfg.ANUNCIO_ADDS_MAX : 2,
    minMedios: cfg.ANUNCIO_SEU_DOWNGRADE_MIN_MEDIOS != null ? cfg.ANUNCIO_SEU_DOWNGRADE_MIN_MEDIOS : 2,
    pool: cfg.ANUNCIO_COMBINACAO_MAX_ITENS,
    maxLista: cfg.ANUNCIOS_MAX_NA_LISTA,
    // v7.7: régua de giro (3 cores), demanda que adianta o vermelho e o sinal de
    // risco ↓. Padrões se o config.js for antigo.
    // v7.9: a régua mora no cartao.js (vale para todas as telas); mesmos campos.
    giro: cartao.parametrosGiro(cfg),
    // v9: pontos da nota do item (cartao.notaItem).
    nota: cartao.parametrosNota(cfg),
    // v7.8: dias da marca "já abri".
    jaAbriDias: cfg.ANUNCIO_JA_ABRI_DIAS > 0 ? cfg.ANUNCIO_JA_ABRI_DIAS : 4,
    // v8.23/8.24: aba Plano (OP que você paga no upgrade, ganho no downgrade, demanda
    // mínima, quantos itens têm as vendas/dia buscadas por abertura, até quanto
    // acima do seu total vai uma meta e o desconto máximo pedido com Robux).
    rec: {
      upMin: cfg.ALVOS_UP_OP_MIN_PCT != null ? cfg.ALVOS_UP_OP_MIN_PCT : 1,
      upMax: cfg.ALVOS_UP_OP_MAX_PCT != null ? cfg.ALVOS_UP_OP_MAX_PCT : 5,
      downMin: cfg.ALVOS_DOWN_MIN_PCT != null ? cfg.ALVOS_DOWN_MIN_PCT : 9.5,
      downMax: cfg.ALVOS_DOWN_MAX_PCT != null ? cfg.ALVOS_DOWN_MAX_PCT : 12,
      demMin: cfg.ALVOS_DEMANDA_MIN != null ? cfg.ALVOS_DEMANDA_MIN : 3,
      // Candidatos do catálogo no Plano (Metas, Robux, Itens): 2 = Normal.
      planoDemMin: cfg.PLANO_DEMANDA_MIN != null ? cfg.PLANO_DEMANDA_MIN : 2,
      maxBusca: cfg.ALVOS_MAX_BUSCA != null ? cfg.ALVOS_MAX_BUSCA : 4,
      buscaTeto: cfg.ALVOS_BUSCA_TETO != null ? cfg.ALVOS_BUSCA_TETO : 40,
      buscaPausa: cfg.ALVOS_BUSCA_PAUSA_MS != null ? cfg.ALVOS_BUSCA_PAUSA_MS : 4000,
      anDemMin: cfg.ALVOS_ANUNCIO_DEMANDA_MIN != null ? cfg.ALVOS_ANUNCIO_DEMANDA_MIN : 2,
      metaMax: cfg.ALVOS_META_MAX_PCT != null ? cfg.ALVOS_META_MAX_PCT : 20,
      desconto: cfg.ALVOS_DESCONTO_PCT != null ? cfg.ALVOS_DESCONTO_PCT : 3,
    },
  };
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
  TAGS, lerAnuncio, carregar, lerFama, parametros,
  lerMeusItens, gravarMeusItens, ocultosDe,
  lerAlvos, gravarAlvos, lerAbertos, marcarAberto, desmarcarAberto,
};
